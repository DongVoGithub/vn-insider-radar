export function computeDynamicLeaderboard(allTrades, filters) {
  const { search, tradeType, entityType, timeframe } = filters;
  const now = new Date();
  let cutoffDate = null;

  if (timeframe === '3M') {
    cutoffDate = new Date(now.getTime() - 90 * 86400000);
  } else if (timeframe === '6M') {
    cutoffDate = new Date(now.getTime() - 180 * 86400000);
  } else if (timeframe === '1Y') {
    cutoffDate = new Date(now.getTime() - 365 * 86400000);
  }

  const cutoffStr = cutoffDate ? cutoffDate.toISOString().slice(0, 10) : null;
  const query = search.trim().toLowerCase();

  const filtered = allTrades.filter((t) => {
    if (tradeType !== 'ALL' && t.trade_type !== tradeType) return false;
    if (entityType !== 'ALL' && t.entity_type !== entityType) return false;
    if (cutoffStr && t.end_date < cutoffStr) return false;
    if (
      query &&
      !t.investor_name.toLowerCase().includes(query) &&
      !t.ticker.toLowerCase().includes(query) &&
      !t.role.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  const grouped = {};
  for (const t of filtered) {
    if (!grouped[t.investor_key]) grouped[t.investor_key] = [];
    grouped[t.investor_key].push(t);
  }

  const rows = Object.entries(grouped).map(([key, list]) => {
    const n = list.length;
    const totalVol = list.reduce((s, x) => s + x.executed_volume, 0);
    const totalValBn = list.reduce((s, x) => s + x.value_billion, 0);
    const wins = list.filter((x) => x.is_win).length;
    const winRate = Number(((wins / n) * 100).toFixed(1));
    const avg30 = Number((list.reduce((s, x) => s + x.roi_30, 0) / n).toFixed(2));
    const avg60 = Number((list.reduce((s, x) => s + x.roi_60, 0) / n).toFixed(2));

    const blended = 0.4 * avg30 + 0.6 * avg60;
    const roiNorm = Math.max(0, Math.min(100, ((blended + 25) / 60) * 100));
    const valScore =
      totalValBn > 0
        ? Math.max(0, Math.min(100, (Math.log10(Math.max(totalValBn, 0.5) + 1) / Math.log10(501)) * 100))
        : 0;
    const confidence = n >= 2 || totalValBn >= 10 ? 1.0 : 0.85;
    const timingScore = Number(
      Math.max(0, Math.min(100, (0.4 * winRate + 0.4 * roiNorm + 0.2 * valScore) * confidence)).toFixed(1)
    );

    const sample = list[0];
    return {
      investor_key: key,
      investor_name: sample.investor_name,
      ticker: sample.ticker,
      role: sample.role,
      entity_type: sample.entity_type,
      total_trades: n,
      total_volume: totalVol,
      total_value_billion: Number(totalValBn.toFixed(2)),
      win_rate: winRate,
      avg_roi_30: avg30,
      avg_roi_60: avg60,
      timing_score: timingScore,
    };
  });

  rows.sort((a, b) => b.timing_score - a.timing_score || b.total_value_billion - a.total_value_billion);
  return rows.map((r, i) => ({ ...r, rank: i + 1 }));
}
