// ===== Report Sales — versi dokumen Word (angka sama dengan slide) =====
// Dipakai halaman Report Sales (components/ReportSlide). Isi: ringkasan, kinerja sales, transaksi, prospek. Target tahun depan hanya di Presentasi Rakor.
// Bagian marketing ada di Report Marketing (lib/report-marketing-doc.js).
import { labelPeriode } from './periode-laporan';
import { htmlVisitorDoc } from './visitor-doc';

const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const namaBulan = b => b ? `${BLN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}` : '';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rp = n => { const v = Number(n) || 0; return !v ? 'Rp0' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v).toLocaleString('id-ID'); };
const tg = t => t ? new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—';
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
const raporR = p => p >= 90 ? 'Sangat baik' : p >= 80 ? 'Baik' : p >= 60 ? 'Cukup' : 'Perlu perbaikan';

export function htmlReportSales(d, { logoTag = '', me = {} } = {}) {
  const r = d.ini.ringkas, s = d.lalu.ringkas, T = d.target || {};
  const projLabel = d.project || d.projects[0];
  const rentang = d.jenis === 'rentang', lab = labelPeriode(d.dari, d.sampai), labL = labelPeriode(d.dariLalu, d.sampaiLalu);
  const pemb = rentang ? 'periode sebelumnya' : d.berjalan ? `periode sama ${namaBulan(d.sebelum)}` : 'bulan lalu';
  let nomor = 0; const no = () => ++nomor;
  // Kalimat sorotan mengikuti editan di slide (diubah / dihapus)
  const TK = d.teks || {}, HAPUS = '[[hapus]]';
  const pakai = (id, asal, maks = 6) => (asal || []).slice(0, maks).map((x, i) => TK[`${id}.${i + 1}`] ?? x).filter(x => String(x || '').trim() && x !== HAPUS);
  const baik = pakai('sorotan-baik', d.sorotan.baik), perhatian = pakai('sorotan-awas', d.sorotan.perhatian);
  const c = 'style="text-align:center"', n = 'style="text-align:right"';
  const delta = (a, b, uang) => { if (a === b) return `<span class="muted">= ${pemb}</span>`; const naik = a > b;
    return `<span style="color:${naik ? '#23694A' : '#B3402F'}">${naik ? '▲' : '▼'} ${b ? Math.abs(Math.round((a - b) / b * 100)) + '%' : 'baru'}</span> <span class="muted">(${uang ? rp(b) : b})</span>`; };
  const kpi = [['Lead masuk', r.lead, s.lead], ['Visitor', r.visitor, s.visitor], ['Reserved baru', r.reserved, s.reserved], ['Booking (unit)', r.booking, s.booking], ['Nilai Booking', r.nilai, s.nilai, 1], ['Biaya marketing', r.biaya, s.biaya, 1]];
  const ps = d.ini.perSales;
  const tot = k => ps.reduce((a, x) => a + (x[k] || 0), 0);
  const porsi = d.berjalan && d.hk?.total ? d.hk.lewat / d.hk.total : 1; // bulan berjalan: target dinilai sesuai hari kerja yang sudah lewat
  const warnaSales = x => !T.booking ? '' : x.booking >= T.booking || (d.berjalan && x.booking >= T.booking * porsi) ? 'background:#E3F1E8' : x.booking > 0 ? 'background:#FBF1DC' : x.peran === 'Sales in-house' && porsi >= 0.4 ? 'background:#F8E1DC' : '';
  const Y = d.proyeksi;
  // Prospek yang dihapus di slide tidak ikut di Word
  const hapusP = new Set(d.prospekAtur?.hapus || []);
  const daftarP = (d.prospek?.daftar || []).filter(p => !hapusP.has(String(p.lead_code || '').replace(/[^\w-]+/g, '_')));
  const P = d.prospek, KW = { 'Siap closing': '#F6E3C0', 'Prospek kuat': '#FBF1DC', 'Perlu didorong': '#FFFFFF' };
  const trx = d.ini.transaksi;
  return `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Report Sales ${esc(lab)}</title>
<style>
body{font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#1C2B23;margin:0;padding:18px 22px;background:#fff}
h1{font-size:19pt;color:#23694A;margin:0} h2{font-size:13pt;color:#23694A;border-bottom:2px solid #C9922E;padding-bottom:4px;margin:22px 0 8px;page-break-after:avoid}
h3{font-size:11pt;margin:14px 0 6px;color:#1C2B23;page-break-after:avoid}
table{border-collapse:collapse;width:100%;font-size:9.5pt;page-break-inside:auto} th{background:#1C2B23;color:#fff;padding:5px 7px;text-align:left;font-weight:600}
td{border:1px solid #D8D6CC;padding:4px 7px;vertical-align:top} tr{page-break-inside:avoid}
.muted{color:#6B7A70} .kecil{font-size:8.5pt} ul{margin:4px 0 4px 18px;padding:0} li{margin:3px 0}
.big{font-size:17pt;font-weight:bold;color:#23694A} .tot td{font-weight:bold;background:#F5F2EA}
.box{border:1px solid #D8D6CC;border-left:4px solid #C9922E;padding:8px 12px;margin:8px 0;background:#FBFAF6}
@media screen and (max-width:700px){body{padding:10px} table{font-size:8.5pt} td,th{padding:3px 4px}}
</style></head><body>
<table style="border:none;width:100%"><tr><td style="border:none;width:80px;vertical-align:middle">${logoTag}</td>
<td style="border:none;vertical-align:middle"><p style="letter-spacing:3px;color:#C9922E;font-weight:bold;margin:0">CIPTA HARMONI LESTARI</p>
<h1>REPORT SALES</h1><p style="margin:2px 0 0;font-size:13pt;font-weight:bold;color:#1C2B23">${esc(projLabel)} · ${esc(lab)}</p></td></tr></table>
<p class="muted">Periode: <b>${tg(d.dari)} – ${tg(d.sampai)} ${d.sampai.slice(0, 4)}</b>${d.berjalan ? ` · <b style="color:#B3402F">bulan berjalan, belum tutup buku</b> (hari kerja ke-${d.hk.lewat} dari ${d.hk.total}, sisa ${d.hk.sisa})` : (rentang ? '' : ' · tutup buku')} &nbsp;|&nbsp; Pembanding: ${esc(labL)}${d.berjalan ? ' (rentang hari yang sama)' : ''} &nbsp;|&nbsp; Dibuat ${new Date().toLocaleString('id-ID')}${me.name ? ' oleh ' + esc(me.name) : ''}</p>

<h2>${no()}. RINGKASAN EKSEKUTIF</h2>
<table><tr>${kpi.map(k => `<th ${c}>${k[0]}</th>`).join('')}</tr>
<tr>${kpi.map(k => `<td ${c}><div class="big">${k[3] ? rp(k[1]) : k[1]}</div><div class="kecil">${delta(k[1], k[2], k[3])}</div></td>`).join('')}</tr></table>
<p class="kecil muted">Booking = penjualan diakui pada tanggal Booking (Reserved belum diakui penjualan); Booking yang kemudian batal tidak dihitung. Nilai Booking = harga jual unit.</p>
${baik.length ? `<h3>Yang berjalan baik</h3><ul>${baik.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${perhatian.length ? `<h3>Perlu perhatian</h3><ul>${perhatian.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${Y ? `<div class="box" style="border-left-color:#23694A"><b>Proyeksi akhir ${esc(namaBulan(d.bulan))}:</b> ${Y.booking ? `sudah ${Y.booking} Booking (${rp(Y.nilai)}) s.d. ${tg(d.sampai)} + perkiraan ±${Y.tambahan.toLocaleString('id-ID')} unit dari prospek = ` : `belum ada Booking masuk s.d. ${tg(d.sampai)} · perkiraan dari prospek `}<b>±${Y.unit.toLocaleString('id-ID')} unit · ${rp(Y.total)}</b>${Y.targetTim ? ` terhadap target tim ${Y.targetTim} unit (${Y.nSales} sales in-house × ${T.booking}) — capaian saat ini ${pct(Y.booking, Y.targetTim)}, waktu berjalan ${Math.round(Y.porsi * 100)}%` : ''}.</div>` : ''}
<div class="box"><b>Prospek ${rentang ? 'ke depan' : d.berjalan ? 'sisa bulan ini' : 'bulan berikutnya'}:</b> ${esc(d.sorotan.prospek)}</div>
${d.projects.length > 1 ? `<h3>Per project</h3><table><tr><th>Project</th><th ${c}>Lead</th><th ${c}>Visitor</th><th ${c}>Reserved</th><th ${c}>Booking</th><th ${n}>Nilai Booking</th></tr>
${d.ini.perProject.map(p => `<tr><td><b>${esc(p.project)}</b></td><td ${c}>${p.lead}</td><td ${c}>${p.visitor}</td><td ${c}>${p.reserved}</td><td ${c}><b>${p.booking}</b></td><td ${n}>${rp(p.nilai)}</td></tr>`).join('')}</table>` : ''}

<h2>${no()}. KINERJA SALES</h2>
<table><tr><th>Sales</th><th ${c}>Lead dibagi / dioper</th><th ${c}>Respon ≤ ${r.batasBagus || 10} mnt</th><th ${c}>Dialihkan</th><th ${c}>Lead mandiri</th><th ${c}>Follow up<br><span class="kecil">(dibalas)</span></th><th ${c}>Janji temu</th><th ${c}>Visitor</th><th ${c}>Reserved</th><th ${c}>Booking${T.booking ? '<br><span class="kecil">target ' + T.booking + '</span>' : ''}</th><th ${n}>Nilai</th></tr>
${ps.length ? ps.map(x => `<tr style="${warnaSales(x)}"><td><b>${esc(x.nama)}</b><br><span class="kecil muted">${esc(x.peran)}</span></td>
<td ${c}>${x.leadTerima}</td><td ${c}>${x.responSelesai ? pct(x.responTepat, x.responSelesai) + ' <span class="kecil muted">(' + x.responTepat + '/' + x.responSelesai + ')</span><br><span class="kecil">' + raporR(x.responTepat / x.responSelesai * 100) + '</span>' : '—'}</td><td ${c}>${x.dialihkan}</td>
<td ${c}>${x.akun ? x.leadMandiri + (T.lead && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.lead + '</span>' : '') : '—'}</td>
<td ${c}>${x.akun ? x.fu + ' <span class="kecil muted">(' + x.fuBalas + ')</span>' : '—'}</td><td ${c}>${x.janji}${T.janji && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.janji + '</span>' : ''}</td>
<td ${c}>${x.visitor}${T.kunjungan && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.kunjungan + '</span>' : ''}</td><td ${c}>${x.reserved}</td><td ${c}><b>${x.booking}</b></td><td ${n}>${rp(x.nilai)}</td></tr>`).join('')
  : `<tr><td colspan="11" class="muted">Belum ada aktivitas sales di periode ini.</td></tr>`}
<tr class="tot"><td>Total</td><td ${c}>${r.leadTerima}</td><td ${c}>${pct(r.responTepat, r.responSelesai)}</td><td ${c}>${r.dialihkan}</td><td ${c}>${tot('leadMandiri')}</td><td ${c}>${tot('fu')}</td><td ${c}>${tot('janji')}</td><td ${c}>${tot('visitor')}</td><td ${c}>${tot('reserved')}</td><td ${c}>${tot('booking')}</td><td ${n}>${rp(tot('nilai'))}</td></tr></table>
<p class="kecil muted">Respon lead = data menu Distribusi Lead (respon lewat FU, WA, telepon, janji temu dalam jam kerja). Rapor: direspon ≤ ${r.batasBagus || 10} menit = bagus (≥ 90% sangat baik · ≥ 80% baik · ≥ 60% cukup); target ideal ≤ ${r.batasRespon || 5} menit (${r.responIdeal || 0} lead). Lewat ${r.batasBagus || 10} menit lead dialihkan ke sales lain. Angka "/x" = target bulanan di menu Target Sales. Penjualan agent dihitung ke koordinatornya (Bio → Esteem, Permai → LJH).</p>
${r.drop ? `<p><b>Lead di-drop:</b> ${r.drop} lead — ${d.ini.dropInfo.marcom} oleh Marcom (belum dioper), ${d.ini.dropInfo.sales} oleh sales.</p>
<table style="width:auto;min-width:50%"><tr><th>Alasan drop</th><th ${c}>Marcom</th><th ${c}>Sales</th><th ${c}>Total</th></tr>
${d.ini.alasanDrop.map(([a, k]) => { const m = (d.ini.dropInfo.perPosisi[0][1].find(x => x[0] === a) || [0, 0])[1], sl = (d.ini.dropInfo.perPosisi[1][1].find(x => x[0] === a) || [0, 0])[1]; return `<tr><td>${esc(a)}</td><td ${c}>${m}</td><td ${c}>${sl}</td><td ${c}><b>${k}</b></td></tr>`; }).join('')}</table>
<p class="kecil muted">Satu lead dihitung sekali (drop terakhir di periode). Drop lama tanpa tanggal & alasan ("riwayat perkiraan") tidak dihitung. "Alasan lain" = alasan yang ditulis bebas di luar pilihan baku.</p>` : ''}

${htmlVisitorDoc(d.ini.visitorRekap, d.lalu?.visitorRekap, { no: no(), dari: d.dari, sampai: d.sampai, hari: d.hari || (Date.parse(d.sampai) - Date.parse(d.dari)) / 864e5 + 1, kolIni: rentang ? 'Periode ini' : namaBulan(d.bulan), kolLalu: rentang ? 'Sebelumnya' : namaBulan(d.sebelum) })}
<h2>${no()}. TRANSAKSI ${rentang ? esc(lab.toUpperCase()) : d.berjalan ? 'S.D. ' + esc(tg(d.sampai).toUpperCase()) : 'BULAN INI'}</h2>
<table><tr><th>Tanggal</th><th>Jenis</th><th>Konsumen</th><th>Unit</th><th>Penjual</th><th>Asal lead</th><th>Cara bayar</th><th ${n}>Nilai</th><th ${c}>Lead → Booking</th></tr>
${trx.length ? trx.map(t => `<tr${t.jenis === 'Booking' ? ' style="background:#E3F1E8"' : /Batal/.test(t.jenis) ? ' style="background:#F8E1DC"' : ''}><td>${tg(t.tgl)}</td><td><b>${esc(t.jenis)}</b>${t.dariReserved ? '<br><span class="kecil muted">Reserved ' + tg(t.dariReserved) + '</span>' : ''}</td>
<td>${esc(t.nama)} <span class="kecil muted">${esc(t.lead_code)}${d.projects.length > 1 ? ' · ' + esc(t.project) : ''}</span></td><td>${esc(t.unit || '—')}</td><td>${esc(t.penjual)}</td><td>${esc(t.kanal || t.sumber || '—')}</td><td>${esc(t.bayar || '—')}</td>
<td ${n}>${t.nilai ? rp(t.nilai) : '—'}</td><td ${c}>${t.hari != null ? t.hari + ' hari' : '—'}</td></tr>`).join('') : `<tr><td colspan="9" class="muted">Tidak ada transaksi di periode ini.</td></tr>`}</table>
<p class="kecil muted">Reserved yang di periode yang sama naik ke Booking ditulis satu baris sebagai Booking. ${r.hariMedian != null ? `Median waktu dari lead masuk sampai Booking: ${r.hariMedian} hari.` : ''}</p>

<h2>${no()}. PROSPEK YANG BISA DI-CLOSING</h2>
<p class="muted kecil">Posisi per ${tg(d.kini)}. Prospek = status Reserved, Hot, Site Visit, Appointment, atau Warm yang dalam 14 hari terakhir masih membalas atau di-update follow up-nya oleh sales. Skor 0–100 dari tahap pipeline, kunjungan, janji temu terjadwal, kapan terakhir membalas, kelengkapan data (tipe, cara bayar, budget, rencana beli), dan tanda potensi batal.</p>
<table><tr><th>Kategori</th><th ${c}>Jumlah</th><th ${n}>Potensi nilai</th><th ${c}>Asumsi peluang</th></tr>
${P.ringkas.map((k, i) => `<tr style="background:${KW[k.kategori]}"><td><b>${esc(k.kategori)}</b> <span class="kecil muted">${['skor ≥ 65', 'skor 45–64', 'skor 30–44'][i]}</span></td><td ${c}><b>${k.n}</b></td><td ${n}>${rp(k.nilai)}</td><td ${c}>${['60%', '30%', '10%'][i]}</td></tr>`).join('')}
<tr class="tot"><td>Perkiraan tambahan Booking dari prospek (kasar)</td><td ${c}>±${P.perkiraan.unit.toLocaleString('id-ID')} unit</td><td ${n}>${rp(P.perkiraan.nilai)}</td><td></td></tr></table>
<table style="margin-top:8px"><tr><th style="width:22px">#</th><th>Konsumen</th><th>Sales</th><th ${c}>Skor</th><th>Posisi</th><th>Update terakhir</th><th>Langkah closing</th></tr>
${daftarP.length ? daftarP.map((p, i) => `<tr style="background:${KW[p.kategori]}"><td>${i + 1}</td>
<td><b>${esc(p.nama)}</b><br><span class="kecil muted">${p.baru ? 'ditambah manual' : esc(p.lead_code)}${d.projects.length > 1 ? ' · ' + esc(p.project) : ''}</span><br><span class="kecil">${esc([p.tipe, p.bayar, p.rencana ? 'beli ' + p.rencana : ''].filter(Boolean).join(' · ') || '—')}</span></td>
<td>${esc(p.sales)}</td><td ${c}><b>${p.skor}</b><br><span class="kecil">${esc(p.kategori)}</span></td>
<td class="kecil"><b>${esc(p.status)}</b>${p.unit ? ' · ' + esc(p.unit) : ''}${p.datang ? '<br>Datang ' + tg(p.datang) : ''}${p.janji ? '<br>Janji ' + tg(p.janji) : ''}${p.catatan ? '<br>' + esc(p.catatan) : p.baru ? '' : p.balasTerakhir ? '<br>Balas ' + tg(p.balasTerakhir) : '<br>Belum tercatat membalas'}</td>
<td class="kecil">${p.update ? esc(p.update) + ' <span class="muted">(' + tg(p.tglUpdate) + ')</span>' : (p.baru ? '<span class="muted">—</span>' : '<span class="muted">Belum ada catatan FU sales</span>')}</td>
<td class="kecil">${p.langkah.map(x => '• ' + esc(x)).join('<br>')}</td></tr>`).join('') : `<tr><td colspan="7" class="muted">Belum ada prospek aktif yang memenuhi kriteria.</td></tr>`}</table>

${d.catatan ? `<h2>${no()}. CATATAN &amp; RENCANA</h2><div class="box" style="white-space:pre-wrap">${esc(d.catatan)}</div>` : ''}
<p class="muted kecil" style="margin-top:22px">Report ini disusun otomatis oleh CRM Sales CHL dari data lead, follow up, janji temu, dan transaksi — copyright &copy; 2026 by Andriawanp.</p>
</body></html>`;
}
