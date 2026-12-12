import { events } from './events'
import { catalog, lookup } from './data'
import { wiki, cardQuery, findItems } from '../src/shared'
const discordAPI = 'https://discord.com/api/v10'
const feeds = ['baro', 'updates', 'weekly']
const json = Response.json.bind(Response)
const approved = (guild, env) => !env.TEST_GUILD || guild === env.TEST_GUILD
async function call(path, token, body?) {
  const response = await fetch(discordAPI + path, {
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok)
    throw Error(
      'Discord request failed (' + response.status + '). Check permissions.',
    )
  return response.json<any>()
}
function message(title, text, url, config: any = {}, image = '') {
  const components: any[] = [
    { type: 10, content: '## ' + title + '\n' + text.slice(0, 2600) },
  ]
  if (image && config.art !== false)
    components.push({
      type: 12,
      items: [{ media: { url: image }, description: title }],
    })
  if (url) components.push({ type: 10, content: '[View details](' + url + ')' })
  return {
    flags: 32768,
    allowed_mentions: { parse: [] },
    components: [
      {
        type: 17,
        accent_color: parseInt((config.color || '#e8c387').slice(1), 16),
        components,
      },
    ],
  }
}
async function command(payload, env, origin) {
  const key = payload.data.name
  const options = new URLSearchParams(
    payload.data.options?.map((x) => [x.name, String(x.value)]),
  )
  const name =
    options.get('item') || options.get('username') || options.get('query') || ''
  options.set('q', name)
  const config = await settings(env, payload.guild_id)
  const url =
    env.SITE_URL +
    '#' +
    ({ item: 'items', drops: 'items' }[key] || key) +
    '?' +
    options
  if (key === 'wiki')
    return message('Warframe Wiki', 'Search for ' + name, wiki(name), config)
  const data = await lookup(key === 'rotations' ? 'world' : key, options, env)
  if (key === 'profile') {
    const c =
      options.has('view') ? data.cards.find((c) => c.mode === options.get('view')) : data.cards[0]
    return message(
      data.name,
      (data.rank != null ? 'MR ' + data.rank + '\n' : '') +
        (c
          ? c.mode + '\n' + c.gear.filter(Boolean).join(' · ')
          : 'This profile view is unavailable.'),
      c ? env.SITE_URL + '#profile?' + cardQuery(c) : url,
      config,
      c ? origin + '/api/card?' + cardQuery(c) : '',
    )
  }
  if (key === 'market')
    return message(
      name +
        ' · ' +
        (data.side === 'sell' ? 'Sellers' : 'Buyers') +
        ' · ' +
        (options.get('platform') || 'pc').toUpperCase(),
      'Checked <t:' +
        Math.floor(Date.parse(data.checked) / 1000) +
        ':R>\n' +
        (data.orders
          .map(
            (o) =>
              o.platinum +
              'p' +
              (o.perTrade > 1 ? ' per ' + o.perTrade : '') +
              ' · ' +
              o.user.ingameName +
              ' · ' +
              o.user.status +
              ' · Qty ' +
              o.quantity,
          )
          .join('\n') || 'No matching online listings.'),
      url,
      config,
    )
  if (key === 'updates')
    return message(
      'PC patch notes',
      data
        .slice(0, 3)
        .map((x) => '[' + x.title + '](' + x.url + ')')
        .join('\n'),
      url,
      config,
    )
  if (key === 'rotations')
    return message(
      'Current rotations',
      [
        data.voidTrader?.location,
        data.archonHunt?.boss,
        data.sortie?.boss,
        data.steelPath?.currentReward?.name,
        ...data.fissures
          .filter((x) => Date.parse(x.expiry) > Date.now())
          .slice(0, 3)
          .map((x) => x.tier + ' · ' + x.node),
      ]
        .filter(Boolean)
        .join('\n'),
      url,
      config,
    )
  const rows = data.rewards.length ? data.rewards : data.drops
  return message(
    data.name,
    [
      key === 'item' ? data.info : '',
      data.ducats ? data.ducats + ' Ducats' : '',
      rows
        .slice(0, 3)
        .map(([name, ch]) => name + ' · ' + ch + '%')
        .join('\n') ||
        data.parts.join(', ') ||
        'No drop data.',
    ]
      .filter(Boolean)
      .join('\n'),
    env.SITE_URL + '#items?q=' + encodeURIComponent(data.name),
    config,
  )
}
async function interaction(req, env, ctx) {
  const body = await req.text()
  const stamp = req.headers.get('x-signature-timestamp')
  const sig = req.headers.get('x-signature-ed25519') || ''
  const bytes = (s) =>
    new Uint8Array(s.match(/../g).map((x) => parseInt(x, 16)))
  if (
    !/^[a-f0-9]{128}$/i.test(sig) ||
    !stamp ||
    Math.abs(Date.now() / 1000 - Number(stamp)) > 300
  )
    return new Response('Unauthorized', { status: 401 })
  const key = await crypto.subtle.importKey(
    'raw',
    bytes(env.PUBLIC_KEY),
    'Ed25519',
    false,
    ['verify'],
  )
  if (
    !(await crypto.subtle.verify(
      'Ed25519',
      key,
      bytes(sig),
      new TextEncoder().encode(stamp + body),
    ))
  )
    return new Response('Unauthorized', { status: 401 })
  const p = JSON.parse(body)
  if (p.type === 1) return json({ type: 1 })
  if (!p.guild_id || !approved(p.guild_id, env))
    return json({
      type: 4,
      data: { flags: 64, content: 'This server is outside the trial.' },
    })
  if (p.type === 4) {
    const focus = p.data.options.find((x) => x.focused)
    const list =
      p.data.name === 'market'
        ? await lookup('trades', new URLSearchParams(), env).catch(() => [])
        : await catalog(env)
    const matches = findItems(
      list,
      String(focus?.value || ''),
      p.data.name === 'relic' ? 'Relics' : '',
    )
    return json({
      type: 8,
      data: {
        choices: matches
          .filter((x) => x[0].length <= 100)
          .slice(0, 15)
          .map(([name]) => ({ name, value: name })),
      },
    })
  }
  ctx.waitUntil(
    command(p, env, new URL(req.url).origin)
      .catch((error) =>
        message('Lookup unavailable', error.message, env.SITE_URL),
      )
      .then((data) =>
        fetch(
          discordAPI +
            '/webhooks/' +
            env.DISCORD_ID +
            '/' +
            p.token +
            '/messages/@original',
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          },
        ),
      ),
  )
  return json({ type: 5 })
}
async function settings(env, guild) {
  const row = await env.DB.prepare('SELECT config FROM settings WHERE guild=?')
    .bind(guild)
    .first()
  return row ? JSON.parse(row.config) : {}
}
async function notify(env, channel, payload) {
  const auth = 'Bot ' + env.BOT_TOKEN
  const hooks = await call('/channels/' + channel + '/webhooks', auth)
  const hook =
    hooks.find(
      (h) =>
        h.application_id === env.DISCORD_ID &&
        h.name === 'Tenno Atlas' &&
        h.token,
    ) ||
    (await call('/channels/' + channel + '/webhooks', auth, {
      name: 'Tenno Atlas',
    }))
  const result = await fetch(
    discordAPI +
      '/webhooks/' +
      hook.id +
      '/' +
      hook.token +
      '?wait=true&with_components=true',
    {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
    },
  )
  if (!result.ok)
    throw Error('Webhook delivery failed (' + result.status + ').')
}
export async function discord(req, env, ctx) {
  if (!env.DISCORD_ID || !env.DB)
    return new Response('Discord is disabled.', { status: 404 })
  const { origin, pathname, searchParams: q } = new URL(req.url)
  if (pathname === '/api/interactions' && req.method === 'POST')
    return interaction(req, env, ctx)
  const callback = origin + '/auth/callback'
  const cookie = (req.headers.get('Cookie') || '')
    .split('; ')
    .find((x) => x.startsWith('atlas='))
    ?.slice(6)
  const redirect = (url, id) =>
    new Response(null, {
      status: 302,
      headers: {
        Location: url,
        'Set-Cookie':
          'atlas=' +
          id +
          '; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=3600',
      },
    })
  if (pathname === '/auth/login') {
    const id = crypto.randomUUID()
    return redirect(
      'https://discord.com/oauth2/authorize?' +
        new URLSearchParams({
          client_id: env.DISCORD_ID,
          response_type: 'code',
          scope: 'identify guilds',
          redirect_uri: callback,
          state: id,
        }),
      id,
    )
  }
  if (pathname === '/auth/callback') {
    if (!cookie || cookie !== q.get('state'))
      return new Response('Invalid login.', { status: 403 })
    const token = await fetch(discordAPI + '/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: env.DISCORD_ID,
        client_secret: env.CLIENT_SECRET,
        grant_type: 'authorization_code',
        code: q.get('code'),
        redirect_uri: callback,
      }),
    })
    if (!token.ok)
      return new Response('Sign-in failed. Try again.', { status: 403 })
    const id = crypto.randomUUID()
    await env.DB.prepare('INSERT INTO sessions VALUES(?,?,?)')
      .bind(id, (await token.json<any>()).access_token, Date.now() + 3600000)
      .run()
    return redirect(origin + '/#admin', id)
  }
  const session =
    cookie &&
    (await env.DB.prepare('SELECT token FROM sessions WHERE id=? AND expires>?')
      .bind(cookie, Date.now())
      .first())
  if (!session)
    return json({ error: 'Sign in to manage servers.' }, { status: 401 })
  const bot = 'Bot ' + env.BOT_TOKEN
  const [mine, installed] = await Promise.all([
    call('/users/@me/guilds?limit=200', 'Bearer ' + session.token),
    call('/users/@me/guilds?limit=200', bot),
  ])
  const guilds = mine.filter(
    (g) =>
      installed.some((x) => x.id === g.id) &&
      approved(g.id, env) &&
      (g.owner || Number(g.permissions) & 40),
  )
  if (pathname === '/api/admin/guilds')
    return json(guilds.map(({ id, name }) => ({ id, name })))
  const guild = q.get('guild')
  if (!guilds.some((g) => g.id === guild))
    return new Response('Forbidden', { status: 403 })
  const channels = (await call('/guilds/' + guild + '/channels', bot))
    .filter((x) => x.type === 0)
    .map(({ id, name }) => ({ id, name }))
  const old = await settings(env, guild)
  if (req.method === 'GET') {
    const history = await env.DB.prepare(
      'SELECT event,state,sent FROM deliveries WHERE guild=? ORDER BY sent DESC LIMIT 15',
    )
      .bind(guild)
      .all()
    return json({ channels, config: old, history: history.results })
  }
  if (req.headers.get('Origin') !== origin)
    return new Response('Forbidden', { status: 403 })
  const input = await req.json()
  if (!/^#[0-9a-f]{6}$/i.test(input.color))
    throw Error('Choose an accent color.')
  const config: any = {
    color: input.color,
    art: !!input.art,
    compact: !!input.compact,
  }
  for (const feed of feeds) {
    if (input[feed] && !channels.some((c) => c.id === input[feed]))
      throw Error('Choose an available channel.')
    config[feed] = input[feed] || ''
  }
  if (pathname === '/api/admin/test') {
    const channel = config[feeds.find((f) => config[f]) || '']
    if (!channel) throw Error('Choose a channel first.')
    await notify(env, channel, preview(config, env.SITE_URL))
  } else {
    config.patch =
      old.updates && config.updates
        ? old.patch
        : config.updates
          ? (await lookup('updates', new URLSearchParams(), env))[0].url
          : ''
    config.since = old.weekly && config.weekly ? old.since : Date.now()
    await env.DB.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)')
      .bind(guild, JSON.stringify(config))
      .run()
  }
  return json({ ok: true })
}
function preview(config, site) {
  return message(
    'Test · Baro Ki’Teer',
    config.compact
      ? 'Larunda Relay'
      : 'Larunda Relay · Mercury\nDeparts in 2 days',
    site + '#rotations',
    config,
    site + 'TennoCon2020BaroCropped.png',
  )
}
export async function scheduled(controller, env) {
  if (!env.DISCORD_ID || !env.DB) return
  const now = Date.now()
  await env.DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(now).run()
  const all = await env.DB.prepare('SELECT * FROM settings').all()
  if (!all.results.length) return
  const [world, notes] = await Promise.all(
    ['world', 'updates'].map((k) =>
      lookup(k, new URLSearchParams(), env).catch(() => null),
    ),
  )
  for (const { guild, config: raw } of all.results) {
    if (!approved(guild, env)) continue
    const config = JSON.parse(raw)
    for (const [feed, id, title, summary, detail] of events(
      config,
      world,
      notes,
      now,
    )) {
      const event = feed + '/' + id
      const claim = await env.DB.prepare(
        "INSERT OR IGNORE INTO deliveries VALUES(?,?,'Pending',?)",
      )
        .bind(guild, event, now)
        .run()
      if (!claim.meta.changes) continue
      let state = 'Sent'
      try {
        await notify(
          env,
          config[feed],
          message(
            title,
            summary + (config.compact ? '' : '\n' + detail),
            feed === 'updates' ? id : env.SITE_URL + '#rotations',
            config,
            feed === 'baro' ? env.SITE_URL + 'TennoCon2020BaroCropped.png' : '',
          ),
        )
      } catch (err) {
        state = err.message
      }
      await env.DB.prepare(
        'UPDATE deliveries SET state=? WHERE guild=? AND event=?',
      )
        .bind(state, guild, event)
        .run()
    }
  }
}
