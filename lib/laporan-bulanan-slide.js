// ===== Slide Report Sales (dulu Laporan Bulanan) — per project, per bulan atau periode bebas =====
// Gaya & mesin sama dengan Presentasi Rakor (kelas .rk, 1920×1080, font Inter + Cormorant Garamond, gambar /rakor/img).
// data-k = kalimat yang bisa diedit di menu (h1/h2/h3/p/li) · angka, tabel & grafik selalu otomatis dari CRM.
// Kunci data-k berbentuk "<id slide>.<n>" (kalimat tetap) atau "<id slide>-<daftar>.<n>" (poin daftar yang jumlahnya mengikuti data).
// Hanya diimpor server (/api/laporan-bulanan).

const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nb = b => `${BLN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;
const nbs = b => BLS[Number(b.slice(5, 7)) - 1];
const tg = t => t ? `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}` : '—';
const tgp = t => t ? `${Number(t.slice(8, 10))} ${BLN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}` : '—';
const ang = n => Number(n || 0).toLocaleString('id-ID');
import { jenisCampaign, PERAN } from './campaign-kreatif';
import { profilLead } from './profil-lead';
import { htmlFunnel, htmlRasio, htmlBulanan, htmlKanal, judulTarget, catatanTarget, fmtTL as fmtTL0, teksLantai } from './target-lead';
const fmtTL = { ...fmtTL0, teksLantai };
import { labelPeriode } from './periode-laporan';
const rpK = n => { const v = Number(n) || 0; return v && v < 10000 ? 'Rp' + Math.round(v).toLocaleString('id-ID') : rp(v); };
const pct1 = (a, b) => b ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—';
// warna label tujuan campaign
const WARNA_PERAN = { lead: ['#1E6B47', '#fff'], traffic: ['#2F5D8A', '#fff'], awareness: ['#7A4E9C', '#fff'], interaksi: ['#C08A2B', '#fff'], offline: ['#6B776F', '#fff'], organik: ['#DDD5C2', '#0E2620'] };
const pilPeran = (j, besar) => { const [bg, fg] = WARNA_PERAN[j] || WARNA_PERAN.organik; return `<span style="display:inline-block;background:${bg};color:${fg};border-radius:999px;padding:${besar ? '6px 18px' : '2px 12px'};font-size:${besar ? 20 : 17}px;font-weight:700;letter-spacing:.02em;white-space:nowrap">${(PERAN[j] || PERAN.organik).label.toUpperCase()}</span>`; };
const rp = n => { const v = Number(n) || 0; return !v ? 'Rp0' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v / 1e3).toLocaleString('id-ID') + ' rb'; };
const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
const rapor = p => p == null ? '—' : p >= 90 ? 'Sangat baik' : p >= 80 ? 'Baik' : p >= 60 ? 'Cukup' : 'Perlu perbaikan';
const C_INI = '#1E6B47', C_LALU = '#C08A2B', C_EMAS = '#C08A2B', C_MERAH = '#A9472F'; // warna solid: hijau tua = bulan ini, emas = pembanding

// ---------- komponen ----------
function delta(a, b, { uang = false, label = '' } = {}) {
  if (!b && !a) return `<span style="color:#6B776F">sama dengan ${label}</span>`;
  if (a === b) return `<span style="color:#6B776F">= ${label} (${uang ? rp(b) : ang(b)})</span>`;
  const naik = a > b, p = b ? Math.abs(Math.round((a - b) / b * 100)) + '%' : 'baru';
  return `<span class="${naik ? 'rk-up' : 'rk-down'}">${naik ? '▲' : '▼'} ${p}</span> <span style="color:#6B776F">vs ${uang ? rp(b) : ang(b)} ${label}</span>`;
}
function legenda(ini, lalu) {
  return `<div style="display:flex;gap:28px;font-size:22px;color:#43524B;align-items:center"><span style="display:flex;gap:10px;align-items:center"><i style="display:inline-block;width:22px;height:22px;border-radius:5px;background:${C_LALU}"></i>${esc(lalu)}</span><span style="display:flex;gap:10px;align-items:center"><i style="display:inline-block;width:22px;height:22px;border-radius:5px;background:${C_INI}"></i>${esc(ini)}</span></div>`;
}
// Label sumbu dipecah maks. 2 baris supaya tetap tegak & terbaca
function labelSvg(x, y, teks, { size = 22, maks = 14 } = {}) {
  const kata = String(teks).split(' '); const baris = [''];
  kata.forEach(w => { const k = baris.length - 1; if ((baris[k] + ' ' + w).trim().length > maks && baris[k] && baris.length < 2) baris.push(w); else baris[k] = (baris[k] + ' ' + w).trim(); });
  return `<text x="${x.toFixed(1)}" y="${y}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="600" fill="#26372F">${baris.map((t, i) => `<tspan x="${x.toFixed(1)}" dy="${i ? size + 4 : 0}">${esc(t)}</tspan>`).join('')}</text>`;
}
// Grafik batang vertikal: [{ l, a (bulan ini), b (pembanding) }] · tunggal = hanya satu batang per kategori
function vGanda(items, { w = 1000, h = 420, fmt = ang, tunggal = false, maksLabel = 14, gap = 8, lebar = 84 } = {}) {
  const n = Math.max(1, items.length), top = 46, base = h - 70, mx = Math.max(1, ...items.flatMap(x => tunggal ? [x.a] : [x.a, x.b])), slot = w / n;
  const bw = Math.min(tunggal ? 120 : lebar, slot * (tunggal ? 0.55 : 0.34));
  let o = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><line x1="0" y1="${base}" x2="${w}" y2="${base}" stroke="#8C8470" stroke-width="2"/>`;
  items.forEach((it, i) => {
    const pas = tunggal ? [[it.a, C_INI, '#0E2620']] : [[it.b, C_LALU, '#7A5512'], [it.a, C_INI, '#0E2620']];
    const x0 = i * slot + slot / 2 - (pas.length * bw + (pas.length - 1) * gap) / 2;
    pas.forEach(([v, c, tc], j) => {
      const x = x0 + j * (bw + gap), bh = (base - top) * (Number(v) || 0) / mx, y = base - bh;
      if (v > 0) o += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${c}"/>`;
      o += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${tunggal || j ? 24 : 21}" font-weight="700" fill="${tc}">${esc(fmt(v))}</text>`;
    });
    o += labelSvg(i * slot + slot / 2, base + 34, it.l, { size: slot < 130 ? 19 : 22, maks: slot < 130 ? 11 : maksLabel });
  });
  return o + '</svg>';
}
const bar = (v, t, warna = C_INI) => `<div style="height:14px;background:#EDE6D6;border-radius:99px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${Math.min(100, t ? v / t * 100 : 0)}%;background:${warna};border-radius:99px"></div></div>`;
const kunciGen = id => { let n = 0; return () => `${id}.${++n}`; };
export { esc, ang, rp, rpK, pct, pct1, tg, tgp, nb, delta, legenda, vGanda, bar, kunciGen, pilPeran, C_INI, C_LALU, C_MERAH, BLN, BLS, kelompokTgl };

// ---------- susun slide ----------
// Slide kreatif per campaign — dipakai Laporan Bulanan & Laporan Marketing
// ===== Slide Visitor (Report Sales & Report Marketing) — angka sama dengan menu Janjian & Visitor › Rekap visitor =====
// Tren batang tegak per hari / minggu / bulan (mengikuti panjang periode). Mode 'marketing': batang krem = semua visitor, hijau = dari lead marketing.
const geserT = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
function kelompokTgl(perTgl, dari, sampai, hari) {
  const satuan = hari <= 35 ? 'hari' : hari <= 190 ? 'minggu' : 'bulan';
  const kunci = t => satuan === 'hari' ? t : satuan === 'bulan' ? t.slice(0, 7) : geserT(t, -((new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const out = [], idx = {};
  for (let t = dari; t <= sampai; t = geserT(t, 1)) { const k = kunci(t); if (idx[k] == null) { idx[k] = out.length; out.push({ k, n: 0, mkt: 0 }); } }
  Object.entries(perTgl || {}).forEach(([t, x]) => { const i = idx[kunci(t)]; if (i != null) { out[i].n += x.n; out[i].mkt += x.mkt; } });
  const lab = k => satuan === 'hari' ? String(Number(k.slice(8, 10))) : satuan === 'bulan' ? BLS[Number(k.slice(5, 7)) - 1] : `${Number(k.slice(8, 10))}/${Number(k.slice(5, 7))}`;
  return { satuan, data: out.map(x => ({ ...x, l: lab(x.k), akhirPekan: satuan === 'hari' && [0, 6].includes(new Date(x.k + 'T00:00:00Z').getUTCDay()) })) };
}
function svgTren(data, { w = 1000, h = 400, marketing = false } = {}) {
  const n = Math.max(1, data.length), top = 40, base = h - 44, slot = w / n, bw = Math.max(6, Math.min(70, slot * 0.62));
  const mx = Math.max(1, ...data.map(x => x.n)), lbl = slot >= 22, tiap = slot < 22 ? Math.ceil(22 / slot) : 1;
  let o = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><line x1="0" y1="${base}" x2="${w}" y2="${base}" stroke="#8C8470" stroke-width="2"/>`;
  data.forEach((x, i) => {
    const cx = i * slot + slot / 2, hT = (base - top) * x.n / mx, hM = (base - top) * x.mkt / mx;
    if (marketing) {
      if (x.n) o += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - hT).toFixed(1)}" width="${bw.toFixed(1)}" height="${hT.toFixed(1)}" rx="4" fill="#DDD5C2"/>`;
      if (x.mkt) o += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - hM).toFixed(1)}" width="${bw.toFixed(1)}" height="${hM.toFixed(1)}" rx="4" fill="${C_INI}"/>`;
    } else if (x.n) o += `<rect x="${(cx - bw / 2).toFixed(1)}" y="${(base - hT).toFixed(1)}" width="${bw.toFixed(1)}" height="${hT.toFixed(1)}" rx="4" fill="${x.akhirPekan ? C_EMAS : C_INI}"/>`;
    const fs = slot < 40 ? 16 : 21;
    if (x.n && lbl) o += `<text x="${cx.toFixed(1)}" y="${(base - hT - 8).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#0E2620">${x.n}</text>`;
    // marketing: angka visitor dari marketing di dalam batang hijau (putih)
    if (marketing && x.mkt && lbl && hM >= fs + 8) o += `<text x="${cx.toFixed(1)}" y="${(base - hM + fs + 4).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${fs}" font-weight="700" fill="#FFFFFF">${x.mkt}</text>`;
    if (i % tiap === 0) o += `<text x="${cx.toFixed(1)}" y="${base + 30}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="${slot < 40 ? 16 : 20}" font-weight="600" fill="#26372F">${esc(x.l)}</text>`;
  });
  return o + '</svg>';
}
// perTeks: periode untuk judul · pembTeks: pembanding untuk kalimat · kolIni/kolLalu: judul kolom tabel (pendek)
export function slideVisitor({ V, VL, dari, sampai, hari, perTeks, pembTeks, kolIni, kolLalu, mode = 'sales', tambah, foot, eyebrow = 'Penjualan · Visitor' }) {
  if (!V) return;
  const k = kunciGen('visitor'), mk = mode === 'marketing', L = VL || {};
  const T = kelompokTgl(V.perTgl, dari, sampai, hari || 1);
  const utama = mk ? V.mkt : V.total, utamaL = mk ? (L.mkt || 0) : (L.total || 0);
  const rata = (utama / Math.max(1, hari || 1)).toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const judul = mk ? `${ang(V.mkt)} visitor datang dari lead marketing, atau ${pct(V.mkt, V.total)} dari ${ang(V.total)} visitor ${perTeks}`
    : `${ang(V.total)} visitor ${perTeks} · ${ang(V.unik)} orang berbeda`;
  const peta = arr => Object.fromEntries(arr || []);
  const baris = (arr, arrL, maks) => { const pL = peta(arrL), top = (arr || []).slice(0, maks), sisa = (arr || []).slice(maks).reduce((a, [, n]) => a + n, 0);
    return top.map(([nm, n]) => [nm, n, pL[nm] || 0]).concat(sisa ? [['Lainnya', sisa, null]] : []); };
  const tabel = (judulKol, rows, total, totalL) => `<table class="rk-data rk-tight" style="font-size:21px"><tr><th>${judulKol}</th><th class="rk-r">${esc(kolIni)}</th><th class="rk-r">${esc(kolLalu)}</th></tr>
${rows.map(([nm, n, l]) => `<tr><td style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:330px">${esc(nm)}</td><td class="rk-r rk-b">${ang(n)}</td><td class="rk-r">${l == null ? '' : ang(l)}</td></tr>`).join('')}
<tr style="background:#F1ECDF"><td class="rk-b">Total</td><td class="rk-r rk-b">${ang(total)}</td><td class="rk-r rk-b">${ang(totalL)}</td></tr></table>`;
  const asal = [['Janji temu', V.janji, L.janji], ['Walk in (lead baru)', V.walkin, L.walkin], ['Datang tanpa janji', V.tanpa, L.tanpa], ['Saat Reserved/Booking', V.trx, L.trx]].map(([a, b, c]) => [a, b, c || 0]);
  const kanan = mk
    ? `<p class="rk-lbl" style="margin:0 0 6px">Per kanal marketing</p>${tabel('Kanal', baris(V.perKanalMkt, L.perKanalMkt, 5), V.mkt, L.mkt || 0)}
${(V.perCampaign || []).length ? `<p class="rk-small" style="margin:12px 0 0;color:#43524B">Campaign teratas: ${V.perCampaign.slice(0, 3).map(([c, n]) => `${esc(c)} <b>${n}</b>`).join(' · ')}</p>` : ''}`
    : `<p class="rk-lbl" style="margin:0 0 6px">Visitor per sales</p>${tabel('Sales', baris(V.perSales, L.perSales, 7), V.total, L.total || 0)}`;
  const sumberTop = (V.perSumber || []).slice(0, 3).map(([s0, n]) => `${s0} ${n}`).join(' · ');
  const insight = mk
    ? `Visitor dari lead marketing: ${ang(V.mkt)} kunjungan (${ang(V.unikMkt)} orang berbeda), rata-rata ${rata}/hari. Sisanya ${ang(V.total - V.mkt)} visitor dari sumber non-marketing (referensi sales, agent, walk in bukan dari iklan/promosi).`
    : `Pembanding ${pembTeks}: janji temu ${ang(L.janji || 0)} · walk in ${ang(L.walkin || 0)} · tanpa janji ${ang(L.tanpa || 0)} · Resv/Book ${ang(L.trx || 0)}. Rata-rata ${rata} visitor/hari · ${ang(V.agent)} kunjungan agent · ${ang(V.mkt)} dari lead marketing (${pct(V.mkt, V.total)})${sumberTop ? ' · sumber terbanyak: ' + sumberTop : ''}.`;
  tambah('visitor', judul, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">${esc(eyebrow)}</p>
<h2 data-k="${k()}" style="font-size:48px;margin-bottom:10px">${esc(judul)}</h2>
<p style="font-size:24px;margin:0 0 18px">${delta(utama, utamaL, { label: pembTeks })}</p>
<div style="display:flex;gap:32px;flex:1;min-height:0">
<div class="rk-card" style="flex:1.35;padding:20px 24px;display:flex;flex-direction:column;min-width:0">
<p class="rk-lbl" style="margin:0 0 8px">Visitor per ${T.satuan === 'minggu' ? 'minggu (mulai Senin)' : T.satuan}${mk ? '' : T.satuan === 'hari' ? ' — akhir pekan warna emas' : ''}</p>
${mk ? '' : `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px">${asal.map(([a, b]) => `<span style="background:#F1ECDF;border-radius:999px;padding:5px 14px;font-size:19px;color:#26372F">${esc(a)} <b>${ang(b)}</b></span>`).join('')}</div>`}
${mk ? `<div style="display:flex;gap:24px;font-size:20px;color:#43524B;margin-bottom:6px"><span><i style="display:inline-block;width:18px;height:18px;border-radius:4px;background:${C_INI};vertical-align:-3px"></i> Dari lead marketing</span><span><i style="display:inline-block;width:18px;height:18px;border-radius:4px;background:#DDD5C2;vertical-align:-3px"></i> Semua visitor (angka di atas batang)</span></div>` : ''}
${svgTren(T.data, { w: 1000, h: mk ? 470 : 440, marketing: mk })}</div>
<div class="rk-card" style="flex:1;padding:20px 24px;min-width:0;overflow:hidden">${kanan}</div>
</div>
<div class="rk-insight" style="margin-top:16px;padding:14px 24px"><p data-k="${k()}" style="font-size:20px;margin:0">${esc(insight)}</p></div>
${foot()}</section>`, `${mk ? `Visitor dari lead marketing ${V.mkt} dari total ${V.total}` : `Total visitor ${V.total}, ${V.unik} orang berbeda`} (${pembTeks}: ${utamaL}). Satu orang dihitung sekali per hari — angka sama dengan menu Janjian & Visitor.`);
}

export function slideKreatif({ kreatif, tambah, foot, maks = 3, label = 'Marketing · Kreatif campaign' }) {
  // Panel lead CRM per campaign (selalu tampil; besar bila campaign tidak punya iklan)
  const tgk = t => t ? `${Number(t.slice(8, 10))} ${BLS[Number(t.slice(5, 7)) - 1]}` : '';
  const panelLead = (c, besar) => {
    const angka = c.jenis === 'traffic' ? [['Klik / kunjungan', ang(c.klik)], ['Biaya per klik', rpK(c.cpc)], ['Jangkauan', ang(c.reach)], ['Lead (bonus)', ang(c.lead)]]
      : c.jenis === 'awareness' ? [['Jangkauan', ang(c.reach)], ['View ≥ 3 detik', ang(c.views3)], ['Biaya/1.000 tayang', rpK(c.cpm)], ['Lead (bonus)', ang(c.lead)]]
      : c.jenis === 'interaksi' ? [['Interaksi', ang(c.interaksi)], ['Biaya/interaksi', rpK(c.interaksi ? c.spend / c.interaksi : 0)], ['Jangkauan', ang(c.reach)], ['Lead (bonus)', ang(c.lead)]]
      : [['Lead periode ini', ang(c.lead)], ['Berkualitas', ang(c.l2)], ['Booking', ang(c.booking)], ['Lead total campaign', ang(c.leadTotal)]];
    const mx = Math.max(1, ...(c.sumberTop || []).map(x => x[1]));
    return `<div style="margin-top:${besar ? 4 : 16}px;border-top:${besar ? 'none' : '2px solid #DDD5C2'};padding-top:${besar ? 0 : 14}px">
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px">${angka.map(([l, v]) => `<div><div style="font-family:'Cormorant Garamond',Georgia,serif;font-weight:700;font-size:${besar ? 64 : 44}px;line-height:1;color:#0E2620;white-space:nowrap">${v}</div><div style="font-size:17px;color:#6B776F;white-space:nowrap;margin-top:6px">${l}</div></div>`).join('')}</div>
${besar && (c.sumberTop || []).length ? `<div style="margin-top:24px"><div style="font-size:21px;font-weight:700;color:#0E2620;margin-bottom:8px">Sumber lead (periode ini)</div>${c.sumberTop.map(([k, n]) => `<div style="display:flex;align-items:center;gap:12px;margin:8px 0"><span style="flex:0 0 300px;font-size:20px">${esc(k)}</span><span style="height:22px;width:${Math.round(n / mx * 380)}px;background:${C_INI};border-radius:5px"></span><b style="font-size:20px">${n}</b></div>`).join('')}</div>` : ''}
${besar ? `<p style="font-size:19px;color:#6B776F;margin-top:16px">Lead masuk ${tgk(c.leadAwal)}–${tgk(c.leadAkhir)}${Object.keys(c.oleh || {}).length ? ' · diinput ' + Object.entries(c.oleh).map(([k, n]) => `${k} ${n}`).join(', ') : ''}</p>` : ''}</div>`;
  };
  // 12b. Kreatif per campaign: materi iklan + view, suka, komentar, share + analisa kenapa menghasilkan lead (maks. 3 slide)
  { const KR = (kreatif?.campaign || []).filter(c => c.spend > 0 || c.lead > 0).slice(0, maks);
    KR.forEach((c, i) => {
      const id = 'kreatif-' + (i + 1), k = kunciGen(id);
      const judul = c.riwayat ? `${c.nama}: ${c.lead} lead masuk, iklannya sudah berhenti ${tgk(c.tayangAkhir)}`
        : c.spend && c.jenis === 'traffic' ? `${c.nama}: campaign traffic — ${ang(c.klik)} klik · ${rpK(c.cpc)}/klik`
        : c.spend && c.jenis === 'awareness' ? `${c.nama}: campaign awareness — jangkauan ${ang(c.reach)} · ${rpK(c.cpm)}/1.000 tayang`
        : c.spend && c.jenis === 'interaksi' ? `${c.nama}: campaign interaksi — ${ang(c.interaksi)} interaksi`
        : c.lead ? `${c.nama}: ${c.lead} lead${c.cpl ? ' · ' + rp(c.cpl) + '/lead' : ''}${c.l2 ? ' · ' + c.l2 + ' berkualitas' : ''}${!c.spend ? (c.kembar ? ' · iklannya kini bernama ' + c.kembar : /offline/i.test(c.platform || '') ? ' · media offline' : ' · tanpa biaya iklan') : ''}` : `${c.nama}: ${rp(c.spend)} belum menghasilkan lead CRM`;
      const kartu = c.iklan.slice(0, 3).map(a => `<div style="flex:0 0 calc((100% - 36px) / 3);min-width:0;display:flex;flex-direction:column">
${a.thumb ? `<img src="${a.thumb}" alt="" style="width:100%;height:270px;object-fit:cover;border-radius:14px;border:2px solid #DDD5C2">` : `<div style="width:100%;height:270px;border-radius:14px;background:#EFE8D8;display:flex;align-items:center;justify-content:center;text-align:center;color:#6B776F;font-size:21px;padding:20px">${a.meta ? 'Gambar materi belum tersinkron dari Meta' : 'Iklan Google Ads (teks / pencarian) — Google tidak menyediakan gambar materi'}</div>`}
<div style="font-size:21px;font-weight:700;color:#0E2620;margin-top:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.nama)}</div>
<div style="font-size:18px;color:#6B776F">${esc([a.format, a.cta].filter(Boolean).join(' · '))}</div>
<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:4px 10px;margin-top:8px;font-size:19px;color:#43524B">
<span><b style="color:#0E2620">${ang(a.views3 || a.reach)}</b> ${a.views3 ? 'view' : 'jangkauan'}</span><span><b style="color:#0E2620">${ang(a.reaksi)}</b> suka</span><span><b style="color:#0E2620">${ang(a.komentar)}</b> komentar</span>
<span><b style="color:#0E2620">${ang(a.bagikan)}</b> share</span><span><b style="color:#0E2620">${ang(a.simpan)}</b> simpan</span>${c.jenis === 'lead' ? `<span><b style="color:#0E2620">${ang(a.hasil)}</b> hasil</span>` : `<span><b style="color:#0E2620">${ang(a.klik)}</b> klik</span>`}</div></div>`).join('');
      tambah(id, judul, `<section class="rk-foot-on" style="padding-top:100px">
<p data-k="${k()}" class="rk-eyebrow">${esc(label)}${KR.length > 1 ? ` (${i + 1}/${KR.length})` : ''}</p>
<h2 data-k="${k()}" style="font-size:46px;margin-bottom:12px">${esc(judul)}</h2>
<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;font-size:20px;color:#43524B">${pilPeran(c.jenis, true)}<span><b>Tujuan: ${esc(c.peran.judul)}</b> — diukur dari ${esc(c.peran.ukur)}${c.jenis !== 'lead' && c.jenis !== 'organik' && c.jenis !== 'offline' ? ', bukan biaya per lead' : ''}</span></div>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div class="rk-card" style="flex:1.25;padding:22px 24px;display:flex;flex-direction:column;min-width:0">
<p style="font-size:20px;color:#6B776F;margin:0 0 12px">${c.spend ? `${esc(c.platform || '-')}${c.riwayat ? ` · <b style="color:#A9472F">iklan tayang ${tgk(c.tayangAwal)}–${tgk(c.tayangAkhir)}, sudah berhenti</b> · angka iklan sepanjang campaign` : ''} · biaya ${rp(c.spend)} · jangkauan ${ang(c.reach)} · klik ${ang(c.klik)}${c.impresi ? ' · CTR ' + pct1(c.klik, c.impresi) : ''} · ${c.iklanTotal} iklan${c.iklanTotal > 3 ? ' (3 teratas)' : ''}` : (/offline/i.test(c.platform || '') ? `${esc(c.platform)} · media offline — tanpa data iklan digital` : c.kembar ? `${esc(c.platform || '-')} · campaign dengan nama ini tidak punya biaya iklan; iklannya kemungkinan bernama <b>${esc(c.kembar)}</b>` : `${esc(c.platform || 'Tanpa platform')} · tanpa biaya iklan tercatat di Meta / Google dalam 4 bulan terakhir`)}</p>
${c.iklan.length ? `<div style="display:flex;gap:18px">${kartu}</div>` : ''}
${panelLead(c, !c.iklan.length)}
${i === KR.length - 1 && (kreatif?.salahTag || []).length ? `<p style="font-size:17px;color:#A9472F;margin:auto 0 0;padding-top:8px">Tidak dihitung: ${kreatif.salahTag.map(x => `${esc(x.lead)} lead bertanda campaign ${esc(x.milik)} “${esc(x.campaign)}”`).join(', ')} — perbaiki campaign di lead-nya.</p>` : ''}
</div>
<div class="rk-card rk-gold" style="flex:1;padding:24px 28px;min-width:0"><h3 data-k="${k()}">${['traffic', 'awareness', 'interaksi'].includes(c.jenis) ? `Apakah campaign ${c.peran.label.toLowerCase()} ini bekerja?` : c.jenis === 'offline' ? 'Dari mana lead campaign ini' : c.lead ? 'Kenapa campaign ini menghasilkan lead' : 'Kenapa campaign ini belum menghasilkan lead'}</h3>
<ul class="rk-clean">${c.analisa.map((x, j) => `<li data-k="${id}-analisa.${j + 1}" style="font-size:21px;line-height:1.38;margin-bottom:6px">${esc(x)}</li>`).join('')}</ul>
${c.targeting ? `<p class="rk-small" style="color:#6B776F;margin-top:6px;font-size:19px">Targeting: ${esc(c.targeting)}</p>` : ''}</div>
</div>${foot()}</section>`, `Campaign ${c.nama} (tujuan: ${c.peran.judul}): biaya ${rp(c.spend)}, ${c.jenis === 'traffic' ? `${ang(c.klik)} klik, ${rpK(c.cpc)} per klik` : `${c.lead} lead CRM, ${c.l2} berkualitas, ${c.booking} Booking`}. ${c.analisa[0] || ''}`);
    });
  }

}

export function susunSlide(d) {
  const P = d.project, r = d.ini.ringkas, s = d.lalu.ringkas, T = d.target || {};
  // Periode: satu bulan (penuh / berjalan) atau rentang bebas · mode 'sales' = Report Sales (tanpa bagian marketing)
  const rentang = d.jenis === 'rentang', salesSaja = d.mode === 'sales';
  const perIni = rentang ? labelPeriode(d.dari, d.sampai) : nb(d.bulan), perLalu = rentang ? labelPeriode(d.dariLalu, d.sampaiLalu) : nb(d.sebelum);
  const blnIni = rentang ? 'Periode ini' : nbs(d.bulan), blnLalu = rentang ? 'Sebelumnya' : nbs(d.sebelum);
  const labIni = rentang ? perIni : d.berjalan ? `${blnIni} (1–${Number(d.sampai.slice(8, 10))})` : perIni;
  const labLalu = rentang ? perLalu : d.berjalan ? `${blnLalu} (1–${Number(d.sampaiPembanding.slice(8, 10))})` : nb(d.sebelum);
  const pemb = rentang ? 'periode sebelumnya' : d.berjalan ? `periode sama ${blnLalu}` : blnLalu;
  let babNo = 0; const nomor = () => String(++babNo).padStart(2, '0');
  const bio = /bio/i.test(P);
  const latar = bio ? '/rakor/img/bio-bbq.jpg' : '/rakor/img/permai-kanopi.jpg';
  const logoP = bio ? '/rakor/img/logo-bio-putih.png' : '/rakor/img/logo-permai.png';
  const status = rentang ? `${tgp(d.dari)} – ${tgp(d.sampai)} · pembanding ${perLalu}` : d.berjalan ? `Bulan berjalan · data s.d. ${tgp(d.sampai)} · hari kerja ${d.hk.lewat} dari ${d.hk.total}` : `Tutup buku · ${tgp(d.dari)} – ${tgp(d.sampai)}`;
  const slides = [];
  const foot = () => `<div class="rk-foot"><span>Report Sales · ${esc(P)} · ${esc(perIni)}${d.berjalan ? ' (s.d. ' + tg(d.sampai) + ')' : ''}</span><span>${slides.length + 1}</span></div>`;
  const tambah = (id, judul, html, catatan, bagian = false) => slides.push({ id, judul, bagian, html, catatan });
  const ps = d.ini.perSales, psL = Object.fromEntries((d.lalu.perSales || []).map(x => [x.nama, x]));
  const inhouse = ps.filter(x => x.akun && x.aktif && x.peran === 'Sales in-house' && x.milik !== false);

  // 1. Cover
  { const k = kunciGen('cover');
    tambah('cover', 'Cover', `<section class="rk-dark" style="justify-content:flex-end;">
<img src="${latar}" alt="" style="position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:cover;">
<div style="position:absolute;left:0;top:0;width:1920px;height:1080px;background:linear-gradient(90deg, rgba(14,38,32,0.97) 0%, rgba(14,38,32,0.9) 50%, rgba(14,38,32,0.5) 100%);"></div>
<img src="/rakor/img/logo-chl.png" alt="CHL" style="position:absolute;left:128px;top:112px;width:92px;height:95px;object-fit:contain;">
<p data-k="${k()}" style="position:absolute;left:244px;top:128px;width:900px;font-size:24px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#D4B062;">PT Cipta Harmoni Lestari</p>
<p data-k="${k()}" style="position:absolute;left:244px;top:166px;width:900px;font-size:24px;color:#C3D3CB;">Divisi Sales &amp; Marketing</p>
<img src="${logoP}" alt="${esc(P)}" style="position:absolute;right:128px;top:112px;width:220px;height:110px;object-fit:contain;">
<div class="rk-rise" style="width:1300px;">
<p data-k="${k()}" class="rk-eyebrow">Report Sales</p>
<h1 data-k="${k()}" style="font-size:124px;">${esc(P.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))}<br>${esc(perIni)}</h1>
<p data-k="${k()}" style="font-family:'Cormorant Garamond', Georgia, serif;font-style:italic;font-weight:600;font-size:48px;color:#D4B062;margin:24px 0 48px 0;">${salesSaja ? 'Penjualan, kinerja tim sales &amp; prospek closing' : 'Kinerja sales, kinerja marketing &amp; prospek closing'}</p>
<p data-k="${k()}" style="font-size:26px;color:#C3D3CB;">Andriawan Pranaditya · Head of Sales &amp; Marketing · ${esc(status)}</p>
</div></section>`, `Report sales ${P} untuk ${perIni}${d.berjalan ? `, posisi sampai ${tgp(d.sampai)} karena bulan masih berjalan` : ''}. Saya bahas penjualan dan kinerja sales${salesSaja ? '' : ', lalu marketing'}, lalu prospek yang bisa kita closing berikutnya.`, true); }

  // 2. Ringkasan eksekutif + grafik perbandingan
  { const k = kunciGen('ringkas');
    const judul = r.booking ? `${r.booking} Booking senilai ${rp(r.nilai)}${s.booking !== r.booking ? `, ${r.booking > s.booking ? 'naik' : 'turun'} dari ${s.booking} unit ${pemb}` : `, sama dengan ${pemb}`}`
      : `Belum ada Booking${d.berjalan ? ' sampai ' + tg(d.sampai) : ' bulan ini'}; ${r.reserved} Reserved & ${r.visitor} visitor`;
    const cplI = r.leadMkt && r.biaya ? r.biaya / r.leadMkt : 0, cplL = s.leadMkt && s.biaya ? s.biaya / s.leadMkt : 0;
    const respI = r.responSelesai ? Math.round(r.responTepat / r.responSelesai * 100) : null, respL = s.responSelesai ? Math.round(s.responTepat / s.responSelesai * 100) : null;
    // [label, nilai, pembanding, jenis] — jenis: 'rp' rupiah · 'rpTurun' rupiah yang lebih baik bila turun · 'pct' persen
    const kartu = [['Lead masuk', r.lead, s.lead], ['Visitor', r.visitor, s.visitor], ['Reserved baru', r.reserved, s.reserved], ['Booking', r.booking, s.booking],
      ['Nilai Booking', r.nilai, s.nilai, 'rp'], ['Biaya marketing', r.biaya, s.biaya, 'rpNetral'], ['Biaya per lead', cplI, cplL, 'rpTurun'], [`Respon lead ≤ ${r.batasBagus || 10} mnt`, respI, respL, 'pct']];
    const nilaiK = (v, j) => v == null ? '—' : j === 'pct' ? v + '%' : j ? (v ? rp(v) : '—') : ang(v);
    const deltaK = (a, b, j) => { if (a == null || b == null) return `<span style="color:#6B776F">${b == null ? 'tanpa pembanding' : ''}</span>`;
      if (j === 'pct') return a === b ? `<span style="color:#6B776F">= ${pemb} (${b}%)</span>` : `<span class="${a > b ? 'rk-up' : 'rk-down'}">${a > b ? '▲' : '▼'} ${Math.abs(a - b)} poin</span> <span style="color:#6B776F">vs ${b}%</span>`;
      if (j === 'rpNetral' && b && a !== b) return `<span style="color:#43524B;font-weight:600">${a > b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / b * 100))}%</span> <span style="color:#6B776F">vs ${rp(b)}</span>`;
      if (j === 'rpTurun' && a && b && a !== b) return `<span class="${a < b ? 'rk-up' : 'rk-down'}">${a < b ? '▼ lebih murah' : '▲ lebih mahal'} ${Math.abs(Math.round((a - b) / b * 100))}%</span> <span style="color:#6B776F">vs ${rp(b)}</span>`;
      return delta(a, b, { uang: !!j, label: pemb }); };
    tambah('ringkas', judul, `<section class="rk-foot-on" style="padding-top:100px">
<p data-k="${k()}" class="rk-eyebrow">Ringkasan ${esc(perIni)} · dibanding ${esc(pemb)}</p>
<h2 data-k="${k()}" style="font-size:54px;margin-bottom:26px">${esc(judul)}</h2>
<div class="rk-grid4" style="row-gap:22px;margin-bottom:24px">
${kartu.map((x, i) => `<div class="rk-card ${[3, 4].includes(i) ? 'rk-gold' : ''} rk-rise ${i % 4 ? 'rk-d' + (i % 4) : ''}" style="padding:20px 26px"><p class="rk-lbl" style="margin:0 0 4px">${x[0]}</p><p class="rk-num" style="font-size:58px;margin:0">${nilaiK(x[1], x[3])}</p><div style="font-size:20px;margin-top:4px">${deltaK(x[1], x[2], x[3])}</div></div>`).join('')}
</div>
${d.proyeksi ? `<div class="rk-insight" style="margin-top:20px;padding:20px 32px;font-size:25px"><b>Proyeksi akhir ${esc(BLN[Number(d.bulan.slice(5, 7)) - 1])}:</b> ${d.proyeksi.booking ? `${d.proyeksi.booking} Booking sudah masuk + perkiraan ±${ang(d.proyeksi.tambahan)} unit dari prospek = ` : `belum ada Booking masuk · perkiraan dari prospek `}<b>±${ang(d.proyeksi.unit)} unit · ${rp(d.proyeksi.total)}</b>${d.proyeksi.targetTim ? ` terhadap target tim ${d.proyeksi.targetTim} unit · waktu berjalan ${Math.round(d.proyeksi.porsi * 100)}%` : ''}.</div>`
  : `<div class="rk-insight" style="margin-top:20px;padding:20px 32px;font-size:25px">Booking diakui pada tanggal Booking; Reserved belum dihitung sebagai penjualan; Booking yang kemudian batal tidak dihitung. Biaya marketing bulan ini <b>${rp(r.biaya)}</b> (${pemb}: ${rp(s.biaya)}).</div>`}
${foot()}</section>`, `Ringkasnya, periode ini ada ${r.lead} lead masuk (${pemb} ${s.lead}), ${r.visitor} visitor (${pemb} ${s.visitor}), ${r.reserved} Reserved, dan ${r.booking} Booking senilai ${rp(r.nilai)}, dibanding ${s.booking} unit ${pemb}. Rinciannya bisa dilihat di slide Funnel.`); }

  // 3. Sorotan
  { const k = kunciGen('sorotan');
    tambah('sorotan', 'Yang berjalan baik & yang perlu perhatian', `<section class="rk-cream rk-foot-on" style="padding-top:100px">
<p data-k="${k()}" class="rk-eyebrow">Sorotan ${esc(perIni)}</p>
<h2 data-k="${k()}">Yang berjalan baik &amp; yang perlu perhatian</h2>
<div class="rk-grid2" style="flex:1;min-height:0">
<div class="rk-card rk-green rk-rise" style="overflow:hidden"><h3 data-k="${k()}">Berjalan baik</h3><ul class="rk-clean">${d.sorotan.baik.slice(0, 6).map((x, i) => `<li data-k="sorotan-baik.${i + 1}" style="font-size:22px;margin-bottom:8px">${esc(x)}</li>`).join('')}</ul></div>
<div class="rk-card rk-red rk-rise rk-d1" style="overflow:hidden"><h3 data-k="${k()}">Perlu perhatian</h3><ul class="rk-clean">${(d.sorotan.perhatian.length ? d.sorotan.perhatian : ['Tidak ada catatan khusus bulan ini.']).slice(0, 6).map((x, i) => `<li data-k="sorotan-awas.${i + 1}" style="font-size:22px;margin-bottom:8px">${esc(x)}</li>`).join('')}</ul></div>
</div>
<div class="rk-insight" style="margin-top:20px;padding:18px 32px"><p data-k="${k()}" style="font-size:24px"><b>Prospek:</b> ${esc(d.sorotan.prospek)}</p></div>
${foot()}</section>`, 'Poin-poin ini tersusun otomatis dari data; kalimatnya bisa saya sesuaikan sebelum presentasi.'); }

  // 4. Bagian Sales
  const pembatas = (id, no, kata, sub, cat) => { const k = kunciGen(id);
    tambah(id, `${no} · ${kata}`, `<section class="rk-dark" style="justify-content:center;">
<img src="${latar}" alt="" style="position:absolute;left:1120px;top:0;width:800px;height:1080px;object-fit:cover;opacity:0.33;">
<div class="rk-rise" style="width:980px;"><p data-k="${k()}" class="rk-divnum">${no}</p><p data-k="${k()}" class="rk-big-word" style="font-size:170px">${kata}</p>
<p data-k="${k()}" class="rk-lead" style="margin-top:40px;font-size:34px;">${sub}</p></div></section>`, cat, true); };
  pembatas('bab-sales', nomor(), 'Penjualan', `Funnel, transaksi, dan kinerja setiap sales dibanding ${rentang ? 'periode' : 'bulan'} sebelumnya.`, 'Bagian pertama: penjualan dan kinerja sales.');

  // 5. Funnel penjualan
  { const k = kunciGen('funnel');
    const tahap = [['Lead masuk', r.lead, s.lead], ['Lead berkualitas', r.leadL2, s.leadL2], ['Janji temu dibuat', r.janji, s.janji], ['Visitor', r.visitor, s.visitor], ['Reserved', r.reserved, s.reserved], ['Booking', r.booking, s.booking]];
    tambah('funnel', `Funnel ${rentang ? 'periode ini' : blnIni}: lead → visitor ${pct(r.visitor, r.lead)}, visitor → Booking ${pct(r.booking, r.visitor)}`, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Penjualan · Funnel</p>
<h2 data-k="${k()}" style="font-size:54px">Funnel ${esc(rentang ? 'periode ini' : blnIni)}: lead → visitor ${pct(r.visitor, r.lead)}, visitor → Booking ${pct(r.booking, r.visitor)}</h2>
<div style="display:flex;gap:40px;flex:1;min-height:0">
<div class="rk-card" style="flex:1.45;padding:22px 26px;display:flex;flex-direction:column"><div style="display:flex;justify-content:flex-end;margin-bottom:6px">${legenda(labIni, labLalu)}</div>${vGanda(tahap.map(([l, a, b]) => ({ l, a, b })), { w: 1000, h: 560 })}</div>
<div style="flex:1;display:flex;flex-direction:column;gap:16px">
<table class="rk-data rk-tight"><tr><th>Konversi</th><th class="rk-r">${esc(blnIni)}</th><th class="rk-r">${esc(blnLalu)}</th></tr>
<tr><td>Lead → berkualitas</td><td class="rk-r rk-b">${pct(r.leadL2, r.lead)}</td><td class="rk-r">${pct(s.leadL2, s.lead)}</td></tr>
<tr><td>Lead → visitor</td><td class="rk-r rk-b">${pct(r.visitor, r.lead)}</td><td class="rk-r">${pct(s.visitor, s.lead)}</td></tr>
<tr><td>Visitor → Booking</td><td class="rk-r rk-b">${pct(r.booking, r.visitor)}</td><td class="rk-r">${pct(s.booking, s.visitor)}</td></tr>
<tr><td>Reserved → Booking</td><td class="rk-r rk-b">${r.reserved ? pct(r.reservedNaik, r.reserved) : '—'}</td><td class="rk-r">${s.reserved ? pct(s.reservedNaik, s.reserved) : '—'}</td></tr>
<tr><td>Lead di-drop</td><td class="rk-r rk-b">${ang(r.drop)}</td><td class="rk-r">${ang(s.drop)}</td></tr></table>
<div class="rk-card" style="padding:20px 26px"><p data-k="${k()}" class="rk-small">${r.drop ? `${r.drop} lead di-drop: ${d.ini.dropInfo.marcom} oleh Marcom (belum dioper), ${d.ini.dropInfo.sales} oleh sales.` : 'Tidak ada lead yang di-drop pada periode ini.'}</p>
${r.drop ? `<table class="rk-data rk-tight" style="margin-top:6px"><tr><th>Alasan drop</th><th class="rk-r">Lead</th></tr>${d.ini.alasanDrop.slice(0, 5).map(([a, n]) => `<tr><td style="font-size:20px;padding:6px 10px">${esc(a)}</td><td class="rk-r" style="font-size:20px;padding:6px 10px">${n}</td></tr>`).join('')}${d.ini.alasanDrop.length > 5 ? `<tr><td style="font-size:20px;padding:6px 10px;color:#6B776F">Lainnya</td><td class="rk-r" style="font-size:20px;padding:6px 10px">${d.ini.alasanDrop.slice(5).reduce((a, x) => a + x[1], 0)}</td></tr>` : ''}</table>` : ''}
</div>
</div></div>${foot()}</section>`, `Dari ${r.lead} lead, ${r.visitor} orang datang ke lokasi (${pct(r.visitor, r.lead)}) dan ${r.booking} berlanjut ke Booking. Sebagai pembanding, ${pemb} ada ${s.lead} lead, ${s.visitor} visitor, dan ${s.booking} Booking.`); }

  // 5b. Visitor — tren, asal kedatangan & per sales
  slideVisitor({ V: d.ini.visitorRekap, VL: d.lalu?.visitorRekap, dari: d.dari, sampai: d.sampai, hari: d.hari || (Date.parse(d.sampai) - Date.parse(d.dari)) / 864e5 + 1,
    perTeks: rentang ? perIni : nb(d.bulan) + (d.berjalan ? ` (s.d. ${tg(d.sampai)})` : ''), pembTeks: pemb,
    kolIni: blnIni, kolLalu: blnLalu, tambah, foot });

  // 6. Transaksi
  { const k = kunciGen('trx');
    const tr = d.ini.transaksi, maks = 7;
    tambah('trx', `Transaksi: ${r.booking} Booking · ${r.reserved} Reserved · ${r.batal} batal`, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Penjualan · Transaksi ${esc(d.berjalan ? 's.d. ' + tg(d.sampai) : perIni)}</p>
<h2 data-k="${k()}" style="font-size:54px">${r.booking} Booking · ${r.reserved} Reserved · ${r.batal} batal</h2>
<div class="rk-grid4" style="margin-bottom:28px">
<div class="rk-card rk-gold" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${rp(r.nilai)}</p><p class="rk-lbl">nilai Booking (penjualan diakui)<br>${delta(r.nilai, s.nilai, { uang: true, label: pemb })}</p></div>
<div class="rk-card" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${rp(r.nilaiReserved)}</p><p class="rk-lbl">tanda jadi Reserved baru<br>${r.reservedNaik} dari ${r.reserved} sudah naik Booking</p></div>
<div class="rk-card ${r.batal ? 'rk-red' : ''}" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${ang(r.batal)}</p><p class="rk-lbl">transaksi batal<br>${pemb}: ${ang(s.batal)}</p></div>
<div class="rk-card" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${r.hariMedian != null ? r.hariMedian + ' hr' : '—'}</p><p class="rk-lbl">median lead masuk → Booking<br>${pemb}: ${s.hariMedian != null ? s.hariMedian + ' hari' : '—'}</p></div></div>
<table class="rk-data rk-tight" style="font-size:23px"><tr><th>Tanggal</th><th>Jenis</th><th>Konsumen</th><th>Unit</th><th>Penjual</th><th>Asal lead</th><th>Cara bayar</th><th class="rk-r">Nilai</th></tr>
${tr.length ? tr.slice(0, maks).map(t => `<tr${t.jenis === 'Booking' ? ' class="rk-hl"' : ''}><td style="white-space:nowrap">${tg(t.tgl)}</td><td class="rk-b"${/Batal/.test(t.jenis) ? ' style="color:#A9472F"' : ''}>${esc(t.jenis)}</td><td>${esc(t.nama)}</td><td>${esc(t.unit || '—')}</td><td>${esc(t.penjual)}</td><td>${esc(t.kanal || t.sumber || '—')}</td><td>${esc(t.bayar || '—')}</td><td class="rk-r" style="white-space:nowrap">${t.nilai ? rp(t.nilai) : '—'}</td></tr>`).join('')
  : `<tr><td colspan="8" style="color:#6B776F">Belum ada transaksi di periode ini.</td></tr>`}</table>
${tr.length > maks ? `<p class="rk-small" style="margin-top:10px;color:#6B776F">+${tr.length - maks} transaksi lain — lengkapnya di file Word.</p>` : ''}
${foot()}</section>`, `Transaksi ${d.berjalan ? 'sampai ' + tgp(d.sampai) : 'bulan ini'}: ${r.booking} Booking senilai ${rp(r.nilai)}, ${r.reserved} Reserved baru (${r.reservedNaik} di antaranya sudah naik ke Booking), dan ${r.batal} yang batal.`); }

  // 7. Hasil per sales (grafik)
  { const k = kunciGen('sales-hasil');
    const daftar = ps.filter(x => x.booking || x.reserved || (x.milik !== false && (x.visitor || psL[x.nama]?.booking || (x.akun && x.peran === 'Sales in-house')))).slice(0, 8);
    const top = daftar.filter(x => x.booking).sort((a, b) => b.booking - a.booking)[0];
    const judul = top ? `${top.nama} memimpin dengan ${top.booking} Booking (${rp(top.nilai)})` : 'Belum ada sales yang mencatat Booking di periode ini';
    tambah('sales-hasil', judul, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Penjualan · Hasil per sales</p>
<h2 data-k="${k()}" style="font-size:54px">${esc(judul)}</h2>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div class="rk-card" style="flex:1;padding:24px 28px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 data-k="${k()}" style="margin:0">Booking per sales</h3>${legenda(labIni, labLalu)}</div>
${vGanda(daftar.map(x => ({ l: x.nama.length > 10 ? x.nama.slice(0, 9) + '…' : x.nama, a: x.booking, b: psL[x.nama]?.booking || 0 })), { w: 780, h: 520 })}</div>
<div style="flex:1.2;display:flex;flex-direction:column">
<table class="rk-data rk-tight" style="font-size:23px"><tr><th>Sales</th><th class="rk-r">Visitor</th><th class="rk-r">Reserved</th><th style="width:220px">Booking${T.booking ? ' / target ' + T.booking : ''}</th><th class="rk-r">Nilai</th></tr>
${daftar.map(x => `<tr><td class="rk-b" style="line-height:1.2">${esc(x.nama)}<br><span style="font-size:17px;font-weight:400;color:#6B776F">${esc(x.peran === 'Sales in-house' ? 'in-house' : x.peran === 'Lead agent' ? 'agent' : 'eksternal')}</span></td><td class="rk-r">${x.visitor}</td><td class="rk-r">${x.reserved}</td>
<td><b>${x.booking}</b>${T.booking && x.peran === 'Sales in-house' ? bar(x.booking, T.booking, x.booking >= T.booking ? C_INI : x.booking ? C_EMAS : C_MERAH) : ''}</td><td class="rk-r" style="white-space:nowrap">${x.nilai ? rp(x.nilai) : '—'}</td></tr>`).join('') || '<tr><td colspan="5">Belum ada data sales.</td></tr>'}</table>
<p data-k="${k()}" class="rk-small" style="margin-top:14px;color:#6B776F">Penjualan agent dihitung ke koordinatornya (Bio → Esteem, Permai → LJH). Target dari menu Target Sales${d.berjalan ? `; bulan berjalan dinilai terhadap ${Math.round((d.hk.lewat / d.hk.total) * 100)}% waktu yang sudah lewat` : ''}.</p>
</div></div>${foot()}</section>`, top ? `${top.nama} paling banyak Booking bulan ini. Batang abu-abu adalah ${pemb}, hijau bulan ini.` : `Belum ada sales yang Booking; fokuskan pada mengubah visitor jadi pembeli.`); }

  // 8. Kecepatan respon (data menu Distribusi Lead) & aktivitas per sales
  { const k = kunciGen('sales-aktif');
    const daftar = ps.filter(x => x.akun && x.milik !== false).slice(0, 9); // sales project lain (mis. Permai) tidak ikut tabel aktivitas Bio
    const tot = key => daftar.reduce((a, x) => a + (x[key] || 0), 0);
    const lama = det => det == null ? '—' : det < 60 ? det + ' dtk' : det < 3600 ? Math.round(det / 60) + ' mnt' : (det / 3600).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jam';
    const B = r.batasBagus || 10, B5 = r.batasRespon || 5;
    const pT = r.responSelesai ? Math.round(r.responTepat / r.responSelesai * 100) : null;
    const judul = r.responSelesai ? `Respon lead ≤ ${B} menit ${pT}% — rapor ${rapor(pT).toLowerCase()}${r.dialihkan ? `; ${r.dialihkan} dialihkan` : ''}`
      : `${ang(r.fu)} follow up tercatat; belum ada lead yang dibagi lewat Distribusi Lead`;
    tambah('sales-aktif', judul, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Penjualan · Kecepatan respon &amp; aktivitas sales</p>
<h2 data-k="${k()}" style="font-size:54px">${esc(judul)}</h2>
<table class="rk-data rk-tight"><tr><th>Sales</th><th class="rk-r">Lead dibagi / dioper</th><th class="rk-r">Respon ≤ ${B} mnt</th><th>Rapor</th><th class="rk-r">Rata respon</th><th class="rk-r">Dialihkan</th><th class="rk-r">Follow up (dibalas)</th><th class="rk-r">Janji temu${T.janji ? ' / ' + T.janji : ''}</th><th class="rk-r">Visitor${T.kunjungan ? ' / ' + T.kunjungan : ''}</th><th class="rk-r">Lead mandiri${T.lead ? ' / ' + T.lead : ''}</th></tr>
${daftar.map(x => { const p = x.responSelesai ? Math.round(x.responTepat / x.responSelesai * 100) : null;
  return `<tr><td class="rk-b">${esc(x.nama)}</td><td class="rk-r">${x.leadTerima}</td><td class="rk-r" style="font-weight:700;color:${p == null ? '#6B776F' : p >= 80 ? C_INI : p >= 50 ? '#86661C' : C_MERAH}">${p == null ? '—' : p + '%'} <span style="font-weight:400;color:#6B776F;font-size:19px">${x.responSelesai ? x.responTepat + '/' + x.responSelesai : ''}</span></td>
<td style="font-size:20px;font-weight:600;color:${p == null ? '#6B776F' : p >= 80 ? C_INI : p >= 60 ? '#86661C' : C_MERAH}">${rapor(p)}</td><td class="rk-r">${lama(x.rataRespon)}</td><td class="rk-r"${x.dialihkan ? ' style="color:#A9472F;font-weight:700"' : ''}>${x.dialihkan}</td><td class="rk-r">${x.fu} <span style="color:#6B776F">(${x.fuBalas})</span></td><td class="rk-r">${x.janji}</td><td class="rk-r rk-b">${x.visitor}</td><td class="rk-r">${x.leadMandiri}</td></tr>`; }).join('') || '<tr><td colspan="10">Belum ada aktivitas sales.</td></tr>'}
<tr class="rk-hl"><td class="rk-b">Total</td><td class="rk-r rk-b">${r.leadTerima}</td><td class="rk-r rk-b">${pct(r.responTepat, r.responSelesai)}</td><td class="rk-b" style="font-size:20px">${rapor(pT)}</td><td class="rk-r rk-b">${lama(r.rataRespon)}</td><td class="rk-r rk-b">${r.dialihkan}</td><td class="rk-r rk-b">${tot('fu')}</td><td class="rk-r rk-b">${tot('janji')}</td><td class="rk-r rk-b">${tot('visitor')}</td><td class="rk-r rk-b">${tot('leadMandiri')}</td></tr></table>
<div class="rk-insight" style="margin-top:auto"><p data-k="${k()}" style="font-size:25px">Rapor respon: direspon ≤ ${B} menit = <b>bagus</b> (target ideal ≤ ${B5} menit: ${r.responIdeal} lead). Sumber: menu Distribusi Lead — respon lewat FU, WA, telepon, atau janji temu dalam jam kerja; lewat ${B} menit lead dialihkan. Persentase dari lead yang sudah direspon atau dialihkan${r.menungguRespon ? `; ${r.menungguRespon} lead masih menunggu respon` : ''}. Rapor: ≥ 90% sangat baik · ≥ 80% baik · ≥ 60% cukup.</p></div>
${foot()}</section>`, r.responSelesai ? `Dari ${r.responSelesai} lead yang dibagi dan sudah selesai, ${r.responTepat} direspon dalam ${B} menit (rapor ${rapor(pT).toLowerCase()}), ${r.responIdeal} di antaranya dalam ${B5} menit. ${r.dialihkan} lead dialihkan ke sales lain karena tidak direspon. Angka ini sama dengan menu Distribusi Lead.` : 'Belum ada lead yang lewat Distribusi Lead pada periode ini.'); }

  // 9. Bagian Marketing
  if (!salesSaja) {
  pembatas('bab-mkt', nomor(), 'Marketing', 'Lead, biaya, kanal, campaign, dan serah terima Marcom ke sales.', 'Bagian kedua: sisi marketing.');

  // 10. Ringkasan marketing
  { const k = kunciGen('mkt');
    const cpl = r.leadMkt && r.biaya ? r.biaya / r.leadMkt : 0, cplL = s.leadMkt && s.biaya ? s.biaya / s.leadMkt : 0;
    const cpb = r.bookingMkt && r.biaya ? r.biaya / r.bookingMkt : 0;
    const judul = r.biaya ? `Biaya ${rp(r.biaya)} menghasilkan ${r.leadMkt} lead (${rp(cpl)}/lead) dan ${r.bookingMkt} Booking` : `${r.leadMkt} lead marketing, ${r.l2Mkt} berkualitas, ${r.bookingMkt} Booking`;
    tambah('mkt', judul, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Marketing · Ringkasan</p>
<h2 data-k="${k()}" style="font-size:54px">${esc(judul)}</h2>
<div class="rk-grid4" style="margin-bottom:22px">
<div class="rk-card rk-gold" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${rp(r.biaya)}</p><p class="rk-lbl">biaya marketing<br>${s.biaya && r.biaya !== s.biaya ? `<span style="color:#43524B;font-weight:600">${r.biaya > s.biaya ? '▲' : '▼'} ${Math.abs(Math.round((r.biaya - s.biaya) / s.biaya * 100))}%</span> vs ${rp(s.biaya)} ${pemb}` : `${pemb}: ${rp(s.biaya)}`}</p></div>
<div class="rk-card" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${cpl ? rp(cpl) : '—'}</p><p class="rk-lbl">biaya per lead<br>${cplL ? `${pemb}: ${rp(cplL)}` : '&nbsp;'}</p></div>
<div class="rk-card" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${pct(r.l2Mkt, r.leadMkt)}</p><p class="rk-lbl">lead berkualitas<br>${pemb}: ${pct(s.l2Mkt, s.leadMkt)}</p></div>
<div class="rk-card" style="padding:22px 26px"><p class="rk-num" style="font-size:56px">${ang(r.leadMkt)}</p><p class="rk-lbl">lead marketing · ${r.bookingMkt} Booking<br>${delta(r.leadMkt, s.leadMkt, { label: pemb })}</p></div></div>
<div class="rk-card" style="flex:1;padding:22px 30px;display:flex;flex-direction:column;min-height:0"><div style="display:flex;justify-content:space-between;align-items:center"><h3 data-k="${k()}" style="margin:0">Efisiensi biaya vs ${esc(pemb)} (makin rendah makin baik)</h3>${legenda(labIni, labLalu)}</div>
${vGanda([{ l: 'Biaya per lead', a: Math.round(cpl), b: Math.round(cplL) }, { l: 'Biaya per lead berkualitas', a: Math.round(r.l2Mkt && r.biaya ? r.biaya / r.l2Mkt : 0), b: Math.round(s.l2Mkt && s.biaya ? s.biaya / s.l2Mkt : 0) },
  { l: 'Biaya per lead datang', a: Math.round(r.datangMkt && r.biaya ? r.biaya / r.datangMkt : 0), b: Math.round(s.datangMkt && s.biaya ? s.biaya / s.datangMkt : 0) }], { w: 1600, h: 300, fmt: v => v ? rp(v) : '—', maksLabel: 30, gap: 40, lebar: 110 }).replace('<svg ', '<svg style="width:100%;height:100%;flex:1;min-height:0" ')}</div>
${foot()}</section>`, `Ada ${r.leadMkt} lead marketing (${pemb} ${s.leadMkt}); ${r.l2Mkt} berkualitas, ${r.datangMkt} datang ke lokasi, dan ${r.bookingMkt} Booking. Biayanya ${rp(r.biaya)}, dibanding ${rp(s.biaya)} ${pemb}. Lead marketing juga mencakup walk in yang tahu dari iklan atau banner, serta lead tanpa keterangan sumber.`); }

  // 11. Kanal
  { const k = kunciGen('kanal');
    const kl = Object.fromEntries((d.lalu.kanal || []).map(x => [x.kanal, x]));
    const daftar = [...d.ini.kanal, ...(d.lalu.kanal || []).filter(x => !d.ini.kanal.some(y => y.kanal === x.kanal)).map(x => ({ kanal: x.kanal, lead: 0, l2: 0, datang: 0, booking: 0, nilai: 0, biaya: 0 }))].slice(0, 8);
    const terbaik = [...d.ini.kanal].filter(x => x.booking).sort((a, b) => b.booking - a.booking || (a.biaya / Math.max(1, a.lead)) - (b.biaya / Math.max(1, b.lead)))[0]
      || [...d.ini.kanal].sort((a, b) => b.l2 - a.l2)[0];
    const judul = terbaik ? `${terbaik.kanal}: ${terbaik.booking ? terbaik.booking + ' Booking dari ' + terbaik.lead + ' lead' : terbaik.l2 + ' lead berkualitas dari ' + terbaik.lead}` : 'Belum ada lead marketing per kanal';
    tambah('kanal', judul, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Marketing · Kanal</p>
<h2 data-k="${k()}" style="font-size:54px">${esc(judul)}</h2>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div class="rk-card" style="flex:1.25;padding:22px 26px;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><h3 data-k="${k()}" style="margin:0">Lead per kanal</h3>${legenda(blnIni, blnLalu)}</div>
${vGanda(daftar.map(x => ({ l: x.kanal.replace(' (banner/billboard)', '').replace(' (FB/IG)', '').replace('Walk in tanpa keterangan', 'Walk in tanpa ket.').replace('Tanpa keterangan sumber', 'Tanpa sumber'), a: x.lead, b: kl[x.kanal]?.lead || 0 })), { w: 900, h: 560 })}</div>
<div style="flex:1;min-width:0">
<table class="rk-data rk-tight"><tr><th>Kanal</th><th class="rk-r">Berkual.</th><th class="rk-r">Datang</th><th class="rk-r">Booking</th><th class="rk-r">Per lead</th></tr>
${daftar.map(x => `<tr style="font-size:22px"><td class="rk-b" style="font-size:22px">${esc(x.kanal.replace(' (banner/billboard)', ''))}</td><td class="rk-r">${x.l2} <span style="color:#6B776F;font-size:19px">${pct(x.l2, x.lead)}</span></td><td class="rk-r">${x.datang}</td><td class="rk-r rk-b">${x.booking}</td><td class="rk-r" style="white-space:nowrap">${x.biaya && x.lead ? rp(x.biaya / x.lead) : '—'}</td></tr>`).join('') || '<tr><td colspan="5">Belum ada data kanal.</td></tr>'}</table>
</div></div>${foot()}</section>`, 'Kanal dibaca dari sumber lead, info "tahu dari" walk in, dan platform campaign. Biaya per lead hanya untuk kanal yang biayanya tercatat.'); }

  // 12. Campaign, serah terima & konten
  { const k = kunciGen('campaign');
    const sr = d.ini.serah, camp = d.ini.campaign.slice(0, 6), kon = d.ini.konten, web = d.ini.web;
    tambah('campaign', `Campaign & serah terima: ${sr.dioper} dari ${sr.marcom} lead Marcom dioper ke sales`, `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Marketing · Campaign, serah terima &amp; konten</p>
<h2 data-k="${k()}" style="font-size:52px">${sr.dioper} dari ${sr.marcom} lead Marcom dioper ke sales; ${sr.difu} sudah di-follow up</h2>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div style="flex:1.35"><h3 data-k="${k()}">Campaign periode ini (urut biaya)</h3>
<table class="rk-data rk-tight" style="font-size:21px"><tr><th>Campaign</th><th>Tujuan</th><th class="rk-r">Biaya</th><th class="rk-r">Lead</th><th class="rk-r">Booking</th><th class="rk-r">Ukuran</th></tr>
${camp.map(x => { const j = jenisCampaign({ platform: x.platform, tujuan: x.tujuan, spend: x.biaya });
  const ukur = j === 'traffic' ? (x.klik && x.biaya ? rpK(x.biaya / x.klik) + '/klik' : '—') : j === 'awareness' ? (x.impresi && x.biaya ? rpK(x.biaya / x.impresi * 1000) + '/1rb tayang' : '—') : (x.biaya && x.lead ? rp(x.biaya / x.lead) + '/lead' : '—');
  return `<tr><td>${esc(x.nama.length > 30 ? x.nama.slice(0, 29) + '…' : x.nama)}</td><td>${pilPeran(j)}</td><td class="rk-r" style="white-space:nowrap">${x.biaya ? rp(x.biaya) : '—'}</td><td class="rk-r">${x.lead}</td><td class="rk-r rk-b">${x.booking}</td><td class="rk-r" style="white-space:nowrap">${ukur}</td></tr>`; }).join('') || '<tr><td colspan="6" style="color:#6B776F">Belum ada campaign bertanda pada periode ini.</td></tr>'}</table>
<p style="font-size:17px;color:#6B776F;margin-top:10px;line-height:1.4">${pilPeran('lead')} dinilai dari biaya per lead · ${pilPeran('traffic')} mendatangkan kunjungan profil/website, dinilai dari biaya per klik — lead-nya tidak langsung · ${pilPeran('awareness')} dinilai dari jangkauan</p></div>
<div style="flex:1;display:flex;flex-direction:column;gap:20px">
<div class="rk-card rk-gold" style="padding:24px 28px"><h3 data-k="${k()}">Serah terima Marcom → sales</h3>
<table class="rk-data rk-tight" style="font-size:22px"><tr><td>Lead masuk lewat Marcom</td><td class="rk-r rk-b">${sr.marcom}</td></tr><tr><td>Dioper ke sales</td><td class="rk-r rk-b">${sr.dioper} <span style="color:#6B776F">${pct(sr.dioper, sr.marcom)}</span></td></tr>
<tr><td>Sudah di-follow up sales</td><td class="rk-r rk-b">${sr.difu} <span style="color:#6B776F">${pct(sr.difu, sr.dioper)}</span></td></tr><tr><td>Menjadi lead berkualitas</td><td class="rk-r rk-b">${sr.l2}</td></tr><tr><td>Belum dioper</td><td class="rk-r rk-b"${sr.belumOper ? ' style="color:#A9472F"' : ''}>${sr.belumOper}</td></tr></table></div>
<div class="rk-card" style="padding:24px 28px"><h3 data-k="${k()}">Konten &amp; website</h3>
<p data-k="${k()}" class="rk-small">${kon ? `${kon.n} konten organik · jangkauan ${ang(kon.reach)} · interaksi ${ang(kon.interaksi)} (${pct(kon.interaksi, kon.reach)}).` : 'Belum ada konten organik tercatat pada periode ini.'}${web ? ` Website: ${ang(web.sesi)} sesi, ${ang(web.konversi)} konversi; Google ${ang(web.klikSeo)} klik dari ${ang(web.tayangSeo)} tayang.` : ''}${web?.halamanBaru ? (web.halamanBaru.tayang ? ` Halaman SEO baru: ${ang(web.halamanBaru.klik)} klik dari ${ang(web.halamanBaru.tayang)} tayang (${web.halamanBaru.tampil}/${web.halamanBaru.n} halaman muncul di Google).` : ` ${web.halamanBaru.n} halaman SEO baru tayang 26 Des dan sedang diindeks Google.`) : ''}</p></div>
</div></div>${foot()}</section>`, 'Serah terima dari Marcom ke sales menentukan apakah lead iklan berujung penjualan. Perhatikan lead yang belum dioper dan yang belum di-follow up.'); }

  slideKreatif({ kreatif: d.kreatif, tambah, foot });
  } // akhir bagian marketing

  // 13. Bagian Prospek
  pembatas('bab-prospek', nomor(), 'Prospek', `Prospek yang bisa di-closing ${d.berjalan ? 'sampai akhir bulan' : 'bulan berikutnya'}, beserta langkahnya.`, 'Bagian berikutnya: prospek yang bisa kita closing dan langkahnya.');

  // 14. Prospek ringkas
  { const k = kunciGen('prospek');
    const Pr = d.prospek, [sc, kt, dr] = Pr.ringkas;
    const judul = `${sc.n} prospek siap closing dan ${kt.n} prospek kuat, berpotensi jadi ±${ang(Pr.perkiraan.unit)} Booking`;
    // Termasuk baris prospek yang ditambah manual di daftar (status di luar pipeline → batang sendiri)
    const semuaP = [...Pr.daftar, ...(Pr.manual || [])], BAKU = ['Reserved', 'Hot', 'Site Visit', 'Appointment', 'Warm'];
    const perStatus = [...BAKU, ...[...new Set(semuaP.map(p => p.status))].filter(st => !BAKU.includes(st))].map(st => [st, semuaP.filter(p => p.status === st).length]).filter(x => x[1]);
    const nManual = (Pr.manual || []).length;
    tambah('prospek', judul, `<section class="rk-cream rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Prospek · posisi ${esc(tgp(d.kini))}</p>
<h2 data-k="${k()}" style="font-size:54px">${esc(judul)}</h2>
<div class="rk-grid3" style="margin-bottom:28px">
${[[sc, '', 'asumsi peluang 60%'], [kt, '', 'asumsi peluang 30%'], [dr, '', 'asumsi peluang 10%']].map(([x, c, ket], i) => `<div class="rk-card ${c} rk-rise ${i ? 'rk-d' + i : ''}" style="padding:26px 30px"><p class="rk-lbl" style="font-weight:700;color:#0E2620">${x.kategori}</p><p class="rk-num" data-tetap="1">${x.n}</p><p class="rk-lbl"><span data-tetap="1">potensi ${rp(x.nilai)}</span><br>${ket}</p></div>`).join('')}</div>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div class="rk-card" style="flex:1;padding:24px 30px"><h3 data-k="${k()}">Posisi prospek di pipeline</h3>
<div data-tetap="1">${perStatus.length ? vGanda(perStatus.map(([l, a]) => ({ l, a, b: 0 })), { w: 740, h: 250, tunggal: true }) : '<p class="rk-small">Belum ada prospek aktif.</p>'}</div></div>
<div class="rk-insight" style="flex:1;display:flex;flex-direction:column;justify-content:center"><p data-k="${k()}" style="font-size:28px;line-height:1.5">Perkiraan kasar: <b>±${ang(Pr.perkiraan.unit)} unit · ${rp(Pr.perkiraan.nilai)}</b> bila prospek di daftar berikut ditindaklanjuti.${d.proyeksi?.booking ? ` Ditambah ${d.proyeksi.booking} Booking yang sudah masuk bulan ini, proyeksi akhir bulan ±${ang(d.proyeksi.unit)} unit.` : ''}</p>
<p data-k="${k()}" style="font-size:22px;color:#C3D3CB;margin-top:14px">Prospek = status Reserved, Hot, Site Visit, Appointment, atau Warm yang dalam 14 hari terakhir masih membalas atau di-update follow up-nya oleh sales.${nManual ? ` Termasuk ${nManual} prospek yang ditambah manual di daftar (potensi nilainya tidak dihitung).` : ''}</p></div>
</div>${foot()}</section>`, `Ada ${sc.n} prospek siap closing senilai ${rp(sc.nilai)} dan ${kt.n} prospek kuat senilai ${rp(kt.nilai)}. Kalau langkah-langkahnya dijalankan, perkiraan kasarnya bertambah ±${ang(Pr.perkiraan.unit)} unit.`); }

  // 15+. Daftar prospek (maks. 6 baris per slide, maks 3 slide)
  // Prospek yang dihapus di mode edit tidak ikut dan baris tambahan ikut dihitung, lalu halaman disusun ulang: sisa ruang diisi
  // prospek dari halaman berikutnya, dan bila cukup satu halaman jadi satu halaman saja. Nomor urut tetap berurutan.
  // Editan baris memakai kunci grup "prospek@…~<kode lead>" (data-grup) supaya tetap menempel walau prospek pindah halaman.
  { const A = d.prospekAtur || { hapus: [], tambah: {} }, hapusSet = new Set(A.hapus || []);
    const idP = p => String(p.lead_code || '').replace(/[^\w-]+/g, '_');
    const daftar = d.prospek.daftar.filter(p => p.kategori !== 'Perlu didorong').concat(d.prospek.daftar.filter(p => p.kategori === 'Perlu didorong'))
      .filter(p => !hapusSet.has(idP(p))).slice(0, 12);
    const per = 6, hal = [];
    daftar.forEach(p => { const n = 1 + (A.tambah?.[idP(p)] || 0), akhir = hal[hal.length - 1];
      if (akhir && akhir.n + n <= per) { akhir.isi.push(p); akhir.n += n; } else hal.push({ isi: [p], n }); });
    if (!hal.length) hal.push({ isi: [], n: 0 });
    let nomorAwal = 1;
    hal.forEach((H, h) => {
      const banyak = hal.length > 1, id = 'prospek-' + (h + 1), k = kunciGen(id), isi = H.isi, awal = nomorAwal;
      nomorAwal += H.n;
      let no = awal;
      tambah(id, `Prospek${banyak ? ` (${h + 1}/${hal.length})` : ''}`, `<section class="rk-foot-on" data-grup="prospek" style="padding-top:100px">
<p data-k="${k()}" class="rk-eyebrow">Posisi ${esc(tgp(d.kini))}${banyak ? ` · ${h + 1}/${hal.length}` : ''}</p>
<h2 data-k="${k()}" style="font-size:50px;margin-bottom:24px">Prospek</h2>
<table class="rk-data" data-nomor-awal="${awal}" style="font-size:21px"><tr><th style="width:40px">#</th><th style="width:330px">Konsumen</th><th style="width:170px">Sales</th><th style="width:300px">Status</th><th>Keterangan</th></tr>
${isi.length ? isi.map(p => { const nomor = no; no += 1 + (A.tambah?.[idP(p)] || 0); return `<tr data-id="${esc(idP(p))}"><td style="font-size:21px;padding:10px 12px">${nomor}</td>
<td style="font-size:22px;padding:10px 12px"><b style="color:#0E2620">${esc(p.nama)}</b>${(p.baru ? p.tipe : [p.tipe, p.bayar].filter(Boolean).join(' · ')) ? `<div style="font-size:18px;color:#6B776F">${esc(p.baru ? p.tipe : [p.tipe, p.bayar].filter(Boolean).join(' · '))}</div>` : ''}${profilLead(p) ? `<div style="font-size:17px;color:#6B776F">${esc(profilLead(p))}</div>` : ''}</td>
<td style="font-size:21px;padding:10px 12px">${esc(p.sales)}</td>
<td style="font-size:19px;padding:10px 12px"><b style="font-size:22px;color:#0E2620">${esc(p.status)}</b>${p.unit ? ' · ' + esc(p.unit) : ''}</td>
<td style="font-size:19px;padding:10px 12px;line-height:1.35">${p.langkah.map(x => esc(x)).join('<br>')}</td></tr>`; }).join('') : '<tr><td colspan="5" style="color:#6B776F">Belum ada prospek aktif yang memenuhi kriteria.</td></tr>'}</table>
${foot()}</section>`, isi.length ? `Prospek prioritas: ${isi.slice(0, 3).map(p => `${p.nama} (${p.sales}, ${p.status})`).join(', ')}. Keterangan tiap prospek disusun dari isi follow up terakhir.` : 'Belum ada prospek aktif.');
    });
  }

  // Target lead tahunan (dasar tahun sebelumnya) — kebutuhan lead, visitor & transaksi per bulan + rencana aksi
  const TL = d.targetLead;
  if (TL) {
    const th = TL.tahun, samaTahun = String(th) === d.bulan.slice(0, 4), a = TL.tahunan;
    pembatas('bab-target', nomor(), 'Target', `Kebutuhan lead, kunjungan &amp; transaksi ${th} untuk mencapai ${fmtTL.ang(TL.target)} unit — dihitung dari konversi nyata ${TL.tahunDasar}.`,
      `Bagian keempat: target ${th} dan apa yang harus dilakukan untuk mencapainya.`);
    // a. Ringkas kebutuhan
    { const k = kunciGen('target-lead');
      const judul = judulTarget(TL);
      const realBln = { lead: r.lead, l2: r.leadL2, visitor: r.visitor, deal: r.deal || 0, booking: r.booking };
      const kartu = a ? [['Lead', 'lead'], ['Berkualitas', 'l2'], ['Visitor', 'visitor'], ['Reserved/Booking', 'deal'], ['Booking', 'booking']].map(([l, kk]) => {
        const kb = a[kk] / 12, v = realBln[kk], p = kb ? Math.min(1, v / kb) : 0;
        return `<div style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;font-size:20px"><span>${l}</span><span><b style="color:#0E2620">${fmtTL.ang(v)}</b> / ${fmtTL.des(kb, 1)}</span></div>
<div style="height:14px;background:#EFE8D8;border-radius:8px;margin-top:4px"><div style="height:14px;width:${Math.round(p * 100)}%;background:${p >= 0.95 ? '#1E6B47' : p >= 0.6 ? '#C08A2B' : '#A9472F'};border-radius:8px"></div></div></div>`; }).join('') : '';
      tambah('target-lead', judul, `<section class="rk-foot-on" style="padding-top:96px">
<p data-k="${k()}" class="rk-eyebrow">Target ${th} · dihitung mundur dari target penjualan</p>
<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">${esc(judul)}</h2>
<div style="display:flex;gap:36px;flex:1;min-height:0">
<div style="flex:1.55;display:flex;flex-direction:column;gap:18px;min-width:0">
${htmlFunnel(TL)}
<div class="rk-card" style="padding:18px 24px"><p class="rk-small" style="margin:0 0 10px;color:#6B776F">Konversi nyata ${TL.tahunDasar} (${esc(tgp(TL.dasarDari))} – ${esc(tgp(TL.dasarSampai))}) yang dipakai menghitung</p>${htmlRasio(TL)}</div>
</div>
<div style="flex:1;display:flex;flex-direction:column;gap:16px;min-width:0">
<div class="rk-card rk-gold" style="padding:20px 26px"><h3 data-k="${k()}" style="margin-bottom:10px">${esc(blnIni)} vs kebutuhan per bulan</h3>${kartu}</div>
<div class="rk-insight" style="padding:20px 26px"><p data-k="${k()}" style="font-size:22px;line-height:1.45;margin:0">${TL.lantai || TL.pakaiKpi && !TL.perbaikan ? esc(fmtTL.teksLantai(TL)).trim() : TL.perbaikan ? `Kalau lead yang datang ke lokasi naik dari ${fmtTL.pc(TL.rasio.visit, 1)} ke KPI <b>${fmtTL.pc(TL.kpi)}</b>, lead yang kita butuhkan turun dari ${fmtTL.ang(a.lead / 12)} menjadi <b>${fmtTL.ang(TL.perbaikan.lead / 12)} per bulan</b>. Artinya, kualitas lead lebih menentukan daripada jumlahnya.` : a ? `Porsi agent ${fmtTL.pc(TL.rasio.agent)} di ${TL.tahunDasar}: ±${fmtTL.ang(TL.unitAgent)} unit dari agent, ±${fmtTL.ang(TL.unitInhouse)} unit dari sales in-house.` : ''}</p>
<p style="font-size:17px;color:#C3D3CB;margin:10px 0 0">Target ${fmtTL.ang(TL.target)} unit ${TL.sumberTarget === 'manual' ? '(diatur manual)' : '(usulan default — bisa diubah di tombol 🎯 Target)'}</p></div>
</div></div>${foot()}</section>`, catatanTarget(TL)); }
    // b. Target per bulan
    { const k = kunciGen('target-bulan');
      const judul = `Target per bulan ${th}: lead, visitor, Reserved/Booking & booking`;
      tambah('target-bulan', judul, `<section class="rk-foot-on" style="padding-top:96px">
<p data-k="${k()}" class="rk-eyebrow">Target ${th} · dibagi per bulan</p>
<h2 data-k="${k()}" style="font-size:48px;margin-bottom:18px">${esc(judul)}</h2>
${htmlBulanan(TL, { realPerBulan: samaTahun ? TL.realisasi?.perBulan || [] : null, bulanAktif: samaTahun ? d.bulan : '' })}
<p data-k="${k()}" class="rk-small" style="margin-top:16px;color:#6B776F">${samaTahun ? `Baris kecil = realisasi ${th}; merah = di bawah target bulan itu.` : `Baris kecil = realisasi ${TL.tahunDasar} di bulan yang sama sebagai pembanding.`} Pembagian rata per bulan dengan pembulatan; jumlah 12 bulan = target setahun.</p>
${foot()}</section>`, `Target ${th} dibagi rata per bulan: sekitar ${a ? fmtTL.ang(a.lead / 12) : '-'} lead, ${a ? fmtTL.ang(a.visitor / 12) : '-'} visitor, dan ${a ? fmtTL.des(a.deal / 12, 1) : '-'} Reserved/Booking setiap bulan.`); }
    // c. Rencana per kanal
    { const k = kunciGen('target-kanal'), kn = TL.kanal;
      const judul = kn?.efisien ? `Lead berkualitas datang dari kanal yang mendatangkan kunjungan: ${kn.efisien.kanal} paling efisien` : `Rencana lead per kanal marketing ${th}`;
      tambah('target-kanal', judul, `<section class="rk-foot-on" style="padding-top:96px">
<p data-k="${k()}" class="rk-eyebrow">Target ${th} · rencana lead per kanal marketing</p>
<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">${esc(judul)}</h2>
${htmlKanal(TL)}
<div class="rk-insight" style="margin-top:20px;padding:18px 26px"><p data-k="${k()}" style="font-size:21px;line-height:1.45;margin:0">Visitor dari marketing (${fmtTL.ang((kn?.visitMkt || 0) / 12)} per bulan) dibagi menurut porsi kunjungan tiap kanal di ${TL.tahunDasar}, lalu dihitung balik lead yang dibutuhkan memakai tingkat kunjungan kanal itu sendiri. Kanal yang lead-nya jarang datang ke lokasi butuh lead jauh lebih banyak untuk satu kunjungan, jadi budget sebaiknya bergeser ke kanal dengan biaya per visitor paling rendah.</p></div>
${foot()}</section>`, kn?.efisien ? `Kanal paling efisien mendatangkan kunjungan adalah ${kn.efisien.kanal}. Kebutuhan lead per kanal dihitung dari tingkat kunjungan masing-masing kanal.` : 'Rencana lead per kanal marketing.'); }
    // d. Cara mendapatkan lead berkualitas & rencana aksi
    { const k = kunciGen('target-aksi'), ak = TL.aksi;
      const judul = `Cara mencapai target ${th}: rencana aksi marketing, promosi & sales`;
      const kol = (id, h, kelas, isi, d0) => `<div class="rk-card ${kelas} rk-rise ${d0}" style="padding:24px 26px;min-width:0"><h3 data-k="${k()}">${h}</h3><ul class="rk-clean" style="font-size:21px;line-height:1.38">${isi.map((x, i) => `<li data-k="${id}.${i + 1}" style="margin-bottom:12px">${esc(x)}</li>`).join('')}</ul></div>`;
      tambah('target-aksi', judul, `<section class="rk-foot-on" style="padding-top:96px">
<p data-k="${k()}" class="rk-eyebrow">Target ${th} · lead berkualitas &amp; rencana aksi</p>
<h2 data-k="${k()}" style="font-size:46px;margin-bottom:18px">${esc(judul)}</h2>
<div class="rk-grid3" style="flex:1;min-height:0;align-items:stretch">
${kol('target-aksi-m', 'Marketing', 'rk-green', ak.marketing, '')}${kol('target-aksi-p', 'Promosi', 'rk-gold', ak.promosi, 'rk-d1')}${kol('target-aksi-s', 'Sales', '', ak.sales, 'rk-d2')}
</div>${foot()}</section>`, 'Rencana aksi tersusun dari angka kebutuhan dan data tahun lalu; setiap poin bisa disesuaikan lewat Edit kalimat.'); }
  }

  // Rencana & fokus
  { const k = kunciGen('rencana');
    const sc = d.prospek.daftar.filter(p => p.kategori === 'Siap closing').slice(0, 4).map(p => p.nama);
    const res = d.prospek.daftar.filter(p => p.status === 'Reserved');
    const kurangSales = T.booking ? inhouse.filter(x => x.milik !== false && x.booking < T.booking).map(x => x.nama) : [];
    const kanalBaik = [...d.ini.kanal].filter(x => x.biaya && x.lead).sort((a, b) => (b.booking - a.booking) || (a.biaya / a.lead - b.biaya / b.lead))[0];
    const sales = [
      sc.length ? `Closing prospek yang sudah siap: ${sc.join(', ')}, dengan manager ikut mendampingi.` : 'Tumbuhkan prospek siap closing dengan mengajak lead Warm/Hot berkunjung akhir pekan ini.',
      res.length ? `Naikkan ${res.length} Reserved ke Booking sebelum lewat 14 hari: ${res.slice(0, 3).map(p => p.nama).join(', ')}.` : 'Pastikan setiap Reserved baru naik ke Booking dalam 14 hari.',
      r.responSelesai && r.responTepat / r.responSelesai < 0.8 ? `Naikkan respon lead dalam ${r.batasBagus} menit dari ${pct(r.responTepat, r.responSelesai)} menjadi minimal 80%, supaya tidak ada lead yang dialihkan.` : `Jaga respon lead dalam ${r.batasBagus || 10} menit tetap di atas 80%, dan dorong ke ${r.batasRespon || 5} menit.`,
      kurangSales.length ? `Dampingi sales yang belum mencapai target: ${kurangSales.join(', ')}.` : 'Jaga ritme janji temu dan kunjungan tiap sales.',
    ];
    const mkt = [
      kanalBaik ? `Evaluasi campaign: pertahankan yang menghasilkan lead berkualitas, dan hentikan yang mahal per lead tapi tidak menghasilkan lead berkualitas.` : 'Pastikan setiap iklan memakai kode campaign supaya biaya per lead bisa terbaca.',
      d.ini.serah.belumOper ? `Segera oper ${d.ini.serah.belumOper} lead Marcom yang masih tertahan ke sales.` : 'Lead Marcom yang membalas langsung dioper ke sales di hari yang sama.',
      'Materi konten dan iklan bulan depan mengangkat promo yang sedang berjalan dan program cara bayar.',
    ];
    // Dukungan yang dimohon dari manajemen — hanya bila datanya menunjukkan kebutuhan
    const pr = d.prospek.daftar, dukung = [];
    const resLama = pr.filter(p => p.status === 'Reserved' && p.langkah.some(x => /risiko batal/.test(x)));
    if (resLama.length) dukung.push(`Mohon keputusan untuk ${resLama.length} Reserved yang sudah lewat 14 hari (${resLama.slice(0, 3).map(p => p.nama).join(', ')}): diperpanjang dengan tenggat baru, atau dilepas.`);
    const nHarga = pr.filter(p => p.isu?.harga).length, nKpr = pr.filter(p => p.isu?.kpr).length;
    if (nHarga) dukung.push(`${nHarga} prospek terkendala harga atau uang muka. Mohon kepastian program cara bayar yang boleh ditawarkan (${bio ? 'Bio Smart / Bio Easy' : 'Permai Bisa'}).`);
    if (nKpr) dukung.push(`${nKpr} prospek masih menunggu kepastian KPR. Mohon dukungan bank rekanan agar pengecekan SLIK bisa lebih cepat.`);
    if (kanalBaik && r.biaya) dukung.push(`Mohon persetujuan menambah porsi budget iklan untuk ${kanalBaik.kanal}, kanal dengan hasil terbaik bulan ini (${rp(kanalBaik.biaya / kanalBaik.lead)}/lead${kanalBaik.booking ? ', ' + kanalBaik.booking + ' Booking' : ''}).`);
    tambah('rencana', 'Fokus & rencana berikutnya', `<section class="rk-foot-on">
<p data-k="${k()}" class="rk-eyebrow">Rencana ${esc(d.berjalan ? 'sisa bulan ini' : 'bulan berikutnya')}</p>
<h2 data-k="${k()}">Fokus &amp; rencana berikutnya</h2>
<div class="${dukung.length ? 'rk-grid3' : 'rk-grid2'}" style="flex:1;min-height:0">
<div class="rk-card rk-gold rk-rise"><h3 data-k="${k()}">Sales &amp; closing</h3><ul class="rk-clean">${sales.map((x, i) => `<li data-k="rencana-sales.${i + 1}">${esc(x)}</li>`).join('')}</ul></div>
<div class="rk-card rk-green rk-rise rk-d1"><h3 data-k="${k()}">Marketing</h3><ul class="rk-clean">${mkt.map((x, i) => `<li data-k="rencana-mkt.${i + 1}">${esc(x)}</li>`).join('')}</ul></div>
${dukung.length ? `<div class="rk-card rk-rise rk-d2" style="background:#F1EBDD;border:none"><h3 data-k="${k()}">Dukungan yang dibutuhkan</h3><ul class="rk-clean">${dukung.map((x, i) => `<li data-k="rencana-dukung.${i + 1}">${esc(x)}</li>`).join('')}</ul></div>` : ''}
</div>${foot()}</section>`, 'Poin rencana dan dukungan tersusun otomatis dari data bulan ini; kalimatnya bisa disesuaikan lewat Edit kalimat.'); }

  // Penutup
  { const k = kunciGen('penutup');
    tambah('penutup', 'Terima kasih', `<section class="rk-dark" style="justify-content:center;align-items:flex-start">
<img src="${latar}" alt="" style="position:absolute;left:0;top:0;width:1920px;height:1080px;object-fit:cover;opacity:0.25;">
<div class="rk-rise"><p data-k="${k()}" class="rk-eyebrow">${esc(P)} · ${esc(perIni)}</p><p data-k="${k()}" class="rk-big-word">Terima kasih</p>
<p data-k="${k()}" class="rk-lead" style="margin-top:36px">Data otomatis dari CRM Sales CHL · ${esc(status)}</p></div></section>`, 'Terima kasih. Saya buka untuk diskusi.', true); }

  // Rentang bebas: kalimat "bulan ini / bulan lalu" menjadi "periode ini / periode sebelumnya"
  if (rentang) {
    const ganti = t => String(t || '').replace(/sisa bulan ini/g, 'periode berikutnya').replace(/sampai akhir bulan/g, 'periode berikutnya')
      .replace(/Bulan ini/g, 'Periode ini').replace(/bulan ini/g, 'periode ini').replace(/bulan lalu/g, 'periode sebelumnya').replace(/bulan berikutnya/g, 'periode berikutnya');
    slides.forEach(x => { x.html = ganti(x.html); x.judul = ganti(x.judul); x.catatan = ganti(x.catatan); });
  }
  return slides;
}
