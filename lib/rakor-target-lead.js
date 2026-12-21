// ===== Presentasi Rakor: slide target lead 2027 (Bio District & Permai Indah) =====
// Disisipkan setelah slide "target" oleh /api/materi-rapat. Angka dari lib/target-lead.js (dasar = data CRM 2026),
// target unit = target realistis slide Rakor (atau target yang diatur manual di Laporan Bulanan · 🎯 Target).
// Elemen data-k tetap bisa diedit di menu Presentasi Rakor.
import { htmlBulanan, htmlKanal, fmtTL, teksLantai } from './target-lead';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const { ang, des, pc } = fmtTL;
const foot = isi => `<div class="rk-foot"><span>${isi}</span><span>0</span></div>`;

export const SLIDES_TARGET_LEAD = [
  { id: 'tl-ringkas', judul: 'Target lead 2027', bagian: false,
    html: `<section id="tl-ringkas" class="rk-foot-on"> <p data-k="tl-ringkas.1" class="rk-eyebrow">Accelerate · Target lead {{tl.th}} dihitung mundur dari target penjualan</p> <h2 data-k="tl-ringkas.2" style="font-size:48px;">{{tl.judul}}</h2> {{tl.tabel}} <div style="display:flex;gap:28px;margin-top:22px;"> <div class="rk-insight" style="flex:1;padding:20px 26px;"><p data-k="tl-ringkas.3" style="font-size:22px;line-height:1.45;margin:0;">{{tl.bio.insight}}</p></div> <div class="rk-insight" style="flex:1;padding:20px 26px;"><p data-k="tl-ringkas.4" style="font-size:22px;line-height:1.45;margin:0;">{{tl.pm.insight}}</p></div> </div> ${foot('Dasar hitung: konversi nyata CRM {{tl.thDasar}} ({{tl.periode}}) · target unit = target realistis {{tl.th}}')} </section>`,
    catatan: '{{tl.catatan}}' },
  { id: 'tl-bulan-bio', judul: 'Target per bulan Bio District', bagian: false,
    html: `<section id="tl-bulan-bio" class="rk-foot-on"> <p data-k="tl-bulan-bio.1" class="rk-eyebrow">Accelerate · Bio District · target per bulan {{tl.th}}</p> <h2 data-k="tl-bulan-bio.2" style="font-size:46px;">{{tl.bio.judulBulan}}</h2> {{tl.bio.bulanan}} <p data-k="tl-bulan-bio.3" class="rk-small" style="margin-top:14px;color:#6B776F;">Baris kecil = realisasi {{tl.thDasar}} di bulan yang sama. Pembagian rata per bulan; jumlah 12 bulan = target setahun.</p> ${foot('Bio District · kebutuhan dihitung dari konversi {{tl.thDasar}}')} </section>`,
    catatan: '{{tl.bio.catatanBulan}}' },
  { id: 'tl-bulan-pm', judul: 'Target per bulan Permai Indah', bagian: false,
    html: `<section id="tl-bulan-pm" class="rk-foot-on"> <p data-k="tl-bulan-pm.1" class="rk-eyebrow">Accelerate · Permai Indah · target per bulan {{tl.th}}</p> <h2 data-k="tl-bulan-pm.2" style="font-size:46px;">{{tl.pm.judulBulan}}</h2> {{tl.pm.bulanan}} <p data-k="tl-bulan-pm.3" class="rk-small" style="margin-top:14px;color:#6B776F;">Baris kecil = realisasi {{tl.thDasar}} di bulan yang sama. Pembagian rata per bulan; jumlah 12 bulan = target setahun.</p> ${foot('Permai Indah · kebutuhan dihitung dari konversi {{tl.thDasar}}')} </section>`,
    catatan: '{{tl.pm.catatanBulan}}' },
  { id: 'tl-kanal-bio', judul: 'Lead berkualitas per kanal Bio District', bagian: false,
    html: `<section id="tl-kanal-bio" class="rk-foot-on"> <p data-k="tl-kanal-bio.1" class="rk-eyebrow">Accelerate · Bio District · dari kanal mana lead berkualitas didapat</p> <h2 data-k="tl-kanal-bio.2" style="font-size:46px;">{{tl.bio.judulKanal}}</h2> {{tl.bio.kanal}} <div class="rk-insight" style="margin-top:18px;padding:18px 26px;"><p data-k="tl-kanal-bio.3" style="font-size:21px;line-height:1.45;margin:0;">Kebutuhan visitor dari marketing dibagi menurut porsi kunjungan tiap kanal di {{tl.thDasar}}, lalu dihitung balik lead yang dibutuhkan memakai tingkat kunjungan kanal itu sendiri — kanal yang leadnya jarang datang butuh lead jauh lebih banyak per kunjungan, jadi budget bergeser ke biaya per visitor terendah.</p></div> ${foot('Bio District · lead, kualitas & kunjungan per kanal dari CRM {{tl.thDasar}}')} </section>`,
    catatan: '{{tl.bio.catatanKanal}}' },
  { id: 'tl-kanal-pm', judul: 'Lead berkualitas per kanal Permai Indah', bagian: false,
    html: `<section id="tl-kanal-pm" class="rk-foot-on"> <p data-k="tl-kanal-pm.1" class="rk-eyebrow">Accelerate · Permai Indah · dari kanal mana lead berkualitas didapat</p> <h2 data-k="tl-kanal-pm.2" style="font-size:46px;">{{tl.pm.judulKanal}}</h2> {{tl.pm.kanal}} <div class="rk-insight" style="margin-top:18px;padding:18px 26px;"><p data-k="tl-kanal-pm.3" style="font-size:21px;line-height:1.45;margin:0;">Kebutuhan visitor dari marketing dibagi menurut porsi kunjungan tiap kanal di {{tl.thDasar}}, lalu dihitung balik lead yang dibutuhkan memakai tingkat kunjungan kanal itu sendiri.</p></div> ${foot('Permai Indah · lead, kualitas & kunjungan per kanal dari CRM {{tl.thDasar}}')} </section>`,
    catatan: '{{tl.pm.catatanKanal}}' },
  { id: 'tl-aksi-bio', judul: 'Rencana aksi Bio District', bagian: false,
    html: `<section id="tl-aksi-bio" class="rk-foot-on"> <p data-k="tl-aksi-bio.1" class="rk-eyebrow">Accelerate · Bio District · cara mendapatkan lead berkualitas &amp; mencapai target</p> <h2 data-k="tl-aksi-bio.2" style="font-size:46px;">Rencana aksi Bio District {{tl.th}}: marketing, promosi &amp; sales</h2> {{tl.bio.aksi}} ${foot('Bio District · poin rencana dari angka kebutuhan & data CRM {{tl.thDasar}} — bisa diedit')} </section>`,
    catatan: 'Rencana aksi Bio District disusun dari kebutuhan lead, visitor, dan transaksi {{tl.th}} serta data {{tl.thDasar}}.' },
  { id: 'tl-aksi-pm', judul: 'Rencana aksi Permai Indah', bagian: false,
    html: `<section id="tl-aksi-pm" class="rk-foot-on"> <p data-k="tl-aksi-pm.1" class="rk-eyebrow">Accelerate · Permai Indah · cara mendapatkan lead berkualitas &amp; mencapai target</p> <h2 data-k="tl-aksi-pm.2" style="font-size:46px;">Rencana aksi Permai Indah {{tl.th}}: marketing, promosi &amp; sales</h2> {{tl.pm.aksi}} ${foot('Permai Indah · poin rencana dari angka kebutuhan & data CRM {{tl.thDasar}} — bisa diedit')} </section>`,
    catatan: 'Rencana aksi Permai Indah disusun dari kebutuhan lead, visitor, dan transaksi {{tl.th}} serta data {{tl.thDasar}}.' },
];

// Sisipkan slide target lead tepat setelah slide dengan id tertentu
export function sisipSetelah(slides, id, tambahan) {
  const i = slides.findIndex(s => s.id === id);
  return i < 0 ? [...slides, ...tambahan] : [...slides.slice(0, i + 1), ...tambahan, ...slides.slice(i + 1)];
}
// Nomor halaman di footer mengikuti urutan slide terbaru (slide tambahan menggeser nomor)
export function nomoriUlang(html, no) {
  return html.replace(/(<div class="rk-foot"><span>[\s\S]*?<\/span><span>)\d+(<\/span><\/div>)/, `$1${no}$2`);
}

function kolomAksi(id, ak) {
  const kol = (sub, h, kelas, isi, d0, mulai) => `<div class="rk-card ${kelas} rk-rise ${d0}" style="padding:24px 26px;min-width:0;"><h3 data-k="${id}.${mulai}">${h}</h3><ul class="rk-clean" style="font-size:21px;line-height:1.38;">${isi.map((x, i) => `<li data-k="${id}-${sub}.${i + 1}" style="margin-bottom:12px;">${esc(x)}</li>`).join('')}</ul></div>`;
  return `<div class="rk-grid3" style="flex:1;min-height:0;align-items:stretch;">${kol('m', 'Marketing', 'rk-green', ak.marketing, '', 3)}${kol('p', 'Promosi', 'rk-gold', ak.promosi, 'rk-d1', 4)}${kol('s', 'Sales', '', ak.sales, 'rk-d2', 5)}</div>`;
}
function insight(T, nama) {
  if (!T?.cukup) return `${nama}: data ${T?.tahunDasar || ''} belum cukup untuk menghitung kebutuhan lead.`;
  const a = T.tahunan;
  if (T.lantai) return `<b>${nama}</b> ${ang(T.target)} unit: hitung mundur cukup ${ang(T.hitung.lead / 12)} lead/bulan, tapi target dipasang <b>${ang(a.lead / 12)} lead/bulan</b> mengikuti laju ${T.laju.label} supaya tidak turun dari kondisi iklan sekarang`
    + (T.pakaiKpi ? `; kunjungan ditargetkan KPI ${pc(T.kpi)} dari lead (${T.tahunDasar}: ${pc(T.rasio.visit, 1)}).` : '.');
  return `<b>${nama}</b> ${ang(T.target)} unit: ${ang(a.lead / 12)} lead/bulan dengan konversi ${T.tahunDasar} (lead → visitor ${pc(T.rasio.visit, 1)}).`
    + (T.perbaikan ? ` Bila naik ke KPI ${pc(T.kpi)}, cukup <b>${ang(T.perbaikan.lead / 12)} lead/bulan</b> — kualitas lead lebih menentukan daripada jumlahnya.` : ` Porsi agent ${pc(T.rasio.agent)} → ±${ang(T.unitAgent)} unit dari agent.`);
}

// Isi kunci V ({{tl.*}}) dari hasil hitungTargetLead Bio & Permai
export function isiTargetLeadRakor(V, B, P) {
  const th = (B || P)?.tahun || '', thD = (B || P)?.tahunDasar || '';
  V['tl.th'] = th; V['tl.thDasar'] = thD;
  const tgl = t => t ? `${Number(t.slice(8, 10))} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(t.slice(5, 7)) - 1]}` : '';
  V['tl.periode'] = B ? `${tgl(B.dasarDari)} – ${tgl(B.dasarSampai)} ${thD}` : '';
  const tot = k => (B?.cukup ? B.tahunan[k] : 0) + (P?.cukup ? P.tahunan[k] : 0);
  V['tl.judul'] = `Target ${th} butuh ±${ang(tot('lead') / 12)} lead, ${ang(tot('visitor') / 12)} visitor &amp; ${des(tot('deal') / 12, 1)} Reserved/Booking per bulan`;
  const rows = [['Lead masuk', 'lead'], ['Lead berkualitas', 'l2'], ['Visitor', 'visitor'], ['Reserved / Booking masuk', 'deal'], ['Booking bersih (unit)', 'booking']];
  const sel = (T, k) => T?.cukup ? [des(T.rataDasar[k], 1), des(T.tahunan[k] / 12, 1), ang(T.tahunan[k])] : ['—', '—', '—'];
  V['tl.tabel'] = `<table class="rk-data rk-tight" style="font-size:22px;"><tr><th rowspan="2">Tahap</th><th colspan="3" style="text-align:center;border-bottom:none;">Bio District · ${B ? ang(B.target) : '—'} unit</th><th colspan="3" style="text-align:center;border-bottom:none;">Permai Indah · ${P ? ang(P.target) : '—'} unit</th></tr>
<tr><th class="rk-r">${thD}/bln</th><th class="rk-r">${th}/bln</th><th class="rk-r">${th} setahun</th><th class="rk-r">${thD}/bln</th><th class="rk-r">${th}/bln</th><th class="rk-r">${th} setahun</th></tr>
${rows.map(([l, k]) => { const b = sel(B, k), p = sel(P, k); return `<tr${k === 'booking' ? ' class="rk-hl"' : ''}><td class="rk-b">${l}</td><td class="rk-r">${b[0]}</td><td class="rk-r rk-b">${b[1]}</td><td class="rk-r">${b[2]}</td><td class="rk-r">${p[0]}</td><td class="rk-r rk-b">${p[1]}</td><td class="rk-r">${p[2]}</td></tr>`; }).join('')}
<tr><td style="color:#6B776F;font-size:19px;">Konversi ${thD}: lead → visitor · visitor → R/B · R/B → bersih</td><td colspan="3" class="rk-r" style="font-size:19px;color:#6B776F;">${B?.cukup ? `${pc(B.rasio.visit, 1)} · ${pc(B.rasio.deal)} · ${pc(B.rasio.bersih)}` : '—'}</td><td colspan="3" class="rk-r" style="font-size:19px;color:#6B776F;">${P?.cukup ? `${pc(P.rasio.visit, 1)} · ${pc(P.rasio.deal)} · ${pc(P.rasio.bersih)}` : '—'}</td></tr></table>`;
  V['tl.bio.insight'] = insight(B, 'Bio District'); V['tl.pm.insight'] = insight(P, 'Permai Indah');
  const adaLantai = !!(B?.lantai || P?.lantai);
  V['tl.catatan'] = `Target ${th} dihitung mundur dari target unit memakai konversi nyata ${thD} di CRM${adaLantai ? `, dan tidak boleh lebih rendah dari laju lead ${(B?.laju || P?.laju)?.label || '3 bulan terakhir'} saat iklan sudah berjalan` : ''}. Bio ${B?.cukup ? ang(B.tahunan.lead / 12) : '-'} lead per bulan, Permai ${P?.cukup ? ang(P.tahunan.lead / 12) : '-'} lead per bulan. Kunjungan ditargetkan sesuai KPI dari lead, jadi selain menjaga jumlah lead, kualitasnya juga harus naik.`;
  [['bio', B, 'Bio District'], ['pm', P, 'Permai Indah']].forEach(([k, T, nama]) => {
    const a = T?.cukup ? T.tahunan : null;
    V[`tl.${k}.judulBulan`] = a ? `${nama} ${th}: ±${ang(a.lead / 12)} lead, ${ang(a.visitor / 12)} visitor &amp; ${des(a.booking / 12, 1)} booking per bulan` : `${nama}: data belum cukup`;
    V[`tl.${k}.bulanan`] = T ? htmlBulanan(T) : '';
    V[`tl.${k}.catatanBulan`] = a ? `${teksLantai(T)}${nama}: setiap bulan butuh sekitar ${ang(a.lead / 12)} lead, ${ang(a.l2 / 12)} lead berkualitas, ${ang(a.visitor / 12)} visitor, dan ${des(a.deal / 12, 1)} Reserved/Booking untuk mencapai ${T.target} unit.` : '';
    const kn = T?.kanal;
    V[`tl.${k}.judulKanal`] = kn?.efisien ? `${nama}: ${esc(kn.efisien.kanal)} paling efisien mendatangkan kunjungan (${fmtTL.rp(kn.efisien.cpv)} per visitor)` : `${nama}: rencana lead per kanal ${th}`;
    V[`tl.${k}.kanal`] = T ? htmlKanal(T) : '';
    V[`tl.${k}.catatanKanal`] = kn?.efisien ? `Kanal paling efisien untuk ${nama} adalah ${kn.efisien.kanal}${kn.mahal ? `, sedangkan ${kn.mahal.kanal} paling mahal per visitor` : ''}.` : '';
    V[`tl.${k}.aksi`] = T ? kolomAksi(`tl-aksi-${k}`, T.aksi) : '';
  });
  return V;
}
