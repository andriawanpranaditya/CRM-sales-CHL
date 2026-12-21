// ===== Pembatalan yang DIANULIR sementara di CRM =====
// Transaksi Batal di bawah ini diabaikan (unit & penjualan dianggap tetap berjalan) karena belum dibatalkan oleh sistem admin.
// "sampai" = hanya Batal yang bertanggal s.d. tanggal ini yang dianulir — bila admin nanti benar-benar membatalkan dan
// Batal baru diinput di CRM dengan tanggal sesudahnya, Batal baru itu tetap terhitung. Hapus barisnya bila sudah tidak perlu.
// Batasi ke konsumen (lead_code) bila diisi — tanpa itu SEMUA Batal lama di unit tsb ikut dianulir (riwayat batal konsumen sebelumnya ikut "hidup lagi").
// Dipakai di: Master Stock (lib/stok), Laporan Penjualan (→ Report, Presentasi Project, Rakor), Dashboard (idBookingAktif), Laporan Bulanan.
// Contoh baris: { project: 'BIO DISTRICT', unit: 'Bio Ave 3 no.12', lead_code: 'LEAD-0529', sampai: '2026-12-08', ket: '…' }
// (Bio Ave 3 no.12 / LEAD-0529 dilepas 21 Des 2026 — sudah dibatalkan, Batal 23 Nov 2026 kembali terhitung)
export const BATAL_DIANULIR = [];
const rapat = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export function batalDianulir(t) {
  if (!t || t.jenis !== 'Batal') return false;
  const tgl = String(t.tgl || t.created_at || '').slice(0, 10);
  return BATAL_DIANULIR.some(a => rapat(a.unit) === rapat(t.unit) && (!a.lead_code || a.lead_code === t.lead_code) && (!t.project || a.project === t.project) && (!tgl || tgl <= a.sampai));
}
