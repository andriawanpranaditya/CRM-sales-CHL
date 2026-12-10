'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PanelUbah, terapkanUbah, pilihElemen, alamatLamaKeBaru, CSS_UBAH, HAPUS } from '@/components/UbahBebas';
import Toast, { toast } from '@/components/Toast';
import { api, catatUnduh } from '@/components/util';
import { bolehPresentasi } from '@/lib/presentasi';
import { labelPeriode } from '@/lib/periode-laporan';

// ===== Report Sales & Report Marketing — halaman slide bersama (sistem sama dengan Presentasi Project & Presentasi Rakor) =====
// Pilihan periode (preset atau rentang tanggal bebas) + pilihan project (Bio District & Permai Indah tidak digabung).
// ✎ Edit kalimat (klik teks bergaris putus-putus) & catatan pembicara · 👁 sembunyikan slide · ▶ Mulai presentasi (layar penuh), ← → / klik, F ·
// ⬇ Unduh PDF (slide yang tampil saja) · ⬇ Word = versi dokumen. Ukuran slide 1920×1080. Khusus akun Head of Sales & Marketing.
const hariIni = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const akhirBulan = b => { const [y, m] = b.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const bulanMundur = (b, n) => { let [y, m] = b.split('-').map(Number); m -= n; while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const namaBulan = b => `${BLN[Number(b.slice(5, 7)) - 1]} ${b.slice(0, 4)}`;

// Preset periode → { dari, sampai } (sampai tidak melewati hari ini)
export function presetPeriode(kode) {
  const kini = hariIni(), b = kini.slice(0, 7);
  const senin = geser(kini, -((new Date(kini + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const batas = t => t > kini ? kini : t;
  if (kode === 'bulan-ini') return { dari: b + '-01', sampai: kini };
  if (kode === 'bulan-lalu') { const l = bulanMundur(b, 1); return { dari: l + '-01', sampai: akhirBulan(l) }; }
  if (kode === 'minggu-ini') return { dari: senin, sampai: kini };
  if (kode === 'minggu-lalu') return { dari: geser(senin, -7), sampai: geser(senin, -1) };
  if (kode === '30-hari') return { dari: geser(kini, -29), sampai: kini };
  if (kode === 'kuartal') { const m = Number(b.slice(5, 7)), q = Math.floor((m - 1) / 3) * 3 + 1; return { dari: `${b.slice(0, 4)}-${String(q).padStart(2, '0')}-01`, sampai: kini }; }
  if (kode === 'tahun-ini') return { dari: b.slice(0, 4) + '-01-01', sampai: kini };
  if (/^bln:\d{4}-\d{2}$/.test(kode)) { const x = kode.slice(4); return { dari: x + '-01', sampai: batas(akhirBulan(x)) }; }
  return null;
}
const PRESET = [['bulan-ini', 'Bulan ini'], ['bulan-lalu', 'Bulan lalu'], ['minggu-ini', 'Minggu ini (Sen–hari ini)'], ['minggu-lalu', 'Minggu lalu (Sen–Min)'],
  ['30-hari', '30 hari terakhir'], ['kuartal', 'Kuartal ini'], ['tahun-ini', 'Tahun ini']];
const presetAwal = () => Number(hariIni().slice(8, 10)) <= 5 ? 'bulan-lalu' : 'bulan-ini'; // tgl 1–5 → bulan lalu (tutup buku)
// Cari preset yang cocok dengan rentang tanggal (agar pilihan ikut berubah saat tanggal diketik)
function cocokPreset(dari, sampai) {
  for (const [k] of PRESET) { const p = presetPeriode(k); if (p.dari === dari && p.sampai === sampai) return k; }
  if (dari.endsWith('-01') && dari.slice(0, 7) === sampai.slice(0, 7)) { const p = presetPeriode('bln:' + dari.slice(0, 7)); if (p.sampai === sampai) return 'bln:' + dari.slice(0, 7); }
  return 'rentang';
}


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

// Isi slide dipasang lewat ref supaya editan "bagian mana pun" (alamat posisi) bisa diterapkan setiap kali slide dirender
function Slide({ s, diam, edit, teks, migrasi }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.innerHTML = s.html;
    const lama = migrasi ? alamatLamaKeBaru(el, s.id, teks) : []; // editan lama (alamat urutan baris prospek) → alamat kode lead
    terapkanUbah(el, s.id, teks); if (lama.length) migrasi(lama); }, [s.html, s.id, teks]); // eslint-disable-line
  return <div ref={ref} className={'rk' + (diam ? ' rk-diam' : '') + (edit ? ' rk-edit' : '')} style={{ width: W, height: H }} />;
}

// jenis: 'sales' | 'marketing' · apiUrl · judul · dokumen(data, {logoTag, me}) → HTML Word · adaTarget (tombol 🎯 Target)
export default function ReportSlide({ jenis, apiUrl, judul, dokumen, adaTarget = false }) {
  const [me, setMe] = useState(null);
  const [preset, setPreset] = useState(presetAwal);
  const [per, setPer] = useState(() => presetPeriode(presetAwal()));
  const [proj, setProj] = useState('');
  const dari = per.dari, sampai = per.sampai;
  const [data, setData] = useState(null);
  const segarRef = useRef(false); // ↻ Perbarui angka: hitung ulang juga dasar target tahunan (biasanya disimpan per hari)
  async function aturTarget() {
    const T = data?.targetLead; if (!T) return toast('Target lead belum tersedia untuk laporan ini');
    const v = window.prompt(`Target penjualan ${T.tahun} — ${data.project} (unit booking bersih setahun).\nKosongkan untuk kembali ke usulan otomatis.`, String(T.target));
    if (v == null) return;
    try { await api(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'target', tahun: T.tahun, project: data.project, unit: v.trim() }) });
      toast('Target tersimpan — menghitung ulang…'); setMuat(x => x + 1); } catch (e) { toast(e.message); }
  }
  const [ke, setKe] = useState(0);
  const [sembunyi, setSembunyi] = useState([]);
  const [tampil, setTampil] = useState(false);
  const [skala, setSkala] = useState(0.5);
  const [cetak, setCetak] = useState(false);
  const [pdfJalan, setPdfJalan] = useState('');
  const [edit, setEdit] = useState(false);
  const [sunting, setSunting] = useState(null); // { k, isi, diubah, catatan } — catatan pembicara
  const [pilih, setPilih] = useState(null);     // bagian slide yang diklik di mode edit { el, root, slideId }
  const [muat, setMuat] = useState(0);
  const panggung = useRef(null);
  const logo = useRef('');
  const boleh = me && bolehPresentasi(me);

  useEffect(() => {
    api('/api/auth/me').then(setMe).catch(e => toast(e.message));
    fetch('/icon-192.png').then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }))
      .then(u => { logo.current = `<img src="${u}" width="68" height="68" style="border-radius:12px" alt="CHL"/>`; }).catch(() => {});
  }, []);
  const kunciMuat = `${proj}|${dari}|${sampai}`;
  const kunciLalu = useRef('');
  useEffect(() => {
    if (!boleh) return;
    const ganti = kunciLalu.current !== kunciMuat; kunciLalu.current = kunciMuat;
    if (ganti) { setData(null); setKe(0); }
    let batal = false;
    api(`${apiUrl}?project=${encodeURIComponent(proj)}&dari=${dari}&sampai=${sampai}${segarRef.current ? '&segar=1' : ''}`)
      .then(x => { segarRef.current = false; if (batal) return; setData(x); setSembunyi(x.sembunyi || []); if (!proj) setProj(x.project); setKe(k => Math.min(k, (x.slides || []).length - 1)); })
      .catch(e => toast(e.message));
    return () => { batal = true; };
  }, [boleh, kunciMuat, muat]); // eslint-disable-line
  const slides = data?.slides || [];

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
    const k = e => { if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName) || sunting) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); setKe(i => geser(i, 1)); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); setKe(i => geser(i, -1)); }
      if (e.key === 'f' || e.key === 'F') layarPenuh(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [slides.length, tampil, sembunyi, sunting]); // eslint-disable-line
  function layarPenuh() { const el = panggung.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); }

  async function simpanTeks(k, isi) {
    try { await api(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'teks', periode: data.periodeTeks, project: data.project, k, teks: isi }) });
      setSunting(null); setPilih(null); setMuat(x => x + 1); toast(isi == null ? 'Dikembalikan ke otomatis' : isi === HAPUS ? 'Dihapus dari slide' : 'Tersimpan'); }
    catch (e) { toast(e.message); }
  }
  // Sekali jalan: editan baris prospek yang tersimpan dengan alamat urutan dipindah ke alamat kode lead (tidak bergeser bila urutan berubah)
  const sudahPindah = useRef(new Set());
  async function pindahkanLama(daftar) {
    const baru = daftar.filter(([k]) => !sudahPindah.current.has(k)); if (!baru.length || !data) return;
    baru.forEach(([k]) => sudahPindah.current.add(k));
    try {
      for (const [lama, kBaru, v] of baru) {
        const kirim = (k, t) => api(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'teks', periode: data.periodeTeks, project: data.project, k, teks: t }) });
        await kirim(kBaru, v); await kirim(lama, null);
      }
      setMuat(x => x + 1);
    } catch (e) { console.error('pindah editan lama', e); }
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
    try { const x = await api(apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'sembunyi', project: data.project, id, sembunyi: jadi }) }); setSembunyi(x.sembunyi || []); }
    catch (e) { toast(e.message); }
  }
  const namaFile = () => { const dd = data?.dari || dari, ss = data?.sampai || sampai;
    const bln = dd.endsWith('-01') && ss === akhirBulan(dd.slice(0, 7));
    return `${judul.replace(/\s+/g, '_')}_${(data?.project || proj).replace(/\s+/g, '_')}_${bln ? dd.slice(0, 7) : dd + '_sd_' + ss}`; };

  // PDF dibuat dari gambar setiap slide yang tampil (sama dengan Presentasi Project & Rakor)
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
      pdf.save(namaFile() + '.pdf');
      catatUnduh(judul, `PDF slide ${namaFile()}`);
      toast(`PDF ${hal.length} slide tersimpan`);
    } catch (e) { toast('Gagal membuat PDF: ' + (e?.message || e)); }
    finally { setCetak(false); setPdfJalan(''); setEdit(editSebelum); }
  }
  // Word = versi dokumen lengkap (semua transaksi & prospek), angka sama dengan slide
  function unduhWord() {
    const html = dokumen(data, { logoTag: logo.current, me: me || {} });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + html], { type: 'application/msword' }));
    a.download = namaFile() + '.doc'; document.body.appendChild(a); a.click(); a.remove();
    catatUnduh(judul, `Word ${namaFile()}`); toast(judul + ' Word terunduh');
  }

  if (!me) return <div className="loading">Memuat…</div>;
  if (!boleh) return <div className="card"><h2>{judul}</h2><p className="hint">Menu ini khusus akun Head of Sales &amp; Marketing.</p></div>;
  const kini = hariIni();
  const pilihPreset = k => { setPreset(k); const p = presetPeriode(k); if (p) setPer(p); };
  const ubahTgl = (kunci, v) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return;
    let { dari: d0, sampai: s0 } = per; if (kunci === 'dari') d0 = v; else s0 = v > kini ? kini : v; if (d0 > s0) { if (kunci === 'dari') s0 = d0; else d0 = s0; }
    setPer({ dari: d0, sampai: s0 }); setPreset(cocokPreset(d0, s0)); };
  const bulanPilih = Array.from({ length: 13 }, (_, i) => bulanMundur(kini.slice(0, 7), i));
  const infoPeriode = !data ? 'Angka otomatis dari data CRM'
    : `${data.project} · ${labelPeriode(data.dari, data.sampai)}${data.berjalan ? ` · bulan berjalan${data.hk ? ` (hari kerja ${data.hk.lewat}/${data.hk.total})` : ''}` : ''} · dibanding ${labelPeriode(data.dariLalu, data.sampaiLalu)}`;
  const s = slides[ke];
  return (<>
    <Toast />
    <style>{FONT + (data?.css || '') + CSS_UBAH}</style>
    <div className="page-head pz-head"><div><h1>{judul}</h1>
      <div className="sub">{infoPeriode} · ← → pindah slide, F layar penuh</div></div>
      <div className="pz-aksi">
        <select value={data?.project || proj} onChange={e => setProj(e.target.value)} title="Project">
          {(data?.daftarProject || (proj ? [proj] : [])).map(p => <option key={p} value={p}>{p}</option>)}</select>
        <select value={preset} onChange={e => pilihPreset(e.target.value)} title="Periode">
          {PRESET.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          <optgroup label="Per bulan">{bulanPilih.map(b => <option key={b} value={'bln:' + b}>{namaBulan(b)}{b === kini.slice(0, 7) ? ' (berjalan)' : ''}</option>)}</optgroup>
          <option value="rentang">Rentang tanggal…</option></select>
        <label className="hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <input type="date" value={dari} max={kini} onChange={e => ubahTgl('dari', e.target.value)} title="Dari tanggal" />s.d.
          <input type="date" value={sampai} min={dari} max={kini} onChange={e => ubahTgl('sampai', e.target.value)} title="Sampai tanggal" /></label>
        <button className="sort-btn" disabled={!data} onClick={() => { segarRef.current = true; setMuat(x => x + 1); }}>↻ Perbarui angka</button>
        {adaTarget && <button className="sort-btn" disabled={!data?.targetLead} onClick={aturTarget} title="Target penjualan setahun — dasar hitung kebutuhan lead, visitor & transaksi">🎯 Target {data?.targetLead ? `${data.targetLead.tahun}: ${data.targetLead.target} unit` : ''}</button>}
        <button className={'sort-btn' + (edit ? ' on' : '')} disabled={!slides.length} onClick={() => setEdit(x => !x)} style={edit ? { background: '#C99C4F', color: '#10251E', borderColor: '#C99C4F', fontWeight: 700 } : undefined}>{edit ? '✓ Selesai edit' : '✎ Edit kalimat'}</button>
        <button className="sort-btn" disabled={!data} onClick={unduhWord}>⬇ Word</button>
        <button className="sort-btn" disabled={!terlihat.length || !!pdfJalan} onClick={unduhPdf}>{pdfJalan ? '⏳ ' + pdfJalan : '⬇ Unduh PDF'}</button>
        <button className="btn btn-primary" style={{ width: 'auto' }} disabled={!terlihat.length} onClick={layarPenuh}>▶ Mulai presentasi</button>
      </div></div>
    {edit && <div className="pz-edbar">✎ Mode edit — klik bagian mana pun di slide (kalimat, angka, tabel, kartu, grafik) untuk mengubah atau menghapusnya — pakai ⬆ Bagian lebih besar untuk memilih kartu/tabel/grafik utuh. Yang dihapus tampil pudar dicoret, klik untuk menampilkan lagi. Yang tidak diubah tetap otomatis dari CRM; yang sudah diubah bergaris emas. Editan tersimpan untuk {data?.project} · {data ? labelPeriode(data.dari, data.sampai) : ''}.</div>}
    {edit && data?.dihapusDaftar?.length > 0 && <div className="pz-edbar" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>Prospek yang dihapus dari daftar (klik untuk mengembalikan):
      {data.dihapusDaftar.map(x => <button key={x.k} className="sort-btn" style={{ padding: '2px 10px' }} onClick={() => simpanTeks(x.k, null)}>↺ {x.nama}{x.sales ? ` (${x.sales})` : ''}</button>)}</div>}
    {!data ? <div className="loading">Menyusun {judul} dari data CRM…</div> : <div className="pz-wrap">
      <div className="card pz-daftar">{slides.map((x, i) => { const h = tersembunyi(i); return (<div key={x.id} className={'pz-baris' + (h ? ' hidden' : '')}>
        <button className={'pz-item' + (i === ke ? ' on' : '') + (x.bagian ? ' bagian' : '')} onClick={() => setKe(i)}><b>{String(i + 1).padStart(2, '0')}</b><span>{x.judul}</span></button>
        <button className="pz-mata" title={h ? 'Tampilkan lagi saat presentasi' : 'Sembunyikan saat presentasi & PDF'} onClick={() => ubahSembunyi(x.id, !h)}>{h ? '🚫' : '👁'}</button></div>); })}</div>
      <div style={{ minWidth: 0 }}>
        <div ref={panggung} className="pz-panggung" onClick={klikSlide}>
          <div className="pz-skala" style={{ transform: `scale(${skala})`, width: W, height: H }}>{s && <Slide key={s.id + muat} s={s} diam={edit} edit={edit && !tampil} teks={data?.teks} migrasi={pindahkanLama} />}</div>
          {!tampil && tersembunyi(ke) && <div className="pz-tanda">🚫 Disembunyikan — tidak tampil saat presentasi &amp; PDF</div>}
        </div>
        <div className="pz-nav"><button className="sort-btn" onClick={() => setKe(i => Math.max(0, i - 1))}>◀ Sebelumnya</button><b>{ke + 1} / {slides.length}</b>{sembunyi.length ? <span className="hint">{slides.length - terlihat.length} disembunyikan · {terlihat.length} tampil saat presentasi</span> : null}<button className="sort-btn" onClick={() => setKe(i => Math.min(slides.length - 1, i + 1))}>Berikutnya ▶</button></div>
        {s ? <div className="card" style={{ marginTop: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span className="hint" style={{ fontWeight: 700 }}>Catatan pembicara{s.catatanUbah ? ' · diubah' : ''}</span>
          {edit && <button className="sort-btn" onClick={() => setSunting({ k: s.id + '.catatan', isi: s.catatan || '', diubah: !!s.catatanUbah, catatan: true })}>✎ Ubah catatan</button>}</div>
          <div className="rk-catatan">{s.catatan || '—'}</div></div> : null}
      </div></div>}
    {cetak && <div className="rk-cetak">{terlihat.map(x => <Slide key={x.id} s={x} diam teks={data?.teks} />)}</div>}
    {pilih && <PanelUbah key={pilih.el ? 'p' : ''} pilih={pilih} teks={data?.teks} simpan={simpanTeks} tutup={() => setPilih(null)} />}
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
