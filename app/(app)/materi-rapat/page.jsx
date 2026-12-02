'use client';
import { useEffect, useState } from 'react';
import { api } from '@/components/util';
import { MATERI, bolehMateri } from '@/lib/materi-rapat';

// ===== Presentasi Rakor (menu Laporan): arsip presentasi rapat koordinasi, dibuka sebagai PDF — khusus akun Andriawan =====
const tglID = iso => { const [y, m, d] = iso.split('-').map(Number); return d + ' ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][m - 1] + ' ' + y; };
const urlPdf = (m, unduh) => '/api/materi-rapat?f=' + encodeURIComponent(m.id) + (unduh ? '&unduh=1' : '');

export default function MateriRapatPage() {
  const [me, setMe] = useState(null);
  const [pilih, setPilih] = useState(MATERI[0]?.id || '');
  useEffect(() => { api('/api/auth/me').then(setMe).catch(() => setMe({})); }, []);
  if (!me) return <div className="loading">Memuat…</div>;
  if (!bolehMateri(me)) return (<div className="card"><h3>Tidak punya akses</h3><p className="hint">Menu ini khusus akun Head of Sales &amp; Marketing.</p></div>);
  const m = MATERI.find(x => x.id === pilih) || MATERI[0];

  return (
    <>
      <style>{`
        .mr-list{display:grid;gap:12px;margin-bottom:16px}
        .mr-it{display:flex;gap:14px;align-items:flex-start;text-align:left;width:100%;cursor:pointer}
        .mr-it.aktif{outline:2px solid var(--brass, #C9A24A)}
        .mr-ikon{flex:0 0 44px;height:56px;border-radius:8px;background:var(--brass, #C9A24A);color:#0E2620;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}
        .mr-judul{font-weight:700;font-size:15px;margin-bottom:2px}
        .mr-sub{font-size:13px;opacity:.75}
        .mr-isi{margin:8px 0 0;padding-left:18px;font-size:13px;opacity:.85}
        .mr-aksi{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
        .mr-view{width:100%;height:78vh;border:0;border-radius:12px;background:#222}
        @media (max-width: 760px){ .mr-view{display:none} .mr-hp{display:block !important} }
      `}</style>
      <div className="page-head"><div><h1>Presentasi Rakor</h1>
        <div className="sub">Arsip presentasi rapat koordinasi · khusus akun Anda</div></div></div>

      <div className="mr-list">
        {MATERI.map(x => (
          <button key={x.id} type="button" className={'card mr-it' + (x.id === m.id ? ' aktif' : '')} onClick={() => setPilih(x.id)}>
            <span className="mr-ikon">PDF</span>
            <span>
              <div className="mr-judul">{x.judul}</div>
              <div className="mr-sub">{tglID(x.tanggal)} · {x.halaman} halaman</div>
              <div className="mr-sub">{x.sub}</div>
              {x.isi?.length ? <ul className="mr-isi">{x.isi.map(t => <li key={t}>{t}</li>)}</ul> : null}
            </span>
          </button>
        ))}
      </div>

      <div className="mr-aksi">
        <a className="btn btn-primary" href={urlPdf(m)} target="_blank" rel="noopener">Buka layar penuh</a>
        <a className="btn" href={urlPdf(m, true)}>Unduh PDF</a>
        {m.demo ? <a className="btn btn-ghost" href={m.demo.href} target="_blank" rel="noopener">{m.demo.label}</a> : null}
      </div>
      <p className="hint mr-hp" style={{ display: 'none' }}>Di HP, ketuk “Buka layar penuh” untuk membaca semua halaman.</p>
      <iframe className="mr-view" src={urlPdf(m) + '#view=FitH'} title={m.judul} />
    </>
  );
}
