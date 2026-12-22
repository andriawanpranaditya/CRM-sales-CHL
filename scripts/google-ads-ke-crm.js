/**
 * Google Ads → CRM Sales CHL (kirim otomatis)
 * -------------------------------------------------------------
 * Pasang di SETIAP akun Google Ads (Bio District, Permai Indah, dst):
 *   Google Ads → Tools → Bulk actions → Scripts → (+) New script → tempel seluruh isi file ini
 *   → Authorize → Preview (cek log) → Save → Frequency: Daily (atau Hourly).
 *
 * Yang dikirim: performa harian 30 hari terakhir per campaign & ad group (spend, impresi, klik, konversi)
 * + status campaign. CRM mendaftarkan campaign baru sendiri (⚡) dengan project sesuai nama akun Google Ads.
 * Versi 2 (Des 2026) — untuk Report Marketing: kata kunci, lokasi klik (kota), pangsa tayang pencarian
 * (impression share, posisi atas, hilang karena budget) dan biaya per jaringan (Search / Display / YouTube).
 * Bagian versi 2 dibungkus pengaman: bila salah satu gagal, data utama tetap terkirim.
 * Versi 3 (Des 2026) — penanda CRM otomatis: setiap campaign yang belum punya penanda di Final URL suffix
 * dipasangi crm_gcid={campaignid}. Skrip website (Google Tag Manager) membaca penanda ini dan menambahkan
 * "ref G<id campaign>" ke pesan tombol WhatsApp, sehingga chat dari iklan langsung tercatat ke campaign-nya di CRM.
 * Campaign baru ikut terpasang otomatis pada jadwal berikutnya — staf tidak perlu memasang kode apa pun.
 * Versi 4 (Des 2026) — materi iklan untuk Ringkasan Iklan di CRM: judul & deskripsi iklan Search (RSA) dan
 * gambar + judul aset Performance Max / Demand Gen, supaya iklan Google tampil dengan materinya (tidak kosong).
 */

// 1) Alamat CRM — samakan dengan alamat yang dipakai membuka CRM di browser
var CRM_URL = 'https://crm-sales-chl.vercel.app/api/gads-push';
// 2) Kunci — samakan PERSIS dengan env GADS_PUSH_SECRET di Vercel
var KUNCI = 'GANTI_DENGAN_GADS_PUSH_SECRET';
// 3) Berapa hari ke belakang yang dikirim ulang (angka Google bisa berubah beberapa hari setelah tayang)
var HARI = 30;

// 4) Penanda CRM di URL iklan (versi 3). Ubah ke false bila ingin menonaktifkan pemasangan otomatis.
var PASANG_PENANDA = true;
var PENANDA = 'crm_gcid={campaignid}';

function main() {
  if (PASANG_PENANDA) { try { pasangPenanda(); } catch (e) { Logger.log('Penanda CRM dilewati — ' + e); } }
  var akun = AdsApp.currentAccount();
  var tz = akun.getTimeZone();
  var sampai = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  var dari = Utilities.formatDate(new Date(Date.now() - (HARI - 1) * 86400000), tz, 'yyyy-MM-dd');
  var rentang = "segments.date BETWEEN '" + dari + "' AND '" + sampai + "'";

  // Status semua campaign
  var campaigns = [];
  var itC = AdsApp.search('SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type FROM campaign');
  while (itC.hasNext()) {
    var c = itC.next();
    campaigns.push({ id: String(c.campaign.id), nama: c.campaign.name, status: c.campaign.status, tipe: c.campaign.advertisingChannelType });
  }

  // Performa per ad group (Search, Display, Video, dll)
  var rows = [], punyaAdGroup = {};
  var itA = AdsApp.search('SELECT segments.date, campaign.id, campaign.name, ad_group.id, ad_group.name, metrics.cost_micros, ' +
    'metrics.impressions, metrics.clicks, metrics.conversions FROM ad_group WHERE ' + rentang + ' AND metrics.impressions > 0');
  while (itA.hasNext()) {
    var r = itA.next();
    punyaAdGroup[String(r.campaign.id)] = true;
    rows.push(baris(r, String(r.adGroup.id), r.adGroup.name));
  }
  // Campaign tanpa ad group (Performance Max, dll) diambil di level campaign
  var itP = AdsApp.search('SELECT segments.date, campaign.id, campaign.name, metrics.cost_micros, metrics.impressions, ' +
    'metrics.clicks, metrics.conversions FROM campaign WHERE ' + rentang + ' AND metrics.impressions > 0');
  while (itP.hasNext()) {
    var p = itP.next();
    if (!punyaAdGroup[String(p.campaign.id)]) rows.push(baris(p, '', ''));
  }

  // ---- Versi 2: rincian untuk Report Marketing ----
  var rinci = [], galat = [];
  // Kata kunci (Search) per hari
  coba('kata kunci', function () {
    var it = AdsApp.search('SELECT segments.date, campaign.name, ad_group_criterion.keyword.text, metrics.impressions, metrics.clicks, ' +
      'metrics.cost_micros, metrics.conversions FROM keyword_view WHERE ' + rentang + ' AND metrics.impressions > 0');
    while (it.hasNext()) { var r = it.next();
      rinci.push(rb(r, 'kata', r.adGroupCriterion.keyword.text)); }
  });
  // Lokasi (kota) per hari
  coba('lokasi', function () {
    var kota = [], it = AdsApp.search('SELECT segments.date, campaign.name, segments.geo_target_city, metrics.impressions, metrics.clicks, ' +
      'metrics.cost_micros, metrics.conversions FROM geographic_view WHERE ' + rentang + ' AND metrics.impressions > 0');
    while (it.hasNext()) { var r = it.next(); var g = r.segments.geoTargetCity || ''; if (!g) continue; kota.push([r, g]); }
    var nama = {}, unik = {};
    kota.forEach(function (x) { unik[x[1]] = true; });
    var daftar = Object.keys(unik);
    for (var i = 0; i < daftar.length; i += 200) {
      var it2 = AdsApp.search("SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.resource_name IN ('" +
        daftar.slice(i, i + 200).join("','") + "')");
      while (it2.hasNext()) { var g2 = it2.next(); nama[g2.geoTargetConstant.resourceName] = g2.geoTargetConstant.name; }
    }
    kota.forEach(function (x) { rinci.push(rb(x[0], 'lokasi', nama[x[1]] || x[1])); });
  });
  // Pangsa tayang pencarian per campaign per hari (hanya campaign Search)
  coba('pangsa tayang', function () {
    var it = AdsApp.search('SELECT segments.date, campaign.name, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions, ' +
      'metrics.search_impression_share, metrics.search_top_impression_share, metrics.search_absolute_top_impression_share, ' +
      'metrics.search_budget_lost_impression_share FROM campaign WHERE ' + rentang + " AND campaign.advertising_channel_type = 'SEARCH' AND metrics.impressions > 0");
    while (it.hasNext()) { var r = it.next(), m = r.metrics, b = rb(r, 'share', '-');
      b.is = angka(m.searchImpressionShare); b.top = angka(m.searchTopImpressionShare); b.abs_top = angka(m.searchAbsoluteTopImpressionShare);
      b.hilang_budget = angka(m.searchBudgetLostImpressionShare); rinci.push(b); }
  });
  // Biaya per jaringan (Search, Display, YouTube, mitra pencarian)
  coba('jaringan', function () {
    var it = AdsApp.search('SELECT segments.date, campaign.name, segments.ad_network_type, metrics.impressions, metrics.clicks, metrics.cost_micros, ' +
      'metrics.conversions FROM campaign WHERE ' + rentang + ' AND metrics.impressions > 0');
    while (it.hasNext()) { var r = it.next(); rinci.push(rb(r, 'jaringan', String(r.segments.adNetworkType || '-'))); }
  });
  // ---- Versi 4: materi iklan (judul, deskripsi, gambar) ----
  var kreatif = {};
  function kr(camp, grup, jenis) { var k = camp + '|' + grup; return kreatif[k] || (kreatif[k] = { campaign: camp, grup: grup, jenis: jenis, judul: [], deskripsi: [], gambar: [], url: '' }); }
  function tambah(arr, v, maks) { v = String(v || '').trim(); if (v && arr.indexOf(v) < 0 && arr.length < maks) arr.push(v); }
  coba('materi search', function () {
    var it = AdsApp.search("SELECT campaign.name, ad_group.name, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, " +
      "ad_group_ad.ad.final_urls FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED' AND campaign.status != 'REMOVED' AND ad_group_ad.ad.type = 'RESPONSIVE_SEARCH_AD'");
    while (it.hasNext()) { var r = it.next(), ad = r.adGroupAd.ad, rsa = ad.responsiveSearchAd || {}, x = kr(r.campaign.name, r.adGroup.name, 'search');
      (rsa.headlines || []).forEach(function (h) { tambah(x.judul, h.text, 15); });
      (rsa.descriptions || []).forEach(function (d) { tambah(x.deskripsi, d.text, 4); });
      if (!x.url && ad.finalUrls && ad.finalUrls.length) x.url = ad.finalUrls[0]; }
  });
  coba('materi pmax', function () {
    var it = AdsApp.search("SELECT campaign.name, asset_group.name, asset_group_asset.field_type, asset.type, asset.text_asset.text, asset.image_asset.full_size.url " +
      "FROM asset_group_asset WHERE asset_group_asset.status != 'REMOVED' AND campaign.status != 'REMOVED'");
    while (it.hasNext()) { var r = it.next(), f = String(r.assetGroupAsset.fieldType || ''), a = r.asset || {}, x = kr(r.campaign.name, r.assetGroup.name, 'pmax');
      if (a.type === 'IMAGE' && a.imageAsset && a.imageAsset.fullSize && a.imageAsset.fullSize.url) tambah(x.gambar, a.imageAsset.fullSize.url, 6);
      else if (/HEADLINE/.test(f) && a.textAsset) tambah(x.judul, a.textAsset.text, 15);
      else if (/DESCRIPTION/.test(f) && a.textAsset) tambah(x.deskripsi, a.textAsset.text, 4); }
  });
  coba('materi demand gen', function () {
    var it = AdsApp.search("SELECT campaign.name, ad_group.name, ad_group_ad.ad.demand_gen_multi_asset_ad.headlines, ad_group_ad.ad.demand_gen_multi_asset_ad.descriptions, " +
      "ad_group_ad.ad.demand_gen_multi_asset_ad.marketing_images, ad_group_ad.ad.final_urls FROM ad_group_ad WHERE ad_group_ad.status = 'ENABLED' AND campaign.status != 'REMOVED' " +
      "AND ad_group_ad.ad.type = 'DEMAND_GEN_MULTI_ASSET_AD'");
    var nama = {};
    while (it.hasNext()) { var r = it.next(), ad = r.adGroupAd.ad, dg = ad.demandGenMultiAssetAd || {}, x = kr(r.campaign.name, r.adGroup.name, 'demand_gen');
      (dg.headlines || []).forEach(function (h) { tambah(x.judul, h.text, 15); });
      (dg.descriptions || []).forEach(function (d) { tambah(x.deskripsi, d.text, 4); });
      (dg.marketingImages || []).forEach(function (m) { if (m.asset) { x.gambarRes = x.gambarRes || []; if (x.gambarRes.length < 6) x.gambarRes.push(m.asset); nama[m.asset] = true; } });
      if (!x.url && ad.finalUrls && ad.finalUrls.length) x.url = ad.finalUrls[0]; }
    var res = Object.keys(nama), urlAset = {};
    for (var i = 0; i < res.length; i += 100) {
      var it2 = AdsApp.search("SELECT asset.resource_name, asset.image_asset.full_size.url FROM asset WHERE asset.resource_name IN ('" + res.slice(i, i + 100).join("','") + "')");
      while (it2.hasNext()) { var g = it2.next(); if (g.asset.imageAsset && g.asset.imageAsset.fullSize) urlAset[g.asset.resourceName] = g.asset.imageAsset.fullSize.url; }
    }
    Object.keys(kreatif).forEach(function (k) { var x = kreatif[k]; (x.gambarRes || []).forEach(function (rn) { if (urlAset[rn]) tambah(x.gambar, urlAset[rn], 6); }); delete x.gambarRes; });
  });
  function coba(nama, f) { try { f(); } catch (e) { galat.push(nama + ': ' + e); Logger.log('Lewati ' + nama + ' — ' + e); } }

  var kiriman = {
    akun: { id: akun.getCustomerId(), nama: akun.getName() },
    dari: dari, sampai: sampai, campaigns: campaigns, rows: rows, rinci: rinci, versi: 4, galat: galat,
    kreatif: Object.keys(kreatif).map(function (k) { return kreatif[k]; })
  };
  var res = UrlFetchApp.fetch(CRM_URL, {
    method: 'post', contentType: 'application/json', headers: { 'x-crm-key': KUNCI },
    payload: JSON.stringify(kiriman), muteHttpExceptions: true
  });
  Logger.log('CRM menjawab ' + res.getResponseCode() + ': ' + res.getContentText());
  if (res.getResponseCode() !== 200) throw new Error('Gagal kirim ke CRM: ' + res.getContentText());
}

function baris(r, adgroupId, adgroup) {
  return {
    tgl: r.segments.date,
    campaign_id: String(r.campaign.id), campaign: r.campaign.name,
    adgroup_id: adgroupId, adgroup: adgroup,
    spend: Number(r.metrics.costMicros || 0) / 1e6,
    impresi: Number(r.metrics.impressions || 0),
    klik: Number(r.metrics.clicks || 0),
    hasil: Math.round(Number(r.metrics.conversions || 0))
  };
}

// Baris rincian (kata kunci / lokasi / pangsa tayang / jaringan)
function rb(r, jenis, kunci) {
  return {
    tgl: r.segments.date, campaign: r.campaign.name, jenis: jenis, kunci: String(kunci || '-').slice(0, 200),
    impresi: Number(r.metrics.impressions || 0), klik: Number(r.metrics.clicks || 0),
    biaya: Number(r.metrics.costMicros || 0) / 1e6, konversi: Number(r.metrics.conversions || 0)
  };
}
// Pangsa tayang dari Google bisa berupa angka 0–1 atau teks "< 10%"
function angka(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v;
  var s = String(v).replace('%', '').replace('<', '').replace('>', '').trim();
  var n = Number(s); if (isNaN(n)) return null;
  return n > 1 ? n / 100 : n;
}

// Pasang penanda CRM di Final URL suffix tiap campaign yang belum punya (suffix lama tetap dipertahankan)
function pasangPenanda() {
  var jenis = [['Search/Display', function () { return AdsApp.campaigns(); }],
    ['Performance Max', function () { return AdsApp.performanceMaxCampaigns(); }],
    ['Video', function () { return AdsApp.videoCampaigns(); }]];
  var n = 0;
  jenis.forEach(function (j) {
    try {
      var it = j[1]().withCondition("campaign.status != 'REMOVED'").get();
      while (it.hasNext()) {
        var c = it.next(), u = c.urls(), lama = u.getFinalUrlSuffix() || '';
        if (lama.indexOf('crm_gcid') !== -1) continue;
        u.setFinalUrlSuffix(lama ? lama + '&' + PENANDA : PENANDA); n++;
        Logger.log('Penanda CRM dipasang: ' + c.getName());
      }
    } catch (e) { Logger.log('Penanda ' + j[0] + ' dilewati — ' + e); }
  });
  Logger.log('Penanda CRM baru dipasang di ' + n + ' campaign');
}
