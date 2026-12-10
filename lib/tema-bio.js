// ===== Gaya slide "Bio Premier" (mengikuti brosur BIO Premier Corner) — dipakai Presentasi Rakor =====
// Cokelat gelap hangat, foto render penuh, judul serif ramping tinggi (Oranienbaum, pengganti New Icon Serif di brosur)
// dan Montserrat berspasi lebar. Hanya menimpa tampilan (CSS di bawah kelas .rk.tema-bio): isi & data slide tidak berubah.
// Font disimpan sendiri di /rakor/fonts (SIL Open Font License), foto di /rakor/img/bio (render dari brosur Bio Premier Corner).
export const KELAS_TEMA_BIO = 'tema-bio';

// Foto latar slide gelap (cover, pembatas bab, penutup) diganti foto brosur — per id slide
export const FOTO_TEMA_BIO = {
  cover: { '/rakor/img/bio-bbq.jpg': '/rakor/img/bio/aerial.jpg' },
  reflect: { '/rakor/img/bio-gerbang.jpg': '/rakor/img/bio/teras.jpg' },
  accelerate: { '/rakor/img/bio-bbq.jpg': '/rakor/img/bio/sudut.jpg' },
  penutup: { '/rakor/img/bio-gerbang.jpg': '/rakor/img/bio/siluet.jpg' },
};
export function htmlTemaBio(id, html) {
  const peta = FOTO_TEMA_BIO[id]; if (!peta) return html;
  return Object.entries(peta).reduce((h, [a, b]) => h.split(a).join(b), html);
}

const T = '.rk.tema-bio';
// Warna inline lama (hijau tua/krem) dipetakan ke palet cokelat-emas supaya tetap terbaca di latar gelap
const warnaInline = [
  ['#86661C', '#D9C3A0'], ['#6B776F', '#B5A898'], ['#0E2620', '#F4EFE8'], ['#D4B062', '#D9C3A0'], ['#C3D3CB', '#D8CCBC'],
  ['#2F7A55', '#A9D1AE'], ['#A9472F', '#EE9F84'], ['#8FA59A', '#A89A88'], ['#F6F2E8', '#F4EFE8'], ['#FAF7F0', '#F4EFE8'],
].map(([a, b]) => `${T} [style*="color:${a}"]:not([style*="background"]),${T} [style*="color: ${a}"]:not([style*="background"]){color:${b}!important}`).join('\n');
const latarInline = [
  ['#F1EBDD', 'rgba(217,195,160,0.10)'], ['#0E2620', '#241F1A'], ['#E8D9AE', '#D9C3A0'], ['#F3EBD5', 'rgba(217,195,160,0.14)'],
].map(([a, b]) => `${T} [style*="background:${a}"],${T} [style*="background: ${a}"]{background:${b}!important}`).join('\n');

export const CSS_TEMA_BIO = `
@font-face{font-family:'Oranienbaum';src:url(/rakor/fonts/oranienbaum.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'Montserrat';src:url(/rakor/fonts/montserrat-300.woff2) format('woff2');font-weight:300;font-display:swap}
@font-face{font-family:'Montserrat';src:url(/rakor/fonts/montserrat-400.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'Montserrat';src:url(/rakor/fonts/montserrat-500.woff2) format('woff2');font-weight:500;font-display:swap}
@font-face{font-family:'Montserrat';src:url(/rakor/fonts/montserrat-600.woff2) format('woff2');font-weight:600 900;font-display:swap}
${T}{
  --ink:#F4EFE8; --forest:#3A332B; --paper:#2E2924; --cream:#352E27; --card:transparent; --line:#5E5244;
  --gold:#D9C3A0; --gold-dk:#D9C3A0; --text:#E6DCCF; --text-dk:#E6DCCF; --muted:#B5A898; --red:#EE9F84; --green:#A9D1AE;
  --serif:'Oranienbaum', Georgia, serif; --sans:'Montserrat', Arial, sans-serif;
}
${T} section{background:var(--paper);color:var(--text);font-family:var(--sans)}
${T} section.rk-cream{background:var(--cream)}
${T} section.rk-dark{background:#241F1A;color:var(--text)}
/* Judul: serif ramping, huruf kapital seperti brosur */
${T} h1,${T} h2,${T} .rk-big-word{font-family:var(--serif)!important;font-weight:400!important;text-transform:uppercase;letter-spacing:0.01em;color:#F4EFE8!important}
${T} h1{line-height:0.92}
${T} h2{font-size:58px;line-height:1.02;margin-bottom:36px}
${T} .rk-big-word{font-size:240px;line-height:0.85}
${T} .rk-big-word.rk-gold{color:var(--gold)!important}
${T} h3{font-family:var(--sans);font-weight:600;color:#F4EFE8}
${T} .rk-eyebrow{font-weight:400;letter-spacing:0.18em;color:var(--gold)!important;font-size:22px}
${T} .rk-divnum,${T} .rk-card .rk-divnum{font-family:var(--serif);font-style:normal;font-weight:400;color:var(--gold);font-size:56px}
${T} [style*="Cormorant"]{font-family:var(--serif)!important;font-style:normal!important;font-weight:400!important;text-transform:uppercase;letter-spacing:0.02em}
${T} p,${T} li{color:inherit}
${T} .rk-lead{color:var(--text);font-weight:300}
/* Kartu: tanpa kotak putih membulat — garis tipis emas seperti brosur */
${T} .rk-card,${T} section.rk-dark .rk-card{background:rgba(255,255,255,0.035);border:1px solid var(--line);border-radius:0}
${T} .rk-card.rk-gold{border-top:2px solid var(--gold)}
${T} .rk-card.rk-red{border-top:2px solid var(--red)}
${T} .rk-card.rk-green{border-top:2px solid var(--green)}
${T} .rk-num,${T} .rk-card .rk-num,${T} section.rk-dark .rk-num{font-family:var(--serif);font-weight:400;color:#F4EFE8}
${T} .rk-lbl,${T} .rk-card .rk-lbl,${T} section.rk-dark .rk-lbl{color:var(--muted)}
${T} .rk-up{color:var(--green)}
${T} .rk-down{color:var(--red)}
${T} .rk-tag{background:transparent;border:1px solid var(--gold);color:var(--gold);border-radius:0;font-weight:500;letter-spacing:0.06em}
${T} .rk-insight{background:transparent;border:1px solid var(--gold);border-radius:0;color:#F4EFE8}
${T} .rk-insight b{color:var(--gold)}
/* Tabel */
${T} table.rk-data th{color:var(--muted);font-weight:500;letter-spacing:0.12em;border-bottom:1px solid var(--gold)}
${T} table.rk-data td{color:var(--text);border-bottom:1px solid #4A4036}
${T} table.rk-data td.rk-b{color:#FFFFFF}
${T} table.rk-data tr.rk-hl td{background:rgba(217,195,160,0.14)}
${T} .rk-foot{color:#9C8F7E}
${T} section.rk-dark .rk-foot{color:#9C8F7E}
/* Slide gelap (cover, pembatas bab, penutup): foto penuh seperti brosur, digelapkan agar tulisan terbaca */
${T} section.rk-dark > img[style*="object-fit:cover"]{left:0!important;top:0!important;width:1920px!important;height:1080px!important;opacity:1!important;filter:brightness(0.48) saturate(0.95)}
${T} section.rk-dark:has(.rk-big-word){justify-content:flex-end!important;padding-bottom:120px}
${T} section.rk-dark > div[style*="linear-gradient"]{background:rgba(28,22,16,0.35)!important}
/* Grafik SVG */
${T} svg text[fill="#0E2620"]{fill:#F4EFE8}
${T} svg text[fill="#6B776F"]{fill:#B5A898}
${T} svg [stroke="#B9B09A"]{stroke:#6E6152}
${T} svg rect[fill="#2F7A55"]{fill:#A9D1AE}
${T} svg rect[fill="#C9A24A"]{fill:#D9C3A0}
${warnaInline}
${latarInline}
`;
