// ===== Report Marketing — versi dokumen Word (angka & kalimat sama dengan slide, termasuk kalimat yang diedit) =====
// Dipakai halaman Report Marketing (components/ReportSlide). Per project & periode bebas.
import { htmlKreatifDoc } from './campaign-kreatif-html';
import { jenisCampaign, PERAN } from './campaign-kreatif';
import { labelPeriode } from './periode-laporan';
import { htmlVisitorDoc } from './visitor-doc';
import { pembuatPesan } from './pesan-slide-doc';

const HAPUS = '[[hapus]]';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = v => Number(v) || 0;
const ang = v => Math.round(num(v)).toLocaleString('id-ID');
const rp = n => { const v = num(n); return !v ? 'Rp0' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v).toLocaleString('id-ID'); };
const pc = (a, b) => b ? (Math.round(a / b * 1000) / 10).toLocaleString('id-ID') + '%' : '—';
const bagi = (a, b) => b ? a / b : 0;
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgs = t => t ? `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}` : '—';

export function htmlReportMarketing(d, { logoTag = '', me = {}, pesan = {} } = {}) {
  const PS = pembuatPesan(pesan); // judul & insight slide (ikut editan) di bawah judul bagian
  const I = d.ini, L = d.lalu, T = d.teks || {};
  const lab = labelPeriode(d.dari, d.sampai), labL = labelPeriode(d.dariLalu, d.sampaiLalu);
  const c = 'style="text-align:center"', n = 'style="text-align:right"';
  let nomor = 0; const no = () => ++nomor;
  // Daftar kalimat yang bisa diedit di slide (kunci data-k "id.N") — Word memakai versi editan bila ada
  const daftar = (id, asal, maks = 6) => {
    const out = (asal || []).slice(0, maks).map((x, i) => T[`${id}.${i + 1}`] ?? x);
    for (let i = (asal || []).length; i < maks; i++) if (T[`${id}.${i + 1}`]) out.push(T[`${id}.${i + 1}`]);
    return out.filter(x => String(x || '').trim() && x !== HAPUS); // kalimat yang dihapus di slide tidak ikut
  };
  const ul = xs => xs.length ? `<ul>${xs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted">—</p>';
  const ubah = (a, b, arah = 'naik', uang) => {
    if (!a && !b) return '<span class="muted">—</span>';
    if (!b) return '<span style="color:#23694A">baru</span>';
    if (Math.round(a) === Math.round(b)) return `<span class="muted">= ${uang ? rp(b) : ang(b)}</span>`;
    const up = a > b, baik = arah === 'netral' ? null : up === (arah === 'naik');
    return `<span style="color:${baik == null ? '#43524B' : baik ? '#23694A' : '#B3402F'}">${up ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / b * 100))}%</span> <span class="muted">(${uang ? rp(b) : ang(b)})</span>`;
  };
  const cpl = x => bagi(x.biaya, x.lead), cpq = x => bagi(x.biaya, x.l2), cpv = x => bagi(x.biaya, x.visitor);
  const kpi = [['Biaya iklan', I.biaya, L.biaya, 'netral', 1], ['Lead marketing', I.lead, L.lead, 'naik'], ['Lead berkualitas', I.l2, L.l2, 'naik'], ['Visitor', I.visitor, L.visitor, 'naik'],
    ['Biaya / lead', cpl(I), cpl(L), 'turun', 1], ['Biaya / lead berkualitas', cpq(I), cpq(L), 'turun', 1], ['Biaya / visitor', cpv(I), cpv(L), 'turun', 1], ['Reserved / Booking', I.deal, L.deal, 'naik']];
  const E = d.eksposur || {}, F = d.funnel || {}, A = d.audiens, G = d.google || {}, Wb = d.web, K = d.konten || {}, Q = d.kualitas || {}, R = d.rekomendasi || {};
  const catTim = daftar('catatan-tim-isi', [], 8);
  const TB = d.targetBulan;
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const namaBln = b => `${BLN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;

  return `<html xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Report Marketing ${esc(lab)}</title>
<style>
body{font-family:Calibri,Arial,sans-serif;font-size:10.5pt;color:#1C2B23;margin:0;padding:18px 22px;background:#fff}
h1{font-size:19pt;color:#23694A;margin:0} h2{font-size:13pt;color:#23694A;border-bottom:2px solid #C9922E;padding-bottom:4px;margin:22px 0 8px;page-break-after:avoid}
h3{font-size:11pt;margin:14px 0 6px;color:#1C2B23;page-break-after:avoid}
table{border-collapse:collapse;width:100%;font-size:9.5pt;page-break-inside:auto} th{background:#1C2B23;color:#fff;padding:5px 7px;text-align:left;font-weight:600}
td{border:1px solid #D8D6CC;padding:4px 7px;vertical-align:top} tr{page-break-inside:avoid}
.muted{color:#6B7A70} .kecil{font-size:8.5pt} ul{margin:4px 0 4px 18px;padding:0} li{margin:3px 0}
.big{font-size:15pt;font-weight:bold;color:#23694A} .tot td{font-weight:bold;background:#F5F2EA}
.box{border:1px solid #D8D6CC;border-left:4px solid #C9922E;padding:8px 12px;margin:8px 0;background:#FBFAF6}
@media screen and (max-width:700px){body{padding:10px} table{font-size:8.5pt} td,th{padding:3px 4px}}
</style></head><body>
<table style="border:none;width:100%"><tr><td style="border:none;width:80px;vertical-align:middle">${logoTag}</td>
<td style="border:none;vertical-align:middle"><p style="letter-spacing:3px;color:#C9922E;font-weight:bold;margin:0">CIPTA HARMONI LESTARI</p>
<h1>REPORT MARKETING</h1><p style="margin:2px 0 0;font-size:13pt;font-weight:bold;color:#1C2B23">${esc(d.project)} · ${esc(lab)}</p></td></tr></table>
<p class="muted">Periode: <b>${esc(lab)}</b> (${d.hari} hari) &nbsp;|&nbsp; Pembanding: ${esc(labL)} &nbsp;|&nbsp; Dibuat ${new Date().toLocaleString('id-ID')}${me.name ? ' oleh ' + esc(me.name) : ''}</p>

<h2>${no()}. RINGKASAN</h2>${PS.di('ringkas', 'sorotan')}
<table><tr>${kpi.slice(0, 4).map(k => `<th ${c}>${k[0]}</th>`).join('')}</tr>
<tr>${kpi.slice(0, 4).map(k => `<td ${c}><div class="big">${k[4] ? rp(k[1]) : ang(k[1])}</div><div class="kecil">${ubah(k[1], k[2], k[3], k[4])}</div></td>`).join('')}</tr>
<tr>${kpi.slice(4).map(k => `<th ${c}>${k[0]}</th>`).join('')}</tr>
<tr>${kpi.slice(4).map(k => `<td ${c}><div class="big">${k[4] ? (k[1] ? rp(k[1]) : '—') : ang(k[1])}</div><div class="kecil">${ubah(k[1], k[2], k[3], k[4])}</div></td>`).join('')}</tr></table>
<p class="kecil muted">Biaya: Meta ${rp(I.biayaMeta)} · Google ${rp(I.biayaGoogle)}${I.biayaLain ? ` · lainnya (offline/amortisasi) ${rp(I.biayaLain)}` : ''}. Booking dari lead marketing: <b>${ang(I.booking)} unit</b>${I.nilai ? ` (${rp(I.nilai)})` : ''}. Lead berkualitas = Warm ke atas atau sudah datang. Pembanding: ${esc(labL)} — angka dalam kurung.</p>
<h3>Yang berjalan baik</h3>${ul(daftar('sorotan-baik', d.sorotan?.baik))}
<h3>Perlu perhatian</h3>${ul(daftar('sorotan-perhatian', d.sorotan?.perhatian))}

${(d.mingguan || []).length ? `<h2>${no()}. TREN MINGGUAN</h2>${PS.di('mingguan')}
<table><tr><th>Minggu</th><th ${n}>Biaya</th><th ${c}>Lead</th><th ${c}>Berkualitas</th><th ${c}>Visitor</th><th ${n}>Biaya / lead</th></tr>
${d.mingguan.map(w => `<tr><td>${esc(w.minggu)}</td><td ${n}>${rp(w.biaya)}</td><td ${c}>${w.lead}</td><td ${c}>${w.l2}</td><td ${c}>${w.visitor}</td><td ${n}>${w.lead && w.biaya ? rp(w.biaya / w.lead) : '—'}</td></tr>`).join('')}</table>
<p class="kecil muted">Senin–Minggu; minggu yang terpotong awal/akhir periode diberi tanda *.</p>` : ''}

<h2>${no()}. EKSPOSUR — IKLAN VS ORGANIK</h2>${PS.di('eksposur')}
<table><tr><th>Iklan</th><th ${n}>Periode ini</th><th ${n}>Sebelumnya</th><th>Organik Instagram</th><th ${n}>Periode ini</th><th ${n}>Sebelumnya</th></tr>
<tr><td>Tayangan Meta</td><td ${n}>${ang(E.iklan?.metaImpresi)}</td><td ${n}>${ang(E.lalu?.metaImpresi)}</td><td>Postingan terbit</td><td ${n}>${ang(E.organik?.posts)}</td><td ${n}>—</td></tr>
<tr><td>Jangkauan Meta</td><td ${n}>${ang(E.iklan?.metaReach)}</td><td ${n}>${ang(E.lalu?.metaReach)}</td><td>Views</td><td ${n}>${ang(E.organik?.views)}</td><td ${n}>${ang(E.lalu?.orgViews)}</td></tr>
<tr><td>Tayangan Google</td><td ${n}>${ang(E.iklan?.googleImpresi)}</td><td ${n}>${ang(E.lalu?.googleImpresi)}</td><td>Jangkauan</td><td ${n}>${ang(E.organik?.reach)}</td><td ${n}>${ang(E.lalu?.orgReach)}</td></tr>
<tr><td>Klik iklan</td><td ${n}>${ang(E.iklan?.klik)}</td><td ${n}>—</td><td>Interaksi</td><td ${n}>${ang(E.organik?.interaksi)}</td><td ${n}>—</td></tr></table>
${E.followers ? `<p>Followers Instagram: ${E.followers.awal != null ? ang(E.followers.awal) + ' → ' : ''}<b>${ang(E.followers.akhir)}</b>${E.followers.awal != null ? ` (${E.followers.akhir - E.followers.awal >= 0 ? '+' : ''}${ang(E.followers.akhir - E.followers.awal)})` : ''}</p>` : ''}

<h2>${no()}. FUNNEL MARKETING</h2>${PS.di('funnel')}
<table><tr><th>Tahap</th><th ${n}>Jumlah</th><th ${n}>Dari tahap sebelumnya</th></tr>
${[['Tayangan iklan', F.impresi], ['Klik', F.klik], ['Lead', F.lead], ['Lead berkualitas', F.l2], ['Visitor', F.visitor], ['Reserved / Booking', F.deal], ['Booking', F.booking]]
    .map(([l, v], i, a) => `<tr><td>${l}</td><td ${n}><b>${ang(v)}</b></td><td ${n}>${i ? pc(v, a[i - 1][1]) : ''}</td></tr>`).join('')}</table>

${d.visitor?.ini ? htmlVisitorDoc(d.visitor.ini, d.visitor.lalu, { no: no(), dari: d.dari, sampai: d.sampai, hari: d.hari, mode: 'marketing' }) : ''}

<h2>${no()}. KANAL</h2>${PS.di('kanal')}
<table><tr><th>Kanal</th><th ${n}>Biaya</th><th ${c}>Lead</th><th ${c}>Berkualitas</th><th ${c}>Visitor</th><th ${c}>Reserved/Booking</th><th ${n}>Biaya / lead</th><th ${n}>Biaya / visitor</th></tr>
${(d.kanal || []).length ? d.kanal.map(k => `<tr><td><b>${esc(k.kanal)}</b></td><td ${n}>${k.biaya ? rp(k.biaya) : '—'}</td><td ${c}>${k.lead}</td><td ${c}>${k.l2} <span class="kecil muted">${pc(k.l2, k.lead)}</span></td><td ${c}>${k.visitor}</td><td ${c}>${k.deal}</td><td ${n}>${k.biaya && k.lead ? rp(k.biaya / k.lead) : '—'}</td><td ${n}>${k.biaya && k.visitor ? rp(k.biaya / k.visitor) : '—'}</td></tr>`).join('')
    : `<tr><td colspan="8" class="muted">Belum ada lead / biaya marketing di periode ini.</td></tr>`}</table>

${(d.campaign || []).length ? `<h2>${no()}. CAMPAIGN MENURUT TUJUANNYA</h2>${PS.di('campaign')}
<table><tr><th>Campaign</th><th>Tujuan</th><th ${n}>Biaya</th><th ${n}>Tayangan</th><th ${n}>Klik</th><th ${c}>Lead</th><th ${c}>Berkualitas</th><th ${c}>Visitor</th><th ${n}>Ukuran utama</th></tr>
${d.campaign.map(x => { const j = jenisCampaign({ platform: x.platform, tujuan: x.tujuan, spend: x.biaya });
    const ukur = j === 'lead' ? (x.lead ? rp(x.biaya / x.lead) + '/lead' : '—') : j === 'traffic' ? (x.klik ? rp(x.biaya / x.klik) + '/klik' : '—') : j === 'awareness' ? (x.impresi ? rp(x.biaya / x.impresi * 1000) + '/1.000 tayang' : '—') : '—';
    return `<tr><td>${esc(x.nama)}<br><span class="kecil muted">${esc(x.platform || '')}</span></td><td>${esc(PERAN[j]?.label || j)}</td><td ${n}>${x.biaya ? rp(x.biaya) : '—'}</td><td ${n}>${ang(x.impresi)}</td><td ${n}>${ang(x.klik)}</td><td ${c}>${x.lead}</td><td ${c}>${x.l2}</td><td ${c}>${x.visitor}</td><td ${n}>${ukur}</td></tr>`; }).join('')}</table>
<p class="kecil muted">Campaign lead dinilai dari biaya per lead &amp; kualitas lead; traffic dari biaya per klik; awareness dari biaya per 1.000 tayangan.</p>` : ''}
${htmlKreatifDoc(d.kreatif, { judul: 'Kreatif iklan & analisa per campaign' })}

${A?.usia?.length ? `<h2>${no()}. AUDIENS META</h2>${PS.di('audiens')}
<table style="width:auto;min-width:50%"><tr><th>Usia</th><th ${n}>% klik</th><th ${n}>% hasil (chat/form)</th></tr>
${A.usia.map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${x.klikPct}%</td><td ${n}><b>${x.leadPct}%</b></td></tr>`).join('')}</table>
${(A.wilayah || []).length ? `<h3>Wilayah teratas</h3><table style="width:auto;min-width:50%"><tr><th>Wilayah</th><th ${n}>Klik</th><th ${n}>Hasil</th></tr>${A.wilayah.slice(0, 8).map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${ang(x.hasil)}</td></tr>`).join('')}</table>` : ''}
${(A.penempatan || []).length ? `<h3>Penempatan</h3><table style="width:auto;min-width:50%"><tr><th>Penempatan</th><th ${n}>Klik</th><th ${n}>Hasil</th></tr>${A.penempatan.slice(0, 8).map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${ang(x.hasil)}</td></tr>`).join('')}</table>` : ''}
${(A.gender || []).length ? `<p class="kecil">Gender (klik): ${A.gender.map(x => `${esc(x.k)} ${pc(x.klik, x.total)}`).join(' · ')}</p>` : ''}` : ''}

${G.biaya > 0 ? `<h2>${no()}. GOOGLE ADS</h2>${PS.di('google')}
<p>Biaya ${rp(G.biaya)} · klik ${ang(G.klik)} · lead CRM dari campaign Google ${ang(G.konversi)}${G.share ? ` · pangsa tayang (impression share) <b>${pc(G.share.impressionShare, 1)}</b>, di atas hasil organik ${pc(G.share.top, 1)}, posisi teratas ${pc(G.share.absTop, 1)}, hilang karena budget ${pc(G.share.hilangBudget, 1)}` : ''}.</p>
${G.adaRinci ? `${G.kataKunci.length ? `<h3>Kata kunci</h3><table><tr><th>Kata kunci</th><th ${n}>Tayangan</th><th ${n}>Klik</th><th ${n}>CTR</th><th ${n}>Biaya</th><th ${n}>Konversi</th></tr>
${G.kataKunci.slice(0, 12).map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${ang(x.impresi)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${pc(x.klik, x.impresi)}</td><td ${n}>${rp(x.biaya)}</td><td ${n}>${ang(x.konversi)}</td></tr>`).join('')}</table>` : ''}
${G.lokasi.length ? `<h3>Lokasi</h3><table style="width:auto;min-width:50%"><tr><th>Lokasi</th><th ${n}>Klik</th><th ${n}>Biaya</th></tr>${G.lokasi.slice(0, 8).map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${rp(x.biaya)}</td></tr>`).join('')}</table>` : ''}
${G.jaringan.length ? `<p class="kecil">Jaringan: ${G.jaringan.map(x => `${esc(x.k)} ${rp(x.biaya)}`).join(' · ')}</p>` : ''}`
    : '<p class="kecil muted">Rincian kata kunci, lokasi &amp; pangsa tayang belum tersedia — pasang script Google Ads versi 2.</p>'}` : ''}

${Wb ? `<h2>${no()}. WEBSITE &amp; SEO</h2>${PS.di('web')}
<p>${ang(Wb.sesi)} sesi · ${ang(Wb.keyEvents)} konversi (klik WA/form) · pencarian Google ${ang(Wb.seo?.total?.klik)} klik dari ${ang(Wb.seo?.total?.impresi)} tayangan.</p>
${(Wb.sumber || []).length ? `<h3>Sumber kunjungan</h3><table style="width:auto;min-width:50%"><tr><th>Sumber / medium</th><th ${n}>Sesi</th><th ${n}>Konversi</th></tr>${Wb.sumber.map(x => `<tr><td>${esc(x.k)}</td><td ${n}>${ang(x.sesi)}</td><td ${n}>${ang(x.key)}</td></tr>`).join('')}</table>` : ''}
${(Wb.landing || []).length ? `<h3>Halaman masuk</h3><table style="width:auto;min-width:50%"><tr><th>Halaman</th><th ${n}>Sesi</th><th ${n}>Konversi</th></tr>${Wb.landing.map(x => `<tr><td>${esc(x.page)}</td><td ${n}>${ang(x.sesi)}</td><td ${n}>${ang(x.key)}</td></tr>`).join('')}</table>` : ''}
${(Wb.seo?.query || []).length ? `<h3>Kata pencarian Google</h3><table style="width:auto;min-width:50%"><tr><th>Kata pencarian</th><th ${n}>Klik</th><th ${n}>Tayangan</th><th ${n}>Posisi</th></tr>${Wb.seo.query.map(x => `<tr><td>${esc(x.q)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${ang(x.impresi)}</td><td ${n}>${x.posisi ? x.posisi.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '—'}</td></tr>`).join('')}</table>` : ''}
${(Wb.halamanBaru || []).length ? `<h3>Halaman SEO baru (tayang 26 Des 2026)</h3><table><tr><th>Halaman</th><th ${n}>Tayangan Google</th><th ${n}>Klik</th><th ${n}>Posisi</th><th ${n}>Klik 7 hari</th><th ${n}>Sesi organik</th><th ${n}>Klik WA/form</th></tr>${Wb.halamanBaru.map(x => `<tr><td><b>${esc(x.label)}</b> <span class="kecil muted">${esc(x.path)}</span></td><td ${n}>${ang(x.tayang)}</td><td ${n}>${ang(x.klik)}</td><td ${n}>${x.posisi ? x.posisi.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '—'}</td><td ${n}>${ang(x.klik7)}</td><td ${n}>${ang(x.sesi)}</td><td ${n}>${ang(x.kev)}</td></tr>`).join('')}</table>
${Wb.halamanBaru.some(x => x.tayang) ? '' : '<p class="kecil muted">Indexing kelima halaman sudah diminta di Search Console pada 26 Des 2026; data terisi otomatis ±2 hari setelah Google mulai menayangkannya.</p>'}` : ''}` : ''}

${(K.top || []).length ? `<h2>${no()}. KONTEN ORGANIK</h2>${PS.di('konten')}
<table><tr><th>Tgl</th><th>Konten</th><th ${n}>Jangkauan</th><th ${n}>Views</th><th ${n}>Suka</th><th ${n}>Share</th><th ${n}>Simpan</th></tr>
${K.top.map(x => `<tr><td>${tgs(x.tgl)}</td><td><b>${esc(x.format)}</b> · ${esc(x.hook || '')}</td><td ${n}><b>${ang(x.reach)}</b></td><td ${n}>${ang(x.views)}</td><td ${n}>${ang(x.like)}</td><td ${n}>${ang(x.share)}</td><td ${n}>${ang(x.save)}</td></tr>`).join('')}</table>
${(K.perFormat || []).length ? `<p class="kecil">Per format: ${K.perFormat.map(x => `${esc(x.format)} ${x.n} post, rata² jangkauan ${ang(x.reach / (x.n || 1))}`).join(' · ')}</p>` : ''}` : ''}

<h2>${no()}. KUALITAS LEAD &amp; SERAH TERIMA</h2>${PS.di('kualitas')}
<p>Lead marketing <b>${ang(Q.lead)}</b> · dioper ke sales <b>${ang(Q.dioper)}</b> (${pc(Q.dioper, Q.lead)}) · di-follow up sales <b>${ang(Q.difu)}</b> · berkualitas <b>${ang(Q.l2)}</b> · visitor <b>${ang(Q.visitor)}</b> · direspon ≤ 10 menit ${pc(Q.respon?.tepat, Q.respon?.selesai)}.</p>
${(Q.status || []).length ? `<p class="kecil">Status saat ini: ${Q.status.map(x => `${esc(x.k)} ${x.n}`).join(' · ')}</p>` : ''}
${(Q.drop || []).length ? `<table style="width:auto;min-width:40%"><tr><th>Alasan drop</th><th ${n}>Lead</th></tr>${Q.drop.slice(0, 8).map(([a, k]) => `<tr><td>${esc(a)}</td><td ${n}>${k}</td></tr>`).join('')}</table>` : ''}

${TB ? `<h2>${no()}. TARGET ${esc(namaBln(TB.bulan).toUpperCase())} — MENGEJAR TARGET ${TB.tahun}</h2>${PS.di('target')}
<table><tr><th>KPI marketing</th><th ${n}>Target ${esc(namaBln(TB.bulan))}</th><th ${n}>Periode ini${TB.kini.setara ? ' (≈ per bulan)' : ''}</th><th ${n}>Perlu naik</th></tr>
${[['Lead marketing', TB.lead, TB.kini.lead], ['Lead berkualitas', TB.l2, TB.kini.l2], ['Visitor dari marketing', TB.visitor, TB.kini.visitor]].map(([l, t, a]) => `<tr><td>${l}</td><td ${n}><b>${ang(t)}</b></td><td ${n}>${ang(a)}</td><td ${n}>${!a ? '—' : t <= a ? 'sudah tercapai' : '+' + Math.round((t - a) / a * 100) + '%'}</td></tr>`).join('')}
<tr><td>Budget iklan</td><td ${n}><b>${rp(TB.biaya)}</b></td><td ${n}>${rp(TB.kini.biaya)}</td><td ${n}>${TB.biaya > TB.kini.biaya * 1.05 ? '+' + rp(TB.biaya - TB.kini.biaya) : 'cukup'}</td></tr>
<tr><td>Biaya per visitor (maks.)</td><td ${n}><b>${TB.visitor ? rp(TB.biaya / TB.visitor) : '—'}</b></td><td ${n}>${TB.kini.visitor ? rp(TB.kini.biaya / TB.kini.visitor) : '—'}</td><td></td></tr></table>
${(TB.kanal || []).length ? `<h3>Pembagian per kanal</h3><table style="width:auto;min-width:55%"><tr><th>Kanal</th><th ${n}>Lead</th><th ${n}>Visitor</th><th ${n}>Budget</th></tr>${TB.kanal.map(x => `<tr><td>${esc(x.kanal)}</td><td ${n}>${ang(x.lead)}</td><td ${n}>${ang(x.visitor)}</td><td ${n}>${x.biaya ? rp(x.biaya) : '—'}</td></tr>`).join('')}</table>` : ''}
<p class="kecil muted">Kebutuhan seluruh project ${esc(namaBln(TB.bulan))}: ${ang(TB.project.lead)} lead · ${ang(TB.project.visitor)} visitor · ${ang(TB.project.deal)} Reserved/Booking · ${ang(TB.project.booking)} Booking bersih${TB.kpiVisit ? ` · KPI lead → kunjungan ${Math.round(TB.kpiVisit * 100)}%` : ''}. Turunan target ${TB.tahun}: ${ang(TB.targetUnit)} unit Booking bersih, dihitung mundur dengan konversi nyata ${TB.tahunDasar}${TB.kejar ? `; realisasi Jan s.d. bulan lalu ${ang(TB.kejar.realisasi.lead)} lead & ${ang(TB.kejar.realisasi.visitor)} visitor — kekurangannya dibagi ke ${TB.kejar.sisa} bulan tersisa` : ''}.</p>
<h3>Fokus Marcom</h3>${ul(daftar('target-bulan-aksi', TB.aksi.slice(0, 2), 2))}` : ''}

<h2>${no()}. REKOMENDASI &amp; RENCANA</h2>${PS.di('rekomendasi')}
<h3>Pertahankan</h3>${ul(daftar('rekomendasi-a', R.pertahankan, 5))}
<h3>Perbaiki</h3>${ul(daftar('rekomendasi-b', R.perbaiki, 5))}
<h3>Rencana periode berikutnya</h3>${ul(daftar('rekomendasi-c', R.rencana, 5))}
${catTim.length ? `<h2>${no()}. CATATAN TIM MARCOM</h2>${PS.di('catatan-tim')}${ul(catTim)}` : ''}
${PS.sisa(() => `${no()}. POIN PRESENTASI LAINNYA`)}
<p class="muted kecil" style="margin-top:22px">Report ini disusun otomatis oleh CRM Sales CHL dari data lead CRM, Meta &amp; Google Ads, Instagram, GA4 &amp; Search Console — copyright &copy; 2026 by Andriawanp.</p>
</body></html>`;
}
