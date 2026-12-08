'use client';
import { useEffect, useRef, useState } from 'react';
import Toast, { toast } from '@/components/Toast';
import { api, catatUnduh, tanpaHeaderCetak } from '@/components/util';
import { bolehPresentasi } from '@/lib/presentasi';

// ===== Laporan Bulanan Sales & Marketing (menu Laporan) =====
// Khusus akun Head of Sales & Marketing · selalu per project (Bio District & Permai Indah tidak digabung).
// Default: tgl 1–5 → bulan lalu (tutup buku), selebihnya bulan berjalan s.d. hari ini. Tanggal potong bisa diatur bila dipresentasikan sebelum bulan berakhir.
// Satu dokumen yang sama untuk tampilan layar, Word, dan PDF.
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const hariIni = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const namaBulan = b => b ? `${BLN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}` : '';
const bulanAwal = () => Number(hariIni().slice(8, 10)) <= 5 ? bulanLalu() : hariIni().slice(0, 7);
const bulanLalu = () => { const [y, m] = hariIni().slice(0, 7).split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const pilihanBulan = () => { const out = []; let [y, m] = hariIni().slice(0, 7).split('-').map(Number);
  for (let i = 0; i < 13; i++) { out.push(`${y}-${String(m).padStart(2, '0')}`); m--; if (!m) { m = 12; y--; } } return out; };
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rp = n => { const v = Number(n) || 0; return !v ? 'Rp0' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v).toLocaleString('id-ID'); };
const tg = t => t ? new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—';
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';

function htmlLaporan(d, { logoTag = '', me = {} } = {}) {
  const r = d.ini.ringkas, s = d.lalu.ringkas, T = d.target || {};
  const projLabel = d.project || d.projects[0];
  const pemb = d.berjalan ? `periode sama ${namaBulan(d.sebelum)}` : 'bulan lalu';
  const c = 'style="text-align:center"', n = 'style="text-align:right"';
  const delta = (a, b, uang) => { if (a === b) return `<span class="muted">= ${pemb}</span>`; const naik = a > b;
    return `<span style="color:${naik ? '#23694A' : '#B3402F'}">${naik ? '▲' : '▼'} ${b ? Math.abs(Math.round((a - b) / b * 100)) + '%' : 'baru'}</span> <span class="muted">(${uang ? rp(b) : b})</span>`; };
  const kpi = [['Lead masuk', r.lead, s.lead], ['Visitor', r.visitor, s.visitor], ['Reserved baru', r.reserved, s.reserved], ['Booking (unit)', r.booking, s.booking], ['Nilai Booking', r.nilai, s.nilai, 1], ['Biaya marketing', r.biaya, s.biaya, 1]];
  const ps = d.ini.perSales;
  const tot = k => ps.reduce((a, x) => a + (x[k] || 0), 0);
  const porsi = d.berjalan && d.hk?.total ? d.hk.lewat / d.hk.total : 1; // bulan berjalan: target dinilai sesuai hari kerja yang sudah lewat
  const warnaSales = x => !T.booking ? '' : x.booking >= T.booking || (d.berjalan && x.booking >= T.booking * porsi) ? 'background:#E3F1E8' : x.booking > 0 ? 'background:#FBF1DC' : x.peran === 'Sales in-house' && porsi >= 0.4 ? 'background:#F8E1DC' : '';
  const Y = d.proyeksi;
  const kanal = d.ini.kanal, camp = d.ini.campaign, sr = d.ini.serah;
  const P = d.prospek, KW = { 'Siap closing': '#F6E3C0', 'Prospek kuat': '#FBF1DC', 'Perlu didorong': '#FFFFFF' };
  const trx = d.ini.transaksi;
  return `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Laporan Bulanan ${esc(namaBulan(d.bulan))}</title>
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
<h1>LAPORAN BULANAN SALES &amp; MARKETING</h1><p style="margin:2px 0 0;font-size:13pt;font-weight:bold;color:#1C2B23">${esc(projLabel)} · ${esc(namaBulan(d.bulan))}</p></td></tr></table>
<p class="muted">Periode: <b>${tg(d.dari)} – ${tg(d.sampai)} ${d.sampai.slice(0, 4)}</b>${d.berjalan ? ` · <b style="color:#B3402F">bulan berjalan, belum tutup buku</b> (hari kerja ke-${d.hk.lewat} dari ${d.hk.total}, sisa ${d.hk.sisa})` : ' · tutup buku'} &nbsp;|&nbsp; Pembanding: ${esc(namaBulan(d.sebelum))}${d.berjalan ? ' 1 – ' + tg(d.sampaiPembanding) + ' (rentang hari yang sama)' : ''} &nbsp;|&nbsp; Dibuat ${new Date().toLocaleString('id-ID')}${me.name ? ' oleh ' + esc(me.name) : ''}</p>

<h2>1. RINGKASAN EKSEKUTIF</h2>
<table><tr>${kpi.map(k => `<th ${c}>${k[0]}</th>`).join('')}</tr>
<tr>${kpi.map(k => `<td ${c}><div class="big">${k[3] ? rp(k[1]) : k[1]}</div><div class="kecil">${delta(k[1], k[2], k[3])}</div></td>`).join('')}</tr></table>
<p class="kecil muted">Booking = penjualan diakui pada tanggal Booking (Reserved belum diakui penjualan); Booking yang kemudian batal tidak dihitung. Nilai Booking = harga jual unit.</p>
<h3>Yang berjalan baik</h3><ul>${d.sorotan.baik.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
${d.sorotan.perhatian.length ? `<h3>Perlu perhatian</h3><ul>${d.sorotan.perhatian.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
${Y ? `<div class="box" style="border-left-color:#23694A"><b>Proyeksi akhir ${esc(namaBulan(d.bulan))}:</b> sudah ${Y.booking} Booking (${rp(Y.nilai)}) s.d. ${tg(d.sampai)} + perkiraan ±${Y.tambahan.toLocaleString('id-ID')} unit dari prospek = <b>±${Y.unit.toLocaleString('id-ID')} unit · ${rp(Y.total)}</b>${Y.targetTim ? ` terhadap target tim ${Y.targetTim} unit (${Y.nSales} sales in-house × ${T.booking}) — capaian saat ini ${pct(Y.booking, Y.targetTim)}, waktu berjalan ${Math.round(Y.porsi * 100)}%` : ''}.</div>` : ''}
<div class="box"><b>Prospek ${d.berjalan ? 'sisa bulan ini' : 'bulan berikutnya'}:</b> ${esc(d.sorotan.prospek)}</div>
${d.projects.length > 1 ? `<h3>Per project</h3><table><tr><th>Project</th><th ${c}>Lead</th><th ${c}>Visitor</th><th ${c}>Reserved</th><th ${c}>Booking</th><th ${n}>Nilai Booking</th></tr>
${d.ini.perProject.map(p => `<tr><td><b>${esc(p.project)}</b></td><td ${c}>${p.lead}</td><td ${c}>${p.visitor}</td><td ${c}>${p.reserved}</td><td ${c}><b>${p.booking}</b></td><td ${n}>${rp(p.nilai)}</td></tr>`).join('')}</table>` : ''}

<h2>2. KINERJA SALES</h2>
<table><tr><th>Sales</th><th ${c}>Lead diterima</th><th ${c}>FU ≤ 1 hari</th><th ${c}>Lead mandiri</th><th ${c}>Follow up<br><span class="kecil">(dibalas)</span></th><th ${c}>Janji temu</th><th ${c}>Visitor</th><th ${c}>Reserved</th><th ${c}>Booking${T.booking ? '<br><span class="kecil">target ' + T.booking + '</span>' : ''}</th><th ${n}>Nilai</th><th ${c}>Visitor → Booking</th></tr>
${ps.length ? ps.map(x => `<tr style="${warnaSales(x)}"><td><b>${esc(x.nama)}</b><br><span class="kecil muted">${esc(x.peran)}</span></td>
<td ${c}>${x.leadTerima}</td><td ${c}>${x.leadTerima ? pct(x.fuCepat, x.leadTerima) : '—'}</td><td ${c}>${x.akun ? x.leadMandiri + (T.lead && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.lead + '</span>' : '') : '—'}</td>
<td ${c}>${x.akun ? x.fu + ' <span class="kecil muted">(' + x.fuBalas + ')</span>' : '—'}</td><td ${c}>${x.janji}${T.janji && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.janji + '</span>' : ''}</td>
<td ${c}>${x.visitor}${T.kunjungan && x.peran === 'Sales in-house' ? ' <span class="kecil muted">/' + T.kunjungan + '</span>' : ''}</td><td ${c}>${x.reserved}</td><td ${c}><b>${x.booking}</b></td><td ${n}>${rp(x.nilai)}</td><td ${c}>${pct(x.booking, x.visitor)}</td></tr>`).join('')
  : `<tr><td colspan="11" class="muted">Belum ada aktivitas sales di periode ini.</td></tr>`}
<tr class="tot"><td>Total</td><td ${c}>${tot('leadTerima')}</td><td ${c}>${pct(tot('fuCepat'), tot('leadTerima'))}</td><td ${c}>${tot('leadMandiri')}</td><td ${c}>${tot('fu')}</td><td ${c}>${tot('janji')}</td><td ${c}>${tot('visitor')}</td><td ${c}>${tot('reserved')}</td><td ${c}>${tot('booking')}</td><td ${n}>${rp(tot('nilai'))}</td><td ${c}>${pct(tot('booking'), tot('visitor'))}</td></tr></table>
<p class="kecil muted">Angka "/x" = target bulanan sales di menu Target Sales. Warna baris: hijau = target Booking tercapai${d.berjalan ? ' / sesuai laju hari kerja' : ''}, kuning = sudah ada Booking, merah = sales in-house belum Booking. FU ≤ 1 hari = lead yang di-follow up sales paling lambat H+1 sejak diterima. Penjualan agent dihitung ke koordinatornya (Bio → Esteem, Permai → LJH). Total janji temu & visitor ${r.janji} / ${r.visitor} (termasuk yang dicatat atas nama non-sales).</p>
${d.ini.alasanDrop.length ? `<p><b>Lead di-drop:</b> ${r.drop} lead — alasan terbanyak: ${d.ini.alasanDrop.map(([a, k]) => esc(a) + ' (' + k + ')').join(', ')}.</p>` : ''}

<h2>3. KINERJA MARKETING</h2>
<table><tr><th ${c}>Lead marketing</th><th ${c}>Berkualitas<br><span class="kecil">(Warm ke atas / datang)</span></th><th ${c}>Datang</th><th ${c}>Booking dari marketing</th><th ${n}>Biaya</th><th ${n}>Biaya / lead</th><th ${n}>Biaya / lead berkualitas</th><th ${n}>Biaya / Booking</th></tr>
<tr><td ${c}><b>${r.leadMkt}</b> <span class="kecil muted">(${pct(r.leadMkt, r.lead)} dari lead)</span></td><td ${c}>${r.l2Mkt} <span class="kecil muted">(${pct(r.l2Mkt, r.leadMkt)})</span></td><td ${c}>${r.datangMkt}</td>
<td ${c}><b>${r.bookingMkt}</b> <span class="kecil muted">${rp(r.nilaiMkt)}</span></td><td ${n}>${rp(r.biaya)}</td><td ${n}>${r.leadMkt && r.biaya ? rp(r.biaya / r.leadMkt) : '—'}</td><td ${n}>${r.l2Mkt && r.biaya ? rp(r.biaya / r.l2Mkt) : '—'}</td><td ${n}>${r.bookingMkt && r.biaya ? rp(r.biaya / r.bookingMkt) : '—'}</td></tr></table>
<p class="kecil muted">${d.berjalan ? 'Periode sama bulan lalu' : 'Bulan lalu'}: lead marketing ${s.leadMkt}, berkualitas ${s.l2Mkt}, Booking dari marketing ${s.bookingMkt}, biaya ${rp(s.biaya)}. Lead marketing = input Marcom, ber-campaign, dari kanal iklan/website/medsos, walk in yang tahu dari iklan/banner, atau tanpa keterangan sumber. Biaya = belanja iklan (Meta/Google) + amortisasi media offline.</p>
<h3>Per kanal</h3>
<table><tr><th>Kanal</th><th ${c}>Lead</th><th ${c}>Berkualitas</th><th ${c}>Datang</th><th ${c}>Booking</th><th ${n}>Nilai</th><th ${n}>Biaya</th><th ${n}>Biaya / lead</th></tr>
${kanal.length ? kanal.map(k => `<tr><td><b>${esc(k.kanal)}</b></td><td ${c}>${k.lead}</td><td ${c}>${k.l2} <span class="kecil muted">${pct(k.l2, k.lead)}</span></td><td ${c}>${k.datang}</td><td ${c}><b>${k.booking}</b></td><td ${n}>${k.nilai ? rp(k.nilai) : '—'}</td><td ${n}>${k.biaya ? rp(k.biaya) : '—'}</td><td ${n}>${k.biaya && k.lead ? rp(k.biaya / k.lead) : '—'}</td></tr>`).join('') : `<tr><td colspan="8" class="muted">Belum ada lead marketing di periode ini.</td></tr>`}</table>
${camp.length ? `<h3>Campaign</h3><table><tr><th>Campaign</th><th>Platform</th><th ${n}>Biaya</th><th ${c}>Klik</th><th ${c}>Lead</th><th ${c}>Berkualitas</th><th ${c}>Booking</th><th ${n}>Biaya / lead</th></tr>
${camp.map(x => `<tr><td>${esc(x.nama)}</td><td>${esc(x.platform || '—')}</td><td ${n}>${x.biaya ? rp(x.biaya) : '—'}</td><td ${c}>${x.klik || '—'}</td><td ${c}>${x.lead}</td><td ${c}>${x.l2}</td><td ${c}>${x.booking}</td><td ${n}>${x.biaya && x.lead ? rp(x.biaya / x.lead) : '—'}</td></tr>`).join('')}</table>` : ''}
<h3>Serah terima Marcom → sales</h3>
<p>Lead masuk lewat Marcom <b>${sr.marcom}</b> · dioper ke sales <b>${sr.dioper}</b> (${pct(sr.dioper, sr.marcom)}) · sudah di-follow up sales <b>${sr.difu}</b> (${pct(sr.difu, sr.dioper)} dari yang dioper) · menjadi lead berkualitas <b>${sr.l2}</b> · belum dioper <b>${sr.belumOper}</b>.</p>
${d.ini.konten ? `<p><b>Konten organik:</b> ${d.ini.konten.n} konten · jangkauan ${d.ini.konten.reach.toLocaleString('id-ID')} · interaksi ${d.ini.konten.interaksi.toLocaleString('id-ID')} (${pct(d.ini.konten.interaksi, d.ini.konten.reach)}).${d.ini.konten.top.length ? ' Teratas: ' + d.ini.konten.top.map(k => `"${esc(k.topik || k.format || 'konten')}" (${esc(k.platform || '')}, jangkauan ${k.reach.toLocaleString('id-ID')})`).join('; ') + '.' : ''}</p>` : ''}
${d.ini.web ? `<p><b>Website biodistrictofficial.com:</b> ${d.ini.web.sesi.toLocaleString('id-ID')} sesi · ${d.ini.web.konversi.toLocaleString('id-ID')} konversi (klik WA/form) · pencarian Google ${d.ini.web.klikSeo.toLocaleString('id-ID')} klik dari ${d.ini.web.tayangSeo.toLocaleString('id-ID')} tayang.</p>` : ''}

<h2>4. TRANSAKSI ${d.berjalan ? 'S.D. ' + esc(tg(d.sampai).toUpperCase()) : 'BULAN INI'}</h2>
<table><tr><th>Tanggal</th><th>Jenis</th><th>Konsumen</th><th>Unit</th><th>Penjual</th><th>Asal lead</th><th>Cara bayar</th><th ${n}>Nilai</th><th ${c}>Lead → Booking</th></tr>
${trx.length ? trx.map(t => `<tr${t.jenis === 'Booking' ? ' style="background:#E3F1E8"' : /Batal/.test(t.jenis) ? ' style="background:#F8E1DC"' : ''}><td>${tg(t.tgl)}</td><td><b>${esc(t.jenis)}</b>${t.dariReserved ? '<br><span class="kecil muted">Reserved ' + tg(t.dariReserved) + '</span>' : ''}</td>
<td>${esc(t.nama)} <span class="kecil muted">${esc(t.lead_code)}${d.projects.length > 1 ? ' · ' + esc(t.project) : ''}</span></td><td>${esc(t.unit || '—')}</td><td>${esc(t.penjual)}</td><td>${esc(t.kanal || t.sumber || '—')}</td><td>${esc(t.bayar || '—')}</td>
<td ${n}>${t.nilai ? rp(t.nilai) : '—'}</td><td ${c}>${t.hari != null ? t.hari + ' hari' : '—'}</td></tr>`).join('') : `<tr><td colspan="9" class="muted">Tidak ada transaksi di periode ini.</td></tr>`}</table>
<p class="kecil muted">Reserved yang di bulan yang sama naik ke Booking ditulis satu baris sebagai Booking. ${r.hariMedian != null ? `Median waktu dari lead masuk sampai Booking: ${r.hariMedian} hari.` : ''}</p>

<h2>5. PROSPEK YANG BISA DI-CLOSING</h2>
<p class="muted kecil">Posisi per ${tg(d.kini)}. Kandidat: lead aktif berstatus Reserved, Hot, Site Visit, Appointment, Warm, atau yang datang 90 hari terakhir. Skor 0–100 dari tahap pipeline, kunjungan, janji temu terjadwal, kapan terakhir membalas, kelengkapan data (tipe, cara bayar, budget, rencana beli), dan tanda potensi batal.</p>
<table><tr><th>Kategori</th><th ${c}>Jumlah</th><th ${n}>Potensi nilai</th><th ${c}>Asumsi peluang</th></tr>
${P.ringkas.map((k, i) => `<tr style="background:${KW[k.kategori]}"><td><b>${esc(k.kategori)}</b> <span class="kecil muted">${['skor ≥ 65', 'skor 45–64', 'skor 30–44'][i]}</span></td><td ${c}><b>${k.n}</b></td><td ${n}>${rp(k.nilai)}</td><td ${c}>${['60%', '30%', '10%'][i]}</td></tr>`).join('')}
<tr class="tot"><td>Perkiraan tambahan Booking dari prospek (kasar)</td><td ${c}>±${P.perkiraan.unit.toLocaleString('id-ID')} unit</td><td ${n}>${rp(P.perkiraan.nilai)}</td><td></td></tr></table>
<table style="margin-top:8px"><tr><th style="width:22px">#</th><th>Konsumen</th><th>Sales</th><th ${c}>Skor</th><th>Posisi</th><th>Update terakhir</th><th>Langkah closing</th></tr>
${P.daftar.length ? P.daftar.map((p, i) => `<tr style="background:${KW[p.kategori]}"><td>${i + 1}</td>
<td><b>${esc(p.nama)}</b><br><span class="kecil muted">${esc(p.lead_code)}${d.projects.length > 1 ? ' · ' + esc(p.project) : ''}</span><br><span class="kecil">${esc([p.tipe, p.bayar, p.rencana ? 'beli ' + p.rencana : ''].filter(Boolean).join(' · ') || '—')}</span></td>
<td>${esc(p.sales)}</td><td ${c}><b>${p.skor}</b><br><span class="kecil">${esc(p.kategori)}</span></td>
<td class="kecil"><b>${esc(p.status)}</b>${p.unit ? ' · ' + esc(p.unit) : ''}${p.datang ? '<br>Datang ' + tg(p.datang) : ''}${p.janji ? '<br>Janji ' + tg(p.janji) : ''}${p.balasTerakhir ? '<br>Balas ' + tg(p.balasTerakhir) : '<br>Belum tercatat membalas'}</td>
<td class="kecil">${p.update ? esc(p.update) + ' <span class="muted">(' + tg(p.tglUpdate) + ')</span>' : '<span class="muted">Belum ada catatan FU sales</span>'}</td>
<td class="kecil">${p.langkah.map(x => '• ' + esc(x)).join('<br>')}</td></tr>`).join('') : `<tr><td colspan="7" class="muted">Belum ada prospek aktif yang memenuhi kriteria.</td></tr>`}</table>

${d.catatan ? `<h2>6. CATATAN &amp; RENCANA</h2><div class="box" style="white-space:pre-wrap">${esc(d.catatan)}</div>` : ''}
<p class="muted kecil" style="margin-top:22px">Laporan ini disusun otomatis oleh CRM Sales CHL dari data lead, follow up, janji temu, transaksi, dan konektor marketing — copyright &copy; 2026 by Andriawanp.</p>
</body></html>`;
}

export default function LaporanBulananPage() {
  const [me, setMe] = useState(null);
  const [bulan, setBulan] = useState(bulanAwal());
  const [sampai, setSampai] = useState(''); // kosong = otomatis (akhir bulan / hari ini)
  const [proj, setProj] = useState('');
  const [d, setD] = useState(null);
  const [muat, setMuat] = useState(false);
  const [catatan, setCatatan] = useState('');
  const [simpan, setSimpan] = useState(false);
  const logo = useRef('');

  useEffect(() => {
    api('/api/auth/me').then(setMe).catch(() => {});
    fetch('/icon-192.png').then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))
      .then(u => { logo.current = `<img src="${u}" width="68" height="68" style="border-radius:12px" alt="CHL"/>`; }).catch(() => {});
  }, []);
  const boleh = me && bolehPresentasi(me);
  useEffect(() => {
    if (!boleh) return;
    let batal = false; setMuat(true);
    api(`/api/laporan-bulanan?bulan=${bulan}&project=${encodeURIComponent(proj)}&sampai=${sampai}`)
      .then(x => { if (!batal) { setD(x); setCatatan(x.catatan || ''); if (!proj) setProj(x.project); } }).catch(e => toast(e.message)).finally(() => { if (!batal) setMuat(false); });
    return () => { batal = true; };
  }, [bulan, proj, sampai, boleh]);

  if (me && !boleh) return <div className="card"><h2>Laporan Bulanan</h2><p className="hint">Menu ini khusus akun Head of Sales &amp; Marketing.</p></div>;
  const html = d ? htmlLaporan({ ...d, catatan }, { logoTag: logo.current, me: me || {} }) : '';
  const akhirBulan = (() => { const [y, m] = bulan.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); })();
  const maksTgl = akhirBulan < hariIni() ? akhirBulan : hariIni();
  const namaFile = () => `Laporan_Bulanan_${(d?.project || proj).replace(/\s+/g, '_')}_${d?.bulan || bulan}${d?.berjalan ? '_sd_' + d.sampai : ''}`;
  function unduhWord() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + html], { type: 'application/msword' }));
    a.download = namaFile() + '.doc'; document.body.appendChild(a); a.click(); a.remove();
    catatUnduh('Laporan Bulanan', `Word ${namaFile()}`); toast('Laporan Word terunduh');
  }
  function unduhPdf() {
    const w = window.open('', '_blank'); if (!w) return toast('Izinkan pop-up untuk membuat PDF, lalu coba lagi');
    w.document.open();
    w.document.write(tanpaHeaderCetak(html.replace('</head>', '<style>@page{size:A4 landscape;margin:12mm} body{padding:0}</style></head>'), { atas: '12mm', samping: '12mm' }));
    w.document.close();
    w.onload = () => { w.focus(); w.print(); }; setTimeout(() => { try { w.focus(); w.print(); } catch {} }, 900);
    catatUnduh('Laporan Bulanan', `PDF ${namaFile()}`); toast('Jendela cetak terbuka — pilih "Save as PDF" 📄');
  }
  async function simpanCatatan() {
    setSimpan(true);
    try { const x = await api('/api/laporan-bulanan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bulan: d?.bulan || bulan, project: d?.project || proj, teks: catatan }) });
      setD(v => v ? { ...v, catatan: x.catatan } : v); toast('Catatan tersimpan — ikut masuk ke Word & PDF'); }
    catch (e) { toast(e.message); } finally { setSimpan(false); }
  }

  return (
    <>
      <Toast />
      <div className="page-head"><div><h1>Laporan Bulanan</h1>
        <div className="sub">Kinerja sales & marketing per project + prospek yang bisa di-closing — bisa tutup buku bulan lalu atau bulan berjalan s.d. tanggal tertentu; unduh Word / PDF</div></div></div>

      <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div className="field" style={{ minWidth: 190 }}><label>Project</label>
          <select value={d?.project || proj} onChange={e => setProj(e.target.value)}>
            {(d?.daftarProject || (proj ? [proj] : [])).map(p => <option key={p} value={p}>{p}</option>)}
          </select></div>
        <div className="field" style={{ minWidth: 170 }}><label>Bulan</label>
          <select value={bulan} onChange={e => { setBulan(e.target.value); setSampai(''); }}>
            {pilihanBulan().map(b => <option key={b} value={b}>{namaBulan(b)}{b === hariIni().slice(0, 7) ? ' (berjalan)' : ''}</option>)}
          </select></div>
        <div className="field" style={{ minWidth: 160 }}><label>Data s.d. tanggal</label>
          <input type="date" value={sampai || maksTgl} min={bulan + '-01'} max={maksTgl} onChange={e => setSampai(e.target.value && e.target.value < maksTgl ? e.target.value : '')} /></div>
        {d && <span className="hint" style={{ alignSelf: 'center' }}>{d.berjalan ? `Bulan berjalan · hari kerja ${d.hk.lewat}/${d.hk.total} · dibanding ${namaBulan(d.sebelum)} pada rentang hari yang sama` : 'Tutup buku satu bulan penuh'}</span>}
        <span style={{ flex: 1 }} />
        <button className="btn btn-ghost" disabled={!d || muat} onClick={unduhWord}>⬇ Word</button>
        <button className="btn btn-primary" disabled={!d || muat} onClick={unduhPdf}>📄 PDF</button>
      </div>

      {d && <div className="card" style={{ marginTop: 12 }}>
        <b>Catatan & rencana</b> <span className="hint">— {d.project} · {namaBulan(d.bulan)} · tampil sebagai bab 6 di laporan</span>
        <textarea value={catatan} onChange={e => setCatatan(e.target.value)} rows={4} style={{ width: '100%', marginTop: 8 }}
          placeholder="Contoh: fokus closing prospek Reserved sebelum tanggal 15; tambah budget di kanal dengan biaya/Booking terendah; evaluasi sales yang belum Booking 2 bulan…" />
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}><button className="btn btn-primary" disabled={simpan || catatan === (d.catatan || '')} onClick={simpanCatatan}>{simpan ? 'Menyimpan…' : 'Simpan catatan'}</button>
          <span className="hint" style={{ alignSelf: 'center' }}>{catatan !== (d.catatan || '') ? 'Belum disimpan' : ''}</span></div>
      </div>}

      <div className="rp-preview" style={{ marginTop: 12 }}>
        <div className="rp-preview-bar"><b>🗓 {d ? `${d.project} · ${namaBulan(d.bulan)}` : 'Laporan'}</b><span className="hint">{muat ? 'Menyusun laporan…' : 'isi sama dengan file Word / PDF'}</span></div>
        {html ? <iframe className="rp-preview-frame" title="Laporan Bulanan" srcDoc={html} style={{ opacity: muat ? 0.4 : 1 }} /> : <div className="loading">Menyusun laporan…</div>}
      </div>
    </>
  );
}
