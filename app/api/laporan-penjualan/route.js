import { db } from '@/lib/db';
import { requireUser, lihatBaris, pesanProyek } from '@/lib/auth';
import { siapkanKpr, statusKpr, daftarBerkas } from '@/lib/kpr';
import { imporPenjualan, SUMBER_PENJUALAN } from '@/lib/impor-penjualan';
import { denganLog } from '@/lib/log';
import { PROMO, PROGRAM_BIO, PROGRAM_PERMAI } from '@/lib/presentasi';
import { batalDianulir } from '@/lib/batal-dianulir';
import { urutKejadian } from '@/lib/urut-kejadian';

export const dynamic = 'force-dynamic';

// ===== Laporan Penjualan: perjalanan tiap konsumen/unit dari Reserved → Booking / Batal, cara bayar, dan update status terakhir =====
// Kolom tambahan transaksi untuk laporan penjualan (diisi saat impor buku penjualan resmi)
// Cukup sekali per instance server (dulu 9 ALTER TABLE berurutan di SETIAP permintaan → lambat & mengunci tabel transaksi)
let kolomSiap = false;
async function siapkanKolomPenjualan(sql) {
  if (kolomSiap) return;
  for (const q of [
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS no_kontrak text`, sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS skema text`,
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS cicilan integer`, sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS harga_cash numeric`,
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS dana_dibayar numeric`, sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS dana_hangus numeric`,
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS dana_refund numeric`, sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS batal_refund boolean`,
    sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS ganti_kontrak boolean`,
  ]) { try { await q; } catch {} }
  kolomSiap = true;
}
const tglOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const tglStr = t => (t instanceof Date ? t.toISOString() : String(t || '')).slice(0, 10);
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
// Rupiah ringkas: Rp1,25 M / Rp179,2 jt
const rpS = n => { const v = Number(n) || 0; return v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'; };
const teksPlafon = r => r.plafon ? `plafon ${rpS(r.plafon)}${r.plafon_sumber === 'disetujui' ? ' (disetujui bank)' : r.plafon_sumber === 'harga' ? ' (harga transaksi, sementara)' : ' (pengajuan)'}` : 'plafon belum dicatat';
const tglId = t => { const d = tglStr(t); return d ? `${Number(d.slice(8, 10))} ${BLN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : ''; };

function teksUpdate(r) {
  const tambah = (t, ...x) => [t, ...x.filter(Boolean)].join(' · ');
  if (r.status === 'Ganti kontrak') return `Ganti kontrak ${tglId(r.tgl_batal)} — diganti kontrak baru konsumen yang sama` + (r.alasan_batal ? ` (${r.alasan_batal.replace(/^Ganti kontrak · ?/, '')})` : '');
  if (r.status === 'Batal') return `Batal ${tglId(r.tgl_batal)}` + (r.alasan_batal ? ` — ${r.alasan_batal}` : '');
  if (/kpr/i.test(r.bayar || '')) {
    const k = r.kpr;
    if (k?.akad_realisasi) return tambah(`Akad terealisasi ${tglId(k.akad_realisasi)}` + (k.akad_bank ? ` (${k.akad_bank})` : ''), r.no_kontrak ? 'kontrak ' + r.no_kontrak : '', k.catatan, r.catatan);
    if (k?.akad_tgl) return tambah(`Rencana akad ${tglId(k.akad_tgl)}` + (k.akad_bank ? ` (${k.akad_bank})` : '') + ' — SP3K terbit', teksPlafon(r), k.catatan);
    if (r.status === 'Reserved') return 'Reserved — KPR ' + (k?.label && k.label !== 'Menunggu Booking' ? k.label : 'belum dimulai') + ' (dihitung setelah Booking)';
    if (!k) return tambah('Booking — proses KPR belum dicatat', r.plafon ? teksPlafon(r) : '');
    return tambah(`Proses KPR: ${k.label}` + (k.banks.length ? ` (${k.banks.join(', ')})` : '') + (k.updated_at ? ` · update ${tglId(k.updated_at)}` : ''), teksPlafon(r), k.catatan);
  }
  const awal = r.status === 'Booking' ? 'Booking — ' : 'Reserved — ';
  if (/bertahap/i.test(r.bayar || '')) return awal + `Cash bertahap${r.cicilan ? ' ' + r.cicilan + 'x' : ''}` + (r.catatan ? ` · ${r.catatan}` : '');
  if (/cash/i.test(r.bayar || '')) return awal + 'Cash keras' + (r.catatan ? `, ${r.catatan}` : '');
  return awal + (r.bayar || 'cara bayar belum diisi') + (r.catatan ? ` · ${r.catatan}` : '');
}

// ===== Keterangan lengkap Proses KPR (bank & AO, tahap, kendala, rencana akad, SLIK, berkas, catatan & riwayat) — tanpa kalimat dobel =====
const normK = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function mirip(a, b) {
  const x = normK(a), y = normK(b); if (!x || !y) return false;
  if (x === y || (y.length >= 12 && x.includes(y)) || (x.length >= 12 && y.includes(x))) return true;
  const A = new Set(x.split(' ')), B = new Set(y.split(' '));
  if (Math.min(A.size, B.size) < 6) return false; // kalimat pendek: hanya dianggap sama bila persis / termuat (mis. "Sudah sign" ≠ "Belum sign")
  let s = 0; A.forEach(w => { if (B.has(w)) s++; });
  return s / Math.min(A.size, B.size) >= 0.8;
}
const tglPendekId = t => { const d = new Date(t); return isNaN(d) ? '' : `${new Date(d.getTime() + 7 * 3600e3).getUTCDate()} ${BLN[new Date(d.getTime() + 7 * 3600e3).getUTCMonth()]}`; };
async function keteranganKpr(sql, kodes) {
  const out = {};
  if (!kodes.length) return out;
  const ks = await sql`SELECT id, lead_code, profil, berkas, slik_status, slik_catatan, akad_tgl::text AS akad_tgl, akad_bank_id, akad_catatan, catatan, updated_at FROM kpr WHERE lead_code = ANY(${kodes}::text[])`;
  const ids = ks.map(k => k.id);
  if (!ids.length) return out;
  const bk = await sql`SELECT id, kpr_id, bank, ao_nama, cabang, tahap, kendala, updated_at FROM kpr_bank WHERE kpr_id = ANY(${ids}::int[]) ORDER BY id`;
  const lg = await sql`SELECT kpr_id, waktu, isi FROM kpr_log WHERE kpr_id = ANY(${ids}::int[]) ORDER BY waktu DESC`.catch(() => []);
  const berkasP = await daftarBerkas(sql);
  for (const k of ks) {
    const bagian = [], sudah = [];
    // potongan kalimat (dipisah titik / " · ") yang sudah tertulis tidak diulang
    const potong = t => String(t || '').split(/\s+·\s+|\.(?=\s|[A-Z])|\n+/).map(x => x.replace(/^\s*(catatan|kendala[^:]*)\s*:\s*/i, '').trim()).filter(x => x.length > 2);
    const tambah = (teks, kunci = teks) => { if (!teks || sudah.some(x => mirip(x, kunci))) return; sudah.push(kunci, ...potong(kunci)); bagian.push(teks); };
    const b = bk.filter(x => x.kpr_id === k.id);
    b.forEach(x => { const ao = String(x.ao_nama || '').trim(); const cb = String(x.cabang || '').trim();
      tambah(`${x.bank}${cb && cb !== '-' ? ' ' + cb : ''}${ao && ao !== '-' ? ' (AO ' + ao + ')' : ''}: ${x.tahap}${x.kendala ? ' — ' + String(x.kendala).trim() : ''}`, x.kendala ? x.kendala : x.bank + ' ' + x.tahap); });
    if (k.akad_tgl) tambah(`Rencana akad ${tglId(k.akad_tgl)}${(b.find(x => x.id === k.akad_bank_id) || {}).bank ? ' (' + b.find(x => x.id === k.akad_bank_id).bank + ')' : ''}${k.akad_catatan ? ' — ' + k.akad_catatan : ''}`);
    if (k.slik_status) tambah(`SLIK ${k.slik_status}${k.slik_catatan ? ' — ' + k.slik_catatan : ''}`, 'slik ' + k.slik_status + ' ' + (k.slik_catatan || ''));
    const daftar = berkasP[k.profil] || [];
    if (daftar.length) { const ok = (Array.isArray(k.berkas) ? k.berkas : []).filter(x => daftar.includes(x)).length; tambah(`Berkas ${ok}/${daftar.length} lengkap`, 'berkas lengkap'); }
    if (k.catatan) tambah(`Catatan: ${String(k.catatan).trim()}`, k.catatan);
    // Riwayat catatan & kendala sebelumnya (terbaru dulu, maks. 4) — yang sama / mirip dengan di atas tidak diulang
    let n = 0;
    for (const l of lg.filter(x => x.kpr_id === k.id)) {
      const m = /^(Catatan|Kendala [^:]+|Dari Report Proses KPR[^:]*):\s*(.+)$/s.exec(String(l.isi || ''));
      if (!m || n >= 4) continue;
      const isi = m[2].trim(); if (!isi || sudah.some(x => mirip(x, isi))) continue;
      const baru = potong(isi).filter(f => !sudah.some(x => mirip(x, f)));
      if (!baru.length) continue;
      sudah.push(isi, ...baru); bagian.push(`${tglPendekId(l.waktu)}: ${baru.join('. ')}`); n++;
    }
    const upd = [k.updated_at, ...b.map(x => x.updated_at)].filter(Boolean).map(x => new Date(x).getTime()).sort((a, c) => c - a)[0];
    out[k.lead_code] = bagian.join(' · ') + (upd ? ` · update terakhir ${tglId(new Date(upd + 7 * 3600e3).toISOString())}` : '');
  }
  return out;
}

export async function GET(req) {
  const { user, err } = await requireUser(['manager', 'ceo']); if (err) return err;
  const sql = db();
  const q = new URL(req.url).searchParams;
  const d1 = tglOk(q.get('d1')) ? q.get('d1') : null, d2 = tglOk(q.get('d2')) ? q.get('d2') : null;
  const pj = q.get('project') || null, sales = q.get('sales') || null;
  if (pj && user.projects && !user.projects.includes(pj)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  await siapkanKolomPenjualan(sql);
  await siapkanKpr(sql);

  let trx = await sql`SELECT t.id, t.lead_code, t.jenis, t.tgl::text AS tgl, t.nilai, t.nilai_jual, t.catatan, t.unit, t.cicilan, t.created_at,
      t.no_kontrak, t.skema, t.harga_cash, t.dana_dibayar, t.dana_hangus, t.dana_refund, t.batal_refund, t.ganti_kontrak,
      COALESCE(NULLIF(t.project, ''), l.project, '') AS project, COALESCE(NULLIF(t.bayar, ''), l.bayar, '') AS bayar,
      l.nama, l.tipe, l.sales, l.sumber, l.walkin_info, l.campaign, l.created_by AS lead_by
    FROM transactions t JOIN leads l ON l.lead_code = t.lead_code
    WHERE (${pj}::text IS NULL OR COALESCE(NULLIF(t.project, ''), l.project, '') = ${pj}) AND (${sales}::text IS NULL OR l.sales = ${sales})
    ORDER BY t.lead_code, t.tgl, CASE WHEN t.jenis = 'Batal' THEN 0 ELSE 1 END, t.id`;
  // Gabungkan per konsumen + unit (urutan hari yang sama: lib/urut-kejadian)
  trx = urutKejadian(trx).sort((a, b) => a.lead_code.localeCompare(b.lead_code) || String(a.tgl).localeCompare(String(b.tgl)) || 0);
  const grup = new Map();
  const segKe = {}; // kontrak baru setelah Batal di lead + unit yang sama (mis. ganti kontrak) = baris laporan tersendiri
  for (const t of trx) {
    if (batalDianulir(t)) continue; // pembatalan yang dianulir sementara (lib/batal-dianulir)
    if (!lihatBaris(user, { project: t.project, sales: t.sales, created_by: t.lead_by })) continue;
    const k0 = t.lead_code + '|' + (t.unit || '');
    let k = k0 + '#' + (segKe[k0] || 0);
    if (grup.get(k)?.terakhir === 'Batal' && ['Reserved', 'Booking', 'Closing'].includes(t.jenis)) { segKe[k0] = (segKe[k0] || 0) + 1; k = k0 + '#' + segKe[k0]; }
    const g = grup.get(k) || { seg: segKe[k0] || 0, lead_code: t.lead_code, nama: t.nama, project: t.project, unit: t.unit || '', tipe: t.tipe || '', sales: t.sales || '', sumber: t.sumber || '', campaign: t.campaign || '', walkin_info: t.walkin_info || '',
      walkin_info: t.walkin_info || '', campaign: t.campaign || '', tgl_reserved: null, nilai_reserved: 0, tgl_booking: null, nilai_booking: 0, harga: null, bayar: '', cicilan: null,
      tgl_batal: null, alasan_batal: '', catatan: '', terakhir: '', updated: null, no_kontrak: '', skema: '', harga_cash: null, dana_dibayar: null, dana_hangus: null, dana_refund: null, batal_refund: null };
    if (t.jenis === 'Reserved' && !g.tgl_reserved) { g.tgl_reserved = t.tgl; g.nilai_reserved = Number(t.nilai || 0); }
    if ((t.jenis === 'Booking' || t.jenis === 'Closing') && !g.tgl_booking) { g.tgl_booking = t.tgl; g.nilai_booking = Number(t.nilai || 0); }
    if (t.jenis === 'Batal') { g.tgl_batal = t.tgl; g.alasan_batal = t.catatan || ''; g.dana_dibayar = t.dana_dibayar != null ? Number(t.dana_dibayar) : null; g.dana_hangus = t.dana_hangus != null ? Number(t.dana_hangus) : null; g.dana_refund = t.dana_refund != null ? Number(t.dana_refund) : null; g.batal_refund = t.batal_refund; g.ganti = t.ganti_kontrak === true; }
    if (t.no_kontrak) g.no_kontrak = t.no_kontrak;
    if (t.skema) g.skema = t.skema;
    if (t.harga_cash) g.harga_cash = Number(t.harga_cash);
    if (t.nilai_jual) g.harga = Number(t.nilai_jual);
    if (t.bayar) g.bayar = t.bayar;
    if (t.cicilan) g.cicilan = t.cicilan;
    if (t.jenis !== 'Batal' && t.catatan) g.catatan = t.catatan;
    g.terakhir = t.jenis; g.updated = t.created_at;
    grup.set(k, g);
  }
  // Booking fee hanya ditampilkan bila terkonfirmasi:
  //  · kontrak hasil impor data lama ("Import Kontrak" / "Import Penjualan") tidak membawa BF di sumbernya — nilai bawaan impor tidak dipakai
  //  · kontrak batal dari buku penjualan: BF = uang yang dibayar konsumen (kolom Payment di sheet Batal)
  //  · transaksi yang diinput tim di CRM: sesuai inputnya
  for (const g of grup.values()) {
    if (/^import/i.test(g.sumber || '')) { g.nilai_booking = 0; g.nilai_reserved = 0; g.bf_sumber = ''; }
    else g.bf_sumber = g.nilai_booking ? 'input CRM' : '';
    if (g.dana_dibayar != null && g.dana_dibayar > 0) {
      if (g.tgl_booking) { g.nilai_booking = g.dana_dibayar; g.bf_sumber = 'buku penjualan (Payment)'; }
      else { g.nilai_reserved = g.dana_dibayar; }
    }
  }
  let rows = [...grup.values()].map(g => {
    // Ganti kontrak (kontrak lama dibatalkan lalu langsung diganti kontrak baru konsumen yang sama) bukan penjualan baru dan bukan batal
    g.status = g.terakhir === 'Batal' ? (g.ganti ? 'Ganti kontrak' : 'Batal') : g.tgl_booking ? 'Booking' : 'Reserved';
    if (g.status === 'Booking' || g.status === 'Reserved') { g.tgl_batal = null; g.alasan_batal = ''; }
    g.lama = g.tgl_reserved && g.tgl_booking ? Math.round((Date.parse(g.tgl_booking) - Date.parse(g.tgl_reserved)) / 86400000) : (g.tgl_booking ? 0 : null);
    return g;
  });
  // Status KPR per lead (semua kontrak — dipakai juga untuk total plafon di posisi s.d. hari ini)
  const kodes = [...new Set(rows.map(g => g.lead_code))];
  if (kodes.length) {
    const ks = await sql`SELECT k.id, k.lead_code, k.slik_tgl, k.akad_bank_id, k.akad_tgl::text AS akad_tgl, k.akad_realisasi::text AS akad_realisasi, k.updated_at, k.catatan, k.plafon FROM kpr k WHERE k.lead_code = ANY(${kodes}::text[])`;
    const ids = ks.map(k => k.id);
    const bk = ids.length ? await sql`SELECT id, kpr_id, bank, tahap, plafon_setuju FROM kpr_bank WHERE kpr_id = ANY(${ids}::int[]) ORDER BY id` : [];
    const peta = {};
    ks.forEach(k => { const b = bk.filter(x => x.kpr_id === k.id); const st = statusKpr(k, b, 'Booking');
      const setuju = Number((b.find(x => x.id === k.akad_bank_id) || {}).plafon_setuju) || Math.max(0, ...b.map(x => Number(x.plafon_setuju) || 0));
      peta[k.lead_code] = { label: st.label, kategori: st.kategori, banks: b.filter(x => !['Ditolak', 'Tidak dilanjutkan'].includes(x.tahap)).map(x => x.bank),
        akad_bank: (b.find(x => x.id === k.akad_bank_id) || {}).bank || '', akad_tgl: k.akad_tgl, akad_realisasi: k.akad_realisasi, updated_at: tglStr(k.updated_at), catatan: String(k.catatan || '').trim(),
        plafon_setuju: setuju || null, plafon_aju: Number(k.plafon) || null }; });
    rows.forEach(g => { g.kpr = peta[g.lead_code] || null; });
  }
  // Plafon KPR: disetujui bank (SP3K) → pengajuan di Proses KPR → belum tercatat: sementara memakai harga transaksi
  rows.forEach(g => {
    if (!/kpr/i.test(g.bayar || '') || g.status !== 'Booking' || g.kpr?.akad_realisasi) return; // hanya yang masih proses KPR
    if (g.kpr?.plafon_setuju) { g.plafon = g.kpr.plafon_setuju; g.plafon_sumber = 'disetujui'; }
    else if (g.kpr?.plafon_aju) { g.plafon = g.kpr.plafon_aju; g.plafon_sumber = 'pengajuan'; }
    else if (g.harga) { g.plafon = g.harga; g.plafon_sumber = 'harga'; }
  });
  // ===== Posisi kumulatif s.d. hari ini (tidak terpengaruh filter periode; tetap mengikuti filter project & sales) =====
  const hariIni = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const kodesSemua = [...new Set(rows.map(g => g.lead_code))];
  const akadPeta = {};
  if (kodesSemua.length) (await sql`SELECT lead_code, akad_realisasi::text AS r FROM kpr WHERE lead_code = ANY(${kodesSemua}::text[])`).forEach(k => { akadPeta[k.lead_code] = k.r; });
  const jum = (arr, f) => arr.reduce((a, g) => a + (Number(g[f]) || 0), 0);
  const aktif = rows.filter(g => g.status === 'Booking'), resv = rows.filter(g => g.status === 'Reserved');
  const batalBk = rows.filter(g => g.status === 'Batal' && g.tgl_booking), batalRv = rows.filter(g => g.status === 'Batal' && !g.tgl_booking);
  const kpr = aktif.filter(g => /kpr/i.test(g.bayar || '')), akad = kpr.filter(g => akadPeta[g.lead_code]), belum = kpr.filter(g => !akadPeta[g.lead_code]);
  // Semua angka per tahun & per periode memakai TANGGAL PENJUALAN (tgl Booking; tgl Reserved bila belum sempat Booking),
  // sehingga kontrak tahun lalu yang batal tahun ini tetap dihitung di tahun penjualannya, bukan di tahun pembatalannya.
  const tglJual = g => g.tgl_booking || g.tgl_reserved || g.tgl_batal || '';
  const tahun = [...new Set(rows.filter(g => g.status !== 'Ganti kontrak').map(tglJual).filter(Boolean).map(t => t.slice(0, 4)))].sort();
  const kumulatif = {
    per: hariIni,
    penjualan: { n: aktif.length, nilai: jum(aktif, 'harga'), cash: jum(aktif, 'harga_cash'), kpr: kpr.length, akad: akad.length, belumAkad: kpr.length - akad.length, bertahap: aktif.filter(g => /bertahap/i.test(g.bayar || '')).length, keras: aktif.filter(g => /keras/i.test(g.bayar || '')).length },
    // Plafon hanya untuk konsumen yang MASIH PROSES KPR (Booking KPR belum akad)
    plafonKpr: { n: belum.length, total: jum(belum, 'plafon'), tercatat: belum.filter(g => g.plafon).length, kosong: belum.filter(g => !g.plafon).length,
      sementara: belum.filter(g => g.plafon_sumber === 'harga').length },
    reserved: { n: resv.length, nilai: jum(resv, 'harga') },
    bookingTercatat: { n: aktif.length + batalBk.length, nilai: jum(aktif, 'harga') + jum(batalBk, 'harga') },
    batalBooking: { n: batalBk.length, nilai: jum(batalBk, 'harga'), nonrefund: batalBk.filter(g => g.batal_refund === false).length, refund: batalBk.filter(g => g.batal_refund === true).length,
      nilaiNonrefund: jum(batalBk.filter(g => g.batal_refund === false), 'harga'), nilaiRefund: jum(batalBk.filter(g => g.batal_refund === true), 'harga'),
      dibayar: jum(batalBk, 'dana_dibayar'), hangus: jum(batalBk, 'dana_hangus'), dikembalikan: jum(batalBk, 'dana_refund'),
      // uang yang benar-benar diterima / hangus / dikembalikan, per jenis pembatalan (bukan nilai kontrak)
      danaNonrefund: { dibayar: jum(batalBk.filter(g => g.batal_refund === false), 'dana_dibayar'), hangus: jum(batalBk.filter(g => g.batal_refund === false), 'dana_hangus') },
      danaRefund: { dibayar: jum(batalBk.filter(g => g.batal_refund === true), 'dana_dibayar'), hangus: jum(batalBk.filter(g => g.batal_refund === true), 'dana_hangus'), dikembalikan: jum(batalBk.filter(g => g.batal_refund === true), 'dana_refund') } },
    batalReserved: { n: batalRv.length, nilai: jum(batalRv, 'harga') },
    gantiKontrak: { n: rows.filter(g => g.status === 'Ganti kontrak').length, nama: rows.filter(g => g.status === 'Ganti kontrak').map(g => `${g.nama} (${g.unit})`) },
    perTahun: tahun.map(th => { const di = g => tglJual(g).startsWith(th); const bk = [...aktif, ...batalBk].filter(di);
      return { tahun: th, booking: bk.length, nilaiBooking: jum(bk, 'harga'), aktif: aktif.filter(di).length, nilaiAktif: jum(aktif.filter(di), 'harga'),
        batal: batalBk.filter(di).length, nilaiBatal: jum(batalBk.filter(di), 'harga'), reserved: resv.filter(di).length, batalReserved: batalRv.filter(di).length }; }),
  };

  // KPR yang masih berjalan (Booking KPR, belum akad) — semua periode, posisi hari ini
  kumulatif.prosesKpr = belum.map(g => ({ lead_code: g.lead_code, nama: g.nama, project: g.project, unit: g.unit, tipe: g.tipe, sales: g.sales, tgl_booking: g.tgl_booking, harga: g.harga,
    plafon: g.plafon || null, plafon_sumber: g.plafon_sumber || '', banks: g.kpr?.banks || [], tahap: g.kpr ? (g.kpr.akad_tgl ? 'SP3K / rencana akad' : g.kpr.label) : 'Belum dicatat',
    update: '' })).sort((a, b) => String(a.tgl_booking || '').localeCompare(String(b.tgl_booking || '')));
  { const ket = await keteranganKpr(sql, [...new Set(kumulatif.prosesKpr.map(x => x.lead_code))]);
    kumulatif.prosesKpr.forEach(x => { x.update = ket[x.lead_code] || 'Proses KPR belum dicatat di menu Proses KPR'; }); }
  // Filter periode: kontrak yang TANGGAL PENJUALANNYA (Booking; Reserved bila belum Booking) ada di dalam rentang.
  // Status tetap posisi per hari ini — kontrak tahun lalu yang batal tahun ini tidak masuk laporan tahun ini.
  const dalam = t => t && (!d1 || t >= d1) && (!d2 || t <= d2);
  if (d1 || d2) rows = rows.filter(g => dalam(tglJual(g)));

  // Status tampilan: Booking yang akad KPR-nya sudah terealisasi ditampilkan "Akad" (tetap dihitung sebagai Booking di ringkasan)
  rows.forEach(g => { g.akad = g.status === 'Booking' && /kpr/i.test(g.bayar || '') && g.kpr?.akad_realisasi ? g.kpr.akad_realisasi : null; g.status_tampil = g.akad ? 'Akad' : g.status;
    g.proses_kpr = g.status === 'Booking' && /kpr/i.test(g.bayar || '') && !g.akad; });
  rows.forEach(g => { g.update_terakhir = teksUpdate(g); g.cara_bayar = /bertahap/i.test(g.bayar || '') && g.cicilan ? `${g.bayar} ${g.cicilan}x` : g.bayar; });
  rows.sort((a, b) => String(a.tgl_reserved || a.tgl_booking || '').localeCompare(String(b.tgl_reserved || b.tgl_booking || '')) || a.lead_code.localeCompare(b.lead_code));
  // Impor buku penjualan resmi yang belum dijalankan (sekali per project) — tombolnya hilang sendiri setelah impor
  let imporTersedia = [];
  if (user.role === 'manager') {
    const sudah = await sql`SELECT items FROM settings WHERE key = 'impor_penjualan'`.catch(() => []);
    const done = sudah[0]?.items || {};
    imporTersedia = Object.entries(SUMBER_PENJUALAN).filter(([p, src]) => !(done[p] === (src.versi || src.per)) && (!pj || pj === p)).map(([p, src]) => ({ project: p, per: src.per, label: src.label, kpr: (src.kpr || []).length }));
  }
  // Prospek bulan berjalan — daftar yang diisi manual di Presentasi Project (Kelola prospek)
  let prospek = [];
  try {
    const simpan = (await sql`SELECT items FROM settings WHERE key = 'presentasi_prospek'`.catch(() => []))[0]?.items || {};
    const harga = { 'BIO DISTRICT': Object.fromEntries((PROGRAM_BIO.tipe || []).map(t => [t.tipe.slice(-1), t.harga])), 'PERMAI INDAH': { A: PROGRAM_PERMAI.harga, B: PROGRAM_PERMAI.harga, C: PROGRAM_PERMAI.harga, X: PROGRAM_PERMAI.harga } };
    prospek = ['BIO DISTRICT', 'PERMAI INDAH'].filter(p => (!pj || pj === p) && (!user.projects || user.projects.includes(p))).map(p => {
      const ps = simpan[p] || PROMO[p]?.prospek || { daftar: [] };
      const daftar = (ps.daftar || []).filter(x => !sales || x.sales === sales).map(x => { const h = (x.tipe || []).map(t => harga[p]?.[t]).filter(Boolean), u = Number(x.unit) || 1;
        return { ...x, unit: u, nilai_min: h.length ? Math.min(...h) * u : 0, nilai_max: h.length ? Math.max(...h) * u : 0 }; });
      return { project: p, bulan: ps.bulan || hariIni.slice(0, 7), daftar };
    }).filter(x => x.daftar.length || !pj);
  } catch (e) { console.error('prospek laporan', e); }
  return Response.json({ d1, d2, project: pj, sales, dibuat: new Date().toISOString(), oleh: user.name, rows, kumulatif, imporTersedia, prospek });
}

// ===== Impor buku penjualan resmi (Manager) — cek dulu, lalu impor; setelah impor tombolnya tidak tampil lagi =====
async function _POST(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  const sql = db();
  const b = await req.json().catch(() => ({}));
  if (b.aksi !== 'impor' || !SUMBER_PENJUALAN[b.project]) return Response.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
  const hasil = await imporPenjualan(sql, user, { project: b.project, cek: b.cek === true });
  if (b.cek !== true) {
    const lama = await sql`SELECT items FROM settings WHERE key = 'impor_penjualan'`.catch(() => []);
    const isi = { ...(lama[0]?.items || {}), [b.project]: SUMBER_PENJUALAN[b.project].versi || hasil.per };
    await sql`INSERT INTO settings (key, items) VALUES ('impor_penjualan', ${JSON.stringify(isi)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(isi)}`;
  }
  return Response.json({ ok: true, ...hasil, aksi: (b.cek ? 'Cek' : 'Impor') + ' buku penjualan ' + b.project + ' per ' + hasil.per });
}
export const POST = denganLog('Report', _POST, ({ out }) => ({ detail: out.aksi || '' }));
