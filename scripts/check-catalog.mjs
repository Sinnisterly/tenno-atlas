import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tau } from './releases.mjs'
const read = (file) =>
  JSON.parse(readFileSync('dist/data/' + file + '.json', 'utf8'))
const index = new Map(read('index').map(([name, , bucket]) => [name, bucket]))
const record = (name) => read(index.get(name)).find((x) => x.name === name)
assert.ok(index.size > 7500)
assert.ok(
  record('Serration').ranks.length >= 11,
  'Standard Serration ranks are missing',
)
assert.ok(
  record('Rifle Elementalist')
    .ranks.at(-1)
    .some((x) => x.includes('Status Damage')),
)
assert.ok(read('planner').length > 1000)
for (const { name } of tau) {
  const item = record(name)
  assert.ok(item.how && item.parts.length >= 3, name)
  for (const component of item.parts) {
    const part = record(component)
    assert.ok(part.how || part.drops.length, component)
  }
}
assert.ok(
  record('Vondar Blueprint').drops.some(([place]) =>
    place.startsWith('Fornax/'),
  ),
)
assert.ok(
  record('Kullervo Prime Blueprint').drops.some(([place]) =>
    place.includes('Relic'),
  ),
)
console.log('Verified all seven Tau entries and their component sources.')
