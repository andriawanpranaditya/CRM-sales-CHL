// Aplikasi Bio District: /bio (tanpa login) — produk, siteplan, simulasi cara bayar Instant Approval, promo hadiah, ajukan booking via WA sales
// Isi halaman = public/bio/app.html (dibangun dari prototipe); di sini hanya ditambah pratinjau link (WhatsApp / media sosial).
export const dynamic = 'force-dynamic';

let simpan = null; // { v, html } — dibaca sekali per versi aplikasi
const aman = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function GET(req) {
  const h = req.headers, asal = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`, q = new URL(req.url).search;
  const versi = process.env.NEXT_PUBLIC_APP_VER || 'dev';
  try {
    if (!simpan || simpan.v !== versi) {
      const r = await fetch(asal + '/bio/app.html', { cache: 'no-store' });
      if (!r.ok) throw new Error('app.html ' + r.status);
      simpan = { v: versi, html: await r.text() };
    }
    const judul = 'Bio District Serpong · Private Resort Living', ket = 'Lihat tipe rumah, pilih unit di siteplan, simulasikan cara bayar (KPR, bertahap s.d. 60x tanpa DP), dan dapatkan hadiah langsung.';
    const og = `<meta property="og:type" content="website"><meta property="og:site_name" content="Bio District Serpong"><meta property="og:url" content="${aman(asal + '/bio')}">
<meta property="og:title" content="${aman(judul)}"><meta property="og:description" content="${aman(ket)}">
<meta property="og:image" content="${aman(asal + '/flashsale/assets/fac-c.jpg')}"><meta property="og:image:width" content="1280"><meta property="og:image:height" content="712">
<meta name="twitter:card" content="summary_large_image">`;
    return new Response(simpan.html.replace('<!--OG-->', og), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('bio page', e);
    return Response.redirect(asal + '/bio/app.html' + q, 302);
  }
}
