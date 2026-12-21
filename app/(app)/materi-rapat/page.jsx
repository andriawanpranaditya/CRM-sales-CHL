'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PanelUbah, terapkanUbah, pilihElemen, CSS_UBAH, HAPUS } from '@/components/UbahBebas';
import { pasSlideNanti } from '@/components/pasSlide';
import Toast, { toast } from '@/components/Toast';
import { api } from '@/components/util';
import { MATERI, bolehMateri } from '@/lib/materi-rapat';
import { KELAS_TEMA_BIO, CSS_TEMA_BIO, htmlTemaBio } from '@/lib/tema-bio';

// ===== Presentasi Rakor (menu Laporan) — sistemnya sama dengan Presentasi Project =====
// Angka di slide dihitung otomatis dari data CRM setiap kali dibuka · ✎ Edit kalimat (klik teks bergaris putus-putus) · sembunyikan slide ·
// ▶ Mulai presentasi (layar penuh), panah ← → / klik untuk pindah, F layar penuh · ⬇ Unduh PDF (slide yang tampil saja). Ukuran slide 1920×1080.
const W = 1920, H = 1080;
const FONT = `@font-face{font-family:'Inter';src:url(/rakor/fonts/inter.woff2) format('woff2');font-weight:100 900;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-500.woff2) format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-600.woff2) format('woff2');font-weight:600;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-700.woff2) format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:'Cormorant Garamond';src:url(/rakor/fonts/cg-600i.woff2) format('woff2');font-weight:600;font-style:italic;font-display:swap}
.rk-catatan{white-space:pre-wrap;line-height:1.55;font-size:14px}
.rk-edit [data-k]{outline:2px dashed rgba(201,162,74,.9);outline-offset:4px;cursor:pointer}
.rk-edit [data-k]:hover{outline-color:#C9A24A;background:rgba(201,162,74,.08)}
.rk-edit [data-ubah]{outline:3px solid #C9A24A}
.rk [data-hapus]{display:none!important}
.rk-edit [data-hapus]{display:revert!important;opacity:.35;text-decoration:line-through;outline:3px dashed #A9472F!important}
.rk-cetak{position:fixed;left:-30000px;top:0;width:${W}px;z-index:-1;pointer-events:none}`;
const hariIni = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

// Isi slide dipasang lewat ref supaya editan "bagian mana pun" (alamat posisi) bisa diterapkan setiap kali slide dirender
// tema 'bio' = gaya Bio Premier (lib/tema-bio): hanya tampilan & foto latar yang berganti, isi dan editan tetap sama
function Slide({ s, diam, edit, teks, tema }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.innerHTML = tema === 'bio' ? htmlTemaBio(s.id, s.html) : s.html; terapkanUbah(el, s.id, teks); pasSlideNanti(el); }, [s.html, s.id, teks, tema]);
  return <div ref={ref} className={'rk' + (tema === 'bio' ? ' ' + KELAS_TEMA_BIO : '') + (diam ? ' rk-diam' : '') + (edit ? ' rk-edit' : '')} style={{ width: W, height: H }} />;
}
// Gaya slide per materi, tersimpan di perangkat ini (bawaan: Bio Premier)
const kunciTema = f => 'rakor_tema_' + f;
function bacaTema(f) { try { return localStorage.getItem(kunciTema(f)) || 'bio'; } catch { return 'bio'; } }

export default function PresentasiRakorPage() {
  const [me, setMe] = useState(null);
  const [f, setF] = useState(MATERI[0]?.id || '');
  const [data, setData] = useState(null);
  const [ke, setKe] = useState(0);
  const [sembunyi, setSembunyi] = useState([]);
  const [tampil, setTampil] = useState(false);
  const [skala, setSkala] = useState(0.5);
  const [cetak, setCetak] = useState(false);
  const [pdfJalan, setPdfJalan] = useState('');
  const [edit, setEdit] = useState(false);     // mode edit kalimat
  const [sunting, setSunting] = useState(null); // { k, isi, diubah, catatan } — catatan pembicara
  const [pilih, setPilih] = useState(null);     // bagian slide yang diklik di mode edit { el, root, slideId }
  const [muat, setMuat] = useState(0);         // pemicu muat ulang (setelah edit / perbarui angka)
  const [tema, setTema] = useState('bio');
  useEffect(() => { setTema(bacaTema(f)); }, [f]);
  const gantiTema = v => { setTema(v); try { localStorage.setItem(kunciTema(f), v); } catch {} };
  // 🎯 Target penjualan tahun depan (unit Booking bersih) per project — kosongkan untuk kembali ke usulan otomatis
  async function aturTarget() {
    const T = data?.target; if (!T) return;
    const daftar = [['BIO DISTRICT', 'Bio District', T.bio], ['PERMAI INDAH', 'Permai Indah', T.pm]];
    try {
      let ubah = 0;
      for (const [p, nama, kini] of daftar) {
        const v = window.prompt(`Target penjualan ${T.tahun} — ${nama} (unit Booking bersih setahun).\nKosongkan untuk kembali ke usulan otomatis.`, String(kini));
        if (v == null) continue;
        await api('/api/materi-rapat', { method: 'POST', body: JSON.stringify({ aksi: 'target', f, tahun: T.tahun, project: p, unit: v.trim() }) }); ubah++;
      }
      if (ubah) { toast('Target tersimpan — menghitung ulang…'); setMuat(x => x + 1); }
    } catch (e) { toast(e.message); }
  }
  // 📊 Mix kanal: target lead per bulan & biaya per lead rencana tiap kanal marketing (per project) — budget Rakor & Report Marketing ikut dari sini
  const [mixBuka, setMixBuka] = useState(null); // { project, baris: [{ kanal, lead0, rv, cpl0, oto, lead, cpl }] }
  function bukaMix(project) {
    const M = data?.target?.mix?.[project]; if (!M) { toast('Data kanal belum tersedia'); return; }
    setMixBuka({ project, info: M, baris: M.kanal.map(k => ({ ...k, lead: k.lead != null ? String(Math.round(k.lead * 10) / 10) : (M.aktif ? '' : String(Math.round(k.oto))), cpl: k.cpl != null ? String(Math.round(k.cpl)) : '' })) });
  }
  async function simpanMix(kosong) {
    const M = mixBuka; if (!M) return;
    const mix = kosong ? null : Object.fromEntries(M.baris.filter(b => Number(b.lead) > 0 || b.cpl !== '').map(b => [b.kanal, { lead: Number(b.lead) || 0, cpl: b.cpl === '' ? null : Number(b.cpl) }]));
    try { await api('/api/materi-rapat', { method: 'POST', body: JSON.stringify({ aksi: 'mix', f, tahun: data.target.tahun, project: M.project, mix }) });
      setMixBuka(null); toast(kosong ? 'Kembali ke pola kanal otomatis — menghitung ulang…' : 'Mix kanal tersimpan — menghitung ulang…'); setMuat(x => x + 1);
    } catch (e) { toast(e.message); }
  }
  const panggung = useRef(null);
  const materi = MATERI.find(x => x.id === f) || MATERI[0];

  useEffect(() => { api('/api/auth/me').then(setMe).catch(e => toast(e.message)); }, []);
  useEffect(() => {
    if (!me || !bolehMateri(me) || !f) return;
    if (!muat) setData(null);
    api('/api/materi-rapat?f=' + encodeURIComponent(f)).then(x => { setData(x); setSembunyi(x.sembunyi || []); setKe(k => Math.min(k, (x.slides || []).length - 1)); }).catch(e => toast(e.message));
  }, [me, f, muat]);
  const slides = data?.slides || [];

  // skala slide mengikuti lebar area (dan tinggi layar saat presentasi)
  useEffect(() => {
    const el = panggung.current; if (!el) return;
    const ro = new ResizeObserver(() => setSkala(Math.min(el.clientWidth / W, (document.fullscreenElement ? window.innerHeight : 9e9) / H)));
    ro.observe(el); return () => ro.disconnect();
  }, [data]);

  const tersembunyi = i => sembunyi.includes(slides[i]?.id);
  const geser = (i, arah) => { let j = i + arah; if (tampil) while (j >= 0 && j < slides.length && tersembunyi(j)) j += arah; return j < 0 || j >= slides.length ? i : j; };
  const terlihat = slides.filter((_, i) => !tersembunyi(i));
  useEffect(() => { const fn = () => setTampil(!!document.fullscreenElement); document.addEventListener('fullscreenchange', fn); return () => document.removeEventListener('fullscreenchange', fn); }, []);
  useEffect(() => { if (tampil && tersembunyi(ke)) setKe(k => { const j = geser(k, 1); return j !== k ? j : geser(k, -1); }); }, [tampil]); // eslint-disable-line
  useEffect(() => {
    const k = e => { if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); setKe(i => geser(i, 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setKe(i => geser(i, -1)); }
      if (e.key === 'f' || e.key === 'F') layarPenuh(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [slides.length, tampil, sembunyi]); // eslint-disable-line
  function layarPenuh() { const el = panggung.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); }

  async function simpanTeks(k, isi) {
    try { await api('/api/materi-rapat', { method: 'POST', body: JSON.stringify({ aksi: 'teks', f, k, teks: isi }) }); setSunting(null); setPilih(null); setMuat(x => x + 1); toast(isi == null ? 'Dikembalikan ke otomatis' : isi === HAPUS ? 'Dihapus dari slide' : 'Tersimpan'); }
    catch (e) { toast(e.message); }
  }
  function klikSlide(e) {
    if (edit && !document.fullscreenElement) {
      const root = e.currentTarget.querySelector('.rk'), el = pilihElemen(e.target, root);
      if (el) { e.preventDefault(); setPilih({ el, root, slideId: slides[ke]?.id }); } return;
    }
    if (document.fullscreenElement && !e.target.closest('a')) setKe(i => geser(i, 1));
  }
  async function ubahSembunyi(id, jadi) {
    setSembunyi(s => jadi ? [...s, id] : s.filter(x => x !== id));
    try { const x = await api('/api/materi-rapat', { method: 'POST', body: JSON.stringify({ aksi: 'sembunyi', f, id, sembunyi: jadi }) }); setSembunyi(x.sembunyi || []); }
    catch (e) { toast(e.message); }
  }

  // PDF dibuat dari gambar setiap slide yang tampil (sama dengan Presentasi Project)
  async function unduhPdf() {
    if (pdfJalan) return;
    const editSebelum = edit; setEdit(false); setPdfJalan('Menyiapkan slide…'); setCetak(true);
    try {
      await new Promise(r => setTimeout(r, 800));
      if (document.fonts?.ready) await document.fonts.ready;
      const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      const hal = [...document.querySelectorAll('.rk-cetak .rk')];
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], hotfixes: ['px_scaling'], compress: true });
      for (let i = 0; i < hal.length; i++) {
        setPdfJalan(`Membuat PDF ${i + 1}/${hal.length}…`);
        const gbr = await toJpeg(hal[i], { quality: 0.9, pixelRatio: 1, width: W, height: H, backgroundColor: '#FAF7F0', cacheBust: false });
        if (i) pdf.addPage([W, H], 'landscape');
        pdf.addImage(gbr, 'JPEG', 0, 0, W, H, undefined, 'FAST');
      }
      pdf.save(`Presentasi-Rakor-${f}-${hariIni()}.pdf`);
      toast(`PDF ${hal.length} slide tersimpan`);
    } catch (e) { toast('Gagal membuat PDF: ' + (e?.message || e)); }
    finally { setCetak(false); setPdfJalan(''); setEdit(editSebelum); }
  }

  if (!me) return <div className="loading">Memuat…</div>;
  if (!bolehMateri(me)) return <div className="card"><h2>Presentasi Rakor</h2><p className="hint">Menu ini khusus akun Head of Sales &amp; Marketing.</p></div>;
  const s = slides[ke];
  return (<>
    <Toast />
    <style>{FONT + (data?.css || '') + CSS_TEMA_BIO + CSS_UBAH}</style>
    <div className="page-head pz-head"><div><h1>Presentasi Rakor</h1>
      <div className="sub">{data?.per ? `Angka otomatis dari data CRM per ${data.per}` : 'Angka otomatis dari data CRM'} · panah ← → untuk pindah, F untuk layar penuh</div></div>
      <div className="pz-aksi">
        {MATERI.length > 1 && <select value={f} onChange={e => setF(e.target.value)}>{MATERI.map(m => <option key={m.id} value={m.id}>{m.judul}</option>)}</select>}
        <select value={tema} onChange={e => gantiTema(e.target.value)} title="Gaya tampilan slide (isi tetap sama)">
          <option value="bio">🎨 Gaya: Bio Premier</option><option value="standar">🎨 Gaya: Standar</option></select>
        <button className="sort-btn" disabled={!data} onClick={() => setMuat(x => x + 1)}>↻ Perbarui angka</button>
        <button className="sort-btn" disabled={!data?.target} onClick={aturTarget} title="Target penjualan tahun depan per project — dasar hitung target lead Rakor & target bulanan Report Marketing">🎯 Target {data?.target ? `${data.target.tahun}: Bio ${data.target.bio} · Permai ${data.target.pm}` : ''}</button>
        <button className="sort-btn" disabled={!data?.target?.mix} onClick={() => bukaMix('BIO DISTRICT')} title="Target lead per kanal marketing & biaya per lead — budget per kanal di Rakor dan Report Marketing dihitung dari sini">📊 Mix kanal</button>
        <button className={'sort-btn' + (edit ? ' on' : '')} disabled={!slides.length} onClick={() => setEdit(x => !x)} style={edit ? { background: '#C99C4F', color: '#10251E', borderColor: '#C99C4F', fontWeight: 700 } : undefined}>{edit ? '✓ Selesai edit' : '✎ Edit kalimat'}</button>
        {materi?.demo && <a className="sort-btn" href={materi.demo.href} target="_blank" rel="noopener">🏡 {materi.demo.label}</a>}
        <button className="sort-btn" disabled={!terlihat.length || !!pdfJalan} onClick={unduhPdf}>{pdfJalan ? '⏳ ' + pdfJalan : '⬇ Unduh PDF'}</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} disabled={!terlihat.length} onClick={layarPenuh}>▶ Mulai presentasi</button>
      </div></div>
    {edit && <div className="pz-edbar">✎ Mode edit — klik bagian mana pun di slide (kalimat, angka, tabel, kartu, grafik) untuk mengubah atau menghapusnya — pakai ⬆ Bagian lebih besar untuk memilih kartu/tabel/grafik utuh. Yang dihapus tampil pudar dicoret, klik untuk menampilkan lagi. Yang tidak diubah tetap otomatis dari CRM; yang sudah diubah bergaris emas.</div>}
    {!data ? <div className="loading">Menyusun slide dari data CRM…</div> : <div className="pz-wrap">
      <div className="card pz-daftar">{slides.map((x, i) => { const h = tersembunyi(i); return (<div key={x.id} className={'pz-baris' + (h ? ' hidden' : '')}>
        <button className={'pz-item' + (i === ke ? ' on' : '') + (x.bagian ? ' bagian' : '')} onClick={() => setKe(i)}><b>{String(i + 1).padStart(2, '0')}</b><span>{x.judul}</span></button>
        <button className="pz-mata" title={h ? 'Tampilkan lagi saat presentasi' : 'Sembunyikan saat presentasi & PDF'} onClick={() => ubahSembunyi(x.id, !h)}>{h ? '🚫' : '👁'}</button></div>); })}</div>
      <div style={{ minWidth: 0 }}>
        <div ref={panggung} className="pz-panggung" onClick={klikSlide}>
          <div className="pz-skala" style={{ transform: `scale(${skala})`, width: W, height: H }}>{s && <Slide key={s.id} s={s} diam={edit} edit={edit && !tampil} teks={data?.teks} tema={tema} />}</div>
          {!tampil && tersembunyi(ke) && <div className="pz-tanda">🚫 Disembunyikan — tidak tampil saat presentasi &amp; PDF</div>}
        </div>
        <div className="pz-nav"><button className="sort-btn" onClick={() => setKe(i => Math.max(0, i - 1))}>◀ Sebelumnya</button><b>{ke + 1} / {slides.length}</b>{sembunyi.length ? <span className="hint">{slides.length - terlihat.length} disembunyikan · {terlihat.length} tampil saat presentasi</span> : null}<button className="sort-btn" onClick={() => setKe(i => Math.min(slides.length - 1, i + 1))}>Berikutnya ▶</button></div>
        {s ? <div className="card" style={{ marginTop: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span className="hint" style={{ fontWeight: 700 }}>Catatan pembicara{s.catatanUbah ? ' · diubah' : ''}</span>
          {edit && <button className="sort-btn" onClick={() => setSunting({ k: s.id + '.catatan', isi: s.catatan || '', diubah: !!s.catatanUbah, catatan: true })}>✎ Ubah catatan</button>}</div>
          <div className="rk-catatan">{s.catatan || '—'}</div></div> : null}
      </div></div>}
    {cetak && <div className="rk-cetak">{terlihat.map(x => <Slide key={x.id} s={x} diam teks={data?.teks} tema={tema} />)}</div>}
    {pilih && <PanelUbah key={pilih.el ? 'p' : ''} pilih={pilih} teks={data?.teks} simpan={simpanTeks} tutup={() => setPilih(null)} />}
    {mixBuka && (() => { const M = mixBuka, I = M.info, rp = n => 'Rp' + (n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : Math.round(n / 1e3).toLocaleString('id-ID') + ' rb');
      const tot = M.baris.reduce((a, b) => { const l = Number(b.lead) || 0, c = b.cpl !== '' ? Number(b.cpl) || 0 : b.cpl0 || 0; return { lead: a.lead + l, biaya: a.biaya + l * c, vis: a.vis + l * (b.rv || 0) }; }, { lead: 0, biaya: 0, vis: 0 });
      const ubahB = (i, k, v) => setMixBuka(x => ({ ...x, baris: x.baris.map((b, j) => j === i ? { ...b, [k]: v.replace(/[^\d.,]/g, '').replace(',', '.') } : b) }));
      const nm = { 'BIO DISTRICT': 'Bio District', 'PERMAI INDAH': 'Permai Indah' };
      return <div className="pz-modal" onClick={() => setMixBuka(null)}><div className="card" style={{ width: 'min(860px,100%)', maxHeight: '90vh', overflow: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}><h3 style={{ margin: 0, marginRight: 'auto' }}>📊 Mix kanal {data.target.tahun}</h3>
          {Object.keys(nm).map(p => <button key={p} className={'sort-btn' + (M.project === p ? ' on' : '')} onClick={() => bukaMix(p)}>{nm[p]}</button>)}</div>
        <div className="hint" style={{ marginBottom: 8 }}>Isi target lead per bulan tiap kanal. Biaya per lead kosong = pakai biaya per lead 2026. Visitor dihitung dari tingkat kunjungan kanal 2026. {I.aktif ? 'Mix ini sedang dipakai.' : 'Belum diatur — angka awal = pola kanal otomatis.'}</div>
        <table className="table" style={{ width: '100%', fontSize: 14 }}><thead><tr><th>Kanal</th><th className="num">Lead 2026</th><th className="num">Datang</th><th className="num">Biaya/lead 2026</th><th className="num">Otomatis/bln</th><th className="num">Lead/bln</th><th className="num">Biaya/lead rencana</th><th className="num">Budget/bln</th></tr></thead>
          <tbody>{M.baris.map((b, i) => { const l = Number(b.lead) || 0, c = b.cpl !== '' ? Number(b.cpl) || 0 : b.cpl0 || 0;
            return <tr key={b.kanal}><td>{b.kanal}</td><td className="num">{b.lead0 || '—'}</td><td className="num">{b.rv != null ? Math.round(b.rv * 100) + '%' : '—'}</td><td className="num">{b.cpl0 ? rp(b.cpl0) : '—'}</td><td className="num">{b.oto ? Math.round(b.oto) : '—'}</td>
              <td className="num"><input value={b.lead} onChange={e => ubahB(i, 'lead', e.target.value)} inputMode="decimal" style={{ width: 64, textAlign: 'right' }} /></td>
              <td className="num"><input value={b.cpl} onChange={e => ubahB(i, 'cpl', e.target.value)} placeholder={b.cpl0 ? String(Math.round(b.cpl0)) : '0'} inputMode="numeric" style={{ width: 96, textAlign: 'right' }} /></td>
              <td className="num">{l && c ? rp(l * c) : '—'}</td></tr>; })}</tbody>
          <tfoot><tr><td><b>Total</b></td><td /><td /><td /><td className="num">{Math.round(I.oto.lead)}</td><td className="num"><b>{Math.round(tot.lead)}</b></td><td /><td className="num"><b>{rp(tot.biaya)}</b></td></tr></tfoot></table>
        <div className="hint" style={{ marginTop: 8 }}>Kebutuhan lead marketing ±<b>{Math.round(I.butuh)}</b>/bln {tot.lead < I.butuh * 0.95 ? <span style={{ color: '#A9472F' }}>· masih kurang {Math.round(I.butuh - tot.lead)}</span> : <span style={{ color: '#1E6B47' }}>· terpenuhi</span>} · perkiraan visitor {tot.vis.toLocaleString('id-ID', { maximumFractionDigits: 1 })}/bln · pola otomatis {rp(I.oto.biaya)}/bln{I.oto.biaya ? ` · ${tot.biaya <= I.oto.biaya ? 'hemat' : 'lebih mahal'} ${Math.abs(Math.round((1 - tot.biaya / I.oto.biaya) * 100))}%` : ''}</div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12, flexWrap: 'wrap' }}>
          {I.aktif && <button className="sort-btn" style={{ marginRight: 'auto' }} onClick={() => simpanMix(true)}>↺ Kembali ke pola otomatis</button>}
          <button className="sort-btn" onClick={() => setMixBuka(null)}>Batal</button>
          <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => simpanMix(false)}>Simpan {nm[M.project]}</button></div></div></div>; })()}
    {sunting && <div className="pz-modal" onClick={() => setSunting(null)}><div className="card" onClick={e => e.stopPropagation()}>
      <h3 style={{ marginTop: 0 }}>{sunting.catatan ? 'Ubah catatan pembicara' : sunting.dihapus ? 'Kalimat ini sedang dihapus' : 'Ubah kalimat'}</h3>
      <textarea autoFocus rows={sunting.catatan ? 8 : 5} value={sunting.isi} onChange={e => setSunting(x => ({ ...x, isi: e.target.value }))} />
      <div className="hint">{sunting.dihapus ? 'Tidak tampil di slide, presentasi & PDF. Simpan untuk menampilkan lagi dengan teks di atas, atau kembalikan ke teks otomatis.' : sunting.catatan ? 'Catatan hanya tampil di layar Anda, tidak ikut di slide & PDF.' : 'Teks ini menggantikan kalimat otomatis di slide. Angka di dalam kalimat yang Anda ketik tidak lagi ikut berubah otomatis. Hapus = kalimat tidak tampil di slide (bisa dikembalikan di mode edit).'}</div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 10, flexWrap: 'wrap' }}>
        {!sunting.dihapus && <button className="sort-btn" style={{ color: 'var(--red, #A9472F)', marginRight: 'auto' }} onClick={() => simpanTeks(sunting.k, HAPUS)}>🗑 Hapus {sunting.catatan ? 'catatan' : 'kalimat'}</button>}
        {sunting.diubah && <button className="sort-btn" onClick={() => simpanTeks(sunting.k, null)}>↺ {sunting.dihapus ? 'Tampilkan lagi (teks otomatis)' : 'Kembalikan teks otomatis'}</button>}
        <button className="sort-btn" onClick={() => setSunting(null)}>Batal</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => simpanTeks(sunting.k, sunting.isi.trim() || null)}>Simpan</button></div></div></div>}
  </>);
}
