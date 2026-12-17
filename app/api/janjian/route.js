import { db } from '@/lib/db';
import { periodeLaporan } from '@/lib/periode-laporan';
import { requireUser, lihatBaris, pesanProyek } from '@/lib/auth';
import { denganLog } from '@/lib/log';
import { siapkanJanjian, lokasiJanjian, perluUpdate, sekarangWIB, namaHari, JENIS_JANJIAN, HASIL_VISIT, LOKASI_DEFAULT,
  NAIK_KE_APPOINTMENT, NAIK_KE_SITEVISIT, hitungVisitor, ringkasVisitor, JENIS_TANPA_JANJI, tutupJanjiDatang, hitungShowUp } from '@/lib/janjian';

export const dynamic = 'force-dynamic';

const PERAN = ['manager', 'ceo', 'sales', 'markom']; // Marcom: lihat daily visitor & janji temu, boleh buat janji temu / catat visitor
const tglOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const jamOk = v => /^\d{2}:\d{2}$/.test(String(v || ''));
const tglStr = t => (t instanceof Date ? t.toISOString() : String(t || '')).slice(0, 10);
// Jam janjian wajar 06.00–21.59 (format 24 jam). Mencegah salah AM/PM: 01.30 padahal maksudnya 13.30
const jamWajar = v => jamOk(v) && v >= '06:00' && v <= '21:59';
const PESAN_JAM = 'Jam janjian harus antara 06.00–21.59 (format 24 jam) — mis. 13.30 untuk jam 1 siang';
// Koreksi (salah input tanggal/jam) tanpa dihitung reschedule: maksimal 3 jam sejak janjian dibuat; manager kapan saja
const BATAS_KOREKSI_JAM = 3;
const bolehKoreksi = (j, user) => j.status === 'Terjadwal' && (user.role === 'manager' || (Date.now() - new Date(j.created_at).getTime()) <= BATAS_KOREKSI_JAM * 3600000);
const fmtTgl = t => { const d = tglStr(t); return d ? `${namaHari(d)} ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}` : ''; };

async function ambil(sql, user, id) {
  const r = await sql`SELECT j.*, l.nama, l.status AS lead_status, l.created_by AS lead_by FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code WHERE j.id = ${Number(id) || 0}`;
  if (!r.length) return { err: Response.json({ error: 'Janjian tidak ditemukan' }, { status: 404 }) };
  const j = r[0];
  if (user.role === 'sales' && j.sales !== user.name) return { err: Response.json({ error: 'Janjian ini bukan milik Anda' }, { status: 403 }) };
  if (!lihatBaris(user, { project: j.project, sales: j.sales, created_by: j.lead_by })) return { err: Response.json({ error: pesanProyek(user) }, { status: 403 }) };
  return { j };
}
async function catatLog(sql, id, user, aksi, isi) {
  await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${id}, ${user.name}, ${aksi}, ${String(isi || '').slice(0, 500)})`;
}
// Catatan janjian ikut masuk riwayat follow up lead (terlihat di timeline Database Lead)
async function catatFU(sql, user, leadCode, detail) {
  try {
    await sql`INSERT INTO followups (lead_code, tgl, detail, objection, next_action, next_tgl, wa_pesan, created_by)
      VALUES (${leadCode}, ${sekarangWIB().tgl}, ${detail}, '', '', null, '', ${user.username})`;
  } catch (e) { console.error('fu janjian', e); }
  if (user.role === 'sales') { try { const { tandaiRespon } = await import('@/lib/distribusi-lead'); await tandaiRespon(sql, leadCode, user.username, 'Janjian'); } catch {} }
}

export async function GET(req) {
  const { user, err } = await requireUser(PERAN); if (err) return err;
  const sql = db();
  await siapkanJanjian(sql);
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sumber_detail text`; } catch {}
  const q = new URL(req.url).searchParams;
  const now = sekarangWIB();
  const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const salesSaya = user.role === 'sales' ? user.name : null;
  const pjMinta = q.get('project') || null;
  if (pjMinta && user.projects && !user.projects.includes(pjMinta)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  const pp = pjMinta ? [pjMinta] : user.projects;

  // ===== Daily visitor satu tanggal (+ grafik 7 hari terakhir) =====
  if (q.get('visitor')) {
    const tgl = tglOk(q.get('visitor')) ? q.get('visitor') : now.tgl;
    const [hari, seminggu] = await Promise.all([
      hitungVisitor(sql, { dari: tgl, sampai: tgl, pp, sales: salesSaya, now }),
      hitungVisitor(sql, { dari: geser(tgl, -6), sampai: tgl, pp, sales: salesSaya, now }),
    ]);
    const rows = hari.filter(v => lihatBaris(user, { project: v.project, sales: v.sales, created_by: v.lead_by }));
    const spark = [];
    for (let i = 6; i >= 0; i--) { const t = geser(tgl, -i); spark.push({ tgl: t, hari: namaHari(t), n: seminggu.filter(v => v.tgl === t && v.hitung).length }); }
    let leadsPilih = [];
    if (user.role === 'sales') leadsPilih = await sql`SELECT lead_code, nama, status FROM leads WHERE sales = ${user.name} AND status NOT IN ('Closing', 'Drop', 'Lost', 'Batal') ORDER BY updated_at DESC NULLS LAST LIMIT 500`;
    return Response.json({ tgl, hari: namaHari(tgl), now, rows, ringkas: ringkasVisitor(rows), spark, leads: leadsPilih });
  }

  // ===== Laporan janjian visit per periode (untuk Report Lengkap) — dihitung dari KEJADIAN pada periode, bukan tanggal janji =====
  if (q.get('laporan')) {
    const dari = tglOk(q.get('dari')) ? q.get('dari') : now.tgl.slice(0, 8) + '01', sampai = tglOk(q.get('sampai')) ? q.get('sampai') : now.tgl;
    const batasAkan = sampai > now.tgl ? sampai : now.tgl;
    const [dibuat, ev, terjadwal, vis] = await Promise.all([
      sql`SELECT j.id, j.sales, j.project, l.created_by AS lead_by FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE j.jenis <> ${JENIS_TANPA_JANJI} AND (j.created_at AT TIME ZONE 'Asia/Jakarta')::date >= ${dari}::date AND (j.created_at AT TIME ZONE 'Asia/Jakarta')::date <= ${sampai}::date
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya})`,
      sql`SELECT x.waktu, x.aksi, x.isi, x.oleh, j.id, j.lead_code, j.sales, j.project, j.jenis, j.lokasi, j.tgl::text AS tgl, j.jam, j.status, l.nama, l.created_by AS lead_by
        FROM janjian_log x JOIN janjian j ON j.id = x.janjian_id LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE x.aksi IN ('Datang', 'Batal', 'Reschedule') AND j.jenis <> ${JENIS_TANPA_JANJI}
          AND (x.waktu AT TIME ZONE 'Asia/Jakarta')::date >= ${dari}::date AND (x.waktu AT TIME ZONE 'Asia/Jakarta')::date <= ${sampai}::date
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya}) ORDER BY x.waktu`,
      sql`SELECT j.id, j.lead_code, j.sales, j.project, j.jenis, j.lokasi, j.tgl::text AS tgl, j.jam, j.status, j.catatan, j.peserta, l.nama, l.created_by AS lead_by
        FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE j.status = 'Terjadwal' AND j.jenis <> ${JENIS_TANPA_JANJI} AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya}) ORDER BY j.tgl, j.jam`,
      hitungVisitor(sql, { dari, sampai, pp, sales: salesSaya, now }),
    ]);
    const ok = x => lihatBaris(user, { project: x.project, sales: x.sales, created_by: x.lead_by });
    const E = ev.filter(ok), B = dibuat.filter(ok), V = vis.filter(ok).filter(v => v.hitung);
    const belum = terjadwal.filter(ok).filter(j => perluUpdate(j, now) && j.tgl >= dari && j.tgl <= sampai);
    const akan = terjadwal.filter(ok).filter(j => j.tgl > batasAkan || (j.tgl >= now.tgl && !perluUpdate(j, now) && j.tgl <= batasAkan && j.tgl >= dari));
    const per = {}; const P = n => per[n] || (per[n] = { sales: n || '-', dibuat: 0, datang: 0, resch: 0, batal: 0, belum: 0, akan: 0, lain: 0, visitor: 0 });
    B.forEach(j => { P(j.sales).dibuat++; });
    E.forEach(e => { const p = P(e.sales); if (e.aksi === 'Datang') p.datang++; else if (e.aksi === 'Reschedule') p.resch++; else p.batal++; });
    belum.forEach(j => { P(j.sales).belum++; }); akan.forEach(j => { P(j.sales).akan++; });
    V.forEach(v => { const p = P(v.sales); p.visitor++; if (v.kategori !== 'janji') p.lain++; });
    const rincian = [
      ...E.filter(e => e.aksi !== 'Datang').map(e => ({ waktu: e.waktu, tgl: e.tgl, jam: e.jam, lead_code: e.lead_code, nama: e.nama, project: e.project, sales: e.sales, jenis: e.jenis, lokasi: e.lokasi, status: e.aksi, ket: e.isi || '' })),
      ...belum.map(j => ({ waktu: j.tgl + 'T' + j.jam, tgl: j.tgl, jam: j.jam, lead_code: j.lead_code, nama: j.nama, project: j.project, sales: j.sales, jenis: j.jenis, lokasi: j.lokasi, status: 'Belum di-update', ket: `Jam janji sudah lewat — isi datang / reschedule / batal` })),
      ...akan.map(j => ({ waktu: j.tgl + 'T' + j.jam, tgl: j.tgl, jam: j.jam, lead_code: j.lead_code, nama: j.nama, project: j.project, sales: j.sales, jenis: j.jenis, lokasi: j.lokasi, status: 'Akan datang', ket: [j.peserta, j.catatan].filter(Boolean).join(' · ') })),
    ].sort((a, b) => String(a.waktu).localeCompare(String(b.waktu)));
    const total = Object.values(per).reduce((t, p) => { Object.keys(p).forEach(k => { if (k !== 'sales') t[k] = (t[k] || 0) + p[k]; }); return t; }, {});
    // Show-up rate per lead (bukan per kejadian): lead yang punya janji temu di periode ini, datang atau tidak (dari sumber kunjungan mana pun)
    const showup = (await hitungShowUp(sql, { dari, sampai, pp, sales: salesSaya, now })).filter(ok);
    const su = { janji: showup.length, datang: showup.filter(x => x.hasil === 'Datang').length, batal: showup.filter(x => x.hasil === 'Batal').length,
      belum: showup.filter(x => x.hasil === 'Belum di-update').length, rincian: showup };
    return Response.json({ dari, sampai, now, perSales: Object.values(per).sort((a, b) => b.visitor - a.visitor || b.dibuat - a.dibuat), total, rincian, showup: su });
  }

  // ===== Per sales: semua janji temu + visitor dalam satu periode, dikelompokkan per sales, lengkap dengan keterangannya =====
  // Untuk Manager, CEO, dan Marcom (data semua sales sesuai akses project); Sales hanya melihat miliknya sendiri
  if (q.get('persales')) {
    const dari = tglOk(q.get('dari')) ? q.get('dari') : now.tgl.slice(0, 8) + '01', sampai = tglOk(q.get('sampai')) ? q.get('sampai') : now.tgl;
    const [jj, vis, lapAgent] = await Promise.all([
      sql`SELECT j.*, j.tgl::text AS tgl, l.nama, l.status AS lead_status, l.created_by AS lead_by, l.sumber AS lead_sumber, l.walkin_info AS lead_walkin
        FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE j.tgl >= ${dari}::date AND j.tgl <= ${sampai}::date AND j.jenis <> ${JENIS_TANPA_JANJI}
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya})
        ORDER BY j.tgl, j.jam`,
      hitungVisitor(sql, { dari, sampai, pp, sales: salesSaya, now }),
      // Laporan kunjungan agent yang sudah disetujui: minat tipe, cara bayar, domisili, budget, catatan
      sql`SELECT a.lead_code, a.tgl::text AS tgl, a.jam, a.agent_nama, a.agent_kantor, a.agent_hp, a.konsumen, a.tipe, a.bayar, a.domisili, a.budget, a.catatan
        FROM agent_laporan a WHERE a.status = 'Disetujui' AND a.lead_code IS NOT NULL AND a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date`.catch(() => []),
    ]);
    const ok = x => lihatBaris(user, { project: x.project, sales: x.sales, created_by: x.lead_by });
    // Keterangan kunjungan agent per tanggal + lead, berlabel supaya mudah dibaca
    const petaAgent = new Map(), ringkasLama = new Map();
    lapAgent.forEach(a => {
      const k = a.tgl + '|' + a.lead_code;
      const det = { agent: (a.agent_nama || '-') + (a.agent_kantor ? ' (' + a.agent_kantor + ')' : ''), hp: a.agent_hp || '', tipe: a.tipe || '', bayar: a.bayar || '',
        domisili: a.domisili || '', budget: a.budget || '', catatan: a.catatan || '' };
      petaAgent.set(k, [...(petaAgent.get(k) || []), det]);
      // teks ringkas yang dibuat lib/janjian di catatan visitor — dibuang supaya tidak tampil dobel dengan versi berlabel
      const lama = ['Agent: ' + (a.agent_nama || '-') + (a.agent_kantor ? ' (' + a.agent_kantor + ')' : ''), a.agent_hp ? 'HP ' + a.agent_hp : '', a.tipe, a.bayar, a.domisili, a.budget ? 'Budget ' + a.budget : '', a.catatan].filter(Boolean).join(' · ');
      ringkasLama.set(k, [...(ringkasLama.get(k) || []), lama]);
    });
    const buangRingkas = (teks, k) => { let t = String(teks || ''); (ringkasLama.get(k) || []).forEach(x => { t = t.split(x).join(''); }); return t.replace(/^[\s·/]+|[\s·/]+$/g, '').replace(/( · ){2,}/g, ' · '); };
    const J = jj.filter(ok).map(r => ({ ...r, agentDetail: /kunjungan agent/i.test(r.jenis || '') ? (petaAgent.get(r.tgl + '|' + r.lead_code) || []) : [] }));
    const V = vis.filter(ok).filter(v => v.hitung).map(v => {
      const k = v.tgl + '|' + v.lead_code, det = v.agent ? (petaAgent.get(k) || []) : [];
      return { ...v, agentDetail: det, catatanTeks: det.length ? buangRingkas(v.catatanTeks, k) : v.catatanTeks };
    });
    const ids = J.map(r => r.id);
    const log = ids.length ? await sql`SELECT janjian_id, waktu, oleh, aksi, isi FROM janjian_log WHERE janjian_id = ANY(${ids}::int[]) ORDER BY waktu DESC` : [];
    const per = {};
    const P = n => per[n || '-'] || (per[n || '-'] = { sales: n || '-', janji: [], visitor: [] });
    J.forEach(r => P(r.sales).janji.push({ ...r, hari: namaHari(r.tgl), perlu_update: perluUpdate(r, now), log: log.filter(x => x.janjian_id === r.id) }));
    V.forEach(v => P(v.sales).visitor.push({ tgl: v.tgl, jam: v.jam, lead_code: v.lead_code, nama: v.nama, project: v.project, asal: v.asalTeks, kategori: v.kategori, catatan: v.catatanTeks, agent: !!v.agent, agentDetail: v.agentDetail }));
    const daftar = Object.values(per).map(x => ({ ...x,
      janji: x.janji.sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam)),
      visitor: x.visitor.sort((a, b) => b.tgl.localeCompare(a.tgl) || String(b.jam || '').localeCompare(String(a.jam || ''))) }))
      .sort((a, b) => b.visitor.length - a.visitor.length || b.janji.length - a.janji.length || a.sales.localeCompare(b.sales));
    return Response.json({ dari, sampai, now, perSales: daftar });
  }

  // ===== Rekap visitor per periode (bawaan: bulan ini s.d. hari ini) + update janji temu terbaru =====
  // ?rekap=1&dari=YYYY-MM-DD&sampai=YYYY-MM-DD[&project=] — pembanding = periode sebelumnya (bulan lalu rentang hari sama / panjang hari sama)
  if (q.get('rekap')) {
    const P0 = periodeLaporan(tglOk(q.get('dari')) ? q.get('dari') : now.tgl.slice(0, 8) + '01', tglOk(q.get('sampai')) ? q.get('sampai') : now.tgl);
    const awal = P0.dari, akhir = P0.sampai;
    const [jb, vis, upd, visLalu, jDepan] = await Promise.all([
      sql`SELECT j.id, j.sales, j.status, j.reschedule_n, j.batal_alasan, j.tgl::text AS tgl, j.jenis, l.nama, j.project, l.created_by AS lead_by
        FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE j.tgl >= ${awal}::date AND j.tgl <= ${akhir}::date AND j.jenis <> ${JENIS_TANPA_JANJI}
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya})`,
      hitungVisitor(sql, { dari: awal, sampai: akhir, pp, sales: salesSaya, now }),
      sql`SELECT x.waktu, x.oleh, x.aksi, x.isi, j.lead_code, j.sales, j.jenis, j.lokasi, j.project, j.tgl::text AS tgl, j.jam, l.nama, l.created_by AS lead_by
        FROM janjian_log x JOIN janjian j ON j.id = x.janjian_id LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE x.aksi IN ('Datang', 'Batal', 'Reschedule') AND x.waktu > now() - interval '7 days'
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya})
        ORDER BY x.waktu DESC LIMIT 50`,
      hitungVisitor(sql, { dari: P0.dariLalu, sampai: P0.sampaiLalu, pp, sales: salesSaya, now }),
      sql`SELECT j.tgl::text AS tgl, j.sales, j.project, l.created_by AS lead_by FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
        WHERE j.status = 'Terjadwal' AND j.tgl > ${now.tgl}::date AND j.tgl <= ${geser(now.tgl, 7)}::date AND j.jenis <> ${JENIS_TANPA_JANJI}
          AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${salesSaya}::text IS NULL OR j.sales = ${salesSaya})`,
    ]);
    const ok = x => lihatBaris(user, { project: x.project, sales: x.sales, created_by: x.lead_by });
    const bulan = jb.filter(ok).filter(j => j.tgl <= now.tgl), visitor = vis.filter(ok).filter(v => v.hitung);
    // Pengelompokan visitor: per hari / minggu / bulan (mengikuti panjang periode), per asal, per sumber lead, per project
    const satuan = P0.hari <= 35 ? 'hari' : P0.hari <= 190 ? 'minggu' : 'bulan';
    const kunciW = t => satuan === 'hari' ? t : satuan === 'bulan' ? t.slice(0, 7) : geser(t, -((new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7));
    const tren = []; { let t = awal; const ada = new Set(); while (t <= akhir) { const k = kunciW(t); if (!ada.has(k)) { ada.add(k); tren.push({ k, n: 0, walkin: 0 }); } t = geser(t, 1); } }
    const iT = Object.fromEntries(tren.map((x, i) => [x.k, i]));
    visitor.forEach(v => { const x = tren[iT[kunciW(v.tgl)]]; if (x) { x.n++; if (v.kategori === 'walkin') x.walkin++; } });
    const hit = f => { const o = {}; visitor.forEach(v => { const k = f(v) || 'Tidak diisi'; o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
    const perSumber = hit(v => /walk/i.test(v.sumber || '') ? 'Walk in' + (v.walkin_info ? ' · ' + v.walkin_info : '') : v.sumber);
    const perProject = hit(v => v.project);
    const unik = new Set(visitor.map(v => v.lead_code)).size;
    const perSales = {};
    const ps = n => perSales[n] || (perSales[n] = { sales: n, janji: 0, datang: 0, resch: 0, batal: 0, walkin: 0, tanpa: 0, trx: 0, visitor: 0 });
    bulan.forEach(j => { const x = ps(j.sales || '-'); x.janji++; if (j.status === 'Datang') x.datang++; if (j.reschedule_n) x.resch++; if (j.status === 'Batal') x.batal++; });
    visitor.forEach(v => { const x = ps(v.sales || '-'); x.visitor++; if (v.kategori === 'walkin') x.walkin++; else if (v.kategori === 'tanpa') x.tanpa++; else if (v.kategori === 'trx') x.trx++; });
    const depan = [], JD = jDepan.filter(ok);
    for (let i = 1; i <= 7; i++) { const t = geser(now.tgl, i); depan.push({ tgl: t, hari: namaHari(t), n: JD.filter(j => j.tgl === t).length }); }
    return Response.json({ now, dari: awal, sampai: akhir, hari: P0.hari, dariLalu: P0.dariLalu, sampaiLalu: P0.sampaiLalu,
      visitorLalu: ringkasVisitor(visLalu.filter(ok)), visitorLaluPerSales: visLalu.filter(ok).filter(v => v.hitung).reduce((o, v) => { const k = v.sales || '-'; o[k] = (o[k] || 0) + 1; return o; }, {}), satuan, tren, perSumber, perProject, unik, bulan: { n: bulan.length, datang: bulan.filter(j => j.status === 'Datang').length, resch: bulan.filter(j => j.reschedule_n > 0).length,
        batal: bulan.filter(j => j.status === 'Batal').length },
      visitor: ringkasVisitor(vis.filter(ok)), depan, perSales: Object.values(perSales).sort((a, b) => b.visitor - a.visitor || b.janji - a.janji),
      alasanBatal: bulan.filter(j => j.status === 'Batal' && j.batal_alasan).slice(-5).reverse().map(j => ({ nama: j.nama, sales: j.sales, alasan: j.batal_alasan })),
      terbaru: upd.filter(ok),
      // Rincian visitor bulan ini — supaya angka Visitor per sales bisa ditelusuri satu per satu
      visitorList: visitor.map(v => ({ tgl: v.tgl, jam: v.jam, lead_code: v.lead_code, nama: v.nama, sales: v.sales, project: v.project, asal: v.asalTeks, kategori: v.kategori, catatan: v.catatanTeks, sumber: v.sumber || "", walkin_info: v.walkin_info || "", agent: !!v.agent })).sort((a, b) => b.tgl.localeCompare(a.tgl) || (b.jam || '').localeCompare(a.jam || '')) });
  }

  const dari = tglOk(q.get('dari')) ? q.get('dari') : geser(now.tgl, -30);
  const sampai = tglOk(q.get('sampai')) ? q.get('sampai') : geser(now.tgl, 30);
  let rows = await sql`SELECT j.*, j.tgl::text AS tgl, l.nama, l.wa, l.status AS lead_status, l.created_by AS lead_by,
      l.sumber AS lead_sumber, l.walkin_info AS lead_walkin, l.sumber_detail AS lead_sumber_detail, l.campaign AS lead_campaign, l.tgl::text AS lead_tgl, ui.name AS penginput, ui.role AS penginput_role
    FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code LEFT JOIN users ui ON ui.username = l.created_by
    WHERE j.tgl >= ${dari}::date AND j.tgl <= ${sampai}::date
      AND (${user.role === 'sales' ? user.name : null}::text IS NULL OR j.sales = ${user.role === 'sales' ? user.name : null})
    ORDER BY j.tgl, j.jam`;
  rows = rows.filter(r => lihatBaris(user, { project: r.project, sales: r.sales, created_by: r.lead_by }));
  // Janjian lama yang masih Terjadwal tapi lewat (di luar rentang) tetap ditampilkan agar bisa di-update
  const lama = await sql`SELECT j.*, j.tgl::text AS tgl, l.nama, l.wa, l.status AS lead_status, l.created_by AS lead_by,
      l.sumber AS lead_sumber, l.walkin_info AS lead_walkin, l.sumber_detail AS lead_sumber_detail, l.campaign AS lead_campaign, l.tgl::text AS lead_tgl, ui.name AS penginput, ui.role AS penginput_role
    FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code LEFT JOIN users ui ON ui.username = l.created_by
    WHERE j.status = 'Terjadwal' AND j.tgl < ${dari}::date
      AND (${user.role === 'sales' ? user.name : null}::text IS NULL OR j.sales = ${user.role === 'sales' ? user.name : null})`;
  rows = [...lama.filter(r => lihatBaris(user, { project: r.project, sales: r.sales, created_by: r.lead_by })), ...rows];
  const ids = rows.map(r => r.id);
  const log = ids.length ? await sql`SELECT janjian_id, waktu, oleh, aksi, isi FROM janjian_log WHERE janjian_id = ANY(${ids}::int[]) ORDER BY waktu DESC` : [];
  // Detail laporan kunjungan agent (minat tipe, cara bayar, domisili, budget, catatan) untuk janji temu berjenis Kunjungan agent
  const kodeAgent = [...new Set(rows.filter(r => /kunjungan agent/i.test(r.jenis || '')).map(r => r.lead_code))];
  const lapAgent = kodeAgent.length ? await sql`SELECT lead_code, tgl::text AS tgl, agent_nama, agent_kantor, agent_hp, tipe, bayar, domisili, budget, catatan
    FROM agent_laporan WHERE status = 'Disetujui' AND lead_code = ANY(${kodeAgent}::text[])`.catch(() => []) : [];
  const detailAgent = r => /kunjungan agent/i.test(r.jenis || '') ? lapAgent.filter(a => a.lead_code === r.lead_code && a.tgl === r.tgl).map(a => ({
    agent: (a.agent_nama || '-') + (a.agent_kantor ? ' (' + a.agent_kantor + ')' : ''), hp: a.agent_hp || '', tipe: a.tipe || '', bayar: a.bayar || '',
    domisili: a.domisili || '', budget: a.budget || '', catatan: a.catatan || '' })) : [];
  const out = rows.map(r => ({ ...r, hari: namaHari(r.tgl), perlu_update: perluUpdate(r, now), bisa_koreksi: bolehKoreksi(r, user), log: log.filter(x => x.janjian_id === r.id), agentDetail: detailAgent(r) }));

  // Lead yang bisa dibuatkan janjian (sales: lead miliknya yang masih aktif)
  let leads = [];
  if (user.role === 'sales') {
    leads = await sql`SELECT lead_code, nama, project, status FROM leads WHERE sales = ${user.name} AND status NOT IN ('Closing', 'Drop', 'Lost', 'Batal') ORDER BY updated_at DESC NULLS LAST, id DESC LIMIT 500`;
    leads = leads.filter(l => lihatBaris(user, { ...l, sales: user.name }));
  } else {
    // Marcom / Manager / CEO: semua lead aktif (sesuai akses project) — janji temu tercatat atas nama sales pemilik lead
    leads = await sql`SELECT lead_code, nama, project, status, sales, created_by FROM leads WHERE status NOT IN ('Closing', 'Drop', 'Lost', 'Batal') ORDER BY updated_at DESC NULLS LAST, id DESC LIMIT 800`;
    leads = leads.filter(l => lihatBaris(user, l));
  }
  return Response.json({ rows: out, now, leads, lokasi: await lokasiJanjian(sql), JENIS: JENIS_JANJIAN, HASIL: HASIL_VISIT });
}

async function _POST(req) {
  const { user, err } = await requireUser(PERAN); if (err) return err;
  const sql = db();
  await siapkanJanjian(sql);
  const b = await req.json().catch(() => ({}));
  // Catat visitor yang datang tanpa janji temu (lead lama datang langsung)
  if (b.aksi === 'visitor') {
    const lv = await sql`SELECT lead_code, nama, project, sales, status, created_by FROM leads WHERE lead_code = ${b.lead_code || ''}`;
    if (!lv.length) return Response.json({ error: 'Pilih lead' }, { status: 400 });
    if (user.role === 'sales' && lv[0].sales !== user.name) return Response.json({ error: 'Lead ini bukan milik Anda' }, { status: 403 });
    if (!lihatBaris(user, lv[0])) return Response.json({ error: pesanProyek(user) }, { status: 403 });
    const now = sekarangWIB();
    const jamD = jamOk(b.jam_datang) ? b.jam_datang : now.jam;
    // Masih punya janji temu Terjadwal (7 hari ke belakang s.d. 14 hari ke depan) → janji itu yang ditandai Datang, bukan baris baru
    const idJ = await tutupJanjiDatang(sql, lv[0].lead_code, { jam: jamD, catatan: b.catatan || '', oleh: user.username, unit: b.unit_dilihat || '', sumber: 'Catat visitor' });
    if (idJ) {
      if (NAIK_KE_SITEVISIT.includes(lv[0].status)) await sql`UPDATE leads SET status = 'Site Visit', updated_at = now() WHERE lead_code = ${lv[0].lead_code}`;
      await catatFU(sql, user, lv[0].lead_code, `Konsumen datang (${jamD}) · janji temu ditandai datang` + (b.unit_dilihat ? ' · unit: ' + b.unit_dilihat : '') + (b.catatan ? ' · ' + b.catatan : ''));
      return Response.json({ ok: true, lead_code: lv[0].lead_code, nama: lv[0].nama, aksi: 'Datang (janji temu)' });
    }
    const r = await sql`INSERT INTO janjian (lead_code, project, sales, jenis, lokasi, tgl, jam, status, jam_datang, unit_dilihat, hasil_catatan, created_by)
      VALUES (${lv[0].lead_code}, ${lv[0].project || ''}, ${lv[0].sales || ''}, ${JENIS_TANPA_JANJI}, ${b.lokasi || ''}, ${now.tgl}, ${jamD}, 'Datang', ${jamD},
              ${b.unit_dilihat || ''}, ${b.catatan || ''}, ${user.username}) RETURNING id`;
    await catatLog(sql, r[0].id, user, 'Datang', `datang tanpa janji temu ${jamD}` + (b.catatan ? ' · ' + b.catatan : ''));
    if (NAIK_KE_SITEVISIT.includes(lv[0].status)) await sql`UPDATE leads SET status = 'Site Visit', updated_at = now() WHERE lead_code = ${lv[0].lead_code}`;
    await catatFU(sql, user, lv[0].lead_code, `Konsumen datang tanpa janji temu (${jamD})` + (b.unit_dilihat ? ' · unit: ' + b.unit_dilihat : '') + (b.catatan ? ' · ' + b.catatan : ''));
    return Response.json({ ok: true, lead_code: lv[0].lead_code, nama: lv[0].nama, aksi: 'Visitor tanpa janji' });
  }
  const l = await sql`SELECT lead_code, nama, project, sales, status, created_by FROM leads WHERE lead_code = ${b.lead_code || ''}`;
  if (!l.length) return Response.json({ error: 'Pilih lead' }, { status: 400 });
  const lead = l[0];
  if (user.role === 'sales' && lead.sales !== user.name) return Response.json({ error: 'Lead ini bukan milik Anda' }, { status: 403 });
  if (!lihatBaris(user, lead)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  if (!lead.sales) return Response.json({ error: 'Lead ini belum punya sales — oper ke sales dulu' }, { status: 400 });
  if (!JENIS_JANJIAN.includes(b.jenis)) return Response.json({ error: 'Pilih jenis janjian' }, { status: 400 });
  if (!tglOk(b.tgl) || !jamOk(b.jam)) return Response.json({ error: 'Isi tanggal & jam janjian' }, { status: 400 });
  if (b.tgl < sekarangWIB().tgl) return Response.json({ error: 'Tanggal janjian tidak boleh sebelum hari ini' }, { status: 400 });
  if (!jamWajar(b.jam)) return Response.json({ error: PESAN_JAM }, { status: 400 });
  const lokasi = String(b.lokasi || '').trim();
  if (!lokasi) return Response.json({ error: 'Pilih / isi lokasi' }, { status: 400 });
  const r = await sql`INSERT INTO janjian (lead_code, project, sales, jenis, lokasi, tgl, jam, peserta, catatan, created_by)
    VALUES (${lead.lead_code}, ${lead.project || ''}, ${lead.sales}, ${b.jenis}, ${lokasi}, ${b.tgl}, ${b.jam}, ${b.peserta || ''}, ${b.catatan || ''}, ${user.username})
    RETURNING id`;
  await catatLog(sql, r[0].id, user, 'Dibuat', `${b.jenis} · ${lokasi} · ${fmtTgl(b.tgl)} ${b.jam}`);
  // Status lead otomatis Appointment (tidak menurunkan status yang lebih maju)
  if (NAIK_KE_APPOINTMENT.includes(lead.status)) await sql`UPDATE leads SET status = 'Appointment', updated_at = now() WHERE lead_code = ${lead.lead_code}`;
  await catatFU(sql, user, lead.lead_code, `Janjian ${b.jenis.toLowerCase()} dibuat: ${fmtTgl(b.tgl)} pukul ${b.jam} · ${lokasi}` + (b.catatan ? ` · ${b.catatan}` : ''));
  return Response.json({ ok: true, id: r[0].id, lead_code: lead.lead_code, nama: lead.nama });
}

async function _PATCH(req) {
  const { user, err } = await requireUser(PERAN); if (err) return err;
  const sql = db();
  await siapkanJanjian(sql);
  const b = await req.json().catch(() => ({}));

  if (b.aksi === 'atur_lokasi') {
    if (user.role !== 'manager') return Response.json({ error: 'Hanya manager' }, { status: 403 });
    const data = {};
    for (const [p, list] of Object.entries(b.data || {})) data[p] = (Array.isArray(list) ? list : []).map(x => String(x).trim()).filter(Boolean).slice(0, 20);
    await sql`INSERT INTO settings (key, items) VALUES ('lokasi_janjian', ${JSON.stringify({ ...LOKASI_DEFAULT, ...data })}) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`;
    return Response.json({ ok: true });
  }

  const { j, err: e2 } = await ambil(sql, user, b.id); if (e2) return e2;
  const lamaTgl = tglStr(j.tgl);

  if (b.aksi === 'reschedule') {
    if (j.status !== 'Terjadwal') return Response.json({ error: 'Janjian ini sudah ' + j.status.toLowerCase() }, { status: 400 });
    if (!tglOk(b.tgl) || !jamOk(b.jam)) return Response.json({ error: 'Isi tanggal & jam baru' }, { status: 400 });
    if (b.tgl < sekarangWIB().tgl) return Response.json({ error: 'Tanggal baru tidak boleh sebelum hari ini' }, { status: 400 });
    if (!jamWajar(b.jam)) return Response.json({ error: PESAN_JAM }, { status: 400 });
    const alasan = String(b.alasan || '').trim();
    if (!alasan) return Response.json({ error: 'Isi alasan reschedule' }, { status: 400 });
    await sql`UPDATE janjian SET tgl = ${b.tgl}, jam = ${b.jam}, reschedule_n = reschedule_n + 1, updated_at = now() WHERE id = ${j.id}`;
    const isi = `Dari ${fmtTgl(lamaTgl)} ${j.jam} ke ${fmtTgl(b.tgl)} ${b.jam} · alasan: ${alasan}`;
    await catatLog(sql, j.id, user, 'Reschedule', isi);
    await catatFU(sql, user, j.lead_code, 'Janjian dijadwal ulang: ' + isi);
    return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama, aksi: 'Reschedule' });
  }

  if (b.aksi === 'batal') {
    if (j.status !== 'Terjadwal') return Response.json({ error: 'Janjian ini sudah ' + j.status.toLowerCase() }, { status: 400 });
    const alasan = String(b.alasan || '').trim();
    if (!alasan) return Response.json({ error: 'Isi alasan batal' }, { status: 400 });
    const lanjut = b.lanjut === 'drop' ? 'drop' : 'fu';
    await sql`UPDATE janjian SET status = 'Batal', batal_alasan = ${alasan}, lanjut = ${lanjut}, updated_at = now() WHERE id = ${j.id}`;
    await catatLog(sql, j.id, user, 'Batal', `alasan: ${alasan} · ${lanjut === 'drop' ? 'lead ditandai Drop' : 'lead tetap follow up'}`);
    if (lanjut === 'drop') {
      await sql`UPDATE leads SET status = 'Drop', next_fu = NULL, updated_at = now() WHERE lead_code = ${j.lead_code}`;
      try { const { tandaiOleh } = await import('@/lib/db'); await tandaiOleh(sql, j.lead_code, user.username, 'Janji temu batal: ' + alasan); } catch {} // alasan drop tercatat di riwayat status
    }
    await catatFU(sql, user, j.lead_code, `Janjian ${fmtTgl(lamaTgl)} ${j.jam} batal · alasan: ${alasan}` + (lanjut === 'drop' ? ' · lead Drop' : ''));
    return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama, aksi: 'Batal' });
  }

  if (b.aksi === 'datang') {
    if (j.status !== 'Terjadwal') return Response.json({ error: 'Janjian ini sudah ' + j.status.toLowerCase() }, { status: 400 });
    // Foto bukti kunjungan → Google Drive akun marketing project (wajib bila penyimpanan foto sudah dipasang)
    let fotoRef = null;
    { const { driveSiap, simpanFoto } = await import('@/lib/foto-drive'); const pj = j.project || j.lead_project || '';
      if (b.foto?.data && driveSiap(pj)) { try { fotoRef = await simpanFoto(pj, { nama: `janji ${lamaTgl} ${j.nama || j.lead_code}`, data: b.foto.data, folder: 'Janji temu' }); } catch (e) { return Response.json({ error: e.message }, { status: 502 }); } }
      else if (driveSiap(pj)) return Response.json({ error: 'Foto kunjungan wajib dilampirkan' }, { status: 400 }); }
    if (b.jam_datang && !jamOk(b.jam_datang)) return Response.json({ error: 'Format jam datang HH:MM' }, { status: 400 });
    // Konsumen datang LEBIH AWAL dari jadwal (mis. janjian besok tapi datang hari ini) → kunjungan dicatat di tanggal hari ini
    const nowD = sekarangWIB();
    const lebihAwal = lamaTgl > nowD.tgl;
    const jamD = b.jam_datang || (lebihAwal ? nowD.jam : j.jam);
    await sql`UPDATE janjian SET status = 'Datang', jam_datang = ${jamD}, unit_dilihat = ${b.unit_dilihat || ''},
      hasil = ${b.hasil || ''}, hasil_catatan = ${b.catatan || ''}, updated_at = now() WHERE id = ${j.id}`;
    if (lebihAwal) await sql`UPDATE janjian SET tgl = ${nowD.tgl}, jam = ${jamD} WHERE id = ${j.id}`;
    if (fotoRef) { try { await sql`ALTER TABLE janjian ADD COLUMN IF NOT EXISTS foto text`; await sql`UPDATE janjian SET foto = ${fotoRef} WHERE id = ${j.id}`; } catch (e) { console.error('foto janjian', e); } }
    await catatLog(sql, j.id, user, 'Datang', [lebihAwal ? `datang lebih awal (jadwal ${fmtTgl(lamaTgl)} ${j.jam})` : '', b.jam_datang ? 'datang ' + b.jam_datang : '', b.unit_dilihat, b.hasil, b.catatan].filter(Boolean).join(' · '));
    // Status lead otomatis Site Visit + catatan visit ke riwayat follow up
    if (NAIK_KE_SITEVISIT.includes(j.lead_status)) await sql`UPDATE leads SET status = 'Site Visit', updated_at = now() WHERE lead_code = ${j.lead_code}`;
    await catatFU(sql, user, j.lead_code, `Konsumen datang (${j.jenis.toLowerCase()} ${fmtTgl(lamaTgl)} ${b.jam_datang || j.jam})` +
      [b.unit_dilihat ? ' · unit: ' + b.unit_dilihat : '', b.hasil ? ' · ' + b.hasil : '', b.catatan ? ' · ' + b.catatan : ''].join(''));
    return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama, aksi: 'Datang' });
  }

  // Koreksi salah input (tanggal, jam, jenis, lokasi) tanpa dihitung sebagai reschedule
  if (b.aksi === 'koreksi') {
    if (j.status !== 'Terjadwal') return Response.json({ error: 'Janjian yang sudah selesai tidak bisa dikoreksi' }, { status: 400 });
    if (!bolehKoreksi(j, user)) return Response.json({ error: `Koreksi hanya bisa dalam ${BATAS_KOREKSI_JAM} jam sejak janjian dibuat — gunakan Reschedule` }, { status: 400 });
    if (!tglOk(b.tgl) || !jamOk(b.jam)) return Response.json({ error: 'Isi tanggal & jam' }, { status: 400 });
    if (b.tgl < sekarangWIB().tgl) return Response.json({ error: 'Tanggal janjian tidak boleh sebelum hari ini' }, { status: 400 });
    if (!jamWajar(b.jam)) return Response.json({ error: PESAN_JAM }, { status: 400 });
    const jenis = JENIS_JANJIAN.includes(b.jenis) ? b.jenis : j.jenis;
    const lokasi = String(b.lokasi || '').trim() || j.lokasi;
    await sql`UPDATE janjian SET tgl = ${b.tgl}, jam = ${b.jam}, jenis = ${jenis}, lokasi = ${lokasi},
      peserta = ${'peserta' in b ? b.peserta : j.peserta}, catatan = ${'catatan' in b ? b.catatan : j.catatan}, updated_at = now() WHERE id = ${j.id}`;
    const isi = `Dari ${fmtTgl(lamaTgl)} ${j.jam} ke ${fmtTgl(b.tgl)} ${b.jam}` + (jenis !== j.jenis ? ` · ${jenis}` : '') + (lokasi !== j.lokasi ? ` · ${lokasi}` : '') + ' (koreksi input)';
    await catatLog(sql, j.id, user, 'Dikoreksi', isi);
    await catatFU(sql, user, j.lead_code, 'Janjian dikoreksi: ' + isi);
    return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama, aksi: 'Koreksi' });
  }

  if (b.aksi === 'ubah') {
    if (j.status !== 'Terjadwal') return Response.json({ error: 'Janjian yang sudah selesai tidak bisa diubah' }, { status: 400 });
    await sql`UPDATE janjian SET jenis = ${JENIS_JANJIAN.includes(b.jenis) ? b.jenis : j.jenis}, lokasi = ${b.lokasi || j.lokasi},
      peserta = ${'peserta' in b ? b.peserta : j.peserta}, catatan = ${'catatan' in b ? b.catatan : j.catatan}, updated_at = now() WHERE id = ${j.id}`;
    await catatLog(sql, j.id, user, 'Diubah', 'detail janjian diperbarui');
    return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama, aksi: 'Diubah' });
  }
  return Response.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
}

async function _DELETE(req) {
  const { user, err } = await requireUser('manager'); if (err) return err;
  const sql = db();
  await siapkanJanjian(sql);
  const { j, err: e2 } = await ambil(sql, user, new URL(req.url).searchParams.get('id')); if (e2) return e2;
  await sql`DELETE FROM janjian_log WHERE janjian_id = ${j.id}`;
  await sql`DELETE FROM janjian WHERE id = ${j.id}`;
  return Response.json({ ok: true, lead_code: j.lead_code, nama: j.nama });
}

const ringkas = ({ body, out }) => ({ detail: [out.lead_code, out.nama, out.aksi || (body.aksi === 'atur_lokasi' ? 'atur lokasi' : ''), body.tgl ? `${body.tgl} ${body.jam || ''}` : '', body.alasan ? 'alasan: ' + body.alasan : ''].filter(Boolean).join(' · ') });
export const POST = denganLog('Janjian', _POST, ringkas);
export const PATCH = denganLog('Janjian', _PATCH, ringkas);
export const DELETE = denganLog('Janjian', _DELETE, ringkas);
