// ===== Presentasi Rakor (menu Laporan) — arsip presentasi rapat koordinasi ke BOD =====
// Akses: khusus akun Andriawan (Head of Sales & Marketing), aturan sama dengan Presentasi Project.
import { bolehPresentasi } from './presentasi';
// File PDF disimpan di folder /materi (bukan /public) dan hanya dibuka lewat /api/materi-rapat setelah login.
// Tambah materi baru: taruh PDF di /materi lalu tambahkan satu baris di MATERI (terbaru di atas).
export const bolehMateri = u => bolehPresentasi(u);
export const MATERI = [
  {
    id: 'raker-2026', file: 'raker-2026.pdf', tanggal: '2026-12-02', halaman: 30,
    judul: 'Raker Akhir Tahun 2026 — Reflect, Realign & Accelerate',
    sub: 'From 2026 Performance to 2027 Excellence · Divisi Sales & Marketing · Bio District & Permai Indah',
    isi: ['Reflect: penjualan, batal, KPR, investasi marketing, kanal, media sosial, funnel', 'Realign: prioritas 2027, cara bayar, Aplikasi Bio, tim digital, proses, budget', 'Accelerate: target, roadmap, KPI & keputusan BOD'],
    demo: { label: 'Demo Aplikasi Bio', href: '/bio' },
  },
];
export const cariMateri = id => MATERI.find(m => m.id === id) || null;
