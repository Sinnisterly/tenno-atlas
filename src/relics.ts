export const levels = ['Intact', 'Exceptional', 'Flawless', 'Radiant']
export type Relic = {
  name: string
  vaulted?: boolean
  chances: number[]
  fixed?: boolean
}
export type Rewards = Record<string, Relic[]>

export function rewardIndex(
  records: Iterable<{
    category: string
    name: string
    rewards: [string, number][]
    vaulted?: boolean
  }>,
): Rewards {
  const table = new Map<string, Map<string, Relic>>()
  for (const record of records) {
    if (record.category !== 'Relics' || !record.rewards.length) continue
    const cut = record.name.lastIndexOf(' ')
    const rank = levels.indexOf(record.name.slice(cut + 1))
    const name = rank < 0 ? record.name : record.name.slice(0, cut)
    for (const [item, chance] of record.rewards) {
      if (!item || !Number.isFinite(chance) || chance <= 0 || chance > 100)
        continue
      if (!table.has(item)) table.set(item, new Map())
      const group = table.get(item)
      if (!group.has(name))
        group.set(name, {
          name,
          vaulted: record.vaulted,
          chances: [],
          ...(rank < 0 ? { fixed: true } : {}),
        })
      const relic = group.get(name)
      if (rank === 0 || record.vaulted === false) relic.vaulted = record.vaulted
      const i = Math.max(rank, 0)
      relic.chances[i] = Number(((relic.chances[i] || 0) + chance).toFixed(4))
    }
  }
  return Object.fromEntries(
    Array.from(table, ([item, group]) => [
      item,
      Array.from(group.values()).sort(
        (a, b) =>
          Number(!!a.vaulted) - Number(!!b.vaulted) ||
          a.name.localeCompare(b.name, 'en', { numeric: true }),
      ),
    ]),
  )
}
export function runChance(percent: number, rolls: number) {
  if (
    !Number.isFinite(percent) ||
    percent <= 0 ||
    percent > 100 ||
    !Number.isInteger(rolls) ||
    rolls < 1 ||
    rolls > 4
  )
    return null
  return Number((100 * (1 - (1 - percent / 100) ** rolls)).toFixed(2))
}
export function traces(counts: number[], rank: number) {
  const cost = [0, 25, 50, 100]
  const start = counts.findLastIndex((n, i) => i <= rank && n > 0)
  return { start, cost: cost[rank] - cost[Math.max(start, 0)] }
}
export function relicURL(target: string, code = '', level = '', squad = 1) {
  const search = new URLSearchParams()
  if (target) search.set('q', target)
  if (code) search.set('code', code)
  if (level) search.set('level', level)
  if (squad > 1) search.set('squad', String(squad))
  return '#planner' + (search.size ? '?' + search : '')
}
export function byCode(q: string, index: any[]) {
  if (!/^(lith|meso|neo|axi|requiem|vanguard)\s*\w+( relic)?$/i.test(q.trim()))
    return
  const key =
    q
      .replace(/ relic$/i, '')
      .replace(/\s/g, '')
      .toLowerCase() + 'intact'
  return index.find(
    ([n, c]) => c === 'Relics' && n.toLowerCase().replace(/\s/g, '') === key,
  )?.[0]
}

export const relicBookKey = 'atlas.relics.1'
type Book = {
  acquired?: Record<string, boolean>
  owned: Record<string, number[]>
  goals: Record<string, string>
}
export function readBook(): Book {
  try {
    const book = JSON.parse(localStorage.getItem(relicBookKey))
    if (
      book?.owned &&
      book?.goals &&
      typeof book.owned === 'object' &&
      typeof book.goals === 'object'
    )
      return book
  } catch {}
  return { owned: {}, goals: {} }
}
