'use client';
import { useEffect, useRef, useState } from 'react';
import PilihLead from '@/components/PilihLead';
import FotoKunjungan from '@/components/FotoKunjungan';
import IsianOther, { cekOtherKlien, kirimOther } from '@/components/IsianOther';
import Toast, { toast } from '@/components/Toast';
import { api, waLink, bukaWA, todayISO, fmtDate, reminder, BADGE, apiLead } from '@/components/util';
import InputRupiah from '@/components/InputRupiah';
import { kualitasLead, RENCANA_BELI, teksKriteria } from '@/lib/kualitas-lead';
import { muatPriceList } from '@/components/usePriceList';
import { statusFU, susunPesan, rencanaJadwal, aturStatus, hariIniWIB, tambahHari, fmtTglPanjang, NURTURE, ALASAN_TUNTAS, ALASAN_DROP_DINI, ALASAN_DROP_LAIN, MAKS_HARI_PERCAKAPAN } from '@/lib/fuwajib';

const EMPTY = { kontak: [], tgl: '', nama: '', wa: '', email: '', domisili: '', kerja: '', sumber: '', walkin_info: '', sumber_detail: '', project: '', tipe: '', tujuan: '', budget: '', bayar: '', sales: '', status: 'New', catatan: '', next_fu: '', campaign: '', konten: '', kode_wa: '', usia: '', gender: '', rencana_beli: '' };
// Sumber lead "Lainnya" (dan Walk In yang tahu dari "Lainnya") wajib disebutkan sumbernya supaya asal lead tetap jelas
const DETAIL_LAINNYA = { label: 'Sumber lainnya — sebutkan', ph: 'mis. brosur di minimarket, papan nama proyek', wajib: true };
const DETAIL_WALKIN_LAINNYA = { label: 'Walk In — tahu dari mana, sebutkan', ph: 'mis. lewat depan lokasi, diajak teman, brosur', wajib: true };
const detailUntuk = l => l.sumber === 'Lainnya' ? DETAIL_LAINNYA
  : /walk/i.test(l.sumber || '') && l.walkin_info === 'Lainnya' ? DETAIL_WALKIN_LAINNYA : null;
const WALKIN_INFO = ['Banner / Spanduk', 'Billboard', 'Website', 'Instagram', 'Facebook Ads', 'Google Ads', 'Tiktok', 'WhatsApp', 'Referral', 'Pameran / Event', 'Kanvasing', 'Marketplace Properti', 'Lainnya'];

// ===== Template Follow Up Markom (sumber: template_FU.docx) =====
// Next Action yang menghentikan jadwal FU (Tgl Next FU dimatikan)
const TANPA_NEXT = ['Drop', 'Reserved', 'Booking'];
const DAY_FU = ['Follow Up day-1', 'Follow Up day-3', 'Follow Up day-7', 'Follow Up day-21', 'Follow Up day-60', 'Reply'];
const TFU_BIO = {
  'Follow Up day-1': `Terima kasih sudah menghubungi BIO District 🌿

Hunian modern READY TO MOVE IN dengan konsep BIOphilic di Central Serpong yang mengutamakan ruang hijau, kenyamanan, dan akses strategis ke pusat kota, dirancang untuk kualitas hidup & nilai jangka panjang.

Our Concept,
https://youtu.be/YF9TM-EKebA?si=IwqrmGbKXumP9OGZ

Untuk info premium offers atau jadwal kunjungan, ketik: ✨INFO✨ dan kami akan bantu untuk mendapatkan hunian terbaik.

Don't miss the Golden Chance!`,
  'Follow Up day-3': `Halo Bapak/Ibu 😊
Kami ingin menyapa kembali terkait ketertarikan Anda dengan hunian BIO District 🌿

Kami dengan senang hati memberikan informasi lebih lanjut sesuai kebutuhan & preferensi Anda 🙌

Kunjungi Website kami untuk update premium offers terbaru https://biodistrictofficial.com/

Balas: INFO✨ dan kami akan bantu kirimkan informasi lebih lanjut 📲`,
  'Follow Up day-7': `Halo Bapak/Ibu, semoga kabar baik selalu untuk Anda 😊

Banyak dari calon penghuni kami awalnya hanya mencari rumah, namun akhirnya memilih tempat yang benar-benar bisa mendukung kualitas hidup, lebih tenang, lebih hijau, dan tetap dekat dengan pusat aktivitas.
https://youtu.be/ylxNy7EVryE?si=UXmDFPLkKJryDlJ5

Balas: INFO✨ dan kami akan bantu kirimkan informasi lebih lanjut 📲`,
  'Follow Up day-21': `*attach e-brosur*

Halo Bapak/Ibu 😊
Kami menyapa kembali dari BIO District 🌿

Kami ingin menginformasikan bahwa saat ini terdapat pembaruan terkait premium offers yang mungkin dapat menjadi pertimbangan Anda.
Agar tidak terlewat, kami mengundang Bapak/Ibu untuk datang langsung melihat show unit dan merasakan konsep BIOphilic Living yang kami hadirkan 🌿
Dengan kunjungan langsung, kami juga bisa bantu arahkan pilihan unit terbaik yang masih tersedia sesuai preferensi Bapak/Ibu.

📅 Apakah Bapak/Ibu berkenan untuk kami jadwalkan kunjungan dalam waktu dekat?😊

Terima kasih atas waktu dan perhatian Anda 🌿`,
  'Follow Up day-60': `Halo Bapak/Ibu 😊
Kami kembali menghubungi terkait hunian di BIO District 🌿

Kami kirimkan video virtual tour Type B untuk membantu Bapak/Ibu melihat langsung konsep ruang dan kenyamanan unit kami dari rumah.

Virtual tour Type B URL Link:
https://www.youtube.com/watch?si=1MoK1LuT-xKJE2sQ&v=zQEJXY9AHRo&feature=youtu.be

Video ini dapat membantu memberikan gambaran lebih jelas mengenai konsep BIOphilic Living yang kami hadirkan. Hunian yang dirancang untuk kenyamanan, ruang hijau, dan kualitas hidup yang lebih baik.

Jika setelah melihat videonya Bapak/Ibu tertarik untuk survey langsung ke show unit, kami dengan senang hati siap bantu jadwalkan kunjungan sesuai waktu yang fleksibel 😊

Balas VISIT✨ untuk detail unit tersedia atau penjadwalan visit.`,
  'Reply': `Halo Kak {nama}, hope you doing well👋
Terima kasih telah menghubungi BIO District Serpong🏡

Perkenalkan, saya {officer}, Relation Officer BIO District.
mohon lengkapi data berikut untuk kami kirimkan detail mengenai BIO District:
Nama lengkap :
Domisili :
tujuan pembelian (hunian / investasi):

Salam Hangat,
BIO District Serpong`,
};
const TFU_PERMAI = `Halo Bapak/Ibu, terima kasih atas minat Anda terhadap rumah di Permai Indah🏡
Sebagai bentuk apresiasi terhadap calon pemilik, berikut informasi terkait benefit & promo eksklusif yang sedang berlaku:
✅ Biaya KPR GRATIS
✅ Biaya Notaris GRATIS
✅ AJB GRATIS
✅ TANPA DP
Mohon bantuan untuk mengisi data berikut agar tim konsultasi rumah kami dapat segera menghubungi dan memberikan Anda informasi yang Anda inginkan:
Nama:
Domisili:
Tujuan Pembelian (Tempat Tinggal / Investasi):`;

export default function FormPage() {
  const [tab, setTab] = useState('lead');
  const [set, setSet] = useState(null);
  const [me, setMe] = useState(null);
  const [leads, setLeads] = useState([]);
  const [lead, setLead] = useState({ ...EMPTY, tgl: todayISO() });
  const [fu, setFu] = useState({ lead_code: '', tgl: todayISO(), detail: '', objection: '', next_action: '', next_tgl: '', wa_pesan: '', status: '', balas: null });
  const [l2s, setL2s] = useState({ lead_code: '', tgl: todayISO(), pesan: '', sales: '', konteks: '' });
  const [dup, setDup] = useState(null); // info lead duplikat dari server
  const [fotoSiap, setFotoSiap] = useState({});
  useEffect(() => { api('/api/foto?siap=1').then(setFotoSiap).catch(() => {}); }, []);
  const [salesWA, setSalesWA] = useState([]);
  const [l2sDone, setL2sDone] = useState(null);
  const [antri, setAntri] = useState(null); // antrian Marcom: lead belum dioper + yang dibagi otomatis
  const [kini, setKini] = useState(Date.now());
  const [kriteria, setKriteria] = useState(null); // kriteria 🔥 Siap oper dari Manager
  const [trx, setTrx] = useState({ lead_code: '', jenis: 'Booking', tgl: todayISO(), nilai: '', nilai_jual: '', catatan: '', project: '', bayar: '', unit: '', cicilan: '', datang: null, alasan_kat: '', alasan_ket: '', refund: null, dana_hangus: '' });
  const IDN0 = { nama_ktp: '', nik: '', npwp: '', email: '', alamat: '', rt_rw: '', kel_desa: '', kecamatan: '', kota_kab: '', provinsi: '', alamat_domisili: '' };
  const [idn, setIdn] = useState(IDN0);
  const [idnInfo, setIdnInfo] = useState(''); // keterangan asal data identitas
  const [ocrBusy, setOcrBusy] = useState('');
  const fi = k => ({ value: idn[k] || '', onChange: e => setIdn(x => ({ ...x, [k]: e.target.value })) });
  const [stok, setStok] = useState([]);
  const [berkas, setBerkas] = useState(null);
  const [upBusy, setUpBusy] = useState('');
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [pwOld, setPwOld] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [fus, setFus] = useState([]);
  const [editId, setEditId] = useState(null);

  async function refresh() {
    const [s, l, u, f, st] = await Promise.all([api('/api/settings'), api('/api/leads'), api('/api/auth/me'), api('/api/followups'), api('/api/stock')]);
    setSet(s); setLeads(l); setMe(u); setFus(f); setStok(st.status || []);
    if (u.role === 'sales') setLead(x => ({ ...x, sales: u.name }));
  }
  useEffect(() => { refresh().catch(e => toast(e.message)); }, []);

  useEffect(() => {
    setBerkas(null);
    if (trx.lead_code && trx.project && trx.unit) {
      api('/api/berkas?project=' + encodeURIComponent(trx.project) + '&unit=' + encodeURIComponent(trx.unit) + '&lead_code=' + encodeURIComponent(trx.lead_code))
        .then(setBerkas).catch(() => {});
    }
  }, [trx.lead_code, trx.project, trx.unit]);

  function kecilkanFoto(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1400;
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = rej;
      img.src = url;
    });
  }

  function muatBerkas() {
    if (!(trx.lead_code && trx.project && trx.unit)) return;
    api('/api/berkas?project=' + encodeURIComponent(trx.project) + '&unit=' + encodeURIComponent(trx.unit) + '&lead_code=' + encodeURIComponent(trx.lead_code))
      .then(setBerkas).catch(() => {});
  }
  async function uploadBerkas(jenisB, file) {
    if (!file) return;
    if (!trx.lead_code || !trx.project || !trx.unit) return toast('Pilih ID Lead, Project & Blok/Unit dulu');
    setUpBusy(jenisB);
    try {
      let dataUrl;
      if (file.type.startsWith('image/')) dataUrl = await kecilkanFoto(file);
      else if (file.type === 'application/pdf') {
        if (file.size > 2 * 1024 * 1024) throw new Error('PDF maksimal 2 MB');
        dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
      } else throw new Error('Format harus foto (JPG/PNG) atau PDF');
      const mime = dataUrl.slice(5, dataUrl.indexOf(';'));
      const data = dataUrl.slice(dataUrl.indexOf(',') + 1);
      await api('/api/berkas', {
        method: 'POST',
        body: JSON.stringify({ project: trx.project, unit: trx.unit, lead_code: trx.lead_code, jenis: jenisB, filename: file.name, mime, data }),
      });
      toast(({ ktp: 'KTP', npwp: 'NPWP', transfer: 'Bukti Transfer', lain: 'Dokumen' })[jenisB] + ' terupload ✔');
      setBerkas(b => ({ ...(b || {}), [jenisB]: true }));
      bacaOtomatis(jenisB, file);
    } catch (e) { toast(e.message); } finally { setUpBusy(''); }
  }

  const F = (obj, setObj) => (k, extra = {}) => ({
    value: obj[k] ?? '', onChange: e => setObj({ ...obj, [k]: e.target.value }), ...extra,
  });
  const fl = F(lead, setLead), ff = F(fu, setFu), ft = F(trx, setTrx);
  const opsi = k => [''].concat(set?.[k] || []).map(o => <option key={k + o} value={o}>{o || '— pilih —'}</option>);
  const HUBUNGAN_KONTAK = ['Pasangan', 'Nomor kedua', 'Keluarga', 'Kantor', 'Lainnya'];
  const ALASAN_BATAL = ['KPR ditolak bank', 'Masalah finansial', 'Tidak sesuai budget', 'Tidak disetujui keluarga / keperluan keluarga', 'Tidak cocok unit / lokasi', 'Konsumen tidak bisa dihubungi', 'Pindah ke project / developer lain', 'Ganti kontrak', 'Lainnya'];
  const leadOpt = [<option key="" value="">— pilih —</option>].concat(
    leads.map(l => <option key={l.lead_code} value={l.lead_code}>{l.lead_code} — {l.nama}</option>));

  async function simpanLead() {
    if (!lead.nama.trim()) return toast('Nama Konsumen wajib diisi');
    if (!isMarkom && !lead.sales) return toast('Sales / PIC wajib dipilih');
    if (lead.sales === '__other__') { const salah = cekOtherKlien(lead.other); if (salah) return toast(salah); if (String(lead.wa || '').replace(/\D/g, '').length < 9) return toast('No. WhatsApp konsumen wajib diisi untuk penjualan Other Sales'); }
    if (/walk/i.test(lead.sumber || '') && !lead.walkin_info) return toast('Pilih Walk In tahu dari mana');
    { const dt = detailUntuk(lead); if (dt?.wajib && !String(lead.sumber_detail || '').trim()) return toast('Isi ' + dt.label.toLowerCase()); }
    if (lead.status === 'Drop' && !String(lead.alasan || '').trim()) return toast('Alasan drop wajib diisi');
    if (!editId && /walk/i.test(lead.sumber || '') && fotoSiap[lead.project] && !lead.foto) return toast('Lampirkan foto konsumen walk in');
    setBusy(true);
    try {
      if (editId) {
        const r = await apiLead('/api/leads', { method: 'PATCH', body: JSON.stringify({ id: editId, ...lead, sales: lead.sales === '__other__' ? undefined : lead.sales, other: lead.sales === '__other__' ? kirimOther(lead.other) : undefined }) });
        toast(r.menunggu ? `Perubahan data (${r.menunggu} kolom) dikirim ke Manager untuk disetujui — data lainnya sudah tersimpan` : 'Lead berhasil diperbarui');
      } else {
        const d = await apiLead('/api/leads', { method: 'POST', body: JSON.stringify({ ...lead, sales: lead.sales === '__other__' ? '' : lead.sales, other: lead.sales === '__other__' ? kirimOther(lead.other) : undefined, foto: lead.foto ? { data: lead.foto.data } : undefined }) });
        toast(d.visitorLama ? d.pesan : 'Lead tersimpan — ' + d.lead_code + (d.dibagi ? ' · dibagi otomatis ke ' + d.dibagi : '') + (d.visitor ? ' · tercatat di daily visitor' : ''));
      }
      setEditId(null); setDup(null);
      setLead({ ...EMPTY, tgl: todayISO(), sales: me?.role === 'sales' ? me.name : '' });
      setLeads(await api('/api/leads'));
    } catch (e) {
      if (e.status === 409 && e.data && e.data.dup) {
        setDup(e.data.dup);
        if (['manager', 'ceo'].includes(me?.role) && confirm(e.message + '\n\nTetap simpan sebagai lead TERPISAH? (khusus manager / CEO)')) {
          try {
            const d2 = await api('/api/leads', { method: 'POST', body: JSON.stringify({ ...lead, force: true }) });
            toast('Lead tersimpan (dipaksa) — ' + d2.lead_code); setDup(null);
            setLead({ ...EMPTY, tgl: todayISO(), sales: '' }); setLeads(await api('/api/leads'));
          } catch (e2) { toast(e2.message); }
        } else toast(e.message);
      } else toast(e.message);
    } finally { setBusy(false); }
  }

  function mulaiEdit(l) {
    setEditId(l.id);
    setTab('lead');
    const d10 = x => x ? String(x).slice(0, 10) : '';
    setLead({ tgl: d10(l.tgl), nama: l.nama || '', wa: l.wa || '', email: l.email || '', domisili: l.domisili || '',
      kerja: l.kerja || '', sumber: l.sumber || '', project: l.project || '', tipe: l.tipe || '', tujuan: l.tujuan || '',
      budget: l.budget || '', bayar: l.bayar || '', sales: l.sales || '', status: l.status || 'New',
      catatan: l.catatan || '', next_fu: d10(l.next_fu), campaign: l.campaign || '', konten: l.konten || '' , usia: l.usia || '', gender: l.gender || '', rencana_beli: l.rencana_beli || '', kontak: Array.isArray(l.kontak) ? l.kontak : [] });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    toast('Mode edit: ' + l.lead_code + ' — ubah lalu klik Update Lead');
  }

  function batalEdit() {
    setEditId(null);
    setLead({ ...EMPTY, tgl: todayISO(), sales: me?.role === 'sales' ? me.name : '' });
  }
  const isMarkom = me && me.role === 'markom';
  useEffect(() => { if (isMarkom) api('/api/users').then(setSalesWA).catch(() => {}); }, [isMarkom]);
  const [camps, setCamps] = useState([]);
  const bolehCampaign = me && ['markom', 'manager', 'ceo'].includes(me.role);
  useEffect(() => { if (bolehCampaign) api('/api/marcom?list=campaign').then(setCamps).catch(() => {}); }, [bolehCampaign]);
  useEffect(() => { if (isMarkom && tab === 'trx') setTab('lead'); }, [isMarkom, tab]);

  // Akun satu project: project langsung terisi di form lead baru
  useEffect(() => { if ((set?.project || []).length === 1 && !lead.project && !editId) setLead(v => ({ ...v, project: set.project[0] })); }, [set, lead.project, editId]); // eslint-disable-line
  // Project diganti → campaign milik project lain dikosongkan (campaign harus satu project dengan lead)
  useEffect(() => {
    const cp = lead.campaign && (camps || []).find(c => c.nama === lead.campaign);
    if (cp && cp.project && lead.project && cp.project !== lead.project) setLead(v => ({ ...v, campaign: '' }));
  }, [lead.project, camps]); // eslint-disable-line

  // Tautan langsung dari Beranda / lonceng: /form?tab=fu|l2s|trx|lead&lead=KODE — dijalankan sekali setelah data siap
  const tautanDiproses = useRef(false);
  useEffect(() => {
    if (tautanDiproses.current || !me || !leads.length) return;
    tautanDiproses.current = true;
    const q = new URLSearchParams(window.location.search);
    const t = q.get('tab'), kode = q.get('lead');
    // Dari Database Lead: /form?edit=LEAD-0123 → langsung mode edit lead tsb
    const kodeEdit = q.get('edit');
    if (kodeEdit) {
      const le = leads.find(x => x.lead_code === kodeEdit);
      if (le) mulaiEdit(le); else toast('Lead ' + kodeEdit + ' tidak ditemukan atau bukan milik Anda');
      return;
    }
    const sah = me.role === 'markom' ? ['lead', 'fu', 'l2s'] : me.leadAgent ? ['lead', 'trx'] : ['lead', 'fu', 'trx'];
    const tujuan = sah.includes(t) ? t : (kode ? 'fu' : null);
    if (tujuan) setTab(tujuan);
    const l = kode ? leads.find(x => x.lead_code === kode) : null;
    if (!l) return;
    if (tujuan === 'l2s') pilihL2S(kode);
    else if (tujuan === 'fu') {
      if (me.role === 'markom') setFu(v => ({ ...v, lead_code: kode }));
      else setFu(v => fuUntukLead(l, v));
    }
  }, [me, leads]); // eslint-disable-line

  // Template FU markom sesuai project & day
  function templateDayFU(day, l) {
    if (!day) return '';
    const proj = (l && l.project) || '';
    if (/permai/i.test(proj)) return TFU_PERMAI;
    const t = TFU_BIO[day] || '';
    return t.replace('{nama}', (l && l.nama) || 'Kak').replace('{officer}', (me && me.name) || 'tim BIO District');
  }
  // Template pesan oper lead ke sales (Leads to Sales)
  function templateL2S(l, salesName, konteks) {
    if (!l) return '';
    const konteksSaja = l.sales && l.sales === salesName; // lead sudah dipegang sales ini (mis. dibagi otomatis) → hanya kirim konteks
    const bts = antri?.batas_respon || 5, alih = antri?.batas_oper || 10;
    return `Halo ${salesName || '[Sales]'} 👋
${konteksSaja ? 'Konteks dari Marcom untuk lead yang sudah Anda pegang:' : 'Ada lead baru untuk segera di-follow up:'}

🆔 ID Lead: ${l.lead_code} (sudah ada di CRM Anda — langsung follow up di tab Follow Up, JANGAN input ulang)
🧑 Nama: ${l.nama || '-'}
📱 No. WA: ${l.wa || '-'}
🏠 Project: ${l.project || '-'}
🔎 Sumber: ${l.sumber || '-'}
📝 Keterangan: ${l.catatan || '-'}
💬 Yang ditanyakan lead: ${konteks || '-'}

Lead sudah dikabari bahwa ${salesName || 'Anda'} akan menghubungi dari nomor ini. Mohon sapa maksimal ${bts} menit (lewat ${alih} menit lead dialihkan otomatis ke sales lain) & LANJUTKAN topik di atas (jangan mulai dari awal). Template pembuka sudah otomatis tersedia di tab Follow Up. Semangat closing! 💪`;
  }
  // Antrian Marcom: lead belum dioper (🔥 dengan hitung mundur) + lead yang dibagi otomatis
  useEffect(() => { if (isMarkom) api('/api/distribusi?kriteria=1', { silent: true }).then(x => setKriteria(x.kriteria)).catch(() => {}); }, [isMarkom]); // eslint-disable-line
  function muatAntri() { api('/api/distribusi?antrian=1', { silent: true }).then(a => setAntri({ ...a, offset: new Date(a.now).getTime() - Date.now() })).catch(() => {}); }
  useEffect(() => {
    if (!isMarkom || tab !== 'l2s') return;
    muatAntri(); const t = setInterval(muatAntri, 30000), t2 = setInterval(() => setKini(Date.now()), 15000);
    return () => { clearInterval(t); clearInterval(t2); };
  }, [isMarkom, tab]); // eslint-disable-line
  function pilihL2S(kode) {
    const l = leads.find(x => x.lead_code === kode);
    const sales = l?.sales || l2s.sales;
    const oto = !l2s.pesan.trim() || l2s.pesan.startsWith('Halo ');
    setL2s({ ...l2s, lead_code: kode, sales, pesan: (oto && l) ? templateL2S(l, sales, l2s.konteks) : l2s.pesan });
  }

  async function kirimL2S() {
    if (!l2s.lead_code) return toast('Pilih ID Lead dulu');
    if (!l2s.sales) return toast('Pilih Sales tujuan dulu');
    if (!(l2s.konteks || '').trim()) return toast('Isi dulu apa yang ditanyakan lead — sales butuh konteks untuk melanjutkan chat');
    const lObj = leads.find(x => x.lead_code === l2s.lead_code);
    const sObj = salesWA.find(x => x.name === l2s.sales);
    if (!sObj || !sObj.wa) return toast('Sales ini belum punya No. WA — minta manager mengisinya di menu Pengguna');
    const konteksSaja = !!(lObj?.sales && lObj.sales === l2s.sales);
    if (lObj?.sales && !konteksSaja && !confirm(`${lObj.lead_code} sudah dipegang ${lObj.sales}.\n\nPindahkan ke ${l2s.sales}? (Bila hanya ingin memberi konteks, pilih sales ${lObj.sales})`)) return;
    const diHP = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    let winWA = null;
    if (!diHP) { try { winWA = window.open('', '_blank'); } catch {} }
    setBusy(true);
    try {
      if (!konteksSaja) await apiLead('/api/leads', { method: 'PATCH', body: JSON.stringify({ id: lObj.id, sales: l2s.sales }) });
      await api('/api/followups', { method: 'POST', body: JSON.stringify({ lead_code: l2s.lead_code, tgl: l2s.tgl, detail: (konteksSaja ? 'Konteks dari Marcom → ' : 'Leads to Sales → ') + l2s.sales + ' · Konteks: ' + l2s.konteks.trim(), wa_pesan: l2s.pesan }) });
      toast(konteksSaja ? 'Konteks dikirim ke ' + l2s.sales + ' — WhatsApp terbuka, tinggal kirim 📲' : 'Lead dioper ke ' + l2s.sales + ' — WhatsApp terbuka, tinggal kirim 📲');
      muatAntri();
      if (diHP) setTimeout(() => { bukaWA(sObj.wa, l2s.pesan); }, 350);
      else bukaWA(sObj.wa, l2s.pesan, winWA);
      setL2sDone({ nama: lObj.nama, wa: lObj.wa, project: lObj.project, sales: l2s.sales, salesWa: sObj.wa });
      setL2s({ lead_code: '', tgl: todayISO(), pesan: '', sales: '', konteks: '' });
      refresh().catch(() => {});
    } catch (e) { if (winWA) { try { winWA.close(); } catch {} } toast(e.message); } finally { setBusy(false); }
  }

  // 💡 Pelatih penjualan: rekomendasi follow up berdasarkan analisa FU terakhir lead
  function rekomendasiFU(l, riwayat) {
    if (!l) return [];
    const rec = [];
    const last = riwayat[0] || null;
    const hari = last && last.tgl ? Math.floor((Date.now() - new Date(last.tgl).getTime()) / 86400000) : null;
    const ob = ((last && (last.objection || '')) + ' ' + (last && (last.detail || ''))).toLowerCase();
    const st = l.status;

    if (!last) {
      rec.push(['Respon kilat ⚡', 'Lead belum pernah di-follow up — hubungi HARI INI. Lead yang disentuh <24 jam jauh lebih besar peluang closing-nya. Perkenalan singkat, lalu gali kebutuhan: tipe yang dicari, budget, dan rencana pakai (huni/investasi). Tutup dengan janji konkret: kirim pricelist + ajakan pilih jadwal survey.']);
    }
    if (/harga|mahal|budget|dp|uang muka|angsuran|cicil|kpr/.test(ob)) {
      rec.push(['Jinakkan objection harga 💰', 'Jangan berdebat soal mahal — pindahkan ke angka bulanan: kirim simulasi angsuran paling ringan & bandingkan dengan biaya sewa/kontrakan. Tanyakan angka nyaman per bulannya, lalu carikan tipe/skema yang masuk. Kalau tetap berat, tawarkan unit alternatif tanpa menurunkan gengsi pilihannya.']);
    }
    if (/istri|suami|keluarga|orang tua|diskusi|pikir|rembuk/.test(ob)) {
      rec.push(['Libatkan pengambil keputusan 👨‍👩‍👧', 'Keputusan properti jarang diambil sendirian. Ajak pasangan/keluarga ikut site visit — beri 2 pilihan waktu konkret (Sabtu pagi / Minggu sore). Kirim materi ringkas (foto unit + harga + akses) yang gampang di-forward ke keluarganya, biar dia yang "jualan" di rumah.']);
    }
    if (/jauh|lokasi|akses|angkot|transport|stasiun|macet|jalan/.test(ob)) {
      rec.push(['Jual akses, bukan jarak 🛣', 'Objection lokasi dilawan dengan bukti: kirim video rute dari titik transport terdekat, share loc, dan rencana pengembangan area. Tawarkan jemput/antar survey — begitu merasakan sendiri rutenya, keberatan biasanya cair.']);
    }
    if (last && hari !== null && hari >= 7 && rec.length < 3) {
      rec.push(['Bangunkan kembali 🔄', `Sudah ${hari} hari tanpa kabar. Jangan buka dengan "bagaimana kabarnya, jadi ambil?" — kirim VALUE baru: unit favoritnya mulai menipis, promo bulan ini, atau progres pembangunan. Lead lama merespon info baru, bukan tagihan keputusan.`]);
    }
    if (st === 'Hot' && rec.length < 3) {
      rec.push(['Kunci komitmen 🔒', 'Lead sudah panas — jangan biarkan dingin oleh waktu. Tawarkan reserved / tanda jadi ringan untuk MENGUNCI unit & harga hari ini, plus deadline halus: "harga menyesuaikan bulan depan" atau "unit ini sedang ditanyakan orang lain". Hot yang tidak diberi alasan memutuskan hari ini akan jadi Warm minggu depan.']);
    }
    if (st === 'Site Visit' && rec.length < 3) {
      rec.push(['Panaskan selagi hangat 🔥', 'Dia sudah datang — itu sinyal serius. Follow up maksimal H+1: tanya unit mana yang paling berkesan, jawab keraguannya, lalu langsung tawarkan reserved unit favoritnya sebelum dilihat orang lain.']);
    }
    if (st === 'Appointment' && rec.length < 3) {
      rec.push(['Amankan janji 📅', 'Konfirmasi H-1 + kirim share location & nama Anda. Siapkan data unit + simulasi sesuai profilnya supaya saat bertemu langsung ke inti. Janji yang tidak dikonfirmasi = kursi kosong.']);
    }
    if (st === 'Booking' && rec.length < 3) {
      rec.push(['Kawal & panen referral 🤝', 'Kawal kelengkapan berkas & jadwal pembayaran biar tidak batal di tengah jalan. Dan ini momen emas: pembeli yang baru deal sedang senang-senangnya — minta referral: "siapa teman/saudara yang juga lagi cari rumah?"']);
    }
    if (st === 'Warm' && rec.length < 3) {
      rec.push(['Naikkan suhu 🌡', 'Kirim satu info bernilai (tipe terlaris / sisa unit / promo) + satu pertanyaan terbuka tentang pertimbangan utamanya. Lalu ajak site visit dengan 2 pilihan waktu — pertanyaan "mau Sabtu atau Minggu?" lebih ampuh daripada "kapan ada waktu?"']);
    }
    if ((st === 'New' || st === 'Cold') && last && rec.length < 3) {
      rec.push(['Gali kebutuhan dulu 🎯', 'Jangan buru-buru jualan — bertanyalah: tipe yang dicari, budget, kapan rencana beli, untuk siapa. Lead yang merasa didengar jauh lebih mudah diajak survey. Baru setelah itu tembakkan unit yang paling pas.']);
    }
    if (last && !last.next_tgl && rec.length < 3) {
      rec.push(['Selalu tinggalkan jejak 📌', 'FU terakhir tidak punya jadwal lanjutan. Akhiri setiap chat dengan janji konkret ("saya info promonya Jumat ya") dan isi Tgl Next Follow Up — lead tanpa jadwal = lead yang menguap.']);
    }
    return rec.slice(0, 3);
  }

  // ===== Standar FU wajib: posisi jadwal & pesan rekomendasi dari riwayat lead (lib/fuwajib.js) =====
  // Template Day-1/3/7 & sapaan umum lama dihapus — pesan kini disusun dari riwayat lead + price list resmi.
  function stFU(l) { return l ? statusFU(l, fus) : null; }
  function templateSales(l) {
    if (!l) return '';
    const st = stFU(l);
    return susunPesan({ lead: l, riwayat: fus, st: st && st.aktif ? st : { aktif: true, mode: 'percakapan', jenis: 'percakapan' }, salesNama: me && me.name });
  }
  // Status & Tgl Next FU otomatis mengikuti jadwal wajib dan jawaban "lead membalas?"
  function jadwalSesudah(v, l) {
    const st = stFU(l);
    if (!st || !st.aktif) return null;
    const today = hariIniWIB();
    const baru = { id: Number.MAX_SAFE_INTEGER, lead_code: l.lead_code, tgl: v.tgl || today, balas: v.balas, next_action: '', oleh_role: me && me.role, created_by: me && me.username };
    return { st, ke: st.nFu + 1, sesudah: statusFU({ ...l, status: (v.status && v.status !== 'Drop') ? v.status : 'New', next_fu: null }, [...fus, baru], today), today };
  }
  function isiOtomatis(v, l) {
    const j = l ? jadwalSesudah(v, l) : null;
    if (!j || v.balas === null) return v;
    const out = { ...v };
    if (v.balas === false) {
      const a = aturStatus({ ke: j.ke, balas: false, statusDipilih: v.status, statusLead: l.status });
      if (a.otomatis) out.status = a.status;
      const sesudah = jadwalSesudah(out, l).sesudah;
      if (['wajib', 'undangan', 'tuntas'].includes(sesudah.mode)) out.next_tgl = sesudah.jatuh;
      else if (sesudah.mode === 'percakapan' && (!out.next_tgl || out.next_tgl > tambahHari(j.today, MAKS_HARI_PERCAKAPAN))) out.next_tgl = tambahHari(j.today, 3);
    } else {
      if (out.status === 'New') out.status = '';
      if (!out.next_tgl || out.next_tgl > tambahHari(j.today, MAKS_HARI_PERCAKAPAN) || out.next_tgl < j.today) out.next_tgl = tambahHari(j.today, 3);
    }
    return out;
  }
  function fuUntukLead(l, base) {
    const st = stFU(l);
    return { ...base, lead_code: l.lead_code, status: l.status || '', balas: null, next_action: '', next_tgl: '', objection: '',
      wa_pesan: templateSales(l), detail: st && st.aktif ? st.label : (base.detail || '') };
  }
  useEffect(() => { muatPriceList(); }, []); // pesan rekomendasi FU memakai harga & promo price list terbaru
  async function personalisasiAI() {
    if (!fu.lead_code) return toast('Pilih ID Lead dulu');
    setBusy(true);
    try {
      const r = await api('/api/fu-saran', { method: 'POST', body: JSON.stringify({ lead_code: fu.lead_code, draft: fu.wa_pesan }) });
      if (r.pesan) { setFu(v => ({ ...v, wa_pesan: r.pesan })); toast('Pesan dipersonalisasi AI — periksa sebelum dikirim'); }
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }

  async function simpanFU() {
    if (!fu.lead_code) return toast('Pilih ID Lead dulu');
    if (!fu.detail.trim()) return toast(isMarkom ? 'Pilih Day Follow Up dulu' : 'Detail Komunikasi wajib diisi');
    if (!isMarkom && fu.balas === null) return toast('Pilih dulu: apakah lead membalas?');
    if (!isMarkom && !TANPA_NEXT.includes(fu.next_action) && !fu.status) return toast('Status lead wajib dipilih');
    if (!isMarkom && fu.balas === true && fu.status === 'New') return toast('Konsumen membalas — status tidak boleh tetap New');
    if (isMarkom && !fu.next_action) return toast('Pilih Next Action: Lanjut Follow Up atau Drop');
    if (isMarkom && fu.next_action === 'Lanjut Follow Up' && !fu.next_tgl) return toast('Isi Tgl Next Follow Up untuk jadwal day berikutnya');
    if ((fu.next_action === 'Drop' || fu.status === 'Drop') && !(fu.objection || '').trim()) return toast('Alasan drop wajib diisi');
    // Siapkan link WA SEKARANG (masih dalam sentuhan pengguna — syarat iPhone/Safari)
    const leadFu0 = leads.find(x => x.lead_code === fu.lead_code);
    const kTuju = fu.kontakKe >= 0 ? (leadFu0?.kontak || [])[fu.kontakKe] : null;
    const leadFu = leadFu0 && kTuju ? { ...leadFu0, wa: kTuju.wa } : leadFu0; // WA dibuka ke kontak yang dipilih
    const pesan = (fu.wa_pesan || '').trim();
    const dropFU = fu.next_action === 'Drop';
    const stopFU = TANPA_NEXT.includes(fu.next_action); // Drop / Reserved / Booking: tidak perlu buka WA
    const urlWA = (leadFu && leadFu.wa && !stopFU) ? waLink(leadFu.wa, pesan) : null;
    const diHP = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    // Desktop: buka tab kosong secara sinkron dulu (lolos popup blocker), lalu diarahkan setelah tersimpan
    let winWA = null;
    if (urlWA && !diHP) { try { winWA = window.open('', '_blank'); } catch {} }
    setBusy(true);
    try {
      const hasil = await api('/api/followups', { method: 'POST', body: JSON.stringify({ ...fu, kontak: kTuju ? [kTuju.nama, kTuju.hubungan].filter(Boolean).join(' · ') : '' }) });
      const info = hasil && hasil.info ? ' · ' + hasil.info : '';
      if (urlWA) {
        toast((pesan ? 'Tersimpan — membuka WhatsApp, tinggal klik kirim 📲' : 'Tersimpan — membuka WhatsApp 📲') + info);
        if (diHP) {
          // HP: skema whatsapp:// — terbuka di WhatsApp biasa MAUPUN WA Business
          setTimeout(() => { bukaWA(leadFu.wa, pesan); }, 350);
        } else {
          bukaWA(leadFu.wa, pesan, winWA);
        }
      } else {
        toast((dropFU ? 'Follow up tersimpan — lead ditandai Drop, pengingat dimatikan' : stopFU ? 'Follow up tersimpan — konsumen ' + fu.next_action + ', jadwal FU dihentikan' : 'Follow up tersimpan (lead belum punya nomor WA)') + info);
      }
      setFu({ lead_code: '', tgl: todayISO(), detail: '', objection: '', next_action: '', next_tgl: '', wa_pesan: '', status: '', balas: null });
      Promise.all([api('/api/leads'), api('/api/followups'), api('/api/stock')]).then(([l, f, st]) => { setLeads(l); setFus(f); setStok(st.status || []); });
    } catch (e) { if (winWA) { try { winWA.close(); } catch {} } toast(e.message); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (!trx.lead_code) { setIdn(IDN0); setIdnInfo(''); return; }
    api('/api/konsumen?lead_code=' + encodeURIComponent(trx.lead_code)).then(d => {
      if (d && d.lead_code) { setIdn({ ...IDN0, ...Object.fromEntries(Object.keys(IDN0).map(k => [k, d[k] || ''])) }); setIdnInfo('Terisi dari transaksi sebelumnya konsumen ini — periksa kembali.'); }
      else { setIdn({ ...IDN0, email: (d && d.email) || '' }); setIdnInfo(''); }
    }).catch(() => {});
  }, [trx.lead_code]); // eslint-disable-line

  // Baca KTP / NPWP otomatis — OCR gratis di browser (Tesseract + pembersihan foto + aturan KTP); hanya mengisi kolom yang masih kosong
  async function bacaOtomatis(jenisB, file) {
    if (!['ktp', 'npwp'].includes(jenisB) || !file || !/^image\//.test(file.type)) return;
    setOcrBusy(jenisB);
    try {
      const { bacaKartu } = await import('@/lib/ocr-ktp');
      const out = await bacaKartu(file, jenisB);
      const isi = Object.entries(out || {}).filter(([k, v]) => k in IDN0 && v);
      if (!isi.length) { toast((jenisB === 'ktp' ? 'KTP' : 'NPWP') + ' kurang jelas terbaca — isi identitas manual, atau unggah ulang foto yang lebih tajam & tidak silau'); return; }
      setIdn(x => { const y = { ...x }; isi.forEach(([k, v]) => { if (!String(y[k] || '').trim()) y[k] = v; }); return y; });
      toast(`${jenisB === 'ktp' ? 'KTP' : 'NPWP'} terbaca (${isi.length} kolom) — periksa kembali isian identitas ✔`);
    } catch (e) { toast(e.message); } finally { setOcrBusy(''); }
  }

  async function simpanTrx() {
    if (!trx.lead_code) return toast('Pilih ID Lead dulu');
    if (trx.jenis === 'Batal') {
      if (!trx.unit) return toast('Pilih unit yang dibatalkan');
      if (!trx.alasan_kat) return toast('Pilih alasan batal');
      if (trx.alasan_kat === 'Lainnya' && !trx.alasan_ket.trim()) return toast('Tulis keterangan alasan batal');
      if (trx.refund !== true && trx.refund !== false) return toast('Pilih Refund atau Non-refund');
      if (!Number(trx.nilai)) return toast('Isi dana yang sudah dibayar konsumen');
      if ((Number(trx.dana_hangus) || 0) > Number(trx.nilai)) return toast('Dana hangus tidak boleh melebihi dana dibayar');
    }
    if (!Number(trx.nilai)) return toast('Nilai (Rp) wajib diisi angka');
    if (['Reserved', 'Booking'].includes(trx.jenis) && trx.datang !== true && trx.datang !== false) return toast('Pilih: konsumen datang ke marketing gallery atau tidak');
    if (trx.unit && trx.project && trx.jenis !== 'Batal' && berkas && !berkas.adaTrxSebelumnya && !berkas.ktp && berkas.transfer) {
      return toast('Upload KTP dulu untuk transaksi pertama di unit ini.');
    }
    if (trx.unit && trx.project && trx.jenis !== 'Batal' && berkas && !berkas.adaTrxSebelumnya && !berkas.transfer) {
      return toast('Upload Bukti Transfer dulu untuk transaksi pertama di unit ini.');
    }
    if (trx.unit && trx.project && trx.jenis !== 'Batal' && berkas && !berkas.adaTrxSebelumnya && !berkas.npwp) {
      return toast('Upload NPWP dulu untuk transaksi pertama di unit ini.');
    }
    if (trx.jenis !== 'Batal') {
      if (!idn.nama_ktp.trim()) return toast('Nama sesuai KTP wajib diisi');
      if (!/^\d{16}$/.test(idn.nik.replace(/\D/g, ''))) return toast('NIK wajib 16 digit');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(idn.email.trim())) return toast('Email konsumen wajib diisi dengan benar');
      if (!idn.alamat_domisili.trim()) return toast('Alamat domisili wajib diisi');
    }
    setBusy(true);
    try {
      const kirim = trx.jenis !== 'Batal' ? trx : (() => {
        const bayar = Number(trx.nilai) || 0, hangus = Math.min(bayar, Number(trx.dana_hangus) || (trx.refund ? 0 : bayar));
        return { ...trx, nilai_jual: '', catatan: [trx.alasan_kat + (trx.alasan_ket.trim() ? ' — ' + trx.alasan_ket.trim() : ''), trx.refund ? 'Refund' : 'Non-refund'].join(' · '),
          dana_dibayar: bayar, dana_hangus: hangus, dana_refund: bayar - hangus, batal_refund: !!trx.refund };
      })();
      await api('/api/trx', { method: 'POST', body: JSON.stringify({ ...kirim, identitas: trx.jenis !== 'Batal' ? idn : null }) });
      toast('Transaksi tersimpan — status pipeline ter-update');
      setTrx({ lead_code: '', jenis: 'Booking', tgl: todayISO(), nilai: '', nilai_jual: '', catatan: '', project: '', bayar: '', unit: '', cicilan: '', datang: null, alasan_kat: '', alasan_ket: '', refund: null, dana_hangus: '' });
      setIdn(IDN0); setIdnInfo('');
    } catch (e) { toast(e.message); } finally { setBusy(false); }
  }

  if (!set) return <div className="loading">Memuat…</div>;
  return (
    <>
      <div className="page-head"><div><h1>Form Input</h1>
        <div className="sub">Data langsung tersimpan ke database bersama. Tanda <span style={{ color: 'var(--red)' }}>*</span> wajib diisi.</div></div></div>
      {/* Tab utama halaman: kartu langkah bernomor (beda jelas dari chip filter di bawahnya) */}
      <div className="tab-langkah" role="tablist" aria-label="Jenis input">
        {(isMarkom
          ? [['lead', 'Lead Baru', 'Konsumen baru masuk'], ['fu', 'Follow Up', 'Catat hasil FU'], ['l2s', 'Leads to Sales', 'Oper ke sales']]
          : me?.leadAgent ? [['lead', 'Konsumen Baru', 'Konsumen dari agent'], ['trx', 'Reserved / Booking', 'Transaksi & berkas']]
          : [['lead', 'Lead Baru', 'Walk in / referensi'], ['fu', 'Follow Up', 'Catat hasil FU wajib'], ['trx', 'Reserved / Booking', 'Transaksi & berkas']]).map(([k, t, ket], i) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            <span className="tl-no">{i + 1}</span>
            <span className="tl-teks"><b>{t}</b><small>{ket}</small></span>
          </button>))}
      </div>

      {tab === 'lead' && <div className="card" style={editId ? { borderColor: 'var(--brass)', borderWidth: 2 } : undefined}>
        {editId && <div className="note">✏️ Sedang mengedit lead <b>{leads.find(l => l.id === editId)?.lead_code}</b> — perbaiki datanya lalu klik <b>Update Lead</b>, atau <b>Batal</b> untuk kembali input baru.</div>}
        <div className="form-grid">
          <div className="field"><label>Tanggal Lead</label><input type="date" {...fl('tgl')} /></div>
          <div className="field"><label>Nama Konsumen <span className="req">*</span></label><input {...fl('nama')} placeholder="Nama lengkap" /></div>
          {!editId && /walk/i.test(lead.sumber || '') && <FotoKunjungan nilai={lead.foto} onUbah={v => setLead({ ...lead, foto: v })} label="Foto konsumen walk in" wajib={!!fotoSiap[lead.project]} ket={fotoSiap[lead.project] ? undefined : 'Opsional — pilih project dulu; penyimpanan foto project ini belum dipasang.'} />}
          <div className="field"><label>WhatsApp</label><input {...fl('wa')} placeholder="08xxxxxxxxxx" /></div>
          <div className="field full"><label>Kontak tambahan <span className="hint" style={{ textTransform: 'none', fontWeight: 400 }}>— nomor kedua, pasangan / keluarga yang ikut memutuskan (opsional)</span></label>
            {(lead.kontak || []).map((k, i) => <div key={i} className="kontak-baris">
              <input value={k.nama} placeholder="Nama (mis. Rina)" onChange={e => setLead({ ...lead, kontak: lead.kontak.map((x, j) => j === i ? { ...x, nama: e.target.value } : x) })} />
              <select value={k.hubungan} onChange={e => setLead({ ...lead, kontak: lead.kontak.map((x, j) => j === i ? { ...x, hubungan: e.target.value } : x) })}>
                <option value="">— hubungan —</option>{HUBUNGAN_KONTAK.map(h => <option key={h}>{h}</option>)}</select>
              <input value={k.wa} placeholder="08xxxxxxxxxx" onChange={e => setLead({ ...lead, kontak: lead.kontak.map((x, j) => j === i ? { ...x, wa: e.target.value } : x) })} />
              <input value={k.ket || ''} placeholder="Keterangan (mis. jarang membalas)" onChange={e => setLead({ ...lead, kontak: lead.kontak.map((x, j) => j === i ? { ...x, ket: e.target.value } : x) })} />
              <button type="button" className="sort-btn" title="Hapus kontak" onClick={() => setLead({ ...lead, kontak: lead.kontak.filter((_, j) => j !== i) })}>🗑</button></div>)}
            <div><button type="button" className="sort-btn" onClick={() => setLead({ ...lead, kontak: [...(lead.kontak || []), { nama: '', hubungan: 'Pasangan', wa: '', ket: '' }] })}>+ Tambah kontak</button></div></div>
          <div className="field"><label>Email</label><input type="email" {...fl('email')} /></div>
          <div className="field"><label>Domisili <span className="hint">(pilih dari saran atau ketik area baru)</span></label>
            {(() => {
              const saran = [...new Set([...(set.domisili || []), ...leads.map(x => String(x.domisili || '').trim()).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
              return (<>
                <input list="dl-domisili" {...fl('domisili')} placeholder="mis. Gading Serpong"
                  onBlur={e => { const v = e.target.value.trim(); const c = saran.find(x => x.toLowerCase() === v.toLowerCase()); setLead(cur => ({ ...cur, domisili: c || v })); }} />
                <datalist id="dl-domisili">{saran.map(x => <option key={x} value={x} />)}</datalist>
              </>);
            })()}</div>
          {!isMarkom && <div className="field"><label>Pekerjaan</label><input {...fl('kerja')} /></div>}
          <div className="field"><label>Sumber Lead</label><select {...fl('sumber')}>{opsi('sumber')}</select></div>
          {me?.role !== 'sales' && <div className="field"><label>Kode Iklan <span className="hint">(bila ada di chat pertama, mis. BD14-2)</span></label>
            <input {...fl('kode_wa')} placeholder="kosongkan bila tidak ada" style={{ textTransform: 'uppercase' }} />
            {(() => { const mm = /^([A-Z]{2,3})(\d+)-(\d+)$/.exec(String(lead.kode_wa || '').trim().toUpperCase().replace(/[()\s]/g, '')); const cp = mm && (camps || []).find(c => String(c.id) === mm[2]); return lead.kode_wa ? <span className="hint" style={{ color: mm ? 'var(--green)' : 'var(--red)' }}>{mm ? (cp ? '✓ Campaign: ' + cp.nama : '✓ Format benar — campaign diisi otomatis saat disimpan') : 'Format kode tidak dikenali (contoh: BD14-2)'}</span> : null; })()}</div>}
          {bolehCampaign && <div className="field"><label>Campaign <span className="hint">(analisa marcom)</span></label>
            <select {...fl('campaign')}><option value="">{lead.project ? '— tanpa campaign —' : '— pilih project dulu —'}</option>
              {camps.filter(cp => lead.project && (!cp.project || cp.project === lead.project)).map(cp => <option key={cp.id} value={cp.nama}>{cp.nama}</option>)}
              {lead.campaign && !camps.find(cp => cp.nama === lead.campaign) && <option value={lead.campaign}>{lead.campaign}</option>}
            </select></div>}
          {bolehCampaign && <div className="field"><label>Konten / Kreatif <span className="hint">(utm_content)</span></label>
            <input {...fl('konten')} placeholder="contoh: reels-01" /></div>}
          {!isMarkom && /walk/i.test(lead.sumber || '') && (
            <div className="field"><label>Walk In — tahu dari mana? <span className="req">*</span></label>
              <select value={lead.walkin_info || ''} onChange={e => setLead({ ...lead, walkin_info: e.target.value })}>
                <option value="">— pilih —</option>
                {WALKIN_INFO.map(w => <option key={w}>{w}</option>)}
              </select></div>
          )}
          {(() => { const dt = detailUntuk(lead); return dt ? (
            <div className="field"><label>{dt.label} {dt.wajib ? <span className="req">*</span> : null}</label>
              <input value={lead.sumber_detail || ''} onChange={e => setLead({ ...lead, sumber_detail: e.target.value })} placeholder={dt.ph} maxLength={200} /></div>) : null; })()}
          <div className="field"><label>Project</label><select {...fl('project')}>{opsi('project')}</select></div>
          <div className="field"><label>Rencana Beli {isMarkom && <span className="hint">(penyaring)</span>}</label><select {...fl('rencana_beli')}>
            {[''].concat(RENCANA_BELI).map(o => <option key={'rb' + o} value={o}>{o || '— pilih —'}</option>)}</select></div>
          {<div className="field"><label>Tipe / Unit</label><select {...fl('tipe')}>{opsi('tipe')}</select></div>}
          {!isMarkom && <div className="field"><label>Tujuan Pembelian</label><select {...fl('tujuan')}>{opsi('tujuan')}</select></div>}
          <div className="field"><label>Rentang Usia</label><select {...fl('usia')}>
            {['', '< 25', '25–29', '30–34', '35–39', '40–44', '45–49', '50–54', '55+'].map(u => <option key={u} value={u}>{u || '— pilih —'}</option>)}</select></div>
          <div className="field"><label>Jenis Kelamin</label><select {...fl('gender')}>
            {['', 'Laki-laki', 'Perempuan'].map(g => <option key={g} value={g}>{g || '— pilih —'}</option>)}</select></div>
          {<div className="field"><label>Budget (Rp)</label><InputRupiah {...fl('budget')} placeholder="contoh: 500.000.000" /></div>}
          {<div className="field"><label>Cara Pembayaran</label><select {...fl('bayar')}>{opsi('bayar')}</select></div>}
          {isMarkom && (() => { const q = kualitasLead(lead, kriteria || undefined); return (<div className="field full"><span className={'ds-chip ' + (q.label === 'siap' ? 'ds-merah' : q.label === 'nurture' ? 'ds-kuning' : 'ds-abu')}>{q.ikon} {q.teks}</span>
            <span className="hint" style={{ marginLeft: 8 }}>{q.label === 'siap' ? 'Lead ini masuk antrian oper — oper ke sales lewat Leads to Sales sebelum dibagi otomatis.' : 'Untuk 🔥 Siap oper: ' + teksKriteria(kriteria || undefined) + '. Kurang: ' + (q.kurang.join(', ') || '—')}</span></div>); })()}
          {!isMarkom && <div className="field"><label>Sales / PIC <span className="req">*</span></label>
            {me?.role === 'sales'
              ? <input value={me.name} disabled />
              : <select {...fl('sales')}>{[''].concat((set?.sales || []).filter(n => { const pp = set?.sales_project?.[n]; return !lead.project || !pp || pp.includes(lead.project); })).map(o => <option key={'sales' + o} value={o}>{o || '— pilih —'}</option>)}
                {/* Lead lama milik agent / nama tanpa akun: tetap tampil agar tidak terhapus saat edit, tapi tidak bisa dipilih untuk lead lain */}
                {set?.sales_saya && !(set?.sales || []).includes(set.sales_saya) && <option value={set.sales_saya}>{set.sales_saya} (saya)</option>}
                {lead.sales && lead.sales !== '__other__' && lead.sales !== set?.sales_saya && !(set?.sales || []).includes(lead.sales) && <option value={lead.sales}>{lead.sales}{/\(Other Sales/.test(lead.sales) ? '' : ' (tanpa akun)'}</option>}
                {['manager', 'ceo'].includes(me?.role) && <option value="__other__">➕ Other Sales (internal employee / external)…</option>}</select>}
          </div>}
          {lead.sales === '__other__' && <IsianOther nilai={lead.other} onUbah={v => setLead({ ...lead, other: v })} />}
          <div className="field"><label>Status Awal</label><select {...fl('status')}>{(set.status || []).filter(o => o !== 'Booking' && o !== 'Closing' && (o !== 'Batal' || lead.status === 'Batal')).map(o => <option key={o}>{o}</option>)}</select>
            {isMarkom && <span className="hint">Pilih sesuai kondisi lead saat ini (New, Cold, Warm, Hot, dst.) — tidak harus New</span>}</div>
          {lead.status === 'Drop' && <div className="field full"><label>Alasan Drop <span className="req">*</span></label>
            <input value={lead.alasan || ''} onChange={e => setLead({ ...lead, alasan: e.target.value })} list="dl-alasan-drop-lead" placeholder="mis. tidak ada respon sampai Day-60 / sudah beli di tempat lain" />
            <datalist id="dl-alasan-drop-lead">{['Tidak ada respon sampai Day-60', 'Nomor tidak aktif / salah sambung', 'Sudah beli di tempat lain', 'Budget tidak sesuai', 'Lokasi tidak sesuai', 'Hanya bertanya / tidak berminat', 'Minta tidak dihubungi lagi'].map(o => <option key={o} value={o} />)}</datalist></div>}
          <div className="field"><label>Tgl Next Follow Up</label><input type="date" {...fl('next_fu')} /></div>
          <div className="field"><label>Catatan</label><input {...fl('catatan')} /></div>
        </div>
        <div className="form-foot">
          <button className="btn btn-primary" onClick={simpanLead} disabled={busy}>{editId ? 'Update Lead' : 'Simpan Lead'}</button>
          {editId && <button className="btn btn-ghost" onClick={batalEdit}>Batal</button>}
          <span className="hint">{editId ? 'Perubahan langsung tersimpan ke database.' : 'ID Lead dibuat otomatis oleh sistem.'}</span>
          {dup && (
            <div style={{ flexBasis: '100%', background: 'var(--red-soft)', border: '1px solid var(--red)', borderRadius: 10, padding: '10px 14px', marginTop: 8 }}>
              <b style={{ color: 'var(--red)' }}>🛑 Nomor WA sudah terdaftar:</b> {dup.lead_code} — <b>{dup.nama}</b> · {dup.project || '-'} · status {dup.status} · PIC {dup.sales || 'belum ada'}{dup.pembuat_role === 'markom' ? ' · dari Marcom ' + dup.pembuat : ''}
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {leads.find(x => x.lead_code === dup.lead_code)
                  ? <button className="btn btn-primary" style={{ padding: '6px 12px' }} onClick={() => { const l = leads.find(x => x.lead_code === dup.lead_code); setTab('fu'); setFu(l ? fuUntukLead(l, fu) : { ...fu, lead_code: dup.lead_code }); setDup(null); }}>↻ Buka di Follow Up</button>
                  : <span className="hint">Lead ini belum ada di daftar Anda — minta {dup.pembuat_role === 'markom' ? 'Marcom mengopernya lewat Leads to Sales' : 'manager memindahkan PIC-nya'}.</span>}
                <button className="sort-btn" onClick={async () => {
                  try { await api('/api/leads/kontak', { method: 'POST', body: JSON.stringify({ lead_code: dup.lead_code, kontak: { nama: lead.nama, hubungan: 'Nomor kedua', wa: lead.wa, ket: 'ditambahkan dari Form Input' } }) });
                    toast(`${lead.nama} ditambahkan sebagai kontak di ${dup.lead_code}`); setDup(null); setLead({ ...EMPTY, tgl: todayISO(), sales: me?.role === 'sales' ? me.name : '' }); setLeads(await api('/api/leads')); }
                  catch (e) { toast(e.message); } }}>➕ Jadikan kontak tambahan di {dup.lead_code}</button>
                <button className="sort-btn" onClick={() => setDup(null)}>Tutup</button>
              </div>
            </div>)}
        </div>
      </div>}

      {tab === 'fu' && <div className="card">
        <div className="form-grid">
          <div className="field"><label>ID Lead <span className="req">*</span></label>
            <PilihLead leads={leads} value={fu.lead_code} onPilih={kode => { const e = { target: { value: kode } };
              const l = leads.find(x => x.lead_code === e.target.value);
              if (isMarkom) { setFu({ ...fu, lead_code: e.target.value, wa_pesan: fu.detail ? templateDayFU(fu.detail, l) : '' }); return; }
              setFu(l ? fuUntukLead(l, { ...fu, detail: '' }) : { ...fu, lead_code: e.target.value });
            }} />
            {(() => { const lf = leads.find(x => x.lead_code === fu.lead_code); const ks = (lf?.kontak || []).filter(k => k.wa || k.nama); if (!lf || !ks.length) return null;
              return <span className="hint">Hubungi: {[{ nama: lf.nama, hubungan: 'utama', wa: lf.wa }, ...ks].map((k, i) => <button type="button" key={i} className={'sort-btn' + ((fu.kontakKe ?? -1) === i - 1 ? ' active' : '')} style={{ padding: '1px 9px', marginRight: 4, marginTop: 3 }}
                onClick={() => setFu(x => ({ ...x, kontakKe: i - 1 }))}>{k.nama || '—'}{k.hubungan ? ` · ${k.hubungan}` : ''}{k.wa ? '' : ' (tanpa WA)'}</button>)}</span>; })()}</div>
          {!isMarkom && fu.lead_code ? (() => {
            const lSel = leads.find(x => x.lead_code === fu.lead_code);
            if (!lSel) return null;
            const st = stFU(lSel);
            const riw = fus.filter(f => f.lead_code === fu.lead_code).sort((a, b) => (b.id || 0) - (a.id || 0));
            const rec = st && st.aktif && st.mode === 'percakapan' ? rekomendasiFU(lSel, riw) : [];
            const plan = st && st.aktif ? rencanaJadwal(lSel, fus) : [];
            const telat = st && st.aktif ? st.telat : 0;
            return (
              <div style={{ gridColumn: '1/-1', background: 'var(--brass-soft)', border: '1px solid var(--brass-line)', borderRadius: 10, padding: '10px 14px' }}>
                <b style={{ color: 'var(--brass-deep)' }}>📋 Jadwal FU Wajib — {st && st.aktif ? st.label : 'lead tidak dalam jadwal (status ' + (lSel.status || '-') + ')'}</b>
                {st && st.aktif ? <div style={{ fontSize: 13.5, marginTop: 4 }}>
                  Jatuh tempo: <b>{fmtTglPanjang(st.jatuh)}</b>{' '}
                  {telat > 0 ? <span className="badge b-overdue">TERLAMBAT {telat} HARI</span> : telat === 0 ? <span className="badge b-today">HARI INI</span> : null}
                  <br />Tujuan: {st.tujuan}
                </div> : null}
                {plan.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                  {plan.map(p => <span key={p.label} className={'badge ' + (p.selesai ? (p.balas ? 'b-close' : 'b-new') : p.tgl < hariIniWIB() ? 'b-overdue' : 'b-warm')} style={{ fontWeight: 500 }}>
                    {p.selesai ? '✓ ' : ''}{p.label} · {fmtDate(p.tgl)}</span>)}
                </div>}
                {st && st.mode === 'tuntas' && <div className="hint" style={{ marginTop: 6 }}>Jadwal tuntas tanpa balasan — pilih Next Action <b>Drop</b> (alasan: {ALASAN_TUNTAS}) atau <b>{NURTURE}</b>.</div>}
                {st && st.mode === 'percakapan' && <div className="hint" style={{ marginTop: 6 }}>Konsumen sudah membalas — FU berikutnya wajib dijadwalkan maksimal {MAKS_HARI_PERCAKAPAN} hari. Bila diam 2 kali berturut-turut, otomatis kembali ke undangan visit weekend.</div>}
                {rec.length > 0 && <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                  {rec.map((r, i) => <li key={i} style={{ marginBottom: 5, fontSize: 13.5 }}><b>{r[0]}:</b> {r[1]}</li>)}
                </ul>}
              </div>
            );
          })() : null}
          <div className="field"><label>Tanggal Follow Up</label><input type="date" {...ff('tgl')} /></div>
          {isMarkom
            ? <div className="field"><label>Day Follow Up <span className="req">*</span></label>
              <select value={fu.detail} onChange={e => {
                const l = leads.find(x => x.lead_code === fu.lead_code);
                setFu({ ...fu, detail: e.target.value, wa_pesan: templateDayFU(e.target.value, l) });
              }}>
                <option value="">— pilih day —</option>
                {DAY_FU.map(d => <option key={d}>{d}</option>)}
              </select></div>
            : <div className="field" style={{ gridColumn: '1/-1' }}><label>Detail Komunikasi <span className="req">*</span></label>
              <textarea rows={2} {...ff('detail')} /></div>}
          <div className="field" style={{ gridColumn: '1/-1' }}>
            <label>Pesan WhatsApp <span className="hint">({isMarkom ? 'otomatis terisi template saat lead dipilih' : 'rekomendasi disusun dari riwayat lead sesuai jadwal FU wajib'} — silakan edit sesuka hati; setelah Simpan, WA terbuka tinggal klik kirim)</span>
              <button type="button" className="sort-btn" style={{ marginLeft: 8, padding: '2px 9px' }}
                onClick={() => setFu({ ...fu, wa_pesan: isMarkom ? templateDayFU(fu.detail, leads.find(x => x.lead_code === fu.lead_code)) : templateSales(leads.find(x => x.lead_code === fu.lead_code)) })}>{isMarkom ? '↺ Isi Template' : '↺ Isi Rekomendasi'}</button>
              {!isMarkom && fu.lead_code ? <button type="button" className="sort-btn" style={{ marginLeft: 6, padding: '2px 9px' }} disabled={busy} onClick={personalisasiAI}>✨ Personalisasi AI</button> : null}
              {fu.wa_pesan ? <button type="button" className="sort-btn" style={{ marginLeft: 6, padding: '2px 9px' }}
                onClick={() => setFu({ ...fu, wa_pesan: '' })}>✕ Kosongkan</button> : null}
            </label>
            <textarea rows={5} value={fu.wa_pesan} onChange={e => setFu({ ...fu, wa_pesan: e.target.value })}
              placeholder="Pilih lead dulu — template pesan akan terisi otomatis di sini." /></div>
          {!isMarkom && <div className="field"><label>Lead membalas? <span className="req">*</span></label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={'sort-btn' + (fu.balas === true ? ' active' : '')} onClick={() => setFu(isiOtomatis({ ...fu, balas: true }, leads.find(x => x.lead_code === fu.lead_code)))}>✓ Ya, membalas</button>
              <button type="button" className={'sort-btn' + (fu.balas === false ? ' active' : '')} onClick={() => setFu(isiOtomatis({ ...fu, balas: false }, leads.find(x => x.lead_code === fu.lead_code)))}>✕ Belum membalas</button>
            </div></div>}
          {!isMarkom && <div className="field"><label>Status Lead Sekarang <span className="req">*</span></label>
            <select value={fu.status} onChange={e => setFu({ ...fu, status: e.target.value })}>
              <option value="">— pilih —</option>
              {(set.status || []).filter(o => !['Booking', 'Closing', 'Drop', 'Batal'].includes(o)).filter(o => !(fu.balas === true && o === 'New')).map(o => <option key={o}>{o}</option>)}
            </select>
            <span className="hint">{(() => {
              const j = fu.lead_code ? jadwalSesudah(fu, leads.find(x => x.lead_code === fu.lead_code)) : null;
              if (j && fu.balas === false && j.ke >= 2 && fu.status === 'Cold') return 'Otomatis Cold — FU ke-' + j.ke + ' belum ada balasan (status New wajib berganti mulai FU ke-2).';
              if (fu.balas === true) return 'Konsumen membalas — pilih status sesuai perkembangan (tidak boleh New).';
              return 'Wajib diisi setiap FU — mis. sudah survey → Site Visit';
            })()}</span></div>}
          {!isMarkom && fu.next_action !== 'Drop' && fu.status !== 'Drop' && <div className="field"><label>Objection</label><input {...ff('objection')} /></div>}
          {!isMarkom && <div className="field"><label>Next Action</label>
            <select value={fu.next_action} onChange={e => {
              const v = e.target.value, st = stFU(leads.find(x => x.lead_code === fu.lead_code));
              const tuntas = st && (st.mode === 'tuntas' || (st.nFu + 1 >= st.total && fu.balas === false && st.mode !== 'percakapan'));
              setFu({ ...fu, next_action: v, next_tgl: TANPA_NEXT.includes(v) ? '' : v === NURTURE ? tambahHari(hariIniWIB(), 30) : fu.next_tgl,
                objection: v === 'Drop' && tuntas && !fu.objection ? ALASAN_TUNTAS : fu.objection });
            }}>
              <option value="">— pilih —</option>
              <option value="Lanjut Follow Up">Lanjut Follow Up</option>
              <option value="Reserved">Reserved — konsumen sudah reserved</option>
              <option value="Booking">Booking — konsumen sudah booking</option>
              <option value="Drop">Drop</option>
              {(() => { const st = stFU(leads.find(x => x.lead_code === fu.lead_code)); return st && (st.mode === 'tuntas' || st.mode === 'nurture' || (st.nFu + 1 >= st.total && st.mode !== 'percakapan')) ? <option value={NURTURE}>{NURTURE} — kabar sebulan sekali</option> : null; })()}
            </select></div>}
          {isMarkom && <div className="field"><label>Next Action <span className="req">*</span></label>
            <select value={fu.next_action} onChange={e => setFu({ ...fu, next_action: e.target.value, next_tgl: e.target.value === 'Drop' ? '' : fu.next_tgl, objection: e.target.value === 'Drop' ? fu.objection : '' })}>
              <option value="">— pilih —</option>
              <option value="Lanjut Follow Up">Lanjut Follow Up — jadwalkan day berikutnya</option>
              <option value="Drop">Drop — hentikan follow up</option>
            </select></div>}
          {(fu.next_action === 'Drop' || fu.status === 'Drop') && <div className="field"><label>Alasan Drop <span className="req">*</span></label>
            <input value={fu.objection} onChange={e => setFu({ ...fu, objection: e.target.value })} list="dl-alasan-drop" placeholder="mis. tidak ada respon sampai Day-60 / salah sambung / sudah beli di tempat lain" />
            <datalist id="dl-alasan-drop">{(isMarkom ? ['Tidak ada respon sampai Day-60', 'Nomor tidak aktif / salah sambung', 'Sudah beli di tempat lain', 'Budget tidak sesuai', 'Lokasi tidak sesuai', 'Hanya bertanya / tidak berminat', 'Minta tidak dihubungi lagi'] : (() => {
              const l = leads.find(x => x.lead_code === fu.lead_code), st = stFU(l);
              const pernahBalas = fu.balas === true || fus.some(f => f.lead_code === fu.lead_code && f.balas === true);
              const dini = st && st.aktif && ['wajib', 'undangan'].includes(st.mode) && !pernahBalas && st.jalur !== 'lama' && !(st.nFu + 1 >= st.total);
              return dini ? ALASAN_DROP_DINI : [ALASAN_TUNTAS, ...ALASAN_DROP_DINI, ...ALASAN_DROP_LAIN];
            })()).map(o => <option key={o} value={o} />)}</datalist>
            {!isMarkom && <span className="hint">Lead yang belum pernah membalas hanya bisa di-Drop sebelum 9 sentuhan untuk: {ALASAN_DROP_DINI.join(', ')}.</span>}</div>}
          {!(isMarkom && fu.next_action === 'Drop') && <div className="field"><label>Tgl Next Follow Up{isMarkom && fu.next_action === 'Lanjut Follow Up' ? <span className="req"> *</span> : null}{TANPA_NEXT.includes(fu.next_action) ? ' (nonaktif — ' + fu.next_action + ')' : ''}</label>
            <input type="date" {...ff('next_tgl')} disabled={TANPA_NEXT.includes(fu.next_action)}
              max={!isMarkom && fu.balas === true ? tambahHari(hariIniWIB(), MAKS_HARI_PERCAKAPAN) : undefined} />
            {!isMarkom && fu.lead_code && fu.balas !== null && !TANPA_NEXT.includes(fu.next_action) ? <span className="hint">{fu.balas
              ? 'Mode percakapan — maksimal ' + MAKS_HARI_PERCAKAPAN + ' hari ke depan.'
              : 'Otomatis sesuai jadwal FU wajib — boleh dimajukan, tidak bisa dimundurkan.'}</span> : null}</div>}
        </div>
        <div className="form-foot">
          <button className="btn btn-primary" onClick={simpanFU} disabled={busy}>Simpan Follow Up</button>
          <span className="hint">Reminder MERAH = overdue, KUNING = hari ini, HIJAU = upcoming.</span>
        </div>
      </div>}

      {isMarkom && tab === 'l2s' && <div className="card">
        <div className="note" style={{ marginBottom: 10 }}>📮 <b>Leads to Sales</b> — oper lead ke sales: pilih lead & sales tujuan, pesan berisi data konsumen tersusun otomatis, klik <b>Kirim</b> → lead resmi berpindah ke sales tsb & WhatsApp sales terbuka berisi pesannya.</div>
        {antri?.aktif && <AntrianOper antri={antri} kini={kini} pilih={pilihL2S} aktif={l2s.lead_code} />}
        <div className="form-grid">
          <div className="field"><label>ID Lead <span className="req">*</span></label>
            <PilihLead leads={leads} value={l2s.lead_code} onPilih={pilihL2S} />
            {(() => { const l = leads.find(x => x.lead_code === l2s.lead_code); if (!l?.sales) return null;
              const d = (antri?.dibagi || []).find(x => x.lead_code === l.lead_code);
              return <span className="hint" style={{ color: 'var(--green)', fontWeight: 700 }}>✓ Sudah dipegang {l.sales}{d ? ' — dibagi otomatis ' + new Date(d.mulai).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace(':', '.') : ''} · tidak perlu oper lagi, cukup kirim konteks</span>; })()}</div>
          <div className="field"><label>Tanggal</label><input type="date" value={l2s.tgl} onChange={e => setL2s({ ...l2s, tgl: e.target.value })} /></div>
          <div className="field"><label>Sales Tujuan <span className="req">*</span></label>
            <select value={l2s.sales} onChange={e => {
              const l = leads.find(x => x.lead_code === l2s.lead_code);
              const oto = !l2s.pesan.trim() || l2s.pesan.startsWith('Halo ');
              setL2s({ ...l2s, sales: e.target.value, pesan: (oto && l) ? templateL2S(l, e.target.value, l2s.konteks) : l2s.pesan });
            }}>
              <option value="">— pilih sales —</option>
              {salesWA.filter(u2 => {
                // hanya sales yang memegang project lead ini (sales tanpa batasan project tampil untuk semua)
                const lp = (leads.find(x => x.lead_code === l2s.lead_code) || {}).project;
                return !lp || !Array.isArray(u2.projects) || !u2.projects.length || u2.projects.includes(lp);
              }).map(u2 => <option key={u2.id} value={u2.name}>{u2.name}{u2.wa ? '' : ' (belum ada No. WA)'}</option>)}
            </select></div>
          <div className="field" style={{ gridColumn: '1/-1' }}><label>Yang Ditanyakan / Diminati Lead <span className="req">*</span> <span className="hint">(konteks agar sales melanjutkan obrolan, bukan mulai dari awal)</span></label>
            <input value={l2s.konteks} onChange={e => {
              const l = leads.find(x => x.lead_code === l2s.lead_code);
              const oto = !l2s.pesan.trim() || l2s.pesan.startsWith('Halo ');
              setL2s({ ...l2s, konteks: e.target.value, pesan: (oto && l) ? templateL2S(l, l2s.sales, e.target.value) : l2s.pesan });
            }} placeholder="mis. harga tipe A & bisa KPR, minta e-brochure, tanya akses ke stasiun" /></div>
          <div className="field" style={{ gridColumn: '1/-1' }}>
            <label>Pesan WhatsApp ke Sales <span className="hint">(otomatis berisi nama, nomor WA & keterangan konsumen — bebas diedit)</span>
              <button type="button" className="sort-btn" style={{ marginLeft: 8, padding: '2px 9px' }}
                onClick={() => setL2s({ ...l2s, pesan: templateL2S(leads.find(x => x.lead_code === l2s.lead_code), l2s.sales, l2s.konteks) })}>↺ Isi Template</button>
            </label>
            <textarea rows={7} value={l2s.pesan} onChange={e => setL2s({ ...l2s, pesan: e.target.value })}
              placeholder="Pilih lead & sales — pesan akan tersusun otomatis di sini." /></div>
        </div>
        <div className="form-foot">
          <button className="btn btn-primary" onClick={kirimL2S} disabled={busy}>{(() => { const l = leads.find(x => x.lead_code === l2s.lead_code); return l?.sales && l.sales === l2s.sales ? '📲 Kirim konteks ke ' + l.sales : '📲 Kirim'; })()}</button>
          <span className="hint">{(() => { const l = leads.find(x => x.lead_code === l2s.lead_code); return l?.sales && l.sales === l2s.sales ? 'Lead tetap milik ' + l.sales + ' — konteks tercatat di riwayat follow up.' : 'Lead otomatis berpindah menjadi milik sales terpilih & tercatat di riwayat follow up.'; })()}</span>
        </div>
        {l2sDone && (() => {
          const nomorSales = String(l2sDone.salesWa || '').replace(/[^0-9]/g, '').replace(/^62/, '0');
          const proj = (l2sDone.project || 'Bio District').replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase());
          const kabar = `Halo Kak ${l2sDone.nama || ''} 🙏 Terima kasih sudah tertarik dengan ${proj}. Untuk info lengkap, simulasi pembayaran & jadwal survey, Kakak akan dihubungi langsung oleh ${l2sDone.sales}, konsultan properti kami, dari nomor ${nomorSales}. Mohon disimpan ya Kak, supaya chat-nya tidak terlewat 😊`;
          return (
            <div className="note" style={{ marginTop: 12, borderLeft: '4px solid var(--brass)' }}>
              <b>Langkah terakhir — kabari lead</b> supaya ia mengenali nomor {l2sDone.sales} dan tidak mengabaikannya:
              <div style={{ margin: '8px 0', fontStyle: 'italic' }}>{kabar}</div>
              {l2sDone.wa
                ? <button className="btn btn-primary" style={{ width: 'auto' }} onClick={() => { bukaWA(l2sDone.wa, kabar); setL2sDone(null); }}>📲 Kabari Lead</button>
                : <span className="hint">Lead ini belum punya nomor WA di CRM.</span>}
              <button className="sort-btn" style={{ marginLeft: 8 }} onClick={() => setL2sDone(null)}>Lewati</button>
            </div>
          );
        })()}
      </div>}

      {tab === 'trx' && <div className="card">
        <div className="form-grid">
          <div className="field"><label>ID Lead <span className="req">*</span></label>
            <PilihLead leads={leads} value={trx.lead_code} onPilih={kode => { const e = { target: { value: kode } };
              const l = leads.find(x => x.lead_code === e.target.value);
              // Unit yang sedang dimiliki lead ini (Reserved / Booking) langsung terisi, supaya update cukup ganti jenis transaksi
              const milik = stok.filter(u2 => u2.lead_code && u2.lead_code === e.target.value);
              const u0 = milik.find(u2 => !l?.project || u2.project === l.project) || milik[0];
              setTrx({ ...trx, lead_code: e.target.value, project: (u0 && u0.project) || (l && l.project) || trx.project, unit: u0 ? u0.unit : '', bayar: (l && l.bayar) || trx.bayar });
            }} />
            {trx.lead_code && (() => { const milik = stok.filter(u2 => u2.lead_code === trx.lead_code); return milik.length ? <span className="hint">Unit lead ini: {milik.map(u2 => <button type="button" key={u2.project + u2.unit} className={'sort-btn' + (u2.unit === trx.unit && u2.project === trx.project ? ' active' : '')} style={{ padding: '1px 9px', marginRight: 4 }} onClick={() => setTrx(x => ({ ...x, project: u2.project, unit: u2.unit }))}>{u2.unit}{u2.warna === 'kuning' ? ' · Reserved' : ''}</button>)}</span> : <span className="hint">Lead ini belum punya unit.</span>; })()}</div>
          <div className="field"><label>Project</label><select {...ft('project')}>{opsi('project')}</select></div>
          <div className="field"><label>Blok / Unit</label>
            {(set.units && set.units[trx.project] && set.units[trx.project].length)
              ? (() => {
                  const stMap = {};
                  stok.forEach(u2 => { if (u2.project === trx.project) stMap[u2.unit] = u2; });
                  return <select {...ft('unit')}>
                    <option value="">— pilih —</option>
                    {set.units[trx.project].map(u => {
                      const st = stMap[u];
                      if (trx.jenis === 'Batal' && !st) return null; // Batal: hanya unit yang sedang Reserved / terjual
                      // Unit tertutup tetap bisa dipilih oleh LEAD PEMILIKNYA (untuk naik ke Booking/Closing atau Batal)
                      const milikSendiri = st && st.lead_code && st.lead_code === trx.lead_code;
                      // Manager/CEO boleh memilih unit terkunci saat membatalkan (pemilik ditampilkan agar tidak salah lead)
                      const bolehBatal = trx.jenis === 'Batal' && ['manager', 'ceo'].includes(me?.role);
                      if (trx.jenis === 'Batal' && st && st.warna === 'biru') return null; // unit hold tidak punya transaksi untuk dibatalkan
                      const kunci = !!st && (st.warna === 'biru' || (!milikSendiri && !bolehBatal));
                      const pemilik = st ? (st.nama ? ' · ' + st.nama : '') + (st.lead_code ? ' (' + st.lead_code + ')' : st.manual ? ' (tanda manual)' : '') : '';
                      const label = !st ? u
                        : st.warna === 'biru' ? '🔵 ' + u + ' — HOLD MANAJEMEN'
                        : (st.warna === 'merah' ? '🔴 ' : '🟡 ') + u +
                          (milikSendiri ? ' — unit lead ini' : (st.warna === 'merah' ? ' — TERJUAL' : ' — RESERVED') + pemilik);
                      return <option key={'u' + u} value={u} disabled={kunci}>{label}</option>;
                    })}
                  </select>;
                })()
              : <input {...ft('unit')} placeholder={trx.project ? 'ketik blok/unit' : 'pilih project dulu'} />}
            <span className="hint">🔴 terjual · 🟡 reserved · 🔵 hold manajemen — terkunci, kecuali unit milik lead yang sedang dipilih{['manager', 'ceo'].includes(me?.role) ? ' (Manager/CEO: bisa dipilih bila Jenis = Batal)' : ''}.</span>
            {(() => { // peringatan bila unit yang dibatalkan tercatat milik lead lain / tanda manual
              if (trx.jenis !== 'Batal' || !trx.unit) return null;
              const st = stok.find(u2 => u2.project === trx.project && u2.unit === trx.unit);
              if (!st || (st.lead_code && st.lead_code === trx.lead_code)) return null;
              if (st.lead_code) return <div className="hint" style={{ color: 'var(--red)', marginTop: 4 }}>Unit ini tercatat milik <b>{st.nama || st.lead_code}</b> ({st.lead_code}).{' '}
                <button type="button" className="sort-btn" style={{ padding: '1px 10px' }} onClick={() => setTrx(x => ({ ...x, lead_code: st.lead_code }))}>Pakai lead pemilik</button></div>;
              return <div className="hint" style={{ marginTop: 4 }}>Unit ini ditandai <b>{st.warna === 'merah' ? 'Terjual' : 'Reserved'} manual</b> di Master Stock{st.nama ? ` (${st.nama})` : ''}, tanpa transaksi pemilik. Menyimpan Batal akan melepas tanda manual itu sehingga unit kembali tersedia.</div>;
            })()}
          </div>
          {trx.lead_code && (() => {
            const lS = leads.find(x => x.lead_code === trx.lead_code);
            return <div className="field"><label>Sales / Agent</label>
              <input value={(lS && lS.sales) || '— lead belum punya PIC —'} disabled />
              <span className="hint">Otomatis mengikuti pemilik lead; tercatat di Master Stock, report Word, PDF &amp; Excel.</span></div>;
          })()}
          <div className="field"><label>Cara Bayar</label><select {...ft('bayar')}>{opsi('bayar')}</select></div>
          {['Reserved', 'Booking'].includes(trx.jenis) && <div className="field full"><label>Konsumen datang ke marketing gallery?</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[[true, 'Ya, datang langsung'], [false, 'Tidak (transfer / online / diwakilkan)']].map(([v, l]) => <button type="button" key={String(v)} className={'sort-btn' + (trx.datang === v ? ' active' : '')} onClick={() => setTrx({ ...trx, datang: v })}>{l}</button>)}</div>
            <span className="hint">Hanya yang datang langsung dihitung sebagai visitor di menu Janjian &amp; Visitor</span></div>}
          {/bertahap/i.test(trx.bayar || '') && <div className="field"><label>Jumlah Cicilan (×)</label><input type="number" min="2" max="120" {...ft('cicilan')} placeholder="mis. 24" />
            <span className="hint">Berapa kali cicilan — tampil di Laporan Penjualan sebagai "Cash Bertahap 24x"</span></div>}
          {trx.jenis !== 'Batal' && <div className="field" style={{ gridColumn: '1 / -1' }}>
            <div className="sec-head">1 · Berkas Transaksi — Bukti Transfer, KTP &amp; NPWP Wajib</div>
            <span className="hint">Unggah dulu: NIK, nama, dan alamat di bagian berikutnya terisi otomatis dari foto KTP / NPWP. Tips: foto lurus, penuh satu kartu, tidak silau; PDF tidak dibaca otomatis.</span>
            {!(trx.lead_code && trx.project && trx.unit) ? (
              <span className="hint">Pilih ID Lead, Project &amp; Blok/Unit dulu untuk mengelola berkas.</span>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {[['transfer', 'Bukti Transfer', true], ['ktp', 'KTP', true], ['npwp', 'NPWP', true], ['lain', 'Dokumen Lain', false]].map(([kd, judul, wajib]) => (
                  <div key={kd} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <b style={{ fontSize: 12.5, minWidth: 115 }}>{judul}{wajib ? <span className="req"> *</span> : null}</b>
                    {berkas && berkas[kd] ? (<>
                      <span className="badge b-close">✔ TERUNGGAH</span>
                      <a className="sort-btn" style={{ textDecoration: 'none', padding: '2px 10px' }} target="_blank" rel="noreferrer"
                        href={'/api/berkas?view=1&project=' + encodeURIComponent(trx.project) + '&unit=' + encodeURIComponent(trx.unit) + '&lead_code=' + encodeURIComponent(trx.lead_code) + '&jenis=' + kd}>Lihat</a>
                      <label className="sort-btn" style={{ padding: '2px 10px', cursor: 'pointer' }}>GANTI
                        <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} disabled={upBusy !== ''}
                          onChange={e => uploadBerkas(kd, e.target.files[0])} /></label>
                      <button className="sort-btn" style={{ padding: '2px 10px', color: 'var(--red)', borderColor: 'var(--red)' }}
                        onClick={async () => {
                          if (!confirm('Hapus ' + judul + '?')) return;
                          try {
                            await api('/api/berkas?project=' + encodeURIComponent(trx.project) + '&unit=' + encodeURIComponent(trx.unit) + '&lead_code=' + encodeURIComponent(trx.lead_code) + '&jenis=' + kd, { method: 'DELETE' });
                            toast(judul + ' dihapus'); muatBerkas();
                          } catch (er) { toast(er.message); }
                        }}>Hapus</button>
                    </>) : (
                      <input type="file" accept="image/*,application/pdf" disabled={upBusy !== ''}
                        onChange={e => uploadBerkas(kd, e.target.files[0])} />
                    )}
                    {upBusy === kd && <span className="hint">Mengunggah…</span>}
                    {ocrBusy === kd && <span className="hint">🔎 Membaca {judul}… (±5–15 detik)</span>}
                  </div>
                ))}
                <span className="hint">Bukti Transfer, KTP, dan NPWP wajib diunggah pada transaksi pertama unit ini. Slot Dokumen Lain untuk kartu keluarga, surat nikah, atau berkas pendukung lain. Foto dikompres otomatis; PDF maks 2 MB.</span>
              </div>
            )}
          </div>}
          {trx.jenis !== 'Batal' && <>
            <div className="field" style={{ gridColumn: '1 / -1', marginBottom: -4 }}><div className="sec-head">2 · Identitas Konsumen — Tercetak pada Formulir Pemesanan Unit</div></div>
            <div className="field"><label>Nama Sesuai KTP <span className="req">*</span></label><input {...fi('nama_ktp')} placeholder="terisi otomatis dari foto KTP / NPWP" /></div>
            <div className="field"><label>NIK (No. KTP) <span className="req">*</span></label><input {...fi('nik')} inputMode="numeric" maxLength={16} placeholder="16 digit — terisi otomatis dari foto KTP" /></div>
            <div className="field"><label>No. NPWP</label><input {...fi('npwp')} placeholder="00.000.000.0-000.000 — terisi otomatis dari NPWP" /></div>
            <div className="field"><label>Email <span className="req">*</span></label><input type="email" {...fi('email')} placeholder="nama@email.com" /></div>
            <div className="field" style={{ gridColumn: '1 / -1', marginBottom: -6 }}><span className="sec-sub">Alamat Sesuai KTP — susunan seperti di kartu</span></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}><label>Alamat</label><input {...fi('alamat')} placeholder="mis. PERUM KORPRI AE/19" /></div>
            <div className="field"><label>RT/RW</label><input {...fi('rt_rw')} placeholder="006/004" /></div>
            <div className="field"><label>Kel/Desa</label><input {...fi('kel_desa')} placeholder="KEDAUNG WETAN" /></div>
            <div className="field"><label>Kecamatan</label><input {...fi('kecamatan')} placeholder="NEGLASARI" /></div>
            <div className="field"><label>Kota/Kabupaten</label><input {...fi('kota_kab')} placeholder="KOTA TANGERANG" /></div>
            <div className="field"><label>Provinsi</label><input {...fi('provinsi')} placeholder="BANTEN" /></div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>Alamat Domisili <span className="req">*</span>
                <button type="button" className="sort-btn" style={{ padding: '2px 10px' }} onClick={() => setIdn(x => ({ ...x, alamat_domisili: [x.alamat, x.rt_rw && 'RT/RW ' + x.rt_rw, x.kel_desa, x.kecamatan, x.kota_kab, x.provinsi].filter(Boolean).join(', ') }))}>⇩ Sama dengan KTP</button></label>
              <textarea rows={2} {...fi('alamat_domisili')} placeholder="alamat lengkap tempat tinggal saat ini — bila sama dengan KTP, tekan tombol di atas" />
              <span className="hint">{idnInfo || 'Terisi otomatis bila konsumen ini pernah bertransaksi.'} Periksa kembali sebelum menyimpan — data ini yang dipakai pada dokumen resmi.</span>
            </div>
          </>}
          <div className="field"><label>Jenis Transaksi <span className="req">*</span></label>
            <select {...ft('jenis')}><option>Reserved</option><option>Booking</option><option>Batal</option></select></div>
          <div className="field"><label>Tanggal</label><input type="date" {...ft('tgl')} /></div>
          {trx.jenis !== 'Batal' ? <>
          <div className="field"><label>Nilai Reserved / Booking (Rp) <span className="req">*</span></label>
            <InputRupiah {...ft('nilai')} placeholder="uang yang dibayarkan saat ini" /></div>
          <div className="field"><label>Nilai Transaksi (Rp)</label>
            <InputRupiah {...ft('nilai_jual')} placeholder="harga jual unit" />
            <span className="hint">Harga jual unit — dipakai untuk Surat Pesanan &amp; PPJB serta perhitungan nilai penjualan.</span></div>
          <div className="field"><label>Catatan</label><input {...ft('catatan')} /></div>
          </> : <>
          <div className="field full"><div className="sec-head" style={{ marginTop: 4 }}>Pembatalan</div></div>
          <div className="field"><label>Alasan batal <span className="req">*</span></label>
            <select value={trx.alasan_kat} onChange={e => setTrx({ ...trx, alasan_kat: e.target.value })}>
              <option value="">— pilih alasan —</option>{ALASAN_BATAL.map(a => <option key={a}>{a}</option>)}</select></div>
          <div className="field"><label>Keterangan alasan{trx.alasan_kat === 'Lainnya' ? <span className="req"> *</span> : null}</label>
            <input value={trx.alasan_ket} onChange={e => setTrx({ ...trx, alasan_ket: e.target.value })} placeholder="mis. ditolak BCA karena SLIK kol 2" /></div>
          <div className="field full"><label>Pengembalian dana <span className="req">*</span></label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{[[false, 'Non-refund (dana hangus)'], [true, 'Refund (dana dikembalikan)']].map(([v, l]) =>
              <button type="button" key={String(v)} className={'sort-btn' + (trx.refund === v ? ' active' : '')} onClick={() => setTrx({ ...trx, refund: v, dana_hangus: v ? (trx.dana_hangus === trx.nilai ? '' : trx.dana_hangus) : trx.nilai })}>{l}</button>)}</div></div>
          <div className="field"><label>Dana sudah dibayar konsumen (Rp) <span className="req">*</span></label>
            <InputRupiah value={trx.nilai} onChange={e => { const v = e.target.value; setTrx({ ...trx, nilai: v, dana_hangus: trx.refund === false ? v : trx.dana_hangus }); }} placeholder="booking fee / DP yang sudah masuk" /></div>
          <div className="field"><label>Dana hangus (Rp)</label>
            <InputRupiah value={trx.dana_hangus} onChange={e => setTrx({ ...trx, dana_hangus: e.target.value })} placeholder={trx.refund === false ? 'seluruh dana dibayar' : 'potongan, bila ada'} />
            <span className="hint">Non-refund: biasanya sama dengan dana dibayar. Refund: isi potongan bila ada.</span></div>
          <div className="field"><label>Dana dikembalikan (Rp)</label>
            <input value={'Rp' + Math.max(0, (Number(trx.nilai) || 0) - (Number(trx.dana_hangus) || 0)).toLocaleString('id-ID')} disabled />
            <span className="hint">Otomatis = dana dibayar − dana hangus.</span></div>
          </>}
        </div>
        <div className="form-foot">
          <button className="btn btn-primary" onClick={simpanTrx} disabled={busy}>Simpan Transaksi</button>
          <span className="hint">Booking/Batal meng-update status pipeline otomatis (Batal → status Batal, bukan Drop — lead masih bisa di-follow up lagi dengan mengganti statusnya). Reserved tidak mengubah status.</span>
        </div>
      </div>}
      <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost" style={{ flex: '2 1 240px' }} onClick={() => setShowPw(false) || setShowList(v => !v)}>
          {showList ? '▲ Tutup Daftar' : '▼ Lihat Lead & Hasil Follow Up Saya (' + leads.length + ' lead)'}
        </button>
        <button className="btn btn-ghost" style={{ flex: '1 1 160px' }} onClick={() => setShowList(false) || setShowPw(v => !v)}>
          🔑 Ganti Password
        </button>
      </div>

      {showPw && <div className="card" style={{ marginTop: 12 }}>
        <h2>Ganti Password Saya</h2>
        <div className="form-grid">
          <div className="field"><label>Password Lama</label>
            <input type="password" value={pwOld} onChange={e => setPwOld(e.target.value)} /></div>
          <div className="field"><label>Password Baru (min. 5 karakter)</label>
            <input type="password" value={pwNew} onChange={e => setPwNew(e.target.value)} /></div>
        </div>
        <div className="form-foot">
          <button className="btn btn-primary" disabled={busy} onClick={async () => {
            if (!pwOld || !pwNew) return toast('Isi password lama dan baru');
            setBusy(true);
            try {
              await api('/api/users', { method: 'PUT', body: JSON.stringify({ oldPassword: pwOld, newPassword: pwNew }) });
              toast('Password berhasil diganti — pakai password baru saat login berikutnya');
              setPwOld(''); setPwNew(''); setShowPw(false);
            } catch (e) { toast(e.message); } finally { setBusy(false); }
          }}>Simpan Password Baru</button>
        </div>
      </div>}

      {showList && <div style={{ marginTop: 12 }}>
        <div className="tbl-wrap"><table>
          <thead><tr><th>ID Lead</th><th>Nama</th><th>Status</th><th>FU Terakhir</th><th>Hasil / Next Action</th><th>Next FU</th><th>Aksi</th></tr></thead>
          <tbody>
            {leads.length ? [...leads].reverse().map(l => {
              const myFus = fus.filter(f => f.lead_code === l.lead_code);
              const last = myFus[0];
              const nfu = l.next_fu || (last && last.next_tgl);
              const r = reminder(nfu);
              return <tr key={l.lead_code}>
                <td data-label="ID Lead"><span className="id-tag">{l.lead_code}</span></td>
                <td data-label="Nama"><b>{l.nama}</b>{myFus.length > 0 && <span className="hint"> · {myFus.length}x FU</span>}</td>
                <td data-label="Status"><span className={'badge ' + (BADGE[l.status] || 'b-cold')}>{l.status}</span></td>
                <td data-label="FU Terakhir">{last ? <>{fmtDate(last.tgl)}<br /><span className="hint">{last.detail}</span></> : <span style={{ color: 'var(--muted)' }}>belum ada</span>}</td>
                <td data-label="Hasil / Next Action">{last ? (last.next_action || last.objection || '—') : '—'}</td>
                <td data-label="Next FU">{nfu ? <>{fmtDate(nfu)}{r && <> <span className={'badge ' + r[1]}>{r[0]}</span></>}</> : '—'}</td>
                <td data-label="Aksi"><button className="sort-btn" onClick={() => mulaiEdit(l)}>✏️ Edit</button></td>
              </tr>;
            }) : <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>Belum ada lead — input lead pertama Anda di tab 1.</td></tr>}
          </tbody>
        </table></div>
      </div>}

      <Toast />
    </>
  );
}

// ===== Antrian oper Marcom: 🔥 siap oper (hitung mundur sebelum dibagi otomatis), 🟡/⚪ perlu dilengkapi, 🤖 sudah dibagi otomatis =====
function AntrianOper({ antri, kini, pilih, aktif }) {
  const [semua, setSemua] = useState(false);
  const t = kini + (antri.offset || 0);
  const jam = x => new Date(x).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace(':', '.');
  const urut = { siap: 0, nurture: 1, kosong: 2 };
  const daftar = [...antri.antrian].sort((a, b) => urut[a.label] - urut[b.label] || String(a.batas_bagi || '').localeCompare(String(b.batas_bagi || '')));
  const siap = daftar.filter(x => x.label === 'siap');
  const tampil = semua ? daftar : daftar.slice(0, 6);
  const hariIni = antri.dibagi.filter(x => t - new Date(x.mulai).getTime() < 24 * 3600e3);
  return (<div className="ao-wrap">
    <div className="ao-head"><b>Antrian oper</b><span className="hint">{siap.length} 🔥 siap oper · {daftar.length - siap.length} perlu dilengkapi · lead 🔥 yang belum dioper {antri.tunggu_marcom} menit (jam kerja) dibagi otomatis ke sales giliran</span></div>
    {!daftar.length ? <p className="hint" style={{ margin: '6px 0' }}>Semua lead sudah dioper 👍</p> : (<div className="ao-list">
      {tampil.map(x => { const sisa = x.batas_bagi ? new Date(x.batas_bagi).getTime() - t : null;
        return (<button type="button" key={x.lead_code} className={'ao-it ao-' + x.label + (aktif === x.lead_code ? ' on' : '')} onClick={() => pilih(x.lead_code)}>
          <span className="ao-ikon">{x.ikon}</span>
          <span className="ao-isi"><b>{x.nama}</b><small>{x.lead_code} · {String(x.project || '').split(' ')[0] || '—'} · {x.sumber || '—'} · masuk {jam(x.masuk)}</small>
            <small>{x.label === 'siap' ? 'Siap oper' : 'Lengkapi: ' + x.kurang.slice(0, 3).join(', ')}</small></span>
          {sisa != null && <span className={'ao-waktu' + (sisa < 5 * 60e3 ? ' mendesak' : '')}>{sisa > 0 ? '⏳ ' + Math.ceil(sisa / 60e3) + ' mnt' : 'dibagi…'}</span>}
        </button>); })}
      {daftar.length > 6 && <button type="button" className="sort-btn" onClick={() => setSemua(v => !v)}>{semua ? 'Ringkas' : 'Lihat semua (' + daftar.length + ')'}</button>}
    </div>)}
    {hariIni.length > 0 && <div className="ao-dibagi"><b>🤖 Dibagi otomatis — tidak perlu oper lagi:</b>{' '}
      {hariIni.map(x => <button type="button" key={x.lead_code} className="sort-btn" onClick={() => pilih(x.lead_code)}>{x.nama} → {x.sales} · {jam(x.mulai)}</button>)}</div>}
  </div>);
}
