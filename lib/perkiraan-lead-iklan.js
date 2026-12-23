// ===== Perkiraan lead per iklan Meta (tanpa sambungan WhatsApp) =====
// Lead yang sudah tercatat ke sebuah campaign (tapi belum ke iklan tertentu) dibagi ke iklan-iklan di campaign itu
// sesuai porsi chat (hasil) versi Meta pada HARI yang sama. Hari tanpa chat -> porsi spend. Tidak ada data iklan hari itu -> pakai H-1.
// Lead bersumber "Facebook Ads" yang campaign-nya kosong (pasti dari iklan Meta) dibagi ke SEMUA iklan Meta project itu pada hari yang sama.
// Lead bersumber Instagram tanpa campaign TIDAK dihitung (bisa organik).
// Lead yang kolom Konten-nya sudah berisi nama iklan TIDAK ikut dibagi (dihitung pasti oleh pemanggil).
// Dipakai bersama oleh Analisa Marcom (Performa per Iklan) dan Ringkasan Iklan, supaya angkanya selalu sama.
// Hasil: { iklan: { 'campaign|kreatif' (huruf kecil): { lead, l2 } }, terbagi, tidakTerbagi }

export async function perkiraanLeadIklan(sql, { d1 = null, d2 = null, projects = null } = {}) {
  const pp = projects && projects.length ? projects : null;
  const out = { iklan: {}, terbagi: 0, tidakTerbagi: 0 };
  const harian = await sql`SELECT lower(a.campaign) AS c, (SELECT max(mc.project) FROM mi_campaigns mc WHERE mc.nama = a.campaign) AS p, a.tgl::text AS t, lower(a.kreatif) AS k, sum(COALESCE(a.hasil, 0))::numeric AS h, sum(COALESCE(a.spend, 0))::numeric AS s
    FROM mi_ads a WHERE a.sumber = 'meta-api' AND COALESCE(a.kreatif, '') <> ''
      AND (${d1}::date IS NULL OR a.tgl >= ${d1}::date - 1) AND (${d2}::date IS NULL OR a.tgl <= ${d2}::date)
      AND (${pp}::text[] IS NULL OR EXISTS (SELECT 1 FROM mi_campaigns mc WHERE mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])))
    GROUP BY 1, 2, 3, 4`;
  const leadHari = await sql`SELECT lower(campaign) AS c, NULL::text AS p, tgl::text AS t, count(*)::int AS n,
      count(*) FILTER (WHERE l2_at IS NOT NULL OR status IN ('Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'))::int AS l2
    FROM leads WHERE COALESCE(campaign, '') <> '' AND COALESCE(konten, '') = '' AND tgl IS NOT NULL
      AND (${d1}::date IS NULL OR tgl >= ${d1}::date) AND (${d2}::date IS NULL OR tgl <= ${d2}::date)
      AND (${pp}::text[] IS NULL OR project = ANY(${pp}::text[]))
      AND lower(campaign) IN (SELECT DISTINCT lower(campaign) FROM mi_ads WHERE sumber = 'meta-api')
    GROUP BY 1, 3`;
  const leadFb = await sql`SELECT '*' AS c, project AS p, tgl::text AS t, count(*)::int AS n,
      count(*) FILTER (WHERE l2_at IS NOT NULL OR status IN ('Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'))::int AS l2
    FROM leads WHERE COALESCE(campaign, '') = '' AND COALESCE(konten, '') = '' AND tgl IS NOT NULL AND lower(COALESCE(sumber, '')) = 'facebook ads'
      AND (${d1}::date IS NULL OR tgl >= ${d1}::date) AND (${d2}::date IS NULL OR tgl <= ${d2}::date)
      AND (${pp}::text[] IS NULL OR project = ANY(${pp}::text[]))
    GROUP BY 2, 3`;
  const peta = {};
  harian.forEach(r => {
    const x = { c: r.c, k: r.k, h: Number(r.h) || 0, s: Number(r.s) || 0 };
    (peta[r.c + '|' + r.t] = peta[r.c + '|' + r.t] || []).push(x);
    if (r.p) (peta['*' + r.p + '|' + r.t] = peta['*' + r.p + '|' + r.t] || []).push(x); // semua iklan Meta project itu di hari itu
  });
  const kemarin = t => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  [...leadHari, ...leadFb].forEach(r => {
    const g = r.c === '*' ? '*' + r.p : r.c;
    const iklan = peta[g + '|' + r.t] || peta[g + '|' + kemarin(r.t)];
    const totH = iklan ? iklan.reduce((a, x) => a + x.h, 0) : 0, totS = iklan ? iklan.reduce((a, x) => a + x.s, 0) : 0;
    const bobot = totH > 0 ? (x => x.h / totH) : totS > 0 ? (x => x.s / totS) : null;
    if (!bobot) { out.tidakTerbagi += r.n; return; }
    iklan.forEach(x => {
      const w = bobot(x); if (!w) return;
      const key = x.c + '|' + x.k;
      const o = out.iklan[key] = out.iklan[key] || { lead: 0, l2: 0 };
      o.lead += r.n * w; o.l2 += r.l2 * w;
    });
    out.terbagi += r.n;
  });
  Object.values(out.iklan).forEach(o => { o.lead = Math.round(o.lead * 10) / 10; o.l2 = Math.round(o.l2 * 10) / 10; });
  return out;
}
