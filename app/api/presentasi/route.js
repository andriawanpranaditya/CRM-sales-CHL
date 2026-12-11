import { riwayatFU } from '@/lib/fuwajib-db';
import { ringkasFollowUp } from '@/lib/ringkas-fu';
import { profilLead } from '@/lib/profil-lead';
import { kanalLead } from '@/lib/presentasi-marketing';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { hitungVisitor, siapkanJanjian } from '@/lib/janjian';
import { bolehPresentasi } from '@/lib/presentasi';
import { ringkasMarketing } from '@/lib/presentasi-marketing';
import { analisaCampaign } from '@/lib/campaign-kreatif';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Data tambahan untuk Presentasi Project (khusus akun Andriawan) =====
// Penjualan & KPR diambil halaman dari /api/laporan-penjualan (aturan sama dengan Laporan Penjualan);
// di sini: lead & visitor, catatan/riwayat KPR terbaru, dan lead per bulan untuk pembanding promo.
const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const tglStr = v => !v ? '' : (v instanceof Date ? new Date(v.getTime() + 7 * 3600000).toISOString().slice(0, 10) : String(v).slice(0, 10));

// Kalimat slide yang diedit (disimpan di settings 'presentasi_teks': { kunci: teks })
async function ambilSembunyi(sql) { const r = await sql`SELECT items FROM settings WHERE key = 'presentasi_sembunyi'`.catch(() => []); return Array.isArray(r[0]?.items) ? r[0].items : []; }
async function ambilProspek(sql) { const r = await sql`SELECT items FROM settings WHERE key = 'presentasi_prospek'`.catch(() => []); return r[0]?.items && typeof r[0].items === 'object' && !Array.isArray(r[0].items) ? r[0].items : {}; }
async function ambilTeks(sql) { const r = await sql`SELECT items FROM settings WHERE key = 'presentasi_teks'`.catch(() => []); return r[0]?.items || {}; }
export async function POST(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  if (!bolehPresentasi(user)) return Response.json({ error: 'Menu ini khusus akun Head of Sales & Marketing' }, { status: 403 });
  const sql = db();
  const b = await req.json().catch(() => ({}));
  // Slide yang disembunyikan saat presentasi & PDF
  // Daftar prospek per project (diedit dari menu Presentasi)
  if (b.aksi === 'prospek' && ['BIO DISTRICT', 'PERMAI INDAH'].includes(b.project)) {
    const semua = { ...(await ambilProspek(sql)) };
    if (b.reset) delete semua[b.project];
    else {
      const t = (x, n = 300) => String(x ?? '').slice(0, n);
      const daftar = (Array.isArray(b.daftar) ? b.daftar : []).slice(0, 30).map(x => ({
        nama: t(x.nama, 80), sales: t(x.sales, 60), peran: t(x.peran, 40), keteranganUnit: t(x.keteranganUnit, 80),
        tipe: (Array.isArray(x.tipe) ? x.tipe : []).filter(y => ['A', 'B', 'C', 'X'].includes(y)), unit: Math.max(1, Math.min(20, Number(x.unit) || 1)),
        update: t(x.update), tahap: t(x.tahap, 40), langkah: t(x.langkah), target: /^\d{4}-\d{2}-\d{2}$/.test(String(x.target || '')) ? x.target : '' })).filter(x => x.nama.trim());
      semua[b.project] = { bulan: /^\d{4}-\d{2}$/.test(b.bulan || '') ? b.bulan : null, daftar };
    }
    await sql`INSERT INTO settings (key, items) VALUES ('presentasi_prospek', ${JSON.stringify(semua)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(semua)}`;
    return Response.json({ ok: true, prospek: semua });
  }
  if (b.aksi === 'sembunyi' && b.id && String(b.id).length <= 200) {
    const daftar = new Set(await ambilSembunyi(sql));
    if (b.sembunyi) daftar.add(String(b.id)); else daftar.delete(String(b.id));
    await sql`INSERT INTO settings (key, items) VALUES ('presentasi_sembunyi', ${JSON.stringify([...daftar])}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify([...daftar])}`;
    return Response.json({ ok: true, sembunyi: [...daftar] });
  }
  if (b.aksi !== 'teks' || !b.k || String(b.k).length > 200) return Response.json({ error: 'Permintaan tidak dikenal' }, { status: 400 });
  const isi = { ...(await ambilTeks(sql)) };
  if (b.teks == null || !String(b.teks).trim()) delete isi[b.k]; else isi[b.k] = String(b.teks).slice(0, 6000);
  await sql`INSERT INTO settings (key, items) VALUES ('presentasi_teks', ${JSON.stringify(isi)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(isi)}`;
  return Response.json({ ok: true, teks: isi });
}

let kolomLeadSiap = false; // ALTER cukup sekali per instance
export async function GET(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  if (!bolehPresentasi(user)) return Response.json({ error: 'Menu ini khusus akun Head of Sales & Marketing' }, { status: 403 });
  const sql = db();
  const q = new URL(req.url).searchParams;
  if (q.get('teks')) return Response.json({ teks: await ambilTeks(sql), sembunyi: await ambilSembunyi(sql), prospek: await ambilProspek(sql) });
  const pj = q.get('project');
  if (!pj) return Response.json({ error: 'project wajib' }, { status: 400 });
  const today = hariIniWIB();
  const okTgl = t => /^\d{4}-\d{2}-\d{2}$/.test(t || '');
  // Periode: dari–sampai (bawaan 1 Januari tahun ini s.d. hari ini); sampai tidak melewati hari ini
  const sampai = okTgl(q.get('sampai')) && q.get('sampai') < today ? q.get('sampai') : today;
  let dari = okTgl(q.get('dari')) ? q.get('dari') : today.slice(0, 4) + '-01-01'; if (dari > sampai) dari = sampai;
  const awalTahun = dari < today.slice(0, 4) + '-01-01' ? dari : today.slice(0, 4) + '-01-01';
  await siapkanJanjian(sql);

  if (!kolomLeadSiap) { try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS usia text`; await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS domisili text`; kolomLeadSiap = true; } catch {} }
  const leads = await sql`SELECT l.lead_code, l.tgl::text AS tgl, l.created_at, l.status, l.sales, l.sumber, l.walkin_info, l.campaign, u.role AS creator_role,
      ((COALESCE(l.domisili, '') <> '')::int + (COALESCE(l.budget, 0) > 0)::int + (COALESCE(l.bayar, '') <> '')::int + (COALESCE(l.usia, '') <> '')::int + (COALESCE(l.tujuan, '') <> '')::int) AS nkual
    , l.nama, l.created_by FROM leads l LEFT JOIN users u ON u.username = l.created_by
    WHERE l.project = ${pj} AND COALESCE(l.tgl, l.created_at::date) >= ${awalTahun}::date
      AND COALESCE(l.sumber, '') NOT ILIKE 'import%'`; // lead hasil impor buku penjualan / Report Detail bukan lead pemasaran
  const tglLead = l => l.tgl || tglStr(l.created_at);
  const periode = leads.filter(l => tglLead(l) >= dari && tglLead(l) <= sampai);
  const codes = periode.map(l => l.lead_code);
  const [fu7, fuAda, dropLog, bookAktif, sentuhLain, trxLead, janjiLead] = codes.length ? await Promise.all([
    sql`SELECT DISTINCT f.lead_code FROM followups f LEFT JOIN users u ON u.username = f.created_by
      WHERE f.lead_code = ANY(${codes}::text[]) AND f.created_at > now() - interval '7 days' AND COALESCE(u.role, '') <> 'markom' AND COALESCE(f.created_by, '') <> 'auto-wa'`,
    sql`SELECT DISTINCT f.lead_code FROM followups f LEFT JOIN users u ON u.username = f.created_by
      WHERE f.lead_code = ANY(${codes}::text[]) AND COALESCE(u.role, '') <> 'markom' AND COALESCE(f.created_by, '') <> 'auto-wa' AND COALESCE(f.detail, '') NOT LIKE 'Leads to Sales%'`,
    sql`SELECT DISTINCT ON (lead_code) lead_code, alasan FROM lead_status_log WHERE lead_code = ANY(${codes}::text[]) AND ke = 'Drop' ORDER BY lead_code, created_at DESC`.catch(() => []),
    sql`SELECT DISTINCT t.lead_code FROM transactions t WHERE t.lead_code = ANY(${codes}::text[]) AND t.jenis IN ('Booking', 'Closing')
      AND NOT EXISTS (SELECT 1 FROM transactions bx WHERE bx.lead_code = t.lead_code AND COALESCE(bx.unit, '') = COALESCE(t.unit, '') AND bx.jenis = 'Batal' AND bx.tgl > t.tgl)`,
    sql`SELECT DISTINCT lead_code FROM janjian WHERE lead_code = ANY(${codes}::text[]) UNION SELECT DISTINCT lead_code FROM transactions WHERE lead_code = ANY(${codes}::text[])`.catch(() => []),
    sql`SELECT lead_code, jenis, tgl::text AS tgl, unit FROM transactions WHERE lead_code = ANY(${codes}::text[]) ORDER BY tgl, id`.catch(() => []),
    sql`SELECT lead_code, tgl::text AS tgl, status, created_at FROM janjian WHERE lead_code = ANY(${codes}::text[])`.catch(() => []),
  ]) : [[], [], [], [], [], [], []];
  const setSentuh = new Set(sentuhLain.map(x => x.lead_code));
  const setTrx = new Set(trxLead.filter(t => ['Reserved', 'Booking', 'Closing'].includes(t.jenis)).map(t => t.lead_code));
  const set7 = new Set(fu7.map(x => x.lead_code)), setFu = new Set(fuAda.map(x => x.lead_code)), setBook = new Set(bookAktif.map(x => x.lead_code));
  const SELESAI = ['Drop', 'Lost', 'Batal', 'Booking', 'Closing'];
  const umurHari = l => (Date.parse(today) - Date.parse(tglLead(l))) / 86400000;
  // Belum di-follow up = lead aktif (bukan Drop/Reserved/Booking), sudah ≥ 2 hari di tangan sales, tanpa catatan FU sales, janji temu, maupun transaksi
  const belumFuList = periode.filter(l => l.sales && !SELESAI.includes(l.status) && l.status !== 'Reserved' && umurHari(l) >= 2
    && !setFu.has(l.lead_code) && !setSentuh.has(l.lead_code))
    .map(l => ({ lead_code: l.lead_code, nama: l.nama, sumber: l.sumber || '', sales: l.sales, status: l.status, tgl: tglLead(l), oleh: l.creator_role || '' }));
  const marcom = periode.filter(l => l.creator_role === 'markom');
  const dioper = periode.filter(l => l.sales);
  const aktif = dioper.filter(l => !SELESAI.includes(l.status));
  const warmPlus = ['Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'];
  const alasan = {}; dropLog.forEach(d => { const a = String(d.alasan || 'Tanpa alasan').replace(/\s+/g, ' ').trim(); alasan[a] = (alasan[a] || 0) + 1; });
  const lead = {
    dari, sampai, masuk: periode.length, marcom: marcom.length, dioper: dioper.length,
    marcomBelumOper: marcom.filter(l => !l.sales && l.status === 'New').length,
    aktif: aktif.length, aktifFu7: aktif.filter(l => set7.has(l.lead_code)).length,
    belumFu: belumFuList.length, belumFuList,
    cold: dioper.filter(l => l.status === 'Cold').length, warmPlus: dioper.filter(l => warmPlus.includes(l.status)).length,
    drop: periode.filter(l => ['Drop', 'Lost'].includes(l.status)).length, booking: periode.filter(l => setBook.has(l.lead_code)).length,
    transaksi: periode.filter(l => setTrx.has(l.lead_code)).length, transaksiJalan: periode.filter(l => setTrx.has(l.lead_code) && setBook.has(l.lead_code)).length,
    // Lead yang masuk di luar jam kerja (sebelum 08.00 / sesudah 17.00 WIB) atau di hari Minggu — hanya lead digital yang jam masuknya tercatat
    luarJam: (() => { const dig = periode.filter(l => l.creator_role === 'markom' && l.created_at); const n = dig.filter(l => { const d = new Date(new Date(l.created_at).getTime() + 7 * 3600000); const j = d.getUTCHours(); return j < 8 || j >= 17 || d.getUTCDay() === 0; }).length; return { n, dari: dig.length }; })(),
    kualLengkap: periode.filter(l => Number(l.nkual) >= 3).length,
    alasanDrop: Object.entries(alasan).sort((a, b) => b[1] - a[1]).slice(0, 5),
    perSumber: Object.entries(periode.reduce((a, l) => { const k = l.sumber || 'Lainnya'; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]),
    kualitasSumber: Object.values(periode.reduce((a, l) => { const k = l.sumber || 'Lainnya'; const o = a[k] || (a[k] = { sumber: k, lead: 0, warm: 0, booking: 0, trx: 0, drop: 0 });
      o.lead++; if (warmPlus.includes(l.status)) o.warm++; if (setBook.has(l.lead_code)) o.booking++; if (setTrx.has(l.lead_code)) o.trx++; if (['Drop', 'Lost'].includes(l.status)) o.drop++; return a; }, {})).sort((a, b) => b.lead - a.lead),
    perBulan: Object.entries(leads.filter(l => tglLead(l) <= sampai).reduce((a, l) => { const m = tglLead(l).slice(0, 7); a[m] = (a[m] || 0) + 1; return a; }, {})).sort(),
  };
  // Visitor (aturan sama dengan menu Janjian & Visitor)
  let visitor = { total: 0, walkin: 0, janji: 0, tanpaJanji: 0, trx: 0, agent: 0, offline: 0, perInfo: [] };
  try {
    const vis = (await hitungVisitor(sql, { dari, sampai, pp: [pj] })).filter(v => v.hitung);
    const info = {};
    vis.forEach(v => {
      if (v.kategori === 'walkin') { visitor.walkin++; const k = String(v.walkin_info || 'tidak diisi').trim() || 'tidak diisi'; info[k] = (info[k] || 0) + 1; }
      else if (v.kategori === 'janji') visitor.janji++; else if (v.kategori === 'tanpa') visitor.tanpaJanji++; else visitor.trx++;
      if (v.agent) visitor.agent++;
    });
    visitor.total = vis.length; visitor._rows = vis.map(v => ({ tgl: v.tgl, lead_code: v.lead_code, kategori: v.kategori }));
    visitor.perInfo = Object.entries(info).sort((a, b) => b[1] - a[1]);
    visitor.offline = Object.entries(info).filter(([k]) => /banner|spanduk|billboard|baliho|brosur|pameran|event|lewat|papan/i.test(k)).reduce((a, [, n]) => a + n, 0);
  } catch (e) { console.error('visitor presentasi', e); }
  // Catatan & riwayat KPR terbaru untuk konsumen yang masih proses KPR
  const kprBaru = {};
  try {
    const kp = await sql`SELECT k.id, k.lead_code, k.catatan, k.updated_at,
        (SELECT json_build_object('isi', x.isi, 'waktu', x.waktu) FROM kpr_log x WHERE x.kpr_id = k.id ORDER BY x.waktu DESC LIMIT 1) AS log
      FROM kpr k JOIN leads l ON l.lead_code = k.lead_code WHERE l.project = ${pj} AND k.akad_realisasi IS NULL`;
    kp.forEach(k => { kprBaru[k.lead_code] = { catatan: String(k.catatan || '').trim(), log: k.log ? String(k.log.isi || '').trim() : '', logTgl: k.log ? tglStr(new Date(k.log.waktu)) : '', update: tglStr(k.updated_at) }; });
  } catch (e) { console.error('kpr presentasi', e); }
  // Pergerakan per bulan (periode laporan): lead masuk, janji temu dibuat, visitor, Reserved & Booking dari lead periode ini
  const bulanList = []; { let m = dari.slice(0, 7); while (m <= sampai.slice(0, 7)) { bulanList.push(m); const [y, mo] = m.split('-').map(Number); m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`; } }
  const visRows = visitor._rows || [];
  // Setiap lead periode dihitung sekali di bulan pertama tahapnya — jumlah per bulan = angka tahapan (funnel), jadi selalu sinkron
  const pertama = (list, tglOf) => { const o = {}; list.forEach(x => { const t = tglOf(x); if (t && (!o[x.lead_code] || t < o[x.lead_code])) o[x.lead_code] = t; }); return o; };
  const kodePeriode = new Set(periode.map(l => l.lead_code));
  const jTgl = pertama(janjiLead.filter(j => kodePeriode.has(j.lead_code)), j => tglStr(j.created_at));
  const vTgl = pertama(visRows.filter(v => kodePeriode.has(v.lead_code)), v => v.tgl);
  const rbTgl = pertama(trxLead.filter(t => kodePeriode.has(t.lead_code) && ['Reserved', 'Booking', 'Closing'].includes(t.jenis)), t => t.tgl);
  const hit = (o, m) => Object.values(o).filter(t => t.startsWith(m)).length;
  const pergerakan = bulanList.map(m => ({ bulan: m,
    lead: periode.filter(l => tglLead(l).startsWith(m)).length, janji: hit(jTgl, m), visitor: visRows.filter(v => v.tgl.startsWith(m)).length, reserved: 0, booking: hit(rbTgl, m) }));
  const adaJanji = new Set(janjiLead.map(j => j.lead_code)), datang = new Set(visRows.map(v => v.lead_code));
  const resv = new Set(trxLead.filter(t => t.jenis === 'Reserved').map(t => t.lead_code)), book = new Set(trxLead.filter(t => t.jenis === 'Booking' || t.jenis === 'Closing').map(t => t.lead_code));
  const funnel = { masuk: periode.length, dioper: dioper.length, janji: periode.filter(l => adaJanji.has(l.lead_code)).length, datang: periode.filter(l => datang.has(l.lead_code)).length,
    reserved: periode.filter(l => resv.has(l.lead_code) || book.has(l.lead_code)).length, booking: periode.filter(l => setBook.has(l.lead_code)).length, kunjungan: visRows.length };
  // Visitor & lead periode yang menjadi Reserved / Booking
  const namaLead = Object.fromEntries(periode.map(l => [l.lead_code, l]));
  const jadi = [...new Set([...resv, ...book])].filter(k => namaLead[k]).map(k => { const l = namaLead[k]; const t = trxLead.filter(x => x.lead_code === k); const akhir = t[t.length - 1];
    const v = visRows.filter(x => x.lead_code === k)[0];
    return { nama: l.nama, sumber: l.sumber || '', sales: l.sales || '', masuk: tglLead(l), datang: v ? v.tgl : '', kategori: v ? v.kategori : '', status: akhir.jenis, tgl: akhir.tgl, unit: akhir.unit || '' }; })
    .sort((a, b) => b.tgl.localeCompare(a.tgl));
  const visitorJadi = visRows.filter(v => resv.has(v.lead_code) || book.has(v.lead_code)).length;
  // Prospek: lead aktif project ini yang (a) berstatus Hot / Site Visit / Appointment / Warm menurut follow up sales, atau (b) berkunjung bulan ini —
  // belum Reserved/Booking, bukan Drop/Lost, bukan data impor. Update terakhir = catatan follow up sales terbaru.
  let prospekBulan = [];
  try {
    const awalBulan = today.slice(0, 7) + '-01';
    const batas7 = new Date(Date.parse(today) - 7 * 86400000).toISOString().slice(0, 10);
    const visB = (await hitungVisitor(sql, { dari: awalBulan, sampai: today, pp: [pj] })).filter(v => v.hitung && v.kategori !== 'trx');
    const kodeVisit = [...new Set(visB.map(v => v.lead_code).filter(Boolean))];
    const ld = await sql`SELECT lead_code, nama, sales, COALESCE(tipe, '') AS tipe, status, COALESCE(sumber, '') AS sumber,
      COALESCE(domisili, '') AS domisili, COALESCE(kerja, '') AS kerja, COALESCE(usia::text, '') AS usia, COALESCE(walkin_info, '') AS walkin_info, COALESCE(campaign, '') AS campaign FROM leads
      WHERE project = ${pj} AND COALESCE(sumber, '') NOT ILIKE 'import%' AND status NOT IN ('Drop', 'Lost', 'Batal', 'Booking', 'Closing', 'Reserved')
        AND (status IN ('Hot', 'Site Visit', 'Appointment', 'Warm') OR lead_code = ANY(${kodeVisit}::text[]))`;
    const kode = ld.map(l => l.lead_code);
    if (kode.length) {
      const [trx, riw] = await Promise.all([
        sql`SELECT DISTINCT lead_code FROM transactions WHERE lead_code = ANY(${kode}::text[]) AND jenis IN ('Reserved', 'Booking', 'Closing')`,
        riwayatFU(sql, kode).catch(() => []),
      ]);
      const sudah = new Set(trx.map(t => t.lead_code));
      const urutStatus = { Hot: 0, 'Site Visit': 1, Appointment: 2, Warm: 3 };
      prospekBulan = ld.filter(l => !sudah.has(l.lead_code)).map(l => {
        const fu = riw.filter(f => f.lead_code === l.lead_code && (f.oleh_role || '') !== 'markom' && f.created_by !== 'auto-wa' && !String(f.detail || '').startsWith('Leads to Sales'));
        const last = fu[fu.length - 1];
        const v = visB.filter(x => x.lead_code === l.lead_code).sort((a, b) => a.tgl.localeCompare(b.tgl)).at(-1);
        return { lead_code: l.lead_code, nama: l.nama, sales: l.sales || '', tipe: l.tipe, status: l.status, sumber: l.sumber, datang: v?.tgl || '', kategori: v?.kategori || '', profil: profilLead({ ...l, sumberLead: kanalLead(l) }),
          update: last ? String([last.detail, last.objection ? 'Objection: ' + last.objection : ''].filter(Boolean).join(' · ')).slice(0, 160) : '',
          tglUpdate: last ? String(last.tgl || last.created_at || '').slice(0, 10) : '', nextAction: last?.next_action || '', nextTgl: last?.next_tgl || '', _fu: fu.slice(-8) };
      }).filter(p => (p.tglUpdate || '') >= batas7 || (p.datang || '') >= batas7) // hanya yang ada follow up / kunjungan 7 hari terakhir
        .sort((a, b) => (urutStatus[a.status] ?? 4) - (urutStatus[b.status] ?? 4) || (b.tglUpdate || b.datang || '').localeCompare(a.tglUpdate || a.datang || ''));
      // Update terakhir = rangkuman hasil follow up terakhir (sama dengan kolom Keterangan Report Sales)
      const rangkum = await ringkasFollowUp(sql, prospekBulan.map(p => ({ lead_code: p.lead_code, nama: p.nama, status: p.status, fu: p._fu }))).catch(() => ({}));
      prospekBulan.forEach(p => { if (rangkum[p.lead_code]) p.update = rangkum[p.lead_code]; delete p._fu; });
    }
  } catch (e) { prospekBulan = []; }
  delete visitor._rows;
  // Sisi marketing (iklan, kanal, campaign, konten, website, serah terima ke sales) — periode mengikuti 'sejak' presentasi (default 1 Jan)
  let marketing = null;
  try { marketing = await ringkasMarketing(sql, pj, dari, sampai); } catch (e) { console.error('presentasi marketing', e); }
  // Kreatif per campaign (materi iklan, view, suka, share + analisa) — periode sama dengan sisi marketing
  let kreatif = null;
  try { kreatif = await analisaCampaign(sql, { projects: [pj], dari, sampai, maks: 3 }); } catch (e) { console.error('presentasi kreatif', e); }
  return Response.json({ project: pj, today, dari, sampai, lead, visitor: { ...visitor, jadi: visitorJadi }, kprBaru, pergerakan, funnel, jadi, prospekBulan, marketing, kreatif });
}
