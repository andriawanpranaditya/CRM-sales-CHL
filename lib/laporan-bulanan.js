import { halamanSeoBaru, ringkasHalamanBaru } from './seo';
// ===== Laporan Bulanan Sales & Marketing (menu Laporan → Laporan Bulanan) =====
// Dibuat tiap awal bulan untuk bulan sebelumnya: kinerja sales, kinerja marketing, penjualan, dan prospek yang bisa di-closing bulan ini.
// Aturan hitung mengikuti laporan lain di CRM:
//  · Lead = lead masuk pada bulan laporan (tanggal lead), tanpa data impor buku penjualan
//  · Booking diakui pada TANGGAL BOOKING dan hanya Booking yang masih berjalan (tidak Batal sesudahnya) — idBookingAktif
//  · Reserved BELUM diakui penjualan · Batal "ganti kontrak" tidak dihitung sebagai batal
//  · Penjualan per sales memakai penanggungKinerja (agent Bio → Esteem, agent Permai → LJH, nama lengkap → akun)
//  · Visitor = aturan menu Janjian & Visitor (hitungVisitor)
//  · Lead marketing = aturan Head of S&M 30 Nov 2026 (input Marcom / campaign / kanal iklan / walk in dari iklan-banner / tanpa keterangan)
// Prospek closing dihitung LANGSUNG per hari laporan dibuka (bukan per akhir bulan), karena dipakai untuk bulan berjalan.
import { hitungVisitor } from './janjian';
import { ringkasFollowUp } from './ringkas-fu';
import { penanggungKinerja } from './sales-kinerja';
import { idBookingAktif } from './penjualan-aktif';
import { kanalLead } from './presentasi-marketing';
import { ambilTarget } from './target-sales';
import { PROMO, PROGRAM_BIO, PROGRAM_PERMAI } from './presentasi';
import { ambilCfg } from './distribusi-lead';
import { batalDianulir } from './batal-dianulir';
import { analisaCampaign } from './campaign-kreatif';
import { periodeLaporan } from './periode-laporan';
import { TAHUN_RENCANA, ambilTargetTahunan, targetDefault, hitungTargetLead, ambilMixKanal } from './target-lead';
import { ALASAN_DROP_DINI, ALASAN_DROP_LAIN, ALASAN_TUNTAS } from './fuwajib';

// Project sales in-house bila kolom project akun di menu Pengguna masih kosong (ketetapan Head of S&M, 8 Des 2026).
// Isi project akun di menu Pengguna tetap yang utama.
// Akun uji coba / dummy (mis. akun "Tes") — datanya tidak ikut laporan. Tambahkan nama/username lain di sini bila perlu.
export const AKUN_UJI = ['tes', 'test', 'dummy', 'coba'];
const rapatNama = x => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const akunUji = x => AKUN_UJI.includes(rapatNama(x));
export const SALES_PROJECT = { icha: 'PERMAI INDAH', richa: 'PERMAI INDAH', della: 'PERMAI INDAH', dela: 'PERMAI INDAH' };

const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const tgl = v => !v ? '' : (v instanceof Date ? new Date(v.getTime() + 7 * 3600000).toISOString().slice(0, 10) : String(v).slice(0, 10));
const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const selisih = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const POLA_MKT = /(facebook|instagram|google|tiktok|website|meta|marketplace|banner|spanduk|billboard|baliho|pameran|event)/i;
const WARM_PLUS = ['Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'];
const SELESAI = ['Drop', 'Lost', 'Batal', 'Booking', 'Closing'];

// Periode laporan: bulan + tanggal potong (s.d.). Tanggal potong sebelum akhir bulan = laporan bulan berjalan (belum tutup buku),
// dipakai bila laporan dipresentasikan sebelum bulan berakhir. Pembanding = bulan sebelumnya pada rentang hari yang sama.
const hariMinggu = t => new Date(t + 'T00:00:00Z').getUTCDay() === 0;
function hariKerja(dari, akhir, sampai) { // Senin–Sabtu
  let total = 0, lewat = 0;
  for (let t = dari; t <= akhir; t = geser(t, 1)) if (!hariMinggu(t)) { total++; if (t <= sampai) lewat++; }
  return { total, lewat, sisa: total - lewat };
}
export function batasBulan(bulan, potong) {
  const kini = hariIniWIB();
  const b = /^\d{4}-\d{2}$/.test(bulan || '') ? bulan : kini.slice(0, 7);
  const [y, m] = b.split('-').map(Number);
  const akhir = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const dari = b + '-01';
  let sampai = akhir < kini ? akhir : kini;
  if (/^\d{4}-\d{2}-\d{2}$/.test(potong || '') && potong >= dari && potong < sampai) sampai = potong;
  const sebelum = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  return { bulan: b, dari, sampai, akhir, berjalan: sampai < akhir, sebelum, kini, hk: hariKerja(dari, akhir, sampai) };
}

const isMkt = l => {
  const s = String(l.sumber || ''), w = String(l.walkin_info || ''), walk = /walk/i.test(s);
  return l.creator_role === 'markom' || !!String(l.campaign || '').trim() || !s.trim() || (!walk && POLA_MKT.test(s)) || (walk && (POLA_MKT.test(w) || !w.trim()));
};

// ---------- Kategori alasan drop (pilihan baku di form FU; teks bebas → "alasan lain") ----------
export const TANPA_ALASAN = 'Alasan tidak diisi', ALASAN_LAIN = 'Alasan lain (ditulis bebas)';
const ALASAN_BAKU = [...ALASAN_DROP_DINI, ...ALASAN_DROP_LAIN, ALASAN_TUNTAS];
export function kategoriAlasan(a) {
  const t = String(a || '').replace(/\s+/g, ' ').trim();
  if (!t) return TANPA_ALASAN;
  const baku = ALASAN_BAKU.find(x => t.toLowerCase().startsWith(x.toLowerCase()));
  if (baku) return baku;
  if (/^janji(an)? temu batal|janjian .* batal/i.test(t)) return 'Janji temu batal';
  if (/tidak (ada )?(respon|balas)|no respon|tidak merespon/i.test(t)) return 'Tidak ada respon';
  return ALASAN_LAIN;
}
export const raporRespon = p => p == null ? '—' : p >= 90 ? 'Sangat baik' : p >= 80 ? 'Baik' : p >= 60 ? 'Cukup' : 'Perlu perbaikan';

// ---------- Angka satu periode (dipakai bulan laporan & bulan pembanding) ----------
export async function hitungPeriode(sql, { dari, sampai, pp, akun, users }) {
  const projOk = p => pp.includes(p);
  // Lead masuk
  let leads = [];
  try {
    leads = await sql`SELECT l.lead_code, l.tgl::text AS tgl, l.nama, l.status, l.sales, l.sumber, l.walkin_info, l.campaign, l.created_by, l.project, l.l2_at,
        u.role AS creator_role, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS campaign_tujuan
      FROM leads l LEFT JOIN users u ON u.username = l.created_by LEFT JOIN mi_campaigns mc ON lower(mc.nama) = lower(l.campaign)
      WHERE l.project = ANY(${pp}::text[]) AND l.tgl >= ${dari}::date AND l.tgl <= ${sampai}::date AND COALESCE(l.sumber, '') NOT ILIKE 'import%'`;
  } catch {
    leads = await sql`SELECT l.lead_code, l.tgl::text AS tgl, l.nama, l.status, l.sales, l.sumber, l.walkin_info, l.campaign, l.created_by, l.project, NULL AS l2_at,
        u.role AS creator_role, '' AS platform
      FROM leads l LEFT JOIN users u ON u.username = l.created_by
      WHERE l.project = ANY(${pp}::text[]) AND l.tgl >= ${dari}::date AND l.tgl <= ${sampai}::date AND COALESCE(l.sumber, '') NOT ILIKE 'import%'`.catch(() => []);
  }
  // Data akun uji (dummy) tidak ikut laporan
  const uji = new Set(users.filter(u => akunUji(u.name) || akunUji(u.username)).flatMap(u => [u.name, u.username]));
  const bukanUji = (...x) => !x.some(v => v && uji.has(v));
  leads = leads.filter(l => bukanUji(l.sales, l.created_by));
  leads.forEach(l => { l.mkt = isMkt(l); l.kanal = kanalLead(l); });

  // Transaksi: semua riwayat lead yang punya transaksi di bulan ini (agar aturan Booking aktif / batal tepat)
  try { await sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS ganti_kontrak boolean`; } catch {}
  const trxAll = await sql`
    SELECT t.id, t.lead_code, t.jenis, t.tgl::text AS tgl, COALESCE(t.unit, '') AS unit, COALESCE(NULLIF(t.project, ''), l.project, '') AS project,
      COALESCE(NULLIF(t.nilai_jual, 0), t.nilai, 0)::numeric AS nilai_jual, COALESCE(t.nilai, 0)::numeric AS nilai_bf, COALESCE(t.ganti_kontrak, false) AS gk,
      COALESCE(t.bayar, '') AS bayar, l.nama, l.sales, l.sumber, l.walkin_info, l.campaign, l.created_by, l.tgl::text AS lead_tgl, u.role AS creator_role
    FROM transactions t JOIN leads l ON l.lead_code = t.lead_code LEFT JOIN users u ON u.username = l.created_by
    WHERE t.lead_code IN (SELECT t2.lead_code FROM transactions t2 JOIN leads l2 ON l2.lead_code = t2.lead_code
      WHERE t2.tgl >= ${dari}::date AND t2.tgl <= ${sampai}::date AND COALESCE(NULLIF(t2.project, ''), l2.project, '') = ANY(${pp}::text[]))`.catch(e => { console.error('laporan trx', e); return []; });
  for (let i = trxAll.length - 1; i >= 0; i--) if (batalDianulir(trxAll[i]) || !bukanUji(trxAll[i].sales, trxAll[i].created_by)) trxAll.splice(i, 1); // pembatalan dianulir & data akun uji
  const aktif = idBookingAktif(trxAll);
  const diBulan = t => t.tgl >= dari && t.tgl <= sampai && projOk(t.project);
  const penanggung = t => penanggungKinerja({ project: t.project, sales: t.sales, tgl: t.tgl }, akun) || '(tanpa sales)';
  const kunci = t => t.lead_code + '|' + t.unit;
  const booking = trxAll.filter(t => ['Booking', 'Closing'].includes(t.jenis) && diBulan(t) && aktif.has(t.id))
    .map(t => ({ ...t, nilai: Number(t.nilai_jual) || 0, penjual: penanggung(t), mkt: isMkt(t), kanal: kanalLead(t),
      hari: t.lead_tgl ? Math.max(0, selisih(t.tgl, t.lead_tgl)) : null,
      dariReserved: trxAll.find(r => r.jenis === 'Reserved' && kunci(r) === kunci(t) && r.tgl <= t.tgl)?.tgl || '' }));
  const reserved = trxAll.filter(t => t.jenis === 'Reserved' && diBulan(t))
    .map(t => { const lanjut = trxAll.filter(x => kunci(x) === kunci(t) && x.tgl >= t.tgl && x.id !== t.id && x.jenis !== 'Reserved').sort((a, b) => a.tgl.localeCompare(b.tgl) || a.id - b.id).at(-1);
      return { ...t, nilai: Number(t.nilai_bf) || 0, penjual: penanggung(t), akhir: lanjut ? lanjut.jenis : 'Reserved' }; });
  const batal = trxAll.filter(t => t.jenis === 'Batal' && diBulan(t) && !t.gk).map(t => ({ ...t, penjual: penanggung(t) }));

  // Follow up sales di bulan ini (bukan Marcom, bukan pesan otomatis, bukan catatan oper)
  const fu = await sql`SELECT f.lead_code, f.tgl::text AS tgl, f.created_by, f.balas, u.name AS nama_user, u.role
    FROM followups f JOIN leads l ON l.lead_code = f.lead_code LEFT JOIN users u ON u.username = f.created_by
    WHERE l.project = ANY(${pp}::text[]) AND f.tgl >= ${dari}::date AND f.tgl <= ${sampai}::date
      AND COALESCE(f.created_by, '') <> 'auto-wa' AND COALESCE(f.detail, '') NOT LIKE 'Leads to Sales%'`.then(r => r.filter(f => bukanUji(f.created_by))).catch(() => []);
  // Lead Marcom yang dioper bulan ini: sudah di-follow up sales atau belum (untuk slide serah terima)
  const kodeOper = leads.filter(l => l.sales).map(l => l.lead_code);
  const fuPertama = kodeOper.length ? await sql`SELECT f.lead_code, min(f.tgl)::text AS tgl FROM followups f LEFT JOIN users u ON u.username = f.created_by
      WHERE f.lead_code = ANY(${kodeOper}::text[]) AND COALESCE(u.role, '') <> 'markom' AND COALESCE(f.created_by, '') <> 'auto-wa'
        AND COALESCE(f.detail, '') NOT LIKE 'Leads to Sales%' GROUP BY f.lead_code`.catch(() => []) : [];
  const fuPertamaMap = Object.fromEntries(fuPertama.map(r => [r.lead_code, r.tgl]));
  // Respon lead = data menu Distribusi Lead (alarm batas respon): setiap lead yang dibagi / dioper ke sales, kapan direspon
  // (FU / WA / telepon / janji temu), atau dialihkan karena lewat batas. Aturan hitung sama dengan menu Distribusi Lead.
  // Rapor respon (Head of S&M, 8 Des 2026): direspon ≤ 10 menit (batas sebelum dialihkan) = rapor bagus; target ideal tetap ≤ 5 menit.
  let dist = [], batasRespon = 5, batasBagus = 10;
  try {
    const cfg = await ambilCfg(sql); batasRespon = Number(cfg.batas_respon) || 5; batasBagus = Number(cfg.batas_oper) || 10;
    dist = await sql`SELECT d.lead_code, d.sales, d.status, d.detik_respon FROM lead_distribusi d
      WHERE d.sales <> '' AND d.project = ANY(${pp}::text[]) AND (d.mulai + interval '7 hours')::date >= ${dari}::date AND (d.mulai + interval '7 hours')::date <= ${sampai}::date`;
    dist = dist.filter(x => bukanUji(x.sales));
  } catch (e) { dist = []; }
  const statDist = rows => { const r = rows.filter(x => x.status !== 'dipindah'), selesai = r.filter(x => ['direspon', 'dialihkan'].includes(x.status));
    const res = r.filter(x => x.status === 'direspon' && x.detik_respon != null);
    return { diterima: r.length, selesai: selesai.length, tepat: res.filter(x => x.detik_respon <= batasBagus * 60).length, ideal: res.filter(x => x.detik_respon <= batasRespon * 60).length, direspon: res.length,
      dialihkan: r.filter(x => x.status === 'dialihkan').length, menunggu: r.filter(x => x.status === 'menunggu').length,
      rata: res.length ? Math.round(res.reduce((a, x) => a + x.detik_respon, 0) / res.length) : null }; };
  // Janji temu dibuat bulan ini & visitor
  const janji = await sql`SELECT j.lead_code, j.sales, j.status FROM janjian j
    WHERE j.project = ANY(${pp}::text[]) AND (j.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${dari}::date
      AND (j.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${sampai}::date AND COALESCE(j.jenis, '') NOT ILIKE 'kunjungan agent%'`.then(r => r.filter(j => bukanUji(j.sales))).catch(() => []);
  let vis = [];
  try { vis = (await hitungVisitor(sql, { dari, sampai, pp })).filter(v => v.hitung && bukanUji(v.sales, v.lead_by)); } catch (e) { console.error('laporan visitor', e); }
  const datangSet = new Set(vis.map(v => v.lead_code));
  // Drop bulan ini — satu lead dihitung sekali (Drop terakhir di periode). Tanpa "riwayat perkiraan" (Drop lama yang tanggal & alasannya tidak diketahui).
  // Posisi: Marcom (lead belum dioper / di-drop akun Marcom) atau sales.
  const drop = await sql`SELECT DISTINCT ON (s.lead_code) s.lead_code, COALESCE(NULLIF(s.sales_saat, ''), '') AS sales_saat, COALESCE(NULLIF(s.sales_saat, ''), l.sales, '') AS sales,
      COALESCE(s.alasan, '') AS alasan, COALESCE(s.oleh, '') AS oleh, COALESCE(u.role, '') AS oleh_role
    FROM lead_status_log s JOIN leads l ON l.lead_code = s.lead_code LEFT JOIN users u ON u.username = s.oleh
    WHERE s.ke = 'Drop' AND s.tgl >= ${dari}::date AND s.tgl <= ${sampai}::date AND l.project = ANY(${pp}::text[])
      AND COALESCE(s.alasan, '') NOT LIKE '%(riwayat%' AND COALESCE(l.sumber, '') NOT ILIKE 'import%'
    ORDER BY s.lead_code, s.created_at DESC`.then(r => r.filter(d => bukanUji(d.sales, d.oleh))).catch(() => []);
  drop.forEach(d => { d.posisi = !d.sales_saat || d.oleh_role === 'markom' ? 'Marcom' : 'Sales'; d.kategori = kategoriAlasan(d.alasan); });

  // ---- Per sales — hanya sales project ini: project akun (menu Pengguna) → bila kosong, ketetapan SALES_PROJECT → bila tetap kosong, tampil bila ada aktivitas
  const rapat = x => String(x || '').toLowerCase().replace(/[^a-z]/g, '');
  const projectSales = u => (Array.isArray(u.projects) && u.projects.length ? u.projects : SALES_PROJECT[rapat(u.name)] ? [SALES_PROJECT[rapat(u.name)]] : null);
  const userByName = Object.fromEntries(users.map(u => [u.name, u]));
  const salesAkun = users.filter(u => u.role === 'sales' && u.active !== false);
  const milikProject = u => { const p = projectSales(u); return p ? pp.some(x => p.includes(x)) : null; }; // true / false / null (tidak diketahui)
  const daftarNama = [...new Set([...salesAkun.map(u => u.name), ...dist.map(x => x.sales), ...booking.map(b => b.penjual), ...reserved.map(r => r.penjual)])].filter(n => n && bukanUji(n));
  const perSales = daftarNama.map(nama => {
    const u = userByName[nama];
    const d = statDist(dist.filter(x => x.sales === nama));
    const vSales = vis.filter(v => v.sales === nama);
    const bk = booking.filter(b => b.penjual === nama);
    return {
      nama, akun: !!u, milik: u ? milikProject(u) : null, peran: u ? (u.lead_agent ? 'Lead agent' : 'Sales in-house') : 'Agent / eksternal',
      leadTerima: d.diterima, responSelesai: d.selesai, responTepat: d.tepat, responIdeal: d.ideal, dialihkan: d.dialihkan, rataRespon: d.rata, aktif: u ? u.active !== false : true,
      leadMandiri: u ? leads.filter(l => l.created_by === u.username && !/^(walk|import)/i.test(l.sumber || '')).length : 0,
      fu: u ? fu.filter(f => f.created_by === u.username).length : 0,
      fuBalas: u ? fu.filter(f => f.created_by === u.username && f.balas === true).length : 0,
      janji: janji.filter(j => j.sales === nama).length,
      visitor: vSales.length,
      reserved: reserved.filter(r => r.penjual === nama).length,
      booking: bk.length, nilai: bk.reduce((a, b) => a + b.nilai, 0),
      drop: drop.filter(d => d.sales === nama).length,
    };
  }).filter(s => s.booking || s.reserved
    || (s.milik === true && (s.aktif || s.leadTerima || s.fu || s.janji || s.visitor))
    || (s.milik === null && (s.leadTerima || s.fu || s.janji || s.visitor)))
    .sort((a, b) => b.booking - a.booking || b.nilai - a.nilai || b.visitor - a.visitor || b.leadTerima - a.leadTerima);
  const distTotal = statDist(dist);

  // ---- Marketing: biaya bulan ini (iklan API, entri manual tidak dobel + amortisasi)
  let biayaRows = [];
  try {
    const ads = await sql`
      SELECT a.campaign, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan, mc.project,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.klik, 0))::int AS klik
      FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
      WHERE a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date
        AND NOT (COALESCE(a.sumber, 'manual') = 'manual'
          AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
      GROUP BY 1, 2, 3, 4`;
    biayaRows = ads.map(a => ({ campaign: a.campaign, platform: a.platform, tujuan: a.tujuan, biaya: Number(a.spend) || 0, impresi: Number(a.impresi) || 0, klik: a.klik || 0, iklan: true }));
  } catch {}
  try {
    const amort = await sql`SELECT a.campaign, a.total, a.mulai::text AS mulai, a.bulan, COALESCE(c.platform, '') AS platform, COALESCE(c.tujuan, '') AS tujuan
      FROM mi_amort a JOIN mi_campaigns c ON c.nama = a.campaign AND c.project = ANY(${pp}::text[])`;
    // Setiap bulan dalam rentang (laporan bulanan = 1 bulan; dasar target tahunan = banyak bulan)
    const daftarBln = []; { let m = dari.slice(0, 7); while (m <= sampai.slice(0, 7)) { daftarBln.push(m); const [y, mo] = m.split('-').map(Number); m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; } }
    for (const a of amort) {
      const n = Math.max(1, Number(a.bulan) || 1), tot = Number(a.total) || 0, dasar = Math.floor(tot / n);
      const [yy, mm] = String(a.mulai).slice(0, 7).split('-').map(Number);
      let biayaA = 0;
      for (const blnIni of daftarBln) {
        const [yb, mb] = blnIni.split('-').map(Number);
        const i = (yb - yy) * 12 + (mb - mm);
        if (i < 0 || i >= n) continue;
        const porsi = i === n - 1 ? tot - dasar * (n - 1) : dasar;
        const jmlHari = Number(new Date(Date.UTC(yb, mb, 0)).toISOString().slice(8, 10));
        const hari = blnIni === sampai.slice(0, 7) ? Number(sampai.slice(8, 10)) : jmlHari;
        biayaA += Math.round(porsi * Math.min(hari, jmlHari) / jmlHari);
      }
      if (biayaA) biayaRows.push({ campaign: a.campaign, platform: a.platform, tujuan: a.tujuan, biaya: biayaA, impresi: 0, klik: 0, iklan: false });
    }
  } catch {}
  const kanalBiaya = p => /meta|facebook|instagram/i.test(p || '') ? 'Meta Ads (FB/IG)' : /google/i.test(p || '') ? 'Google Ads' : /tiktok/i.test(p || '') ? 'TikTok'
    : /offline|banner|event|billboard/i.test(p || '') ? 'Media offline (banner/billboard)' : /website/i.test(p || '') ? 'Website' : 'Lainnya';
  const trxLeadSet = new Set(trxAll.filter(t => ['Reserved', 'Booking', 'Closing'].includes(t.jenis)).map(t => t.lead_code));
  const l2 = l => WARM_PLUS.includes(l.status) || !!l.l2_at || /walk/i.test(l.sumber || '') || trxLeadSet.has(l.lead_code);
  const mk = leads.filter(l => l.mkt);
  const K = {};
  const kn = k => (K[k] = K[k] || { kanal: k, lead: 0, l2: 0, datang: 0, booking: 0, nilai: 0, biaya: 0 });
  biayaRows.forEach(x => { kn(kanalBiaya(x.platform)).biaya += x.biaya; });
  mk.forEach(l => { const r = kn(l.kanal); r.lead++; if (l2(l)) r.l2++; if (datangSet.has(l.lead_code) || /walk/i.test(l.sumber || '')) r.datang++; });
  const bookMkt = booking.filter(b => b.mkt);
  bookMkt.forEach(b => { const r = kn(b.kanal); r.booking++; r.nilai += b.nilai; });
  const kanal = Object.values(K).filter(r => r.lead || r.booking || r.biaya).sort((a, b) => b.lead - a.lead || b.biaya - a.biaya);
  const C = {};
  biayaRows.forEach(x => { const c = C[x.campaign.toLowerCase()] || (C[x.campaign.toLowerCase()] = { nama: x.campaign, platform: x.platform, tujuan: x.tujuan || '', biaya: 0, klik: 0, impresi: 0, lead: 0, l2: 0, booking: 0 }); c.biaya += x.biaya; c.klik += Number(x.klik) || 0; c.impresi += Number(x.impresi) || 0; if (!c.tujuan && x.tujuan) c.tujuan = x.tujuan; });
  mk.filter(l => l.campaign).forEach(l => { const c = C[l.campaign.toLowerCase()] || (C[l.campaign.toLowerCase()] = { nama: l.campaign, platform: l.platform, tujuan: l.campaign_tujuan || '', biaya: 0, klik: 0, impresi: 0, lead: 0, l2: 0, booking: 0 }); c.lead++; if (l2(l)) c.l2++; });
  bookMkt.filter(b => b.campaign).forEach(b => { const c = C[b.campaign.toLowerCase()]; if (c) c.booking++; });
  const campaign = Object.values(C).sort((a, b) => b.biaya - a.biaya || b.lead - a.lead).slice(0, 10);
  const marcomLead = leads.filter(l => l.creator_role === 'markom');
  const marcomOper = marcomLead.filter(l => l.sales);
  const sum = (a, f) => a.reduce((x, o) => x + (Number(f(o)) || 0), 0);
  const biaya = sum(biayaRows, x => x.biaya);

  // Konten organik & website (bila datanya ada)
  let konten = null, web = null;
  try {
    const kon = await sql`SELECT c.tgl::text AS tgl, c.platform, c.format, c.topik, COALESCE(m.reach, 0) AS reach,
        (COALESCE(m.like_n,0) + COALESCE(m.komentar,0) + COALESCE(m.share_n,0) + COALESCE(m.save_n,0))::int AS interaksi
      FROM mi_contents c LEFT JOIN LATERAL (SELECT * FROM mi_content_metrics WHERE content_id = c.id ORDER BY tgl DESC LIMIT 1) m ON true
      WHERE c.tgl >= ${dari}::date AND c.tgl <= ${sampai}::date AND c.project = ANY(${pp}::text[])`;
    if (kon.length) konten = { n: kon.length, reach: sum(kon, k => k.reach), interaksi: sum(kon, k => k.interaksi),
      top: [...kon].sort((a, b) => (Number(b.reach) || 0) - (Number(a.reach) || 0)).slice(0, 3).map(k => ({ tgl: k.tgl, platform: k.platform, format: k.format, topik: k.topik, reach: Number(k.reach) || 0, interaksi: k.interaksi || 0 })) };
  } catch {}
  if (pp.includes('BIO DISTRICT')) try {
    const [ga, gs] = await Promise.all([
      sql`SELECT sum(sessions)::int AS sesi, sum(key_events)::int AS konversi FROM mi_ga4_daily WHERE tgl >= ${dari}::date AND tgl <= ${sampai}::date`,
      sql`SELECT sum(clicks)::int AS klik, sum(impressions)::int AS tayang FROM mi_gsc_daily WHERE tgl >= ${dari}::date AND tgl <= ${sampai}::date`,
    ]);
    if (ga[0]?.sesi || gs[0]?.tayang) web = { sesi: ga[0]?.sesi || 0, konversi: ga[0]?.konversi || 0, klikSeo: gs[0]?.klik || 0, tayangSeo: gs[0]?.tayang || 0 };
    if (web) web.halamanBaru = ringkasHalamanBaru(await halamanSeoBaru(sql, dari, sampai).catch(() => null));
  } catch {}

  // Semua kategori alasan (bukan hanya 3 teratas) + pemisahan Marcom / sales
  const alasanDrop = Object.entries(drop.reduce((a, d) => { a[d.kategori] = (a[d.kategori] || 0) + 1; return a; }, {}))
    .sort((a, b) => (a[0] === TANPA_ALASAN) - (b[0] === TANPA_ALASAN) || (a[0] === ALASAN_LAIN) - (b[0] === ALASAN_LAIN) || b[1] - a[1]);
  const dropInfo = { marcom: drop.filter(d => d.posisi === 'Marcom').length, sales: drop.filter(d => d.posisi === 'Sales').length,
    tanpaAlasan: drop.filter(d => d.kategori === TANPA_ALASAN).length,
    perPosisi: ['Marcom', 'Sales'].map(p => [p, Object.entries(drop.filter(d => d.posisi === p).reduce((a, d) => { a[d.kategori] = (a[d.kategori] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])]) };
  return {
    dari, sampai,
    ringkas: {
      lead: leads.length, leadMkt: mk.length, leadL2: leads.filter(l2).length, janji: janji.length, visitor: vis.length,
      walkin: vis.filter(v => v.kategori === 'walkin').length, reserved: reserved.length, reservedNaik: reserved.filter(r => ['Booking', 'Closing'].includes(r.akhir)).length,
      nilaiReserved: sum(reserved, r => r.nilai), booking: booking.length, nilai: sum(booking, b => b.nilai), batal: batal.length, drop: drop.length,
      fu: fu.filter(f => f.role !== 'markom').length, leadTerima: distTotal.diterima, responSelesai: distTotal.selesai, responTepat: distTotal.tepat,
      dialihkan: distTotal.dialihkan, menungguRespon: distTotal.menunggu, rataRespon: distTotal.rata, batasRespon, batasBagus, responIdeal: distTotal.ideal,
      biaya, biayaIklan: sum(biayaRows.filter(x => x.iklan), x => x.biaya), bookingMkt: bookMkt.length, nilaiMkt: sum(bookMkt, b => b.nilai),
      l2Mkt: mk.filter(l2).length, datangMkt: mk.filter(l => datangSet.has(l.lead_code) || /walk/i.test(l.sumber || '')).length,
      deal: reserved.length + booking.filter(b => !b.dariReserved).length, // Reserved / Booking baru masuk (Reserved yang naik Booking dihitung sekali)
      bookingAgent: booking.filter(b => { const u = userByName[b.penjual]; return !u || u.lead_agent; }).length, visitorAgent: vis.filter(v => v.agent).length,
      hariMedian: (() => { const h = booking.map(b => b.hari).filter(x => x != null).sort((a, b) => a - b); return h.length ? h[Math.floor((h.length - 1) / 2)] : null; })(),
    },
    perSales, kanal, campaign, konten, web, alasanDrop, dropInfo,
    // Rekap visitor periode (aturan menu Janjian & Visitor) — dipakai slide Visitor di Report Sales & Report Marketing
    visitorRekap: (() => {
      const m = vis.map(v => ({ ...v, mkt: isMkt(v), kanal: kanalLead(v) })), mk2 = m.filter(v => v.mkt);
      const g = (arr, f) => Object.entries(arr.reduce((o, v) => { const k = f(v) || 'Tidak diisi'; o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]);
      const perTgl = {}; m.forEach(v => { const x = perTgl[v.tgl] || (perTgl[v.tgl] = { n: 0, mkt: 0 }); x.n++; if (v.mkt) x.mkt++; });
      const by = k => m.filter(v => v.kategori === k).length;
      return { total: m.length, unik: new Set(m.map(v => v.lead_code)).size, janji: by('janji'), walkin: by('walkin'), tanpa: by('tanpa'), trx: by('trx'),
        agent: m.filter(v => v.agent).length, mkt: mk2.length, unikMkt: new Set(mk2.map(v => v.lead_code)).size,
        perSales: g(m, v => v.sales || '-'), perSumber: g(m, v => /walk/i.test(v.sumber || '') ? 'Walk in' + (v.walkin_info ? ' · ' + v.walkin_info : '') : v.sumber),
        perKanalMkt: g(mk2, v => v.kanal), perCampaign: g(mk2.filter(v => String(v.campaign || '').trim()), v => v.campaign), perTgl };
    })(),
    // Rincian per lead marketing & baris biaya — dipakai Report Marketing (mingguan, kanal, campaign)
    rinci: { mk: mk.map(l => ({ kode: l.lead_code, tgl: l.tgl, kanal: l.kanal, campaign: l.campaign || '', status: l.status, sales: l.sales || '', role: l.creator_role || '',
      l2: l2(l), datang: datangSet.has(l.lead_code) || /walk/i.test(l.sumber || ''), deal: trxLeadSet.has(l.lead_code) })), biayaRows,
      dropMkt: (() => { const m = new Set(mk.map(l => l.lead_code)); return drop.filter(x => m.has(x.lead_code)).map(x => x.kategori); })() },
    perBulan: (() => { const o = {}; const b = m => (o[m] = o[m] || { bulan: m, lead: 0, l2: 0, visitor: 0, deal: 0, booking: 0 });
      leads.forEach(l => { const x = b(l.tgl.slice(0, 7)); x.lead++; if (l2(l)) x.l2++; });
      vis.forEach(v => { if (v.tgl) b(String(v.tgl).slice(0, 7)).visitor++; });
      reserved.forEach(t => { b(t.tgl.slice(0, 7)).deal++; });
      booking.forEach(t => { const x = b(t.tgl.slice(0, 7)); x.booking++; if (!t.dariReserved) x.deal++; });
      return Object.values(o).sort((a, c) => a.bulan.localeCompare(c.bulan)); })(),
    serah: { marcom: marcomLead.length, dioper: marcomOper.length, belumOper: marcomLead.filter(l => !l.sales && !SELESAI.includes(l.status)).length,
      difu: marcomOper.filter(l => fuPertamaMap[l.lead_code]).length, l2: marcomOper.filter(l2).length },
    perProject: pp.map(p => ({ project: p, lead: leads.filter(l => l.project === p).length, visitor: vis.filter(v => v.project === p).length,
      reserved: reserved.filter(r => r.project === p).length, booking: booking.filter(b => b.project === p).length, nilai: sum(booking.filter(b => b.project === p), b => b.nilai) })),
    transaksi: [
      ...booking.map(b => ({ jenis: 'Booking', tgl: b.tgl, nama: b.nama, lead_code: b.lead_code, project: b.project, unit: b.unit, nilai: b.nilai, penjual: b.penjual, sumber: b.sumber || '', kanal: b.mkt ? b.kanal : '', bayar: b.bayar, hari: b.hari, dariReserved: b.dariReserved })),
      ...reserved.filter(r => !['Booking', 'Closing'].includes(r.akhir)).map(r => ({ jenis: r.akhir === 'Batal' ? 'Reserved → Batal' : 'Reserved', tgl: r.tgl, nama: r.nama, lead_code: r.lead_code, project: r.project, unit: r.unit, nilai: r.nilai, penjual: r.penjual, sumber: r.sumber || '', kanal: '', bayar: r.bayar, hari: null })),
      ...batal.map(b => ({ jenis: 'Batal', tgl: b.tgl, nama: b.nama, lead_code: b.lead_code, project: b.project, unit: b.unit, nilai: 0, penjual: b.penjual, sumber: b.sumber || '', kanal: '', bayar: b.bayar, hari: null })),
    ].sort((a, b) => a.tgl.localeCompare(b.tgl)),
  };
}

// ---------- Prospek yang bisa di-closing (posisi hari ini) ----------
const HARGA = (project, tipe, budget) => {
  if (/permai/i.test(project)) return PROGRAM_PERMAI.harga;
  const h = (String(tipe || '').toUpperCase().match(/\b([ABC])\b/) || String(tipe || '').toUpperCase().match(/TIPE\s*([ABC])/) || [])[1];
  const t = PROGRAM_BIO.tipe.find(x => x.tipe === 'Tipe ' + h);
  return t ? t.harga : (Number(budget) > 100e6 ? Number(budget) : 0);
};
const KAT = [['Siap closing', 65, 0.6], ['Prospek kuat', 45, 0.3], ['Perlu didorong', 30, 0.1]];

// Ringkasan prospek disusun ulang setelah daftar diedit di slide (Report Sales):
// · prospek yang dihapus tidak dihitung · baris tambahan (diketik manual) ikut dihitung — skor dari kolom Skor bila diisi,
//   bila tidak dari status di kolom Posisi (Reserved 80 · Hot 65 · Site Visit 50 · Appointment 45 · Warm/lainnya 30); potensi nilai tidak diketahui (Rp0).
// Ringkas, perkiraan, proyeksi akhir bulan, dan kalimat prospek di sorotan ikut menyesuaikan.
const SKOR_STATUS = { 'Reserved': 80, 'Hot': 65, 'Site Visit': 50, 'Appointment': 45, 'Warm': 30 };
export function aturUlangProspek(lap, { hapus = [], tambahan = [] } = {}) {
  const P = lap.prospek; if (!P) return lap;
  const idP = p => String(p.lead_code || '').replace(/[^\w-]+/g, '_'), hs = new Set(hapus);
  const daftar = (P.daftar || []).filter(p => !hs.has(idP(p)));
  const manual = tambahan.map(c => {
    const [, nama = '', sales = '', skorTeks = '', posisi = ''] = c.map(x => String(x || '').trim());
    const status = Object.keys(SKOR_STATUS).find(st => posisi.toLowerCase().startsWith(st.toLowerCase())) || (posisi.split(/[·\n]/)[0].trim() || 'Lainnya');
    const skor = Number(String(skorTeks).match(/\d+/)?.[0]) || SKOR_STATUS[status] || 30;
    const kat = KAT.find(([, min]) => skor >= min) || KAT[2];
    return { manual: true, nama, sales, status, skor, kategori: kat[0], peluang: kat[2], potensi: 0 };
  }).filter(p => p.nama || p.sales);
  const semua = [...daftar, ...manual];
  const ringkas = KAT.map(([k]) => { const x = semua.filter(p => p.kategori === k); return { kategori: k, n: x.length, nilai: x.reduce((a, p) => a + (p.potensi || 0), 0) }; });
  const perkiraan = { unit: Math.round(semua.reduce((a, p) => a + (p.peluang || 0), 0) * 10) / 10, nilai: Math.round(semua.reduce((a, p) => a + (p.peluang || 0) * (p.potensi || 0), 0)) };
  const prospek = { ...P, daftar, manual, ringkas, perkiraan, diedit: hs.size > 0 || manual.length > 0 };
  const out = { ...lap, prospek };
  if (lap.proyeksi) out.proyeksi = { ...lap.proyeksi, tambahan: perkiraan.unit, tambahanNilai: perkiraan.nilai,
    unit: Math.round((lap.proyeksi.booking + perkiraan.unit) * 10) / 10, total: lap.proyeksi.nilai + perkiraan.nilai };
  if (lap.sorotan) { const [sc, kt] = ringkas;
    out.sorotan = { ...lap.sorotan, prospek: `Ada ${sc.n} prospek yang siap closing (potensi ${rpS(sc.nilai)}) dan ${kt.n} prospek kuat (${rpS(kt.nilai)}). Kalau langkah di daftar prospek dijalankan, perkiraan kasarnya ada tambahan ±${perkiraan.unit.toLocaleString('id-ID')} Booking senilai ${rpS(perkiraan.nilai)}.` }; }
  return out;
}
// ===== Kelola prospek (Report Sales) =====
// Editan dari panel "Kelola prospek" disimpan per periode + project (settings lapbul_prospek):
//   ubah: { <lead_code>: { nama, sales, skor, status, unit, catatan, langkah } } — hanya kolom yang diubah; kolom lain tetap otomatis
//   baru: [{ id, nama, sales, skor, status, unit, keterangan, nilai, catatan, langkah }] — prospek yang ditambah manual
// Prospek baru ikut dihitung di ringkasan, perkiraan & proyeksi; skor menentukan kategori (≥65 siap closing, ≥45 kuat, selain itu perlu didorong).
const katSkor = skor => KAT.find(([, min]) => skor >= min) || KAT[2];
const barisLangkah = t => String(t || '').split(/\n+/).map(x => x.trim()).filter(Boolean).slice(0, 3);
const skorOk = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };
export function terapkanKelolaProspek(lap, S = {}) {
  const P = lap.prospek; if (!P) return lap;
  const ubah = S && typeof S.ubah === 'object' ? S.ubah : {}, baru = Array.isArray(S?.baru) ? S.baru : [];
  const daftar = (P.daftar || []).map(p => {
    const u = ubah[p.lead_code]; if (!u) return p;
    const q = { ...p, diubah: true };
    ['nama', 'sales', 'status', 'unit', 'catatan'].forEach(f => { if (u[f] != null) q[f] = String(u[f]).slice(0, 200); });
    // skor tidak tampil di slide: bila status diubah (tanpa mengubah skor), kategori ikut status baru
    const skStatus = u.status != null && u.status !== p.status && SKOR_STATUS[q.status] != null ? SKOR_STATUS[q.status] : null;
    const sk = u.skor != null && u.skor !== '' ? skorOk(u.skor) : skStatus;
    if (sk != null) { const k = katSkor(sk); q.skor = sk; q.kategori = k[0]; q.peluang = k[2]; }
    if (u.langkah != null) q.langkah = barisLangkah(u.langkah);
    return q;
  });
  const tambahan = baru.filter(x => x && String(x.nama || '').trim()).map((x, i) => {
    const sk = skorOk(x.skor) ?? 30, k = katSkor(sk);
    return { lead_code: String(x.id || 'M' + (i + 1)).replace(/[^\w-]+/g, '_').slice(0, 30), baru: true, nama: String(x.nama).trim().slice(0, 120), sales: String(x.sales || '—').slice(0, 80),
      project: P.daftar?.[0]?.project || '', status: String(x.status || 'Prospek').slice(0, 40), tipe: String(x.keterangan || '').slice(0, 120), bayar: '', rencana: '',
      skor: sk, kategori: k[0], peluang: k[2], potensi: Math.max(0, Number(x.nilai) || 0), unit: String(x.unit || '').slice(0, 60),
      datang: '', janji: '', balasTerakhir: '', hariBalas: null, update: '', tglUpdate: '', aktivitas: '', catatan: String(x.catatan || '').slice(0, 200),
      langkah: barisLangkah(x.langkah), isu: {} };
  });
  const semua = [...daftar, ...tambahan].sort((a, b) => b.skor - a.skor || (b.tglUpdate || '').localeCompare(a.tglUpdate || ''));
  return { ...lap, prospek: { ...P, daftar: semua } };
}

// ===== Lead yang perlu dicek sales (panel Report Sales, tidak tampil di slide) =====
// · belum di-follow up: lead aktif (bukan Drop/Lost/Batal/Reserved/Booking/Closing), sudah ≥ 2 hari di tangan sales,
//   tanpa catatan FU sales, janji temu, maupun transaksi
// · belum di-update: lead pipeline (Warm, Hot, Appointment, Site Visit, Reserved) yang update terakhir sales-nya > 7 hari
//   (> 14 hari = sudah tidak masuk daftar prospek)
export async function cekLeadSales(sql, pp, kini) {
  const users = await sql`SELECT name, username FROM users`.catch(() => []);
  const uji = new Set(users.filter(u => akunUji(u.name) || akunUji(u.username)).map(u => u.name));
  const ld = (await sql`SELECT l.lead_code, l.nama, l.sales, COALESCE(l.status, '') AS status, COALESCE(l.sumber, '') AS sumber,
      COALESCE(l.tgl, (l.created_at AT TIME ZONE 'Asia/Jakarta')::date)::text AS tgl, u.role AS oleh
    FROM leads l LEFT JOIN users u ON u.username = l.created_by
    WHERE l.project = ANY(${pp}::text[]) AND COALESCE(l.sales, '') <> '' AND COALESCE(l.sumber, '') NOT ILIKE 'import%'
      AND COALESCE(l.status, '') NOT IN ('Drop', 'Lost', 'Batal', 'Booking', 'Closing')`.catch(e => { console.error('cek lead', e); return []; }))
    .filter(l => !uji.has(l.sales));
  if (!ld.length) return { belumFu: [], belumUpdate: [], per: kini };
  const kode = ld.map(l => l.lead_code);
  const [fu, jj, tr] = await Promise.all([
    sql`SELECT DISTINCT ON (f.lead_code) f.lead_code, GREATEST(f.tgl, (f.created_at AT TIME ZONE 'Asia/Jakarta')::date)::text AS tgl, COALESCE(f.detail, '') AS detail
      FROM followups f LEFT JOIN users u ON u.username = f.created_by
      WHERE f.lead_code = ANY(${kode}::text[]) AND COALESCE(u.role, '') <> 'markom' AND COALESCE(f.created_by, '') <> 'auto-wa' AND COALESCE(f.detail, '') NOT LIKE 'Leads to Sales%'
      ORDER BY f.lead_code, GREATEST(f.tgl, (f.created_at AT TIME ZONE 'Asia/Jakarta')::date) DESC, f.id DESC`.catch(() => []),
    sql`SELECT lead_code, MAX(GREATEST(tgl, (created_at AT TIME ZONE 'Asia/Jakarta')::date))::text AS tgl FROM janjian WHERE lead_code = ANY(${kode}::text[]) GROUP BY lead_code`.catch(() => []),
    sql`SELECT lead_code, MAX(COALESCE(tgl, (created_at AT TIME ZONE 'Asia/Jakarta')::date))::text AS tgl,
        bool_or(jenis = 'Reserved' AND NOT EXISTS (SELECT 1 FROM transactions b WHERE b.lead_code = t.lead_code AND COALESCE(b.unit, '') = COALESCE(t.unit, '') AND b.jenis IN ('Booking', 'Closing', 'Batal') AND b.id > t.id)) AS reserved
      FROM transactions t WHERE lead_code = ANY(${kode}::text[]) GROUP BY lead_code`.catch(() => []),
  ]);
  const F = new Map(fu.map(x => [x.lead_code, x])), J = new Map(jj.map(x => [x.lead_code, x.tgl])), T = new Map(tr.map(x => [x.lead_code, x]));
  const hari = t => t ? Math.round((Date.parse(kini) - Date.parse(t)) / 864e5) : null;
  const belumFu = [], belumUpdate = [];
  const PIPE = ['Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved'];
  ld.forEach(l => {
    const f = F.get(l.lead_code), j = J.get(l.lead_code), t = T.get(l.lead_code), reserved = l.status === 'Reserved' || !!t?.reserved;
    const dasar = { lead_code: l.lead_code, nama: l.nama, sales: l.sales, status: reserved ? 'Reserved' : l.status, sumber: l.sumber, tgl: l.tgl, oleh: l.oleh === 'markom' ? 'Marcom' : '' };
    if (!f && !j && !t) { if (!reserved && hari(l.tgl) >= 2) belumFu.push({ ...dasar, umur: hari(l.tgl) }); return; }
    if (!PIPE.includes(dasar.status)) return;
    const terakhir = [f?.tgl, j, t?.tgl].filter(Boolean).sort().at(-1);
    const h = hari(terakhir);
    if (h > 7) belumUpdate.push({ ...dasar, terakhir, hari: h, update: String(f?.detail || (j ? 'Janji temu' : 'Transaksi')).replace(/\s+/g, ' ').slice(0, 140) });
  });
  belumFu.sort((a, b) => a.umur - b.umur);
  belumUpdate.sort((a, b) => PIPE.indexOf(b.status) - PIPE.indexOf(a.status) || b.hari - a.hari);
  return { belumFu: belumFu.slice(0, 150), belumUpdate: belumUpdate.slice(0, 150), nBelumFu: belumFu.length, nBelumUpdate: belumUpdate.length, per: kini };
}

const rpS = n => { const v = Number(n) || 0; return !v ? 'Rp0' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v).toLocaleString('id-ID'); };

async function susunProspek(sql, pp, kini, users = []) {
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS rencana_beli text`; await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS potensi_batal boolean`; } catch {}
  const v90 = geser(kini, -90);
  let vis = [];
  try { vis = (await hitungVisitor(sql, { dari: v90, sampai: kini, pp })).filter(v => v.hitung && v.kategori !== 'trx'); } catch {}
  const ld = await sql`SELECT l.lead_code, l.nama, l.sales, l.project, COALESCE(l.tipe, '') AS tipe, l.status, COALESCE(l.sumber, '') AS sumber, COALESCE(l.budget, 0)::bigint AS budget,
      COALESCE(l.bayar, '') AS bayar, COALESCE(l.rencana_beli, '') AS rencana_beli, COALESCE(l.potensi_batal, false) AS potensi_batal, l.tgl::text AS tgl, l.next_fu::text AS next_fu,
      COALESCE(l.domisili, '') AS domisili, COALESCE(l.kerja, '') AS kerja, COALESCE(l.usia::text, '') AS usia, COALESCE(l.walkin_info, '') AS walkin_info, COALESCE(l.campaign, '') AS campaign
    FROM leads l WHERE l.project = ANY(${pp}::text[]) AND COALESCE(l.sumber, '') NOT ILIKE 'import%'
      AND COALESCE(l.status, '') NOT IN ('Drop', 'Lost', 'Batal', 'Booking', 'Closing')
      AND (l.status IN ('Reserved', 'Hot', 'Site Visit', 'Appointment', 'Warm')
        OR EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis = 'Reserved'))`.catch(e => { console.error('prospek leads', e); return []; });
  const ujiP = new Set(users.filter(u => akunUji(u.name) || akunUji(u.username)).map(u => u.name));
  for (let i = ld.length - 1; i >= 0; i--) if (ujiP.has(ld[i].sales)) ld.splice(i, 1);
  if (!ld.length) return { daftar: [], ringkas: KAT.map(([k]) => ({ kategori: k, n: 0, nilai: 0 })), perkiraan: { unit: 0, nilai: 0 } };
  const kode = ld.map(l => l.lead_code);
  const [trx, fu, jj] = await Promise.all([
    sql`SELECT lead_code, jenis, tgl::text AS tgl, COALESCE(unit, '') AS unit, id FROM transactions WHERE lead_code = ANY(${kode}::text[]) ORDER BY tgl, id`.catch(() => []),
    sql`SELECT f.id, f.lead_code, f.tgl::text AS tgl, ((f.created_at AT TIME ZONE 'Asia/Jakarta')::date)::text AS tgl_input, f.detail, COALESCE(f.objection, '') AS objection, f.balas, f.next_action, u.role FROM followups f LEFT JOIN users u ON u.username = f.created_by
      WHERE f.lead_code = ANY(${kode}::text[]) AND COALESCE(f.created_by, '') <> 'auto-wa' AND COALESCE(f.detail, '') NOT LIKE 'Leads to Sales%' ORDER BY f.id`.catch(() => []),
    sql`SELECT lead_code, tgl::text AS tgl, jam FROM janjian WHERE lead_code = ANY(${kode}::text[]) AND status = 'Terjadwal' AND tgl >= ${kini}::date ORDER BY tgl, jam`.catch(() => []),
  ]);
  const promo = p => PROMO[p]?.selesai ? new Date(PROMO[p].selesai + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
  const program = p => /permai/i.test(p) ? 'program Permai Bisa' : 'program cara bayar Bio Smart / Bio Easy';
  const fmt = t => t ? new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
  const daftar = ld.map(l => {
    const tr = trx.filter(t => t.lead_code === l.lead_code);
    // Reserved terbuka = Reserved terakhir per unit yang belum diikuti Booking / Batal
    const resOpen = [...new Set(tr.map(t => t.unit))].map(u => tr.filter(t => t.unit === u).at(-1)).filter(t => t && t.jenis === 'Reserved');
    if (tr.some(t => ['Booking', 'Closing'].includes(t.jenis)) && !resOpen.length) return null; // sudah Booking
    if (l.status === 'Reserved' && !resOpen.length && tr.length) return null;
    const f = fu.filter(x => x.lead_code === l.lead_code && x.role !== 'markom');
    const last = f.at(-1), lastBalas = [...f].reverse().find(x => x.balas === true);
    const v = vis.filter(x => x.lead_code === l.lead_code).sort((a, b) => a.tgl.localeCompare(b.tgl)).at(-1);
    const j = jj.find(x => x.lead_code === l.lead_code);
    const teksFu = f.slice(-3).map(x => `${x.detail || ''} ${x.objection || ''}`).join(' ').toLowerCase();
    const isu = {
      harga: /harga|mahal|diskon|nego|potongan|budget|dana|uang muka|\bdp\b/.test(teksFu),
      keluarga: /suami|istri|keluarga|orang ?tua|pasangan|diskusi|rembuk|mertua/.test(teksFu),
      kpr: /kpr|bank|slik|bi checking|plafon|cicil|angsur/.test(teksFu),
      lokasi: /lokasi|jauh|akses|macet|banjir/.test(teksFu),
    };
    const status = resOpen.length ? 'Reserved' : l.status;
    let skor = { Reserved: 50, Hot: 32, 'Site Visit': 28, Appointment: 22, Warm: 14 }[status] ?? 10;
    if (v) { skor += 12; if (selisih(kini, v.tgl) <= 30) skor += 6; }
    if (j) skor += 10;
    const hBalas = lastBalas ? selisih(kini, lastBalas.tgl || kini) : null;
    // Aturan prospek (Head of S&M, 8 Des 2026): status pipeline + masih ada respon konsumen ATAU update FU sales dalam 14 hari terakhir
    const terakhirFu = f.reduce((m, x) => { const t = [x.tgl, x.tgl_input].filter(Boolean).sort().at(-1) || ''; return t > m ? t : m; }, '');
    const aktivitas = [terakhirFu, lastBalas?.tgl || '', ...resOpen.map(t => t.tgl)].filter(Boolean).sort().at(-1) || '';
    if (!aktivitas || selisih(kini, aktivitas) > 14) return null;
    const nilaiBalas = hBalas == null ? -8 : hBalas <= 7 ? 10 : hBalas <= 14 ? 6 : hBalas <= 30 ? 2 : -8;
    skor += resOpen.length ? Math.max(0, nilaiBalas) : nilaiBalas; // Reserved sudah membayar tanda jadi — tidak dikurangi karena jarang chat
    if (Number(l.budget) > 0) skor += 4; if (l.bayar) skor += 4; if (l.tipe) skor += 4;
    skor += { '≤ 3 bulan': 8, '3–6 bulan': 4, '> 6 bulan': -6 }[l.rencana_beli] || 0;
    if (l.potensi_batal) skor -= 10;
    skor = Math.max(0, Math.min(100, skor));
    const kat = KAT.find(([, min]) => skor >= min);
    if (!kat) return null;
    const hariRes = resOpen.length ? selisih(kini, resOpen[0].tgl) : null;
    // Rekomendasi langkah (maks 2 kalimat, yang paling menentukan lebih dulu)
    const langkah = [];
    if (resOpen.length) langkah.push(hariRes > 14 ? `Reserved ${resOpen[0].unit || 'unit'} sudah ${hariRes} hari dan mulai berisiko batal. Manager perlu turun langsung untuk mengunci tanggal pelunasan booking fee dan tanda tangan minggu ini.`
      : `Kunci Booking ${resOpen[0].unit || ''}: ingatkan pelunasan booking fee dan jadwalkan tanda tangan SP sebelum ${fmt(geser(resOpen[0].tgl, 14))}.`.replace('  ', ' '));
    if (j) langkah.push(`Ada janji temu ${fmt(j.tgl)}${j.jam ? ' ' + j.jam : ''}: siapkan unit pilihan, simulasi cara bayar, dan form Reserved supaya bisa closing di tempat.`);
    if (isu.harga) langkah.push(`Kalau keberatan soal harga, jawab dengan nilai, bukan potongan: hadiah promo${promo(l.project) ? ' (berakhir ' + promo(l.project) + ')' : ''} ditambah ${program(l.project)}.`);
    if (isu.kpr) langkah.push('Pastikan dulu plafonnya: buat simulasi KPR dan cek SLIK ke bank rekanan sebelum meminta Booking.');
    if (isu.keluarga) langkah.push('Undang pasangan atau keluarga yang ikut memutuskan untuk presentasi bersama di lokasi, dan siapkan perbandingan tipe.');
    if (isu.lokasi) langkah.push('Ajak tur singkat untuk menunjukkan akses (stasiun/tol) dan fasilitas sekitar, sambil sampaikan waktu tempuh yang sebenarnya.');
    if (hBalas != null && hBalas > 14) langkah.push(`Sudah ${hBalas} hari tidak membalas. Coba telepon langsung (bukan chat) sambil kabarkan promo terbaru.`);
    else if (hBalas == null && f.length) langkah.push('Belum pernah tercatat membalas. Telepon langsung dan pastikan nomornya masih aktif.');
    if (v && !j && !resOpen.length) langkah.push(`Sudah datang ${fmt(v.tgl)}. Ajak kunjungan kedua untuk closing, dengan penawaran yang berbatas waktu.`);
    if (!v && !j && !resOpen.length) langkah.push('Belum pernah site visit. Tawarkan dua pilihan jadwal kunjungan akhir pekan ini.');
    const potensi = HARGA(l.project, l.tipe, l.budget);
    return {
      lead_code: l.lead_code, nama: l.nama, sales: l.sales || '—', project: l.project, status, tipe: l.tipe, bayar: l.bayar, domisili: l.domisili, kerja: l.kerja, usia: l.usia, sumberLead: kanalLead(l), rencana: l.rencana_beli,
      skor, kategori: kat[0], peluang: kat[2], potensi, unit: resOpen.map(r => r.unit).filter(Boolean).join(', '),
      datang: v?.tgl || '', janji: j ? j.tgl : '', balasTerakhir: lastBalas?.tgl || '', hariBalas: hBalas,
      update: last ? String([last.detail, last.objection ? 'Keberatan: ' + last.objection : ''].filter(Boolean).join(' · ')).replace(/\s+/g, ' ').slice(0, 180) : '',
      tglUpdate: last?.tgl || '', aktivitas, langkah: langkah.slice(0, 2), isu, _fu: f.slice(-8),
    };
  }).filter(Boolean).sort((a, b) => b.skor - a.skor || (b.tglUpdate || '').localeCompare(a.tglUpdate || '')).slice(0, 60);
  // Keterangan = rangkuman hasil follow up terakhir (AI bila tersedia, tersimpan per lead; cadangan: catatan bermakna terbaru)
  const rangkum = await ringkasFollowUp(sql, daftar.map(p => ({ lead_code: p.lead_code, nama: p.nama, status: p.status, fu: p._fu }))).catch(e => { console.error('ringkas FU', e); return {}; });
  daftar.forEach(p => { const t = rangkum[p.lead_code]; p.langkah = t ? [t] : p._fu.length ? [] : ['Belum ada follow up dari sales.']; delete p._fu; });
  const ringkas = KAT.map(([k]) => { const x = daftar.filter(p => p.kategori === k); return { kategori: k, n: x.length, nilai: x.reduce((a, p) => a + (p.potensi || 0), 0) }; });
  const perkiraan = { unit: Math.round(daftar.reduce((a, p) => a + p.peluang, 0) * 10) / 10, nilai: Math.round(daftar.reduce((a, p) => a + p.peluang * (p.potensi || 0), 0)) };
  return { daftar, ringkas, perkiraan };
}

// ---------- Ringkasan naratif untuk direksi ----------
const rp = n => { const v = Number(n) || 0; return v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v).toLocaleString('id-ID'); };
const ubah = (a, b) => !b ? (a ? 'naik dari 0' : 'sama') : a === b ? 'sama dengan bulan lalu' : `${a > b ? 'naik' : 'turun'} ${Math.abs(Math.round((a - b) / b * 100))}% dari ${b}`;
function susunSorotan(ini, lalu, target, prospek, B = {}) {
  const pemb = B.berjalan ? 'periode sama bulan lalu' : 'bulan lalu';
  const r = ini.ringkas, s = lalu.ringkas, out = { baik: [], perhatian: [] };
  // Setiap poin masuk "berjalan baik" HANYA bila angkanya memang baik / membaik; selain itu masuk "perlu perhatian"
  const turunTeks = (a, b) => b ? `turun ${Math.round((b - a) / b * 100)}% dari ${b}` : '';
  // Lead & visitor
  if (r.lead >= s.lead && r.lead) out.baik.push(`Ada ${r.lead} lead masuk (${ubah(r.lead, s.lead).replace('bulan lalu', pemb)}), ${r.leadMkt} di antaranya dari marketing.`);
  else if (r.lead < s.lead) out.perhatian.push(`Lead masuk ${r.lead}, ${turunTeks(r.lead, s.lead)} dibanding ${pemb}.`);
  if (r.visitor > s.visitor || (r.visitor && r.visitor === s.visitor)) out.baik.push(`Ada ${r.visitor} visitor datang ke lokasi (${ubah(r.visitor, s.visitor).replace('bulan lalu', pemb)}).`);
  else if (r.visitor < s.visitor) out.perhatian.push(`Visitor ${r.visitor}, ${turunTeks(r.visitor, s.visitor)} dibanding ${pemb}.`);
  // Penjualan
  const tglS = B.sampai ? `${Number(B.sampai.slice(8, 10))} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(B.sampai.slice(5, 7)) - 1]}` : '';
  if (!r.booking) out.perhatian.push(`Belum ada Booking${B.berjalan ? ' sampai ' + tglS : ' bulan ini'}, sementara ${pemb} ada ${s.booking} unit · ${rp(s.nilai)}.`);
  else if (r.booking >= s.booking) out.baik.push(`Ada ${r.booking} Booking senilai ${rp(r.nilai)} (${pemb} ${s.booking} unit · ${rp(s.nilai)}).`);
  else out.perhatian.push(`Penjualan ${r.booking} Booking (${rp(r.nilai)}), masih di bawah ${pemb} yang ${s.booking} unit · ${rp(s.nilai)}.`);
  if (r.reservedNaik) out.baik.push(`${r.reservedNaik} dari ${r.reserved} Reserved baru sudah naik ke Booking.`);
  else if (r.reserved) out.perhatian.push(`Dari ${r.reserved} Reserved baru, belum ada yang naik ke Booking.`);
  const top = ini.perSales.filter(x => x.booking).slice(0, 2);
  if (top.length) out.baik.push(`Penjual terbaik periode ini: ${top.map(x => `${x.nama} (${x.booking} unit · ${rp(x.nilai)})`).join(', ')}.`);
  const kb = [...ini.kanal].filter(k => k.booking).sort((a, b) => b.booking - a.booking)[0];
  if (kb) out.baik.push(`Kanal marketing yang paling menghasilkan adalah ${kb.kanal}: ${kb.booking} Booking dari ${kb.lead} lead.`);
  // Biaya per lead: membaik bila lebih murah dari periode pembanding
  if (r.biaya > 0 && r.leadMkt) {
    const cpl = r.biaya / r.leadMkt, cplL = s.leadMkt && s.biaya ? s.biaya / s.leadMkt : 0;
    if (cplL && cpl <= cplL) out.baik.push(`Biaya per lead ${rp(cpl)}, lebih hemat dibanding ${pemb} (${rp(cplL)}).`);
    else if (cplL && cpl > cplL * 1.1) out.perhatian.push(`Biaya per lead naik menjadi ${rp(cpl)}, dari ${rp(cplL)} di ${pemb}.`);
  } else if (r.biaya > 0 && !r.leadMkt) out.perhatian.push(`Biaya marketing ${rp(r.biaya)} sudah keluar, tapi belum menghasilkan lead.`);
  const tg = target.booking || 0;
  const salesAkun = ini.perSales.filter(x => x.akun && x.aktif && x.peran === 'Sales in-house' && x.milik !== false);
  const kurang = tg ? salesAkun.filter(x => x.booking < tg) : [];
  if (kurang.length) out.perhatian.push(`${kurang.length} dari ${salesAkun.length} sales in-house belum mencapai target ${tg} Booking: ${kurang.map(x => `${x.nama} (${x.booking})`).join(', ')}${B.berjalan && B.hk ? `, dengan sisa ${B.hk.sisa} hari kerja` : ''}.`);
  if (r.responSelesai) { const p = Math.round(r.responTepat / r.responSelesai * 100);
    const teks = `${p}% lead direspon dalam ${r.batasBagus} menit (${r.responTepat} dari ${r.responSelesai} lead), rapornya ${raporRespon(p).toLowerCase()}; ${r.responIdeal} di antaranya ≤ ${r.batasRespon} menit${r.dialihkan ? `. Sebanyak ${r.dialihkan} lead dialihkan karena lewat ${r.batasBagus} menit` : ''}.`;
    (p >= 80 ? out.baik : out.perhatian).push(teks); }
  if (ini.serah.belumOper) out.perhatian.push(`Masih ada ${ini.serah.belumOper} lead Marcom bulan ini yang belum dioper ke sales.`);
  if (r.batal) out.perhatian.push(`Ada ${r.batal} transaksi yang batal bulan ini.`);
  if (r.lead && r.visitor / r.lead < 0.1) out.perhatian.push(`Baru ${Math.round(r.visitor / r.lead * 100)}% lead yang datang ke lokasi, jadi ajakan site visit perlu diperkuat.`);
  if (r.drop) { const D = ini.dropInfo;
    out.perhatian.push(`${r.drop} lead di-drop (${D.marcom} oleh Marcom sebelum dioper, ${D.sales} oleh sales), dengan alasan: ${ini.alasanDrop.map(([a, n]) => `${a} ${n}`).join(' · ')}.`); }
  if (!out.baik.length) out.baik.push(`Belum ada angka yang membaik dibanding ${pemb}.`);
  const sc = prospek.ringkas[0], kt = prospek.ringkas[1];
  out.prospek = `Ada ${sc.n} prospek yang siap closing (potensi ${rp(sc.nilai)}) dan ${kt.n} prospek kuat (${rp(kt.nilai)}). Kalau langkah di daftar prospek dijalankan, perkiraan kasarnya ada tambahan ±${prospek.perkiraan.unit.toLocaleString('id-ID')} Booking senilai ${rp(prospek.perkiraan.nilai)}.`;
  return out;
}

// ---------- Dasar target tahunan: satu tahun penuh (atau s.d. hari ini) untuk satu project — disimpan sementara per hari ----------
export async function dasarTahunan(sql, { project, tahun, sampai, segar = false }) {
  const hari = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const th = String(tahun), dari = th + '-01-01';
  let s = sampai && sampai < th + '-12-31' ? sampai : th + '-12-31'; if (s > hari) s = hari;
  if (s < dari) return null;
  const kunci = 'tl_dasar_' + th + '_' + project.replace(/\W+/g, '_');
  if (!segar) try {
    const c = (await sql`SELECT items FROM settings WHERE key = ${kunci}`)[0]?.items;
    if (c && c.dibuat === hari && c.data?.sampai === s && c.versi === 3) return c.data;
  } catch {}
  const users = await sql`SELECT username, name, role, active, COALESCE(lead_agent, false) AS lead_agent, projects FROM users`
    .catch(async () => sql`SELECT username, name, role, active, false AS lead_agent, NULL AS projects FROM users`);
  const akun = users.filter(u => ['sales', 'manager'].includes(u.role)).map(u => u.name);
  const p = await hitungPeriode(sql, { dari, sampai: s, pp: [project], akun, users });
  const data = { project, tahun: Number(th), dari, sampai: s, bulan: Math.round(((Date.parse(s) - Date.parse(dari)) / 86400000 + 1) / 30.44 * 100) / 100,
    r: { ...p.ringkas, janjiDatang: p.visitorRekap?.janji || 0 }, kanal: p.kanal, perBulan: p.perBulan, alasanDrop: p.alasanDrop.slice(0, 6),
    nSales: p.perSales.filter(x => x.akun && x.aktif && x.peran === 'Sales in-house' && x.milik !== false).length };
  try { const v = JSON.stringify({ dibuat: hari, versi: 3, data });
    await sql`INSERT INTO settings (key, items) VALUES (${kunci}, ${v}) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`; } catch {}
  return data;
}
// Target lead untuk satu project: tahun target = tahun laporan (minimal TAHUN_RENCANA), dasar = tahun sebelumnya
export async function susunTargetLead(sql, { project, tahunLaporan, targetUnit = null, segar = false }) {
  const th = Math.max(Number(tahunLaporan) || TAHUN_RENCANA, TAHUN_RENCANA);
  const dasar = await dasarTahunan(sql, { project, tahun: th - 1, segar });
  if (!dasar) return null;
  const simpan = await ambilTargetTahunan(sql);
  const tersimpan = simpan?.[String(th)]?.[project];
  const target = targetUnit != null ? targetUnit : tersimpan != null ? tersimpan : targetDefault(project, dasar);
  const mix = (await ambilMixKanal(sql))?.[String(th)]?.[project] || null;
  return hitungTargetLead(dasar, { target, project, tahun: th, mix, sumberTarget: targetUnit != null ? 'rakor' : tersimpan != null ? 'manual' : 'default' });
}

export async function susunLaporan(sql, { bulan, sampai, dari = null, projects, segar = false, mode = 'lengkap' }) {
  // Periode: dari–sampai bebas (Report Sales) atau bulan + tanggal potong (cara lama)
  let B;
  if (dari) {
    const P = periodeLaporan(dari, sampai);
    B = P.satuBulan ? { ...batasBulan(P.dari.slice(0, 7), P.sampai), jenis: 'bulan' }
      : { jenis: 'rentang', bulan: P.dari.slice(0, 7), dari: P.dari, sampai: P.sampai, akhir: P.sampai, berjalan: false, sebelum: P.dariLalu.slice(0, 7),
          kini: hariIniWIB(), hk: hariKerja(P.dari, P.sampai, P.sampai), dariLalu: P.dariLalu, sampaiLalu: P.sampaiLalu, hari: P.hari };
  } else B = { ...batasBulan(bulan, sampai), jenis: 'bulan' };
  B.mode = mode;
  const pp = projects;
  const users = await sql`SELECT username, name, role, active, COALESCE(lead_agent, false) AS lead_agent, projects FROM users`
    .catch(async () => sql`SELECT username, name, role, active, false AS lead_agent, NULL AS projects FROM users`);
  const akun = users.filter(u => ['sales', 'manager'].includes(u.role)).map(u => u.name);
  const [yS, mS] = B.sebelum.split('-').map(Number);
  const akhirS = new Date(Date.UTC(yS, mS, 0)).toISOString().slice(0, 10);
  // Bulan pembanding: rentang hari yang sama bila bulan laporan masih berjalan
  const sampaiS = B.jenis === 'rentang' ? B.sampaiLalu : B.berjalan ? (() => { const d = Math.min(Number(B.sampai.slice(8, 10)), Number(akhirS.slice(8, 10))); return B.sebelum + '-' + String(d).padStart(2, '0'); })() : akhirS;
  const dariS = B.jenis === 'rentang' ? B.dariLalu : B.sebelum + '-01';
  if (B.jenis !== 'rentang') { B.dariLalu = dariS; B.sampaiLalu = sampaiS; }
  const [ini, lalu, target, prospek, kreatif] = await Promise.all([
    hitungPeriode(sql, { dari: B.dari, sampai: B.sampai, pp, akun, users }),
    hitungPeriode(sql, { dari: dariS, sampai: sampaiS, pp, akun, users }),
    ambilTarget(sql),
    susunProspek(sql, pp, B.kini, users),
    mode === 'sales' ? null : analisaCampaign(sql, { projects: pp, dari: B.dari, sampai: B.sampai, maks: 6 }).catch(e => { console.error('kreatif laporan', e); return null; }),
  ]);
  // Proyeksi akhir bulan (hanya bila bulan berjalan): Booking yang sudah masuk + perkiraan dari prospek; target tim = target per sales × sales in-house
  const nSales = ini.perSales.filter(x => x.akun && x.aktif && x.peran === 'Sales in-house' && x.milik !== false).length;
  const proyeksi = B.berjalan ? { booking: ini.ringkas.booking, nilai: ini.ringkas.nilai, tambahan: prospek.perkiraan.unit, tambahanNilai: prospek.perkiraan.nilai,
    unit: Math.round((ini.ringkas.booking + prospek.perkiraan.unit) * 10) / 10, total: ini.ringkas.nilai + prospek.perkiraan.nilai,
    targetTim: (target.booking || 0) * nSales, nSales, porsi: B.hk.total ? B.hk.lewat / B.hk.total : 1 } : null;
  // Target lead tahunan (dasar = tahun sebelumnya) + realisasi tahun target bila laporan sudah di tahun target
  // Report Sales (mode 'sales') tidak memuat target tahunan — target tahun depan hanya di Presentasi Rakor
  let targetLead = null;
  if (mode !== 'sales') try {
    targetLead = await susunTargetLead(sql, { project: pp[0], tahunLaporan: B.bulan.slice(0, 4), segar });
    if (targetLead && String(targetLead.tahun) === B.bulan.slice(0, 4)) {
      const ytd = await dasarTahunan(sql, { project: pp[0], tahun: targetLead.tahun, sampai: B.sampai, segar });
      targetLead.realisasi = ytd ? { perBulan: ytd.perBulan, r: ytd.r } : null;
    }
  } catch (e) { console.error('target lead', e); }
  return { ...B, projects: pp, sampaiPembanding: sampaiS, target, ini: { ...ini, rinci: undefined }, proyeksi, kreatif, targetLead, lalu: { ringkas: lalu.ringkas, kanal: lalu.kanal, visitorRekap: lalu.visitorRekap, perSales: lalu.perSales.map(s => ({ nama: s.nama, booking: s.booking, visitor: s.visitor, leadTerima: s.leadTerima, reserved: s.reserved })) },
    prospek, sorotan: susunSorotan(ini, lalu, target, prospek, B) };
}
