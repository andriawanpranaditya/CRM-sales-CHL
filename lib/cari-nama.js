// ===== Pencarian nama lead dengan rekomendasi nama mirip =====
// Menangani: awalan kata ("andr" → Andriawan), urutan kata bebas ("putri sari" → Sari Putri),
// ejaan lama/alternatif Indonesia (dj/j, tj/c, oe/u, y/i, ph/f, huruf ganda), dan salah ketik (jarak Damerau-Levenshtein).

export function normal(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
// Bentuk "bunyi" — ejaan yang terdengar sama dianggap sama
export function bunyi(s) {
  return normal(s).split(' ').map(w => w
    .replace(/dj/g, 'j').replace(/tj/g, 'c').replace(/sj/g, 'sy').replace(/nj/g, 'ny').replace(/oe/g, 'u')
    .replace(/ph/g, 'f').replace(/v/g, 'f').replace(/q/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's')
    .replace(/kh/g, 'k').replace(/ch/g, 'c').replace(/th/g, 't').replace(/dh/g, 'd')
    .replace(/y/g, 'i').replace(/ie/g, 'i').replace(/ij/g, 'i')
    .replace(/(.)\1+/g, '$1')            // huruf ganda: Mellisa → melisa
    .replace(/([^aiueo])h$/g, '$1')       // h di akhir setelah konsonan
  ).join(' ');
}
// Jarak Damerau-Levenshtein (salah ketik: tukar, hilang, tambah, ganti huruf)
export function jarak(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => { const r = new Array(n + 1).fill(0); r[0] = i; return r; });
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const c = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
// Kemiripan satu kata ketikan dengan satu kata nama (0–1). Kata nama boleh lebih panjang (sedang mengetik).
function miripKata(q, w) {
  if (!q || !w) return 0;
  if (w.startsWith(q)) return 1;
  const pot = w.slice(0, Math.max(q.length, Math.min(w.length, q.length + 1)));
  const dist = Math.min(jarak(q, pot), jarak(q, w));
  const s = 1 - dist / Math.max(q.length, Math.min(w.length, q.length + 1));
  return q.length <= 2 ? (s === 1 ? 1 : 0) : s;   // 1–2 huruf hanya cocok persis di awal kata
}

// Skor 0–100 + jenis kecocokan: 'persis' | 'awalan' | 'kata' | 'mengandung' | 'bunyi' | 'mirip'
export function skorNama(qRaw, namaRaw) {
  const q = normal(qRaw), n = normal(namaRaw);
  if (!q || !n) return { skor: 0 };
  if (n === q) return { skor: 100, jenis: 'persis' };
  if (n.startsWith(q)) return { skor: 92, jenis: 'awalan' };
  const qw = q.split(' '), nw = n.split(' ');
  if (qw.every(x => nw.some(w => w.startsWith(x)))) return { skor: 84 - (qw.length === 1 ? nw.findIndex(w => w.startsWith(qw[0])) : 0), jenis: 'kata' };
  if (q.length >= 3 && n.replace(/ /g, '').includes(q.replace(/ /g, ''))) return { skor: 72, jenis: 'mengandung' };
  const qb = bunyi(q), nb = bunyi(n);
  if (qb && (nb.startsWith(qb) || qb.split(' ').every(x => nb.split(' ').some(w => w.startsWith(x))))) return { skor: 66, jenis: 'bunyi' };
  // Salah ketik: rata-rata kemiripan tiap kata ketikan dengan kata nama terbaik (dibandingkan dalam bentuk bunyi)
  const nbw = nb.split(' ');
  const per = qb.split(' ').map(x => Math.max(...nbw.map(w => miripKata(x, w))));
  const rata = per.reduce((a, b) => a + b, 0) / per.length, min = Math.min(...per);
  if (rata >= 0.6 && min >= 0.45) return { skor: Math.round(30 + 32 * rata), jenis: 'mirip', mirip: rata };
  return { skor: 0 };
}

// Cari di daftar baris { nama, lead_code, wa, ... }: kode lead & nomor WA juga dikenali
export function cariLead(rows, qRaw, { maks = 8 } = {}) {
  const q = String(qRaw || '').trim(); if (!q) return [];
  const angka = q.replace(/\D/g, '');
  const kodeQ = /^(lead[-\s]?)?\d{1,5}$/i.test(q) ? q.replace(/\D/g, '').replace(/^0+/, '') : null;
  const hasil = [];
  for (const r of rows) {
    let s = { skor: 0 };
    if (kodeQ && String(r.lead_code || '').replace(/\D/g, '').replace(/^0+/, '') === kodeQ) s = { skor: 98, jenis: 'kode' };
    else if (/^lead-/i.test(q) && String(r.lead_code || '').toLowerCase().startsWith(q.toLowerCase())) s = { skor: 90, jenis: 'kode' };
    else if (angka.length >= 5 && angka.length >= q.replace(/[\s+\-()]/g, '').length - 1) {
      const wa = String(r.wa || '').replace(/\D/g, '').replace(/^62/, '0'), qa = angka.replace(/^62/, '0');
      if (wa && wa.includes(qa)) s = { skor: 95, jenis: 'wa' };
    }
    if (!s.skor) s = skorNama(q, r.nama);
    if (s.skor) hasil.push({ ...r, ...s });
  }
  hasil.sort((a, b) => b.skor - a.skor || String(b.tgl || '').localeCompare(String(a.tgl || '')) || b.id - a.id);
  // Bila ada kecocokan kuat, nama "mirip" ditampilkan sebagai saran di bawahnya (maks 3)
  const kuat = hasil.filter(h => h.jenis !== 'mirip'), mirip = hasil.filter(h => h.jenis === 'mirip');
  return [...kuat.slice(0, maks), ...mirip.slice(0, kuat.length ? 3 : maks)];
}
