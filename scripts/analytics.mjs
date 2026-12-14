// Keep only the quote fields Atlas displays. No seller or account details.
const day = 86400000
const price = (value) =>
  Number.isSafeInteger(value) && value > 0 ? value : null
export function refreshAnalytics(
  items,
  previous,
  market,
  mods,
  now = Date.now(),
) {
  const output = {}
  const current = (time) =>
    Number.isFinite(time) && time <= now && time > now - day
  const bySlug = new Map(items.map((row) => [row[1], row]))
  for (const [slug, value] of Object.entries(previous || {})) {
    if (!bySlug.has(slug)) continue
    if (current(value?.time)) output[slug] = { ...value }
  }
  if (Array.isArray(market))
    for (const row of market) {
      const slug = row?.url_name
      if (!bySlug.has(slug)) continue
      const time = Date.parse(row.priceUpdate)
      if (!current(time) || time < output[slug]?.time || !row.market) continue
      const bid = price(row.market.buy)
      const ask = price(row.market.sell)
      if (!ask && !bid) {
        if (row.market.buy === 0 && row.market.sell === 0) delete output[slug]
        continue
      }
      if (output[slug]?.ranks) continue
      output[slug] = { time, bid, ask }
    }
  if (Array.isArray(mods))
    for (const row of mods) {
      const slug = row?.url_name
      const item = bySlug.get(slug)
      const flip = row?.flip
      const time = Date.parse(flip?.updatedAt)
      if (
        !item ||
        !current(time) ||
        (output[slug]?.ranks && time < output[slug].time) ||
        !Array.isArray(flip?.ranks)
      )
        continue
      const ranks = []
      for (const r of flip.ranks) {
        if (!Number.isInteger(r?.rank) || r.rank < 0 || r.rank > item[2])
          continue
        const bid = r.buyCount > 0 ? price(r.bid) : null
        const ask = r.sellCount > 0 ? price(r.ask) : null
        if (bid || ask) ranks.push({ rank: r.rank, bid, ask })
      }
      if (
        !ranks.length &&
        flip.ranks.length &&
        flip.ranks.every((r) => r?.bid === 0 && r.ask === 0) &&
        time >= output[slug]?.time
      )
        delete output[slug]
      if (ranks.length)
        output[slug] = { time, ranks: ranks.sort((a, b) => a.rank - b.rank) }
    }
  return output
}
