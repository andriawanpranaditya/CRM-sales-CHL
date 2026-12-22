'use client';
// Lead masuk per hari — satu tempat untuk membandingkan lead (per project & kanal), chat iklan Meta,
// biaya iklan dan biaya per lead, lengkap dengan penanda tanggal perubahan (tindak lanjut Diagnosa).
import { useEffect, useMemo, useState } from 'react';
import { api } from '@/components/util';

const tambahHari = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const hariKe = iso => new Date(iso + 'T00:00:00Z').getUTCDay();
const tglLabel = iso => `${HARI[hariKe(iso)]} ${Number(iso.slice(8))} ${BLN[Number(iso.slice(5, 7)) - 1]}`;
const rpPendek = n => !n ? '—' : n >= 1e6 ? `Rp${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 2 })} jt` : `Rp${Math.round(n / 1000).toLocaleString('id-ID')} rb`;
const WARNA = { 'BIO DISTRICT': 'var(--green)', 'PERMAI INDAH': 'var(--brass)' };
const warnaP = (p, i) => WARNA[p] || ['#7a8fa6', '#a67a8f', '#8fa67a'][i % 3];
const pendekP = p => p === 'BIO DISTRICT' ? 'Bio' : p === 'PERMAI INDAH' ? 'Permai' : p;
const KANAL = [['meta', 'Iklan Meta'], ['google', 'Iklan Google'], ['medsos', 'Medsos organik'], ['website', 'Website'], ['walkin', 'Walk-in'], ['lain', 'Lainnya']];
const biayaHari = h => h.biaya.meta + h.biaya.google + h.biaya.lain;

export default function LeadHarian({ proj = '', role = '' }) {
  if (role === 'sales') return null; // akun sales tidak menampilkan panel ini
  return <PanelLeadHarian proj={proj} />;
}

function PanelLeadHarian({ proj }) {
  const [rentang, setRentang] = useState('30');
  const [data, setData] = useState(null);
  const [gagal, setGagal] = useState('');
  const [titik, setTitik] = useState('');

  useEffect(() => {
    let batal = false;
    const hariIni = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const d1 = rentang === 'bulan' ? hariIni.slice(0, 8) + '01' : tambahHari(hariIni, -(Number(rentang) - 1));
    setGagal('');
    api(`/api/lead-harian?d1=${d1}&d2=${hariIni}${proj ? '&project=' + encodeURIComponent(proj) : ''}`)
      .then(j => { if (!batal) setData(j); }).catch(e => { if (!batal) setGagal(e.message); });
    return () => { batal = true; };
  }, [rentang, proj]);

  const tandaPerTgl = useMemo(() => {
    const m = new Map(); (data?.tanda || []).forEach(t => { if (!m.has(t.tgl)) m.set(t.tgl, []); m.get(t.tgl).push(t); }); return m;
  }, [data]);

  // titik banding: tanggal perubahan terakhir (bila ada), atau 7 hari lalu
  const titikPakai = useMemo(() => {
    if (!data) return '';
    if (titik && titik >= data.d1 && titik <= data.d2) return titik;
    const t = [...tandaPerTgl.keys()].sort().pop();
    return t || tambahHari(data.d2, -6);
  }, [data, titik, tandaPerTgl]);

  const banding = useMemo(() => {
    if (!data || !titikPakai) return null;
    const penuh = data.hari.filter(h => h.tgl !== data.hariIni);
    const ambil = (a, b) => penuh.filter(h => h.tgl >= a && h.tgl <= b);
    const seb = ambil(tambahHari(titikPakai, -7), tambahHari(titikPakai, -1));
    let ses = ambil(titikPakai, tambahHari(titikPakai, 6)), termasukHariIni = false;
    if (!ses.length) { ses = data.hari.filter(h => h.tgl >= titikPakai && h.tgl <= tambahHari(titikPakai, 6)); termasukHariIni = ses.length > 0; }
    const ring = arr => {
      const n = arr.length, lead = arr.reduce((a, h) => a + h.total, 0), chat = arr.reduce((a, h) => a + h.chat, 0), biaya = arr.reduce((a, h) => a + biayaHari(h), 0);
      const meta = arr.reduce((a, h) => a + h.kanal.meta + h.kanal.google, 0);
      return { n, lead: n ? lead / n : null, chat: n ? chat / n : null, biaya: n ? biaya / n : null, cpl: lead ? biaya / lead : null, cplIklan: meta ? biaya / meta : null };
    };
    return { seb: ring(seb), ses: ring(ses), termasukHariIni };
  }, [data, titikPakai]);

  if (gagal && /tidak untuk akun sales/i.test(gagal)) return null;
  if (gagal) return <div className="card" style={{ marginTop: 14 }}><h2>📈 Lead Masuk per Hari</h2><div className="hint">Gagal memuat: {gagal}</div></div>;
  if (!data) return <div className="card" style={{ marginTop: 14 }}><h2>📈 Lead Masuk per Hari</h2><div className="hint">Memuat…</div></div>;

  const P = data.projects.length ? data.projects : (proj ? [proj] : []);
  const B = data.bolehBiaya;
  const hari = data.hari;
  const total = hari.reduce((a, h) => a + h.total, 0);
  const totBiaya = hari.reduce((a, h) => a + biayaHari(h), 0);

  // ===== grafik: batang lead bertumpuk per project + garis biaya iklan + penanda perubahan =====
  const W = Math.max(640, hari.length * 26 + 70), H = 230, kiri = 34, kanan = B ? 52 : 12, atas = 14, bawah = 34;
  const lebar = (W - kiri - kanan) / hari.length;
  const maxLead = Math.max(4, ...hari.map(h => h.total));
  const maxBiaya = Math.max(1, ...hari.map(biayaHari));
  const yL = v => atas + (H - atas - bawah) * (1 - v / maxLead);
  const yB = v => atas + (H - atas - bawah) * (1 - v / maxBiaya);
  const xT = i => kiri + lebar * i + lebar / 2;
  const garis = hari.map((h, i) => `${i ? 'L' : 'M'}${xT(i).toFixed(1)},${yB(biayaHari(h)).toFixed(1)}`).join(' ');

  const delta = (a, b, kecilBaik) => {
    if (a == null || b == null || !a) return null;
    const d = (b - a) / a; const baik = kecilBaik ? d < 0 : d > 0;
    return <span style={{ color: Math.abs(d) < 0.05 ? 'var(--muted)' : baik ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(Math.round(d * 100))}%</span>;
  };
  const f1 = v => v == null ? '—' : v.toLocaleString('id-ID', { maximumFractionDigits: 1 });
  const barisBanding = [
    ['Lead masuk per hari', banding?.seb.lead, banding?.ses.lead, f1, false],
    ...(B ? [['Chat iklan Meta per hari', banding?.seb.chat, banding?.ses.chat, f1, false],
      ['Biaya iklan per hari', banding?.seb.biaya, banding?.ses.biaya, rpPendek, true],
      ['Biaya per lead (semua lead)', banding?.seb.cpl, banding?.ses.cpl, rpPendek, true],
      ['Biaya per lead dari iklan', banding?.seb.cplIklan, banding?.ses.cplIklan, rpPendek, true]] : [])];

  return (
    <div className="card" style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>📈 Lead Masuk per Hari {B && <span className="hint">— dibanding chat & biaya iklan di hari yang sama</span>}</h2>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[['14', '14 hari'], ['30', '30 hari'], ['bulan', 'Bulan ini'], ['90', '90 hari']].map(([k, l]) =>
            <button key={k} className={'sort-btn' + (rentang === k ? ' active' : '')} onClick={() => setRentang(k)}>{l}</button>)}
        </div>
      </div>
      <div className="hint" style={{ margin: '4px 0 10px' }}>
        {proj || 'Semua project'} · {tglLabel(data.d1)} – {tglLabel(data.d2)} · {total} lead{B ? ` · biaya iklan ${rpPendek(totBiaya)}${total ? ` · rata-rata ${rpPendek(totBiaya / total)} per lead` : ''}` : ''}.
        Dihitung dari tanggal masuk lead; hari ini belum penuh.
      </div>

      {banding && (
        <div style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 6 }}>
            <b>⚖️ Pembanding sebelum vs sesudah</b>
            <label className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>titik banding
              <input type="date" value={titikPakai} min={data.d1} max={data.d2} onChange={e => setTitik(e.target.value)} />
            </label>
            {tandaPerTgl.has(titikPakai) && <span className="hint">✎ ada {tandaPerTgl.get(titikPakai).length} perubahan dicatat di tanggal ini</span>}
          </div>
          <div className="pz-akar no-kartu" style={{ overflowX: 'auto' }}>
            <table style={{ minWidth: 460 }}><thead><tr>
              <th style={{ textAlign: 'left' }}>Rata-rata</th>
              <th>7 hari sebelum <span className="hint">({banding.seb.n} hari)</span></th>
              <th>Sejak {tglLabel(titikPakai)} <span className="hint">({banding.ses.n} hari{banding.termasukHariIni ? ', termasuk hari ini' : ''})</span></th>
              <th>Perubahan</th></tr></thead>
              <tbody>{barisBanding.map(([l, a, b, f, kecil]) => (
                <tr key={l}><td>{l}</td><td style={{ textAlign: 'center' }}>{f(a)}</td><td style={{ textAlign: 'center' }}><b>{f(b)}</b></td><td style={{ textAlign: 'center' }}>{banding.termasukHariIni ? <span className="hint">tunggu besok</span> : (delta(a, b, kecil) || '—')}</td></tr>))}</tbody>
            </table>
          </div>
          {banding.termasukHariIni
            ? <div className="hint" style={{ marginTop: 4 }}>Sesudah titik banding baru ada hari ini yang belum penuh, jadi persentase perubahan belum ditampilkan — mulai besok angka pembanding memakai hari yang sudah penuh.</div>
            : banding.ses.n < 3 && <div className="hint" style={{ marginTop: 4 }}>Data sesudah titik banding baru {banding.ses.n} hari — tunggu minimal 3–7 hari sebelum menyimpulkan.</div>}
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: Math.min(W, 640), height: 'auto', display: 'block' }} role="img" aria-label="Grafik lead masuk per hari">
          {[0, 0.5, 1].map(f => <g key={f}>
            <line x1={kiri} x2={W - kanan} y1={yL(maxLead * f)} y2={yL(maxLead * f)} stroke="var(--line)" strokeDasharray={f ? '3 3' : ''} />
            <text x={kiri - 5} y={yL(maxLead * f) + 3} fontSize="9" textAnchor="end" fill="var(--muted)">{Math.round(maxLead * f)}</text>
            {B && <text x={W - kanan + 5} y={yB(maxBiaya * f) + 3} fontSize="9" fill="var(--red)">{f ? rpPendek(maxBiaya * f).replace('Rp', '') : ''}</text>}
          </g>)}
          {hari.map((h, i) => {
            const akhir = hari.length > 20 ? (i % Math.ceil(hari.length / 15) === 0 || i === hari.length - 1) : true;
            const minggu = hariKe(h.tgl) === 0 || hariKe(h.tgl) === 6;
            let y0 = yL(0);
            return <g key={h.tgl}>
              {minggu && <rect x={kiri + lebar * i} y={atas} width={lebar} height={H - atas - bawah} fill="var(--muted)" opacity=".06" />}
              {P.map((p, k) => { const n = h.lead[p] || 0; if (!n) return null; const tinggi = yL(0) - yL(n); y0 -= tinggi;
                return <rect key={p} x={kiri + lebar * i + lebar * 0.18} y={y0} width={lebar * 0.64} height={Math.max(0, tinggi)} fill={warnaP(p, k)} rx="2"><title>{`${tglLabel(h.tgl)} · ${pendekP(p)}: ${n} lead`}</title></rect>; })}
              {h.total > 0 && <text x={xT(i)} y={yL(h.total) - 3} fontSize="9" textAnchor="middle" fill="var(--muted)">{h.total}</text>}
              {akhir && <text x={xT(i)} y={H - bawah + 13} fontSize="9" textAnchor="middle" fill="var(--muted)">{Number(h.tgl.slice(8))}</text>}
              {akhir && (i === 0 || h.tgl.slice(8) === '01') && <text x={xT(i)} y={H - bawah + 25} fontSize="9" textAnchor="middle" fill="var(--muted)">{BLN[Number(h.tgl.slice(5, 7)) - 1]}</text>}
              {tandaPerTgl.has(h.tgl) && <g><line x1={xT(i)} x2={xT(i)} y1={atas} y2={H - bawah} stroke="var(--brass)" strokeWidth="1.5" strokeDasharray="4 3" />
                <text x={xT(i) + 3} y={atas + 9} fontSize="10" fill="var(--brass)">✎</text>
                <title>{tandaPerTgl.get(h.tgl).map(t => `${t.indikator}: ${t.catatan}`).join('\n')}</title></g>}
            </g>;
          })}
          {B && <path d={garis} fill="none" stroke="var(--red)" strokeWidth="1.8" opacity=".85" />}
          {B && hari.map((h, i) => biayaHari(h) ? <circle key={h.tgl} cx={xT(i)} cy={yB(biayaHari(h))} r="2.2" fill="var(--red)"><title>{`${tglLabel(h.tgl)} · biaya iklan ${rpPendek(biayaHari(h))}`}</title></circle> : null)}
        </svg>
      </div>
      <div className="hint" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '4px 0 10px' }}>
        {P.map((p, k) => <span key={p}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: warnaP(p, k), marginRight: 4 }} />Lead {pendekP(p)}</span>)}
        {B && <span><span style={{ display: 'inline-block', width: 14, height: 2, background: 'var(--red)', marginRight: 4, verticalAlign: 'middle' }} />Biaya iklan (sumbu kanan)</span>}
        <span style={{ color: 'var(--brass)' }}>✎ garis putus = tanggal perubahan yang dicatat di Diagnosa</span>
        <span>arsir = Sabtu & Minggu</span>
      </div>

      <div className="pz-akar no-kartu" style={{ overflowX: 'auto', maxHeight: 460 }}>
        <table style={{ minWidth: B ? 980 : 720, fontSize: 13 }}>
          <thead><tr>
            <th style={{ textAlign: 'left' }}>Tanggal</th>
            {P.length > 1 && P.map(p => <th key={p}>{pendekP(p)}</th>)}
            <th>Total lead</th>
            {KANAL.map(([k, l]) => <th key={k} className="hint" style={{ fontWeight: 600 }}>{l}</th>)}
            {B && <><th>Chat iklan Meta</th><th>Biaya iklan</th><th>Biaya per lead</th></>}
            <th style={{ textAlign: 'left' }}>Perubahan</th>
          </tr></thead>
          <tbody>
            {[...hari].reverse().map(h => {
              const by = biayaHari(h), mg = hariKe(h.tgl) === 0 || hariKe(h.tgl) === 6;
              return <tr key={h.tgl} style={mg ? { background: 'rgba(127,127,127,.06)' } : undefined}>
                <td style={{ whiteSpace: 'nowrap' }}>{tglLabel(h.tgl)}{h.tgl === data.hariIni ? <span className="hint"> · s.d. sekarang</span> : ''}</td>
                {P.length > 1 && P.map(p => <td key={p} style={{ textAlign: 'center' }}>{h.lead[p] || '·'}</td>)}
                <td style={{ textAlign: 'center' }}><b>{h.total || '·'}</b></td>
                {KANAL.map(([k]) => <td key={k} style={{ textAlign: 'center' }} className={h.kanal[k] ? '' : 'hint'}>{h.kanal[k] || '·'}</td>)}
                {B && <>
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>{h.chat || '·'}{h.chat && h.kanal.meta < h.chat ? <span className="hint" title="chat iklan Meta di hari ini yang belum tercatat jadi lead Iklan Meta"> · {h.chat - h.kanal.meta} belum</span> : null}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} title={`Meta ${rpPendek(h.biaya.meta)} · Google ${rpPendek(h.biaya.google)}${h.biaya.lain ? ' · lainnya ' + rpPendek(h.biaya.lain) : ''}`}>{rpPendek(by)}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{by && h.total ? rpPendek(by / h.total) : by ? <span style={{ color: 'var(--red)' }}>0 lead</span> : '—'}</td>
                </>}
                <td style={{ fontSize: 12, minWidth: 180 }}>{(tandaPerTgl.get(h.tgl) || []).map((t, i) => <div key={i} title={t.catatan}>✎ {t.indikator}</div>)}</td>
              </tr>;
            })}
          </tbody>
          <tfoot><tr style={{ fontWeight: 700 }}>
            <td>Total</td>
            {P.length > 1 && P.map(p => <td key={p} style={{ textAlign: 'center' }}>{hari.reduce((a, h) => a + (h.lead[p] || 0), 0)}</td>)}
            <td style={{ textAlign: 'center' }}>{total}</td>
            {KANAL.map(([k]) => <td key={k} style={{ textAlign: 'center' }}>{hari.reduce((a, h) => a + h.kanal[k], 0)}</td>)}
            {B && <><td style={{ textAlign: 'center' }}>{hari.reduce((a, h) => a + h.chat, 0)}</td><td style={{ textAlign: 'right' }}>{rpPendek(totBiaya)}</td><td style={{ textAlign: 'right' }}>{total ? rpPendek(totBiaya / total) : '—'}</td></>}
            <td />
          </tr></tfoot>
        </table>
      </div>
      <div className="hint" style={{ marginTop: 6 }}>
        Kanal: <b>Iklan Meta/Google</b> = lead dengan campaign iklan atau sumber Facebook Ads/Google Ads · <b>Medsos organik</b> = Instagram/TikTok/Facebook tanpa campaign iklan · <b>Lainnya</b> = agent, referensi, pameran, dll.
        {B ? ' Biaya iklan = tarikan otomatis Meta & Google Ads per hari (arahkan kursor ke angka untuk rinciannya). "belum" = chat iklan Meta di hari itu yang lebih banyak dari lead Iklan Meta yang diinput.' : ''}
      </div>
    </div>
  );
}
