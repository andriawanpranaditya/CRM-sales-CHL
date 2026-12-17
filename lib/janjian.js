// ===== Janjian / Appointment visit =====
// Status: Terjadwal → Datang | Batal. Reschedule menambah hitungan & riwayat, status tetap Terjadwal.
// "Perlu update" = masih Terjadwal tetapi jam janjian + 1 jam sudah lewat.
export const JENIS_JANJIAN = ['Site visit', 'Lihat show unit', 'Online meeting', 'Ketemu di luar'];
export const HASIL_VISIT = ['Tertarik, lanjut negosiasi', 'Siap Reserved', 'Perlu pertimbangan', 'Kurang tertarik'];
export const LOKASI_DEFAULT = {
  'BIO DISTRICT': ['Marketing Gallery Bio District', 'Show unit Bio District'],
  'PERMAI INDAH': ['Marketing Gallery Permai Indah', 'Show unit Permai Indah'],
};
// Status lead yang boleh dinaikkan otomatis (tidak menurunkan Booking / Closing dst.)
export const NAIK_KE_APPOINTMENT = ['New', 'Cold', 'Warm', 'Hot'];
export const NAIK_KE_SITEVISIT = ['New', 'Cold', 'Warm', 'Hot', 'Appointment'];

let siap = false;
export async function siapkanJanjian(sql) {
  if (siap) return;
  await sql`CREATE TABLE IF NOT EXISTS janjian (
    id serial PRIMARY KEY, lead_code text NOT NULL, project text, sales text,
    jenis text, lokasi text, tgl date NOT NULL, jam text NOT NULL, peserta text, catatan text,
    status text NOT NULL DEFAULT 'Terjadwal', reschedule_n integer NOT NULL DEFAULT 0,
    jam_datang text, unit_dilihat text, hasil text, hasil_catatan text,
    batal_alasan text, lanjut text,
    created_by text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS janjian_log (id serial PRIMARY KEY, janjian_id integer NOT NULL, waktu timestamptz NOT NULL DEFAULT now(), oleh text, aksi text, isi text)`;
  try { await sql`CREATE INDEX IF NOT EXISTS idx_janjian_tgl ON janjian (tgl, sales)`; } catch {}
  try { await sql`CREATE INDEX IF NOT EXISTS idx_janjian_log ON janjian_log (janjian_id, waktu DESC)`; } catch {}
  siap = true;
}

export async function lokasiJanjian(sql) {
  try {
    const r = await sql`SELECT items FROM settings WHERE key = 'lokasi_janjian'`;
    const v = r[0]?.items;
    if (v && typeof v === 'object' && !Array.isArray(v)) return { ...LOKASI_DEFAULT, ...v };
  } catch {}
  return LOKASI_DEFAULT;
}

// Waktu sekarang di WIB
export function sekarangWIB() {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  return { tgl: `${p.year}-${p.month}-${p.day}`, jam: `${p.hour}:${p.minute}` };
}
const tglStr = t => (t instanceof Date ? t.toISOString() : String(t || '')).slice(0, 10);
// Terjadwal & sudah lewat 1 jam dari jam janjian → perlu diisi hasilnya
export function perluUpdate(j, now = sekarangWIB()) {
  if (j.status !== 'Terjadwal') return false;
  const t = tglStr(j.tgl);
  if (t < now.tgl) return true;
  if (t > now.tgl) return false;
  const [h, m] = String(j.jam || '00:00').split(':').map(Number);
  const [nh, nm] = now.jam.split(':').map(Number);
  return nh * 60 + nm >= h * 60 + m + 60;
}
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const namaHari = t => HARI[new Date(tglStr(t) + 'T00:00:00Z').getUTCDay()];

const geserTgl = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
// Konsumen tercatat datang (Catat visitor / walk in / status Site Visit) sementara masih punya janji temu Terjadwal
// dalam 7 hari ke belakang s.d. 14 hari ke depan → janji itu yang ditandai Datang (bukan dibuat baris "datang tanpa janji" baru),
// supaya show-up rate tidak tercatat batal padahal konsumennya sudah datang. Janji yang jadwalnya belum tiba dipindah ke hari ini.
export async function tutupJanjiDatang(sql, leadCode, { tgl = null, jam = null, catatan = '', oleh = '', unit = '', sumber = '' } = {}) {
  const now = sekarangWIB(), t = tgl || now.tgl, jamD = jam || now.jam;
  const jj = await sql`SELECT id, tgl::text AS tgl, jam FROM janjian WHERE lead_code = ${leadCode} AND status = 'Terjadwal' AND jenis <> ${JENIS_TANPA_JANJI}
    AND tgl >= ${geserTgl(t, -7)}::date AND tgl <= ${geserTgl(t, 14)}::date ORDER BY abs(tgl - ${t}::date), jam LIMIT 1`;
  if (!jj.length) return null;
  const j = jj[0], isi = String(catatan || '').slice(0, 500);
  await sql`UPDATE janjian SET status = 'Datang', jam_datang = ${jamD}, unit_dilihat = COALESCE(NULLIF(${unit}, ''), unit_dilihat), hasil_catatan = ${isi}, updated_at = now() WHERE id = ${j.id}`;
  if (j.tgl > t) await sql`UPDATE janjian SET tgl = ${t}, jam = ${jamD} WHERE id = ${j.id}`;
  await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${j.id}, ${oleh || ''}, 'Datang',
    ${['(otomatis' + (sumber ? ' dari ' + sumber : '') + ')', j.tgl !== t ? `jadwal ${j.tgl} ${j.jam}, datang ${t} ${jamD}` : '', isi].filter(Boolean).join(' ')})`;
  return j.id;
}

// Update lead DI LUAR menu Janjian (ubah status / form follow up) ikut menutup janji temu yang jadwalnya sudah tiba,
// supaya hasil kunjungan tetap terekam & tampil di beranda Manager/CEO:
//  · status Site Visit / Booking / Closing → janji temu dicatat "Datang"
//  · status Drop / Lost                     → janji temu dicatat "Batal" (lead Drop)
export async function sinkronJanjianLead(sql, leadCode, { status, catatan, oleh, dari }) {
  try {
    await siapkanJanjian(sql);
    const now = sekarangWIB();
    const jj = await sql`SELECT id, jenis, tgl::text AS tgl, jam FROM janjian WHERE lead_code = ${leadCode} AND status = 'Terjadwal' AND tgl <= ${now.tgl}::date ORDER BY tgl, jam`;
    if (!jj.length) {
      // Tidak ada janji temu, tetapi status lead berubah ke Site Visit → konsumen datang tanpa janji (masuk daily visitor)
      if (status === 'Site Visit') {
        // Ada janji temu yang jadwalnya belum tiba → konsumen datang lebih awal: janji itu yang ditandai Datang
        if (await tutupJanjiDatang(sql, leadCode, { catatan: String(catatan || '').slice(0, 500) || 'Status lead → Site Visit', oleh, sumber: dari })) return 1;
        // Tidak dicatat lagi bila konsumen sudah tercatat datang dalam 7 hari terakhir (kunjungan ulang dicatat manual lewat "Catat visitor")
        const sudah = await sql`SELECT 1 FROM janjian WHERE lead_code = ${leadCode} AND status = 'Datang' AND tgl >= ${now.tgl}::date - 7 LIMIT 1`;
        if (!sudah.length) {
          const l = await sql`SELECT project, sales FROM leads WHERE lead_code = ${leadCode}`;
          const r = await sql`INSERT INTO janjian (lead_code, project, sales, jenis, lokasi, tgl, jam, status, jam_datang, hasil_catatan, created_by)
            VALUES (${leadCode}, ${l[0]?.project || ''}, ${l[0]?.sales || ''}, ${JENIS_TANPA_JANJI}, '', ${now.tgl}, ${now.jam}, 'Datang', ${now.jam},
                    ${String(catatan || '').slice(0, 500) || 'Status lead → Site Visit'}, ${oleh || ''}) RETURNING id`;
          await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${r[0].id}, ${oleh || ''}, 'Datang', ${'(otomatis dari ' + dari + ') datang tanpa janji temu'})`;
        }
      }
      return 0;
    }
    const ket = String(catatan || '').trim();
    for (const j of jj) {
      if (['Site Visit', 'Booking', 'Closing'].includes(status)) {
        const isi = (ket || `Ditandai otomatis dari ${dari} (status lead → ${status})`).slice(0, 500);
        await sql`UPDATE janjian SET status = 'Datang', jam_datang = COALESCE(jam_datang, jam), hasil_catatan = ${isi}, updated_at = now() WHERE id = ${j.id}`;
        await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${j.id}, ${oleh || ''}, 'Datang', ${'(otomatis dari ' + dari + ') ' + isi})`;
      } else if (['Drop', 'Lost', 'Batal'].includes(status)) {
        const alasan = (ket || `Lead ${status} (otomatis dari ${dari})`).slice(0, 500);
        await sql`UPDATE janjian SET status = 'Batal', batal_alasan = ${alasan}, lanjut = 'drop', updated_at = now() WHERE id = ${j.id}`;
        await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${j.id}, ${oleh || ''}, 'Batal', ${'(otomatis dari ' + dari + ') alasan: ' + alasan})`;
      }
    }
    return jj.length;
  } catch (e) { console.error('sinkron janjian', e); return 0; }
}

// Walk in dari Form Input → langsung tercatat di daily visitor (sales tidak perlu "Catat visitor" lagi):
//  · lead baru bersumber Walk In  → catatan kedatangan hari itu (tanggal lead)
//  · nomor WA sudah terdaftar (lead lama datang langsung) → kedatangan dicatat ke lead lama itu
// Satu lead hanya dicatat sekali per hari; status lead naik ke Site Visit (tidak menurunkan status yang lebih maju).
export async function catatWalkin(sql, { leadCode, tgl = null, oleh = '', catatan = '' }) {
  await siapkanJanjian(sql);
  const now = sekarangWIB();
  const t = /^\d{4}-\d{2}-\d{2}$/.test(tgl || '') && tgl <= now.tgl ? tgl : now.tgl;
  const l = (await sql`SELECT lead_code, project, sales, status FROM leads WHERE lead_code = ${leadCode}`)[0];
  if (!l) return null;
  const ada = await sql`SELECT id FROM janjian WHERE lead_code = ${leadCode} AND status = 'Datang' AND tgl = ${t}::date LIMIT 1`;
  let id = ada[0]?.id || null;
  if (!id) {
    // Janji temu yang dijadwalkan hari itu langsung ditandai Datang (bukan dicatat dobel)
    const isi = String(catatan || 'Walk in — otomatis dari Form Input').slice(0, 500);
    // Janji temu Terjadwal di sekitar tanggal itu (7 hari ke belakang s.d. 14 hari ke depan) langsung ditandai Datang (bukan dicatat dobel)
    const idJ = await tutupJanjiDatang(sql, leadCode, { tgl: t, catatan: isi, oleh, sumber: 'Form Input · walk in' });
    if (idJ) {
      id = idJ;
    } else {
      const r = await sql`INSERT INTO janjian (lead_code, project, sales, jenis, lokasi, tgl, jam, status, jam_datang, hasil_catatan, created_by)
        VALUES (${leadCode}, ${l.project || ''}, ${l.sales || ''}, ${JENIS_TANPA_JANJI}, '', ${t}, ${now.jam}, 'Datang', ${now.jam}, ${isi}, ${oleh || ''}) RETURNING id`;
      id = r[0].id;
      await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${id}, ${oleh || ''}, 'Datang', ${'(otomatis dari Form Input · walk in) ' + isi})`;
    }
  }
  if (NAIK_KE_SITEVISIT.includes(l.status)) await sql`UPDATE leads SET status = 'Site Visit', updated_at = now() WHERE lead_code = ${leadCode}`;
  return { id, tgl: t, baru: !ada.length, sales: l.sales, project: l.project };
}

// ===== Daily visitor =====
// Satu orang (lead) dihitung SEKALI per hari, dari gabungan:
//  · janji temu berstatus Datang (termasuk "Datang tanpa janji")
//  · lead baru bersumber Walk In yang masuk hari itu
//  · transaksi Reserved / Booking yang diinput hari itu
// Janji temu yang masih Terjadwal ikut ditampilkan (akan datang / perlu update) tetapi tidak dihitung visitor.
export const JENIS_TANPA_JANJI = 'Datang tanpa janji';
const URUT_ST = { Booking: 5, Reserved: 4, Datang: 3, 'Walk in': 3, 'Perlu update': 1, 'Akan datang': 0 };
const jamWIB = t => t ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(t)) : '';
const tglWIB = t => t ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(t)) : '';

let kolomDatangSiap = false;
export async function hitungVisitor(sql, { dari, sampai, pp = null, sales = null, now = sekarangWIB() }) {
  await siapkanJanjian(sql);
  // Kolom transactions.datang (konsumen datang saat Reserved/Booking) dibuat di sini juga, supaya menu Janjian tidak error sebelum ada transaksi baru
  if (!kolomDatangSiap) { try { await sql`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS datang boolean`; await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sumber_detail text`; kolomDatangSiap = true; } catch {} }
  const [jj, walk, trx, lapAgent] = await Promise.all([
    sql`SELECT j.id, j.lead_code, j.sales, j.project, j.jenis, j.lokasi, j.tgl::text AS tgl, j.jam, j.status, j.reschedule_n, j.jam_datang, j.unit_dilihat,
        j.hasil, j.hasil_catatan, j.catatan, j.peserta, l.nama, l.sumber, l.walkin_info, l.campaign, l.created_by AS lead_by
      FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
      WHERE j.tgl >= ${dari}::date AND j.tgl <= ${sampai}::date AND j.status <> 'Batal'
        AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${sales}::text IS NULL OR j.sales = ${sales})`,
    sql`SELECT l.lead_code, l.nama, l.sales, l.project, l.sumber, l.walkin_info, l.sumber_detail, l.campaign, l.catatan, l.tgl::text AS tgl, l.created_at, l.created_by AS lead_by
      FROM leads l WHERE l.sumber ILIKE 'walk%' AND l.tgl >= ${dari}::date AND l.tgl <= ${sampai}::date
        AND (${pp}::text[] IS NULL OR l.project = ANY(${pp}::text[])) AND (${sales}::text IS NULL OR l.sales = ${sales})`.catch(() => []),
    sql`SELECT t.lead_code, t.jenis, t.unit, t.catatan, t.tgl::text AS tgl, t.created_at, COALESCE(NULLIF(t.project, ''), l.project, '') AS project,
        l.nama, l.sales, l.sumber, l.walkin_info, l.campaign, l.created_by AS lead_by
      FROM transactions t JOIN leads l ON l.lead_code = t.lead_code
      WHERE t.jenis IN ('Reserved', 'Booking') AND t.datang = true AND t.tgl >= ${dari}::date AND t.tgl <= ${sampai}::date
        AND (${pp}::text[] IS NULL OR COALESCE(NULLIF(t.project, ''), l.project, '') = ANY(${pp}::text[])) AND (${sales}::text IS NULL OR l.sales = ${sales})`.catch(e => { console.error('visitor trx', e); return []; }),
    // Laporan kunjungan agent yang sudah disetujui — sumber nama agent & keterangannya (tabel bisa belum ada: abaikan)
    sql`SELECT a.lead_code, a.tgl::text AS tgl, a.agent_nama, a.agent_kantor, a.agent_hp, a.tipe, a.bayar, a.domisili, a.budget, a.catatan
      FROM agent_laporan a WHERE a.status = 'Disetujui' AND a.lead_code IS NOT NULL AND a.tgl >= ${dari}::date AND a.tgl <= ${sampai}::date`.catch(() => []),
  ]);
  // Detail kunjungan agent per tanggal + lead: "Agent: Nama (Kantor) · HP · minat · catatan" — tampil di kolom Catatan / hasil untuk semua peran
  const petaAgent = new Map();
  lapAgent.forEach(a => {
    const teks = ['Agent: ' + (a.agent_nama || '-') + (a.agent_kantor ? ' (' + a.agent_kantor + ')' : ''), a.agent_hp ? 'HP ' + a.agent_hp : '', a.tipe, a.bayar, a.domisili, a.budget ? 'Budget ' + a.budget : '', a.catatan].filter(Boolean).join(' · ');
    const k = a.tgl + '|' + a.lead_code; petaAgent.set(k, petaAgent.has(k) ? petaAgent.get(k) + ' / ' + teks : teks);
  });
  const ketAgent = j => /kunjungan agent/i.test(j.jenis || '') ? (petaAgent.get(j.tgl + '|' + j.lead_code) || j.catatan || (j.peserta ? 'Agent: ' + j.peserta : '')) : '';
  const peta = new Map(); // kunci: tgl|lead_code
  const tambah = (tgl, x, e) => {
    const k = tgl + '|' + x.lead_code;
    const v = peta.get(k) || { tgl, lead_code: x.lead_code, nama: x.nama, sales: x.sales, project: x.project, sumber: x.sumber, walkin_info: x.walkin_info,
      campaign: x.campaign, lead_by: x.lead_by, asal: [], catatan: [], jam: '', status: 'Akan datang', hitung: false, janjianId: null };
    v.asal.push({ jam: e.jam || '', label: e.asal });
    if (e.catatan) v.catatan.push(e.catatan);
    if (e.hitung) { v.hitung = true; if (!v.jam || (e.jam && e.jam < v.jam)) v.jam = e.jam; }
    else if (!v.hitung && e.jam && (!v.jam || e.jam < v.jam)) v.jam = e.jam;
    if ((URUT_ST[e.status] ?? 0) >= (URUT_ST[v.status] ?? 0)) v.status = e.status;
    if (e.janjianId && !v.janjianId) v.janjianId = e.janjianId;
    peta.set(k, v);
  };
  jj.forEach(j => {
    if (j.status === 'Datang') tambah(j.tgl, j, { asal: j.jenis === JENIS_TANPA_JANJI ? 'Datang tanpa janji' : 'Janji temu · ' + j.jenis, jam: j.jam_datang || j.jam,
      status: 'Datang', hitung: true, catatan: [ketAgent(j), j.unit_dilihat, j.hasil, j.hasil_catatan].filter(Boolean).join(' · '), janjianId: j.id });
    else tambah(j.tgl, j, { asal: 'Janji temu · ' + j.jenis + (j.reschedule_n ? ` · reschedule ${j.reschedule_n}×` : ''), jam: j.jam,
      status: perluUpdate(j, now) ? 'Perlu update' : 'Akan datang', hitung: false, catatan: j.catatan || '', janjianId: j.id });
  });
  walk.forEach(l => tambah(l.tgl, l, { asal: 'Walk in baru' + (l.walkin_info ? ' · tahu dari ' + l.walkin_info : ''), jam: jamWIB(l.created_at), status: 'Walk in', hitung: true,
    catatan: [l.sumber_detail, l.catatan].filter(Boolean).join(' · ') }));
  trx.forEach(t => tambah(t.tgl, t, { asal: t.jenis + (t.unit ? ' · ' + t.unit : ''), jam: jamWIB(t.created_at), status: t.jenis, hitung: true, catatan: t.catatan || '' }));
  return [...peta.values()].map(v => {
    v.asal.sort((a, b) => (a.jam || '99').localeCompare(b.jam || '99'));
    const jenisAsal = v.asal.map(a => a.label.split(' · ')[0]);
    v.asalTeks = v.asal.map(a => a.label).join(' → ');
    v.kategori = jenisAsal.some(a => a === 'Reserved' || a === 'Booking') ? 'trx' : jenisAsal.includes('Walk in baru') ? 'walkin'
      : jenisAsal.includes('Datang tanpa janji') ? 'tanpa' : 'janji';
    v.catatanTeks = [...new Set(v.catatan)].join(' · ');
    v.agent = v.asal.some(a => /Kunjungan agent/i.test(a.label));
    return v;
  }).sort((a, b) => a.tgl.localeCompare(b.tgl) || (a.jam || '99').localeCompare(b.jam || '99'));
}
export function ringkasVisitor(list) {
  const datang = list.filter(v => v.hitung);
  const by = k => datang.filter(v => v.kategori === k).length;
  return { total: datang.length, janji: by('janji'), walkin: by('walkin'), tanpa: by('tanpa'), trx: by('trx'), agent: datang.filter(v => v.agent).length,
    akanDatang: list.filter(v => !v.hitung && v.status === 'Akan datang').length, perluUpdate: list.filter(v => !v.hitung && v.status === 'Perlu update').length };
}
export { tglWIB };

// ===== Show-up rate janji temu — dihitung PER LEAD, bukan per kejadian =====
// Lead yang punya janji temu (bukan "datang tanpa janji" / kunjungan agent) bertanggal di periode ini:
//  · Datang  → janjinya Datang, ATAU lead itu (atau lead dobel bernomor WA sama) tercatat berkunjung (visitor dari sumber mana pun: janji, tanpa janji,
//              walk in, Reserved/Booking datang) dalam ±7 hari dari tanggal janjinya — mis. janji Minggu dibatalkan karena sudah datang Jumat
//  · Belum di-update → masih ada janji yang jam-nya lewat tapi belum diisi hasilnya
//  · Batal   → selain itu (semua janjinya batal). Reschedule tidak dihitung terpisah: janji yang dipindah tetap satu janji.
export async function hitungShowUp(sql, { dari, sampai, pp = null, sales = null, now = sekarangWIB() }) {
  await siapkanJanjian(sql);
  const jj = await sql`SELECT j.id, j.lead_code, j.sales, j.project, j.jenis, j.tgl::text AS tgl, j.jam, j.status, j.batal_alasan, l.nama, l.created_by AS lead_by
    FROM janjian j LEFT JOIN leads l ON l.lead_code = j.lead_code
    WHERE j.tgl >= ${dari}::date AND j.tgl <= ${sampai}::date AND j.jenis <> ${JENIS_TANPA_JANJI} AND j.jenis !~* 'kunjungan agent'
      AND (${pp}::text[] IS NULL OR j.project = ANY(${pp}::text[])) AND (${sales}::text IS NULL OR j.sales = ${sales})`;
  const dipakai = jj.filter(j => j.status === 'Datang' || j.status === 'Batal' || perluUpdate(j, now));
  if (!dipakai.length) return [];
  const vis = (await hitungVisitor(sql, { dari: geserTgl(dari, -7), sampai: geserTgl(sampai, 7) > now.tgl ? now.tgl : geserTgl(sampai, 7), pp, now }))
    .filter(v => v.hitung);
  // Lead dobel (nomor WA sama, mis. diinput Marcom & sales): kunjungan di lead yang satu ikut dihitung untuk janji di lead yang lain
  const kodes = [...new Set([...vis.map(v => v.lead_code), ...dipakai.map(j => j.lead_code)])];
  const waKey = new Map();
  try { (await sql`SELECT lead_code, right(regexp_replace(COALESCE(wa, ''), '[^0-9]', '', 'g'), 9) AS k FROM leads WHERE lead_code = ANY(${kodes})`)
    .forEach(r => { if (r.k && r.k.length === 9) waKey.set(r.lead_code, 'wa:' + r.k); }); } catch (e) { console.error('show-up wa', e); }
  const kunjungan = new Map();
  const catat = (k, t) => { if (!kunjungan.has(k)) kunjungan.set(k, []); kunjungan.get(k).push(t); };
  vis.forEach(v => { catat(v.lead_code, v.tgl); if (waKey.has(v.lead_code)) catat(waKey.get(v.lead_code), v.tgl); });
  const selisih = (a, b) => Math.abs(Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000;
  const per = new Map();
  dipakai.forEach(j => { if (!per.has(j.lead_code)) per.set(j.lead_code, []); per.get(j.lead_code).push(j); });
  return [...per.entries()].map(([lead, js]) => {
    const a = js[js.length - 1];
    const datangJanji = js.find(j => j.status === 'Datang');
    const tglVisit = [...(kunjungan.get(lead) || []), ...(kunjungan.get(waKey.get(lead)) || [])].find(t => js.some(j => selisih(t, j.tgl) <= 7));
    const hasil = datangJanji || tglVisit ? 'Datang' : js.some(j => j.status === 'Terjadwal') ? 'Belum di-update' : 'Batal';
    const ket = datangJanji ? `datang ${datangJanji.tgl}` : tglVisit ? `janji ${js.map(j => j.tgl).join(', ')} · tercatat berkunjung ${tglVisit}`
      : hasil === 'Batal' ? (js.map(j => j.batal_alasan).filter(Boolean)[0] || '') : 'jam janji sudah lewat';
    return { lead_code: lead, nama: a.nama, sales: a.sales, project: a.project, lead_by: a.lead_by, tgl: js.map(j => j.tgl).sort()[0], janji: js.length, hasil, ket };
  });
}
