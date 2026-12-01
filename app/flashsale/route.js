// Link lama Flash Sale (/flashsale?ref=…&ag=…) → Aplikasi Bio District (/bio), kode sales/agent ikut terbawa
export const dynamic = 'force-dynamic';

export async function GET(req) {
  const h = req.headers, asal = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`, q = new URL(req.url).search;
  return Response.redirect(asal + '/bio' + q, 301);
}
