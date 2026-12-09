'use client';
import { useEffect, useRef, useState } from 'react';
import { judulTarget, catatanTarget, fmtTL } from '@/lib/target-lead';
import Toast, { toast } from '@/components/Toast';
import { api, catatUnduh } from '@/components/util';
import { bolehPresentasi } from '@/lib/presentasi';
import { htmlKreatifDoc } from '@/lib/campaign-kreatif-html';

// ===== Laporan Bulanan Sales & Marketing (menu Laporan) — bentuk slide, sistemnya sama dengan Presentasi Project & Presentasi Rakor =====
// ✎ Edit kalimat (klik teks bergaris putus-putus) & catatan pembicara · 👁 sembunyikan slide · ▶ Mulai presentasi (layar penuh), ← → / klik, F ·
// ⬇ Unduh PDF (slide yang tampil saja) · ⬇ Word = versi dokumen lengkap. Ukuran slide 1920×1080.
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
const raporR = p => p >= 90 ? 'Sangat baik' : p >= 80 ? 'Baik' : p >= 60 ? 'Cukup' : 'Perlu perbaikan';

// Bagian target lead tahunan untuk versi Word
function htmlTargetDoc(TL) {
  if (!TL || !TL.cukup) return '';
  const { ang, des, pc, rp: rpT } = fmtTL, a = TL.tahunan, n = 'style="text-align:right"';
  const tahap = [['Lead masuk', 'lead'], ['Lead berkualitas', 'l2'], ['Visitor', 'visitor'], ['Reserved / Booking masuk', 'deal'], ['Booking bersih', 'booking']];
  const BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `<h2>6. TARGET ${TL.tahun} &amp; RENCANA AKSI</h2>
<div class="box"><b>${esc(judulTarget(TL))}.</b> ${esc(catatanTarget(TL))}</div>
<table><tr><th>Tahap</th><th ${n}>Rata-rata ${TL.tahunDasar}/bln</th><th ${n}>Kebutuhan ${TL.tahun}/bln</th><th ${n}>Per tahun</th></tr>
${tahap.map(([l, k]) => `<tr><td>${l}</td><td ${n}>${des(TL.rataDasar[k], 1)}</td><td ${n}><b>${des(a[k] / 12, 1)}</b></td><td ${n}>${ang(a[k])}</td></tr>`).join('')}</table>
<p class="muted kecil">Konversi ${TL.tahunDasar}: lead → berkualitas ${pc(TL.rasio.l2)} · lead → visitor ${pc(TL.rasio.visit, 1)} · visitor → Reserved/Booking ${pc(TL.rasio.deal)} · transaksi → booking bersih ${pc(TL.rasio.bersih)}.</p>
<table class="kecil"><tr><th>Target ${TL.tahun}</th>${BL.map(b => `<th ${n}>${b}</th>`).join('')}</tr>
${tahap.map(([l, k]) => `<tr><td>${l}</td>${TL.perBulan[k].map(v => `<td ${n}>${ang(v)}</td>`).join('')}</tr>`).join('')}</table>
${TL.kanal.baris.length ? `<h3>Rencana lead per kanal marketing</h3><table class="kecil"><tr><th>Kanal</th><th ${n}>Lead ${TL.tahunDasar}</th><th ${n}>Berkualitas</th><th ${n}>Datang</th><th ${n}>Biaya/visitor</th><th ${n}>Lead/bln ${TL.tahun}</th><th ${n}>Budget/bln</th></tr>
${TL.kanal.baris.map(b => `<tr><td>${esc(b.kanal)}</td><td ${n}>${ang(b.dasar.lead)}</td><td ${n}>${pc(b.q)}</td><td ${n}>${pc(b.rv)}</td><td ${n}>${b.cpv ? rpT(b.cpv) : '—'}</td><td ${n}>${b.lead ? ang(b.lead / 12) : '—'}</td><td ${n}>${b.biaya ? rpT(b.biaya / 12) : '—'}</td></tr>`).join('')}</table>` : ''}
<h3>Rencana aksi</h3>
${[['Marketing', TL.aksi.marketing], ['Promosi', TL.aksi.promosi], ['Sales', TL.aksi.sales]].map(([h, xs]) => `<p><b>${h}</b></p><ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`).join('')}`;
}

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
${htmlKreatifDoc(d.kreatif, { judul: 'Kreatif iklan & analisa per campaign' })}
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
<p class="muted kecil">Posisi per ${tg(d.kini)}. Prospek = status Reserved, Hot, Site Visit, Appointment, atau Warm yang dalam 14 hari terakhir masih membalas atau di-update follow up-nya oleh sales. Skor 0–100 dari tahap pipeline, kunjungan, janji temu terjadwal, kapan terakhir membalas, kelengkapan data (tipe, cara bayar, budget, rencana beli), dan tanda potensi batal.</p>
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

${htmlTargetDoc(d.targetLead)}
${d.catatan ? `<h2>7. CATATAN &amp; RENCANA</h2><div class="box" style="white-space:pre-wrap">${esc(d.catatan)}</div>` : ''}
<p class="muted kecil" style="margin-top:22px">Laporan ini disusun otomatis oleh CRM Sales CHL dari data lead, follow up, janji temu, transaksi, dan konektor marketing — copyright &copy; 2026 by Andriawanp.</p>
</body></html>`;
}

const W = 1920, H = 1080;
const FONT = `@font-face{font-family:'Inter';src:url(/rakor/fonts/inter.woff2) format('woff2');font-weight:100 900;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-500.woff2) format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-600.woff2) format('woff2');font-weight:600;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-700.woff2) format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-600i.woff2) format('woff2');font-weight:600;font-style:italic;font-display:swap}
.rk-catatan{white-space:pre-wrap;line-height:1.55;font-size:14px}
.rk-edit [data-k]{outline:2px dashed rgba(201,162,74,.9);outline-offset:4px;cursor:pointer}
.rk-edit [data-k]:hover{outline-color:#C9A24A;background:rgba(201,162,74,.08)}
.rk-edit [data-ubah]{outline:3px solid #C9A24A}
.rk-cetak{position:fixed;left:-30000px;top:0;width:${W}px;z-index:-1;pointer-events:none}`;

function Slide({ s, diam, edit }) {
  return <div className={'rk' + (diam ? ' rk-diam' : '') + (edit ? ' rk-edit' : '')} style={{ width: W, height: H }} dangerouslySetInnerHTML={{ __html: s.html }} />;
}

export default function LaporanBulananPage() {
  const [me, setMe] = useState(null);
  const [bulan, setBulan] = useState(bulanAwal());
  const [sampai, setSampai] = useState(''); // kosong = otomatis (akhir bulan / hari ini)
  const [proj, setProj] = useState('');
  const [data, setData] = useState(null);
  const segarRef = useRef(false); // ↻ Perbarui angka: hitung ulang juga dasar target tahunan (biasanya disimpan per hari)
  async function aturTarget() {
    const T = data?.targetLead; if (!T) return toast('Target lead belum tersedia untuk laporan ini');
    const v = window.prompt(`Target penjualan ${T.tahun} — ${data.project} (unit booking bersih setahun).\nKosongkan untuk kembali ke usulan otomatis.`, String(T.target));
    if (v == null) return;
    try { await api('/api/laporan-bulanan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'target', tahun: T.tahun, project: data.project, unit: v.trim() }) });
      toast('Target tersimpan — menghitung ulang…'); setMuat(x => x + 1); } catch (e) { toast(e.message); }
  }
  const [ke, setKe] = useState(0);
  const [sembunyi, setSembunyi] = useState([]);
  const [tampil, setTampil] = useState(false);
  const [skala, setSkala] = useState(0.5);
  const [cetak, setCetak] = useState(false);
  const [pdfJalan, setPdfJalan] = useState('');
  const [edit, setEdit] = useState(false);
  const [sunting, setSunting] = useState(null); // { k, isi, diubah, catatan }
  const [muat, setMuat] = useState(0);
  const panggung = useRef(null);
  const logo = useRef('');
  const boleh = me && bolehPresentasi(me);

  useEffect(() => {
    api('/api/auth/me').then(setMe).catch(e => toast(e.message));
    fetch('/icon-192.png').then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))
      .then(u => { logo.current = `<img src="${u}" width="68" height="68" style="border-radius:12px" alt="CHL"/>`; }).catch(() => {});
  }, []);
  const kunciMuat = `${proj}|${bulan}|${sampai}`;
  const kunciLalu = useRef('');
  useEffect(() => {
    if (!boleh) return;
    const ganti = kunciLalu.current !== kunciMuat; kunciLalu.current = kunciMuat;
    if (ganti) { setData(null); setKe(0); }
    let batal = false;
    api(`/api/laporan-bulanan?bulan=${bulan}&project=${encodeURIComponent(proj)}&sampai=${sampai}${segarRef.current ? '&segar=1' : ''}`)
      .then(x => { segarRef.current = false; if (batal) return; setData(x); setSembunyi(x.sembunyi || []); if (!proj) setProj(x.project); setKe(k => Math.min(k, (x.slides || []).length - 1)); })
      .catch(e => toast(e.message));
    return () => { batal = true; };
  }, [boleh, kunciMuat, muat]); // eslint-disable-line
  const slides = data?.slides || [];

  useEffect(() => {
    const el = panggung.current; if (!el) return;
    const ro = new ResizeObserver(() => setSkala(Math.min(el.clientWidth / W, (document.fullscreenElement ? window.innerHeight : 9e9) / H)));
    ro.observe(el); return () => ro.disconnect();
  }, [data]);

  const tersembunyi = i => sembunyi.includes(slides[i]?.id);
  const geser = (i, arah) => { let j = i + arah; if (tampil) while (j >= 0 && j < slides.length && tersembunyi(j)) j += arah; return j < 0 || j >= slides.length ? i : j; };
  const terlihat = slides.filter((_, i) => !tersembunyi(i));
  useEffect(() => { const fn = () => setTampil(!!document.fullscreenElement); document.addEventListener('fullscreenchange', fn); return () => document.removeEventListener('fullscreenchange', fn); }, []);
  useEffect(() => { if (tampil && tersembunyi(ke)) setKe(k => { const j = geser(k, 1); return j !== k ? j : geser(k, -1); }); }, [tampil]); // eslint-disable-line
  useEffect(() => {
    const k = e => { if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || sunting) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); setKe(i => geser(i, 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setKe(i => geser(i, -1)); }
      if (e.key === 'f' || e.key === 'F') layarPenuh(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [slides.length, tampil, sembunyi, sunting]); // eslint-disable-line
  function layarPenuh() { const el = panggung.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); }

  async function simpanTeks(k, isi) {
    try { await api('/api/laporan-bulanan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'teks', bulan: data.bulan, project: data.project, k, teks: isi }) });
      setSunting(null); setMuat(x => x + 1); toast(isi == null ? 'Teks dikembalikan ke otomatis' : 'Kalimat tersimpan'); }
    catch (e) { toast(e.message); }
  }
  function klikSlide(e) {
    if (edit && !document.fullscreenElement) { const el = e.target.closest('[data-k]'); if (el) { e.preventDefault(); setSunting({ k: el.dataset.k, isi: el.innerText.trim(), diubah: !!el.dataset.ubah }); } return; }
    if (document.fullscreenElement && !e.target.closest('a')) setKe(i => geser(i, 1));
  }
  async function ubahSembunyi(id, jadi) {
    setSembunyi(s => jadi ? [...s, id] : s.filter(x => x !== id));
    try { const x = await api('/api/laporan-bulanan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'sembunyi', project: data.project, id, sembunyi: jadi }) }); setSembunyi(x.sembunyi || []); }
    catch (e) { toast(e.message); }
  }
  const namaFile = () => `Laporan_Bulanan_${(data?.project || proj).replace(/\s+/g, '_')}_${data?.bulan || bulan}${data?.berjalan ? '_sd_' + data.sampai : ''}`;

  // PDF dibuat dari gambar setiap slide yang tampil (sama dengan Presentasi Project & Rakor)
  async function unduhPdf() {
    if (pdfJalan) return;
    const editSebelum = edit; setEdit(false); setPdfJalan('Menyiapkan slide…'); setCetak(true);
    try {
      await new Promise(r => setTimeout(r, 800));
      if (document.fonts?.ready) await document.fonts.ready;
      const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      const hal = [...document.querySelectorAll('.rk-cetak .rk')];
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], hotfixes: ['px_scaling'], compress: true });
      for (let i = 0; i < hal.length; i++) {
        setPdfJalan(`Membuat PDF ${i + 1}/${hal.length}…`);
        const gbr = await toJpeg(hal[i], { quality: 0.9, pixelRatio: 1, width: W, height: H, backgroundColor: '#FAF7F0', cacheBust: false });
        if (i) pdf.addPage([W, H], 'landscape');
        pdf.addImage(gbr, 'JPEG', 0, 0, W, H, undefined, 'FAST');
      }
      pdf.save(namaFile() + '.pdf');
      catatUnduh('Laporan Bulanan', `PDF slide ${namaFile()}`);
      toast(`PDF ${hal.length} slide tersimpan`);
    } catch (e) { toast('Gagal membuat PDF: ' + (e?.message || e)); }
    finally { setCetak(false); setPdfJalan(''); setEdit(editSebelum); }
  }
  // Word = versi dokumen lengkap (semua transaksi & prospek), angka sama dengan slide
  function unduhWord() {
    const html = htmlLaporan(data, { logoTag: logo.current, me: me || {} });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + html], { type: 'application/msword' }));
    a.download = namaFile() + '.doc'; document.body.appendChild(a); a.click(); a.remove();
    catatUnduh('Laporan Bulanan', `Word ${namaFile()}`); toast('Laporan Word terunduh');
  }

  if (!me) return <div className="loading">Memuat…</div>;
  if (!boleh) return <div className="card"><h2>Laporan Bulanan</h2><p className="hint">Menu ini khusus akun Head of Sales &amp; Marketing.</p></div>;
  const akhirBulan = (() => { const [y, m] = bulan.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); })();
  const maksTgl = akhirBulan < hariIni() ? akhirBulan : hariIni();
  const s = slides[ke];
  return (<>
    <Toast />
    <style>{FONT + (data?.css || '')}</style>
    <div className="page-head pz-head"><div><h1>Laporan Bulanan</h1>
      <div className="sub">{data ? `${data.project} · ${namaBulan(data.bulan)} · ${data.berjalan ? `bulan berjalan s.d. ${tg(data.sampai)} (hari kerja ${data.hk.lewat}/${data.hk.total})` : 'tutup buku'} · dibanding ${namaBulan(data.sebelum)}${data.berjalan ? ' rentang hari yang sama' : ''}` : 'Angka otomatis dari data CRM'} · ← → pindah slide, F layar penuh</div></div>
      <div className="pz-aksi">
        <select value={data?.project || proj} onChange={e => setProj(e.target.value)} title="Project">
          {(data?.daftarProject || (proj ? [proj] : [])).map(p => <option key={p} value={p}>{p}</option>)}</select>
        <select value={bulan} onChange={e => { setBulan(e.target.value); setSampai(''); }} title="Bulan">
          {pilihanBulan().map(b => <option key={b} value={b}>{namaBulan(b)}{b === hariIni().slice(0, 7) ? ' (berjalan)' : ''}</option>)}</select>
        <label className="hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>s.d.
          <input type="date" value={sampai || maksTgl} min={bulan + '-01'} max={maksTgl} onChange={e => setSampai(e.target.value && e.target.value < maksTgl ? e.target.value : '')} /></label>
        <button className="sort-btn" disabled={!data} onClick={() => { segarRef.current = true; setMuat(x => x + 1); }}>↻ Perbarui angka</button>
        <button className="sort-btn" disabled={!data?.targetLead} onClick={aturTarget} title="Target penjualan setahun — dasar hitung kebutuhan lead, visitor & transaksi">🎯 Target {data?.targetLead ? `${data.targetLead.tahun}: ${data.targetLead.target} unit` : ''}</button>
        <button className={'sort-btn' + (edit ? ' on' : '')} disabled={!slides.length} onClick={() => setEdit(x => !x)} style={edit ? { background: '#C99C4F', color: '#10251E', borderColor: '#C99C4F', fontWeight: 700 } : undefined}>{edit ? '✓ Selesai edit' : '✎ Edit kalimat'}</button>
        <button className="sort-btn" disabled={!data} onClick={unduhWord}>⬇ Word</button>
        <button className="sort-btn" disabled={!terlihat.length || !!pdfJalan} onClick={unduhPdf}>{pdfJalan ? '⏳ ' + pdfJalan : '⬇ Unduh PDF'}</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} disabled={!terlihat.length} onClick={layarPenuh}>▶ Mulai presentasi</button>
      </div></div>
    {edit && <div className="pz-edbar">✎ Mode edit kalimat — klik teks bergaris putus-putus di slide untuk mengubahnya. Angka, tabel &amp; grafik tetap otomatis dari CRM. Teks yang sudah diubah bergaris emas. Editan tersimpan untuk {data?.project} · {namaBulan(data?.bulan)}.</div>}
    {!data ? <div className="loading">Menyusun slide dari data CRM…</div> : <div className="pz-wrap">
      <div className="card pz-daftar">{slides.map((x, i) => { const h = tersembunyi(i); return (<div key={x.id} className={'pz-baris' + (h ? ' hidden' : '')}>
        <button className={'pz-item' + (i === ke ? ' on' : '') + (x.bagian ? ' bagian' : '')} onClick={() => setKe(i)}><b>{String(i + 1).padStart(2, '0')}</b><span>{x.judul}</span></button>
        <button className="pz-mata" title={h ? 'Tampilkan lagi saat presentasi' : 'Sembunyikan saat presentasi & PDF'} onClick={() => ubahSembunyi(x.id, !h)}>{h ? '🚫' : '👁'}</button></div>); })}</div>
      <div style={{ minWidth: 0 }}>
        <div ref={panggung} className="pz-panggung" onClick={klikSlide}>
          <div className="pz-skala" style={{ transform: `scale(${skala})`, width: W, height: H }}>{s && <Slide key={s.id + muat} s={s} diam={edit} edit={edit && !tampil} />}</div>
          {!tampil && tersembunyi(ke) && <div className="pz-tanda">🚫 Disembunyikan — tidak tampil saat presentasi &amp; PDF</div>}
        </div>
        <div className="pz-nav"><button className="sort-btn" onClick={() => setKe(i => Math.max(0, i - 1))}>◀ Sebelumnya</button><b>{ke + 1} / {slides.length}</b>{sembunyi.length ? <span className="hint">{slides.length - terlihat.length} disembunyikan · {terlihat.length} tampil saat presentasi</span> : null}<button className="sort-btn" onClick={() => setKe(i => Math.min(slides.length - 1, i + 1))}>Berikutnya ▶</button></div>
        {s ? <div className="card" style={{ marginTop: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span className="hint" style={{ fontWeight: 700 }}>Catatan pembicara{s.catatanUbah ? ' · diubah' : ''}</span>
          {edit && <button className="sort-btn" onClick={() => setSunting({ k: s.id + '.catatan', isi: s.catatan || '', diubah: !!s.catatanUbah, catatan: true })}>✎ Ubah catatan</button>}</div>
          <div className="rk-catatan">{s.catatan || '—'}</div></div> : null}
      </div></div>}
    {cetak && <div className="rk-cetak">{terlihat.map(x => <Slide key={x.id} s={x} diam />)}</div>}
    {sunting && <div className="pz-modal" onClick={() => setSunting(null)}><div className="card" onClick={e => e.stopPropagation()}>
      <h3 style={{ marginTop: 0 }}>{sunting.catatan ? 'Ubah catatan pembicara' : 'Ubah kalimat'}</h3>
      <textarea autoFocus rows={sunting.catatan ? 8 : 5} value={sunting.isi} onChange={e => setSunting(x => ({ ...x, isi: e.target.value }))} />
      <div className="hint">{sunting.catatan ? 'Catatan hanya tampil di layar Anda, tidak ikut di slide & PDF.' : 'Teks ini menggantikan kalimat otomatis di slide. Angka di dalam kalimat yang Anda ketik tidak lagi ikut berubah otomatis.'}</div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
        {sunting.diubah && <button className="sort-btn" onClick={() => simpanTeks(sunting.k, null)}>↺ Kembalikan teks otomatis</button>}
        <button className="sort-btn" onClick={() => setSunting(null)}>Batal</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => simpanTeks(sunting.k, sunting.isi.trim() || null)}>Simpan</button></div></div></div>}
  </>);
}
