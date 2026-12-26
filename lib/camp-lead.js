// Campaign lead digital: berbelanja di periode ini, bukan offline (banner/billboard/event) dan bukan funnel atas (traffic/awareness/engagement/video views)
export function campLeadDigital(data, spendMap) {
  const info = k => (data?.campaigns || []).find(c => c.nama === k) || {};
  const bc = Object.fromEntries((data?.byCampaign || []).map(r => [r.kunci, r]));
  return Object.entries(spendMap || {}).filter(([k, v]) => v > 0 && k !== '(tanpa data)').filter(([k]) => {
    const c = info(k);
    if (/offline|event|banner|kanvas/i.test(c.platform || '')) return false;
    return !['awareness', 'engagement', 'traffic'].includes(c.tujuan) && !/visit|traffic|awareness|views|reach|engagement/i.test(k);
  }).map(([k, v]) => ({ k, sp: v, l0: bc[k]?.l0 || 0, l2: bc[k]?.l2 || 0, l3: bc[k]?.l3 || 0 })).sort((a, b) => b.sp - a.sp);
}
