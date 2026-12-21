// ===== Angka otomatis Presentasi Rakor (Raker 2026) — dihitung dari data CRM terkini =====
// Sumber: /api/laporan-penjualan (penjualan, batal, KPR), /api/presentasi (lead, visitor, marketing), /api/settings (jumlah unit), /api/stock (hold).
// Aturan hitung sama dengan Laporan Penjualan: penjualan diakui pada tanggal Booking, status terakhir per unit, ganti kontrak bukan penjualan/batal.
// Hasil: objek V berisi teks siap tampil (mis. V['bio.bersih'] = '10') + grafik SVG; dipakai template di lib/rakor-2026.js.

// Penyesuaian mengikuti buku penjualan resmi: transaksi di bawah ini dihitung tetap berjalan walau di CRM tercatat batal.
// Hapus barisnya bila buku penjualan sudah mencatat batal. Contoh: { project: 'BIO DISTRICT', unit: 'Bio Ave 3 no.12', tgl_booking: '2026-05-18' }
// (Bio Ave 3 no.12 dilepas 21 Des 2026 — sudah dibatalkan oleh Head of S&M)
export const ANGGAP_AKTIF = [];
export const TARGET_BASE_BIO_DEF = 15; // usulan target base Bio 2027 (unit) — bisa diganti lewat Laporan Bulanan · 🎯 Target
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BLN_PJG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// ---------- format ----------
const desimal = (x, d) => Number(x).toFixed(d).replace('.', ',').replace(/,0+$/, '').replace(/(,\d*?)0+$/, '$1');
const ribu = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const rpM = (n, d = 2) => 'Rp' + Number(n / 1e9).toFixed(d).replace('.', ',') + ' M';       // Rp26,21 M
export const rpM1 = n => 'Rp' + desimal(n / 1e9, 1) + ' M';                                         // Rp37,4 M
const rpJt = (n, d = 1) => 'Rp' + desimal(n / 1e6, d) + ' jt';                                      // Rp90,4 jt
const rpRb = n => n >= 1e6 ? rpJt(n) : 'Rp' + ribu(n / 1e3) + ' rb';                                 // Rp278 rb
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
const pctS = (a, b) => pct(a, b) + '%';
const pct1 = (a, b) => (b ? desimal(a / b * 100, 1) : '0') + '%';
const tglPanjang = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${BLN_PJG[m - 1]} ${y}`; };
const tglPendek = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][m - 1]} ${y}`; };
const kali = (a, b) => (b ? desimal(a / b, 1) : '0') + '×';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- grafik ----------
// Grafik mengisi sisa ruang kartu (kartu flex-column): lebar 100%, tinggi = sisa tinggi kartu, proporsi viewBox tetap.
const GAYA_ISI = 'display:block;flex:1 1 0;min-height:0;width:100%;';
function svgBatang(vals, labels, { w = 840, h = 308, hl = [], al = '' } = {}) {
  const sx = w / 900, top = 40 * sx, base = h - 50 * sx, mx = Math.max(1, ...vals), slot = w / Math.max(1, vals.length), bw = slot * 0.62;
  let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="${GAYA_ISI}" aria-label="${esc(al)}" xmlns="http://www.w3.org/2000/svg"><line x1="0" y1="${base}" x2="${w}" y2="${base}" stroke="#B9B09A" stroke-width="2"/>`;
  vals.forEach((v, i) => {
    const x = i * slot + (slot - bw) / 2, bh = (base - top) * v / mx, y = base - bh, c = hl.includes(i) ? '#C9A24A' : '#2F7A55';
    if (v > 0) o += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${c}"/>`;
    o += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 10).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#0E2620">${v}</text>`;
    o += `<text x="${(x + bw / 2).toFixed(1)}" y="${(base + 34).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" fill="#6B776F">${labels[i]}</text>`;
  });
  return o + '</svg>';
}
function svgGanda(a, b, labels, { w = 700, h = 340, al = '' } = {}) {
  const n = labels.length || 1, top = 40, base = h - 50, mx = Math.max(1, ...a, ...b), slot = w / n, bw = slot * 0.34;
  let o = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="${GAYA_ISI}" aria-label="${esc(al)}" xmlns="http://www.w3.org/2000/svg"><line x1="0" y1="${base}" x2="${w}" y2="${base}" stroke="#B9B09A" stroke-width="2"/>`;
  labels.forEach((l, i) => {
    const x0 = i * slot + slot * 0.14;
    [[a[i], '#2F7A55'], [b[i], '#C9A24A']].forEach(([v, c], j) => {
      const x = x0 + j * (bw + 4), bh = (base - top) * v / mx, y = base - bh;
      o += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${c}"/>`;
      o += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" font-weight="700" fill="#0E2620">${v}</text>`;
    });
    o += `<text x="${(i * slot + slot / 2).toFixed(1)}" y="${base + 34}" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="22" fill="#6B776F">${l}</text>`;
  });
  return o + '</svg>';
}

// ---------- olah baris Laporan Penjualan ----------
function olahProyek(lp, project, th) {
  const rows = (lp?.rows || []).map(r => {
    const x = { ...r };
    if (ANGGAP_AKTIF.some(a => a.project === project && a.unit === x.unit && a.tgl_booking === x.tgl_booking) && x.status === 'Batal') {
      x.status = 'Booking'; x.status_tampil = 'Booking'; x.tgl_batal = null; x.alasan_batal = ''; x.akad = null;
    }
    return x;
  });
  const tglJual = g => g.tgl_booking || g.tgl_reserved || g.tgl_batal || '';
  const harga = g => Number(g.harga) || 0;
  const aktif = rows.filter(g => g.status === 'Booking'), resv = rows.filter(g => g.status === 'Reserved');
  const batalBk = rows.filter(g => g.status === 'Batal' && g.tgl_booking), batalRv = rows.filter(g => g.status === 'Batal' && !g.tgl_booking);
  const sudahAkad = g => !!(g.akad || g.status_tampil === 'Akad' || g.kpr?.akad_realisasi);
  const jum = a => a.reduce((s, g) => s + harga(g), 0);
  const tahun = t => {
    const di = g => tglJual(g).startsWith(t);
    const ak = aktif.filter(di), bb = batalBk.filter(di), rv = [...resv, ...batalRv].filter(di), br = batalRv.filter(di);
    return { booking: ak.length + bb.length, bersih: ak.length, nilai: jum(ak), batal: bb.length, nilaiBatal: jum(bb), reserved: rv.length, batalRv: br.length, aktifRows: ak, batalRows: bb, batalRvRows: br,
      trxRows: [...ak, ...bb, ...rv] }; // trxRows = semua transaksi Reserved & Booking tercatat tahun itu (termasuk yang batal)
  };
  const kprJalan = aktif.filter(g => /kpr/i.test(g.bayar || g.cara_bayar || '') && !sudahAkad(g)).sort((a, b) => String(a.tgl_booking).localeCompare(String(b.tgl_booking)));
  const bulanan = Array(12).fill(0);
  aktif.filter(g => String(g.tgl_booking || '').startsWith(th)).forEach(g => { bulanan[Number(g.tgl_booking.slice(5, 7)) - 1]++; });
  return { rows, aktif, resv, batalBk, batalRv, tahun, jum, harga, tglJual, sudahAkad, kprJalan, bulanan,
    akad: aktif.filter(sudahAkad).length, plafonJalan: kprJalan.reduce((s, g) => s + (Number(g.plafon) || harga(g)), 0),
    hangus: batalBk.reduce((s, g) => s + (Number(g.dana_hangus) || 0), 0) };
}
// Sales in-house (nama akun / nama lengkap di buku penjualan) — selain ini dihitung agent. Tambah nama bila ada sales in-house baru.
export const SALES_INHOUSE = ['junari', 'djunari', 'putri', 'della', 'dela', 'richa', 'icha', 'reno', 'raeno', 'ivan', 'aulia', 'andriawan', 'kevin sean'];
const tipePenjual = (g, info) => {
  const s = String(g.sales || '').toLowerCase();
  if (/inhouse|in-house|internal/.test(s) || SALES_INHOUSE.some(n => s.split(/[^a-z]+/).includes(n) || (n.includes(' ') && s.includes(n)))) return 'inhouse';
  return info?.[g.lead_code]?.tipe === 'inhouse' ? 'inhouse' : 'agent';
};

// ---------- hitung semua angka ----------
export function hitungRakor({ lpBio, lpPm, prBio, prPm, unitsBio = 63, unitsPm = 156, holdBio = 0, mulaiPromo = '2026-09-01', hariIni, tipeUnit = () => null, targetBase = {} }) {
  const V = {}, th = hariIni.slice(0, 4), th1 = String(Number(th) - 1), th2 = String(Number(th) - 2);
  const bulanIni = Number(hariIni.slice(5, 7));
  const bulanJalan = Math.max(1, bulanIni - 1 + (hariIni.slice(8, 10) >= '15' ? 1 : 0)); // jumlah bulan yang sudah berjalan
  const B = olahProyek(lpBio, 'BIO DISTRICT', th), P = olahProyek(lpPm, 'PERMAI INDAH', th);
  const bT = B.tahun(th), bT1 = B.tahun(th1), bT2 = B.tahun(th2), pT = P.tahun(th);
  const mB = prBio?.marketing || {}, mP = prPm?.marketing || {};
  V.per = tglPendek(hariIni); V.perPendek = tglPendek(hariIni).replace(/ \d{4}$/, ''); V.perPanjang = tglPanjang(hariIni); V.th = th; V.th1 = th1; V.th2 = th2;

  // ===== Angka ringkas (slide 2026 dalam angka) =====
  const bersih = bT.bersih + pT.bersih, nilai = bT.nilai + pT.nilai;
  const trx = bT.booking + bT.reserved + pT.booking + pT.reserved, batalTot = bT.batal + bT.batalRv + pT.batal + pT.batalRv;
  Object.assign(V, {
    'tot.bersih': bersih, 'tot.nilai': rpM1(nilai), 'tot.batalPct': pctS(batalTot, trx), 'tot.batal': batalTot, 'tot.trx': trx,
    'tot.batalPerSepuluh': Math.round(batalTot / Math.max(1, trx) * 10),
    'tot.lead': (prBio?.lead?.masuk || 0) + (prPm?.lead?.masuk || 0), 'tot.biaya': rpJt((mB.total?.biaya || 0) + (mP.total?.biaya || 0)),
    'bio.bersih': bT.bersih, 'bio.nilai': rpM(bT.nilai), 'bio.nilai1': rpM1(bT.nilai), 'pm.bersih': pT.bersih, 'pm.nilai': rpM(pT.nilai), 'pm.nilai1': rpM1(pT.nilai),
    'bio.rb': bT.booking + bT.reserved, 'bio.rv': bT.reserved, 'bio.bk': bT.booking, 'pm.rb': pT.booking + pT.reserved, 'pm.rv': pT.reserved, 'pm.bk': pT.booking,
    'bio.batalRB': bT.batal + bT.batalRv, 'bio.batalRv': bT.batalRv, 'bio.batalBk': bT.batal, 'pm.batalRB': pT.batal + pT.batalRv, 'pm.batalRv': pT.batalRv, 'pm.batalBk': pT.batal,
    'bio.terjual': B.aktif.length, 'bio.unit': unitsBio, 'bio.terjualPct': pctS(B.aktif.length, unitsBio),
    'pm.terjual': P.aktif.length, 'pm.unit': unitsPm, 'pm.terjualPct': pctS(P.aktif.length, unitsPm),
    'bio.akad': B.akad, 'pm.akad': P.akad,
  });

  // ===== Bio per tahun & per bulan =====
  V['bio.t2.bk'] = bT2.booking; V['bio.t2.bt'] = bT2.batal; V['bio.t2.br'] = bT2.bersih; V['bio.t2.nl'] = rpM(bT2.nilai);
  V['bio.t1.bk'] = bT1.booking; V['bio.t1.bt'] = bT1.batal; V['bio.t1.br'] = bT1.bersih; V['bio.t1.nl'] = rpM(bT1.nilai);
  const dUnit = bT1.bersih ? Math.round((bT.bersih - bT1.bersih) / bT1.bersih * 1000) / 10 : 0, dNilai = bT1.nilai ? Math.round((bT.nilai - bT1.nilai) / bT1.nilai * 1000) / 10 : 0;
  V['bio.dUnit'] = (dUnit >= 0 ? '+' : '−') + desimal(Math.abs(dUnit), 1) + '%'; V['bio.dUnitKls'] = dUnit >= 0 ? 'up' : 'down';
  V['bio.dNilai'] = (dNilai >= 0 ? '+' : '−') + desimal(Math.abs(dNilai), 1) + '%'; V['bio.dNilaiKls'] = dNilai >= 0 ? 'up' : 'down';
  V['bio.dNilaiKata'] = Math.abs(dNilai) < 3 ? 'nilai stabil' : dNilai > 0 ? 'nilai naik' : 'nilai turun';
  V['bio.judulTahun'] = `Unit bersih ${dUnit >= 0 ? 'naik' : 'turun'} ${desimal(Math.abs(dUnit), 0)}%`;
  V['bio.judulTahunKecil'] = `${dUnit >= 0 ? 'naik' : 'turun'} ${desimal(Math.abs(dUnit), 0)}%`; V['bio.thLalu'] = th1;
  V['bio.hold'] = holdBio; V['bio.siapJual'] = Math.max(0, unitsBio - B.aktif.length - holdBio);
  // Grafik: Januari s.d. bulan berjalan (angka live sampai data Rakor dibekukan per akhir tahun)
  const akhir = Math.max(0, bulanIni - 1);
  const mulaiP = Number(mulaiPromo.slice(5, 7)) - 1, promoTh = mulaiPromo.startsWith(th);
  V['bio.grafikBulan'] = svgBatang(B.bulanan.slice(0, akhir + 1), BLN.slice(0, akhir + 1), { h: 295, hl: promoTh ? Array.from({ length: 12 }, (_, i) => i).filter(i => i >= mulaiP) : [], al: `Unit terjual bersih Bio District per bulan, Januari sampai ${BLN_PJG[akhir]} ${th}` });
  V['bio.grafikJudul'] = `Jan–${BLN[akhir]} ${th}`;
  const sebelum = promoTh ? B.bulanan.slice(0, mulaiP) : [], selama = promoTh ? B.bulanan.slice(mulaiP, akhir + 1) : [];
  const lajuSeb = sebelum.length ? sebelum.reduce((a, b) => a + b, 0) / sebelum.length : 0, lajuSel = selama.length ? selama.reduce((a, b) => a + b, 0) / selama.length : 0;
  V['bio.lajuSeb'] = desimal(Math.round(lajuSeb * 100) / 100, 2) + ' unit/bulan'; V['bio.lajuSel'] = desimal(Math.round(lajuSel * 10) / 10, 1) + ' unit/bulan';
  V['bio.periodeSeb'] = sebelum.length ? `Jan–${BLN[mulaiP - 1]}` : '-'; V['bio.periodeSel'] = selama.length ? (selama.length > 1 ? `${BLN[mulaiP]}–${BLN[akhir]}` : BLN[mulaiP]) : '-';
  V['bio.judulLaju'] = lajuSel > lajuSeb ? `${V['bio.periodeSel']} terdorong promo, lead &amp; kunjungan` : 'laju tetap terjaga selama Grand Rewards';
  V['bio.laju'] = desimal(Math.round(bT.bersih / bulanJalan * 10) / 10, 1) + ' unit';

  // ===== Bio profil penjualan tahun ini =====
  const AK = bT.aktifRows, infoB = mB.leadInfo || {};
  const tipe = g => { const t = String(g.tipe || '').toUpperCase(); const h = (t.match(/TIPE\s*([ABC])/) || [])[1] || tipeUnit(g.unit) || '?'; return { h, corner: /CORNER|HOEK/.test(t) }; };
  const nT = h => AK.filter(g => tipe(g).h === h).length, nCorner = AK.filter(g => tipe(g).corner).length;
  V['bio.profilTipe'] = `A ${nT('A')} · B ${nT('B')} · C ${nT('C')}${nCorner ? ` (termasuk ${nCorner} unit corner)` : ''}`;
  const tahap = AK.filter(g => /bertahap|cicil|cash/i.test(g.bayar || g.cara_bayar || '') && !/kpr/i.test(g.bayar || g.cara_bayar || ''));
  const kprN = AK.filter(g => /kpr/i.test(g.bayar || g.cara_bayar || '')).length;
  const tenor = tahap.map(g => (String(g.bayar || g.cara_bayar).match(/(\d+)\s*x/i) || [])[1]).filter(Boolean).map(x => x + '×');
  V['bio.profilBayar'] = `KPR ${kprN} · cicilan bertahap ${tahap.length}${tenor.length ? ` (${tenor.join(' &amp; ')})` : ''}`;
  // Agent vs in-house dihitung dari transaksi (Reserved + Booking tercatat tahun ini, termasuk yang batal) — keputusan Head of S&M, 2 Des 2026
  const trxB = bT.trxRows, agT = trxB.filter(g => tipePenjual(g, infoB) === 'agent'), ihT = trxB.filter(g => tipePenjual(g, infoB) !== 'agent');
  const ag = AK.filter(g => tipePenjual(g, infoB) === 'agent'), ih = AK.filter(g => tipePenjual(g, infoB) !== 'agent');
  V['bio.trxN'] = trxB.length;
  V['bio.agentTrx'] = agT.length; V['bio.agentPct'] = pctS(agT.length, trxB.length); V['bio.agentN'] = ag.length;
  V['bio.inhouseTrx'] = ihT.length; V['bio.inhousePct'] = pctS(ihT.length, trxB.length); V['bio.inhouseN'] = ih.length;
  // Lead & kunjungan per bulan, sebelum vs selama promo. Kunjungan = lead yang datang ke lokasi + transaksi agent
  // (pembeli dari agent pasti berkunjung dulu sebelum Reserved/Booking).
  const agBln = Array(12).fill(0);
  agT.forEach(g => { const t = String(g.tgl_booking || g.tgl_reserved || ''); if (t.startsWith(th)) agBln[Number(t.slice(5, 7)) - 1]++; });
  const blnM = Array.from({ length: 12 }, (_, i) => (mB.bulan || []).find(x => Number(String(x.bulan).slice(5, 7)) === i + 1) || {});
  const rataBln = (arr, a, b) => { const s = arr.slice(a, b); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : 0; };
  const leadB = blnM.map(x => x.leadSemua ?? x.lead ?? 0), kunjB = blnM.map((x, i) => (x.datang || 0) + agBln[i]);
  const rp1 = v => desimal(Math.round(v * 10) / 10, 1).replace(/,0$/, '');
  if (promoTh && mulaiP > 0) {
    V['bio.leadSeb'] = rp1(rataBln(leadB, 0, mulaiP)); V['bio.leadSel'] = rp1(rataBln(leadB, mulaiP, akhir + 1));
    V['bio.kunjSeb'] = rp1(rataBln(kunjB, 0, mulaiP)); V['bio.kunjSel'] = rp1(rataBln(kunjB, mulaiP, akhir + 1));
  } else { V['bio.leadSeb'] = V['bio.leadSel'] = V['bio.kunjSeb'] = V['bio.kunjSel'] = '-'; }
  V['bio.kprAk'] = kprN; V['bio.tahapN'] = tahap.length;
  // Unit KPR yang menunggu akad lebih dari 6 bulan (untuk catatan pembicara)
  const batas6 = new Date(new Date(hariIni + 'T00:00:00Z').getTime() - 182 * 864e5).toISOString().slice(0, 10);
  const lama = B.kprJalan.filter(g => String(g.tgl_booking || '') && String(g.tgl_booking) <= batas6).map(g => String(g.unit).replace(/^Bio\s+/i, ''));
  V['bio.kprLama'] = lama.length
    ? `terutama ${lama.length > 1 ? lama.slice(0, -1).join(', ') + ' dan ' + lama[lama.length - 1] : lama[0]} yang sudah menunggu lebih dari enam bulan`
    : 'jangan sampai ada yang tertahan lebih dari enam bulan';
  const asal = {}; AK.forEach(g => { const k = tipePenjual(g, infoB) === 'agent' ? 'Agent' : /instagram/i.test(g.sumber) ? 'Instagram' : /facebook|meta/i.test(g.sumber) ? 'FB Ads' : /walk/i.test(g.sumber) ? 'Walk-in' : /google/i.test(g.sumber) ? 'Google Ads' : /tiktok/i.test(g.sumber) ? 'TikTok' : 'lainnya'; asal[k] = (asal[k] || 0) + 1; });
  V['bio.profilAsal'] = Object.entries(asal).sort((a, b) => (a[0] === 'lainnya') - (b[0] === 'lainnya') || b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(' · ');
  V['bio.kprN'] = B.kprJalan.length; V['bio.kprNilai'] = rpM(B.jum(B.kprJalan));
  V['bio.kprBaris'] = B.kprJalan.slice(0, 7).map(g => `<tr><td>${esc(g.unit)}</td><td>${tglPendek(g.tgl_booking)}</td><td class="rk-r">${rpM(B.harga(g))}</td></tr>`).join('') + (B.kprJalan.length > 7 ? `<tr><td colspan="3">+${B.kprJalan.length - 7} unit lainnya</td></tr>` : '');

  // ===== Bio batal =====
  V['bio.batalPctBk'] = pctS(bT.batal, bT.booking); V['bio.batalNilai'] = rpM(bT.nilaiBatal);
  V['bio.batalPctRB'] = pctS(bT.batal + bT.batalRv, bT.booking + bT.reserved);
  V['bio.t2.rasio'] = `${pctS(bT2.batal, bT2.booking)} (${bT2.batal}/${bT2.booking})`; V['bio.t1.rasio'] = `${pctS(bT1.batal, bT1.booking)} (${bT1.batal}/${bT1.booking})`; V['bio.t0.rasio'] = `${pctS(bT.batal, bT.booking)} (${bT.batal}/${bT.booking})`;
  const kat = { kpr: 0, fin: 0, ppn: 0, lain: 0 };
  B.batalBk.forEach(g => { const a = g.alasan_batal || ''; if (/kpr|bank/i.test(a)) kat.kpr++; else if (/finans|financ|keuangan/i.test(a)) kat.fin++; else if (/ppn/i.test(a)) kat.ppn++; else kat.lain++; });
  const nBatal = B.batalBk.length, mxK = Math.max(1, kat.kpr, kat.fin, kat.ppn, kat.lain);
  V['bio.batalAll'] = nBatal; V['bio.kKpr'] = kat.kpr; V['bio.kFin'] = kat.fin; V['bio.kPpn'] = kat.ppn; V['bio.kLain'] = kat.lain;
  ['kpr', 'fin', 'ppn', 'lain'].forEach(k => { V['bio.w.' + k] = Math.round(400 * kat[k] / mxK); });
  V['bio.batalBiayaPct'] = pctS(kat.kpr + kat.fin, nBatal);
  V['bio.thMulai'] = (B.batalBk.map(B.tglJual).filter(Boolean).sort()[0] || th).slice(0, 4);
  V['bio.rvBatal'] = bT.batalRv; V['bio.rvBudget'] = bT.batalRvRows.filter(g => /budget|anggaran/i.test(g.alasan_batal || '')).length;
  V['bio.hangus'] = rpJt(B.hangus, 0);
  const pernahBatal = new Set([...B.batalBk, ...B.batalRv].map(g => g.unit));
  V['bio.jualLagi'] = AK.filter(g => pernahBatal.has(g.unit)).length;

  // ===== Permai =====
  const akhirP = Math.max(0, bulanIni - 1); // Januari s.d. bulan berjalan (live)
  V['pm.grafikBulan'] = svgBatang(P.bulanan.slice(0, akhirP + 1), BLN.slice(0, akhirP + 1), { w: 880, h: 400, hl: [], al: `Unit terjual bersih Permai Indah per bulan ${th}` });
  const pLalu = { booking: 0, batal: 0 }; [...P.aktif, ...P.batalBk].forEach(g => { if (P.tglJual(g) < th) { pLalu.booking++; if (g.status === 'Batal') pLalu.batal++; } });
  V['pm.batalLalu'] = pctS(pLalu.batal, pLalu.booking); V['pm.batalIni'] = pctS(pT.batal, pT.booking);
  V['pm.kohort'] = `${pLalu.batal}/${pLalu.booking} vs ${pT.batal}/${pT.booking}`;
  V['pm.belumAkad'] = P.kprJalan.length; V['pm.plafon'] = rpM(P.plafonJalan);
  const infoP = mP.leadInfo || {}; const agP = pT.trxRows.filter(g => tipePenjual(g, infoP) === 'agent').length; // dari transaksi Reserved + Booking
  V['pm.agentPct'] = pctS(agP, pT.trxRows.length); V['pm.trxN'] = pT.trxRows.length; V['pm.tersedia'] = Math.max(0, unitsPm - P.aktif.length);
  const b1 = Math.max(0, bulanIni - 3), b2 = bulanIni - 2; // dua bulan penuh terakhir
  const leadBulan = mm => ((prPm?.lead?.perBulan || []).find(x => x[0] === `${th}-${String(mm + 1).padStart(2, '0')}`) || [0, 0])[1];
  V['pm.insight'] = P.bulanan[b2] + P.bulanan[b1] < 2 * pT.bersih / bulanJalan
    ? `Penjualan ${BLN_PJG[b1]}–${BLN_PJG[b2]} mulai melambat, hanya <b>${P.bulanan[b1]} dan ${P.bulanan[b2]} unit</b>, padahal lead iklan tetap masuk ${leadBulan(b1)} dan ${leadBulan(b2)} per bulan.`
    : `Penjualan ${BLN_PJG[b1]}–${BLN_PJG[b2]} masih terjaga (<b>${P.bulanan[b1]} dan ${P.bulanan[b2]} unit</b>), dengan lead iklan masuk ${leadBulan(b1)} dan ${leadBulan(b2)} per bulan.`;

  // ===== Marketing =====
  const tB = mB.total || {}, tP = mP.total || {};
  Object.assign(V, {
    'mb.biaya': rpJt(tB.biaya || 0), 'mb.iklan': rpJt(tB.biayaIklan || 0), 'mb.offline': rpJt((tB.biaya || 0) - (tB.biayaIklan || 0)),
    'mb.lead': tB.lead || 0, 'mb.l2': `${tB.l2 || 0} (${pctS(tB.l2, tB.lead)})`, 'mb.datang': `${tB.datang || 0} (${pctS(tB.datang, tB.lead)})`,
    'mb.booking': `${tB.booking || 0} · ${rpM(tB.nilai || 0)}`, 'mb.cpl': rpRb((tB.biaya || 0) / Math.max(1, tB.leadB || tB.lead || 1)),
    'mb.perBooking': tB.bookingB ? `${rpJt(tB.biaya / tB.bookingB, 0)} · ${pct1(tB.biaya, tB.nilaiB)} nilai` : 'belum ada',
    'mp.biaya': rpJt(tP.biaya || 0), 'mp.lead': tP.lead || 0, 'mp.l2': `${tP.l2 || 0} (${pctS(tP.l2, tP.lead)})`, 'mp.datang': `${tP.datang || 0} (${pctS(tP.datang, tP.lead)})`,
    'mp.booking': `${tP.booking || 0} · ${tP.nilai >= 1e9 ? rpM(tP.nilai) : rpJt(tP.nilai || 0, 0)}`, 'mp.cpl': rpRb((tP.biaya || 0) / Math.max(1, tP.leadB || tP.lead || 1)),
    'mp.perBooking': tP.bookingB && kanalP('Meta').booking ? `${rpJt(tP.biaya / tP.bookingB, 0)}` : 'belum ada dari iklan',
    'mb.sejak': bulanNama(mB.bulanBiayaPertama), 'mp.sejak': bulanNama(mP.bulanBiayaPertama),
  });
  function kanalP(s) { return (mP.kanal || []).find(k => k.kanal.includes(s)) || {}; }
  function bulanNama(b) { return b ? BLN[Number(b.slice(5, 7)) - 1] : '-'; }
  // Grafik lead ikut bulan berjalan (live); rata-rata budget tetap memakai bulan yang sudah penuh
  const akhirBulanIni = hariIni === new Date(Date.UTC(Number(th), bulanIni, 0)).toISOString().slice(0, 10);
  const penuh = x => x.bulan < hariIni.slice(0, 7) || (akhirBulanIni && x.bulan === hariIni.slice(0, 7));
  const blnGrafik = (mB.bulan || []).filter(x => x.bulan >= (mB.bulanBiayaPertama || '9999') && x.bulan <= hariIni.slice(0, 7));
  const blnPenuh = blnGrafik.filter(penuh);
  V['mb.grafik'] = svgGanda(blnGrafik.map(x => x.lead), blnGrafik.map(x => x.l2), blnGrafik.map(x => BLN[Number(x.bulan.slice(5, 7)) - 1]), { al: 'Lead marketing dan lead berkualitas Bio District per bulan' });
  const puncak = blnGrafik.reduce((a, x) => (x.lead > (a?.lead ?? -1) ? x : a), null), awal = blnGrafik[0], terakhir = blnGrafik[blnGrafik.length - 1];
  V['mb.puncakLead'] = puncak?.lead || 0; V['mb.puncakBulan'] = puncak ? BLN_PJG[Number(puncak.bulan.slice(5, 7)) - 1] : '-';
  // Pembanding: rata-rata semester pertama (Jan–Jun) bila data biaya sudah tercatat sejak awal tahun; selain itu bulan pertama
  const smt1 = blnGrafik.filter(x => x.bulan.slice(0, 4) === th && x.bulan.slice(5, 7) <= '06');
  const dasar = smt1.length >= 2 ? smt1 : (awal ? [awal] : []);
  const dLead = dasar.reduce((a, x) => a + x.lead, 0), dL2 = dasar.reduce((a, x) => a + x.l2, 0), nD = Math.max(1, dasar.length);
  V['mb.kaliLead'] = dasar.length ? kali(puncak.lead, dLead / nD) : '-';
  V['mb.awalBulan'] = smt1.length >= 2 ? `rata-rata ${BLN[Number(smt1[0].bulan.slice(5, 7)) - 1]}–${BLN[Number(smt1[smt1.length - 1].bulan.slice(5, 7)) - 1]}` : awal ? BLN_PJG[Number(awal.bulan.slice(5, 7)) - 1] : '-';
  V['mb.kaliL2'] = dasar.length && terakhir ? kali(terakhir.l2, dL2 / nD) : '-';
  V['mb.rasioAwal'] = dasar.length ? pctS(dL2, dLead) : '-'; V['mb.rasioAkhir'] = terakhir ? pctS(terakhir.l2, terakhir.lead) : '-';
  V['mb.judul'] = (terakhir && dLead && terakhir.l2 / Math.max(1, terakhir.lead) < dL2 / dLead ? 'Lead mencapai puncaknya, tapi kualitasnya justru turun' : 'Lead mencapai puncaknya, dan kualitasnya ikut naik');

  // Kanal Bio
  const kn = (mB.kanal || []).filter(k => k.lead > 0 || k.biaya > 0);
  const totBiayaK = kn.reduce((a, k) => a + (k.biaya || 0), 0);
  const mahal = [...kn].sort((a, b) => b.biaya - a.biaya)[0] || {}, laris = [...kn].sort((a, b) => b.booking - a.booking || b.nilai - a.nilai)[0] || {};
  const namaK = k => String(k || '').replace('Media offline (banner/billboard)', 'Banner / billboard').replace('Meta Ads (FB/IG)', 'Meta Ads (FB/IG)');
  V['kanal.judul'] = mahal.kanal ? `${namaK(mahal.kanal).replace(' (FB/IG)', '')} termahal, ${(mahal.booking || 0) >= (laris.booking || 0) ? 'sekaligus yang paling produktif' : 'tapi bukan yang paling produktif'}` : 'Kinerja kanal marketing';
  const cat = k => { if (k.biaya > 0 && k.lead && k.datang / k.lead >= 0.4) return `${pctS(k.datang, k.lead)} lead datang ke lokasi`;
    if (k.biaya > 0) return `${k === mahal ? pctS(k.biaya, totBiayaK) + ' biaya · ' : ''}±${rpRb(k.biaya / Math.max(1, k.leadB || k.lead))}/lead`;
    if (/website/i.test(k.kanal) && mB.web) return `${ribu(mB.web.sesi || 0)} sesi web, ${ribu(mB.web.konversi || 0)} konversi`;
    return k.booking ? 'tanpa biaya media' : 'tanpa biaya media'; };
  V['kanal.baris'] = [...kn].sort((a, b) => b.biaya - a.biaya || b.booking - a.booking || b.lead - a.lead).slice(0, 6).map(k => `<tr${k === laris && k.booking ? ' class="rk-hl"' : ''}><td class="rk-b">${esc(namaK(k.kanal))}</td><td class="rk-r">${k.biaya ? rpJt(k.biaya) : '—'}</td><td class="rk-r">${k.lead}</td><td class="rk-r">${k.l2}</td><td class="rk-r">${k.datang}</td><td class="rk-r${k.booking ? ' rk-b' : ''}">${k.booking ? `${k.booking} · ${rpM(k.nilai)}` : '0'}</td><td>${esc(cat(k))}</td></tr>`).join('');
  const ig = kn.find(k => /instagram organik/i.test(k.kanal)) || { lead: 0, l2: 0, booking: 0, nilai: 0, datang: 0 };
  const go = kn.find(k => /google/i.test(k.kanal)) || { biaya: 0, lead: 0, l2: 0, booking: 0, leadB: 0 };
  const me = kn.find(k => /meta/i.test(k.kanal)) || { biaya: 0, lead: 0, l2: 0, booking: 0, nilai: 0, leadB: 0 };
  const off = kn.find(k => /offline/i.test(k.kanal)) || { biaya: 0 };
  const meP = kanalP('Meta');
  Object.assign(V, {
    'ig.booking': ig.booking, 'ig.nilai': rpM(ig.nilai), 'ig.lead': ig.lead, 'ig.l2': ig.l2, 'ig.l2Pct': pctS(ig.l2, ig.lead), 'ig.datang': ig.datang,
    'mkt.booking': tB.booking || 0, 'go.biaya': rpJt(go.biaya), 'go.share': pctS(go.biaya, totBiayaK), 'go.cpl': '±' + rpRb(go.biaya / Math.max(1, go.leadB || go.lead)),
    'go.lead': go.lead, 'go.l2': go.l2, 'go.l2Pct': pctS(go.l2, go.lead), 'go.booking': go.booking,
    'me.cpl': '±' + rpRb(me.biaya / Math.max(1, me.leadB || me.lead)), 'me.lead': me.lead, 'me.l2': me.l2, 'me.l2Pct': pctS(me.l2, me.lead), 'me.booking': me.booking ? `${me.booking} · ${rpM(me.nilai)}` : '0',
    'meP.cpl': '±' + rpRb((meP.biaya || 0) / Math.max(1, meP.leadB || meP.lead || 1)), 'meP.lead': meP.lead || 0, 'meP.l2': meP.l2 || 0, 'meP.datang': meP.datang || 0, 'meP.booking': meP.booking || 0, 'meP.biaya': rpJt(meP.biaya || 0),
    'kali.kualitas': (me.l2 / Math.max(1, me.lead)) ? desimal(Math.round((ig.l2 / Math.max(1, ig.lead)) / (Math.max(me.l2 / Math.max(1, me.lead), go.l2 / Math.max(1, go.lead)) || 1)), 0) + '×' : '-',
    'w.go': Math.round(640 * go.biaya / Math.max(1, go.leadB || go.lead) / Math.max(1, go.biaya / Math.max(1, go.leadB || go.lead))),
    'w.me': Math.max(6, Math.round(640 * (me.biaya / Math.max(1, me.leadB || me.lead)) / Math.max(1, go.biaya / Math.max(1, go.leadB || go.lead)))),
    'w.meP': Math.max(6, Math.round(640 * ((meP.biaya || 0) / Math.max(1, meP.leadB || meP.lead || 1)) / Math.max(1, go.biaya / Math.max(1, go.leadB || go.lead)))),
  });
  // Kualitas lead per platform (FB vs IG iklan vs IG organik vs Google), Bio & Permai
  const pfB = mB.platform || {}, pfP = mP.platform || {}, nol = { lead: 0, l2: 0, booking: 0, drop: 0 };
  const selPf = o => o && o.lead ? `${pctS(o.l2, o.lead)} · ${o.booking ? o.booking + ' booking' : '0'}` : '—';
  ['igOrg', 'igAds', 'fb', 'go'].forEach(k => { V[`pf.bio.${k}`] = selPf(pfB[k]); V[`pf.pm.${k}`] = selPf(pfP[k]); });
  { const ia = pfB.igAds || nol, fb = pfB.fb || nol, fp = pfP.fb || nol, ip = pfP.igAds || nol;
    const qa = ia.l2 / Math.max(1, ia.lead), qf = fb.l2 / Math.max(1, fb.lead);
    const kali = r => r >= 2 ? String(Math.round(r)) : desimal(Math.round(r * 10) / 10, 1);
    const t1 = ia.lead && fb.lead ? (qa >= qf * 1.2 ? `Iklan IG Bio <b>${kali(qa / Math.max(qf, 0.001))}× lebih berkualitas</b>`
      : qf >= qa * 1.2 ? `Iklan Facebook Bio <b>${kali(qf / Math.max(qa, 0.001))}× lebih berkualitas</b>` : 'Kualitas lead iklan IG dan Facebook Bio kurang lebih sama') : '';
    const pv = fp.lead >= ip.lead ? ['Facebook', fp] : ['Instagram', ip];
    const t2 = pv[1].lead ? ` Di Permai, ${pv[0]} unggul jumlah lead, tapi ${pctS(pv[1].drop, pv[1].lead)} di antaranya Cold/Drop.` : '';
    V['pf.t1'] = t1; V['pf.t2'] = t2;
    V['pf.teks'] = ((t1 ? t1 + '.' : '') + t2).trim() || '-'; }
  // Biaya Meta dibagi per platform memakai porsi belanja per penempatan (Meta API); lead & lead berkualitas dari CRM (sumber lead)
  { const bagi = (m, total) => { const p = m.penempatan; return p && p.total > 0 && total > 0 ? { fb: total * p.facebook / p.total, ig: total * p.instagram / p.total } : null; };
    const bB = bagi(mB, me.biaya || 0), bP = bagi(mP, meP.biaya || 0);
    const per = (b, n) => b != null && n > 0 ? b / n : null;
    const nilai = { goB: per(go.biaya, go.leadB || go.lead), igB: per(bB?.ig, pfB.igAds?.lead), fbB: per(bB?.fb, pfB.fb?.lead), igP: per(bP?.ig, pfP.igAds?.lead), fbP: per(bP?.fb, pfP.fb?.lead) };
    const mx = Math.max(1, ...Object.values(nilai).filter(v => v != null));
    Object.entries(nilai).forEach(([k, v]) => { V[`cpl.${k}`] = v != null ? '±' + rpRb(v) : '-'; V[`w.${k}`] = v != null ? Math.max(6, Math.round(600 * v / mx)) : 0; });
    const qIg = per(bB?.ig, pfB.igAds?.l2), qFb = per(bB?.fb, pfB.fb?.l2);
    V['cpq.igB'] = qIg != null ? '±' + rpRb(qIg) : '-'; V['cpq.fbB'] = qFb != null ? '±' + rpRb(qFb) : '-';
    if (qIg != null && qFb != null && V['pf.t1']) V['pf.teks'] = (V['pf.t1'] + `, ${(qIg > qFb) === V['pf.t1'].startsWith('Iklan IG') ? 'tapi' : 'dan'} per lead berkualitas IG <b>${V['cpq.igB']}</b> vs Facebook <b>${V['cpq.fbB']}</b>.` + V['pf.t2']).trim();
    V['pf.adaBiaya'] = bB ? '1' : ''; }
  const ko = mB.konten || {}, fmt = (ko.perFormat || []).find(f => /reel|video/i.test(f.format)) || { n: 0, reach: 0 };
  const sejakK = (ko.perBulan || []).find(x => x.n > 0);
  Object.assign(V, { 'kt.n': ko.n || 0, 'kt.sejak': sejakK ? BLN_PJG[Number(sejakK.bulan.slice(5, 7)) - 1] : '-', 'kt.reelsN': pctS(fmt.n, ko.n), 'kt.reelsReach': pctS(fmt.reach, ko.reach),
    'kt.er': desimal(Math.round((ko.er || 0) * 1000) / 10, 1) + '%', 'kt.fAwal': ribu(ko.follower?.awal || 0), 'kt.fKini': ribu(ko.follower?.kini || 0),
    // Periode konten mengikuti data CRM: Jan s.d. hari ini bila sudah tersinkron sejak Januari
    'kt.periode': sejakK && sejakK.bulan > `${th}-01` ? `sejak ${BLN_PJG[Number(sejakK.bulan.slice(5, 7)) - 1]}` : `Jan–${V.perPendek}`,
    'kt.kodeKonten': ko.leadKonten > 0
      ? `${ko.leadKonten} lead sudah terlacak lewat kode konten di CRM; tinggal dipakai rutin di posting, link bio &amp; WA`
      : 'CRM sudah punya kode konten untuk melacak lead per konten; tinggal dipakai rutin di posting, link bio &amp; WA' });

  // Funnel & serah terima
  const fB = prBio?.funnel || {}, fP = prPm?.funnel || {}, sB = mB.serah || {}, sP = mP.serah || {};
  Object.assign(V, {
    'fb.masuk': fB.masuk || 0, 'fb.dioper': fB.dioper || 0, 'fb.datang': `${fB.datang || 0} (${pctS(fB.datang, fB.masuk)})`, 'fb.reserved': fB.reserved || 0, 'fb.booking': `${fB.booking || 0} (${pct1(fB.booking, fB.masuk)})`,
    'fp.masuk': fP.masuk || 0, 'fp.dioper': fP.dioper || 0, 'fp.datang': `${fP.datang || 0} (${pct1(fP.datang, fP.masuk)})`, 'fp.reserved': fP.reserved || 0, 'fp.booking': `${fP.booking || 0} (${pct1(fP.booking, fP.masuk)})`,
    'sb.dioper': sB.dioper || 0, 'sb.balas': `${sB.membalas || 0} (${pctS(sB.membalas, sB.dioper)})`, 'sb.l2': sB.l2 || 0, 'sb.datang': sB.datang || 0, 'sb.booking': sB.booking || 0,
    'sp.dioper': sP.dioper || 0, 'sp.balas': `${sP.membalas || 0} (${pctS(sP.membalas, sP.dioper)})`, 'sp.l2': sP.l2 || 0, 'sp.datang': sP.datang || 0, 'sp.booking': sP.booking || 0,
    'sb.balasPct': pctS(sB.membalas, sB.dioper), 'sb.diamPct': pctS((sB.dioper || 0) - (sB.membalas || 0), sB.dioper),
    'fb.datangN': fB.datang || 0, 'fb.visitPct': pctS(fB.datang, fB.masuk), 'fp.visitPct': pct1(fP.datang, fP.masuk), 'pm.viaLead': fP.booking || 0,
  });
  const drop = (prPm?.lead?.alasanDrop || []).filter(x => !/riwayat/i.test(x[0])).slice(0, 2);
  V['pm.drop'] = drop.map(([a, n]) => `“${esc(a.toLowerCase())}” (${n})`).join(' dan ') || '—';
  const spanduk = ((prBio?.visitor?.perInfo || []).find(x => /banner|spanduk/i.test(x[0])) || [0, 0])[1];
  V['vis.spanduk'] = spanduk; V['vis.total'] = prBio?.visitor?.total || 0;

  // Budget: porsi biaya kanal Bio
  const porsi = [[/google/i, 'Google Ads', '#8FA59A', '#0E2620'], [/meta/i, 'Meta Ads', '#2F7A55', '#F6F2E8'], [/offline/i, 'Offline', '#C9A24A', '#0E2620']]
    .map(([re, l, bg, fg]) => ({ l, bg, fg, b: kn.filter(k => re.test(k.kanal)).reduce((a, k) => a + k.biaya, 0) })).filter(x => x.b > 0);
  let sisaW = 1664; V['budget.bar'] = porsi.map((x, i) => { const w = i === porsi.length - 1 ? sisaW : Math.round(1664 * x.b / Math.max(1, totBiayaK)); sisaW -= w;
    return `<div style="width:${w}px;background:${x.bg};display:flex;align-items:center;padding-left:20px;"><p class="rk-small" style="color:${x.fg};font-weight:700;">${x.l} ${pctS(x.b, totBiayaK)}</p></div>`; }).join('');
  const empat = blnPenuh.slice(-4); V['budget.rata'] = rpJt(empat.reduce((a, x) => a + x.biaya, 0) / Math.max(1, empat.length), 0);
  const blnP = (mP.bulan || []).filter(x => x.bulan >= (mP.bulanBiayaPertama || '9999') && x.bulan <= hariIni.slice(0, 7) && penuh(x));
  V['budget.rataPm'] = rpJt(blnP.reduce((a, x) => a + x.biaya, 0) / Math.max(1, blnP.length), 0);
  V['budget.periode'] = empat.length ? `${BLN[Number(empat[0].bulan.slice(5, 7)) - 1]}–${BLN[Number(empat[empat.length - 1].bulan.slice(5, 7)) - 1]}` : '-';

  // Target & KPI
  const rata = bT.bersih ? bT.nilai / bT.bersih : 0, rataP = pT.bersih ? pT.nilai / pT.bersih : 185e6;
  const sj = V['bio.siapJual'], av = V['pm.tersedia'];
  // Target realistis: diatur manual (Laporan Bulanan · 🎯 Target) atau usulan otomatis (Bio 15 unit, Permai = laju tahun ini)
  const TARGET_BASE_BIO = targetBase.bio ?? TARGET_BASE_BIO_DEF, basePm = targetBase.pm ?? pT.bersih;
  Object.assign(V, {
    'tg.baseBio': TARGET_BASE_BIO, 'tg.baseBioNilai': '±' + rpM1(TARGET_BASE_BIO * rata).replace('Rp', 'Rp'), 'tg.strBio': sj, 'tg.strBioNilai': '±' + rpM1(sj * rata),
    'tg.lajuBase': desimal(TARGET_BASE_BIO / 12, 2) + ' unit', 'tg.lajuStr': desimal(Math.round(sj / 12 * 10) / 10, 1) + ' unit',
    'tg.basePm': basePm, 'tg.basePmNilai': '±' + rpM1(basePm * rataP), 'tg.strPm': av, 'tg.strPmNilai': '±' + rpM1(av * rataP),
    'tg.baseUnit': TARGET_BASE_BIO + basePm, 'tg.strUnit': sj + av,
    'tg.baseTot': '±Rp' + Math.round((TARGET_BASE_BIO * rata + basePm * rataP) / 1e9) + ' M', 'tg.strTot': '±Rp' + Math.round((sj * rata + av * rataP) / 1e9) + ' M',
    'tg.kaliBio': desimal(Math.round(TARGET_BASE_BIO / 12 / Math.max(0.01, bT.bersih / bulanJalan) * 10) / 10, 1) + '×',
    'tg.rataBio': rpM(rata), 'tg.rataPm': rataP >= 1e9 ? rpM(rataP) : rpJt(rataP, 0),
  });
  return V;
}

// ---------- isi template ----------
// {{kunci}} diganti nilai V (teks/HTML dari server). Teks yang diedit user (data-k) menggantikan isi elemen dan tidak lagi otomatis.
// Penanda kalimat yang DIHAPUS di slide (Report Sales, Report Marketing, Presentasi Project, Presentasi Rakor).
// Elemen tetap ada (berisi teks otomatis) dengan data-hapus — disembunyikan saat tampil/PDF, tampil pudar dicoret di mode edit supaya bisa dikembalikan.
export const HAPUS = '[[hapus]]';
export const catatanDari = (v, auto) => v === HAPUS ? '' : (v ?? auto);
// Semua kalimat bisa diedit/dihapus: <p>, <li>, <h1>–<h3> yang belum punya data-k diberi kunci otomatis "<id>-x.<n>"
// (urut kemunculan di slide). Angka besar (.rk-num) & isi grafik tidak ikut.
export function kunciOtomatis(html, id) {
  let n = 0;
  return String(html).replace(/<(p|li|h1|h2|h3)(\s[^>]*)?>/g, (m, tag, attr = '') => {
    if (/\sdata-k=/.test(attr) || /class="[^"]*\brk-num\b/.test(attr)) return m;
    return `<${tag} data-k="${id}-x.${++n}"${attr}>`;
  });
}
export function isiTemplate(html, V, teks = {}) {
  let h = html.replace(/\{\{([\w.]+)\}\}/g, (_, k) => (V[k] ?? '—'));
  h = h.replace(/<(h1|h2|h3|p|li)([^>]*?)\sdata-k="([^"]+)"([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, a1, k, a2, isi) => {
    if (teks[k] == null) return m;
    if (teks[k] === HAPUS) return `<${tag}${a1} data-k="${k}" data-ubah="1" data-hapus="1"${a2}>${isi}</${tag}>`;
    return `<${tag}${a1} data-k="${k}" data-ubah="1"${a2}>${esc(teks[k]).replace(/\n/g, '<br>')}</${tag}>`;
  });
  return h;
}
