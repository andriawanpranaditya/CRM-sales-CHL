// ===== Price list resmi (satu sumber untuk menu Price List & Simulasi Cara Bayar) =====
// ===== BIO DISTRICT — Price List Instant Approval, Cicilan Flat Sampai Lunas · 1 Desember 2026 (PT Serpong Bangun Lestari) =====
// Harga dasar = Harga Jual setelah diskon price list 13 Mei 2026 (unit irreguler 25 Nov 2026); Type A kini PPN DTP (harga jual dikeluarkan PPN 11%).
// standar = Harga Jual · allin = Harga Jual All In (harga jual + biaya akad, AJB, BBN, notaris/PPAT, HGB, BPHTB) · inclPpn = arsip price list lama
// cicil / cicilAllin = ilustrasi cicilan KPR tanpa DP (plafon = harga − UTJ) bunga BIO_PL.bunga, tenor 25 / 20 / 15 / 5 tahun — dihitung otomatis (isiCicil)
export const BIO_STANDAR = [
  { tipe: 'A', ket: 'PPN DTP', sub: 'Badan', lb: 74, lt: 60, dim: '6 x 10', view: 'TIMUR', inclPpn: null, standar: 1399800000, allin: 1670000000 / 1.11, // all in include PPN tepat Rp1,67 M (rev 1 Des 2026)
    cicil: [], cicilAllin: [] },
  { tipe: 'B', ket: 'PPN DTP', sub: 'Badan', lb: 102, lt: 72, dim: '6 x 12', view: 'BARAT', inclPpn: 2840000000, standar: 2097000000, allin: 2271000000, cicil: [9673689, 11369227, 14230696], cicilAllin: [10476370, 12312597, 15411497] },
  { tipe: 'C', ket: 'PPN DTP', sub: 'Badan', lb: 130, lt: 84, dim: '7 x 12', view: 'SELATAN', inclPpn: 3422000000, standar: 2595417445, allin: 2806527243, cicil: [11972942, 14071479, 17613064], cicilAllin: [12946815, 15216045, 19045701] },
];
export const BIO_TIPE = Object.fromEntries(BIO_STANDAR.map(x => [x.tipe, x]));
// Unit IRREGULER — harga khusus per kavling (blok A1 = Bio Ave 1, BLV = Bio Blv, dst.) · price list irreguler 25 November 2026
// (Ave 5 no.11 sudah tidak ada di price list 25 Nov 2026 karena terjual; datanya dipertahankan untuk riwayat transaksi)
export const BIO_IRREG = {
  'Bio Ave 1 no.06': { blok: 'A1', kav: 6, tipe: 'C', sub: 'Hoek', lb: 140, lt: 108, dim: '9 x 12', view: 'UTARA', inclPpn: 4256000000, standar: 3280421823, allin: 3543756850, cicil: [15132942, 17785342, 22261652], cicilAllin: [16347735, 19213056, 24048701] },
  'Bio Ave 1 no.08': { blok: 'A1', kav: 8, tipe: 'C', sub: 'Hoek (IRR)', lb: 140, lt: 119, dim: '9,9 x 12 (IRR)', view: 'SELATAN', inclPpn: 4429000000, standar: 3422708235, allin: 3695942183, cicil: [15789325, 18556771, 23227239], cicilAllin: [17049782, 20038153, 25081463] },
  'Bio Ave 2 no.02': { blok: 'A2', kav: 2, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 107, dim: '8,9 x 12 (IRR)', view: 'UTARA', inclPpn: 3762000000, standar: 2870357023, allin: 3102099378, cicil: [13241269, 15562109, 19478864], cicilAllin: [14310321, 16818538, 21051518] },
  'Bio Ave 2 no.03': { blok: 'A2', kav: 3, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 137, dim: '11,4 x 12 (IRR)', view: 'UTARA', inclPpn: 4566000000, standar: 3528323578, allin: 3810009189, cicil: [16276540, 19129382, 23943967], cicilAllin: [17575986, 20656586, 25855547] },
  'Bio Blv no.02': { blok: 'BLV', kav: 2, tipe: 'C', sub: 'Hoek (IRR)', lb: 140, lt: 107, dim: '8,9 x 12 (IRR)', view: 'UTARA', inclPpn: 4298000000, standar: 3314182780, allin: 3579334928, cicil: [15288685, 17968382, 22490761], cicilAllin: [16511861, 19405948, 24290141] },
  'Bio Blv no.07': { blok: 'BLV', kav: 7, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 138, dim: '11,5 x 12 (IRR)', view: 'BARAT', inclPpn: 4464000000, standar: 3445808649, allin: 3720794422, cicil: [15895889, 18682013, 23384003], cicilAllin: [17164429, 20172894, 25250116] },
  'Bio Blv no.08': { blok: 'BLV', kav: 8, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 143, dim: '8,4 x 17 (IRR)', view: 'BARAT', inclPpn: 4621000000, standar: 3573474308, allin: 3858972641, cicil: [16484825, 19374174, 24250370], cicilAllin: [17801860, 20922049, 26187823] },
  'Bio Blv no.09': { blok: 'BLV', kav: 9, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 126, dim: '7,4 x 17 (IRR)', view: 'BARAT', inclPpn: 4188000000, standar: 3219159189, allin: 3477143546, cicil: [14850331, 17453196, 21845911], cicilAllin: [16040441, 18851901, 23596648] },
  'Bio Blv no.17': { blok: 'BLV', kav: 17, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 138, dim: '8,6 x 16 (IRR)', view: 'BARAT', inclPpn: 5586000000, standar: 4363629575, allin: 4707732405, cicil: [20129897, 23658129, 29612534], cicilAllin: [21717281, 25523739, 31947691] },
  'Bio Ave 3 no.02': { blok: 'A3', kav: 2, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 142, dim: '12 x 12 (IRR)', view: 'UTARA', inclPpn: 4550000000, standar: 3515189279, allin: 3795887387, cicil: [16215950, 19058172, 23854835], cicilAllin: [17510841, 20580022, 25759713] },
  'Bio Ave 3 no.08': { blok: 'A3', kav: 8, tipe: 'B', sub: 'Hoek (IRR)', lb: 109, lt: 105, dim: '8,7 x 12 (IRR)', view: 'UTARA', inclPpn: 3855000000, standar: 2946051829, allin: 3183172351, cicil: [13590457, 15972500, 19992545], cicilAllin: [14684320, 17258088, 21601696] },
  'Bio Ave 5 no.11': { blok: 'A5', kav: 11, tipe: 'C', sub: 'Hoek (IRR)', lb: 140, lt: 105, dim: '8,7 x 12 (IRR)', view: 'UTARA', inclPpn: 4067000000, standar: 3126825431, allin: 3377726589, cicil: [14424385, 16952594, 21219314], cicilAllin: [15581819, 18312895, 22921983] },
  'Bio Ave 5 no.16': { blok: 'A5', kav: 16, tipe: 'C', sub: 'Hoek (IRR)', lb: 140, lt: 107, dim: '8,9 x 12 (IRR)', view: 'SELATAN', inclPpn: 5252000000, standar: 4096731600, allin: 4420737921, cicil: [18898668, 22211098, 27801307], cicilAllin: [20393344, 23967752, 30000084] },
};
// keterangan ringkas per unit irreguler (dipakai Simulasi Cara Bayar)
const ketIrreg = () => Object.values(BIO_IRREG).forEach(x => { x.ket = `${x.sub || ''} · ${String(x.dim || '').replace(' (IRR)', '').replace(' x ', '×')} · ${String(x.view || '').charAt(0) + String(x.view || '').slice(1).toLowerCase()}`; x.ketPpn = x.ketPpn || 'PPN DTP'; });
ketIrreg();
// Spesifikasi ruang per bangunan (LB): 74 = Type A · 102 / 109 = Type B & B corner · 130 / 140 = Type C & C corner
const SPEK_LB = { 74: ['3', '2', 2, '2 mobil', '1 dapur · canopy'], 102: ['3', '3', 3, '2 mobil', 'dapur · servis & utilitas · 1 inner court · canopy'], 130: ['5+1', '3+1', 3, '2 mobil', 'dapur · servis & utilitas · 2 inner court · canopy'] };
SPEK_LB[109] = SPEK_LB[102]; SPEK_LB[140] = SPEK_LB[130];
// Kamar & fasilitas mengikuti TIPE (mis. BLV/2 = Tipe C corner → kamar Tipe C walau LB 109)
export function spekBio(x) { const t = x && String(x.tipe || '').toUpperCase(); const s = SPEK_LB[t === 'A' ? 74 : t === 'C' ? 130 : t === 'B' ? 102 : 0] || SPEK_LB[x && x.lb] || SPEK_LB[102]; return { kt: s[0], km: s[1], lantai: s[2], carport: s[3], fasilitas: s[4] }; }
export const BIO_PL_SKEMA = 'IA-2026-12-PPN'; // versi susunan price list; versi tersimpan dengan skema lain (sebelum Instant Approval) tidak diterapkan ke Bio
export const BIO_PL = {
  skema: BIO_PL_SKEMA, judul: 'Instant Approval, Cicilan Flat Sampai Lunas',
  tanggal: '1 Desember 2026', tanggalStandar: '1 Desember 2026', bunga: '3,75%', tenor: [25, 20, 15, 5], developer: 'PT Serpong Bangun Lestari',
  // Parameter cara bayar Instant Approval (price list rev PPN & UTJ, Des 2026):
  // UTJ Rp5 jt untuk cara bayar 1–5, Rp30 jt untuk cara bayar 6–7 · PPN DTP hanya cara bayar 1, 2a, 2b; cara bayar 3–7 harga + PPN 11%
  // (kolom all in: harga all in + PPN atas harga jual) · faktor harga cicilan tanpa DP dikalibrasi dari PDF rev, pembulatan Rp100.000
  ia: { utj: 5000000, utj2: 30000000, ppn: 0.11, bulat: 100000, faktor: { 18: 1.026016, 24: 1.0492519, 60: 1.234218 }, flat: 1.2342197 },
  terms: [
    ['Tunai Keras (PPN DTP)', [['UTJ', 'Rp5 juta', 'saat pemesanan'], ['DP 1', '30% − UTJ', 'hari ke-14 setelah UTJ'], ['DP 2', '30%', '1 bulan setelah DP 1'], ['Pelunasan', '40%', '1 bulan setelah DP 2']]],
    ['KPR tanpa DP (subsidi DP 10%, PPN DTP)', [['UTJ', 'Rp5 juta', 'mengurangi plafon KPR'], ['DP', '0%', 'hari ke-14 setelah UTJ'], ['Pelunasan / Akad', '100% − UTJ', '1 bulan setelah DP']]],
    ['KPR DP 5% (PPN DTP)', [['UTJ', 'Rp5 juta', ''], ['DP 5% − UTJ', 'dicicil 3x', 'bulan 1–3'], ['Plafon KPR', 'harga − DP 5%', 'saat akad']]],
    ['DP 20% + Bertahap 18x (include PPN)', [['UTJ', 'Rp5 juta', ''], ['DP 20% − UTJ', '1x', ''], ['Cicilan', '80% ÷ 18', 'bulan 1–18']]],
    ['DP 30% + Bertahap 24x (include PPN)', [['UTJ', 'Rp5 juta', ''], ['DP 30% − UTJ', '1x', ''], ['Cicilan', '70% ÷ 24', 'bulan 1–24']]],
    ['Bertahap 18x / 24x / 36x / 48x tanpa DP (include PPN)', [['UTJ', 'Rp5 juta', ''], ['Harga', 'harga cicilan', 'sesuai price list'], ['Cicilan', '(harga − UTJ) ÷ tenor', 'bulan 1 s.d. tenor']]],
    ['Bertahap 60x tanpa DP (include PPN)', [['UTJ', 'Rp30 juta', ''], ['Harga', 'harga cicilan', 'sesuai price list'], ['Cicilan', '(harga − UTJ) ÷ 60', 'bulan 1–60']]],
    ['DP 20% (3x) + Flat 60x (include PPN)', [['UTJ', 'Rp30 juta', ''], ['DP 1', 'DP 20% ÷ 3 − UTJ', 'bulan 1'], ['DP 2–3', 'DP 20% ÷ 3', 'bulan 2–3'], ['Cicilan flat', 'sisa ÷ 60', 'bulan 4–63']]],
  ],
  catatan: [
    ['Harga Jual sudah termasuk:', 'Ijin Mendirikan Bangunan (IMB), Biaya instalasi listrik dan air bersih.'],
    ['Harga Jual belum termasuk:', 'PPN, Biaya Akad Kredit, AJB, Balik nama Sertifikat, Notaris/PPAT, HGB, BPHTB, Biaya Peningkatan Sertifikat, Biaya Asuransi Jiwa, PBB, PPN BM tanah & bangunan akibat pengembangan luas bangunan sehingga masuk dalam kriteria bangunan mewah sesuai peraturan pemerintah, Iuran Pengelolaan Lingkungan, Biaya aktivasi listrik dan air.'],
    ['Harga Jual All In belum termasuk:', 'PPN, Biaya Peningkatan Sertifikat, Biaya Asuransi Jiwa, PBB, PPN BM tanah & bangunan akibat pengembangan luas bangunan sehingga masuk dalam kriteria bangunan mewah sesuai peraturan pemerintah, Iuran Pengelolaan Lingkungan, Biaya aktivasi listrik dan air.'],
    ['', 'Nama blok, nomor yang tercantum pada saat tanda jadi sudah pasti dan tidak dapat diganti.'],
    ['', 'Keterlambatan pembayaran akan dikenakan perhitungan denda sesuai ketentuan yang berlaku 1‰ (1 per mill) per hari.'],
    ['', 'Cara pembayaran KPR harus melalui proses ke Bank yang bekerjasama dengan Pengembang.'],
    ['', 'Jika terdapat selisih antara sisa hutang dengan plafon KPR yang disetujui, maka penambahan DP menjadi tanggung jawab pemesan dan dibayarkan maksimal satu minggu sebelum akad kredit.'],
    ['', 'Apabila Pemesan membatalkan pemesanan secara sepihak dan atau pemesanan menjadi batal, maka Pemesan secara tegas menyetujui bahwa seluruh pembayaran yang sudah dilakukan Pemesan dan booking fee menjadi hangus dan pemesan dikenakan biaya-biaya yang diatur di dalam P3U (diluar biaya pajak yang sudah dibebankan) yang diperhitungkan sebagai kompensasi ganti kerugian kepada PT. Serpong Bangun Lestari. Kecuali pembatalan karena KPR ditolak oleh minimal 2 (dua) pihak BANK, maka Booking Fee Hangus dan Angsuran/Down Payment dikembalikan setelah dipotong biaya Pajak yang sudah dibebankan berikut denda (apabila ada).'],
    ['', 'UTJ Rp5.000.000 untuk cara bayar 1–5 dan Rp30.000.000 untuk cara bayar 6–7: KPR tanpa DP mengurangi plafon; cara bayar ber-DP mengurangi DP pertama; cara bayar tanpa DP dikurangkan dari harga lalu sisanya dibagi rata.'],
    ['', 'Fasilitas PPN DTP hanya diberikan untuk cara bayar 1 (Tunai Keras), 2a (KPR Tanpa DP) dan 2b (KPR DP 5%). Cara bayar 3–7 tidak mendapat fasilitas PPN DTP, sehingga harga sudah include PPN (11%).'],
    ['', 'Cara bayar bertahap (nomor 3–7) adalah cicilan langsung ke developer, tanpa proses KPR bank (Instant Approval). Harga Jual All In = Harga Jual ditambah biaya akad kredit, AJB, balik nama sertifikat, notaris/PPAT, HGB dan BPHTB.'],
    ['', 'Harga dan ketentuan diatas sewaktu-waktu dapat berubah tanpa pemberitahuan terlebih dahulu.'],
  ],
  rekening: { judul: 'Pembayaran dianggap sah apabila sudah masuk di rekening PT. SERPONG BANGUN LESTARI:', bank: 'BANK CENTRAL ASIA (BCA)', no: '205-005-3604', cabang: 'KCK Menara BCA' },
  bankRekanan: ['BCA', 'BNI', 'Bank BJB', 'BSI', 'Danamon', 'Mandiri', 'Permata', 'UOB', 'BTN'],
};
export const BIO_PROMO = {
  judul: 'RESORT LIVING, GRAND REWARDS', periode: 'Hadiah langsung tanpa diundi · diserahkan setelah akad kredit ditandatangani atau pembayaran mencapai 50% · S&K berlaku',
  hadiah: { A: '3 unit AC', B: 'Vespa Officina 8', C: 'Wuling Aira ev', corner: 'BYD Atto 1 atau Bio Premier Corner — unit corner B & C' },
};
export const BIO_CARA = BIO_PL.terms.map(([j, r]) => [j, r.map(([a, b, c]) => `${a} ${b}${c ? ' (' + c.toLowerCase() + ')' : ''}`).join(' · ')]);
// Tipe unit BIO sesuai warna siteplan (A ungu · B oranye · C hijau tosca)
export function tipeBio(unit) {
  const m = String(unit).match(/^Bio (Ave (\d)|Blv) no\.(\d+)/i);
  if (!m) return null;
  const ave = m[2] ? Number(m[2]) : null, no = Number(m[3]);
  if (ave === 1) return 'C';
  if (ave === 2 || ave === 7) return 'B';
  if (ave === 6) return 'A';
  if (ave === 3) return no <= 12 ? 'B' : 'C';
  if (ave === 5) return no === 12 ? 'A' : no === 15 ? 'B' : 'C';
  if (!ave) return no >= 18 ? 'A' : no >= 7 ? 'B' : 'C'; // Bio Blv
  return null;
}
// ===== PERMAI INDAH CILEJIT — Price List 01 Desember 2025 (PT Bumi Mahardika Makmur) — KPR BTN subsidi (FLPP) =====
export const PERMAI = { harga: 185000000, bf: 500000, um: 1350000, plafon: 179150000, bunga: 5, lb: '22,5 m²', lt: '60 m²', tenor: [20, 15, 10] };
export const PERMAI_PL = {
  tanggal: '01 Desember 2025', developer: 'PT Bumi Mahardika Makmur',
  cicil: { 10: 1933400, 15: 1438400, 20: 1198000 }, // simulasi cicilan KPR BTN subsidi (angka resmi price list); tenor 5 th tampil bila diisi di Kelola price list (pl.cicil.5)
  belumTermasuk: ['Pembukaan Rekening Pribadi (TUM)', 'Biaya lain yang timbul berdasarkan ketentuan dan Peraturan Pemerintah'],
  syarat: [
    'Booking Fee sebesar Rp 500.000,- tidak dapat dikembalikan / hangus apabila terjadi pembatalan.',
    'Persetujuan suku bunga dan maksimum kredit sepenuhnya wewenang Pihak BTN.',
    'Apabila terjadi penurunan MK, maka konsumen wajib melunasi kekurangan DP maksimum 1 bulan sejak pemberitahuan dari BTN. Apabila KPR ditolak oleh Bank, maka konsumen diperbolehkan untuk mengganti nama 1x dan harus 1 Kartu Keluarga.',
    'Ganti/pindah Unit atas keinginan sendiri dikenakan biaya Rp 2.000.000,- (dua juta rupiah).',
    'Harga dan program KPR dapat berubah sewaktu-waktu mengikuti program yang disediakan pemerintah melalui bank pelaksana. DP 1 dibayarkan tanggal 1 bulan berikutnya sejak tanggal SPR ditandatangani dan berkas KPR harus sudah lengkap, bila tidak maka pembeli dianggap melakukan pembatalan sepihak.',
    'Pembayaran dianggap sah bila pembayaran sudah diterima oleh developer dan mendapatkan kwitansi asli serta cap developer. Setiap transaksi dan pembayaran hanya melalui transfer ke rekening resmi Bank Central Asia atas nama PT. Bumi Mahardika Makmur.',
    'Transaksi penjualan mengikat harga setelah Surat Pemesanan Rumah (SPR) ditandatangani (seluruh persyaratan SPR dipenuhi).',
  ],
  persyaratan: ['Formulir aplikasi bank & FLPP', 'Fc e-KTP, KK, Surat Nikah, NPWP (5 lbr)', 'Pas foto 3 x 4 (2 lbr)', 'Slip gaji 3 bulan terakhir (asli)', 'Surat keterangan kerja (asli)', 'Rekening koran tabungan 3 bulan terakhir (asli)', 'SPT Tahunan (Form A1)', 'BPJS Kesehatan', 'SKBPR suami istri'],
  rekening: { bank: 'Bank BCA KCU BSD', no: '497 - 6006 - 887', an: 'PT Bumi Mahardika Makmur' },
};
export const angsuran = (pokok, bungaTh, tahun) => { const r = bungaTh / 100 / 12, n = tahun * 12; return r ? Math.round(pokok * r / (1 - Math.pow(1 + r, -n))) : Math.round(pokok / n); };

// ===== Cara bayar Instant Approval (sama dengan price list & Excel) =====
// Faktor 36x & 48x: bunga per bulan diinterpolasi lurus antara bunga setara 24x dan 60x.
const fakAnuitas = (r, n) => n * r / (1 - Math.pow(1 + r, -n));
function bungaSetara(f, n) { let lo = 1e-9, hi = 0.05; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (fakAnuitas(m, n) < f) lo = m; else hi = m; } return (lo + hi) / 2; }
export function faktorIA(n) {
  const F = BIO_PL.ia.faktor; if (F[n]) return F[n];
  const r24 = bungaSetara(F[24], 24), r60 = bungaSetara(F[60], 60);
  return fakAnuitas(r24 + (r60 - r24) * (n - 24) / (60 - 24), n);
}
export const bungaSetaraIA = n => { const r = bungaSetara(faktorIA(n), n); return Math.pow(1 + r, 12) - 1; }; // bunga efektif per tahun
const bulatIA = x => Math.round(x / BIO_PL.ia.bulat) * BIO_PL.ia.bulat;
// UTJ per kelompok cara bayar: 1 = cara bayar 1–5, 2 = cara bayar 6–7
export const utjIA = g => { const ia = BIO_PL.ia || {}; return g === 2 ? (ia.utj2 ?? 30000000) : (ia.utj ?? 5000000); };
// Batas DPP yang dikenai PPN pada cara bayar include PPN (PPN DTP berlaku s.d. DPP Rp2 M)
export const BATAS_DPP_PPN = 2000000000;
export const ppnIA = () => (BIO_PL.ia && BIO_PL.ia.ppn != null ? BIO_PL.ia.ppn : 0.11);
export const hargaTahapIA = (H, n, utj) => { const U = utj ?? utjIA(n === 60 ? 2 : 1); return bulatIA(U + (H - U) * faktorIA(n)); };
export const TENOR_TAHAP_IA = [18, 24, 36, 48];
// Kode cara bayar yang mendapat PPN DTP (harga tanpa PPN); selain ini harga include PPN
export const KODE_PPN_DTP = ['keras', 'kpr', 'kpr5'];
const jtIA = U => `${(U / 1e6).toLocaleString('id-ID')} jt`;
// Daftar cara bayar Instant Approval untuk satu harga (harga jual atau all in).
// opsi: angka = UTJ untuk semua cara bayar (input manual di Simulasi), atau { utj, utj2, hj } — hj = harga jual unit, dipakai
// menghitung PPN pada kolom all in (all in include PPN = harga all in + PPN × harga jual). Tanpa hj, H dianggap harga jual.
// baris: [label, nominal] (nominal teks = baris keterangan, mis. asumsi bunga) · jadwal: [{ ket, bulan (0 = saat UTJ, 0.5 = hari ke-14), nominal }]
export function caraBayarIA(H, opsi) {
  const o = typeof opsi === 'number' ? { utj: opsi } : (opsi || {});
  // Rev 1 Des 2026: harga include PPN = harga kolom + PPN 11% dari harga kolom itu, PPN maksimal atas DPP Rp2 M (setara PPN DTP yang tidak didapat)
  const U = o.utj ?? utjIA(1), U2 = o.utj2 ?? o.utj ?? utjIA(2), P = H + ppnIA() * Math.min(H, BATAS_DPP_PPN);
  const b = bungaBio(), T = BIO_PL.tenor || [25, 20, 15], out = [], bg = `${BIO_PL.bunga} p.a.`;
  const cicilBulan = (mulai, n, nom, lbl) => Array.from({ length: n }, (_, k) => ({ ket: `${lbl} ${k + 1} dari ${n}`, bulan: mulai + k, nominal: nom }));
  // Rev 1 Des 2026: DP 1 & DP 2 = 30% dari DPP harga include PPN (P ÷ 1,11); pelunasan = sisanya
  const D30 = 0.3 * P / (1 + ppnIA()), lunas = H - 2 * D30;
  out.push({ kode: 'keras', no: '1', nama: 'Tunai Keras', ppn: 'dtp', utj: U, harga: H,
    baris: [[`DP 1 · 30% − UTJ ${jtIA(U)}`, D30 - U], ['DP 2 · 30%', D30], ['Pelunasan · 40%', lunas]],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U }, { ket: 'DP 1 · 30% − UTJ', bulan: 0.5, nominal: D30 - U }, { ket: 'DP 2 · 30%', bulan: 1.5, nominal: D30 }, { ket: 'Pelunasan · 40%', bulan: 2.5, nominal: lunas }] });
  const pl = H - U / (1 + ppnIA()); // UTJ termasuk PPN: yang mengurangi plafon hanya DPP-nya (UTJ ÷ 1,11)
  out.push({ kode: 'kpr', no: '2a', nama: 'KPR · Tanpa DP', ppn: 'dtp', utj: U, harga: H, kpr: true, plafon: pl,
    baris: [[`Plafond KPR (harga − UTJ ${jtIA(U)})`, pl], ['Asumsi bunga KPR', bg], ...T.map(t => [`Cicilan ${t} tahun`, angsuran(pl, b, t)])],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U }, { ket: 'DP 0% (subsidi DP 10%)', bulan: 0.5, nominal: 0 }, { ket: 'Akad / pelunasan via KPR (harga − UTJ)', bulan: 1.5, nominal: pl }] });
  // 2b (rev 1 Des 2026): DP 10% disubsidi developer seperti 2a, konsumen tambah DP 5% dari harga dasar bank (Hb),
  // Hb memenuhi H = 90% × Hb + PPN 11% atas bagian Hb di atas Rp2 M (Hb ≤ 2 M → Hb = H ÷ 0,9).
  // DP per bulan (termasuk PPN) dibulatkan naik ke ribuan berikutnya (seperti PDF); plafon = H − DP − DPP UTJ.
  const n = 1 + ppnIA(), Hb = H <= 0.9 * BATAS_DPP_PPN ? H / 0.9 : (H + ppnIA() * BATAS_DPP_PPN) / (0.9 + ppnIA());
  const dp5 = (Math.floor(((0.05 * Hb * n - U) / 3) / 1000 + 1e-9) + 1) * 1000 / n, p5 = H - 3 * dp5 - U / n;
  out.push({ kode: 'kpr5', no: '2b', nama: 'KPR · DP 5% (3x)', ppn: 'dtp', utj: U, harga: H, kpr: true, plafon: p5,
    baris: [[`DP 5% − UTJ ${jtIA(U)} · per bulan (1–3)`, dp5], ['Plafond KPR', p5], ['Asumsi bunga KPR', bg], ...T.map(t => [`Cicilan ${t} tahun`, angsuran(p5, b, t)])],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U }, ...cicilBulan(1, 3, dp5, 'DP 5% − UTJ · cicilan'), { ket: 'Akad / pelunasan via KPR', bulan: 4, nominal: p5 }] });
  out.push({ kode: 'dp20', no: '3', nama: 'DP 20% + Bertahap 18x', ppn: 'inc', utj: U, harga: P,
    baris: [[`DP 20% − UTJ ${jtIA(U)} (1x)`, 0.2 * P - U], ['Cicilan bulan 1–18', 0.8 * P / 18]],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U }, { ket: 'DP 20% − UTJ', bulan: 0.5, nominal: 0.2 * P - U }, ...cicilBulan(1.5, 18, 0.8 * P / 18, 'Cicilan')] });
  out.push({ kode: 'dp30', no: '4', nama: 'DP 30% + Bertahap 24x', ppn: 'inc', utj: U, harga: P,
    baris: [[`DP 30% − UTJ ${jtIA(U)} (1x)`, 0.3 * P - U], ['Cicilan bulan 1–24', 0.7 * P / 24]],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U }, { ket: 'DP 30% − UTJ', bulan: 0.5, nominal: 0.3 * P - U }, ...cicilBulan(1.5, 24, 0.7 * P / 24, 'Cicilan')] });
  [...TENOR_TAHAP_IA, 60].forEach((n, i) => { const Un = n === 60 ? U2 : U, T2 = hargaTahapIA(P, n, Un), c = (T2 - Un) / n;
    out.push({ kode: 't' + n, no: n === 60 ? '6' : '5' + 'abcd'[i], nama: `Bertahap ${n}x tanpa DP`, ppn: 'inc', utj: Un, harga: T2, tahap: n,
      baris: [[`Cicilan 1–${n} (harga − UTJ ${jtIA(Un)})`, c]], jadwal: [{ ket: 'UTJ', bulan: 0, nominal: Un }, ...cicilBulan(1, n, c, 'Cicilan')] }); });
  // Rev 1 Des 2026: DP 20% dari harga cara bayar 7 (dicicil 3x), sisa 80% dicicil flat bulan 1–60
  const S = bulatIA(0.8 * P * BIO_PL.ia.flat), H7 = 0.2 * P + S, dp7 = 0.2 * H7 / 3, c7 = 0.8 * H7 / 60;
  out.push({ kode: 'flat60', no: '7', nama: 'DP 20% (3x) + Flat 60x', ppn: 'inc', utj: U2, harga: H7,
    baris: [[`DP 1 − UTJ ${jtIA(U2)}`, dp7 - U2], ['DP 2–3 per bulan', dp7], ['Cicilan flat bulan 1-60', c7]],
    jadwal: [{ ket: 'UTJ', bulan: 0, nominal: U2 }, { ket: 'DP 1 − UTJ', bulan: 1, nominal: dp7 - U2 }, { ket: 'DP 2', bulan: 2, nominal: dp7 }, { ket: 'DP 3', bulan: 3, nominal: dp7 }, ...cicilBulan(1, 60, c7, 'Cicilan flat')] });
  return out;
}
// Cicilan KPR tanpa DP di tabel price list (plafon = harga − UTJ) — dihitung dari bunga & tenor price list
function isiCicil() {
  const U = utjIA(1), b = bungaBio(), T = BIO_PL.tenor || [25, 20, 15];
  [...BIO_STANDAR, ...Object.values(BIO_IRREG)].forEach(x => { const Ud = U / (1 + ppnIA()); x.cicil = T.map(t => angsuran(x.standar - Ud, b, t)); x.cicilAllin = T.map(t => angsuran(x.allin - Ud, b, t)); });
}
export function hargaUnit(proj, blok, tipePilih) {
  if (/permai/i.test(proj)) return { standar: PERMAI.harga, allin: PERMAI.harga, bunga: PERMAI.bunga, tenor: 20, tipe: 'Subsidi', irreg: false, ket: '' };
  if (blok && BIO_IRREG[blok]) { const x = BIO_IRREG[blok]; return { ...x, bunga: bungaBio(), tenor: BIO_PL.tenor[0] || 25, irreg: true }; }
  const t = (blok && tipeBio(blok)) || tipePilih || 'A';
  return { ...(BIO_TIPE[t] || BIO_STANDAR[0]), tipe: t, bunga: bungaBio(), tenor: BIO_PL.tenor[0] || 25, irreg: false, ket: '' };
}

// Bunga KPR Bio dalam angka (mis. '2,75%' → 2.75)
export const bungaBio = () => Number(String(BIO_PL.bunga || '3,75').replace('%', '').replace(',', '.').trim()) || 3.75;
isiCicil();

// ===== Price list yang bisa diperbarui dari CRM (menu Price List → Update price list) =====
// Data di atas = price list bawaan. Versi terbaru disimpan di database (tabel price_list_versi) dan diterapkan
// ke objek-objek di atas SAAT RUNTIME (diubah di tempat), sehingga semua pemakai — menu Price List, Simulasi Cara Bayar,
// pesan rekomendasi FU — otomatis memakai harga terbaru tanpa mengubah kode.
const salin = x => JSON.parse(JSON.stringify(x));
const ganti = (obj, baru) => { Object.keys(obj).forEach(k => delete obj[k]); Object.assign(obj, baru); };
export function ambilPriceList() {
  const irreg = salin(BIO_IRREG); Object.values(irreg).forEach(x => { delete x.ket; delete x.ketPpn; });
  return { bio: { standar: salin(BIO_STANDAR), irreg, pl: salin(BIO_PL), promo: salin(BIO_PROMO) }, permai: { dasar: salin(PERMAI), pl: salin(PERMAI_PL) } };
}
export const PL_BAWAAN = ambilPriceList();
export function terapkanPriceList(d) {
  if (!d || !d.bio || !d.permai) return false;
  // Versi tersimpan sebelum price list Instant Approval (tanpa skema yang sama) tidak menimpa data Bio — hanya Permai yang diterapkan
  const bioCocok = d.bio.pl && d.bio.pl.skema === BIO_PL_SKEMA;
  if (bioCocok) terapkanBio(d.bio);
  if (d.permai.dasar) ganti(PERMAI, { ...salin(PL_BAWAAN.permai.dasar), ...salin(d.permai.dasar) });
  if (d.permai.pl) ganti(PERMAI_PL, { ...salin(PL_BAWAAN.permai.pl), ...salin(d.permai.pl) });
  return true;
}
function terapkanBio(bio) {
  const d = { bio };
  if (Array.isArray(d.bio.standar) && d.bio.standar.length) {
    BIO_STANDAR.splice(0, BIO_STANDAR.length, ...salin(d.bio.standar));
    ganti(BIO_TIPE, Object.fromEntries(BIO_STANDAR.map(x => [x.tipe, x])));
  }
  if (d.bio.irreg && typeof d.bio.irreg === 'object') { ganti(BIO_IRREG, salin(d.bio.irreg)); ketIrreg(); }
  if (d.bio.pl) ganti(BIO_PL, { ...salin(PL_BAWAAN.bio.pl), ...salin(d.bio.pl) });
  if (d.bio.promo) ganti(BIO_PROMO, { ...salin(PL_BAWAAN.bio.promo), ...salin(d.bio.promo) });
  BIO_CARA.splice(0, BIO_CARA.length, ...BIO_PL.terms.map(([j, r]) => [j, r.map(([a, b, c]) => `${a} ${b}${c ? ' (' + String(c).toLowerCase() + ')' : ''}`).join(' · ')]));
  isiCicil();
}
