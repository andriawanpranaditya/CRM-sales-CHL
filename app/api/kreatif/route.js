import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { analisaCampaign } from '@/lib/campaign-kreatif';

export const dynamic = 'force-dynamic';

// ===== Kreatif per campaign: materi iklan (gambar), view, like, share, dan analisa kenapa campaign menghasilkan lead =====
// GET ?project=NAMA&d1=YYYY-MM-DD&d2=YYYY-MM-DD&maks=8 — dipakai Analisa Marcom (tab Iklan) & Report Word
const tglOk = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
export async function GET(req) {
  const { user, err } = await requireUser(['manager', 'ceo', 'markom']); if (err) return err;
  const sql = db();
  const q = new URL(req.url).searchParams;
  const kini = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const d1 = tglOk(q.get('d1')) ? q.get('d1') : kini.slice(0, 8) + '01', d2 = tglOk(q.get('d2')) ? q.get('d2') : kini;
  const r = await sql`SELECT items FROM settings WHERE key = 'project'`.catch(() => []);
  let semua = Array.isArray(r[0]?.items) && r[0].items.length ? r[0].items : DEFAULT_SETTINGS.project;
  if (user.projects) semua = semua.filter(p => user.projects.includes(p));
  const pj = q.get('project');
  if (pj && !semua.includes(pj)) return Response.json({ error: 'Akun Anda tidak punya akses ke project ini' }, { status: 403 });
  try {
    const hasil = await analisaCampaign(sql, { projects: pj ? [pj] : semua, dari: d1, sampai: d2, maks: Math.min(20, Number(q.get('maks')) || 8) });
    return Response.json({ d1, d2, ...hasil }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('kreatif', e);
    return Response.json({ error: 'Gagal membaca kreatif iklan: ' + (e.message || e) }, { status: 500 });
  }
}
