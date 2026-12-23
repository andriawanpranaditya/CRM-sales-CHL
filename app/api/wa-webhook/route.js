import crypto from 'crypto';
import { siapkanKontak } from '@/lib/kontak';
import { db, DEFAULT_SETTINGS } from '@/lib/db';
import { siapkanAI, konfigAI, tanyaAI, kirimWA, simpanNomorWA } from '@/lib/ai';
import { waHanyaBaca } from '@/lib/wa-kunci';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Penerima webhook WhatsApp Business Platform (Cloud API / Coexistence).
// Chat masuk ke nomor marcom -> lead otomatis tercatat di CRM (atau dicatat sebagai balasan bila nomornya sudah ada).
// Env: WA_VERIFY_TOKEN (wajib, teks bebas untuk verifikasi webhook), META_APP_SECRET (wajib, App settings > Basic > App secret),
//      WA_NOMOR_PROJECT (opsional, "62nomor:PROJECT,..."), WA_PEMILIK (opsional, username marcom pemilik lead otomatis).

const petaNomor = () => Object.fromEntries(
  (process.env.WA_NOMOR_PROJECT || '6281385237865:BIO DISTRICT,628139871781:PERMAI INDAH').split(',')
    .map(x => { const [n, ...p] = x.split(':'); return [String(n || '').replace(/[^0-9]/g, ''), p.join(':').trim()]; })
    .filter(([n]) => n));

const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

// Verifikasi webhook dari Meta (sekali saat Callback URL disimpan)
export async function GET(req) {
  const u = new URL(req.url);
  const tok = process.env.WA_VERIFY_TOKEN;
  if (u.searchParams.get('hub.mode') === 'subscribe' && tok && u.searchParams.get('hub.verify_token') === tok) {
    return new Response(u.searchParams.get('hub.challenge') || '', { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

function tandaSah(raw, sig) {
  if (!sig) return false;
  const h = 'sha256=' + crypto.createHmac('sha256', process.env.META_APP_SECRET).update(raw).digest('hex');
  const a = Buffer.from(h), b = Buffer.from(sig);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const wabaTersimpan = new Set();
async function simpanWaba(sql, project, id) {
  const k = project + ':' + id; if (!project || wabaTersimpan.has(k)) return;
  try { await sql`INSERT INTO settings (key, items) VALUES ('wa_waba', ${JSON.stringify({ [project]: String(id) })}::jsonb)
    ON CONFLICT (key) DO UPDATE SET items = settings.items || ${JSON.stringify({ [project]: String(id) })}::jsonb`; wabaTersimpan.add(k); } catch {}
}

let siap = false;
async function siapkan(sql) {
  if (siap) return;
  await sql`CREATE TABLE IF NOT EXISTS wa_inbox (
    msg_id text PRIMARY KEY, wa text, project text, lead_code text, isi text, referral jsonb,
    created_at timestamptz NOT NULL DEFAULT now())`;
  try { await sql`ALTER TABLE followups ADD COLUMN IF NOT EXISTS balas boolean`; } catch {}
  try { await siapkanAI(sql); } catch (e) { console.error('siapkanAI', e); }
  siap = true;
}

function isiPesan(m) {
  if (m.type === 'text') return m.text?.body || '';
  if (m.type === 'button') return m.button?.text || '';
  if (m.type === 'interactive') return m.interactive?.type === 'nfm_reply' ? '📝 [Formulir WA terisi]' : (m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '');
  return `[${m.type || 'pesan'}]`;
}

async function prosesPesan(sql, m, namaProfil, project, phoneId) {
  const wa = String(m.from || '').replace(/[^0-9]/g, '');
  if (!wa || !m.id) return;
  const isi = isiPesan(m);
  const ref = m.referral || null;
  // Meta bisa mengirim ulang pesan yang sama — proses sekali saja
  const baru = await sql`INSERT INTO wa_inbox (msg_id, wa, project, isi, referral)
    VALUES (${m.id}, ${wa}, ${project}, ${isi.slice(0, 1000)}, ${ref ? JSON.stringify(ref) : null}::jsonb)
    ON CONFLICT (msg_id) DO NOTHING RETURNING msg_id`;
  if (!baru.length) return;
  const hari = hariIniWIB();

  // 0) Verifikasi nomor pendaftar Flash Sale: kode dikirim dari nomor yang didaftarkan → sah, tidak diproses sebagai chat biasa
  if (m.type === 'text' && project === 'BIO DISTRICT') {
    try {
      const { verifikasiDariWA } = await import('@/lib/flashsale');
      const v = await verifikasiDariWA(sql, wa, isi);
      if (v) { if (v.lead_code) await sql`UPDATE wa_inbox SET lead_code = ${v.lead_code} WHERE msg_id = ${m.id}`; return; }
    } catch (e) { console.error('verif flashsale', e); }
  }

  // 1) Nomor sudah terdaftar -> catat sebagai "lead membalas" (sekali per hari) & munculkan di lonceng pemegangnya
  await siapkanKontak(sql);
  const ada = await sql`SELECT lead_code, status, nama, wa AS wa_lead, project AS l_project, sumber, tipe, sales, updated_at FROM leads
    WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(wa, ''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${wa}
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(kontak, '[]'::jsonb)) k
                  WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(k->>'wa', ''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${wa})
    ORDER BY id LIMIT 1`;
  if (ada.length) {
    const l = ada[0];
    // Jawaban formulir WA (nama, domisili, budget) — formulir WhatsApp Flows atau balasan teks berformat
    const nfm = m.type === 'interactive' && m.interactive?.type === 'nfm_reply';
    try { const { tanganiBalasan } = await import('@/lib/form-wa'); await tanganiBalasan(sql, { m, wa, project, phoneId, lead_code: l.lead_code, isi }); } catch (e) { console.error('form wa', e); }
    // Lead Drop lebih dari 90 hari menghubungi lagi → diperlakukan sebagai lead baru & dibagi ulang ke sales
    if (l.status === 'Drop' && l.updated_at && Date.now() - new Date(l.updated_at).getTime() > 90 * 864e5) {
      try {
        const d = await import('@/lib/distribusi-lead');
        await d.siapkanDistribusi(sql);
        const cfg = await d.ambilCfg(sql);
        if (cfg.aktif) {
          // masuk lagi ke antrian Marcom seperti lead baru
          await sql`UPDATE leads SET status = 'New', sales = '', siap_oper_at = NULL, antri_sejak = now(), updated_at = now() WHERE lead_code = ${l.lead_code} AND status = 'Drop'`;
          try { await sql`INSERT INTO lead_assign (lead_code, dari, ke, oleh) VALUES (${l.lead_code}, ${l.sales || ''}, '', 'sistem-distribusi')`; } catch {}
          await d.cekAntrian(sql, l.lead_code);
        }
      } catch (e) { console.error('distribusi drop lama', e); }
    }
    const sudah = await sql`SELECT 1 FROM followups WHERE lead_code = ${l.lead_code} AND created_by = 'auto-wa' AND tgl = ${hari} LIMIT 1`;
    if (!sudah.length) {
      await sql`INSERT INTO followups (lead_code, tgl, detail, objection, next_action, next_tgl, wa_pesan, created_by, balas)
        VALUES (${l.lead_code}, ${hari}, ${'💬 Lead membalas via WA: ' + isi.slice(0, 300)}, '', '', null, '', 'auto-wa', true)`;
    }
    await sql`UPDATE leads SET next_fu = ${hari}, updated_at = now()
      WHERE lead_code = ${l.lead_code} AND status NOT IN ('Drop', 'Closing') AND (next_fu IS NULL OR next_fu > ${hari})`;
    await sql`UPDATE wa_inbox SET lead_code = ${l.lead_code} WHERE msg_id = ${m.id}`;
    if (!nfm) await catatPercakapan(sql, wa, project, l.lead_code, 'user', isi);
    await balasAI(sql, { wa, project, lead_code: l.lead_code, phoneId, msgId: m.id });
    return;
  }

  // 2) Nomor baru -> buat lead otomatis
  let campaign = '', konten = '', sumber = 'WhatsApp';
  const kode = /\b([A-Z]{2,3})(\d+)-(\d+)\b/i.exec(isi);
  if (kode) {
    try {
      const c = await sql`SELECT nama, platform FROM mi_campaigns WHERE id = ${Number(kode[2])}`;
      if (c.length) {
        campaign = c[0].nama; konten = (kode[1] + kode[2] + '-' + kode[3]).toUpperCase();
        // Sumber lead mengikuti platform campaign dari kode (mis. tombol WA landing page Google → "Google Ads")
        const pl = String(c[0].platform || '');
        sumber = /google/i.test(pl) ? 'Google Ads' : /website/i.test(pl) ? 'Website' : /meta|facebook/i.test(pl) ? 'Facebook Ads' : /instagram/i.test(pl) ? 'Instagram' : sumber;
      }
    } catch {}
  }
  // Tombol WA di website dari klik iklan Google: skrip website menambahkan "ref G<id campaign Google>" (atau "ref G" bila id tidak terbaca)
  const refG = !campaign && !(ref && ref.source_type === 'ad') ? /\bref\s+G(\d{5,20})?\b/i.exec(isi) : null;
  if (refG) {
    sumber = 'Google Ads';
    if (refG[1]) {
      try {
        const g = await sql`SELECT g.nama FROM mi_gads_campaign g WHERE g.gid = ${refG[1]} LIMIT 1`;
        if (g.length) { const c = await sql`SELECT nama FROM mi_campaigns WHERE lower(nama) = lower(${g[0].nama}) LIMIT 1`; campaign = c.length ? c[0].nama : g[0].nama; }
      } catch {}
      konten = 'Website · G' + refG[1];
    } else konten = 'Website';
  }
  if (ref && ref.source_type === 'ad') {
    // Chat dari iklan Click-to-WhatsApp: Meta menyertakan ID iklan -> campaign terisi otomatis tanpa kode
    sumber = /instagram/i.test(ref.source_url || '') ? 'Instagram' : 'Facebook Ads';
    if (!campaign && ref.source_id && process.env.META_TOKEN) {
      try {
        const r = await fetch(`https://graph.facebook.com/${process.env.META_API_VERSION || 'v23.0'}/${encodeURIComponent(ref.source_id)}?fields=name,campaign{name}&access_token=${encodeURIComponent(process.env.META_TOKEN)}`);
        const j = await r.json();
        const nm = j?.campaign?.name;
        if (nm) {
          const c = await sql`SELECT nama FROM mi_campaigns WHERE lower(nama) = lower(${nm}) LIMIT 1`;
          campaign = c.length ? c[0].nama : nm;
          if (!konten) konten = String(j.name || '').slice(0, 100);
        }
      } catch {}
    }
  } else if (ref && /instagram/i.test(ref.source_url || '')) sumber = 'Instagram';

  let pemilik = process.env.WA_PEMILIK || '';
  if (!pemilik) {
    const u = await sql`SELECT username FROM users WHERE role = 'markom' AND active = true ORDER BY id LIMIT 1`;
    pemilik = u[0]?.username || 'auto-wa';
  }
  const waSimpan = wa.startsWith('62') ? '0' + wa.slice(2) : wa;
  const ins = await sql`INSERT INTO leads (tgl, nama, wa, sumber, project, sales, status, catatan, next_fu, campaign, konten, created_by)
    VALUES (${hari}, ${namaProfil || ('WA ' + waSimpan)}, ${waSimpan}, ${sumber}, ${project}, '', 'New',
            ${'[Otomatis dari WA] Pesan pertama: ' + isi.slice(0, 300)}, ${hari}, ${campaign}, ${konten}, ${pemilik})
    RETURNING id`;
  const code = 'LEAD-' + String(ins[0].id).padStart(4, '0');
  await sql`UPDATE leads SET lead_code = ${code} WHERE id = ${ins[0].id}`;
  await sql`UPDATE wa_inbox SET lead_code = ${code} WHERE msg_id = ${m.id}`;
  await catatPercakapan(sql, wa, project, code, 'user', isi);
  // Umpan balik ke Meta: lead baru dari iklan klik-ke-WA (dilewati bila bukan dari iklan)
  if (ref?.ctwa_clid) { try { const { kirimEventMeta } = await import('@/lib/meta-capi'); await kirimEventMeta(sql, code, 'LeadSubmitted'); } catch (e) { console.error('capi lead', e); } }
  await balasAI(sql, { wa, project, lead_code: code, phoneId, msgId: m.id });
  // Distribusi lead: chat WA baru masuk antrian Marcom (dibagi otomatis bila 🔥 & belum dioper dalam batas waktu)
  const cekAI = (await sql`SELECT ai_status FROM leads WHERE lead_code = ${code}`)[0];
  if ((cekAI?.ai_status || '') !== 'aktif') {
    // Formulir WA otomatis: nama, domisili, budget (bila Asisten AI tidak sedang melayani)
    try { const { kirimForm } = await import('@/lib/form-wa'); await kirimForm(sql, { phoneId, wa, project, lead_code: code }); } catch (e) { console.error('form wa kirim', e); }
    try { const { cekAntrian } = await import('@/lib/distribusi-lead'); await cekAntrian(sql, code); } catch (e) { console.error('distribusi wa', e); }
  }
}

async function catatPercakapan(sql, wa, project, lead_code, peran, isi) {
  try { await sql`INSERT INTO wa_percakapan (wa, project, lead_code, peran, isi) VALUES (${wa}, ${project}, ${lead_code}, ${peran}, ${String(isi || '').slice(0, 2000)})`; } catch {}
}

// ===== Asisten AI: balas otomatis selama lead belum diambil tim / belum punya sales =====
async function balasAI(sql, { wa, project, lead_code, phoneId, msgId }) {
  try {
    if (waHanyaBaca()) return; // CRM hanya-baca: AI tidak membalas
    if (!process.env.ANTHROPIC_API_KEY || !phoneId) return;
    const cfg = await konfigAI(sql, project);
    if (!cfg.aktif) return;
    const ld = (await sql`SELECT * FROM leads WHERE lead_code = ${lead_code}`)[0];
    if (!ld || ld.sales || ['diambil_tim', 'eskalasi', 'nonaktif'].includes(ld.ai_status || '') || ['Drop', 'Booking', 'Closing', 'Reserved'].includes(ld.status)) return;
    // Calon pembeli sering mengirim beberapa pesan beruntun: tunggu sebentar, lalu hanya pesan TERAKHIR yang dibalas
    await new Promise(r => setTimeout(r, 4000));
    const terbaru = await sql`SELECT msg_id FROM wa_inbox WHERE wa = ${wa} ORDER BY created_at DESC LIMIT 1`;
    if (terbaru[0] && terbaru[0].msg_id !== msgId) return;
    const riwayat = (await sql`SELECT peran, isi FROM wa_percakapan WHERE wa = ${wa} ORDER BY id DESC LIMIT 16`).reverse();
    const set = { ...DEFAULT_SETTINGS };
    try { (await sql`SELECT key, items FROM settings`).forEach(r => { set[r.key] = r.items; }); } catch {}
    const out = await tanyaAI({ project, pengetahuan: cfg.pengetahuan, set, riwayat });
    if (!out.balasan) return;
    await kirimWA(phoneId, wa, String(out.balasan).slice(0, 1500));
    await catatPercakapan(sql, wa, project, lead_code, 'ai', out.balasan);
    // Isi kolom kualifikasi yang masih kosong (tidak menimpa isian tim)
    const d = out.data || {};
    await sql`UPDATE leads SET
        nama = CASE WHEN (nama IS NULL OR nama = '' OR nama LIKE 'WA %') AND ${d.nama || ''} <> '' THEN ${d.nama || ''} ELSE nama END,
        domisili = CASE WHEN COALESCE(domisili, '') = '' THEN ${d.domisili || ''} ELSE domisili END,
        budget = CASE WHEN COALESCE(budget, 0) = 0 THEN ${Number(d.budget) || 0}::bigint ELSE budget END,
        bayar = CASE WHEN COALESCE(bayar, '') = '' THEN ${d.bayar || ''} ELSE bayar END,
        usia = CASE WHEN COALESCE(usia, '') = '' THEN ${d.usia || ''} ELSE usia END,
        tujuan = CASE WHEN COALESCE(tujuan, '') = '' THEN ${d.tujuan || ''} ELSE tujuan END,
        tipe = CASE WHEN COALESCE(tipe, '') = '' THEN ${d.tipe || ''} ELSE tipe END,
        ai_ringkasan = ${out.ringkasan || ld.ai_ringkasan || ''},
        ai_status = ${out.eskalasi ? 'eskalasi' : out.siap_oper ? 'siap_oper' : 'aktif'},
        next_fu = CASE WHEN ${!!(out.eskalasi || out.siap_oper)} THEN (now() + interval '7 hours')::date ELSE next_fu END,
        updated_at = now()
      WHERE lead_code = ${lead_code}`;
  } catch (e) { console.error('balasAI', e); }
}

// Pesan yang dikirim tim langsung dari aplikasi WhatsApp Business (coexistence echo) → AI berhenti untuk lead itu
async function prosesEcho(sql, e, project) {
  const wa = String(e.to || '').replace(/[^0-9]/g, '');
  if (!wa) return;
  const isi = e.type === 'text' ? (e.text?.body || '') : `[${e.type || 'pesan'}]`;
  await siapkanKontak(sql);
  const ld = (await sql`SELECT lead_code FROM leads
    WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(wa, ''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${wa}
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(kontak, '[]'::jsonb)) k
                  WHERE regexp_replace(regexp_replace(regexp_replace(COALESCE(k->>'wa', ''), '[^0-9]', '', 'g'), '^0', '62'), '^8', '628') = ${wa})
    ORDER BY id LIMIT 1`)[0];
  await catatPercakapan(sql, wa, project, ld?.lead_code || null, 'tim', isi);
  if (ld) await sql`UPDATE leads SET ai_status = 'diambil_tim', updated_at = now() WHERE lead_code = ${ld.lead_code} AND COALESCE(ai_status, '') <> 'diambil_tim'`;
}

export async function POST(req) {
  if (!process.env.META_APP_SECRET) return new Response('META_APP_SECRET belum diisi', { status: 503 });
  const raw = await req.text();
  if (!tandaSah(raw, req.headers.get('x-hub-signature-256'))) return new Response('Tanda tangan tidak sah', { status: 401 });
  let body;
  try { body = JSON.parse(raw); } catch { return new Response('ok'); }
  const sql = db();
  await siapkan(sql);
  const peta = petaNomor();
  for (const e of body.entry || []) {
    for (const c of e.changes || []) {
      const v = c.value || {};
      // Simpan ID akun WhatsApp Business per project (dipakai untuk membuat formulir WA otomatis)
      if (e.id && c.field === 'messages') { const pj0 = peta[String(v.metadata?.display_phone_number || '').replace(/[^0-9]/g, '')] || ''; await simpanWaba(sql, pj0, e.id); }
      if (/echo/i.test(c.field || '')) {
        const pj = peta[String(v.metadata?.display_phone_number || '').replace(/[^0-9]/g, '')] || '';
        for (const e of (v.message_echoes || v.messages || [])) { try { await prosesEcho(sql, e, pj); } catch (err) { console.error('echo', err); } }
        continue;
      }
      if (c.field !== 'messages') continue;
      const project = peta[String(v.metadata?.display_phone_number || '').replace(/[^0-9]/g, '')] || '';
      await simpanNomorWA(sql, v.metadata?.phone_number_id, v.metadata?.display_phone_number, project);
      const nama = {};
      (v.contacts || []).forEach(k => { nama[k.wa_id] = k.profile?.name || ''; });
      for (const m of v.messages || []) {
        try { await prosesPesan(sql, m, nama[m.from] || '', project, v.metadata?.phone_number_id); } catch (err) { console.error('wa-webhook', err); }
      }
    }
  }
  return new Response('ok');
}
