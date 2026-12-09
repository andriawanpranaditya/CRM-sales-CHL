'use client';
// Cari lead dari mana saja: tombol 🔍 di bar atas (HP & laptop), atau tekan Ctrl+K / "/".
// Saran muncul saat mengetik — termasuk nama yang mirip (salah ketik / beda ejaan: Djunari ↔ Junari, Melisa ↔ Mellissa).
import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

const LABEL = { persis: 'cocok', awalan: 'cocok', kata: 'cocok', mengandung: 'cocok', kode: 'ID lead', wa: 'nomor WA', bunyi: 'ejaan lain', mirip: 'nama mirip' };
const esc = s => String(s ?? '');
const tgl = t => t ? new Date(t + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

// Tebalkan bagian nama yang cocok dengan kata yang diketik
function Sorot({ teks, q }) {
  const kata = String(q || '').toLowerCase().split(/\s+/).filter(x => x.length >= 1);
  const s = esc(teks); if (!kata.length) return s;
  const bagian = []; let i = 0;
  const lower = s.toLowerCase();
  while (i < s.length) {
    let cocok = 0;
    for (const k of kata) if ((i === 0 || /[^a-z0-9]/i.test(s[i - 1])) && lower.startsWith(k, i)) cocok = Math.max(cocok, k.length);
    if (cocok) { bagian.push(<b key={i} style={{ color: 'var(--green)' }}>{s.slice(i, i + cocok)}</b>); i += cocok; }
    else { const j = i; i++; while (i < s.length && !(/[^a-z0-9]/i.test(s[i - 1]))) i++; bagian.push(s.slice(j, i)); }
  }
  return bagian;
}

export function TombolCariLead({ className = 'theme-btn' }) {
  return (
    <button className={className} onClick={() => window.dispatchEvent(new Event('cari-lead-buka'))} aria-label="Cari lead" title="Cari lead (Ctrl+K)">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    </button>
  );
}

export default function CariLead({ bisaBuka }) {
  const [buka, setBuka] = useState(false);
  const [q, setQ] = useState('');
  const [hasil, setHasil] = useState(null);
  const [total, setTotal] = useState(0);
  const [pilih, setPilih] = useState(0);
  const [detail, setDetail] = useState(null);
  const [muat, setMuat] = useState(false);
  const inp = useRef(null), urut = useRef(0);
  const router = useRouter(), path = usePathname();

  useEffect(() => {
    const bukaPanel = () => { setBuka(true); setDetail(null); setTimeout(() => inp.current?.focus(), 30); };
    const tombol = e => {
      const ketik = /^(input|textarea|select)$/i.test(e.target?.tagName || '') || e.target?.isContentEditable;
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !ketik)) { e.preventDefault(); bukaPanel(); }
      if (e.key === 'Escape') setBuka(false);
    };
    window.addEventListener('cari-lead-buka', bukaPanel); window.addEventListener('keydown', tombol);
    return () => { window.removeEventListener('cari-lead-buka', bukaPanel); window.removeEventListener('keydown', tombol); };
  }, []);

  // Cari setelah berhenti mengetik 220 ms (permintaan lama diabaikan bila sudah ada ketikan baru)
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setHasil(null); setMuat(false); return; }
    setMuat(true);
    const no = ++urut.current;
    const h = setTimeout(async () => {
      try {
        const r = await fetch('/api/cari-lead?q=' + encodeURIComponent(t), { cache: 'no-store' }).then(x => x.json());
        if (no !== urut.current) return;
        setHasil(r.hasil || []); setTotal(r.total || 0); setPilih(0); setDetail(null);
      } catch { if (no === urut.current) setHasil([]); }
      if (no === urut.current) setMuat(false);
    }, 220);
    return () => clearTimeout(h);
  }, [q]);

  function bukaLead(r) {
    if (!r) return;
    if (!bisaBuka) { setDetail(r); return; }
    setBuka(false);
    if (path === '/leads') { window.history.replaceState(null, '', '/leads?lead=' + encodeURIComponent(r.lead_code)); window.dispatchEvent(new CustomEvent('buka-lead', { detail: r.lead_code })); }
    else router.push('/leads?lead=' + encodeURIComponent(r.lead_code));
  }
  function tombolInput(e) {
    const n = hasil?.length || 0;
    if (e.key === 'ArrowDown') { e.preventDefault(); setPilih(p => Math.min(n - 1, p + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPilih(p => Math.max(0, p - 1)); }
    else if (e.key === 'Enter' && n) { e.preventDefault(); bukaLead(hasil[pilih]); }
  }
  if (!buka) return null;

  const kuat = (hasil || []).filter(r => r.jenis !== 'mirip'), mirip = (hasil || []).filter(r => r.jenis === 'mirip');
  const baris = (r, i) => (
    <button key={r.lead_code} onClick={() => bukaLead(r)} onMouseEnter={() => setPilih(i)}
      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', border: 0, borderTop: '1px solid var(--line)', cursor: 'pointer',
        background: i === pilih ? 'var(--hover)' : 'transparent', color: 'var(--ink)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
        <span style={{ fontSize: 15, fontWeight: 600, wordBreak: 'break-word' }}><Sorot teks={r.nama || '(tanpa nama)'} q={q} /></span>
        <span style={{ fontSize: 11, padding: '1px 8px', borderRadius: 999, whiteSpace: 'nowrap', fontWeight: 700,
          background: r.jenis === 'mirip' || r.jenis === 'bunyi' ? 'var(--brass-soft, #F3EBD5)' : 'var(--green-soft)', color: r.jenis === 'mirip' || r.jenis === 'bunyi' ? 'var(--brass-deep, #8A6A2B)' : 'var(--green)' }}>{LABEL[r.jenis] || ''}</span>
      </div>
      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
        {r.lead_code} · {r.project || 'tanpa project'} · {r.sales || 'belum ada sales'} · {r.status || '-'}{r.tgl ? ' · masuk ' + tgl(r.tgl) : ''}
      </div>
    </button>
  );

  return (
    <div onClick={() => setBuka(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(8,20,16,.45)', zIndex: 300, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', padding: '9vh 12px 12px' }}>
      <div onClick={e => e.stopPropagation()} role="dialog" aria-label="Cari lead"
        style={{ width: '100%', maxWidth: 560, background: 'var(--card)', color: 'var(--ink)', borderRadius: 16, boxShadow: '0 18px 50px rgba(0,0,0,.3)', overflow: 'hidden', border: '1px solid var(--line)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" style={{ color: 'var(--muted)', flex: 'none' }}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={inp} value={q} onChange={e => setQ(e.target.value)} onKeyDown={tombolInput} placeholder="Ketik nama lead, ID lead, atau nomor WA…"
            autoComplete="off" spellCheck={false} style={{ flex: 1, border: 0, outline: 'none', background: 'transparent', color: 'var(--ink)', fontSize: 16, padding: '6px 0' }} />
          {q && <button onClick={() => { setQ(''); inp.current?.focus(); }} aria-label="Hapus ketikan" style={{ border: 0, background: 'transparent', color: 'var(--muted)', fontSize: 18, cursor: 'pointer' }}>×</button>}
          <button onClick={() => setBuka(false)} style={{ border: '1px solid var(--line)', background: 'transparent', color: 'var(--muted)', borderRadius: 8, fontSize: 11, padding: '3px 7px', cursor: 'pointer' }}>Esc</button>
        </div>
        <div style={{ maxHeight: '62vh', overflowY: 'auto' }}>
          {detail ? (
            <div style={{ padding: '14px 16px', borderTop: '1px solid var(--line)' }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{detail.nama}</div>
              <table style={{ fontSize: 13, marginTop: 8, borderCollapse: 'collapse' }}><tbody>
                {[['ID lead', detail.lead_code], ['Project', detail.project], ['Sales', detail.sales || 'belum ada'], ['Status', detail.status], ['Sumber', detail.sumber], ['Tanggal masuk', tgl(detail.tgl)], ['No. WA', detail.wa]].map(([k, v]) =>
                  <tr key={k}><td style={{ color: 'var(--muted)', padding: '3px 14px 3px 0' }}>{k}</td><td>{v || '-'}</td></tr>)}
              </tbody></table>
              <button className="sort-btn" style={{ marginTop: 10 }} onClick={() => setDetail(null)}>← Kembali ke hasil</button>
            </div>
          ) : q.trim().length < 2 ? (
            <div style={{ padding: '12px 16px 16px', fontSize: 13, color: 'var(--muted)', borderTop: '1px solid var(--line)' }}>
              Ketik minimal 2 huruf. Salah ketik atau beda ejaan tetap dicarikan nama yang mirip.<br />Pintasan: <b>Ctrl+K</b> atau <b>/</b> · ↑ ↓ pilih · Enter buka.
            </div>
          ) : muat && !hasil ? (
            <div style={{ padding: 16, fontSize: 13, color: 'var(--muted)', borderTop: '1px solid var(--line)' }}>Mencari…</div>
          ) : hasil && !hasil.length ? (
            <div style={{ padding: 16, fontSize: 13, color: 'var(--muted)', borderTop: '1px solid var(--line)' }}>Tidak ada lead bernama mirip “{q.trim()}” di {total.toLocaleString('id-ID')} lead yang bisa Anda lihat.</div>
          ) : hasil ? (
            <>
              {kuat.map((r, i) => baris(r, i))}
              {mirip.length > 0 && <div style={{ padding: '8px 14px 4px', fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--muted)', borderTop: '1px solid var(--line)' }}>
                {kuat.length ? 'Mungkin maksud Anda' : `Tidak ada yang persis “${q.trim()}” — nama yang mirip`}</div>}
              {mirip.map((r, i) => baris(r, kuat.length + i))}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
