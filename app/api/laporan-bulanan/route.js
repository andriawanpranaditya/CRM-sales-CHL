import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { aturUlangProspek, susunLaporan, terapkanKelolaProspek, cekLeadSales } from '@/lib/laporan-bulanan';
import { profilLead } from '@/lib/profil-lead';
import { simpanTargetTahunan } from '@/lib/target-lead';
import { susunSlide } from '@/lib/laporan-bulanan-slide';
import { bolehPresentasi } from '@/lib/presentasi';
import { RAKOR_2026 } from '@/lib/rakor-2026';
import { isiTemplate, catatanDari, kunciOtomatis } from '@/lib/rakor-data';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Report Sales (dulu Laporan Bulanan) — KHUSUS akun Head of Sales & Marketing (Andriawan), dicek di menu, halaman & API =====
// Bentuk slide, sistemnya sama dengan Presentasi Project & Presentasi Rakor. Laporan selalu per project (Bio District dan Permai Indah tidak digabung).
// Isi: sales, transaksi, prospek, target — bagian marketing pindah ke Report Marketing (/api/report-marketing).
// GET  ?project=NAMA&dari=YYYY-MM-DD&sampai=YYYY-MM-DD   (periode bebas; satu bulan → dibanding bulan lalu rentang hari sama,
//      selain itu → periode sepanjang itu tepat sebelumnya). Cara lama ?bulan=YYYY-MM&sampai= tetap diterima.
//      -> data laporan + { css, slides:[{id, judul, bagian, html, catatan, catatanUbah}], sembunyi, teks, periodeTeks }
// POST { aksi:'teks', periode, project, k, teks }     -> kalimat / catatan pembicara yang diedit (per periode + project; kosong = kembali otomatis)
// POST { aksi:'prospek', periode, project, ubah, baru } -> panel Kelola prospek: kolom prospek yang diubah & prospek tambahan (per periode + project)
//      periode = 'YYYY-MM' (satu bulan) atau 'YYYY-MM-DD~YYYY-MM-DD' (rentang)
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
const kunciLap = (periode, project) => `${periode}|${project}`;
// Kunci editan: satu bulan tetap 'YYYY-MM' (editan lama Laporan Bulanan tetap terpakai), rentang lain 'dari~sampai'
const periodeTeks = lap => lap.jenis === 'rentang' ? `${lap.dari}~${lap.sampai}` : lap.bulan;
async function cekAkses() {
  const { user, err } = await requireUser(['manager']); if (err) return { err };
  if (!bolehPresentasi(user)) return { err: Response.json({ error: 'Report Sales khusus akun Head of Sales & Marketing' }, { status: 403 }) };
  return { user };
}

// Tabel daftar prospek berubah 11 Des 2026: kolom lama # · Konsumen · Sales · Skor · Posisi(status + baris tanggal) · Langkah closing
// → baru # · Konsumen · Sales · Status · Keterangan. Editan sel & baris tambahan lama dipindah ke kolom baru (sekali jalan).
function pindahKolomProspek(tk) {
  const out = {}; let n = 0;
  Object.entries(tk || {}).forEach(([k, v]) => {
    const t = /^(prospek(?:-\d+)?@[\d.]*~[\w-]+)#tambah$/.exec(k);
    if (t) { try { const arr = JSON.parse(v); if (Array.isArray(arr) && arr.some(r => Array.isArray(r) && r.length >= 6)) { out[k] = JSON.stringify(arr.map(r => Array.isArray(r) && r.length >= 6 ? [r[0], r[1], r[2], r[4], r[5]] : r)); n++; return; } } catch {} out[k] = v; return; }
    const m = /^(prospek(?:-\d+)?@[\d.]*~[\w-]+)\.(\d+)((?:\.\d+)*)$/.exec(k);
    if (!m) { out[k] = v; return; }
    const [, dasar, kol, sisa] = m, c = Number(kol);
    if (c <= 2) { out[k] = v; return; }
    if (c === 3) { if (/^\s*\d{1,3}\s*$/.test(String(v))) { n++; return; } out[k] = v; return; } // skor lama dibuang; selain angka = editan Status versi baru
    if (c === 4) { if (sisa === '.0') { out[`${dasar}.3.0`] = v; n++; return; } if (sisa.startsWith('.1')) { n++; return; } out[k] = v; return; } // status lama → kolom Status; baris tanggal lama dibuang
    if (c === 5) { out[`${dasar}.4${sisa}`] = v; n++; return; } // langkah closing lama → Keterangan
    out[k] = v;
  });
  return { out, n };
}
async function migrasiTeksProspek(sql) {
  const versi = await ambil(sql, 'lapbul_teks_versi', {});
  if (versi.prospekKolom >= 2) return;
  const semua = { ...(await ambil(sql, 'lapbul_teks', {})) }; let total = 0;
  Object.keys(semua).forEach(kl => { const { out, n } = pindahKolomProspek(semua[kl]); if (n) { semua[kl] = out; total += n; } });
  if (total) await simpan(sql, 'lapbul_teks', semua);
  await simpan(sql, 'lapbul_teks_versi', { ...versi, prospekKolom: 2 });
}

// Baris tambahan di tabel daftar prospek (kunci "prospek…~<kode>#tambah", isi [#, konsumen, sales, status, keterangan])
// → prospek tambahan panel (lapbul_prospek.baru) supaya bisa diedit / dihapus dari ✎ Kelola prospek.
async function pindahBarisSlideKePanel(sql, kl) {
  const semuaTeks = await ambil(sql, 'lapbul_teks', {}), tk = semuaTeks[kl];
  const kunci = Object.keys(tk || {}).filter(k => /^prospek(?:-\d+)?@[\d.]*~[\w-]+#tambah$/.test(k));
  if (!kunci.length) return;
  const baris = [];
  kunci.forEach(k => { let arr = []; try { arr = JSON.parse(tk[k]); } catch {}
    (Array.isArray(arr) ? arr : []).forEach(r => { if (!Array.isArray(r)) return; const c = r.length >= 6 ? [r[0], r[1], r[2], r[4], r[5]] : r; if (String(c[1] || '').trim()) baris.push(c); }); });
  const semua = { ...(await ambil(sql, 'lapbul_prospek', {})) }, kel = { ubah: {}, baru: [], ...(semua[kl] || {}) };
  const t = Date.now().toString(36);
  kel.baru = [...(kel.baru || []), ...baris.slice(0, 30).map((c, i) => ({ id: 'M' + t + 's' + i, nama: String(c[1]).trim().slice(0, 120), sales: String(c[2] || '').trim().slice(0, 80), skor: 30,
    status: String(c[3] || '').trim().slice(0, 40) || 'Prospek', unit: '', keterangan: '', nilai: 0, catatan: '', langkah: String(c[4] || '').trim().slice(0, 600) }))];
  semua[kl] = kel; await simpan(sql, 'lapbul_prospek', semua);
  const sisa = { ...tk }; kunci.forEach(k => delete sisa[k]);
  const baru = { ...semuaTeks }; if (Object.keys(sisa).length) baru[kl] = sisa; else delete baru[kl];
  await simpan(sql, 'lapbul_teks', baru);
}

// Editan sel di tabel daftar prospek (✎ Edit kalimat di slide) dipindah ke panel Kelola prospek supaya isinya sama di dua tempat.
// Kolom: 1 Konsumen (.0 = nama) · 2 Sales · 3 Status (.0 = status) · 4 Keterangan. Isi di slide yang dipakai (menimpa isi panel).
// Sel yang dihapus ([[hapus]]) & baris keterangan kecil di bawah nama tetap sebagai editan slide.
async function pindahSelSlideKePanel(sql, kl) {
  const semuaTeks = await ambil(sql, 'lapbul_teks', {}), tk = semuaTeks[kl] || {};
  const pindah = [];
  Object.entries(tk).forEach(([k, v]) => {
    const m = /^prospek(?:-\d+)?@[\d.]*~([\w-]+)\.(\d+)((?:\.\d+)*)$/.exec(k);
    if (!m || v === '[[hapus]]' || !String(v ?? '').trim()) return;
    const [, id, kol, sisa] = m, c = Number(kol);
    const f = c === 4 && !sisa ? 'langkah' : c === 1 && sisa === '.0' ? 'nama' : c === 2 && !sisa ? 'sales' : c === 3 && (!sisa || sisa === '.0') ? 'status' : null;
    if (f) pindah.push({ k, id, f, v: String(v).trim() });
  });
  if (!pindah.length) return;
  const semua = { ...(await ambil(sql, 'lapbul_prospek', {})) }, kel = { ubah: {}, baru: [], ...(semua[kl] || {}) };
  const ubah = { ...(kel.ubah || {}) }, baru = (kel.baru || []).map(x => ({ ...x }));
  const batas = { nama: 120, sales: 80, status: 40, langkah: 600 };
  pindah.forEach(({ id, f, v }) => {
    const nilai = v.slice(0, batas[f]);
    const b = baru.find(x => String(x.id) === id);
    if (b) b[f] = nilai; else ubah[id] = { ...(ubah[id] || {}), [f]: nilai };
  });
  semua[kl] = { ...kel, ubah, baru }; await simpan(sql, 'lapbul_prospek', semua);
  const sisaTk = { ...tk }; pindah.forEach(x => delete sisaTk[x.k]);
  const out = { ...semuaTeks }; if (Object.keys(sisaTk).length) out[kl] = sisaTk; else delete out[kl];
  await simpan(sql, 'lapbul_teks', out);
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
    let dari = tgl(q.get('dari')), sampai = tgl(q.get('sampai'));
    if (!dari && /^\d{4}-\d{2}$/.test(q.get('bulan') || '')) dari = q.get('bulan') + '-01'; // tautan lama ?bulan=
    if (!dari) { // bawaan: tgl 1–5 → bulan lalu (tutup buku), selebihnya bulan berjalan
      const kini = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10), [y, m] = kini.split('-').map(Number);
      dari = Number(kini.slice(8, 10)) <= 5 ? (m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`) : kini.slice(0, 8) + '01';
    }
    if (!sampai) { const [y, m] = dari.split('-').map(Number); sampai = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
    const hariIni = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const [lap, cekLead] = await Promise.all([
      susunLaporan(sql, { dari, sampai, projects: [pj], segar: q.get('segar') === '1', mode: 'sales' }),
      cekLeadSales(sql, [pj], hariIni).catch(e => { console.error('cek lead sales', e); return null; }),
    ]);
    await migrasiTeksProspek(sql).catch(e => console.error('migrasi teks prospek', e));
    const pt = periodeTeks(lap);
    // Baris prospek yang ditambah lewat "✎ Edit kalimat" di slide dipindah jadi prospek tambahan di panel Kelola prospek
    await pindahBarisSlideKePanel(sql, kunciLap(pt, pj)).catch(e => console.error('pindah baris prospek', e));
    await pindahSelSlideKePanel(sql, kunciLap(pt, pj)).catch(e => console.error('pindah sel prospek', e));
    const semuaTeks = await ambil(sql, 'lapbul_teks', {});
    const teks = semuaTeks[kunciLap(pt, pj)] || {};
    // Panel "Kelola prospek": ubahan kolom & prospek tambahan untuk periode + project ini
    const kelolaSimpan = (await ambil(sql, 'lapbul_prospek', {}))[kunciLap(pt, pj)] || {};
    let d = terapkanKelolaProspek({ ...lap, project: pj }, kelolaSimpan);
    const sembunyi = (await ambil(sql, 'lapbul_sembunyi', {}))[pj] || [];
    // Daftar prospek: baris yang dihapus & jumlah baris tambahan per prospek (dari editan "prospek@…~<kode lead>")
    const prospekAtur = { hapus: [], tambah: {} }, prospekDihapus = [], barisManual = [];
    Object.entries(teks).forEach(([k, v]) => {
      const m = /^prospek(?:-\d+)?@[\d.]*~([\w-]+)(#tambah)?$/.exec(k); if (!m) return;
      if (!m[2] && v === '[[hapus]]') { prospekAtur.hapus.push(m[1]); const p = (d.prospek?.daftar || []).find(x => String(x.lead_code || '').replace(/[^\w-]+/g, '_') === m[1]);
        prospekDihapus.push({ k, nama: p?.nama || m[1], sales: p?.sales || '' }); }
      if (m[2]) { try { const x = JSON.parse(v); if (Array.isArray(x)) { prospekAtur.tambah[m[1]] = (prospekAtur.tambah[m[1]] || 0) + x.length; barisManual.push(...x.filter(Array.isArray)); } } catch {} }
    });
    // Data panel Kelola prospek: semua prospek (termasuk yang dihapus dari slide) + nilai otomatisnya untuk tombol "kembalikan"
    const idP = p => String(p.lead_code || '').replace(/[^\w-]+/g, '_'), hapusSet = new Set(prospekAtur.hapus);
    const asli = new Map((lap.prospek?.daftar || []).map(p => [p.lead_code, p]));
    const urutSlide = [...(d.prospek?.daftar || []).filter(p => p.kategori !== 'Perlu didorong'), ...(d.prospek?.daftar || []).filter(p => p.kategori === 'Perlu didorong')]
      .filter(p => !hapusSet.has(idP(p))).slice(0, 12).map(p => p.lead_code);
    const kolom = p => ({ nama: p.nama || '', sales: p.sales || '', skor: p.skor ?? '', status: p.status || '', unit: p.unit || '', catatan: p.catatan || '', langkah: (p.langkah || []).join('\n') });
    const prospekKelola = (d.prospek?.daftar || []).map(p => ({ id: p.lead_code, idSlide: idP(p), baru: !!p.baru, kategori: p.kategori, keterangan: p.baru ? p.tipe : [p.tipe, p.bayar, profilLead(p)].filter(Boolean).join(' · '),
      nilai: p.baru ? (kelolaSimpan.baru || []).find(x => String(x.id) === p.lead_code) || kolom(p) : kolom(p), auto: p.baru ? null : kolom(asli.get(p.lead_code) || p),
      dihapus: hapusSet.has(idP(p)), diSlide: urutSlide.includes(p.lead_code), kHapus: `prospek@~${idP(p)}` }));
    // Slide ringkasan prospek, proyeksi & sorotan ikut daftar yang sudah diedit (hapus / tambah baris)
    d = { ...aturUlangProspek(d, { hapus: prospekAtur.hapus, tambahan: barisManual }), prospekAtur, prospekKelola, cekLead };
    const slides = susunSlide(d).map(s => {
      const kc = s.id + '.catatan';
      return { ...s, html: isiTemplate(kunciOtomatis(s.html, s.id), {}, teks), catatan: catatanDari(teks[kc], s.catatan), catatanUbah: teks[kc] != null };
    });
    catat(sql, { user, aksi: 'Akses', modul: 'Report Sales', detail: `${pj} ${lap.dari} s.d. ${lap.sampai}`, req }).catch(() => {});
    return Response.json({ ...d, daftarProject: boleh, css: RAKOR_2026.css, slides, sembunyi, teks, periodeTeks: pt, dihapusDaftar: prospekDihapus }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('report sales', e);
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
  const per = String(b.periode || b.bulan || '');
  if (b.aksi === 'prospek' && /^(\d{4}-\d{2}|\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2})$/.test(per)) {
    const teksPendek = (v, n) => v == null ? undefined : String(v).slice(0, n);
    const ubah = {};
    Object.entries(b.ubah && typeof b.ubah === 'object' ? b.ubah : {}).slice(0, 80).forEach(([id, u]) => {
      if (!/^[\w-]{1,40}$/.test(id) || !u || typeof u !== 'object') return;
      const x = {}; ['nama', 'sales', 'status', 'unit', 'catatan'].forEach(f => { const v = teksPendek(u[f], 200); if (v !== undefined) x[f] = v; });
      if (u.skor !== undefined && u.skor !== '' && Number.isFinite(Number(u.skor))) x.skor = Math.max(0, Math.min(100, Math.round(Number(u.skor))));
      if (u.langkah !== undefined) x.langkah = teksPendek(u.langkah, 600);
      if (Object.keys(x).length) ubah[id] = x;
    });
    const baru = (Array.isArray(b.baru) ? b.baru : []).slice(0, 30).filter(x => x && String(x.nama || '').trim()).map((x, i) => ({
      id: /^M[\w-]{1,30}$/.test(String(x.id || '')) ? String(x.id) : 'M' + Date.now().toString(36) + i,
      nama: teksPendek(x.nama, 120), sales: teksPendek(x.sales || '', 80), skor: Number.isFinite(Number(x.skor)) && x.skor !== '' ? Math.max(0, Math.min(100, Math.round(Number(x.skor)))) : 30,
      status: teksPendek(x.status || 'Prospek', 40), unit: teksPendek(x.unit || '', 60), keterangan: teksPendek(x.keterangan || '', 120),
      nilai: Math.max(0, Number(x.nilai) || 0), catatan: teksPendek(x.catatan || '', 200), langkah: teksPendek(x.langkah || '', 600) }));
    const kl = kunciLap(per, b.project);
    const semua = { ...(await ambil(sql, 'lapbul_prospek', {})) };
    if (Object.keys(ubah).length || baru.length) semua[kl] = { ubah, baru }; else delete semua[kl];
    await simpan(sql, 'lapbul_prospek', semua);
    // Editan langsung di sel slide untuk prospek yang diubah lewat panel dilepas, supaya slide mengikuti isi panel
    const semuaTeks = { ...(await ambil(sql, 'lapbul_teks', {})) }, tk = { ...(semuaTeks[kl] || {}) };
    let lepas = 0;
    Object.keys(tk).forEach(k => { const m = /^prospek(?:-\d+)?@[\d.]*~([\w-]+)\./.exec(k); if (m && ubah[m[1]]) { delete tk[k]; lepas++; } });
    if (lepas) { if (Object.keys(tk).length) semuaTeks[kl] = tk; else delete semuaTeks[kl]; await simpan(sql, 'lapbul_teks', semuaTeks); }
    return Response.json({ ok: true, ubah, baru });
  }
  // ↺ Kembalikan semua prospek ke data CRM: hapus ubahan & prospek tambahan panel, serta semua editan di slide prospek (periode + project ini)
  if (b.aksi === 'prospek-reset' && /^(\d{4}-\d{2}|\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2})$/.test(per) && b.project) {
    const kl = kunciLap(per, b.project);
    const semua = { ...(await ambil(sql, 'lapbul_prospek', {})) };
    if (semua[kl]) { delete semua[kl]; await simpan(sql, 'lapbul_prospek', semua); }
    const semuaTeks = { ...(await ambil(sql, 'lapbul_teks', {})) }, tk = { ...(semuaTeks[kl] || {}) };
    let n = 0; Object.keys(tk).forEach(k => { if (/^prospek(-\d+)?[@.]/.test(k)) { delete tk[k]; n++; } });
    if (n) { if (Object.keys(tk).length) semuaTeks[kl] = tk; else delete semuaTeks[kl]; await simpan(sql, 'lapbul_teks', semuaTeks); }
    return Response.json({ ok: true, dihapus: n });
  }
  if (b.aksi === 'teks' && /^(\d{4}-\d{2}|\d{4}-\d{2}-\d{2}~\d{4}-\d{2}-\d{2})$/.test(per) && b.k && /^([\w-]+\.(\d+|catatan)|[\w-]{1,80}@(\d{1,3}|~[\w-]{1,40})(\.(\d{1,3}|~[\w-]{1,40})){0,24}(#(tambah|kolbaru|kol\d{1,2}))?)$/.test(String(b.k))) {
    const semua = { ...(await ambil(sql, 'lapbul_teks', {})) };
    const kl = kunciLap(per, b.project);
    const isi = { ...(semua[kl] || {}) };
    if (b.teks == null || !String(b.teks).trim()) delete isi[b.k]; else isi[b.k] = String(b.teks).slice(0, 4000);
    if (Object.keys(isi).length) semua[kl] = isi; else delete semua[kl];
    await simpan(sql, 'lapbul_teks', semua);
    return Response.json({ ok: true, teks: isi });
  }
  return Response.json({ error: 'Permintaan tidak dikenal' }, { status: 400 });
}
