'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/components/util';
import Toast, { toast } from '@/components/Toast';
import { bolehDigital } from '@/lib/digital-akses';

const rp = n => n || n === 0 ? 'Rp' + Math.round(Number(n)).toLocaleString('id-ID') : '—';
const angka = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const STATUS = { ACTIVE: ['Tayang', 'kp-ok'], PAUSED: ['Mati', 'kp-no'], CAMPAIGN_PAUSED: ['Campaign mati', 'kp-no'], ADSET_PAUSED: ['Ad set mati', 'kp-no'],
  IN_PROCESS: ['Diproses', ''], PENDING_REVIEW: ['Direview Meta', ''], WITH_ISSUES: ['Bermasalah', 'kp-no'], DISAPPROVED: ['Ditolak Meta', 'kp-no'] };
const TAB = [['iklan', 'Kelola Iklan Meta'], ['baru', 'Pasang Iklan Baru'], ['organik', 'Posting Organik'], ['web', 'Artikel Website'], ['atur', 'Riwayat & Pengaturan']];
const kirim = (aksi, data) => api('/api/digital', { method: 'POST', body: JSON.stringify({ aksi, ...data }) });

// Kecilkan gambar di perangkat sebelum dikirim (JPEG, sisi terpanjang maks 1600px) — hemat kuota & lolos batas unggah
function kecilkan(file, maks = 1600) {
  return new Promise((ok, gagal) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', 0.88); URL.revokeObjectURL(url);
      ok({ pratinjau: d, data: d.split(',')[1], lebar: c.width, tinggi: c.height });
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Berkas ini bukan gambar yang bisa dibaca')); };
    img.src = url;
  });
}
function PilihGambar({ gambar, setGambar, catatan }) {
  const pilih = async e => { const f = e.target.files?.[0]; if (!f) return; try { setGambar(await kecilkan(f)); } catch (x) { toast(x.message); } e.target.value = ''; };
  return (<div className="field"><label>Gambar materi <span className="req">*</span></label>
    <input type="file" accept="image/*" onChange={pilih} />
    {gambar && <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <img src={gambar.pratinjau} alt="Pratinjau materi" style={{ maxWidth: 160, maxHeight: 200, borderRadius: 10, border: '1px solid var(--line)' }} />
      <div className="hint">{gambar.lebar}×{gambar.tinggi}px<br /><button type="button" className="sort-btn" style={{ marginTop: 6 }} onClick={() => setGambar(null)}>Ganti</button></div></div>}
    {catatan && <div className="hint" style={{ marginTop: 4 }}>{catatan}</div>}</div>);
}
const Pil = ({ status }) => { const [t, k] = STATUS[status] || [status, '']; return <span className={'kp-pill sm ' + k}>{t}</span>; };
const K7 = ({ k }) => <span className="hint">7 hari: {rp(k.biaya)} · {angka(k.tayang)} tayang · {angka(k.hasil)} hasil</span>;

export default function DigitalMarketing() {
  const [me, setMe] = useState(null);
  const [st, setSt] = useState(null);
  const [tab, setTab] = useState('iklan');
  const [akun, setAkun] = useState('');
  const [d, setD] = useState(null);          // campaign yang saklarnya ON di akun terpilih
  const [dMati, setDMati] = useState(null);  // campaign yang mati — dimuat hanya bila diminta
  const [buka, setBuka] = useState({});      // campaign / ad set yang dibentangkan
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => { api('/api/auth/me').then(setMe).catch(() => setMe({})); }, []);
  const muatStatus = () => api('/api/digital?bagian=status').then(r => { setSt(r); setAkun(a => a || r.akun?.[0]?.id || ''); }).catch(e => { toast(e.message); setSt({ galat: e.message, akun: [], wp: [] }); });
  useEffect(() => { if (me && bolehDigital(me)) muatStatus(); }, [me]); // eslint-disable-line
  const alamatIklan = mati => '/api/digital?bagian=iklan&akun=' + akun + '&mu=' + (st?.akun.find(a => a.id === akun)?.mata_uang || 'IDR') + (mati ? '&mati=1' : '');
  const muatMati = () => { setDMati('memuat'); api(alamatIklan(true)).then(setDMati).catch(e => { toast(e.message); setDMati(null); }); };
  const [tempat, setTempat] = useState(null); // penempatan iklan 30 hari — dimuat hanya bila diminta
  const muatTempat = () => { setTempat('memuat'); api('/api/digital?bagian=penempatan&akun=' + akun + '&mu=' + (st?.akun.find(a => a.id === akun)?.mata_uang || 'IDR')).then(r => setTempat(r.baris)).catch(e => { toast(e.message); setTempat(null); }); };
  const muatIklan = () => { if (!akun) return; setD(null); setDMati(null); setTempat(null); api(alamatIklan(false)).then(setD).catch(e => { toast(e.message); setD({ galat: e.message, campaign: [], adset: [], iklan: [] }); }); };
  useEffect(() => { if (akun && (tab === 'iklan' || tab === 'baru')) muatIklan(); }, [akun, tab === 'iklan' || tab === 'baru']); // eslint-disable-line

  async function jalankan(pesanYakin, aksi, data, sukses, sesudah = muatIklan) {
    if (pesanYakin && !window.confirm(pesanYakin)) return;
    setSibuk(true);
    try { const r = await kirim(aksi, data); toast(typeof sukses === 'function' ? sukses(r) : sukses); sesudah && sesudah(r); return r; }
    catch (e) { toast(e.message); } finally { setSibuk(false); }
  }

  if (!me) return <div className="loading">Memuat…</div>;
  if (!bolehDigital(me)) return <div className="card"><h2>Digital Marketing</h2><p className="hint">Menu ini sementara khusus akun Head of Sales &amp; Marketing.</p></div>;
  if (!st) return <div className="loading">Memuat…</div>;

  const akunDipilih = st.akun.find(a => a.id === akun);
  const izin = st.izin || [], punya = p => izin.includes(p);

  return (<>
    <Toast />
    <div className="page-head"><div><h1>Digital Marketing</h1>
      <div className="sub">Kelola iklan Meta, posting organik, dan artikel website dari satu tempat · sementara hanya untuk akun Anda</div></div></div>

    {!st.token && <div className="note" style={{ borderLeft: '4px solid var(--red)' }}><b>Token Meta belum dipasang.</b> Isi <code>META_ADS_TOKEN</code> di Vercel (token System User dengan izin <code>ads_management</code>), lalu Redeploy.</div>}
    {st.token && st.galatToken && <div className="note" style={{ borderLeft: '4px solid var(--red)' }}><b>Token Meta bermasalah:</b> {st.galatToken}</div>}
    {st.token && !st.galatToken && !punya('ads_management') && <div className="note"><b>Token yang terpasang ({st.sumberToken}) belum punya izin <code>ads_management</code>.</b> Daftar iklan tetap bisa dibaca, tapi menyalakan/mematikan, mengubah anggaran, dan memasang iklan akan ditolak Meta sampai token berizin lengkap dipasang di <code>META_ADS_TOKEN</code>.</div>}

    <div className="fu-toolbar">
      {TAB.map(([k, l]) => <button key={k} className={'sort-btn' + (tab === k ? ' active' : '')} onClick={() => setTab(k)}>{l}</button>)}
    </div>

    {(tab === 'iklan' || tab === 'baru') && <div className="fu-toolbar">
      {st.akun.map(a => <button key={a.id} className={'chip-proyek' + (akun === a.id ? ' active' : '')} onClick={() => setAkun(a.id)}>{a.project || a.nama}</button>)}
      {akunDipilih && <span className="hint">Akun iklan: {akunDipilih.nama} ({akunDipilih.id}){akunDipilih.galat ? ' · ' + akunDipilih.galat : ''}</span>}
      <button className="sort-btn" onClick={muatIklan} disabled={!akun}>Muat ulang</button>
    </div>}

    {tab === 'iklan' && <TabIklan d={d} dMati={dMati} muatMati={muatMati} tempat={tempat} muatTempat={muatTempat} buka={buka} setBuka={setBuka} sibuk={sibuk} jalankan={jalankan} batas={st.batas} />}
    {tab === 'baru' && <TabBaru d={d} sibuk={sibuk} jalankan={jalankan} keIklan={() => setTab('iklan')} akun={akun} batas={st.batas} />}
    {tab === 'organik' && <TabOrganik sibuk={sibuk} setSibuk={setSibuk} punya={punya} />}
    {tab === 'web' && <TabWeb situs={st.wp} sibuk={sibuk} setSibuk={setSibuk} />}
    {tab === 'atur' && <TabAtur st={st} muatStatus={muatStatus} sibuk={sibuk} jalankan={jalankan} />}
  </>);
}

// ===================== KELOLA IKLAN =====================
function TabIklan({ d, dMati, muatMati, tempat, muatTempat, buka, setBuka, sibuk, jalankan, batas }) {
  const [ubah, setUbah] = useState(null); // { jenis:'budget'|'target', id, ... }
  if (!d) return <div className="loading">Memuat iklan dari Meta…</div>;
  if (d.galat) return <div className="note" style={{ borderLeft: '4px solid var(--red)' }}>Gagal memuat iklan: {d.galat}</div>;
  const tog = id => setBuka(b => ({ ...b, [id]: !b[id] }));
  const saklar = (o, jenis, label) => (<button className={'sort-btn' + (o.nyala ? ' active' : '')} disabled={sibuk} style={{ padding: '4px 10px', fontSize: 11.5 }}
    onClick={() => jalankan(`${o.nyala ? 'MATIKAN' : 'NYALAKAN'} ${label} "${o.nama}"?${o.nyala ? '' : '\n\nSetelah menyala, iklan mulai memakai anggaran.'}`, 'status', { id: o.id, jenis, nyala: !o.nyala }, `${label} ${o.nyala ? 'dimatikan' : 'dinyalakan'} ✅`)}>
    {o.nyala ? 'ON' : 'OFF'}</button>);
  const jalan = d.campaign.filter(c => c.k7.tayang > 0).sort((a, b) => b.k7.biaya - a.k7.biaya), diam = d.campaign.filter(c => !(c.k7.tayang > 0));
  const anggaran = (o, jenis) => o.harian
    ? <button className="sort-btn" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setUbah({ jenis: 'budget', tingkat: jenis, id: o.id, nama: o.nama, lama: o.harian, harian: String(o.harian) })}>{rp(o.harian)}/hari ✎</button>
    : o.total ? <span className="hint">total {rp(o.total)}</span> : null;

  return (<>
    {ubah?.jenis === 'budget' && <div className="card" style={{ marginBottom: 12, borderLeft: '4px solid var(--green)' }}>
      <h3 style={{ margin: '0 0 8px' }}>Ubah anggaran harian — {ubah.nama}</h3>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="field" style={{ margin: 0, minWidth: 200 }}><label>Anggaran per hari (Rp)</label>
          <input inputMode="numeric" value={ubah.harian} onChange={e => setUbah({ ...ubah, harian: e.target.value.replace(/[^0-9]/g, '') })} /></div>
        <button className="btn btn-primary" disabled={sibuk || !Number(ubah.harian) || Number(ubah.harian) === ubah.lama}
          onClick={async () => { const r = await jalankan(`Ubah anggaran harian "${ubah.nama}"\ndari ${rp(ubah.lama)} menjadi ${rp(ubah.harian)}?`, 'budget', { id: ubah.id, jenis: ubah.tingkat, harian: Number(ubah.harian) }, 'Anggaran diubah ✅'); if (r) setUbah(null); }}>Simpan</button>
        <button className="btn btn-ghost" onClick={() => setUbah(null)}>Batal</button>
      </div>
      <div className="hint" style={{ marginTop: 6 }}>Sekarang {rp(ubah.lama)}/hari · batas pengaman {rp(batas)}/hari (ubah di tab Riwayat &amp; Pengaturan).</div></div>}

    {ubah?.jenis === 'target' && <div className="card" style={{ marginBottom: 12, borderLeft: '4px solid var(--green)' }}>
      <h3 style={{ margin: '0 0 8px' }}>Ubah target — {ubah.nama}</h3>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="field" style={{ margin: 0, width: 110 }}><label>Usia min</label><input inputMode="numeric" value={ubah.usia_min} onChange={e => setUbah({ ...ubah, usia_min: e.target.value.replace(/[^0-9]/g, '') })} /></div>
        <div className="field" style={{ margin: 0, width: 110 }}><label>Usia maks</label><input inputMode="numeric" value={ubah.usia_maks} onChange={e => setUbah({ ...ubah, usia_maks: e.target.value.replace(/[^0-9]/g, '') })} /></div>
        <div className="field" style={{ margin: 0, width: 150 }}><label>Gender</label>
          <select value={ubah.gender} onChange={e => setUbah({ ...ubah, gender: e.target.value })}><option value="semua">Semua</option><option value="pria">Pria</option><option value="wanita">Wanita</option></select></div>
        <button className="btn btn-primary" disabled={sibuk}
          onClick={async () => { const r = await jalankan(`Ubah target "${ubah.nama}" menjadi usia ${ubah.usia_min}–${ubah.usia_maks}, ${ubah.gender}?\n\nPerubahan target membuat Meta mengulang fase belajar ad set ini.`, 'target', { id: ubah.id, usia_min: ubah.usia_min, usia_maks: ubah.usia_maks, gender: ubah.gender }, r => r.saran ? 'Target disimpan sebagai saran untuk Advantage+ audience ✅' : 'Target diubah ✅'); if (r) setUbah(null); }}>Simpan</button>
        <button className="btn btn-ghost" onClick={() => setUbah(null)}>Batal</button>
      </div>
      <div className="hint" style={{ marginTop: 6 }}>Lokasi &amp; minat tidak berubah{ubah.lokasi?.length ? ' · lokasi sekarang: ' + ubah.lokasi.join(', ') : ''}.{ubah.otomatis ? ' Ad set ini memakai Advantage+ audience: rentang usia di sini menjadi saran untuk Meta, bukan batas keras — Meta masih boleh menayangkan di luar rentang ini bila dinilai lebih efektif.' : ''}</div></div>}

    {jalan.length > 0 && <h3 style={{ margin: '4px 0 8px' }}>Sedang jalan — ada tayangan 7 hari terakhir ({jalan.length})</h3>}
    {jalan.map(c => kartu(c, d))}
    {!jalan.length && <div className="card" style={{ marginBottom: 10 }}><p className="hint">Tidak ada campaign yang tayang dalam 7 hari terakhir di akun ini.</p></div>}
    {diam.length > 0 && <><h3 style={{ margin: '16px 0 4px' }}>Saklar ON tapi tidak ada aktivitas ({diam.length})</h3>
      <div className="hint" style={{ marginBottom: 8 }}>Campaign ini menyala tetapi tidak tayang 7 hari terakhir — biasanya karena ad set/iklannya mati, jadwalnya sudah lewat, atau baru dibuat dan belum mulai. Tidak ada biaya yang berjalan.</div>
      {diam.map(c => kartu(c, d))}</>}
    <h3 style={{ margin: '16px 0 4px' }}>Iklan tayang di mana (30 hari terakhir)</h3>
    <div className="hint" style={{ marginBottom: 8 }}>Untuk melihat berapa biaya dan hasil yang datang dari Facebook, Instagram, atau Audience Network (aplikasi & situs pihak ketiga — tempat klik tidak sengaja paling sering terjadi).</div>
    {!tempat ? <button className="sort-btn" onClick={muatTempat}>Tampilkan penempatan</button>
      : tempat === 'memuat' ? <div className="loading">Memuat penempatan…</div>
      : !tempat.length ? <p className="hint">Belum ada tayangan dalam 30 hari terakhir.</p>
      : <div className="card" style={{ padding: 12, overflowX: 'auto' }}>{(() => { const total = tempat.reduce((s, r) => s + r.biaya, 0) || 1; const per = {}; for (const r of tempat) { const k = r.platform; const g = per[k] || (per[k] = { biaya: 0, tayang: 0, klik: 0, hasil: 0 }); g.biaya += r.biaya; g.tayang += r.tayang; g.klik += r.klik; g.hasil += r.hasil; }
          return (<><table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead><tr style={{ textAlign: 'left' }}><th style={{ padding: '4px 8px 4px 0' }}>Platform</th><th>Biaya</th><th>% biaya</th><th>Tayang</th><th>Klik</th><th>Hasil</th><th>Biaya/hasil</th></tr></thead>
            <tbody>{Object.entries(per).sort((a, b) => b[1].biaya - a[1].biaya).map(([k, g]) => (<tr key={k} style={{ borderTop: '1px solid var(--line)' }}>
              <td style={{ padding: '5px 8px 5px 0', fontWeight: 600 }}>{k}</td><td>{rp(g.biaya)}</td><td>{Math.round(g.biaya / total * 100)}%</td><td>{angka(g.tayang)}</td><td>{angka(g.klik)}</td><td>{angka(g.hasil)}</td><td>{g.hasil ? rp(g.biaya / g.hasil) : '—'}</td></tr>))}</tbody></table>
            <details style={{ marginTop: 8 }}><summary className="hint" style={{ cursor: 'pointer' }}>Rincian per campaign & posisi</summary>
              {tempat.map((r, i) => (<div key={i} className="hint" style={{ padding: '3px 0', borderTop: '1px solid var(--line)' }}><b>{r.campaign}</b> · {r.platform} · {r.posisi} — {rp(r.biaya)} · {angka(r.tayang)} tayang · {angka(r.klik)} klik · {angka(r.hasil)} hasil</div>))}</details></>); })()}</div>}
    <h3 style={{ margin: '16px 0 8px' }}>Campaign yang mati</h3>
    {!dMati ? <button className="sort-btn" onClick={muatMati}>Tampilkan campaign yang mati</button>
      : dMati === 'memuat' ? <div className="loading">Memuat campaign yang mati…</div>
      : !dMati.campaign.length ? <p className="hint">Tidak ada campaign yang mati.</p> : dMati.campaign.map(c => kartu(c, dMati))}
    <div className="hint" style={{ marginTop: 10 }}>“Hasil” = percakapan WhatsApp/lead/klik yang dicatat Meta 7 hari terakhir (untuk campaign yang mati angkanya tidak dimuat). Perubahan di sini langsung berlaku di Meta dan tercatat di tab Riwayat.</div>
  </>);

  function kartu(c, sumber) { const sets = sumber.adset.filter(a => a.campaign_id === c.id), diamOn = !sumber.mati && c.nyala && !(c.k7.tayang > 0);
      return (<div key={c.id} className="card" style={{ marginBottom: 10, padding: 14 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {saklar(c, 'campaign', 'Campaign')}
          <button type="button" onClick={() => tog(c.id)} style={{ background: 'none', border: 'none', color: 'var(--ink)', font: 'inherit', fontWeight: 800, cursor: 'pointer', padding: 0, textAlign: 'left' }}>{buka[c.id] ? '▾' : '▸'} {c.nama}</button>
          {diamOn ? <span className="kp-pill sm kp-no">ON · tidak tayang</span> : <Pil status={c.status} />}{anggaran(c, 'campaign')}
          <span className="hint">{String(c.tujuan || '').replace('OUTCOME_', '').toLowerCase()} · {sets.length} ad set</span>
        </div>
        {!sumber.mati && <div style={{ marginTop: 4 }}><K7 k={c.k7} /></div>}
        {buka[c.id] && sets.map(a => { const iklan = sumber.iklan.filter(i => i.adset_id === a.id), t = a.target;
          return (<div key={a.id} style={{ margin: '10px 0 0 14px', paddingLeft: 12, borderLeft: '2px solid var(--line)' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {saklar(a, 'adset', 'Ad set')}
              <button type="button" onClick={() => tog(a.id)} style={{ background: 'none', border: 'none', color: 'var(--ink)', font: 'inherit', fontWeight: 700, cursor: 'pointer', padding: 0, textAlign: 'left' }}>{buka[a.id] ? '▾' : '▸'} {a.nama}</button>
              <Pil status={a.status} />{anggaran(a, 'adset')}
              {t && <button className="sort-btn" style={{ padding: '4px 10px', fontSize: 11.5 }} onClick={() => setUbah({ jenis: 'target', id: a.id, nama: a.nama, usia_min: String(t.usia_min || 18), usia_maks: String(t.usia_maks || 65), gender: t.gender, lokasi: t.lokasi, otomatis: t.otomatis })}>
                usia {t.usia_min || 18}–{t.usia_maks || 65} · {t.gender} ✎</button>}
            </div>
            <div style={{ marginTop: 4 }}>{!sumber.mati && <K7 k={a.k7} />}{t?.lokasi?.length ? <span className="hint"> · lokasi: {t.lokasi.join(', ')}</span> : null}</div>
            {buka[a.id] && iklan.map(i => (<div key={i.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '8px 0 0 14px' }}>
              {saklar(i, 'ad', 'Iklan')}
              {i.gambar ? <img src={i.gambar} alt="" style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line)' }} /> : null}
              <b style={{ fontSize: 13 }}>{i.nama}</b><Pil status={i.status} />{!sumber.mati && <K7 k={i.k7} />}
              <button className="sort-btn" disabled={sibuk || i.nyala} title={i.nyala ? 'Matikan dulu iklannya' : 'Hapus iklan ini'} style={{ padding: '4px 10px', fontSize: 11.5, color: i.nyala ? undefined : 'var(--red)' }}
                onClick={() => jalankan(`HAPUS iklan "${i.nama}"?\n\nIklan dihapus dari Meta dan tidak bisa dikembalikan dari CRM.`, 'hapus_iklan', { id: i.id }, 'Iklan dihapus ✅')}>Hapus</button>
            </div>))}
            {buka[a.id] && !iklan.length && <div className="hint" style={{ margin: '8px 0 0 14px' }}>Belum ada iklan di ad set ini.</div>}
          </div>); })}
      </div>); }
}

// ===================== PASANG IKLAN BARU =====================
function TabBaru({ d, sibuk, jalankan, keIklan, akun, batas }) {
  const kosong = { nama: '', caption: '', judul: '', deskripsi: '' };
  const [jenis, setJenis] = useState('gambar');
  const [f, setF] = useState(kosong);
  const [gambar, setGambar] = useState([]);          // [{pratinjau, data, lebar, tinggi, hash?, judul?}]
  const [video, setVideo] = useState(null);           // {nama, ukuran, persen, tahap, video_id, sampul:{...}, galat}
  const [mode, setMode] = useState('adset');
  const [adsetId, setAdsetId] = useState('');
  const [baruC, setBaruC] = useState({ nama_campaign: '', harian: '', usia_min: '', usia_maks: '', gender: 'tetap', dari: '' });
  const [prev, setPrev] = useState(null);
  const [kerja, setKerja] = useState('');
  useEffect(() => { setPrev(null); }, [jenis, f.caption, f.judul, f.deskripsi, gambar, video?.video_id, adsetId, baruC.dari]);
  if (!d) return <div className="loading">Memuat iklan dari Meta…</div>;
  if (d.galat) return <div className="note" style={{ borderLeft: '4px solid var(--red)' }}>Gagal memuat iklan: {d.galat}</div>;
  const setDenganIklan = d.adset.filter(a => d.iklan.some(i => i.adset_id === a.id));
  const namaCamp = id => d.campaign.find(c => c.id === id)?.nama || '';
  const setTujuan = mode === 'adset' ? d.adset.find(a => a.id === adsetId) : d.adset.find(a => a.id === baruC.dari);
  const contoh = setTujuan && (d.iklan.filter(i => i.adset_id === setTujuan.id).sort((a, b) => (b.nyala - a.nyala))[0]);
  const materiSiap = jenis === 'video' ? !!(video?.video_id && video?.sampul) : jenis === 'carousel' ? gambar.length >= 2 : gambar.length === 1;
  const tempatSiap = mode === 'adset' ? !!adsetId : !!(baruC.dari && baruC.nama_campaign.trim() && Number(baruC.harian) > 0);
  const siap = materiSiap && tempatSiap && f.caption.trim() && contoh && !kerja;

  async function tambahGambar(e) {
    const files = [...(e.target.files || [])]; e.target.value = '';
    const maks = jenis === 'carousel' ? 10 : 1, out = [];
    for (const file of files.slice(0, maks)) { try { out.push(await kecilkan(file)); } catch (x) { toast(x.message); } }
    setGambar(g => (jenis === 'carousel' ? [...g, ...out].slice(0, 10) : out.slice(0, 1)));
  }
  function sampulVideo(file) { // ambil satu bingkai (detik ke-1) sebagai gambar sampul
    return new Promise((ok, gagal) => {
      const v = document.createElement('video'), url = URL.createObjectURL(file);
      v.muted = true; v.preload = 'auto'; v.src = url;
      v.onloadeddata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); };
      v.onseeked = () => { const s = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
        c.width = Math.round(v.videoWidth * s); c.height = Math.round(v.videoHeight * s); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        const dd = c.toDataURL('image/jpeg', 0.88); URL.revokeObjectURL(url); ok({ pratinjau: dd, data: dd.split(',')[1], lebar: c.width, tinggi: c.height, durasi: v.duration }); };
      v.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Video tidak bisa dibaca browser — pakai format MP4')); };
    });
  }
  const bacaB64 = blob => new Promise((ok, gagal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => gagal(new Error('Gagal membaca video')); r.readAsDataURL(blob); });
  async function pilihVideo(e) {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    if (file.size > 100 * 1024 * 1024) return toast('Ukuran video maksimal 100 MB — kompres dulu');
    const kunci = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), P = 2621440, total = Math.ceil(file.size / P);
    let sampul;
    try { sampul = await sampulVideo(file); } catch (x) { return toast(x.message); }
    setVideo({ nama: file.name, ukuran: file.size, persen: 0, tahap: 'Mengunggah ke CRM', sampulLokal: sampul });
    try {
      for (let i = 0; i < total; i++) {
        await kirim('video_potong', { kunci, urut: i, data: await bacaB64(file.slice(i * P, (i + 1) * P)) });
        setVideo(v => ({ ...v, persen: Math.round((i + 1) / total * 100) }));
      }
      setVideo(v => ({ ...v, tahap: 'Mengirim ke Meta', persen: 0 }));
      let r;
      do { r = await kirim('video_kirim', { akun, kunci, ukuran: file.size, judul: f.nama || file.name }); if (!r.selesai) setVideo(v => ({ ...v, persen: r.persen || 0 })); } while (!r.selesai);
      const sp = await kirim('unggah_gambar', { akun, gambar: sampul.data });
      setVideo(v => ({ ...v, video_id: r.video_id, sampul: sp.hash, tahap: 'Diproses Meta', persen: null }));
      for (let n = 0; n < 60; n++) { // tunggu Meta selesai memproses (maks ±5 menit)
        await new Promise(ok => setTimeout(ok, 5000));
        const st = await kirim('video_status', { video_id: r.video_id });
        if (st.galat) throw new Error(st.galat);
        if (st.siap) { setVideo(v => ({ ...v, tahap: 'Siap', persen: 100 })); return; }
        setVideo(v => ({ ...v, persen: st.persen }));
      }
      setVideo(v => ({ ...v, tahap: 'Masih diproses Meta — coba Lihat preview beberapa menit lagi' }));
    } catch (x) { toast(x.message); setVideo(v => ({ ...(v || {}), galat: x.message, tahap: 'Gagal' })); }
  }
  async function hashGambar() { // unggah gambar yang belum punya kode ke Meta (sekali saja)
    const out = [];
    for (const g of gambar) { if (g.hash) { out.push(g); continue; } const r = await kirim('unggah_gambar', { akun, gambar: g.data }); out.push({ ...g, hash: r.hash }); }
    setGambar(out); return out;
  }
  async function data() {
    const g = jenis === 'video' ? [] : await hashGambar();
    return { akun, contoh_id: contoh.id, nama: f.nama.trim() || `${jenis === 'video' ? 'Video' : jenis === 'carousel' ? 'Carousel' : 'Gambar'} ${new Date().toLocaleDateString('id-ID')}`,
      materi: { jenis, gambar: g.map(x => x.hash), judulKartu: g.map(x => x.judul || ''), video_id: video?.video_id, sampul: video?.sampul },
      teks: { caption: f.caption, judul: f.judul, deskripsi: f.deskripsi },
      tempat: mode === 'adset' ? { mode, adset_id: adsetId } : { mode, ...baruC } };
  }
  async function lihatPreview() {
    setKerja('preview');
    try { const r = await kirim('pratinjau', await data()); setPrev(r.pratinjau); } catch (x) { toast(x.message); } finally { setKerja(''); }
  }
  async function tayang() {
    const dt = await data().catch(x => { toast(x.message); return null; }); if (!dt) return;
    const tujuan = mode === 'adset' ? `ad set "${setTujuan?.nama}" (${namaCamp(setTujuan?.campaign_id)})` : `campaign BARU "${baruC.nama_campaign}" · ${rp(baruC.harian)}/hari`;
    const r = await jalankan(`Tayangkan iklan "${dt.nama}" di ${tujuan}?\n\nIklan langsung AKTIF dan mulai memakai anggaran setelah lolos review Meta.`, 'tayangkan', dt,
      x => x.campaignBaru ? 'Campaign & iklan baru tayang ✅ (menunggu review Meta)' : 'Iklan tayang ✅ (menunggu review Meta)');
    if (r?.ok) { setF(kosong); setGambar([]); setVideo(null); setPrev(null); keIklan(); }
  }
  const pilihan = (k, l) => <button key={k} type="button" className={'sort-btn' + (jenis === k ? ' active' : '')} onClick={() => { setJenis(k); setGambar([]); setVideo(null); }}>{l}</button>;

  return (<div className="card">
    <h2>Pasang iklan baru dari materi</h2>
    <p className="hint" style={{ marginBottom: 12 }}>Upload materi, tulis caption, pilih tempat tayang, cek preview, lalu satu klik <b>Tayangkan</b>. Halaman Facebook, akun Instagram, tombol WhatsApp ke nomor official, dan pesan sambutannya otomatis disalin dari iklan yang sudah jalan di ad set yang dipilih.</p>

    <h3 style={{ margin: '4px 0 6px' }}>1 · Materi</h3>
    <div className="fu-toolbar">{pilihan('gambar', '🖼️ Gambar tunggal')}{pilihan('video', '🎬 Video / Reels')}{pilihan('carousel', '🎠 Carousel (2–10 gambar)')}</div>
    {jenis !== 'video' ? (<div className="field">
      <input type="file" accept="image/*" multiple={jenis === 'carousel'} onChange={tambahGambar} disabled={jenis === 'carousel' && gambar.length >= 10} />
      <div className="hint">{jenis === 'carousel' ? `${gambar.length}/10 gambar · urutan kartu sesuai urutan di bawah · paling aman rasio 1:1` : 'Paling aman rasio 1:1 atau 4:5'}</div>
      {gambar.length > 0 && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>{gambar.map((g, i) => (
        <div key={i} style={{ width: 150 }}>
          <img src={g.pratinjau} alt={'Materi ' + (i + 1)} style={{ width: 150, height: 150, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />
          {jenis === 'carousel' && <input value={g.judul || ''} maxLength={40} placeholder={'Judul kartu ' + (i + 1)} onChange={e => setGambar(gs => gs.map((x, j) => j === i ? { ...x, judul: e.target.value } : x))} style={{ marginTop: 4 }} />}
          <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
            {jenis === 'carousel' && i > 0 && <button type="button" className="sort-btn" onClick={() => setGambar(gs => { const c = [...gs]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>◀</button>}
            <button type="button" className="sort-btn" onClick={() => setGambar(gs => gs.filter((_, j) => j !== i))}>Hapus</button></div>
        </div>))}</div>}
    </div>) : (<div className="field">
      <input type="file" accept="video/mp4,video/quicktime,video/*" onChange={pilihVideo} disabled={!!video && !video.galat && video.tahap !== 'Siap' && !video.video_id} />
      <div className="hint">MP4 maks. 100 MB · Reels/Story paling bagus rasio 9:16, feed 4:5 atau 1:1 · sampul diambil otomatis dari detik pertama</div>
      {video && <div style={{ display: 'flex', gap: 10, marginTop: 8, alignItems: 'flex-start' }}>
        {video.sampulLokal && <img src={video.sampulLokal.pratinjau} alt="Sampul video" style={{ maxWidth: 140, maxHeight: 200, borderRadius: 10, border: '1px solid var(--line)' }} />}
        <div className="hint"><b>{video.nama}</b> · {(video.ukuran / 1048576).toFixed(1)} MB<br />{video.tahap}{video.persen != null && video.tahap !== 'Siap' ? ` · ${video.persen}%` : ''}{video.tahap === 'Siap' ? ' ✅' : ''}
          {video.galat && <><br /><span style={{ color: 'var(--red)' }}>{video.galat}</span></>}
          {(video.galat || video.tahap === 'Siap') && <><br /><button type="button" className="sort-btn" style={{ marginTop: 6 }} onClick={() => setVideo(null)}>Ganti video</button></>}</div>
      </div>}
    </div>)}

    <h3 style={{ margin: '14px 0 6px' }}>2 · Teks iklan</h3>
    <div className="field"><label>Caption / teks utama <span className="req">*</span></label><textarea rows={6} value={f.caption} onChange={e => setF({ ...f, caption: e.target.value })} /></div>
    <div className="form-grid">
      <div className="field"><label>Judul <span className="hint">(opsional — kosong = judul iklan contoh)</span></label><input value={f.judul} maxLength={80} onChange={e => setF({ ...f, judul: e.target.value })} /></div>
      <div className="field"><label>Deskripsi <span className="hint">(opsional)</span></label><input value={f.deskripsi} maxLength={120} onChange={e => setF({ ...f, deskripsi: e.target.value })} /></div>
      <div className="field"><label>Nama iklan <span className="hint">(untuk internal)</span></label><input value={f.nama} maxLength={120} onChange={e => setF({ ...f, nama: e.target.value })} placeholder="mis. Reels Promo Desember" /></div>
    </div>

    <h3 style={{ margin: '14px 0 6px' }}>3 · Tayang di mana</h3>
    <div className="fu-toolbar">
      <button type="button" className={'sort-btn' + (mode === 'adset' ? ' active' : '')} onClick={() => setMode('adset')}>Ad set yang sudah jalan</button>
      <button type="button" className={'sort-btn' + (mode === 'baru' ? ' active' : '')} onClick={() => setMode('baru')}>Buat campaign baru</button>
    </div>
    {mode === 'adset' ? (<div className="field"><label>Ad set tujuan <span className="req">*</span></label>
      <select value={adsetId} onChange={e => setAdsetId(e.target.value)}><option value="">— pilih ad set —</option>
        {d.campaign.map(c => { const isi = setDenganIklan.filter(a => a.campaign_id === c.id); return isi.length ? <optgroup key={c.id} label={c.nama}>{isi.map(a => <option key={a.id} value={a.id}>{a.nama}{a.harian ? ` · ${rp(a.harian)}/hari` : ''}{a.nyala ? '' : ' (MATI)'}</option>)}</optgroup> : null; })}
      </select>
      {setTujuan && !setTujuan.nyala && <div className="hint" style={{ color: 'var(--red)' }}>Ad set ini sedang mati — iklan baru baru tayang setelah ad set dinyalakan.</div>}
      {setTujuan && <div className="hint">Target, anggaran & lokasi mengikuti ad set ini{setTujuan.target?.lokasi?.length ? ` (lokasi: ${setTujuan.target.lokasi.join(', ')})` : ''}.</div>}
    </div>) : (<div className="form-grid">
      <div className="field" style={{ gridColumn: '1/-1' }}><label>Salin pengaturan dari ad set <span className="req">*</span> <span className="hint">(tujuan WhatsApp, lokasi, minat, penempatan)</span></label>
        <select value={baruC.dari} onChange={e => setBaruC({ ...baruC, dari: e.target.value })}><option value="">— pilih ad set contoh —</option>
          {d.campaign.map(c => { const isi = setDenganIklan.filter(a => a.campaign_id === c.id); return isi.length ? <optgroup key={c.id} label={c.nama}>{isi.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}</optgroup> : null; })}
        </select>{setTujuan?.target?.lokasi?.length ? <div className="hint">Lokasi ikut: {setTujuan.target.lokasi.join(', ')}</div> : null}</div>
      <div className="field"><label>Nama campaign baru <span className="req">*</span></label><input value={baruC.nama_campaign} maxLength={150} onChange={e => setBaruC({ ...baruC, nama_campaign: e.target.value })} placeholder="mis. bio_leads_des26_reels" /></div>
      <div className="field"><label>Anggaran harian (Rp) <span className="req">*</span></label><input type="number" min="10000" value={baruC.harian} onChange={e => setBaruC({ ...baruC, harian: e.target.value })} />
        <div className="hint">Batas pengaman: {rp(batas)}/hari</div></div>
      <div className="field"><label>Usia</label><div style={{ display: 'flex', gap: 6 }}>
        <input type="number" min="18" max="65" placeholder="ikut contoh" value={baruC.usia_min} onChange={e => setBaruC({ ...baruC, usia_min: e.target.value })} />
        <input type="number" min="18" max="65" placeholder="s.d." value={baruC.usia_maks} onChange={e => setBaruC({ ...baruC, usia_maks: e.target.value })} /></div></div>
      <div className="field"><label>Gender</label><select value={baruC.gender} onChange={e => setBaruC({ ...baruC, gender: e.target.value })}>
        <option value="tetap">Ikut ad set contoh</option><option value="semua">Semua</option><option value="pria">Pria</option><option value="wanita">Wanita</option></select></div>
    </div>)}
    {setTujuan && !contoh && <div className="note">Ad set ini belum punya iklan untuk dijadikan contoh pengaturan.</div>}
    {contoh && <div className="hint">Iklan contoh pengaturan: {contoh.nama}</div>}

    <h3 style={{ margin: '14px 0 6px' }}>4 · Preview & tayang</h3>
    <div className="form-foot">
      <button type="button" className="sort-btn" disabled={!siap || sibuk} onClick={lihatPreview}>{kerja === 'preview' ? 'Menyiapkan preview…' : '👁️ Lihat preview'}</button>
      <button type="button" className="btn btn-primary" style={{ width: 'auto' }} disabled={!siap || sibuk || !prev} onClick={tayang} title={prev ? '' : 'Lihat preview dulu'}>{sibuk ? 'Menayangkan…' : '🚀 Tayangkan'}</button>
      {!prev && <span className="hint">Lihat preview dulu sebelum menayangkan.</span>}
    </div>
    {prev && <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12 }}>{prev.map(p => (
      <div key={p.label} style={{ minWidth: 280 }}><div className="hint" style={{ fontWeight: 700, marginBottom: 4 }}>{p.label}</div>
        {p.html ? <div className="dm-preview" dangerouslySetInnerHTML={{ __html: p.html }} /> : <div className="note">Preview tidak tersedia: {p.galat}</div>}</div>))}</div>}
  </div>);
}

// ===================== POSTING ORGANIK =====================
function TabOrganik({ sibuk, setSibuk, punya }) {
  const [hal, setHal] = useState(null);
  const [page, setPage] = useState('');
  const [ke, setKe] = useState({ fb: true, ig: true });
  const [caption, setCaption] = useState('');
  const [gambar, setGambar] = useState(null);
  const [pos, setPos] = useState(null);
  useEffect(() => { api('/api/digital?bagian=halaman').then(r => { setHal(r.halaman); setPage(r.halaman[0]?.id || ''); }).catch(e => { toast(e.message); setHal([]); }); }, []);
  const muatPos = () => { if (!page) return; setPos(null); api('/api/digital?bagian=organik&page_id=' + page).then(setPos).catch(e => { toast(e.message); setPos({ fb: [], ig: [] }); }); };
  useEffect(muatPos, [page]); // eslint-disable-line
  async function hapusPos(p, di) {
    if (!window.confirm(`HAPUS postingan ${di === 'ig' ? 'Instagram' : 'Facebook'} ini?\n\n"${(p.teks || '(tanpa caption)').slice(0, 120)}"\n\nPostingan hilang dari publik dan tidak bisa dikembalikan.`)) return;
    setSibuk(true);
    try { await kirim('hapus_organik', { page_id: page, id: p.id, di, teks: p.teks }); toast('Postingan dihapus ✅'); muatPos(); } catch (e) { toast(e.message); } finally { setSibuk(false); }
  }
  const daftarPos = (judul, isi, di, galat) => (<div style={{ flex: '1 1 300px', minWidth: 0 }}>
    <h3 style={{ margin: '0 0 6px' }}>{judul}</h3>
    {galat ? <p className="hint">Tidak bisa dimuat: {galat}</p> : !isi.length ? <p className="hint">Belum ada postingan.</p> : isi.map(p => (<div key={p.id} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '7px 0', borderTop: '1px solid var(--line)' }}>
      {p.gambar ? <img src={p.gambar} alt="" style={{ width: 46, height: 46, objectFit: 'cover', borderRadius: 6, flex: 'none', border: '1px solid var(--line)' }} /> : <span style={{ width: 46, height: 46, flex: 'none' }} />}
      <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontSize: 13, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{p.teks || '(tanpa caption)'}</div>
        <span className="hint">{new Date(p.tgl).toLocaleDateString('id-ID')}{p.link ? <> · <a href={p.link} target="_blank" rel="noreferrer">lihat</a></> : null}</span></div>
      <button className="sort-btn" disabled={sibuk} style={{ color: 'var(--red)', padding: '4px 10px', fontSize: 11.5, flex: 'none' }} onClick={() => hapusPos(p, di)}>Hapus</button>
    </div>))}</div>);
  if (!hal) return <div className="loading">Memuat Halaman…</div>;
  if (!hal.length) return <div className="note"><b>Belum ada Halaman Facebook yang bisa diposting dengan token ini.</b> Tugaskan Halaman Bio District / Permai Indah ke System User di Business Settings, dan pastikan token punya izin <code>pages_manage_posts</code>, <code>pages_read_engagement</code>, dan <code>instagram_content_publish</code>.</div>;
  const h = hal.find(x => x.id === page), tujuan = [ke.fb && 'fb', ke.ig && h?.ig && 'ig'].filter(Boolean);
  async function posting() {
    const nama = tujuan.map(t => t === 'fb' ? 'Facebook' : 'Instagram @' + h.ig.nama).join(' dan ');
    if (!window.confirm(`Posting SEKARANG ke ${nama} (${h.nama})?\n\nPostingan langsung tampil ke publik.`)) return;
    setSibuk(true);
    try {
      const r = await kirim('organik', { page_id: page, ke: tujuan, caption, gambar: gambar.data });
      const g = Object.entries(r.gagal || {});
      toast(g.length ? 'Sebagian berhasil. Gagal — ' + g.map(([k, v]) => `${k === 'fb' ? 'Facebook' : 'Instagram'}: ${v}`).join(' · ') : 'Postingan terbit ✅');
      if (!g.length) { setCaption(''); setGambar(null); }
      muatPos();
    } catch (e) { toast(e.message); } finally { setSibuk(false); }
  }
  return (<><div className="card" style={{ marginBottom: 12 }}>
    <h2>Posting organik (langsung terbit)</h2>
    {!punya('pages_manage_posts') && <div className="note">Token belum punya izin <code>pages_manage_posts</code> — posting akan ditolak Meta sampai izinnya ditambahkan.</div>}
    <div className="fu-toolbar">{hal.map(x => <button key={x.id} className={'sort-btn' + (page === x.id ? ' active' : '')} onClick={() => setPage(x.id)}>{x.nama}</button>)}</div>
    <div className="fu-toolbar">
      <label style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={ke.fb} onChange={e => setKe({ ...ke, fb: e.target.checked })} /> Halaman Facebook</label>
      <label style={{ display: 'flex', gap: 6, alignItems: 'center', opacity: h?.ig ? 1 : .5 }}><input type="checkbox" disabled={!h?.ig} checked={ke.ig && !!h?.ig} onChange={e => setKe({ ...ke, ig: e.target.checked })} /> Instagram {h?.ig ? '@' + h.ig.nama : '(belum terhubung ke Halaman ini)'}</label>
    </div>
    <PilihGambar gambar={gambar} setGambar={setGambar} catatan="Satu gambar per postingan. Instagram hanya menerima rasio antara 4:5 (potret) dan 1.91:1 (lanskap). Carousel, Reels & video belum bisa dari sini." />
    <div className="field"><label>Caption</label><textarea rows={7} value={caption} onChange={e => setCaption(e.target.value)} /></div>
    <button className="btn btn-primary" disabled={sibuk || !gambar || !tujuan.length} onClick={posting}>{sibuk ? 'Memposting…' : 'Posting sekarang'}</button>
  </div>
  <div className="card"><h2>Postingan terakhir — {h?.nama}</h2>
    {!pos ? <div className="loading">Memuat postingan…</div> : <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
      {daftarPos('Facebook', pos.fb || [], 'fb', pos.galatFb)}
      {h?.ig ? daftarPos('Instagram @' + h.ig.nama, pos.ig || [], 'ig', pos.galatIg) : null}</div>}
    <p className="hint" style={{ marginTop: 8 }}>Menampilkan 8 postingan terakhir, termasuk yang dibuat di luar CRM. Menghapus postingan Instagram butuh izin <code>instagram_manage_contents</code> di token.</p>
  </div></>);
}

// ===================== ARTIKEL WEBSITE =====================
function TabWeb({ situs, sibuk, setSibuk }) {
  const [proj, setProj] = useState(situs[0]?.project || '');
  const [w, setW] = useState(null);
  const [f, setF] = useState({ judul: '', ringkas: '', isi: '', kategori: '' });
  const [gambar, setGambar] = useState(null);
  const muat = () => { if (!proj) return; setW(null); api('/api/digital?bagian=wp&project=' + encodeURIComponent(proj)).then(setW).catch(e => { toast(e.message); setW({ galat: e.message, artikel: [], kategori: [] }); }); };
  useEffect(muat, [proj]); // eslint-disable-line
  if (!situs.length) return <div className="note"><b>Website belum disambungkan.</b> Isi <code>WP_BIO_URL</code> (mis. https://biodistrictofficial.com), <code>WP_BIO_USER</code>, dan <code>WP_BIO_APP_PASSWORD</code> di Vercel lalu Redeploy.
    Application Password dibuat di WordPress: Users → Profile → Application Passwords.</div>;
  async function simpan(terbit) {
    if (terbit && !window.confirm(`TERBITKAN artikel "${f.judul}" ke website ${proj} sekarang?\n\nArtikel langsung tampil ke publik.`)) return;
    setSibuk(true);
    try { const r = await kirim('wp_post', { project: proj, ...f, gambar: gambar?.data, terbit });
      toast(terbit ? 'Artikel terbit ✅' : 'Tersimpan sebagai draf ✅'); setF({ judul: '', ringkas: '', isi: '', kategori: f.kategori }); setGambar(null); muat(); return r; }
    catch (e) { toast(e.message); } finally { setSibuk(false); }
  }
  async function ubahStatus(a, terbit) {
    if (!window.confirm(`${terbit ? 'TERBITKAN' : 'Tarik kembali jadi draf'}: "${a.judul}"?`)) return;
    setSibuk(true);
    try { await kirim('wp_status', { project: proj, id: a.id, terbit }); toast(terbit ? 'Artikel terbit ✅' : 'Artikel ditarik jadi draf ✅'); muat(); } catch (e) { toast(e.message); } finally { setSibuk(false); }
  }
  async function hapus(a) {
    if (!window.confirm(`HAPUS artikel "${a.judul}"?\n\n${a.status === 'publish' ? 'Artikel ini sedang TERBIT dan akan langsung hilang dari website. ' : ''}Artikel dipindah ke Trash WordPress (masih bisa dipulihkan dari admin WordPress selama 30 hari).`)) return;
    setSibuk(true);
    try { await kirim('wp_hapus', { project: proj, id: a.id }); toast('Artikel dipindah ke Trash ✅'); muat(); } catch (e) { toast(e.message); } finally { setSibuk(false); }
  }
  const siap = f.judul.trim() && f.isi.trim().length >= 50;
  return (<>
    <div className="fu-toolbar">{situs.map(s => <button key={s.project} className={'chip-proyek' + (proj === s.project ? ' active' : '')} onClick={() => setProj(s.project)}>{s.project}</button>)}
      <span className="hint">{situs.find(s => s.project === proj)?.url}</span></div>
    {w?.galat && <div className="note" style={{ borderLeft: '4px solid var(--red)' }}>{w.galat}</div>}
    <div className="card" style={{ marginBottom: 12 }}>
      <h2>Tulis artikel / news</h2>
      <div className="field"><label>Judul <span className="req">*</span></label><input value={f.judul} onChange={e => setF({ ...f, judul: e.target.value })} /></div>
      <div className="field"><label>Ringkasan (1–2 kalimat, tampil di daftar artikel &amp; hasil pencarian)</label><textarea rows={2} value={f.ringkas} onChange={e => setF({ ...f, ringkas: e.target.value })} /></div>
      <div className="field"><label>Isi artikel <span className="req">*</span></label><textarea rows={14} value={f.isi} onChange={e => setF({ ...f, isi: e.target.value })} />
        <div className="hint" style={{ marginTop: 4 }}>Baris kosong = paragraf baru · awali baris dengan <code>## </code> untuk subjudul · awali dengan <code>- </code> untuk butir daftar.</div></div>
      {w?.kategori?.length > 0 && <div className="field"><label>Kategori</label>
        <select value={f.kategori} onChange={e => setF({ ...f, kategori: e.target.value })}><option value="">— bawaan website —</option>{w.kategori.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}</select></div>}
      <PilihGambar gambar={gambar} setGambar={setGambar} catatan="Opsional — menjadi gambar utama artikel." />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" disabled={!siap || sibuk} onClick={() => simpan(false)}>Simpan sebagai draf</button>
        <button className="btn btn-primary" disabled={!siap || sibuk} onClick={() => simpan(true)}>{sibuk ? 'Mengirim…' : 'Terbitkan sekarang'}</button>
      </div>
    </div>
    <div className="card"><h2>Artikel terakhir di website</h2>
      {!w ? <div className="loading">Memuat…</div> : !w.artikel.length ? <p className="hint">Belum ada artikel.</p> :
        w.artikel.map(a => (<div key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '7px 0', borderTop: '1px solid var(--line)' }}>
          <span className={'kp-pill sm ' + (a.status === 'publish' ? 'kp-ok' : 'kp-no')}>{a.status === 'publish' ? 'Terbit' : a.status === 'future' ? 'Terjadwal' : 'Draf'}</span>
          <a href={a.link} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>{a.judul}</a>
          <span className="hint">{new Date(a.tgl).toLocaleDateString('id-ID')}</span>
          {a.status === 'draft' && <button className="sort-btn" disabled={sibuk} onClick={() => ubahStatus(a, true)}>Terbitkan</button>}
          {a.status === 'publish' && <button className="sort-btn" disabled={sibuk} onClick={() => ubahStatus(a, false)}>Tarik jadi draf</button>}
          <button className="sort-btn" disabled={sibuk} style={{ color: 'var(--red)' }} onClick={() => hapus(a)}>Hapus</button>
        </div>))}
    </div>
  </>);
}

// ===================== RIWAYAT & PENGATURAN =====================
function TabAtur({ st, muatStatus, sibuk, jalankan }) {
  const [batas, setBatas] = useState(String(st.batas));
  const [rw, setRw] = useState(null);
  const muat = () => api('/api/digital?bagian=riwayat').then(r => setRw(r.riwayat)).catch(() => setRw([]));
  useEffect(() => { muat(); }, []);
  const cek = (ok, teks) => <div>{ok ? '✅' : '❌'} {teks}</div>;
  const izin = st.izin || [];
  return (<>
    <div className="card" style={{ marginBottom: 12 }}>
      <h2>Batas anggaran harian (pengaman)</h2>
      <p className="hint" style={{ marginBottom: 8 }}>Dari CRM, anggaran harian satu campaign/ad set tidak bisa diisi di atas angka ini, dan campaign/ad set dengan anggaran di atasnya tidak bisa dinyalakan. Gunanya mencegah salah ketik (mis. kelebihan nol).</p>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div className="field" style={{ margin: 0, minWidth: 200 }}><label>Maksimum per hari (Rp)</label><input inputMode="numeric" value={batas} onChange={e => setBatas(e.target.value.replace(/[^0-9]/g, ''))} /></div>
        <button className="btn btn-primary" disabled={sibuk || !Number(batas) || Number(batas) === st.batas}
          onClick={() => jalankan(`Ubah batas anggaran harian menjadi Rp${Number(batas).toLocaleString('id-ID')}?`, 'batas', { harian: Number(batas) }, 'Batas disimpan ✅', () => { muatStatus(); muat(); })}>Simpan batas</button>
      </div></div>
    <div className="card" style={{ marginBottom: 12 }}>
      <h2>Sambungan</h2>
      <div className="ai-cek">
        {cek(st.token && !st.galatToken, <>Token Meta{st.sumberToken ? ' — ' + st.sumberToken : ' — belum dipasang (META_ADS_TOKEN)'}</>)}
        {cek(izin.includes('ads_management'), <><b>ads_management</b> — menyalakan/mematikan, anggaran, target, pasang iklan</>)}
        {cek(izin.includes('pages_manage_posts') && izin.includes('pages_read_engagement'), <><b>pages_manage_posts</b> + <b>pages_read_engagement</b> — posting ke Halaman Facebook</>)}
        {cek(izin.includes('instagram_content_publish'), <><b>instagram_content_publish</b> — posting ke Instagram</>)}
        {cek(st.akun.length > 0, <>Akun iklan: {st.akun.map(a => `${a.project || a.nama} (${a.id})`).join(' · ') || 'belum ada'}</>)}
        {cek(st.wp.length > 0, <>Website: {st.wp.map(s => `${s.project} — ${s.url}`).join(' · ') || 'belum disambungkan (WP_BIO_URL, WP_BIO_USER, WP_BIO_APP_PASSWORD)'}</>)}
      </div></div>
    <div className="card"><h2>Riwayat perubahan (40 terakhir)</h2>
      {!rw ? <div className="loading">Memuat…</div> : !rw.length ? <p className="hint">Belum ada perubahan dari menu ini.</p> :
        rw.map((r, i) => (<div key={i} style={{ padding: '6px 0', borderTop: i ? '1px solid var(--line)' : 'none', fontSize: 13 }}>
          <span className="hint">{new Date(r.waktu).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })} · {r.nama}</span><br />{r.detail}</div>))}
    </div>
  </>);
}
