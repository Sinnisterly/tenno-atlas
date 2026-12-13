import test from 'node:test'
import assert from 'node:assert/strict'
import { guides, matchGear, selectGuides } from '../src/guides.ts'
const types = new Map([
  ['Volt', 'Warframes'],
  ['Nataruk', 'Primary'],
])
const saved = new Set([guides[0].url])
const find = (q: string) => selectGuides(new URLSearchParams(q), types, saved)
test('Each guide has a distinct HTTPS link to a credited source', () => {
  assert.equal(new Set(guides.map((g) => g.url)).size, guides.length)
  for (const guide of guides) {
    const url = new URL(guide.url)
    assert.ok(
      [
        'overframe.gg',
        'www.youtube.com',
        'simarislabs.com',
        'pandaahh.com',
      ].includes(url.hostname),
    )
    assert.equal(url.protocol, 'https:')
    assert.ok(guide.creator && guide.title)
    if (guide.votes != null) assert.equal(guide.source, 'Overframe')
  }
})
test('Combined filters preserve zero Forma and exclude unknown costs', () => {
  assert.deepEqual(
    find('max=0&type=Primary&style=Steel+Path').map((g) => g.item),
    ['Nataruk'],
  )
  assert.equal(find('q=volt&max=0&source=YouTube').length, 0)
  assert.equal(find('q=Uriel+ninjase&saved=1')[0].url, guides[0].url)
  assert.equal(find('q=Wisp&saved=1').length, 0)
})
test('Missing cost and vote observations sort last', () => {
  const byVotes = find('sort=votes')
  assert.ok(
    byVotes.every(
      (x, i) => !i || (x.votes ?? -1) <= (byVotes[i - 1].votes ?? -1),
    ),
  )
  assert.equal(find('sort=forma')[0].forma, 0)
  assert.equal(find('sort=forma').at(-1).forma, null)
})
test('Profile links include only matching equipment and keep exact variants distinct', () => {
  const link = matchGear(['Volt', 'Rain & Shine', 'Never seen'])
  assert.ok(!link.includes('Never'))
  assert.deepEqual(
    [...new Set(find(link.split('?')[1]).map((g) => g.item))].sort(),
    ['Rain & Shine', 'Volt'],
  )
  assert.equal(matchGear(['No match']), '')
})
