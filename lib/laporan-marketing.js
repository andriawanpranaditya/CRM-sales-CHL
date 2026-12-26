// ===== Report Marketing — data per project & periode bebas =====
import { halamanSeoBaru } from './seo';
// Lead, kualitas, kunjungan & transaksi dari CRM (aturan sama dengan Report Sales / hitungPeriode);
// biaya, tayangan, klik & audiens dari Meta / Google Ads (tabel mi_*); konten dari Instagram; website dari GA4 & Search Console.
// Pembanding = periode sebelumnya dengan panjang hari yang sama.
import { hitungPeriode, susunTargetLead, dasarTahunan } from './laporan-bulanan';
import { TAHUN_RENCANA } from './target-lead';
import { periodeLaporan } from './periode-laporan';
import { analisaCampaign, jenisCampaign } from './campaign-kreatif';

const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const selisih = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const tgs = t => `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}`;
const num = v => Number(v) || 0;
const sum = (a, f) => a.reduce((x, o) => x + num(f(o)), 0);
const kanalBiaya = p => /meta|facebook|instagram/i.test(p || '') ? 'Meta Ads (FB/IG)' : /google/i.test(p || '') ? 'Google Ads' : /tiktok/i.test(p || '') ? 'TikTok'
  : /offline|banner|event|billboard/i.test(p || '') ? 'Media offline (banner/billboard)' : /website/i.test(p || '') ? 'Website' : 'Lainnya';
const rp = n => { const v = num(n); return v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v / 1e3).toLocaleString('id-ID') + ' rb'; };
const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';

export const periodeMarketing = periodeLaporan;

// Minggu Senin–Minggu di dalam periode (minggu terpotong diberi tanda *)
function daftarMinggu(dari, sampai) {
  const out = []; let a = dari;
  while (a <= sampai) {
    const hari = new Date(a + 'T00:00:00Z').getUTCDay(), keMinggu = hari === 0 ? 0 : 7 - hari;
    let b = geser(a, keMinggu); if (b > sampai) b = sampai;
    const potong = selisih(b, a) < 6;
    out.push({ dari: a, sampai: b, minggu: (a.slice(5, 7) === b.slice(5, 7) ? `${Number(a.slice(8, 10))}–${tgs(b)}` : `${tgs(a)}–${tgs(b)}`) + (potong ? '*' : '') });
    a = geser(b, 1);
  }
  return out;
}

async function ambilIklan(sql, pp, dari, sampai) {
  try {
    return await sql`SELECT a.tgl::text AS tgl, a.campaign, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.reach, 0))::bigint AS reach, sum(COALESCE(a.klik, 0))::int AS klik,
        sum(COALESCE(a.reaksi, 0) + COALESCE(a.komentar, 0) + COALESCE(a.bagikan, 0) + COALESCE(a.simpan, 0))::int AS interaksi
      FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
      WHERE a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date
        AND NOT (COALESCE(a.sumber, 'manual') = 'manual' AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
      GROUP BY 1, 2, 3, 4`;
  } catch {
    return await sql`SELECT a.tgl::text AS tgl, a.campaign, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.reach, 0))::bigint AS reach, sum(COALESCE(a.klik, 0))::int AS klik, 0 AS interaksi
      FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
      WHERE a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date GROUP BY 1, 2, 3, 4`.catch(() => []);
  }
}

// Konten organik (Instagram ditarik otomatis; platform lain dari input tim) — metrik terbaru tiap konten
async function ambilKonten(sql, pp, dari, sampai) {
  try {
    const r = await sql`SELECT c.tgl::text AS tgl, c.platform, COALESCE(c.format, '') AS format, COALESCE(NULLIF(c.topik, ''), c.hook, '') AS topik, COALESCE(c.link, '') AS link,
        COALESCE(m.reach, 0) AS reach, COALESCE(m.view3, 0) AS views, COALESCE(m.like_n, 0) AS suka, COALESCE(m.komentar, 0) AS komentar,
        COALESCE(m.share_n, 0) AS share, COALESCE(m.save_n, 0) AS simpan, m.avg_watch
      FROM mi_contents c LEFT JOIN LATERAL (SELECT * FROM mi_content_metrics WHERE content_id = c.id ORDER BY tgl DESC LIMIT 1) m ON true
      WHERE c.tgl >= ${dari}::date AND c.tgl <= ${sampai}::date AND c.project = ANY(${pp}::text[])`;
    return r.map(x => ({ ...x, reach: num(x.reach), views: num(x.views), suka: num(x.suka), komentar: num(x.komentar), share: num(x.share), simpan: num(x.simpan),
      avgWatch: x.avg_watch != null ? Number(x.avg_watch) : null, interaksi: num(x.suka) + num(x.komentar) + num(x.share) + num(x.simpan) }));
  } catch { return []; }
}

export async function susunLaporanMarketing(sql, { project, dari, sampai }) {
  const B = periodeMarketing(dari, sampai), pp = [project];
  const users = await sql`SELECT username, name, role, active, COALESCE(lead_agent, false) AS lead_agent, projects FROM users`
    .catch(async () => sql`SELECT username, name, role, active, false AS lead_agent, NULL AS projects FROM users`);
  const akun = users.filter(u => ['sales', 'manager'].includes(u.role)).map(u => u.name);
  const bio = /bio/i.test(project);
  const [ini, lalu, adsI, adsL, konI, konL, kreatif] = await Promise.all([
    hitungPeriode(sql, { dari: B.dari, sampai: B.sampai, pp, akun, users }),
    hitungPeriode(sql, { dari: B.dariLalu, sampai: B.sampaiLalu, pp, akun, users }),
    ambilIklan(sql, pp, B.dari, B.sampai), ambilIklan(sql, pp, B.dariLalu, B.sampaiLalu),
    ambilKonten(sql, pp, B.dari, B.sampai), ambilKonten(sql, pp, B.dariLalu, B.sampaiLalu),
    analisaCampaign(sql, { projects: pp, dari: B.dari, sampai: B.sampai, maks: 6 }).catch(e => { console.error('kreatif marketing', e); return null; }),
  ]);
  const ringkas = (p, ads) => {
    const R = p.ringkas, mk = p.rinci.mk;
    const biayaK = {}; p.rinci.biayaRows.forEach(x => { const k = kanalBiaya(x.platform); biayaK[k] = (biayaK[k] || 0) + x.biaya; });
    return { biaya: R.biaya, biayaMeta: biayaK['Meta Ads (FB/IG)'] || 0, biayaGoogle: biayaK['Google Ads'] || 0,
      biayaLain: R.biaya - (biayaK['Meta Ads (FB/IG)'] || 0) - (biayaK['Google Ads'] || 0),
      lead: mk.length, l2: mk.filter(l => l.l2).length, visitor: mk.filter(l => l.datang).length, deal: mk.filter(l => l.deal).length,
      booking: R.bookingMkt, nilai: R.nilaiMkt,
      impresi: sum(ads, a => a.impresi), klik: sum(ads, a => a.klik) };
  };
  const I = ringkas(ini, adsI), L = ringkas(lalu, adsL);

  // Mingguan (Senin–Minggu)
  const mkI = ini.rinci.mk;
  const visTgl = {}; // biaya iklan per tanggal; biaya amortisasi (offline) dibagi rata per hari
  const amortTot = sum(ini.rinci.biayaRows.filter(x => !x.iklan), x => x.biaya);
  adsI.forEach(a => { visTgl[a.tgl] = (visTgl[a.tgl] || 0) + num(a.spend); });
  const mingguan = daftarMinggu(B.dari, B.sampai).map(w => {
    const dalam = t => t >= w.dari && t <= w.sampai, porsi = (selisih(w.sampai, w.dari) + 1) / B.hari;
    const m = mkI.filter(l => dalam(l.tgl));
    return { minggu: w.minggu, biaya: Object.entries(visTgl).filter(([t]) => dalam(t)).reduce((a, [, v]) => a + v, 0) + amortTot * porsi,
      lead: m.length, l2: m.filter(l => l.l2).length, visitor: m.filter(l => l.datang).length };
  });

  // Eksposur iklan vs organik
  const meta = ads => ads.filter(a => /meta|facebook|instagram/i.test(a.platform)), goog = ads => ads.filter(a => /google/i.test(a.platform));
  const org = k => k.filter(x => /instagram/i.test(x.platform));
  const oI = org(konI), oL = org(konL);
  let followers = null;
  if (bio) try {
    const a = (await sql`SELECT followers FROM mi_ig_akun WHERE tgl >= ${B.dari}::date ORDER BY tgl ASC LIMIT 1`)[0];
    const z = (await sql`SELECT followers FROM mi_ig_akun WHERE tgl <= ${B.sampai}::date ORDER BY tgl DESC LIMIT 1`)[0];
    if (z) followers = { awal: a ? a.followers : null, akhir: z.followers };
  } catch {}
  const eksposur = {
    iklan: { tayang: sum(adsI, a => a.impresi), metaImpresi: sum(meta(adsI), a => a.impresi), metaReach: sum(meta(adsI), a => a.reach), googleImpresi: sum(goog(adsI), a => a.impresi),
      klik: sum(adsI, a => a.klik), interaksi: sum(adsI, a => a.interaksi) },
    organik: { posts: oI.length, views: sum(oI, x => x.views), reach: sum(oI, x => x.reach), interaksi: sum(oI, x => x.interaksi) },
    lalu: { metaImpresi: sum(meta(adsL), a => a.impresi), metaReach: sum(meta(adsL), a => a.reach), googleImpresi: sum(goog(adsL), a => a.impresi), orgViews: sum(oL, x => x.views), orgReach: sum(oL, x => x.reach) },
    followers,
  };
  const funnel = { impresi: I.impresi, klik: I.klik, lead: I.lead, l2: I.l2, visitor: I.visitor, deal: I.deal, booking: I.booking };

  // Kanal & campaign (lead cohort periode ini: berkualitas / datang / Reserved-Booking)
  const K = {};
  const kn = k => (K[k] = K[k] || { kanal: k, biaya: 0, lead: 0, l2: 0, visitor: 0, deal: 0 });
  ini.rinci.biayaRows.forEach(x => { kn(kanalBiaya(x.platform)).biaya += x.biaya; });
  mkI.forEach(l => { const r = kn(l.kanal); r.lead++; if (l.l2) r.l2++; if (l.datang) r.visitor++; if (l.deal) r.deal++; });
  const kanal = Object.values(K).filter(r => r.lead || r.biaya).sort((a, b) => b.lead - a.lead || b.biaya - a.biaya);
  const C = {};
  const cp = (nama, platform, tujuan) => (C[nama.toLowerCase()] = C[nama.toLowerCase()] || { nama, platform, tujuan, biaya: 0, klik: 0, impresi: 0, lead: 0, l2: 0, visitor: 0 });
  ini.rinci.biayaRows.forEach(x => { const c = cp(x.campaign, x.platform, x.tujuan || ''); c.biaya += x.biaya; c.klik += num(x.klik); c.impresi += num(x.impresi); });
  mkI.filter(l => l.campaign).forEach(l => { const c = C[l.campaign.toLowerCase()]; if (!c) return; c.lead++; if (l.l2) c.l2++; if (l.datang) c.visitor++; });
  const campaign = Object.values(C).filter(c => c.biaya || c.lead).sort((a, b) => b.biaya - a.biaya || b.lead - a.lead).slice(0, 10);

  // Audiens Meta (usia, wilayah, penempatan, gender) — klik & hasil Meta per kelompok
  let audiens = null;
  try {
    const bd = await sql`SELECT b.dim, b.k1, b.k2, sum(b.klik)::int AS klik, sum(b.hasil)::int AS hasil
      FROM mi_ads_breakdown b JOIN mi_campaigns mc ON mc.nama = b.campaign AND mc.project = ANY(${pp}::text[])
      WHERE b.tgl >= ${B.dari}::date AND b.tgl <= ${B.sampai}::date GROUP BY 1, 2, 3`;
    if (bd.length) {
      const grup = (dim, kunci) => { const o = {}; bd.filter(x => x.dim === dim).forEach(x => { const k = kunci(x); if (!k) return; o[k] = o[k] || { k, klik: 0, hasil: 0 }; o[k].klik += x.klik; o[k].hasil += x.hasil; }); return Object.values(o); };
      const usiaG = grup('usia_gender', x => x.k1 === '-' || x.k1 === 'Unknown' ? null : x.k1).sort((a, b) => a.k.localeCompare(b.k));
      const tk = usiaG.reduce((a, x) => a + x.klik, 0), th = usiaG.reduce((a, x) => a + x.hasil, 0);
      const PEN = { instagram: 'Instagram', facebook: 'Facebook', audience_network: 'Audience Network', messenger: 'Messenger' };
      const POS = { feed: 'Feed', instagram_stories: 'Stories', facebook_stories: 'Stories', instagram_reels: 'Reels', facebook_reels: 'Reels', explore: 'Explore', explore_home: 'Explore', video_feeds: 'Video', marketplace: 'Marketplace', search: 'Search', instream_video: 'In-stream' };
      const tot = arr => { const t = arr.reduce((a, x) => a + x.klik, 0); return arr.sort((a, b) => b.klik - a.klik).map(x => ({ ...x, total: t })); };
      audiens = {
        usia: usiaG.map(x => ({ k: x.k, klikPct: tk ? Math.round(x.klik / tk * 100) : 0, leadPct: th ? Math.round(x.hasil / th * 100) : 0 })),
        wilayah: tot(grup('wilayah', x => x.k1 === '-' ? null : x.k1)),
        penempatan: tot(grup('penempatan', x => `${PEN[x.k1] || x.k1} ${POS[x.k2] || x.k2 || ''}`.trim())),
        gender: tot(grup('usia_gender', x => ({ male: 'Pria', female: 'Wanita' })[x.k2] || null)),
      };
    }
  } catch {}

  // Google Ads: kata kunci, lokasi, pangsa tayang, jaringan (script Google Ads versi 2)
  let google = null;
  try {
    const g = await sql`SELECT r.jenis, r.kunci, sum(r.impresi)::int AS impresi, sum(r.klik)::int AS klik, sum(r.biaya)::numeric AS biaya, sum(r.konversi)::numeric AS konversi,
        sum(CASE WHEN r.is_ > 0 THEN r.impresi / r.is_ END)::numeric AS layak, sum(CASE WHEN r.is_ > 0 AND r.top IS NOT NULL THEN r.top * r.impresi / r.is_ END)::numeric AS t_top,
        sum(CASE WHEN r.is_ > 0 AND r.abs_top IS NOT NULL THEN r.abs_top * r.impresi / r.is_ END)::numeric AS t_abs,
        sum(CASE WHEN r.is_ > 0 AND r.hilang_budget IS NOT NULL THEN r.hilang_budget * r.impresi / r.is_ END)::numeric AS t_hb
      FROM mi_gads_rinci r JOIN mi_campaigns mc ON mc.nama = r.campaign AND mc.project = ANY(${pp}::text[])
      WHERE r.tgl >= ${B.dari}::date AND r.tgl <= ${B.sampai}::date GROUP BY 1, 2`;
    if (g.length) {
      const j = x => g.filter(r => r.jenis === x).map(r => ({ k: r.kunci, q: r.kunci, impresi: num(r.impresi), klik: num(r.klik), biaya: num(r.biaya), konversi: Math.round(num(r.konversi)) }));
      const sh = g.find(r => r.jenis === 'share'), lay = sh ? num(sh.layak) : 0;
      const NET = { SEARCH: 'Search', SEARCH_PARTNERS: 'Mitra pencarian', CONTENT: 'Display', YOUTUBE_SEARCH: 'YouTube', YOUTUBE_WATCH: 'YouTube', YOUTUBE: 'YouTube', MIXED: 'Campuran (PMax)' };
      const jar = {}; j('jaringan').forEach(x => { const k = NET[x.k] || x.k; jar[k] = (jar[k] || 0) + x.biaya; });
      google = { kataKunci: j('kata').sort((a, b) => b.klik - a.klik || b.impresi - a.impresi), lokasi: j('lokasi').sort((a, b) => b.klik - a.klik),
        share: lay ? { impressionShare: num(sh.impresi) / lay, top: num(sh.t_top) / lay, absTop: num(sh.t_abs) / lay, hilangBudget: num(sh.t_hb) / lay } : null,
        jaringan: Object.entries(jar).map(([k, biaya]) => ({ k, biaya })).sort((a, b) => b.biaya - a.biaya) };
    }
  } catch {}
  const adsG = goog(adsI);
  google = { ...(google || { kataKunci: [], lokasi: [], share: null, jaringan: [] }), biaya: sum(adsG, a => a.spend), klik: sum(adsG, a => a.klik),
    konversi: sum(campaign.filter(c => /google/i.test(c.platform)), c => c.lead), adaRinci: !!google };

  // Website & SEO (GA4 / Search Console tersambung untuk website Bio District)
  let web = null;
  if (bio) try {
    const [sumber, landing, q, tot] = await Promise.all([
      sql`SELECT source_medium AS k, sum(sessions)::int AS sesi, sum(key_events)::int AS key FROM mi_ga4_daily WHERE tgl >= ${B.dari}::date AND tgl <= ${B.sampai}::date GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
      sql`SELECT page, sum(sessions)::int AS sesi, sum(key_events)::int AS key FROM mi_ga4_landing WHERE tgl >= ${B.dari}::date AND tgl <= ${B.sampai}::date GROUP BY 1 ORDER BY 2 DESC LIMIT 8`.catch(() => []),
      sql`SELECT query AS q, sum(clicks)::int AS klik, sum(impressions)::int AS impresi, (sum(position * impressions) / NULLIF(sum(impressions), 0))::numeric AS posisi
        FROM mi_gsc_daily WHERE tgl >= ${B.dari}::date AND tgl <= ${B.sampai}::date GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 8`.catch(() => []),
      sql`SELECT sum(clicks)::int AS klik, sum(impressions)::int AS impresi FROM mi_gsc_total WHERE tgl >= ${B.dari}::date AND tgl <= ${B.sampai}::date`.catch(() => []),
    ]);
    if (sumber.length || q.length) web = { sesi: sum(sumber, x => x.sesi), keyEvents: sum(sumber, x => x.key), sumber, landing,
      seo: { query: q.map(x => ({ ...x, posisi: num(x.posisi) })), total: { klik: num(tot[0]?.klik) || sum(q, x => x.klik), impresi: num(tot[0]?.impresi) || sum(q, x => x.impresi) } } };
    if (web) web.halamanBaru = await halamanSeoBaru(sql, B.dari, B.sampai).catch(() => null);
  } catch {}

  // Konten organik
  const fmt = {}; oI.forEach(x => { const f = x.format || 'Lainnya'; fmt[f] = fmt[f] || { format: f, n: 0, reach: 0, interaksi: 0 }; fmt[f].n++; fmt[f].reach += x.reach; fmt[f].interaksi += x.interaksi; });
  const plat = {}; konI.forEach(x => { const p = x.platform || 'Lainnya'; plat[p] = plat[p] || { platform: p, n: 0, reach: 0 }; plat[p].n++; plat[p].reach += x.reach; });
  const konten = { top: [...konI].sort((a, b) => b.reach - a.reach).slice(0, 8).map(x => ({ tgl: x.tgl, format: x.format || x.platform, hook: x.topik, reach: x.reach, views: x.views,
      like: x.suka, share: x.share, save: x.simpan, avgWatch: x.avgWatch })), perFormat: Object.values(fmt).sort((a, b) => b.reach - a.reach), perPlatform: Object.values(plat) };

  // Kualitas lead & serah terima
  const st = {}; mkI.forEach(l => { st[l.status] = (st[l.status] || 0) + 1; });
  const URUT = ['New', 'Cold', 'Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Drop'];
  const dropK = {}; (ini.rinci.dropMkt || []).forEach(k => { dropK[k] = (dropK[k] || 0) + 1; });
  const kualitas = { lead: I.lead, dioper: mkI.filter(l => l.sales).length, difu: ini.serah.difu, l2: I.l2, visitor: I.visitor,
    respon: { tepat: ini.ringkas.responTepat, selesai: ini.ringkas.responSelesai },
    status: URUT.filter(s => st[s]).map(s => ({ k: s, n: st[s] })),
    drop: Object.entries(dropK).filter(([k]) => !/tidak diisi/i.test(k)).sort((a, b) => b[1] - a[1]) };

  // Sorotan & rekomendasi (otomatis, bisa diedit di slide)
  const cpl = x => x.lead ? x.biaya / x.lead : 0, cpv = x => x.visitor ? x.biaya / x.visitor : 0;
  const baik = [], perhatian = [], pertahankan = [], perbaiki = [], rencana = [];
  if (I.lead > L.lead) baik.push(`Lead marketing naik ${pc(I.lead - L.lead, L.lead)}, dari ${L.lead} menjadi ${I.lead} dibanding periode sebelumnya.`);
  if (L.lead && I.lead < L.lead) perhatian.push(`Lead marketing turun dari ${L.lead} menjadi ${I.lead}.`);
  if (cpl(I) && cpl(L) && cpl(I) < cpl(L)) baik.push(`Biaya per lead lebih hemat, kini ${rp(cpl(I))} dari sebelumnya ${rp(cpl(L))}.`);
  if (cpl(I) && cpl(L) && cpl(I) > cpl(L) * 1.15) perhatian.push(`Biaya per lead naik menjadi ${rp(cpl(I))}, dari sebelumnya ${rp(cpl(L))}.`);
  if (I.l2 > L.l2) baik.push(`Lead berkualitas bertambah, dari ${L.l2} menjadi ${I.l2}.`);
  if (I.visitor > L.visitor) baik.push(`Visitor dari marketing naik, dari ${L.visitor} menjadi ${I.visitor}.`);
  if (I.booking) baik.push(`Ada ${I.booking} Booking yang berawal dari lead marketing${I.nilai ? ` (${rp(I.nilai)})` : ''}.`);
  const kb = kanal.filter(k => k.biaya && k.lead >= 5);
  kb.filter(k => !k.visitor).forEach(k => perhatian.push(`${k.kanal} menghasilkan ${k.lead} lead dari ${rp(k.biaya)}, tapi belum ada satu pun yang datang ke lokasi.`));
  const efisien = kb.filter(k => k.visitor).sort((a, b) => cpv(a) - cpv(b))[0];
  if (efisien) { baik.push(`${efisien.kanal} paling efisien, ${rp(cpv(efisien))} per visitor.`); pertahankan.push(`Porsi budget ${efisien.kanal}, karena biaya per visitornya paling rendah (${rp(cpv(efisien))}).`); }
  const campLead = campaign.filter(c => jenisCampaign({ platform: c.platform, tujuan: c.tujuan, spend: c.biaya }) === 'lead' && c.biaya && c.lead);
  const cTerbaik = [...campLead].sort((a, b) => cpl(a) - cpl(b))[0], cTerburuk = campLead.length > 1 ? [...campLead].sort((a, b) => cpl(b) - cpl(a))[0] : null;
  if (cTerbaik) pertahankan.push(`Campaign ${cTerbaik.nama}: ${rp(cpl(cTerbaik))} per lead, dengan ${cTerbaik.l2} lead berkualitas.`);
  if (cTerburuk && cTerburuk !== cTerbaik) perbaiki.push(`Campaign ${cTerburuk.nama} masih ${rp(cpl(cTerburuk))} per lead; materi dan targetingnya perlu dievaluasi.`);
  const kTop = konten.top[0]; if (kTop?.reach) pertahankan.push(`Konten ${kTop.format} "${String(kTop.hook || '').slice(0, 40)}", yang menjangkau ${kTop.reach.toLocaleString('id-ID')} akun.`);
  const resp = kualitas.respon.selesai ? kualitas.respon.tepat / kualitas.respon.selesai : null;
  if (resp != null && resp < 0.8) { perhatian.push(`Baru ${Math.round(resp * 100)}% lead yang direspon dalam 10 menit.`); perbaiki.push('Respon lead dalam 10 menit; kalau lewat, lead dialihkan ke sales lain.'); }
  const belumOper = I.lead - kualitas.dioper; if (belumOper > 0) perhatian.push(`Masih ada ${belumOper} lead marketing yang belum dioper ke sales.`);
  if (google.share?.hilangBudget > 0.3) perbaiki.push(`Google Search kehilangan ${Math.round(google.share.hilangBudget * 100)}% tayangan karena budget. Tambah budget di kata kunci yang menghasilkan, atau persempit kata kuncinya.`);
  const tdkLangsung = campaign.filter(c => ['traffic', 'awareness'].includes(jenisCampaign({ platform: c.platform, tujuan: c.tujuan, spend: c.biaya })) && c.biaya);
  if (tdkLangsung.length) rencana.push(`Manfaatkan audiens ${tdkLangsung.map(c => c.nama).slice(0, 2).join(' & ')} untuk retargeting di campaign lead.`);
  if (kualitas.drop[0]) rencana.push(`Siapkan materi dan skrip balasan yang menjawab alasan drop terbanyak, yaitu ${kualitas.drop[0][0].toLowerCase()}.`);
  rencana.push('Undang lead Warm/Hot ke open house akhir pekan, lalu pantau berapa lead yang jadi visitor per kanal setiap minggu.');

  const targetBulan = await targetBulanDepan(sql, { project, B, I, kanalIni: kanal }).catch(e => { console.error('target bulan depan', e); return null; });

  return { project, ...B, ini: I, lalu: L, sorotan: { baik, perhatian }, mingguan, eksposur, funnel, kanal, campaign, kreatif, audiens, google, web, konten, kualitas,
    rekomendasi: { pertahankan, perbaiki, rencana }, targetBulan, visitor: { ini: ini.visitorRekap, lalu: lalu.visitorRekap } };
}

// ===== Target marketing bulan depan — turunan target penjualan tahunan (sama dengan Presentasi Rakor · target lead) =====
// Kebutuhan tahunan dari marketing (lead, lead berkualitas, visitor, budget per kanal) dibagi 12 bulan. Bila tahun target sudah berjalan,
// kekurangan bulan-bulan sebelumnya dibagi ke sisa bulan (angka "kejar") — yang dipakai = yang lebih besar dari rencana rata & angka kejar.
async function targetBulanDepan(sql, { project, B, I, kanalIni = [] }) {
  const [y, m] = B.sampai.slice(0, 7).split('-').map(Number);
  let bulan = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  const mulaiRencana = Number(bulan.slice(0, 4)) < TAHUN_RENCANA;
  if (mulaiRencana) bulan = `${TAHUN_RENCANA}-01`; // target tahunan pertama berlaku mulai Januari tahun rencana
  const tahun = Number(bulan.slice(0, 4)), idx = Number(bulan.slice(5, 7)) - 1;
  const TL = await susunTargetLead(sql, { project, tahunLaporan: tahun });
  if (!TL?.cukup || !TL.kanal) return null;
  const K = TL.kanal, r0 = TL.r || {};
  // Porsi marketing dari kebutuhan project (konversi tahun dasar): lead marketing ÷ semua lead, lead berkualitas marketing ÷ lead marketing,
  // visitor dari lead marketing ÷ semua visitor (sama dengan dasar rencana per kanal di Rakor)
  const porsiLead = r0.lead ? (r0.leadMkt || 0) / r0.lead : 0, mutu = r0.leadMkt ? (r0.l2Mkt || 0) / r0.leadMkt : 0;
  const thn = { lead: K.mix ? K.total.lead : TL.tahunan.lead * porsiLead, visitor: K.visitMkt || 0 }; thn.l2 = thn.lead * mutu;
  // Budget: lead per kanal (rencana kanal Rakor) disetarakan ke total lead marketing, × biaya per lead kanal tahun dasar
  const g = K.mix ? 1 : K.total.lead ? thn.lead / K.total.lead : 0; // mix manual dipakai apa adanya
  const kanalTh = K.baris.map(b => ({ kanal: b.kanal, lead: b.lead * g, visitor: b.visitor, biaya: (b.cpl || 0) * b.lead * g, cpv: b.cpv }));
  thn.biaya = kanalTh.reduce((a, b) => a + b.biaya, 0);
  const rencana = { lead: thn.lead / 12, l2: thn.l2 / 12, visitor: thn.visitor / 12, biaya: thn.biaya / 12 };
  let kejar = null;
  if (idx > 0) { // realisasi marketing Jan s.d. akhir bulan sebelum bulan target
    const akhir = new Date(Date.UTC(tahun, idx, 0)).toISOString().slice(0, 10);
    const ytd = await dasarTahunan(sql, { project, tahun, sampai: akhir });
    if (ytd?.r) {
      const sisa = 12 - idx, real = { lead: ytd.r.leadMkt || 0, l2: ytd.r.l2Mkt || 0, visitor: ytd.r.datangMkt || 0 };
      kejar = { bulanLewat: idx, sisa, realisasi: real, tahunan: { lead: thn.lead, l2: thn.l2, visitor: thn.visitor },
        lead: Math.max(0, thn.lead - real.lead) / sisa, l2: Math.max(0, thn.l2 - real.l2) / sisa, visitor: Math.max(0, thn.visitor - real.visitor) / sisa };
    }
  }
  const pakai = k => Math.ceil(Math.max(rencana[k], kejar?.[k] || 0) - 1e-9);
  const lead = pakai('lead'), l2 = pakai('l2'), visitor = pakai('visitor');
  const f = kejar && rencana.lead ? Math.max(1, kejar.lead / rencana.lead) : 1; // budget & kanal ikut naik bila harus mengejar kekurangan
  const perBulanNow = 30.44 / Math.max(1, B.hari); // realisasi periode laporan disetarakan per bulan
  const realKanal = Object.fromEntries((kanalIni || []).map(x => [x.kanal, x]));
  return {
    bulan, tahun, mulaiRencana, targetUnit: TL.target, sumberTarget: TL.sumberTarget, tahunDasar: TL.tahunDasar,
    lead, l2, visitor, biaya: rencana.biaya * f, rencana, kejar,
    kini: { lead: I.lead * perBulanNow, l2: I.l2 * perBulanNow, visitor: I.visitor * perBulanNow, biaya: I.biaya * perBulanNow, setara: B.hari < 28 || B.hari > 31 },
    kpiVisit: TL.kpi, rasioVisitMkt: thn.lead ? thn.visitor / thn.lead : null,
    mix: !!K.mix, butuhMkt: (K.butuhMkt || 0) / 12,
    kanal: kanalTh.map(b => ({ ...b, lead: b.lead / 12 * f, visitor: b.visitor / 12 * f, biaya: b.biaya / 12 * f,
      kini: realKanal[b.kanal] ? { lead: realKanal[b.kanal].lead * perBulanNow, biaya: realKanal[b.kanal].biaya * perBulanNow } : { lead: 0, biaya: 0 } }))
      .filter(b => b.lead >= 0.5 || b.biaya > 0).sort((a, b) => b.lead - a.lead).slice(0, K.mix ? 7 : 6),
    project: { lead: TL.perBulan.lead[idx], visitor: TL.perBulan.visitor[idx], deal: TL.perBulan.deal[idx], booking: TL.perBulan.booking[idx] },
    aksi: (TL.aksi?.marketing || []).slice(0, 3),
  };
}
