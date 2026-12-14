import type {Snapshot} from './analytics'
import { priceBand } from './prices.ts'

export type Trade = [
  string,
  string,
  number | null,
  number | null,
  string[],
  string?,
  Snapshot?,
]
export type Quote = [
  string,
  string,
  number,
  string,
  number,
  number | null,
  string | null,
  number,
]
export const categories = {
  Mods: 'mod',
  Arcanes: 'arcane_enhancement',
  Relics: 'relic',
  Sets: 'set',
  Parts: 'component',
  Blueprints: 'blueprint',
  Weapons: 'weapon',
  Scenes: 'scene',
  Fish: 'fish',
  Skins: 'skin',
  Prime: 'prime',
}

export function mergeTrades(worker: Trade[], items: any[]): Trade[] {
  const bySlug = new Map(worker.map((row) => [row[1], row]))
  for (const [name, slug, rank, tags, id] of items) {
    bySlug.set(slug, [
      name,
      slug,
      rank,
      bySlug.get(slug)?.[3] || null,
      tags || [],
      id,
    ])
  }
  return [...bySlug.values()]
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}|['’]/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export function marketMatches(rows: Trade[], query: string) {
  const key = normalize(query)
  if (!key) return []
  const words = key.split(' ')
  const matches = []
  for (const row of rows) {
    const name = normalize(row[0])
    const exact =
      row[0].toLowerCase() === query.trim().toLowerCase() ||
      row[1] === query.trim().toLowerCase()
    if (exact || words.every((w) => name.includes(w)))
      matches.push({
        row,
        score: exact ? 0 : name === key ? 1 : name.startsWith(key) ? 2 : 3,
      })
  }
  return matches
    .sort(
      (a, b) =>
        a.score - b.score ||
        a.row[0].length - b.row[0].length ||
        a.row[0].localeCompare(b.row[0]),
    )
    .map((m) => m.row)
}

export function sampleGroups(orders: Quote[]) {
  const groups = new Map<string, Quote[]>()
  for (const o of orders) {
    const label = [
      o[3] === 'sell' ? 'Seller' : 'Buyer',
      o[5] != null ? 'Rank ' + o[5] : '',
      o[6],
      o[7] > 1 ? 'Bundle of ' + o[7] : '',
    ]
      .filter(Boolean)
      .join(' · ')
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label).push(o)
  }
  return [...groups]
    .map(([label, group]) => {
      const latest = group.reduce((a, b) => (a[2] > b[2] ? a : b))
      const band = priceBand(group.map((o) => o[4]))
      return { label, time: latest[2], value: band?.center ?? latest[4], band }
    })
    .sort((a, b) => b.time - a.time)
}
