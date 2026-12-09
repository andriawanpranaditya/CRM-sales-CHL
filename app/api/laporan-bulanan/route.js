import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { susunLaporan } from '@/lib/laporan-bulanan';
import { simpanTargetTahunan } from '@/lib/target-lead';
import { susunSlide } from '@/lib/laporan-bulanan-slide';
import { bolehPresentasi } from '@/lib/presentasi';
import { RAKOR_2026 } from '@/lib/rakor-2026';
import { isiTemplate } from '@/lib/rakor-data';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Laporan Bulanan Sales & Marketing — KHUSUS akun Head of Sales & Marketing (Andriawan), dicek di menu, halaman & API =====
// Bentuk slide, sistemnya sama dengan Presentasi Project & Presentasi Rakor. Laporan selalu per project (Bio District dan Permai Indah tidak digabung).
// GET  ?bulan=YYYY-MM&project=NAMA&sampai=YYYY-MM-DD   (sampai = tanggal potong bila dipresentasikan sebelum bulan berakhir)
//      -> data laporan + { css, slides:[{id, judul, bagian, html, catatan, catatanUbah}], sembunyi, teks }
// POST { aksi:'teks', bulan, project, k, teks }       -> kalimat / catatan pembicara yang diedit (per bulan + project; kosong = kembali otomatis)
// POST { aksi:'sembunyi', project, id, sembunyi }     -> sembunyikan slide saat presentasi & PDF (per project, berlaku untuk semua bulan)
// POST { aksi:'target', tahun, project, unit }         -> target penjualan setahun (unit bersih) dasar hitung target lead; unit kosong = kembali ke usulan otomatis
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
const kunciLap = (bulan, project) => `${bulan}|${project}`;
async function cekAkses() {
  const { user, err } = await requireUser(['manager']); if (err) return { err };
  if (!bolehPresentasi(user)) return { err: Response.json({ error: 'Laporan Bulanan khusus akun Head of Sales & Marketing' }, { status: 403 }) };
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
    const lap = await susunLaporan(sql, { bulan: q.get('bulan'), sampai: q.get('sampai'), projects: [pj], segar: q.get('segar') === '1' });
    const d = { ...lap, project: pj };
    const semuaTeks = await ambil(sql, 'lapbul_teks', {});
    const teks = semuaTeks[kunciLap(lap.bulan, pj)] || {};
    const sembunyi = (await ambil(sql, 'lapbul_sembunyi', {}))[pj] || [];
    const slides = susunSlide(d).map(s => {
      const kc = s.id + '.catatan';
      return { ...s, html: isiTemplate(s.html, {}, teks), catatan: teks[kc] ?? s.catatan, catatanUbah: teks[kc] != null };
    });
    catat(sql, { user, aksi: 'Akses', modul: 'Laporan Bulanan', detail: `${pj} ${lap.bulan}${lap.berjalan ? ' s.d. ' + lap.sampai : ''}`, req }).catch(() => {});
    return Response.json({ ...d, daftarProject: boleh, css: RAKOR_2026.css, slides, sembunyi, teks }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('laporan bulanan', e);
    return Response.json({ error: 'Gagal menyusun laporan: ' + (e.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  const { err } = await cekAkses(); if (err) return err;
  const sql = db();
  const b = await req.json().catch(() => ({}));
  if (!b.project || String(b.project).length > 80) return Response.json({ error: 'Project wajib' }, { status: 400 });
  if (b.aksi === 'target' && /^\d{4}$/.test(String(b.tahun || '')) && b.project && String(b.project).length <= 60) {
    const unit = b.unit === '' || b.unit == null ? null : Number(b.unit);
    if (unit != null && (!Number.isFinite(unit) || unit < 0)) return Response.json({ error: 'Target unit tidak valid' }, { status: 400 });
    const semua = await simpanTargetTahunan(sql, b.tahun, String(b.project), unit);
    return Response.json({ ok: true, target: semua });
  }
  if (b.aksi === 'sembunyi' && b.id && String(b.id).length <= 100) {
    const semua = { ...(await ambil(sql, 'lapbul_sembunyi', {})) };
    const daftar = new Set(Array.isArray(semua[b.project]) ? semua[b.project] : []);
    if (b.sembunyi) daftar.add(String(b.id)); else daftar.delete(String(b.id));
    semua[b.project] = [...daftar];
    await simpan(sql, 'lapbul_sembunyi', semua);
    return Response.json({ ok: true, sembunyi: semua[b.project] });
  }
  if (b.aksi === 'teks' && /^\d{4}-\d{2}$/.test(b.bulan || '') && b.k && /^[\w-]+\.(\d+|catatan)$/.test(String(b.k))) {
    const semua = { ...(await ambil(sql, 'lapbul_teks', {})) };
    const kl = kunciLap(b.bulan, b.project);
    const isi = { ...(semua[kl] || {}) };
    if (b.teks == null || !String(b.teks).trim()) delete isi[b.k]; else isi[b.k] = String(b.teks).slice(0, 4000);
    if (Object.keys(isi).length) semua[kl] = isi; else delete semua[kl];
    await simpan(sql, 'lapbul_teks', semua);
    return Response.json({ ok: true, teks: isi });
  }
  return Response.json({ error: 'Permintaan tidak dikenal' }, { status: 400 });
}
