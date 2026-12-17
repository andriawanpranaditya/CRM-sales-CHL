export const fmtDate = d => d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
export const fmtRp = n => n ? 'Rp ' + Number(n).toLocaleString('id-ID') : '—';
export const todayISO = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10); // tanggal WIB (UTC+7)
export const BADGE = { New: 'b-new', Cold: 'b-cold', Warm: 'b-warm', Hot: 'b-hot', Appointment: 'b-appt', 'Site Visit': 'b-visit', Booking: 'b-book', Closing: 'b-close', Lost: 'b-lost', Drop: 'b-lost', Batal: 'b-cold', Reserved: 'b-warm' };
export function reminder(nextTgl) {
  if (!nextTgl) return null;
  const t = new Date(nextTgl); t.setHours(0, 0, 0, 0);
  const now = new Date(); now.setHours(0, 0, 0, 0);
  if (t < now) return ['OVERDUE', 'b-overdue'];
  if (t.getTime() === now.getTime()) return ['HARI INI', 'b-today'];
  return ['UPCOMING', 'b-upcoming'];
}
// Normalisasi nomor WA ke format 62xxx
export function normWA(nomor) {
  let n = String(nomor || '').replace(/[^0-9]/g, '');
  if (!n) return null;
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  return n;
}

// Link web (desktop / WhatsApp Web)
export function waLink(nomor, teks) {
  const n = normWA(nomor);
  if (!n) return null;
  return 'https://wa.me/' + n + (teks ? '?text=' + encodeURIComponent(teks) : '');
}

// Pembuka WA universal: mendukung WhatsApp BIASA maupun WA BUSINESS.
// Di HP: pakai skema whatsapp:// (dikenali kedua aplikasi; Android memunculkan pilihan aplikasi).
// Bila 1,5 detik tidak berpindah aplikasi (WA tidak terpasang), otomatis fallback ke wa.me.
// Di desktop: buka wa.me (WhatsApp Web) di tab baru / tab yang sudah disiapkan.
export function bukaWA(nomor, teks, winSiap) {
  const n = normWA(nomor);
  if (!n) return false;
  const q = 'phone=' + n + (teks ? '&text=' + encodeURIComponent(teks) : '');
  const web = 'https://wa.me/' + n + (teks ? '?text=' + encodeURIComponent(teks) : '');
  const iOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const android = /Android/i.test(navigator.userAgent);
  // Jaring pengaman: salin pesan ke clipboard — bila emoji/teks tidak terbawa, sales tinggal tempel
  if (teks && navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(teks).catch(() => {}); }
  if (iOS) {
    // iPhone: skema whatsapp:// merusak emoji -> pakai wa.me (universal link, langsung membuka aplikasi WA / WA Business)
    window.location.href = web;
  } else if (android) {
    // Android: skema whatsapp:// memunculkan pilihan WA / WA Business; fallback wa.me bila tidak ada aplikasi
    window.location.href = 'whatsapp://send?' + q;
    setTimeout(() => { if (!document.hidden) window.location.href = web; }, 1500);
  } else if (winSiap) {
    winSiap.location.href = web;
  } else {
    window.open(web, '_blank');
  }
  return true;
}

// ===== Indikator sibuk global: dipakai BusyIndicator untuk menampilkan "Memuat…" / "Selesai" =====
let sibuk = 0; const pendengar = new Set();
const umumkan = () => pendengar.forEach(f => { try { f(sibuk); } catch {} });
export function onSibuk(fn) { pendengar.add(fn); fn(sibuk); return () => pendengar.delete(fn); }

// GET bersama untuk data yang di-polling beberapa komponen sekaligus (lonceng desktop + HP, badge menu):
// satu permintaan untuk semuanya; hasil dipakai ulang selama `ttl` ms. paksa = selalu ambil baru.
const _bersama = {};
export function apiBersama(url, { ttl = 15000, paksa = false } = {}) {
  const c = _bersama[url] || (_bersama[url] = {});
  if (c.jalan) return c.jalan;
  if (!paksa && c.data && Date.now() - c.t < ttl) return Promise.resolve(c.data);
  c.jalan = apiInti(url).then(d => { c.data = d; c.t = Date.now(); return d; }).finally(() => { c.jalan = null; });
  return c.jalan;
}
export async function api(url, opts) {
  if (opts && opts.silent) { const { silent, ...o } = opts; return apiInti(url, Object.keys(o).length ? o : undefined); }
  sibuk++; umumkan();
  try { return await apiInti(url, opts); } finally { sibuk = Math.max(0, sibuk - 1); umumkan(); }
}
// Simpan / oper lead: bila Marcom mengoper lead yang data kualifikasinya belum 3 dari 5, tampilkan kekurangannya
// dan beri pilihan menulis alasan (mis. konsumen belum mau menjawab) supaya tetap bisa dioper — alasannya tercatat di riwayat follow up
export async function apiLead(url, opts) {
  try { return await api(url, opts); }
  catch (e) {
    if (!e.data?.kualifikasi || typeof window === 'undefined') throw e;
    const alasan = window.prompt(e.message + '\n\nLengkapi datanya dulu (Batal), atau tulis alasan data belum lengkap untuk tetap mengoper:', '');
    if (!alasan || alasan.trim().length < 10) throw new Error(alasan ? 'Alasan minimal 10 huruf — lead belum dioper' : 'Lengkapi data kualifikasi lead sebelum dioper ke sales');
    const body = JSON.parse(opts?.body || '{}');
    return api(url, { ...opts, body: JSON.stringify({ ...body, kual_lewati: alasan.trim() }) });
  }
}
async function apiInti(url, opts) {
  let res;
  try {
    // cache: 'no-store' — data CRM selalu segar, browser/PWA dilarang menyajikan respons lama
    res = await fetch(url, { cache: 'no-store', ...(opts ? { headers: { 'Content-Type': 'application/json' }, ...opts } : {}) });
  } catch {
    throw new Error('Tidak bisa terhubung ke server — cek koneksi internet lalu coba lagi.');
  }
  const d = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new Error('Sesi login berakhir — silakan login ulang.');
    const e = new Error(d.error || ('Terjadi kesalahan di server (kode ' + res.status + '). Bila baru ada update aplikasi, jalankan /api/setup lalu coba lagi.'));
    e.status = res.status; e.data = d;
    throw e;
  }
  return d;
}

// Log aktivitas: catat unduhan data (Excel / report / PDF) — tidak pernah menghalangi proses unduh
export function catatUnduh(modul, detail) {
  try {
    fetch('/api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unduh: true, modul, detail }) }).catch(() => {});
  } catch {}
}

// ===== Cetak PDF tanpa tulisan "about:blank", tanggal & judul di tepi halaman =====
// Header/footer bawaan browser hanya muncul di area margin halaman → margin @page dibuat 0,
// jarak tepi diganti baris kosong thead/tfoot yang otomatis berulang di setiap halaman.
export function tanpaHeaderCetak(html, { atas = '12mm', samping = '14mm' } = {}) {
  let h = String(html);
  if (/@page\s*\{/.test(h)) h = h.replace(/@page\s*\{([^}]*)\}/, (m, isi) => '@page{' + (isi.replace(/margin\s*:[^;}]+;?/g, '').trim().replace(/;?$/, ';')) + 'margin:0}');
  else h = h.replace('</head>', '<style>@page{margin:0}</style></head>');
  const css = `<style>.hal-cetak{width:100%;border-collapse:collapse;margin:0;border:0}.hal-cetak>thead>tr>td,.hal-cetak>tfoot>tr>td,.hal-cetak>tbody>tr>td{border:0!important;padding:0!important;background:none!important}
.hal-cetak>tbody>tr{page-break-inside:auto!important;break-inside:auto!important}.hal-cetak-isi{padding:0 ${samping}}</style>`;
  h = h.includes('</head>') ? h.replace('</head>', css + '</head>') : css + h;
  const spasi = `<div style="height:${atas}"></div>`;
  h = h.replace(/<body([^>]*)>/, `<body$1><table class="hal-cetak"><thead><tr><td>${spasi}</td></tr></thead><tfoot><tr><td>${spasi}</td></tr></tfoot><tbody><tr><td><div class="hal-cetak-isi">`);
  h = h.replace('</body>', '</div></td></tr></tbody></table></body>');
  return h;
}
