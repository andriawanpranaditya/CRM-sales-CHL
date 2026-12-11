// ===== Judul & insight slide di versi Word =====
// Halaman report (components/ReportSlide) membaca judul (h2) & kotak insight tiap slide SETELAH editan "✎ Edit kalimat" diterapkan,
// lalu mengirimnya ke pembuat dokumen sebagai opsi `pesan` = { <id slide>: { judul, insight } } (urut sesuai slide).
// Dokumen menaruhnya di bawah judul bagian yang sesuai lewat di('id', …); sisanya di bagian "Poin presentasi lainnya".
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function pembuatPesan(pesan = {}) {
  const semua = Object.entries(pesan || {}).filter(([, v]) => v && (v.judul || v.insight)), terpakai = new Set();
  const kotak = arr => arr.length ? `<div class="box">${arr.map(([, v]) => `${v.judul ? `<p style="margin:2px 0"><b>${esc(v.judul)}</b></p>` : ''}${v.insight ? `<p style="margin:2px 0 6px;white-space:pre-wrap">${esc(v.insight)}</p>` : ''}`).join('')}</div>` : '';
  // id persis, atau id berawalan "<id>-" (mis. 'target' → target-lead, target-bulan)
  const di = (...ids) => { const x = semua.filter(([id]) => !terpakai.has(id) && ids.some(a => id === a || id.startsWith(a + '-'))); x.forEach(([id]) => terpakai.add(id)); return kotak(x); };
  const sisa = judulBagian => { const x = semua.filter(([id]) => !terpakai.has(id)); x.forEach(([id]) => terpakai.add(id)); return x.length ? `<h2>${typeof judulBagian === 'function' ? judulBagian() : judulBagian}</h2>${kotak(x)}` : ''; };
  return { di, sisa };
}

// Dipanggil di browser: baca judul & insight dari HTML slide yang sudah diberi editan (terapkanUbah dari components/UbahBebas)
export function bacaPesanSlide(slides = [], teks = {}, terapkanUbah) {
  const out = {};
  const baca = el => { if (!el || el.closest('[data-hapus]')) return '';
    const c = el.cloneNode(true); c.querySelectorAll('[data-hapus]').forEach(x => x.remove()); c.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    c.querySelectorAll('p,li,div').forEach(x => x.append(' '));
    return c.textContent.replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').trim(); };
  for (const s of slides) {
    if (!s || s.bagian || /^(cover|penutup)$/.test(s.id) || /^prospek-\d/.test(s.id)) continue;
    const el = document.createElement('div'); el.innerHTML = s.html || '';
    try { terapkanUbah?.(el, s.id, teks || {}); } catch {}
    const h2 = el.querySelector('h2'), judul = baca(h2), insight = [...el.querySelectorAll('.rk-insight')].map(baca).filter(Boolean).join('\n');
    // judul label umum tanpa angka & tanpa insight (mis. "Fokus & rencana berikutnya") tidak perlu diulang di Word, kecuali sudah diedit
    const diedit = !!(h2?.hasAttribute('data-ubah') || el.querySelector('.rk-insight [data-ubah], .rk-insight[data-ubah]'));
    if (insight || diedit || /\d/.test(judul)) out[s.id] = { judul, insight };
  }
  return out;
}
