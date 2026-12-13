import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { generateKeyPairSync, sign } from 'node:crypto'
import { discord, scheduled } from '../server/discord.ts'

const origin = 'https://atlas.example'
function fixture() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('server/schema.sql', 'utf8'))
  const DB = {
    prepare(sql) {
      const statement = db.prepare(sql)
      const bound = (...args) => ({
        first: () => statement.get(...args),
        run: () => ({ meta: statement.run(...args) }),
        all: () => ({ results: statement.all(...args) }),
      })
      return { ...bound(), bind: bound }
    },
  }
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const env = {
    DB,
    DISCORD_ID: '123',
    SITE_URL: origin + '/',
    PUBLIC_KEY: publicKey
      .export({ format: 'der', type: 'spki' })
      .subarray(-32)
      .toString('hex'),
  }
  async function interaction(data, tamper = false) {
    const body = JSON.stringify(data)
    const stamp = String(Math.floor(Date.now() / 1000))
    const sig = sign(null, Buffer.from(stamp + body), privateKey).toString(
      'hex',
    )
    return discord(
      new Request(origin + '/api/interactions', {
        method: 'POST',
        body: body + (tamper ? ' ' : ''),
        headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': stamp },
      }),
      env,
      {},
    )
  }
  return { db, env, interaction }
}

test('Community login only asks for identity and binds a verified session', async (t) => {
  const { db, env } = fixture()
  const start = await discord(
    new Request(origin + '/auth/login?for=builds'),
    env,
    {},
  )
  const q = new URL(start.headers.get('location')).searchParams
  assert.equal(q.get('scope'), 'identify')
  const cookie = start.headers.get('set-cookie').split(';')[0]
  const callback = (state) =>
    discord(
      new Request(origin + '/auth/callback?code=sample&state=' + state, {
        headers: { cookie },
      }),
      env,
      {},
    )
  assert.equal((await callback('wrong')).status, 403)
  t.mock.method(globalThis, 'fetch', async (url) =>
    Response.json(
      url.endsWith('/oauth2/token')
        ? { access_token: 'example' }
        : { id: 'reader' },
    ),
  )
  const signed = await callback(q.get('state'))
  assert.equal(signed.headers.get('location'), origin + '/#community?resume=1')
  const headers = { cookie: signed.headers.get('set-cookie').split(';')[0] }
  const gallery = await discord(
    new Request(origin + '/api/community', { headers }),
    env,
    {},
  )
  assert.equal((await gallery.json()).signedIn, true)
  db.close()
})
test('Signed ping, altered payload, and private guild-scoped profile shortcuts', async () => {
  const { db, interaction } = fixture()
  assert.deepEqual(await (await interaction({ type: 1 })).json(), { type: 1 })
  assert.equal((await interaction({ type: 1 }, true)).status, 401)
  for (const guild of ['1', '2']) {
    const response = await interaction({
      type: 2,
      guild_id: guild,
      member: { user: { id: '42' } },
      data: {
        name: 'link',
        options: [{ name: 'account', value: guild.repeat(24) }],
      },
    })
    assert.equal((await response.json()).data.flags, 64)
  }
  await interaction({
    type: 2,
    guild_id: '1',
    member: { user: { id: '42' } },
    data: { name: 'unlink' },
  })
  assert.equal(
    db.prepare('SELECT player FROM profiles').get().player,
    '2'.repeat(24),
  )
  db.close()
})

test('Two servers retain separate channels and only eligible admins can send tests', async (t) => {
  const { db, env } = fixture()
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(
    'test',
    'sample',
    Date.now() + 60000,
  )
  const posts = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = new URL(url).pathname.replace('/api/v10', '')
    if (path === '/users/@me/guilds')
      return Response.json([
        { id: '1', permissions: '32' },
        { id: '2', owner: true },
        { id: '3', permissions: '0' },
      ])
    if (path.startsWith('/guilds/'))
      return Response.json([
        { id: path.split('/')[2] + '0', type: 0, name: 'Alerts' },
      ])
    if (path.startsWith('/channels/'))
      return Response.json([
        {
          application_id: '123',
          name: 'Tenno Atlas',
          id: path.split('/')[2],
          token: 'local',
        },
      ])
    if (path.startsWith('/webhooks/')) {
      posts.push([path, JSON.parse(init.body)])
      return Response.json({})
    }
    throw Error('Unexpected request')
  })
  const admin = (guild, body, action = 'settings') =>
    discord(
      new Request(origin + '/api/admin/' + action + '?guild=' + guild, {
        method: body ? 'POST' : 'GET',
        headers: { Cookie: 'atlas=test', Origin: origin },
        body: body && JSON.stringify(body),
      }),
      env,
      {},
    )
  assert.equal((await admin('3')).status, 403)
  for (const guild of ['1', '2']) {
    const config = { baro: guild + '0', color: '#112233' }
    await admin(guild, config)
    await admin(guild, config, 'test')
  }
  await assert.rejects(
    admin('2', { baro: '10', color: '#112233' }),
    /available channel/,
  )
  assert.equal((await (await admin('1')).json()).config.baro, '10')
  assert.deepEqual(
    posts.map((p) => p[0]),
    ['/webhooks/10/local', '/webhooks/20/local'],
  )
  assert.equal(posts[0][1].flags, 32768)
  db.close()
})

test('Repeated scheduled checks deliver each Baro arrival once per server', async (t) => {
  const { db, env } = fixture()
  for (const guild of ['1', '2'])
    db.prepare('INSERT INTO settings VALUES(?,?)').run(
      guild,
      JSON.stringify({ baro: guild + '0' }),
    )
  const now = Date.now()
  const channels = []
  const original = globalThis.caches
  globalThis.caches = {
    default: { match: async () => undefined, put: async () => {} },
  }
  t.after(() => {
    globalThis.caches = original
    db.close()
  })
  t.mock.method(globalThis, 'fetch', async (url) => {
    const path = new URL(url).pathname
    if (path === '/pc')
      return Response.json({
        voidTrader: {
          activation: new Date(now - 5000),
          expiry: new Date(now + 60000),
          location: 'Relay',
        },
      })
    if (path.includes('patch-notes'))
      return new Response('<a href="/patch-notes/pc/123">Update</a>')
    if (path.includes('/channels/'))
      return Response.json([
        {
          application_id: '123',
          name: 'Tenno Atlas',
          id: path.split('/')[4],
          token: 'local',
        },
      ])
    if (path.includes('/webhooks/')) {
      channels.push(path.split('/')[4])
      return Response.json({})
    }
    throw Error('Unexpected URL')
  })
  await scheduled({}, env)
  await scheduled({}, env)
  assert.deepEqual(channels.sort(), ['10', '20'])
  assert.equal(
    db.prepare("SELECT count(*) AS n FROM deliveries WHERE state='Sent'").get()
      .n,
    2,
  )
})
