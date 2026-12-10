import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { susunLaporanMarketing } from '@/lib/laporan-marketing';
import { susunSlideMarketing } from '@/lib/laporan-marketing-slide';
import { bolehPresentasi } from '@/lib/presentasi';
import { RAKOR_2026 } from '@/lib/rakor-2026';
import { isiTemplate, catatanDari, kunciOtomatis } from '@/lib/rakor-data';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Report Marketing — KHUSUS akun Head of Sales & Marketing (sementara), dicek di menu, halaman & API =====
// Slide sama sistemnya dengan Report Sales / Presentasi Rakor. Selalu per project (Bio District & Permai Indah tidak digabung).
// GET  ?project=NAMA&dari=YYYY-MM-DD&sampai=YYYY-MM-DD   -> data + { css, slides, sembunyi, teks, periodeTeks }
// POST { aksi:'teks', periode:'dari~sampai', project, k, teks }  -> kalimat / catatan pembicara diedit (per periode + project)
// POST { aksi:'sembunyi', project, id, sembunyi }                 -> sembunyikan slide saat presentasi & PDF (per project)
async function daftarProject(sql, user) {
  const r = await sql`SELECT items FROM settings WHERE key = 'project'`.catch(() => []);
  const semua = Array.isArray(r[0]?.items) && r[0].items.length ? r[0].items : DEFAULT_SETTINGS.project;
  return user.projects ? semua.filter(p => user.projects.includes(p)) : semua;
}
async function ambil(sql, key, cadangan) {
  const r = await sql`SELECT items FROM settings WHERE key = ${key}`.catch(() => []);
  const v = r[0]?.items;
  return v && typeof v === 'object' && !Array.isArray(v) ? v : cadangan;
}
async function simpan(sql, key, nilai) {
  const v = JSON.stringify(nilai);
  await sql`INSERT INTO settings (key, items) VALUES (${key}, ${v}) ON CONFLICT (key) DO UPDATE SET items = ${v}`;
}
const kunciLap = (periode, project) => `${periode}|${project}`;
async function cekAkses() {
  const { user, err } = await requireUser(['manager']); if (err) return { err };
  if (!bolehPresentasi(user)) return { err: Response.json({ error: 'Report Marketing khusus akun Head of Sales & Marketing' }, { status: 403 }) };
  return { user };
}

export async function GET(req) {
  const { user, err } = await cekAkses(); if (err) return err;
  const sql = db();
  const q = new URL(req.url).searchParams;
  const boleh = await daftarProject(sql, user);
  if (!boleh.length) return Response.json({ error: 'Belum ada project' }, { status: 400 });
  const pj = boleh.includes(q.get('project')) ? q.get('project') : boleh[0];
  try {
    const tgl = t => /^\d{4}-\d{2}-\d{2}$/.test(t || '') ? t : null;
    const d = await susunLaporanMarketing(sql, { project: pj, dari: tgl(q.get('dari')), sampai: tgl(q.get('sampai')) });
    const pt = `${d.dari}~${d.sampai}`;
    const teks = (await ambil(sql, 'lapmkt_teks', {}))[kunciLap(pt, pj)] || {};
    const sembunyi = (await ambil(sql, 'lapmkt_sembunyi', {}))[pj] || [];
    const slides = susunSlideMarketing(d).map(s => {
      const kc = s.id + '.catatan';
      return { ...s, html: isiTemplate(kunciOtomatis(s.html, s.id), {}, teks), catatan: catatanDari(teks[kc], s.catatan), catatanUbah: teks[kc] != null };
    });
    catat(sql, { user, aksi: 'Akses', modul: 'Report Marketing', detail: `${pj} ${d.dari} s.d. ${d.sampai}`, req }).catch(() => {});
    return Response.json({ ...d, daftarProject: boleh, css: RAKOR_2026.css, slides, sembunyi, teks, periodeTeks: pt }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('report marketing', e);
    return Response.json({ error: 'Gagal menyusun Report Marketing: ' + (e.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  const { err } = await cekAkses(); if (err) return err;
  const sql = db();
  const b = await req.json().catch(() => ({}));
  if (!b.project || String(b.project).length > 80) return Response.json({ error: 'Project wajib' }, { status: 400 });
  if (b.aksi === 'sembunyi' && b.id && String(b.id).length <= 100) {
    const semua = { ...(await ambil(sql, 'lapmkt_sembunyi', {})) };
    const daftar = new Set(Array.isArray(semua[b.project]) ? semua[b.project] : []);
    if (b.sembunyi) daftar.add(String(b.id)); else daftar.delete(String(b.id));
    semua[b.project] = [...daftar];
    await simpan(sql, 'lapmkt_sembunyi', semua);
    return Response.json({ ok: true, sembunyi: semua[b.project] });
  }
  const per = String(b.periode || '');
  if (b.aksi === 'teks' && /^\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2}$/.test(per) && b.k && /^([\w-]+\.(\d+|catatan)|[\w-]{1,80}@(\d{1,3}|~[\w-]{1,40})(\.(\d{1,3}|~[\w-]{1,40})){0,24}(#(tambah|kolbaru|kol\d{1,2}))?)$/.test(String(b.k))) {
    const semua = { ...(await ambil(sql, 'lapmkt_teks', {})) };
    const kl = kunciLap(per, b.project);
    const isi = { ...(semua[kl] || {}) };
    if (b.teks == null || !String(b.teks).trim()) delete isi[b.k]; else isi[b.k] = String(b.teks).slice(0, 4000);
    if (Object.keys(isi).length) semua[kl] = isi; else delete semua[kl];
    await simpan(sql, 'lapmkt_teks', semua);
    return Response.json({ ok: true, teks: isi });
  }
  return Response.json({ error: 'Permintaan tidak dikenal' }, { status: 400 });
}
