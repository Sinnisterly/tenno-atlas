import test from 'node:test'
import assert from 'node:assert/strict'
import { lookup } from '../server/data.ts'
import { profileUrl, readProfile } from '../src/direct-profile.ts'

const id = '1'.repeat(24)
const payload = {
  Results: [
    { DisplayName: 'Example', AccountId: { $oid: id }, PlayerLevel: 8 },
  ],
}
const env = {
  PROFILE_SOURCE: 'wfcd',
  ASSETS: { fetch: async () => Response.json([]) },
}

test('A failed WFCD lookup uses Warframe only for PC IDs', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'caches')
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: { default: { match: async () => null, put: async () => {} } },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'caches', original)
    else Reflect.deleteProperty(globalThis, 'caches')
  })
  const calls: string[] = []
  const request = t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url)
    return url === profileUrl + id
      ? Response.json(payload)
      : new Response(null, { status: 404 })
  })
  const search = (q: string) =>
    lookup('profile', new URLSearchParams({ q }), env)
  assert.equal((await search(id)).name, 'Example')
  assert.deepEqual(calls, [
    'https://api.warframestat.us/profile/' + id,
    profileUrl + id,
  ])
  await assert.rejects(search('Example'), /No result/)
  assert.equal(calls.length, 3)
  request.mock.mockImplementation(async (url: string) => {
    assert.ok(url.startsWith('https://api.warframestat.us/'))
    return Response.json({ displayName: 'Community', loadout: {} })
  })
  assert.equal((await search(id)).name, 'Community')
})
test('Imports reject missing and mismatched accounts', () => {
  assert.throws(() => readProfile({}, id, [], []), /No PC profile/)
  assert.throws(
    () => readProfile(payload, '2'.repeat(24), [], []),
    /different account/,
  )
})
