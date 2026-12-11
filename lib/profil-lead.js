// Profil singkat lead untuk daftar prospek: domisili · tempat/jenis kerja · usia · sumber lead (dari data lead di CRM)
// p.sumberLead = nama kanal dari kanalLead() (Meta Ads, Google Ads, Walk in, Instagram organik, …)
export function profilLead(p = {}) {
  const u = String(p.usia ?? '').trim();
  const usia = !u ? '' : /^\d{1,2}(\s*[-–]\s*\d{1,2})?$/.test(u) ? `${u.replace(/\s*[-–]\s*/, '–')} th` : u;
  return [p.domisili, p.kerja, usia, p.sumberLead ? 'via ' + p.sumberLead : ''].map(x => String(x || '').trim()).filter(x => x && x !== '-' && x !== '—').join(' · ');
}
