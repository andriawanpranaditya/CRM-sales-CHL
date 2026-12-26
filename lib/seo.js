// ===== SEO website (Search Console + GA4) — tabel tambahan & aturan bersama =====
// Tabel dibuat otomatis saat pertama dipakai (tidak perlu menjalankan /api/setup).
let siap = false;
export async function siapkanSeo(sql) {
  if (siap) return;
  // Total harian seluruh situs (termasuk kata kunci yang disembunyikan Google demi privasi)
  await sql`CREATE TABLE IF NOT EXISTS mi_gsc_total (tgl date PRIMARY KEY, clicks integer DEFAULT 0, impressions integer DEFAULT 0, position numeric DEFAULT 0)`;
  // Per halaman per hari
  await sql`CREATE TABLE IF NOT EXISTS mi_gsc_page (tgl date NOT NULL, page text NOT NULL, clicks integer DEFAULT 0, impressions integer DEFAULT 0, position numeric DEFAULT 0,
    PRIMARY KEY (tgl, page))`;
  // Halaman pertama yang dibuka pengunjung dari pencarian organik (GA4)
  await sql`CREATE TABLE IF NOT EXISTS mi_ga4_landing (tgl date NOT NULL, page text NOT NULL, sessions integer DEFAULT 0, key_events integer DEFAULT 0,
    PRIMARY KEY (tgl, page))`;
  siap = true;
}

// Kata kunci brand: orang yang sudah tahu Bio District. Selebihnya = non-brand (ukuran SEO sebenarnya).
export const BRAND_RE = /bio\s*-?\s*dis|biodis|\bb\s+district\b/i;
export const isBrand = q => BRAND_RE.test(String(q || ''));

// https://biodistrictofficial.com/2026/10/29/rumah-corner/?x=1 → /2026/10/29/rumah-corner/
export function jalur(u) {
  let p = String(u || '');
  try { if (/^https?:\/\//i.test(p)) p = new URL(p).pathname; } catch {}
  p = p.split('?')[0].split('#')[0] || '/';
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/') && !/\.[a-z0-9]{2,5}$/i.test(p)) p += '/';
  return p;
}

// ===== Halaman SEO baru (tayang 26 Des 2026) — dipantau khusus di Report Marketing, Presentasi Project & Rakor =====
export const TGL_HALAMAN_BARU = '2026-12-26';
export const HALAMAN_SEO_BARU = [
  { label: 'Rumah Type A', path: '/rumah-type-a-bio-district-serpong/' },
  { label: 'Rumah Type B', path: '/rumah-type-b-bio-district-serpong/' },
  { label: 'Rumah Type C', path: '/rumah-type-c-bio-district-serpong/' },
  { label: 'Lokasi & Akses', path: '/lokasi-bio-district-serpong/' },
  { label: 'Bio Premier Corner', path: '/bio-premier-corner-serpong/' },
];
const n0 = v => Number(v) || 0;
// Klik, tayangan & posisi Google (Search Console) + sesi organik & klik WA (GA4) per halaman baru, plus 7 hari terakhir periode
export async function halamanSeoBaru(sql, dari, sampai) {
  if (!sampai || String(sampai).slice(0, 10) < TGL_HALAMAN_BARU) return null;
  await siapkanSeo(sql);
  const pola = HALAMAN_SEO_BARU.map(h => '%' + h.path + '%');
  const [gsc, gsc7, ga] = await Promise.all([
    sql`SELECT page, sum(clicks)::int AS klik, sum(impressions)::int AS tayang, sum(position * impressions)::numeric AS posx
      FROM mi_gsc_page WHERE tgl >= ${dari}::date AND tgl <= ${sampai}::date AND page LIKE ANY(${pola}::text[]) GROUP BY page`.catch(() => []),
    sql`SELECT page, sum(clicks)::int AS klik, sum(impressions)::int AS tayang
      FROM mi_gsc_page WHERE tgl > ${sampai}::date - 7 AND tgl <= ${sampai}::date AND page LIKE ANY(${pola}::text[]) GROUP BY page`.catch(() => []),
    sql`SELECT page, sum(sessions)::int AS sesi, sum(key_events)::int AS kev
      FROM mi_ga4_landing WHERE tgl >= ${dari}::date AND tgl <= ${sampai}::date AND page LIKE ANY(${pola}::text[]) GROUP BY page`.catch(() => []),
  ]);
  const cocok = (rows, path) => rows.filter(r => jalur(r.page) === path);
  return HALAMAN_SEO_BARU.map(h => {
    const g = cocok(gsc, h.path), g7 = cocok(gsc7, h.path), a = cocok(ga, h.path);
    const tayang = g.reduce((t, r) => t + n0(r.tayang), 0), posx = g.reduce((t, r) => t + n0(r.posx), 0);
    return { label: h.label, path: h.path, url: 'https://biodistrictofficial.com' + h.path,
      tayang, klik: g.reduce((t, r) => t + n0(r.klik), 0), posisi: tayang ? posx / tayang : null,
      tayang7: g7.reduce((t, r) => t + n0(r.tayang), 0), klik7: g7.reduce((t, r) => t + n0(r.klik), 0),
      sesi: a.reduce((t, r) => t + n0(r.sesi), 0), kev: a.reduce((t, r) => t + n0(r.kev), 0) };
  });
}
export function ringkasHalamanBaru(H) {
  if (!H?.length) return null;
  const s = k => H.reduce((t, x) => t + (x[k] || 0), 0);
  return { tayang: s('tayang'), klik: s('klik'), sesi: s('sesi'), kev: s('kev'), tampil: H.filter(x => x.tayang > 0).length, n: H.length };
}
