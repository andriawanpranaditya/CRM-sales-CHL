// ===== Campaign & kreatif iklan: materi (gambar), view, like, share, dan analisa kenapa campaign menghasilkan lead =====
// Dipakai bersama oleh: Laporan Bulanan (slide & Word), Presentasi Project, Analisa Marcom (tab Iklan), dan Report Word (bagian marketing).
// Sumber data (diisi otomatis oleh konektor Meta di /api/mi-sync):
//  · mi_ads        : performa harian per iklan — biaya, tayangan, jangkauan, klik, hasil Meta, view 3 detik, ThruPlay,
//                    reaksi (like), komentar, dibagikan (share), disimpan
//  · mi_ad_status  : materi iklan — gambar mini (data URL), judul, teks, format, CTA, tautan
//  · mi_ads_breakdown / mi_adset_targeting : segmen yang paling menghasilkan & targeting ad set
//  · leads (kolom campaign) & transactions : lead CRM, lead berkualitas, Booking
// Analisa disusun dari angka (bukan AI): dibandingkan dengan rata-rata semua campaign project di periode yang sama.

let kolomSiap = false;
export async function siapkanKolomKreatif(sql) {
  if (kolomSiap) return;
  for (const q of [
    () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS reaksi integer`, () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS komentar integer`,
    () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS bagikan integer`, () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS simpan integer`,
    () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS thumb text`, () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS judul text`,
    () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS teks text`, () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS format text`,
    () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS cta text`, () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS tautan text`,
    () => sql`ALTER TABLE mi_ad_status ADD COLUMN IF NOT EXISTS kreatif_at timestamptz`,
  ]) { try { await q(); } catch {} }
  kolomSiap = true;
}

const rp = n => { const v = Number(n) || 0; return v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v / 1e3).toLocaleString('id-ID') + ' rb'; };
const pct1 = (a, b) => b ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—';
const ang = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const L2 = ['Warm', 'Hot', 'Appointment', 'Site Visit', 'Reserved', 'Booking', 'Closing'];
const GENDER = { female: 'wanita', male: 'pria', unknown: 'tidak diketahui' };
const PENEMPATAN = { facebook: 'Facebook', instagram: 'Instagram', audience_network: 'Audience Network', messenger: 'Messenger', threads: 'Threads' };
const POSISI = { feed: 'Feed', story: 'Stories', instagram_stories: 'Stories', facebook_stories: 'Stories', instagram_reels: 'Reels', facebook_reels: 'Reels', reels: 'Reels',
  instagram_explore: 'Explore', marketplace: 'Marketplace', video_feeds: 'Video', search: 'Search', an_classic: '', instream_video: 'In-stream', profile_feed: 'Profil' };
const FORMAT = { VIDEO: 'Video', PHOTO: 'Gambar', SHARE: 'Gambar/tautan', STATUS: 'Teks', MULTI_SHARE: 'Carousel', INVALID: '' };
const TUJUAN = { leads: 'mencari lead', traffic: 'kunjungan (traffic)', engagement: 'interaksi', awareness: 'jangkauan / awareness', promo: 'promo' };
const rpK = n => { const v = Number(n) || 0; return v && v < 10000 ? 'Rp' + Math.round(v).toLocaleString('id-ID') : rp(v); };
// Peran campaign menurut tujuan iklannya — menentukan ukuran keberhasilannya
export const PERAN = {
  lead: { label: 'Lead', judul: 'Mencari lead', ukur: 'biaya per lead & kualitas lead' },
  traffic: { label: 'Traffic', judul: 'Traffic (kunjungan)', ukur: 'jumlah klik/kunjungan & biaya per klik' },
  awareness: { label: 'Awareness', judul: 'Awareness (dikenal)', ukur: 'jangkauan, view & biaya per 1.000 tayangan' },
  interaksi: { label: 'Interaksi', judul: 'Interaksi', ukur: 'suka, komentar, share & simpan' },
  offline: { label: 'Offline', judul: 'Media offline', ukur: 'lead walk in yang tahu dari media ini' },
  organik: { label: 'Tanpa iklan', judul: 'Tanpa biaya iklan', ukur: 'lead yang masuk dengan kode campaign' },
};
export function jenisCampaign(c) {
  if (/offline|banner|billboard|event|kanvas/i.test(c.platform || '')) return 'offline';
  const t = String(c.tujuan || '').toLowerCase();
  if (t === 'traffic') return 'traffic';
  if (t === 'awareness') return 'awareness';
  if (t === 'engagement') return 'interaksi';
  if (t === 'leads' || t === 'promo') return 'lead';
  if (!c.spend) return 'organik';
  return 'lead';
}

const WILAYAH = { 'West Java': 'Jawa Barat', 'Jakarta': 'DKI Jakarta', 'Central Java': 'Jawa Tengah', 'East Java': 'Jawa Timur', 'Special Region of Yogyakarta': 'DI Yogyakarta',
  'North Sumatra': 'Sumatera Utara', 'South Sumatra': 'Sumatera Selatan', 'West Sumatra': 'Sumatera Barat', 'South Sulawesi': 'Sulawesi Selatan', 'East Kalimantan': 'Kalimantan Timur', 'Riau Islands': 'Kepulauan Riau' };
function namaSegmen(dim, k1, k2) {
  if (dim === 'wilayah') return WILAYAH[k1] || k1;
  if (dim === 'usia_gender') return `${GENDER[k2] || k2} ${k1}`;
  if (dim === 'penempatan') return [PENEMPATAN[k1] || k1, POSISI[k2] ?? k2].filter(Boolean).join(' ');
  return k1;
}

// projects: array project · dari/sampai: YYYY-MM-DD · maks: jumlah campaign yang dikembalikan · iklanPer: jumlah iklan per campaign
export async function analisaCampaign(sql, { projects, dari, sampai, maks = 8, iklanPer = 3 }) {
  await siapkanKolomKreatif(sql);
  const pp = projects;
  // --- performa per iklan: periode laporan + riwayat (maks. 120 hari ke belakang) untuk campaign yang lead-nya masuk setelah iklannya berhenti
  const ambilAds = async (d1, d2) => {
    try {
      return await sql`
        SELECT a.campaign, COALESCE(NULLIF(a.ad_id, ''), a.kreatif, '') AS ad_id, max(a.kreatif) AS nama_iklan, mc.platform, mc.tujuan,
          sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.reach, 0))::bigint AS reach, sum(COALESCE(a.klik, 0))::int AS klik,
          sum(COALESCE(a.hasil, 0))::int AS hasil, sum(COALESCE(a.views3, 0))::int AS views3, sum(COALESCE(a.thruplay, 0))::int AS thruplay,
          sum(COALESCE(a.reaksi, 0))::int AS reaksi, sum(COALESCE(a.komentar, 0))::int AS komentar, sum(COALESCE(a.bagikan, 0))::int AS bagikan, sum(COALESCE(a.simpan, 0))::int AS simpan,
          min(a.tgl) FILTER (WHERE a.spend > 0)::text AS tayang_awal, max(a.tgl) FILTER (WHERE a.spend > 0)::text AS tayang_akhir
        FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
        WHERE a.tgl >= ${d1}::date AND a.tgl <= ${d2}::date
          AND NOT (COALESCE(a.sumber, 'manual') = 'manual'
            AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
        GROUP BY 1, 2, 4, 5`;
    } catch (e) { return []; }
  };
  const mundur = new Date(Date.parse(dari + 'T00:00:00Z') - 120 * 864e5).toISOString().slice(0, 10);
  const [adsPeriode, adsRiwayat] = await Promise.all([ambilAds(dari, sampai), ambilAds(mundur, sampai)]);
  const spendPeriode = {}; adsPeriode.forEach(a => { const k = a.campaign.toLowerCase(); spendPeriode[k] = (spendPeriode[k] || 0) + (Number(a.spend) || 0); });
  // campaign tanpa biaya di periode tapi punya biaya sebelumnya → pakai data riwayatnya (ditandai)
  const riwayat = new Set();
  const ads = [...adsPeriode, ...adsRiwayat.filter(a => { const k = a.campaign.toLowerCase(); if (spendPeriode[k]) return false; if (Number(a.spend) > 0) riwayat.add(k); return true; })];
  // --- materi iklan
  const idIklan = [...new Set(ads.map(a => a.ad_id).filter(Boolean))];
  let materi = [];
  if (idIklan.length) materi = await sql`SELECT ad_id, nama, status, thumb, judul, teks, format, cta, tautan FROM mi_ad_status WHERE ad_id = ANY(${idIklan}::text[])`.catch(() => []);
  const M = Object.fromEntries(materi.map(m => [m.ad_id, m]));
  // --- lead CRM per campaign (lead yang masuk di periode), berkualitas & Booking dari lead tsb
  let leads = [];
  try {
    leads = await sql`SELECT COALESCE(al.nama, l.campaign) AS campaign, l.lead_code, l.status, l.l2_at, l.sumber, l.walkin_info, l.tgl::text AS tgl, u.role AS oleh_role,
        EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Reserved', 'Booking', 'Closing')) AS trx,
        EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Booking', 'Closing') AND t.tgl <= ${sampai}::date
          AND NOT EXISTS (SELECT 1 FROM transactions bx WHERE bx.lead_code = t.lead_code AND COALESCE(bx.unit, '') = COALESCE(t.unit, '') AND bx.jenis = 'Batal' AND bx.tgl > t.tgl)) AS booking
      FROM leads l LEFT JOIN mi_campaign_alias al ON lower(al.alias) = lower(l.campaign) LEFT JOIN users u ON u.username = l.created_by
      WHERE COALESCE(l.campaign, '') <> '' AND l.project = ANY(${pp}::text[]) AND l.tgl >= ${mundur}::date AND l.tgl <= ${sampai}::date`;
  } catch {
    leads = await sql`SELECT l.campaign, l.lead_code, l.status, NULL AS l2_at, l.sumber, '' AS walkin_info, l.tgl::text AS tgl, '' AS oleh_role, false AS trx, false AS booking FROM leads l
      WHERE COALESCE(l.campaign, '') <> '' AND l.project = ANY(${pp}::text[]) AND l.tgl >= ${mundur}::date AND l.tgl <= ${sampai}::date`.catch(() => []);
  }
  let info = [];
  try { info = await sql`SELECT nama, platform, tujuan, project FROM mi_campaigns`; } catch {}
  const I = Object.fromEntries(info.filter(c => pp.includes(c.project)).map(c => [c.nama.toLowerCase(), c]));
  // campaign yang terdaftar milik project lain (mis. lead Bio diberi campaign Permai) bukan campaign project ini → salah tag
  const LAIN = Object.fromEntries(info.filter(c => c.project && !pp.includes(c.project)).map(c => [c.nama.toLowerCase(), c.project]));
  const salahTag = {};
  // --- susun per campaign
  const C = {};
  const cp = nama => { const k = String(nama).toLowerCase(); return C[k] || (C[k] = { nama, platform: I[k]?.platform || '', tujuan: I[k]?.tujuan || '',
    spend: 0, impresi: 0, reach: 0, klik: 0, hasil: 0, views3: 0, thruplay: 0, reaksi: 0, komentar: 0, bagikan: 0, simpan: 0, lead: 0, l2: 0, booking: 0, iklan: [],
    leadTotal: 0, sumberLead: {}, oleh: {}, leadAwal: '', leadAkhir: '', tayangAwal: '', tayangAkhir: '', riwayat: riwayat.has(k) }); };
  const NUM = ['spend', 'impresi', 'reach', 'klik', 'hasil', 'views3', 'thruplay', 'reaksi', 'komentar', 'bagikan', 'simpan'];
  ads.forEach(a => { const c = cp(a.campaign); NUM.forEach(k => { c[k] += Number(a[k]) || 0; });
    if (a.tayang_awal && (!c.tayangAwal || a.tayang_awal < c.tayangAwal)) c.tayangAwal = a.tayang_awal;
    if (a.tayang_akhir && a.tayang_akhir > c.tayangAkhir) c.tayangAkhir = a.tayang_akhir;
    const m = M[a.ad_id] || {};
    c.iklan.push({ ad_id: a.ad_id, meta: /^\d+$/.test(String(a.ad_id || '')), nama: m.nama || a.nama_iklan || 'Iklan', status: m.status || '', thumb: m.thumb || null, judul: m.judul || '', teks: m.teks || '',
      format: FORMAT[m.format] ?? (m.format || ''), cta: String(m.cta || '').replace(/_/g, ' ').toLowerCase(), tautan: m.tautan || '',
      ...Object.fromEntries(NUM.map(k => [k, Number(a[k]) || 0])) }); });
  leads.forEach(l => {
    const kl = String(l.campaign).toLowerCase();
    if (LAIN[kl] && !I[kl]) {
      if (l.tgl >= dari) { const x = salahTag[kl] || (salahTag[kl] = { campaign: l.campaign, milik: LAIN[kl], lead: 0, kode: [] }); x.lead++; if (x.kode.length < 10) x.kode.push(l.lead_code); }
      return;
    }
    const c = cp(l.campaign); c.leadTotal++;
    if (l.tgl < dari) return; // lead sebelum periode hanya untuk total sepanjang campaign
    c.lead++; if (L2.includes(l.status) || l.l2_at || l.trx || /walk/i.test(l.sumber || '')) c.l2++; if (l.booking) c.booking++;
    const sb = /walk/i.test(l.sumber || '') && l.walkin_info ? 'Walk in · ' + l.walkin_info : (l.sumber || 'tanpa sumber'); c.sumberLead[sb] = (c.sumberLead[sb] || 0) + 1;
    const ol = l.oleh_role === 'markom' ? 'Marcom' : 'Sales / lainnya'; c.oleh[ol] = (c.oleh[ol] || 0) + 1;
    if (!c.leadAwal || l.tgl < c.leadAwal) c.leadAwal = l.tgl; if (l.tgl > c.leadAkhir) c.leadAkhir = l.tgl;
  });
  // Campaign Meta yang diganti nama tiap bulan: nama tanpa kata bulan/tahun sama → kemungkinan campaign yang sama
  const BULAN_RE = /\b(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|aug|sep|sept|okt|oct|nov|des|dec)\b|\b20\d\d\b|\b\d{1,2}\/\d{2}\b/gi;
  const inti = n => String(n).toLowerCase().replace(BULAN_RE, ' ').replace(/[^a-z]+/g, ' ').trim();
  Object.values(C).forEach(c => {
    if (c.spend > 0 || !c.lead) return;
    const kembar = Object.values(C).filter(x => x !== c && x.spend > 0 && inti(x.nama) && inti(x.nama) === inti(c.nama)).sort((a, b) => b.spend - a.spend)[0];
    if (kembar) c.kembar = kembar.nama;
  });
  // campaign yang tidak punya lead & biaya di periode (hanya riwayat) tidak ditampilkan
  const semua = Object.values(C).filter(c => (c.spend > 0 && !c.riwayat) || c.lead > 0);
  // --- rata-rata periode (pembanding)
  const periodeSaja = semua.filter(c => !c.riwayat);
  const tot = k => periodeSaja.reduce((a, c) => a + c[k], 0);
  const berbayar = periodeSaja.filter(c => c.spend > 0);
  const rata = {
    ctr: tot('impresi') ? tot('klik') / tot('impresi') : 0,
    cpl: (() => { const x = berbayar.filter(c => c.lead); const s = x.reduce((a, c) => a + c.spend, 0), l = x.reduce((a, c) => a + c.lead, 0); return l ? s / l : 0; })(),
    hook: tot('impresi') && tot('views3') ? tot('views3') / tot('impresi') : 0,
    er: tot('reach') ? (tot('reaksi') + tot('komentar') + tot('bagikan') + tot('simpan')) / tot('reach') : 0,
    kualitas: tot('lead') ? tot('l2') / tot('lead') : 0,
    // pembanding campaign traffic: biaya per klik rata-rata sesama campaign traffic
    cpc: (() => { const x = berbayar.filter(c => jenisCampaign(c) === 'traffic' && c.klik); const s = x.reduce((a, c) => a + c.spend, 0), k = x.reduce((a, c) => a + c.klik, 0); return k ? s / k : 0; })(),
  };
  // --- segmen terbaik & targeting
  const nama = semua.map(c => c.nama);
  let seg = [], tg = [];
  if (nama.length) {
    const namaR = semua.filter(c => c.riwayat).map(c => c.nama), namaP = nama.filter(n => !namaR.includes(n));
    const segQ = (daftar, d1) => daftar.length ? sql`SELECT campaign, dim, k1, k2, sum(hasil)::int AS hasil, sum(klik)::int AS klik, sum(spend)::numeric AS spend FROM mi_ads_breakdown
      WHERE campaign = ANY(${daftar}::text[]) AND tgl >= ${d1}::date AND tgl <= ${sampai}::date GROUP BY 1, 2, 3, 4`.catch(() => []) : [];
    seg = [...await segQ(namaP, dari), ...await segQ(namaR, mundur)];
    tg = await sql`SELECT campaign, usia_min, usia_max, gender, lokasi, minat, advantage FROM mi_adset_targeting WHERE campaign = ANY(${nama}::text[]) AND COALESCE(status, '') <> 'DELETED'`.catch(() => []);
  }
  for (const c of semua) {
    c.ctr = c.impresi ? c.klik / c.impresi : 0;
    c.cpl = c.riwayat ? (c.leadTotal && c.spend ? c.spend / c.leadTotal : 0) : (c.lead && c.spend ? c.spend / c.lead : 0);
    c.sumberTop = Object.entries(c.sumberLead).sort((a, b) => b[1] - a[1]).slice(0, 3);
    c.hook = c.impresi && c.views3 ? c.views3 / c.impresi : 0;
    c.interaksi = c.reaksi + c.komentar + c.bagikan + c.simpan;
    c.jenis = jenisCampaign(c); c.peran = PERAN[c.jenis];
    c.cpc = c.klik && c.spend ? c.spend / c.klik : 0;
    c.cpm = c.impresi && c.spend ? c.spend / c.impresi * 1000 : 0;
    c.keProfil = c.iklan.some(a => /instagram profile/i.test(a.cta || '')) || /visit|profile/i.test(c.nama);
    c.er = c.reach ? c.interaksi / c.reach : 0;
    c.iklan.sort((a, b) => jenisCampaign(c) === 'lead' ? (b.hasil - a.hasil || b.klik - a.klik || b.spend - a.spend) : (b.klik - a.klik || b.spend - a.spend));
    c.iklanTotal = c.iklan.length;
    c.iklan = c.iklan.slice(0, iklanPer);
    // segmen yang paling menghasilkan (hasil Meta; bila 0, pakai klik)
    c.segmen = ['usia_gender', 'wilayah', 'penempatan'].map(dim => {
      const r = seg.filter(x => x.campaign === c.nama && x.dim === dim);
      const ukur = r.some(x => x.hasil) ? 'hasil' : 'klik', total = r.reduce((a, x) => a + (x[ukur] || 0), 0);
      const top = [...r].sort((a, b) => (b[ukur] || 0) - (a[ukur] || 0))[0];
      return top && total ? { dim, nama: namaSegmen(dim, top.k1, top.k2), porsi: top[ukur] / total, ukur } : null;
    }).filter(Boolean);
    const t = tg.filter(x => x.campaign === c.nama);
    c.targeting = t.length ? [...new Set(t.map(x => [x.usia_min && x.usia_max ? `usia ${x.usia_min}–${x.usia_max}` : '', x.gender ? String(x.gender).toLowerCase() : '', x.lokasi || '', x.minat ? 'minat: ' + String(x.minat).slice(0, 80) : '', x.advantage ? 'Advantage+' : ''].filter(Boolean).join(' · ')))].slice(0, 2).join(' / ') : '';
    c.analisa = susunAnalisa(c, rata);
  }
  const urut = semua.sort((a, b) => b.lead - a.lead || b.spend - a.spend).slice(0, maks);
  return { rata, campaign: urut, salahTag: Object.values(salahTag), total: { campaign: semua.length, spend: tot('spend'), lead: tot('lead'), hasil: tot('hasil') } };
}

// ---------- analisa naratif (dari angka) ----------
function bandingkan(nilai, acuan, lebihBaikJikaTinggi = true) {
  if (!acuan || !nilai) return '';
  const d = (nilai - acuan) / acuan;
  if (Math.abs(d) < 0.1) return 'setara rata-rata';
  const baik = lebihBaikJikaTinggi ? d > 0 : d < 0;
  return `${Math.abs(Math.round(d * 100))}% ${lebihBaikJikaTinggi ? (d > 0 ? 'di atas' : 'di bawah') : (d < 0 ? 'lebih murah dari' : 'lebih mahal dari')} rata-rata${baik ? '' : ''}`;
}
const tglPendek = t => t ? `${Number(t.slice(8, 10))} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(t.slice(5, 7)) - 1]}` : '';
export function susunAnalisa(c, rata) {
  const out = [], tj = TUJUAN[c.tujuan] || '';
  const best = c.iklan[0];
  const sumber = (c.sumberTop || []).map(([k, n]) => `${k} ${n}`).join(', ');
  // 1. hasil utama
  if (c.riwayat) {
    // iklan sudah berhenti sebelum periode, lead masih masuk dengan kode campaign ini
    out.push(`Iklan campaign ini tayang ${tglPendek(c.tayangAwal)}–${tglPendek(c.tayangAkhir)} (biaya ${rp(c.spend)}, ${c.iklanTotal} iklan) lalu berhenti; di periode ini tidak ada biaya, tetapi ${c.lead} lead masih masuk dengan kode campaign ini${sumber ? ` (sumber: ${sumber})` : ''}.`);
    if (c.leadTotal && c.spend) out.push(`Sepanjang campaign: ${c.leadTotal} lead → biaya ${rp(c.spend / c.leadTotal)} per lead.`);
    if (!c.hasil && c.lead >= 5) out.push(`Meta tidak mencatat hasil (chat/form) dari iklan ini, sementara CRM mencatat ${c.leadTotal} lead — kemungkinan lead dari iklan lain atau organik diberi kode campaign ini. Cek pemberian kode campaign di Form Input${c.oleh?.Marcom ? ` (${c.oleh.Marcom} lead diinput Marcom)` : ''}.`);
  } else if (c.lead > 0 && c.spend > 0 && c.jenis === 'lead') {
    out.push(`Tujuan: LEAD — ${ang(c.lead)} lead CRM dengan biaya ${rp(c.cpl)} per lead, ${bandingkan(c.cpl, rata.cpl, false) || 'pembanding belum cukup'} (${rp(rata.cpl)}).`);
  } else if (c.lead > 0 && /offline|banner|billboard|event|kanvas/i.test(c.platform || '')) {
    out.push(`Campaign media offline (banner / billboard / event): ${c.lead} lead masuk ${tglPendek(c.leadAwal)}–${tglPendek(c.leadAkhir)}${sumber ? ` — sumber: ${sumber}` : ''}.`);
    out.push(`Tidak ada data iklan digital (view/suka/share) untuk media offline; biayanya dicatat lewat Biaya Berulang di Analisa Marcom dan dinilai dari lead walk in yang tahu dari media ini.`);
  } else if (c.lead > 0 && c.kembar) {
    out.push(`${c.lead} lead masuk dengan kode "${c.nama}", tetapi campaign dengan nama ini tidak punya biaya iklan — iklannya kemungkinan campaign Meta yang sama yang sudah diganti nama menjadi "${c.kembar}".`);
    out.push(`Gabungkan "${c.nama}" ke "${c.kembar}" di Analisa Marcom (tombol Gabungkan) supaya lead, biaya, dan hasil iklannya tersambung dan biaya per lead terhitung benar.`);
  } else if (c.lead > 0) {
    out.push(`${c.lead} lead masuk ${tglPendek(c.leadAwal)}–${tglPendek(c.leadAkhir)} tanpa biaya iklan Meta/Google tercatat dalam 4 bulan terakhir${sumber ? ` — sumber: ${sumber}` : ''}.`);
    out.push(`Artinya lead ini dari konten organik, tautan/kode yang disebar sales, atau iklan yang namanya berbeda di Ads Manager — samakan nama campaign agar biaya & hasilnya tersambung.`);
  } else if (c.spend > 0 && c.jenis === 'traffic') {
    const ke = c.keProfil ? 'profil Instagram' : 'website / halaman tujuan';
    out.push(`Tujuan: TRAFFIC — mendatangkan orang ke ${ke}, bukan mengumpulkan lead. Ukurannya klik & biaya per klik, bukan biaya per lead.`);
    out.push(`Hasil: ${ang(c.klik)} klik dari ${ang(c.reach)} orang terjangkau, ${rpK(c.cpc)} per klik${rata.cpc && rata.cpc !== c.cpc ? ` (${bandingkan(c.cpc, rata.cpc, false)} campaign traffic ${rpK(rata.cpc)})` : ''}.`);
    out.push(`Peran ke lead tidak langsung: pengunjung ${c.keProfil ? 'profil' : 'website'} bisa follow lalu DM (masuk sebagai lead Instagram/organik) dan menjadi audiens retargeting untuk campaign lead.${c.leadTotal ? ` ${c.lead ? `Periode ini tetap ada ${c.lead} lead CRM bertanda campaign ini (bonus, bukan target).` : 'Sepanjang campaign tercatat ' + c.leadTotal + ' lead CRM bertanda campaign ini.'}` : ''}`);
  } else if (c.spend > 0 && c.jenis === 'awareness') {
    out.push(`Tujuan: AWARENESS — membuat project dikenal luas, bukan mengumpulkan lead. Ukurannya jangkauan, view & biaya per 1.000 tayangan.`);
    out.push(`Hasil: jangkauan ${ang(c.reach)} orang${c.views3 ? `, ${ang(c.views3)} view ≥ 3 detik` : ''}, biaya per 1.000 tayangan ${rpK(c.cpm)}.`);
  } else if (c.spend > 0 && c.jenis === 'interaksi') {
    out.push(`Tujuan: INTERAKSI — memancing suka, komentar & share, bukan mengumpulkan lead. Biaya per interaksi ${rpK(c.interaksi ? c.spend / c.interaksi : 0)}.`);
  } else if (c.spend > 0) {
    out.push(`Tujuan: LEAD — tetapi belum menghasilkan lead CRM dari biaya ${rp(c.spend)}; materi, targeting, atau pemberian kode campaign di lead perlu dicek.`);
  }
  // 2. daya tarik klik
  if (c.ctr && c.spend && !c.riwayat && c.jenis !== 'traffic') out.push(`CTR ${pct1(c.klik, c.impresi)} (${bandingkan(c.ctr, rata.ctr) || 'tanpa pembanding'}): ${c.ctr >= rata.ctr ? 'materi cukup kuat membuat orang berhenti dan mengklik' : 'klik masih rendah — daya tarik materi/hook perlu diperkuat'}.`);
  // 3. materi terbaik
  if (best && c.iklanTotal > 1 && (best.hasil || best.klik)) out.push(`Materi terbaik: "${best.nama}" — ${best.hasil && c.jenis === 'lead' ? ang(best.hasil) + ' hasil (chat/form)' : ang(best.klik) + ' klik'}${best.spend ? ' dari ' + rp(best.spend) : ''}${best.format ? ' · ' + best.format : ''}.`);
  // 4. siapa yang merespon
  if (c.segmen.length) out.push(`Paling menghasilkan: ${c.segmen.map(s => `${s.nama} (${Math.round(s.porsi * 100)}% ${s.ukur})`).join(', ')}.`);
  // 5. video
  if (c.views3) {
    const hook = c.views3 / Math.max(1, c.impresi), hold = c.thruplay / Math.max(1, c.views3);
    out.push(`Video: ${pct1(c.views3, c.impresi)} penonton bertahan ≥ 3 detik${rata.hook ? ' (' + bandingkan(hook, rata.hook) + ')' : ''}, ${ang(c.thruplay)} ThruPlay (${Math.round(hold * 100)}%) — ${hook >= 0.25 ? 'pembuka video berhasil menahan perhatian' : 'pembuka video perlu lebih cepat menampilkan unit/promo'}.`);
  }
  // 6. interaksi
  if (c.interaksi) {
    const cat = [c.komentar >= 5 ? 'banyak pertanyaan di komentar, balas cepat & arahkan ke WA' : '', c.bagikan + c.simpan >= 10 ? 'materi dianggap berguna (dibagikan/disimpan)' : ''].filter(Boolean).join('; ');
    out.push(`Interaksi ${ang(c.reaksi)} suka · ${ang(c.komentar)} komentar · ${ang(c.bagikan)} share · ${ang(c.simpan)} simpan (${c.reach && c.interaksi / c.reach < 0.001 ? '< 0,1%' : pct1(c.interaksi, c.reach)} dari jangkauan)${cat ? ' — ' + cat : ''}.`);
  }
  // 7. kualitas lead
  if (c.lead) out.push(`${c.l2} dari ${c.lead} lead berkualitas (${Math.round(c.l2 / c.lead * 100)}%${rata.kualitas ? ', rata-rata ' + Math.round(rata.kualitas * 100) + '%' : ''})${c.booking ? ` dan ${c.booking} sudah Booking` : ''}.`);
  // 8. selisih Meta vs CRM
  if (!c.riwayat && c.hasil && c.hasil > c.lead * 1.3 + 1) out.push(`Meta mencatat ${ang(c.hasil)} hasil (chat/form), CRM baru ${c.lead} lead bertanda campaign ini — sebagian lead kemungkinan belum diberi kode campaign saat diinput.`);
  return out.slice(0, 7);
}
