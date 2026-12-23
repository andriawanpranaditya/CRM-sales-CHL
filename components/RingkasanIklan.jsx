'use client';
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/components/util';

// ===== Ringkasan Iklan Tayang (Analisa Marcom → tab Iklan) =====
// Satu kolom per iklan: gambar materi di atas, keterangan lengkap di bawahnya, diurutkan dari yang paling produktif.
// Penilaian mengikuti tujuan campaign: iklan lead dinilai dari biaya per hasil (chat/form), iklan traffic dari biaya per klik,
// awareness dari biaya per 1.000 tayangan — dibanding rata-rata iklan sejenis di periode & project yang sama.

const ang = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const rp = n => { const v = Number(n) || 0; if (!v) return '—'; if (v >= 1e9) return 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M'; if (v >= 1e6) return 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' jt'; return 'Rp' + Math.round(v).toLocaleString('id-ID'); };
const pct = (a, b) => b ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—';
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl = t => t ? `${Number(String(t).slice(8, 10))} ${BLN[Number(String(t).slice(5, 7)) - 1]}` : '';
const FORMAT = { VIDEO: 'Video', PHOTO: 'Gambar', SHARE: 'Gambar / tautan', STATUS: 'Teks', MULTI_SHARE: 'Carousel' };
const STATUS = { ACTIVE: ['Tayang', '#1F7A4D'], PAUSED: ['Iklan dijeda', '#8A8F86'], CAMPAIGN_PAUSED: ['Campaign dijeda', '#8A8F86'], ADSET_PAUSED: ['Ad set dijeda', '#8A8F86'],
  PENDING_REVIEW: ['Ditinjau Meta', '#B7791F'], IN_PROCESS: ['Diproses', '#B7791F'], WITH_ISSUES: ['Bermasalah', '#C0392B'], DISAPPROVED: ['Ditolak Meta', '#C0392B'], ARCHIVED: ['Diarsipkan', '#8A8F86'], DELETED: ['Dihapus', '#8A8F86'] };
const VONIS = { bagus: ['🟢 Produktif', '#1F7A4D', '#E8F5EC'], cukup: ['🟡 Rata-rata', '#8A6D1F', '#FBF4E0'], mahal: ['🔴 Mahal', '#B03A2E', '#FBE9E6'], boros: ['🔴 Boros', '#B03A2E', '#FBE9E6'], kurang: ['⚪ Data belum cukup', '#6B6F69', '#F1F1EE'] };
const URUT_V = { bagus: 0, cukup: 1, kurang: 2, mahal: 3, boros: 4 };

// Jenis penilaian dari tujuan campaign
function jenis(a) {
  const t = String(a.tujuan || '').toLowerCase();
  if (t === 'traffic') return 'traffic';
  if (t === 'awareness') return 'awareness';
  if (t === 'engagement') return 'interaksi';
  return 'lead';
}

// Pembanding dihitung per tujuan DAN per project (biaya lead rumah subsidi Permai tidak dibandingkan dengan Bio)
function nilai(daftar) {
  const grup = {};
  daftar.forEach(a => { a.jenis = jenis(a); const g = a.jenis + '|' + (a.project || '') + '|' + (a.platform || 'meta'); (grup[g] = grup[g] || []).push(a); });
  const sum = (arr, k) => arr.reduce((t, x) => t + (Number(x[k]) || 0), 0);
  const hitung = (j, arr) => {
    if (j === 'lead') { const h = sum(arr, 'hasil'); return h ? sum(arr, 'spend') / h : 0; }
    if (j === 'traffic') { const k = sum(arr, 'klik'); return k ? sum(arr, 'spend') / k : 0; }
    if (j === 'awareness') { const i = sum(arr, 'impresi'); return i ? sum(arr, 'spend') / i * 1000 : 0; }
    const i = arr.reduce((t, x) => t + x.reaksi + x.komentar + x.bagikan + x.simpan, 0); return i ? sum(arr, 'spend') / i : 0;
  };
  const acuanG = Object.fromEntries(Object.entries(grup).map(([g, arr]) => [g, hitung(g.split('|')[0], arr)]));
  // Ringkasan rata-rata per project untuk iklan lead & traffic
  const acuan = { lead: [], traffic: [], awareness: [], interaksi: [] };
  Object.entries(grup).forEach(([g, arr]) => { const [j, pj, pf] = g.split('|'); if (acuan[j] && acuanG[g]) acuan[j].push({ project: pj, platform: pf, nilai: acuanG[g], n: arr.length }); });
  daftar.forEach(a => {
    const j = a.jenis, ac = acuanG[j + '|' + (a.project || '') + '|' + (a.platform || 'meta')];
    const [ukur, minN, satuan] = j === 'lead' ? [a.hasil, 3, a.platform === 'google' ? 'konversi Google' : 'chat/form'] : j === 'traffic' ? [a.klik, 30, 'klik'] : j === 'awareness' ? [a.impresi / 1000, 1, '1.000 tayangan'] : [a.reaksi + a.komentar + a.bagikan + a.simpan, 20, 'interaksi'];
    a.biayaPer = ukur ? a.spend / ukur : null; a.satuan = satuan; a.acuan = ac;
    const r = a.biayaPer && ac ? a.biayaPer / ac : null;
    if (!ukur) a.vonis = ac && a.spend >= ac * 1.5 ? 'boros' : 'kurang';
    else if (ukur < minN && !(r !== null && r > 1.25)) a.vonis = 'kurang';
    else a.vonis = r === null ? 'kurang' : r <= 0.85 ? 'bagus' : r <= 1.25 ? 'cukup' : 'mahal';
    const beda = r !== null ? Math.round(Math.abs(1 - r) * 100) : 0;
    const banding = r === null ? '' : beda < 10 ? 'setara rata-rata' : r < 1 ? `${beda}% lebih murah dari rata-rata (${rp(ac)})` : `${beda}% lebih mahal dari rata-rata (${rp(ac)})`;
    a.alasan = a.vonis === 'boros' ? `Sudah ${rp(a.spend)} tanpa ${satuan} — matikan atau ganti materi.`
      : a.vonis === 'kurang' && !ukur ? `Biaya baru ${rp(a.spend)}, belum ada ${satuan} — tunggu beberapa hari lagi sebelum menilai.`
      : `${rp(a.biayaPer)} per ${satuan}${banding ? ' — ' + banding : ''}.`
        + (a.vonis === 'bagus' ? ' Layak dinaikkan budget-nya.' : a.vonis === 'cukup' ? ' Pertahankan sambil diuji materi pembanding.' : a.vonis === 'mahal' ? ' Ganti materi/penawaran atau alihkan budget ke iklan yang lebih produktif.' : a.vonis === 'kurang' ? ` Tapi baru ${ang(ukur)} ${satuan} — pantau dulu sebelum menilai.` : '');
  });
  // Juara per project: iklan lead produktif dengan biaya per hasil termurah
  const juara = Object.entries(grup).filter(([g]) => g.startsWith('lead|'))
    .map(([, arr]) => arr.filter(a => a.vonis === 'bagus').sort((a, b) => a.biayaPer - b.biayaPer)[0]).filter(Boolean);
  juara.forEach(a => { a.juara = true; });
  const urut = [...daftar].sort((a, b) => (b.juara ? 1 : 0) - (a.juara ? 1 : 0) || URUT_V[a.vonis] - URUT_V[b.vonis] || (a.jenis === 'lead' ? 0 : 1) - (b.jenis === 'lead' ? 0 : 1)
    || (a.biayaPer ?? 1e15) / (a.acuan || 1) - (b.biayaPer ?? 1e15) / (b.acuan || 1) || b.spend - a.spend);
  return { urut, acuan, juara };
}

// Kotak materi: gambar (Meta / Google PMax), tiruan iklan teks Google Search, atau keterangan bila materi belum ada
function Materi({ a }) {
  const box = { width: 180, height: 180, borderRadius: 10, display: 'block' };
  if (a.thumb) return <a href={a.tautan || undefined} target="_blank" rel="noopener" title={a.tautan ? 'Buka iklan / halaman tujuan' : ''}><img src={a.thumb} alt={a.nama} style={{ ...box, objectFit: 'cover' }} /></a>;
  if (a.platform === 'google' && (a.judulList || []).length) {
    let dom = ''; try { dom = new URL(a.tautan).hostname.replace(/^www\./, ''); } catch {}
    return (
      <div style={{ ...box, background: '#fff', border: '1px solid #DADCE0', padding: 10, overflow: 'hidden', fontFamily: 'Arial, sans-serif', textAlign: 'left', fontWeight: 400 }}>
        <div style={{ fontSize: 10, color: '#202124' }}><b>Bersponsor</b></div>
        <div style={{ fontSize: 10.5, color: '#4D5156', margin: '2px 0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{dom || 'website'}</div>
        <div style={{ fontSize: 13, lineHeight: 1.25, color: '#1A0DAB', marginBottom: 5 }}>{a.judulList.slice(0, 3).join(' | ')}</div>
        <div style={{ fontSize: 10.5, lineHeight: 1.35, color: '#4D5156' }}>{a.teks}</div>
      </div>);
  }
  return <div style={{ ...box, background: 'var(--paper, #F5F2EA)', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: '#8A8F86', fontSize: 11, fontWeight: 400, padding: 10 }}>
    {a.platform === 'google' ? 'Materi Google Ads tampil setelah script Google Ads versi 4 terpasang' : 'Gambar materi terambil otomatis pada tarikan Meta berikutnya'}</div>;
}

const KELOMPOK = [
  ['lead', '🎯 Iklan pencari lead', 'Tujuannya chat WhatsApp / isi form. Dinilai dari biaya per hasil.'],
  ['traffic', '🚶 Iklan traffic (kunjungan)', 'Tujuannya mendatangkan orang ke profil Instagram / website. Dinilai dari biaya per klik, bukan dari jumlah lead.'],
  ['awareness', '📣 Iklan awareness (dikenal)', 'Tujuannya menjangkau sebanyak mungkin orang. Dinilai dari biaya per 1.000 tayangan.'],
  ['interaksi', '💬 Iklan interaksi', 'Tujuannya suka, komentar & share. Dinilai dari biaya per interaksi.'],
];

export default function RingkasanIklan({ project, d1, d2 }) {
  const [x, setX] = useState(null);
  const [err, setErr] = useState('');
  const [tayang, setTayang] = useState(true);
  useEffect(() => {
    if (!d1 || !d2) return;
    let batal = false; setX(null); setErr('');
    api(`/api/kreatif?mode=ringkasan&project=${encodeURIComponent(project || '')}&d1=${d1}&d2=${d2}`, { silent: true })
      .then(r => { if (!batal) setX(r); }).catch(e => { if (!batal) setErr(e.message); });
    return () => { batal = true; };
  }, [project, d1, d2]);
  const semua = x?.iklan || [];
  const nTayang = semua.filter(a => a.status === 'ACTIVE').length;
  const daftar = tayang && nTayang ? semua.filter(a => a.status === 'ACTIVE') : semua;
  const { urut, acuan } = useMemo(() => nilai(daftar.map(a => ({ ...a }))), [x, tayang]); // eslint-disable-line
  const tot = (arr, k) => arr.reduce((t, a) => t + (Number(a[k]) || 0), 0);
  const banyakPj = new Set(urut.map(a => a.project)).size > 1;
  const namaPj = p => String(p || '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  const PF = { meta: 'Meta', google: 'Google' };
  const adaGoogleTanpaMateri = urut.some(a => a.platform === 'google' && !a.adaMateri);

  const sel = { padding: '7px 10px', borderTop: '1px solid var(--line, #E6DFD0)', verticalAlign: 'top', fontSize: 12.5, minWidth: 190, maxWidth: 230, textTransform: 'none', letterSpacing: 'normal', textAlign: 'left', whiteSpace: 'normal' };
  const lbl = { ...sel, position: 'sticky', left: 0, background: 'var(--card, #fff)', fontWeight: 700, color: 'var(--muted, #6B6F69)', minWidth: 150, maxWidth: 150, zIndex: 1, fontSize: 12 };
  const dash = '—';
  const BARIS_SEMUA = [
    ['Penilaian', a => { const [t, c, bg] = VONIS[a.vonis]; return <div><span style={{ display: 'inline-block', padding: '2px 10px', borderRadius: 999, fontWeight: 700, color: c, background: bg }}>{t}</span><div style={{ marginTop: 5, lineHeight: 1.4 }}>{a.alasan}</div></div>; }],
    ['Campaign', a => <div><b style={{ wordBreak: 'break-word' }}>{a.campaign}</b><div className="hint">{PF[a.platform] || 'Meta'}{banyakPj ? ' · ' + namaPj(a.project) : ''}</div></div>],
    ['Status', a => { const [t, c] = a.platform === 'google' ? (a.status === 'ACTIVE' ? ['Tayang', '#1F7A4D'] : ['Tidak tayang 2 hari terakhir', '#8A8F86']) : (STATUS[a.status] || [a.status ? a.status.toLowerCase().replace(/_/g, ' ') : dash, '#8A8F86']); return <span style={{ color: c, fontWeight: 700 }}>{t}</span>; }],
    ['Format · CTA', a => [FORMAT[a.format] || a.format || dash, a.cta].filter(Boolean).join(' · ')],
    ['Tayang', a => a.mulai ? `${tgl(a.mulai)} – ${tgl(a.akhir)}` : dash],
    ['Biaya', a => <b>{rp(a.spend)}</b>],
    ['Tayangan · jangkauan', a => a.reach ? `${ang(a.impresi)} · ${ang(a.reach)} orang` : ang(a.impresi)],
    ['Biaya per 1.000 tayangan', a => a.impresi ? rp(a.spend / a.impresi * 1000) : dash],
    ['Klik · CTR', a => `${ang(a.klik)} · ${pct(a.klik, a.impresi)}`],
    ['Biaya per klik', a => a.klik ? rp(a.spend / a.klik) : dash],
    ['Hasil', a => <span><b>{ang(a.hasil)}</b> <span className="hint">{a.platform === 'google' ? 'konversi Google' : 'chat/form Meta'}</span></span>, ['lead', 'traffic']],
    ['Biaya per hasil', a => a.hasil ? <b>{rp(a.spend / a.hasil)}</b> : dash, ['lead']],
    ['Lead CRM', a => { if (a.leadPerk == null) return a.lead ? `${a.lead} lead · ${a.l2} berkualitas` : dash; const n = a.leadPerk; if (!n) return dash; const f = x => '±' + (x >= 10 ? Math.round(x) : Math.round(x * 10) / 10).toLocaleString('id-ID');
      return <span><b>{f(n)}</b> lead · {f(a.l2Perk)} berkualitas <span className="hint">(perkiraan)</span>{a.spend && n >= 0.5 ? <span className="hint"> · ±{rp(a.spend / n)}/lead</span> : null}{a.lead ? <span className="hint"> · {a.lead} pasti lewat kode</span> : null}</span>; }],
    ['Video: tahan 3 detik', a => a.views3 ? `${ang(a.views3)} (${pct(a.views3, a.impresi)} tayangan)` : dash],
    ['Video: ditonton tuntas', a => a.thruplay ? `${ang(a.thruplay)} (${pct(a.thruplay, a.views3)} dari yang bertahan)` : dash],
    ['Interaksi', a => a.platform === 'google' ? dash : `♥ ${ang(a.reaksi)} · 💬 ${ang(a.komentar)} · ↗ ${ang(a.bagikan)} · 🔖 ${ang(a.simpan)}`],
    ['Teks iklan', a => a.teks || a.judul ? <div style={{ maxHeight: 96, overflow: 'auto', whiteSpace: 'pre-wrap', lineHeight: 1.4 }}>{a.platform === 'google' && a.judul ? <b>{a.judul}</b> : null}{a.platform === 'google' && a.judul ? '\n' : ''}{a.teks}</div> : dash],
  ];

  const Tabel = ({ isi, jenisK }) => {
    const BARIS = BARIS_SEMUA.filter(([, , hanya]) => !hanya || hanya.includes(jenisK))
      .filter(([t]) => !/^Video/.test(t) || isi.some(a => a.views3));
    return (
      <div className="pz-akar no-kartu" style={{ overflowX: 'auto', border: '1px solid var(--line, #E6DFD0)', borderRadius: 12, WebkitOverflowScrolling: 'touch' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: 'max-content', minWidth: '100%' }}>
          <thead><tr>
            <th style={{ ...lbl, borderTop: 'none', verticalAlign: 'bottom' }}>Iklan<div className="hint" style={{ fontWeight: 400 }}>urut dari paling produktif</div></th>
            {isi.map((a, i) => (
              <th key={a.ad_id + a.campaign} style={{ ...sel, borderTop: 'none', background: a.juara ? '#FBF4E0' : undefined }}>
                <div style={{ fontSize: 11, color: 'var(--muted, #6B6F69)', marginBottom: 4 }}>#{i + 1} · {PF[a.platform] || 'Meta'}{a.juara ? ' · 🏆 paling produktif' : ''}</div>
                <Materi a={a} />
                <div style={{ marginTop: 6, fontWeight: 700, fontSize: 13, wordBreak: 'break-word' }}>{a.nama}</div>
              </th>))}
          </tr></thead>
          <tbody>{BARIS.map(([t, f]) => (
            <tr key={t}><td style={lbl}>{t}</td>{isi.map(a => <td key={a.ad_id + a.campaign} style={{ ...sel, background: a.juara ? '#FFFBF0' : undefined }}>{f(a)}</td>)}</tr>))}
          </tbody>
        </table>
      </div>);
  };

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>🖼️ Ringkasan Iklan <span className="hint">— Meta & Google, mana yang produktif ({x ? `${tgl(x.d1)} s.d. ${tgl(x.d2)}` : 'memuat…'})</span></h3>
        {nTayang > 0 && <div style={{ display: 'flex', gap: 6 }}>
          <button className="sort-btn" style={tayang ? { fontWeight: 700 } : undefined} onClick={() => setTayang(true)}>Sedang tayang ({nTayang})</button>
          <button className="sort-btn" style={!tayang ? { fontWeight: 700 } : undefined} onClick={() => setTayang(false)}>Semua di periode ({semua.length})</button>
        </div>}
      </div>
      {err ? <div className="hint" style={{ marginTop: 8 }}>{err}</div> : !x ? <div className="hint" style={{ marginTop: 8 }}>Memuat iklan…</div> : !urut.length ? <div className="hint" style={{ marginTop: 8 }}>Belum ada iklan berbiaya pada periode & project ini.</div> : <>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', margin: '10px 0 4px', fontSize: 13 }}>
          <span>Total biaya <b>{rp(tot(urut, 'spend'))}</b> · {urut.length} iklan</span>
          {KELOMPOK.map(([k, j]) => { const isi = urut.filter(a => a.jenis === k); return isi.length ? <span key={k}>{j.split(' ')[0]} {j.replace(/^\S+\s/, '').replace(/ \(.*\)$/, '')}: <b>{rp(tot(isi, 'spend'))}</b> ({Math.round(tot(isi, 'spend') / Math.max(1, tot(urut, 'spend')) * 100)}%)</span> : null; })}
        </div>
        {adaGoogleTanpaMateri && <div className="hint" style={{ marginBottom: 6 }}>Materi iklan Google (judul, deskripsi, gambar) masuk setelah script Google Ads diperbarui ke versi 4 di akun Google Ads.</div>}
        {KELOMPOK.map(([k, judul, ket]) => {
          const isi = urut.filter(a => a.jenis === k);
          if (!isi.length) return null;
          const ac = (acuan[k] || []).map(v => `${PF[v.platform] || 'Meta'}${banyakPj ? ' ' + namaPj(v.project) : ''} ${rp(v.nilai)}`);
          const satuan = k === 'lead' ? 'per hasil' : k === 'traffic' ? 'per klik' : k === 'awareness' ? 'per 1.000 tayangan' : 'per interaksi';
          const jr = isi.filter(a => a.juara);
          return (
            <div key={k} style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <h4 style={{ margin: 0, fontSize: 15 }}>{judul}</h4>
                <span className="hint">{isi.length} iklan · biaya {rp(tot(isi, 'spend'))}{k !== 'awareness' && k !== 'interaksi' ? ` · ${ang(tot(isi, k === 'lead' ? 'hasil' : 'klik'))} ${k === 'lead' ? 'hasil' : 'klik'}` : ''}{ac.length ? ` · rata-rata ${satuan}: ${ac.join(' · ')}` : ''}</span>
              </div>
              <div className="hint" style={{ marginBottom: 6 }}>{ket}{jr.length ? <> 🏆 {jr.map(j => <b key={j.ad_id}>{j.nama} ({rp(j.biayaPer)} {satuan}) </b>)}</> : null}</div>
              <Tabel isi={isi} jenisK={k} />
            </div>);
        })}
        <p className="hint" style={{ marginTop: 8 }}>Penilaian dibanding rata-rata iklan dengan tujuan, project & platform yang sama pada periode ini (hasil Meta = chat/form, hasil Google = konversi Google, jadi tidak dicampur). 🟢 ≥15% lebih murah dari rata-rata · 🟡 setara · 🔴 &gt;25% lebih mahal, atau sudah 1,5× biaya rata-rata tanpa hasil · ⚪ hasil masih terlalu sedikit untuk dinilai. Lead CRM Meta = perkiraan (±): lead yang tercatat ke campaign dibagi ke iklan-iklannya sesuai porsi chat Meta di hari yang sama (lead Facebook Ads tanpa campaign dibagi ke semua iklan Meta project itu), ditambah lead yang pasti lewat kode iklan — rumusnya sama dengan tabel Performa per Iklan di Analisa Marcom. Google dari lead yang campaign-nya = campaign Google. Geser tabel ke samping untuk iklan lainnya; klik gambar untuk membuka iklan.</p>
      </>}
    </div>
  );
}
