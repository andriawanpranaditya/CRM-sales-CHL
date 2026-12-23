// ===== Kontrol saldo & budget iklan (Meta + Google Ads) — Digital Marketing → Saldo & Budget =====
// Tujuan: pengajuan refill dana iklan tidak telat. Per akun iklan dihitung:
//   saldo · budget harian yang aktif · pemakaian nyata · perkiraan saldo habis · batas tanggal pengajuan · saran jumlah refill
// Sumber saldo:
//   Meta prabayar  → dibaca langsung dari Meta (funding_source_details)
//   Google / Meta non-prabayar → dihitung CRM: saldo terakhir yang dicatat (dari halaman Billing) + top-up − pemakaian sesudahnya
// Catatan saldo/top-up disimpan di tabel dm_saldo; pengaturan (lama proses pengajuan, target refill) di settings key 'dm_saldo_atur'.
import { mGet, mSemua, daftarAkun, faktorUang, tokenAds } from '@/lib/digital';
import { cari, AKUN_IKLAN, formatId, bacaSambungan, bisaGmail, gmail } from '@/lib/google-ads';

const ATUR_BAWAAN = { leadHari: 14, targetHari: 30, peringatanHari: 5, libur: [] };
const tglJkt = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d);
const geser = (tgl, n) => { const d = new Date(tgl + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const selisihHari = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
// hari kerja = Senin–Jumat dan bukan tanggal merah/cuti bersama yang diisi di pengaturan
const hariKerja = (d, libur) => { const w = new Date(d + 'T00:00:00Z').getUTCDay(); return w !== 0 && w !== 6 && !libur.has(d); };
function mundurKerja(tgl, n, libur = new Set()) { let d = tgl, k = 0; while (k < n) { d = geser(d, -1); if (hariKerja(d, libur)) k++; } return d; }
function majuKerja(tgl, n, libur = new Set()) { let d = tgl, k = 0; while (k < n) { d = geser(d, 1); if (hariKerja(d, libur)) k++; } return d; }
function jumlahKerja(a, b, libur = new Set()) { let d = a, k = 0; while (d < b) { d = geser(d, 1); if (hariKerja(d, libur)) k++; } return k; }
const bulat = (n, ke = 100000) => Math.ceil(Math.max(0, n) / ke) * ke;

export async function siapkanSaldo(sql) {
  await sql`CREATE TABLE IF NOT EXISTS dm_saldo (id serial PRIMARY KEY, platform text NOT NULL, akun text NOT NULL, jenis text NOT NULL,
    tgl date NOT NULL, jumlah numeric NOT NULL, pakai_awal numeric DEFAULT 0, catatan text, oleh text, created_at timestamptz DEFAULT now())`;
  // ext_id: kunci catatan otomatis (email Google / kenaikan saldo Meta) agar tidak tercatat dua kali · waktu: kapan saldo/top-up itu berlaku
  await sql`ALTER TABLE dm_saldo ADD COLUMN IF NOT EXISTS ext_id text`;
  await sql`ALTER TABLE dm_saldo ADD COLUMN IF NOT EXISTS waktu timestamptz`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS dm_saldo_ext ON dm_saldo (ext_id) WHERE ext_id IS NOT NULL`;
}
export async function bacaAtur(sql) {
  try { const [r] = await sql`SELECT items FROM settings WHERE key = 'dm_saldo_atur'`; return { ...ATUR_BAWAAN, ...(r?.items || {}) }; } catch { return { ...ATUR_BAWAAN }; }
}
export async function simpanAtur(sql, b) {
  const lama = await bacaAtur(sql), ada = k => b[k] !== undefined && b[k] !== null && b[k] !== '';
  const libur = ada('libur') ? [...new Set(String(Array.isArray(b.libur) ? b.libur.join(',') : b.libur).match(/\d{4}-\d{2}-\d{2}/g) || [])].sort() : lama.libur;
  const v = { leadHari: ada('leadHari') ? Math.max(0, Math.min(40, Math.round(Number(b.leadHari) || 0))) : lama.leadHari,
    targetHari: ada('targetHari') ? Math.max(7, Math.min(90, Math.round(Number(b.targetHari) || 30))) : lama.targetHari,
    peringatanHari: ada('peringatanHari') ? Math.max(1, Math.min(15, Math.round(Number(b.peringatanHari) || 5))) : lama.peringatanHari, libur };
  await sql`INSERT INTO settings (key, items) VALUES ('dm_saldo_atur', ${JSON.stringify(v)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(v)}`;
  return v;
}

// Angka dari teks Meta, mis. "Available balance (Rp1.234.567 IDR)" / "Saldo tersedia (IDR 1,234,567.00)"
export function angkaDariTeks(s) {
  const t = String(s || '').match(/\d[\d.,]*/g); if (!t) return null;
  let x = t.sort((a, b) => b.replace(/\D/g, '').length - a.replace(/\D/g, '').length)[0];
  if (/[.,]\d{2}$/.test(x) && !/[.,]\d{3}$/.test(x)) x = x.slice(0, -3);
  const n = Number(x.replace(/\D/g, '')); return Number.isFinite(n) ? n : null;
}

// ---------- Meta ----------
async function dataMeta(akun, dari, hariIni) {
  const a = await mGet('act_' + akun.id, { fields: 'name,currency,account_status,disable_reason,is_prepay_account,funding_source_details,spend_cap,amount_spent,balance' });
  const f = faktorUang(a.currency);
  const ins = await mSemua(`act_${akun.id}/insights`, { level: 'account', time_increment: 1, fields: 'spend,date_start',
    time_range: JSON.stringify({ since: dari, until: hariIni }), limit: 100 }, 3).catch(() => []);
  const harian = Object.fromEntries(ins.map(r => [r.date_start, Number(r.spend) || 0]));
  const camp = await mSemua(`act_${akun.id}/campaigns`, { fields: 'id,name,daily_budget,lifetime_budget,effective_status,adsets.limit(50){name,daily_budget,lifetime_budget,effective_status}',
    effective_status: JSON.stringify(['ACTIVE']), limit: 50 }, 2).catch(() => []);
  const budget = [];
  for (const c of camp) {
    if (Number(c.daily_budget) > 0) budget.push({ nama: c.name, harian: Number(c.daily_budget) / f });
    else for (const s of (c.adsets?.data || []).filter(s => s.effective_status === 'ACTIVE' && Number(s.daily_budget) > 0)) budget.push({ nama: `${c.name} › ${s.name}`, harian: Number(s.daily_budget) / f });
    if (!(Number(c.daily_budget) > 0) && Number(c.lifetime_budget) > 0) budget.push({ nama: c.name + ' (anggaran total)', harian: 0, total: Number(c.lifetime_budget) / f });
  }
  const fs = a.funding_source_details || {};
  const teks = fs.display_string || '';
  const prabayar = !!a.is_prepay_account || /balance|saldo|dana/i.test(teks);
  const saldoMeta = prabayar ? angkaDariTeks(teks) : null;
  const cap = Number(a.spend_cap) / f, spent = Number(a.amount_spent) / f;
  return {
    nama: a.name || akun.nama, mataUang: a.currency || 'IDR', aktif: a.account_status === 1, statusAkun: a.account_status, alasanNonaktif: a.disable_reason || 0,
    prabayar, saldoApi: saldoMeta, teksSaldo: teks,
    batasAkun: cap > 0 ? { batas: cap, terpakai: spent, sisa: Math.max(0, cap - spent) } : null,
    batasHarianAkun: null,
    tagihan: !prabayar && Number(a.balance) > 0 ? Number(a.balance) / f : null,
    harian, budget,
  };
}

// ---------- Google ----------
async function dataGoogle(sql, id, dari, hariIni) {
  const tersambung = !!(await bacaSambungan(sql).catch(() => null));
  let nama = 'Google Ads', mataUang = 'IDR', harian = {}, budget = [], sumberPakai = 'Google Ads API', galat = '', batasAkun = null;
  if (tersambung) {
    try {
      const [c] = await cari(sql, id, 'SELECT customer.descriptive_name, customer.currency_code FROM customer');
      nama = c?.customer?.descriptiveName || nama; mataUang = c?.customer?.currencyCode || mataUang;
      for (const r of await cari(sql, id, `SELECT segments.date, metrics.cost_micros FROM customer WHERE segments.date BETWEEN '${dari}' AND '${hariIni}'`))
        harian[r.segments.date] = (harian[r.segments.date] || 0) + Number(r.metrics.costMicros || 0) / 1e6;
      const camp = await cari(sql, id, "SELECT campaign.name, campaign_budget.resource_name, campaign_budget.amount_micros, campaign_budget.total_amount_micros FROM campaign WHERE campaign.status = 'ENABLED' AND campaign.serving_status = 'SERVING'");
      const sudah = new Set();
      for (const r of camp) { const k = r.campaignBudget?.resourceName; if (k && sudah.has(k)) continue; sudah.add(k);
        budget.push({ nama: r.campaign.name, harian: Number(r.campaignBudget?.amountMicros || 0) / 1e6, total: Number(r.campaignBudget?.totalAmountMicros || 0) / 1e6 || undefined }); }
      try { // batas belanja akun (hanya bila akses API mengizinkan; akses Explorer memblokir layanan billing)
        const [ab] = await cari(sql, id, "SELECT account_budget.adjusted_spending_limit_micros, account_budget.approved_spending_limit_micros, account_budget.amount_served_micros FROM account_budget WHERE account_budget.status = 'APPROVED'");
        const lim = Number(ab?.accountBudget?.adjustedSpendingLimitMicros || ab?.accountBudget?.approvedSpendingLimitMicros || 0) / 1e6, pakai = Number(ab?.accountBudget?.amountServedMicros || 0) / 1e6;
        if (lim > 0) batasAkun = { batas: lim, terpakai: pakai, sisa: Math.max(0, lim - pakai) };
      } catch {}
    } catch (e) { galat = e.message; harian = {}; budget = []; }
  }
  if (!tersambung || galat) { // cadangan: data harian dari script Google Ads (tabel mi_ads)
    sumberPakai = 'script Google Ads (Analisa Marcom)';
    const r = await sql`SELECT tgl::date::text AS tgl, SUM(spend)::float AS s FROM mi_ads WHERE created_by = 'auto-gads' AND tgl >= ${dari}::date GROUP BY 1`.catch(() => []);
    harian = Object.fromEntries(r.map(x => [x.tgl, Number(x.s) || 0]));
  }
  return { nama, mataUang, aktif: true, prabayar: true, saldoApi: null, teksSaldo: '', batasAkun, batasHarianAkun: null, tagihan: null, harian, budget, sumberPakai, galatApi: galat, tersambung };
}

// ---------- gabungan ----------
function proyeksi(x, catatan, atur, hariIni) {
  const hari = Object.keys(x.harian).sort();
  const nilai = t => x.harian[t] || 0;
  const tujuh = Array.from({ length: 7 }, (_, i) => geser(hariIni, -1 - i)); // 7 hari terakhir tanpa hari ini
  const rata7 = tujuh.reduce((s, t) => s + nilai(t), 0) / 7;
  const budgetHarian = x.budget.reduce((s, b) => s + (b.harian || 0), 0);
  const kemarin = nilai(geser(hariIni, -1)), hariIniPakai = nilai(hariIni);
  // saldo
  let saldo = null, sumberSaldo = '', dasar = null;
  const kapan = c => new Date(c.waktu || c.created_at);
  const kal = catatan.filter(c => c.jenis === 'kalibrasi').sort((a, b) => kapan(b) - kapan(a))[0];
  if (x.saldoApi != null) { saldo = x.saldoApi; sumberSaldo = 'Meta (saldo prabayar, langsung dari akun)'; }
  else if (kal) {
    const tk = String(kal.tgl).slice(0, 10);
    const pakaiSesudah = hari.filter(t => t >= tk).reduce((s, t) => s + nilai(t), 0) - Number(kal.pakai_awal || 0);
    const topup = catatan.filter(c => c.jenis === 'topup' && kapan(c) > kapan(kal)).reduce((s, c) => s + Number(c.jumlah), 0);
    saldo = Number(kal.jumlah) + topup - Math.max(0, pakaiSesudah);
    sumberSaldo = `hitungan CRM: saldo ${tk} + top-up sesudahnya − pemakaian sesudahnya`;
    dasar = { tgl: tk, saldo: Number(kal.jumlah), topup, pakai: Math.max(0, pakaiSesudah) };
  }
  // Laju pemakaian untuk proyeksi. Normalnya diambil yang lebih besar antara budget harian aktif dan rata-rata 7 hari (aman/konservatif).
  // Tetapi bila budget baru saja DITURUNKAN, rata-rata 7 hari masih membawa budget lama sehingga perkiraan habis jadi terlalu cepat.
  // Meta & Google membatasi belanja rata-rata mingguan ≈ budget harian, jadi saat budget aktif jelas di bawah rata-rata 7 hari,
  // pakai budget baru + cadangan 10% (antisipasi hari ramai). Tidak dipakai bila ada campaign beranggaran total (lifetime) yang tak terhitung harian.
  const CADANGAN = 1.1;
  const adaTotal = x.budget.some(b => !(b.harian > 0));
  const budgetTurun = budgetHarian > 0 && !adaTotal && budgetHarian * CADANGAN < rata7;
  const laju = budgetTurun ? budgetHarian * CADANGAN : Math.max(budgetHarian, rata7);
  const lajuDari = budgetTurun ? 'budget' : (budgetHarian >= rata7 && budgetHarian > 0 ? 'budget-penuh' : 'rata7');
  const libur = new Set(atur.libur || []);
  // 1) SALDO (uang) — diisi lewat pengajuan dana, jadi dihitung mundur sebanyak lama proses (hari kerja)
  const habis = saldo != null && laju > 0 ? geser(hariIni, Math.max(0, Math.floor(saldo / laju))) : null;
  const sisaHari = saldo != null && laju > 0 ? saldo / laju : null;
  const ajukan = habis ? mundurKerja(habis, atur.leadHari, libur) : null;
  const lamaKalender = selisihHari(hariIni, majuKerja(hariIni, atur.leadHari, libur));
  const ambang = laju > 0 ? bulat(laju * lamaKalender) : null; // ajukan saat saldo ≤ ambang
  const refill = bulat(Math.max(laju * atur.targetHari, laju * (lamaKalender + atur.targetHari) - (saldo || 0)));
  // 2) BATAS BELANJA AKUN (Meta) — bukan uang; iklan berhenti saat tercapai. Menaikkan/menghapusnya instan, tanpa pengajuan.
  const capSisa = x.batasAkun ? x.batasAkun.sisa : null;
  const olehBatas = capSisa != null && saldo != null && capSisa < saldo;
  const habisBatas = capSisa != null && laju > 0 ? geser(hariIni, Math.max(0, Math.floor(capSisa / laju))) : null;
  const naikBatas = capSisa != null ? bulat((saldo || 0) + refill - capSisa) : 0; // agar batas tidak mendahului saldo + refill berikutnya

  const nilai_ = { merah: 3, kuning: 2, hijau: 1, belum: 0 };
  let status = 'belum', pesan = 'Catat saldo saat ini dulu (lihat halaman Billing / Penagihan) supaya CRM bisa menghitung.';
  if (!x.aktif) { status = 'merah'; pesan = 'Akun iklan TIDAK AKTIF di platform — cek pembayaran / pembatasan akun.'; }
  else if (saldo != null) {
    if (saldo <= laju * 0.5) { status = 'merah'; pesan = 'Saldo hampir/sudah habis — iklan bisa berhenti hari ini.'; }
    else if (ajukan <= hariIni) { status = 'merah'; pesan = `Ajukan refill SEKARANG — saldo diperkirakan habis ${habis}.`; }
    else if (jumlahKerja(hariIni, ajukan, libur) <= atur.peringatanHari) { status = 'kuning'; pesan = `Siapkan pengajuan refill — paling lambat ${ajukan} (saldo habis ±${habis}).`; }
    else { status = 'hijau'; pesan = `Aman — ajukan refill paling lambat ${ajukan} (saldo habis ±${habis}).`; }
    if (habisBatas && (olehBatas || selisihHari(hariIni, habisBatas) <= 14)) { // batas belanja akun akan menghentikan iklan lebih dulu / dalam 2 minggu
      const sBatas = capSisa <= laju * 1.5 || selisihHari(hariIni, habisBatas) <= 3 ? 'merah' : selisihHari(hariIni, habisBatas) <= 10 ? 'kuning' : 'hijau';
      if (nilai_[sBatas] > nilai_[status]) status = sBatas;
      pesan += ` · Batas belanja akun tercapai ±${habisBatas} (iklan berhenti walau saldo ada) — naikkan/hapus di Penagihan sebelum tanggal itu.`;
    }
  }
  const henti = budgetHarian > 0 && kemarin === 0 && x.aktif;
  return { saldo, sumberSaldo, dasar, olehBatas, habisBatas, naikBatas, ambang, lamaKalender, budgetHarian, rata7, kemarin, hariIniPakai, laju, lajuDari, sisaHari, habis, ajukan, status, pesan, henti, refill,
    grafik: Array.from({ length: 14 }, (_, i) => { const t = geser(hariIni, -13 + i); return { tgl: t, pakai: Math.round(nilai(t)) }; }) };
}

export async function ringkasSaldo(sql) {
  await siapkanSaldo(sql);
  const atur = await bacaAtur(sql), hariIni = tglJkt();
  const email = await sinkronEmailGoogle(sql).catch(e => ({ aktif: true, galat: e.message }));
  const semuaCatat = await sql`SELECT id, platform, akun, jenis, tgl::text AS tgl, jumlah::float AS jumlah, pakai_awal::float AS pakai_awal, catatan, oleh, created_at, waktu, ext_id FROM dm_saldo ORDER BY COALESCE(waktu, created_at) DESC`;
  const tertua = semuaCatat.filter(c => c.jenis === 'kalibrasi').reduce((m, c) => (c.tgl < m ? c.tgl : m), geser(hariIni, -13));
  const dari = tertua < geser(hariIni, -90) ? geser(hariIni, -90) : tertua;
  const akun = [];
  if (tokenAds()) {
    for (const a of await daftarAkun().catch(() => [])) {
      const cat = semuaCatat.filter(c => c.platform === 'meta' && c.akun === a.id);
      try {
        const x = await dataMeta(a, dari, hariIni);
        const naik = await deteksiTopupMeta(sql, a.id, x, hariIni).catch(() => null);
        if (naik) cat.unshift(naik);
        akun.push({ platform: 'meta', id: a.id, project: a.project, ...x, ...proyeksi(x, cat, atur, hariIni), catatan: cat.slice(0, 15) });
      }
      catch (e) { akun.push({ platform: 'meta', id: a.id, project: a.project, nama: a.nama, galat: e.message, catatan: cat.slice(0, 15), status: 'belum', budget: [], grafik: [] }); }
    }
  }
  for (const id of AKUN_IKLAN()) {
    const cat = semuaCatat.filter(c => c.platform === 'google' && c.akun === id);
    try { const x = await dataGoogle(sql, id, dari, hariIni); akun.push({ platform: 'google', id: formatId(id), idAngka: id, project: 'BIO DISTRICT', ...x, ...proyeksi(x, cat, atur, hariIni), catatan: cat.slice(0, 15),
      gmail: email.aktif, galatEmail: email.galat || '', emailPeringatan: (email.peringatan || []).find(p => !p.akun || p.akun === id) || null, topupBaru: (email.baru || []).filter(b => b.akun === id) }); }
    catch (e) { akun.push({ platform: 'google', id: formatId(id), idAngka: id, nama: 'Google Ads', galat: e.message, catatan: cat.slice(0, 15), status: 'belum', budget: [], grafik: [] }); }
  }
  return { hariIni, atur, akun, gmail: !!email.aktif };
}

// ---------- top-up otomatis ----------
const BULAN = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5, jul: 6, aug: 7, agu: 7, agt: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11 };
function tglDariTeks(t) { // "on Nov 25, 2026" / "pada 25 Nov 2026"
  let m = String(t).match(/\b([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})/);
  if (m && BULAN[m[1].toLowerCase()] != null) return `${m[3]}-${String(BULAN[m[1].toLowerCase()] + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  m = String(t).match(/\b(\d{1,2}) ([A-Za-z]{3})[a-z]*\.? (\d{4})/);
  if (m && BULAN[m[2].toLowerCase()] != null) return `${m[3]}-${String(BULAN[m[2].toLowerCase()] + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}
// Google Ads (pembayaran manual): baca email "We've received your payment for 198-956-7256 … IDR 5,000,000 was applied … on Nov 25, 2026"
// dari kotak masuk akun yang menyambungkan Google Ads, lalu catat sebagai top-up (sekali per email). Hanya email dari Google yang dicari.
export async function sinkronEmailGoogle(sql) {
  if (!(await bisaGmail(sql))) return { aktif: false };
  await siapkanSaldo(sql);
  const akunKita = new Set(AKUN_IKLAN());
  const q = encodeURIComponent('from:(payments-noreply@google.com OR ads-noreply@google.com OR google.com) ("received your payment" OR "menerima pembayaran") newer_than:120d');
  const daftar = (await gmail(sql, `messages?q=${q}&maxResults=25`)).messages || [];
  const sudah = new Set((await sql`SELECT ext_id FROM dm_saldo WHERE ext_id LIKE 'gmail:%'`).map(r => r.ext_id));
  const baru = [];
  for (const m of daftar) {
    if (sudah.has('gmail:' + m.id)) continue;
    const d = await gmail(sql, `messages/${m.id}?format=metadata&metadataHeaders=Subject`);
    const subjek = (d.payload?.headers || []).find(h => h.name === 'Subject')?.value || '', teks = subjek + ' ' + (d.snippet || '');
    const akun = (teks.match(/(\d{3}-\d{3}-\d{4})/) || [])[1]?.replace(/-/g, '');
    const jml = angkaDariTeks((teks.match(/(?:IDR|Rp)\s?[\d.,]+/i) || [])[0]);
    if (!akun || !akunKita.has(akun) || !(jml > 0)) continue;
    const masuk = new Date(Number(d.internalDate) || Date.now());
    const tgl = tglDariTeks(d.snippet || '') || tglJkt(masuk);
    const [r] = await sql`INSERT INTO dm_saldo (platform, akun, jenis, tgl, jumlah, pakai_awal, catatan, oleh, ext_id, waktu)
      VALUES ('google', ${akun}, 'topup', ${tgl}, ${jml}, 0, ${'otomatis dari email Google: ' + subjek.slice(0, 120)}, 'otomatis', ${'gmail:' + m.id}, ${masuk.toISOString()})
      ON CONFLICT (ext_id) WHERE ext_id IS NOT NULL DO NOTHING RETURNING id`;
    if (r) baru.push({ akun, jumlah: jml, tgl });
  }
  // peringatan saldo dari Google (3 hari terakhir)
  const q2 = encodeURIComponent('from:google.com ("balance is exhausted" OR "running low" OR "funds are running low" OR "saldo akun" OR "saldo Anda") newer_than:3d');
  const pr = (await gmail(sql, `messages?q=${q2}&maxResults=3`).catch(() => ({}))).messages || [];
  const peringatan = [];
  for (const m of pr.slice(0, 2)) {
    const d = await gmail(sql, `messages/${m.id}?format=metadata&metadataHeaders=Subject`).catch(() => null); if (!d) continue;
    const subjek = (d.payload?.headers || []).find(h => h.name === 'Subject')?.value || '';
    peringatan.push({ subjek, tgl: tglJkt(new Date(Number(d.internalDate) || Date.now())), akun: ((subjek + ' ' + d.snippet).match(/(\d{3}-\d{3}-\d{4})/) || [])[1]?.replace(/-/g, '') || null });
  }
  return { aktif: true, baru, peringatan };
}

// Meta prabayar: saldo dibaca langsung. Bila saldo naik melebihi pemakaian yang terjadi sejak pembacaan terakhir → catat top-up (perkiraan).
// Ambang dibuat besar (≥ Rp300rb dan ≥ 2× pemakaian harian) karena Meta memotong saldo prabayar secara berkala, bukan per menit.
async function deteksiTopupMeta(sql, akun, x, hariIni) {
  if (x.saldoApi == null) return null;
  const kunci = 'dm_saldo_meta';
  const [r] = await sql`SELECT items FROM settings WHERE key = ${kunci}`.catch(() => []);
  const semua = r?.items || {}, lama = semua[akun];
  const pakaiHariIni = x.harian[hariIni] || 0;
  semua[akun] = { saldo: x.saldoApi, tgl: hariIni, pakai: pakaiHariIni, waktu: new Date().toISOString() };
  await sql`INSERT INTO settings (key, items) VALUES (${kunci}, ${JSON.stringify(semua)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(semua)}`;
  if (!lama) return null;
  let pakaiAntara = lama.tgl === hariIni ? pakaiHariIni - (lama.pakai || 0) : (x.harian[lama.tgl] || 0) - (lama.pakai || 0);
  if (lama.tgl < hariIni) for (const [t, v] of Object.entries(x.harian)) if (t > lama.tgl && t <= hariIni) pakaiAntara += v;
  const naik = x.saldoApi - (lama.saldo - Math.max(0, pakaiAntara));
  const rata = Object.values(x.harian).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(x.harian).length);
  if (!(naik > Math.max(300000, 2 * rata))) return null;
  const jml = Math.round(naik / 1000) * 1000;
  const [baris] = await sql`INSERT INTO dm_saldo (platform, akun, jenis, tgl, jumlah, pakai_awal, catatan, oleh, ext_id, waktu)
    VALUES ('meta', ${akun}, 'topup', ${hariIni}, ${jml}, 0, ${'otomatis: saldo Meta naik ±' + jml.toLocaleString('id-ID') + ' (perkiraan, dari ' + Math.round(lama.saldo).toLocaleString('id-ID') + ' ke ' + Math.round(x.saldoApi).toLocaleString('id-ID') + ')'}, 'otomatis', ${'meta-naik:' + akun + ':' + Date.now()}, now())
    RETURNING id, platform, akun, jenis, tgl::text AS tgl, jumlah::float AS jumlah, catatan, oleh, created_at, waktu`;
  return baris || null;
}

// Catat saldo saat ini (kalibrasi) atau top-up. pakai_awal = pemakaian hari itu yang sudah terjadi saat dicatat (supaya tidak dihitung dua kali).
export async function catatSaldo(sql, b, oleh) {
  await siapkanSaldo(sql);
  const platform = b.platform === 'google' ? 'google' : 'meta', akun = String(b.akun || '').replace(/[^0-9]/g, '');
  const jenis = b.jenis === 'topup' ? 'topup' : 'kalibrasi', jumlah = Math.round(Number(String(b.jumlah).replace(/[^0-9]/g, '')));
  if (!akun) throw new Error('Akun belum dipilih');
  if (!(jumlah >= 0) || (jenis === 'topup' && !jumlah)) throw new Error('Jumlah belum diisi');
  const hariIni = tglJkt(), tgl = /^\d{4}-\d{2}-\d{2}$/.test(b.tgl || '') ? b.tgl : hariIni;
  if (tgl > hariIni) throw new Error('Tanggal tidak boleh di masa depan');
  // pakai_awal: pemakaian pada tanggal saldo yang SUDAH terpotong dari saldo yang dicatat.
  //   dicatat hari ini → pemakaian hari ini sampai saat ini · tanggal lampau (saldo akhir hari) → pemakaian penuh hari itu
  let pakaiAwal = 0;
  if (jenis === 'kalibrasi') {
    try {
      if (platform === 'meta') {
        const r = await mGet(`act_${akun}/insights`, { level: 'account', fields: 'spend', ...(tgl === hariIni ? { date_preset: 'today' } : { time_range: JSON.stringify({ since: tgl, until: tgl }) }) });
        pakaiAwal = Number(r.data?.[0]?.spend) || 0;
      } else {
        const r = await cari(sql, akun, `SELECT metrics.cost_micros FROM customer WHERE segments.date = '${tgl}'`);
        pakaiAwal = r.reduce((s, x) => s + Number(x.metrics.costMicros || 0) / 1e6, 0);
      }
    } catch {
      const r = await sql`SELECT COALESCE(SUM(spend),0)::float AS s FROM mi_ads WHERE created_by = ${platform === 'meta' ? 'auto-meta' : 'auto-gads'} AND tgl::date = ${tgl}::date`.catch(() => [{ s: 0 }]);
      pakaiAwal = Number(r[0]?.s) || 0;
    }
  }
  const waktu = tgl === hariIni ? new Date().toISOString() : new Date(tgl + 'T23:59:59+07:00').toISOString(); // tanggal lampau = akhir hari itu
  const [r] = await sql`INSERT INTO dm_saldo (platform, akun, jenis, tgl, jumlah, pakai_awal, catatan, oleh, waktu)
    VALUES (${platform}, ${akun}, ${jenis}, ${tgl}, ${jumlah}, ${pakaiAwal}, ${String(b.catatan || '').slice(0, 200) || null}, ${oleh || null}, ${waktu}) RETURNING id`;
  return { id: r.id, jenis, jumlah, tgl, platform, akun };
}
export async function hapusSaldo(sql, id) {
  await siapkanSaldo(sql);
  const [r] = await sql`DELETE FROM dm_saldo WHERE id = ${Number(id)} RETURNING platform, akun, jenis, jumlah::float AS jumlah, tgl::text AS tgl`;
  if (!r) throw new Error('Catatan tidak ditemukan');
  return r;
}
