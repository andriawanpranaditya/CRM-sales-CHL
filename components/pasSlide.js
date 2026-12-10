// ===== Rapikan isi slide setelah dirender (Report Sales, Report Marketing, Presentasi Project, Presentasi Rakor) =====
// Isi slide mengikuti data (jumlah baris, panjang nama, panjang kalimat hasil edit), jadi kadang melewati kotaknya:
// tabel menabrak footer, daftar di kartu terpotong, atau tabel melebar keluar slide. Fungsi ini mencari kotak yang
// isinya meluap lalu mengecilkan isi yang paling besar dengan CSS zoom sedikit demi sedikit (paling kecil 62%).
// Kotaknya sendiri tidak berubah ukuran, hanya isinya. Aman dipanggil berulang: zoom lama dihapus dulu.
const MIN = 0.62, LANGKAH = 0.03, TOL = 3;

// Luapan diukur dua cara: scroll (isi keluar dari kotak) dan isi yang masuk ke padding bawah/kanan
// (padding bawah slide = tempat footer; isi yang turun ke situ akan menimpa footer)
function keluarPadding(e) {
  const r = e.getBoundingClientRect(); if (!e.offsetHeight || !e.offsetWidth) return [0, 0];
  const s = r.height / e.offsetHeight, cs = getComputedStyle(e);
  let bawah = 0, kanan = 0;
  for (const c of anakAlur(e)) { const q = c.getBoundingClientRect(); bawah = Math.max(bawah, (q.bottom - r.top) / s); kanan = Math.max(kanan, (q.right - r.left) / s); }
  const batasB = e.offsetHeight - (parseFloat(cs.borderBottomWidth) || 0) - (parseFloat(cs.paddingBottom) || 0);
  const batasK = e.offsetWidth - (parseFloat(cs.borderRightWidth) || 0) - (parseFloat(cs.paddingRight) || 0);
  return [Math.max(0, bawah - batasB), Math.max(0, kanan - batasK)];
}
const lebihY = e => Math.max(0, e.scrollHeight - e.clientHeight, keluarPadding(e)[0]);
const lebihX = e => Math.max(0, e.scrollWidth - e.clientWidth, keluarPadding(e)[1]);
const meluapY = e => lebihY(e) > TOL;
const meluapX = e => lebihX(e) > TOL;
const meluap = e => meluapY(e) || meluapX(e);

// Anak yang ikut alur (bukan latar/ornamen absolute) dan punya ukuran (getBoundingClientRect: SVG tidak punya offsetWidth)
function anakAlur(e) {
  return [...e.children].filter(c => {
    const cs = getComputedStyle(c), r = c.getBoundingClientRect();
    return cs.position !== 'absolute' && cs.position !== 'fixed' && cs.display !== 'none' && r.width > 0 && r.height > 0;
  });
}

const TEKS = /^(P|H1|H2|H3|H4|H5|H6|SPAN|B|STRONG|I|EM|SMALL|LABEL|A)$/i;
const lebih = e => lebihY(e) + lebihX(e);
// Ukuran anak searah luapan: tinggi untuk luapan ke bawah, lebar isi untuk luapan ke samping
const ukuran = (c, arahY) => { const r = c.getBoundingClientRect(); return arahY ? r.height : Math.max(r.width, c.scrollWidth || 0); };

// Kecilkan bergiliran: setiap langkah, anak yang saat ini paling besar dikecilkan 3%; bila langkah itu tidak
// mengurangi luapan, anak tersebut dikembalikan dan tidak dipakai lagi (luapan bukan berasal darinya).
// Blok isi (tabel, grafik, kartu) didahulukan; judul & kalimat baru dikecilkan bila tidak ada pilihan lain.
function kecilkan(kotak) {
  const arahY = meluapY(kotak);
  const anak = anakAlur(kotak), tak = new Set(), awalZ = new Map(anak.map(c => [c, c.style.zoom]));
  for (let langkah = 0; langkah < 60 && meluap(kotak); langkah++) {
    const sisa = anak.filter(c => !tak.has(c) && (Number(c.style.zoom) || 1) > MIN + 1e-6);
    const calon = [sisa.filter(c => !TEKS.test(c.tagName)), sisa.filter(c => TEKS.test(c.tagName))].find(x => x.length);
    if (!calon) break;
    const c = calon.reduce((x, y) => (ukuran(y, arahY) > ukuran(x, arahY) ? y : x)); // ukuran tampak (sudah termasuk zoom)
    const sebelum = lebih(kotak), zLama = c.style.zoom;
    c.style.zoom = String(Math.max(MIN, Math.round(((Number(zLama) || 1) - LANGKAH) * 100) / 100));
    if (lebih(kotak) >= sebelum) { c.style.zoom = zLama; tak.add(c); continue; }
    c.setAttribute('data-pas', '');
  }
  // Masih meluap dan tidak ada perbaikan sama sekali: kembalikan semua, serahkan ke kotak induknya
  if (meluap(kotak) && anak.every(c => tak.has(c) || c.style.zoom === awalZ.get(c))) {
    anak.forEach(c => { c.style.zoom = awalZ.get(c) || ''; if (!c.style.zoom) c.removeAttribute('data-pas'); });
    return false;
  }
  return true;
}

// Kotak flex yang "terjepit" (min-height:0 lalu dipaksa lebih pendek dari isinya — isinya tumpah menimpa elemen di bawahnya)
// dilepas dulu supaya memakai tinggi isinya. Luapannya pindah ke pembungkus (mis. area isi slide), lalu pembungkus itu
// yang dirapikan dengan mengecilkan isi terbesarnya (biasanya tabel), bukan kalimat di kotak yang terjepit.
function lepasJepitan(root) {
  let ada = false;
  root.querySelectorAll('section, div').forEach(e => {
    if (e.closest('svg, table') || !e.parentElement) return;
    const cs = getComputedStyle(e), ps = getComputedStyle(e.parentElement);
    if (!/flex/.test(ps.display) || !/column/.test(ps.flexDirection) || cs.minHeight !== '0px' || !meluapY(e)) return;
    e.setAttribute('data-pas-lepas', e.style.minHeight || ''); e.style.minHeight = 'auto'; ada = true;
  });
  return ada;
}

// Selama mengukur, animasi masuk (mis. kartu naik dari bawah) dimatikan supaya posisi sementara tidak terbaca sebagai luapan
function pasangGaya(doc) {
  if (doc.getElementById('pas-slide-gaya')) return;
  const st = doc.createElement('style'); st.id = 'pas-slide-gaya';
  st.textContent = '[data-pas-ukur],[data-pas-ukur] *{animation:none!important;transition:none!important}';
  doc.head.appendChild(st);
}

export function pasSlide(root) {
  if (!root || typeof window === 'undefined') return;
  root.querySelectorAll('[data-pas]').forEach(e => { e.style.zoom = ''; e.removeAttribute('data-pas'); });
  root.querySelectorAll('[data-pas-lepas]').forEach(e => { e.style.minHeight = e.getAttribute('data-pas-lepas'); e.removeAttribute('data-pas-lepas'); });
  if (!root.clientHeight) return; // slide tersembunyi: dirapikan saat ditampilkan
  pasangGaya(root.ownerDocument);
  root.setAttribute('data-pas-ukur', '');
  try { rapikan(root); } finally { root.removeAttribute('data-pas-ukur'); }
}

function rapikan(root) {
  lepasJepitan(root);
  const gagal = new Set(); // kotak yang tidak bisa dibereskan dari dalam → giliran kotak induknya
  for (let ulang = 0; ulang < 8; ulang++) {
    // Kotak = elemen pembungkus (bukan tabel, sel, teks, atau isi grafik) yang isinya meluap
    const kotak = [root, ...root.querySelectorAll('section, div')].filter(e => !gagal.has(e) && !e.closest('svg, table') && e.clientHeight > 0 && e.clientWidth > 0 && meluap(e));
    // Mulai dari yang terdalam: kotak luar biasanya ikut beres setelah kotak dalamnya muat
    const dalam = kotak.filter(e => !kotak.some(o => o !== e && e.contains(o)));
    if (!dalam.length) return;
    dalam.forEach(k => { if (!kecilkan(k)) gagal.add(k); });
  }
}

// Jalankan sekarang dan sekali lagi setelah font selesai dimuat (ukuran teks bisa berubah)
export function pasSlideNanti(root) {
  pasSlide(root);
  try { if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => pasSlide(root)); } catch {}
}
