import { randomBytes } from 'crypto';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { bolehDigital, tokenAds, sumberToken, mGet, mPost, mHapus, mSemua, daftarAkun, faktorUang, bacaBatas, simpanBatas, BATAS_BAWAAN,
  siapkanMedia, situsWp, wp, teksKeHtml } from '@/lib/digital';
import { klien, simpanKlien, bacaSambungan, putuskan, cari, gads, LOGIN_ID, AKUN_IKLAN, formatId, SCOPE_GMAIL } from '@/lib/google-ads';
import { ringkasSaldo, catatSaldo, hapusSaldo, simpanAtur } from '@/lib/saldo-iklan';
import { tempatGoogle, unggahGambarG, susunGoogle, kirimGoogle } from '@/lib/iklan-google';
import { UKURAN_POTONG, MAKS_VIDEO, simpanPotongan, kirimVideo, statusVideo, videoDariIG, ambilContoh, susunKreatif, unggahGambar, pratinjau, tayangkan, FIELD_KREATIF } from '@/lib/iklan-meta';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MODUL = 'Digital Marketing';
const TOLAK = () => Response.json({ error: 'Menu ini sementara khusus akun Head of Sales & Marketing' }, { status: 403 });
const galat = (pesan, status = 400) => Response.json({ error: pesan }, { status });
const HASIL = ['onsite_conversion.messaging_conversation_started_7d', 'lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead', 'link_click'];
const rp = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const idAkun = v => String(v || '').replace(/^act_/, '').replace(/[^0-9]/g, '');
const idObj = v => String(v || '').replace(/[^0-9_]/g, '');
const tunggu = ms => new Promise(r => setTimeout(r, ms));

async function masuk() {
  const { user, err } = await requireUser('manager'); if (err) return { err };
  if (!bolehDigital(user)) return { err: TOLAK() };
  return { user };
}
async function mataUangAkun(akun) {
  try { return (await mGet('act_' + akun, { fields: 'currency' })).currency || 'IDR'; } catch { return 'IDR'; }
}

// ===================== BACA =====================
export async function GET(req) {
  const { err } = await masuk(); if (err) return err;
  const q = new URL(req.url).searchParams, bagian = q.get('bagian') || 'status', sql = db();
  try {
    if (bagian === 'status') {
      const batas = await bacaBatas(sql);
      const wps = situsWp().map(s => ({ project: s.project, url: s.url }));
      if (!tokenAds()) return Response.json({ token: false, akun: [], batas, batasBawaan: BATAS_BAWAAN, wp: wps });
      let akun = [], izin = [], galatToken = '';
      try { akun = await daftarAkun(); } catch (e) { galatToken = e.message; }
      try { izin = ((await mGet('me/permissions')).data || []).filter(p => p.status === 'granted').map(p => p.permission); } catch {}
      return Response.json({ token: true, sumberToken: sumberToken(), galatToken, akun, izin, batas, batasBawaan: BATAS_BAWAAN, wp: wps });
    }

    if (bagian === 'iklan') {
      const akun = idAkun(q.get('akun')); if (!akun) return galat('Akun iklan belum dipilih');
      // Hemat panggilan ke Meta (akun iklan dibatasi jumlah panggilannya): campaign + ad set + iklan diambil dalam SATU panggilan bersarang.
      // Bawaan: hanya campaign yang saklarnya ON. ?mati=1 → campaign yang mati (dimuat hanya bila diminta).
      const mati = q.get('mati') === '1';
      const mataUang = /^[A-Z]{3}$/.test(q.get('mu') || '') ? q.get('mu') : 'IDR', f = faktorUang(mataUang);
      const FA = 'id,name,status,effective_status,adset_id,campaign_id,creative{thumbnail_url,object_type}';
      const FS = `id,name,status,effective_status,campaign_id,daily_budget,lifetime_budget,optimization_goal,targeting,ads.limit(40){${FA}}`;
      const pohon = await mSemua(`act_${akun}/campaigns`, { fields: `id,name,status,effective_status,objective,daily_budget,lifetime_budget,adsets.limit(25){${FS}}`,
        effective_status: JSON.stringify(mati ? ['PAUSED'] : ['ACTIVE', 'IN_PROCESS', 'WITH_ISSUES']), limit: mati ? 25 : 50 }, mati ? 3 : 2);
      const camp = pohon, adset = pohon.flatMap(c => c.adsets?.data || []), ads = adset.flatMap(a => a.ads?.data || []);
      const ins = mati ? [] : await mSemua(`act_${akun}/insights`, { level: 'ad', date_preset: 'last_7d', fields: 'ad_id,adset_id,campaign_id,spend,impressions,actions', limit: 300 }, 2).catch(() => []);
      const hasilDari = a => { for (const t of HASIL) { const x = (a || []).find(y => y.action_type === t); if (x) return { n: Number(x.value) || 0, jenis: t }; } return { n: 0, jenis: '' }; };
      const perAd = {}, perSet = {}, perCamp = {};
      const tambah = (o, k, s, i, h) => { const x = o[k] || (o[k] = { biaya: 0, tayang: 0, hasil: 0 }); x.biaya += s; x.tayang += i; x.hasil += h; };
      for (const r of ins) { const s = Number(r.spend) || 0, i = Number(r.impressions) || 0, h = hasilDari(r.actions).n;
        tambah(perAd, r.ad_id, s, i, h); tambah(perSet, r.adset_id, s, i, h); tambah(perCamp, r.campaign_id, s, i, h); }
      const uang = v => v ? Math.round(Number(v) / f) : null;
      const nol = { biaya: 0, tayang: 0, hasil: 0 };
      const tgt = t => t ? { usia_min: (Array.isArray(t.age_range) && t.age_range[0]) || t.age_min || null, usia_maks: (Array.isArray(t.age_range) && t.age_range[1]) || t.age_max || null, gender: (t.genders || []).length === 1 ? (t.genders[0] === 1 ? 'pria' : 'wanita') : 'semua',
        lokasi: [...(t.geo_locations?.cities || []).map(c => c.name + (c.radius ? ` +${c.radius}${c.distance_unit === 'mile' ? 'mil' : 'km'}` : '')), ...(t.geo_locations?.regions || []).map(c => c.name),
          ...(t.geo_locations?.custom_locations || []).map(c => (c.name || c.address_string || 'Titik peta') + (c.radius ? ` +${c.radius}km` : '')), ...(t.geo_locations?.countries || [])].slice(0, 12),
        otomatis: t.targeting_automation?.advantage_audience === 1 } : null;
      return Response.json({ akun, mata_uang: mataUang, mati,
        campaign: camp.map(c => ({ id: c.id, nama: c.name, nyala: c.status === 'ACTIVE', status: c.effective_status, tujuan: c.objective, harian: uang(c.daily_budget), total: uang(c.lifetime_budget), k7: perCamp[c.id] || nol })),
        adset: adset.map(a => ({ id: a.id, nama: a.name, campaign_id: a.campaign_id, nyala: a.status === 'ACTIVE', status: a.effective_status, harian: uang(a.daily_budget), total: uang(a.lifetime_budget), sasaran: a.optimization_goal, target: tgt(a.targeting), k7: perSet[a.id] || nol })),
        iklan: ads.map(a => ({ id: a.id, nama: a.name, adset_id: a.adset_id, campaign_id: a.campaign_id, nyala: a.status === 'ACTIVE', status: a.effective_status, gambar: a.creative?.thumbnail_url || '', jenis: a.creative?.object_type || '', k7: perAd[a.id] || nol })) });
    }

    if (bagian === 'penempatan') { // iklan tayang di mana saja (Facebook / Instagram / Audience Network / Messenger) — 30 hari terakhir, per campaign
      const akun = idAkun(q.get('akun')); if (!akun) return galat('Akun iklan belum dipilih');
      const f = faktorUang(/^[A-Z]{3}$/.test(q.get('mu') || '') ? q.get('mu') : 'IDR');
      const rows = await mSemua(`act_${akun}/insights`, { level: 'campaign', date_preset: 'last_30d', breakdowns: 'publisher_platform,platform_position',
        fields: 'campaign_id,campaign_name,spend,impressions,inline_link_clicks,actions', limit: 300 }, 2);
      const NAMA = { facebook: 'Facebook', instagram: 'Instagram', audience_network: 'Audience Network (aplikasi & situs pihak ketiga)', messenger: 'Messenger', threads: 'Threads', whatsapp: 'WhatsApp' };
      const hasil = a => { for (const t of HASIL) { const x = (a || []).find(y => y.action_type === t); if (x) return Number(x.value) || 0; } return 0; };
      return Response.json({ baris: rows.map(r => ({ campaign_id: r.campaign_id, campaign: r.campaign_name, platform: NAMA[r.publisher_platform] || r.publisher_platform, kode: r.publisher_platform,
        posisi: String(r.platform_position || '').replace(/_/g, ' '), biaya: Math.round(Number(r.spend) || 0), tayang: Number(r.impressions) || 0, klik: Number(r.inline_link_clicks) || 0, hasil: hasil(r.actions) }))
        .sort((a, b) => b.biaya - a.biaya) });
    }

    if (bagian === 'halaman') { // Halaman Facebook & akun Instagram yang bisa diposting dengan token ini
      const h = await mSemua('me/accounts', { fields: 'id,name,instagram_business_account{id,username}', limit: 50 }, 2);
      return Response.json({ halaman: h.map(x => ({ id: x.id, nama: x.name, ig: x.instagram_business_account ? { id: x.instagram_business_account.id, nama: x.instagram_business_account.username } : null })) });
    }

    if (bagian === 'organik') { // postingan terakhir di Halaman Facebook & Instagram (untuk dilihat / dihapus)
      const page = idObj(q.get('page_id')); if (!page) return galat('Halaman belum dipilih');
      const h = await mGet(page, { fields: 'name,access_token,instagram_business_account' });
      if (!h.access_token) return galat('Token tidak punya akses ke Halaman ini');
      const ig = h.instagram_business_account?.id, out = { fb: [], ig: [], galatFb: '', galatIg: '' };
      try { out.fb = ((await mGet(`${page}/posts`, { fields: 'id,message,created_time,full_picture,permalink_url', limit: 8 }, h.access_token)).data || [])
        .map(p => ({ id: p.id, teks: p.message || '', tgl: p.created_time, gambar: p.full_picture || '', link: p.permalink_url || '' })); } catch (e) { out.galatFb = e.message; }
      if (ig) { try { out.ig = ((await mGet(`${ig}/media`, { fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp', limit: 8 }, h.access_token)).data || [])
        .map(p => ({ id: p.id, teks: p.caption || '', tgl: p.timestamp, gambar: p.thumbnail_url || (p.media_type === 'VIDEO' ? '' : p.media_url) || '', link: p.permalink || '', jenis: p.media_type })); } catch (e) { out.galatIg = e.message; } }
      return Response.json(out);
    }

    if (bagian === 'wp') {
      const s = situsWp().find(x => x.project === q.get('project')) || situsWp()[0];
      if (!s) return Response.json({ siap: false, artikel: [], kategori: [] });
      const [artikel, kategori] = await Promise.all([
        wp(s, 'posts?per_page=12&status=publish,draft,future&context=edit&_fields=id,date,status,link,title'),
        wp(s, 'categories?per_page=50&_fields=id,name,count').catch(() => []),
      ]);
      return Response.json({ siap: true, project: s.project, url: s.url,
        artikel: artikel.map(a => ({ id: a.id, tgl: a.date, status: a.status, link: a.link, judul: a.title?.raw || a.title?.rendered || '(tanpa judul)' })),
        kategori: kategori.map(k => ({ id: k.id, nama: k.name })) });
    }

    if (bagian === 'ig_media') { // postingan Instagram (untuk dipakai sebagai iklan) + angka organiknya dari Analisa Marcom
      const page = idObj(q.get('page_id')); if (!page) return galat('Halaman belum dipilih');
      const h = await mGet(page, { fields: 'name,access_token,instagram_business_account{id,username}' });
      const ig = h.instagram_business_account?.id; if (!ig || !h.access_token) return galat('Halaman ini belum terhubung ke akun Instagram bisnis');
      const media = (await mGet(`${ig}/media`, { fields: 'id,caption,media_type,media_product_type,thumbnail_url,media_url,permalink,timestamp,like_count,comments_count', limit: 50 }, h.access_token)).data || [];
      const kode = u => { const k = String(u || '').match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/); return k ? k[2] : null; };
      const kodes = media.map(m => kode(m.permalink)).filter(Boolean);
      // angka organik terakhir tiap postingan (mi_content_metrics), dicocokkan lewat kode postingan di link
      const angka = kodes.length ? await sql`SELECT c.link, x.reach, x.view3, x.share_n, x.save_n, x.avg_watch FROM mi_contents c
        JOIN LATERAL (SELECT reach, view3, share_n, save_n, avg_watch FROM mi_content_metrics WHERE content_id = c.id ORDER BY tgl DESC LIMIT 1) x ON true
        WHERE c.platform = 'Instagram' AND substring(c.link from '/(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)') = ANY(${kodes}::text[])`.catch(() => []) : [];
      const perKode = Object.fromEntries(angka.map(a => [kode(a.link), a]));
      const per = Object.fromEntries(media.map(m => [m.permalink, perKode[kode(m.permalink)]]).filter(([, a]) => a));
      return Response.json({ ig: h.instagram_business_account?.username || '', media: media.map(m => ({ id: m.id, jenis: m.media_type, reels: m.media_product_type === 'REELS',
        teks: m.caption || '', tgl: m.timestamp, link: m.permalink || '', gambar: m.thumbnail_url || (m.media_type === 'VIDEO' ? '' : m.media_url) || '',
        suka: m.like_count ?? null, komentar: m.comments_count ?? null, angka: per[m.permalink] || null })) });
    }

    if (bagian === 'adset') { // targeting & anggaran satu ad set (hanya baca) — untuk memeriksa lokasi/usia
      const id = idObj(q.get('id')); if (!id) return galat('Ad set belum dipilih');
      return Response.json(await mGet(id, { fields: 'id,name,effective_status,daily_budget,targeting' }));
    }

    if (bagian === 'kreatif') { // detail pengaturan iklan contoh (hanya baca) — untuk menelusuri format iklan
      const id = idObj(q.get('id')); if (!id) return galat('Iklan belum dipilih');
      const ad = await mGet(id, { fields: `id,name,creative{${FIELD_KREATIF}},adset{destination_type,promoted_object,is_dynamic_creative,optimization_goal},campaign{objective}` });
      return Response.json(ad);
    }

    if (bagian === 'google') { // status sambungan Google Ads + ringkasan kampanye (baca saja)
      const s = await bacaSambungan(sql).catch(() => null);
      const k = await klien(sql);
      const out = { gmail: !!(s && String(s.cakupan || '').includes(SCOPE_GMAIL)), secret: !!k.secret, sumberKlien: k.sumber, clientId: k.id, tersambung: !!s, email: s?.email || '', oleh: s?.oleh || '', sejak: s?.updated_at || null, login: formatId(LOGIN_ID()), akun: [] };
      if (!s || !out.secret) return Response.json(out);
      for (const id of AKUN_IKLAN()) {
        const a = { id: formatId(id), nama: '', mataUang: '', kampanye: [], galat: '' };
        try {
          const [c] = await cari(sql, id, 'SELECT customer.id, customer.descriptive_name, customer.currency_code FROM customer');
          a.nama = c?.customer?.descriptiveName || ''; a.mataUang = c?.customer?.currencyCode || '';
          const camp = await cari(sql, id, "SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign.advertising_channel_sub_type, campaign_budget.amount_micros FROM campaign WHERE campaign.status != 'REMOVED' ORDER BY campaign.status, campaign.name");
          const grup = await cari(sql, id, "SELECT ad_group.id, ad_group.name, ad_group.type, ad_group.status, campaign.id FROM ad_group WHERE ad_group.status != 'REMOVED' AND campaign.status != 'REMOVED'").catch(() => []);
          const aset = await cari(sql, id, "SELECT asset_group.id, asset_group.name, asset_group.status, campaign.id FROM asset_group WHERE asset_group.status != 'REMOVED' AND campaign.status != 'REMOVED'").catch(() => []);
          a.kampanye = camp.map(r => ({ id: r.campaign.id, nama: r.campaign.name, status: r.campaign.status, tipe: r.campaign.advertisingChannelType, subTipe: r.campaign.advertisingChannelSubType || '',
            budget: Math.round(Number(r.campaignBudget?.amountMicros || 0) / 1e6),
            grup: grup.filter(g => g.campaign.id === r.campaign.id).map(g => ({ id: g.adGroup.id, nama: g.adGroup.name, tipe: g.adGroup.type, status: g.adGroup.status })),
            aset: aset.filter(g => g.campaign.id === r.campaign.id).map(g => ({ id: g.assetGroup.id, nama: g.assetGroup.name, status: g.assetGroup.status })) }));
        } catch (e) { a.galat = e.message; }
        out.akun.push(a);
      }
      return Response.json(out);
    }

    if (bagian === 'saldo') return Response.json(await ringkasSaldo(sql)); // saldo & budget iklan Meta + Google (baca saja)
    if (bagian === 'google_kata') { // kata kunci Search satu campaign + status & angka 30 hari (baca saja)
      const camp = String(q.get('campaign') || '').replace(/'/g, '');
      const out = [];
      for (const id of AKUN_IKLAN()) {
        const r = await cari(sql, id, `SELECT ad_group_criterion.resource_name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, ad_group_criterion.negative, ad_group.name, campaign.name, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM keyword_view WHERE campaign.name = '${camp}' AND ad_group_criterion.status != 'REMOVED' AND segments.date DURING LAST_30_DAYS`).catch(e => { throw e; });
        r.forEach(x => out.push({ akun: formatId(id), res: x.adGroupCriterion.resourceName, kata: x.adGroupCriterion.keyword?.text, cocok: x.adGroupCriterion.keyword?.matchType, status: x.adGroupCriterion.status, grup: x.adGroup?.name,
          impresi: Number(x.metrics?.impressions || 0), klik: Number(x.metrics?.clicks || 0), biaya: Math.round(Number(x.metrics?.costMicros || 0) / 1e6), konversi: Number(x.metrics?.conversions || 0) }));
      }
      return Response.json({ campaign: camp, kata: out });
    }

    if (bagian === 'google_tempat') { // kampanye Search & PMax tujuan iklan Google baru
      const akun = String(q.get('akun') || AKUN_IKLAN()[0] || '');
      return Response.json({ akun: formatId(akun.replace(/[^0-9]/g, '')), daftarAkun: AKUN_IKLAN().map(formatId), kampanye: await tempatGoogle(sql, akun), batas: await bacaBatas(sql) });
    }

    if (bagian === 'riwayat') {
      const r = await sql`SELECT waktu, nama, aksi, detail FROM activity_log WHERE modul = ${MODUL} ORDER BY waktu DESC LIMIT 40`.catch(() => []);
      return Response.json({ riwayat: r });
    }
    return galat('Bagian tidak dikenal');
  } catch (e) { return galat(e.message || 'Gagal memuat', 502); }
}

// ===================== UBAH =====================
export async function POST(req) {
  const { user, err } = await masuk(); if (err) return err;
  let b; try { b = await req.json(); } catch { return galat('Data tidak terbaca (mungkin gambar terlalu besar)'); }
  const sql = db();
  const log = (aksi, detail) => catat(sql, { user, aksi, modul: MODUL, detail, req });
  try {
    // ---- batas anggaran harian ----
    if (b.aksi === 'batas') { const n = await simpanBatas(sql, b.harian); await log('Update', 'batas anggaran harian → ' + rp(n)); return Response.json({ ok: true, batas: n }); }

    // ---- putuskan sambungan Google Ads (refresh token dihapus & dicabut di Google) ----
    if (b.aksi === 'google_klien') { // pasang file JSON client OAuth Google (dibaca di browser, disimpan di server)
      const r = await simpanKlien(sql, b.json, user.name); await log('Update', 'Pasang file JSON client Google Ads — ' + r.id.split('-')[0]); return Response.json({ ok: true });
    }
    // ---- saldo iklan: catat saldo saat ini / top-up, hapus catatan, pengaturan pengingat ----
    if (b.aksi === 'saldo_catat') {
      const r = await catatSaldo(sql, b, user.name);
      await log('Create', `${r.jenis === 'topup' ? 'Top-up' : 'Saldo'} ${r.platform === 'meta' ? 'Meta' : 'Google'} ${r.akun} · ${rp(r.jumlah)} · ${r.tgl}${b.catatan ? ' · ' + String(b.catatan).slice(0, 80) : ''}`);
      return Response.json({ ok: true });
    }
    if (b.aksi === 'saldo_hapus') {
      const r = await hapusSaldo(sql, b.id);
      await log('Delete', `Hapus catatan ${r.jenis === 'topup' ? 'top-up' : 'saldo'} ${r.platform === 'meta' ? 'Meta' : 'Google'} ${r.akun} · ${rp(r.jumlah)} · ${r.tgl}`);
      return Response.json({ ok: true });
    }
    if (b.aksi === 'saldo_atur') {
      const v = await simpanAtur(sql, b); await log('Update', `Pengingat saldo iklan: proses pengajuan ${v.leadHari} hari kerja, refill untuk ${v.targetHari} hari, diingatkan ${v.peringatanHari} hari kerja sebelumnya, ${v.libur.length} tanggal merah`);
      return Response.json({ ok: true, atur: v });
    }
    if (b.aksi === 'google_gambar') { // satu gambar (sudah dipotong & dikecilkan di browser) → aset Google
      const aset = await unggahGambarG(sql, b.akun, { data: b.data, nama: b.nama }); return Response.json({ ok: true, aset });
    }
    if (b.aksi === 'google_cek' || b.aksi === 'google_tayang') {
      const susun = await susunGoogle(sql, b, await bacaBatas(sql));
      const r = await kirimGoogle(sql, susun, b.aksi === 'google_cek');
      if (b.aksi === 'google_tayang') {
        const x = susun.ringkas;
        await log('Create', `Iklan Google ${x.jenis === 'search' ? 'Search' : 'Performance Max'} — ${x.kampanye} › ${x.grupBaru ? (x.jenis === 'search' ? 'ad group baru ' : 'asset group ') + x.grupBaru : x.grup}` +
          ` (${x.judul} judul, ${x.deskripsi} deskripsi${x.gambar ? ', ' + x.gambar + ' gambar' : ''}${x.video ? ', ' + x.video + ' video' : ''}${x.kataKunci ? ', ' + x.kataKunci + ' kata kunci' : ''})${x.nyalakan ? ' · kampanye dinyalakan' : ''}`);
      }
      return Response.json({ ok: true, cek: b.aksi === 'google_cek', ringkas: susun.ringkas, hasil: r.hasil });
    }
    // ---- jeda / aktifkan kata kunci Search tertentu di satu campaign Google (dicocokkan persis teks kata kuncinya) ----
    if (b.aksi === 'google_kata_status') {
      const camp = String(b.campaign || '').replace(/'/g, ''), status = b.status === 'ENABLED' ? 'ENABLED' : 'PAUSED';
      const mau = new Set((b.kata || []).map(k => String(k).trim().toLowerCase()).filter(Boolean));
      if (!camp || !mau.size) return galat('Campaign & kata kunci wajib diisi');
      const hasil = [];
      for (const id of AKUN_IKLAN()) {
        const r = await cari(sql, id, `SELECT ad_group_criterion.resource_name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, campaign.name FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED' AND campaign.name = '${camp}'`);
        const kena = r.filter(x => mau.has(String(x.adGroupCriterion.keyword?.text || '').trim().toLowerCase()) && x.adGroupCriterion.status !== status);
        if (!kena.length) continue;
        await gads(sql, `customers/${id}/adGroupCriteria:mutate`, { method: 'POST', body: { operations: kena.map(x => ({ update: { resourceName: x.adGroupCriterion.resourceName, status }, updateMask: 'status' })), validateOnly: !!b.cekSaja } });
        kena.forEach(x => hasil.push(`${x.adGroupCriterion.keyword.text} (${x.adGroupCriterion.keyword.matchType})`));
      }
      if (!b.cekSaja && hasil.length) await log('Update', `Google Ads ${camp}: kata kunci ${status === 'PAUSED' ? 'dijeda' : 'diaktifkan'} — ${hasil.join(', ')}`);
      return Response.json({ ok: true, cek: !!b.cekSaja, status, diubah: hasil, tidakKetemu: [...mau].filter(k => !hasil.some(h => h.toLowerCase().startsWith(k + ' ('))) });
    }
    if (b.aksi === 'google_putus') { await putuskan(sql); await log('Update', 'Putuskan sambungan Google Ads'); return Response.json({ ok: true }); }

    // ---- batas belanja akun Meta (account spending limit): hapus atau ubah. Tidak mengeluarkan uang — hanya plafon total belanja ----
    if (b.aksi === 'batas_akun') {
      if (!['manager', 'ceo'].includes(user.role)) return galat('Hanya manager / CEO yang boleh mengubah batas belanja akun', 403);
      const akun = String(b.akun || '').replace(/[^0-9]/g, ''); if (!akun) return galat('Akun belum dipilih');
      const sebelum = await mGet(`act_${akun}`, { fields: 'name,spend_cap,amount_spent,currency' });
      const f = faktorUang(sebelum.currency);
      if (b.hapus) await mPost(`act_${akun}`, { spend_cap_action: 'delete' });
      else {
        const n = Math.round(Number(b.batas)); if (!(n > 0)) return galat('Isi batas baru, atau pilih hapus');
        if (n * f <= Number(sebelum.amount_spent || 0)) return galat('Batas baru harus lebih besar dari yang sudah terpakai');
        await mPost(`act_${akun}`, { spend_cap: n * f });
      }
      const sesudah = await mGet(`act_${akun}`, { fields: 'spend_cap,amount_spent' });
      await log('Update', `Batas belanja akun Meta ${sebelum.name} (${akun}): ${rp(Number(sebelum.spend_cap || 0) / f)} → ${b.hapus ? 'DIHAPUS' : rp(Number(sesudah.spend_cap || 0) / f)}`);
      return Response.json({ ok: true, spend_cap: Number(sesudah.spend_cap || 0) / f, terpakai: Number(sesudah.amount_spent || 0) / f });
    }

    // ---- nyalakan / matikan campaign, ad set, atau iklan ----
    if (b.aksi === 'status') {
      const id = idObj(b.id); if (!id) return galat('ID kosong');
      const o = await mGet(id, { fields: b.jenis === 'ad' ? 'name,account_id' : 'name,account_id,daily_budget' });
      if (b.nyala && o.daily_budget) {
        const batas = await bacaBatas(sql), harian = Number(o.daily_budget) / faktorUang(await mataUangAkun(o.account_id));
        if (harian > batas) return galat(`Anggaran harian "${o.name}" ${rp(harian)} melebihi batas ${rp(batas)}. Turunkan anggarannya atau naikkan batas di tab Pengaturan.`);
      }
      await mPost(id, { status: b.nyala ? 'ACTIVE' : 'PAUSED' });
      await log('Update', `${b.nyala ? 'NYALAKAN' : 'MATIKAN'} ${b.jenis || 'objek'}: ${o.name} (${id})`);
      return Response.json({ ok: true });
    }

    // ---- ubah anggaran harian ----
    if (b.aksi === 'budget') {
      const id = idObj(b.id), harian = Math.round(Number(b.harian) || 0);
      if (!id || harian <= 0) return galat('Anggaran harian belum diisi');
      const batas = await bacaBatas(sql);
      if (harian > batas) return galat(`Anggaran ${rp(harian)} melebihi batas harian ${rp(batas)}. Naikkan batas dulu di tab Pengaturan bila memang disengaja.`);
      const o = await mGet(id, { fields: 'name,account_id,daily_budget,lifetime_budget' });
      if (!o.daily_budget) return galat(o.lifetime_budget ? `"${o.name}" memakai anggaran total (bukan harian) — ubah di Ads Manager.` : `"${o.name}" tidak punya anggaran sendiri — anggarannya diatur di tingkat ${b.jenis === 'adset' ? 'campaign' : 'ad set'}.`);
      const f = faktorUang(await mataUangAkun(o.account_id)), lama = Number(o.daily_budget) / f;
      await mPost(id, { daily_budget: harian * f });
      await log('Update', `anggaran harian ${b.jenis || ''}: ${o.name} · ${rp(lama)} → ${rp(harian)}`);
      return Response.json({ ok: true, lama, baru: harian });
    }

    // ---- ubah target usia & gender ad set (lokasi & minat tetap seperti semula) ----
    if (b.aksi === 'target') {
      const id = idObj(b.id); if (!id) return galat('Ad set belum dipilih');
      const adaUsia = b.usia_min != null && b.usia_min !== '';
      const min = Math.round(Number(b.usia_min)), maks = Math.round(Number(b.usia_maks));
      if (adaUsia && !(min >= 18 && maks <= 65 && min <= maks)) return galat('Rentang usia harus antara 18 dan 65');
      // lokasi opsional: titik radius [{nama, lat, lng, km}] — menggantikan seluruh lokasi ad set (batas keras, juga saat Advantage+ audience aktif)
      let titik = null;
      if (Array.isArray(b.lokasi) && b.lokasi.length) {
        titik = b.lokasi.slice(0, 20).map(x => ({ lat: Number(x.lat), lng: Number(x.lng), km: Math.round(Number(x.km)), nama: String(x.nama || '').slice(0, 60) }));
        if (titik.some(x => !(x.lat >= -11 && x.lat <= 6 && x.lng >= 95 && x.lng <= 141))) return galat('Titik lokasi harus di wilayah Indonesia');
        if (titik.some(x => !(x.km >= 1 && x.km <= 80))) return galat('Radius lokasi harus 1–80 km');
      }
      if (!adaUsia && !titik) return galat('Isi usia atau lokasi yang mau diubah');
      const o = await mGet(id, { fields: 'name,targeting' });
      const t = { ...(o.targeting || {}) };
      if (titik) t.geo_locations = { custom_locations: titik.map(x => ({ latitude: x.lat, longitude: x.lng, radius: x.km, distance_unit: 'kilometer', ...(x.nama ? { name: x.nama } : {}) })),
        location_types: ['home', 'recent'] };
      if (!adaUsia) { /* usia tetap seperti semula */ } else if (t.targeting_automation?.advantage_audience === 1) {
        // Advantage+ audience: usia pilihan Anda menjadi SARAN (age_range); batas kerasnya hanya usia minimum (maks 25) dan Meta mewajibkan batas atas 65
        t.age_range = [min, maks]; t.age_min = Math.min(min, 25); t.age_max = 65;
      } else { t.age_min = min; t.age_max = maks; delete t.age_range; }
      if (adaUsia) { if (b.gender === 'pria') t.genders = [1]; else if (b.gender === 'wanita') t.genders = [2]; else delete t.genders; }
      await mPost(id, { targeting: t });
      await log('Update', `target ad set: ${o.name}` + (adaUsia ? ` · usia ${min}–${maks} · ${b.gender || 'semua'}` : '') + (titik ? ` · lokasi ${titik.map(x => `${x.nama || x.lat + ',' + x.lng} +${x.km} km`).join(', ')}` : ''));
      return Response.json({ ok: true, saran: t.targeting_automation?.advantage_audience === 1 });
    }

    // ---- pasang iklan baru: materi + caption baru, tujuan & formulir disalin dari iklan contoh. Selalu dibuat MATI dulu. ----
    if (b.aksi === 'iklan_baru') {
      const contoh = idObj(b.contoh_id), nama = String(b.nama || '').trim().slice(0, 120), caption = String(b.caption || '').trim();
      if (!contoh) return galat('Pilih iklan contoh dulu'); if (!nama) return galat('Nama iklan belum diisi');
      if (!caption) return galat('Caption belum diisi'); if (!b.gambar) return galat('Gambar belum dipilih');
      const src = await mGet(contoh, { fields: 'name,account_id,adset_id,creative{object_story_spec}' });
      const akun = idAkun(src.account_id), adset = idObj(b.adset_id) || src.adset_id;
      const spec = src.creative?.object_story_spec;
      if (!spec?.link_data || spec.link_data.child_attachments) return galat(`Iklan contoh "${src.name}" bukan iklan satu gambar (video/carousel/postingan). Pilih iklan contoh lain yang berupa satu gambar.`);
      if (adset !== src.adset_id) { const s = await mGet(adset, { fields: 'account_id' }); if (idAkun(s.account_id) !== akun) return galat('Ad set tujuan dan iklan contoh harus di akun iklan yang sama'); }
      const up = await mPost(`act_${akun}/adimages`, { bytes: String(b.gambar) });
      const hash = Object.values(up.images || {})[0]?.hash; if (!hash) return galat('Meta tidak mengembalikan kode gambar — coba unggah ulang');
      const ld = { ...spec.link_data, image_hash: hash, message: caption };
      delete ld.picture; delete ld.image_crops;
      if (String(b.judul || '').trim()) ld.name = String(b.judul).trim().slice(0, 80);
      const kreatif = await mPost(`act_${akun}/adcreatives`, { name: nama, object_story_spec: { ...spec, link_data: ld } });
      const iklan = await mPost(`act_${akun}/ads`, { name: nama, adset_id: adset, creative: { creative_id: kreatif.id }, status: 'PAUSED' });
      await log('Input', `iklan baru (masih MATI): ${nama} · ad set ${adset} · contoh: ${src.name}`);
      return Response.json({ ok: true, id: iklan.id });
    }

    // ===== Pasang iklan dari materi: unggah → preview → tayang =====
    if (b.aksi === 'unggah_gambar') { // satu gambar per panggilan (dikecilkan di browser)
      const akun = idAkun(b.akun); if (!akun) return galat('Akun iklan belum dipilih'); if (!b.gambar) return galat('Gambar kosong');
      return Response.json({ ok: true, ...(await unggahGambar(akun, b.gambar)) });
    }
    if (b.aksi === 'video_potong') { // video diunggah bertahap dari browser (2,5 MB per potongan), disimpan sementara
      const kunci = String(b.kunci || '').replace(/[^a-z0-9-]/gi, '').slice(0, 60), urut = Math.round(Number(b.urut));
      if (!kunci || !(urut >= 0) || !b.data) return galat('Potongan video tidak lengkap');
      if ((urut + 1) * UKURAN_POTONG > MAKS_VIDEO + UKURAN_POTONG) return galat('Ukuran video maksimal 100 MB');
      await simpanPotongan(sql, kunci, urut, String(b.data));
      return Response.json({ ok: true });
    }
    if (b.aksi === 'video_kirim') { // teruskan video ke Meta; dipanggil berulang sampai selesai
      const akun = idAkun(b.akun), kunci = String(b.kunci || '').replace(/[^a-z0-9-]/gi, '').slice(0, 60);
      if (!akun || !kunci) return galat('Data video tidak lengkap');
      const r = await kirimVideo(sql, tokenAds(), { akun, kunci, ukuran: Math.round(Number(b.ukuran) || 0), judul: b.judul });
      if (r.selesai) await log('Input', `unggah video materi iklan · ${String(b.judul || '').slice(0, 80)} · video ${r.video_id}`);
      return Response.json({ ok: true, ...r });
    }
    if (b.aksi === 'video_status') {
      const id = idObj(b.video_id); if (!id) return galat('Video belum diunggah');
      return Response.json({ ok: true, ...(await statusVideo(id)) });
    }
    if (b.aksi === 'pratinjau' || b.aksi === 'tayangkan') {
      const contoh = await ambilContoh(idObj(b.contoh_id));
      if (contoh.akun !== idAkun(b.akun)) return galat('Iklan contoh harus dari akun iklan yang dipilih');
      if (b.materi?.jenis === 'video' && b.materi.video_id) { const v = await statusVideo(idObj(b.materi.video_id)); if (!v.siap) return galat(v.galat || 'Video masih diproses Meta' + (v.persen != null ? ` (${v.persen}%)` : '') + ' — tunggu sebentar lalu coba lagi'); }
      if (b.materi?.jenis === 'ig_post' && b.materi.video) {
        const vid = await videoDariIG(sql, contoh.akun, b.materi.media_id), v = await statusVideo(vid);
        if (!v.siap) return galat(v.galat || 'Meta sedang menyalin video Instagram ini ke Facebook' + (v.persen != null ? ` (${v.persen}%)` : '') + ' — tunggu ±1 menit lalu klik lagi');
      }
      const kreatif = susunKreatif(contoh, b.materi || {}, b.teks || {});
      if (b.aksi === 'pratinjau') return Response.json({ ok: true, pratinjau: await pratinjau(contoh.akun, kreatif), contoh: contoh.ad.name, bentuk: contoh.bentuk });
      const nama = String(b.nama || '').trim().slice(0, 120); if (!nama) return galat('Nama iklan belum diisi');
      const t = b.tempat || {}, mu = await mataUangAkun(contoh.akun);
      if (t.mode === 'baru') {
        const harian = Math.round(Number(t.harian) || 0), batas = await bacaBatas(sql);
        if (!(harian > 0)) return galat('Anggaran harian campaign baru belum diisi');
        if (harian > batas) return galat(`Anggaran ${rp(harian)} melebihi batas harian ${rp(batas)}. Naikkan batas dulu di tab Riwayat & Pengaturan bila memang disengaja.`);
        if (!String(t.nama_campaign || '').trim()) return galat('Nama campaign baru belum diisi');
      } else {
        const id = idObj(t.adset_id) || contoh.ad.adset_id;
        if (id !== contoh.ad.adset_id) { const a = await mGet(id, { fields: 'account_id' }); if (idAkun(a.account_id) !== contoh.akun) return galat('Ad set tujuan harus di akun iklan yang sama'); }
      }
      const r = await tayangkan({ contoh, kreatif, nama, tempat: t, mataUang: mu });
      await log('Input', `TAYANGKAN iklan ${b.materi?.jenis || ''}: ${nama}` + (r.campaignBaru ? ` · campaign baru "${t.nama_campaign}" ${rp(t.harian)}/hari` : ` · ad set ${r.adset_id}`) + ` · contoh: ${contoh.ad.name}`);
      return Response.json({ ok: true, ...r });
    }

    // ---- hapus iklan (hanya iklan yang saklarnya MATI) ----
    if (b.aksi === 'hapus_iklan') {
      const id = idObj(b.id); if (!id) return galat('Iklan belum dipilih');
      const o = await mGet(id, { fields: 'name,status,adset{name}' });
      if (o.status === 'ACTIVE') return galat(`Iklan "${o.name}" masih ON. Matikan dulu, baru bisa dihapus.`);
      await mHapus(id);
      await log('Hapus', `iklan: ${o.name} (${id}) · ad set ${o.adset?.name || '-'}`);
      return Response.json({ ok: true });
    }

    // ---- hapus postingan organik (Facebook / Instagram) ----
    if (b.aksi === 'hapus_organik') {
      const page = idObj(b.page_id), id = idObj(b.id), di = b.di === 'ig' ? 'ig' : 'fb';
      if (!page || !id) return galat('Postingan belum dipilih');
      const h = await mGet(page, { fields: 'name,access_token' });
      if (!h.access_token) return galat('Token tidak punya akses ke Halaman ini');
      try { await mHapus(id, h.access_token); }
      catch (e) {
        if (di === 'ig') return galat('Instagram menolak menghapus: ' + e.message + ' — menghapus postingan Instagram butuh izin instagram_manage_contents di token.', 502);
        return galat('Facebook menolak menghapus: ' + e.message, 502);
      }
      await log('Hapus', `postingan ${di === 'ig' ? 'Instagram' : 'Facebook'} ${h.name}: ${String(b.teks || '').slice(0, 80) || id}`);
      return Response.json({ ok: true });
    }

    // ---- posting organik ke Halaman Facebook dan/atau Instagram ----
    if (b.aksi === 'organik') {
      const page = idObj(b.page_id), caption = String(b.caption || '').trim(), ke = Array.isArray(b.ke) ? b.ke : [];
      if (!page) return galat('Halaman belum dipilih'); if (!b.gambar) return galat('Gambar belum dipilih'); if (!ke.length) return galat('Pilih Facebook dan/atau Instagram');
      const h = await mGet(page, { fields: 'name,access_token,instagram_business_account' });
      if (!h.access_token) return galat('Token tidak punya izin memposting ke Halaman ini (butuh pages_manage_posts & pages_read_engagement, dan Halaman harus ditugaskan ke System User).');
      const hasil = {}, gagal = {};
      if (ke.includes('fb')) {
        try {
          const fd = new FormData();
          fd.set('source', new Blob([Buffer.from(String(b.gambar), 'base64')], { type: 'image/jpeg' }), 'materi.jpg');
          fd.set('caption', caption); fd.set('access_token', h.access_token);
          const r = await fetch(`https://graph.facebook.com/${process.env.META_API_VERSION || 'v23.0'}/${page}/photos`, { method: 'POST', body: fd, signal: AbortSignal.timeout(45000) });
          const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error?.error_user_msg || j.error?.message || 'HTTP ' + r.status);
          hasil.fb = j.post_id || j.id;
        } catch (e) { gagal.fb = e.message; }
      }
      if (ke.includes('ig')) {
        const ig = h.instagram_business_account?.id;
        if (!ig) gagal.ig = 'Halaman ini belum terhubung ke akun Instagram bisnis';
        else {
          let idMedia = null;
          try {
            await siapkanMedia(sql);
            await sql`DELETE FROM dm_media WHERE created_at < now() - interval '1 hour'`;
            const kunci = randomBytes(18).toString('hex');
            idMedia = (await sql`INSERT INTO dm_media (kunci, mime, data) VALUES (${kunci}, 'image/jpeg', ${String(b.gambar)}) RETURNING id`)[0].id;
            const url = `${new URL(req.url).origin}/api/digital/media?id=${idMedia}&k=${kunci}`;
            const c = await mPost(`${ig}/media`, { image_url: url, caption }, h.access_token);
            for (let i = 0; i < 8; i++) { const s = await mGet(c.id, { fields: 'status_code' }, h.access_token);
              if (s.status_code === 'FINISHED') break; if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error('Instagram menolak gambarnya (cek rasio: antara 4:5 dan 1.91:1)'); await tunggu(2000); }
            hasil.ig = (await mPost(`${ig}/media_publish`, { creation_id: c.id }, h.access_token)).id;
          } catch (e) { gagal.ig = e.message; }
          finally { if (idMedia) await sql`DELETE FROM dm_media WHERE id = ${idMedia}`.catch(() => {}); }
        }
      }
      const ok = Object.keys(hasil);
      if (ok.length) await log('Input', `posting organik ${h.name}: ${ok.join(' + ')}${Object.keys(gagal).length ? ' · gagal: ' + Object.keys(gagal).join(', ') : ''} · ${caption.slice(0, 80)}`);
      if (!ok.length) return galat(Object.entries(gagal).map(([k, v]) => `${k === 'fb' ? 'Facebook' : 'Instagram'}: ${v}`).join(' · '), 502);
      return Response.json({ ok: true, hasil, gagal });
    }

    // ---- artikel / news website (WordPress) ----
    if (b.aksi === 'wp_post') {
      const s = situsWp().find(x => x.project === b.project); if (!s) return galat('Website project ini belum disambungkan');
      const judul = String(b.judul || '').trim(), isi = String(b.isi || '').trim(), status = b.terbit ? 'publish' : 'draft';
      if (!judul) return galat('Judul belum diisi'); if (isi.length < 50) return galat('Isi artikel terlalu pendek');
      let featured, gambarAtas = '';
      if (b.gambar) {
        const m = await wp(s, 'media', { method: 'POST', body: Buffer.from(String(b.gambar), 'base64'),
          headers: { 'Content-Type': 'image/jpeg', 'Content-Disposition': `attachment; filename="news-${Date.now()}.jpg"` } });
        featured = m.id;
        // Tema website tidak menampilkan gambar utama di halaman artikel — jadi gambar juga dipasang di awal isi (pola artikel yang sudah ada)
        const besar = m.media_details?.sizes?.large?.source_url || m.source_url;
        if (besar) gambarAtas = `<!-- wp:image {"id":${m.id},"sizeSlug":"large","linkDestination":"none"} -->\n<figure class="wp-block-image size-large"><img src="${besar}" alt="${judul.replace(/"/g, '&quot;')}" class="wp-image-${m.id}"/></figure>\n<!-- /wp:image -->\n\n`;
      }
      const data = { title: judul, content: gambarAtas + teksKeHtml(isi), status, excerpt: String(b.ringkas || '').trim() || undefined, featured_media: featured,
        categories: Number(b.kategori) ? [Number(b.kategori)] : undefined };
      const p = await wp(s, 'posts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      await log('Input', `artikel website ${s.project} (${status === 'publish' ? 'TERBIT' : 'draf'}): ${judul}`);
      return Response.json({ ok: true, id: p.id, link: p.link, status: p.status });
    }
    if (b.aksi === 'wp_status') { // terbitkan draf / tarik kembali jadi draf
      const s = situsWp().find(x => x.project === b.project); if (!s) return galat('Website project ini belum disambungkan');
      const id = Number(b.id); if (!id) return galat('Artikel belum dipilih');
      const p = await wp(s, 'posts/' + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: b.terbit ? 'publish' : 'draft' }) });
      await log('Update', `artikel website ${s.project} → ${b.terbit ? 'TERBIT' : 'draf'}: ${p.title?.rendered || id}`);
      return Response.json({ ok: true, link: p.link, status: p.status });
    }
    if (b.aksi === 'wp_hapus') { // pindah ke Trash WordPress (masih bisa dipulihkan dari admin WordPress selama 30 hari)
      const s = situsWp().find(x => x.project === b.project); if (!s) return galat('Website project ini belum disambungkan');
      const id = Number(b.id); if (!id) return galat('Artikel belum dipilih');
      const p = await wp(s, 'posts/' + id, { method: 'DELETE' });
      await log('Hapus', `artikel website ${s.project} → Trash: ${p.title?.rendered || p.title?.raw || id}`);
      return Response.json({ ok: true });
    }
    return galat('Aksi tidak dikenal');
  } catch (e) { return galat(e.message || 'Gagal', 502); }
}
