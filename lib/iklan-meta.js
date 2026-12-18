// ===== Pasang iklan Meta dari CRM: materi (gambar / video / carousel) → preview → tayang =====
// Pengaturan yang rumit (Halaman FB, akun Instagram, tombol WhatsApp, pesan sambutan, tujuan, optimasi) TIDAK diisi manual:
// semuanya disalin dari "iklan contoh" — iklan yang sudah jalan di akun yang sama. Yang berganti hanya materi & teks,
// dan (untuk campaign baru) nama, anggaran harian, usia, dan gender.
import { mGet, mPost, faktorUang } from '@/lib/digital';

const GV = () => process.env.META_API_VERSION || 'v23.0';
export const UKURAN_POTONG = 2621440;          // 2,5 MB per potongan unggahan video dari browser (batas kiriman Vercel 4,5 MB)
export const MAKS_VIDEO = 100 * 1024 * 1024;   // 100 MB
const idAkun = v => String(v || '').replace(/^act_/, '').replace(/[^0-9]/g, '');
const salin = o => JSON.parse(JSON.stringify(o || {}));

// ---------- penyimpanan sementara potongan video (dihapus setelah terkirim ke Meta) ----------
let tabelSiap = false;
export async function siapkanVideo(sql) {
  if (tabelSiap) return;
  await sql`CREATE TABLE IF NOT EXISTS dm_video_potong (kunci text NOT NULL, urut int NOT NULL, data text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (kunci, urut))`;
  await sql`CREATE TABLE IF NOT EXISTS dm_video_sesi (kunci text PRIMARY KEY, akun text, ukuran bigint, video_id text, sesi text, mulai bigint, akhir bigint, selesai boolean DEFAULT false, created_at timestamptz NOT NULL DEFAULT now())`;
  tabelSiap = true;
  try { await sql`DELETE FROM dm_video_potong WHERE created_at < now() - interval '1 day'`; await sql`DELETE FROM dm_video_sesi WHERE created_at < now() - interval '2 days'`; } catch {}
}
export async function simpanPotongan(sql, kunci, urut, data) {
  await siapkanVideo(sql);
  await sql`INSERT INTO dm_video_potong (kunci, urut, data) VALUES (${kunci}, ${urut}, ${data}) ON CONFLICT (kunci, urut) DO UPDATE SET data = EXCLUDED.data`;
}
async function ambilRentang(sql, kunci, mulai, akhir) {
  const a = Math.floor(mulai / UKURAN_POTONG), z = Math.floor((akhir - 1) / UKURAN_POTONG);
  // Diambil satu per satu (batas ukuran jawaban database per kueri)
  const bagian = [];
  for (let u = a; u <= z; u++) {
    const r = await sql`SELECT data FROM dm_video_potong WHERE kunci = ${kunci} AND urut = ${u}`;
    if (!r.length) throw new Error('Potongan video belum lengkap terunggah — ulangi unggah video');
    bagian.push(Buffer.from(r[0].data, 'base64'));
  }
  const buf = Buffer.concat(bagian);
  return buf.subarray(mulai - a * UKURAN_POTONG, akhir - a * UKURAN_POTONG);
}
async function postBerkas(path, fields, namaBerkas, isi, token) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, String(v));
  fd.set('access_token', token);
  if (isi) fd.set(namaBerkas, new Blob([isi]), 'potongan.bin');
  const r = await fetch(`https://graph.facebook.com/${GV()}/${path}`, { method: 'POST', body: fd, signal: AbortSignal.timeout(50000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error?.error_user_msg || j.error?.message || 'Meta menolak unggahan video (HTTP ' + r.status + ')');
  return j;
}
// Kirim video dari penyimpanan sementara ke Meta (unggah bertahap). Bisa dipanggil berulang bila waktu habis — melanjutkan dari posisi terakhir.
export async function kirimVideo(sql, token, { akun, kunci, ukuran, judul }) {
  await siapkanVideo(sql);
  const t0 = Date.now();
  let s = (await sql`SELECT * FROM dm_video_sesi WHERE kunci = ${kunci}`)[0];
  if (s?.selesai) return { video_id: s.video_id, selesai: true };
  if (!s) {
    if (!(ukuran > 0) || ukuran > MAKS_VIDEO) throw new Error('Ukuran video maksimal 100 MB');
    const j = await postBerkas(`act_${idAkun(akun)}/advideos`, { upload_phase: 'start', file_size: ukuran }, null, null, token);
    await sql`INSERT INTO dm_video_sesi (kunci, akun, ukuran, video_id, sesi, mulai, akhir) VALUES (${kunci}, ${idAkun(akun)}, ${ukuran}, ${j.video_id}, ${j.upload_session_id}, ${Number(j.start_offset)}, ${Number(j.end_offset)})`;
    s = (await sql`SELECT * FROM dm_video_sesi WHERE kunci = ${kunci}`)[0];
  }
  let mulai = Number(s.mulai), akhir = Number(s.akhir);
  while (mulai < akhir) {
    if (Date.now() - t0 > 40000) return { lanjut: true, persen: Math.round(mulai / Number(s.ukuran) * 100) };
    const potong = await ambilRentang(sql, kunci, mulai, akhir);
    const j = await postBerkas(`act_${s.akun}/advideos`, { upload_phase: 'transfer', upload_session_id: s.sesi, start_offset: mulai }, 'video_file_chunk', potong, token);
    mulai = Number(j.start_offset); akhir = Number(j.end_offset);
    await sql`UPDATE dm_video_sesi SET mulai = ${mulai}, akhir = ${akhir} WHERE kunci = ${kunci}`;
  }
  await postBerkas(`act_${s.akun}/advideos`, { upload_phase: 'finish', upload_session_id: s.sesi, title: String(judul || 'Video CRM').slice(0, 100) }, null, null, token);
  await sql`UPDATE dm_video_sesi SET selesai = true WHERE kunci = ${kunci}`;
  await sql`DELETE FROM dm_video_potong WHERE kunci = ${kunci}`;
  return { video_id: s.video_id, selesai: true };
}
export async function statusVideo(videoId) {
  const v = await mGet(videoId, { fields: 'status' });
  const st = v.status?.video_status || '';
  return { siap: st === 'ready', status: st, persen: v.status?.processing_progress ?? null, galat: st === 'error' ? 'Meta gagal memproses video ini — coba format MP4 (H.264)' : '' };
}

// Video dari postingan Instagram harus disalin dulu ke pustaka video akun iklan (syarat Meta: "Instagram video must be uploaded to Facebook").
// Meta yang menyalin langsung dari Instagram (tanpa upload dari CRM). Hasilnya disimpan supaya tidak disalin berulang.
export async function videoDariIG(sql, akun, mediaId) {
  const media = String(mediaId || '').replace(/[^0-9]/g, ''), kunci = `${akun}:${media}`;
  if (!media) throw new Error('Postingan Instagram belum dipilih');
  const [r] = await sql`SELECT items FROM settings WHERE key = 'dm_video_ig'`.catch(() => []);
  const peta = r?.items || {};
  if (peta[kunci]) return peta[kunci];
  const v = await mPost(`act_${akun}/advideos`, { source_instagram_media_id: media, name: `IG ${media}` });
  if (!v?.id) throw new Error('Meta tidak mengembalikan ID video');
  peta[kunci] = v.id;
  await sql`INSERT INTO settings (key, items) VALUES ('dm_video_ig', ${JSON.stringify(peta)}) ON CONFLICT (key) DO UPDATE SET items = ${JSON.stringify(peta)}`;
  return v.id;
}

// ---------- iklan contoh ----------
export const FIELD_KREATIF = 'id,object_type,object_story_spec,asset_feed_spec,object_story_id,effective_object_story_id,source_instagram_media_id,actor_id,instagram_user_id,call_to_action_type,url_tags';
// Tiga bentuk iklan contoh yang dikenali:
//  · object_story_spec lengkap (link_data / video_data)  → disalin, materi & teks diganti
//  · asset_feed_spec (Advantage+ creative / kreatif dinamis) → aset gambar/video & teks diganti, aturan lain disalin
//  · dari postingan yang sudah ada (tanpa spec) → disusun dari Halaman, akun Instagram & tujuan WhatsApp ad set-nya
export async function ambilContoh(adId) {
  const ad = await mGet(adId, { fields: `id,name,account_id,adset_id,campaign_id,creative{${FIELD_KREATIF}},adset{destination_type,promoted_object,is_dynamic_creative}` });
  const k = ad.creative || {}, oss = k.object_story_spec || {};
  const halaman = oss.page_id || k.actor_id || String(k.effective_object_story_id || k.object_story_id || '').split('_')[0] || '';
  const ig = oss.instagram_user_id || oss.instagram_actor_id || k.instagram_user_id || '';
  if (k.asset_feed_spec) return { ad, akun: idAkun(ad.account_id), bentuk: 'afs', afs: k.asset_feed_spec, spec: { page_id: halaman, ...(ig ? { instagram_user_id: ig } : {}) } };
  if (oss.link_data || oss.video_data) return { ad, akun: idAkun(ad.account_id), bentuk: 'oss', spec: oss };
  const tujuan = ad.adset?.destination_type || '';
  if (halaman && /WHATSAPP/i.test(tujuan)) {
    const cta = { type: 'WHATSAPP_MESSAGE', value: { app_destination: 'WHATSAPP', link: 'https://api.whatsapp.com/send' } };
    return { ad, akun: idAkun(ad.account_id), bentuk: 'post', spec: { page_id: halaman, ...(ig ? { instagram_user_id: ig } : {}), link_data: { link: 'https://api.whatsapp.com/send', call_to_action: cta } } };
  }
  throw new Error(`Iklan contoh "${ad.name}" dibuat dari postingan yang sudah ada dan tujuannya bukan WhatsApp (${tujuan || 'tidak terbaca'}) — pilih ad set lain sebagai contoh.`);
}
// Advantage+ creative: ganti aset materi & teks, buang aturan penempatan yang merujuk ke aset lama
function susunAfs(afs0, materi, teks) {
  const afs = salin(afs0), caption = String(teks.caption || '').trim(), judul = String(teks.judul || '').trim(), desk = String(teks.deskripsi || '').trim();
  if (!caption) throw new Error('Caption belum diisi');
  delete afs.asset_customization_rules; delete afs.optimization_type;
  afs.bodies = [{ text: caption }];
  if (judul) afs.titles = [{ text: judul.slice(0, 80) }]; else if (afs.titles) afs.titles = afs.titles.slice(0, 1).map(t => ({ text: t.text }));
  if (desk) afs.descriptions = [{ text: desk.slice(0, 200) }]; else if (afs.descriptions) afs.descriptions = afs.descriptions.slice(0, 1).map(t => ({ text: t.text }));
  ['link_urls', 'call_to_action_types'].forEach(f => { if (Array.isArray(afs[f])) afs[f] = afs[f].slice(0, 1).map(x => { const y = salin(x); delete y.adlabels; return y; }); });
  if (materi.jenis === 'video') {
    if (!materi.video_id || !materi.sampul) throw new Error('Video belum selesai diunggah');
    afs.videos = [{ video_id: materi.video_id, thumbnail_hash: materi.sampul }]; delete afs.images; afs.ad_formats = ['SINGLE_VIDEO'];
  } else if (materi.jenis === 'carousel') {
    const h = (materi.gambar || []).filter(Boolean); if (h.length < 2 || h.length > 10) throw new Error('Carousel butuh 2–10 gambar');
    afs.images = h.map(hash => ({ hash })); delete afs.videos; afs.ad_formats = ['CAROUSEL'];
  } else {
    const hash = (materi.gambar || [])[0]; if (!hash) throw new Error('Gambar belum diunggah');
    afs.images = [{ hash }]; delete afs.videos; afs.ad_formats = ['SINGLE_IMAGE'];
  }
  return afs;
}
// Kreatif lengkap untuk dikirim ke Meta (dipakai preview & tayang)
export function susunKreatif(contoh, materi, teks) {
  if (materi.jenis === 'ig_post') return susunDariPostingan(contoh, materi);
  if (contoh.bentuk === 'afs') return { object_story_spec: contoh.spec, asset_feed_spec: susunAfs(contoh.afs, materi, teks) };
  return { object_story_spec: susunSpec(contoh.spec, materi, teks) };
}
// Iklan dari postingan Instagram yang sudah ada: caption, like, komentar & share postingan asli ikut terbawa.
// Halaman, akun Instagram & tombol (WhatsApp) diambil dari iklan contoh di ad set tujuan.
function susunDariPostingan(contoh, materi) {
  const media = String(materi.media_id || '').replace(/[^0-9]/g, '');
  if (!media) throw new Error('Postingan Instagram belum dipilih');
  const spec = contoh.spec || {}, page = spec.page_id, ig = spec.instagram_user_id || spec.instagram_actor_id;
  if (!page || !ig) throw new Error('Iklan contoh di ad set ini tidak terhubung ke akun Instagram — pilih ad set lain');
  const cta = ctaDari(spec);
  return { object_id: page, instagram_user_id: ig, source_instagram_media_id: media,
    ...(cta ? { call_to_action: { type: cta.type, value: { ...(cta.value || {}), ...(cta.type === 'WHATSAPP_MESSAGE' ? { app_destination: 'WHATSAPP' } : {}) } } } : {}) };
}
const ctaDari = spec => spec.link_data?.call_to_action || spec.video_data?.call_to_action || null;
const linkDari = spec => spec.link_data?.link || ctaDari(spec)?.value?.link || 'https://api.whatsapp.com/send';

// Susun object_story_spec baru dari iklan contoh + materi + teks
export function susunSpec(spec, materi, teks) {
  const dasar = {}; ['page_id', 'instagram_user_id', 'instagram_actor_id'].forEach(k => { if (spec[k]) dasar[k] = spec[k]; });
  const cta = ctaDari(spec), link = linkDari(spec), caption = String(teks.caption || '').trim(), judul = String(teks.judul || '').trim(), desk = String(teks.deskripsi || '').trim();
  const sambutan = spec.link_data?.page_welcome_message || spec.video_data?.page_welcome_message;
  if (!caption) throw new Error('Caption belum diisi');
  if (materi.jenis === 'video') {
    if (!materi.video_id || !materi.sampul) throw new Error('Video belum selesai diunggah');
    const vd = spec.video_data ? salin(spec.video_data) : { call_to_action: cta, ...(sambutan ? { page_welcome_message: sambutan } : {}) };
    delete vd.image_url; vd.video_id = materi.video_id; vd.image_hash = materi.sampul; vd.message = caption;
    if (judul) vd.title = judul.slice(0, 80);
    if (desk) vd.link_description = desk.slice(0, 200);
    if (!vd.call_to_action && cta) vd.call_to_action = cta;
    return { ...dasar, video_data: vd };
  }
  const ld = spec.link_data ? salin(spec.link_data) : { link, call_to_action: cta, ...(sambutan ? { page_welcome_message: sambutan } : {}) };
  ['picture', 'image_crops', 'image_hash', 'child_attachments', 'multi_share_end_card', 'multi_share_optimized'].forEach(k => delete ld[k]);
  ld.message = caption; if (!ld.link) ld.link = link; if (!ld.call_to_action && cta) ld.call_to_action = cta;
  if (judul) ld.name = judul.slice(0, 80);
  if (desk) ld.description = desk.slice(0, 200);
  if (materi.jenis === 'carousel') {
    const h = (materi.gambar || []).filter(Boolean);
    if (h.length < 2 || h.length > 10) throw new Error('Carousel butuh 2–10 gambar');
    ld.child_attachments = h.map((hash, i) => ({ image_hash: hash, link: ld.link, name: (materi.judulKartu?.[i] || judul || ld.name || '').slice(0, 80) || undefined, ...(ld.call_to_action ? { call_to_action: ld.call_to_action } : {}) }));
    ld.multi_share_optimized = true; ld.multi_share_end_card = false;
    return { ...dasar, link_data: ld };
  }
  const hash = (materi.gambar || [])[0]; if (!hash) throw new Error('Gambar belum diunggah');
  ld.image_hash = hash;
  return { ...dasar, link_data: ld };
}

export async function unggahGambar(akun, base64) {
  const up = await mPost(`act_${idAkun(akun)}/adimages`, { bytes: String(base64) });
  const img = Object.values(up.images || {})[0];
  if (!img?.hash) throw new Error('Meta tidak mengembalikan kode gambar — coba unggah ulang');
  return { hash: img.hash, url: img.url || '' };
}

// Pratinjau tampilan iklan (tanpa membuat iklan): Facebook feed, Instagram feed, Instagram story
export async function pratinjau(akun, kreatif) {
  const FORMAT = [['MOBILE_FEED_STANDARD', 'Facebook'], ['INSTAGRAM_STANDARD', 'Instagram feed'], ['INSTAGRAM_STORY', 'Instagram story / Reels']];
  const out = [];
  for (const [f, label] of FORMAT) {
    try { const j = await mGet(`act_${idAkun(akun)}/generatepreviews`, { creative: JSON.stringify(kreatif), ad_format: f });
      out.push({ label, html: j.data?.[0]?.body || '' }); }
    catch (e) { out.push({ label, galat: e.message }); }
  }
  return out;
}

// Target usia & gender (aturan sama dengan tombol "Ubah target")
export function aturTarget(t0, { usia_min, usia_maks, gender }) {
  const t = salin(t0), min = Math.round(Number(usia_min)), maks = Math.round(Number(usia_maks));
  if (min && maks) {
    if (!(min >= 18 && maks <= 65 && min <= maks)) throw new Error('Rentang usia harus antara 18 dan 65');
    if (t.targeting_automation?.advantage_audience === 1) { t.age_range = [min, maks]; t.age_min = Math.min(min, 25); t.age_max = 65; }
    else { t.age_min = min; t.age_max = maks; delete t.age_range; }
  }
  if (gender === 'pria') t.genders = [1]; else if (gender === 'wanita') t.genders = [2]; else if (gender === 'semua') delete t.genders;
  return t;
}

// Buat iklan (dan bila diminta: campaign + ad set baru yang pengaturannya disalin dari iklan contoh). Semua langsung TAYANG.
export async function tayangkan({ contoh, kreatif: isiKreatif, nama, tempat, mataUang }) {
  const akun = contoh.akun, f = faktorUang(mataUang);
  let adsetId = tempat.adset_id || contoh.ad.adset_id, campaignBaru = null, adsetBaru = null;
  if (tempat.mode === 'baru') {
    const c = await mGet(contoh.ad.campaign_id, { fields: 'objective,special_ad_categories,buying_type' });
    const a = await mGet(contoh.ad.adset_id, { fields: 'billing_event,optimization_goal,bid_strategy,bid_amount,destination_type,promoted_object,targeting,attribution_spec' });
    const harian = Math.round(Number(tempat.harian) || 0);
    campaignBaru = await mPost(`act_${akun}/campaigns`, { name: String(tempat.nama_campaign || nama).slice(0, 200), objective: c.objective,
      special_ad_categories: c.special_ad_categories || [], status: 'ACTIVE', is_adset_budget_sharing_enabled: false });
    const p = { name: String(tempat.nama_campaign || nama).slice(0, 180) + ' - Ad set', campaign_id: campaignBaru.id, daily_budget: harian * f,
      billing_event: a.billing_event || 'IMPRESSIONS', optimization_goal: a.optimization_goal, bid_strategy: a.bid_strategy || 'LOWEST_COST_WITHOUT_CAP',
      targeting: aturTarget(a.targeting || {}, tempat), status: 'ACTIVE', start_time: new Date().toISOString() };
    if (a.bid_amount && p.bid_strategy !== 'LOWEST_COST_WITHOUT_CAP') p.bid_amount = a.bid_amount;
    if (a.destination_type) p.destination_type = a.destination_type;
    if (a.promoted_object) p.promoted_object = a.promoted_object;
    if (a.attribution_spec) p.attribution_spec = a.attribution_spec;
    adsetBaru = await mPost(`act_${akun}/adsets`, p);
    adsetId = adsetBaru.id;
  }
  const kreatif = await mPost(`act_${akun}/adcreatives`, { name: nama, ...isiKreatif });
  const iklan = await mPost(`act_${akun}/ads`, { name: nama, adset_id: adsetId, creative: { creative_id: kreatif.id }, status: 'ACTIVE' });
  return { iklan_id: iklan.id, adset_id: adsetId, campaign_id: campaignBaru?.id || contoh.ad.campaign_id, campaignBaru: !!campaignBaru };
}
