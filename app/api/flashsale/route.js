import { db } from '@/lib/db';
import { normWA } from '@/lib/kontak';
import { BIO_TIPE, BIO_IRREG, BIO_PL, BIO_PROMO, bungaBio } from '@/lib/pricelist';
import { hpValid, JENIS_JEJAK, skorJejak, bersihSrc, sumberTeks, AMBANG_PANAS, agentDariKode, kodeAgent, kontakChat, waAkun, siapkanFlash, bacaSetting, jadwal, posisi, pemilikLink, pemilikBawaan, infoUnit, daftarUnit, tokenBaru, kodePesan, hariIni, bersih, buatLeadFlash, sahkanDaftar, kodeVerif, teksVerif, perluVerif, WA_RESMI,
  PROJECT, BOOKING_FEE, MENIT_BAYAR, PAKET, CARA_BAYAR, NAMA_GRUP } from '@/lib/flashsale';

export const dynamic = 'force-dynamic';

// PUBLIK (tanpa login) — dipakai Aplikasi Bio District (/bio; link lama /flashsale diarahkan ke /bio)
const tolak = (error, status = 400) => Response.json({ error }, { status });
const SLOT_KUNJUNGAN = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];   // jam kunjungan: setiap hari 08.00–17.00
const bentukPesan = p => ({ kode: p.kode, status: p.status, unit: p.unit, tipe: p.tipe, paket: p.paket, paketIsi: p.paket_isi, bayar: p.cara_bayar, simulasi: p.simulasi,
  harga: Number(p.harga) || 0, expires: p.expires_at ? new Date(p.expires_at).getTime() : 0, dibuat: new Date(p.created_at).getTime(), alasan: p.alasan || '' });

// Yang perlu diketahui halaman publik untuk layar verifikasi (null = tidak perlu verifikasi)
const verifInfo = (setting, d) => perluVerif(setting, d) ? { kode: d.verif_kode, nomor: WA_RESMI, teks: teksVerif(d.verif_kode), hp: d.wa } : null;
const hpSah = waN => !!waN && /^628\d{8,11}$/.test(waN) && hpValid(waN);
const HP_SALAH = 'Nomor WhatsApp belum benar. Pakai nomor HP Indonesia yang aktif di WhatsApp, contoh: 0812 3456 7890.';

// Price list aktif CRM (sudah diterapkan oleh bacaSetting) untuk simulasi di aplikasi: harga jual & all in, skema Instant Approval, promo hadiah
function plPublik() {
  const tipe = {}; Object.entries(BIO_TIPE).forEach(([t, x]) => { tipe[t] = { standar: Number(x.standar) || 0, allin: Number(x.allin) || 0 }; });
  const irreg = {}; Object.entries(BIO_IRREG).forEach(([u, x]) => { irreg[u] = { tipe: x.tipe, standar: Number(x.standar) || 0, allin: Number(x.allin) || 0, lb: x.lb, lt: x.lt }; });
  return { tipe, irreg, ia: BIO_PL.ia || null, bunga: bungaBio(), tenor: BIO_PL.tenor, tanggal: BIO_PL.tanggal, promo: BIO_PROMO.hadiah, periode: BIO_PROMO.periode };
}

// Status pembelian untuk konsumen (menu Pengajuan saya): dari transaksi, KPR, dan janjian di CRM
async function statusBeli(sql, d) {
  if (!d.lead_code || d.uji) return null;
  const [trx, kpr, jj, aj] = await Promise.all([
    sql`SELECT jenis, tgl::text AS tgl, unit FROM transactions WHERE lead_code = ${d.lead_code} AND jenis IN ('Reserved', 'Booking', 'Closing', 'Batal') ORDER BY tgl, id`.catch(() => []),
    sql`SELECT akad_tgl::text AS rencana, akad_realisasi::text AS akad FROM kpr WHERE lead_code = ${d.lead_code} LIMIT 1`.catch(() => []),
    sql`SELECT tgl::text AS tgl, jam, jenis, status FROM janjian WHERE lead_code = ${d.lead_code} ORDER BY tgl DESC, jam DESC LIMIT 1`.catch(() => []),
    sql`SELECT min(created_at) AS t FROM flash_pesan WHERE daftar_id = ${d.id} AND status = 'diajukan'`.catch(() => []),
  ]);
  return { daftar: d.created_at, ajukan: aj[0]?.t || null, janjian: jj[0] || null, trx, kpr: kpr[0] || null };
}

async function ambilDaftar(sql, token) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(String(token || ''))) return null;
  return (await sql`SELECT * FROM flash_daftar WHERE token = ${token} LIMIT 1`)[0] || null;
}

// GET: jadwal, stok, kuota, pemilik link, dan (bila sudah daftar) pesanan konsumen
export async function GET(req) {
  const sql = db(); await siapkanFlash(sql);
  const q = new URL(req.url).searchParams;
  const setting = await bacaSetting(sql), j = jadwal(setting);
  const { tutup, klaim } = await posisi(sql, setting.uji);
  const ref = q.get('ref') ? await pemilikLink(sql, q.get('ref')) : null;
  const agent = ref?.leadAgent && q.get('ag') ? await agentDariKode(sql, ref.username, q.get('ag')) : null;
  let pesanan = null, saya = null;
  let d = q.get('token') ? await ambilDaftar(sql, q.get('token')) : null;
  // Aturan verifikasi dimatikan saat ada pendaftar yang belum terverifikasi → lead-nya tetap dibuat
  if (d && !setting.verifWA && d.verif_kode && !d.verified_at && !d.lead_code && !d.uji) { try { d = await sahkanDaftar(sql, d, 'aturan-mati'); } catch (e) { console.error('sahkan', e); } }
  if (d) {
    pesanan = (await sql`SELECT * FROM flash_pesan WHERE daftar_id = ${d.id} ORDER BY id DESC LIMIT 20`).map(bentukPesan);
    saya = { nama: d.nama, sales: d.pemilik || '', agent: d.agent_nama || '', verif: verifInfo(setting, d), status: perluVerif(setting, d) ? null : await statusBeli(sql, d) };
  }
  return Response.json({ ok: true, now: Date.now(), mulai: j.mulai, selesai: j.selesai, uji: setting.uji, kuota: setting.kuota, klaim,
    tutup: [...tutup], ref: q.get('ref') ? (ref ? { ok: true, nama: ref.nama, leadAgent: ref.leadAgent, agent: agent ? { nama: agent.nama, kantor: agent.kantor } : null } : { ok: false }) : null,
    kontak: await kontakChat(sql, { ref, agent, daftar: d }).then(k => ({ wa: k.wa, nama: k.nama })).catch(() => null),
    tokenOk: q.get('token') ? !!d : null, saya, pesanan, bookingFee: BOOKING_FEE, menitBayar: MENIT_BAYAR, pl: plPublik(), pixel: setting.pixel });
}

export async function POST(req) {
  const sql = db(); await siapkanFlash(sql);
  const b = await req.json().catch(() => ({}));
  if (b.website) return Response.json({ ok: true }); // jebakan bot
  const setting = await bacaSetting(sql), j = jadwal(setting);

  // ---- Jejak perilaku (anonim per perangkat; tersambung ke pendaftar bila ada token) → skor minat & notifikasi lead panas ----
  if (b.aksi === 'jejak') {
    const vid = String(b.vid || '');
    if (!/^[a-z0-9]{12,32}$/.test(vid)) return Response.json({ ok: true });
    const ev = (Array.isArray(b.ev) ? b.ev : []).slice(0, 40).map(e => ({ j: bersih(e && e.j, 20), i: bersih(e && e.i, 80), u: bersih(e && e.u, 40) })).filter(e => JENIS_JEJAK.includes(e.j));
    const dj = b.token ? await ambilDaftar(sql, b.token) : null, src = bersihSrc(b.src);
    await sql`INSERT INTO flash_kunjungan (vid, src, src_akhir, daftar_id) VALUES (${vid}, ${src ? JSON.stringify(src) : null}::jsonb, ${src ? JSON.stringify(src) : null}::jsonb, ${dj?.id || null})
      ON CONFLICT (vid) DO UPDATE SET n_sesi = flash_kunjungan.n_sesi + CASE WHEN flash_kunjungan.last_at < now() - interval '30 minutes' THEN 1 ELSE 0 END, last_at = now(),
        src_akhir = COALESCE(EXCLUDED.src_akhir, flash_kunjungan.src_akhir), daftar_id = COALESCE(flash_kunjungan.daftar_id, EXCLUDED.daftar_id)`;
    if (!ev.length) return Response.json({ ok: true });
    const hariIniN = (await sql`SELECT count(*)::int AS n FROM flash_jejak WHERE vid = ${vid} AND created_at > now() - interval '1 day'`)[0]?.n || 0;
    if (hariIniN > 500) return Response.json({ ok: true });
    await sql`INSERT INTO flash_jejak (vid, daftar_id, jenis, isi, unit) SELECT ${vid}, ${dj?.id || null}, j, i, u FROM unnest(${ev.map(e => e.j)}::text[], ${ev.map(e => e.i)}::text[], ${ev.map(e => e.u)}::text[]) AS t(j, i, u)`;
    // Lead panas (sekali per pendaftar): kabari sales & catat di lead
    if (dj && dj.lead_code && !dj.uji && !dj.panas_at && !perluVerif(setting, dj)) {
      const rows = await sql`SELECT jenis, isi, unit, created_at FROM flash_jejak WHERE daftar_id = ${dj.id} OR vid = ${dj.vid || vid}`;
      const sk = skorJejak(rows);
      // Yang sudah ajukan booking / jadwalkan kunjungan sudah dikabari lewat notifikasinya sendiri → cukup ditandai
      const sudahAksi = rows.some(r => r.jenis === 'ajukan' || r.jenis === 'kunjungan');
      if (sk.skor >= AMBANG_PANAS && sudahAksi) await sql`UPDATE flash_daftar SET panas_at = now() WHERE id = ${dj.id} AND panas_at IS NULL`;
      else if (sk.skor >= AMBANG_PANAS) {
        const u = await sql`UPDATE flash_daftar SET panas_at = now() WHERE id = ${dj.id} AND panas_at IS NULL RETURNING id`;
        if (u.length) {
          try {
            await sql`UPDATE leads SET catatan = TRIM(BOTH ' ·' FROM COALESCE(catatan, '') || ${' · 🔥 Lead panas di Aplikasi Bio (skor ' + sk.skor + '): ' + sk.ringkas}), updated_at = now() WHERE lead_code = ${dj.lead_code}`;
            const { kirimPush } = await import('@/lib/push');
            const tujuan = dj.pemilik ? { usernames: (await sql`SELECT username FROM users WHERE active = true AND lower(name) = lower(${dj.pemilik})`).map(x => x.username) } : { role: 'manager' };
            await kirimPush(sql, tujuan, { judul: `🔥 Lead panas: ${dj.nama}`, isi: `${sk.ringkas} · skor ${sk.skor}`, url: '/leads?lead=' + encodeURIComponent(dj.lead_code), tag: 'bio-panas-' + dj.id });
          } catch (e) { console.error('lead panas', e); }
        }
      }
    }
    return Response.json({ ok: true });
  }

  // ---- Agent di bawah lead agent membuat link pribadinya (tanpa persetujuan) ----
  if (b.aksi === 'agent-daftar') {
    const ref = await pemilikLink(sql, b.ref);
    if (!ref || !ref.leadAgent) return tolak('Link ini tidak berlaku. Minta link terbaru ke koordinator agent Anda.', 404);
    const nama = bersih(b.nama, 80), kantor = bersih(b.kantor, 100), wa = bersih(b.wa, 30), waN = normWA(wa);
    if (nama.length < 3) return tolak('Isi nama Anda.');
    if (kantor.length < 2) return tolak('Isi nama kantor / agency Anda.');
    if (!hpSah(waN)) return tolak('Nomor WhatsApp belum benar. Contoh: 081234567890.');
    const lama = (await sql`SELECT * FROM flash_agent WHERE ref_username = ${ref.username} AND wa_norm = ${waN} LIMIT 1`)[0];
    if (lama) {
      const u = (await sql`UPDATE flash_agent SET nama = ${nama}, kantor = ${kantor}, wa = ${wa}, updated_at = now() WHERE id = ${lama.id} RETURNING kode`)[0];
      return Response.json({ ok: true, kode: u.kode, lama: true });
    }
    const sehari = (await sql`SELECT count(*)::int AS n FROM flash_agent WHERE created_at > now() - interval '1 day'`)[0]?.n || 0;
    if (sehari >= 500) return tolak('Pendaftaran agent sedang ramai. Coba lagi beberapa saat.', 429);
    for (let i = 0; i < 5; i++) {
      const kode = kodeAgent();
      const ins = await sql`INSERT INTO flash_agent (kode, ref_username, nama, kantor, wa, wa_norm) VALUES (${kode}, ${ref.username}, ${nama}, ${kantor}, ${wa}, ${waN})
        ON CONFLICT (kode) DO NOTHING RETURNING kode`;
      if (ins[0]) return Response.json({ ok: true, kode: ins[0].kode });
    }
    return tolak('Gagal membuat link. Coba lagi.', 500);
  }

  // ---- Daftar: konsumen masuk platform → lead CRM ----
  if (b.aksi === 'daftar') {
    const nama = bersih(b.nama, 100), email = bersih(b.email, 120).toLowerCase(), domisili = bersih(b.domisili, 200), wa = bersih(b.hp, 30), waN = normWA(wa);
    // Aplikasi Bio: cukup nama + nomor WhatsApp (email & domisili opsional)
    if (nama.length < 3) return tolak('Isi nama Anda.');
    if (!hpSah(waN)) return tolak(HP_SALAH);
    const vid = /^[a-z0-9]{12,32}$/.test(String(b.vid || '')) ? String(b.vid) : null, src = bersihSrc(b.src);
    const sambung = async id => { if (!vid) return;
      await sql`UPDATE flash_jejak SET daftar_id = ${id} WHERE vid = ${vid} AND daftar_id IS NULL`.catch(() => {});
      await sql`UPDATE flash_kunjungan SET daftar_id = COALESCE(daftar_id, ${id}) WHERE vid = ${vid}`.catch(() => {}); };
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return tolak('Email belum benar. Contoh: nama@email.com.');
    // Nomor sudah pernah daftar: aturan verifikasi menyala → buktikan lagi lewat WhatsApp (token baru, perangkat lain keluar);
    // aturan mati → langsung dikenali
    const lama = (await sql`SELECT * FROM flash_daftar WHERE wa_norm = ${waN} AND COALESCE(uji, false) = ${setting.uji} ORDER BY id LIMIT 1`)[0];
    if (lama) {
      if (setting.verifWA) {
        const u = (await sql`UPDATE flash_daftar SET token = ${tokenBaru()}, verif_kode = ${kodeVerif()}, verified_at = NULL WHERE id = ${lama.id} RETURNING *`)[0];
        await sambung(lama.id);
        return Response.json({ ok: true, token: u.token, sales: u.pemilik || '', lama: true, verif: verifInfo(setting, u) });
      }
      await sambung(lama.id);
      return Response.json({ ok: true, token: lama.token, sales: lama.pemilik || '', lama: true, verif: null });
    }
    const sehari = (await sql`SELECT count(*)::int AS n FROM flash_daftar WHERE created_at > now() - interval '1 day'`)[0]?.n || 0;
    if (sehari >= 3000) return tolak('Pendaftaran sedang sangat ramai. Coba lagi beberapa saat.', 429);
    let ref = null;
    if (b.ref) { ref = await pemilikLink(sql, b.ref); if (!ref) return tolak('Kode sales tidak dikenal. Periksa lagi atau kosongkan.'); }
    // Agent: dari kode link (?ag=) yang tersimpan di CRM; link lama (?a=&k=) tetap diterima tanpa nomor WA
    const ag = ref?.leadAgent && b.ag ? await agentDariKode(sql, ref.username, b.ag) : null;
    const agentNama = ag ? ag.nama : ref?.leadAgent ? bersih(b.agent_nama, 80) : '', agentKantor = ag ? ag.kantor : ref?.leadAgent ? bersih(b.agent_kantor, 100) : '';
    const bawaan = ref ? null : await pemilikBawaan(sql);
    let pemilik = ref ? ref.nama : bawaan.nama, leadCode = null, leadBaru = false;
    const data = { nama, wa, wa_norm: waN, email, domisili, ref_username: ref?.username || '', agent_nama: agentNama, agent_kantor: agentKantor, agent_wa: ag?.wa_norm || '', pemilik, src };
    // Verifikasi WA menyala → lead CRM baru dibuat setelah nomornya terbukti benar
    if (!setting.uji && !setting.verifWA) { const r = await buatLeadFlash(sql, data); leadCode = r.leadCode; pemilik = r.pemilik; leadBaru = r.leadBaru; }
    const token = tokenBaru(), kode = setting.verifWA ? kodeVerif() : null;
    const baru = (await sql`INSERT INTO flash_daftar (token, nama, wa, wa_norm, email, domisili, ref_username, agent_nama, agent_kantor, agent_kode, agent_wa, lead_code, pemilik, lead_baru, uji, verif_kode, vid, src)
      VALUES (${token}, ${nama}, ${wa}, ${waN}, ${email}, ${domisili}, ${ref?.username || ''}, ${agentNama}, ${agentKantor}, ${ag?.kode || null}, ${ag?.wa_norm || null}, ${leadCode}, ${pemilik}, ${leadBaru}, ${setting.uji}, ${kode}, ${vid}, ${src ? JSON.stringify(src) : null}::jsonb) RETURNING *`)[0];
    await sambung(baru.id);
    return Response.json({ ok: true, token, sales: pemilik, verif: verifInfo(setting, baru) });
  }

  const d = await ambilDaftar(sql, b.token);
  if (!d) return tolak('Sesi Anda tidak dikenali. Silakan daftar ulang.', 401);

  // ---- Salah ketik nomor: ganti nomor selama belum terverifikasi ----
  if (b.aksi === 'ganti-nomor') {
    if (!perluVerif(setting, d)) return tolak('Nomor Anda sudah terverifikasi.');
    const wa = bersih(b.hp, 30), waN = normWA(wa);
    if (!hpSah(waN)) return tolak(HP_SALAH);
    const pakai = (await sql`SELECT id FROM flash_daftar WHERE wa_norm = ${waN} AND id <> ${d.id} AND verified_at IS NOT NULL AND COALESCE(uji, false) = ${!!d.uji} LIMIT 1`)[0];
    if (pakai) return tolak('Nomor ini sudah terdaftar. Masuk dengan nomor dan email yang sama seperti saat mendaftar.', 409);
    const u = (await sql`UPDATE flash_daftar SET wa = ${wa}, wa_norm = ${waN}, verif_kode = ${kodeVerif()} WHERE id = ${d.id} RETURNING *`)[0];
    return Response.json({ ok: true, verif: verifInfo(setting, u) });
  }
  // ---- Konsumen menekan tombol Tanya → dicatat & pemilik lead diberi tahu (paling sering sekali per jam) ----
  if (b.aksi === 'tanya') {
    const baruSaja = d.tanya_at && Date.now() - new Date(d.tanya_at).getTime() < 3600000;
    await sql`UPDATE flash_daftar SET tanya_n = COALESCE(tanya_n, 0) + 1, tanya_at = now() WHERE id = ${d.id}`;
    if (!baruSaja && !d.uji) {
      try {
        const k = await kontakChat(sql, { daftar: d }), { kirimPush } = await import('@/lib/push');
        const hari = hariIni().split('-').reverse().join('/');
        if (d.lead_code) await sql`UPDATE leads SET catatan = TRIM(BOTH ' ·' FROM COALESCE(catatan, '') || ${' · Bertanya via WhatsApp dari platform Flash Sale ' + hari + ' (ke ' + k.nama + ')'}), updated_at = now() WHERE lead_code = ${d.lead_code}`.catch(() => {});
        const isi = `${d.nama} · ${d.wa} membuka chat WhatsApp ke ${k.jenis === 'agent' ? 'agent ' + k.nama : k.jenis === 'resmi' ? 'nomor resmi' : k.nama}`;
        const tujuan = k.jenis === 'resmi' || !d.pemilik ? { role: 'manager' } : { usernames: (await sql`SELECT username FROM users WHERE active = true AND lower(name) = lower(${d.pemilik})`).map(x => x.username) };
        await kirimPush(sql, tujuan, { judul: '💬 Konsumen Flash Sale bertanya', isi, url: '/flashsale-kelola', tag: 'fst-' + d.id });
      } catch (e) { console.error('tanya', e); }
    }
    return Response.json({ ok: true });
  }
  if (perluVerif(setting, d)) return tolak('Verifikasi nomor WhatsApp Anda dulu untuk melanjutkan.', 403);

  // ---- Jadwalkan kunjungan show unit / video call → Janjian & Visitor CRM atas sales pemilik lead ----
  if (b.aksi === 'kunjungan') {
    const { siapkanJanjian, sekarangWIB, namaHari, NAIK_KE_APPOINTMENT } = await import('@/lib/janjian');
    const jenis = b.jenis === 'video' ? 'Online meeting' : 'Lihat show unit', lokasi = b.jenis === 'video' ? 'Video call WhatsApp' : 'Show unit Bio District';
    const tgl = String(b.tgl || ''), jam = String(b.jam || ''), kini = sekarangWIB();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || !SLOT_KUNJUNGAN.includes(jam)) return tolak('Pilih tanggal dan jam kunjungan.');
    const batas = new Date(Date.parse(kini.tgl + 'T00:00:00Z') + 30 * 86400000).toISOString().slice(0, 10);
    if (tgl < kini.tgl || tgl > batas) return tolak('Pilih tanggal dalam 30 hari ke depan.');
    if (tgl === kini.tgl && jam <= String(kini.jam || '').slice(0, 5)) return tolak('Jam itu sudah lewat. Pilih jam lain.');
    const catatan = bersih(b.catatan, 200), unit = bersih(b.unit, 40);
    if (d.uji || !d.lead_code) return Response.json({ ok: true, uji: true });
    await siapkanJanjian(sql);
    const lead = (await sql`SELECT lead_code, project, sales, status FROM leads WHERE lead_code = ${d.lead_code}`)[0];
    if (!lead) return tolak('Data Anda belum tercatat. Coba lagi sebentar.', 409);
    const aktif = (await sql`SELECT count(*)::int AS n FROM janjian WHERE lead_code = ${lead.lead_code} AND status = 'Terjadwal' AND tgl >= ${kini.tgl}::date AND created_by = 'aplikasi-bio'`)[0]?.n || 0;
    if (aktif >= 3) return tolak('Anda sudah punya 3 jadwal aktif. Hubungi sales Anda untuk mengubah jadwal.', 429);
    const sales = lead.sales || d.pemilik || '';
    const ket = ['Dijadwalkan konsumen dari Aplikasi Bio', unit ? 'unit ' + unit : '', bersih(b.cara, 80), catatan].filter(Boolean).join(' · ');
    const r = await sql`INSERT INTO janjian (lead_code, project, sales, jenis, lokasi, tgl, jam, peserta, catatan, created_by)
      VALUES (${lead.lead_code}, ${lead.project || PROJECT}, ${sales}, ${jenis}, ${lokasi}, ${tgl}, ${jam}, ${d.nama || ''}, ${ket}, 'aplikasi-bio') RETURNING id`;
    const hariTgl = `${namaHari(tgl)} ${Number(tgl.slice(8, 10))}/${Number(tgl.slice(5, 7))}`;
    await sql`INSERT INTO janjian_log (janjian_id, oleh, aksi, isi) VALUES (${r[0].id}, 'Konsumen (Aplikasi Bio)', 'Dibuat', ${`${jenis} · ${lokasi} · ${hariTgl} ${jam}`})`.catch(() => {});
    if (NAIK_KE_APPOINTMENT.includes(lead.status)) await sql`UPDATE leads SET status = 'Appointment', updated_at = now() WHERE lead_code = ${lead.lead_code}`.catch(() => {});
    await sql`INSERT INTO followups (lead_code, tgl, detail, objection, next_action, next_tgl, wa_pesan, created_by)
      VALUES (${lead.lead_code}, ${kini.tgl}, ${`Konsumen menjadwalkan ${jenis.toLowerCase()} dari Aplikasi Bio: ${hariTgl} pukul ${jam} · ${lokasi}${unit ? ' · ' + unit : ''}`}, '', '', null, '', 'aplikasi-bio')`.catch(e => console.error('fu kunjungan', e));
    try {
      const { kirimPush } = await import('@/lib/push');
      const tujuan = sales ? { usernames: (await sql`SELECT username FROM users WHERE active = true AND lower(name) = lower(${sales})`).map(x => x.username) } : { role: 'manager' };
      await kirimPush(sql, tujuan, { judul: '📅 Jadwal kunjungan dari Aplikasi Bio', isi: `${d.nama} · ${jenis} · ${hariTgl} ${jam}${unit ? ' · ' + unit : ''}`, url: '/janjian', tag: 'bio-jj-' + r[0].id });
    } catch (e) { console.error('push kunjungan', e); }
    return Response.json({ ok: true, id: r[0].id });
  }

  // ---- Ajukan booking via WhatsApp sales: dicatat (tidak mengunci unit), pemilik lead diberi tahu ----
  if (b.aksi === 'ajukan') {
    const unit = bersih(b.unit, 40), info = infoUnit(unit);
    if (!info || !(await daftarUnit(sql)).includes(unit)) return tolak('Unit tidak dikenal.');
    const { tutup } = await posisi(sql, setting.uji);
    if (tutup.has(unit)) return tolak('Maaf, unit ini sudah tidak tersedia. Pilih unit lain.', 409);
    const hariIniN = (await sql`SELECT count(*)::int AS n FROM flash_pesan WHERE daftar_id = ${d.id} AND created_at > now() - interval '1 day'`)[0]?.n || 0;
    if (hariIniN >= 10) return tolak('Pengajuan Anda hari ini sudah banyak. Lanjutkan percakapan dengan sales Anda di WhatsApp.', 429);
    const cara = bersih(b.cara, 80) || 'KPR', hadiah = bersih(b.hadiah, 120), sim = bersih(b.simulasi, 300), harga = Math.max(0, Math.round(Number(b.harga) || 0));
    const kode = 'BIO-' + kodePesan().slice(-5);
    const ins = await sql`INSERT INTO flash_pesan (kode, daftar_id, lead_code, unit, grup, tipe, paket, paket_isi, cara_bayar, simulasi, harga, status, uji)
      VALUES (${kode}, ${d.id}, ${d.lead_code}, ${unit}, ${info.grup}, ${info.tipe}, ${bersih(b.kodeCara, 20)}, ${hadiah}, ${cara}, ${sim}, ${harga}, 'diajukan', ${setting.uji}) RETURNING *`;
    if (!d.uji) {
      try {
        const k = await kontakChat(sql, { daftar: d }), { kirimPush } = await import('@/lib/push');
        const hari = hariIni().split('-').reverse().join('/');
        if (d.lead_code) await sql`UPDATE leads SET catatan = TRIM(BOTH ' ·' FROM COALESCE(catatan, '') || ${` · Ajukan booking via Aplikasi Bio ${hari}: ${unit}, ${cara}, Rp${harga.toLocaleString('id-ID')}${hadiah ? ', hadiah ' + hadiah : ''} (${kode})`}), updated_at = now() WHERE lead_code = ${d.lead_code}`.catch(() => {});
        const tujuan = k.jenis === 'resmi' || !d.pemilik ? { role: 'manager' } : { usernames: (await sql`SELECT username FROM users WHERE active = true AND lower(name) = lower(${d.pemilik})`).map(x => x.username) };
        await kirimPush(sql, tujuan, { judul: '🏡 Pengajuan booking Bio District', isi: `${d.nama} · ${d.wa} · ${unit} · ${cara}`, url: '/flashsale-kelola', tag: 'bio-' + kode });
      } catch (e) { console.error('ajukan', e); }
    }
    return Response.json({ ok: true, pesanan: bentukPesan(ins[0]) });
  }

  // ---- Pesan: kunci unit selama batas waktu bayar ----
  if (b.aksi === 'pesan') {
    if (j.fase !== 'live') return tolak(j.fase === 'before' ? 'Flash sale belum dibuka.' : 'Flash sale periode ini sudah ditutup.');
    const unit = bersih(b.unit, 40), info = infoUnit(unit);
    if (!info || !(await daftarUnit(sql)).includes(unit)) return tolak('Unit tidak dikenal.');
    const paket = (PAKET[info.grup] || []).find(p => p[0] === b.paket);
    if (!paket) return tolak('Pilih paket hadiah terlebih dahulu.');
    const bayar = CARA_BAYAR.includes(b.bayar) ? b.bayar : 'KPR';
    const punya = (await sql`SELECT count(*)::int AS n FROM flash_pesan WHERE daftar_id = ${d.id} AND status IN ('menunggu', 'dibayar')`)[0]?.n || 0;
    if (punya >= 2) return tolak('Anda masih punya pesanan yang belum selesai. Selesaikan atau batalkan dulu di menu Pesanan & Bayar.');
    const { tutup, klaim } = await posisi(sql, setting.uji);
    if (tutup.has(unit)) return tolak('Maaf, unit ini sudah tidak tersedia. Pilih unit lain.', 409);
    if ((klaim[info.grup] || 0) >= (setting.kuota[info.grup] ?? 0)) return tolak(`Maaf, kuota promo ${NAMA_GRUP[info.grup]} baru saja penuh.`, 409);
    const kode = kodePesan(), harga = info.harga - paket[2];
    const ins = await sql`INSERT INTO flash_pesan (kode, daftar_id, lead_code, unit, grup, tipe, paket, paket_isi, cara_bayar, simulasi, harga, status, uji, expires_at)
      VALUES (${kode}, ${d.id}, ${d.lead_code}, ${unit}, ${info.grup}, ${info.tipe}, ${paket[0]}, ${paket[1]}, ${bayar}, ${bersih(b.simulasi, 200)}, ${harga}, 'menunggu', ${setting.uji},
              now() + ${MENIT_BAYAR + ' minutes'}::interval) RETURNING *`;
    // Dua orang menekan bersamaan: yang tercatat lebih dulu yang menang
    const dobel = await sql`SELECT id FROM flash_pesan WHERE unit = ${unit} AND status IN ('menunggu', 'dibayar', 'lunas') AND COALESCE(uji, false) = ${setting.uji} ORDER BY id LIMIT 1`;
    if (dobel[0]?.id !== ins[0].id) { await sql`DELETE FROM flash_pesan WHERE id = ${ins[0].id}`; return tolak('Maaf, unit ini sudah tidak tersedia. Pilih unit lain.', 409); }
    return Response.json({ ok: true, pesanan: bentukPesan(ins[0]) });
  }

  const p = b.kode ? (await sql`SELECT * FROM flash_pesan WHERE kode = ${String(b.kode).slice(0, 20)} AND daftar_id = ${d.id} LIMIT 1`)[0] : null;
  if (!p) return tolak('Pesanan tidak ditemukan.', 404);

  // ---- Konsumen menyatakan sudah membayar → menunggu verifikasi tim ----
  if (b.aksi === 'bayar') {
    if (p.status === 'dibayar' || p.status === 'lunas') return Response.json({ ok: true, pesanan: bentukPesan(p) });
    if (p.status !== 'menunggu' || new Date(p.expires_at).getTime() < Date.now()) {
      await sql`UPDATE flash_pesan SET status = 'kedaluwarsa' WHERE id = ${p.id} AND status = 'menunggu'`;
      return tolak('Waktu pembayaran sudah habis, unit dibuka kembali. Silakan pesan ulang.', 410);
    }
    const u = (await sql`UPDATE flash_pesan SET status = 'dibayar' WHERE id = ${p.id} RETURNING *`)[0];
    if (!p.uji) {
      try { const { kirimPush } = await import('@/lib/push');
        await kirimPush(sql, { role: 'manager' }, { judul: '⚡ Booking fee Flash Sale perlu dicek', isi: `${d.nama} · ${p.unit} · ${p.kode} · sales ${d.pemilik || '-'}`, url: '/flashsale-kelola', tag: 'fsb-' + p.kode }); } catch (e) { console.error('push bayar', e); }
    }
    return Response.json({ ok: true, pesanan: bentukPesan(u) });
  }
  if (b.aksi === 'batal') {
    if (p.status !== 'menunggu') return tolak('Pesanan ini tidak bisa dibatalkan dari sini. Hubungi tim Bio District.');
    const u = (await sql`UPDATE flash_pesan SET status = 'batal', alasan = 'Dibatalkan konsumen' WHERE id = ${p.id} RETURNING *`)[0];
    return Response.json({ ok: true, pesanan: bentukPesan(u) });
  }
  return tolak('Aksi tidak dikenal.');
}
