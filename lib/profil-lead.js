// Profil singkat lead untuk daftar prospek: domisili · tempat/jenis kerja · usia (dari data lead di CRM)
export function profilLead(p = {}) {
  const u = String(p.usia ?? '').trim();
  const usia = !u ? '' : /^\d{1,2}(\s*[-–]\s*\d{1,2})?$/.test(u) ? `${u.replace(/\s*[-–]\s*/, '–')} th` : u;
  return [p.domisili, p.kerja, usia].map(x => String(x || '').trim()).filter(x => x && x !== '-' && x !== '—').join(' · ');
}
