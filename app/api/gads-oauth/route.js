import { randomBytes } from 'crypto';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { bolehDigital } from '@/lib/digital-akses';
import { catat } from '@/lib/log';
import { klien, SCOPE, tukarKode, simpanSambungan } from '@/lib/google-ads';

export const dynamic = 'force-dynamic';

// Sambungkan Google Ads (OAuth) — khusus akun Head of Sales & Marketing.
// /api/gads-oauth            → dialihkan ke halaman izin Google
// /api/gads-oauth?code=…     → kembali dari Google: simpan refresh token di server, lalu kembali ke Digital Marketing
const KUKI = 'gads_state';
const balik = (asal, hasil, pesan) => Response.redirect(`${asal}/digital?google=${hasil}${pesan ? '&pesan=' + encodeURIComponent(String(pesan).slice(0, 200)) : ''}`, 302);

export async function GET(req) {
  const url = new URL(req.url), host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host;
  const asal = (host.startsWith('localhost') ? 'http://' : 'https://') + host, redirect_uri = asal + '/api/gads-oauth';
  const { user, err } = await requireUser('manager');
  if (err || !bolehDigital(user)) return balik(asal, 'gagal', 'Hanya akun Head of Sales & Marketing yang bisa menyambungkan Google Ads');

  const q = url.searchParams;
  if (q.get('error')) return balik(asal, 'gagal', q.get('error') === 'access_denied' ? 'Izin dibatalkan di halaman Google' : q.get('error'));

  if (!q.get('code')) {
    const k = await klien(db());
    if (!k.secret) return balik(asal, 'gagal', 'File JSON client Google belum dipasang');
    const state = randomBytes(16).toString('hex');
    const tujuan = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: k.id, redirect_uri, response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state });
    return new Response(null, { status: 302, headers: { Location: tujuan,
      'Set-Cookie': `${KUKI}=${state}; Path=/api/gads-oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
  }

  const kuki = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(KUKI + '='))?.slice(KUKI.length + 1);
  if (!kuki || kuki !== q.get('state')) return balik(asal, 'gagal', 'Sesi sambungan kedaluwarsa — ulangi klik Sambungkan Google Ads');
  try {
    const sql = db();
    const t = await tukarKode(sql, q.get('code'), redirect_uri);
    if (!t.refresh_token) return balik(asal, 'gagal', 'Google tidak memberi refresh token — ulangi Sambungkan Google Ads');
    await simpanSambungan(sql, { refresh_token: t.refresh_token, email: t.email, oleh: user.name, cakupan: t.cakupan });
    await catat(sql, { user, aksi: 'Update', modul: 'Digital Marketing', detail: 'Sambungkan Google Ads' + (t.email ? ' — ' + t.email : ''), req });
    const r = balik(asal, 'ok');
    return new Response(null, { status: 302, headers: { Location: r.headers.get('Location'), 'Set-Cookie': `${KUKI}=; Path=/api/gads-oauth; Max-Age=0` } });
  } catch (e) { return balik(asal, 'gagal', e.message); }
}
