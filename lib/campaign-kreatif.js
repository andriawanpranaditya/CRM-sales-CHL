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

function namaSegmen(dim, k1, k2) {
  if (dim === 'usia_gender') return `${GENDER[k2] || k2} ${k1}`;
  if (dim === 'penempatan') return [PENEMPATAN[k1] || k1, POSISI[k2] ?? k2].filter(Boolean).join(' ');
  return k1;
}

// projects: array project · dari/sampai: YYYY-MM-DD · maks: jumlah campaign yang dikembalikan · iklanPer: jumlah iklan per campaign
export async function analisaCampaign(sql, { projects, dari, sampai, maks = 8, iklanPer = 3 }) {
  await siapkanKolomKreatif(sql);
  const pp = projects;
  // --- performa per iklan pada periode
  let ads = [];
  try {
    ads = await sql`
      SELECT a.campaign, COALESCE(NULLIF(a.ad_id, ''), a.kreatif, '') AS ad_id, max(a.kreatif) AS nama_iklan, mc.platform, mc.tujuan,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.reach, 0))::bigint AS reach, sum(COALESCE(a.klik, 0))::int AS klik,
        sum(COALESCE(a.hasil, 0))::int AS hasil, sum(COALESCE(a.views3, 0))::int AS views3, sum(COALESCE(a.thruplay, 0))::int AS thruplay,
        sum(COALESCE(a.reaksi, 0))::int AS reaksi, sum(COALESCE(a.komentar, 0))::int AS komentar, sum(COALESCE(a.bagikan, 0))::int AS bagikan, sum(COALESCE(a.simpan, 0))::int AS simpan
      FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ANY(${pp}::text[])
      WHERE a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date
        AND NOT (COALESCE(a.sumber, 'manual') = 'manual'
          AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
      GROUP BY 1, 2, 4, 5`;
  } catch (e) { ads = []; }
  // --- materi iklan
  const idIklan = [...new Set(ads.map(a => a.ad_id).filter(Boolean))];
  let materi = [];
  if (idIklan.length) materi = await sql`SELECT ad_id, nama, status, thumb, judul, teks, format, cta, tautan FROM mi_ad_status WHERE ad_id = ANY(${idIklan}::text[])`.catch(() => []);
  const M = Object.fromEntries(materi.map(m => [m.ad_id, m]));
  // --- lead CRM per campaign (lead yang masuk di periode), berkualitas & Booking dari lead tsb
  let leads = [];
  try {
    leads = await sql`SELECT COALESCE(al.nama, l.campaign) AS campaign, l.lead_code, l.status, l.l2_at, l.sumber,
        EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Reserved', 'Booking', 'Closing')) AS trx,
        EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Booking', 'Closing') AND t.tgl <= ${sampai}::date
          AND NOT EXISTS (SELECT 1 FROM transactions bx WHERE bx.lead_code = t.lead_code AND COALESCE(bx.unit, '') = COALESCE(t.unit, '') AND bx.jenis = 'Batal' AND bx.tgl > t.tgl)) AS booking
      FROM leads l LEFT JOIN mi_campaign_alias al ON lower(al.alias) = lower(l.campaign)
      WHERE COALESCE(l.campaign, '') <> '' AND l.project = ANY(${pp}::text[]) AND l.tgl >= ${dari}::date AND l.tgl <= ${sampai}::date`;
  } catch {
    leads = await sql`SELECT l.campaign, l.lead_code, l.status, NULL AS l2_at, l.sumber, false AS trx, false AS booking FROM leads l
      WHERE COALESCE(l.campaign, '') <> '' AND l.project = ANY(${pp}::text[]) AND l.tgl >= ${dari}::date AND l.tgl <= ${sampai}::date`.catch(() => []);
  }
  let info = [];
  try { info = await sql`SELECT nama, platform, tujuan FROM mi_campaigns WHERE project = ANY(${pp}::text[])`; } catch {}
  const I = Object.fromEntries(info.map(c => [c.nama.toLowerCase(), c]));
  // --- susun per campaign
  const C = {};
  const cp = nama => { const k = String(nama).toLowerCase(); return C[k] || (C[k] = { nama, platform: I[k]?.platform || '', tujuan: I[k]?.tujuan || '',
    spend: 0, impresi: 0, reach: 0, klik: 0, hasil: 0, views3: 0, thruplay: 0, reaksi: 0, komentar: 0, bagikan: 0, simpan: 0, lead: 0, l2: 0, booking: 0, iklan: [] }); };
  const NUM = ['spend', 'impresi', 'reach', 'klik', 'hasil', 'views3', 'thruplay', 'reaksi', 'komentar', 'bagikan', 'simpan'];
  ads.forEach(a => { const c = cp(a.campaign); NUM.forEach(k => { c[k] += Number(a[k]) || 0; });
    const m = M[a.ad_id] || {};
    c.iklan.push({ ad_id: a.ad_id, meta: /^\d+$/.test(String(a.ad_id || '')), nama: m.nama || a.nama_iklan || 'Iklan', status: m.status || '', thumb: m.thumb || null, judul: m.judul || '', teks: m.teks || '',
      format: FORMAT[m.format] ?? (m.format || ''), cta: String(m.cta || '').replace(/_/g, ' ').toLowerCase(), tautan: m.tautan || '',
      ...Object.fromEntries(NUM.map(k => [k, Number(a[k]) || 0])) }); });
  leads.forEach(l => { const c = cp(l.campaign); c.lead++; if (L2.includes(l.status) || l.l2_at || l.trx || /walk/i.test(l.sumber || '')) c.l2++; if (l.booking) c.booking++; });
  const semua = Object.values(C).filter(c => c.spend > 0 || c.lead > 0);
  // --- rata-rata periode (pembanding)
  const tot = k => semua.reduce((a, c) => a + c[k], 0);
  const berbayar = semua.filter(c => c.spend > 0);
  const rata = {
    ctr: tot('impresi') ? tot('klik') / tot('impresi') : 0,
    cpl: (() => { const x = berbayar.filter(c => c.lead); const s = x.reduce((a, c) => a + c.spend, 0), l = x.reduce((a, c) => a + c.lead, 0); return l ? s / l : 0; })(),
    hook: tot('impresi') && tot('views3') ? tot('views3') / tot('impresi') : 0,
    er: tot('reach') ? (tot('reaksi') + tot('komentar') + tot('bagikan') + tot('simpan')) / tot('reach') : 0,
    kualitas: tot('lead') ? tot('l2') / tot('lead') : 0,
  };
  // --- segmen terbaik & targeting
  const nama = semua.map(c => c.nama);
  let seg = [], tg = [];
  if (nama.length) {
    seg = await sql`SELECT campaign, dim, k1, k2, sum(hasil)::int AS hasil, sum(klik)::int AS klik, sum(spend)::numeric AS spend FROM mi_ads_breakdown
      WHERE campaign = ANY(${nama}::text[]) AND tgl >= ${dari}::date AND tgl <= ${sampai}::date GROUP BY 1, 2, 3, 4`.catch(() => []);
    tg = await sql`SELECT campaign, usia_min, usia_max, gender, lokasi, minat, advantage FROM mi_adset_targeting WHERE campaign = ANY(${nama}::text[]) AND COALESCE(status, '') <> 'DELETED'`.catch(() => []);
  }
  for (const c of semua) {
    c.ctr = c.impresi ? c.klik / c.impresi : 0;
    c.cpl = c.lead && c.spend ? c.spend / c.lead : 0;
    c.hook = c.impresi && c.views3 ? c.views3 / c.impresi : 0;
    c.interaksi = c.reaksi + c.komentar + c.bagikan + c.simpan;
    c.er = c.reach ? c.interaksi / c.reach : 0;
    c.iklan.sort((a, b) => b.hasil - a.hasil || b.klik - a.klik || b.spend - a.spend);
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
  return { rata, campaign: urut, total: { campaign: semua.length, spend: tot('spend'), lead: tot('lead'), hasil: tot('hasil') } };
}

// ---------- analisa naratif (dari angka) ----------
function bandingkan(nilai, acuan, lebihBaikJikaTinggi = true) {
  if (!acuan || !nilai) return '';
  const d = (nilai - acuan) / acuan;
  if (Math.abs(d) < 0.1) return 'setara rata-rata';
  const baik = lebihBaikJikaTinggi ? d > 0 : d < 0;
  return `${Math.abs(Math.round(d * 100))}% ${lebihBaikJikaTinggi ? (d > 0 ? 'di atas' : 'di bawah') : (d < 0 ? 'lebih murah dari' : 'lebih mahal dari')} rata-rata${baik ? '' : ''}`;
}
export function susunAnalisa(c, rata) {
  const out = [], tj = TUJUAN[c.tujuan] || '';
  const best = c.iklan[0];
  // 1. hasil utama
  if (c.lead > 0 && c.spend > 0) {
    out.push(`Menghasilkan ${c.lead} lead CRM dengan biaya ${rp(c.cpl)} per lead — ${bandingkan(c.cpl, rata.cpl, false) || 'pembanding belum cukup'} (${rp(rata.cpl)}).`);
  } else if (c.lead > 0) {
    out.push(`Menghasilkan ${c.lead} lead tanpa biaya iklan tercatat — lead datang dari tautan/kode campaign (organik, sales, atau dibiayai di luar Meta).`);
  } else if (c.spend > 0) {
    if (tj && c.tujuan !== 'leads') out.push(`Tujuan campaign ${tj}, bukan mencari lead — dinilai dari jangkauan ${ang(c.reach)} orang dan biaya per 1.000 tayangan ${rp(c.impresi ? c.spend / c.impresi * 1000 : 0)}.`);
    else out.push(`Belum menghasilkan lead CRM dari biaya ${rp(c.spend)} — materi atau targeting perlu dievaluasi.`);
  }
  // 2. daya tarik klik
  if (c.ctr && c.spend) out.push(`CTR ${pct1(c.klik, c.impresi)} (${bandingkan(c.ctr, rata.ctr) || 'tanpa pembanding'}): ${c.ctr >= rata.ctr ? 'materi cukup kuat membuat orang berhenti dan mengklik' : 'klik masih rendah — daya tarik materi/hook perlu diperkuat'}.`);
  // 3. materi terbaik
  if (best && c.iklanTotal > 1 && (best.hasil || best.klik)) out.push(`Materi terbaik: "${best.nama}" — ${best.hasil ? ang(best.hasil) + ' hasil' : ang(best.klik) + ' klik'}${best.spend ? ' dari ' + rp(best.spend) : ''}${best.format ? ' · ' + best.format : ''}.`);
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
    out.push(`Interaksi ${ang(c.reaksi)} suka · ${ang(c.komentar)} komentar · ${ang(c.bagikan)} share · ${ang(c.simpan)} simpan (${pct1(c.interaksi, c.reach)} dari jangkauan)${cat ? ' — ' + cat : ''}.`);
  }
  // 7. kualitas lead
  if (c.lead) out.push(`${c.l2} dari ${c.lead} lead berkualitas (${Math.round(c.l2 / c.lead * 100)}%${rata.kualitas ? ', rata-rata ' + Math.round(rata.kualitas * 100) + '%' : ''})${c.booking ? ` dan ${c.booking} sudah Booking` : ''}.`);
  // 8. selisih Meta vs CRM
  if (c.hasil && c.hasil > c.lead * 1.3 + 1) out.push(`Meta mencatat ${ang(c.hasil)} hasil (chat/form), CRM baru ${c.lead} lead bertanda campaign ini — sebagian lead kemungkinan belum diberi kode campaign saat diinput.`);
  return out.slice(0, 7);
}
