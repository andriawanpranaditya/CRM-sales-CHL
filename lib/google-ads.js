// ===== Google Ads API — sambungan dari CRM (Digital Marketing) =====
// Akses API dikelola lewat Google Cloud project "CRM Bio District" (developer token sudah dihapus Google sejak 9 Sep 2026).
// Kredensial OAuth client ("CRM Sales CHL") dipasang dari CRM: unggah file JSON client di Digital Marketing → Riwayat & Pengaturan.
// Disimpan di tabel gads_klien (server saja; client secret tidak pernah dikirim balik ke browser). Env bila diisi mengalahkan tabel:
//   GOOGLE_ADS_CLIENT_ID · GOOGLE_ADS_CLIENT_SECRET
//   GOOGLE_ADS_LOGIN_CUSTOMER_ID  akun manager (bawaan 632-680-6717 "Bio District")
//   GOOGLE_ADS_CUSTOMER_ID    akun iklan, bisa beberapa dipisah koma (bawaan 198-956-7256 "BIO District")
//   GOOGLE_ADS_API_VERSION    bawaan v26 · GOOGLE_ADS_DEVELOPER_TOKEN (opsional, hanya bila suatu saat diminta lagi)
// Refresh token hasil "Sambungkan Google Ads" disimpan di tabel gads_oauth (BUKAN di tabel settings, karena settings dibaca semua akun).

const ID_BAWAAN = '1026067656553-mj2hsc0jlf2o7jica8cthe9ga6fa2n37.apps.googleusercontent.com';
const angka = v => String(v || '').replace(/[^0-9]/g, '');
export const LOGIN_ID = () => angka(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || '6326806717');
export const AKUN_IKLAN = () => (process.env.GOOGLE_ADS_CUSTOMER_ID || '1989567256').split(',').map(angka).filter(Boolean);
const VER = () => process.env.GOOGLE_ADS_API_VERSION || 'v26';
// adwords = kelola iklan · gmail.readonly = baca email konfirmasi pembayaran Google Ads (top-up otomatis di Saldo & Budget)
export const SCOPE = 'https://www.googleapis.com/auth/adwords https://www.googleapis.com/auth/gmail.readonly openid email';
export const SCOPE_GMAIL = 'https://www.googleapis.com/auth/gmail.readonly';
export const formatId = id => String(id).replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');

async function siapkanKlien(sql) {
  await sql`CREATE TABLE IF NOT EXISTS gads_klien (id int PRIMARY KEY DEFAULT 1, client_id text NOT NULL, client_secret text NOT NULL, oleh text, updated_at timestamptz DEFAULT now())`;
}
// { id, secret, sumber } — secret hanya dipakai di server
export async function klien(sql) {
  if (process.env.GOOGLE_ADS_CLIENT_SECRET) return { id: process.env.GOOGLE_ADS_CLIENT_ID || ID_BAWAAN, secret: process.env.GOOGLE_ADS_CLIENT_SECRET, sumber: 'env Vercel' };
  await siapkanKlien(sql);
  const [r] = await sql`SELECT client_id, client_secret, oleh, updated_at FROM gads_klien WHERE id = 1`;
  return r ? { id: r.client_id, secret: r.client_secret, sumber: 'file JSON', oleh: r.oleh, sejak: r.updated_at } : { id: process.env.GOOGLE_ADS_CLIENT_ID || ID_BAWAAN, secret: '', sumber: '' };
}
// Isi file JSON yang diunduh dari Google Cloud (bentuk {"web":{...}} atau {"installed":{...}})
export async function simpanKlien(sql, json, oleh) {
  let j = json; if (typeof j === 'string') { try { j = JSON.parse(j); } catch { throw new Error('File bukan JSON yang valid'); } }
  const k = j?.web || j?.installed || j || {};
  const id = String(k.client_id || '').trim(), secret = String(k.client_secret || '').trim();
  if (!/\.apps\.googleusercontent\.com$/.test(id) || !secret) throw new Error('File JSON tidak berisi client_id / client_secret OAuth Google');
  await siapkanKlien(sql);
  await sql`INSERT INTO gads_klien (id, client_id, client_secret, oleh, updated_at) VALUES (1, ${id}, ${secret}, ${oleh || null}, now())
            ON CONFLICT (id) DO UPDATE SET client_id = ${id}, client_secret = ${secret}, oleh = ${oleh || null}, updated_at = now()`;
  tokenCache = null;
  return { id };
}

export async function siapkanTabel(sql) {
  await sql`CREATE TABLE IF NOT EXISTS gads_oauth (id int PRIMARY KEY DEFAULT 1, refresh_token text NOT NULL, email text, oleh text, updated_at timestamptz DEFAULT now())`;
  await sql`ALTER TABLE gads_oauth ADD COLUMN IF NOT EXISTS cakupan text`;
}
export async function bacaSambungan(sql) {
  await siapkanTabel(sql);
  const [r] = await sql`SELECT refresh_token, email, oleh, updated_at, cakupan FROM gads_oauth WHERE id = 1`;
  return r || null;
}
export async function simpanSambungan(sql, { refresh_token, email, oleh, cakupan }) {
  await siapkanTabel(sql);
  await sql`INSERT INTO gads_oauth (id, refresh_token, email, oleh, updated_at, cakupan) VALUES (1, ${refresh_token}, ${email || null}, ${oleh || null}, now(), ${cakupan || null})
            ON CONFLICT (id) DO UPDATE SET refresh_token = ${refresh_token}, email = ${email || null}, oleh = ${oleh || null}, updated_at = now(), cakupan = ${cakupan || null}`;
  tokenCache = null;
}
export async function putuskan(sql) {
  await siapkanTabel(sql);
  const r = await bacaSambungan(sql);
  await sql`DELETE FROM gads_oauth WHERE id = 1`;
  tokenCache = null;
  if (r?.refresh_token) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(r.refresh_token), { method: 'POST' }); } catch {} }
}

// Tukar kode OAuth → token (dipakai halaman callback)
export async function tukarKode(sql, code, redirect_uri) {
  const k = await klien(sql);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: k.id, client_secret: k.secret, redirect_uri, grant_type: 'authorization_code' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Google menolak penukaran kode: ' + (j.error_description || j.error || r.status));
  let email = '';
  try { email = JSON.parse(Buffer.from(String(j.id_token || '').split('.')[1] || '', 'base64url').toString()).email || ''; } catch {}
  return { refresh_token: j.refresh_token, access_token: j.access_token, email, cakupan: j.scope || '' };
}

let tokenCache = null; // { token, habis }
async function aksesToken(sql) {
  if (tokenCache && tokenCache.habis > Date.now() + 60000) return tokenCache.token;
  const s = await bacaSambungan(sql);
  if (!s) throw new Error('Google Ads belum disambungkan — buka Digital Marketing → Riwayat & Pengaturan → Sambungkan Google Ads');
  const k = await klien(sql);
  if (!k.secret) throw new Error('File JSON client Google belum dipasang (Digital Marketing → Riwayat & Pengaturan)');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: k.id, client_secret: k.secret, refresh_token: s.refresh_token, grant_type: 'refresh_token' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'invalid_grant' ? 'Izin Google Ads sudah dicabut/kedaluwarsa — klik Sambungkan Google Ads lagi' : 'Gagal ambil akses Google: ' + (j.error_description || j.error || r.status));
  tokenCache = { token: j.access_token, habis: Date.now() + (Number(j.expires_in) || 3000) * 1000 };
  return tokenCache.token;
}

function pesanGalat(j, status) {
  const e = j?.error || j?.[0]?.error || {};
  const det = (e.details || []).flatMap(d => d.errors || []).map(x => x.message).filter(Boolean);
  return (det.length ? det.join(' · ') : e.message) || ('Google Ads API ' + status);
}
// Panggil Google Ads API (REST). path tanpa versi, mis. 'customers:listAccessibleCustomers' atau `customers/${id}/googleAds:search`
export async function gads(sql, path, { method = 'GET', body, login = LOGIN_ID() } = {}) {
  const token = await aksesToken(sql);
  const h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  if (login) h['login-customer-id'] = login;
  if (process.env.GOOGLE_ADS_DEVELOPER_TOKEN) h['developer-token'] = process.env.GOOGLE_ADS_DEVELOPER_TOKEN;
  const r = await fetch(`https://googleads.googleapis.com/${VER()}/${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(pesanGalat(j, r.status));
  return j;
}
// GAQL — semua halaman (maks 5)
export async function cari(sql, akun, query) {
  let out = [], pageToken;
  for (let i = 0; i < 5; i++) {
    const j = await gads(sql, `customers/${angka(akun)}/googleAds:search`, { method: 'POST', body: { query, ...(pageToken ? { pageToken } : {}) } });
    out = out.concat(j.results || []);
    if (!(pageToken = j.nextPageToken)) break;
  }
  return out;
}

// Gmail (baca saja) — dipakai untuk email konfirmasi pembayaran Google Ads. Perlu sambungan dengan izin gmail.readonly.
export async function bisaGmail(sql) { const s = await bacaSambungan(sql).catch(() => null); return !!(s && String(s.cakupan || '').includes(SCOPE_GMAIL)); }
export async function gmail(sql, path) {
  const token = await aksesToken(sql);
  const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + path, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Gmail: ' + (j.error?.message || r.status));
  return j;
}
