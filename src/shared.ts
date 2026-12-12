export const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
export function findLogin(text: string) {
  const records = text.matchAll(/\bLogged in[ \t]+([^\r\n(]{1,64}?)\s*\(([a-f\d]{24})\)/gi)
  let last: { name: string; id: string } | undefined
  for (const match of records) {
    last = { name: match[1].trim(), id: match[2] }
  }
  return last
}
export const cycles = [
  ['cetusCycle', 'Plains of Eidolon', 'Plains_of_Eidolon.png'],
  ['vallisCycle', 'Orb Vallis', 'Orb_Vallis.png'],
  ['cambionCycle', 'Cambion Drift', 'CambionDrift.jpg'],
  ['duviriCycle', 'Duviri', 'DuviriLandscape.png'],
]
export const wiki = (q: string) =>
  'https://wiki.warframe.com/w/Special:Search?search=' + encodeURIComponent(q)
export const art = (file: string) =>
  'https://cdn.warframestat.us/img/' + encodeURIComponent(file)
export function findItems(index: any[], query: string, group = '') {
  const q = query
    .trim()
    .toLowerCase()
    .replace(/ relic$/, '')
  const matches = index.filter(
    ([name, type]) =>
      (!group || type === group) && name.toLowerCase().includes(q),
  )
  return matches.sort(
    ([a], [b]) =>
      Number(b.toLowerCase().startsWith(q)) -
        Number(a.toLowerCase().startsWith(q)) ||
      a.length - b.length ||
      a.localeCompare(b),
  )
}
export const escape = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
export function profileCards(profile, stats, index) {
  const names = new Map(
    index.filter((x) => slots.includes(x[1])).map((x) => [x[4], x]),
  )
  const base = {
    name: profile.displayName,
    rank: profile.masteryRank,
    checked: new Date().toISOString(),
  }
  const cards = []
  const equipped = ['suits', 'primary', 'secondary', 'melee'].map((key) => {
    const list = profile.loadout?.[key]
    if (list?.length === 1)
      return names.get(list[0].uniqueName)?.[0] || list[0].name
  })
  if (equipped.some(Boolean))
    cards.push({ ...base, mode: 'Current loadout', gear: equipped })
  const usage = Array.from<any>(stats?.weapons || [])
    .filter((x) => x.equipTime > 0)
    .sort((a, b) => b.equipTime - a.equipTime)
  const favorites = slots.map(
    (slot) =>
      names.get(
        usage.find((x) => names.get(x.uniqueName)?.[1] === slot)?.uniqueName,
      )?.[0],
  )
  if (favorites.some(Boolean))
    cards.push({ ...base, mode: 'Most used', gear: favorites })
  return cards
}
export function cardQuery(card) {
  return new URLSearchParams({ card: JSON.stringify(card) }).toString()
}
