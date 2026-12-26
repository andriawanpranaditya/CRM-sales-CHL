import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Pemeriksaan RINGAN untuk lonceng Manager (dipanggil tiap ±40 detik saat CRM terbuka):
// transaksi Reserved / Booking / Batal 3 hari terakhir + laporan agent yang menunggu konfirmasi.
export async function GET() {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  const sql = db();
  const [trx, agent, other, pengirim] = await Promise.all([
    sql`SELECT t.id, t.jenis, t.unit, t.nilai, t.created_at, t.created_by, COALESCE(NULLIF(t.project, ''), l.project, '') AS project, l.nama, l.sales, l.lead_code
      FROM transactions t LEFT JOIN leads l ON l.lead_code = t.lead_code
      WHERE t.jenis IN ('Reserved', 'Booking', 'Batal') AND t.created_at > now() - interval '3 days' AND COALESCE(t.created_by, '') NOT LIKE 'import%'
      ORDER BY t.id DESC LIMIT 15`.catch(() => []),
    sql`SELECT id, konsumen, agent_nama, lead_agent, tgl::text AS tgl FROM agent_laporan WHERE status = 'Menunggu' ORDER BY id DESC LIMIT 20`.catch(() => []),
    sql`SELECT id, konsumen, nama, jenis, project FROM other_laporan WHERE status = 'Menunggu' ORDER BY id DESC LIMIT 20`.catch(() => []),
    sql`SELECT id, tipe, nama, hp, kantor, project FROM pengirim WHERE status = 'Menunggu' ORDER BY id DESC LIMIT 20`.catch(() => []),
  ]);
  // Batas "sudah dibaca" disimpan di server per akun, supaya lonceng di HP & laptop sama (dibaca di satu perangkat = hilang di semua)
  const rd = await sql`SELECT items FROM settings WHERE key = 'notif_dibaca'`.catch(() => []);
  const dibaca = Number(rd[0]?.items?.[user.username] || 0);
  return Response.json({ trx, agent, other, pengirim, dibaca, waktu: Date.now(), oleh: user.username });
}

// POST { dibaca: id transaksi terakhir yang sudah dilihat }
export async function POST(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  const sql = db();
  const b = await req.json().catch(() => ({}));
  const id = Math.max(0, Math.floor(Number(b.dibaca) || 0));
  const rd = await sql`SELECT items FROM settings WHERE key = 'notif_dibaca'`.catch(() => []);
  const items = { ...(rd[0]?.items || {}) };
  if (id > Number(items[user.username] || 0)) items[user.username] = id;
  await sql`INSERT INTO settings (key, items) VALUES ('notif_dibaca', ${JSON.stringify(items)}::jsonb) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`;
  return Response.json({ ok: true, dibaca: items[user.username] || 0 });
}
