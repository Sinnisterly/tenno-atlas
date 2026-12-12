import { copyFileSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { sources } from './sources.mjs'
import { extend } from './releases.mjs'
const [drops, places, trades, featured] = await sources()
if (
  process.env.GITHUB_ACTIONS === 'true' &&
  (drops.length < 30000 || !places.length)
)
  throw Error('Incomplete community data. Keeping the published catalog.')
const rewards = new Map()
for (const { place, item, chance } of drops) {
  const key = item.toLowerCase().replace(/^\d+x\s+/, '')
  if (!rewards.has(key)) rewards.set(key, [])
  rewards
    .get(key)
    .push([
      place.replace(/, Rot (\w)$/u, ', Rotation $1'),
      chance,
      item.match(/^\d+x\s+/i)?.[0].trim(),
    ])
}

const read = (group) =>
  JSON.parse(
    readFileSync(
      (process.env.ATLAS_ITEMS_DIR || 'node_modules/@wfcd/items/data/json') +
        '/' +
        group +
        '.json',
    ),
  )
const parts = new Map(read('Components').map((x) => [x.uniqueName, x]))
const items = new Map()
function add(x, name, category, parent, cost) {
  if (!name || name.includes('undefined') || items.has(name)) return
  const components = (x.components || [])
    .map((c) => parts.get(c.uniqueName))
    .filter(Boolean)
  const names = components.map((c) => c.drops?.[0]?.type || name + ' ' + c.name)
  const key =
    category === 'Relics'
      ? name.replace(/ (Intact|Exceptional|Flawless|Radiant)$/, ' Relic')
      : name
  const linked = rewards.get(key.toLowerCase()) || []
  const baseDrops = x.drops || (linked.length ? [] : x.locations) || []
  items.set(name, {
    name,
    category,
    parent,
    image: x.imageName,
    id: x.uniqueName,
    info: parent
      ? name.endsWith(' Blueprint')
        ? 'Use this blueprint in the Foundry to craft ' +
          name.slice(0, -10) +
          '.'
        : 'A component used to build ' + parent + '.'
      : x.description,
    bpCost: cost || x.bpCost,
    buildPrice: x.buildPrice,
    buildTime: x.buildTime,
    mastery: x.masteryReq,
    vaulted: x.vaulted,
    ducats: x.ducats,
    parts: names,
    drops: [
      ...new Map(
        [...baseDrops.map((d) => [d.location, d.chance]), ...linked]
          .filter((d) => d[0] && Number.isFinite(d[1]))
          .map((d) => [d.join('|').replace(/\|$/, ''), d]),
      ).values(),
    ],
    rewards: (x.rewards || []).map((r) => [r.item.name, r.chance]),
  })
  components.forEach((part, i) =>
    add(
      part,
      names[i],
      'Parts',
      name,
      part.name === 'Blueprint' ? x.bpCost : undefined,
    ),
  )
}
for (const group of [
  'Warframes',
  'Primary',
  'Secondary',
  'Melee',
  'Mods',
  'Arcanes',
  'Resources',
  'Relics',
  'Sentinels',
  'Pets',
  'Archwing',
  'Arch-Gun',
  'Arch-Melee',
  'SentinelWeapons',
  'Gear',
  'Fish',
]) {
  for (const x of read(group)) add(x, x.name, group)
}
for (const x of read('Misc'))
  if (
    [
      'Resource',
      'Alloy',
      'Fish Part',
      'Cut Gem',
      'Eidolon Shard',
      'Ayatan Star',
      'Focus Lens',
      'Pet Resource',
    ].includes(x.type)
  )
    add(x, x.name, 'Resources')
// New relics can appear in the drop tables before the item package updates.
const relics = new Map()
for (const { place, item, chance } of drops) {
  const match = place.match(
    /^((Lith|Meso|Neo|Axi|Requiem) \w+) Relic(?: \((Radiant|Flawless|Exceptional)\))?$/,
  )
  if (!match) continue
  const [, root, era, level = 'Intact'] = match
  const name = root + ' ' + level
  if (!relics.has(name)) relics.set(name, { root, era, level, entries: [] })
  relics.get(name).entries.push({ item: { name: item }, chance })
}
for (const [name, { era, level, entries }] of relics) {
  if (items.has(name) || entries.length !== 6) continue
  const model = [...items.values()].find(
    (x) =>
      x.category === 'Relics' &&
      x.name.startsWith(era + ' ') &&
      x.name.endsWith(' ' + level),
  )
  if (model)
    add(
      {
        uniqueName: 'relic:' + name,
        imageName: model.image,
        description: model.info,
        rewards: entries,
      },
      name,
      'Relics',
    )
}
extend(items, drops, featured)
for (const record of items.values()) {
  if (record.category === 'Relics' && record.drops.length)
    record.vaulted = false
  record.sources = record.parts.map((name) => {
    const part = items.get(name)
    return part?.bpCost
      ? 'Market'
      : part?.drops.length
        ? part.drops.length + (part.drops.length === 1 ? ' source' : ' sources')
        : part?.how
          ? 'Acquisition'
          : 'Details'
  })
}
const out = 'public/data/'
mkdirSync(out, { recursive: true })
writeFileSync(out + 'releases.json', JSON.stringify(featured))
writeFileSync(out + 'places.json', JSON.stringify(places))
writeFileSync(out + 'trades.json', JSON.stringify(trades))
console.log(
  drops.length,
  'drop entries,',
  trades.length,
  'tradable items,',
  places.length,
  'places',
)
copyFileSync('server/OFL.txt', out + 'Barlow-license.txt')
const buckets = Array.from({ length: 96 }, () => [])
const index = Array.from(items.values(), (x, i) => {
  const bucket = i % 96
  buckets[bucket].push(x)
  return [x.name, x.category, bucket, x.image, x.id]
})
buckets.forEach((data, i) =>
  writeFileSync(out + i + '.json', JSON.stringify(data)),
)
writeFileSync(out + 'index.json', JSON.stringify(index))
console.log(index.length + ' catalog entries')

const cosmetics = [...read('Skins'), ...read('Sigils')]
  .filter((item) => item.imageName && item.name)
  .map((item) => [item.uniqueName, item.name, item.imageName])
writeFileSync(out + 'cosmetics.json', JSON.stringify(cosmetics))

writeFileSync(
  out + 'gear.json',
  JSON.stringify(
    index.filter((x) =>
      ['Warframes', 'Primary', 'Secondary', 'Melee'].includes(x[1]),
    ),
  ),
)
