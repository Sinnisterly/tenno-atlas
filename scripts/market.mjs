import { refreshAnalytics } from './analytics.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('public/data/', { recursive: true })
const file = 'public/data/market.json'
const repo = process.env.GITHUB_REPOSITORY
const api = 'https://api.warframe.market/v2/'
async function load(url) {
  const r = await fetch(url, {
    headers: {
      'User-Agent':
        'TennoAtlas/1.0 (+https://github.com/Sinnisterly/tenno-atlas)',
      Platform: 'pc',
      Crossplay: 'true',
    },
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw Error('HTTP ' + r.status)
  return r.json()
}
let previous = {}
try {
  previous = repo
    ? await load(
        'https://' +
          repo.split('/')[0] +
          '.github.io/' +
          repo.split('/')[1] +
          '/data/market.json',
      )
    : JSON.parse(readFileSync(file, 'utf8'))
} catch {}
let items = previous.items || []
try {
  const { data } = await load(api + 'items')
  const rows = data.map(({ id, slug, tags, maxRank, i18n }) => [
    i18n.en.name,
    slug,
    maxRank,
    tags,
    id,
  ])
  if (!rows.length || rows.length < items.length * 0.9)
    throw Error('Incomplete catalog')
  items = rows
} catch (err) {
  console.warn(
    'Using the previous Market catalog or Worker index.',
    err.message,
  )
}
const cutoff = Date.now() - 7 * 86400000
const orders = new Map(
  (previous.orders || []).filter((o) => o[2] > cutoff).map((o) => [o[0], o]),
)
try {
  await new Promise((resolve) => setTimeout(resolve, 400))
  const { data } = await load(api + 'orders/recent')
  for (const o of data) {
    const time = Date.parse(o.createdAt)
    if (
      !o.id ||
      !o.itemId ||
      !(time > cutoff) ||
      !(o.platinum > 0) ||
      !['sell', 'buy'].includes(o.type)
    )
      continue
    orders.set(o.id, [
      o.id,
      o.itemId,
      time,
      o.type,
      o.platinum,
      o.rank,
      o.subtype,
      o.perTrade || 1,
    ])
  }
} catch (err) {
  console.warn('No new Market quotes.', err.message)
}
const art = {}
for (const group of ['Misc', 'Skins', 'Fish', 'Components']) {
  const dir =
    process.env.ATLAS_ITEMS_DIR || 'node_modules/@wfcd/items/data/json'
  const wanted = new Set(items.map((row) => row[0]))
  for (const x of JSON.parse(
    readFileSync(dir + '/' + group + '.json', 'utf8'),
  )) {
    if (wanted.has(x.name) && x.imageName) art[x.name] = x.imageName
  }
}
const analyticsSource = 'https://warframe.digitalshopuy.com/'
const [market, mods] = await Promise.all(['','endo_flip'].map(path =>
  load(analyticsSource + path).catch(err => {
    console.warn('Market Analytics unavailable', path, err.message)
    return null
  })
))
const analytics = refreshAnalytics(items, previous.analytics, market, mods?.mods)
console.log(Object.keys(analytics).length, 'Market Analytics snapshots under 24 hours old')
export const trades = items.map(([name, slug, rank]) => [name, slug, rank])
writeFileSync(
  file,
  JSON.stringify({ items, art, analytics, orders: [...orders.values()] }),
)
console.log(items.length, 'Market items and', orders.size, 'sampled quotes')
