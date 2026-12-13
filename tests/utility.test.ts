import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { compute, newPlan, validPlan, capacity } from '../src/calculator.ts'
import { priceBand, quotes } from '../src/prices.ts'
import { stacking } from '../src/mechanics.ts'
import { community } from '../server/community.ts'

const weapon = {
  category: 'Primary',
  type: 'Rifle',
  name: 'Braton',
  stats: {
    Damage: 24,
    'Crit chance': '12%',
    'Crit multiplier': '1.6×',
    'Status chance': '6%',
  },
}
const mod = {
  category: 'Mods',
  name: 'Serration',
  compat: 'Rifle',
  drain: 4,
  ranks: [['+15% Damage'], ['+30% Damage']],
}
const element = {
  ...mod,
  name: 'Rifle Elementalist',
  ranks: [['+90% Status Damage']],
}
const mods = new Map([mod, element].map((m) => [m.name, m]))
const p = newPlan('Braton')
p.title = 'Example'
p.slots[0] = { name: 'Serration', rank: 1, match: true }
p.slots[1].name = 'Rifle Elementalist'

test('Rank, capacity and separate status damage', () => {
  const { stats, left } = compute(weapon, p, mods)
  assert.equal(left, 53)
  assert.equal(stats['Status damage ×'], 1.9)
  assert.equal(stats['Hit damage'].toFixed(1), '31.2')
  assert.equal(capacity({ ...mod, drain: -4 }, p.slots[0]), -10)
  assert.equal(stacking(element.name)[0], 'Multiplicative')
  assert.equal(stacking('Primary Merciless')[0], 'Additive')
  assert.equal(stacking('Shock Trooper')[0], 'Additive')
  assert.ok(!validPlan({ ...p, slots: [] }))
  const invalid = structuredClone(p)
  invalid.slots[0].rank = 11
  assert.equal(compute(weapon, invalid, mods).notes.length, 1)
})
test('Merciless adds to the base bonus only when stacks are enabled', () => {
  const plan = structuredClone(p)
  const arcane = {
    name: 'Primary Merciless',
    category: 'Arcanes',
    type: 'Primary Arcane',
    ranks: [['On Kill:', '+30% Damage for 4s. Stacks up to 12x.']],
  }
  const book = new Map<string, any>(mods)
  book.set(arcane.name, arcane)
  plan.slots[10].name = arcane.name
  assert.equal(
    compute(weapon, plan, book).stats['Hit damage'].toFixed(1),
    '31.2',
  )
  plan.stacked = true
  assert.equal(
    compute(weapon, plan, book).stats['Hit damage'].toFixed(1),
    '117.6',
  )
})
test('Frame strength, duration and ability cost reflect rank effects', () => {
  const plan = newPlan('Volt')
  plan.slots[0].name = 'Blind Rage'
  const m = {
    ...mod,
    name: 'Blind Rage',
    compat: 'WARFRAME',
    ranks: [['+99% Ability Strength', '-55% Ability Efficiency']],
  }
  const { stats } = compute(
    { category: 'Warframes', name: 'Volt' },
    plan,
    new Map([[m.name, m]]),
  )
  assert.equal(stats['Strength %'], 199)
  assert.equal(stats['Cost per 100 energy'], 155)
  assert.equal(stats['Duration %'], 100)
})
test('Price bounds reject both extremes and do not mix ranks or lot sizes', () => {
  const values = [1, 50, 51, 51, 52, 52, 10000]
  assert.equal(priceBand(values).excluded, 2)
  assert.equal(priceBand([1, 1, 100]), null)
  const rows = values.map((platinum) => ({ platinum, rank: 0 }))
  assert.equal(quotes(rows, 'sell', '0').orders[0].platinum, 50)
  assert.equal(quotes(rows, 'buy', '0').orders[0].platinum, 52)
  assert.equal(
    quotes([...rows, { platinum: 10, rank: 1 }], 'sell', null).band,
    null,
  )
  assert.equal(
    quotes([...rows, { platinum: 10, rank: 0, perTrade: 3 }], 'sell', null)
      .band,
    null,
  )
})
test('Community ownership, vote replacement, withdrawal and removal', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('server/schema.sql', 'utf8'))
  const env = {
    DB: {
      prepare: (sql) => ({
        bind: (...args) => ({
          run: () => ({ meta: db.prepare(sql).run(...args) }),
          all: () => ({ results: db.prepare(sql).all(...args) }),
        }),
      }),
    },
    ASSETS: {
      fetch: (url) =>
        Response.json(
          url.includes('gear')
            ? [['Braton', 'Primary', 1]]
            : url.includes('planner')
              ? [mod, element]
              : [weapon],
        ),
    },
  }
  const send = (user: string, body?: any, origin = 'https://example.org') =>
    community(
      new Request(
        'https://example.org/api/community',
        body
          ? {
              method: 'POST',
              headers: { Origin: origin, 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
          : {},
      ),
      env,
      user,
    )
  const publish = { plan: p, action: 'publish' }
  assert.equal((await send('', publish)).status, 403)
  assert.equal(
    (await send('author', publish, 'https://other.example')).status,
    403,
  )
  assert.equal((await send('author', publish)).status, 200)
  const first = async () => (await (await send('reader')).json()).rows[0]
  const { id } = await first()
  const vote = { action: 'vote', id, value: 1 }
  assert.equal((await send('author', vote)).status, 403)
  await send('reader', vote)
  await send('reader', vote)
  assert.equal((await first()).score, 1)
  await send('reader', { ...vote, value: -1 })
  assert.equal((await first()).score, -1)
  await send('reader', { ...vote, value: 0 })
  assert.equal((await first()).score, 0)
  await send('reader', { id, action: 'remove' })
  assert.ok(await first())
  await send('reader', vote)
  await send('author', { id, action: 'remove' })
  assert.equal(await first(), undefined)
  assert.equal(db.prepare('select count(*) as n from votes').get().n, 0)
  db.close()
})
