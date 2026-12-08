'use client';
import { useEffect, useState } from 'react';
import { api } from '@/components/util';

// ===== Kreatif per campaign (Analisa Marcom → tab Iklan): materi iklan, view, like, share + analisa kenapa menghasilkan lead =====
const ang = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const rp = n => { const v = Number(n) || 0; return !v ? '—' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v / 1e3).toLocaleString('id-ID') + ' rb'; };
const pct = (a, b) => b ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—';

export default function KreatifCampaign({ project, d1, d2 }) {
  const [k, setK] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!d1 || !d2) return;
    let batal = false; setK(null); setErr('');
    api(`/api/kreatif?project=${encodeURIComponent(project || '')}&d1=${d1}&d2=${d2}&maks=8`, { silent: true })
      .then(x => { if (!batal) setK(x); }).catch(e => { if (!batal) setErr(e.message); });
    return () => { batal = true; };
  }, [project, d1, d2]);
  const daftar = (k?.campaign || []).filter(c => c.spend > 0 || c.lead > 0);
  const tanpaGambar = daftar.some(c => c.iklan.some(a => a.meta && !a.thumb));
  const salah = k?.salahTag || [];
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <h3 style={{ marginTop: 0 }}>Kreatif per campaign <span className="hint">— materi iklan, view, suka, komentar, share & analisa kenapa campaign menghasilkan lead ({k ? `${k.d1} s.d. ${k.d2}` : 'memuat…'})</span></h3>
      {err ? <div className="hint">{err}</div> : !k ? <div className="hint">Memuat kreatif iklan…</div> : !daftar.length ? <div className="hint">Belum ada campaign berbiaya atau ber-lead pada periode ini.</div> : <>
        {tanpaGambar && <div className="hint" style={{ marginBottom: 8 }}>Sebagian iklan belum punya gambar materi — gambar & interaksi diambil otomatis pada tarikan Meta Ads (rincian) berikutnya.</div>}
        {salah.length > 0 && <div className="hint" style={{ marginBottom: 8, color: '#A9472F' }}>Lead bertanda campaign milik project lain (tidak dihitung di sini — perbaiki campaign di lead-nya): {salah.map(x => `${x.campaign} (${x.milik}) ${x.lead} lead: ${x.kode.join(', ')}`).join(' · ')}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(460px, 1fr))', gap: 12 }}>
          {daftar.map(c => (
            <div key={c.nama} style={{ border: '1px solid var(--line, #E6DFD0)', borderRadius: 14, padding: 14, background: 'var(--card, #fff)' }}>
              <div style={{ fontWeight: 700, wordBreak: 'break-word' }}>{c.nama} <span style={{ display: 'inline-block', marginLeft: 6, padding: '1px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700, color: c.jenis === 'organik' ? '#0E2620' : '#fff', background: { lead: '#1E6B47', traffic: '#2F5D8A', awareness: '#7A4E9C', interaksi: '#C08A2B', offline: '#6B776F' }[c.jenis] || '#DDD5C2' }}>{(c.peran?.label || '').toUpperCase()}</span></div>
              {c.peran && <div className="hint" style={{ marginBottom: 4 }}>Tujuan: <b>{c.peran.judul}</b> — diukur dari {c.peran.ukur}</div>}
              <div className="hint" style={{ marginBottom: 8 }}>{c.platform || '-'}{c.riwayat ? ` · iklan tayang ${c.tayangAwal} s.d. ${c.tayangAkhir}, sudah berhenti` : ''} · biaya {rp(c.spend)} · <b>{c.lead} lead</b> · {c.l2} berkualitas · {c.booking} Booking{c.cpl ? ` · ${rp(c.cpl)}/lead` : ''}{c.impresi ? ` · CTR ${pct(c.klik, c.impresi)}` : ''}</div>
              {c.iklan.length > 0 && <div style={{ display: 'flex', gap: 10, marginBottom: 10, overflowX: 'auto' }}>
                {c.iklan.map(a => (
                  <div key={a.ad_id} style={{ width: 140, flex: '0 0 140px', fontSize: 11.5 }}>
                    {a.thumb ? <a href={a.tautan || undefined} target="_blank" rel="noopener"><img src={a.thumb} alt={a.nama} style={{ width: 140, height: 140, objectFit: 'cover', borderRadius: 10, display: 'block' }} /></a>
                      : <div style={{ width: 140, height: 140, borderRadius: 10, background: 'var(--paper, #F5F2EA)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#8A8F86', fontSize: 11, padding: 8 }}>{a.meta ? 'gambar belum tersinkron' : 'Google Ads — tanpa gambar'}</div>}
                    <div style={{ fontWeight: 600, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.nama}>{a.nama}</div>
                    <div className="hint" style={{ fontSize: 11 }}>{a.views3 ? `👁 ${ang(a.views3)} · ` : ''}♥ {ang(a.reaksi)} · 💬 {ang(a.komentar)} · ↗ {ang(a.bagikan)} · 🔖 {ang(a.simpan)}</div>
                    <div className="hint" style={{ fontSize: 11 }}>{c.jenis === 'lead' ? `${ang(a.hasil)} hasil` : `${ang(a.klik)} klik`} · {rp(a.spend)}</div>
                  </div>))}
              </div>}
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.45 }}>{c.analisa.map((x, i) => <li key={i}>{x}</li>)}</ul>
              {c.targeting && <div className="hint" style={{ marginTop: 6, fontSize: 11.5 }}>Targeting: {c.targeting}</div>}
            </div>))}
        </div></>}
    </div>
  );
}
