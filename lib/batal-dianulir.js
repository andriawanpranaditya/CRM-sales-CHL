// ===== Pembatalan yang DIANULIR sementara di CRM =====
// Transaksi Batal di bawah ini diabaikan (unit & penjualan dianggap tetap berjalan) karena belum dibatalkan oleh sistem admin.
// "sampai" = hanya Batal yang bertanggal s.d. tanggal ini yang dianulir — bila admin nanti benar-benar membatalkan dan
// Batal baru diinput di CRM dengan tanggal sesudahnya, Batal baru itu tetap terhitung. Hapus barisnya bila sudah tidak perlu.
// Dipakai di: Master Stock (lib/stok), Laporan Penjualan (→ Report, Presentasi Project, Rakor), Dashboard (idBookingAktif), Laporan Bulanan.
export const BATAL_DIANULIR = [
  { project: 'BIO DISTRICT', unit: 'Bio Ave 3 no.12', sampai: '2026-12-08', ket: 'Belum dibatalkan oleh sistem admin (keputusan Head of S&M, 8 Des 2026)' },
];
const rapat = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export function batalDianulir(t) {
  if (!t || t.jenis !== 'Batal') return false;
  const tgl = String(t.tgl || t.created_at || '').slice(0, 10);
  return BATAL_DIANULIR.some(a => rapat(a.unit) === rapat(t.unit) && (!t.project || a.project === t.project) && (!tgl || tgl <= a.sampai));
}
