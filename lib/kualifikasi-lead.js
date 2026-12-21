// Data kualifikasi lead (dipakai Analisa Marcom: "Data kualifikasi lead lengkap ≥3 kolom" & kecocokan target persona)
export const KOLOM_KUAL = [
  { k: 'domisili', label: 'Domisili' }, { k: 'budget', label: 'Budget' }, { k: 'bayar', label: 'Cara bayar' },
  { k: 'usia', label: 'Usia' }, { k: 'tujuan', label: 'Tujuan beli' },
];
export const MIN_KUAL = 3;
const terisi = (l, k) => k === 'budget' ? Number(l?.budget) > 0 : String(l?.[k] ?? '').trim() !== '';
export const jumlahKual = l => KOLOM_KUAL.filter(c => terisi(l, c.k)).length;
export const kolomKosong = l => KOLOM_KUAL.filter(c => !terisi(l, c.k)).map(c => c.label);
// Marcom mengoper lead ke sales: cukup No. WhatsApp konsumen yang valid (aturan Head of S&M, 21 Des 2026).
// Data kualifikasi (domisili, budget, cara bayar, usia, tujuan beli) tetap dianjurkan & dinilai di Analisa Marcom, tapi tidak lagi menahan oper lead.
export function cekKualOper(l) {
  return String(l?.wa ?? '').replace(/\D/g, '').length >= 9 ? null : 'Isi No. WhatsApp konsumen dulu sebelum lead dioper ke sales.';
}
