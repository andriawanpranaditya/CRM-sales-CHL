// ===== Target lead tahunan — dihitung mundur dari target penjualan memakai konversi nyata tahun dasar =====
// Dipakai Laporan Bulanan (per project) dan Presentasi Rakor (Bio & Permai).
// Alur hitung (per tahun, lalu dibagi 12 bulan):
//   Booking bersih (target unit)  ← Reserved/Booking baru masuk × (booking bersih ÷ transaksi masuk tahun dasar)
//   Reserved/Booking masuk        ← visitor × (transaksi masuk ÷ visitor tahun dasar)
//   Visitor                       ← lead × (visitor ÷ lead tahun dasar)
//   Lead berkualitas              = lead × (lead berkualitas ÷ lead tahun dasar)
// Lantai: target lead per bulan tidak boleh di bawah laju 3 bulan penuh terakhir tahun dasar (laju saat iklan aktif),
//   dan target visitor = lead × KPI lead → kunjungan (bila konversi tahun dasar di bawah KPI). Janji temu = visitor ÷ tingkat datang janji.
// Semua angka dasar diambil dari CRM (lead bukan impor, visitor menu Janjian & Visitor, transaksi aktif — aturan sama dengan Laporan Bulanan).

export const TAHUN_RENCANA = 2027;                                  // tahun target pertama (Raker akhir 2026)
export const KPI_VISIT = { 'BIO DISTRICT': 0.2, 'PERMAI INDAH': 0.05 }; // KPI lead → kunjungan (slide KPI Rakor)
export const TARGET_DEFAULT_BIO = 15;                               // sama dengan usulan target base Bio di Rakor
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ang = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const des = (n, d = 1) => (Number(n) || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
const pc = (x, d = 0) => (x == null || !isFinite(x) ? '—' : (x * 100).toLocaleString('id-ID', { maximumFractionDigits: d }) + '%');
const rp = n => { const v = Number(n) || 0; return v >= 1e9 ? 'Rp' + des(v / 1e9, 2) + ' M' : v >= 1e6 ? 'Rp' + des(v / 1e6, 1) + ' jt' : 'Rp' + ang(v / 1e3) + ' rb'; };
const bagi = (a, b) => (b > 0 ? a / b : null);
const naik = (n, kel = 1) => Math.ceil((Number(n) || 0) / kel - 1e-9) * kel;

// Bagi total tahunan ke 12 bulan dengan pembulatan kumulatif (jumlah 12 bulan = total)
export function bagiBulan(total) {
  const t = Math.max(0, Math.round(total)); const out = [];
  for (let i = 0; i < 12; i++) out.push(Math.round(t * (i + 1) / 12) - Math.round(t * i / 12));
  return out;
}

// Target unit per project & tahun: tersimpan di settings 'target_tahunan' { "2027": { "BIO DISTRICT": 15, ... } }
export async function ambilTargetTahunan(sql) {
  try { const r = await sql`SELECT items FROM settings WHERE key = 'target_tahunan'`; return r[0]?.items && typeof r[0].items === 'object' ? r[0].items : {}; } catch { return {}; }
}
export async function simpanTargetTahunan(sql, tahun, project, unit) {
  const semua = await ambilTargetTahunan(sql);
  const th = String(tahun); semua[th] = { ...(semua[th] || {}) };
  if (unit == null || unit === '') delete semua[th][project]; else semua[th][project] = Math.max(0, Math.min(9999, Math.round(Number(unit) || 0)));
  const v = JSON.stringify(semua);
  await sql`INSERT INTO settings (key, items) VALUES ('target_tahunan', ${v}) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`;
  return semua;
}
// Rencana lead per kanal (mix) per project & tahun: settings 'mix_kanal' { "2027": { "BIO DISTRICT": { "Instagram organik": { lead: 25, cpl: null }, ... } } }
// lead = lead per bulan; cpl = biaya per lead rencana (kosong = biaya per lead tahun dasar). Tidak diisi = pola kanal tahun dasar (otomatis).
export const KANAL_PILIHAN = ['Meta Ads (FB/IG)', 'Google Ads', 'Instagram organik', 'TikTok', 'Media offline (banner/billboard)', 'Pameran / event', 'Referral / agent', 'Website', 'Marketplace properti', 'WhatsApp langsung'];
export async function ambilMixKanal(sql) {
  try { const r = await sql`SELECT items FROM settings WHERE key = 'mix_kanal'`; return r[0]?.items && typeof r[0].items === 'object' ? r[0].items : {}; } catch { return {}; }
}
export async function simpanMixKanal(sql, tahun, project, mix) {
  const semua = await ambilMixKanal(sql), th = String(tahun); semua[th] = { ...(semua[th] || {}) };
  const bersih = {};
  if (mix && typeof mix === 'object') Object.entries(mix).slice(0, 30).forEach(([k, v]) => {
    const kanal = String(k).slice(0, 60).trim(); if (!kanal) return;
    const lead = Math.max(0, Math.min(5000, Number(v?.lead) || 0)), c = v?.cpl === '' || v?.cpl == null ? null : Math.max(0, Math.min(1e9, Number(v.cpl) || 0));
    if (lead > 0 || c != null) bersih[kanal] = { lead: Math.round(lead * 10) / 10, cpl: c };
  });
  if (Object.keys(bersih).length) semua[th][project] = bersih; else delete semua[th][project];
  await sql`INSERT INTO settings (key, items) VALUES ('mix_kanal', ${JSON.stringify(semua)}) ON CONFLICT (key) DO UPDATE SET items = EXCLUDED.items`;
  return semua;
}
// Default bila belum diisi: Bio = usulan Rakor; project lain = mempertahankan penjualan bersih tahun dasar (disetahunkan bila data belum 11 bulan)
export function targetDefault(project, dasar) {
  if (/bio/i.test(project)) return TARGET_DEFAULT_BIO;
  const b = dasar?.r?.booking || 0, bln = dasar?.bulan || 12;
  return Math.max(1, Math.round(bln >= 11 ? b : b * 12 / Math.max(1, bln)));
}

// Rata-rata 3 bulan penuh terakhir tahun dasar (bulan berjalan yang belum selesai tidak dihitung)
export function lajuTerakhir(dasar, n = 3) {
  const s = String(dasar?.sampai || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number), akhir = new Date(Date.UTC(y, m, 0)).getUTCDate();
  let ky = y, km = d >= akhir ? m : m - 1; const bulan = [];
  for (let i = 0; i < n && km >= 1; i++) { bulan.unshift(`${ky}-${String(km).padStart(2, '0')}`); km--; }
  if (!bulan.length) return null;
  const pb = Object.fromEntries((dasar?.perBulan || []).map(x => [x.bulan, x]));
  const rata = k => bulan.reduce((a, b) => a + (Number(pb[b]?.[k]) || 0), 0) / bulan.length;
  const nm = b => BLN[Number(b.slice(5, 7)) - 1];
  return { bulan, lead: rata('lead'), l2: rata('l2'), visitor: rata('visitor'),
    label: bulan.length > 1 ? `${nm(bulan[0])}–${nm(bulan[bulan.length - 1])} ${bulan[0].slice(0, 4)}` : `${nm(bulan[0])} ${bulan[0].slice(0, 4)}` };
}

// ---------- hitung kebutuhan ----------
export function hitungTargetLead(dasar, { target, project, tahun, sumberTarget = 'default', mix = null }) {
  const r = dasar?.r || {}, bln = Math.max(0.5, dasar?.bulan || 12);
  const rasio = {
    l2: bagi(r.leadL2, r.lead),           // lead berkualitas per lead
    visit: bagi(r.visitor, r.lead),       // visitor per lead
    deal: bagi(r.deal, r.visitor),        // Reserved/Booking masuk per visitor
    bersih: r.deal ? Math.min(1, r.booking / r.deal) : null, // booking bersih per transaksi masuk (sisanya batal / Reserved tidak naik)
    janji: bagi(r.janji, r.visitor),      // janji temu dibuat per visitor
    datangJanji: bagi(r.janjiDatang, r.janji), // tingkat datang janji temu
    agent: bagi(r.bookingAgent, r.booking), agentVisit: bagi(r.visitorAgent, r.visitor),
    mktVisit: bagi(r.datangMkt, r.visitor),
    respon: bagi(r.responTepat, r.responSelesai),
  };
  const cukup = !!(rasio.visit && rasio.deal && rasio.bersih);
  const N = Math.max(0, Number(target) || 0);
  const kpi = KPI_VISIT[project] || null;
  const laju = lajuTerakhir(dasar);
  const showUp = Math.min(1, Math.max(0.4, rasio.datangJanji || 0.7));   // janji temu yang benar-benar datang
  let hitung = null;
  const tahunan = cukup ? (() => {
    const deal = N / rasio.bersih, visitorH = deal / rasio.deal, leadH = visitorH / rasio.visit;
    hitung = { lead: leadH, visitor: visitorH };
    const lead = Math.max(leadH, laju ? laju.lead * 12 : 0);              // tidak turun dari laju 3 bulan terakhir
    const visitDasar = Math.max(visitorH, lead * rasio.visit);            // visitor dengan konversi tahun dasar (dasar rencana kanal)
    const visitor = Math.max(visitDasar, lead * Math.max(rasio.visit, kpi || 0)); // target kunjungan = KPI lead → kunjungan
    return { booking: N, deal, visitor, visitDasar, lead, l2: lead * (rasio.l2 || 0), janji: visitor / showUp };
  })() : null;
  const lantai = !!(tahunan && hitung && tahunan.lead > hitung.lead + 0.5);
  const pakaiKpi = !!(tahunan && kpi && rasio.visit < kpi);
  // Skenario perbaikan (hanya bila target lead masih dari hitung mundur): lead → kunjungan naik ke KPI
  const perbaikan = tahunan && !lantai && pakaiKpi ? { visit: kpi, lead: hitung.visitor / kpi, l2: hitung.visitor / kpi * (rasio.l2 || 0) } : null;
  const rataDasar = { lead: r.lead / bln, l2: r.leadL2 / bln, visitor: r.visitor / bln, deal: r.deal / bln, booking: r.booking / bln, janji: (r.janji || 0) / bln };
  const perBulan = tahunan ? Object.fromEntries(['lead', 'l2', 'visitor', 'deal', 'booking', 'janji'].map(k => [k, bagiBulan(tahunan[k])])) : null;
  // Porsi agent & sales in-house (dari Booking tahun dasar)
  const unitAgent = Math.round(N * (rasio.agent || 0)), unitInhouse = N - unitAgent;
  const nSales = Math.max(1, dasar?.nSales || 1);
  // Lead marketing semuanya dipegang sales in-house; visitor per sales minimal KPI dari lead-nya; janji ≥ visitor (÷ tingkat datang)
  const perSales = tahunan ? (() => {
    const lead = tahunan.lead / 12 / nSales;
    const visitor = Math.max(tahunan.visitor * (1 - (rasio.agentVisit || 0)) / 12 / nSales, lead * Math.max(rasio.visit, kpi || 0));
    return { lead, visitor, janji: visitor / showUp, deal: tahunan.deal * (1 - (rasio.agent || 0)) / 12 / nSales, booking: unitInhouse / 12 / nSales };
  })() : null;
  const kanal = rencanaKanal(dasar, tahunan, mix);
  const T = { project, tahun: Number(tahun), tahunDasar: dasar?.tahun, dasarDari: dasar?.dari, dasarSampai: dasar?.sampai, bulanDasar: bln,
    target: N, sumberTarget, cukup, rasio, rataDasar, tahunan, perBulan, perbaikan, kpi, hitung, laju, lantai, pakaiKpi, showUp, unitAgent, unitInhouse, nSales, perSales, kanal,
    dasarPerBulan: dasar?.perBulan || [], alasanDrop: dasar?.alasanDrop || [], r };
  T.aksi = rencanaAksi(T);
  return T;
}

// Rencana lead per kanal marketing: visitor yang dibutuhkan dari marketing dibagi menurut porsi kunjungan tiap kanal di tahun dasar,
// lalu dihitung balik lead yang dibutuhkan memakai tingkat kunjungan kanal itu sendiri (kanal yang leadnya jarang datang butuh lead lebih banyak).
function rencanaKanal(dasar, tahunan, mix = null) {
  const kn = (dasar?.kanal || []).filter(k => k.lead > 0 || k.biaya > 0);
  const r0 = dasar?.r || {};
  const butuhMkt = tahunan ? tahunan.lead * (r0.lead ? Math.min(1, (r0.leadMkt || 0) / r0.lead) : 1) : 0; // lead marketing yang dibutuhkan setahun
  const totDatang = kn.reduce((a, k) => a + (k.datang || 0), 0);
  const visitMkt = tahunan ? (tahunan.visitDasar ?? tahunan.visitor) * Math.min(1, bagi(dasar.r.datangMkt, dasar.r.visitor) || 0) : 0;
  const baris = kn.map(k => {
    const rv = bagi(k.datang, k.lead), q = bagi(k.l2, k.lead), cpl = bagi(k.biaya, k.lead), cpv = bagi(k.biaya, k.datang);
    const porsi = totDatang ? (k.datang || 0) / totDatang : 0;
    const visitor = visitMkt * porsi, lead = rv ? visitor / rv : 0;
    return { kanal: k.kanal, dasar: { lead: k.lead, l2: k.l2, datang: k.datang, booking: k.booking, biaya: k.biaya }, rv, q, cpl, cpv, porsi, visitor, lead, l2: lead * (q || 0), biaya: cpl ? lead * cpl : 0 };
  }).sort((a, b) => b.visitor - a.visitor || b.dasar.lead - a.dasar.lead);
  const berbayar = baris.filter(b => b.dasar.biaya > 0 && b.dasar.datang > 0);
  const efisien = [...berbayar].sort((a, b) => a.cpv - b.cpv)[0] || null;
  const mahal = berbayar.length > 1 ? [...berbayar].sort((a, b) => b.cpv - a.cpv)[0] : null;
  const boros = baris.filter(b => b.dasar.biaya > 0 && !b.dasar.datang && b.dasar.lead >= 5);
  const total = { lead: baris.reduce((a, b) => a + b.lead, 0), l2: baris.reduce((a, b) => a + b.l2, 0), biaya: baris.reduce((a, b) => a + b.biaya, 0) };
  const hasil = { baris, visitMkt, total, efisien, mahal: mahal && mahal !== efisien ? mahal : null, boros, butuhMkt, mix: false };
  const M = mix && typeof mix === 'object' && Object.keys(mix).length ? mix : null;
  if (!tahunan || !M) return hasil;
  // Mix manual: lead per kanal diatur sendiri; visitor = lead × tingkat kunjungan kanal tahun dasar; budget = lead × biaya per lead (rencana atau tahun dasar)
  const semua = [...new Set([...baris.map(b => b.kanal), ...Object.keys(M)])];
  const bm = semua.map(nama => {
    const b = baris.find(x => x.kanal === nama), m = M[nama] || {};
    const lead = (Number(m.lead) || 0) * 12, cpl = m.cpl != null ? Number(m.cpl) : b?.cpl ?? null;
    return { kanal: nama, dasar: b?.dasar || { lead: 0, l2: 0, datang: 0, booking: 0, biaya: 0 }, rv: b?.rv ?? null, q: b?.q ?? null, cpl, cplDasar: b?.cpl ?? null, cpv: b?.cpv ?? null,
      oto: { lead: b?.lead || 0, biaya: b?.biaya || 0 }, lead, visitor: lead * (b?.rv || 0), l2: lead * (b?.q || 0), biaya: cpl ? lead * cpl : 0, cplRencana: m.cpl != null };
  }).sort((a, b) => b.lead - a.lead || b.dasar.lead - a.dasar.lead);
  const vm = bm.reduce((a, b) => a + b.visitor, 0);
  bm.forEach(b => { b.porsi = vm ? b.visitor / vm : 0; });
  return { ...hasil, baris: bm, visitMkt: vm, mix: true, otomatis: { ...total, visitMkt },
    total: { lead: bm.reduce((a, b) => a + b.lead, 0), l2: bm.reduce((a, b) => a + b.l2, 0), biaya: bm.reduce((a, b) => a + b.biaya, 0) },
    efisien: bm.find(b => b.kanal === hasil.efisien?.kanal) || hasil.efisien, mahal: bm.find(b => b.kanal === hasil.mahal?.kanal) || hasil.mahal };
}
// Kalimat dasar rencana kanal (slide kanal Rakor)
export function teksKanal(T) {
  const k = T?.kanal; if (!T?.cukup || !k) return '';
  if (!k.mix) return `Kebutuhan visitor dari marketing dibagi menurut porsi kunjungan tiap kanal di ${T.tahunDasar}, lalu dihitung balik lead yang dibutuhkan memakai tingkat kunjungan kanal itu sendiri — kanal yang leadnya jarang datang butuh lead jauh lebih banyak per kunjungan.`;
  const o = k.otomatis, hemat = o.biaya ? 1 - k.total.biaya / o.biaya : 0, kurang = k.butuhMkt - k.total.lead;
  return `Lead per kanal diatur sendiri (📊 Mix kanal): ${ang(k.total.lead / 12)} lead marketing per bulan dengan budget ±${rp(k.total.biaya / 12)}`
    + (o.biaya ? `, ${hemat >= 0.005 ? `hemat ${pc(hemat)}` : hemat <= -0.005 ? `${pc(-hemat)} lebih mahal` : 'sama'} dibanding pola kanal ${T.tahunDasar} (±${rp(o.biaya / 12)})` : '')
    + (kurang > 6 ? `. Masih kurang ±${ang(kurang / 12)} lead per bulan dari kebutuhan ${ang(k.butuhMkt / 12)}.` : '.')
    + ` Visitor dan budget dihitung dari tingkat kunjungan dan biaya per lead tiap kanal di ${T.tahunDasar}.`;
}

// Rencana aksi Marketing · Promosi · Sales — disusun dari angka kebutuhan & data tahun dasar
function rencanaAksi(T) {
  if (!T.cukup) return { marketing: ['Data tahun dasar belum cukup untuk menghitung kebutuhan lead — pastikan lead, visitor, dan transaksi tercatat di CRM.'], promosi: [], sales: [] };
  const bio = /bio/i.test(T.project), a = T.tahunan, k = T.kanal, x = T.rasio, th = T.tahun, td = T.tahunDasar;
  const drop = (T.alasanDrop || []).filter(([n]) => !/tidak diisi|lain/i.test(n)).slice(0, 2).map(([n]) => n.toLowerCase());
  const marketing = [
    `Target ${ang(a.lead / 12)} lead/bulan, minimal ${ang(a.l2 / 12)} lead berkualitas (${pc(x.l2)} seperti ${td}) — dipantau mingguan di CRM.`,
    k.efisien ? `Prioritaskan budget ke ${k.efisien.kanal} (${rp(k.efisien.cpv)} per visitor, paling efisien)${k.mahal ? `; kurangi ${k.mahal.kanal} (${rp(k.mahal.cpv)} per visitor)` : ''}.`
      : 'Nilai setiap kanal berbayar dari biaya per visitor, bukan hanya biaya per lead.',
    `Iklan LEAD wajib form penyaring (nama, domisili, budget, rencana beli); iklan TRAFFIC hanya untuk audiens retargeting.`,
    k.boros.length ? `Evaluasi ${k.boros.map(b => b.kanal).join(', ')}: ${ang(k.boros.reduce((s2, b) => s2 + b.dasar.lead, 0))} lead ${td} tanpa kunjungan — ganti materi/targeting atau hentikan.`
      : `Konten mingguan menjawab keberatan konsumen${drop.length ? ` (${drop.join(' & ')})` : ''}: unit ready, simulasi cicilan, testimoni.`,
  ];
  const promosi = [
    bio ? `Tawarkan Bio Smart & Bio Easy (DP 10% dicicil 3×) sejak chat pertama — menjawab kendala harga & DP.`
      : `Tawarkan Permai Bisa & KPR subsidi sejak chat pertama — pembeli rumah pertama sensitif pada uang muka.`,
    `Open house tiap akhir pekan: ±${ang(a.visitor / 12 / 4.3)} visitor per akhir pekan; undangan ke lead Warm/Hot setiap Kamis.`,
    x.agent ? `Aktifkan agent (${pc(x.agent)} Booking ${td}): gathering per kuartal & reward per unit — porsi agent ±${ang(T.unitAgent)} dari ${ang(T.target)} unit.`
      : `Bangun jaringan agent dengan reward per unit sebagai kanal di luar iklan.`,
    `Referral penghuni & pembeli: hadiah untuk setiap teman yang datang ke lokasi.`,
  ];
  const ps = T.perSales;
  const sales = [
    `Per sales per bulan (${T.nSales} sales in-house): ±${ang(ps.lead)} lead, ${ang(ps.janji)} janji temu, ${ang(ps.visitor)} visitor${T.pakaiKpi ? ` (KPI ${pc(T.kpi)} dari lead)` : ''}; Reserved/Booking ${ps.deal >= 1 ? `${des(ps.deal, 1)} per bulan` : `±${ang(Math.max(1, ps.deal * 12))} setahun`} per sales.`,
    `Respon lead ≤ 10 menit${x.respon != null ? ` (${td}: ${pc(x.respon)} tepat waktu)` : ''}; lewat batas, lead dialihkan.`,
    `FU 3 hari berturut-turut, hari ke-5 & ke-7, lalu undang visit tiap akhir pekan selama 1 bulan.`,
    `Reserved naik Booking ≤ 14 hari + pre-screening KPR/SLIK — ${td}: ${pc(x.bersih)} transaksi jadi booking bersih, target ≥ ${pc(Math.max(x.bersih || 0, 0.7))}.`,
  ];
  return { marketing, promosi, sales };
}

// ---------- HTML slide (kelas CSS Rakor) ----------
const tdR = 'class="rk-r"';
export function htmlFunnel(T, { realisasi = null, labelReal = '' } = {}) {
  if (!T.cukup) return '<p class="rk-small">Data tahun dasar belum cukup untuk menghitung kebutuhan lead.</p>';
  const a = T.tahunan, d = T.rataDasar;
  const baris = [['Lead masuk', 'lead'], ['Lead berkualitas', 'l2'], ['Visitor (datang ke lokasi)', 'visitor'], ['Reserved / Booking masuk', 'deal'], ['Booking bersih (penjualan)', 'booking']];
  return `<table class="rk-data rk-tight" style="font-size:22px"><tr><th>Tahap</th><th ${tdR}>Rata-rata ${T.tahunDasar}/bln</th><th ${tdR}>Kebutuhan ${T.tahun}/bln</th><th ${tdR}>Per tahun</th><th ${tdR}>Perlu naik</th>${realisasi ? `<th ${tdR}>${esc(labelReal)}</th>` : ''}</tr>
${baris.map(([l, k]) => { const kb = a[k] / 12, kali = d[k] ? kb / d[k] : null;
    return `<tr${k === 'booking' ? ' class="rk-hl"' : ''}><td class="rk-b">${l}</td><td ${tdR}>${des(d[k], 1)}</td><td class="rk-r rk-b">${des(kb, 1)}</td><td ${tdR}>${ang(a[k])}</td><td class="rk-r ${kali > 1.05 ? 'rk-down' : 'rk-up'}">${kali == null ? '—' : kali > 1.05 ? des(kali, 1) + '×' : 'cukup'}</td>${realisasi ? `<td ${tdR}>${ang(realisasi[k])}</td>` : ''}</tr>`; }).join('')}
</table>`;
}
export function htmlRasio(T) {
  const x = T.rasio;
  const item = (l, v, ket) => `<div style="flex:1;min-width:0"><p style="font-family:'Cormorant Garamond',serif;font-size:52px;line-height:1;color:#0E2620;margin:0">${v}</p><p class="rk-small" style="margin:6px 0 0;font-size:19px">${l}<br><span style="color:#6B776F">${ket}</span></p></div>`;
  return `<div style="display:flex;gap:22px">${item('Lead → berkualitas', pc(x.l2), 'kualitas lead')}${item('Lead → visitor', pc(x.visit, 1), T.kpi ? 'KPI ≥ ' + pc(T.kpi) : '')}${item('Visitor → Reserved/Booking', pc(x.deal), 'daya closing')}${item('Transaksi → booking bersih', pc(x.bersih), 'setelah batal')}</div>`;
}
// Tabel 12 bulan: kebutuhan tiap tahap + baris pembanding (realisasi tahun target bila ada, selain itu realisasi tahun dasar)
export function htmlBulanan(T, { realPerBulan = null, bulanAktif = '' } = {}) {
  if (!T.cukup) return '<p class="rk-small">Data tahun dasar belum cukup.</p>';
  const p = T.perBulan, th = T.tahun;
  const real = Object.fromEntries((realPerBulan || []).map(x => [x.bulan, x]));
  const dasarB = Object.fromEntries((T.dasarPerBulan || []).map(x => [x.bulan, x]));
  const kolom = BLN.map((b, i) => ({ b, i, m: `${th}-${String(i + 1).padStart(2, '0')}`, md: `${T.tahunDasar}-${String(i + 1).padStart(2, '0')}` }));
  const sel = (k, c) => `<td class="rk-r${c.m === bulanAktif ? ' rk-b' : ''}" style="padding:7px 8px${c.m === bulanAktif ? ';background:#F3EBD5' : ''}">${ang(p[k][c.i])}</td>`;
  const pemb = (k, c) => { const x = realPerBulan ? real[c.m] : dasarB[c.md]; const v = x ? x[k] : null;
    const kurang = realPerBulan && x && c.m <= bulanAktif && v < p[k][c.i];
    return `<td class="rk-r" style="padding:4px 8px;font-size:17px;color:${kurang ? '#A9472F' : '#6B776F'}${c.m === bulanAktif ? ';background:#F3EBD5' : ''}">${v == null ? '·' : ang(v)}</td>`; };
  const labelP = realPerBulan ? `realisasi ${th}` : `realisasi ${T.tahunDasar}`;
  const baris = [['Lead', 'lead'], ['Lead berkualitas', 'l2'], ['Visitor', 'visitor'], ['Reserved/Booking', 'deal'], ['Booking bersih', 'booking']];
  return `<table class="rk-data rk-tight" style="font-size:20px"><tr><th style="padding:8px">Target ${th}</th>${kolom.map(c => `<th class="rk-r" style="padding:8px${c.m === bulanAktif ? ';background:#F3EBD5' : ''}">${c.b}</th>`).join('')}<th class="rk-r" style="padding:8px">Total</th></tr>
${baris.map(([l, k]) => `<tr><td class="rk-b" style="padding:7px 8px">${l}</td>${kolom.map(c => sel(k, c)).join('')}<td class="rk-r rk-b" style="padding:7px 8px">${ang(T.tahunan[k])}</td></tr>
<tr><td style="padding:4px 8px;font-size:16px;color:#6B776F">${labelP}</td>${kolom.map(c => pemb(k, c)).join('')}<td class="rk-r" style="padding:4px 8px;font-size:17px;color:#6B776F">${ang((realPerBulan || T.dasarPerBulan || []).reduce((s, x) => s + (x[k] || 0), 0))}</td></tr>`).join('')}
</table>`;
}
export function htmlKanal(T, { maks = 6 } = {}) {
  const k = T.kanal; if (k?.mix) maks = Math.max(maks, 7);
  if (!T.cukup || !k.baris.length) return '<p class="rk-small">Belum ada data kanal marketing pada tahun dasar.</p>';
  return `<table class="rk-data rk-tight" style="font-size:20px"><tr><th>Kanal</th><th ${tdR}>Lead ${T.tahunDasar}</th><th ${tdR}>Berkualitas</th><th ${tdR}>Datang</th><th ${tdR}>Biaya/visitor</th><th ${tdR}>Lead ${T.tahun}/bln</th><th ${tdR}>Visitor/bln</th><th ${tdR}>Budget/bln</th></tr>
${k.baris.slice(0, maks).map(b => `<tr${b === k.efisien ? ' class="rk-hl"' : ''}><td class="rk-b">${esc(b.kanal)}</td><td ${tdR}>${ang(b.dasar.lead)}</td><td ${tdR}>${pc(b.q)}</td><td ${tdR}>${pc(b.rv)}</td><td ${tdR}>${b.cpv ? rp(b.cpv) : '—'}</td><td class="rk-r rk-b">${b.lead ? ang(b.lead / 12) : '—'}</td><td ${tdR}>${b.visitor ? des(b.visitor / 12, 1) : '—'}</td><td ${tdR}>${b.biaya ? rp(b.biaya / 12) : '—'}</td></tr>`).join('')}
<tr class="rk-hl"><td class="rk-b">Total marketing</td><td ${tdR}>${ang(k.baris.reduce((s, b) => s + b.dasar.lead, 0))}</td><td></td><td></td><td></td><td class="rk-r rk-b">${ang(k.total.lead / 12)}</td><td ${tdR}>${des(k.visitMkt / 12, 1)}</td><td class="rk-r rk-b">${k.total.biaya ? rp(k.total.biaya / 12) : '—'}</td></tr></table>`;
}
// Teks ringkas untuk judul & catatan pembicara
export function judulTarget(T) {
  if (!T.cukup) return `Target ${T.tahun}: ${ang(T.target)} unit — data dasar belum cukup`;
  const a = T.tahunan;
  return `Target ${T.tahun} ${ang(T.target)} unit: butuh ${ang(a.lead / 12)} lead, ${ang(a.visitor / 12)} visitor & ${des(a.deal / 12, 1)} Reserved/Booking per bulan`;
}
export function catatanTarget(T) {
  if (!T.cukup) return 'Data tahun dasar belum cukup untuk menghitung kebutuhan lead.';
  const a = T.tahunan, x = T.rasio;
  return `Target ${T.tahun} ${T.target} unit bersih. ${teksLantai(T)}Dengan konversi ${T.tahunDasar} — lead ke visitor ${pc(x.visit, 1)}, visitor ke Reserved/Booking ${pc(x.deal)}, dan ${pc(x.bersih)} transaksi menjadi booking bersih — kita butuh ${ang(a.lead)} lead setahun atau ${ang(a.lead / 12)} per bulan, ${ang(a.visitor / 12)} visitor dan ${des(a.deal / 12, 1)} Reserved/Booking per bulan.${T.perbaikan ? ` Bila lead ke visitor naik ke KPI ${pc(T.kpi)}, lead yang dibutuhkan turun menjadi ${ang(T.perbaikan.lead / 12)} per bulan — karena itu kualitas lead lebih penting dari jumlahnya.` : ''}`;
}
// Penjelasan singkat bila target lead dipasang dari laju 3 bulan terakhir / visitor dari KPI (dipakai Rakor, Report & catatan)
export function teksLantai(T) {
  if (!T?.cukup) return '';
  const a = T.tahunan, b = [];
  if (T.lantai) b.push(`Hitung mundur dari konversi ${T.tahunDasar} cukup ${ang(T.hitung.lead / 12)} lead per bulan, tetapi target lead kita pasang ±${ang(a.lead / 12)} per bulan mengikuti laju ${T.laju.label} supaya tidak turun dari kondisi saat iklan berjalan.`);
  if (T.pakaiKpi) b.push(`Target kunjungan memakai KPI ${pc(T.kpi)} dari lead (${T.tahunDasar} baru ${pc(T.rasio.visit, 1)}), jadi ±${ang(a.visitor / 12)} visitor per bulan.`);
  return b.length ? b.join(' ') + ' ' : '';
}
export const fmtTL = { ang, des, pc, rp };
