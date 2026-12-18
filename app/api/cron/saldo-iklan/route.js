import { db } from '@/lib/db';
import { kirimPush } from '@/lib/push';
import { ringkasSaldo } from '@/lib/saldo-iklan';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Pengingat saldo iklan — dipanggil Vercel Cron tiap 01:30 UTC (= 08:30 WIB), lihat vercel.json.
// Kirim notifikasi ke akun Head of Sales & Marketing bila ada akun iklan yang harus segera diajukan refill,
// saldonya hampir habis, akunnya nonaktif, atau iklannya tidak jalan kemarin padahal ada budget aktif.
// Tes manual: /api/cron/saldo-iklan?key=SETUP_KEY (&kirim=0 untuk lihat saja tanpa mengirim)
export async function GET(req) {
  const url = new URL(req.url);
  const auth = req.headers.get('authorization') || '';
  const okCron = process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`;
  const okVercelCron = !process.env.CRON_SECRET && req.headers.get('x-vercel-cron');
  const okManual = process.env.SETUP_KEY && url.searchParams.get('key') === process.env.SETUP_KEY;
  if (!okCron && !okVercelCron && !okManual) return Response.json({ error: 'Tidak diizinkan' }, { status: 401 });

  const sql = db();
  const r = await ringkasSaldo(sql);
  const rp = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const nama = a => `${a.platform === 'meta' ? 'Meta' : 'Google'} ${a.project || a.nama || a.id}`;
  const baris = [];
  for (const a of r.akun) {
    if (a.status === 'merah' || a.status === 'kuning') baris.push(`${a.status === 'merah' ? '🔴' : '🟡'} ${nama(a)}: ${a.pesan}${a.saldo != null ? ' Saldo ' + rp(a.saldo) + (a.ambang ? ' (ajukan saat ≤ ' + rp(a.ambang) + ')' : '') + '.' : ''} ${a.refill ? 'Saran refill ' + rp(a.refill) + '.' : ''}${a.olehBatas && a.naikBatas ? ' Naikkan batas belanja akun ±' + rp(a.naikBatas) + '.' : ''}`);
    else if (a.henti) baris.push(`⚠️ ${nama(a)}: iklan tidak jalan kemarin (Rp0) padahal budget aktif ${rp(a.budgetHarian)}/hari — cek saldo/pembayaran.`);
  }
  let terkirim = 0;
  if (baris.length && url.searchParams.get('kirim') !== '0') {
    const u = await sql`SELECT username FROM users WHERE role = 'manager' AND active = true AND (name ILIKE '%andriawan%' OR username ILIKE '%andriawan%')`.catch(() => []);
    if (u.length) terkirim = await kirimPush(sql, { usernames: u.map(x => x.username) },
      { judul: 'Saldo iklan perlu perhatian', isi: baris.join('\n').slice(0, 900), url: '/digital?tab=saldo', tag: 'saldo-iklan' });
  }
  return Response.json({ ok: true, hariIni: r.hariIni, peringatan: baris, terkirim });
}
