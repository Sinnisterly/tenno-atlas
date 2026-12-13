import test from 'node:test'
import assert from 'node:assert/strict'
import { discoveries, extend, tau } from '../scripts/releases.mjs'
test('Unlisted gear gains its own parts and exact mission rows', () => {
  const items = new Map()
  const drop = {
    item: 'Example Barrel Blueprint',
    place: 'Example/Node, Rot B',
    chance: 7,
  }
  extend(
    items,
    [
      drop,
      drop,
      { ...drop, item: 'Example Blueprint' },
      { ...drop, item: 'Other Reward' },
    ],
    [],
  )
  assert.equal(items.get('Example').parts.length, 2)
  assert.deepEqual(items.get(drop.item).drops, [
    ['Example/Node, Rotation B', 7],
  ])
  assert.equal(items.get('Other Reward').drops.length, 1)
})
test('Quest sources survive gaps without replacing published metadata', () => {
  const items = new Map([
    [
      'Brysko',
      { name: 'Brysko', id: 'official', parts: [], image: 'frame.png' },
    ],
  ])
  extend(items, [], tau)
  assert.equal(items.get('Brysko').image, 'frame.png')
  assert.match(items.get('Brysko Systems Blueprint').how, /Manifold/)
  assert.equal(items.get('Brysko Blueprint').drops.length, 0)
})
test('Crafted frame parts point to their blueprints without doubling the recipe', () => {
  const part = {
    name: 'Brysko Chassis',
    parent: 'Brysko',
    parts: [],
    drops: [],
  }
  const frame = { name: 'Brysko', parts: [part.name] }
  const items = new Map([[frame.name, frame], [part.name, part]])
  extend(items, [], tau)
  extend(items, [], tau)
  assert.equal(frame.parts.length, 4)
  assert.ok(frame.parts.includes('Brysko Chassis Blueprint'))
  assert.ok(!frame.parts.includes(part.name))
  assert.deepEqual(part.parts, ['Brysko Chassis Blueprint'])
  assert.match(items.get(part.name).how, /Elder Rustgarden/)
  assert.equal(items.get(part.name).source, tau[0].url)
})
test('Official acquisition headings can supply a new item before the catalog does', () => {
  const rows = discoveries(
    '<b>How to Acquire Spring &amp; Fall</b> Acquire Spring &amp; Fall from the quest. ',
    'https://www.warframe.com/en/patch-notes/pc/example',
    'Update',
  )
  assert.equal(rows[0].name, 'Spring & Fall')
  assert.match(rows[0].how, /quest/)
})
