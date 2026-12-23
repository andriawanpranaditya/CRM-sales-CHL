import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { analisaCampaign, siapkanKolomKreatif } from '@/lib/campaign-kreatif';
import { perkiraanLeadIklan } from '@/lib/perkiraan-lead-iklan';

export const dynamic = 'force-dynamic';

// ===== Kreatif per campaign: materi iklan (gambar), view, like, share, dan analisa kenapa campaign menghasilkan lead =====
// GET ?project=NAMA&d1=YYYY-MM-DD&d2=YYYY-MM-DD&maks=8 — dipakai Analisa Marcom (tab Iklan) & Report Word
const tglOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
export async function GET(req) {
  const { user, err } = await requireUser(['manager', 'ceo', 'markom']); if (err) return err;
  const sql = db();
  const q = new URL(req.url).searchParams;
  const kini = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const d1 = tglOk(q.get('d1')) ? q.get('d1') : kini.slice(0, 8) + '01', d2 = tglOk(q.get('d2')) ? q.get('d2') : kini;
  const r = await sql`SELECT items FROM settings WHERE key = 'project'`.catch(() => []);
  let semua = Array.isArray(r[0]?.items) && r[0].items.length ? r[0].items : DEFAULT_SETTINGS.project;
  if (user.projects) semua = semua.filter(p => user.projects.includes(p));
  const pj = q.get('project');
  if (pj && !semua.includes(pj)) return Response.json({ error: 'Akun Anda tidak punya akses ke project ini' }, { status: 403 });
  // ?mode=ringkasan — ringkasan per IKLAN (bukan per campaign): materi (gambar) + angka lengkap, untuk melihat iklan mana yang produktif
  if (q.get('mode') === 'ringkasan') {
    try {
      await siapkanKolomKreatif(sql);
      const pp = pj ? [pj] : semua;
      const rows = await sql`
        SELECT COALESCE(NULLIF(a.ad_id, ''), a.kreatif) AS ad_id, max(a.kreatif) AS nama, a.campaign, max(mc.tujuan) AS tujuan, max(mc.project) AS project,
          sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.reach, 0))::bigint AS reach, sum(COALESCE(a.klik, 0))::int AS klik,
          sum(COALESCE(a.hasil, 0))::int AS hasil, sum(COALESCE(a.views3, 0))::int AS views3, sum(COALESCE(a.thruplay, 0))::int AS thruplay,
          sum(COALESCE(a.reaksi, 0))::int AS reaksi, sum(COALESCE(a.komentar, 0))::int AS komentar, sum(COALESCE(a.bagikan, 0))::int AS bagikan, sum(COALESCE(a.simpan, 0))::int AS simpan,
          min(a.tgl) FILTER (WHERE a.spend > 0)::text AS mulai, max(a.tgl) FILTER (WHERE a.spend > 0)::text AS akhir
        FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
        WHERE a.sumber = 'meta-api' AND a.tgl >= ${d1}::date AND a.tgl <= ${d2}::date
        GROUP BY 1, a.campaign HAVING sum(a.spend) > 0
        ORDER BY sum(a.spend) DESC LIMIT 60`;
      const ids = rows.map(r => r.ad_id).filter(Boolean);
      const mat = ids.length ? await sql`SELECT ad_id, nama, status, thumb, judul, teks, format, cta, tautan FROM mi_ad_status WHERE ad_id = ANY(${ids}::text[])`.catch(() => []) : [];
      const M = Object.fromEntries(mat.map(m => [m.ad_id, m]));
      // Lead CRM yang kolom Konten-nya = nama iklan (kode iklan WA / utm_content)
      const nm = [...new Set(rows.map(r => String(r.nama || '').toLowerCase()).filter(Boolean))];
      const lk = nm.length ? await sql`SELECT lower(konten) AS k, count(*)::int AS n,
          count(*) FILTER (WHERE l2_at IS NOT NULL OR status IN ('Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'))::int AS l2
        FROM leads WHERE lower(konten) = ANY(${nm}::text[]) AND tgl >= ${d1}::date AND tgl <= ${d2}::date AND project = ANY(${pp}::text[]) GROUP BY 1`.catch(() => []) : [];
      const L = Object.fromEntries(lk.map(r => [r.k, r]));
      // Perkiraan lead per iklan — rumus yang sama dengan Analisa Marcom › Performa per Iklan
      let PK = {};
      try { PK = (await perkiraanLeadIklan(sql, { d1, d2, projects: pp })).iklan; } catch (e) { console.error('perkiraan ringkasan', e); }
      const iklan = rows.map(r => {
        const m = M[r.ad_id] || {}, l = L[String(r.nama || '').toLowerCase()] || {};
        const num = k => Number(r[k]) || 0;
        return { ad_id: r.ad_id, nama: m.nama || r.nama || 'Iklan', campaign: r.campaign, tujuan: r.tujuan || '', project: r.project, status: m.status || '',
          thumb: m.thumb || null, judul: m.judul || '', teks: String(m.teks || '').slice(0, 300), format: m.format || '', cta: String(m.cta || '').replace(/_/g, ' ').toLowerCase(), tautan: m.tautan || '',
          spend: num('spend'), impresi: num('impresi'), reach: num('reach'), klik: num('klik'), hasil: num('hasil'), views3: num('views3'), thruplay: num('thruplay'),
          reaksi: num('reaksi'), komentar: num('komentar'), bagikan: num('bagikan'), simpan: num('simpan'), mulai: r.mulai, akhir: r.akhir, lead: l.n || 0, l2: l.l2 || 0,
          ...(() => { const pk = PK[String(r.campaign || '').toLowerCase() + '|' + String(r.nama || '').toLowerCase()] || {};
            return { leadPerk: Math.round(((l.n || 0) + (pk.lead || 0)) * 10) / 10, l2Perk: Math.round(((l.l2 || 0) + (pk.l2 || 0)) * 10) / 10 }; })() };
      });
      iklan.forEach(a => { a.platform = 'meta'; });
      // Google Ads: per campaign (data harian dari Google Ads Script), materi dari script versi 4 (mi_gads_kreatif)
      try {
        const g = await sql`
          SELECT a.campaign, max(mc.tujuan) AS tujuan, max(mc.project) AS project,
            sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.klik, 0))::int AS klik, sum(COALESCE(a.hasil, 0))::int AS hasil,
            min(a.tgl) FILTER (WHERE a.spend > 0)::text AS mulai, max(a.tgl) FILTER (WHERE a.spend > 0)::text AS akhir,
            (SELECT max(b.tgl) FROM mi_ads b WHERE b.sumber = 'google-api' AND b.campaign = a.campaign AND b.spend > 0)::text AS terakhir_tayang
          FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
          WHERE a.sumber = 'google-api' AND a.tgl >= ${d1}::date AND a.tgl <= ${d2}::date
          GROUP BY a.campaign HAVING sum(a.spend) > 0 ORDER BY sum(a.spend) DESC LIMIT 20`;
        if (g.length) {
          let kr = [];
          try { kr = await sql`SELECT campaign, grup, jenis, judul, deskripsi, gambar, url FROM mi_gads_kreatif WHERE lower(campaign) = ANY(${g.map(x => String(x.campaign).toLowerCase())}::text[])`; } catch {}
          let lg = [];
          try { lg = await sql`SELECT lower(campaign) AS k, count(*)::int AS n,
              count(*) FILTER (WHERE l2_at IS NOT NULL OR status IN ('Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'))::int AS l2
            FROM leads WHERE lower(campaign) = ANY(${g.map(x => String(x.campaign).toLowerCase())}::text[]) AND tgl >= ${d1}::date AND tgl <= ${d2}::date GROUP BY 1`; } catch {}
          const LG = Object.fromEntries(lg.map(r => [r.k, r]));
          // Tayang = masih ada biaya dalam 2 hari terakhir (data Google masuk sekali sehari lewat script)
          const batasTayang = new Date(Date.now() + 7 * 3600000 - 2 * 864e5).toISOString().slice(0, 10);
          for (const x of g) {
            const k = kr.filter(r => String(r.campaign).toLowerCase() === String(x.campaign).toLowerCase());
            const gb = k.flatMap(r => Array.isArray(r.gambar) ? r.gambar : []);
            const ut = k.find(r => (r.judul || []).length) || k[0] || {};
            const l = LG[String(x.campaign).toLowerCase()] || {};
            const jen = ut.jenis || '';
            iklan.push({ ad_id: 'g:' + x.campaign, nama: x.campaign, campaign: x.campaign, tujuan: x.tujuan || '', project: x.project, platform: 'google',
              status: x.terakhir_tayang && x.terakhir_tayang >= batasTayang ? 'ACTIVE' : 'SELESAI', jenisGoogle: jen,
              thumb: gb[0] || null, gambar: gb.slice(0, 4), judul: (ut.judul || []).slice(0, 3).join(' | '), judulList: (ut.judul || []).slice(0, 6), teks: (ut.deskripsi || []).slice(0, 2).join(' '),
              format: jen === 'search' ? 'Search (teks)' : jen === 'pmax' ? 'Performance Max' : jen === 'demand_gen' ? 'Demand Gen' : '', cta: '', tautan: ut.url || '',
              spend: Number(x.spend) || 0, impresi: Number(x.impresi) || 0, reach: 0, klik: Number(x.klik) || 0, hasil: Number(x.hasil) || 0, views3: 0, thruplay: 0,
              reaksi: 0, komentar: 0, bagikan: 0, simpan: 0, mulai: x.mulai, akhir: x.akhir, lead: l.n || 0, l2: l.l2 || 0, adaMateri: k.length > 0 });
          }
        }
      } catch (e) { console.error('ringkasan google', e); }
      return Response.json({ d1, d2, iklan }, { headers: { 'Cache-Control': 'private, no-store' } });
    } catch (e) {
      console.error('ringkasan iklan', e);
      return Response.json({ error: 'Gagal membaca ringkasan iklan: ' + (e.message || e) }, { status: 500 });
    }
  }
  try {
    const hasil = await analisaCampaign(sql, { projects: pj ? [pj] : semua, dari: d1, sampai: d2, maks: Math.min(20, Number(q.get('maks')) || 8) });
    return Response.json({ d1, d2, ...hasil }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('kreatif', e);
    return Response.json({ error: 'Gagal membaca kreatif iklan: ' + (e.message || e) }, { status: 500 });
  }
}
