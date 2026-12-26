import { halamanSeoBaru } from './seo';
// ===== Analisa marketing untuk Presentasi Project (sisi Marcom: iklan, kanal, campaign, konten, website, serah terima ke sales) =====
// Periode analisa mengikuti "sejak" di Presentasi Project (default 1 Jan 2026). Biaya iklan baru tercatat sejak konektor/entri Marcom berjalan,
// jadi rasio biaya (per lead, per lead berkualitas, per Booking) hanya dihitung dari bulan yang biayanya tercatat.
// Aturan hitung sama dengan Analisa Marcom:
//  · "Lead marketing" (aturan Head of S&M, 30 Nov 2026) = diinput akun Marcom, ATAU punya campaign, ATAU sumbernya kanal marketing (iklan/website/medsos),
//    ATAU walk in yang tahu dari iklan / banner / spanduk / media offline, ATAU walk in TANPA keterangan, ATAU lead tanpa sumber
//  · "Berkualitas" = pernah Warm/Hot/Appointment/Site Visit/Booking (l2_at), walk in, atau punya transaksi
//  · Booking diakui pada TANGGAL BOOKING, status terakhir per lead+unit (Booking yang kemudian Batal tidak dihitung)
//  · Biaya = belanja iklan (Meta/Google API, entri manual tidak dobel) + biaya berulang (amortisasi, mis. billboard) per bulan

const POLA_MKT = /(facebook|instagram|google|tiktok|website|meta|marketplace|banner|spanduk|billboard|baliho|pameran|event)/i;
const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const tgl = v => !v ? '' : (v instanceof Date ? new Date(v.getTime() + 7 * 3600000).toISOString().slice(0, 10) : String(v).slice(0, 10));

// Kanal marketing (pengelompokan untuk direksi) dari sumber lead, info walk in & platform campaign
export function kanalLead(l) {
  const s = String(l.sumber || ''), w = String(l.walkin_info || ''), p = String(l.platform || ''), c = String(l.campaign || '');
  const walk = /walk/i.test(s);
  const teks = walk ? w : s;
  if (/meta|facebook/i.test(p) || (!walk && /facebook|meta/i.test(s))) return 'Meta Ads (FB/IG)';
  if (/google/i.test(p) || /google/i.test(teks)) return 'Google Ads';
  if (/tiktok/i.test(p) || /tiktok/i.test(teks)) return 'TikTok';
  if (/offline|banner|spanduk|billboard|baliho|event|pameran/i.test(p) || /banner|spanduk|billboard|baliho|papan|lewat/i.test(teks)) return 'Media offline (banner/billboard)';
  if (/pameran|event/i.test(teks)) return 'Pameran / event';
  if (/website/i.test(p) || /website/i.test(teks)) return 'Website';
  if (/instagram/i.test(teks)) return c ? 'Meta Ads (FB/IG)' : 'Instagram organik';
  if (/marketplace/i.test(teks)) return 'Marketplace properti';
  if (walk && !w.trim()) return 'Walk in tanpa keterangan';
  if (walk) return 'Walk in lainnya';
  if (!s.trim()) return 'Tanpa keterangan sumber';
  if (/referral|agent/i.test(s)) return 'Referral / agent';
  if (/whatsapp/i.test(s)) return 'WhatsApp langsung';
  return 'Lainnya';
}
const kanalBiaya = platform => /meta|facebook|instagram/i.test(platform || '') ? 'Meta Ads (FB/IG)' : /google/i.test(platform || '') ? 'Google Ads'
  : /tiktok/i.test(platform || '') ? 'TikTok' : /offline|banner|event|billboard/i.test(platform || '') ? 'Media offline (banner/billboard)' : /website/i.test(platform || '') ? 'Website' : 'Lainnya';

export async function ringkasMarketing(sql, project, dari, sampai = null) {
  const mulai = /^\d{4}-\d{2}-\d{2}$/.test(dari || '') ? dari : (process.env.MI_ANALISA_MULAI || '2026-09-01');
  const hariIni = hariIniWIB();
  const kini = /^\d{4}-\d{2}-\d{2}$/.test(sampai || '') && sampai < hariIni ? sampai : hariIni; // batas akhir periode (bawaan: hari ini)
  const bulanList = []; { let [y, m] = mulai.slice(0, 7).split('-').map(Number); const [yk, mk] = kini.slice(0, 7).split('-').map(Number);
    while (y < yk || (y === yk && m <= mk)) { bulanList.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } } }
  const out = { mulai, sampai: kini, bulan: bulanList.map(b => ({ bulan: b, biaya: 0, biayaIklan: 0, lead: 0, leadSemua: 0, l2: 0, datang: 0, reserved: 0, booking: 0, nilai: 0 })) };
  const B = Object.fromEntries(out.bulan.map(x => [x.bulan, x]));

  // --- Lead periode (semua sumber; ditandai mana yang marketing)
  let leads = [];
  try {
    leads = await sql`
      SELECT l.lead_code, l.tgl, l.sumber, l.walkin_info, l.campaign, l.konten, l.status, l.sales, l.created_by,
        COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan,
        EXISTS (SELECT 1 FROM users u WHERE u.username = l.created_by AND u.role = 'markom') AS dari_marcom,
        ((l.status IN ('Warm','Hot','Appointment','Site Visit','Booking','Closing') OR l.l2_at IS NOT NULL OR l.sumber ILIKE '%walk%')
          OR EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Reserved','Booking','Closing'))) AS l2,
        (l.sumber ILIKE '%walk%' OR l.status IN ('Site Visit','Booking','Closing')
          OR EXISTS (SELECT 1 FROM janjian j WHERE j.lead_code = l.lead_code AND j.status = 'Datang')
          OR EXISTS (SELECT 1 FROM transactions t WHERE t.lead_code = l.lead_code AND t.jenis IN ('Reserved','Booking','Closing'))) AS datang,
        (SELECT min(f.tgl) FROM followups f WHERE f.lead_code = l.lead_code AND (f.balas = true OR f.detail LIKE 'Leads to Sales%')) AS respon,
        (SELECT f.id FROM followups f WHERE f.lead_code = l.lead_code AND f.detail LIKE 'Leads to Sales%' ORDER BY f.id DESC LIMIT 1) AS oper_id,
        (SELECT f.tgl FROM followups f WHERE f.lead_code = l.lead_code AND f.detail LIKE 'Leads to Sales%' ORDER BY f.id DESC LIMIT 1) AS oper_tgl
      FROM leads l LEFT JOIN mi_campaigns mc ON lower(mc.nama) = lower(l.campaign)
      WHERE l.tgl >= ${mulai}::date AND l.tgl <= ${kini}::date AND l.project = ${project}`;
  } catch (e) {
    try { // janjian/kolom opsional belum ada → versi ringkas
      leads = await sql`SELECT l.lead_code, l.tgl, l.sumber, l.walkin_info, l.campaign, l.konten, l.status, l.sales, l.created_by, '' AS platform, '' AS tujuan,
          EXISTS (SELECT 1 FROM users u WHERE u.username = l.created_by AND u.role = 'markom') AS dari_marcom,
          (l.status IN ('Warm','Hot','Appointment','Site Visit','Booking','Closing') OR l.sumber ILIKE '%walk%') AS l2,
          (l.sumber ILIKE '%walk%' OR l.status IN ('Site Visit','Booking','Closing')) AS datang, NULL AS respon, NULL AS oper_id, NULL AS oper_tgl
        FROM leads l WHERE l.tgl >= ${mulai}::date AND l.tgl <= ${kini}::date AND l.project = ${project}`;
    } catch (e2) { console.error('marketing leads', e2); }
  }
  const isMkt = l => { const s = String(l.sumber || ''), w = String(l.walkin_info || ''), walk = /walk/i.test(s);
    return !!l.dari_marcom || !!String(l.campaign || '').trim() || !s.trim()
      || (!walk && POLA_MKT.test(s)) || (walk && (POLA_MKT.test(w) || !w.trim())); };
  leads.forEach(l => { l.tgl = tgl(l.tgl); l.mkt = isMkt(l); l.kanal = kanalLead(l); l.respon = tgl(l.respon); l.oper_tgl = tgl(l.oper_tgl); });
  const mk = leads.filter(l => l.mkt);
  for (const l of leads) { const b = B[l.tgl.slice(0, 7)]; if (!b) continue; b.leadSemua++; if (l.mkt) { b.lead++; if (l.l2) b.l2++; if (l.datang) b.datang++; } }

  // --- Transaksi marketing (status terakhir per lead+unit; booking diakui di tanggal booking)
  let trx = [];
  try {
    trx = await sql`
      WITH akhir AS (
        SELECT DISTINCT ON (t.lead_code, COALESCE(t.project, ''), COALESCE(NULLIF(t.unit, ''), 'x' || t.id)) t.*
        FROM transactions t ORDER BY t.lead_code, COALESCE(t.project, ''), COALESCE(NULLIF(t.unit, ''), 'x' || t.id), t.tgl DESC NULLS LAST, t.id DESC)
      SELECT a.lead_code, a.jenis, a.unit, a.tgl AS tgl_trx, l.tgl AS tgl_lead, COALESCE(NULLIF(a.nilai_jual, 0), a.nilai, 0)::numeric AS nilai,
        l.sumber, l.walkin_info, l.campaign, l.created_by, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan,
        EXISTS (SELECT 1 FROM users u WHERE u.username = l.created_by AND u.role = 'markom') AS dari_marcom,
        (SELECT count(*)::int FROM followups f WHERE f.lead_code = a.lead_code AND COALESCE(f.created_by, '') <> 'auto-wa' AND (f.tgl IS NULL OR f.tgl <= a.tgl)) AS nfu
      FROM akhir a JOIN leads l ON l.lead_code = a.lead_code LEFT JOIN mi_campaigns mc ON lower(mc.nama) = lower(l.campaign)
      WHERE a.jenis IN ('Reserved','Booking','Closing','Batal') AND a.tgl >= ${mulai}::date AND a.tgl <= ${kini}::date
        AND COALESCE(NULLIF(a.project, ''), l.project) = ${project}`;
  } catch (e) { console.error('marketing trx', e); }
  trx.forEach(t => { t.tgl_trx = tgl(t.tgl_trx); t.tgl_lead = tgl(t.tgl_lead); t.mkt = isMkt(t); t.kanal = kanalLead(t); t.nilai = Number(t.nilai) || 0;
    t.hari = t.tgl_lead && t.tgl_trx ? Math.round((Date.parse(t.tgl_trx) - Date.parse(t.tgl_lead)) / 864e5) : null; });
  const JUAL = ['Booking', 'Closing'];
  const jual = trx.filter(t => t.mkt && JUAL.includes(t.jenis)), res = trx.filter(t => t.mkt && t.jenis === 'Reserved');
  for (const t of jual) { const b = B[t.tgl_trx.slice(0, 7)]; if (b) { b.booking++; b.nilai += t.nilai; } }
  for (const t of res) { const b = B[t.tgl_trx.slice(0, 7)]; if (b) b.reserved++; }
  out.bookingNonMkt = trx.filter(t => !t.mkt && JUAL.includes(t.jenis)).length;

  // --- Per platform (Head of S&M, 4 Des 2026): Facebook vs Instagram iklan / organik vs Google — dari sumber lead (walk in: info "tahu dari")
  const platLead = l => { if (l.kanal === 'Google Ads') return 'go';
    const s = String(l.sumber || ''), w = String(l.walkin_info || ''), t = /walk/i.test(s) ? w : s;
    if (/facebook|meta/i.test(t)) return 'fb';
    if (/instagram/i.test(t)) return String(l.campaign || '').trim() ? 'igAds' : 'igOrg';
    return null; };
  out.platform = Object.fromEntries(['fb', 'igAds', 'igOrg', 'go'].map(k => [k, { lead: 0, l2: 0, datang: 0, booking: 0, nilai: 0, drop: 0 }]));
  leads.forEach(l => { const p = platLead(l); if (!p) return; const o = out.platform[p]; o.lead++; if (l.l2) o.l2++; if (l.datang) o.datang++; if (/drop|cold/i.test(l.status || '')) o.drop++; });
  jual.forEach(t => { const p = platLead(t); if (p) { out.platform[p].booking++; out.platform[p].nilai += t.nilai; } });
  // Belanja Meta per penempatan (Facebook / Instagram / lainnya) dari rincian Meta API — dipakai untuk membagi biaya Meta per platform
  try {
    const pen = await sql`SELECT k1, sum(spend)::numeric AS spend FROM mi_ads_breakdown b
      WHERE dim = 'penempatan' AND tgl >= ${mulai}::date AND tgl <= ${kini}::date AND EXISTS (SELECT 1 FROM mi_campaigns mc WHERE mc.nama = b.campaign AND mc.project = ${project})
      GROUP BY k1`;
    const sp = k => Number(pen.find(r => r.k1 === k)?.spend || 0), tot = pen.reduce((x, r) => x + Number(r.spend || 0), 0);
    out.penempatan = { facebook: sp('facebook'), instagram: sp('instagram'), lain: tot - sp('facebook') - sp('instagram'), total: tot };
  } catch (e) { out.penempatan = null; }

  // --- Info penjual & asal lead per lead yang punya transaksi (dipakai slide penjualan per penjual — barisnya sama dengan Laporan Penjualan / slide 3.1)
  try {
    let info = [], akun = [];
    try { info = await sql`SELECT DISTINCT l.lead_code, l.sales, COALESCE(l.sales_tipe, '') AS sales_tipe, COALESCE(l.sales_kantor, '') AS sales_kantor,
        l.sumber, l.walkin_info, l.campaign, EXISTS (SELECT 1 FROM users u WHERE u.username = l.created_by AND u.role = 'markom') AS dari_marcom
      FROM leads l JOIN transactions t ON t.lead_code = l.lead_code WHERE COALESCE(NULLIF(t.project, ''), l.project) = ${project}`; }
    catch { info = await sql`SELECT DISTINCT l.lead_code, l.sales, '' AS sales_tipe, '' AS sales_kantor, l.sumber, l.walkin_info, l.campaign, false AS dari_marcom
      FROM leads l JOIN transactions t ON t.lead_code = l.lead_code WHERE COALESCE(NULLIF(t.project, ''), l.project) = ${project}`; }
    try { akun = await sql`SELECT name, role, COALESCE(lead_agent, false) AS lead_agent FROM users`; }
    catch { akun = await sql`SELECT name, role, false AS lead_agent FROM users`; }
    const A = Object.fromEntries(akun.map(u => [String(u.name || '').toLowerCase().trim(), u]));
    // Nama penjual di data impor kadang nama lengkap (mis. "MUHAMAD SUBHI DJUNARI" = akun Junari) → cocokkan ke akun CRM
    const ALIAS = { 'muhamad subhi djunari': 'junari', 'muhammad subhi djunari': 'junari' };
    const bersih = x => String(x || '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
    const akunDari = nama => { const n = bersih(nama); if (!n) return null;
      if (A[n]) return A[n]; if (ALIAS[n] && A[ALIAS[n]]) return A[ALIAS[n]];
      const tok = n.split(' ');
      const cocok = akun.filter(u => { const a = bersih(u.name); return a.length >= 4 && !a.includes(' ') && tok.some(t => t === a || (t.length > a.length && t.endsWith(a) && t.length - a.length <= 2)); });
      return cocok.length === 1 ? cocok[0] : null; };
    const tipeOf = r => { const t = String(r.sales_tipe || '').toLowerCase(), u = akunDari(r.sales);
      if (/agent|ekstern|extern/.test(t) || String(r.sales_kantor || '').trim()) return 'agent';
      if (/intern/.test(t)) return 'inhouse';
      if (u) return u.lead_agent ? 'agent' : 'inhouse';
      return 'agent'; }; // nama di luar akun CRM = agent / sales eksternal
    out.leadInfo = Object.fromEntries(info.map(r => { const tp = tipeOf(r);
      const u = akunDari(r.sales);
      return [r.lead_code, { tipe: tp, mkt: isMkt(r), nama: tp === 'agent' && String(r.sales_kantor || '').trim() ? `${r.sales || 'Agent'} (${r.sales_kantor})` : (u ? u.name : (r.sales || '(tanpa nama)')) }]; }));
  } catch (e) { console.error('marketing penjual', e); out.leadInfo = null; }

  // --- Biaya: iklan (API, entri manual tidak dobel) + amortisasi
  let ads = [], amort = [];
  try {
    ads = await sql`
      SELECT to_char(a.tgl, 'YYYY-MM') AS bulan, a.campaign, COALESCE(mc.platform, '') AS platform, COALESCE(mc.tujuan, '') AS tujuan,
        sum(a.spend)::numeric AS spend, sum(COALESCE(a.impresi, 0))::bigint AS impresi, sum(COALESCE(a.klik, 0))::int AS klik, sum(COALESCE(a.hasil, 0))::int AS hasil
      FROM mi_ads a JOIN mi_campaigns mc ON mc.nama = a.campaign AND mc.project = ${project}
      WHERE a.tgl >= ${mulai}::date AND a.tgl <= ${kini}::date
        AND NOT (COALESCE(a.sumber, 'manual') = 'manual'
          AND EXISTS (SELECT 1 FROM mi_ads b WHERE b.sumber IN ('meta-api', 'google-api') AND lower(b.campaign) = lower(a.campaign)))
      GROUP BY 1, 2, 3, 4`;
  } catch (e) { console.error('marketing ads', e); }
  try { amort = await sql`SELECT a.campaign, a.total, a.mulai, a.bulan, COALESCE(c.platform, '') AS platform, COALESCE(c.tujuan, '') AS tujuan
      FROM mi_amort a JOIN mi_campaigns c ON c.nama = a.campaign AND c.project = ${project}`; } catch {}
  const biayaRows = ads.map(a => ({ bulan: a.bulan, campaign: a.campaign, platform: a.platform, tujuan: a.tujuan, biaya: Number(a.spend) || 0,
    impresi: Number(a.impresi) || 0, klik: a.klik || 0, hasil: a.hasil || 0, iklan: true }));
  for (const a of amort) {
    const n = Math.max(1, Number(a.bulan) || 1), tot = Number(a.total) || 0, dasar = Math.floor(tot / n);
    const [yy, mm] = tgl(a.mulai).slice(0, 7).split('-').map(Number);
    for (let i = 0; i < n; i++) {
      const awal = new Date(Date.UTC(yy, mm - 1 + i, 1)), bln = awal.toISOString().slice(0, 7);
      if (bln > kini.slice(0, 7)) break;
      if (!B[bln]) continue;
      const akhir = new Date(Date.UTC(yy, mm + i, 0)), jmlHari = akhir.getUTCDate();
      const hari = bln === kini.slice(0, 7) ? Number(kini.slice(8, 10)) : jmlHari; // bulan berjalan pro-rata hari
      const porsi = i === n - 1 ? tot - dasar * (n - 1) : dasar;
      biayaRows.push({ bulan: bln, campaign: a.campaign, platform: a.platform, tujuan: a.tujuan, biaya: Math.round(porsi * hari / jmlHari), impresi: 0, klik: 0, hasil: 0, iklan: false });
    }
  }
  for (const r of biayaRows) { const b = B[r.bulan]; if (!b) continue; b.biaya += r.biaya; if (r.iklan) b.biayaIklan += r.biaya; }

  // --- Total
  const sum = (a, k) => a.reduce((x, o) => x + (Number(o[k]) || 0), 0);
  out.total = { biaya: sum(out.bulan, 'biaya'), biayaIklan: sum(out.bulan, 'biayaIklan'), lead: mk.length, leadSemua: leads.length, l2: mk.filter(l => l.l2).length,
    datang: mk.filter(l => l.datang).length, reserved: res.length, booking: jual.length, nilai: sum(jual, 'nilai'),
    impresi: sum(biayaRows, 'impresi'), klik: sum(biayaRows, 'klik'), hasilPlat: sum(biayaRows, 'hasil') };
  // Rasio biaya hanya dari bulan yang biayanya tercatat
  const blnBiaya = new Set(out.bulan.filter(b => b.biaya > 0).map(b => b.bulan));
  out.bulanBiayaPertama = [...blnBiaya].sort()[0] || null;
  Object.assign(out.total, { leadB: mk.filter(l => blnBiaya.has(l.tgl.slice(0, 7))).length, l2B: mk.filter(l => l.l2 && blnBiaya.has(l.tgl.slice(0, 7))).length,
    bookingB: jual.filter(t => blnBiaya.has(t.tgl_trx.slice(0, 7))).length, nilaiB: jual.filter(t => blnBiaya.has(t.tgl_trx.slice(0, 7))).reduce((a, t) => a + t.nilai, 0) });
  const hariB = jual.map(t => t.hari).filter(h => h != null).sort((a, b) => a - b), fuB = jual.map(t => t.nfu || 0).sort((a, b) => a - b);
  const med = a => a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : Math.round((a[a.length / 2 - 1] + a[a.length / 2]) / 2)) : null;
  out.total.hariMedian = med(hariB); out.total.fuMedian = med(fuB);

  // --- Per kanal
  const K = {};
  const kn = k => (K[k] = K[k] || { kanal: k, lead: 0, l2: 0, datang: 0, booking: 0, nilai: 0, biaya: 0, bln: new Set(), leadB: 0, l2B: 0, bookingB: 0 });
  biayaRows.forEach(x => { const r = kn(kanalBiaya(x.platform)); r.biaya += x.biaya; if (x.biaya > 0) r.bln.add(x.bulan); });
  mk.forEach(l => { const r = kn(l.kanal); r.lead++; if (l.l2) r.l2++; if (l.datang) r.datang++;
    if (r.bln.has(l.tgl.slice(0, 7))) { r.leadB++; if (l.l2) r.l2B++; } });
  jual.forEach(t => { const r = kn(t.kanal); r.booking++; r.nilai += t.nilai; if (r.bln.has(t.tgl_trx.slice(0, 7))) r.bookingB++; });
  Object.values(K).forEach(r => { r.blnBiaya = [...r.bln].sort(); delete r.bln; });
  out.kanal = Object.values(K).filter(r => r.lead || r.booking || r.biaya).sort((a, b) => b.lead - a.lead || b.biaya - a.biaya);

  // --- Per tujuan campaign (promo vs leads vs awareness…) & per campaign
  const T = {}, C = {};
  const tj = k => (T[k] = T[k] || { tujuan: k, campaign: new Set(), biaya: 0, lead: 0, l2: 0, booking: 0, nilai: 0 });
  const cp = (nama, x) => (C[nama.toLowerCase()] = C[nama.toLowerCase()] || { nama, platform: x.platform, tujuan: x.tujuan, biaya: 0, impresi: 0, klik: 0, hasil: 0, lead: 0, l2: 0, datang: 0, booking: 0, nilai: 0 });
  biayaRows.forEach(x => { const t = tj(x.tujuan || 'lainnya'); t.biaya += x.biaya; t.campaign.add(x.campaign.toLowerCase());
    const c = cp(x.campaign, x); c.biaya += x.biaya; c.impresi += x.impresi; c.klik += x.klik; c.hasil += x.hasil; });
  mk.filter(l => l.campaign).forEach(l => { const c = cp(l.campaign, l); c.lead++; if (l.l2) c.l2++; if (l.datang) c.datang++;
    const t = tj(l.tujuan || 'lainnya'); t.lead++; if (l.l2) t.l2++; t.campaign.add(l.campaign.toLowerCase()); });
  jual.filter(t => t.campaign).forEach(t => { const c = cp(t.campaign, t); c.booking++; c.nilai += t.nilai; const g = tj(t.tujuan || 'lainnya'); g.booking++; g.nilai += t.nilai; });
  out.tujuan = Object.values(T).map(t => ({ ...t, campaign: t.campaign.size })).sort((a, b) => b.biaya - a.biaya);
  out.campaign = Object.values(C).sort((a, b) => b.biaya - a.biaya || b.lead - a.lead);
  // tanda campaign baru dipakai sejak biaya iklan tercatat → lead sebelum itu tidak dihitung sebagai 'belum bertanda'
  out.tanpaCampaign = mk.filter(l => !l.campaign && (!out.bulanBiayaPertama || l.tgl.slice(0, 7) >= out.bulanBiayaPertama)).length;

  // --- Serah terima Marcom → sales & kecepatan respon lead
  const dariMarcom = leads.filter(l => l.dari_marcom);
  const operL = leads.filter(l => l.oper_id);
  let membalas = 0;
  try {
    if (operL.length) {
      const r = await sql`SELECT count(*)::int AS n FROM leads l
        JOIN LATERAL (SELECT id, tgl FROM followups f WHERE f.lead_code = l.lead_code AND f.detail LIKE 'Leads to Sales%' ORDER BY f.id DESC LIMIT 1) h ON true
        WHERE l.tgl >= ${mulai}::date AND l.tgl <= ${kini}::date AND l.project = ${project}
          AND (EXISTS (SELECT 1 FROM followups f2 WHERE f2.lead_code = l.lead_code AND f2.balas = true AND f2.id > h.id) OR (l.l2_at IS NOT NULL AND l.l2_at::date >= h.tgl))`;
      membalas = r[0]?.n || 0;
    }
  } catch {}
  const selisih = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
  out.serah = { marcom: dariMarcom.length,
    respon1: dariMarcom.filter(l => l.respon && selisih(l.respon, l.tgl) <= 1).length,
    respon3: dariMarcom.filter(l => l.respon && selisih(l.respon, l.tgl) > 1 && selisih(l.respon, l.tgl) <= 3).length,
    responLama: dariMarcom.filter(l => l.respon && selisih(l.respon, l.tgl) > 3).length,
    tanpaRespon: dariMarcom.filter(l => !l.respon).length,
    dioper: operL.length, membalas, l2: mk.filter(l => l.oper_id && l.l2).length, datang: mk.filter(l => l.oper_id && l.datang).length,
    booking: jual.filter(t => operL.some(l => l.lead_code === t.lead_code)).length };

  // --- Konten organik (Instagram) & website (hanya bila datanya ada)
  try {
    const kon = await sql`SELECT c.id, c.tgl, c.platform, c.format, c.topik, m.reach, (COALESCE(m.like_n,0) + COALESCE(m.komentar,0) + COALESCE(m.share_n,0) + COALESCE(m.save_n,0))::int AS interaksi
      FROM mi_contents c LEFT JOIN LATERAL (SELECT * FROM mi_content_metrics WHERE content_id = c.id ORDER BY tgl DESC LIMIT 1) m ON true
      WHERE c.tgl >= ${mulai}::date AND c.tgl <= ${kini}::date AND c.project = ${project}`;
    const kl = await sql`SELECT lower(konten) AS k, count(*)::int AS n FROM leads WHERE COALESCE(konten,'') <> '' AND tgl >= ${mulai}::date AND tgl <= ${kini}::date AND project = ${project} GROUP BY 1`.catch(() => []);
    const reach = sum(kon, 'reach'), inter = sum(kon, 'interaksi');
    out.konten = { n: kon.length, reach, interaksi: inter, er: reach ? inter / reach : 0, leadKonten: sum(kl, 'n'),
      perBulan: bulanList.map(b => ({ bulan: b, n: kon.filter(k => tgl(k.tgl).startsWith(b)).length })),
      perFormat: Object.values(kon.reduce((o, k) => { const f = k.format || 'Lainnya'; o[f] = o[f] || { format: f, n: 0, reach: 0, interaksi: 0 }; o[f].n++; o[f].reach += Number(k.reach) || 0; o[f].interaksi += Number(k.interaksi) || 0; return o; }, {})).sort((a, b) => b.reach - a.reach),
      top: kon.filter(k => k.reach).sort((a, b) => (b.reach || 0) - (a.reach || 0)).slice(0, 4).map(k => ({ tgl: tgl(k.tgl), platform: k.platform, format: k.format, topik: k.topik, reach: Number(k.reach) || 0, interaksi: k.interaksi || 0 })) };
  } catch (e) { out.konten = null; }
  if (project === 'BIO DISTRICT') try { // akun Instagram yang tersambung = Bio District
    const ig = await sql`SELECT tgl, followers FROM mi_ig_akun WHERE tgl <= ${kini}::date ORDER BY tgl DESC LIMIT 1`;
    const igAwal = await sql`SELECT followers FROM mi_ig_akun WHERE tgl >= ${mulai}::date ORDER BY tgl ASC LIMIT 1`;
    if (ig.length && out.konten) out.konten.follower = { kini: ig[0].followers, awal: igAwal[0]?.followers ?? null };
  } catch {}
  if (project === 'BIO DISTRICT') { // website & SEO dipasang untuk biodistrictofficial.com
    try {
      const [ga, gs, gq] = await Promise.all([
        sql`SELECT source_medium, sum(sessions)::int AS sessions, sum(key_events)::int AS key_events FROM mi_ga4_daily WHERE tgl >= ${mulai}::date AND tgl <= ${kini}::date GROUP BY 1 ORDER BY 2 DESC`,
        sql`SELECT sum(clicks)::int AS clicks, sum(impressions)::int AS impressions FROM mi_gsc_daily WHERE tgl >= ${mulai}::date AND tgl <= ${kini}::date`,
        sql`SELECT query, sum(clicks)::int AS clicks, sum(impressions)::int AS impressions FROM mi_gsc_daily WHERE tgl >= ${mulai}::date AND tgl <= ${kini}::date GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 5`,
      ]);
      if (ga.length || gs[0]?.impressions) out.web = { sesi: sum(ga, 'sessions'), konversi: sum(ga, 'key_events'), sumber: ga.slice(0, 4),
        klikSeo: gs[0]?.clicks || 0, tayangSeo: gs[0]?.impressions || 0, kueri: gq };
      if (out.web) out.web.halamanBaru = await halamanSeoBaru(sql, mulai, kini).catch(() => null);
    } catch {}
  }
  return out;
}
