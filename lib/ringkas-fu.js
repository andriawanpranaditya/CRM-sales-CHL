// ===== Rangkuman hasil follow up terakhir per prospek =====
// Dipakai kolom "Keterangan" Report Sales (slide & Word/PDF) dan "Update terakhir" Presentasi Project.
// Label otomatis jadwal FU wajib ("Sentuhan 6 dari 9", "Hari 3", "Undangan visit 1 dari 4 (konsumen diam lagi)", "Mode percakapan", "Jadwal tuntas")
// dibuang — yang dirangkum catatan sales & respon konsumen dari beberapa FU terakhir.
// Dirangkum AI (Claude Haiku, ANTHROPIC_API_KEY) dan disimpan per lead di tabel prospek_ringkas: dirangkum ulang hanya bila ada FU baru.
// Tanpa AI / AI gagal → rangkuman aturan (catatan bermakna terbaru), tidak disimpan supaya dicoba AI lagi di pemanggilan berikutnya.
import { MODEL_AI } from '@/lib/ai';

const LABEL = /^(sentuhan \d+ dari \d+|hari \d+|undangan visit \d+ dari \d+( \(konsumen diam lagi\))?|mode percakapan|jadwal tuntas|(lanjut )?follow ?up|fu|-)$/i;
const rapi = t => String(t || '').replace(/\s+/g, ' ').trim();
const kalimat = t => { const x = rapi(t).replace(/\s*,\s*/g, ', ').replace(/[.\s]+$/, ''); return x ? x[0].toUpperCase() + x.slice(1) + '.' : ''; };
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl = t => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(t || '')); return m ? `${Number(m[3])} ${BLN[Number(m[2]) - 1]}` : ''; };

// Isi bermakna satu FU: catatan sales tanpa label otomatis + respon konsumen
export function isiFu(f) {
  const catatan = String(f.detail || '').split(' · ').map(rapi).map(s => s.replace(/^mode percakapan\s*[,:-]?\s*/i, '')).filter(s => s && !LABEL.test(s)).join(' · ');
  const respon = rapi(f.objection);
  return { catatan, respon };
}

// Rangkuman tanpa AI: respon / catatan bermakna terbaru (maks. 2 FU), plus tanda bila FU terakhir belum dibalas
export function ringkasAturan(fu = []) {
  const urut = [...fu].reverse(), ada = [];
  for (const f of urut) {
    const { catatan, respon } = isiFu(f);
    const t = [respon, catatan].filter(Boolean).join('; ');
    if (t && !ada.some(x => x.t === t)) ada.push({ t, tgl: f.tgl });
    if (ada.length >= 2) break;
  }
  const akhir = urut[0];
  let teks = ada.map(x => `${tgl(x.tgl)}: ${kalimat(x.t)}`).join(' ');
  if (akhir && akhir.balas === false && !isiFu(akhir).respon && (!ada.length || ada[0].tgl < akhir.tgl)) teks = `FU ${tgl(akhir.tgl)} belum dibalas.` + (teks ? ' ' + teks : '');
  if (!teks && fu.length) teks = `FU terakhir ${tgl(akhir.tgl)}${akhir.balas === false ? ', belum dibalas' : ''}.`;
  return teks.length > 190 ? teks.slice(0, 187).replace(/\s+\S*$/, '') + '…' : teks;
}

let tabelSiap = false;
async function siapkanTabel(sql) {
  if (tabelSiap) return;
  await sql`CREATE TABLE IF NOT EXISTS prospek_ringkas (lead_code text PRIMARY KEY, sig text NOT NULL, teks text NOT NULL, dibuat timestamptz DEFAULT now())`;
  tabelSiap = true;
}

async function ringkasAI(item) {
  const isi = item.map(p => ({
    kode: p.lead_code, nama: p.nama, status: p.status,
    fu: p.fu.slice(-6).map(f => { const { catatan, respon } = isiFu(f); return { tgl: String(f.tgl || '').slice(0, 10), catatan_sales: catatan || '(hanya pengingat otomatis)', respon_konsumen: respon || '', dibalas: f.balas === true ? 'ya' : f.balas === false ? 'tidak' : '-' }; }),
  }));
  const kendali = new AbortController(), batas = setTimeout(() => kendali.abort(), 15000);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: kendali.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: MODEL_AI(), max_tokens: 90 * item.length + 200,
        system: `Kamu merangkum hasil follow up sales properti untuk laporan manajemen.
Untuk tiap prospek tulis SATU kalimat (maks. 22 kata) tentang posisi terakhir konsumen menurut follow up: apa kata/kondisi konsumen, kendala, dan rencana berikutnya bila ada. Gunakan bahasa Indonesia yang hangat dan mengalir seperti orang bercerita ke atasan, tetap sopan dan profesional; hindari gaya telegram, singkatan, dan tanda panah.
Utamakan follow up terbaru. Bila follow up terakhir tidak dibalas, sebutkan (mis. "belum membalas sejak 4 Des"). Tulis tanggal singkat seperti "13 Des".
Jangan mengarang di luar data, jangan memberi saran, jangan menyebut nama sales, jangan pakai kata "konsumen" di awal kalimat bila tidak perlu.
Balas HANYA JSON: {"<kode>":"<rangkuman>", ...}`,
        messages: [{ role: 'user', content: JSON.stringify(isi) }],
      }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || 'AI gagal');
    const teks = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
    const m = /\{[\s\S]*\}/.exec(teks);
    return m ? JSON.parse(m[0]) : {};
  } finally { clearTimeout(batas); }
}

// daftar: [{ lead_code, nama, status, fu: [{ id, tgl, detail, objection, balas }] (urut lama→baru) }] → { <lead_code>: rangkuman }
export async function ringkasFollowUp(sql, daftar = []) {
  const hasil = {}, perlu = [];
  const sig = p => p.fu.length ? `${p.fu.at(-1).id}:${p.fu.length}` : '';
  const ada = daftar.filter(p => p.fu?.length);
  if (!ada.length) return hasil;
  let simpanan = {};
  try {
    await siapkanTabel(sql);
    const rows = await sql`SELECT lead_code, sig, teks FROM prospek_ringkas WHERE lead_code = ANY(${ada.map(p => p.lead_code)}::text[])`;
    simpanan = Object.fromEntries(rows.map(r => [r.lead_code, r]));
  } catch (e) { console.error('prospek_ringkas', e); }
  for (const p of ada) {
    const s = simpanan[p.lead_code];
    if (s && s.sig === sig(p)) hasil[p.lead_code] = s.teks; else perlu.push(p);
  }
  if (perlu.length && process.env.ANTHROPIC_API_KEY) {
    const potong = []; for (let i = 0; i < perlu.length; i += 15) potong.push(perlu.slice(i, i + 15));
    const jawab = await Promise.all(potong.map(c => ringkasAI(c).catch(e => { console.error('ringkas AI', e?.message || e); return {}; })));
    const baru = [];
    jawab.forEach((o, i) => potong[i].forEach(p => { const t = rapi(o?.[p.lead_code]); if (t) { hasil[p.lead_code] = t.slice(0, 220); baru.push(p); } }));
    if (baru.length) try {
      await Promise.all(baru.map(p => sql`INSERT INTO prospek_ringkas (lead_code, sig, teks, dibuat) VALUES (${p.lead_code}, ${sig(p)}, ${hasil[p.lead_code]}, now())
        ON CONFLICT (lead_code) DO UPDATE SET sig = EXCLUDED.sig, teks = EXCLUDED.teks, dibuat = now()`));
    } catch (e) { console.error('simpan prospek_ringkas', e); }
  }
  for (const p of ada) if (!hasil[p.lead_code]) hasil[p.lead_code] = ringkasAturan(p.fu);
  return hasil;
}
