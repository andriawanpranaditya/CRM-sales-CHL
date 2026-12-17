// Data kualifikasi lead (dipakai Analisa Marcom: "Data kualifikasi lead lengkap ≥3 kolom" & kecocokan target persona)
export const KOLOM_KUAL = [
  { k: 'domisili', label: 'Domisili' }, { k: 'budget', label: 'Budget' }, { k: 'bayar', label: 'Cara bayar' },
  { k: 'usia', label: 'Usia' }, { k: 'tujuan', label: 'Tujuan beli' },
];
export const MIN_KUAL = 3;
const terisi = (l, k) => k === 'budget' ? Number(l?.budget) > 0 : String(l?.[k] ?? '').trim() !== '';
export const jumlahKual = l => KOLOM_KUAL.filter(c => terisi(l, c.k)).length;
export const kolomKosong = l => KOLOM_KUAL.filter(c => !terisi(l, c.k)).map(c => c.label);
// Marcom mengoper lead ke sales: minimal 3 dari 5 data kualifikasi terisi, kecuali alasan dilewati ditulis (mis. konsumen belum mau menjawab)
export function cekKualOper(l, lewati) {
  if (jumlahKual(l) >= MIN_KUAL) return null;
  if (String(lewati || '').trim().length >= 10) return null;
  return `Sebelum oper ke sales, isi minimal ${MIN_KUAL} dari 5 data kualifikasi (domisili, budget, cara bayar, usia, tujuan beli). ` +
    `Baru terisi ${jumlahKual(l)}; yang kosong: ${kolomKosong(l).join(', ')}. Bila konsumen belum mau menjawab, tulis alasannya di kolom "Alasan data belum lengkap".`;
}
