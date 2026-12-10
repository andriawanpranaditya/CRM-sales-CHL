// ===== Bagian "Visitor" versi Word — dipakai Report Sales & Report Marketing (angka sama dengan slide Visitor) =====
import { kelompokTgl } from './laporan-bulanan-slide';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ang = v => Math.round(Number(v) || 0).toLocaleString('id-ID');
const pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';

// V / VL = visitorRekap periode ini / pembanding · mode 'sales' | 'marketing'
export function htmlVisitorDoc(V, VL, { no, dari, sampai, hari, kolIni = 'Periode ini', kolLalu = 'Sebelumnya', mode = 'sales' } = {}) {
  if (!V) return '';
  const L = VL || {}, mk = mode === 'marketing', n = 'style="text-align:right"';
  const T = kelompokTgl(V.perTgl, dari, sampai, hari || 1);
  const pL = arr => Object.fromEntries(arr || []);
  const tabel = (kol, rows, total, totalL) => `<table style="width:auto;min-width:55%"><tr><th>${kol}</th><th ${n}>${esc(kolIni)}</th><th ${n}>${esc(kolLalu)}</th></tr>
${rows.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td ${n}><b>${ang(b)}</b></td><td ${n}>${c == null ? '' : ang(c)}</td></tr>`).join('')}
<tr class="tot"><td>Total</td><td ${n}>${ang(total)}</td><td ${n}>${ang(totalL)}</td></tr></table>`;
  const daftar = (arr, arrL, maks) => { const m = pL(arrL); return (arr || []).slice(0, maks).map(([a, b]) => [a, b, m[a] || 0]); };
  const utama = mk ? V.mkt : V.total, utamaL = mk ? (L.mkt || 0) : (L.total || 0);
  const ubah = utamaL ? ` (${utama >= utamaL ? '▲' : '▼'} ${Math.abs(Math.round((utama - utamaL) / utamaL * 100))}% vs ${ang(utamaL)})` : '';
  const tren = `<table style="width:auto;min-width:40%"><tr><th>${T.satuan === 'hari' ? 'Tanggal' : T.satuan === 'minggu' ? 'Minggu (mulai Senin)' : 'Bulan'}</th><th ${n}>Visitor</th>${mk ? `<th ${n}>Dari marketing</th>` : ''}</tr>
${T.data.filter(x => x.n || T.satuan !== 'hari').map(x => `<tr><td>${esc(T.satuan === 'hari' ? x.k.slice(8, 10) + '/' + x.k.slice(5, 7) : x.l)}</td><td ${n}>${ang(x.n)}</td>${mk ? `<td ${n}>${ang(x.mkt)}</td>` : ''}</tr>`).join('')}
<tr class="tot"><td>Total</td><td ${n}>${ang(V.total)}</td>${mk ? `<td ${n}>${ang(V.mkt)}</td>` : ''}</tr></table>`;
  return `<h2>${no}. VISITOR${mk ? ' DARI LEAD MARKETING' : ''}</h2>
<p>${mk ? `<b>${ang(V.mkt)}</b> visitor dari lead marketing (${pc(V.mkt, V.total)} dari total <b>${ang(V.total)}</b> visitor)${ubah}, ${ang(V.unikMkt)} orang berbeda.`
    : `Total visitor <b>${ang(V.total)}</b>${ubah} · ${ang(V.unik)} orang berbeda · rata-rata ${(V.total / Math.max(1, hari || 1)).toLocaleString('id-ID', { maximumFractionDigits: 1 })}/hari · ${ang(V.agent)} kunjungan agent · ${ang(V.mkt)} dari lead marketing (${pc(V.mkt, V.total)}).`}</p>
${mk ? `<h3>Per kanal marketing</h3>${tabel('Kanal', daftar(V.perKanalMkt, L.perKanalMkt, 10), V.mkt, L.mkt || 0)}`
    : `<h3>Asal kedatangan</h3>${tabel('Asal', [['Janji temu', V.janji, L.janji || 0], ['Walk in (lead baru)', V.walkin, L.walkin || 0], ['Datang tanpa janji', V.tanpa, L.tanpa || 0], ['Saat Reserved/Booking', V.trx, L.trx || 0]], V.total, L.total || 0)}
<h3>Per sales</h3>${tabel('Sales', daftar(V.perSales, L.perSales, 20), V.total, L.total || 0)}
${(V.perSumber || []).length ? `<h3>Sumber lead visitor</h3>${tabel('Sumber', daftar(V.perSumber, L.perSumber, 10), V.total, L.total || 0)}` : ''}`}
<h3>Visitor per ${T.satuan}</h3>${tren}
<p class="kecil muted">Satu orang dihitung sekali per hari — angka sama dengan menu Janjian &amp; Visitor › Rekap visitor.</p>`;
}
