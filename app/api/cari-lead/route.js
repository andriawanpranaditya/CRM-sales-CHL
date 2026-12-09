import { db } from '@/lib/db';
import { requireUser, lihatBaris } from '@/lib/auth';
import { cariLead } from '@/lib/cari-nama';

export const dynamic = 'force-dynamic';

// GET /api/cari-lead?q=...  — cari lead berdasarkan nama (dengan saran nama mirip), kode lead, atau nomor WA.
// Cakupan data sama dengan menu Database Lead tiap akun:
//   sales / agent → lead miliknya · marcom → lead yang diinput tim Marcom · manager → semua
//   CEO / admin / collection → semua lead di project yang diizinkan (hanya info ringkas, tanpa ubah data)
// Nomor WA disamarkan kecuali untuk pemilik lead, manager, dan Marcom.
export async function GET(req) {
  const { user, err } = await requireUser(); if (err) return err;
  const q = String(new URL(req.url).searchParams.get('q') || '').trim().slice(0, 60);
  if (q.length < 2) return Response.json({ hasil: [] });
  const sql = db();
  let rows;
  if (user.role === 'sales') rows = await sql`SELECT id, lead_code, nama, wa, project, sales, status, sumber, tgl, created_by FROM leads WHERE sales = ${user.name}`;
  else if (user.role === 'markom') rows = await sql`SELECT l.id, l.lead_code, l.nama, l.wa, l.project, l.sales, l.status, l.sumber, l.tgl, l.created_by FROM leads l JOIN users u ON u.username = l.created_by AND u.role = 'markom'`;
  else rows = await sql`SELECT id, lead_code, nama, wa, project, sales, status, sumber, tgl, created_by FROM leads`;
  if (user.projects) rows = rows.filter(r => lihatBaris(user, r));
  const lihatWA = r => user.role === 'manager' || user.role === 'markom' || r.sales === user.name;
  const samar = w => { const d = String(w || '').replace(/\D/g, ''); return d.length > 6 ? d.slice(0, 4) + '•••' + d.slice(-3) : d ? '•••' : ''; };
  const hasil = cariLead(rows.map(r => ({ ...r, tgl: r.tgl ? String(r.tgl instanceof Date ? r.tgl.toISOString() : r.tgl).slice(0, 10) : '' })), q)
    .map(r => ({ id: r.id, lead_code: r.lead_code, nama: r.nama, wa: lihatWA(r) ? r.wa : samar(r.wa), project: r.project, sales: r.sales,
      status: r.status, sumber: r.sumber, tgl: r.tgl, skor: r.skor, jenis: r.jenis }));
  return Response.json({ hasil, total: rows.length });
}
