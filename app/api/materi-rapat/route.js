import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { catat } from '@/lib/log';
import { bolehMateri, cariMateri } from '@/lib/materi-rapat';
import { RAKOR_2026 } from '@/lib/rakor-2026';
import { hitungRakor, isiTemplate, catatanDari, kunciOtomatis } from '@/lib/rakor-data';
import { PROMO } from '@/lib/presentasi';
import { tipeBio } from '@/lib/pricelist';
import { GET as getLaporan } from '@/app/api/laporan-penjualan/route';
import { GET as getPresentasi } from '@/app/api/presentasi/route';
import { GET as getSettings } from '@/app/api/settings/route';
import { GET as getStock } from '@/app/api/stock/route';
import { susunTargetLead } from '@/lib/laporan-bulanan';
import { ambilTargetTahunan, simpanTargetTahunan, simpanMixKanal, KANAL_PILIHAN } from '@/lib/target-lead';
import { SLIDES_TARGET_LEAD, sisipSetelah, nomoriUlang, isiTargetLeadRakor } from '@/lib/rakor-target-lead';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Presentasi Rakor — khusus akun Andriawan =====
// GET  ?f=<id>   -> { css, slides:[{id, judul, bagian, html, catatan, catatanUbah}], sembunyi, teks, per }
//                   Angka di slide dihitung ulang dari data CRM setiap kali dibuka (sama dengan Laporan Penjualan & Presentasi Project).
// POST { aksi:'sembunyi', f, id, sembunyi }  -> sembunyikan / tampilkan slide saat presentasi & PDF
// POST { aksi:'teks', f, k, teks }           -> simpan kalimat yang diedit (teks kosong/null = kembali ke teks otomatis)
const ISI = { 'raker-2026': RAKOR_2026 };
const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
// Data Rakor dihitung live sampai tanggal ini, lalu dibekukan (angka tidak bergerak lagi setelah tahun berganti)
const BATAS_DATA = { 'raker-2026': '2026-12-31' };
async function ambil(sql, key, cadangan) {
  const r = await sql`SELECT items FROM settings WHERE key = ${key}`.catch(() => []);
  return r[0]?.items ?? cadangan;
}
async function simpan(sql, key, nilai) {
  const v = JSON.stringify(nilai);
  await sql`INSERT INTO settings (key, items) VALUES (${key}, ${v}) ON CONFLICT (key) DO UPDATE SET items = ${v}`;
}
async function cekAkses() {
  const { user, err } = await requireUser(['manager']); if (err) return { err };
  if (!bolehMateri(user)) return { err: Response.json({ error: 'Menu ini khusus akun Head of Sales & Marketing' }, { status: 403 }) };
  return { user };
}
// Memanggil API CRM yang sudah ada (sesi login yang sama), supaya aturan hitungnya persis sama
async function json(p) {
  const r = await p;
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error || ('HTTP ' + r.status)); }
  return r.json();
}
const judulDari = html => {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/);
  return m ? m[1].replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim() : '';
};

export async function GET(req) {
  const { user, err } = await cekAkses(); if (err) return err;
  const f = new URL(req.url).searchParams.get('f') || '';
  const m = cariMateri(f), isi = ISI[f];
  if (!m || !isi) return Response.json({ error: 'Materi tidak ditemukan' }, { status: 404 });
  const hari0 = hariIniWIB(), hari = BATAS_DATA[f] && hari0 > BATAS_DATA[f] ? BATAS_DATA[f] : hari0;
  const sql = db(), asal = new URL(req.url).origin, th = hari.slice(0, 4);
  const u = p => new Request(asal + p, { headers: req.headers });
  let V, targetInfo = null;
  try {
    const [lpBio, lpPm, prBio, prPm, st, sk] = await Promise.all([
      json(getLaporan(u(`/api/laporan-penjualan?project=${encodeURIComponent('BIO DISTRICT')}&d1=2000-01-01&d2=${hari}`))),
      json(getLaporan(u(`/api/laporan-penjualan?project=${encodeURIComponent('PERMAI INDAH')}&d1=2000-01-01&d2=${hari}`))),
      json(getPresentasi(u(`/api/presentasi?project=${encodeURIComponent('BIO DISTRICT')}&dari=${th}-01-01&sampai=${hari}`))),
      json(getPresentasi(u(`/api/presentasi?project=${encodeURIComponent('PERMAI INDAH')}&dari=${th}-01-01&sampai=${hari}`))),
      json(getSettings()), json(getStock()).catch(() => ({})),
    ]);
    // Target tahun depan: yang diatur manual (Laporan Bulanan · 🎯 Target) dipakai di slide target & target lead
    // Target tahun depan: diatur di Presentasi Rakor · 🎯 Target (dipakai juga Report Marketing untuk target bulanan)
    const thT = String(Number(th) + 1), tSimpan = (await ambilTargetTahunan(sql))?.[thT] || {};
    V = hitungRakor({ lpBio, lpPm, prBio, prPm, hariIni: hari, tipeUnit: tipeBio,
      targetBase: { bio: tSimpan['BIO DISTRICT'], pm: tSimpan['PERMAI INDAH'] },
      unitsBio: (st.units?.['BIO DISTRICT'] || []).length || 63, unitsPm: (st.units?.['PERMAI INDAH'] || []).length || 156,
      holdBio: Object.keys(sk.hold?.['BIO DISTRICT'] || {}).length, mulaiPromo: PROMO['BIO DISTRICT']?.mulaiGrandRewards || `${th}-09-01` });
    // Target lead per bulan (dasar konversi CRM tahun ini) — memakai target realistis yang sama dengan slide target
    try {
      const [tlB, tlP] = await Promise.all([
        susunTargetLead(sql, { project: 'BIO DISTRICT', tahunLaporan: thT, targetUnit: Number(V['tg.baseBio']) || null }),
        susunTargetLead(sql, { project: 'PERMAI INDAH', tahunLaporan: thT, targetUnit: Number(V['tg.basePm']) || null }),
      ]);
      isiTargetLeadRakor(V, tlB, tlP);
      // Data editor 📊 Mix kanal: per kanal lead & biaya per lead tahun dasar, rencana otomatis, dan mix tersimpan (semua per bulan)
      const infoMix = T => { const k = T?.kanal; if (!T?.cukup || !k) return null;
        const nama = [...new Set([...k.baris.map(b => b.kanal), ...KANAL_PILIHAN])];
        return { aktif: !!k.mix, butuh: k.butuhMkt / 12, oto: k.mix ? { lead: k.otomatis.lead / 12, biaya: k.otomatis.biaya / 12 } : { lead: k.total.lead / 12, biaya: k.total.biaya / 12 },
          kanal: nama.map(n => { const b = k.baris.find(x => x.kanal === n);
            return { kanal: n, lead0: b?.dasar?.lead || 0, rv: b?.rv ?? null, cpl0: (k.mix ? b?.cplDasar : b?.cpl) ?? null,
              oto: (k.mix ? b?.oto?.lead : b?.lead) / 12 || 0, lead: k.mix ? (b?.lead || 0) / 12 : null, cpl: k.mix && b?.cplRencana ? b.cpl : null }; }) }; };
      targetInfo = { tahun: thT, bio: Number(V['tg.baseBio']) || 0, pm: Number(V['tg.basePm']) || 0, manual: { bio: tSimpan['BIO DISTRICT'] != null, pm: tSimpan['PERMAI INDAH'] != null },
        mix: { 'BIO DISTRICT': infoMix(tlB), 'PERMAI INDAH': infoMix(tlP) } };
    } catch (e) { console.error('rakor target lead', e); }
  } catch (e) {
    console.error('presentasi rakor', e);
    return Response.json({ error: 'Gagal menghitung angka dari CRM: ' + (e?.message || e) }, { status: 500 });
  }
  const teks = await ambil(sql, 'rakor_teks_' + f, {});
  const sembunyi = await ambil(sql, 'rakor_sembunyi_' + f, []);
  const sumber = V['tl.th'] ? sisipSetelah(isi.slides, 'target', SLIDES_TARGET_LEAD) : isi.slides;
  const slides = sumber.map((s, i) => {
    const html = nomoriUlang(isiTemplate(kunciOtomatis(s.html, s.id), V, teks), i + 1);
    const kc = s.id + '.catatan';
    return { id: s.id, bagian: s.bagian, judul: s.bagian && /^(Cover|0\d)/.test(s.judul) ? s.judul : (judulDari(html) || s.judul), html,
      catatan: catatanDari(teks[kc], String(s.catatan || '').replace(/\{\{([\w.]+)\}\}/g, (m0, k) => (V[k] ?? m0))), catatanUbah: teks[kc] != null };
  });
  catat(sql, { user, aksi: 'Akses', modul: 'Presentasi Rakor', detail: m.judul, req }).catch(() => {});
  return Response.json({ css: isi.css, slides, sembunyi: Array.isArray(sembunyi) ? sembunyi : [], teks, per: V.perPanjang, target: targetInfo },
    { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req) {
  const { err } = await cekAkses(); if (err) return err;
  const b = await req.json().catch(() => ({}));
  // 🎯 Target penjualan tahun depan per project (unit Booking bersih) — kosong = kembali ke usulan otomatis
  if (b.aksi === 'target' && /^\d{4}$/.test(String(b.tahun || '')) && ['BIO DISTRICT', 'PERMAI INDAH'].includes(b.project)) {
    const unit = b.unit === '' || b.unit == null ? null : Number(b.unit);
    if (unit != null && (!Number.isFinite(unit) || unit < 0)) return Response.json({ error: 'Target unit tidak valid' }, { status: 400 });
    const semua = await simpanTargetTahunan(db(), b.tahun, b.project, unit);
    return Response.json({ ok: true, target: semua });
  }
  // 📊 Mix kanal: lead per bulan & biaya per lead rencana per kanal — mix kosong / null = kembali ke pola kanal tahun dasar
  if (b.aksi === 'mix' && /^\d{4}$/.test(String(b.tahun || '')) && ['BIO DISTRICT', 'PERMAI INDAH'].includes(b.project)) {
    const semua = await simpanMixKanal(db(), b.tahun, b.project, b.mix || null);
    return Response.json({ ok: true, mix: semua });
  }
  if (!ISI[b.f]) return Response.json({ error: 'Materi tidak ditemukan' }, { status: 404 });
  const sql = db();
  if (b.aksi === 'sembunyi' && b.id && String(b.id).length <= 100) {
    const daftar = new Set(await ambil(sql, 'rakor_sembunyi_' + b.f, []));
    if (b.sembunyi) daftar.add(String(b.id)); else daftar.delete(String(b.id));
    await simpan(sql, 'rakor_sembunyi_' + b.f, [...daftar]);
    return Response.json({ ok: true, sembunyi: [...daftar] });
  }
  if (b.aksi === 'teks' && b.k && /^([\w-]+\.(\d+|catatan)|[\w-]{1,80}@(\d{1,3}|~[\w-]{1,40})(\.(\d{1,3}|~[\w-]{1,40})){0,24}(#(tambah|kolbaru|kol\d{1,2}))?)$/.test(String(b.k))) {
    const isi = { ...(await ambil(sql, 'rakor_teks_' + b.f, {})) };
    if (b.teks == null || !String(b.teks).trim()) delete isi[b.k]; else isi[b.k] = String(b.teks).slice(0, 4000);
    await simpan(sql, 'rakor_teks_' + b.f, isi);
    return Response.json({ ok: true, teks: isi });
  }
  return Response.json({ error: 'Permintaan tidak dikenal' }, { status: 400 });
}
