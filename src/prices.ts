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
  const key = (o) => [o.rank ?? '', o.subtype ?? '', o.perTrade || 1].join(':')
  const groups = new Map<string, number[]>()
  for (const o of ordered) {
    const id = key(o)
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(o.platinum)
  }
  const bands = new Map(
    [...groups].map(([id, values]) => [id, priceBand(values)]),
  )
  const band = groups.size === 1 ? bands.values().next().value : null
  const orders = ordered
    .filter((o) => {
      const range = bands.get(key(o))
      return !range || (o.platinum >= range.low && o.platinum <= range.high)
    })
    .map(({ platinum, perTrade, rank, subtype, quantity, user }) => ({
      platinum,
      perTrade,
      rank,
      subtype,
      quantity,
      user: user && { ingameName: user.ingameName, status: user.status },
    }))
  return { orders, band, excluded: ordered.length - orders.length }
}
