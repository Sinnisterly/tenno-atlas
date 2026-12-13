export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const i = Math.floor(sorted.length / 2)
  return sorted.length ? (sorted[i] + sorted[sorted.length - 1 - i]) / 2 : null
}
export function priceBand(values: number[]) {
  const valid = values.filter((p) => Number.isFinite(p) && p > 0)
  if (valid.length < 5) return null
  const center = median(valid)
  const cutoff = Math.max(
    2,
    center * 0.15,
    4.45 * median(valid.map((p) => Math.abs(p - center))),
  )
  const kept = valid.filter((p) => Math.abs(p - center) <= cutoff)
  return {
    center: median(kept),
    low: Math.min(...kept),
    high: Math.max(...kept),
    count: valid.length,
    excluded: valid.length - kept.length,
  }
}
export function quotes(rows: any[], side: string, rank: string | null) {
  const ordered = rows
    .filter(
      (r) =>
        Number.isFinite(r.platinum) &&
        r.platinum > 0 &&
        (!rank || r.rank === Number(rank)),
    )
    .sort((a, b) => (side === 'buy' ? -1 : 1) * (a.platinum - b.platinum))
  const groups = new Set(
    ordered.map((o) => [o.rank ?? '', o.perTrade || 1].join(':')),
  )
  const band =
    groups.size === 1 ? priceBand(ordered.map((o) => o.platinum)) : null
  const orders = ordered
    .filter((o) => !band || (o.platinum >= band.low && o.platinum <= band.high))
    .slice(0, 3)
  return { orders, band }
}
