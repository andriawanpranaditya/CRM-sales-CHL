import { db } from '@/lib/db';
import { requireUser, lihatBaris } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// ===== Lead masuk per hari, disandingkan dengan biaya & chat iklan di hari yang sama =====
// Satu tabel untuk pembanding: lead per project & per kanal, biaya iklan Meta/Google, chat iklan Meta,
// biaya per lead, plus catatan perubahan (tindak lanjut Diagnosa) sebagai penanda tanggal.
const LIHAT_BIAYA = ['manager', 'ceo', 'markom'];
const isoWIB = (d = new Date()) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
const tambahHari = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function kanal(l, platformCampaign) {
  const p = platformCampaign.get(String(l.campaign || '').toLowerCase()) || '';
  const s = String(l.sumber || '').toLowerCase();
  if (/meta|facebook|instagram/.test(p) || (s === 'facebook ads')) return 'meta';
  if (/google/.test(p) || /google/.test(s)) return 'google';
  if (/walk/.test(s)) return 'walkin';
  if (/website|web/.test(s)) return 'website';
  if (/instagram|tiktok|facebook|youtube|medsos/.test(s)) return 'medsos';
  return 'lain';
}

export async function GET(req) {
  const { user, err } = await requireUser(); if (err) return err;
  if (user.role === 'sales') return Response.json({ error: 'Panel ini tidak untuk akun sales', tersembunyi: true }, { status: 403 });
  const sql = db();
  const q = new URL(req.url).searchParams;
  const hariIni = isoWIB();
  const d2 = ISO.test(q.get('d2') || '') ? q.get('d2') : hariIni;
  let d1 = ISO.test(q.get('d1') || '') ? q.get('d1') : tambahHari(d2, -29);
  if (d1 > d2) d1 = d2;
  if (tambahHari(d1, 120) < d2) d1 = tambahHari(d2, -120); // maksimal ±4 bulan per tampilan
  const proj = q.get('project') || null;
  const bolehBiaya = LIHAT_BIAYA.includes(user.role);

  const camp = await sql`SELECT nama, project, COALESCE(platform, '') AS platform, COALESCE(sumber, '') AS sumber FROM mi_campaigns`;
  const platformCampaign = new Map(camp.map(c => [String(c.nama).toLowerCase(), `${c.platform} ${c.sumber}`.toLowerCase()]));

  const leads = (await sql`SELECT to_char(tgl::date, 'YYYY-MM-DD') AS tgl, project, sumber, campaign, sales, created_by FROM leads
    WHERE tgl::date BETWEEN ${d1}::date AND ${d2}::date AND (${proj}::text IS NULL OR project = ${proj})`)
    .filter(l => !user.projects || lihatBaris(user, l));

  // hari kosong tetap tampil (nol) supaya tren terbaca
  const hari = [];
  for (let t = d1; t <= d2; t = tambahHari(t, 1)) hari.push({ tgl: t, lead: {}, total: 0, kanal: { meta: 0, google: 0, medsos: 0, website: 0, walkin: 0, lain: 0 }, biaya: { meta: 0, google: 0, lain: 0 }, chat: 0 });
  const per = new Map(hari.map(h => [h.tgl, h]));
  const projects = new Set();
  for (const l of leads) {
    const h = per.get(l.tgl); if (!h) continue;
    const p = l.project || '(tanpa project)'; projects.add(p);
    h.lead[p] = (h.lead[p] || 0) + 1; h.total++;
    h.kanal[kanal(l, platformCampaign)]++;
  }

  if (bolehBiaya) {
    // aturan sama dengan Analisa Marcom: entri manual tidak dihitung bila campaign itu sudah ditarik otomatis dari API
    const biaya = await sql`SELECT to_char(a.tgl, 'YYYY-MM-DD') AS tgl, COALESCE(a.sumber, 'manual') AS sumber, COALESCE(mc.project, '') AS project,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.hasil, 0))::int AS hasil
      FROM mi_ads a LEFT JOIN mi_campaigns mc ON mc.nama = a.campaign
      WHERE a.tgl BETWEEN ${d1}::date AND ${d2}::date AND (${proj}::text IS NULL OR mc.project = ${proj})
        AND NOT (COALESCE(a.sumber, 'manual') = 'manual'
                 AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
      GROUP BY 1, 2, 3`;
    for (const b of biaya) {
      const h = per.get(b.tgl); if (!h) continue;
      const k = b.sumber === 'meta-api' ? 'meta' : b.sumber === 'google-api' ? 'google' : 'lain';
      h.biaya[k] += Number(b.spend) || 0;
      if (k === 'meta') h.chat += Number(b.hasil) || 0;
    }
  }

  // penanda perubahan: catatan tindak lanjut Diagnosa pada rentang ini
  let tanda = [];
  try {
    tanda = await sql`SELECT to_char(tgl, 'YYYY-MM-DD') AS tgl, project, indikator, catatan FROM mi_rapor_tindak
      WHERE tgl BETWEEN ${d1}::date AND ${d2}::date AND (${proj}::text IS NULL OR project = '' OR project = ${proj}) ORDER BY tgl, id`;
  } catch {}

  const urut = ['BIO DISTRICT', 'PERMAI INDAH'];
  return Response.json({ d1, d2, hariIni, bolehBiaya, hari, tanda,
    projects: [...projects].sort((a, b) => (urut.indexOf(a) + 1 || 99) - (urut.indexOf(b) + 1 || 99) || a.localeCompare(b)) });
}
