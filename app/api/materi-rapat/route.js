import { readFile } from 'fs/promises';
import path from 'path';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { bolehMateri, cariMateri } from '@/lib/materi-rapat';

export const dynamic = 'force-dynamic';

// GET ?f=<id>            -> PDF dibuka di browser (inline)
// GET ?f=<id>&unduh=1    -> PDF diunduh (attachment)
// Khusus akun Andriawan. File dibaca dari folder /materi (tidak bisa dibuka tanpa login).
export async function GET(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  if (!bolehMateri(user)) return Response.json({ error: 'Menu ini khusus akun Head of Sales & Marketing' }, { status: 403 });
  const q = new URL(req.url).searchParams;
  const m = cariMateri(q.get('f') || '');
  if (!m) return Response.json({ error: 'Materi tidak ditemukan' }, { status: 404 });
  let buf;
  try { buf = await readFile(path.join(process.cwd(), 'materi', m.file)); }
  catch (e) { console.error('materi rapat', e); return Response.json({ error: 'File materi belum terpasang di server' }, { status: 404 }); }
  const unduh = q.get('unduh') === '1';
  catat(db(), { user, aksi: unduh ? 'Unduh' : 'Akses', modul: 'Presentasi Rakor', detail: m.judul, req }).catch(() => {});
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': (unduh ? 'attachment' : 'inline') + '; filename="' + m.file + '"',
      'Cache-Control': 'private, no-store',
    },
  });
}
