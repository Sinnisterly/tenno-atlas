import assert from 'node:assert/strict'
import test from 'node:test'
import { refreshAnalytics } from '../scripts/analytics.mjs'
import { analyticsPanel, summary } from '../src/analytics.ts'
import { platinum } from '../src/shared.ts'
const item = ['Mod', 'mod', 5, null, ['mod'], 'id']
const now = Date.now()
const quote = {
  url_name: 'mod',
  priceUpdate: new Date(now - 1000).toISOString(),
  market: { buy: 6, sell: 8 },
}
test('Analytics limits snapshots to catalog items, positive prices and a 24 hour window', () => {
  const saved = refreshAnalytics(
    [item],
    {},
    [quote, { ...quote, url_name: 'other' }],
    [],
    now,
  )
  assert.deepEqual(saved, { mod: { time: now - 1000, bid: 6, ask: 8 } })
  assert.deepEqual(refreshAnalytics([item], saved, null, null, now), saved)
  assert.deepEqual(
    refreshAnalytics([item], saved, null, null, now + 86400000),
    {},
  )
  for (const priceUpdate of [
    'invalid',
    new Date(now + 1000).toISOString(),
    new Date(now - 86400000).toISOString(),
  ])
    assert.deepEqual(
      refreshAnalytics([item], {}, [{ ...quote, priceUpdate }], [], now),
      {},
    )
  assert.deepEqual(
    refreshAnalytics(
      [item],
      saved,
      [{ ...quote, market: { buy: 0, sell: 0 } }],
      [],
      now,
    ),
    {},
  )
  assert.deepEqual(
    refreshAnalytics(
      [item],
      {},
      [{ ...quote, market: { buy: -1, sell: Infinity } }],
      [],
      now,
    ),
    {},
  )
  assert.match(summary([...item, saved.mod]), /Rank unknown/)
  assert.equal(summary([...item, { ...saved.mod, time: now - 86400000 }]), '')
})
test('Only valid rank quotes are kept, without user names or mixed timestamps', () => {
  const flip = {
    updatedAt: new Date(now - 10000).toISOString(),
    ranks: [
      {
        rank: 5,
        bid: 20,
        buyCount: 1,
        ask: 40,
        sellCount: 1,
        askUser: 'private',
      },
      { rank: 0, bid: 4, buyCount: 0, ask: 6, sellCount: 2 },
      { rank: 6, ask: 60, sellCount: 2 },
    ],
  }
  const result = refreshAnalytics(
    [item],
    {},
    [quote],
    [{ url_name: 'mod', flip }],
    now,
  )
  assert.deepEqual(result.mod, {
    time: now - 10000,
    ranks: [
      { rank: 0, bid: null, ask: 6 },
      { rank: 5, bid: 20, ask: 40 },
    ],
  })
  assert.match(summary([...item, result.mod]), /Rank 0/)
  assert.deepEqual(refreshAnalytics([item], result, [quote], null, now), result)
})
test('Conflicting offers never become displayed prices', () => {
  const data = { time: now - 100, bid: 70, ask: 10 }
  assert.equal(summary([...item, data]), '')
  const panel = analyticsPanel([...item, data])
  assert.match(panel, /Conflicting prices/)
  assert.doesNotMatch(panel, /class="platinum"/)
  assert.match(platinum(4), /4 .*alt="Platinum"/)
})
