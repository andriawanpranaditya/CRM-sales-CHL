// ===== Tampilan kreatif per campaign untuk dokumen Word / PDF (HTML) — dipakai Laporan Bulanan & Report Word =====
// Data dari analisaCampaign (lib/campaign-kreatif). Aman dipakai di browser (tanpa database).
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ang = n => Math.round(Number(n) || 0).toLocaleString('id-ID');
const rp = n => { const v = Number(n) || 0; return !v ? '—' : v >= 1e9 ? 'Rp' + (v / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : v >= 1e6 ? 'Rp' + (v / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : 'Rp' + Math.round(v / 1e3).toLocaleString('id-ID') + ' rb'; };
const pct = (a, b) => b ? (a / b * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '—';

export function htmlKreatifDoc(k, { judul = 'Kreatif iklan & analisa campaign', maks = 5 } = {}) {
  const daftar = (k?.campaign || []).filter(c => c.spend > 0 || c.lead > 0).slice(0, maks);
  if (!daftar.length) return '';
  return `<h3>${esc(judul)}</h3>
<p class="muted" style="font-size:8.5pt">Materi & angka iklan dari Meta Ads (view = tayang ≥ 3 detik, suka = reaksi, share = dibagikan). Lead, lead berkualitas & Booking dari CRM (lead bertanda campaign). Analisa dibandingkan dengan rata-rata semua campaign di periode yang sama.</p>
${daftar.map(c => `<table style="width:100%;margin:6px 0 12px;font-size:9pt;page-break-inside:avoid"><tr><th colspan="2" style="text-align:left">${esc(c.nama)} <span style="font-weight:normal">· <b>Tujuan: ${esc(c.peran?.judul || '-')}</b> (diukur dari ${esc(c.peran?.ukur || '-')}) · ${esc(c.platform || '-')}${c.riwayat ? ` · iklan tayang ${esc(c.tayangAwal)} s.d. ${esc(c.tayangAkhir)}, sudah berhenti (angka iklan sepanjang campaign)` : ''} · biaya ${rp(c.spend)} · ${c.lead} lead · ${c.l2} berkualitas · ${c.booking} Booking${c.cpl ? ' · ' + rp(c.cpl) + '/lead' : ''}${c.impresi ? ' · CTR ' + pct(c.klik, c.impresi) : ''}</span></th></tr>
<tr><td style="width:46%;vertical-align:top">${c.iklan.length ? c.iklan.map(a => `<table style="border:none;width:100%;margin-bottom:4px"><tr>
<td style="border:none;width:96px;vertical-align:top;padding:0 6px 0 0">${a.thumb ? `<img src="${a.thumb}" width="90" height="90" style="object-fit:cover;border-radius:6px" alt="materi iklan"/>` : '<div style="width:90px;height:90px;background:#EEE9DD;color:#8A8F86;font-size:7.5pt;text-align:center;padding-top:34px">' + (a.meta ? 'belum ada gambar' : 'Google Ads (tanpa gambar)') + '</div>'}</td>
<td style="border:none;vertical-align:top;padding:0;font-size:9pt"><b style="font-size:9.5pt">${esc(a.nama)}</b>${a.format ? ' <span class="muted">· ' + esc(a.format) + '</span>' : ''}<br/>
<span style="font-size:8.5pt">${a.views3 ? 'view ' + ang(a.views3) + ' · ' : ''}${a.thruplay ? 'ThruPlay ' + ang(a.thruplay) + ' · ' : ''}suka ${ang(a.reaksi)} · komentar ${ang(a.komentar)} · share ${ang(a.bagikan)} · simpan ${ang(a.simpan)}<br/>
jangkauan ${ang(a.reach)} · klik ${ang(a.klik)}${c.jenis === 'lead' ? ' · hasil Meta ' + ang(a.hasil) : ''} · biaya ${rp(a.spend)}</span>
${a.tautan ? `<br/><a href="${esc(a.tautan)}" style="font-size:8pt">lihat iklan</a>` : ''}</td></tr></table>`).join('') : '<span class="muted">Tanpa iklan berbayar tercatat (lead dari tautan / kode campaign).</span>'}</td>
<td style="vertical-align:top"><b>${['traffic', 'awareness', 'interaksi'].includes(c.jenis) ? 'Apakah campaign ini bekerja sesuai tujuannya' : 'Kenapa campaign ini menghasilkan (atau tidak) lead'}</b><ul style="margin:4px 0 0 16px;padding:0">${c.analisa.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${c.targeting ? `<p class="muted" style="font-size:8pt;margin:4px 0 0">Targeting: ${esc(c.targeting)}</p>` : ''}</td></tr></table>`).join('')}
${(k.salahTag || []).length ? `<p class="muted" style="font-size:8.5pt">Tidak dihitung: lead bertanda campaign milik project lain — ${k.salahTag.map(x => `${esc(x.campaign)} (${esc(x.milik)}) ${x.lead} lead: ${esc(x.kode.join(', '))}`).join(' · ')}. Perbaiki campaign di lead tersebut.</p>` : ''}`;
}
