import { db, siapkanStatusLog, tandaiOleh } from '@/lib/db';
import { bolehDigital } from '@/lib/digital-akses';
import { requireUser, lihatBaris, bolehProyek, pesanProyek } from '@/lib/auth';
import { denganLog } from '@/lib/log';
import { sinkronJanjianLead, catatWalkin } from '@/lib/janjian';
import { siapkanFuWajib, mulaiJadwalBaru } from '@/lib/fuwajib-db';
import { siapkanKontak, bersihKontak, normWA } from '@/lib/kontak';

export const dynamic = 'force-dynamic';

// Keterangan sumber lead "Lainnya" / Walk In tahu dari "Lainnya" (wajib disebutkan di Form Input)
const perluDetail = x => x.sumber === 'Lainnya' || (/walk/i.test(x.sumber || '') && x.walkin_info === 'Lainnya');
let kolomSumberDetail = false;
async function siapkanSumberDetail(sql) {
  if (kolomSumberDetail) return;
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS sumber_detail text`; kolomSumberDetail = true; } catch {}
}

// Kode iklan WA dari pesan pertama (mis. BD14-2 = project BIO DISTRICT, campaign id 14, iklan ke-2) -> campaign & kreatif
async function petakanKodeWA(sql, kode) {
  const k = String(kode || '').trim().toUpperCase().replace(/[()\s]/g, '');
  const m = /^([A-Z]{2,3})(\d+)-(\d+)$/.exec(k);
  if (!m) return null;
  try {
    const c = await sql`SELECT nama FROM mi_campaigns WHERE id = ${Number(m[2])}`;
    if (c.length) return { campaign: c[0].nama, konten: k };
  } catch {}
  return null;
}

// Campaign harus milik project lead yang sama (mencegah lead Bio ditandai campaign Permai, dan sebaliknya)
async function cekCampaignProject(sql, campaign, project) {
  if (!campaign || !project) return null;
  try {
    const c = (await sql`SELECT project FROM mi_campaigns WHERE lower(nama) = lower(${campaign}) LIMIT 1`)[0];
    if (c && c.project && c.project !== project) return `Campaign "${campaign}" milik ${c.project}, sedangkan lead ini ${project} — pilih campaign ${project}`;
  } catch {}
  return null;
}

export async function GET(req) {
  const { user, err } = await requireUser(); if (err) return err;
  const sql = db();
  try { await siapkanFuWajib(sql); } catch (e) { console.error('fu wajib', e); }
  await siapkanSumberDetail(sql);
  const semua = new URL(req.url).searchParams.get('all') === '1'; // dipakai dashboard markom
  let rows;
  // creator_role: peran pembuat lead — dipakai laporan "lead dari Marcom"
  if (user.role === 'sales') rows = await sql`SELECT l.*, u.role AS creator_role FROM leads l LEFT JOIN users u ON u.username = l.created_by WHERE l.sales = ${user.name} ORDER BY l.id`;
  // Marcom: satu tim berbagi data — semua lead yang diinput akun berperan marcom (aktif maupun nonaktif)
  else if (user.role === 'markom' && !semua) rows = await sql`SELECT l.*, u.role AS creator_role FROM leads l JOIN users u ON u.username = l.created_by AND u.role = 'markom' ORDER BY l.id`;
  else rows = await sql`SELECT l.*, u.role AS creator_role FROM leads l LEFT JOIN users u ON u.username = l.created_by ORDER BY l.id`;
  // Akun per project: hanya lead project yang diizinkan
  if (user.projects) rows = rows.filter(r => lihatBaris(user, r));
  return Response.json(rows);
}

async function _POST(req) {
  const { user, err } = await requireUser(); if (err) return err;
  const b = await req.json();
  if (b.project && !bolehProyek(user, b.project)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  if (!b.nama) return Response.json({ error: 'Nama konsumen wajib diisi' }, { status: 400 });
  if (b.status === 'Batal') return Response.json({ error: 'Status Batal hanya terisi otomatis dari transaksi Batal' }, { status: 400 });
  if (b.status === 'Drop' && !String(b.alasan || '').trim()) return Response.json({ error: 'Alasan drop wajib diisi' }, { status: 400 });
  let sales = user.role === 'sales' ? user.name : (b.sales || '');
  // Other Sales (internal employee / external tanpa akun) — diinput Manager / CEO sebagai cadangan link
  let otherInfo = null;
  if (b.other && ['manager', 'ceo'].includes(user.role)) {
    const { cekDataOther, simpanDok, daftarkanOther } = await import('@/lib/other-sales');
    const c = cekDataOther(b.other); if (c.error) return Response.json({ error: c.error }, { status: 400 });
    if (String(b.wa || '').replace(/\D/g, '').length < 9) return Response.json({ error: 'No. WhatsApp konsumen wajib diisi untuk penjualan Other Sales' }, { status: 400 });
    const sq = db();
    try {
      const ktp = b.other.ktp?.data ? await simpanDok(sq, b.project, { nama: 'KTP ' + c.d.nama, data: b.other.ktp.data }) : null;
      const npwp = b.other.npwp?.data ? await simpanDok(sq, b.project, { nama: 'NPWP ' + c.d.nama, data: b.other.npwp.data }) : null;
      otherInfo = await daftarkanOther(sq, b.project, { ...c.d, ktp, npwp }, user.username);
    } catch (e) { return Response.json({ error: e.message }, { status: 502 }); }
    sales = otherInfo.nama; otherInfo.jenis = c.d.jenis;
  }
  // Markom boleh input lead tanpa sales — PIC ditetapkan nanti via Leads to Sales
  if (!sales && user.role !== 'markom') return Response.json({ error: 'Sales / PIC wajib dipilih' }, { status: 400 });
  // Markom langsung mengoper lead baru ke sales → data kualifikasi minimal 3 dari 5 (atau alasan dilewati)
  if (sales && user.role === 'markom' && !otherInfo) { const { cekKualOper } = await import('@/lib/kualifikasi-lead'); const e = cekKualOper(b, b.kual_lewati); if (e) return Response.json({ error: e, kualifikasi: true }, { status: 400 }); }
  const sql = db();
  // Sales hanya boleh nama akun Sales yang aktif (menu Pengguna)
  if (sales && user.role !== 'sales' && !(bolehDigital(user) && sales === user.name)) {
    const ok = await sql`SELECT 1 FROM users WHERE role = 'sales' AND active = true AND name = ${sales}`;
    if (!ok.length) return Response.json({ error: `"${sales}" bukan akun Sales aktif — pilih sales yang terdaftar di menu Pengguna` }, { status: 400 });
  }
  try { await siapkanFuWajib(sql); } catch (e) { console.error('fu wajib', e); }
  await siapkanStatusLog(sql);
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS usia text`; } catch {}
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS gender text`; } catch {}
  await siapkanKontak(sql);
  if (b.kode_wa) { const pk = await petakanKodeWA(sql, b.kode_wa); if (pk) { if (!b.campaign) b.campaign = pk.campaign; if (!b.konten) b.konten = pk.konten; } }
  { const salah = await cekCampaignProject(sql, b.campaign, b.project); if (salah) return Response.json({ error: salah }, { status: 400 }); }
  // 🛑 Anti-duplikat: satu nomor WA = satu lead (08xx / +62 / 62 dianggap sama)
  let waN = String(b.wa || '').replace(/[^0-9]/g, '');
  if (waN.startsWith('0')) waN = '62' + waN.slice(1); else if (waN.startsWith('8')) waN = '62' + waN;
  if (waN.length >= 9 && !(['manager', 'ceo'].includes(user.role) && b.force)) {
    const dup = await sql`SELECT l.lead_code, l.nama, l.sales, l.project, l.status, u.name AS pembuat, u.role AS pembuat_role
      FROM leads l LEFT JOIN users u ON u.username = l.created_by
      WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(l.wa,''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${waN}
         OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(l.kontak, '[]'::jsonb)) k
                    WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(k->>'wa',''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${waN})
      ORDER BY l.id LIMIT 1`;
    if (dup.length) {
      const d = dup[0];
      // Walk in dari konsumen yang sudah terdaftar (project sama): tidak dibuat lead baru — kedatangannya langsung dicatat ke lead lama
      // di daily visitor (sales tidak perlu input ulang lewat menu Janjian & Visitor)
      if (/walk/i.test(b.sumber || '') && (!d.project || !b.project || d.project === b.project)) {
        const ket = ['Walk in (lead lama datang langsung)', b.walkin_info ? 'tahu dari ' + b.walkin_info : '', user.role === 'sales' && d.sales !== user.name ? 'dilayani ' + user.name : '', b.catatan || ''].filter(Boolean).join(' · ');
        const w = await catatWalkin(sql, { leadCode: d.lead_code, tgl: b.tgl, oleh: user.username, catatan: ket });
        if (w?.baru) {
          try { await sql`INSERT INTO followups (lead_code, tgl, detail, objection, next_action, next_tgl, wa_pesan, created_by)
            VALUES (${d.lead_code}, ${w.tgl}, ${'Konsumen datang langsung (walk in) — dicatat dari Form Input' + (b.catatan ? ' · ' + String(b.catatan).slice(0, 300) : '')}, '', '', null, '', ${user.username})`; } catch (e) { console.error('fu walkin lama', e); }
        }
        return Response.json({ ok: true, visitorLama: true, lead_code: d.lead_code, nama: d.nama, sales: d.sales || '', sudahTercatat: !w?.baru,
          pesan: `${d.nama} sudah terdaftar sebagai ${d.lead_code} (PIC: ${d.sales || 'belum ada'}) — tidak dibuat lead baru. Kedatangan ${w?.baru ? 'dicatat' : 'sudah tercatat'} di daily visitor${w?.baru ? ' dan status lead jadi Site Visit' : ''}.` });
      }
      const asal = d.pembuat_role === 'markom' ? ' (dari Marcom ' + d.pembuat + ')' : '';
      return Response.json({
        error: `Nomor WA ini sudah terdaftar sebagai ${d.lead_code} — ${d.nama}, PIC: ${d.sales || 'belum ada'}${asal}. Gunakan lead tersebut, jangan input ulang.`,
        dup: d,
      }, { status: 409 });
    }
  }
  const wInfo = /walk/i.test(b.sumber || '') ? (b.walkin_info || '') : '';
  // Walk in: foto konsumen → Google Drive akun marketing project (wajib bila penyimpanan foto sudah dipasang)
  let fotoRef = null;
  if (/walk/i.test(b.sumber || '')) {
    const { driveSiap, simpanFoto } = await import('@/lib/foto-drive');
    if (b.foto?.data && driveSiap(b.project)) { try { fotoRef = await simpanFoto(b.project, { nama: `walkin ${b.tgl || ''} ${b.nama}`, data: b.foto.data, folder: 'Walk in' }); } catch (e) { return Response.json({ error: e.message }, { status: 502 }); } }
    else if (driveSiap(b.project)) return Response.json({ error: 'Foto konsumen walk in wajib dilampirkan' }, { status: 400 });
  }
  await siapkanSumberDetail(sql);
  const ins = await sql`INSERT INTO leads (tgl, nama, wa, email, domisili, kerja, sumber, walkin_info, project, tipe, tujuan, budget, bayar, sales, status, catatan, next_fu, campaign, konten, usia, created_by)
    VALUES (${b.tgl || null}, ${b.nama}, ${b.wa || ''}, ${b.email || ''}, ${b.domisili || ''}, ${b.kerja || ''},
            ${b.sumber || ''}, ${wInfo}, ${b.project || ''}, ${b.tipe || ''}, ${b.tujuan || ''}, ${Number(b.budget) || 0},
            ${b.bayar || ''}, ${sales}, ${b.status || 'New'}, ${b.catatan || ''}, ${b.next_fu || null}, ${b.campaign || ''}, ${b.konten || ''}, ${b.usia || ''}, ${user.username})
    RETURNING id`;
  if (['Laki-laki', 'Perempuan'].includes(b.gender)) await sql`UPDATE leads SET gender = ${b.gender} WHERE id = ${ins[0].id}`;
  if (perluDetail(b) && b.sumber_detail) await sql`UPDATE leads SET sumber_detail = ${String(b.sumber_detail).trim().slice(0, 200)} WHERE id = ${ins[0].id}`;
  if (Array.isArray(b.kontak)) await sql`UPDATE leads SET kontak = ${JSON.stringify(bersihKontak(b.kontak, b.wa))}::jsonb WHERE id = ${ins[0].id}`;
  if (otherInfo) await sql`UPDATE leads SET other_id = ${otherInfo.id}, sales_tipe = ${otherInfo.jenis === 'External' ? 'other-external' : 'other-internal'} WHERE id = ${ins[0].id}`;
  if (fotoRef) { try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS foto text`; await sql`UPDATE leads SET foto = ${fotoRef} WHERE id = ${ins[0].id}`; } catch (e) { console.error('foto lead', e); } }
  const id = ins[0].id;
  const code = 'LEAD-' + String(id).padStart(4, '0');
  await sql`UPDATE leads SET lead_code = ${code} WHERE id = ${id}`;
  if (b.status === 'Drop') await tandaiOleh(sql, code, user.username, String(b.alasan).trim());
  // Catat serah terima awal bila lead langsung punya PIC (tidak boleh menggagalkan penyimpanan)
  if (sales) {
    try {
      await sql`INSERT INTO lead_assign (lead_code, dari, ke, oleh) VALUES (${code}, ${''}, ${sales}, ${user.username})`;
    } catch (e) { /* tabel riwayat belum ada — lewati */ }
    // Standar FU wajib: lead yang langsung punya sales mulai dijadwalkan hari ini (Hari 1)
    if (!['Booking', 'Closing', 'Drop', 'Batal'].includes(b.status || 'New')) { try { await mulaiJadwalBaru(sql, code); } catch (e) { console.error('jadwal fu', e); } }
  }
  // Web Push: lead baru dari Marcom / Manager langsung ke HP sales pemegangnya
  if (sales && user.role !== 'sales') {
    try { const { kirimPush } = await import('@/lib/push'); const u = await sql`SELECT username FROM users WHERE name = ${sales} AND role = 'sales' AND active = true`;
      if (u.length) await kirimPush(sql, { usernames: u.map(x => x.username) }, { judul: '📩 Lead baru untukmu', isi: `${b.nama}${b.project ? ' · ' + b.project : ''}${b.sumber ? ' · ' + b.sumber : ''} — segera follow up selagi masih hangat!`, url: '/form?tab=fu&lead=' + code, tag: 'lead-' + code }); } catch (e) { console.error('push lead', e); }
  }
  // Distribusi lead otomatis: lead tanpa sales langsung dibagi bergiliran; lead yang dipilihkan sales oleh Marcom / Manager diukur waktu responnya
  // (lead tanpa sales masuk antrian Marcom — dibagi otomatis bila 🔥 dan belum dioper dalam batas waktu)
  let dibagi = null;
  try {
    const d = await import('@/lib/distribusi-lead');
    await d.siapkanDistribusi(sql);
    if (b.rencana_beli) await sql`UPDATE leads SET rencana_beli = ${String(b.rencana_beli).slice(0, 30)} WHERE id = ${id}`;
    if (!otherInfo && !['Drop', 'Batal', 'Booking', 'Closing', 'Reserved'].includes(b.status || 'New')) {
      if (!sales) { const r = await d.cekAntrian(sql, code); dibagi = r?.sales || null; }
      else if (user.role !== 'sales') await d.catatOperManual(sql, code, sales);
    }
  } catch (e) { console.error('distribusi lead', e); }
  // Walk in baru → langsung tercatat di daily visitor (Janjian & Visitor) pada tanggal lead
  let visitor = false;
  if (/walk/i.test(b.sumber || '')) {
    try { const w = await catatWalkin(sql, { leadCode: code, tgl: b.tgl, oleh: user.username, catatan: ['Walk in baru — otomatis dari Form Input', wInfo ? 'tahu dari ' + wInfo : ''].filter(Boolean).join(' · ') }); visitor = !!w; }
    catch (e) { console.error('walkin visitor', e); }
  }
  return Response.json({ ok: true, id, lead_code: code, dibagi: dibagi || undefined, visitor: visitor || undefined });
}

async function _PATCH(req) {
  const { user, err } = await requireUser(); if (err) return err;
  const b = await req.json();
  if (!b.id) return Response.json({ error: 'id wajib' }, { status: 400 });
  const sql = db();
  try { await siapkanFuWajib(sql); } catch (e) { console.error('fu wajib', e); }
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS usia text`; } catch {}
  try { await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS gender text`; } catch {}
  await siapkanSumberDetail(sql);
  const rows = await sql`SELECT * FROM leads WHERE id = ${b.id}`;
  if (!rows.length) return Response.json({ error: 'Lead tidak ditemukan' }, { status: 404 });
  const cur = rows[0];
  // Mengganti sales hanya ke akun Sales aktif; nilai lama (agent / tanpa akun) tetap boleh dipertahankan
  if (typeof b.sales === 'string' && b.sales && b.sales !== cur.sales && user.role !== 'sales' && !/\(Other Sales/i.test(b.sales) && !(bolehDigital(user) && (b.sales === user.name || b.sales_bebas === true))) {
    const ok = await sql`SELECT 1 FROM users WHERE role = 'sales' AND active = true AND name = ${b.sales}`;
    if (!ok.length) return Response.json({ error: `"${b.sales}" bukan akun Sales aktif — pilih sales yang terdaftar di menu Pengguna` }, { status: 400 });
  }
  // Alasan drop wajib diisi saat status diubah ke Drop (tercatat di riwayat status & report)
  if (b.status === 'Batal' && cur.status !== 'Batal') return Response.json({ error: 'Status Batal hanya terisi otomatis dari transaksi Batal — input lewat Form Input → Transaksi' }, { status: 400 });
  if (b.status === 'Drop' && cur.status !== 'Drop' && !String(b.alasan || '').trim()) return Response.json({ error: 'Alasan drop wajib diisi' }, { status: 400 });
  if (user.role === 'sales' && cur.sales !== user.name) {
    return Response.json({ error: 'Lead ini bukan milik Anda' }, { status: 403 });
  }
  if (!lihatBaris(user, cur)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  if ('project' in b && b.project && !bolehProyek(user, b.project)) return Response.json({ error: pesanProyek(user) }, { status: 403 });
  const FIELDS = ['tgl', 'nama', 'wa', 'email', 'domisili', 'kerja', 'sumber', 'walkin_info', 'sumber_detail', 'project', 'tipe', 'tujuan', 'budget', 'bayar', 'status', 'catatan', 'next_fu', 'campaign', 'konten', 'usia', 'gender'];
  const m = { ...cur };
  for (const k of FIELDS) if (k in b) m[k] = b[k];
  if (b.kode_wa) { const pk = await petakanKodeWA(sql, b.kode_wa); if (pk) { if (!m.campaign) m.campaign = pk.campaign; if (!m.konten) m.konten = pk.konten; } }
  if ((m.campaign || '') !== (cur.campaign || '') || (m.project || '') !== (cur.project || '')) { const salah = await cekCampaignProject(sql, m.campaign, m.project); if (salah) return Response.json({ error: salah }, { status: 400 }); }
  let operKe = null, otherBaru = null;
  if (b.other && ['manager', 'ceo'].includes(user.role)) {
    const { cekDataOther, simpanDok, daftarkanOther } = await import('@/lib/other-sales');
    const c = cekDataOther(b.other); if (c.error) return Response.json({ error: c.error }, { status: 400 });
    if (String(b.wa ?? cur.wa ?? '').replace(/\D/g, '').length < 9) return Response.json({ error: 'No. WhatsApp konsumen wajib diisi untuk penjualan Other Sales' }, { status: 400 });
    try {
      const pj = b.project || cur.project;
      const ktp = b.other.ktp?.data ? await simpanDok(sql, pj, { nama: 'KTP ' + c.d.nama, data: b.other.ktp.data }) : null;
      const npwp = b.other.npwp?.data ? await simpanDok(sql, pj, { nama: 'NPWP ' + c.d.nama, data: b.other.npwp.data }) : null;
      otherBaru = await daftarkanOther(sql, pj, { ...c.d, ktp, npwp }, user.username); otherBaru.jenis = c.d.jenis;
    } catch (e) { return Response.json({ error: e.message }, { status: 502 }); }
    b.sales = otherBaru.nama;
  }
  if (['manager', 'ceo', 'markom'].includes(user.role) && 'sales' in b && b.sales) {
    // sales_bebas (khusus Head of Sales & Marketing): koreksi nama sales / agent tanpa akun pada data penjualan lama —
    // hanya mengganti nama, bukan oper lead (tanpa jadwal FU, notifikasi, atau catatan distribusi)
    const koreksiNama = b.sales_bebas === true && bolehDigital(user);
    if ((cur.sales || '') !== b.sales && !koreksiNama) operKe = b.sales;
    m.sales = String(b.sales).trim().slice(0, 120);
  }
  if (!m.nama) return Response.json({ error: 'Nama tidak boleh kosong' }, { status: 400 });
  // Markom mengoper lead ke sales → data kualifikasi minimal 3 dari 5 (atau alasan dilewati)
  if (operKe && user.role === 'markom' && !otherBaru) {
    const { cekKualOper } = await import('@/lib/kualifikasi-lead');
    const e = cekKualOper({ ...m, ...Object.fromEntries(['domisili', 'budget', 'bayar', 'usia', 'tujuan'].filter(k => k in b).map(k => [k, b[k]])) }, b.kual_lewati);
    if (e) return Response.json({ error: e, kualifikasi: true }, { status: 400 });
  }
  // Sales mengubah data KRUSIAL lead (nama, WA & kontak tambahan, tanggal, sumber, project) → perlu persetujuan Manager. Field profil lain, status, jadwal FU & catatan langsung tersimpan.
  let ajuan = null;
  if (user.role === 'sales') {
    const { siapkanLeadUbah, FIELD_SETUJU, samaNilai } = await import('@/lib/lead-ubah');
    const ubah = [];
    for (const k of FIELD_SETUJU) if (k in b && !samaNilai(k, b[k], cur[k])) { ubah.push({ field: k, lama: cur[k] ?? '', baru: b[k] ?? '' }); m[k] = cur[k]; }
    if (Array.isArray(b.kontak)) {
      const baru = bersihKontak(b.kontak, cur.wa), lama = Array.isArray(cur.kontak) ? cur.kontak : [];
      if (JSON.stringify(baru) !== JSON.stringify(bersihKontak(lama, cur.wa))) ubah.push({ field: 'kontak', lama, baru });
      delete b.kontak;
    }
    if (ubah.length) {
      await siapkanLeadUbah(sql);
      await sql`UPDATE lead_ubah SET status = 'Diganti' WHERE lead_code = ${cur.lead_code} AND status = 'Menunggu' AND diajukan_oleh = ${user.username}`;
      await sql`INSERT INTO lead_ubah (lead_code, lead_id, perubahan, diajukan_oleh, nama_pengaju) VALUES (${cur.lead_code}, ${cur.id}, ${JSON.stringify(ubah)}::jsonb, ${user.username}, ${user.name})`;
      ajuan = ubah.length;
    }
  }
  // Oper hanya ke sales yang memegang project lead ini (bila sales tsb dibatasi per project)
  if (operKe && m.project && !otherBaru) {
    try {
      const t = await sql`SELECT projects FROM users WHERE name = ${operKe} AND role = 'sales' LIMIT 1`;
      const pp = t[0]?.projects;
      if (Array.isArray(pp) && pp.length && !pp.includes(m.project)) return Response.json({ error: `${operKe} hanya memegang project ${pp.join(', ')} — pilih sales ${m.project}` }, { status: 400 });
    } catch {}
  }
  await sql`UPDATE leads SET
    tgl = ${m.tgl || null}, nama = ${m.nama}, wa = ${m.wa || ''}, email = ${m.email || ''},
    domisili = ${m.domisili || ''}, kerja = ${m.kerja || ''}, sumber = ${m.sumber || ''},
    walkin_info = ${/walk/i.test(m.sumber || '') ? (m.walkin_info || '') : ''},
    project = ${m.project || ''}, tipe = ${m.tipe || ''}, tujuan = ${m.tujuan || ''},
    budget = ${Number(m.budget) || 0}, bayar = ${m.bayar || ''}, sales = ${m.sales},
    status = ${m.status || 'New'}, catatan = ${m.catatan || ''}, next_fu = ${m.next_fu || null},
    campaign = ${m.campaign || ''}, konten = ${m.konten || ''}, usia = ${m.usia || ''},
    gender = ${['Laki-laki', 'Perempuan'].includes(m.gender) ? m.gender : ''},
    sumber_detail = ${perluDetail(m) ? String(m.sumber_detail || '').trim().slice(0, 200) : ''},
    updated_at = now()
    WHERE id = ${b.id}`;
  if (Array.isArray(b.kontak)) { await siapkanKontak(sql); await sql`UPDATE leads SET kontak = ${JSON.stringify(bersihKontak(b.kontak, m.wa))}::jsonb WHERE id = ${b.id}`; }
  // Rencana beli (penyaring kualitas lead) + cek antrian Marcom untuk lead yang belum punya sales
  try {
    const d = await import('@/lib/distribusi-lead');
    await d.siapkanDistribusi(sql);
    if ('rencana_beli' in b) await sql`UPDATE leads SET rencana_beli = ${String(b.rencana_beli || '').slice(0, 30)} WHERE id = ${b.id}`;
    if (!m.sales) await d.cekAntrian(sql, cur.lead_code);
  } catch (e) { console.error('antrian lead', e); }
  if (otherBaru) await sql`UPDATE leads SET other_id = ${otherBaru.id}, sales_tipe = ${otherBaru.jenis === 'External' ? 'other-external' : 'other-internal'} WHERE id = ${b.id}`;
  await tandaiOleh(sql, cur.lead_code, user.username, m.status === 'Drop' ? String(b.alasan || '').trim() : '');
  if (m.status && m.status !== cur.status) await sinkronJanjianLead(sql, cur.lead_code, { status: m.status, catatan: '', oleh: user.name, dari: 'perubahan status lead' });
  // Riwayat serah terima — tidak boleh menggagalkan penyimpanan lead
  if (operKe) {
    try {
      await sql`INSERT INTO lead_assign (lead_code, dari, ke, oleh) VALUES (${cur.lead_code}, ${cur.sales || ''}, ${operKe}, ${user.username})`;
    } catch (e) { /* tabel riwayat belum ada — lewati */ }
    if (user.role === 'markom' && String(b.kual_lewati || '').trim()) {
      try { await sql`INSERT INTO followups (lead_code, tgl, detail, objection, next_action, next_tgl, wa_pesan, created_by)
        VALUES (${cur.lead_code}, ${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())}, ${'Dioper ke ' + operKe + ' dengan data kualifikasi belum lengkap · alasan: ' + String(b.kual_lewati).trim().slice(0, 300)}, '', '', null, '', ${user.username})`; } catch (e) { console.error('fu kual', e); }
    }
    // Standar FU wajib: lead dioper ke sales → jadwal wajib dimulai hari ini (Hari 1, maks. 1 jam)
    if (!otherBaru && !['Booking', 'Closing', 'Drop', 'Batal'].includes(m.status || 'New')) { try { await mulaiJadwalBaru(sql, cur.lead_code); } catch (e) { console.error('jadwal fu', e); } }
    // Distribusi lead: oper manual tetap diukur waktu respon sales penerimanya
    if (!otherBaru && user.role !== 'sales') { try { const { catatOperManual } = await import('@/lib/distribusi-lead'); await catatOperManual(sql, cur.lead_code, operKe); } catch {} }
  }
  // Untuk log aktivitas: field yang benar-benar berubah
  const teks = v => v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '');
  const sama = (k, a, c) => k === 'budget' ? Number(a || 0) === Number(c || 0)
    : (k === 'tgl' || k === 'next_fu') ? teks(a).slice(0, 10) === teks(c).slice(0, 10) : String(a ?? '') === String(c ?? '');
  const berubah = FIELDS.filter(k => k in b && !sama(k, b[k], cur[k]));
  if (operKe) { // Web Push ke sales penerima lead (Leads to Sales / oper oleh Manager)
    try { const { kirimPush } = await import('@/lib/push'); const u = await sql`SELECT username FROM users WHERE name = ${operKe} AND role = 'sales' AND active = true`;
      if (u.length && !u.some(x => x.username === user.username)) await kirimPush(sql, { usernames: u.map(x => x.username) }, { judul: '📩 Lead baru untukmu', isi: `${m.nama}${m.project ? ' · ' + m.project : ''} dioper oleh ${user.name} — segera follow up selagi masih hangat!`, url: '/form?tab=fu&lead=' + cur.lead_code, tag: 'lead-' + cur.lead_code }); } catch (e) { console.error('push oper', e); }
  }
  return Response.json({ ok: true, lead_code: cur.lead_code, nama: m.nama, berubah, oper: operKe || undefined, menunggu: ajuan || undefined });
}

// Hapus lead (beserta follow up & transaksinya) atau CLEAR SEMUA data — khusus manager
async function _DELETE(req) {
  const { err } = await requireUser('manager'); if (err) return err;
  const b = await req.json();
  const sql = db();
  if (b.all === true) {
    if (b.confirm !== 'HAPUS SEMUA') return Response.json({ error: 'Konfirmasi tidak cocok' }, { status: 400 });
    const t = await sql`DELETE FROM transactions RETURNING id`;
    const f = await sql`DELETE FROM followups RETURNING id`;
    const l = await sql`DELETE FROM leads RETURNING id`;
    return Response.json({ ok: true, terhapus: { lead: l.length, followup: f.length, transaksi: t.length } });
  }
  if (!b.id) return Response.json({ error: 'id wajib' }, { status: 400 });
  const rows = await sql`SELECT lead_code, nama FROM leads WHERE id = ${b.id}`;
  if (!rows.length) return Response.json({ error: 'Lead tidak ditemukan' }, { status: 404 });
  const code = rows[0].lead_code;
  await sql`DELETE FROM transactions WHERE lead_code = ${code}`;
  await sql`DELETE FROM followups WHERE lead_code = ${code}`;
  await sql`DELETE FROM leads WHERE id = ${b.id}`;
  return Response.json({ ok: true, lead_code: code, nama: rows[0].nama });
}

// Log aktivitas: setiap aksi yang berhasil dicatat (siapa, kapan, apa) — lihat menu Log Aktivitas
export const POST = denganLog('Lead', _POST, ({ body, out }) => ({ aksi: 'Input', detail: [out.lead_code, body.nama, body.sumber, body.project, body.sales ? 'PIC ' + body.sales : 'belum ada PIC'].filter(Boolean).join(' · ') }));
export const PATCH = denganLog('Lead', _PATCH, ({ body, out }) => ({ aksi: out.oper ? 'Oper ke Sales' : 'Update', detail: [out.lead_code, out.nama, out.oper ? 'ke ' + out.oper : '', out.berubah && out.berubah.length ? 'ubah: ' + out.berubah.join(', ') : 'tanpa perubahan'].filter(Boolean).join(' · ') }));
export const DELETE = denganLog('Lead', _DELETE, ({ body, out }) => body.all === true ? { aksi: 'Hapus SEMUA data', detail: out.terhapus ? `lead ${out.terhapus.lead} · FU ${out.terhapus.followup} · transaksi ${out.terhapus.transaksi}` : '' } : { detail: [out.lead_code, out.nama, 'beserta FU & transaksinya'].filter(Boolean).join(' · ') });
