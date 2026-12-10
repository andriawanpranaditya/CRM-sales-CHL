// Periode laporan bebas (Report Sales & Report Marketing): tanggal valid, tidak melewati hari ini.
// Pembanding: bila periode = satu bulan (penuh atau berjalan) → bulan sebelumnya pada rentang hari yang sama;
// selain itu → rentang dengan panjang hari sama tepat sebelum periode.
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const geserTgl = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const selisihHari = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 864e5);
const tgp = t => `${Number(t.slice(8, 10))} ${BLN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}`;
const tgs = t => `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}`;

export function periodeLaporan(dari, sampai) {
  const kini = hariIniWIB();
  const ok = t => /^\d{4}-\d{2}-\d{2}$/.test(t || '');
  let s = ok(sampai) ? sampai : kini; if (s > kini) s = kini;
  let d = ok(dari) ? dari : s.slice(0, 7) + '-01'; if (d > s) d = s;
  const n = selisihHari(s, d) + 1;
  if (d.endsWith('-01') && d.slice(0, 7) === s.slice(0, 7)) {
    const [y, m] = d.split('-').map(Number), awalL = m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
    const akhirL = geserTgl(d, -1), penuh = geserTgl(s, 1).endsWith('-01'); // bulan penuh → dibanding bulan lalu penuh
    const sL = penuh ? Number(akhirL.slice(8, 10)) : Math.min(Number(s.slice(8, 10)), Number(akhirL.slice(8, 10)));
    return { dari: d, sampai: s, hari: n, satuBulan: true, dariLalu: awalL, sampaiLalu: awalL.slice(0, 8) + String(sL).padStart(2, '0') };
  }
  return { dari: d, sampai: s, hari: n, satuBulan: false, dariLalu: geserTgl(d, -n), sampaiLalu: geserTgl(d, -1) };
}
export function labelPeriode(dari, sampai) {
  if (!dari || !sampai) return '';
  if (dari === sampai) return tgp(dari);
  const akhirBln = new Date(Date.UTC(Number(dari.slice(0, 4)), Number(dari.slice(5, 7)), 0)).toISOString().slice(0, 10);
  if (dari.endsWith('-01') && sampai === akhirBln) return `${BLN[Number(dari.slice(5, 7)) - 1]} ${dari.slice(0, 4)}`;
  if (dari.slice(0, 7) === sampai.slice(0, 7)) return `${Number(dari.slice(8, 10))}–${tgp(sampai)}`;
  if (dari.slice(0, 4) === sampai.slice(0, 4)) return `${tgs(dari)} – ${tgp(sampai)}`;
  return `${tgp(dari)} – ${tgp(sampai)}`;
}
