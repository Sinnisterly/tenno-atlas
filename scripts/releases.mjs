const url = 'https://www.warframe.com/en/patch-notes/pc/45-0-0'
const frameParts = {
  Blueprint:
    'Finish the Tau quest for the main blueprint. Takkatamma sells extra copies for Standing in the Lastbloom Lounge.',
  'Neuroptics Blueprint': 'Complete Fornax bounties at the Lastbloom Lounge.',
  'Systems Blueprint': 'Complete Fornax bounties at Manifold 90-BF.',
  'Chassis Blueprint': 'Complete Fornax bounties at the Elder Rustgarden.',
}
const fornax =
  'Earn the blueprints from Fornax missions or spend Standing with Vyathan at Manifold 90-BF.'
const prime =
  'Open Void Relics for the blueprint and components. Select a part below for relics and drop chances.'
export const tau = [
  [
    'Brysko',
    'Warframes',
    'Finish the Tau quest for the main blueprint. Each Fornax hub offers a different component through bounties. Takkatamma also sells the blueprints for Standing.',
    frameParts,
  ],
  ['Vondar', 'Primary', fornax],
  ['Rain & Shine', 'Melee', fornax],
  ['Dabormu', 'Melee', fornax],
  ['Kullervo Prime', 'Warframes', prime],
  ['Rauta Prime', 'Primary', prime],
  ['Vitrica Prime', 'Melee', prime],
].map(([name, category, how, parts]) => ({
  name,
  category,
  how,
  parts,
  url,
  release: 'Update 45: Tau',
  image: name.replaceAll(' ', '') + '.png',
}))

// Only extract names explicitly identified by an acquisition heading.
export function discoveries(html, url, release) {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
  const result = []
  for (const [, name, line] of text.matchAll(
    /How to Acquire ([\p{L}\d &'’-]{2,55}?) ((?:Acquire|Obtain|Earn) .{15,210}?[.!?])(?=\s|$)/gu,
  )) {
    if (!line.toLowerCase().includes(name.toLowerCase())) continue
    result.push({ name, category: 'Equipment', release, url, how: line })
  }
  return result
}

export function extend(items, drops, featured) {
  const known = new Map(
    [...items.keys()].map((name) => [name.toLowerCase(), name]),
  )
  const create = (name, category, image) => {
    const match = known.get(name.toLowerCase())
    if (match) return items.get(match)
    const row = {
      name,
      category,
      image,
      id: 'atlas:' + name,
      parts: [],
      drops: [],
      rewards: [],
    }
    items.set(name, row)
    known.set(name.toLowerCase(), name)
    return row
  }
  const attach = (parent, name, how) => {
    const part = create(
      name,
      'Parts',
      name.endsWith(' Blueprint') ? 'blueprint.png' : parent.image,
    )
    if (!parent.parts.includes(part.name)) parent.parts.push(part.name)
    part.parent ??= parent.name
    if (how) {
      part.how = how
      part.source = parent.source
    }
    return part
  }
  for (const entry of featured) {
    const row = create(entry.name, entry.category, entry.image)
    row.how = entry.how
    row.source = entry.url
    for (const [suffix, how] of Object.entries(entry.parts || {})) {
      const blueprint = attach(row, entry.name + ' ' + suffix, how)
      if (!suffix.endsWith(' Blueprint')) continue
      // WFCD can list the crafted part before it has a blueprint drop table.
      const part = items.get(blueprint.name.slice(0, -10))
      if (part?.parent !== row.name || part.drops.length) continue
      part.how = 'Craft this part in the Foundry. ' + how
      part.source = row.source
      if (!part.parts.includes(blueprint.name)) part.parts.push(blueprint.name)
      row.parts = row.parts.filter((name) => name !== part.name)
    }
  }
  const roots = new Set(featured.map((x) => x.name))
  for (const { item } of drops) {
    if (item.endsWith(' Blueprint') && !/^\d/.test(item)) {
      const base = item.slice(0, -10)
      if (
        !/ (?:Barrel|Stock|Receiver|Blade|Chassis|Neuroptics|Systems|Handle|Gauntlet|Hilt|Harness|Wings|Engines|Fuselage|Avionics)$/.test(
          base,
        )
      )
        roots.add(base)
    }
  }
  const candidates = [...roots].sort((a, b) => b.length - a.length)
  for (const { item, place, chance } of drops) {
    const name = item.replace(/^\d+x\s+/i, '').trim()
    if (!name || name.length > 110 || /^\d| Relic$|undefined/i.test(name))
      continue
    const existing = known.get(name.toLowerCase())
    if (existing && !items.get(existing).id?.startsWith('atlas:')) continue
    let row
    const root = candidates.find(
      (x) =>
        name.startsWith(x + ' ') &&
        (name.endsWith(' Blueprint') || x.endsWith(' Prime')),
    )
    if (existing) row = items.get(existing)
    else if (root) {
      const parent = create(root, 'Equipment')
      row = attach(parent, name)
    } else row = create(name, 'Rewards')
    if (!row.id?.startsWith('atlas:')) continue
    const location = place.replace(/, Rot (\w)$/, ', Rotation $1')
    if (!row.drops.some(([p, c]) => p === location && c === chance))
      row.drops.push([location, chance])
  }
}
