// ===== Urutan transaksi di hari yang sama =====
// Aturan lama: di hari yang sama Batal selalu diproses lebih dulu, lalu kontrak baru (ganti kontrak di unit yang sama).
// Itu keliru bila kontraknya sendiri dibuat & dibatalkan di hari yang sama (mis. konsumen pindah unit hari itu juga):
// Batal-nya jadi diproses sebelum Booking, sehingga Booking-nya terlihat masih aktif (unit dobel).
// Aturan baru per konsumen + unit: Batal di hari D diproses dulu HANYA bila sebelum hari D konsumen itu masih punya
// kontrak aktif di unit tersebut; bila tidak, kontrak hari D diproses dulu lalu Batal-nya.
const KONTRAK = new Set(['Reserved', 'Booking', 'Closing']);
export function urutKejadian(trx, tglDari = t => t.tgl) {
  const kunci = t => (t.lead_code || '') + '|' + (t.unit || '');
  // status terakhir per konsumen+unit sebelum tiap tanggal
  const perKunci = new Map();
  [...trx].sort((a, b) => String(tglDari(a)).localeCompare(String(tglDari(b))) || (a.id || 0) - (b.id || 0))
    .forEach(t => { const k = kunci(t); (perKunci.get(k) || perKunci.set(k, []).get(k)).push(t); });
  const aktifSebelum = new Map(); // kunci|tgl → true bila ada kontrak aktif sebelum tgl itu
  perKunci.forEach((ev, k) => {
    let aktif = false, i = 0;
    while (i < ev.length) {
      const d = String(tglDari(ev[i])); aktifSebelum.set(k + '|' + d, aktif);
      const hari = []; while (i < ev.length && String(tglDari(ev[i])) === d) hari.push(ev[i++]);
      // status akhir hari itu: bila ada kontrak baru setelah batal (ganti kontrak) → aktif; kontrak & batal sendiri di hari sama → tidak aktif
      const adaKontrak = hari.some(t => KONTRAK.has(t.jenis)), adaBatal = hari.some(t => t.jenis === 'Batal');
      aktif = adaBatal ? (aktif && adaKontrak) : (aktif || adaKontrak);
    }
  });
  const rank = t => t.jenis !== 'Batal' ? 1 : aktifSebelum.get(kunci(t) + '|' + String(tglDari(t))) ? 0 : 2;
  return [...trx].sort((a, b) => String(tglDari(a)).localeCompare(String(tglDari(b))) || rank(a) - rank(b) || (a.id || 0) - (b.id || 0));
}
