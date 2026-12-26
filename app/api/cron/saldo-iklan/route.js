import { db } from '@/lib/db';
import { kirimPush } from '@/lib/push';
import { ringkasSaldo } from '@/lib/saldo-iklan';
import { siapkanLog } from '@/lib/log';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store'; // tarikan cron tidak boleh memakai hasil fetch/query yang tersimpan (cache)
export const maxDuration = 60;

// Pengingat saldo iklan — dipanggil Vercel Cron tiap 01:30 UTC (= 08:30 WIB), lihat vercel.json.
// Notifikasi HANYA dikirim bila ada akun berstatus MERAH (ajukan refill sekarang / saldo hampir habis / akun nonaktif / batas belanja
// akun hampir tercapai) atau iklan berhenti kemarin padahal budget aktif. Kuning & hijau tidak dikirim (cukup terlihat di menu Saldo & Budget).
// Bila data Google Ads gagal terbaca dari API saat cron jalan, dihitung ulang sekali; bila tetap gagal, akun itu TIDAK dikirim sebagai merah
// (dicatat di Log Aktivitas sebagai "data belum terbaca"), supaya tidak ada peringatan merah palsu.
// Setiap kali cron jalan, isi yang dikirim / alasan tidak mengirim dicatat ke Log Aktivitas (modul "Saldo iklan").
// Tes manual: /api/cron/saldo-iklan?key=SETUP_KEY (&kirim=0 untuk lihat saja tanpa mengirim)
export async function GET(req) {
  const url = new URL(req.url);
  const auth = req.headers.get('authorization') || '';
  const okCron = process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`;
  const okVercelCron = !process.env.CRON_SECRET && req.headers.get('x-vercel-cron');
  const okManual = process.env.SETUP_KEY && url.searchParams.get('key') === process.env.SETUP_KEY;
  if (!okCron && !okVercelCron && !okManual) return Response.json({ error: 'Tidak diizinkan' }, { status: 401 });

  const sql = db();
  let r = await ringkasSaldo(sql);
  const gagalGoogle = x => x.akun.some(a => a.platform === 'google' && (a.galatApi || a.galat));
  if (gagalGoogle(r)) { await new Promise(t => setTimeout(t, 4000)); r = await ringkasSaldo(sql); }
  const rp = n => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  const nama = a => `${a.platform === 'meta' ? 'Meta' : 'Google'} ${a.project || a.nama || a.id}`;
  const baris = [], catatan = [];
  for (const a of r.akun) {
    const dataGagal = a.platform === 'google' && (a.galatApi || a.galat);
    if (dataGagal) { catatan.push(`${nama(a)}: data Google Ads belum terbaca (${String(a.galatApi || a.galat).slice(0, 120)}) — tidak dikirim`); continue; }
    if (a.status === 'merah') baris.push(`🔴 ${nama(a)}: ${a.pesan}${a.saldo != null ? ' Saldo ' + rp(a.saldo) + (a.ambang ? ' (ajukan saat ≤ ' + rp(a.ambang) + ')' : '') + '.' : ''} ${a.refill ? 'Saran refill ' + rp(a.refill) + '.' : ''}`.trim());
    else if (a.henti) baris.push(`🔴 ${nama(a)}: iklan tidak jalan kemarin (Rp0) padahal budget aktif ${rp(a.budgetHarian)}/hari — cek saldo/pembayaran.`);
    else catatan.push(`${nama(a)}: ${a.status}${a.saldo != null ? ' · saldo ' + rp(a.saldo) : ''}`);
  }
  let terkirim = 0;
  const kirim = baris.length && url.searchParams.get('kirim') !== '0';
  if (kirim) {
    const u = await sql`SELECT username FROM users WHERE role = 'manager' AND active = true AND (name ILIKE '%andriawan%' OR username ILIKE '%andriawan%')`.catch(() => []);
    if (u.length) terkirim = await kirimPush(sql, { usernames: u.map(x => x.username) },
      { judul: '🔴 Saldo iklan perlu tindakan', isi: baris.join('\n').slice(0, 900), url: '/digital?tab=saldo', tag: 'saldo-iklan' });
  }
  try {
    await siapkanLog(sql);
    const detail = (kirim ? `Notifikasi terkirim ke ${terkirim} perangkat: ` + baris.join(' | ') : 'Tidak ada akun merah — notifikasi tidak dikirim.')
      + (catatan.length ? ' · Lainnya: ' + catatan.join(' | ') : '');
    await sql`INSERT INTO activity_log (username, nama, role, aksi, modul, detail) VALUES ('cron', 'Pengingat otomatis', 'sistem', 'Notifikasi', 'Saldo iklan', ${detail.slice(0, 2000)})`;
  } catch (e) { console.error('log saldo', e); }
  return Response.json({ ok: true, hariIni: r.hariIni, peringatan: baris, lainnya: catatan, terkirim });
}
