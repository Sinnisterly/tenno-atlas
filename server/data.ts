import { advanceCycles } from './cycles.ts'
import { highlight } from './notes.ts'
import { findItems, playerCards } from '../src/shared.ts'
export async function catalog(env, file = 'index') {
  return (
    await env.ASSETS.fetch('https://assets.local/data/' + file + '.json')
  ).json()
}
const status = 'https://api.warframestat.us'
const market = 'https://api.warframe.market/v2'
let nextMarketRequest = 0
async function reserveMarketRequest() {
  const now = Date.now()
  const wait = Math.max(0, nextMarketRequest - now)
  if (wait > 1600) throw Error('Market is busy. Try again shortly.')
  nextMarketRequest = now + wait + 350
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
}
export async function remote(url, ttl = 60, headers = {}) {
  const cache = (caches as unknown as { default: Cache }).default
  const key = new Request(
    url +
      (url.includes('?') ? '&' : '?') +
      'atlas=' +
      encodeURIComponent(JSON.stringify(headers)),
  )
  let response = await cache.match(key)
  if (!response) {
    if (url.startsWith(market)) {
      await reserveMarketRequest()
      const recent = await cache.match(key)
      if (recent) return recent
    }
    response = await fetch(url, {
      headers: {
        'User-Agent':
          'TennoAtlas/1.0 (+https://github.com/Sinnisterly/tenno-atlas)',
        ...headers,
      },
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok)
      throw Error(
        response.status === 404
          ? 'No result found.'
          : response.status === 429
            ? 'Too many requests. Try again shortly.'
            : `${new URL(url).hostname} returned HTTP ${response.status}. Try again later.`,
      )
    const cached = new Response(response.body, {
      headers: {
        'cache-control': 'public, max-age=' + ttl,
        'x-checked': new Date().toISOString(),
      },
    })
    await cache.put(key, cached.clone())
    response = cached
  }
  return response
}
async function json(url, ttl = 60) {
  return (await remote(url, ttl)).json<any>()
}
let marketItems: { expires: number; items: any[] }
async function tradeIndex(env) {
  if (marketItems?.expires > Date.now()) return marketItems.items
  const bundled = await catalog(env, 'trades').catch(() => [])
  if (bundled.length) {
    marketItems = { expires: Date.now() + 3600000, items: bundled }
    return bundled
  }
  const items = (await json(market + '/items', 86400)).data.map((x) => [
    x.i18n.en.name,
    x.slug,
    x.maxRank,
  ])
  marketItems = { expires: Date.now() + 3600000, items }
  return items
}
export function communityAppearance(profile) {
  const preset = profile.preset?.warframe
  const suit = profile.loadout?.suits?.find((s) => s.itemId === preset?.id)
  const config =
    suit?.configs?.[(preset?.appearancePreset || 'A').charCodeAt(0) - 65]
  if (!config) return null
  const c = config.primaryColor || {}
  const colors = [
    c.primary,
    c.secondary,
    c.tertiary,
    c.accents,
    c.emissive?.[0],
    c.emissive?.[1],
    c.energy?.[0],
    c.energy?.[1],
  ]
  // WFCD encodes the magnitude of each signed color value.
  const pricol = Object.fromEntries(
    ['t0', 't1', 't2', 't3', 'm0', 'm1', 'en', 'e1'].map((key, i) => {
      const hex = colors[i]?.hex
      return [key, /^[a-f0-9]{1,8}$/i.test(hex) ? -parseInt(hex, 16) : null]
    }),
  )
  // WFCD omits empty slots. Reserve slot 7 for the frame skin.
  const skins = (config.skins || []).filter((s) => s?.uniqueName)
  const body = skins.find((s) => / Skin$/i.test(s.item?.name))
  const Skins = skins.filter((s) => s !== body).map((s) => s.uniqueName)
  while (Skins.length < 7) Skins.push('')
  Skins.splice(7, 0, body?.uniqueName || '')
  return { Skins, pricol }
}
export async function lookup(path, q, env) {
  const name = q.get('q')?.trim().slice(0, 110) || ''
  if (path === 'world') return advanceCycles(await json(status + '/pc', 40))
  if (path === 'updates') {
    const html = await (
      await remote('https://www.warframe.com/en/patch-notes', 240)
    ).text()
    const notes = Array.from(
      html.matchAll(
        /href="(?:https:\/\/www.warframe.com)?(?:\/en)?(\/patch-notes\/pc\/[\w-]+)"[^>]*>\s*([^<]+)<\/a>/gi,
      ),
      (m) => ({
        url: 'https://www.warframe.com/en' + m[1],
        title: m[2].trim(),
      }),
    ).filter((x) => x.title && !/read patch notes/i.test(x.title))
    if (!notes.length) throw Error('Patch notes are unavailable.')
    const list = [...new Map(notes.map((x) => [x.url, x])).values()].slice(
      0,
      15,
    )
    if (q.get('preview') === '1') {
      const start = Math.max(
        0,
        Math.min(12, Number.parseInt(q.get('offset') || '0') || 0),
      )
      return Promise.all(
        list.slice(start, start + 3).map(async (note) => {
          try {
            const article = await remote(note.url, 3600)
            return { ...note, ...highlight(await article.text()) }
          } catch {
            return note
          }
        }),
      )
    }
    return list
  }
  if (path === 'market' || path === 'trades') {
    if (env.MARKET_ENABLED !== 'true')
      throw Error('Market lookups are disabled on this deployment.')
    const items = await tradeIndex(env)
    if (path === 'trades') {
      if (env.MARKET_GUIDE_ONLY !== 'true') return items
      const rows = await json(status + '/wfinfo/prices', 1800).catch(() => [])
      const prices = new Map(
        rows.map((p) => [p.name.toLowerCase(), Number(p.custom_avg)]),
      )
      return items.map((item) => [
        ...item,
        prices.get(item[0].toLowerCase()) || null,
      ])
    }
    const item = items.find((x) => x[0].toLowerCase() === name.toLowerCase())
    if (!item) throw Error('Choose a listed item or set from Market search.')
    const platform = q.get('platform') || 'pc'
    if (!['pc', 'ps4', 'xbox', 'switch'].includes(platform))
      throw Error('Unknown platform.')
    const rank = q.get('rank')
    const suffix = rank && /^\d{1,2}$/.test(rank) ? '?rank=' + rank : ''
    const live = () =>
      remote(market + '/orders/item/' + item[1] + '/top' + suffix, 45, {
        Platform: platform,
        Crossplay: String(
          platform !== 'switch' && q.get('crossplay') !== 'false',
        ),
      })
    const side = q.get('side') === 'buy' ? 'buy' : 'sell'
    const r =
      env.MARKET_GUIDE_ONLY === 'true' ? null : await live().catch(() => null)
    if (!r) {
      const prices = await remote(status + '/wfinfo/prices', 1800)
      const price = (await prices.json<any[]>()).find(
        (p) => p.name.toLowerCase() === item[0].toLowerCase(),
      )
      const average = Number(price?.custom_avg)
      return {
        orders: [],
        slug: item[1],
        side,
        guide: true,
        average: average > 0 ? average : null,
        volume: price?.today_vol,
        previousVolume: price?.yesterday_vol,
        checked: prices.headers.get('x-checked'),
      }
    }
    const orders = (await r.json()).data[side]
      .sort((a, b) => (side === 'buy' ? -1 : 1) * (a.platinum - b.platinum))
      .slice(0, 3)
    return { orders, slug: item[1], checked: r.headers.get('x-checked'), side }
  }
  const index = await catalog(env, path === 'profile' ? 'gear' : 'index')
  if (path === 'profile') {
    if (env.PROFILE_SOURCE !== 'wfcd' && /^[a-f\d]{24}$/i.test(name)) {
      const payload = await json(
        'https://api.warframe.com/cdn/getProfileViewingData.php?playerId=' +
          name,
        300,
      )
      const player = payload.Results?.[0]
      if (!player?.DisplayName)
        throw Error('No PC profile found for that account ID.')
      let appearance
      const equipment = Object.entries({
        suits: ['Suits', 's'],
        primary: ['LongGuns', 'l'],
        secondary: ['Pistols', 'p'],
        melee: ['Melee', 'm'],
      }).map(([slot, [group, key]]) => {
        const id = player.LoadOutPreset?.[key]?.ItemId?.$oid
        const item =
          id &&
          player.LoadOutInventory?.[group]?.find(
            (entry) => entry.ItemId?.$oid === id,
          )
        if (slot === 'suits')
          appearance = item?.Configs?.[player.LoadOutPreset[key].cus ?? 0]
        return [slot, item ? [{ uniqueName: item.ItemType }] : []]
      })
      const profile = {
        displayName: player.DisplayName.replace(/[\uE000-\uF8FF]+$/u, ''),
        masteryRank: player.PlayerLevel,
        loadout: Object.fromEntries(equipment),
      }
      return {
        name: profile.displayName,
        rank: profile.masteryRank,
        cards: playerCards(
          profile,
          payload.Stats,
          appearance,
          index,
          await catalog(env, 'cosmetics'),
        ),
      }
    }
    if (!name || /[/?]/.test(name) || /^\.+$/.test(name))
      throw Error('Enter a player name.')
    const url = status + '/profile/' + encodeURIComponent(name)
    const p = await json(url, 120)
    const stats = await json(url + '/stats', 120).catch(() => null)
    const profile = p.profile || p
    if (!profile.displayName)
      throw Error('Profile unavailable. Try the card editor.')
    return {
      name: profile.displayName,
      rank: profile.masteryRank,
      cards: playerCards(
        profile,
        stats || p.stats,
        communityAppearance(profile),
        index,
        await catalog(env, 'cosmetics'),
      ),
    }
  }
  const record = findItems(index, name, path === 'relic' ? 'Relics' : '')[0]
  if (!name || !record) throw Error('No matching item.')
  return (await catalog(env, record[2])).find((x) => x.name === record[0])
}
