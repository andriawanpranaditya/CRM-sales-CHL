// ===== Presentasi Rakor (menu Laporan) — arsip presentasi rapat koordinasi ke BOD =====
// Akses: khusus akun Andriawan (Head of Sales & Marketing), aturan sama dengan Presentasi Project.
// Isi slide tiap materi ada di file lib/<id>.js (hanya dibaca server lewat /api/materi-rapat).
import { bolehPresentasi } from './presentasi';

export const bolehMateri = u => bolehPresentasi(u);
export const MATERI = [
  {
    id: 'raker-2026', tanggal: '2026-12-02',
    judul: 'Raker Akhir Tahun 2026 — Reflect, Realign & Accelerate',
    sub: 'From 2026 Performance to 2027 Excellence · Sales & Marketing · data CRM per 2 Des 2026',
    demo: { label: 'Demo Bio Explorer', href: '/bio' },
  },
];
export const cariMateri = id => MATERI.find(m => m.id === id) || null;
