'use client';
import { useEffect, useState } from 'react';

// ===== Edit & hapus BAGIAN MANA PUN di slide (Report Sales, Report Marketing, Presentasi Project, Presentasi Rakor) =====
// Dalam mode edit, klik apa saja di slide: kalimat, angka, sel/baris tabel, kartu, batang grafik, gambar.
// · Kalimat yang punya data-k (bergaris putus-putus) disimpan dengan kunci data-k → ikut ke versi Word.
// · Bagian lain disimpan dengan "alamat" posisinya di slide: "<id slide>@<urutan anak>.<urutan anak>…".
// Nilai: teks pengganti, atau HAPUS (bagian disembunyikan di slide, presentasi & PDF; di mode edit tampil pudar dicoret).
export const HAPUS = '[[hapus]]';
export const slugSlide = id => String(id || '').replace(/[^\w-]+/g, '_').slice(0, 80);

// Alamat elemen relatif ke akar slide (urutan anak elemen, dipisah titik)
export function alamat(root, el) {
  const p = [];
  while (el && el !== root) { const par = el.parentElement; if (!par) return null; p.unshift([...par.children].indexOf(el)); el = par; }
  return el === root && p.length ? p.join('.') : null;
}
// Terapkan editan "alamat" ke DOM slide yang baru dirender
export function terapkanUbah(root, slideId, teks) {
  if (!root || !teks) return;
  const awal = slugSlide(slideId) + '@';
  Object.entries(teks).filter(([k]) => k.startsWith(awal)).sort((a, b) => b[0].length - a[0].length).forEach(([k, v]) => {
    let el = root;
    for (const i of k.slice(awal.length).split('.').map(Number)) { el = el?.children?.[i]; if (!el) return; }
    if (v === HAPUS) { el.setAttribute('data-hapus', '1'); el.setAttribute('data-ubah', '1'); return; }
    if (el.getAttribute('data-asli') == null) el.setAttribute('data-asli', el.textContent);
    el.textContent = v; el.setAttribute('data-ubah', '1');
  });
}
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'SPAN', 'BR', 'SMALL', 'SUP', 'SUB', 'U', 'A', 'tspan', 'TSPAN']);
const bisaTeks = el => !!el && [...el.querySelectorAll('*')].every(x => INLINE.has(x.tagName)) && (el.textContent || '').trim().length > 0;
// Elemen yang dipilih saat diklik: tulisan kecil di dalam kalimat (b, span…) → kalimat/sel utuhnya; kalimat ber-data-k diutamakan
export function pilihElemen(target, root) {
  let el = target;
  if (!root || !el || !root.contains(el) || el === root) return null;
  const dk = el.closest('[data-k]'); if (dk && root.contains(dk) && (dk === el || INLINE.has(el.tagName))) return dk;
  while (INLINE.has(el.tagName) && el.parentElement && el.parentElement !== root && bisaTeks(el.parentElement)) el = el.parentElement;
  return el;
}
function namaBagian(el) {
  const t = (el.tagName || '').toLowerCase(), c = typeof el.className === 'string' ? el.className : '';
  if (t === 'svg') return 'grafik';
  if (['rect', 'path', 'circle', 'line', 'polyline', 'polygon', 'g'].includes(t)) return 'bagian grafik';
  if (t === 'text' || t === 'tspan') return 'tulisan grafik';
  if (t === 'table') return 'tabel'; if (t === 'tr') return 'baris tabel'; if (t === 'td' || t === 'th') return 'sel tabel';
  if (t === 'img') return 'gambar'; if (t === 'li') return 'poin'; if (/^h[1-4]$/.test(t)) return 'judul';
  if (t === 'p') return 'kalimat'; if (/rk-card|pz-kartu|card/.test(c)) return 'kartu';
  if (t === 'ul' || t === 'ol') return 'daftar poin';
  return 'bagian';
}

// Panel edit untuk elemen yang diklik. pilih = { el, root, slideId } · simpan(kunci, isi|null|HAPUS) · tutup()
export function PanelUbah({ pilih, teks, simpan, tutup }) {
  const [el, setEl] = useState(pilih.el);
  const kunci = el?.dataset?.k || (alamat(pilih.root, el) ? slugSlide(pilih.slideId) + '@' + alamat(pilih.root, el) : null);
  const diubah = !!kunci && teks?.[kunci] != null;
  const dihapus = !!el?.hasAttribute?.('data-hapus');
  const teksOk = !!el?.dataset?.k || bisaTeks(el);
  const [isi, setIsi] = useState('');
  useEffect(() => {
    setIsi((el?.dataset?.k ? el.innerText : el?.textContent || '').trim());
    el?.classList?.add('rk-pilih');
    return () => el?.classList?.remove('rk-pilih');
  }, [el]);
  const bisaNaik = el && el.parentElement && el.parentElement !== pilih.root;
  if (!el || !kunci) return null;
  return (<div className="pz-modal" onClick={tutup}><div className="card" onClick={e => e.stopPropagation()}>
    <h3 style={{ marginTop: 0 }}>{dihapus ? `Ini sedang dihapus (${namaBagian(el)})` : `Ubah ${namaBagian(el)}`}</h3>
    {teksOk ? <textarea autoFocus rows={4} value={isi} onChange={e => setIsi(e.target.value)} />
      : <p className="hint" style={{ margin: '4px 0 8px' }}>Bagian ini berisi beberapa isi (tabel, grafik, kartu…) — bisa dihapus utuh. Untuk mengganti tulisannya, klik langsung tulisan/angka yang ingin diubah.</p>}
    <div className="hint">{dihapus ? 'Tidak tampil di slide, presentasi & PDF. Kembalikan untuk menampilkan lagi.'
      : 'Klik "Bagian lebih besar" untuk memilih kartu, baris, tabel, atau grafik utuh. Hapus = tidak tampil di slide, presentasi & PDF (bisa dikembalikan di mode edit). Angka yang Anda ketik tidak lagi ikut berubah otomatis.'}</div>
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
      {bisaNaik && <button className="sort-btn" style={{ marginRight: 'auto' }} onClick={() => setEl(el.parentElement)}>⬆ Bagian lebih besar</button>}
      {!dihapus && <button className="sort-btn" style={{ color: 'var(--red, #A9472F)' }} onClick={() => simpan(kunci, HAPUS)}>🗑 Hapus {namaBagian(el)}</button>}
      {diubah && <button className="sort-btn" onClick={() => simpan(kunci, null)}>↺ {dihapus ? 'Tampilkan lagi' : 'Kembalikan otomatis'}</button>}
      <button className="sort-btn" onClick={tutup}>Batal</button>
      {teksOk && !dihapus && <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => simpan(kunci, isi.trim() || null)}>Simpan</button>}
    </div></div></div>);
}

// Gaya bersama untuk mode edit bebas
export const CSS_UBAH = `.rk-edit *{cursor:pointer}
.rk-pilih{outline:4px solid #A9472F!important;outline-offset:3px}
[data-hapus]{display:none!important}
.rk-edit [data-hapus],.pz-edit-on [data-hapus]{display:revert!important;opacity:.3;text-decoration:line-through;outline:3px dashed #A9472F!important}
.rk-edit svg [data-hapus],.pz-edit-on svg [data-hapus]{display:inline!important}`;
