import { escape as e, platinum } from './shared.ts'
import type { Trade } from './market'

type Pair = { bid: number | null; ask: number | null; rank?: number }
export type Snapshot = { time: number; ranks?: Pair[] } & Partial<Pair>
export function currentSnapshot(data: Snapshot, now = Date.now()) {
  return data?.time <= now && data.time > now - 86400000 ? data : undefined
}
const crossed = (row: Pair) => row.ask && row.bid && row.bid > row.ask
function variant(item: Trade, row: Pair) {
  if (row.rank != null) return 'Rank ' + row.rank
  if (item[2]) return 'Rank unknown'
  if (item[4]?.includes('relic')) return 'Refinement unknown'
  if (item[4]?.includes('ayatan_sculpture')) return 'Stars unknown'
  return ''
}
function pairs(data: Snapshot): Pair[] {
  return data.ranks || [{ bid: data.bid, ask: data.ask }]
}
export function summary(item: Trade) {
  const data = currentSnapshot(item[6])
  if (!data) return ''
  const rows = pairs(data).filter((x) => !crossed(x))
  const row = rows.find((x) => x.ask) || rows.find((x) => x.bid)
  if (!row) return ''
  const label = variant(item, row)
  return (
    platinum(row.ask || row.bid) +
    '<small>' +
    (row.ask ? 'Ask' : 'Bid') +
    (label ? ' · ' + label : '') +
    '</small>'
  )
}
export function analyticsPanel(item: Trade) {
  const data = currentSnapshot(item[6])
  if (!data) return ''
  const rows = pairs(data)
  const label = variant(item, rows[0])
  const warning = rows.some(crossed)
  const value = (n: number) => (n ? platinum(n) : 'None')
  return (
    '<section class="panel quote-panel analytics"><h3>Market snapshot</h3><p><a class="gold" href="https://warframe-app.digitalshopuy.com/">Warframe Market Analytics ↗</a><small>' +
    e(
      new Date(data.time).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    ) +
    ' local time</small></p>' +
    '<table><thead><tr><th>' +
    (data.ranks ? 'Rank' : 'Item') +
    '</th><th>Buyer bid</th><th>Seller ask</th></tr></thead><tbody>' +
    rows
      .map(
        (row) =>
          '<tr><th scope="row">' +
          (row.rank == null ? label || 'Listing' : e(row.rank)) +
          '</th>' +
          (crossed(row)
            ? '<td colspan="2">Conflicting prices</td>'
            : '<td>' +
              value(row.bid) +
              '</td><td>' +
              value(row.ask) +
              '</td>') +
          '</tr>',
      )
      .join('') +
    '</tbody></table><p>' +
    (warning ? 'A bid exceeded the asking price. We hid that pair. ' : '') +
    'Check the listing and quantity before trading.</p></section>'
  )
}
