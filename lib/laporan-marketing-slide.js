// ===== Slide Laporan Marketing (per project, periode bebas) =====
// Mesin & gaya sama dengan Laporan Bulanan / Presentasi Rakor (.rk 1920×1080, data-k bisa diedit, catatan pembicara).
// Menjawab isi laporan manual tim Marcom (views/reach iklan vs organik, mingguan, Google Search, demografi, konten)
// ditambah yang tidak ada di laporan manual: lead berkualitas, visitor & Booking per kanal/campaign, biaya per visitor.
import { esc, ang, rp, rpK, pct, pct1, tgp, vGanda, legenda, kunciGen, pilPeran, slideKreatif, slideVisitor, C_INI, C_LALU } from './laporan-bulanan-slide';
import { jenisCampaign } from './campaign-kreatif';
import { labelPeriode } from './periode-laporan';

const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgs = t => t ? `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}` : '';
export { labelPeriode };
const bagi = (a, b) => (b ? a / b : 0);
const ringkas = n => { const v = Number(n) || 0; return v >= 1e6 ? (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt' : v >= 1e4 ? Math.round(v / 1e3).toLocaleString('id-ID') + ' rb' : ang(v); };
const singkatKanal = k => String(k).replace('Meta Ads (FB/IG)', 'Meta Ads').replace('Instagram organik', 'IG organik').replace(/Media offline.*/, 'Offline').replace('Google Ads', 'Google Ads');
const nw = 'white-space:nowrap';

// Perubahan vs periode sebelumnya · arah: 'naik' (naik = baik) | 'turun' (turun = baik) | 'netral'
function ubah(a, b, arah = 'naik', fmt = ang) {
  if (!b && !a) return '<span style="color:#6B776F">—</span>';
  if (!b) return '<span class="rk-up">baru</span>';
  if (a === b) return `<span style="color:#6B776F">= ${fmt(b)}</span>`;
  const p = Math.abs(Math.round((a - b) / b * 100)), up = a > b;
  const kelas = arah === 'netral' ? '' : (up === (arah === 'naik')) ? 'rk-up' : 'rk-down';
  return `<span class="${kelas}" style="${kelas ? '' : 'color:#43524B;font-weight:600'}">${up ? '▲' : '▼'} ${p}%</span> <span style="color:#6B776F">vs ${fmt(b)}</span>`;
}

export function susunSlideMarketing(d) {
  const P = d.project, I = d.ini, L = d.lalu, bio = /bio/i.test(P);
  const lab = labelPeriode(d.dari, d.sampai), labL = labelPeriode(d.dariLalu, d.sampaiLalu);
  const slides = [];
  const foot = () => `<div class="rk-foot"><span>Report Marketing · ${esc(P)} · ${esc(lab)}</span><span>${slides.length + 1}</span></div>`;
  const tambah = (id, judul, html, catatan, bagian = false) => slides.push({ id, judul, bagian, html, catatan });
  const eyebrow = (k, t) => `<p data-k="${k()}" class="rk-eyebrow">${t}</p>`;
  const cpl = x => bagi(x.biaya, x.lead), cpq = x => bagi(x.biaya, x.l2), cpv = x => bagi(x.biaya, x.visitor);

  // 1. Cover
  { const k = kunciGen('cover');
    const latar = bio ? '/rakor/img/bio-bbq.jpg' : '/rakor/img/permai-kanopi.jpg', logoP = bio ? '/rakor/img/logo-bio-putih.png' : '/rakor/img/logo-permai.png';
    tambah('cover', 'Cover', `<section class="rk-dark" style="justify-content:flex-end;">
<img src="${latar}" alt="" style="position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:cover;">
<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:linear-gradient(90deg, rgba(14,38,32,0.97) 0%, rgba(14,38,32,0.9) 50%, rgba(14,38,32,0.5) 100%);"></div>
<img src="/rakor/img/logo-chl.png" alt="CHL" style="position:absolute;left:128px;top:112px;width:92px;height:95px;object-fit:contain;">
<p data-k="${k()}" style="position:absolute;left:244px;top:128px;width:900px;font-size:24px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#D4B062;">PT Cipta Harmoni Lestari</p>
<p data-k="${k()}" style="position:absolute;left:244px;top:166px;width:900px;font-size:24px;color:#C3D3CB;">Divisi Sales &amp; Marketing</p>
<img src="${logoP}" alt="${esc(P)}" style="position:absolute;right:128px;top:112px;width:220px;height:110px;object-fit:contain;">
<div class="rk-rise" style="width:1350px;">
<p data-k="${k()}" class="rk-eyebrow">Report Marketing</p>
<h1 data-k="${k()}" style="font-size:112px;">${esc(P.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))}<br>${esc(lab)}</h1>
<p data-k="${k()}" style="font-family:'Cormorant Garamond', Georgia, serif;font-style:italic;font-weight:600;font-size:46px;color:#D4B062;margin:24px 0 48px 0;">Dari tayangan iklan sampai lead berkualitas, kunjungan &amp; Booking</p>
<p data-k="${k()}" style="font-size:26px;color:#C3D3CB;">Andriawan Pranaditya · Head of Sales &amp; Marketing · pembanding: ${esc(labL)}</p>
</div></section>`, `Laporan marketing ${P} periode ${lab}, dibanding ${labL}. Angka biaya ditarik langsung dari Meta & Google Ads, lead dan hasilnya dari CRM.`); }

  // 2. Ringkasan
  { const k = kunciGen('ringkas');
    const kartu = [
      ['Biaya iklan', I.biaya, L.biaya, 'netral', rp], ['Lead marketing', I.lead, L.lead, 'naik', ang], ['Lead berkualitas', I.l2, L.l2, 'naik', ang], ['Visitor dari marketing', I.visitor, L.visitor, 'naik', ang],
      ['Biaya per lead', cpl(I), cpl(L), 'turun', rpK], ['Biaya per lead berkualitas', cpq(I), cpq(L), 'turun', rpK], ['Biaya per visitor', cpv(I), cpv(L), 'turun', rpK], ['Reserved / Booking', I.deal, L.deal, 'naik', ang]];
    const judul = `${ang(I.lead)} lead, ${ang(I.l2)} berkualitas & ${ang(I.visitor)} visitor dari ${rp(I.biaya)} biaya iklan`;
    tambah('ringkas', judul, `<section class="rk-foot-on" style="padding-top:100px">
${eyebrow(k, `Ringkasan ${esc(lab)} · dibanding ${esc(labL)}`)}
<h2 data-k="${k()}" style="font-size:52px;margin-bottom:26px">${esc(judul)}</h2>
<div class="rk-grid4" style="row-gap:22px;margin-bottom:24px">
${kartu.map(([l, a, b, arah, f], i) => `<div class="rk-card ${i === 2 || i === 6 ? 'rk-gold' : ''} rk-rise" style="padding:20px 26px"><p class="rk-lbl" style="margin:0 0 4px">${l}</p><p class="rk-num" style="font-size:56px;margin:0">${a ? f(a) : '—'}</p><p style="font-size:19px;margin:6px 0 0">${ubah(a, b, arah, f)}</p></div>`).join('')}
</div>
<div class="rk-insight" style="padding:20px 32px"><p data-k="${k()}" style="font-size:24px;margin:0">Biaya per visitor ${esc(rpK(cpv(I)))}. Ini ukuran utama kita, karena lead baru benar-benar bernilai kalau orangnya datang ke lokasi. Booking dari marketing: <b>${ang(I.booking)} unit</b>${I.nilai ? ` senilai ${esc(rp(I.nilai))}` : ''}. Biaya iklan: Meta ${esc(rp(I.biayaMeta))} · Google ${esc(rp(I.biayaGoogle))}${I.biayaLain ? ` · lainnya ${esc(rp(I.biayaLain))}` : ''}.</p></div>
${foot()}</section>`, `Ringkasnya, dari biaya iklan ${rp(I.biaya)} kita dapat ${I.lead} lead, ${I.l2} di antaranya berkualitas, dan ${I.visitor} orang datang ke lokasi. Biaya per visitor ${rpK(cpv(I))}.`); }

  // 3. Sorotan
  { const k = kunciGen('sorotan'), S = d.sorotan || { baik: [], perhatian: [] };
    tambah('sorotan', 'Yang berjalan baik & yang perlu perhatian', `<section class="rk-cream rk-foot-on" style="padding-top:100px">
${eyebrow(k, `Sorotan ${esc(lab)}`)}<h2 data-k="${k()}">Yang berjalan baik &amp; yang perlu perhatian</h2>
<div class="rk-grid2" style="flex:1;min-height:0">
<div class="rk-card rk-green rk-rise" style="overflow:hidden"><h3 data-k="${k()}">Berjalan baik</h3><ul class="rk-clean">${(S.baik.length ? S.baik : ['Belum ada catatan.']).slice(0, 6).map((x, i) => `<li data-k="sorotan-baik.${i + 1}" style="font-size:22px;margin-bottom:8px">${esc(x)}</li>`).join('')}</ul></div>
<div class="rk-card rk-red rk-rise rk-d1" style="overflow:hidden"><h3 data-k="${k()}">Perlu perhatian</h3><ul class="rk-clean">${(S.perhatian.length ? S.perhatian : ['Tidak ada catatan khusus.']).slice(0, 6).map((x, i) => `<li data-k="sorotan-perhatian.${i + 1}" style="font-size:22px;margin-bottom:8px">${esc(x)}</li>`).join('')}</ul></div>
</div>${foot()}</section>`, 'Poin-poin ini tersusun otomatis dari data dan bisa disesuaikan lewat Edit kalimat.'); }

  // 4. Tren mingguan (Senin–Minggu)
  { const k = kunciGen('mingguan'), W = d.mingguan || [];
    const judul = W.length > 1 ? `Per minggu: lead tertinggi minggu ${W.reduce((a, b) => b.lead > a.lead ? b : a).minggu} (${ang(Math.max(...W.map(x => x.lead)))} lead)` : 'Tren mingguan';
    tambah('mingguan', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Tren mingguan · Senin–Minggu')}<h2 data-k="${k()}" style="font-size:48px;margin-bottom:10px">${esc(judul)}</h2>
<div style="display:flex;gap:30px;flex:1;min-height:0">
<div class="rk-card" style="flex:1;padding:18px 24px;min-width:0">${legenda('Lead berkualitas', 'Lead')}${vGanda(W.map(x => ({ l: x.minggu, a: x.l2, b: x.lead })), { w: 800, h: 470, maksLabel: 10 })}</div>
<div style="flex:1.05;min-width:0"><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Minggu</th><th class="rk-r">Biaya</th><th class="rk-r">Lead</th><th class="rk-r">Berkual.</th><th class="rk-r">Visitor</th><th class="rk-r">Biaya/lead</th></tr>
${W.map(x => `<tr><td class="rk-b" style="${nw}">${esc(x.minggu)}</td><td class="rk-r" style="${nw}">${rp(x.biaya)}</td><td class="rk-r">${ang(x.lead)}</td><td class="rk-r">${ang(x.l2)}</td><td class="rk-r">${ang(x.visitor)}</td><td class="rk-r" style="${nw}">${x.lead ? rpK(x.biaya / x.lead) : '—'}</td></tr>`).join('')}
<tr class="rk-hl"><td class="rk-b">Total</td><td class="rk-r rk-b" style="${nw}">${rp(I.biaya)}</td><td class="rk-r rk-b">${ang(I.lead)}</td><td class="rk-r rk-b">${ang(I.l2)}</td><td class="rk-r rk-b">${ang(I.visitor)}</td><td class="rk-r rk-b" style="${nw}">${rpK(cpl(I))}</td></tr></table>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin-top:12px">Minggu dihitung Senin–Minggu; minggu yang terpotong awal/akhir periode diberi tanda *. Biaya dari Meta &amp; Google Ads, lead dari CRM menurut tanggal masuk.</p></div>
</div>${foot()}</section>`, 'Format mingguan sama dengan laporan tim Marcom, tetapi batas minggunya seragam Senin–Minggu dan angkanya langsung dari sumber, jadi bisa dijumlah per bulan.'); }

  // 5. Eksposur iklan vs organik
  { const k = kunciGen('eksposur'), E = d.eksposur || {};
    const totView = (E.iklan?.tayang || 0) + (E.organik?.views || 0), porsiIklan = bagi(E.iklan?.tayang || 0, totView);
    const judul = `${pct1(E.iklan?.tayang || 0, totView)} tayangan datang dari iklan, sementara organik ${ang(E.organik?.views)} views dari ${ang(E.organik?.posts)} postingan`;
    const kartu = (h, isi, kelas) => `<div class="rk-card ${kelas}" style="flex:1;padding:22px 26px;min-width:0"><h3 data-k="${k()}" style="margin-bottom:12px">${h}</h3><table class="rk-data rk-tight" style="font-size:22px">${isi.map(([l, v, b]) => `<tr><td>${l}</td><td class="rk-r rk-b">${v}</td><td class="rk-r" style="font-size:18px">${b || ''}</td></tr>`).join('')}</table></div>`;
    tambah('eksposur', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Eksposur · iklan vs organik')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">${esc(judul)}</h2>
<div style="height:44px;border-radius:12px;overflow:hidden;display:flex;margin-bottom:22px;font-size:20px;font-weight:700;color:#fff"><div style="width:${Math.max(4, porsiIklan * 100)}%;${nw};background:${C_INI};display:flex;align-items:center;padding-left:16px">Iklan ${pct1(E.iklan?.tayang || 0, totView)}</div><div style="flex:1;min-width:190px;background:${C_LALU};display:flex;align-items:center;justify-content:flex-end;padding-right:16px;${nw}">Organik ${pct1(E.organik?.views || 0, totView)}</div></div>
<div style="display:flex;gap:28px">
${kartu('Iklan (Meta + Google)', [['Tayangan Meta (FB+IG)', ang(E.iklan?.metaImpresi), ubah(E.iklan?.metaImpresi, E.lalu?.metaImpresi, 'naik')], ['Jangkauan Meta', ang(E.iklan?.metaReach), ubah(E.iklan?.metaReach, E.lalu?.metaReach, 'naik')], ['Tayangan Google', ang(E.iklan?.googleImpresi), ubah(E.iklan?.googleImpresi, E.lalu?.googleImpresi, 'naik')], ['Klik iklan', ang(E.iklan?.klik), ''], ['Interaksi iklan', ang(E.iklan?.interaksi), '']], 'rk-green')}
${kartu('Organik Instagram', [['Postingan', ang(E.organik?.posts), ''], ['Views postingan', ang(E.organik?.views), ubah(E.organik?.views, E.lalu?.orgViews, 'naik')], ['Jangkauan postingan', ang(E.organik?.reach), ubah(E.organik?.reach, E.lalu?.orgReach, 'naik')], ['Interaksi (suka, komentar, share, simpan)', ang(E.organik?.interaksi), ''], ['Pengikut', ang(E.followers?.akhir), E.followers?.awal != null ? `${E.followers.akhir >= E.followers.awal ? '+' : ''}${ang(E.followers.akhir - E.followers.awal)}` : '']], 'rk-gold')}
</div>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin-top:14px">Organik = postingan Instagram yang terbit di periode ini (insights per postingan); iklan = Meta Ads Manager &amp; Google Ads. Views akun Instagram per hari belum tersedia dari sambungan saat ini.</p>
${foot()}</section>`, 'Sebagian besar tayangan kita masih datang dari iklan. Angka organik dihitung dari postingan yang terbit di periode ini.'); }

  // 6. Funnel marketing
  { const k = kunciGen('funnel'), F = d.funnel || {};
    const tahap = [['Tayangan iklan', F.impresi], ['Klik', F.klik], ['Lead', F.lead], ['Lead berkualitas', F.l2], ['Visitor', F.visitor], ['Reserved / Booking', F.deal], ['Booking', F.booking]];
    const judul = `Dari ${ang(F.impresi)} tayangan: ${pct1(F.l2, F.lead)} lead berkualitas, ${pct1(F.visitor, F.lead)} lead datang ke lokasi`;
    tambah('funnel', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Funnel marketing · tayangan sampai Booking')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:26px">${esc(judul)}</h2>
<div style="display:flex;gap:10px;align-items:stretch">${tahap.map(([l, v], i) => `${i ? `<div style="display:flex;flex-direction:column;justify-content:center;align-items:center;width:66px;flex:none;font-size:18px;color:#6B776F;${nw}"><span style="font-size:30px;color:#C08A2B">›</span>${pct1(v, tahap[i - 1][1])}</div>` : ''}<div class="rk-card ${i >= 4 ? 'rk-gold' : i >= 2 ? 'rk-green' : ''}" style="flex:1;padding:20px 14px;text-align:center;min-width:0"><p class="rk-lbl" style="margin:0 0 6px;font-size:18px">${l}</p><p class="rk-num" style="font-size:46px;margin:0;${nw}">${ringkas(v)}</p><p style="font-size:17px;color:#6B776F;margin:6px 0 0">${v && I.biaya && i >= 1 ? rpK(I.biaya / v) + '/' + (i === 1 ? 'klik' : 'org') : '&nbsp;'}</p></div>`).join('')}</div>
<div class="rk-grid3" style="margin-top:28px">
<div class="rk-insight" style="padding:20px 26px"><p data-k="${k()}" style="font-size:22px;margin:0"><b>Klik → lead ${pct1(F.lead, F.klik)}</b> — seberapa kuat form / chat WA mengubah klik jadi kontak.</p></div>
<div class="rk-insight" style="padding:20px 26px"><p data-k="${k()}" style="font-size:22px;margin:0"><b>Lead → berkualitas ${pct1(F.l2, F.lead)}</b> — ketepatan targeting &amp; penyaring form.</p></div>
<div class="rk-insight" style="padding:20px 26px"><p data-k="${k()}" style="font-size:22px;margin:0"><b>Lead → visitor ${pct1(F.visitor, F.lead)}</b> — gabungan kualitas lead &amp; follow up sales.</p></div>
</div>${foot()}</section>`, 'Funnel ini menyambungkan angka iklan dengan hasilnya di CRM, sesuatu yang tidak terlihat di laporan manual yang berhenti di jumlah lead.'); }

  // 6b. Visitor dari lead marketing — tren per hari/minggu/bulan & per kanal (angka sama dengan Janjian & Visitor)
  if (d.visitor?.ini) slideVisitor({ V: d.visitor.ini, VL: d.visitor.lalu, dari: d.dari, sampai: d.sampai, hari: d.hari, perTeks: lab, pembTeks: 'periode sebelumnya',
    kolIni: 'Periode ini', kolLalu: 'Sebelumnya', mode: 'marketing', eyebrow: 'Marketing · Visitor', tambah, foot });

  // 7. Kanal
  { const k = kunciGen('kanal'), K = (d.kanal || []).filter(x => x.lead || x.biaya);
    const efisien = K.filter(x => x.biaya && x.visitor).sort((a, b) => a.biaya / a.visitor - b.biaya / b.visitor)[0];
    const judul = efisien ? `${singkatKanal(efisien.kanal)} paling efisien mendatangkan kunjungan: ${rpK(efisien.biaya / efisien.visitor)} per visitor` : 'Kinerja per kanal';
    tambah('kanal', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Kanal · lead, kualitas & kunjungan')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">${esc(judul)}</h2>
<div style="display:flex;gap:30px;flex:1;min-height:0">
<div style="flex:1.7;min-width:0"><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Kanal</th><th class="rk-r">Biaya</th><th class="rk-r">Lead</th><th class="rk-r">Berkual.</th><th class="rk-r">Visitor</th><th class="rk-r">R/B</th><th class="rk-r">Biaya/visitor</th></tr>
${K.map(x => `<tr${x === efisien ? ' class="rk-hl"' : ''}><td class="rk-b">${esc(singkatKanal(x.kanal))}</td><td class="rk-r" style="${nw}">${x.biaya ? rp(x.biaya) : '—'}</td><td class="rk-r">${ang(x.lead)}</td><td class="rk-r" style="${nw}">${ang(x.l2)} <span style="color:#6B776F;font-size:16px">${pct(x.l2, x.lead)}</span></td><td class="rk-r">${ang(x.visitor)}</td><td class="rk-r">${ang(x.deal)}</td><td class="rk-r" style="${nw}">${x.biaya && x.visitor ? rpK(x.biaya / x.visitor) : '—'}</td></tr>`).join('')}</table></div>
<div class="rk-card" style="flex:1;padding:18px 22px;min-width:0"><p class="rk-lbl" style="margin:0 0 6px">Lead → visitor per kanal</p>${vGanda(K.filter(x => x.lead >= 3).slice(0, 6).map(x => ({ l: singkatKanal(x.kanal), a: Math.round(bagi(x.visitor, x.lead) * 1000) / 10 })), { w: 620, h: 440, tunggal: true, fmt: v => v.toLocaleString('id-ID') + '%', maksLabel: 10 })}</div>
</div>${foot()}</section>`, 'Setiap kanal kita nilai dari biaya per visitor, bukan sekadar jumlah lead.'); }

  // 8. Campaign per tujuan
  { const k = kunciGen('campaign'), C = d.campaign || [];
    tambah('campaign', 'Campaign menurut tujuannya', `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Campaign · dinilai sesuai tujuannya')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">Setiap campaign dinilai sesuai tujuannya: lead, traffic, atau awareness</h2>
<table class="rk-data rk-tight" style="font-size:21px"><tr><th>Campaign</th><th>Tujuan</th><th class="rk-r">Biaya</th><th class="rk-r">Klik</th><th class="rk-r">Lead</th><th class="rk-r">Berkual.</th><th class="rk-r">Visitor</th><th class="rk-r">Ukuran utama</th></tr>
${C.map(x => { const j = jenisCampaign({ platform: x.platform, tujuan: x.tujuan, spend: x.biaya });
  const u = j === 'traffic' ? (x.klik ? rpK(x.biaya / x.klik) + '/klik' : '—') : j === 'awareness' ? (x.impresi ? rpK(x.biaya / x.impresi * 1000) + '/1rb tayang' : '—') : (x.biaya && x.lead ? rp(x.biaya / x.lead) + '/lead' : '—');
  return `<tr><td>${esc(x.nama.length > 34 ? x.nama.slice(0, 33) + '…' : x.nama)}</td><td>${pilPeran(j)}</td><td class="rk-r" style="white-space:nowrap">${x.biaya ? rp(x.biaya) : '—'}</td><td class="rk-r">${ang(x.klik)}</td><td class="rk-r">${ang(x.lead)}</td><td class="rk-r">${ang(x.l2)}</td><td class="rk-r">${ang(x.visitor)}</td><td class="rk-r" style="white-space:nowrap">${u}</td></tr>`; }).join('')}</table>
<p style="font-size:17px;color:#6B776F;margin-top:12px;line-height:1.4">${pilPeran('lead')} dinilai dari biaya per lead &amp; kualitas · ${pilPeran('traffic')} dari biaya per klik — lead-nya tidak langsung · ${pilPeran('awareness')} dari jangkauan &amp; biaya per 1.000 tayangan</p>
${foot()}</section>`, 'Campaign traffic dan awareness tidak dinilai dari jumlah lead.'); }

  // 9–11. Kreatif per campaign (gambar materi + view/suka/share + analisa)
  slideKreatif({ kreatif: d.kreatif, tambah, foot, maks: 3, label: 'Kreatif campaign' });

  // 12. Audiens Meta: yang mengklik vs yang menjadi lead
  if (d.audiens?.usia?.length) { const k = kunciGen('audiens'), A = d.audiens;
    const usia = (A.usia || []).map(x => ({ l: x.k, a: x.leadPct, b: x.klikPct }));
    const top = (arr, n = 5) => (arr || []).slice(0, n).map(x => `<tr><td>${esc(x.k)}</td><td class="rk-r rk-b">${pct1(x.klik, x.total || 1)}</td></tr>`).join('');
    const unggul = (A.usia || []).slice().sort((a, b) => (b.leadPct - b.klikPct) - (a.leadPct - a.klikPct))[0];
    const judul = unggul ? `Usia ${unggul.k} paling menghasilkan: ${unggul.leadPct}% hasil iklan dari hanya ${unggul.klikPct}% klik` : 'Audiens iklan Meta';
    tambah('audiens', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Audiens Meta · yang mengklik vs yang menghasilkan chat/form')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:14px">${esc(judul)}</h2>
<div style="display:flex;gap:30px;flex:1;min-height:0">
<div class="rk-card" style="flex:1.4;padding:18px 24px;min-width:0">${legenda('% hasil (chat/form)', '% klik iklan')}${vGanda(usia, { w: 980, h: 450, fmt: v => v + '%' })}</div>
<div style="flex:1;display:flex;flex-direction:column;gap:18px;min-width:0">
<div class="rk-card" style="padding:16px 22px"><p class="rk-lbl" style="margin:0 0 6px">Wilayah teratas (klik)</p><table class="rk-data rk-tight" style="font-size:20px">${top(A.wilayah)}</table></div>
<div class="rk-card" style="padding:16px 22px"><p class="rk-lbl" style="margin:0 0 6px">Penempatan teratas (klik)</p><table class="rk-data rk-tight" style="font-size:20px">${top(A.penempatan, 4)}</table></div>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin:0">Gender klik: ${esc((A.gender || []).map(x => `${x.k} ${pct1(x.klik, x.total || 1)}`).join(' · '))}</p>
</div></div>${foot()}</section>`, 'Batang emas adalah porsi klik iklan, hijau porsi hasil iklan (chat WhatsApp / form) menurut Meta. Kelompok yang hijaunya lebih tinggi menghasilkan kontak lebih efisien.'); }

  // 13. Google Ads Search (hanya bila project beriklan di Google)
  if (d.google?.biaya > 0) { const k = kunciGen('google'), G = d.google;
    const sh = G.share;
    const judul = sh ? `Iklan tampil di ${pct1(sh.impressionShare, 1)} pencarian yang memenuhi syarat; ${pct1(sh.top, 1)} di bagian atas halaman` : `Google Ads: ${ang(G.klik)} klik · ${rpK(bagi(G.biaya, G.klik))}/klik · ${ang(G.konversi)} konversi`;
    tambah('google', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Google Ads · pencarian, kata kunci & lokasi')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:16px">${esc(judul)}</h2>
<div style="display:flex;gap:28px;flex:1;min-height:0">
<div style="flex:1.45;min-width:0"><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Kata kunci</th><th class="rk-r">Tayang</th><th class="rk-r">Klik</th><th class="rk-r">CTR</th><th class="rk-r">Biaya</th><th class="rk-r">Konversi</th></tr>
${!G.adaRinci ? '<tr><td colspan="6" style="color:#6B776F;padding:18px 8px">Kata kunci, lokasi &amp; pangsa tayang muncul setelah script Google Ads versi 2 dipasang (scripts/google-ads-ke-crm.js).</td></tr>' : ''}${(G.kataKunci || []).slice(0, 9).map(x => `<tr><td>${esc(x.q)}</td><td class="rk-r">${ang(x.impresi)}</td><td class="rk-r">${ang(x.klik)}</td><td class="rk-r">${pct1(x.klik, x.impresi)}</td><td class="rk-r" style="${nw}">${rp(x.biaya)}</td><td class="rk-r rk-b">${ang(x.konversi)}</td></tr>`).join('')}</table></div>
<div style="flex:1;display:flex;flex-direction:column;gap:16px;min-width:0">
<div class="rk-card rk-green" style="padding:18px 22px"><p class="rk-lbl" style="margin:0 0 8px">Pangsa tayang pencarian</p>${sh ? `<table class="rk-data rk-tight" style="font-size:21px"><tr><td>Impression share</td><td class="rk-r rk-b">${pct1(sh.impressionShare, 1)}</td></tr><tr><td>Tampil di atas</td><td class="rk-r rk-b">${pct1(sh.top, 1)}</td></tr><tr><td>Paling atas</td><td class="rk-r rk-b">${pct1(sh.absTop, 1)}</td></tr><tr><td>Hilang karena budget</td><td class="rk-r rk-b">${pct1(sh.hilangBudget, 1)}</td></tr></table>` : '<p class="rk-small">Aktif setelah script Google Ads versi baru dipasang.</p>'}</div>
<div class="rk-card" style="padding:18px 22px"><p class="rk-lbl" style="margin:0 0 6px">Lokasi klik teratas</p><table class="rk-data rk-tight" style="font-size:20px">${(G.lokasi || []).slice(0, 5).map(x => `<tr><td>${esc(x.k)}</td><td class="rk-r rk-b">${ang(x.klik)}</td><td class="rk-r" style="${nw}">${rp(x.biaya)}</td></tr>`).join('')}</table></div>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin:0">Jaringan: ${esc((G.jaringan || []).map(x => `${x.k} ${rp(x.biaya)}`).join(' · '))}. Pembanding pesaing (Auction Insights) tidak tersedia lewat API — isi di slide Catatan Tim Marcom.</p>
</div></div>${foot()}</section>`, 'Kata kunci, lokasi, dan pangsa tayang diambil langsung dari Google Ads.'); }

  // 14. Website & SEO (GA4 & Search Console)
  if (d.web) { const k = kunciGen('web'), W = d.web;
    const judul = `Website: ${ang(W.sesi)} sesi dan ${ang(W.keyEvents)} klik WA/formulir, paling banyak dari ${esc((W.sumber || [])[0]?.k || '-')}`;
    tambah('web', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Website &amp; SEO · GA4 &amp; Search Console')}<h2 data-k="${k()}" style="font-size:46px;margin-bottom:16px">${judul}</h2>
<div class="rk-grid3" style="flex:1;min-height:0;align-items:start">
<div><p class="rk-lbl" style="margin:0 0 6px">Sumber kunjungan</p><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Sumber</th><th class="rk-r">Sesi</th><th class="rk-r">Klik WA</th></tr>${(W.sumber || []).slice(0, 7).map(x => `<tr><td>${esc(x.k)}</td><td class="rk-r">${ang(x.sesi)}</td><td class="rk-r rk-b">${ang(x.key)}</td></tr>`).join('')}</table></div>
<div><p class="rk-lbl" style="margin:0 0 6px">Halaman masuk</p><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Halaman</th><th class="rk-r">Sesi</th><th class="rk-r">Klik WA</th></tr>${(W.landing || []).slice(0, 7).map(x => `<tr><td>${esc(x.page)}</td><td class="rk-r">${ang(x.sesi)}</td><td class="rk-r rk-b">${ang(x.key)}</td></tr>`).join('')}</table></div>
<div><p class="rk-lbl" style="margin:0 0 6px">Pencarian organik Google</p><table class="rk-data rk-tight" style="font-size:20px"><tr><th>Kata kunci</th><th class="rk-r">Klik</th><th class="rk-r">Posisi</th></tr>${(W.seo?.query || []).slice(0, 7).map(x => `<tr><td>${esc(x.q)}</td><td class="rk-r">${ang(x.klik)}</td><td class="rk-r">${(x.posisi || 0).toLocaleString('id-ID', { maximumFractionDigits: 1 })}</td></tr>`).join('')}</table>
<p class="rk-small" style="color:#6B776F;margin-top:8px">Total organik: ${ang(W.seo?.total?.klik)} klik dari ${ang(W.seo?.total?.impresi)} tayangan.</p></div>
</div>${foot()}</section>`, 'Klik WA/formulir adalah key event di GA4.'); }

  // 14b. Halaman SEO baru (Type A/B/C, Lokasi, Bio Premier Corner — tayang 26 Des 2026)
  if (d.web?.halamanBaru?.length) { const k = kunciGen('seobaru'), H = d.web.halamanBaru;
    const T = H.reduce((a, x) => ({ tayang: a.tayang + x.tayang, klik: a.klik + x.klik, sesi: a.sesi + x.sesi, kev: a.kev + x.kev, tampil: a.tampil + (x.tayang > 0 ? 1 : 0) }), { tayang: 0, klik: 0, sesi: 0, kev: 0, tampil: 0 });
    const judul = T.tayang ? `Halaman SEO baru: ${ang(T.klik)} klik dari ${ang(T.tayang)} tayangan Google, ${T.tampil} dari ${H.length} halaman sudah muncul di pencarian`
      : `${H.length} halaman SEO baru sudah tayang dan masuk antrean indexing Google`;
    const pos = v => v ? v.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '—';
    tambah('seobaru', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Website &amp; SEO · halaman baru tayang 26 Des 2026')}<h2 data-k="${k()}" style="font-size:44px;margin-bottom:18px">${esc(judul)}</h2>
<table class="rk-data" style="font-size:21px"><tr><th>Halaman</th><th class="rk-r">Tayangan Google</th><th class="rk-r">Klik</th><th class="rk-r">Posisi rata-rata</th><th class="rk-r">Klik 7 hari terakhir</th><th class="rk-r">Sesi organik</th><th class="rk-r">Klik WA/form</th></tr>
${H.map(x => `<tr><td><b>${esc(x.label)}</b><br><span style="font-size:15px;color:#6B776F">${esc(x.path)}</span></td><td class="rk-r">${ang(x.tayang)}</td><td class="rk-r rk-b">${ang(x.klik)}</td><td class="rk-r">${pos(x.posisi)}</td><td class="rk-r">${ang(x.klik7)}</td><td class="rk-r">${ang(x.sesi)}</td><td class="rk-r rk-b">${ang(x.kev)}</td></tr>`).join('')}
<tr><td><b>Total</b></td><td class="rk-r rk-b">${ang(T.tayang)}</td><td class="rk-r rk-b">${ang(T.klik)}</td><td class="rk-r"></td><td class="rk-r rk-b">${ang(H.reduce((a, x) => a + x.klik7, 0))}</td><td class="rk-r rk-b">${ang(T.sesi)}</td><td class="rk-r rk-b">${ang(T.kev)}</td></tr></table>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin-top:14px">${T.tayang ? 'Posisi makin kecil makin baik (posisi 1–10 = halaman pertama Google). Pantau halaman yang tayangannya naik tapi kliknya rendah: judul dan deskripsinya perlu dibuat lebih menarik.' : 'Indexing kelima halaman sudah diminta di Search Console pada 26 Des 2026. Data Search Console masuk ±2 hari setelah Google mulai menayangkan halaman, jadi angka akan terisi otomatis di report berikutnya.'}</p>
${foot()}</section>`, 'Sumber: Search Console per halaman (tayangan, klik, posisi) dan GA4 halaman masuk dari pencarian organik.'); }

  // 15. Konten organik
  if (d.konten?.top?.length) { const k = kunciGen('konten'), K = d.konten;
    const terbaik = (K.top || [])[0];
    const judul = terbaik ? `Konten terbaik: ${terbaik.format}${(terbaik.hook || '').trim() ? ` "${terbaik.hook.trim().slice(0, 40)}"` : ''}, menjangkau ${ang(terbaik.reach)} akun` : 'Konten organik';
    tambah('konten', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Konten organik · postingan terbit di periode ini')}<h2 data-k="${k()}" style="font-size:44px;margin-bottom:16px">${esc(judul)}</h2>
<div style="display:flex;gap:28px;flex:1;min-height:0">
<div style="flex:1.75;min-width:0"><table class="rk-data rk-tight" style="font-size:19px;table-layout:fixed;width:100%"><colgroup><col style="width:92px"><col><col style="width:118px"><col style="width:100px"><col style="width:76px"><col style="width:80px"><col style="width:92px"><col style="width:96px"></colgroup><tr><th style="font-size:14px;letter-spacing:.03em">Tgl</th><th style="font-size:14px;letter-spacing:.03em">Konten</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Jangkau</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Views</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Suka</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Share</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Simpan</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Tonton</th></tr>
${(K.top || []).slice(0, 8).map(x => `<tr><td style="white-space:nowrap">${tgs(x.tgl)}</td><td style="${nw};overflow:hidden;text-overflow:ellipsis"><b>${esc(x.format)}</b> · ${esc(x.hook || '')}</td><td class="rk-r rk-b">${ang(x.reach)}</td><td class="rk-r">${ang(x.views)}</td><td class="rk-r">${ang(x.like)}</td><td class="rk-r">${ang(x.share)}</td><td class="rk-r">${ang(x.save)}</td><td class="rk-r" style="${nw}">${x.avgWatch ? x.avgWatch.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' dtk' : '—'}</td></tr>`).join('')}</table></div>
<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:16px">
<div class="rk-card" style="padding:16px 20px"><p class="rk-lbl" style="margin:0 0 6px">Per format</p><table class="rk-data rk-tight" style="font-size:19px"><tr><th style="font-size:14px;letter-spacing:.03em">Format</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Post</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Rata² jangkau</th><th style="font-size:14px;letter-spacing:.03em" class="rk-r">Interaksi</th></tr>${(K.perFormat || []).map(x => `<tr><td>${esc(x.format)}</td><td class="rk-r">${x.n}</td><td class="rk-r rk-b">${ang(bagi(x.reach, x.n))}</td><td class="rk-r">${pct1(x.interaksi, x.reach)}</td></tr>`).join('')}</table></div>
<div class="rk-card" style="padding:16px 22px"><p class="rk-lbl" style="margin:0 0 6px">Platform lain (input tim)</p><table class="rk-data rk-tight" style="font-size:20px">${(K.perPlatform || []).filter(x => !/instagram/i.test(x.platform)).map(x => `<tr><td>${esc(x.platform)}</td><td class="rk-r">${x.n} post</td><td class="rk-r rk-b">${ang(x.reach)}</td></tr>`).join('') || '<tr><td style="color:#6B776F">Belum ada input TikTok / YouTube / Threads</td></tr>'}</table></div>
</div></div>${foot()}</section>`, 'Instagram ditarik otomatis; TikTok, YouTube, dan Threads dari input konten tim Marcom di menu Analisa Marcom.'); }

  // 16. Kualitas lead & serah terima
  { const k = kunciGen('kualitas'), Q = d.kualitas || {};
    const judul = `${pct1(Q.dioper, Q.lead)} lead dioper ke sales dan ${pct1(Q.respon?.tepat, Q.respon?.selesai)} direspon dalam 10 menit; alasan drop terbanyak: ${esc(((Q.drop || [])[0] || ['-'])[0].toLowerCase())}`;
    tambah('kualitas', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Kualitas lead &amp; serah terima ke sales')}<h2 data-k="${k()}" style="font-size:44px;margin-bottom:16px">${judul}</h2>
<div class="rk-grid3" style="flex:1;min-height:0;align-items:start">
<div class="rk-card" style="padding:18px 22px"><p class="rk-lbl" style="margin:0 0 6px">Status lead marketing saat ini</p>${vGanda((Q.status || []).map(x => ({ l: x.k, a: x.n })), { w: 520, h: 400, tunggal: true, maksLabel: 9 })}</div>
<div class="rk-card rk-gold" style="padding:18px 22px"><p class="rk-lbl" style="margin:0 0 6px">Serah terima</p><table class="rk-data rk-tight" style="font-size:21px"><tr><td>Lead marketing</td><td class="rk-r rk-b">${ang(Q.lead)}</td></tr><tr><td>Dioper ke sales</td><td class="rk-r rk-b">${ang(Q.dioper)}</td></tr><tr><td>Di-follow up sales</td><td class="rk-r rk-b">${ang(Q.difu)}</td></tr><tr><td>Respon ≤ 10 menit</td><td class="rk-r rk-b">${pct1(Q.respon?.tepat, Q.respon?.selesai)}</td></tr><tr><td>Lead berkualitas</td><td class="rk-r rk-b">${ang(Q.l2)}</td></tr><tr><td>Datang ke lokasi</td><td class="rk-r rk-b">${ang(Q.visitor)}</td></tr></table></div>
<div class="rk-card rk-red" style="padding:18px 22px"><p class="rk-lbl" style="margin:0 0 6px">Alasan drop teratas</p><table class="rk-data rk-tight" style="font-size:21px">${(Q.drop || []).slice(0, 6).map(([a, n]) => `<tr><td>${esc(a)}</td><td class="rk-r rk-b">${n}</td></tr>`).join('')}</table></div>
</div>${foot()}</section>`, 'Lead marketing baru benar-benar bernilai kalau cepat dioper, direspon, dan akhirnya datang ke lokasi.'); }

  // 16b. Target bulan depan — KPI marketing untuk mengejar target penjualan tahunan
  if (d.targetBulan) { const k = kunciGen('target-bulan'), TB = d.targetBulan, N = TB.kini;
    const bl = v => { const n = Number(v) || 0; return n > 0 && n < 10 && Math.round(n) !== n ? n.toLocaleString('id-ID', { maximumFractionDigits: 1 }) : ang(Math.round(n)); };
    const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const nb = `${BLN[Number(TB.bulan.slice(5, 7)) - 1]} ${TB.bulan.slice(0, 4)}`;
    const naik = (t, a) => !a ? '<span style="color:#6B776F">—</span>' : t <= a ? '<span class="rk-up">sudah tercapai</span>' : `<span class="rk-down">+${Math.round((t - a) / a * 100)}%</span>`;
    const cpvT = TB.visitor ? TB.biaya / TB.visitor : 0, cpvN = N.visitor ? N.biaya / N.visitor : 0;
    const baris = [['Lead marketing', TB.lead, N.lead, bl], ['Lead berkualitas', TB.l2, N.l2, bl], ['Visitor dari marketing', TB.visitor, N.visitor, bl], ['Budget iklan', TB.biaya, N.biaya, rp]];
    const judul = `Target ${nb}: ${ang(TB.lead)} lead marketing, ${ang(TB.l2)} berkualitas, dan ${ang(TB.visitor)} visitor, dengan budget ±${rp(TB.biaya)}`;
    const dasar = `Turunan target ${TB.tahun}: ${ang(TB.targetUnit)} unit Booking bersih ${TB.sumberTarget === 'default' ? '(usulan default)' : '(sesuai target Rakor)'}, dihitung mundur dengan konversi nyata ${TB.tahunDasar}.`
      + (TB.kejar ? ` Realisasi Jan–${BLN[TB.kejar.bulanLewat - 1].slice(0, 3)}: ${ang(TB.kejar.realisasi.lead)} lead & ${ang(TB.kejar.realisasi.visitor)} visitor dari target setahun ${ang(TB.kejar.tahunan.lead)} lead & ${ang(TB.kejar.tahunan.visitor)} visitor — kekurangannya dibagi ke ${TB.kejar.sisa} bulan tersisa.`
        : TB.mulaiRencana ? ` Target ${TB.tahun} mulai berlaku Januari — rencana setahun dibagi rata per bulan.` : ' Rencana setahun dibagi rata per bulan.');
    const kpi = TB.kpiVisit ? `KPI lead → kunjungan ${Math.round(TB.kpiVisit * 100)}%` : '';
    tambah('target-bulan', judul, `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, `Target bulan depan · mengejar target ${TB.tahun}`)}<h2 data-k="${k()}" style="font-size:44px;margin-bottom:18px">${esc(judul)}</h2>
<div style="display:flex;gap:28px;align-items:stretch">
<div class="rk-card rk-gold" style="flex:1.15;min-width:0;padding:20px 26px"><p class="rk-lbl" style="margin:0 0 8px">KPI marketing ${esc(nb)}</p>
<table class="rk-data rk-tight" style="font-size:22px"><tr><th>KPI</th><th class="rk-r">Target</th><th class="rk-r">${N.setara ? 'Periode ini ≈/bln' : 'Periode ini'}</th><th class="rk-r">Perlu naik</th></tr>
${baris.map(([l, t, a, f]) => `<tr><td>${l}</td><td class="rk-r rk-b">${f(t)}</td><td class="rk-r">${f(a)}</td><td class="rk-r" style="${nw}">${l === 'Budget iklan' ? (t > a * 1.05 ? `<span style="color:#43524B;font-weight:600">+${rp(t - a)}</span>` : '<span style="color:#6B776F">cukup</span>') : naik(t, a)}</td></tr>`).join('')}
<tr><td>Biaya per visitor (maks.)</td><td class="rk-r rk-b">${cpvT ? rpK(cpvT) : '—'}</td><td class="rk-r">${cpvN ? rpK(cpvN) : '—'}</td><td class="rk-r">${cpvT && cpvN ? (cpvN <= cpvT ? '<span class="rk-up">aman</span>' : '<span class="rk-down">terlalu mahal</span>') : ''}</td></tr></table>
<p class="rk-small" style="color:#6B776F;margin:10px 0 0">Kebutuhan seluruh project ${esc(nb)}: ${ang(TB.project.lead)} lead · ${ang(TB.project.visitor)} visitor · ${ang(TB.project.deal)} Reserved/Booking · ${ang(TB.project.booking)} Booking bersih${kpi ? ' · ' + kpi : ''}.</p></div>
<div class="rk-card" style="flex:1;min-width:0;padding:20px 26px"><p class="rk-lbl" style="margin:0 0 8px">Pembagian per kanal</p>
<table class="rk-data rk-tight" style="font-size:19px"><tr><th>Kanal</th><th class="rk-r">Lead</th><th class="rk-r" title="Realisasi lead periode ini, disetarakan per bulan">Kini</th><th class="rk-r">Visitor</th><th class="rk-r">Budget</th></tr>
${(TB.kanal || []).map(x => { const kn = x.kini?.lead || 0, ok = kn >= x.lead * 0.95;
  return `<tr><td style="${nw}">${esc(singkatKanal(x.kanal))}</td><td class="rk-r rk-b">${bl(x.lead)}</td><td class="rk-r" style="color:${!x.lead ? '#6B776F' : ok ? '#1E6B47' : '#A9472F'}">${bl(kn)}</td><td class="rk-r">${bl(x.visitor)}</td><td class="rk-r">${x.biaya ? rp(x.biaya) : '—'}</td></tr>`; }).join('') || '<tr><td colspan="5" style="color:#6B776F">Belum ada data kanal tahun dasar.</td></tr>'}</table>
${TB.mix ? `<p class="rk-small" style="color:#6B776F;margin:6px 0 0">Pembagian kanal diatur di Rakor · 📊 Mix kanal${TB.butuhMkt && TB.lead < TB.butuhMkt * 0.95 ? ` · kebutuhan ±${ang(TB.butuhMkt)} lead marketing/bln` : ''}. Kolom Kini = realisasi periode ini ≈/bln.</p>` : '<p class="rk-small" style="color:#6B776F;margin:6px 0 0">Kolom Kini = realisasi lead periode ini, disetarakan per bulan.</p>'}
<p class="rk-lbl" style="margin:16px 0 6px">Fokus Marcom</p><ul class="rk-clean" style="font-size:18px;line-height:1.35">${(TB.aksi.length ? TB.aksi : ['Jaga lead → kunjungan sesuai KPI.']).slice(0, 2).map((x, i) => `<li data-k="target-bulan-aksi.${i + 1}" style="margin-bottom:6px">${esc(x)}</li>`).join('')}</ul></div>
</div>
<div class="rk-insight" style="margin-top:20px;padding:16px 26px"><p data-k="${k()}" style="font-size:19px;line-height:1.45;margin:0">${esc(dasar)}</p></div>
${foot()}</section>`, `Target bulan depan dihitung dari target penjualan ${TB.tahun} (sama dengan Presentasi Rakor). Kolom "periode ini" = realisasi periode laporan${N.setara ? ' disetarakan ke satu bulan' : ''}.`); }

  // 17. Rekomendasi
  { const k = kunciGen('rekomendasi'), R = d.rekomendasi || { pertahankan: [], perbaiki: [], rencana: [] };
    const kol = (id, h, kelas, isi) => `<div class="rk-card ${kelas} rk-rise" style="padding:24px 26px;min-width:0"><h3 data-k="${k()}">${h}</h3><ul class="rk-clean" style="font-size:21px;line-height:1.38">${(isi.length ? isi : ['—']).slice(0, 5).map((x, i) => `<li data-k="${id}.${i + 1}" style="margin-bottom:12px">${esc(x)}</li>`).join('')}</ul></div>`;
    tambah('rekomendasi', 'Rekomendasi & rencana periode berikutnya', `<section class="rk-foot-on" style="padding-top:96px">
${eyebrow(k, 'Rekomendasi')}<h2 data-k="${k()}" style="font-size:48px;margin-bottom:18px">Rekomendasi &amp; rencana periode berikutnya</h2>
<div class="rk-grid3" style="flex:1;min-height:0;align-items:stretch">${kol('rekomendasi-a', 'Pertahankan', 'rk-green', R.pertahankan)}${kol('rekomendasi-b', 'Perbaiki', 'rk-red', R.perbaiki)}${kol('rekomendasi-c', 'Rencana periode berikutnya', 'rk-gold', R.rencana)}</div>
${foot()}</section>`, 'Rekomendasi tersusun dari data periode ini dan bisa diedit.'); }

  // 18. Catatan tim Marcom (yang tidak tersedia lewat sambungan data)
  { const k = kunciGen('catatan-tim');
    const isi = d.catatanTim?.length ? d.catatanTim : [
      'Pesaing di pencarian Google (Auction Insights): … (mis. sinarmasland.com … %)',
      'TikTok / Threads / YouTube organik: …',
      'Kondisi saldo & keputusan budget iklan: …',
      'Materi baru yang tayang & rencana materi minggu depan: …',
    ];
    tambah('catatan-tim', 'Catatan tim Marcom', `<section class="rk-cream rk-foot-on" style="padding-top:100px">
${eyebrow(k, 'Catatan tim Marcom · di luar data otomatis')}<h2 data-k="${k()}">Catatan tim Marcom</h2>
<div class="rk-card" style="padding:28px 34px"><ul class="rk-clean" style="font-size:25px;line-height:1.5">${isi.map((x, i) => `<li data-k="catatan-tim-isi.${i + 1}" style="margin-bottom:16px">${esc(x)}</li>`).join('')}</ul></div>
<p data-k="${k()}" class="rk-small" style="color:#6B776F;margin-top:14px">Isi lewat Edit kalimat — untuk hal yang tidak tersedia dari sambungan data: pesaing Google, TikTok/Threads, kondisi saldo, keputusan budget.</p>
${foot()}</section>`, 'Slide ini diisi tim Marcom untuk konteks yang tidak tercatat di data.'); }

  // Penutup
  { const k = kunciGen('penutup');
    tambah('penutup', 'Terima kasih', `<section class="rk-dark" style="justify-content:center;align-items:center;text-align:center">
<p data-k="${k()}" class="rk-eyebrow" style="text-align:center">Report Marketing · ${esc(P)}</p>
<h1 data-k="${k()}" style="font-size:120px">Terima kasih</h1>
<p data-k="${k()}" style="font-size:28px;color:#C3D3CB">${esc(lab)}</p></section>`, 'Terima kasih.'); }
  return slides;
}
