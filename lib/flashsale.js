// ===== Aplikasi Bio District — halaman publik /bio (dulu Flash Sale /flashsale; flash sale & paket diskon dipending) =====
// Pendaftar menjadi lead CRM (pemilik = sales pemilik link; tanpa link = Head of Sales & Marketing),
// stok mengikuti Master Stock, pesanan mengunci unit 5 menit sampai booking fee dibayar.
import crypto from 'crypto';
import { DEFAULT_UNITS } from '@/lib/db';
import { BIO_TIPE, BIO_IRREG, tipeBio, terapkanPriceList } from '@/lib/pricelist';
import { statusUnit } from '@/lib/stok';
import { normWA } from '@/lib/kontak';

export const PROJECT = 'BIO DISTRICT';
export const BOOKING_FEE = 5000000;
export const MENIT_BAYAR = 5;
// Bawaan; manager bisa mengubah jadwal, kuota, dan mode uji di menu Flash Sale (settings key 'flashsale')
export const BAWAAN = { mulai: '2026-12-11T00:00:00+07:00', selesai: '2026-12-13T23:59:59+07:00', uji: false,
  kuota: { 'tipe-a': 3, 'tipe-b': 3, 'tipe-c': 5, corner: 5 } };
export const NAMA_GRUP = { 'tipe-a': 'Tipe A', 'tipe-b': 'Tipe B', 'tipe-c': 'Tipe C', corner: 'Corner' };
// Paket hadiah per kelompok tipe: [id, isi, diskon harga]
export const PAKET = {
  'tipe-a': [['a1', 'Wuling Aira EV', 0], ['a2', 'Vespa Officina 8 + bebas biaya', 0], ['a3', '3 unit AC 1 PK + bebas biaya + asuransi jiwa', 0], ['a4', 'Diskon harga Rp150 juta', 150000000]],
  'tipe-b': [['b1', 'Jaecoo J5 EV Standard', 0], ['b2', 'Wuling Aira EV + bebas biaya', 0], ['b3', 'Vespa Officina 8 + bebas biaya + asuransi jiwa', 0], ['b4', 'Diskon harga Rp300 juta', 300000000]],
  'tipe-c': [['c1', 'Kia Carens EV Air 7-Seater', 0], ['c2', 'BYD Atto 1 Standard Range + bebas biaya', 0], ['c3', 'Wuling Aira EV + bebas biaya + asuransi jiwa', 0], ['c4', 'Diskon harga Rp400 juta', 400000000]],
  corner: [['k1', 'Lepas E6 EV', 0], ['k2', 'Geely EX2 Pro + bebas biaya', 0], ['k3', 'BYD Atto 1 Standard Range + bebas biaya + asuransi jiwa', 0], ['k3b', 'Bio Premier Corner + bebas biaya + asuransi jiwa', 0], ['k4', 'Diskon harga Rp500 juta', 500000000]],
};
export const CARA_BAYAR = ['Cash keras', 'KPR', 'Bio Smart', 'Bio Easy', 'Cash bertahap'];

let siap = false;
export async function siapkanFlash(sql) {
  if (siap) return;
  await sql`CREATE TABLE IF NOT EXISTS flash_daftar (id serial PRIMARY KEY, token text UNIQUE NOT NULL, nama text, wa text, wa_norm text, email text, domisili text,
    ref_username text, agent_nama text, agent_kantor text, lead_code text, pemilik text, lead_baru boolean DEFAULT false, uji boolean DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS flash_pesan (id serial PRIMARY KEY, kode text UNIQUE NOT NULL, daftar_id int NOT NULL, lead_code text, unit text NOT NULL, grup text NOT NULL,
    tipe text, paket text, paket_isi text, cara_bayar text, simulasi text, harga bigint DEFAULT 0, status text NOT NULL DEFAULT 'menunggu', uji boolean DEFAULT false,
    expires_at timestamptz, alasan text, dicek_oleh text, dicek_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS idx_flash_pesan_unit ON flash_pesan (unit, status)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_flash_daftar_wa ON flash_daftar (wa_norm)`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS verif_kode text`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS verified_at timestamptz`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS verif_oleh text`;
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sales_tipe text`; await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sales_kantor text`; } catch {}
  // Agent di bawah lead agent (mis. Esteem): daftar sendiri dari link lead agent → dapat kode pendek untuk link pribadinya
  await sql`CREATE TABLE IF NOT EXISTS flash_agent (id serial PRIMARY KEY, kode text UNIQUE NOT NULL, ref_username text NOT NULL, nama text, kantor text, wa text, wa_norm text,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS agent_kode text`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS agent_wa text`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS tanya_n int DEFAULT 0`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS tanya_at timestamptz`;
  // Jejak perilaku di aplikasi (anonim per perangkat = vid; tersambung ke pendaftar setelah daftar) & sumber kunjungan (UTM / referrer)
  await sql`CREATE TABLE IF NOT EXISTS flash_jejak (id bigserial PRIMARY KEY, vid text NOT NULL, daftar_id int, jenis text NOT NULL, isi text, unit text, created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS idx_flash_jejak_vid ON flash_jejak (vid, created_at)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_flash_jejak_daftar ON flash_jejak (daftar_id)`;
  await sql`CREATE TABLE IF NOT EXISTS flash_kunjungan (vid text PRIMARY KEY, src jsonb, src_akhir jsonb, daftar_id int, n_sesi int NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(), last_at timestamptz NOT NULL DEFAULT now())`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS vid text`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS src jsonb`;
  await sql`ALTER TABLE flash_daftar ADD COLUMN IF NOT EXISTS panas_at timestamptz`;
  siap = true;
}
export const tokenBaru = () => crypto.randomBytes(18).toString('base64url');
export const kodePesan = () => 'BIO-FS-' + crypto.randomBytes(4).toString('hex').slice(0, 5).toUpperCase();
export const hariIni = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); // tanggal WIB

// Harga mengikuti price list aktif di CRM (menu Price List → Update price list), bukan hanya price list bawaan kode
async function muatPriceList(sql) {
  try { const r = await sql`SELECT data FROM price_list_versi ORDER BY id DESC LIMIT 1`; if (r[0]?.data) terapkanPriceList(r[0].data); } catch {}
}
export async function bacaSetting(sql) {
  await muatPriceList(sql);
  let s = {};
  try { const r = await sql`SELECT items FROM settings WHERE key = 'flashsale'`; if (r[0]?.items && typeof r[0].items === 'object') s = r[0].items; } catch {}
  const kuota = { ...BAWAAN.kuota }; for (const k of Object.keys(kuota)) { const v = Number(s.kuota?.[k]); if (Number.isFinite(v) && v >= 0) kuota[k] = Math.floor(v); }
  const tgl = (v, d) => (v && !isNaN(Date.parse(v))) ? v : d;
  // menu: false = menu Flash Sale di CRM hanya untuk Head of Sales & Marketing (program belum disetujui); true = tampil ke semua akun
  const cocok = (v, re) => (typeof v === 'string' && re.test(v.trim())) ? v.trim() : '';
  const pixel = { meta: cocok(s.pixelMeta, PIXEL_RE.meta), ga4: cocok(s.ga4, PIXEL_RE.ga4), gads: cocok(s.gads, PIXEL_RE.gads), gadsLabel: cocok(s.gadsLabel, PIXEL_RE.gadsLabel) };
  return { pixel, mulai: tgl(s.mulai, BAWAAN.mulai), selesai: tgl(s.selesai, BAWAAN.selesai), uji: !!s.uji, menu: !!s.menu, verifWA: s.verifWA === undefined ? true : !!s.verifWA, kuota }; // verifikasi WA menyala kecuali dimatikan manager
}
// Jadwal efektif: mode uji = selalu "berlangsung" (untuk mencoba alur sebelum tanggal tayang)
export function jadwal(setting) {
  const kini = Date.now();
  if (setting.uji) return { mulai: kini - 3600e3, selesai: kini + 6 * 3600e3, fase: 'live' };
  const mulai = Date.parse(setting.mulai), selesai = Date.parse(setting.selesai);
  return { mulai, selesai, fase: kini < mulai ? 'before' : kini < selesai ? 'live' : 'ended' };
}

// Unit Bio District → kelompok kuota, id produk di halaman publik, harga jual price list
export function infoUnit(unit) {
  const ir = BIO_IRREG[unit];
  if (ir) return { grup: 'corner', tipe: 'corner-' + String(ir.tipe).toLowerCase(), harga: Number(ir.standar) || 0 };
  const t = tipeBio(unit); if (!t || !BIO_TIPE[t]) return null;
  return { grup: 'tipe-' + t.toLowerCase(), tipe: 'tipe-' + t.toLowerCase(), harga: Number(BIO_TIPE[t].standar) || 0 };
}
export async function daftarUnit(sql) {
  let units = DEFAULT_UNITS;
  try { const r = await sql`SELECT items FROM settings WHERE key = 'units'`; if (r[0]?.items) units = r[0].items; } catch {}
  return (units?.[PROJECT] || []).filter(u => infoUnit(u));
}
// Pesanan yang lewat batas waktu bayar dilepas
export async function sapuKedaluwarsa(sql) {
  await sql`UPDATE flash_pesan SET status = 'kedaluwarsa' WHERE status = 'menunggu' AND expires_at < now()`;
}
// Posisi stok untuk halaman publik: unit tidak tersedia (Master Stock + pesanan aktif) & kuota terpakai per kelompok
export async function posisi(sql, uji) {
  await sapuKedaluwarsa(sql);
  const st = await statusUnit(sql);
  const tutup = new Set(st.filter(x => x.project === PROJECT).map(x => x.unit));
  const aktif = await sql`SELECT unit, grup, status FROM flash_pesan WHERE status IN ('menunggu', 'dibayar', 'lunas') AND COALESCE(uji, false) = ${!!uji}`;
  const klaim = {};
  aktif.forEach(p => { tutup.add(p.unit); klaim[p.grup] = (klaim[p.grup] || 0) + 1; });
  return { tutup, klaim };
}
// Pemilik link: akun aktif (sales / manager). Lead agent (mis. Esteem) → agent mengisi nama & kantornya.
export async function pemilikLink(sql, ref) {
  const r = String(ref || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,40}$/.test(r)) return null;
  let rows;
  try { rows = await sql`SELECT username, name, role, COALESCE(lead_agent, false) AS lead_agent FROM users WHERE lower(username) = ${r} AND active = true AND role IN ('sales', 'manager') LIMIT 1`; }
  catch { rows = await sql`SELECT username, name, role, false AS lead_agent FROM users WHERE lower(username) = ${r} AND active = true AND role IN ('sales', 'manager') LIMIT 1`; }
  return rows[0] ? { username: rows[0].username, nama: rows[0].name, leadAgent: !!rows[0].lead_agent } : null;
}
// Tanpa kode: lead tercatat atas nama Head of Sales & Marketing sampai diputuskan milik siapa
// ===== Agent & kontak chat =====
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const kodeAgent = () => Array.from(crypto.randomBytes(5)).map(x => HURUF[x % HURUF.length]).join('');
export async function agentDariKode(sql, refUsername, kode) {
  const k = String(kode || '').toUpperCase();
  if (!refUsername || !/^[A-Z0-9]{4,8}$/.test(k)) return null;
  return (await sql`SELECT * FROM flash_agent WHERE kode = ${k} AND ref_username = ${refUsername} LIMIT 1`)[0] || null;
}
// Nomor WhatsApp akun CRM (sales / manager), dicari dari username atau nama yang tercatat sebagai pemilik lead
export async function waAkun(sql, siapa) {
  const s = String(siapa || '').trim(); if (!s) return null;
  const r = await sql`SELECT name, wa FROM users WHERE active = true AND (lower(username) = lower(${s}) OR lower(name) = lower(${s})) ORDER BY id LIMIT 1`.catch(() => []);
  const wa = r[0] && normWA(r[0].wa || '');
  return wa && /^628\d{7,12}$/.test(wa) ? { wa, nama: r[0].name } : null;
}
// Tujuan tombol "Tanya": tanpa kode → WA resmi; lewat link sales → WA sales itu; lewat link agent → WA agent itu.
// Lead yang ternyata sudah milik sales lain (aturan bentrok) → WA sales pemilik lead.
export async function kontakChat(sql, { ref, agent, daftar }) {
  const resmi = { wa: WA_RESMI, nama: 'Bio District', jenis: 'resmi' };
  if (daftar) {
    if (!daftar.ref_username) return resmi;
    const pemilikRef = (await sql`SELECT name FROM users WHERE username = ${daftar.ref_username} LIMIT 1`.catch(() => []))[0]?.name || '';
    if (daftar.pemilik && pemilikRef && daftar.pemilik.toLowerCase() !== pemilikRef.toLowerCase()) {
      const s = await waAkun(sql, daftar.pemilik); return s ? { ...s, jenis: 'sales' } : resmi;
    }
    if (daftar.agent_wa) return { wa: daftar.agent_wa, nama: daftar.agent_nama || 'Agent Bio District', jenis: 'agent' };
    const s = await waAkun(sql, daftar.ref_username); return s ? { ...s, jenis: 'sales' } : resmi;
  }
  if (agent && agent.wa_norm) return { wa: agent.wa_norm, nama: agent.nama, jenis: 'agent' };
  if (ref) { const s = await waAkun(sql, ref.username); return s ? { ...s, jenis: 'sales' } : resmi; }
  return resmi;
}
export async function pemilikBawaan(sql) {
  const r = await sql`SELECT username, name FROM users WHERE role = 'manager' AND active = true AND (name ILIKE '%andriawan%' OR username ILIKE '%andriawan%') ORDER BY id LIMIT 1`.catch(() => []);
  return r[0] ? { username: r[0].username, nama: r[0].name } : { username: '', nama: '' };
}
// Nomor WhatsApp Indonesia yang masuk akal (sudah dinormalisasi 628…): awalan operator dikenal, 10–13 digit, bukan angka sama berderet.
// Bukti nomor benar-benar aktif & milik pendaftar = verifikasi WhatsApp (setting verifWA).
export function hpValid(waN) {
  const d = String(waN || '').replace(/^62/, '');
  if (!/^8\d{8,11}$/.test(d)) return false;
  if (!/^8(1[1-9]|2[1-3]|3[1-3]|38|5[1-9]|7[7-8]|8[1-9]|9[5-9])/.test(d)) return false;
  if (/(\d)\1{6,}/.test(d.slice(3))) return false; // angka sama berderet (mis. 0812 2222 2222)
  return true;
}
// ID pelacakan iklan yang diisi manager di menu Aplikasi Bio → Pengaturan
export const PIXEL_RE = { meta: /^\d{10,20}$/, ga4: /^G-[A-Z0-9]{4,15}$/, gads: /^AW-\d{6,14}$/, gadsLabel: /^[A-Za-z0-9_-]{4,40}$/ };

// ===== Jejak perilaku & skor minat =====
export const JENIS_JEJAK = ['buka', 'lihat', 'unit', 'sim', 'banding', 'budget', 'fav', 'kirim', 'tour', 'rute', 'tanya', 'daftar', 'ajukan', 'kunjungan'];
const NAMA_TIPE = { 'tipe-a': 'Tipe A', 'tipe-b': 'Tipe B', 'tipe-c': 'Tipe C', 'corner-b': 'Tipe B Corner', 'corner-c': 'Tipe C Corner' };
const NAMA_CARA = { kpr: 'KPR', kpr5: 'KPR DP 5%', keras: 'tunai keras', dp20: 'DP20%+18x', dp30: 'DP30%+24x', flat60: 'flat 60x', t18: '18x', t24: '24x', t36: '36x', t48: '48x', t60: '60x' };
export const AMBANG_PANAS = 60, AMBANG_HANGAT = 30;
// rows: [{ jenis, isi, unit, created_at }] → { skor 0–100, label, ringkas }
export function skorJejak(rows) {
  const n = j => rows.filter(r => r.jenis === j).length, uniq = (j, k = 'isi') => new Set(rows.filter(r => r.jenis === j && r[k]).map(r => r[k]));
  const hari = new Set(rows.map(r => new Date(new Date(r.created_at).getTime() + 7 * 3600000).toISOString().slice(0, 10))).size;
  let skor = Math.min(10, n('lihat') * 2) + Math.min(9, uniq('unit', 'unit').size * 3) + Math.min(12, uniq('sim').size * 3)
    + (n('banding') ? 4 : 0) + (n('budget') ? 3 : 0) + (n('fav') ? 6 : 0) + (n('kirim') ? 10 : 0) + (n('tour') ? 2 : 0) + (n('rute') ? 3 : 0)
    + (n('tanya') ? 5 : 0) + (n('daftar') ? 5 : 0) + (n('kunjungan') ? 25 : 0) + (n('ajukan') ? 30 : 0) + Math.min(15, Math.max(0, hari - 1) * 5);
  skor = Math.min(100, skor);
  if (n('ajukan') || n('kunjungan')) skor = Math.max(skor, AMBANG_PANAS); // sudah mengajukan booking / menjadwalkan kunjungan = panas
  const hit = {}; rows.filter(r => r.jenis === 'lihat' && r.isi).forEach(r => { hit[r.isi] = (hit[r.isi] || 0) + 1; });
  const tipeTop = Object.entries(hit).sort((a, b) => b[1] - a[1])[0];
  const unitHit = {}; rows.filter(r => r.unit).forEach(r => { unitHit[r.unit] = (unitHit[r.unit] || 0) + 1; });
  const unitTop = Object.entries(unitHit).sort((a, b) => b[1] - a[1])[0];
  const cara = [...uniq('sim')].map(k => NAMA_CARA[k] || k).slice(0, 3);
  const r = [];
  if (tipeTop) r.push(`lihat ${NAMA_TIPE[tipeTop[0]] || tipeTop[0]} ${tipeTop[1]}×`);
  if (unitTop) r.push(`unit ${unitTop[0]}`);
  if (cara.length) r.push('simulasi ' + cara.join(', '));
  [['fav', 'simpan pilihan'], ['kirim', 'kirim ke pasangan'], ['banding', 'bandingkan cara bayar'], ['kunjungan', 'jadwalkan kunjungan'], ['ajukan', 'ajukan booking']].forEach(([j, t]) => { if (n(j)) r.push(t); });
  if (hari > 1) r.push(`kembali ${hari} hari`);
  return { skor, label: skor >= AMBANG_PANAS ? 'Panas' : skor >= AMBANG_HANGAT ? 'Hangat' : 'Dingin', ringkas: r.join(' · ') };
}
// Sumber kunjungan (first touch): utm_source / referrer / langsung
export function bersihSrc(x) {
  if (!x || typeof x !== 'object') return null;
  const o = {}; ['us', 'um', 'uc', 'ut', 'ref', 'lp', 'fb', 'g'].forEach(k => { if (x[k]) o[k] = bersih(x[k], k === 'lp' ? 200 : 100); });
  return Object.keys(o).length ? o : null;
}
export function sumberKelompok(src) {
  if (!src) return 'Langsung / tidak diketahui';
  if (src.us) return String(src.us).toLowerCase() + (src.um ? ' / ' + String(src.um).toLowerCase() : '');
  if (src.g) return 'google / cpc (gclid)';
  if (src.fb) return 'facebook / klik iklan (fbclid)';
  if (src.ref) return String(src.ref).toLowerCase().replace(/^www\./, '') + ' / referral';
  return 'Langsung / tidak diketahui';
}
export const sumberTeks = src => src ? [sumberKelompok(src), src.uc ? 'kampanye ' + src.uc : ''].filter(Boolean).join(' · ') : '';
export const bersih = (x, n = 120) => String(x ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

// ===== Verifikasi nomor WhatsApp (terbalik): pendaftar mengirim kode dari WA-nya ke nomor resmi =====
// Tidak ada pesan keluar dari kita, jadi tidak ada biaya pesan. Aktif bila setting.verifWA = true.
export const WA_RESMI = '6281385237865';
const ABJAD = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa huruf/angka yang mirip (O/0, I/1)
export const kodeVerif = () => 'FS' + Array.from(crypto.randomBytes(5), b => ABJAD[b % ABJAD.length]).join('');
export const teksVerif = kode => `Halo Bio District, saya verifikasi nomor untuk Aplikasi Bio District. Kode: ${kode}`;
// Pendaftar masih perlu verifikasi? (aturan menyala, punya kode, belum terverifikasi)
export const perluVerif = (setting, d) => !!(setting.verifWA && d && d.verif_kode && !d.verified_at);

// Pendaftar → lead CRM. Aturan pencatat pertama: nomor yang sudah ada di CRM tetap milik sales yang lebih dulu mencatatnya.
export async function buatLeadFlash(sql, d) {
  const waN = d.wa_norm, lewat = !!d.ref_username;
  let pemilik = d.pemilik || '', leadCode = null, leadBaru = false;
  const ada = await sql`SELECT l.lead_code, l.sales FROM leads l
    WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(l.wa,''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${waN}
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(l.kontak, '[]'::jsonb)) k
                  WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(k->>'wa',''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${waN})
    ORDER BY l.id LIMIT 1`.catch(() => sql`SELECT lead_code, sales FROM leads WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(wa,''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${waN} ORDER BY id LIMIT 1`);
  const jejak = 'Daftar Aplikasi Bio District ' + hariIni().split('-').reverse().join('/') + (lewat ? ' lewat link ' + pemilik : ' tanpa kode')
    + (d.agent_nama ? ` · Agent: ${d.agent_nama}${d.agent_kantor ? ' (' + d.agent_kantor + ')' : ''}${d.agent_wa ? ' WA +' + d.agent_wa : ''}` : '') + (d.verified_at || d.baruVerif ? ' · nomor WA terverifikasi' : '') + (d.src ? ' · sumber: ' + sumberTeks(d.src) : '');
  if (ada.length) {
    leadCode = ada[0].lead_code; pemilik = ada[0].sales || pemilik;
    await sql`UPDATE leads SET catatan = TRIM(BOTH ' ·' FROM COALESCE(catatan, '') || ${' · ' + jejak}), updated_at = now() WHERE lead_code = ${leadCode}`.catch(() => {});
    if (!ada[0].sales && pemilik) await sql`UPDATE leads SET sales = ${pemilik} WHERE lead_code = ${leadCode}`.catch(() => {});
  } else {
    const { siapkanStatusLog } = await import('@/lib/db'); await siapkanStatusLog(sql);
    const ins = await sql`INSERT INTO leads (tgl, nama, wa, email, domisili, sumber, project, sales, status, catatan, created_by)
      VALUES (${hariIni()}, ${d.nama}, ${d.wa}, ${d.email}, ${d.domisili}, 'Aplikasi Bio', ${PROJECT}, ${pemilik}, 'New', ${jejak}, 'flashsale') RETURNING id`;
    leadCode = 'LEAD-' + String(ins[0].id).padStart(4, '0'); leadBaru = true;
    await sql`UPDATE leads SET lead_code = ${leadCode} WHERE id = ${ins[0].id}`;
    if (d.src) { try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sumber_detail text`;
      await sql`UPDATE leads SET sumber_detail = ${'Aplikasi Bio · ' + sumberKelompok(d.src)}, campaign = COALESCE(NULLIF(campaign, ''), ${d.src.uc || ''}), konten = COALESCE(NULLIF(konten, ''), ${d.src.ut || ''}) WHERE id = ${ins[0].id}`; } catch (e) { console.error('sumber lead', e); } }
    if (d.agent_nama) await sql`UPDATE leads SET sales_tipe = 'agent', sales_kantor = ${d.agent_kantor || ''} WHERE id = ${ins[0].id}`.catch(() => {});
    if (pemilik) {
      try { await sql`INSERT INTO lead_assign (lead_code, dari, ke, oleh) VALUES (${leadCode}, ${''}, ${pemilik}, 'flashsale')`; } catch {}
      try { const { siapkanFuWajib, mulaiJadwalBaru } = await import('@/lib/fuwajib-db'); await siapkanFuWajib(sql); await mulaiJadwalBaru(sql, leadCode); } catch (e) { console.error('fu flashsale', e); }
      try { const { kirimPush } = await import('@/lib/push'); const u = await sql`SELECT username FROM users WHERE name = ${pemilik} AND active = true`;
        if (u.length) await kirimPush(sql, { usernames: u.map(x => x.username) }, { judul: '🏡 Lead Aplikasi Bio District baru', isi: `${d.nama} · ${d.wa}${d.agent_nama ? ' · agent ' + d.agent_nama + (d.agent_wa ? ' (+' + d.agent_wa + ')' : '') : ''}`, url: '/leads?lead=' + encodeURIComponent(leadCode), tag: 'fs-' + leadCode }); } catch (e) { console.error('push flashsale', e); }
    }
  }
  return { leadCode, pemilik, leadBaru };
}
// Tandai terverifikasi + buat lead yang ditunda (dipakai webhook WA, tombol manager, dan saat aturan dimatikan)
export async function sahkanDaftar(sql, d, oleh) {
  const u = await sql`UPDATE flash_daftar SET verified_at = now(), verif_oleh = ${oleh} WHERE id = ${d.id} AND verified_at IS NULL RETURNING id`;
  if (!u.length && d.lead_code) return d;
  if (!d.lead_code && !d.uji) {
    const r = await buatLeadFlash(sql, { ...d, baruVerif: oleh !== 'aturan-mati' });
    await sql`UPDATE flash_daftar SET lead_code = ${r.leadCode}, pemilik = ${r.pemilik}, lead_baru = ${r.leadBaru} WHERE id = ${d.id}`;
    await sql`UPDATE flash_pesan SET lead_code = ${r.leadCode} WHERE daftar_id = ${d.id} AND lead_code IS NULL`.catch(() => {});
    return { ...d, lead_code: r.leadCode, pemilik: r.pemilik };
  }
  return d;
}
// Dipanggil webhook WA untuk setiap pesan masuk ke nomor Bio District.
// Kode cocok DAN pengirimnya nomor yang didaftarkan → terverifikasi (true = pesan sudah ditangani, jangan diproses sebagai chat biasa).
export async function verifikasiDariWA(sql, wa, isi) {
  const m = /\bFS[\s-]?([A-HJ-NP-Z2-9]{5})\b/i.exec(String(isi || ''));
  if (!m) return null;
  await siapkanFlash(sql);
  const kode = 'FS' + m[1].toUpperCase();
  const d = (await sql`SELECT * FROM flash_daftar WHERE verif_kode = ${kode} ORDER BY id DESC LIMIT 1`)[0];
  if (!d || d.wa_norm !== wa) return null;      // nomor pengirim berbeda dari yang didaftarkan → tidak sah, diperlakukan chat biasa
  const hasil = await sahkanDaftar(sql, d, 'wa');
  return { lead_code: hasil.lead_code || null, uji: !!d.uji };
}
