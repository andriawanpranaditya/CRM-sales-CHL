// ===== Pasang iklan Google Ads dari CRM (Digital Marketing → Pasang Iklan Baru → Google) =====
// Dua bentuk (sesuai kampanye yang ada di akun BIO District):
//   search — Responsive Search Ad ke ad group yang ada, atau ad group baru (+ kata kunci) di kampanye Search
//   pmax   — asset group baru (gambar, video YouTube, teks) di kampanye Performance Max
// "Cek" = permintaan yang sama dengan validateOnly (Google memeriksa tanpa membuat apa pun). "Tayangkan" = dibuat sungguhan.
// Iklan baru selalu ikut peninjauan kebijakan Google seperti iklan yang dipasang dari Google Ads biasa.
import { gads, cari } from '@/lib/google-ads';

const angka = v => String(v || '').replace(/[^0-9]/g, '');
const bersih = (arr, maks) => (Array.isArray(arr) ? arr : []).map(t => String(t || '').replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, maks);
// Panjang teks versi Google: huruf lebar (CJK dsb.) dihitung 2
export const panjangG = t => [...String(t || '')].reduce((n, c) => n + (/[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(c) ? 2 : 1), 0);
export const BATAS_G = { judul: 30, judulPanjang: 90, deskripsi: 90, deskripsiPendek: 60, path: 15, namaBisnis: 25 };

function cekTeks(daftar, nama, min, maks, panjangMaks) {
  if (daftar.length < min) throw new Error(`${nama}: minimal ${min} (baru ${daftar.length})`);
  if (daftar.length > maks) throw new Error(`${nama}: maksimal ${maks}`);
  const lebih = daftar.find(t => panjangG(t) > panjangMaks);
  if (lebih) throw new Error(`${nama} "${lebih}" lebih dari ${panjangMaks} karakter (${panjangG(lebih)})`);
  const dobel = daftar.find((t, i) => daftar.findIndex(x => x.toLowerCase() === t.toLowerCase()) !== i);
  if (dobel) throw new Error(`${nama} "${dobel}" ditulis dua kali`);
}
function cekUrl(u) {
  let x; try { x = new URL(String(u || '').trim()); } catch { throw new Error('Alamat tujuan (URL) tidak valid'); }
  if (!/^https?:$/.test(x.protocol)) throw new Error('Alamat tujuan harus diawali https://');
  return x.toString();
}
// "kata"  → frasa · [kata] → persis · kata → luas
function kataKunci(baris) {
  return bersih(String(baris || '').split(/\n|,/), 200).map(k => {
    if (/^\[.+\]$/.test(k)) return { text: k.slice(1, -1).trim(), matchType: 'EXACT' };
    if (/^".+"$/.test(k)) return { text: k.slice(1, -1).trim(), matchType: 'PHRASE' };
    return { text: k, matchType: 'BROAD' };
  }).filter(k => k.text && k.text.length <= 80);
}
export function idYoutube(u) {
  const s = String(u || '').trim();
  const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/) || s.match(/^([\w-]{11})$/);
  return m ? m[1] : '';
}

// Kampanye Search & Performance Max yang bisa diisi iklan baru (baca saja)
export async function tempatGoogle(sql, akun) {
  const id = angka(akun);
  const camp = await cari(sql, id, `SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, campaign.brand_guidelines_enabled,
    campaign_budget.amount_micros, campaign.primary_status FROM campaign
    WHERE campaign.status != 'REMOVED' AND campaign.advertising_channel_type IN ('SEARCH', 'PERFORMANCE_MAX') ORDER BY campaign.status, campaign.name`);
  const grup = await cari(sql, id, `SELECT ad_group.id, ad_group.name, ad_group.status, campaign.id FROM ad_group
    WHERE ad_group.status != 'REMOVED' AND campaign.status != 'REMOVED' AND campaign.advertising_channel_type = 'SEARCH'`).catch(() => []);
  const aset = await cari(sql, id, `SELECT asset_group.id, asset_group.name, asset_group.status, asset_group.final_urls, campaign.id FROM asset_group
    WHERE asset_group.status != 'REMOVED' AND campaign.status != 'REMOVED'`).catch(() => []);
  return camp.map(r => ({
    id: r.campaign.id, nama: r.campaign.name, status: r.campaign.status, statusUtama: r.campaign.primaryStatus || '',
    jenis: r.campaign.advertisingChannelType === 'SEARCH' ? 'search' : 'pmax', pedomanMerek: !!r.campaign.brandGuidelinesEnabled,
    budget: Math.round(Number(r.campaignBudget?.amountMicros || 0) / 1e6),
    grup: grup.filter(g => g.campaign.id === r.campaign.id).map(g => ({ id: g.adGroup.id, nama: g.adGroup.name, status: g.adGroup.status })),
    aset: aset.filter(g => g.campaign.id === r.campaign.id).map(g => ({ id: g.assetGroup.id, nama: g.assetGroup.name, status: g.assetGroup.status, url: g.assetGroup.finalUrls?.[0] || '' })),
  }));
}

// Unggah satu gambar jadi aset (dipanggil per gambar dari browser) → resource name aset
export async function unggahGambarG(sql, akun, { data, nama }) {
  const b64 = String(data || '').replace(/^data:image\/\w+;base64,/, '');
  if (!b64) throw new Error('Gambar kosong');
  if (b64.length * 0.75 > 5 * 1024 * 1024) throw new Error('Gambar lebih dari 5 MB');
  const id = angka(akun);
  const j = await gads(sql, `customers/${id}/assets:mutate`, { method: 'POST', body: { operations: [{ create: {
    name: String(nama || 'CRM ' + new Date().toISOString()).slice(0, 120), type: 'IMAGE', imageAsset: { data: b64 } } }] } });
  return j.results?.[0]?.resourceName;
}

// Aset merek (nama bisnis + logo) diambil dari asset group lain di kampanye yang sama
async function asetMerek(sql, id, campId) {
  const r = await cari(sql, id, `SELECT asset_group_asset.asset, asset_group_asset.field_type, asset_group.id FROM asset_group_asset
    WHERE campaign.id = ${angka(campId)} AND asset_group_asset.field_type IN ('BUSINESS_NAME', 'LOGO', 'LANDSCAPE_LOGO') AND asset_group_asset.status != 'REMOVED'`);
  const satu = {}; for (const x of r) { const f = x.assetGroupAsset.fieldType; (satu[f] ||= new Set()).add(x.assetGroupAsset.asset); }
  return Object.fromEntries(Object.entries(satu).map(([k, v]) => [k, [...v].slice(0, k === 'BUSINESS_NAME' ? 1 : 5)]));
}

// Susun operasi mutate + ringkasan; dipakai Cek (validateOnly) & Tayangkan
export async function susunGoogle(sql, b, batasHarian) {
  const id = angka(b.akun); if (!id) throw new Error('Akun Google Ads belum dipilih');
  const tempat = await tempatGoogle(sql, id);
  const camp = tempat.find(c => c.id === angka(b.kampanye)); if (!camp) throw new Error('Kampanye tidak ditemukan / bukan Search atau Performance Max');
  const C = `customers/${id}`, ops = [], ringkas = { kampanye: camp.nama, jenis: camp.jenis };
  const url = cekUrl(b.url);

  if (b.nyalakanKampanye && camp.status !== 'ENABLED') {
    if (batasHarian && camp.budget > batasHarian) throw new Error(`Anggaran kampanye Rp${camp.budget.toLocaleString('id-ID')}/hari di atas batas pengaman Rp${batasHarian.toLocaleString('id-ID')} — ubah di Google Ads atau naikkan batas`);
    ops.push({ campaignOperation: { update: { resourceName: `${C}/campaigns/${camp.id}`, status: 'ENABLED' }, updateMask: 'status' } });
    ringkas.nyalakan = true;
  }

  if (camp.jenis === 'search') {
    const judul = bersih(b.judul, 15), desk = bersih(b.deskripsi, 4);
    cekTeks(judul, 'Judul', 3, 15, BATAS_G.judul); cekTeks(desk, 'Deskripsi', 2, 4, BATAS_G.deskripsi);
    const p1 = String(b.path1 || '').trim().replace(/\s+/g, '-'), p2 = String(b.path2 || '').trim().replace(/\s+/g, '-');
    if (panjangG(p1) > 15 || panjangG(p2) > 15) throw new Error('Path tampilan maksimal 15 karakter');
    if (p2 && !p1) throw new Error('Isi path 1 dulu sebelum path 2');
    let grup;
    if (b.grup === 'baru') {
      const nama = String(b.namaGrup || '').trim(); if (!nama) throw new Error('Nama ad group baru belum diisi');
      if (camp.grup.some(g => g.nama.toLowerCase() === nama.toLowerCase())) throw new Error(`Ad group "${nama}" sudah ada di kampanye ini`);
      const kk = kataKunci(b.kataKunci); if (!kk.length) throw new Error('Ad group baru butuh minimal 1 kata kunci');
      grup = `${C}/adGroups/-1`;
      ops.push({ adGroupOperation: { create: { resourceName: grup, campaign: `${C}/campaigns/${camp.id}`, name: nama.slice(0, 255), status: 'ENABLED', type: 'SEARCH_STANDARD' } } });
      kk.forEach(k => ops.push({ adGroupCriterionOperation: { create: { adGroup: grup, status: 'ENABLED', keyword: k } } }));
      ringkas.grupBaru = nama; ringkas.kataKunci = kk.length;
    } else {
      const g = camp.grup.find(x => x.id === angka(b.grup)); if (!g) throw new Error('Pilih ad group tujuan');
      grup = `${C}/adGroups/${g.id}`; ringkas.grup = g.nama;
    }
    ops.push({ adGroupAdOperation: { create: { adGroup: grup, status: 'ENABLED', ad: { finalUrls: [url],
      responsiveSearchAd: { headlines: judul.map(text => ({ text })), descriptions: desk.map(text => ({ text })), ...(p1 ? { path1: p1 } : {}), ...(p2 ? { path2: p2 } : {}) } } } } });
    ringkas.judul = judul.length; ringkas.deskripsi = desk.length;
    return { id, ops, ringkas, camp };
  }

  // ---- Performance Max: asset group baru ----
  const nama = String(b.namaGrup || '').trim(); if (!nama) throw new Error('Nama asset group belum diisi');
  if (camp.aset.some(g => g.nama.toLowerCase() === nama.toLowerCase())) throw new Error(`Asset group "${nama}" sudah ada di kampanye ini`);
  const judul = bersih(b.judul, 15), jp = bersih(b.judulPanjang, 5), desk = bersih(b.deskripsi, 5);
  cekTeks(judul, 'Judul', 3, 15, BATAS_G.judul); cekTeks(jp, 'Judul panjang', 1, 5, BATAS_G.judulPanjang); cekTeks(desk, 'Deskripsi', 2, 5, BATAS_G.deskripsi);
  if (!desk.some(t => panjangG(t) <= BATAS_G.deskripsiPendek)) throw new Error('Minimal satu deskripsi harus ≤ 60 karakter');
  const gambar = (Array.isArray(b.gambar) ? b.gambar : []).filter(g => /^customers\/\d+\/assets\/\d+$/.test(g?.aset || '') && ['MARKETING_IMAGE', 'SQUARE_MARKETING_IMAGE', 'PORTRAIT_MARKETING_IMAGE'].includes(g.jenis));
  if (!gambar.some(g => g.jenis === 'MARKETING_IMAGE')) throw new Error('Butuh minimal 1 gambar lanskap (1,91:1)');
  if (!gambar.some(g => g.jenis === 'SQUARE_MARKETING_IMAGE')) throw new Error('Butuh minimal 1 gambar persegi (1:1)');
  const yt = [...new Set(bersih(b.youtube, 5).map(idYoutube).filter(Boolean))];

  const ag = `${C}/assetGroups/-1`; let tmp = -10;
  ops.push({ assetGroupOperation: { create: { resourceName: ag, campaign: `${C}/campaigns/${camp.id}`, name: nama.slice(0, 255), finalUrls: [url], status: 'ENABLED' } } });
  const tautan = (asset, fieldType) => ops.push({ assetGroupAssetOperation: { create: { assetGroup: ag, asset, fieldType } } });
  const teks = (text, fieldType) => { const rn = `${C}/assets/${tmp--}`; ops.splice(ops.findIndex(o => o.assetGroupOperation), 0, { assetOperation: { create: { resourceName: rn, textAsset: { text } } } }); tautan(rn, fieldType); };
  judul.forEach(t => teks(t, 'HEADLINE')); jp.forEach(t => teks(t, 'LONG_HEADLINE')); desk.forEach(t => teks(t, 'DESCRIPTION'));
  gambar.forEach(g => tautan(g.aset, g.jenis));
  yt.forEach(v => { const rn = `${C}/assets/${tmp--}`; ops.splice(ops.findIndex(o => o.assetGroupOperation), 0, { assetOperation: { create: { resourceName: rn, name: 'YouTube ' + v, youtubeVideoAsset: { youtubeVideoId: v } } } }); tautan(rn, 'YOUTUBE_VIDEO'); });
  if (!camp.pedomanMerek) { // kampanye lama: nama bisnis & logo dipasang per asset group → salin dari asset group yang sudah ada
    const m = await asetMerek(sql, id, camp.id);
    if (!m.BUSINESS_NAME?.length || !m.LOGO?.length) throw new Error('Nama bisnis / logo tidak ditemukan di asset group lain kampanye ini — tambahkan dulu lewat Google Ads');
    m.BUSINESS_NAME.forEach(a => tautan(a, 'BUSINESS_NAME')); m.LOGO.forEach(a => tautan(a, 'LOGO')); (m.LANDSCAPE_LOGO || []).forEach(a => tautan(a, 'LANDSCAPE_LOGO'));
  }
  Object.assign(ringkas, { grupBaru: nama, judul: judul.length, judulPanjang: jp.length, deskripsi: desk.length, gambar: gambar.length, video: yt.length });
  return { id, ops, ringkas, camp };
}

export async function kirimGoogle(sql, susun, cekSaja) {
  const j = await gads(sql, `customers/${susun.id}/googleAds:mutate`, { method: 'POST', body: { mutateOperations: susun.ops, validateOnly: !!cekSaja } });
  const hasil = (j.mutateOperationResponses || []).map(r => Object.values(r)[0]?.resourceName).filter(Boolean);
  return { hasil };
}
