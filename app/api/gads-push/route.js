import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { tentukanProject } from '@/lib/proyek';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// ===== Google Ads → CRM (otomatis) =====
// Google Ads Script yang dipasang di tiap akun Google Ads mengirim data harian ke endpoint ini (terjadwal di Google Ads).
// Tanpa developer token / persetujuan API: cukup env GADS_PUSH_SECRET (kunci bersama dengan script).
// Isi kiriman: { akun: {id, nama}, dari, sampai, campaigns: [{id, nama, status, tipe}], rows: [{tgl, campaign_id, campaign,
//   adgroup_id, adgroup, spend, impresi, klik, hasil}] }
// Opsional: GADS_AKUN_PROJECT "123-456-7890:PERMAI INDAH,..." untuk mengunci project per akun.

const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const tujuanGoogle = t => {
  const x = String(t || '').toUpperCase();
  if (/VIDEO|DEMAND_GEN|DISCOVERY/.test(x)) return 'awareness';
  if (/DISPLAY/.test(x)) return 'traffic';
  return 'leads'; // SEARCH, PERFORMANCE_MAX, dll.
};
const STATUS_ID = { PAUSED: 'dijeda (off)', REMOVED: 'dihapus' };

async function petaCampaign(sql) {
  const peta = new Map((await sql`SELECT nama FROM mi_campaigns`).map(c => [String(c.nama).toLowerCase(), c.nama]));
  try {
    (await sql`SELECT a.alias, a.nama FROM mi_campaign_alias a JOIN mi_campaigns c ON c.nama = a.nama`)
      .forEach(x => { if (!peta.has(String(x.alias).toLowerCase())) peta.set(String(x.alias).toLowerCase(), x.nama); });
  } catch {}
  return peta;
}

export async function POST(req) {
  const kunci = process.env.GADS_PUSH_SECRET;
  if (!kunci) return Response.json({ error: 'GADS_PUSH_SECRET belum diisi di Vercel' }, { status: 503 });
  const dapat = req.headers.get('x-crm-key') || new URL(req.url).searchParams.get('key');
  if (dapat !== kunci) return Response.json({ error: 'Kunci tidak cocok' }, { status: 401 });

  const sql = db();
  let b;
  try { b = await req.json(); } catch { return Response.json({ error: 'Isi kiriman bukan JSON' }, { status: 400 }); }
  const akunId = String(b?.akun?.id || '').trim(), akunNama = String(b?.akun?.nama || '').trim();
  const rows = Array.isArray(b?.rows) ? b.rows : [], camps = Array.isArray(b?.campaigns) ? b.campaigns : [];
  const dari = String(b?.dari || '').slice(0, 10), sampai = String(b?.sampai || '').slice(0, 10);
  if (!akunId || !/^\d{4}-\d{2}-\d{2}$/.test(dari) || !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) return Response.json({ error: 'akun.id, dari, sampai wajib' }, { status: 400 });

  let logId = null;
  try { logId = (await sql`INSERT INTO mi_sync_log (sumber, status, baris, pesan) VALUES ('Google Ads', 'berjalan', 0, ${'menerima data akun ' + (akunNama || akunId)}) RETURNING id`)[0]?.id; } catch {}
  const catat = async (status, baris, pesan) => {
    try {
      if (logId) await sql`UPDATE mi_sync_log SET status = ${status}, baris = ${baris}, pesan = ${pesan}, waktu = now() WHERE id = ${logId}`;
      else await sql`INSERT INTO mi_sync_log (sumber, status, baris, pesan) VALUES ('Google Ads', ${status}, ${baris}, ${pesan})`;
    } catch {}
  };

  try {
    // Kolom pendukung (aman diulang)
    for (const q of [
      () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS sumber text`,
      () => sql`ALTER TABLE mi_ads ADD COLUMN IF NOT EXISTS ext_key text`,
      () => sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_mi_ads_ext ON mi_ads (ext_key)`,
      () => sql`ALTER TABLE mi_campaigns ADD COLUMN IF NOT EXISTS sumber text`,
      () => sql`ALTER TABLE mi_campaigns ADD COLUMN IF NOT EXISTS meta_info text`,
    ]) { try { await q(); } catch {} }

    // Project campaign baru = project pemilik akun Google Ads (nama akun / awalan nama campaign)
    let daftarProject = DEFAULT_SETTINGS.project || [];
    try { const sp = await sql`SELECT items FROM settings WHERE key = 'project'`; if (Array.isArray(sp[0]?.items) && sp[0].items.length) daftarProject = sp[0].items; } catch {}
    const petaAkun = Object.fromEntries((process.env.GADS_AKUN_PROJECT || '').split(',').map(x => x.split(':').map(y => y.trim()))
      .filter(([a, p]) => a && p).map(([a, p]) => [a.replace(/-/g, ''), p]));
    const cadangan = process.env.IG_PROJECT || 'BIO DISTRICT';
    const projectUntuk = nm => tentukanProject(akunId.replace(/-/g, ''), akunNama, nm, daftarProject, petaAkun, cadangan);

    const peta = await petaCampaign(sql);
    const infoCamp = new Map(camps.map(c => [String(c.nama), c]));
    // ID campaign Google → nama campaign CRM: dipakai mengenali lead dari tombol WA website (pesan berisi "ref G<id campaign>")
    try {
      await sql`CREATE TABLE IF NOT EXISTS mi_gads_campaign (gid text PRIMARY KEY, nama text NOT NULL, akun text, updated_at timestamptz DEFAULT now())`;
      for (const c of camps) {
        const gid = String(c.id || '').replace(/[^0-9]/g, ''); if (!gid || !c.nama) continue;
        await sql`INSERT INTO mi_gads_campaign (gid, nama, akun) VALUES (${gid}, ${String(c.nama)}, ${akunId.replace(/-/g, '')})
          ON CONFLICT (gid) DO UPDATE SET nama = EXCLUDED.nama, akun = EXCLUDED.akun, updated_at = now()`;
      }
    } catch (e) { console.error('gads campaign id', e); }
    // Daftarkan campaign yang sudah mengeluarkan biaya / tayang tetapi belum ada di CRM
    const adaAktivitas = new Set(rows.filter(r => Number(r.spend) > 0 || Number(r.impresi) > 0).map(r => String(r.campaign)));
    let baru = 0;
    for (const nm of adaAktivitas) {
      if (!nm || peta.has(nm.toLowerCase())) continue;
      const c = infoCamp.get(nm) || {};
      await sql`INSERT INTO mi_campaigns (nama, platform, project, tujuan, budget, status, catatan, created_by, sumber)
        VALUES (${nm}, 'Google', ${projectUntuk(nm)}, ${tujuanGoogle(c.tipe)}, 0, ${c.status === 'ENABLED' ? 'Aktif' : 'Selesai'},
                'Terdaftar otomatis dari Google Ads', 'auto-gads', 'google-api')
        ON CONFLICT (nama) DO NOTHING`;
      peta.set(nm.toLowerCase(), nm); baru++;
    }

    // Simpan performa harian (upsert per akun · tanggal · campaign · ad group)
    const data = rows.filter(r => r.tgl && r.campaign).map(r => [
      `gads:${akunId.replace(/-/g, '')}:${String(r.tgl).slice(0, 10)}:${r.campaign_id || r.campaign}:${r.adgroup_id || '-'}`,
      String(r.tgl).slice(0, 10), peta.get(String(r.campaign).toLowerCase()) || String(r.campaign), String(r.adgroup || ''),
      Math.round((Number(r.spend) || 0) * 100) / 100, Math.round(Number(r.impresi) || 0), Math.round(Number(r.klik) || 0), Math.round(Number(r.hasil) || 0),
    ]);
    for (let i = 0; i < data.length; i += 500) {
      const p = data.slice(i, i + 500);
      await sql`INSERT INTO mi_ads (ext_key, tgl, campaign, kreatif, spend, impresi, reach, klik, hasil, sumber, created_by)
        SELECT x.k, x.t, x.c, x.kr, x.sp, x.im, 0, x.kl, x.ha, 'google-api', 'auto-gads'
        FROM unnest(${p.map(x => x[0])}::text[], ${p.map(x => x[1])}::date[], ${p.map(x => x[2])}::text[], ${p.map(x => x[3])}::text[],
                    ${p.map(x => x[4])}::numeric[], ${p.map(x => x[5])}::int[], ${p.map(x => x[6])}::int[], ${p.map(x => x[7])}::int[])
          AS x(k, t, c, kr, sp, im, kl, ha)
        ON CONFLICT (ext_key) DO UPDATE SET campaign = EXCLUDED.campaign, kreatif = EXCLUDED.kreatif, spend = EXCLUDED.spend,
          impresi = EXCLUDED.impresi, klik = EXCLUDED.klik, hasil = EXCLUDED.hasil`;
    }
    // Baris lama akun ini di rentang yang sama tetapi tidak dikirim lagi (mis. ad group dihapus) → dibuang agar tidak dobel
    const kunciBaru = data.map(x => x[0]);
    await sql`DELETE FROM mi_ads WHERE sumber = 'google-api' AND ext_key LIKE ${'gads:' + akunId.replace(/-/g, '') + ':%'}
      AND tgl >= ${dari}::date AND tgl <= ${sampai}::date AND NOT (ext_key = ANY(${kunciBaru}::text[]))`;

    // Status campaign di CRM: Aktif hanya bila ENABLED dan ada spend 3 hari terakhir
    const batas3 = new Date(Date.parse(sampai + 'T00:00:00Z') - 2 * 86400000).toISOString().slice(0, 10);
    const spend3 = {};
    rows.forEach(r => { if (String(r.tgl).slice(0, 10) >= batas3) spend3[r.campaign] = (spend3[r.campaign] || 0) + (Number(r.spend) || 0); });
    const hasil = new Map();
    for (const c of camps) {
      const crm = peta.get(String(c.nama).toLowerCase()); if (!crm) continue;
      const s3 = spend3[c.nama] || 0;
      const tayang = c.status === 'ENABLED' && s3 > 0;
      const ket = tayang ? `tayang · spend 3 hari ${rp(s3)}` : c.status !== 'ENABLED' ? (STATUS_ID[c.status] || String(c.status || '').toLowerCase())
        : 'aktif tapi tidak ada spend 3 hari terakhir (budget/jadwal/review)';
      const h = hasil.get(crm) || { tayang: false, ket: [] };
      h.tayang = h.tayang || tayang; h.ket.push(ket); hasil.set(crm, h);
    }
    for (const [crm, h] of hasil) {
      await sql`UPDATE mi_campaigns SET status = ${h.tayang ? 'Aktif' : 'Selesai'}, sumber = COALESCE(sumber, 'google-api'),
        meta_info = ${'Google: ' + [...new Set(h.ket)].slice(0, 3).join(' / ')} WHERE nama = ${crm}`;
    }

    // Versi 2 script: rincian kata kunci, lokasi, pangsa tayang pencarian, jaringan (untuk Report Marketing)
    let nRinci = 0;
    // Versi 4: materi iklan (judul, deskripsi, gambar) per campaign & ad group / asset group — untuk Ringkasan Iklan
    let nKreatif = 0;
    if (Array.isArray(b?.kreatif)) {
      try {
        await sql`CREATE TABLE IF NOT EXISTS mi_gads_kreatif (campaign text NOT NULL, grup text NOT NULL DEFAULT '', jenis text, judul jsonb, deskripsi jsonb,
          gambar jsonb, url text, akun text, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (campaign, grup))`;
        const daftarK = b.kreatif.filter(k => k && k.campaign).slice(0, 300);
        const nmK = [...new Set(daftarK.map(k => String(k.campaign)))];
        if (nmK.length) await sql`DELETE FROM mi_gads_kreatif WHERE akun = ${akunId.replace(/-/g, '')} AND NOT (campaign = ANY(${nmK}::text[]))`;
        for (const k of daftarK) {
          const arr = (v, n, m) => (Array.isArray(v) ? v : []).map(x => String(x || '').slice(0, m)).filter(Boolean).slice(0, n);
          const gbr = arr(k.gambar, 6, 1000).filter(u => /^https:\/\//.test(u));
          await sql`INSERT INTO mi_gads_kreatif (campaign, grup, jenis, judul, deskripsi, gambar, url, akun, updated_at)
            VALUES (${String(k.campaign).slice(0, 300)}, ${String(k.grup || '').slice(0, 300)}, ${String(k.jenis || '').slice(0, 40)},
              ${JSON.stringify(arr(k.judul, 15, 120))}::jsonb, ${JSON.stringify(arr(k.deskripsi, 4, 300))}::jsonb, ${JSON.stringify(gbr)}::jsonb,
              ${String(k.url || '').slice(0, 1000)}, ${akunId.replace(/-/g, '')}, now())
            ON CONFLICT (campaign, grup) DO UPDATE SET jenis = EXCLUDED.jenis, judul = EXCLUDED.judul, deskripsi = EXCLUDED.deskripsi,
              gambar = EXCLUDED.gambar, url = EXCLUDED.url, akun = EXCLUDED.akun, updated_at = now()`;
          nKreatif++;
        }
      } catch (e) { console.error('gads kreatif', e); }
    }
    const rinci = Array.isArray(b?.rinci) ? b.rinci : null;
    if (rinci) {
      try {
        await sql`CREATE TABLE IF NOT EXISTS mi_gads_rinci (tgl date NOT NULL, akun text NOT NULL, campaign text NOT NULL, jenis text NOT NULL, kunci text NOT NULL,
          impresi integer DEFAULT 0, klik integer DEFAULT 0, biaya numeric DEFAULT 0, konversi numeric DEFAULT 0,
          is_ numeric, top numeric, abs_top numeric, hilang_budget numeric, PRIMARY KEY (tgl, akun, campaign, jenis, kunci))`;
        const ak = akunId.replace(/-/g, '');
        await sql`DELETE FROM mi_gads_rinci WHERE akun = ${ak} AND tgl >= ${dari}::date AND tgl <= ${sampai}::date`;
        // Gabungkan baris kembar (mis. kata kunci sama di dua ad group)
        const G = new Map();
        for (const r of rinci) {
          if (!r?.tgl || !r?.campaign || !['kata', 'lokasi', 'share', 'jaringan'].includes(r.jenis)) continue;
          const camp = peta.get(String(r.campaign).toLowerCase()) || String(r.campaign);
          const k = [String(r.tgl).slice(0, 10), camp, r.jenis, String(r.kunci || '-').slice(0, 200)].join('\u0001');
          const x = G.get(k) || { tgl: String(r.tgl).slice(0, 10), camp, jenis: r.jenis, kunci: String(r.kunci || '-').slice(0, 200), im: 0, kl: 0, by: 0, kv: 0, is: null, top: null, abs: null, hb: null };
          x.im += Number(r.impresi) || 0; x.kl += Number(r.klik) || 0; x.by += Number(r.biaya) || 0; x.kv += Number(r.konversi) || 0;
          const n = v => (v == null || v === '' || !isFinite(Number(v)) ? null : Number(v));
          if (r.jenis === 'share') { x.is = n(r.is); x.top = n(r.top); x.abs = n(r.abs_top); x.hb = n(r.hilang_budget); }
          G.set(k, x);
        }
        const D = [...G.values()];
        for (let i = 0; i < D.length; i += 500) {
          const p = D.slice(i, i + 500);
          await sql`INSERT INTO mi_gads_rinci (tgl, akun, campaign, jenis, kunci, impresi, klik, biaya, konversi, is_, top, abs_top, hilang_budget)
            SELECT x.t, ${ak}, x.c, x.j, x.k, x.im, x.kl, x.by, x.kv, x.i1, x.i2, x.i3, x.i4
            FROM unnest(${p.map(x => x.tgl)}::date[], ${p.map(x => x.camp)}::text[], ${p.map(x => x.jenis)}::text[], ${p.map(x => x.kunci)}::text[],
                        ${p.map(x => Math.round(x.im))}::int[], ${p.map(x => Math.round(x.kl))}::int[], ${p.map(x => Math.round(x.by * 100) / 100)}::numeric[], ${p.map(x => Math.round(x.kv * 100) / 100)}::numeric[],
                        ${p.map(x => x.is)}::numeric[], ${p.map(x => x.top)}::numeric[], ${p.map(x => x.abs)}::numeric[], ${p.map(x => x.hb)}::numeric[])
              AS x(t, c, j, k, im, kl, by, kv, i1, i2, i3, i4)
            ON CONFLICT (tgl, akun, campaign, jenis, kunci) DO UPDATE SET impresi = EXCLUDED.impresi, klik = EXCLUDED.klik, biaya = EXCLUDED.biaya,
              konversi = EXCLUDED.konversi, is_ = EXCLUDED.is_, top = EXCLUDED.top, abs_top = EXCLUDED.abs_top, hilang_budget = EXCLUDED.hilang_budget`;
        }
        nRinci = D.length;
      } catch (e) { console.error('gads rinci', e); }
    }

    const totalSpend = data.reduce((a, x) => a + x[4], 0);
    const pesan = `${dari} s.d. ${sampai} · akun ${akunNama || akunId} · ${new Set(data.map(x => x[2])).size} campaign · spend ${rp(totalSpend)}`
      + (baru ? ` · ${baru} campaign baru terdaftar` : '')
      + (rinci ? ` · rincian ${nRinci} baris (kata kunci/lokasi/pangsa tayang)` : ' · script versi lama (tanpa kata kunci & lokasi)')
      + (nKreatif ? ` · materi ${nKreatif} iklan` : '') + (Array.isArray(b?.galat) && b.galat.length ? ` · dilewati: ${b.galat.join('; ').slice(0, 200)}` : '');
    await catat('sukses', data.length, pesan);
    return Response.json({ ok: true, pesan });
  } catch (e) {
    const pesan = String(e.message || e).slice(0, 400);
    await catat('gagal', 0, pesan);
    return Response.json({ error: pesan }, { status: 500 });
  }
}
