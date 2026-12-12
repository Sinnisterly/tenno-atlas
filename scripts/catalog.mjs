import { copyFileSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'

const read = (group) =>
  JSON.parse(
    readFileSync('node_modules/@wfcd/items/data/json/' + group + '.json'),
  )
const parts = new Map(read('Components').map((x) => [x.uniqueName, x]))
const items = new Map()
function add(x, name, category, parent) {
  if (!name || items.has(name)) return
  const components = (x.components || [])
    .map((c) => parts.get(c.uniqueName))
    .filter(Boolean)
  const names = components.map((c) => c.drops?.[0]?.type || name + ' ' + c.name)
  items.set(name, {
    name,
    category,
    parent,
    image: x.imageName,
    id: x.uniqueName,
    info: x.description,
    ducats: x.ducats,
    parts: names,
    drops: (x.drops || []).map((d) => [d.location, d.chance]),
    rewards: (x.rewards || []).map((r) => [r.item.name, r.chance]),
  })
  components.forEach((part, i) => add(part, names[i], 'Parts', name))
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
]) {
  for (const x of read(group)) add(x, x.name, group)
}
const out = 'public/data/'
mkdirSync(out, { recursive: true })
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
