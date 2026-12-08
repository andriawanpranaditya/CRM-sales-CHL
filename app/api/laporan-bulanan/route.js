import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { susunLaporan } from '@/lib/laporan-bulanan';
import { bolehPresentasi } from '@/lib/presentasi';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Laporan Bulanan Sales & Marketing — KHUSUS akun Head of Sales & Marketing (Andriawan), dicek di menu, halaman & API =====
// Laporan selalu per project (Bio District dan Permai Indah tidak digabung).
// GET  ?bulan=YYYY-MM&project=NAMA&sampai=YYYY-MM-DD   (sampai = tanggal potong bila dipresentasikan sebelum bulan berakhir)
// POST { bulan, project, teks }       catatan & rencana Head of S&M untuk bulan + project tsb (khusus manager)
async function daftarProject(sql, user) {
  const r = await sql`SELECT items FROM settings WHERE key = 'project'`.catch(() => []);
  const semua = Array.isArray(r[0]?.items) && r[0].items.length ? r[0].items : DEFAULT_SETTINGS.project;
  return user.projects ? semua.filter(p => user.projects.includes(p)) : semua;
}
async function ambilCatatan(sql) {
  const r = await sql`SELECT items FROM settings WHERE key = 'laporan_bulanan_catatan'`.catch(() => []);
  return r[0]?.items && typeof r[0].items === 'object' && !Array.isArray(r[0].items) ? r[0].items : {};
}
const kunciCatatan = (bulan, project) => `${bulan}|${project || 'SEMUA'}`;

export async function GET(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  if (!bolehPresentasi(user)) return Response.json({ error: 'Laporan Bulanan khusus akun Head of Sales & Marketing' }, { status: 403 });
  const sql = db();
  const q = new URL(req.url).searchParams;
  const boleh = await daftarProject(sql, user);
  if (!boleh.length) return Response.json({ error: 'Belum ada project' }, { status: 400 });
  const pj = boleh.includes(q.get('project')) ? q.get('project') : boleh[0];
  const projects = [pj];
  try {
    const lap = await susunLaporan(sql, { bulan: q.get('bulan'), sampai: q.get('sampai'), projects });
    const catatan = (await ambilCatatan(sql))[kunciCatatan(lap.bulan, pj)] || '';
    return Response.json({ ...lap, project: pj, daftarProject: boleh, catatan, bisaCatat: true });
  } catch (e) {
    console.error('laporan bulanan', e);
    return Response.json({ error: 'Gagal menyusun laporan: ' + (e.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  const { user, err } = await requireUser(['manager']); if (err) return err;
  if (!bolehPresentasi(user)) return Response.json({ error: 'Laporan Bulanan khusus akun Head of Sales & Marketing' }, { status: 403 });
  const sql = db();
  const b = await req.json().catch(() => ({}));
  if (!/^\d{4}-\d{2}$/.test(b.bulan || '') || !b.project) return Response.json({ error: 'Bulan tidak valid' }, { status: 400 });
  const semua = { ...(await ambilCatatan(sql)) };
  const k = kunciCatatan(b.bulan, b.project);
  const teks = String(b.teks ?? '').slice(0, 4000);
  if (teks.trim()) semua[k] = teks; else delete semua[k];
  await sql`INSERT INTO settings (key, items) VALUES ('laporan_bulanan_catatan', ${JSON.stringify(semua)}) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`;
  return Response.json({ ok: true, catatan: semua[k] || '', oleh: user.name });
}
