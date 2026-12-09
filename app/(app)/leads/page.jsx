'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Toast, { toast } from '@/components/Toast';
import { api, fmtDate, fmtRp, reminder } from '@/components/util';

const SEL = { New: ['var(--blue-soft)', 'var(--blue)'], Cold: ['var(--cold-bg)', 'var(--cold-fg)'], Warm: ['var(--brass-soft)', 'var(--brass-deep)'], Hot: ['var(--hot-bg)', 'var(--hot-fg)'], Appointment: ['var(--blue-soft)', 'var(--blue)'], 'Site Visit': ['var(--blue-soft)', 'var(--blue)'], Booking: ['var(--green-soft)', 'var(--green)'], Closing: ['var(--green)', 'var(--on-green)'], Lost: ['var(--red-soft)', 'var(--red)'], Drop: ['var(--red-soft)', 'var(--red)'] };

// Perubahan data lead dari sales — menunggu persetujuan Manager
function PersetujuanUbah({ onSelesai }) {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false);
  const muat = () => api('/api/lead-ubah').then(setD).catch(() => {});
  useEffect(() => { muat(); }, []);
  if (!d || !d.ajuan.length) return null;
  const tampil = (f, v) => f === 'kontak' ? (Array.isArray(v) && v.length ? v.map(k => [k.nama, k.hubungan, k.wa].filter(Boolean).join(' · ')).join('; ') : '—')
    : f === 'budget' ? (Number(v) ? 'Rp' + Number(v).toLocaleString('id-ID') : '—') : f === 'tgl' ? (String(v || '').slice(0, 10) || '—') : (String(v ?? '').trim() || '—');
  const aksi = async (body, pesan) => { setBusy(true); try { await api('/api/lead-ubah', { method: 'POST', body: JSON.stringify(body) }); toast(pesan); await muat(); onSelesai?.(); } catch (e) { toast(e.message); } finally { setBusy(false); } };
  return (<div className="card" style={{ marginBottom: 12, borderColor: 'var(--brass)' }}>
    <b>✏️ Perubahan data dari sales — menunggu persetujuan ({d.ajuan.length})</b>
    <div className="tbl-wrap"><table style={{ marginTop: 8 }}><thead><tr><th>Lead</th><th>Diajukan</th><th>Perubahan</th><th></th></tr></thead>
      <tbody>{d.ajuan.map(a => <tr key={a.id}>
        <td><b>{a.lead_code}</b> {a.nama_lead}<span className="sub2">{[a.project, a.sales].filter(Boolean).join(' · ')}</span></td>
        <td>{a.nama_pengaju}<span className="sub2">{new Date(a.created_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span></td>
        <td>{(a.perubahan || []).map((u, i) => <div key={i} style={{ fontSize: 12.5 }}><b>{d.label[u.field] || u.field}:</b> <s style={{ color: 'var(--muted)' }}>{tampil(u.field, u.lama)}</s> → <b>{tampil(u.field, u.baru)}</b></div>)}</td>
        <td style={{ whiteSpace: 'nowrap' }}><button className="btn btn-primary" style={{ width: 'auto', padding: '4px 10px' }} disabled={busy} onClick={() => aksi({ aksi: 'setujui', id: a.id }, 'Perubahan disetujui & diterapkan')}>Setujui</button>{' '}
          <button className="sort-btn" disabled={busy} onClick={() => { const al = prompt('Alasan menolak (opsional)?') ; if (al !== null) aksi({ aksi: 'tolak', id: a.id, alasan: al }, 'Perubahan ditolak'); }}>Tolak</button></td></tr>)}</tbody></table></div>
  </div>);
}

// Gabung lead dobel (daftar disepakati di lib/gabung-lead.js) — khusus Manager; muncul sampai dijalankan
function GabungLead({ onSelesai }) {
  const [st, setSt] = useState(null), [hasil, setHasil] = useState(null), [jalan, setJalan] = useState(false);
  useEffect(() => { api('/api/leads/gabung').then(setSt).catch(() => {}); }, []);
  if (!st || (st.sudah && !hasil)) return null;
  const proses = async cek => {
    if (!cek && !confirm('Gabungkan semua lead dobel sesuai daftar? Lead yang digabung akan dihapus setelah datanya dipindahkan.')) return;
    setJalan(true);
    try { const d = await api('/api/leads/gabung', { method: 'POST', body: JSON.stringify({ cek }) }); setHasil(d); if (!cek) { toast('Lead dobel berhasil digabung'); onSelesai?.(); setSt({ ...st, sudah: true }); } }
    catch (e) { toast(e.message); } finally { setJalan(false); }
  };
  return (<div className="card" style={{ marginBottom: 12, borderColor: 'var(--brass)' }}>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
      <b>🧹 Gabung lead dobel</b><span className="hint">{st.jumlah} kelompok sesuai daftar yang disepakati · transaksi, follow up, janji temu &amp; berkas dipindah ke lead yang disimpan</span>
      <span style={{ flex: 1 }} />
      {!st.sudah && <><button className="sort-btn" disabled={jalan} onClick={() => proses(true)}>Cek</button>
        {hasil?.cek && <button className="btn btn-primary" style={{ width: 'auto' }} disabled={jalan} onClick={() => proses(false)}>Gabungkan</button>}</>}
    </div>
    {hasil && <div className="tbl-wrap" style={{ marginTop: 10 }}><table><thead><tr><th>Disimpan</th><th>Digabung</th><th>Data dipindah</th><th>Status</th><th>Keterangan</th></tr></thead>
      <tbody>{hasil.hasil.map((x, i) => <tr key={i}><td><b>{x.simpan}</b> {x.namaUtama || ''}</td><td>{(x.namaLain || x.gabung).join(', ')}</td>
        <td>{Object.entries(x.pindah || {}).map(([t, n]) => `${t} ${n}`).join(' · ') || '—'}</td><td>{x.status}</td><td className="hint">{[x.ket, ...(x.pesan || [])].filter(Boolean).join(' · ')}</td></tr>)}</tbody></table></div>}
  </div>);
}

// Alihkan lead massal (Manager) — mis. sales resign: lead dibagi rata ke sales aktif yang dipilih
const STATUS_TUTUP = ['Booking', 'Closing', 'Drop'];
function AlihkanLead({ dari, proj, leads, set, salesList, nonaktif, onTutup, onSelesai }) {
  const milik = (leads || []).filter(l => l.sales === dari && (!proj || l.project === proj));
  const perStatus = {}; milik.forEach(l => { const s = l.status || 'New'; perStatus[s] = (perStatus[s] || 0) + 1; });
  const daftarStatus = [...(set.status || []).filter(s => perStatus[s]), ...Object.keys(perStatus).filter(s => !(set.status || []).includes(s))];
  const projLead = [...new Set(milik.map(l => l.project).filter(Boolean))];
  const pegang = s => { const p = set.sales_project?.[s]; return !p || projLead.some(x => p.includes(x)); };
  const kandidat = salesList.filter(s => s !== dari && pegang(s));
  const [ke, setKe] = useState([]);
  const [st, setSt] = useState(() => daftarStatus.filter(s => !STATUS_TUTUP.includes(s)));
  const [jadwal, setJadwal] = useState(true);
  const [pra, setPra] = useState(null), [busy, setBusy] = useState(false);
  const togel = (arr, set_, v) => { set_(arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]); setPra(null); };
  const body = cek => JSON.stringify({ dari, ke, status: st, project: proj || '', jadwal_baru: jadwal, cek });
  async function cek() {
    setBusy(true);
    try { setPra(await api('/api/leads/alihkan', { method: 'POST', body: body(true) })); } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  async function jalan() {
    if (!pra || !pra.total) return;
    if (!confirm(`Alihkan ${pra.total} lead ${dari} ke ${Object.entries(pra.per_sales).filter(([, n]) => n).map(([s, n]) => s + ' (' + n + ')').join(', ')}?`)) return;
    setBusy(true);
    try {
      const r = await api('/api/leads/alihkan', { method: 'POST', body: body(false) });
      toast(`${r.total} lead dialihkan${r.janjian ? ' · ' + r.janjian + ' janjian ikut pindah' : ''}`);
      onSelesai?.();
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }
  const jml = milik.filter(l => st.includes(l.status || 'New')).length;
  return (<div className="card" style={{ marginBottom: 12, borderColor: 'var(--brass)' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
      <b>↪️ Alihkan lead {dari}{nonaktif ? ' (akun nonaktif)' : ''}{proj ? ' · ' + proj : ''}</b>
      <button className="sort-btn" onClick={onTutup}>Tutup</button>
    </div>
    <div className="hint" style={{ margin: '4px 0 10px' }}>Lead dibagi rata ke sales yang dipilih (hanya ke sales yang memegang project lead tsb). Riwayat oper tercatat, janjian yang akan datang ikut pindah, dan sales penerima dapat notifikasi. Transaksi Reserved/Booking/Closing tetap tercatat atas nama {dari}.</div>
    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>1 · Status lead yang dialihkan</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
      {daftarStatus.map(s => <label key={s} className="sort-btn" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer', background: st.includes(s) ? 'var(--green-soft)' : undefined }}>
        <input type="checkbox" checked={st.includes(s)} onChange={() => togel(st, setSt, s)} />{s} ({perStatus[s]})</label>)}
    </div>
    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>2 · Bagi ke sales</div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
      {kandidat.length ? kandidat.map(s => <label key={s} className="sort-btn" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer', background: ke.includes(s) ? 'var(--green-soft)' : undefined }}>
        <input type="checkbox" checked={ke.includes(s)} onChange={() => togel(ke, setKe, s)} />{s}{set.sales_project?.[s] ? <span className="hint">· {set.sales_project[s].join(', ')}</span> : null}</label>)
        : <span className="hint">Tidak ada sales aktif yang memegang project lead ini.</span>}
      {kandidat.length > 1 && <button className="sort-btn" onClick={() => { setKe(ke.length === kandidat.length ? [] : kandidat); setPra(null); }}>{ke.length === kandidat.length ? 'Batal pilih semua' : 'Pilih semua'}</button>}
    </div>
    <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 13, margin: '6px 0 10px' }}>
      <input type="checkbox" checked={jadwal} onChange={e => { setJadwal(e.target.checked); setPra(null); }} />
      Mulai jadwal FU wajib dari Hari 1 (sales baru memperkenalkan diri ke konsumen hari ini) — tidak berlaku untuk Booking/Closing/Drop
    </label>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <button className="sort-btn" disabled={busy || !ke.length || !st.length || !jml} onClick={cek}>Pratinjau pembagian ({jml} lead)</button>
      {pra && <button className="btn btn-primary" style={{ width: 'auto', padding: '8px 16px' }} disabled={busy || !pra.total} onClick={jalan}>Alihkan {pra.total} lead</button>}
    </div>
    {pra && <div style={{ marginTop: 10, fontSize: 13.5 }}>
      {Object.entries(pra.per_sales).map(([s, n]) => <div key={s}>→ <b>{s}</b>: {n} lead</div>)}
      {pra.dilewati?.length > 0 && <div className="hint" style={{ marginTop: 4 }}>{pra.dilewati.length} lead dilewati: {pra.dilewati.slice(0, 5).map(x => x.lead_code + ' (' + (x.project || '-') + ')').join(', ')}{pra.dilewati.length > 5 ? '…' : ''} — tidak ada sales tujuan yang memegang project-nya.</div>}
    </div>}
  </div>);
}

export default function LeadsPage() {
  const [leads, setLeads] = useState(null);
  const [set, setSet] = useState({ status: [], project: [] });
  const [proj, setProj] = useState('');
  const [fDate, setFDate] = useState('');
  const [fSales, setFSales] = useState('');
  const [fStatus, setFStatus] = useState('');
  // Tautan dari Beranda: /leads?status=Warm
  useEffect(() => { const st = new URLSearchParams(window.location.search).get('status'); if (st) setFStatus(st); }, []);
  // Tautan dari Beranda: /leads?lead=LEAD-0123 → tampilkan lead itu saja & buka riwayatnya
  const [fKode, setFKode] = useState('');
  useEffect(() => { const k = new URLSearchParams(window.location.search).get('lead'); if (k) setFKode(k); }, []);
  // Hasil pencarian lead (🔍 di bar atas) saat sudah berada di halaman ini
  useEffect(() => { const f = e => { setKodeDibuka(''); setFKode(e.detail || ''); }; window.addEventListener('buka-lead', f); return () => window.removeEventListener('buka-lead', f); }, []);
  const [fAsal, setFAsal] = useState('');
  // Filter sumber lead: 'S:<sumber>' atau 'W:<walk in tahu dari>' (sub-pilihan Walk In)
  const [fSumber, setFSumber] = useState('');
  const asalLead = l => l.creator_role === 'markom' ? (l.sales ? 'Marcom → Sales' : 'Marcom (belum diserahkan)') : 'Non-Marcom'; // asal lead: marcom belum diserahkan / marcom → sales / non-marcom
  const [sortBy, setSortBy] = useState('terbaru');
  const [tab, setTab] = useState('lead');       // 'lead' | 'fu'
  const [me, setMe] = useState(null);
  const [fus, setFus] = useState([]);           // riwayat FU lintas lead (tab 2)
  const [sel, setSel] = useState(null);         // lead_code terpilih
  const [detail, setDetail] = useState(null);   // timeline lead terpilih
  const [loadDet, setLoadDet] = useState(false);

  const load = () => Promise.all([api('/api/leads'), api('/api/settings'), api('/api/auth/me'), api('/api/followups')])
    .then(([l, s, u, f]) => { setLeads(l); setSet(s); setMe(u); setFus(f); }).catch(e => toast(e.message));

  // Buka timeline satu lead
  async function bukaLead(kode) {
    if (sel === kode) { setSel(null); setDetail(null); return; }
    setSel(kode); setDetail(null); setLoadDet(true);
    try { setDetail(await api('/api/lead-detail?lead_code=' + encodeURIComponent(kode))); }
    catch (e) { toast(e.message); setSel(null); }
    finally { setLoadDet(false); }
  }
  const jam = x => x ? new Date(x).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace('.', ':') : '—';
  const selisih = (a, b) => {
    if (!a || !b) return null;
    const m = Math.round((new Date(b) - new Date(a)) / 60000);
    if (m < 0) return null;
    if (m < 60) return { t: m + ' menit', w: 'var(--green)' };
    const j = Math.round(m / 60);
    if (j < 24) return { t: j + ' jam', w: j <= 1 ? 'var(--green)' : 'var(--brass)' };
    return { t: Math.round(j / 24) + ' hari', w: 'var(--red)' };
  };
  useEffect(() => { load(); }, []);

  async function ubahStatus(id, status) {
    let alasan = '';
    if (status === 'Drop') {
      alasan = (window.prompt('Alasan drop wajib diisi.\nContoh: tidak ada respon sampai Day-60 / sudah beli di tempat lain / budget tidak sesuai / minta tidak dihubungi lagi') || '').trim();
      if (!alasan) { toast('Drop dibatalkan — alasan belum diisi'); setLeads(ls => [...ls]); return; }
    }
    try {
      await api('/api/leads', { method: 'PATCH', body: JSON.stringify({ id, status, alasan }) });
      setLeads(ls => ls.map(l => l.id === id ? { ...l, status } : l));
      toast('Status ter-update');
    } catch (e) { toast(e.message); }
  }
  async function hapus(l) {
    if (!confirm('Hapus ' + l.lead_code + ' — ' + l.nama + '?\nFollow up & transaksi lead ini ikut terhapus. Tidak bisa dibatalkan.')) return;
    try {
      await api('/api/leads', { method: 'DELETE', body: JSON.stringify({ id: l.id }) });
      setLeads(ls => ls.filter(x => x.id !== l.id));
      toast(l.lead_code + ' terhapus');
    } catch (e) { toast(e.message); }
  }

  // Pilihan sales hanya nama akun Sales aktif (menu Pengguna); nama agent / data lama tidak bisa dipilih
  const salesList = useMemo(() => [...new Set([...(set?.sales || []), ...(set?.sales_saya ? [set.sales_saya] : [])])].sort(), [set]);
  // Filter sales: akun aktif + akun nonaktif (mis. sales resign) + nama lain yang masih tercatat di data lead (agent / data lama)
  const filterSales = useMemo(() => {
    const n = {}; (leads || []).forEach(l => { if (l.sales) n[l.sales] = (n[l.sales] || 0) + 1; });
    const aktif = new Set(salesList), non = new Set(set?.sales_nonaktif || []);
    const nonaktif = [...non].filter(s => n[s] && !aktif.has(s)).sort();
    const lain = Object.keys(n).filter(s => !aktif.has(s) && !non.has(s)).sort();
    return { n, aktif: salesList, nonaktif, lain, isNon: s => non.has(s) && !aktif.has(s) };
  }, [leads, salesList, set]);
  const [alih, setAlih] = useState(null); // panel alihkan lead massal

  // Waktu follow up terakhir per lead (pesan otomatis WA tidak dihitung)
  const [fuTerakhir, fuRec] = useMemo(() => {
    const m = {}, rec = {};
    (fus || []).forEach(f => { if (f.created_by === 'auto-wa') return; const t = f.created_at || f.tgl; if (t && (!m[f.lead_code] || t > m[f.lead_code])) { m[f.lead_code] = t; rec[f.lead_code] = f; } });
    return [m, rec];
  }, [fus]);
  const jamFU = t => new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const rows = useMemo(() => {
    if (!leads) return [];
    // Lead yang dibuka dari Beranda / pencarian tampil apa pun filter yang sedang aktif
    let r = fKode ? leads.filter(l => l.lead_code === fKode) : leads.filter(l =>
      (!proj || l.project === proj) &&
      (!fSales || l.sales === fSales) &&
      (!fStatus || l.status === fStatus) &&
      (!fAsal || asalLead(l) === fAsal) &&
      (!fSumber || (fSumber.startsWith('W:') ? /walk/i.test(l.sumber || '') && (l.walkin_info || '(tanpa info)') === fSumber.slice(2) : (l.sumber || '(tidak diisi)') === fSumber.slice(2))) &&
      (!fDate || String(l.tgl || '').slice(0, 10) === fDate) &&
      (!fKode || l.lead_code === fKode));
    const stIdx = st => { const i = (set.status || []).indexOf(st); return i < 0 ? 99 : i; };
    if (sortBy === 'terbaru') r.sort((a, b) => b.id - a.id);
    else if (sortBy === 'terlama') r.sort((a, b) => a.id - b.id);
    else if (sortBy === 'sales') r.sort((a, b) => (a.sales || '').localeCompare(b.sales || '') || b.id - a.id);
    else if (sortBy === 'status') r.sort((a, b) => stIdx(a.status) - stIdx(b.status) || b.id - a.id);
    // Follow up terbaru: lead yang paling baru di-FU di atas; yang belum pernah di-FU di paling bawah
    else if (sortBy === 'fu') r.sort((a, b) => String(fuTerakhir[b.lead_code] || '').localeCompare(String(fuTerakhir[a.lead_code] || '')) || b.id - a.id);
    return r;
  }, [leads, proj, fSales, fStatus, fAsal, fDate, sortBy, set.status, fKode, fSumber, fuTerakhir]);
  // Buka riwayat lead yang dituju dari Beranda (sekali, setelah data lead dimuat)
  const [kodeDibuka, setKodeDibuka] = useState('');
  useEffect(() => { if (fKode && leads && kodeDibuka !== fKode && leads.some(l => l.lead_code === fKode)) { setKodeDibuka(fKode); bukaLead(fKode); } }, [fKode, leads]); // eslint-disable-line

  function panelRiwayat() {
    return (
      <div style={{ padding: '4px 2px 10px' }}>
          {loadDet ? <span className="hint">Memuat riwayat…</span> : !detail ? null : (() => {
            const L = detail.lead;
            const fuList = detail.fus || [], asg = detail.assigns || [], tr = detail.trx || [];
            const terima = asg.length ? asg[asg.length - 1].created_at : L.created_at;
            const fu1 = fuList.length ? fuList[0].created_at : null;
            const respon = selisih(terima, fu1);
            const r2 = reminder(L.next_fu);
            const ev = [];
            ev.push({ w: L.created_at, ikon: '🟢', judul: 'Lead masuk', ket: (L.sumber || 'Tidak diisi') + (L.walkin_info ? ' · via ' + L.walkin_info : '') + (L.sumber_detail ? ' · ' + L.sumber_detail : '') + (L.created_by ? ' · diinput ' + L.created_by : '') });
            asg.forEach(a => ev.push({ w: a.created_at, ikon: '📮', judul: a.dari ? 'Dioper ' + a.dari + ' → ' + a.ke : 'Ditugaskan ke ' + a.ke, ket: 'oleh ' + (a.oleh || '-') }));
            fuList.forEach((f, i) => ev.push({
              w: f.created_at, ikon: '💬', judul: 'Follow Up #' + (i + 1) + (f.created_by ? ' oleh ' + f.created_by : ''),
              ket: f.detail + (f.objection ? ' · objection: ' + f.objection : '') + (f.next_action ? ' · next: ' + f.next_action : '') + (f.next_tgl ? ' ' + fmtDate(f.next_tgl) : ''),
              tglFU: f.tgl,
            }));
            tr.forEach(t => ev.push({
              w: t.created_at || t.tgl, ikon: t.jenis === 'Booking' ? '🔴' : t.jenis === 'Reserved' ? '🟡' : '⚪',
              judul: t.jenis + (t.unit ? ' — ' + t.unit : ''), ket: fmtRp(t.nilai_jual || t.nilai) + (t.catatan ? ' · ' + t.catatan : ''),
            }));
            ev.sort((a, b) => new Date(a.w) - new Date(b.w));
            return (<>
              <h2 style={{ marginBottom: 2 }}>{L.lead_code} — {L.nama}</h2>
              <div className="hint" style={{ marginBottom: 10 }}>
                {L.wa || '-'} · {L.project || '-'} · sumber {L.sumber || '-'}{L.walkin_info ? ' via ' + L.walkin_info : ''}{L.sumber_detail ? ' (' + L.sumber_detail + ')' : ''} · PIC <b>{L.sales || 'belum ada'}</b> · status <b>{L.status}</b>
              </div>
              <div className="kpi-grid" style={{ marginBottom: 12 }}>
                <div className="kpi"><div className="kpi-label">Lead Diterima Sales</div>
                  <div className="kpi-val" style={{ fontSize: 16 }}>{jam(terima)}</div>
                  <div className="hint">{asg.length ? 'dari ' + (asg[asg.length - 1].dari || 'input awal') : 'sejak lead dibuat'}</div></div>
                <div className="kpi"><div className="kpi-label">Follow Up Pertama</div>
                  <div className="kpi-val" style={{ fontSize: 16 }}>{fu1 ? jam(fu1) : '—'}</div>
                  <div className="hint">{respon ? <b style={{ color: respon.w }}>respon {respon.t} setelah terima</b> : 'belum di-follow up'}</div></div>
                <div className="kpi"><div className="kpi-label">Total Follow Up</div>
                  <div className="kpi-val">{fuList.length}</div>
                  <div className="hint">{fuList.length ? 'terakhir ' + jam(fuList[fuList.length - 1].created_at) : '—'}</div></div>
                <div className="kpi"><div className="kpi-label">Upcoming Follow Up</div>
                  <div className="kpi-val" style={{ fontSize: 16 }}>{L.next_fu ? fmtDate(L.next_fu) : '—'}</div>
                  <div className="hint">{r2 ? <span className={'badge ' + r2[1]}>{r2[0]}</span> : 'belum dijadwalkan'}</div></div>
              </div>
              <h3 style={{ margin: '4px 0 8px' }}>Riwayat</h3>
              <div style={{ borderLeft: '2px solid var(--line)', paddingLeft: 14 }}>
                {ev.map((e, i) => (
                  <div key={i} style={{ marginBottom: 12, position: 'relative' }}>
                    <span style={{ position: 'absolute', left: -25, top: 0 }}>{e.ikon}</span>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{jam(e.w)}{e.tglFU && String(e.tglFU).slice(0, 10) !== String(e.w).slice(0, 10) ? ' · untuk tanggal ' + fmtDate(e.tglFU) : ''}</div>
                    <div style={{ fontWeight: 700 }}>{e.judul}</div>
                    <div style={{ fontSize: 13.5 }}>{e.ket}</div>
                  </div>))}
              </div>
              <button className="sort-btn" style={{ marginTop: 6 }} onClick={() => { setSel(null); setDetail(null); }}>Tutup riwayat</button>
            </>);
          })()}
      </div>
    );
  }

  if (!leads) return <div className="loading">Memuat…</div>;

  return (
    <>
      <div className="page-head">
        <div><h1>Database Lead</h1><div className="sub">Klik baris lead untuk melihat riwayat follow up &amp; jadwal berikutnya</div></div>
        <div className="stamp"><b>{rows.length}</b> lead</div>
      </div>
      {me?.role === 'manager' && <GabungLead onSelesai={async () => setLeads(await api('/api/leads'))} />}
      {me?.role === 'manager' && <PersetujuanUbah onSelesai={async () => setLeads(await api('/api/leads'))} />}
      <div className="form-tabs" style={{ marginBottom: 12 }}>
        <button className={tab === 'lead' ? 'active' : ''} onClick={() => setTab('lead')}>1 · Lead</button>
        <button className={tab === 'fu' ? 'active' : ''} onClick={() => setTab('fu')}>2 · Riwayat Follow Up</button>
      </div>
      {tab === 'lead' && <>
      <div className="fu-toolbar">
        <button className={'sort-btn chip-proyek' + (!proj ? ' active' : '')} onClick={() => setProj('')}>Semua</button>
        {(set.project || []).map(p => (
          <button key={p} className={'sort-btn chip-proyek' + (proj === p ? ' active' : '')} onClick={() => setProj(p)}>{p}</button>))}
      </div>
      <div className="fu-toolbar">
        <label className="filter-tgl" title="Filter tanggal lead masuk">
          <span>📅 Tanggal masuk</span>
          <input type="date" className="sort-filter" style={{ marginLeft: 0 }} value={fDate} onChange={e => setFDate(e.target.value)} aria-label="Tanggal lead masuk" />
          {fDate && <button type="button" className="sort-btn" style={{ padding: '2px 8px' }} onClick={() => setFDate('')} aria-label="Hapus filter tanggal">✕</button>}
        </label>
        {fDate && <button className="sort-btn" onClick={() => setFDate('')}>✕ Tanggal</button>}
        <select className="sort-filter" style={{ marginLeft: 0 }} value={fSales} onChange={e => setFSales(e.target.value)}>
          <option value="">Semua Sales</option>
          {filterSales.aktif.map(s => <option key={s} value={s}>{s}{filterSales.n[s] ? ` (${filterSales.n[s]})` : ''}</option>)}
          {filterSales.nonaktif.length > 0 && <optgroup label="Sales nonaktif">
            {filterSales.nonaktif.map(s => <option key={s} value={s}>{s} · nonaktif ({filterSales.n[s]})</option>)}</optgroup>}
          {filterSales.lain.length > 0 && <optgroup label="Agent / nama lain di data lead">
            {filterSales.lain.map(s => <option key={s} value={s}>{s} ({filterSales.n[s]})</option>)}</optgroup>}
        </select>
        {fSales && <button className="sort-btn" onClick={() => setFSales('')}>✕ Sales</button>}
        {me?.role === 'manager' && fSales && filterSales.n[fSales] > 0 && <button className="sort-btn" style={{ borderColor: 'var(--brass)', fontWeight: 700 }}
          onClick={() => setAlih({ dari: fSales })}>↪️ Alihkan lead {fSales}</button>}
        <select className="sort-filter" style={{ marginLeft: 0 }} value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="">Semua Status</option>
          {(set.status || []).map(s => <option key={s}>{s}</option>)}
        </select>
        {(() => {
          const basis = (leads || []).filter(l => !proj || l.project === proj);
          const hit = {}, walk = {};
          basis.forEach(l => { const k = l.sumber || '(tidak diisi)'; hit[k] = (hit[k] || 0) + 1;
            if (/walk/i.test(l.sumber || '')) { const w = l.walkin_info || '(tanpa info)'; walk[w] = (walk[w] || 0) + 1; } });
          const urut = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
          return (
            <select className="sort-filter" style={{ marginLeft: 0 }} value={fSumber} onChange={e => setFSumber(e.target.value)} title="Filter sumber lead">
              <option value="">Semua Sumber</option>
              {urut(hit).map(([k, n]) => <option key={'S' + k} value={'S:' + k}>{k} ({n})</option>)}
              {Object.keys(walk).length > 0 && <optgroup label="Walk In — tahu dari">
                {urut(walk).map(([k, n]) => <option key={'W' + k} value={'W:' + k}>Walk In via {k} ({n})</option>)}</optgroup>}
            </select>);
        })()}
        {fSumber && <button className="sort-btn" onClick={() => setFSumber('')}>✕ Sumber</button>}
        <select className="sort-filter" style={{ marginLeft: 0 }} value={fAsal} onChange={e => setFAsal(e.target.value)} title="Asal lead: diinput marcom & sudah/belum dioper ke sales">
          <option value="">Semua Asal Lead</option>
          {['Marcom (belum diserahkan)', 'Marcom → Sales', 'Non-Marcom'].map(a => <option key={a} value={a}>{a} ({leads.filter(l => (!proj || l.project === proj) && asalLead(l) === a).length})</option>)}
        </select>
        <select className="sort-filter" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="terbaru">Urut: Terbaru</option>
          <option value="terlama">Urut: Terlama</option>
          <option value="sales">Urut: Nama Sales</option>
          <option value="status">Urut: Status</option>
          <option value="fu">Urut: Follow up terbaru</option>
        </select>
      </div>
      {alih && <AlihkanLead key={alih.dari} dari={alih.dari} proj={proj} leads={leads} set={set} salesList={set?.sales || []}
        nonaktif={filterSales.isNon(alih.dari)} onTutup={() => setAlih(null)}
        onSelesai={async () => { setAlih(null); setLeads(await api('/api/leads')); }} />}
      {fKode && <div className="lead-fokus">Menampilkan {fKode} — riwayat oper &amp; follow up terbuka di bawah.
        <button className="sort-btn" onClick={() => { setFKode(''); window.history.replaceState(null, '', '/leads'); }}>Tampilkan semua lead</button></div>}
      <div className="tbl-wrap tbl-compact tbl-leads"><table>
        <thead><tr><th className="c-lead">ID / Tgl</th><th className="c-nama">Nama / WA</th><th className="c-src">Sumber</th><th className="c-proj">Project / Tipe / Budget</th>
          <th className="c-sales">Sales</th><th className="c-status">Status</th><th className="c-fu">Catatan FU terakhir</th><th className="c-next">Next FU</th><th className="c-cat">Catatan lead</th><th className="c-aksi">Aksi</th></tr></thead>
        <tbody>
          {rows.length ? rows.map(l => {
            const c = SEL[l.status] || ['var(--gray-soft)', 'var(--ink)'];
            const r = reminder(l.next_fu);
            return <React.Fragment key={l.id}>
              <tr onClick={() => bukaLead(l.lead_code)}
              style={{ cursor: 'pointer', background: sel === l.lead_code ? 'var(--green-soft)' : undefined }}>
              <td data-label="ID / Tgl"><span className="id-tag">{l.lead_code}</span><span className="sub2">{fmtDate(l.tgl)}</span>
                <span className="sub2" style={{ color: 'var(--green)', fontWeight: 700 }}>{sel === l.lead_code ? '▲ tutup' : '▼ riwayat'}</span></td>
              <td data-label="Nama / WA"><b>{l.nama}</b><span className="sub2">{l.wa || '-'}</span>{Array.isArray(l.kontak) && l.kontak.map((k, i) => <span key={i} className="sub2" title={k.ket || ''}>+ {k.nama || '—'}{k.hubungan ? ` (${k.hubungan})` : ''}{k.wa ? ' · ' + k.wa : ''}</span>)}</td>
              <td data-label="Sumber">{l.sumber}{l.walkin_info ? <span className="sub2">via {l.walkin_info}</span> : null}{l.sumber_detail ? <span className="sub2">{l.sumber_detail}</span> : null}</td>
              <td data-label="Project / Tipe / Budget">{l.project}<span className="sub2">{[l.tipe, l.budget ? fmtRp(l.budget) : ''].filter(Boolean).join(' · ') || '—'}</span></td>
              <td data-label="Sales">{l.sales || (l.creator_role === 'markom' ? <span className="badge b-warm">Marcom · belum dioper</span> : <span className="hint">—</span>)}{l.sales && l.creator_role === 'markom' ? <div className="hint">dari marcom</div> : null}</td>
              <td data-label="Status">
                <select className="status-sel" style={{ background: c[0], color: c[1] }} value={l.status}
                  onClick={e => e.stopPropagation()}
                  onChange={e => ubahStatus(l.id, e.target.value)}>
                  {(set.status || []).map(s => <option key={s}>{s}</option>)}
                </select>
              </td>
              <td data-label="Catatan FU terakhir">{fuRec[l.lead_code] ? (<>
                <span className="clamp2">{fuRec[l.lead_code].detail || fuRec[l.lead_code].next_action || '—'}</span>
                <span className="sub2">{jamFU(fuTerakhir[l.lead_code])}{fuRec[l.lead_code].oleh_nama || fuRec[l.lead_code].created_by ? ' · ' + (fuRec[l.lead_code].oleh_nama || fuRec[l.lead_code].created_by) : ''}</span></>)
                : <span className="hint">belum pernah di-FU</span>}</td>
              <td data-label="Next FU">{l.next_fu ? <>{fmtDate(l.next_fu)}{r && <span className="sub2"><span className={'badge ' + r[1]}>{r[0]}</span></span>}</> : <span style={{ color: 'var(--muted)' }}>—</span>}</td>
              <td data-label="Catatan lead">{l.catatan ? <span className="clamp2" title={l.catatan}>{l.catatan}</span> : <span className="hint">—</span>}</td>
              <td data-label="Aksi"><span style={{ display: 'inline-flex', gap: 6 }}>
                {/* Edit lead: membuka Form Input dalam mode edit (manager, CEO, marcom, sales pemilik lead) */}
                {me && me.role !== 'admin' && <a className="sort-btn aksi-ik" style={{ padding: '4px 9px', textDecoration: 'none' }} href={'/form?edit=' + encodeURIComponent(l.lead_code)} onClick={e => e.stopPropagation()} title="Edit lead" aria-label={'Edit lead ' + l.nama}>✏️</a>}
                {me && me.role === 'manager' && <button className="sort-btn aksi-ik" style={{ color: 'var(--red)', borderColor: 'var(--red-soft)', padding: '4px 9px' }} onClick={e => { e.stopPropagation(); hapus(l); }} title="Hapus lead" aria-label={'Hapus lead ' + l.nama}>🗑</button>}
              </span></td>
              </tr>
              {sel === l.lead_code && (
                <tr className="row-detail"><td colSpan={10} style={{ background: 'var(--detail-bg)', borderTop: '2px solid var(--green)' }}>
                  {panelRiwayat()}
                </td></tr>)}
            </React.Fragment>;
          }) : <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>Tidak ada lead pada filter ini.</td></tr>}
        </tbody>
      </table></div>
      </>}

      {tab === 'fu' && (
        <div className="tbl-wrap tbl-compact"><table>
          <thead><tr><th>Tanggal / Jam</th><th>ID Lead</th><th>Nama</th><th>Sales</th><th>Detail Komunikasi</th><th>Objection</th><th>Next Action</th><th>Tgl Next FU</th></tr></thead>
          <tbody>
            {fus.length ? [...fus]
              .filter(f => (!proj || f.project === proj) && (!fSales || f.sales === fSales))
              .map(f => (
                <tr key={f.id} style={{ cursor: 'pointer' }} onClick={() => { setTab('lead'); bukaLead(f.lead_code); }}>
                  <td data-label="Tanggal">{fmtDate(f.tgl)}<span className="sub2">{f.created_at ? jam(f.created_at).split(' ').slice(-1)[0] : ''}</span></td>
                  <td data-label="ID Lead"><span className="id-tag">{f.lead_code}</span></td>
                  <td data-label="Nama"><b>{f.nama || ''}</b></td>
                  <td data-label="Sales">{f.sales || ''}</td>
                  <td data-label="Detail">{f.detail}</td>
                  <td data-label="Objection">{f.objection || '—'}</td>
                  <td data-label="Next Action">{f.next_action || '—'}</td>
                  <td data-label="Tgl Next FU">{f.next_tgl ? fmtDate(f.next_tgl) : '—'}</td>
                </tr>))
              : <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>Belum ada follow up.</td></tr>}
          </tbody>
        </table></div>
      )}

      <div className="hint" style={{ marginTop: 8 }}>Email, domisili, pekerjaan, tujuan &amp; cara bayar lengkap bisa dilihat/diubah lewat tombol Edit di Form Input.</div>
      <Toast />
    </>
  );
}
