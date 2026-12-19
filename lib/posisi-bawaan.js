// Titik bawaan unit di peta siteplan Master Stock (persen dari lebar/tinggi gambar public/siteplan-*.jpg).
// Milik CRM sendiri — tidak membaca aplikasi lain. Dipakai bila unit belum punya titik yang ditempel manual
// (tabel unit_positions); titik manual selalu menang. Bio District: 63 unit, sudah dicocokkan dengan 44 titik manual (selisih < 1%).
import { POSISI_BAWAAN as POSISI_KHUSUS } from '@/lib/jenis-unit';

export const POSISI_PETA = {
  'BIO DISTRICT': {
    "Bio Ave 1 no.02": [38.18, 69.6],
    "Bio Ave 1 no.03": [41.95, 74.4],
    "Bio Ave 1 no.05": [39.81, 72.27],
    "Bio Ave 1 no.06": [43.58, 77.33],
    "Bio Ave 1 no.07": [42.77, 62.84],
    "Bio Ave 1 no.08": [45.09, 65.51],
    "Bio Ave 2 no.02": [47.61, 62.49],
    "Bio Ave 2 no.03": [45.66, 60.27],
    "Bio Ave 2 no.05": [44.47, 51.29],
    "Bio Ave 2 no.06": [47.04, 51.73],
    "Bio Ave 2 no.07": [49.06, 51.82],
    "Bio Ave 2 no.08": [50.94, 52.0],
    "Bio Ave 2 no.09": [53.02, 52.18],
    "Bio Ave 3 no.02": [54.09, 46.84],
    "Bio Ave 3 no.03": [51.26, 46.67],
    "Bio Ave 3 no.05": [49.25, 46.49],
    "Bio Ave 3 no.06": [47.36, 46.31],
    "Bio Ave 3 no.07": [45.41, 46.13],
    "Bio Ave 3 no.08": [43.21, 45.96],
    "Bio Ave 3 no.09": [34.28, 35.82],
    "Bio Ave 3 no.10": [36.29, 36.0],
    "Bio Ave 3 no.11": [38.24, 36.18],
    "Bio Ave 3 no.12": [40.19, 36.27],
    "Bio Ave 3 no.15": [42.26, 36.89],
    "Bio Ave 3 no.16": [44.53, 37.16],
    "Bio Ave 3 no.17": [46.86, 37.51],
    "Bio Ave 3 no.18": [49.18, 37.78],
    "Bio Ave 3 no.19": [51.45, 38.04],
    "Bio Ave 3 no.20": [53.77, 38.22],
    "Bio Ave 5 no.02": [53.65, 32.62],
    "Bio Ave 5 no.03": [51.13, 32.36],
    "Bio Ave 5 no.05": [48.93, 32.09],
    "Bio Ave 5 no.06": [46.67, 31.82],
    "Bio Ave 5 no.07": [44.47, 31.56],
    "Bio Ave 5 no.08": [42.14, 31.29],
    "Bio Ave 5 no.09": [39.81, 31.02],
    "Bio Ave 5 no.10": [37.55, 30.76],
    "Bio Ave 5 no.11": [35.09, 30.49],
    "Bio Ave 5 no.12": [53.14, 24.18],
    "Bio Ave 5 no.15": [55.47, 24.0],
    "Bio Ave 5 no.16": [57.86, 24.09],
    "Bio Ave 6 no.02": [58.3, 16.89],
    "Bio Ave 6 no.03": [57.74, 14.04],
    "Bio Ave 6 no.05": [57.42, 11.29],
    "Bio Ave 6 no.06": [57.11, 8.62],
    "Bio Ave 6 no.07": [56.79, 5.6],
    "Bio Ave 7 no.02": [68.99, 10.67],
    "Bio Ave 7 no.03": [68.99, 13.96],
    "Bio Blv no.02": [50.31, 70.84],
    "Bio Blv no.03": [52.64, 68.71],
    "Bio Blv no.05": [54.72, 67.29],
    "Bio Blv no.06": [57.04, 65.78],
    "Bio Blv no.07": [59.12, 59.56],
    "Bio Blv no.08": [59.12, 56.27],
    "Bio Blv no.09": [61.01, 50.4],
    "Bio Blv no.10": [60.69, 47.02],
    "Bio Blv no.11": [60.57, 44.27],
    "Bio Blv no.12": [60.38, 41.33],
    "Bio Blv no.15": [60.19, 38.84],
    "Bio Blv no.16": [60.19, 36.18],
    "Bio Blv no.17": [60.19, 32.27],
    "Bio Blv no.18": [62.39, 6.22],
    "Bio Blv no.19": [64.59, 6.49]
  },
};

// Gabungkan titik manual + titik bawaan → daftar { project, unit, x, y, bawaan? }
export function gabungPosisi(rows) {
  const ada = new Set(rows.map(r => r.project + '|' + r.unit));
  const tambah = [];
  // Urutan: titik manual > titik bawaan Kavling/Show Unit (lib/jenis-unit) > titik bawaan peta
  for (const sumber of [POSISI_KHUSUS, POSISI_PETA]) for (const [project, peta] of Object.entries(sumber)) {
    for (const [unit, [x, y]] of Object.entries(peta)) {
      const k = project + '|' + unit; if (ada.has(k)) continue;
      ada.add(k); tambah.push({ project, unit, x, y, bawaan: true });
    }
  }
  return [...rows, ...tambah];
}
