export const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
export function findLogin(text: string) {
  const records = text.matchAll(
    /\bLogged in[ \t]+([^\r\n(]{1,64}?)\s*\(([a-f\d]{24})\)/gi,
  )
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
  (['Vondar.png', 'Dabormu.png', 'Rain&Shine.png'].includes(file)
    ? 'https://wiki.warframe.com/images/'
    : 'https://cdn.warframestat.us/img/') + encodeURIComponent(file)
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

export function playerCards(profile, stats, appearance, index, cosmetics) {
  const weapons =
    stats?.weapons ??
    (stats?.Weapons || []).map((w) => ({
      uniqueName: w.type,
      equipTime: w.equipTime,
      kills: w.kills,
    }))
  const cards: any[] = profileCards(profile, { weapons }, index)
  const current = cards.find((card) => card.mode === 'Current loadout')
  const most = cards.find((card) => card.mode === 'Most used')
  const usage = new Map(weapons.map((w) => [w.uniqueName, w]))
  for (const card of cards) {
    const items = card.gear.map((name, i) =>
      usage.get(index.find((x) => x[0] === name && x[1] === slots[i])?.[4]),
    )
    card.times = items.map((w) =>
      w?.equipTime == null ? null : Math.floor(w.equipTime),
    )
    card.kills = items.map((w) => w?.kills ?? null)
  }
  if (current && appearance) {
    const names = new Map(cosmetics.map((x) => [x[0], x[1]]))
    const skins = appearance.Skins || []
    current.skin = names.get(skins[7])
    current.colors = ['t0', 't1', 't2', 't3', 'm0', 'm1', 'en', 'e1'].map(
      (key) => {
        const value = appearance.pricol?.[key]
        return Number.isInteger(value)
          ? '#' + (value & 0xffffff).toString(16).padStart(6, '0')
          : null
      },
    )
    if (!current.colors[7]) current.colors.pop()
    const pieces = [
      ...new Set(
        skins
          .filter((id, i) => id && i !== 7)
          .map((id) => names.get(id))
          .filter(Boolean),
      ),
    ].slice(0, 9)
    current.cosmetics = pieces.slice(0, 3)
    cards.push({
      ...current,
      mode: 'Fashion',
      cosmetics: pieces,
      gear: [current.gear[0], null, null, null],
    })
  }
  const played = stats?.TimePlayedSec ?? stats?.timePlayedSec
  if (played != null) {
    cards.unshift({
      name: profile.displayName,
      rank: profile.masteryRank,
      checked: most?.checked || current?.checked || new Date().toISOString(),
      mode: 'Career',
      gear: most?.gear || [null, null, null, null],
      times: most?.times,
      totals: [
        Math.floor(played),
        stats.MissionsCompleted ?? stats.missionsCompleted,
        stats.CiphersSolved ?? stats.ciphersSolved,
        stats.MeleeKills ?? stats.meleeKills,
        stats.FishCount ?? stats.fishCount,
        stats.ReviveCount ?? stats.reviveCount,
        stats.Deaths ?? stats.deaths,
      ],
    })
  }
  return cards
}

export function platinum(amount:unknown) {
  return '<span class="platinum">' + escape(amount) + ' <img src="./platinum.png" alt="Platinum" title="Platinum" width="23" height="20"></span>'
}
