import test from 'node:test'
import assert from 'node:assert/strict'
import { communityAppearance } from '../server/data.ts'

test('WFCD appearance follows the active preset and restores signed colors', () => {
  const appearance = communityAppearance({
    preset: { warframe: { id: 'active', appearancePreset: 'B' } },
    loadout: {
      suits: [
        { itemId: 'other' },
        {
          itemId: 'active',
          configs: [
            {},
            {
              primaryColor: { primary: { hex: '36AA' } },
              skins: [
                { uniqueName: 'helmet' },
                { uniqueName: 'body', item: { name: 'Volt Skin' } },
              ],
            },
          ],
        },
      ],
    },
  })
  assert.equal(appearance.pricol.t0 & 0xffffff, 0xffc956)
  assert.equal(appearance.pricol.en, null)
  assert.equal(appearance.Skins[0], 'helmet')
  assert.equal(appearance.Skins[7], 'body')
  assert.equal(communityAppearance({}), null)
})
import {
  findItems,
  findLogin,
  profileCards,
  playerCards,
} from '../src/shared.ts'
test('Only use the latest explicit Warframe login', () => {
  const id = 'a'.repeat(24)
  assert.equal(findLogin('Squad member (' + id + ')'), undefined)
  assert.equal(findLogin('Logged in Player (short)'), undefined)
  assert.deepEqual(
    findLogin(
      'Logged in First (' +
        'b'.repeat(24) +
        ')\r\nSys [Info]: Logged in Second (' +
        id +
        ')',
    ),
    { name: 'Second', id },
  )
})
import { advanceCycles } from '../server/cycles.ts'
import { events } from '../server/events.ts'

test('Exact Prime and set results stay distinct', () => {
  const index = [
    ['Wisp Prime Set', 'set'],
    ['Wisp Prime', 'Warframes'],
  ]
  assert.equal(findItems(index, 'wisp prime')[0][0], 'Wisp Prime')
  assert.equal(findItems(index, 'Wisp Prime Set').length, 1)
})
test('Profile gear comes from equipped slots or positive usage', () => {
  const index = [
    ['Mag', 'Warframes', 0, '', 'mag'],
    ['Volt', 'Warframes', 0, '', 'volt'],
  ]
  const current = { loadout: { suits: [{ uniqueName: 'mag' }] } }
  const cards = profileCards(
    current,
    {
      weapons: [
        { uniqueName: 'volt', equipTime: 10 },
        { uniqueName: 'mag', equipTime: 1 },
      ],
    },
    index,
  )
  assert.deepEqual(
    cards.map((c) => c.gear[0]),
    ['Mag', 'Volt'],
  )
  assert.deepEqual(profileCards({}, null, index), [])
})
test('Cycle estimates use the last reported boundary', () => {
  const w = { cetusCycle: { state: 'day', expiry: new Date(0).toISOString() } }
  advanceCycles(w, 1000)
  assert.equal(w.cetusCycle.state, 'night')
  assert.equal(Date.parse(w.cetusCycle.expiry), 3000000)
})
test('Only new patches and enabled events are eligible', () => {
  const notes = [{ url: 'new' }, { url: 'seen' }]
  const config = { updates: 'one', patch: 'seen' }
  assert.deepEqual(events({}, null, notes, 0), [])
  assert.deepEqual(
    events(config, null, notes, 0).map((e) => e[1]),
    ['new'],
  )
})
test('Weekly recap waits for matching fresh challenges', () => {
  const world = {
    archonHunt: { activation: '2026-12-07', expiry: '2026-12-14' },
    nightwave: { activeChallenges: [] },
  }
  const now = Date.parse('2026-12-08')
  const config = { weekly: 'yes', since: 0 }
  assert.deepEqual(events(config, world, [], now), [])
  world.nightwave.activeChallenges.push({
    activation: '2026-12-07',
    expiry: '2026-12-14',
    desc: 'Weekly',
  })
  assert.equal(events(config, world, [], now).length, 1)
})

test('Profile snapshots keep equipped appearance separate from historical usage', () => {
  const index = [
    ['Mag', 'Warframes', 0, '', 'mag'],
    ['Volt', 'Warframes', 0, '', 'volt'],
  ]
  const profile = {
    displayName: 'Pilot',
    masteryRank: 12,
    loadout: { suits: [{ uniqueName: 'mag' }] },
  }
  const cards = playerCards(
    profile,
    {
      TimePlayedSec: 300,
      Weapons: [
        { type: 'volt', equipTime: 230, kills: 45 },
        { type: 'mag', equipTime: 70, kills: 0 },
      ],
    },
    { pricol: { t0: -13994 }, Skins: ['helmet', 'helmet'] },
    index,
    [['helmet', 'Mag Helmet', 'helmet.png']],
  )
  assert.deepEqual(
    cards.map((c) => c.mode),
    ['Career', 'Current loadout', 'Most used', 'Fashion'],
  )
  assert.equal(cards[1].colors[0], '#ffc956')
  assert.equal(cards[1].kills[0], 0)
  assert.equal(cards[2].colors, undefined)
  assert.equal(cards[2].gear[0], 'Volt')
  assert.deepEqual(cards[3].cosmetics, ['Mag Helmet'])
  assert.equal(cards[0].totals[0], 300)
})

test('Career leads username results when available and falls back to gear otherwise', () => {
  const profile = {
    displayName: 'Pilot',
    loadout: { suits: [{ uniqueName: 'volt' }] },
  }
  const index = [['Volt', 'Warframes', 0, '', 'volt']]
  const cards = playerCards(
    profile,
    {
      timePlayedSec: 60,
      missionsCompleted: 0,
      weapons: [{ uniqueName: 'volt', equipTime: 60 }],
    },
    null,
    index,
    [],
  )
  assert.equal(cards[0].mode, 'Career')
  assert.equal(cards[0].totals[1], 0)
  assert.equal(cards[0].gear[0], 'Volt')
  assert.equal(
    playerCards(profile, null, null, index, [])[0].mode,
    'Current loadout',
  )
})
