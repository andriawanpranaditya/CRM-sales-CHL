'use client';
import { useEffect, useState } from 'react';
import Toast, { toast } from '@/components/Toast';
import { api, fmtDate, bukaWA } from '@/components/util';
import { TOTAL_SENTUHAN, JUMLAH_UNDANGAN, MAKS_HARI_PERCAKAPAN } from '@/lib/fuwajib';

// ===== Kepatuhan standar FU wajib sales (manager & CEO) =====
export default function KepatuhanFU() {
  const [d, setD] = useState(null);
  const [fSales, setFSales] = useState('');
  const [tim, setTim] = useState('sales');
  useEffect(() => { api('/api/fu-kepatuhan').then(x => { setD(x); if (x.tim === 'marcom') setTim('marcom'); }).catch(e => toast(e.message)); }, []);
  const pilihTim = !d?.semua ? null : <div className="fu-toolbar" style={{ marginBottom: 12 }}>
    <button className={'sort-btn' + (tim === 'sales' ? ' active' : '')} onClick={() => setTim('sales')}>👔 Sales — FU wajib</button>
    <button className={'sort-btn' + (tim === 'marcom' ? ' active' : '')} onClick={() => setTim('marcom')}>📣 Marcom — SOP 60 hari</button>
  </div>;
  if (!d) return <><Toast /><div className="loading">Memuat…</div></>;
  if (tim === 'marcom') return <><Toast /><div className="page-head"><div><h1>{d.semua ? 'Kepatuhan Follow Up' : 'Kepatuhan Follow Up Saya'}</h1>
    <div className="sub">SOP Marcom: chat masuk → Hari 1, 3, 7, 21, 60 sampai lead membalas lalu dioper ke sales · Hari 60 tanpa respon → Drop</div></div></div>{pilihTim}<KepatuhanMarcom awal={d.tim === 'marcom' ? d : null} /></>;
  const telat = d.terlambat.filter(r => !fSales || r.sales === fSales);
  const warna = p => p === null ? '' : p >= 90 ? 'b-close' : p >= 70 ? 'b-warm' : 'b-overdue';
  return (
    <>
      <Toast />
      <div className="page-head"><div><h1>{d.semua ? 'Kepatuhan Follow Up' : 'Kepatuhan Follow Up Saya'}</h1>
        <div className="sub">Standar FU wajib: Hari 1, 2, 3, 5, 7 lalu undangan visit setiap Kamis selama 4 minggu ({TOTAL_SENTUHAN} sentuhan) selama konsumen belum membalas · konsumen membalas → FU maks. {MAKS_HARI_PERCAKAPAN} hari · lead lama → undangan Open House ({JUMLAH_UNDANGAN} Kamis)</div></div>
      </div>
      {pilihTim}

      <div className="card">
        <b>Per sales</b> <span className="hint">— ketepatan dihitung dari FU wajib 30 hari terakhir ({fmtDate(d.dari)} – {fmtDate(d.today)})</span>
        <div className="tbl-wrap tbl-compact" style={{ marginTop: 8 }}><table>
          <thead><tr><th>Sales</th><th className="num">Lead aktif</th><th className="num">Sentuhan Hari 1–7</th><th className="num">Undangan weekend</th><th className="num">Percakapan</th><th className="num">Tuntas (perlu keputusan)</th><th className="num">Belum disentuh</th><th className="num">Terlambat</th><th className="num">FU tepat waktu</th></tr></thead>
          <tbody>
            {d.sales.length ? d.sales.map(r => (
              <tr key={r.sales} style={{ cursor: 'pointer' }} onClick={() => setFSales(fSales === r.sales ? '' : r.sales)}>
                <td><b>{r.sales}</b>{fSales === r.sales ? ' ✓' : ''}</td>
                <td className="num">{r.aktif}</td><td className="num">{r.wajib}</td><td className="num">{r.undangan}</td>
                <td className="num">{r.percakapan}</td><td className="num">{r.tuntas}</td>
                <td className="num">{r.belumDisentuh ? <span className="badge b-overdue">{r.belumDisentuh}</span> : 0}</td>
                <td className="num">{r.terlambat ? <span className="badge b-overdue">{r.terlambat}</span> : 0}</td>
                <td className="num">{r.persen === null ? '-' : <span className={'badge ' + warna(r.persen)}>{r.persen}% ({r.fuTepat}/{r.fuTotal})</span>}</td>
              </tr>)) : <tr><td colSpan={9} className="hint">Belum ada lead aktif di tangan sales.</td></tr>}
          </tbody>
        </table></div>
        <div className="hint" style={{ marginTop: 6 }}>Klik baris sales untuk menyaring daftar terlambat di bawah.</div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <b>FU wajib terlambat{fSales ? ' — ' + fSales : ''} ({telat.length}{!fSales && d.totalTerlambat > d.terlambat.length ? ' dari ' + d.totalTerlambat : ''})</b>
        <div className="tbl-wrap tbl-compact" style={{ marginTop: 8 }}><table>
          <thead><tr><th>Lead</th><th>Sales</th><th>Sentuhan</th><th>Jatuh tempo</th><th className="num">Terlambat</th><th></th></tr></thead>
          <tbody>
            {telat.length ? telat.map(r => (
              <tr key={r.lead_code}>
                <td><b>{r.nama}</b> <span className="hint">({r.lead_code} · {r.project})</span></td>
                <td>{r.sales}</td><td>{r.label}</td><td>{fmtDate(r.jatuh)}</td>
                <td className="num"><span className="badge b-overdue">{r.telat} hari</span></td>
                <td>{r.wa ? <button className="sort-btn" onClick={() => bukaWA(r.wa, '')}>📲 WA</button> : null}</td>
              </tr>)) : <tr><td colSpan={6} className="hint">✅ Tidak ada FU wajib yang terlambat.</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}

// ===== Kepatuhan SOP follow up Marcom (lib/fu-marcom.js) =====
function KepatuhanMarcom({ awal }) {
  const [m, setM] = useState(awal || null);
  const [fOrang, setFOrang] = useState('');
  useEffect(() => { if (!awal) api('/api/fu-kepatuhan?tim=marcom').then(setM).catch(e => toast(e.message)); }, [awal]);
  if (!m) return <div className="loading">Memuat…</div>;
  const warna = p => p === null ? '' : p >= 90 ? 'b-close' : p >= 70 ? 'b-warm' : 'b-overdue';
  const persen = (a, b) => b ? Math.round(a / b * 100) : null;
  const telat = m.terlambat.filter(r => !fOrang || r.marcom === fOrang);
  return (<>
    <div className="card">
      <b>Per orang</b> <span className="hint">— lead yang diinput / di-follow up Marcom, masuk {fmtDate(m.dari)} – {fmtDate(m.today)}</span>
      <div className="tbl-wrap tbl-compact" style={{ marginTop: 8 }}><table>
        <thead><tr><th>Marcom</th><th className="num">Lead</th><th className="num">Masih di Marcom</th><th className="num">Dioper ke sales</th><th className="num">Drop</th>
          <th className="num">Tahap tepat</th><th className="num">Telat</th><th className="num">Terlewat</th><th className="num">Jadwal lewat sekarang</th><th className="num">Kepatuhan</th></tr></thead>
        <tbody>
          {m.orang.length ? m.orang.map(r => (
            <tr key={r.username} style={{ cursor: 'pointer' }} onClick={() => setFOrang(fOrang === r.nama ? '' : r.nama)}>
              <td><b>{r.nama}</b>{fOrang === r.nama ? ' ✓' : ''}</td>
              <td className="num">{r.lead}</td><td className="num">{r.aktif}</td><td className="num">{r.dioper}</td><td className="num">{r.drop}</td>
              <td className="num">{r.tepat}</td><td className="num">{r.telat || 0}</td>
              <td className="num">{r.terlewat ? <span className="badge b-overdue">{r.terlewat}</span> : 0}</td>
              <td className="num">{r.terlambatSekarang ? <span className="badge b-overdue">{r.terlambatSekarang}</span> : 0}</td>
              <td className="num">{r.persen === null ? '-' : <span className={'badge ' + warna(r.persen)}>{r.persen}% ({r.tepat}/{r.wajib})</span>}</td>
            </tr>)) : <tr><td colSpan={10} className="hint">Belum ada lead Marcom di periode ini.</td></tr>}
        </tbody>
      </table></div>
      <div className="hint" style={{ marginTop: 6 }}>Kepatuhan = tahap yang dikerjakan tepat waktu (maks. 1 hari dari jatuh tempo) ÷ semua tahap yang wajib. Klik baris untuk menyaring daftar di bawah.</div>
    </div>

    {m.tahap && <div className="card" style={{ marginTop: 12 }}>
      <b>Per tahap SOP</b>
      <div className="tbl-wrap tbl-compact" style={{ marginTop: 8 }}><table>
        <thead><tr><th>Tahap</th><th className="num">Jatuh tempo</th><th className="num">Wajib</th><th className="num">Tepat</th><th className="num">Telat</th><th className="num">Terlewat</th><th className="num">% tepat</th></tr></thead>
        <tbody>{m.tahap.map((t, i) => { const p = persen(t.tepat, t.wajib); return (
          <tr key={t.hari}><td><b>Hari {t.hari}</b></td><td className="num">{m.sop[i].off ? `+${m.sop[i].off} hari` : 'hari chat masuk'}</td>
            <td className="num">{t.wajib}</td><td className="num">{t.tepat}</td><td className="num">{t.telat}</td>
            <td className="num">{t.terlewat ? <span className="badge b-overdue">{t.terlewat}</span> : 0}</td>
            <td className="num">{p === null ? '-' : <span className={'badge ' + warna(p)}>{p}%</span>}</td></tr>); })}</tbody>
      </table></div>
      <div className="hint" style={{ marginTop: 6 }}>Lead yang diinput Marcom dihitung sudah dibalas di Hari 1. FU dicocokkan ke tahap secara berurutan, jadi label FU yang keliru tidak membuat tahap dianggap kosong.
        Lead yang akhirnya membalas & dioper ke sales tidak dihitung terlewat (jeda FU-nya bisa karena sedang bercakap).{m.tuntasBelumDrop ? ` ${m.tuntasBelumDrop} lead sudah sampai Hari 60 tapi belum di-Drop.` : ''}</div>
    </div>}

    <div className="card" style={{ marginTop: 12 }}>
      <b>Jadwal SOP yang lewat sekarang{fOrang ? ' — ' + fOrang : ''} ({telat.length}{!fOrang && m.totalTerlambat > m.terlambat.length ? ' dari ' + m.totalTerlambat : ''})</b>
      <div className="tbl-wrap tbl-compact" style={{ marginTop: 8 }}><table>
        <thead><tr><th>Lead</th><th>Marcom</th><th>Masuk</th><th>Tahap terlewat</th><th>Jatuh tempo</th><th className="num">Lewat</th><th>Next FU tercatat</th><th></th></tr></thead>
        <tbody>
          {telat.length ? telat.map(r => (
            <tr key={r.lead_code}>
              <td><b>{r.nama}</b> <span className="hint">({r.lead_code} · {r.project})</span></td>
              <td>{r.marcom}</td><td>{fmtDate(r.masuk)}</td><td>{r.tahap}</td><td>{fmtDate(r.jatuh)}</td>
              <td className="num"><span className="badge b-overdue">{r.telat} hari</span></td>
              <td>{r.next_fu ? fmtDate(r.next_fu) : <span className="hint">belum dijadwalkan</span>}</td>
              <td>{r.wa ? <button className="sort-btn" onClick={() => bukaWA(r.wa, '')}>📲 WA</button> : null}</td>
            </tr>)) : <tr><td colSpan={8} className="hint">✅ Tidak ada jadwal SOP Marcom yang lewat.</td></tr>}
        </tbody>
      </table></div>
    </div>
  </>);
}
