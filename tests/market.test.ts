import { quotes } from '../src/prices.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  marketMatches,
  mergeTrades,
  sampleGroups,
  type Quote,
} from '../src/market.ts'

test('Market keeps unpriced trades from either source, with current tags and averages', () => {
  const rows = mergeTrades(
    [
      ['Wisp Prime Set', 'wisp_prime_set', null, 61, []],
      ['Blind Rage', 'blind_rage', 10, null, []],
    ],
    [
      ['Wisp Prime Set', 'wisp_prime_set', null, ['set'], 'a'],
      ['Arcane Energize', 'arcane_energize', 5, ['arcane_enhancement'], 'b'],
      ['Lith A1 Relic', 'lith_a1_relic', null, ['relic'], 'c'],
      ['Höllvanian Scene', 'hollvanian_scene', null, ['scene'], 'd'],
    ],
  )
  assert.equal(rows.length, 5)
  assert.equal(rows[0][3], 61)
  assert.deepEqual(rows[0][4], ['set'])
  for (const row of rows)
    for (const term of row.slice(0, 2))
      assert.equal(marketMatches(rows, String(term))[0], row)
  assert.equal(marketMatches(rows, 'energize arcane')[0][0], 'Arcane Energize')
  assert.equal(marketMatches(rows, 'hollvanian')[0][0], 'Höllvanian Scene')
  assert.equal(marketMatches(rows, 'relic')[0][0], 'Lith A1 Relic')
})

test('Market samples keep ranks, bundles, sides and refinements separate and reject outliers', () => {
  const orders: Quote[] = [1, 49, 50, 50, 51, 52, 999].map((value, i) => [
    String(i),
    'a',
    i,
    'sell',
    value,
    0,
    null,
    1,
  ])
  orders.push(
    ['x', 'a', 10, 'buy', 4, 0, null, 1],
    ['y', 'a', 20, 'sell', 105, 5, null, 1],
    ['z', 'a', 21, 'sell', 100, 5, null, 1],
  )
  const groups = sampleGroups(orders)
  assert.equal(groups.length, 3)
  assert.equal(groups[0].value, 100)
  assert.equal(groups[2].band.excluded, 2)
  assert.equal(groups[2].value, 50)
  assert.equal(
    sampleGroups([
      ['a', 'b', 1, 'sell', 2, null, 'intact', 1],
      ['b', 'b', 1, 'sell', 4, null, 'radiant', 1],
      ['c', 'b', 1, 'sell', 5, null, 'intact', 6],
    ]).length,
    3,
  )
})

test('Full listings keep every comparable order and filter outliers within each variant', () => {
  const rows = [1, 20, 20, 20, 21, 21, 800].map((platinum) => ({
    platinum,
    subtype: 'intact',
  }))
  rows.push({ platinum: 80, subtype: 'radiant' })
  const result = quotes(rows, 'sell', null)
  assert.equal(result.excluded, 2)
  assert.equal(result.band, null)
  assert.deepEqual(
    result.orders.map((o) => o.platinum),
    [20, 20, 20, 21, 21, 80],
  )
})
