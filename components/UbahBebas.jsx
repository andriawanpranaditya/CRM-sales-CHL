'use client';
import { useEffect, useState } from 'react';

// ===== Edit & hapus BAGIAN MANA PUN di slide (Report Sales, Report Marketing, Presentasi Project, Presentasi Rakor) =====
// Dalam mode edit, klik apa saja di slide: kalimat, angka, sel/baris tabel, kartu, batang grafik, gambar.
// · Kalimat yang punya data-k (bergaris putus-putus) disimpan dengan kunci data-k → ikut ke versi Word.
// · Bagian lain disimpan dengan "alamat" posisinya di slide: "<id slide>@<urutan anak>.<urutan anak>…".
// · Tabel: "<alamat baris>#tambah" = baris tambahan di bawah baris itu (JSON [[isi sel…], …]),
//          "<alamat tabel>#kol<n>" = kolom ke-n disembunyikan,
//          "<alamat tabel>#kolbaru" = kolom tambahan di ujung kanan (JSON [{ judul, isi: { <kunci baris>: teks } }]).
// · Baris yang punya data-id (mis. prospek = kode lead) dialamatkan dengan "~<id>", bukan urutan — editan tetap
//   menempel ke orang yang sama walau urutan daftar berubah.
// Nilai: teks pengganti, atau HAPUS (disembunyikan di slide, presentasi & PDF; di mode edit tampil pudar dicoret).
export const HAPUS = '[[hapus]]';
export const slugSlide = id => String(id || '').replace(/[^\w-]+/g, '_').slice(0, 80);
// Slide yang satu pembahasan (mis. daftar prospek 1/2, 2/2) punya data-grup: editan baris ber-id ("~…") memakai awalan grup,
// jadi tetap menempel walau baris pindah halaman. Editan lain tetap per slide.
const grupDari = root => root?.querySelector?.('[data-grup]')?.getAttribute('data-grup') || null;
// Pola awalan grup: "prospek@" dan awalan lama per halaman "prospek-1@", "prospek-2@" …
const polaGrup = root => { const g = grupDari(root); return g ? new RegExp('^' + slugSlide(g) + '(-\\d+)?@') : null; };
const awalanKunci = (root, slideId, jalur) => slugSlide(jalur.includes('~') && grupDari(root) ? grupDari(root) : slideId);

// Anak elemen tanpa baris tambahan — supaya alamat bagian asli tidak bergeser oleh baris yang ditambahkan
const anakAsli = par => [...par.children].filter(c => !c.hasAttribute('data-tambahan') && !c.hasAttribute('data-kolbaru'));
const ruas = (par, el) => el.getAttribute('data-id') ? '~' + el.getAttribute('data-id') : anakAsli(par).indexOf(el);
// Alamat elemen relatif ke akar slide (urutan anak elemen, dipisah titik)
export function alamat(root, el) {
  const p = [];
  while (el && el !== root) { const par = el.parentElement; if (!par) return null; const i = ruas(par, el); if (i === -1) return null; p.unshift(i); el = par; }
  return el === root && p.length ? p.join('.') : null;
}
const cari = (root, jalur) => { let el = root; for (const r0 of jalur.split('.')) { el = !el ? null : r0[0] === '~' ? anakAsli(el).find(c => c.getAttribute('data-id') === r0.slice(1)) : anakAsli(el)[Number(r0)]; if (!el) return null; } return el; };
// Alamat lama berbasis urutan yang melewati baris ber-data-id → alamat baru "~id" (dipakai untuk memindahkan editan lama)
export function alamatLamaKeBaru(root, slideId, teks) {
  const awal = slugSlide(slideId) + '@', out = [], reGrup = polaGrup(root), g = grupDari(root);
  Object.entries(teks || {}).forEach(([k, v]) => {
    let sisa = k.startsWith(awal) ? k.slice(awal.length) : null;
    if (sisa == null && reGrup && !k.startsWith(slugSlide(g) + '@')) { const m = reGrup.exec(k); if (m && k.slice(m[0].length).split('#')[0].includes('~')) sisa = k.slice(m[0].length); }
    if (sisa == null) return; const [jalur, akhir] = sisa.split('#');
    let jalurBaru = jalur;
    if (!jalur.includes('~')) {
      let el = root, ganti = false; const baru = [];
      for (const r0 of jalur.split('.')) { el = el ? anakAsli(el)[Number(r0)] : null; if (!el) return; const id = el.getAttribute('data-id'); if (id) { ganti = true; baru.push('~' + id); } else baru.push(r0); }
      if (!ganti) return; jalurBaru = baru.join('.');
    }
    const kBaru = awalanKunci(root, slideId, jalurBaru) + '@' + jalurBaru + (akhir ? '#' + akhir : '');
    if (kBaru !== k) out.push([k, kBaru, v]);
  });
  return out;
}
const kunciBaris = (root, tr) => tr.getAttribute('data-tambahan') ? 't:' + tr.getAttribute('data-tambahan') : tr.getAttribute('data-id') ? 'id:' + tr.getAttribute('data-id') : 'i:' + alamat(root, tr);
const bacaJson = v => { try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch { return []; } };
const selBaris = tr => [...tr.children].filter(c => /^T[DH]$/.test(c.tagName));
const selAsli = tr => selBaris(tr).filter(c => !c.hasAttribute('data-kolbaru'));

// Terapkan editan ke DOM slide yang baru dirender (urutan: ubah/hapus bagian → sembunyikan kolom → sisipkan baris tambahan)
export function terapkanUbah(root, slideId, teks) {
  if (!root || !teks) return;
  const sendiri = slugSlide(slideId) + '@', reGrup = polaGrup(root);
  const milik = Object.entries(teks).map(([k, v]) => {
    let sisa = null;
    if (k.startsWith(sendiri)) sisa = k.slice(sendiri.length);
    else if (reGrup) { const m = reGrup.exec(k); if (m && k.slice(m[0].length).split('#')[0].includes('~')) sisa = k.slice(m[0].length); }
    if (sisa == null) return null; const [jalur, akhir = ''] = sisa.split('#'); return { jalur, akhir, v };
  }).filter(Boolean)
    // editan baris yang sama bisa tersimpan dgn awalan lama & baru — yang berawalan grup (terbaru) menang
    .filter((x, i, arr) => arr.findIndex(y => y.jalur === x.jalur && y.akhir === x.akhir) === i);
  milik.filter(x => !x.akhir).sort((a, b) => b.jalur.length - a.jalur.length).forEach(({ jalur, v }) => {
    const el = cari(root, jalur); if (!el) return;
    if (el.closest?.('[data-tetap]')) return; // angka & grafik yang dihitung dari data CRM selalu ikut data, editan lama diabaikan
    if (v === HAPUS) { el.setAttribute('data-hapus', '1'); el.setAttribute('data-ubah', '1'); return; }
    if (el.getAttribute('data-asli') == null) el.setAttribute('data-asli', el.textContent);
    if (el instanceof SVGElement) el.textContent = v; // tulisan grafik
    else el.innerHTML = String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>'); // baris baru tetap baris baru
    el.setAttribute('data-ubah', '1');
  });
  milik.filter(x => /^kol\d+$/.test(x.akhir) && x.v === HAPUS).forEach(({ jalur, akhir }) => {
    const tb = cari(root, jalur); if (!tb) return; const n = Number(akhir.slice(3));
    tb.querySelectorAll('tr').forEach(tr => { const c = selBaris(tr)[n]; if (c) { c.setAttribute('data-hapus', '1'); c.setAttribute('data-hapus-kol', String(n)); } });
  });
  milik.filter(x => x.akhir === 'tambah').forEach(({ jalur, v }) => {
    const tr = cari(root, jalur); if (!tr || tr.tagName !== 'TR') return;
    let posisi = tr;
    bacaJson(v).forEach((isi, i) => {
      const baru = tr.cloneNode(true);
      baru.querySelectorAll('[data-hapus]:not([data-hapus-kol]),[data-ubah],[data-asli],[data-k]').forEach(x => { x.removeAttribute('data-hapus'); x.removeAttribute('data-ubah'); x.removeAttribute('data-asli'); x.removeAttribute('data-k'); });
      baru.removeAttribute('data-hapus'); baru.removeAttribute('data-ubah');
      selBaris(baru).forEach((c, j) => { c.textContent = String(isi?.[j] ?? ''); });
      baru.setAttribute('data-tambahan', `${jalur}|${i}`);
      posisi.after(baru); posisi = baru;
    });
  });
  milik.filter(x => x.akhir === 'kolbaru').forEach(({ jalur, v }) => {
    const tb = cari(root, jalur); if (!tb || tb.tagName !== 'TABLE') return;
    bacaJson(v).forEach((kol, j) => {
      tb.querySelectorAll('tr').forEach(tr => {
        const contoh = selBaris(tr).filter(c => !c.hasAttribute('data-kolbaru')).pop(); if (!contoh) return;
        const judul = tr.querySelector('th') && !tr.querySelector('td');
        const c = document.createElement(judul ? 'th' : 'td');
        if (!judul) c.setAttribute('style', contoh.getAttribute('style') || '');
        c.textContent = judul ? (kol?.judul || 'Kolom baru') : String(kol?.isi?.[kunciBaris(root, tr)] ?? '');
        c.setAttribute('data-kolbaru', `${jalur}|${j}`);
        tr.appendChild(c);
      });
    });
  });
  // Nomor urut tabel (data-nomor-awal): diurutkan ulang setelah baris dihapus / ditambah
  root.querySelectorAll('table[data-nomor-awal]').forEach(tb => {
    let n = Number(tb.getAttribute('data-nomor-awal')) || 1;
    tb.querySelectorAll('tr').forEach(tr => { if (tr.querySelector('th') || tr.hasAttribute('data-hapus')) return; const c = selBaris(tr)[0]; if (c && !c.hasAttribute('data-hapus')) c.textContent = String(n++); });
  });
}
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'SPAN', 'BR', 'SMALL', 'SUP', 'SUB', 'U', 'A', 'tspan', 'TSPAN']);
const bisaTeks = el => !!el && [...el.querySelectorAll('*')].every(x => INLINE.has(x.tagName)) && (el.textContent || '').trim().length > 0;
// Bisa diketik ulang: semua bagian berisi tulisan (termasuk sel yang berisi nama + keterangan di bawahnya), kecuali
// wadah besar (tabel, baris, grafik utuh, gambar, daftar poin, kartu berisi tabel/grafik)
const WADAH = new Set(['TABLE', 'TBODY', 'THEAD', 'TR', 'SECTION', 'UL', 'OL', 'IMG', 'svg', 'SVG', 'rect', 'path', 'line', 'circle', 'g']);
const bisaDiketik = el => !!el && !WADAH.has(el.tagName) && !el.closest?.('[data-tetap]') && !el.querySelector('table,svg,img,ul,ol,section') && (el.textContent || '').trim().length > 0 && (el.textContent || '').length <= 2000;
// Elemen yang dipilih saat diklik: tulisan kecil di dalam kalimat (b, span…) → kalimat/sel utuhnya; kalimat ber-data-k diutamakan;
// apa pun di dalam baris tambahan → baris tambahan itu
export function pilihElemen(target, root) {
  let el = target;
  if (!root || !el || !root.contains(el) || el === root) return null;
  const kb = el.closest('[data-kolbaru]'); if (kb && root.contains(kb)) return kb;
  const tb = el.closest('[data-tambahan]'); if (tb && root.contains(tb)) return tb;
  const dk = el.closest('[data-k]'); if (dk && root.contains(dk) && (dk === el || INLINE.has(el.tagName))) return dk;
  while (INLINE.has(el.tagName) && el.parentElement && el.parentElement !== root && bisaTeks(el.parentElement)) el = el.parentElement;
  return el;
}
function namaBagian(el) {
  const t = (el.tagName || '').toLowerCase(), c = typeof el.className === 'string' ? el.className : '';
  if (el.hasAttribute?.('data-kolbaru')) return t === 'th' ? 'judul kolom tambahan' : 'isi kolom tambahan';
  if (el.hasAttribute?.('data-tambahan')) return 'baris tambahan';
  if (t === 'svg') return 'grafik';
  if (['rect', 'path', 'circle', 'line', 'polyline', 'polygon', 'g'].includes(t)) return 'bagian grafik';
  if (t === 'text' || t === 'tspan') return 'tulisan grafik';
  if (t === 'table') return 'tabel'; if (t === 'tr') return 'baris tabel'; if (t === 'td' || t === 'th') return 'sel tabel';
  if (t === 'tbody' || t === 'thead') return 'isi tabel';
  if (t === 'img') return 'gambar'; if (t === 'li') return 'poin'; if (/^h[1-4]$/.test(t)) return 'judul';
  if (t === 'p') return 'kalimat'; if (/rk-card|pz-kartu|card/.test(c)) return 'kartu';
  if (t === 'ul' || t === 'ol') return 'daftar poin';
  return 'bagian';
}
// Judul kolom tabel (baris pertama yang berisi th, atau baris pertama)
function judulKolom(table, n) {
  const trs = [...table.querySelectorAll('tr')], h = trs.find(tr => tr.querySelector('th')) || trs[0];
  return h ? selAsli(h).slice(0, n).map((c, i) => (c.textContent || '').trim() || `Kolom ${i + 1}`) : [];
}

// Panel edit untuk elemen yang diklik. pilih = { el, root, slideId } · simpan(kunci, isi|null|HAPUS) · tutup()
export function PanelUbah({ pilih, teks, simpan, tutup }) {
  const [el, setEl] = useState(pilih.el);
  const [isi, setIsi] = useState('');
  const [baris, setBaris] = useState(null); // form isi sel: { kunci, idx (null = baris baru), sel: [] }
  const [kolBaru, setKolBaru] = useState(null); // form judul kolom tambahan baru: ''
  const slug = slugSlide(pilih.slideId);
  const kunciDari = jalur => awalanKunci(pilih.root, pilih.slideId, jalur) + '@' + jalur;
  const tambahan = el?.getAttribute?.('data-tambahan');
  const kunci = el?.dataset?.k || (alamat(pilih.root, el) ? kunciDari(alamat(pilih.root, el)) : null);
  const diubah = !!kunci && teks?.[kunci] != null;
  const dihapus = !!el?.hasAttribute?.('data-hapus') && !el?.hasAttribute?.('data-hapus-kol');
  const teksOk = !tambahan && (!!el?.dataset?.k || bisaDiketik(el));
  const tag = el?.tagName;
  const tabel = el?.closest?.('table');
  const alamatTabel = tabel && pilih.root.contains(tabel) ? alamat(pilih.root, tabel) : null;
  const sel = (tag === 'TD' || tag === 'TH') && !tambahan ? el : null;
  const noKol = sel ? selBaris(sel.parentElement).indexOf(sel) : -1;
  const kunciKol = sel && alamatTabel && noKol >= 0 ? `${kunciDari(alamatTabel)}#kol${noKol}` : null;
  const kolDihapus = !!kunciKol && teks?.[kunciKol] === HAPUS;
  useEffect(() => {
    setIsi(String((el instanceof SVGElement ? el.textContent : el?.innerText) || '').trim()); setBaris(null);
    el?.classList?.add('rk-pilih');
    return () => el?.classList?.remove('rk-pilih');
  }, [el]);
  if (!el) return null;
  const bisaNaik = el.parentElement && el.parentElement !== pilih.root && !tambahan;
  // Baris tambahan: kunci "<alamat baris asal>#tambah", urutan ke-n
  const [jalurAsal, idxTambah] = tambahan ? tambahan.split('|') : [];
  const kunciTambah = tambahan ? `${kunciDari(jalurAsal)}#tambah` : tag === 'TR' && kunci && !el.dataset?.k ? `${kunci}#tambah` : null;
  const daftarTambah = kunciTambah ? bacaJson(teks?.[kunciTambah]) : [];
  const jmlSel = tag === 'TR' ? selAsli(el).length : 0;
  const simpanBaris = () => {
    const d = daftarTambah.slice(), selIsi = baris.sel.map(x => String(x || '').trim());
    if (baris.idx == null) d.push(selIsi); else d[baris.idx] = selIsi;
    simpan(kunciTambah, JSON.stringify(d));
  };
  const hapusTambahan = () => { const d = daftarTambah.filter((_, i) => i !== Number(idxTambah)); simpan(kunciTambah, d.length ? JSON.stringify(d) : null); };

  if (baris) { // form isi sel baris (tambah baru / ubah baris tambahan)
    const judul = tabel ? judulKolom(tabel, baris.sel.length) : [];
    return (<div className="pz-modal" onClick={tutup}><div className="card" onClick={e => e.stopPropagation()} style={{ maxHeight: '86vh', overflow: 'auto' }}>
      <h3 style={{ marginTop: 0 }}>{baris.idx == null ? 'Tambah baris' : 'Ubah baris tambahan'}</h3>
      {baris.sel.map((v, i) => <label key={i} style={{ display: 'block', marginBottom: 8 }}><span className="hint">{judul[i] || `Kolom ${i + 1}`}</span>
        <input value={v} onChange={e => setBaris(b => ({ ...b, sel: b.sel.map((x, j) => j === i ? e.target.value : x) }))} style={{ width: '100%' }} autoFocus={i === 0} /></label>)}
      <div className="hint">Baris tambahan diketik manual — tidak ikut berubah otomatis dari CRM. Tampil di slide, presentasi &amp; PDF.</div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10 }}>
        <button className="sort-btn" onClick={() => setBaris(null)}>Kembali</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} disabled={!baris.sel.some(x => String(x).trim())} onClick={simpanBaris}>Simpan baris</button></div>
    </div></div>);
  }
  // Kolom tambahan: sel/judul yang dibuat manual
  const kb = el.getAttribute?.('data-kolbaru');
  const alamatTbl = tabel && pilih.root.contains(tabel) ? alamat(pilih.root, tabel) : null;
  const kunciKolBaru = alamatTbl ? `${kunciDari(alamatTbl)}#kolbaru` : null;
  const daftarKol = kunciKolBaru ? bacaJson(teks?.[kunciKolBaru]) : [];
  if (kolBaru != null) return (<div className="pz-modal" onClick={tutup}><div className="card" onClick={e => e.stopPropagation()}>
    <h3 style={{ marginTop: 0 }}>Tambah kolom</h3>
    <label><span className="hint">Judul kolom</span><input autoFocus value={kolBaru} onChange={e => setKolBaru(e.target.value)} style={{ width: '100%' }} placeholder="mis. Catatan" /></label>
    <div className="hint" style={{ marginTop: 6 }}>Kolom ditambahkan di ujung kanan tabel. Setelah itu klik sel kosongnya untuk mengisi per baris.</div>
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10 }}>
      <button className="sort-btn" onClick={() => setKolBaru(null)}>Kembali</button>
      <button className="btn btn-primary" style={{ width: 'auto' }} disabled={!kolBaru.trim()} onClick={() => simpan(kunciKolBaru, JSON.stringify([...daftarKol, { judul: kolBaru.trim(), isi: {} }]))}>Tambah kolom</button></div>
  </div></div>);
  if (kb) {
    const j = Number(kb.split('|')[1]), kol = daftarKol[j] || { judul: '', isi: {} }, judulSel = el.tagName === 'TH';
    const rk = judulSel ? null : kunciBaris(pilih.root, el.parentElement);
    const simpanSel = () => { const d = daftarKol.map((x, i) => i !== j ? x : judulSel ? { ...x, judul: isi.trim() || x.judul } : { ...x, isi: { ...(x.isi || {}), [rk]: isi.trim() } }); simpan(kunciKolBaru, JSON.stringify(d)); };
    return (<div className="pz-modal" onClick={tutup}><div className="card" onClick={e => e.stopPropagation()}>
      <h3 style={{ marginTop: 0 }}>{judulSel ? 'Judul kolom tambahan' : `Isi kolom "${kol.judul}"`}</h3>
      <textarea autoFocus rows={3} value={isi} onChange={e => setIsi(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
        <button className="sort-btn" style={{ color: 'var(--red, #A9472F)', marginRight: 'auto' }} onClick={() => { const d = daftarKol.filter((_, i) => i !== j); simpan(kunciKolBaru, d.length ? JSON.stringify(d) : null); }}>🗑 Hapus kolom "{kol.judul}"</button>
        <button className="sort-btn" onClick={tutup}>Batal</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} onClick={simpanSel}>Simpan</button></div>
    </div></div>);
  }
  if (!kunci && !tambahan) return null;
  return (<div className="pz-modal" onClick={tutup}><div className="card" onClick={e => e.stopPropagation()}>
    <h3 style={{ marginTop: 0 }}>{kolDihapus ? 'Kolom ini sedang dihapus' : dihapus ? `Ini sedang dihapus (${namaBagian(el)})` : `Ubah ${namaBagian(el)}`}</h3>
    {tambahan ? <p className="hint" style={{ margin: '4px 0 8px' }}>{selAsli(el).map(c => c.textContent).filter(Boolean).join(' · ')}</p>
      : teksOk && !kolDihapus ? <textarea autoFocus rows={4} value={isi} onChange={e => setIsi(e.target.value)} />
      : !kolDihapus && <p className="hint" style={{ margin: '4px 0 8px' }}>Bagian ini berisi beberapa isi (tabel, grafik, kartu…) — bisa dihapus utuh. Untuk mengganti tulisannya, klik langsung tulisan/angka yang ingin diubah.</p>}
    <div className="hint">{kolDihapus ? 'Kolom ini tidak tampil di slide, presentasi & PDF.' : dihapus ? 'Tidak tampil di slide, presentasi & PDF. Kembalikan untuk menampilkan lagi.'
      : tag === 'TR' || tambahan ? 'Baris tabel: hapus, atau tambah baris baru di bawahnya (isi diketik manual).'
      : sel ? 'Sel tabel: ubah isinya, hapus / tambah kolom, atau ⬆ Bagian lebih besar untuk memilih satu baris utuh (hapus / tambah baris).'
      : 'Ketik ulang isinya (Enter = baris baru). Dikosongkan lalu Simpan = tulisan dihapus. Klik "Bagian lebih besar" untuk memilih kartu, baris, tabel, atau grafik utuh. Hapus = tidak tampil di slide, presentasi & PDF (bisa dikembalikan di mode edit). Angka yang Anda ketik tidak lagi ikut berubah otomatis.'}</div>
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
      {bisaNaik && !kolDihapus && <button className="sort-btn" style={{ marginRight: 'auto' }} onClick={() => setEl(el.parentElement)}>⬆ Bagian lebih besar</button>}
      {kolDihapus && <button className="sort-btn" onClick={() => simpan(kunciKol, null)}>↺ Tampilkan kolom lagi</button>}
      {tambahan && <>
        <button className="sort-btn" style={{ color: 'var(--red, #A9472F)' }} onClick={hapusTambahan}>🗑 Hapus baris ini</button>
        <button className="sort-btn" onClick={() => setBaris({ idx: Number(idxTambah), sel: selAsli(el).map(c => c.textContent || '') })}>✎ Ubah isi baris</button></>}
      {tag === 'TR' && !tambahan && !dihapus && kunciTambah && <button className="sort-btn" onClick={() => setBaris({ idx: null, sel: Array(jmlSel).fill('') })}>➕ Tambah baris di bawah</button>}
      {kunciKol && !kolDihapus && !dihapus && <button className="sort-btn" style={{ color: 'var(--red, #A9472F)' }} onClick={() => simpan(kunciKol, HAPUS)}>🗑 Hapus kolom ini</button>}
      {kunciKolBaru && !dihapus && !kolDihapus && ['TD', 'TH', 'TR', 'TABLE'].includes(tag) && <button className="sort-btn" onClick={() => setKolBaru('')}>➕ Tambah kolom</button>}
      {!tambahan && !dihapus && !kolDihapus && kunci && <button className="sort-btn" style={{ color: 'var(--red, #A9472F)' }} onClick={() => simpan(kunci, HAPUS)}>🗑 Hapus {namaBagian(el)}</button>}
      {!tambahan && diubah && !kolDihapus && <button className="sort-btn" onClick={() => simpan(kunci, null)}>↺ {dihapus ? 'Tampilkan lagi' : 'Kembalikan otomatis'}</button>}
      <button className="sort-btn" onClick={tutup}>Batal</button>
      {teksOk && !dihapus && !kolDihapus && kunci && <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => simpan(kunci, isi.trim() ? isi : HAPUS)}>Simpan</button>}
    </div></div></div>);
}

// Gaya bersama untuk mode edit bebas
export const CSS_UBAH = `.rk-edit *{cursor:pointer}
.rk-pilih{outline:4px solid #A9472F!important;outline-offset:3px}
[data-hapus]{display:none!important}
.rk-edit [data-hapus],.pz-edit-on [data-hapus]{display:revert!important;opacity:.3;text-decoration:line-through;outline:3px dashed #A9472F!important}
.rk-edit svg [data-hapus],.pz-edit-on svg [data-hapus]{display:inline!important}
.rk-edit [data-tambahan],.pz-edit-on [data-tambahan],.rk-edit [data-kolbaru],.pz-edit-on [data-kolbaru]{outline:3px solid #2F5D8A!important;outline-offset:-3px}`;
