import test from 'node:test'
import assert from 'node:assert/strict'
import {
  capacity,
  compute,
  basePolarity,
  newPlan,
  validPlan,
} from '../src/calculator.ts'
import { modCard, glyph } from '../src/mod-card.ts'
import { upgradeHint } from '../src/hints.ts'
import { existsSync } from 'node:fs'
import { atDate, patchLabel, type Timeline } from '../src/patches.ts'
const mod = {
  name: 'Test',
  category: 'Mods',
  rarity: 'Rare',
  polarity: 'madurai',
  drain: 6,
  ranks: [[], [], [], [], [], []],
}
const slot = { name: 'Test', rank: 3, match: false, polarity: 'madurai' }
test('Cards use the published polarity artwork and the universal slot excludes Umbra', () => {
  for (const name of [
    'Madurai',
    'Naramon',
    'Vazarin',
    'Penjaga',
    'Unairu',
    'Zenurik',
    'Umbra',
    'Any',
  ]) {
    const file =
      'polarities/' + name + '_Pol(xBlack).' + (name === 'Any' ? 'png' : 'svg')
    assert.ok(
      glyph(name === 'Any' ? 'universal' : name.toLowerCase()).includes(file),
    )
    assert.ok(existsSync('public/' + file))
  }
  assert.equal(glyph('aura'), glyph('universal'))
  assert.equal(
    capacity({ ...mod, polarity: 'umbra' }, { ...slot, polarity: 'universal' }),
    9,
  )
  assert.equal(capacity(mod, { ...slot, polarity: 'universal' }), 5)
})
test('The tooltip uses the equipped rank and slot drain', () => {
  const m = {
    ...mod,
    name: 'Rifle Elementalist',
    ranks: [['+15%'], ['+30%'], ['+45%']],
  }
  const html = upgradeHint(m, { level: '1', socket: 'madurai' }, () => '')
  assert.match(html, /Rank 1 of 2/)
  assert.match(html, /\+30%/)
  assert.match(html, /Multiplicative/)
  assert.match(html, /Drain 4 \(base 7\)/)
})
test('A card displays equipped drain, rarity and rank, including unfilled pips', () => {
  const card = modCard(mod, '', slot)
  assert.match(card, /mod-card Rare/)
  assert.match(card, /Rank 3 of 5 · Capacity 5/)
  assert.equal(card.match(/class="lit"/g)?.length, 3)
  assert.equal(card.match(/<i><\/i>/g)?.length, 2)
  assert.match(modCard(mod, ''), /Rank 5 of 5 · Capacity 11/)
  assert.match(
    modCard(mod, '', { ...slot, polarity: 'vazarin' }),
    /negative">12/,
  )
  assert.doesNotMatch(modCard({ ...mod, name: '<script>' }, ''), /<script>/)
})
test('Aura and ordinary slots round differently and support legacy links', () => {
  assert.equal(capacity(mod, { name: 'Test', rank: 3, match: true }), 5)
  assert.equal(capacity(mod, { ...slot, polarity: '' }), 9)
  const aura = { ...mod, drain: -4 }
  assert.equal(capacity(aura, slot), -14)
  assert.equal(capacity(aura, { ...slot, polarity: 'vazarin' }), -5)
  assert.equal(basePolarity({ aura: 'aura' }, 9), 'universal')
  const plan = newPlan('Ash')
  assert.ok(validPlan(plan))
  assert.ok(validPlan({ ...plan, patch: '45.0.1', level: 0 }))
  assert.ok(!validPlan({ ...plan, patch: '45.0.x' }))
  assert.ok(!validPlan({ ...plan, level: 31 }))
})
test('Match a post to the PC timeline without guessing between same-day hotfixes', () => {
  const dates: Timeline = [
    ['45.0.2', '2026-12-10'],
    ['45.0.1', '2026-12-10'],
    ['45.0.0', '2026-12-08'],
  ]
  assert.equal(atDate('2026-12-07', dates), '')
  assert.equal(atDate('2026-12-09', dates), '45.0.0')
  assert.equal(patchLabel(atDate('2026-12-10', dates)), 'PC 45.0.x')
  assert.equal(atDate('2026-12-11', dates), '45.0.2')
  assert.equal(patchLabel(atDate('', dates)), 'Patch unknown')
})

test('Adrenaline Boost changes both stats at every rank and stacks with Flow', () => {
  const ash = { category: 'Warframes', name: 'Ash', stats: { Energy: 100, Health: 455 } }
  const plan = newPlan('Ash')
  const book = new Map<string, any>()
  const add = (name, lines) => {
    book.set(name, { ...mod, name, compat: 'WARFRAME', ranks: lines })
    Object.assign(plan.slots[book.size - 1], { name, rank: 0 })
  }
  add('Adrenaline Boost', [1, 2, 3, 4].map(n => ['+' + 12.5 * n + '% Energy', '-' + 5 * n + '% Health']))
  for (let rank = 0; rank < 4; rank++) {
    plan.slots[0].rank = rank
    const { stats, skipped } = compute(ash, plan, book)
    assert.equal(stats.Energy, 100 + (rank + 1) * 12.5)
    assert.equal(stats.Health, 455 * (1 - (rank + 1) * .05))
    assert.deepEqual(skipped, [])
  }
  add('Flow', [['+100% Energy Max']])
  add('Follow Through', [['+10 Energy']])
  add('Adaptation', [['When Damaged:', '+10% Armor']])
  const result = compute(ash, plan, book)
  assert.equal(result.stats.Energy, 260)
  assert.deepEqual(result.skipped, ['Adaptation · When Damaged: +10% Armor'])
})

test('Weapon bonuses use the selected attack and reload speed', () => {
  const rifle = { name: 'Braton', category: 'Primary', type: 'Rifle',
    stats: { Damage: 24, Reload: 2, Magazine: 45 } }
  const plan = newPlan('Braton')
  plan.slots[0].name = 'Sample'
  const book = new Map([['Sample', { ...mod, compat: 'Rifle',
    ranks: [['+50% Reload Speed', '+30% Magazine Capacity', '+50% Slash', '+50% Heat']] }]])
  const { stats } = compute(rifle, plan, book, { damage: { slash: 8, impact: 16 } })
  assert.equal(stats['Hit damage'], 40)
  assert.equal(stats.Magazine, 59)
  assert.equal(stats['Reload (s)'], 2 / 1.5)
})
