// ===== Pengunci HANYA-BACA untuk WhatsApp =====
// Nomor WA official dipegang tim marcom di HP (WhatsApp Business app, mode coexistence).
// CRM hanya MENERIMA chat masuk lewat webhook (lead + sumber iklan tercatat otomatis) dan
// TIDAK PERNAH mengirim apa pun dari nomor itu: tidak membalas, tidak mengirim formulir,
// tidak menjalankan balasan AI, tidak membuat formulir (Flow) di WhatsApp Manager.
// Kunci aktif secara bawaan. Hanya bisa dibuka dengan env WA_BOLEH_KIRIM=ya di Vercel (sengaja tidak ada tombol di aplikasi).

export const waHanyaBaca = () => String(process.env.WA_BOLEH_KIRIM || '').trim().toLowerCase() !== 'ya';

export const PESAN_KUNCI = 'CRM dikunci hanya-baca untuk WhatsApp — balasan dikirim tim marcom dari HP official, bukan dari CRM.';

export function cegahKirimWA() {
  if (waHanyaBaca()) throw new Error(PESAN_KUNCI);
}
