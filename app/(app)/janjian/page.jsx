'use client';
import FotoKunjungan from '@/components/FotoKunjungan';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Toast, { toast } from '@/components/Toast';
import { api, bukaWA } from '@/components/util';

// ===== Janjian / Appointment visit =====
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const hariDari = t => t ? HARI[new Date(t + 'T00:00:00Z').getUTCDay()] : '';
const tglPanjang = t => t ? `${hariDari(t)}, ${Number(t.slice(8, 10))} ${BULAN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}` : '';
const tglPendek = t => t ? `${hariDari(t).slice(0, 3)} ${Number(t.slice(8, 10))} ${BULAN[Number(t.slice(5, 7)) - 1]}` : '';
const geser = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const jamTitik = j => String(j || '').replace(':', '.');
// Pemilih jam format 24 jam (jam & menit terpisah) — input "time" bawaan browser bisa tampil AM/PM sehingga 13.30 tercatat 01.30
const JAM_OPS = Array.from({ length: 16 }, (_, i) => String(i + 6).padStart(2, '0'));   // 06–21
const MENIT_OPS = ['00', '15', '30', '45'];
function PilihJam({ value, onChange }) {
  const [h, m] = String(value || '').split(':');
  const hh = JAM_OPS.includes(h) ? h : '', mm = MENIT_OPS.includes(m) ? m : (m ? m : '00');
  const ubah = (a, b) => onChange(a ? `${a}:${b || '00'}` : '');
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
      <select value={hh} onChange={e => ubah(e.target.value, mm)} style={{ flex: 1 }} aria-label="Jam">
        <option value="">Jam</option>{JAM_OPS.map(x => <option key={x} value={x}>{x}</option>)}</select>
      <b>.</b>
      <select value={MENIT_OPS.includes(mm) ? mm : '00'} onChange={e => ubah(hh, e.target.value)} style={{ flex: 1 }} aria-label="Menit">
        {MENIT_OPS.map(x => <option key={x} value={x}>{x}</option>)}</select>
    </div>
  );
}
// Jam sekarang dibulatkan ke bawah per 15 menit (untuk isian jam datang)
const jamBulat = j => { const [h, m] = String(j || '10:00').split(':'); return `${h}:${String(Math.floor(Number(m) / 15) * 15).padStart(2, '0')}`; };
// Jam default janjian baru: setengah jam berikutnya (dibulatkan ke 15 menit), dalam rentang 06.00–21.45
function jamBerikut(jamSekarang) {
  const [h, m] = String(jamSekarang || '10:00').split(':').map(Number);
  let t = h * 60 + m + 30; t = Math.ceil(t / 15) * 15;
  if (t < 6 * 60) t = 10 * 60;
  if (t > 21 * 60 + 45) return null;
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}

function Status({ j }) {
  if (j.status === 'Datang') return <span className="kp-pill kp-ok">Datang{j.jam_datang ? ' ' + jamTitik(j.jam_datang) : ''}</span>;
  if (j.status === 'Batal') return <span className="kp-pill kp-no">Batal</span>;
  if (j.perlu_update) return <span className="kp-pill kp-no">Perlu update</span>;
  if (j.reschedule_n) return <span className="kp-pill kp-wait">Reschedule {j.reschedule_n}×</span>;
  return <span className="kp-pill kp-run">Terjadwal</span>;
}

export default function JanjianPage() {
  const [me, setMe] = useState(null);
  const [d, setD] = useState(null);
  const [filter, setFilter] = useState('visitor');
  useEffect(() => { const t = new URLSearchParams(window.location.search).get('tab'); if (['visitor', 'janji', 'update', 'rekap', 'riwayat', 'persales'].includes(t)) setFilter(t === 'terbaru' ? 'riwayat' : t); }, []);
  const [fSales, setFSales] = useState('');
  const [akunSales, setAkunSales] = useState([]); // nama akun Sales aktif — satu-satunya pilihan filter sales
  useEffect(() => { api('/api/settings').then(s => setAkunSales(s.sales || [])).catch(() => {}); }, []);
  const [sheet, setSheet] = useState(null);
  const [fotoSiap, setFotoSiap] = useState({});
  useEffect(() => { api('/api/foto?siap=1').then(setFotoSiap).catch(() => {}); }, []); // { mode: 'baru'|'reschedule'|'batal'|'datang', j, f }
  const [atur, setAtur] = useState(null);
  const [busy, setBusy] = useState(false);
  const muat = () => api('/api/janjian').then(setD).catch(e => toast(e.message));
  useEffect(() => { api('/api/auth/me').then(setMe).catch(() => {}); muat(); }, []);

  const now = d?.now || { tgl: '', jam: '' };
  const rows = (d?.rows || []).filter(r => !fSales || r.sales === fSales);
  const tampil = useMemo(() => {
    if (filter === 'janji') return rows.filter(r => r.jenis !== 'Datang tanpa janji' && (r.tgl === now.tgl || r.perlu_update || (r.tgl > now.tgl && r.tgl <= geser(now.tgl, 7) && r.status === 'Terjadwal')));
    if (filter === 'update') return rows.filter(r => r.perlu_update);
    return rows.filter(r => r.tgl < now.tgl || r.status !== 'Terjadwal').sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam));
  }, [rows, filter, now.tgl]); // eslint-disable-line
  const jml = {
    janji: rows.filter(r => r.jenis !== 'Datang tanpa janji' && r.status === 'Terjadwal' && r.tgl >= now.tgl && r.tgl <= geser(now.tgl, 7) && !r.perlu_update).length,
    update: rows.filter(r => r.perlu_update).length,
  };
  const grup = useMemo(() => {
    const g = {};
    tampil.forEach(r => { const k = r.perlu_update && r.tgl < now.tgl ? 'lewat' : r.tgl; (g[k] = g[k] || []).push(r); });
    return Object.entries(g).sort(([a], [b]) => a === 'lewat' ? -1 : b === 'lewat' ? 1 : filter === 'riwayat' ? b.localeCompare(a) : a.localeCompare(b));
  }, [tampil, now.tgl, filter]);
  const salesList = [...akunSales].sort();
  const pimpinan = me && ['manager', 'ceo'].includes(me.role);
  // Manager, CEO, dan Marcom melihat janji temu semua sales: filter per sales & nama sales tampil di tiap kartu
  const lihatSemua = me && ['manager', 'ceo', 'markom'].includes(me.role);

  function bukaBaru() {
    // Default HARI INI (konsumen sering minta datang di hari yang sama); bila sudah malam → besok pukul 10.00
    const hariIni = now.tgl || new Date().toISOString().slice(0, 10);
    const jb = jamBerikut(now.jam);
    setSheet({ mode: 'baru', f: { lead_code: '', jenis: 'Site visit', lokasi: '', tgl: jb ? hariIni : geser(hariIni, 1), jam: jb || '10:00', peserta: '', catatan: '' } });
  }
  const leadPilih = sheet?.mode === 'baru' ? (d?.leads || []).find(l => l.lead_code === sheet.f.lead_code) : null;
  const opsiLokasi = p => (d?.lokasi?.[p] || []);
  const bentrok = sheet?.mode === 'baru' || sheet?.mode === 'reschedule' || sheet?.mode === 'koreksi'
    ? (d?.rows || []).filter(r => r.status === 'Terjadwal' && r.tgl === sheet.f.tgl && r.sales === (sheet.j?.sales || me?.name) && r.id !== sheet.j?.id) : [];

  async function kirim() {
    const { mode, j, f } = sheet;
    if (mode === 'datang' && fotoSiap[j.project] && !f.foto) return toast('Lampirkan foto kunjungan dulu');
    setBusy(true);
    try {
      if (mode === 'baru') await api('/api/janjian', { method: 'POST', body: JSON.stringify(f) });
      else await api('/api/janjian', { method: 'PATCH', body: JSON.stringify({ aksi: mode, id: j.id, ...f, foto: f.foto ? { data: f.foto.data } : undefined }) });
      toast({ baru: 'Janjian disimpan — status lead jadi Appointment', reschedule: 'Jadwal baru disimpan', koreksi: 'Janjian dikoreksi', batal: 'Pembatalan dicatat', datang: 'Hasil visit disimpan — status lead jadi Site Visit' }[mode]);
      setSheet(null); await muat();
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  const setF = patch => setSheet({ ...sheet, f: { ...sheet.f, ...patch } });
  useEffect(() => {
    if (!sheet) return;
    const esc = e => { if (e.key === 'Escape' && !busy) setSheet(null); };
    document.addEventListener('keydown', esc);
    const lama = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = lama; };
  }, [sheet, busy]);

  return (
    <>
      <Toast />
      <div className="page-head"><div><h1>Janjian &amp; Visitor</h1>
        <div className="sub">Daily visitor marketing gallery dan janji temu konsumen — buat janji, reschedule, batal, catat kedatangan</div></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {me?.role === 'manager' && <button className="sort-btn" onClick={() => setAtur(JSON.parse(JSON.stringify(d?.lokasi || {})))}>⚙ Lokasi per project</button>}
          {me && me.role !== 'admin' && <button className="btn btn-primary" onClick={bukaBaru}>+ Janjian baru</button>}
        </div>
      </div>

      {atur && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h3 style={{ marginTop: 0 }}>Pilihan lokasi janjian per project <span className="hint">(satu lokasi per baris)</span></h3>
          <div className="form-grid">{Object.keys(atur).map(p => (
            <div className="field" key={p}><label>{p}</label><textarea rows={4} value={(atur[p] || []).join('\n')} onChange={e => setAtur({ ...atur, [p]: e.target.value.split('\n') })} /></div>))}</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button className="btn btn-primary" onClick={async () => { try { await api('/api/janjian', { method: 'PATCH', body: JSON.stringify({ aksi: 'atur_lokasi', data: atur }) }); toast('Lokasi disimpan'); setAtur(null); muat(); } catch (e) { toast(e.message); } }}>Simpan</button>
            <button className="sort-btn" onClick={() => setAtur(null)}>Batal</button>
          </div>
        </div>)}

      {/* Form aksi tampil sebagai jendela di tengah layar — dulu muncul di paling atas halaman,
          sehingga saat tombol Datang/Reschedule/Batal di bawah diklik, formnya tidak terlihat (terkesan tombol tidak berfungsi) */}
      {sheet && (
        <div onClick={e => { if (e.target === e.currentTarget && !busy) setSheet(null); }}
          style={{ position: 'fixed', inset: 0, zIndex: 98, background: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflowY: 'auto', padding: 'max(16px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom))' }}>
        <div className="card jj-sheet" role="dialog" aria-modal="true" style={{ width: 'min(720px, 100%)', margin: '24px 0' }}>
          {sheet.mode === 'baru' && (<>
            <h3 style={{ marginTop: 0 }}>Janjian visit baru</h3>
            <div className="form-grid">
              <div className="field full"><label>Lead</label>
                <select value={sheet.f.lead_code} onChange={e => { const l = (d.leads || []).find(x => x.lead_code === e.target.value); setF({ lead_code: e.target.value, lokasi: l ? (opsiLokasi(l.project)[0] || '') : '' }); }}>
                  <option value="">{me?.role === 'sales' ? '— pilih lead aktif Anda —' : '— pilih lead —'}</option>{(d.leads || []).map(l => <option key={l.lead_code} value={l.lead_code}>{l.lead_code} — {l.nama}{l.sales && me?.role !== 'sales' ? ' · ' + l.sales : ''} ({l.status})</option>)}</select>
                {leadPilih && <span className="hint">{leadPilih.project} · status sekarang {leadPilih.status}</span>}</div>
              <div className="field"><label>Jenis janjian</label>
                <select value={sheet.f.jenis} onChange={e => setF({ jenis: e.target.value, lokasi: e.target.value === 'Online meeting' ? 'Online' : e.target.value === 'Ketemu di luar' ? '' : (opsiLokasi(leadPilih?.project)[0] || '') })}>
                  {(d.JENIS || []).map(x => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label>Lokasi</label>
                {sheet.f.jenis === 'Ketemu di luar'
                  ? <input value={sheet.f.lokasi} onChange={e => setF({ lokasi: e.target.value })} placeholder="mis. kantor konsumen / kafe" />
                  : sheet.f.jenis === 'Online meeting'
                    ? <input value={sheet.f.lokasi} onChange={e => setF({ lokasi: e.target.value })} placeholder="Online (Zoom / Meet / video call WA)" />
                    : <select value={sheet.f.lokasi} onChange={e => setF({ lokasi: e.target.value })}>
                        <option value="">— pilih —</option>{opsiLokasi(leadPilih?.project).map(x => <option key={x}>{x}</option>)}</select>}
                {!leadPilih && sheet.f.jenis !== 'Ketemu di luar' && sheet.f.jenis !== 'Online meeting' && <span className="hint">Pilih lead dulu — lokasi mengikuti project lead</span>}</div>
              <div className="field"><label>Tanggal</label><input type="date" min={now.tgl || undefined} value={sheet.f.tgl} onChange={e => setF({ tgl: e.target.value })} />
                <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button type="button" className={'sort-btn' + (sheet.f.tgl === now.tgl ? ' active' : '')} onClick={() => setF({ tgl: now.tgl })}>Hari ini</button>
                  <button type="button" className={'sort-btn' + (sheet.f.tgl === geser(now.tgl, 1) ? ' active' : '')} onClick={() => setF({ tgl: geser(now.tgl, 1) })}>Besok</button></span></div>
              <div className="field"><label>Jam <span className="hint">(24 jam)</span></label><PilihJam value={sheet.f.jam} onChange={v => setF({ jam: v })} /></div>
              <div className="field full"><b className="jj-waktu">{tglPanjang(sheet.f.tgl)}{sheet.f.jam ? ' · pukul ' + jamTitik(sheet.f.jam) : ''}</b>
                {bentrok.length > 0 && <span className="hint" style={{ color: 'var(--brass-deep)' }}>Anda sudah punya {bentrok.length} janjian di hari itu ({bentrok.map(x => jamTitik(x.jam)).join(', ')})</span>}</div>
              <div className="field"><label>Yang datang</label><input value={sheet.f.peserta} onChange={e => setF({ peserta: e.target.value })} placeholder="mis. konsumen + pasangan" /></div>
              <div className="field"><label>Catatan</label><input value={sheet.f.catatan} onChange={e => setF({ catatan: e.target.value })} placeholder="mis. mau lihat Tipe B hoek" /></div>
            </div>
            <div className="note" style={{ margin: '10px 0' }}>Setelah disimpan, status lead otomatis menjadi <b>Appointment</b>, janjian masuk riwayat follow up, pengingat muncul di lonceng H-1 &amp; hari H, dan tampil di beranda Manager &amp; CEO.</div>
          </>)}

          {sheet.mode === 'reschedule' && (<>
            <h3 style={{ marginTop: 0 }}>Reschedule janjian · {sheet.j.nama}</h3>
            <div className="jj-lama">Jadwal lama: <s>{tglPanjang(sheet.j.tgl)} · {jamTitik(sheet.j.jam)}</s></div>
            <div className="form-grid">
              <div className="field"><label>Tanggal baru</label><input type="date" min={now.tgl || undefined} value={sheet.f.tgl} onChange={e => setF({ tgl: e.target.value })} /></div>
              <div className="field"><label>Jam baru <span className="hint">(24 jam)</span></label><PilihJam value={sheet.f.jam} onChange={v => setF({ jam: v })} /></div>
              <div className="field full"><b className="jj-waktu">{tglPanjang(sheet.f.tgl)}{sheet.f.jam ? ' · pukul ' + jamTitik(sheet.f.jam) : ''}</b>
                {bentrok.length > 0 && <span className="hint" style={{ color: 'var(--brass-deep)' }}>Sudah ada {bentrok.length} janjian lain di hari itu ({bentrok.map(x => jamTitik(x.jam)).join(', ')})</span>}</div>
              <div className="field full"><label>Alasan reschedule</label><textarea rows={2} value={sheet.f.alasan} onChange={e => setF({ alasan: e.target.value })} placeholder="tulis alasan dari konsumen / sales" /></div>
            </div>
          </>)}

          {sheet.mode === 'koreksi' && (<>
            <h3 style={{ marginTop: 0 }}>Koreksi janjian · {sheet.j.nama}</h3>
            <div className="jj-lama">Tercatat: <s>{tglPanjang(sheet.j.tgl)} · {jamTitik(sheet.j.jam)}</s> · {sheet.j.jenis}</div>
            <div className="form-grid">
              <div className="field"><label>Tanggal</label><input type="date" min={now.tgl || undefined} value={sheet.f.tgl} onChange={e => setF({ tgl: e.target.value })} />
                <span style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  <button type="button" className={'sort-btn' + (sheet.f.tgl === now.tgl ? ' active' : '')} onClick={() => setF({ tgl: now.tgl })}>Hari ini</button>
                  <button type="button" className={'sort-btn' + (sheet.f.tgl === geser(now.tgl, 1) ? ' active' : '')} onClick={() => setF({ tgl: geser(now.tgl, 1) })}>Besok</button></span></div>
              <div className="field"><label>Jam <span className="hint">(24 jam)</span></label><PilihJam value={sheet.f.jam} onChange={v => setF({ jam: v })} /></div>
              <div className="field"><label>Jenis janjian</label>
                <select value={sheet.f.jenis} onChange={e => setF({ jenis: e.target.value })}>{(d.JENIS || []).map(x => <option key={x}>{x}</option>)}</select></div>
              <div className="field"><label>Lokasi</label>
                {opsiLokasi(sheet.j.project).length && !['Online meeting', 'Ketemu di luar'].includes(sheet.f.jenis)
                  ? <select value={sheet.f.lokasi} onChange={e => setF({ lokasi: e.target.value })}>{[...new Set([sheet.f.lokasi, ...opsiLokasi(sheet.j.project)].filter(Boolean))].map(x => <option key={x}>{x}</option>)}</select>
                  : <input value={sheet.f.lokasi} onChange={e => setF({ lokasi: e.target.value })} />}</div>
              <div className="field full"><b className="jj-waktu">{tglPanjang(sheet.f.tgl)}{sheet.f.jam ? ' · pukul ' + jamTitik(sheet.f.jam) : ''}</b>
                {bentrok.length > 0 && <span className="hint" style={{ color: 'var(--brass-deep)' }}>Sudah ada {bentrok.length} janjian lain di hari itu ({bentrok.map(x => jamTitik(x.jam)).join(', ')})</span>}</div>
              <div className="field"><label>Yang datang</label><input value={sheet.f.peserta} onChange={e => setF({ peserta: e.target.value })} /></div>
              <div className="field"><label>Catatan</label><input value={sheet.f.catatan} onChange={e => setF({ catatan: e.target.value })} /></div>
            </div>
            <div className="note" style={{ margin: '10px 0' }}>Untuk membetulkan salah input — <b>tidak dihitung reschedule</b>. Hanya bisa dalam 3 jam sejak janjian dibuat; setelah itu gunakan Reschedule.</div>
          </>)}

          {sheet.mode === 'batal' && (<>
            <h3 style={{ marginTop: 0 }}>Batal datang · {sheet.j.nama}</h3>
            <div className="jj-lama">{tglPanjang(sheet.j.tgl)} · {jamTitik(sheet.j.jam)} · {sheet.j.jenis}</div>
            <div className="form-grid">
              <div className="field full"><label>Alasan batal</label><textarea rows={2} value={sheet.f.alasan} onChange={e => setF({ alasan: e.target.value })} placeholder="tulis alasan konsumen batal datang" /></div>
              <div className="field full"><label>Lanjutan lead</label>
                <div className="kp-seg"><button aria-pressed={sheet.f.lanjut !== 'drop'} onClick={() => setF({ lanjut: 'fu' })}>Tetap follow up</button><button aria-pressed={sheet.f.lanjut === 'drop'} onClick={() => setF({ lanjut: 'drop' })}>Tandai Drop</button></div></div>
            </div>
          </>)}

          {sheet.mode === 'datang' && (<>
            <h3 style={{ marginTop: 0 }}>Konsumen datang ✓ · {sheet.j.nama}</h3>
            <div className="jj-lama">{tglPanjang(sheet.j.tgl)} · {jamTitik(sheet.j.jam)} · {sheet.j.jenis}</div>
            {sheet.j.tgl > now.tgl && <div className="note" style={{ margin: '8px 0' }}>Konsumen datang <b>lebih awal</b> dari jadwal — kunjungan dicatat hari ini ({tglPanjang(now.tgl)}).</div>}
            <div className="form-grid">
              <div className="field"><label>Jam datang <span className="hint">(24 jam)</span></label><PilihJam value={sheet.f.jam_datang} onChange={v => setF({ jam_datang: v })} /></div>
              <div className="field"><label>Unit dilihat</label><input value={sheet.f.unit_dilihat} onChange={e => setF({ unit_dilihat: e.target.value })} placeholder="mis. Tipe B hoek" /></div>
              <div className="field full"><label>Hasil visit</label>
                <div className="kp-seg">{(d.HASIL || []).map(x => <button key={x} aria-pressed={sheet.f.hasil === x} onClick={() => setF({ hasil: x })}>{x}</button>)}</div></div>
              <div className="field full"><label>Catatan</label><textarea rows={2} value={sheet.f.catatan} onChange={e => setF({ catatan: e.target.value })} /></div>
              <FotoKunjungan nilai={sheet.f.foto} onUbah={v => setF({ foto: v })} wajib={!!fotoSiap[sheet.j.project]} ket={fotoSiap[sheet.j.project] ? undefined : 'Opsional — penyimpanan foto project ini belum dipasang.'} />
            </div>
            <div className="note" style={{ margin: '10px 0' }}>Status lead otomatis menjadi <b>Site Visit</b>; catatan masuk riwayat follow up.</div>
          </>)}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <button className="btn btn-primary" disabled={busy} onClick={kirim} style={sheet.mode === 'batal' ? { background: 'var(--red)' } : undefined}>
              {{ baru: 'Simpan janjian', reschedule: 'Simpan jadwal baru', koreksi: 'Simpan koreksi', batal: 'Simpan pembatalan', datang: 'Simpan hasil visit' }[sheet.mode]}</button>
            <button className="sort-btn" onClick={() => setSheet(null)}>Tutup</button>
          </div>
        </div>
        </div>)}

      <div className="fu-toolbar">
        {[['visitor', 'Daily visitor'], ['janji', 'Janji temu'], ['update', 'Perlu update'], ['riwayat', 'Riwayat & update'], ...(lihatSemua ? [['persales', 'Per sales']] : []), ['rekap', 'Rekap visitor']].map(([k, l]) => (
          <button key={k} className={'sort-btn tab-utama' + (filter === k ? ' active' : '')} onClick={() => setFilter(k)} style={k === 'update' && jml.update ? { color: filter === k ? undefined : 'var(--red)' } : undefined}>
            {l}{jml[k] != null ? ` (${jml[k]})` : ''}</button>))}
        {lihatSemua && <select className="sort-filter" value={fSales} onChange={e => setFSales(e.target.value)}><option value="">Semua sales</option>{salesList.map(s => <option key={s}>{s}</option>)}</select>}
      </div>

      {filter === 'visitor' && <TabVisitor me={me} fSales={fSales} />}
      {filter === 'rekap' && <TabRekap mode={filter} fSales={fSales} me={me} />}
      {filter === 'riwayat' && <TabRiwayat me={me} fSales={fSales} />}
      {filter === 'persales' && lihatSemua && <TabPerSales fSales={fSales} />}
      {['visitor', 'rekap', 'riwayat', 'persales'].includes(filter) ? null : !d ? <div className="loading">Memuat…</div> : !grup.length ? <p className="hint">Tidak ada janjian di kelompok ini.</p> : grup.map(([k, list]) => (
        <div key={k} className="jj-grup">
          <div className="jj-hari">{k === 'lewat' ? 'Lewat & belum di-update' : (k === now.tgl ? 'Hari ini · ' : k === geser(now.tgl, 1) ? 'Besok · ' : '') + tglPanjang(k)}</div>
          {list.map(j => (
            <div key={j.id} className={'jj-card' + (j.perlu_update ? ' telat' : '')}>
              <div className="jj-jam">{jamTitik(j.jam)}<span>{j.perlu_update ? 'lewat' : tglPendek(j.tgl).slice(0, 3)}</span></div>
              <div className="jj-isi">
                <div className="bd-head"><Link href={'/leads?lead=' + encodeURIComponent(j.lead_code)} className="jj-nama" title="Buka riwayat lead">{j.nama || j.lead_code} ›</Link><Status j={j} /></div>
                {/* Asal lead: kode, sumber, campaign, penginput, status — klik nama untuk riwayat lengkap */}
                <div className="jj-asal">
                  <Link href={'/leads?lead=' + encodeURIComponent(j.lead_code)}>{j.lead_code}</Link>
                  {[[j.lead_sumber, j.lead_walkin ? 'via ' + j.lead_walkin : '', j.lead_sumber_detail ? '(' + j.lead_sumber_detail + ')' : ''].filter(Boolean).join(' '), j.lead_campaign ? 'campaign ' + j.lead_campaign : '',
                    j.penginput ? 'diinput ' + j.penginput + (j.penginput_role === 'markom' ? ' (Marcom)' : j.penginput_role === 'sales' ? ' (Sales)' : j.penginput_role === 'manager' ? ' (Manager)' : '') : '',
                    j.lead_tgl ? 'masuk ' + tglPendek(j.lead_tgl) : '', j.lead_status ? 'status ' + j.lead_status : ''].filter(Boolean).map(x => <span key={x}> · {x}</span>)}
                </div>
                <div className="hint">{[j.jenis, j.lokasi, j.project, lihatSemua ? 'Sales: ' + (j.sales || '-') : '', j.peserta].filter(Boolean).join(' · ')}</div>
                {j.perlu_update && <div className="jj-ket merah">Jam janjian sudah lewat — isi hasilnya: datang, reschedule, atau batal</div>}
                {j.reschedule_n > 0 && j.status === 'Terjadwal' && (() => { const r = (j.log || []).find(x => x.aksi === 'Reschedule'); return r ? <div className="jj-ket emas">{r.isi}</div> : null; })()}
                {j.status === 'Batal' && <div className="jj-ket merah">Alasan: {j.batal_alasan}{j.lanjut === 'drop' ? ' · lead Drop' : ' · tetap follow up'}</div>}
                {j.status === 'Datang' && <div className="jj-ket hijau">{[j.unit_dilihat, j.hasil, j.hasil_catatan].filter(Boolean).join(' · ') || 'Konsumen datang'}</div>}
                {(j.agentDetail || []).length > 0 && <div className="hint" style={{ marginTop: 4 }}><KetAgent list={j.agentDetail} /></div>}
                {j.catatan && j.status === 'Terjadwal' && <div className="hint">Catatan: {j.catatan}</div>}
                {j.status === 'Terjadwal' && (me?.role === 'sales' || me?.role === 'manager' || me?.role === 'ceo') && (
                  <div className="jj-aksi">
                    <button className="d" onClick={() => setSheet({ mode: 'datang', j, f: { jam_datang: j.tgl >= now.tgl ? jamBulat(now.jam) : j.jam, unit_dilihat: '', hasil: '', catatan: '' } })}>Datang</button>
                    {j.bisa_koreksi && <button onClick={() => setSheet({ mode: 'koreksi', j, f: { tgl: j.tgl < now.tgl ? now.tgl : j.tgl, jam: j.jam, jenis: j.jenis, lokasi: j.lokasi, peserta: j.peserta || '', catatan: j.catatan || '' } })}>✎ Koreksi</button>}
                    <button onClick={() => setSheet({ mode: 'reschedule', j, f: { tgl: j.tgl, jam: j.jam, alasan: '' } })}>Reschedule</button>
                    <button onClick={() => setSheet({ mode: 'batal', j, f: { alasan: '', lanjut: 'fu' } })}>Batal</button>
                    {j.wa && <button onClick={() => bukaWA(j.wa, `Halo ${j.nama || ''}, mengingatkan janjian ${j.jenis.toLowerCase()} ${tglPanjang(j.tgl)} pukul ${jamTitik(j.jam)} di ${j.lokasi}. Sampai bertemu 🙏`)}>Ingatkan via WA</button>}
                  </div>)}
                {(j.log || []).length > 1 && <details className="jj-log"><summary>Riwayat ({j.log.length})</summary>
                  {j.log.map((x, i) => <div key={i}><b>{x.aksi}</b> · {new Date(x.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {x.oleh}<div className="hint">{x.isi}</div></div>)}</details>}
              </div>
            </div>))}
        </div>))}
    </>
  );
}

// ===== Tab Daily visitor =====
const WARNA_ST = { Booking: 'kp-done', Reserved: 'kp-ok', Datang: 'kp-ok', 'Walk in': 'kp-wait', 'Akan datang': 'kp-run', 'Perlu update': 'kp-no' };
function TabVisitor({ me, fSales }) {
  const [tgl, setTgl] = useState('');
  const [v, setV] = useState(null);
  const [catat, setCatat] = useState(null);
  const [leadsAll, setLeadsAll] = useState(null);
  const [busy, setBusy] = useState(false);
  const muat = (t = tgl) => api('/api/janjian?visitor=' + (t || 'hari')).then(x => { setV(x); if (!t) setTgl(x.tgl); }).catch(e => toast(e.message));
  useEffect(() => { muat(); }, []); // eslint-disable-line
  const ganti = t => { setTgl(t); setV(null); muat(t); };
  const rows = (v?.rows || []).filter(r => !fSales || r.sales === fSales);
  const datang = rows.filter(r => r.hitung);
  const rk = { total: datang.length, janji: datang.filter(r => r.kategori === 'janji').length, walkin: datang.filter(r => r.kategori === 'walkin').length,
    tanpa: datang.filter(r => r.kategori === 'tanpa').length, trx: datang.filter(r => r.kategori === 'trx').length,
    akan: rows.filter(r => !r.hitung && r.status === 'Akan datang').length, update: rows.filter(r => !r.hitung && r.status === 'Perlu update').length };
  const maks = Math.max(1, ...(v?.spark || []).map(x => x.n));
  const bukaCatat = async () => {
    setCatat({ lead_code: '', jam_datang: v?.now?.jam || '', unit_dilihat: '', catatan: '' });
    if (me?.role !== 'sales' && !leadsAll) api('/api/leads').then(ls => setLeadsAll(ls.filter(l => !['Closing', 'Drop', 'Lost', 'Batal'].includes(l.status)))).catch(() => setLeadsAll([]));
  };
  const pilihan = me?.role === 'sales' ? (v?.leads || []) : (leadsAll || []);
  const hariIni = v && tgl === v.now?.tgl;
  return (<>
    <div className="jj-kpi">
      <div className="card"><span className="hint">Visitor {hariIni ? 'hari ini' : tglPendek(tgl)}</span><b className="jj-besar">{rk.total}</b>
        <div className="bd-chips kp">{rk.janji ? <span className="kp-pill sm kp-ok">{rk.janji} janji temu</span> : null}{rk.walkin ? <span className="kp-pill sm kp-wait">{rk.walkin} walk in</span> : null}
          {rk.tanpa ? <span className="kp-pill sm kp-wait">{rk.tanpa} tanpa janji</span> : null}{rk.trx ? <span className="kp-pill sm kp-done">{rk.trx} Reserved/Booking</span> : null}{rk.agent ? <span className="kp-pill sm kp-ok">{rk.agent} dari agent</span> : null}</div></div>
      <div className="card"><span className="hint">Akan datang</span><b className="jj-besar">{rk.akan}</b><span className="hint">janji temu yang belum tiba</span></div>
      <div className="card"><span className="hint">Perlu update</span><b className="jj-besar" style={{ color: rk.update ? 'var(--red)' : undefined }}>{rk.update}</b><span className="hint">jam lewat, hasil belum diisi</span></div>
      <div className="card"><span className="hint">7 hari terakhir</span>
        <div className="bd-spark">{(v?.spark || []).map(x => <i key={x.tgl} title={`${x.hari} ${x.tgl.slice(8, 10)}/${x.tgl.slice(5, 7)}: ${x.n}`} style={{ height: Math.max(6, Math.round(x.n / maks * 100)) + '%', background: ['Sabtu', 'Minggu'].includes(x.hari) ? 'var(--gold)' : 'var(--green)' }} />)}</div>
        <span className="hint">{(v?.spark || []).reduce((a, x) => a + x.n, 0)} visitor</span></div>
    </div>

    <div className="card" style={{ marginTop: 12 }}>
      <div className="bd-head" style={{ flexWrap: 'wrap', gap: 8 }}><h3 style={{ margin: 0 }}>Daily visitor · {tglPanjang(tgl)}</h3>
        <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="sort-btn" onClick={() => ganti(geser(tgl, -1))}>‹ Sebelumnya</button>
          {!hariIni && v && <button className="sort-btn" onClick={() => ganti(v.now.tgl)}>Hari ini</button>}
          {!hariIni && <button className="sort-btn" onClick={() => ganti(geser(tgl, 1))}>Berikutnya ›</button>}
          <input type="date" className="sort-filter" value={tgl} onChange={e => e.target.value && ganti(e.target.value)} style={{ width: 'auto' }} />
          {hariIni && me && me.role !== 'admin' && <button className="btn btn-primary" style={{ width: 'auto', padding: '9px 14px' }} onClick={bukaCatat}>+ Catat visitor tanpa janji temu</button>}
        </span></div>

      {catat && (<div className="jj-sheet card" style={{ margin: '10px 0' }}>
        <h3 style={{ marginTop: 0 }}>Visitor datang tanpa janji temu</h3>
        <div className="form-grid">
          <div className="field full"><label>Lead</label><select value={catat.lead_code} onChange={e => setCatat({ ...catat, lead_code: e.target.value })}>
            <option value="">{pilihan.length || me?.role === 'sales' ? '— pilih lead —' : 'Memuat lead…'}</option>
            {pilihan.map(l => <option key={l.lead_code} value={l.lead_code}>{l.lead_code} — {l.nama}{l.sales && me?.role !== 'sales' ? ' · ' + l.sales : ''} ({l.status})</option>)}</select>
            <span className="hint">Walk In yang diinput di Form Input — lead baru maupun nomor yang sudah terdaftar — otomatis tercatat, tidak perlu dicatat di sini.</span></div>
          <div className="field"><label>Jam datang</label><input type="time" value={catat.jam_datang} onChange={e => setCatat({ ...catat, jam_datang: e.target.value })} /></div>
          <div className="field"><label>Unit dilihat</label><input value={catat.unit_dilihat} onChange={e => setCatat({ ...catat, unit_dilihat: e.target.value })} placeholder="mis. Tipe B hoek" /></div>
          <div className="field full"><label>Catatan</label><input value={catat.catatan} onChange={e => setCatat({ ...catat, catatan: e.target.value })} placeholder="hasil kunjungan" /></div>
        </div>
        <div className="note" style={{ margin: '10px 0' }}>Status lead otomatis menjadi <b>Site Visit</b> dan tercatat di riwayat follow up.</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" style={{ width: 'auto' }} disabled={busy || !catat.lead_code} onClick={async () => {
            setBusy(true);
            try { await api('/api/janjian', { method: 'POST', body: JSON.stringify({ aksi: 'visitor', ...catat }) }); toast('Visitor dicatat'); setCatat(null); muat(); }
            catch (e) { toast(e.message); } finally { setBusy(false); }
          }}>Simpan visitor</button>
          <button className="sort-btn" onClick={() => setCatat(null)}>Batal</button>
        </div></div>)}

      {!v ? <div className="loading">Memuat…</div> : rows.length ? (
        <div className="tbl-wrap tbl-compact jj-vtbl"><table>
          <thead><tr><th>Jam</th><th>Visitor</th><th>Sales</th><th>Asal kedatangan</th><th>Lead (sumber · campaign)</th><th>Catatan / hasil</th><th>Status</th></tr></thead>
          <tbody>{rows.map(r => (<tr key={r.tgl + r.lead_code}>
            <td data-label="Jam"><b>{jamTitik(r.jam) || '—'}</b></td>
            <td data-label="Visitor"><Link href={'/leads?lead=' + encodeURIComponent(r.lead_code)} className="jj-nama">{r.nama || r.lead_code}</Link><span className="sub2">{r.lead_code}</span></td>
            <td data-label="Sales">{r.sales || '—'}</td>
            <td data-label="Asal kedatangan">{r.asalTeks}</td>
            <td data-label="Lead">{[r.sumber, r.walkin_info ? 'via ' + r.walkin_info : '', r.campaign].filter(Boolean).join(' · ') || '—'}</td>
            <td data-label="Catatan / hasil">{r.catatanTeks || '—'}</td>
            <td data-label="Status"><span className={'kp-pill sm ' + (WARNA_ST[r.status] || 'kp-run')} style={{ whiteSpace: 'nowrap' }}>{r.status}</span>
              {me?.role === 'manager' && r.janjianId && r.kategori !== 'trx' && r.kategori !== 'walkin' && <button className="sort-btn" style={{ marginLeft: 6, padding: '2px 8px' }} title="Hapus catatan janji temu / kedatangan ini (salah catat)"
                onClick={async () => { if (!confirm(`Hapus catatan kedatangan ${r.nama || r.lead_code} pada ${tglPendek(r.tgl)}?\nDipakai bila tercatat keliru. Tidak bisa dibatalkan.`)) return;
                  try { await api('/api/janjian?id=' + r.janjianId, { method: 'DELETE' }); toast('Catatan dihapus'); muat(); } catch (e) { toast(e.message); } }}>🗑</button>}</td>
          </tr>))}</tbody></table></div>)
        : <p className="hint" style={{ marginTop: 10 }}>Belum ada visitor maupun janji temu di tanggal ini.</p>}
      <p className="hint" style={{ marginTop: 8 }}>Visitor = janji temu yang datang, lead baru Walk In, datang tanpa janji, dan konsumen Reserved/Booking hari itu. Satu orang dihitung sekali per hari.</p>
    </div>
  </>);
}

// ===== Tab Rekap visitor per periode (+ mode Update terbaru) =====
const geserT = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const akhirBln = b => { const [y, m] = b.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const mundurBln = (b, n) => { let [y, m] = b.split('-').map(Number); m -= n; while (m < 1) { m += 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
const hariIniWIB = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
function periodeCepat(k) {
  const kini = hariIniWIB(), b = kini.slice(0, 7), senin = geserT(kini, -((new Date(kini + 'T00:00:00Z').getUTCDay() + 6) % 7));
  if (k === 'bulan-ini') return [b + '-01', kini];
  if (k === 'bulan-lalu') { const l = mundurBln(b, 1); return [l + '-01', akhirBln(l)]; }
  if (k === 'minggu-ini') return [senin, kini];
  if (k === 'minggu-lalu') return [geserT(senin, -7), geserT(senin, -1)];
  if (k === '30-hari') return [geserT(kini, -29), kini];
  if (k === '90-hari') return [geserT(kini, -89), kini];
  if (k === 'tahun-ini') return [b.slice(0, 4) + '-01-01', kini];
  if (/^bln:/.test(k)) { const x = k.slice(4), a = akhirBln(x); return [x + '-01', a > kini ? kini : a]; }
  return null;
}
const PILIH_PER = [['bulan-ini', 'Bulan ini'], ['bulan-lalu', 'Bulan lalu'], ['minggu-ini', 'Minggu ini'], ['minggu-lalu', 'Minggu lalu'], ['30-hari', '30 hari terakhir'], ['90-hari', '90 hari terakhir'], ['tahun-ini', 'Tahun ini']];
const PROYEK_JJ = [['BIO DISTRICT', 'Bio District'], ['PERMAI INDAH', 'Permai Indah']];
const labelKat = k => k === 'janji' ? 'Janji temu' : k === 'walkin' ? 'Walk in' : k === 'tanpa' ? 'Tanpa janji' : 'Resv/Book';
const tglPanjangR = t => t ? `${Number(t.slice(8, 10))} ${BULAN[Number(t.slice(5, 7)) - 1]} ${t.slice(0, 4)}` : '';

function TabRekap({ mode, fSales, me }) {
  const [d, setD] = useState(null);
  const [pilih, setPilih] = useState('bulan-ini');
  const [per, setPer] = useState(() => periodeCepat('bulan-ini'));
  const [proj, setProj] = useState('');
  const [fKat, setFKat] = useState('');
  useEffect(() => { setD(null); api(`/api/janjian?rekap=1&dari=${per[0]}&sampai=${per[1]}${proj ? '&project=' + encodeURIComponent(proj) : ''}`).then(setD).catch(e => toast(e.message)); }, [per[0], per[1], proj]); // eslint-disable-line
  const kini = hariIniWIB();
  const ubahTgl = (i, v) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return; const x = [...per]; x[i] = v > kini ? kini : v; if (x[0] > x[1]) { if (i === 0) x[1] = x[0]; else x[0] = x[1]; } setPer(x); setPilih('rentang'); };
  const projBoleh = PROYEK_JJ.filter(([p]) => !me?.projects || me.projects.includes(p));
  // Pilihan periode & project dalam satu baris ringkas (bergeser ke samping bila layar sempit)
  const kecil = { padding: '4px 6px', fontSize: 13, height: 32, minWidth: 0 };
  const kontrol = (<div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'row', flexWrap: 'nowrap', gap: 6, alignItems: 'center', overflowX: 'auto', whiteSpace: 'nowrap', paddingBottom: 2 }}>
    <span className="hint" style={{ fontWeight: 700 }}>Periode</span>
    <select className="sort-filter" style={kecil} value={pilih} onChange={e => { const k = e.target.value; setPilih(k); const p = periodeCepat(k); if (p) setPer(p); }}>
      {PILIH_PER.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      <optgroup label="Per bulan">{Array.from({ length: 12 }, (_, i) => mundurBln(kini.slice(0, 7), i)).map(b => <option key={b} value={'bln:' + b}>{NAMA_BLN[Number(b.slice(5, 7)) - 1]} {b.slice(0, 4)}</option>)}</optgroup>
      <option value="rentang">Rentang tanggal…</option></select>
    <input type="date" style={{ ...kecil, width: 132 }} value={per[0]} max={kini} onChange={e => ubahTgl(0, e.target.value)} /><span className="hint">s.d.</span><input type="date" style={{ ...kecil, width: 132 }} value={per[1]} min={per[0]} max={kini} onChange={e => ubahTgl(1, e.target.value)} />
    {projBoleh.length > 1 && <select className="sort-filter" style={kecil} value={proj} onChange={e => setProj(e.target.value)}><option value="">Semua project</option>{projBoleh.map(([p, n]) => <option key={p} value={p}>{n}</option>)}</select>}
    {d && mode !== 'terbaru' && <button className="sort-btn" style={{ marginLeft: 'auto', ...kecil, padding: '4px 10px' }} onClick={() => unduhCsv(d, fSales, fKat)}>⬇ Excel (CSV)</button>}
  </div>);
  if (!d) return <div className="jj-rekap">{kontrol}<div className="loading" style={{ gridColumn: '1 / -1' }}>Memuat…</div></div>;
  const terbaru = d.terbaru.filter(x => !fSales || x.sales === fSales);
  if (mode === 'terbaru') return (
    <div className="card">
      <div className="bd-head"><h3 style={{ margin: 0 }}>Update janji temu terbaru</h3><span className="hint">7 hari terakhir · terbaru di atas</span></div>
      {terbaru.length ? <div className="tbl-wrap tbl-compact jj-vtbl" style={{ marginTop: 8 }}><table>
        <thead><tr><th>Diperbarui</th><th>Lead</th><th>Sales</th><th>Janji temu</th><th>Hasil</th><th>Catatan / alasan</th></tr></thead>
        <tbody>{terbaru.map((x, i) => (<tr key={i}>
          <td data-label="Diperbarui">{new Date(x.waktu).toLocaleString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<span className="sub2">{x.oleh}</span></td>
          <td data-label="Lead"><Link href={'/leads?lead=' + encodeURIComponent(x.lead_code)} className="jj-nama">{x.nama || x.lead_code}</Link><span className="sub2">{x.project}</span></td>
          <td data-label="Sales">{x.sales}</td>
          <td data-label="Janji temu">{x.jenis}<span className="sub2">{tglPendek(x.tgl)} {jamTitik(x.jam)}{x.lokasi ? ' · ' + x.lokasi : ''}</span></td>
          <td data-label="Hasil"><span className={'kp-pill sm ' + (x.aksi === 'Datang' ? 'kp-ok' : x.aksi === 'Batal' ? 'kp-no' : 'kp-wait')} style={{ whiteSpace: 'nowrap' }}>{x.aksi}</span></td>
          <td data-label="Catatan / alasan">{x.isi || '—'}</td></tr>))}</tbody></table></div>
        : <p className="hint">Belum ada hasil janji temu 7 hari terakhir.</p>}
    </div>);
  // Semua angka dihitung dari daftar visitor yang sama (ikut filter sales) — total, tren, asal, sumber & per sales selalu sinkron
  const vlS = (d.visitorList || []).filter(v => !fSales || v.sales === fSales);
  const vl = vlS.filter(v => !fKat || v.kategori === fKat);
  const kat = k => vlS.filter(v => v.kategori === k).length;
  const total = vlS.length, lalu = fSales ? (d.visitorLaluPerSales?.[fSales] || 0) : d.visitorLalu.total;
  const unik = new Set(vlS.map(v => v.lead_code)).size;
  const satuan = d.satuan;
  const kunciW = t => satuan === 'hari' ? t : satuan === 'bulan' ? t.slice(0, 7) : geserT(t, -((new Date(t + 'T00:00:00Z').getUTCDay() + 6) % 7));
  const tren = d.tren.map(x => ({ ...x, n: vlS.filter(v => kunciW(v.tgl) === x.k).length }));
  const maksT = Math.max(1, ...tren.map(x => x.n));
  const labT = k => satuan === 'hari' ? `${hariDari(k).slice(0, 3)} ${Number(k.slice(8, 10))}` : satuan === 'bulan' ? BULAN[Number(k.slice(5, 7)) - 1] : `${Number(k.slice(8, 10))}/${Number(k.slice(5, 7))}`;
  const grup = f => { const o = {}; vlS.forEach(v => { const k = f(v) || 'Tidak diisi'; o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const perSumber = grup(v => /walk/i.test(v.sumber || '') ? 'Walk in' + (v.walkin_info ? ' · ' + v.walkin_info : '') : v.sumber);
  const perProj = grup(v => v.project);
  const ps = d.perSales.filter(x => !fSales || x.sales === fSales);
  const ubahPct = lalu ? Math.round((total - lalu) / lalu * 100) : null;
  const hariN = d.hari || 1;
  return (<div className="jj-rekap">
    {kontrol}
    <div className="card" style={{ gridColumn: '1 / -1' }}>
      <div className="bd-head"><h3 style={{ margin: 0 }}>Visitor {tglPanjangR(d.dari)} – {tglPanjangR(d.sampai)}{fSales ? ' · ' + fSales : ''}</h3>
        <span className="hint">dibanding {tglPanjangR(d.dariLalu)} – {tglPanjangR(d.sampaiLalu)}</span></div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 6 }}><span style={{ fontSize: 34, fontWeight: 800, color: 'var(--green)' }}>{total}</span><span><b>total visitor</b> · {unik} orang berbeda</span></div>
      <div className="bd-chips" style={{ marginTop: 6 }}>
        <span>Sebelumnya <b>{lalu}</b> {ubahPct != null ? <span style={{ color: ubahPct >= 0 ? 'var(--green)' : 'var(--red)', fontWeight: 700 }}>{ubahPct >= 0 ? '▲' : '▼'} {Math.abs(ubahPct)}%</span> : null}</span>
        <span>Rata-rata <b>{(total / hariN).toLocaleString('id-ID', { maximumFractionDigits: 1 })}</b>/hari</span>
        {[['janji', 'Janji temu'], ['walkin', 'Walk in'], ['tanpa', 'Tanpa janji'], ['trx', 'Resv/Book']].map(([k, l]) => <button key={k} className={'sort-btn' + (fKat === k ? ' active' : '')} style={{ padding: '2px 10px' }} onClick={() => setFKat(x => x === k ? '' : k)} title="Saring rincian">{l} <b>{kat(k)}</b></button>)}
      </div>
      <div className={'jj-bar' + (tren.length > 14 ? ' jj-bar-bln' : '')} style={{ height: 140, marginTop: 10 }}>{tren.map(x => (<div key={x.k}><b style={{ fontSize: 11, color: 'var(--text)' }}>{x.n || ''}</b><i style={{ height: Math.round(x.n / maksT * 100) + '%', background: satuan === 'hari' && ['Sabtu', 'Minggu'].includes(hariDari(x.k)) ? 'var(--gold)' : 'var(--side-active-bg)' }} /><span>{tren.length > 20 && satuan === 'hari' ? Number(x.k.slice(8, 10)) : labT(x.k)}</span></div>))}</div>
      <span className="hint">Total {total} visitor · per {satuan === 'minggu' ? 'minggu (mulai Senin)' : satuan}{satuan === 'hari' ? ' · akhir pekan ditandai emas' : ''} · satu orang dihitung sekali per hari.</span>
    </div>
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Per sales</h3>
      {ps.length ? <div className="bd-tbl"><table><thead><tr><th>Sales</th><th className="num" title="Janji temu yang jadwalnya di periode ini">Janji</th><th className="num">Datang</th><th className="num">Resch.</th><th className="num">Batal</th><th className="num" title="Lead baru Walk In">Walk in</th><th className="num" title="Datang tanpa janji">Tanpa janji</th><th className="num" title="Datang saat Reserved/Booking">Resv/Book</th><th className="num">Visitor</th></tr></thead>
        <tbody>{ps.map(x => <tr key={x.sales}><td>{x.sales}</td><td className="num">{x.janji}</td><td className="num">{x.datang}</td><td className="num">{x.resch}</td><td className="num">{x.batal}</td><td className="num">{x.walkin}</td><td className="num">{x.tanpa}</td><td className="num">{x.trx}</td><td className="num"><b>{x.visitor}</b></td></tr>)}
          {(() => { const t = k => ps.reduce((a, x) => a + (x[k] || 0), 0); return <tr style={{ fontWeight: 800, background: 'var(--soft, #F5F2EA)' }}><td>Total</td>{['janji', 'datang', 'resch', 'batal', 'walkin', 'tanpa', 'trx', 'visitor'].map(k => <td key={k} className="num">{t(k)}</td>)}</tr>; })()}</tbody></table></div>
        : <p className="hint">Belum ada data di periode ini.</p>}
      <div className="bd-chips" style={{ marginTop: 4 }}><span>Janji temu <b>{d.bulan.n}</b></span><span>Datang <b>{d.bulan.datang}{d.bulan.n ? ` (${Math.round(d.bulan.datang / d.bulan.n * 100)}%)` : ''}</b></span><span>Reschedule <b>{d.bulan.resch}</b></span><span>Batal <b>{d.bulan.batal}</b></span></div>
      {d.alasanBatal.length > 0 && <p className="hint" style={{ marginTop: 4 }}>Alasan batal terbaru: {d.alasanBatal.map(a => `${a.nama} (${a.sales}): ${a.alasan}`).join(' · ')}</p>}
    </div>
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Asal lead visitor</h3>
      {perSumber.length ? <div className="bd-tbl"><table><thead><tr><th>Sumber lead</th><th className="num">Visitor</th><th className="num">%</th></tr></thead>
        <tbody>{perSumber.map(([k, n]) => <tr key={k}><td>{k}</td><td className="num"><b>{n}</b></td><td className="num">{Math.round(n / (total || 1) * 100)}%</td></tr>)}
          <tr style={{ fontWeight: 800, background: 'var(--soft, #F5F2EA)' }}><td>Total</td><td className="num">{total}</td><td className="num">100%</td></tr></tbody></table></div> : <p className="hint">Belum ada visitor.</p>}
      {perProj.length > 1 && <p className="hint">Per project: {perProj.map(([k, n]) => `${k} ${n}`).join(' · ')}</p>}
      <span className="hint">Janji temu terjadwal 7 hari ke depan: {d.depan.map(x => `${x.hari.slice(0, 3)} ${x.n}`).join(' · ')}</span>
    </div>
    <div className="card" style={{ gridColumn: '1 / -1' }}>
      <div className="bd-head"><h3 style={{ margin: 0 }}>Rincian visitor{fKat ? ' · ' + labelKat(fKat) : ''} ({vl.length})</h3>{fKat && <button className="sort-btn" onClick={() => setFKat('')}>Tampilkan semua</button>}</div>
      {vl.length ? <div className="tbl-wrap tbl-compact jj-vtbl"><table>
        <thead><tr><th>Tanggal · jam</th><th>Visitor</th><th>Sales</th><th>Asal kedatangan</th><th>Catatan / hasil</th></tr></thead>
        <tbody>{vl.map(v => (<tr key={v.tgl + v.lead_code}>
          <td data-label="Tanggal"><b>{tglPendek(v.tgl)}</b><span className="sub2">{jamTitik(v.jam) || '—'}</span></td>
          <td data-label="Visitor"><Link href={'/leads?lead=' + encodeURIComponent(v.lead_code)} className="jj-nama">{v.nama || v.lead_code}</Link><span className="sub2">{v.lead_code} · {v.project}</span></td>
          <td data-label="Sales">{v.sales || '—'}</td>
          <td data-label="Asal"><span className={'kp-pill sm ' + (v.kategori === 'janji' ? 'kp-ok' : v.kategori === 'trx' ? 'kp-done' : 'kp-wait')} style={{ whiteSpace: 'nowrap' }}>{labelKat(v.kategori)}</span> <span className="sub2">{v.asal}</span></td>
          <td data-label="Catatan">{v.catatan || '—'}</td></tr>))}</tbody></table></div>
        : <p className="hint">Belum ada visitor di periode ini.</p>}
    </div>
  </div>);
}
// Unduh rincian visitor (CSV, terbuka di Excel)
function unduhCsv(d, fSales, fKat) {
  const vl = (d.visitorList || []).filter(v => (!fSales || v.sales === fSales) && (!fKat || v.kategori === fKat)).slice().sort((a, b) => a.tgl.localeCompare(b.tgl) || String(a.jam || '').localeCompare(String(b.jam || '')));
  const q = x => '"' + String(x ?? '').replace(/"/g, '""') + '"';
  const baris = [['Tanggal', 'Jam', 'Kode lead', 'Nama', 'Project', 'Sales', 'Asal kedatangan', 'Rincian asal', 'Sumber lead', 'Walk in tahu dari', 'Catatan / hasil'].map(q).join(';'),
    ...vl.map(v => [v.tgl, v.jam, v.lead_code, v.nama, v.project, v.sales, labelKat(v.kategori), v.asal, v.sumber, v.walkin_info, v.catatan].map(q).join(';'))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([String.fromCharCode(0xFEFF) + baris.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  a.download = `Rekap_Visitor_${d.dari}_sd_${d.sampai}${fSales ? '_' + fSales.replace(/\s+/g, '_') : ''}.csv`; document.body.appendChild(a); a.click(); a.remove();
}

// ===== Tab Riwayat & update: semua janji temu + visitor per bulan, lengkap dengan status & riwayat perubahannya =====
const NAMA_BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const WARNA_JJ = { Terjadwal: 'kp-run', Datang: 'kp-ok', Batal: 'kp-no', 'Perlu update': 'kp-no' };
function TabRiwayat({ me, fSales }) {
  const kini = new Date();
  const [bln, setBln] = useState(`${kini.getFullYear()}-${String(kini.getMonth() + 1).padStart(2, '0')}`);
  const [d, setD] = useState(null);
  const [buka, setBuka] = useState(null);
  const [fSt, setFSt] = useState('');
  const pilihan = []; for (let i = 0; i < 12; i++) { const t = new Date(kini.getFullYear(), kini.getMonth() - i, 1); pilihan.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`); }
  useEffect(() => {
    setD(null);
    const [y, m] = bln.split('-').map(Number); const akhir = new Date(y, m, 0).getDate();
    api(`/api/janjian?dari=${bln}-01&sampai=${bln}-${String(akhir).padStart(2, '0')}`).then(setD).catch(e => toast(e.message));
  }, [bln]);
  const labelBln = b => { const [y, m] = b.split('-'); return `${NAMA_BLN[Number(m) - 1]} ${y}`; };
  if (!d) return <div className="loading">Memuat…</div>;
  const [y, m] = bln.split('-').map(Number); const awal = `${bln}-01`, akhir = `${bln}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  let rows = d.rows.filter(r => r.tgl >= awal && r.tgl <= akhir).filter(r => !fSales || r.sales === fSales);
  const stOf = r => r.perlu_update ? 'Perlu update' : r.status;
  const n = { semua: rows.length, Datang: rows.filter(r => r.status === 'Datang').length, Terjadwal: rows.filter(r => r.status === 'Terjadwal' && !r.perlu_update).length, 'Perlu update': rows.filter(r => r.perlu_update).length, Batal: rows.filter(r => r.status === 'Batal').length, Reschedule: rows.filter(r => r.reschedule_n > 0).length };
  if (fSt === 'Reschedule') rows = rows.filter(r => r.reschedule_n > 0); else if (fSt) rows = rows.filter(r => stOf(r) === fSt);
  rows = [...rows].sort((a, b) => (b.tgl + b.jam).localeCompare(a.tgl + a.jam));
  const ket = r => {
    if (r.status === 'Datang') return [r.jam_datang ? 'datang ' + jamTitik(r.jam_datang) : '', r.unit_dilihat ? 'lihat ' + r.unit_dilihat : '', r.hasil, r.hasil_catatan,
      (r.agentDetail || []).length ? '' : r.catatan].filter(Boolean).join(' · ');
    if (r.status === 'Batal') return (r.batal_alasan || '') + (r.lanjut === 'drop' ? ' · lead Drop' : ' · tetap follow up');
    const rs = (r.log || []).find(x => x.aksi === 'Reschedule');
    return [rs ? rs.isi : '', r.peserta, r.catatan].filter(Boolean).join(' · ');
  };
  return (
    <div className="card">
      <div className="bd-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Riwayat &amp; update · {labelBln(bln)}</h3>
        <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="sort-filter" value={bln} onChange={e => setBln(e.target.value)}>{pilihan.map(b => <option key={b} value={b}>{labelBln(b)}</option>)}</select>
          <select className="sort-filter" value={fSt} onChange={e => setFSt(e.target.value)}>
            <option value="">Semua status ({n.semua})</option><option value="Datang">Datang ({n.Datang})</option><option value="Terjadwal">Terjadwal ({n.Terjadwal})</option>
            <option value="Perlu update">Perlu update ({n['Perlu update']})</option><option value="Batal">Batal ({n.Batal})</option><option value="Reschedule">Pernah reschedule ({n.Reschedule})</option></select>
        </span></div>
      <div className="bd-chips kp" style={{ margin: '8px 0' }}>
        <span className="kp-pill sm kp-ok">{n.Datang} datang</span><span className="kp-pill sm kp-run">{n.Terjadwal} terjadwal</span><span className="kp-pill sm kp-no">{n['Perlu update']} perlu update</span><span className="kp-pill sm kp-no">{n.Batal} batal</span><span className="kp-pill sm kp-wait">{n.Reschedule} pernah reschedule</span></div>
      {rows.length ? <div className="tbl-wrap tbl-compact jj-vtbl"><table>
        <thead><tr><th>Tanggal · jam</th><th>Lead · project</th><th>Sales</th><th>Jenis · lokasi</th><th>Status</th><th>Keterangan / hasil / alasan</th><th>Riwayat</th></tr></thead>
        <tbody>{rows.map(r => (<React.Fragment key={r.id}>
          <tr>
            <td data-label="Tanggal"><b>{tglPendek(r.tgl)}</b><span className="sub2">{r.hari ? r.hari + ' · ' : ''}{jamTitik(r.jam)}{r.reschedule_n ? ` · reschedule ${r.reschedule_n}×` : ''}</span></td>
            <td data-label="Lead"><Link href={'/leads?lead=' + encodeURIComponent(r.lead_code)} className="jj-nama">{r.nama || r.lead_code}</Link><span className="sub2">{r.lead_code} · {r.project}</span></td>
            <td data-label="Sales">{r.sales || '—'}</td>
            <td data-label="Jenis">{r.jenis}<span className="sub2">{r.lokasi}</span></td>
            <td data-label="Status"><span className={'kp-pill sm ' + (WARNA_JJ[stOf(r)] || 'kp-wait')} style={{ whiteSpace: 'nowrap' }}>{stOf(r)}</span></td>
            <td data-label="Keterangan"><KetAgent list={r.agentDetail} />{ket(r) ? <div className={(r.agentDetail || []).length ? 'hint' : undefined} style={(r.agentDetail || []).length ? { marginTop: 4 } : undefined}>{ket(r)}</div> : (r.agentDetail || []).length ? null : '—'}</td>
            <td data-label="Riwayat"><button className="sort-btn" style={{ padding: '2px 8px' }} onClick={() => setBuka(buka === r.id ? null : r.id)}>{buka === r.id ? '▲' : '▼'} {(r.log || []).length}</button></td>
          </tr>
          {buka === r.id && <tr><td colSpan={7} style={{ background: 'var(--paper)' }}>
            {(r.log || []).length ? (r.log || []).map((x, i) => <div key={i} className="hint" style={{ padding: '2px 0' }}><b style={{ color: 'var(--ink)' }}>{new Date(x.waktu).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b> · {x.aksi} · {x.isi}{x.oleh ? ' — ' + x.oleh : ''}</div>) : <span className="hint">Belum ada riwayat.</span>}
          </td></tr>}
        </React.Fragment>))}</tbody></table></div>
        : <p className="hint">Tidak ada janji temu pada {labelBln(bln)}{fSt ? ' dengan status ' + fSt : ''}.</p>}
      <p className="hint" style={{ marginTop: 8 }}>Mencakup semua janji temu bertanggal pada bulan terpilih, termasuk kedatangan tanpa janji. Klik ▼ untuk melihat riwayat perubahan (dibuat, reschedule, datang, batal) beserta pengubahnya.</p>
    </div>
  );
}

// ===== Tab Per sales: janji temu & visitor tiap sales dalam satu bulan, lengkap dengan keterangannya =====
// Detail laporan kunjungan agent, satu baris per keterangan
function KetAgent({ list }) {
  if (!list || !list.length) return null;
  return list.map((a, i) => (<div key={i} style={{ marginBottom: i < list.length - 1 ? 6 : 0 }}>
    {[['Agent', a.agent], ['HP agent', a.hp], ['Minat tipe', a.tipe], ['Cara bayar', a.bayar], ['Domisili', a.domisili], ['Budget', a.budget], ['Catatan', a.catatan]]
      .filter(([, v]) => v).map(([l, v]) => <div key={l}><span className="hint">{l}:</span> {v}</div>)}
  </div>));
}
function ketJanji(r) {
  if (r.status === 'Datang') return [r.jam_datang ? 'datang ' + jamTitik(r.jam_datang) : '', r.unit_dilihat ? 'lihat ' + r.unit_dilihat : '', r.hasil, r.hasil_catatan,
    (r.agentDetail || []).length ? '' : r.catatan].filter(Boolean).join(' · ');
  if (r.status === 'Batal') return 'Alasan batal: ' + (r.batal_alasan || '-') + (r.lanjut === 'drop' ? ' · lead Drop' : ' · tetap follow up');
  const rs = (r.log || []).find(x => x.aksi === 'Reschedule');
  return [rs ? rs.isi : '', r.peserta ? 'Peserta: ' + r.peserta : '', r.catatan ? 'Catatan: ' + r.catatan : ''].filter(Boolean).join(' · ');
}
function TabPerSales({ fSales }) {
  const kini = new Date();
  const [bln, setBln] = useState(`${kini.getFullYear()}-${String(kini.getMonth() + 1).padStart(2, '0')}`);
  const [d, setD] = useState(null);
  const [tutup, setTutup] = useState({});
  const pilihan = []; for (let i = 0; i < 12; i++) { const t = new Date(kini.getFullYear(), kini.getMonth() - i, 1); pilihan.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`); }
  useEffect(() => {
    setD(null);
    const [y, m] = bln.split('-').map(Number); const akhir = new Date(y, m, 0).getDate();
    api(`/api/janjian?persales=1&dari=${bln}-01&sampai=${bln}-${String(akhir).padStart(2, '0')}`).then(setD).catch(e => toast(e.message));
  }, [bln]);
  const labelBln = b => { const [y, m] = b.split('-'); return `${NAMA_BLN[Number(m) - 1]} ${y}`; };
  const stOf = r => r.perlu_update ? 'Perlu update' : r.status;
  const daftar = (d?.perSales || []).filter(x => !fSales || x.sales === fSales);
  return (<>
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="bd-head" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0 }}>Per sales · {labelBln(bln)}</h3>
        <select className="sort-filter" value={bln} onChange={e => setBln(e.target.value)}>{pilihan.map(b => <option key={b} value={b}>{labelBln(b)}</option>)}</select>
      </div>
      <p className="hint" style={{ margin: '6px 0 0' }}>Janji temu dan visitor tiap sales pada bulan terpilih, lengkap dengan keterangan: hasil kunjungan, unit yang dilihat, alasan batal, jadwal reschedule, peserta, catatan, dan detail agent. Klik nama sales untuk membuka atau menutup rinciannya.</p>
    </div>
    {!d ? <div className="loading">Memuat…</div> : !daftar.length ? <p className="hint">Tidak ada janji temu atau visitor pada {labelBln(bln)}.</p> : daftar.map(x => {
      const n = { datang: x.janji.filter(r => r.status === 'Datang').length, batal: x.janji.filter(r => r.status === 'Batal').length,
        jadwal: x.janji.filter(r => r.status === 'Terjadwal' && !r.perlu_update).length, update: x.janji.filter(r => r.perlu_update).length };
      const buka = !tutup[x.sales];
      return (<div key={x.sales} className="card" style={{ marginBottom: 12 }}>
        <div className="bd-head" style={{ flexWrap: 'wrap', gap: 8, cursor: 'pointer' }} onClick={() => setTutup({ ...tutup, [x.sales]: buka })}>
          <h3 style={{ margin: 0 }}>{buka ? '▾' : '▸'} {x.sales}</h3>
          <div className="bd-chips kp">
            <span className="kp-pill sm kp-done">{x.visitor.length} visitor</span>
            <span className="kp-pill sm kp-run">{x.janji.length} janji temu</span>
            {n.datang ? <span className="kp-pill sm kp-ok">{n.datang} datang</span> : null}
            {n.jadwal ? <span className="kp-pill sm kp-wait">{n.jadwal} terjadwal</span> : null}
            {n.update ? <span className="kp-pill sm kp-no">{n.update} perlu update</span> : null}
            {n.batal ? <span className="kp-pill sm kp-no">{n.batal} batal</span> : null}
          </div>
        </div>
        {buka && <>
          <h4 style={{ margin: '12px 0 6px' }}>Janji temu</h4>
          {x.janji.length ? <div className="tbl-wrap tbl-compact jj-vtbl"><table>
            <thead><tr><th>Tanggal · jam</th><th>Lead · project</th><th>Jenis · lokasi</th><th>Status</th><th>Keterangan</th></tr></thead>
            <tbody>{x.janji.map(r => (<tr key={r.id}>
              <td data-label="Tanggal"><b>{tglPendek(r.tgl)}</b><span className="sub2">{r.hari ? r.hari + ' · ' : ''}{jamTitik(r.jam)}{r.reschedule_n ? ` · reschedule ${r.reschedule_n}×` : ''}</span></td>
              <td data-label="Lead"><Link href={'/leads?lead=' + encodeURIComponent(r.lead_code)} className="jj-nama">{r.nama || r.lead_code}</Link><span className="sub2">{r.lead_code} · {r.project}{r.lead_status ? ' · ' + r.lead_status : ''}</span></td>
              <td data-label="Jenis">{r.jenis}<span className="sub2">{r.lokasi}</span></td>
              <td data-label="Status"><span className={'kp-pill sm ' + (WARNA_JJ[stOf(r)] || 'kp-wait')} style={{ whiteSpace: 'nowrap' }}>{stOf(r)}</span></td>
              <td data-label="Keterangan"><KetAgent list={r.agentDetail} />{ketJanji(r) ? <div className={(r.agentDetail || []).length ? 'hint' : undefined} style={(r.agentDetail || []).length ? { marginTop: 4 } : undefined}>{ketJanji(r)}</div> : (r.agentDetail || []).length ? null : '—'}</td></tr>))}</tbody></table></div>
            : <p className="hint">Belum ada janji temu.</p>}
          <h4 style={{ margin: '14px 0 6px' }}>Visitor</h4>
          {x.visitor.length ? <div className="tbl-wrap tbl-compact jj-vtbl"><table>
            <thead><tr><th>Tanggal · jam</th><th>Visitor</th><th>Asal kedatangan</th><th>Keterangan</th></tr></thead>
            <tbody>{x.visitor.map(v => (<tr key={v.tgl + v.lead_code}>
              <td data-label="Tanggal"><b>{tglPendek(v.tgl)}</b><span className="sub2">{jamTitik(v.jam) || '—'}</span></td>
              <td data-label="Visitor"><Link href={'/leads?lead=' + encodeURIComponent(v.lead_code)} className="jj-nama">{v.nama || v.lead_code}</Link><span className="sub2">{v.lead_code} · {v.project}</span></td>
              <td data-label="Asal">{v.asal || '—'}{v.agent ? <span className="sub2">kunjungan agent</span> : null}</td>
              <td data-label="Keterangan"><KetAgent list={v.agentDetail} />{v.catatan ? <div style={(v.agentDetail || []).length ? { marginTop: 4 } : undefined}>{v.catatan}</div> : (v.agentDetail || []).length ? null : '—'}</td></tr>))}</tbody></table></div>
            : <p className="hint">Belum ada visitor.</p>}
        </>}
      </div>);
    })}
  </>);
}
