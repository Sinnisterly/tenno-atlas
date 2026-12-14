import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  byCode,
  rewardIndex,
  runChance,
  traces,
  relicURL,
} from '../src/relics.ts'

test('matching relics count the chance of at least one success', () => {
  assert.equal(runChance(10, 4), 34.39)
  assert.equal(runChance(25.33, 1), 25.33)
  assert.equal(runChance(2, 2), 3.96)
  for (const v of [0, 101, NaN]) assert.equal(runChance(v, 4), null)
  for (const n of [0, 1.5, 5]) assert.equal(runChance(10, n), null)
})
test('rewards combine distinct slots, keep fixed relics separate and prefer current sources', () => {
  const group = rewardIndex([
    {
      category: 'Relics',
      name: 'Meso D1 Intact',
      vaulted: true,
      rewards: [
        ['Forma', 25.33],
        ['Forma', 11],
      ],
    },
    {
      category: 'Relics',
      name: 'Meso D1 Radiant',
      vaulted: true,
      rewards: [
        ['Forma', 16.67],
        ['Forma', 20],
      ],
    },
    {
      category: 'Relics',
      name: 'Neo Z1 Intact',
      vaulted: false,
      rewards: [['Forma', 11]],
    },
    {
      category: 'Relics',
      name: 'Requiem Eterna Relic',
      vaulted: false,
      rewards: [['Lohk', 9.5]],
    },
  ])
  assert.equal(group.Forma[0].name, 'Neo Z1')
  assert.equal(group.Forma[1].chances[0], 36.33)
  assert.equal(group.Forma[1].chances[3], 36.67)
  assert.equal(group.Forma[1].chances[1], undefined)
  assert.equal(group.Lohk[0].fixed, true)
})
test('cost starts at the highest usable owned rank and excludes downgrades', () => {
  assert.deepEqual(traces([0, 0, 0, 0], 3), { start: -1, cost: 100 })
  assert.deepEqual(traces([1, 1, 1, 0], 3), { start: 2, cost: 50 })
  assert.deepEqual(traces([0, 0, 1, 1], 0), { start: -1, cost: 0 })
  assert.deepEqual(traces([0, 0, 0, 1], 3), { start: 3, cost: 0 })
})
test('relic codes and links retain only the requested public selections', () => {
  const index = [['Axi A1 Intact', 'Relics']]
  assert.equal(byCode('axiA1', index), 'Axi A1 Intact')
  assert.equal(byCode('Axi A1 Relic', index), 'Axi A1 Intact')
  assert.equal(byCode('Axi A10', index), undefined)
  assert.equal(
    relicURL('Wisp Prime Blueprint', 'Axi W3', 'Radiant', 4),
    '#planner?q=Wisp+Prime+Blueprint&code=Axi+W3&level=Radiant&squad=4',
  )
})
