// ===== Kepatuhan SOP Follow Up Marcom: Hari 1 → 3 → 7 → 21 → 60 =====
// Chat masuk ke WA official → Marcom input lead (tanpa sales) dan follow up sesuai SOP sampai lead membalas.
// Lead membalas (FU "Reply"/balas) atau dioper ke sales ("Leads to Sales") → keluar dari SOP Marcom.
// Hari 60 tanpa respon → Drop.
// Jatuh tempo dihitung dari tanggal lead masuk (Hari 1 = hari chat masuk & lead diinput): Hari 3 = +3, Hari 7 = +7, Hari 21 = +21, Hari 60 = +60.
// FU Marcom dicocokkan ke tahap secara berurutan (label boleh keliru): lead diinput Marcom = Hari 1 terkerjakan;
// FU berikutnya mengisi tahap berikutnya — kecuali FU itu baru dilakukan saat tahap sesudahnya sudah jatuh tempo, maka tahap di antaranya terlewat.
//   tepat    = dikerjakan paling lambat 1 hari setelah jatuh tempo
//   telat    = dikerjakan lebih dari 1 hari setelah jatuh tempo
//   terlewat = tidak dikerjakan sampai lead di-drop / sampai hari ini (lewat >1 hari). Lead yang akhirnya membalas & dioper tidak dihitung terlewat
//              (jeda FU-nya bisa karena sedang bercakap) — tahap yang dikerjakan tetap dinilai tepat/telat.
import { hariIniWIB, tambahHari } from '@/lib/fuwajib';

export const SOP_MARCOM = [
  { hari: 1, off: 0, label: 'Follow Up day-1' },
  { hari: 3, off: 3, label: 'Follow Up day-3' },
  { hari: 7, off: 7, label: 'Follow Up day-7' },
  { hari: 21, off: 21, label: 'Follow Up day-21' },
  { hari: 60, off: 60, label: 'Follow Up day-60' },
];
const TOLERANSI = 1;
const selisih = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
const tahapDari = d => { const m = String(d || '').match(/^Follow Up day-(\d+)/i); return m ? Number(m[1]) : null; };

export async function kepatuhanMarcom(sql, { lihat = () => true, hari = 90 } = {}) {
  const today = hariIniWIB(), dari = tambahHari(today, -hari);
  const tim = await sql`SELECT username, name FROM users WHERE role = 'markom'`;
  const namaTim = Object.fromEntries(tim.map(u => [u.username, u.name || u.username]));
  const uTim = tim.map(u => u.username);
  if (!uTim.length) return { today, dari, sop: SOP_MARCOM, orang: [], tahap: [], terlambat: [], totalTerlambat: 0, tuntasBelumDrop: 0 };
  let leads = await sql`SELECT lead_code, nama, wa, project, sales, status, tgl::text AS tgl, created_by, next_fu::text AS next_fu
    FROM leads WHERE tgl >= ${dari}::date AND tgl <= ${today}::date
      AND (created_by = ANY(${uTim}::text[]) OR EXISTS (SELECT 1 FROM followups f WHERE f.lead_code = leads.lead_code AND f.created_by = ANY(${uTim}::text[])))`;
  leads = leads.filter(l => lihat(l));
  const codes = leads.map(l => l.lead_code);
  const fu = codes.length ? await sql`SELECT lead_code, tgl::text AS tgl, detail, next_action, balas, created_by FROM followups
    WHERE lead_code = ANY(${codes}::text[]) AND created_by = ANY(${uTim}::text[]) ORDER BY tgl, id` : [];
  const per = {}; fu.forEach(f => (per[f.lead_code] ||= []).push(f));
  const orang = {}, tahap = Object.fromEntries(SOP_MARCOM.map(s => [s.hari, { hari: s.hari, wajib: 0, tepat: 0, telat: 0, terlewat: 0 }]));
  const baris = u => (orang[u] ||= { username: u, nama: namaTim[u] || u, lead: 0, aktif: 0, dioper: 0, drop: 0, wajib: 0, tepat: 0, telat: 0, terlewat: 0, terlambatSekarang: 0 });
  const terlambat = [];
  let tuntasBelumDrop = 0;
  for (const l of leads) {
    const arr = per[l.lead_code] || [];
    const pic = uTim.includes(l.created_by) ? l.created_by : (arr[arr.length - 1]?.created_by || l.created_by);
    if (!uTim.includes(pic)) continue;
    const r = baris(pic); r.lead++;
    // Kapan lead keluar dari SOP Marcom: dioper ke sales, membalas, atau di-drop
    const keluarOper = arr.find(f => String(f.detail || '').startsWith('Leads to Sales'))?.tgl || null;
    const keluarBalas = arr.find(f => f.balas === true || /^Reply/i.test(f.detail || ''))?.tgl || null;
    const keluarDrop = arr.find(f => f.next_action === 'Drop' || /Drop:/i.test(f.detail || ''))?.tgl || (l.status === 'Drop' ? (arr[arr.length - 1]?.tgl || today) : null);
    const keluar = [keluarOper, keluarBalas, keluarDrop].filter(Boolean).sort()[0]
      || (l.sales ? (arr[arr.length - 1]?.tgl || l.tgl) : null);   // dioper tanpa catatan: anggap keluar di FU Marcom terakhir
    const dioper = !!(keluarOper || l.sales || keluarBalas);
    if (keluarOper || l.sales) r.dioper++; else if (keluarDrop) r.drop++;
    const masihMarcom = !l.sales && !keluar && !['Drop', 'Booking', 'Closing', 'Batal', 'Lost'].includes(l.status);
    if (masihMarcom) r.aktif++;
    // FU SOP = FU Marcom selain catatan oper & balasan konsumen, urut tanggal
    const fuSop = arr.filter(f => !String(f.detail || '').startsWith('Leads to Sales') && !(f.balas === true || /^Reply/i.test(f.detail || ''))).map(f => f.tgl);
    if (uTim.includes(l.created_by) && !(fuSop[0] && fuSop[0] <= l.tgl)) fuSop.unshift(l.tgl); // input lead = balasan pertama (Hari 1)
    let idx = 0, tahapBerikut = null, kenaHari60 = false;
    const batas = keluar || today;
    for (let i = 0; i < SOP_MARCOM.length; i++) {
      const s = SOP_MARCOM[i], jatuh = tambahHari(l.tgl, s.off);
      if (keluar && jatuh > keluar) break;            // lead sudah keluar sebelum tahap ini jatuh tempo
      const t = tahap[s.hari];
      const lanjut = SOP_MARCOM[i + 1] ? tambahHari(l.tgl, SOP_MARCOM[i + 1].off) : null;
      while (idx < fuSop.length && fuSop[idx] < tambahHari(jatuh, -1)) idx++;   // FU ekstra sebelum jatuh tempo tahap ini
      const kerja = idx < fuSop.length && !(lanjut && fuSop[idx] >= lanjut) ? fuSop[idx] : null;
      if (kerja) {
        idx++; t.wajib++; r.wajib++; tahapBerikut = null;
        if (selisih(jatuh, kerja) <= TOLERANSI) { t.tepat++; r.tepat++; } else { t.telat++; r.telat++; }
        if (s.hari === 60) kenaHari60 = true;
        continue;
      }
      if (selisih(jatuh, batas) <= TOLERANSI) break;  // belum jatuh tempo / masih dalam toleransi
      if (dioper) break;                                // lead akhirnya membalas & dioper: tahap kosong sebelumnya bisa jadi karena sedang bercakap — tidak dihitung terlewat
      t.wajib++; t.terlewat++; r.wajib++; r.terlewat++;
      if (masihMarcom) tahapBerikut = { ...s, jatuh, lewat: selisih(jatuh, today) }; // tahap terakhir yang sudah lewat
    }
    if (masihMarcom && tahapBerikut?.lewat > TOLERANSI) {
      r.terlambatSekarang++;
      terlambat.push({ lead_code: l.lead_code, nama: l.nama, wa: l.wa, project: l.project, marcom: r.nama, masuk: l.tgl,
        tahap: 'Hari ' + tahapBerikut.hari, jatuh: tahapBerikut.jatuh, telat: tahapBerikut.lewat, next_fu: l.next_fu, terakhir: arr[arr.length - 1]?.tgl || null });
    }
    if (masihMarcom && kenaHari60) tuntasBelumDrop++;
  }
  const orangArr = Object.values(orang).map(r => ({ ...r, persen: r.wajib ? Math.round(r.tepat / r.wajib * 100) : null }))
    .sort((a, b) => b.terlambatSekarang - a.terlambatSekarang || b.lead - a.lead);
  terlambat.sort((a, b) => b.telat - a.telat);
  return { today, dari, sop: SOP_MARCOM, orang: orangArr, tahap: Object.values(tahap), terlambat: terlambat.slice(0, 150), totalTerlambat: terlambat.length, tuntasBelumDrop };
}
