import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { discoveries, tau } from './releases.mjs'
let market = process.env.ATLAS_MARKET === 'true'
try {
  market ||=
    JSON.parse(readFileSync('wrangler.host.json', 'utf8')).vars
      .MARKET_ENABLED === 'true'
} catch {}
const folder = 'work/catalog/'
mkdirSync(folder, { recursive: true })
async function source(name, url, select, html = false) {
  const path = folder + name + '.json'
  const saved = () => JSON.parse(readFileSync(path, 'utf8'))
  try {
    if (Date.now() - statSync(path).mtimeMs < 6 * 3600000) return saved()
  } catch {}
  try {
    const r = await fetch(url, {
      headers: {
        'User-Agent':
          'TennoAtlas/1.0 (+https://github.com/Sinnisterly/tenno-atlas)',
      },
      signal: AbortSignal.timeout(15000),
    })
    if (!r.ok) throw Error(String(r.status))
    const rows = select(html ? await r.text() : await r.json())
    if (!rows.length) throw Error('No records')
    writeFileSync(path, JSON.stringify(rows))
    return rows
  } catch (error) {
    console.warn(
      name + ' refresh failed. Using available local data.',
      error.message,
    )
    try {
      return saved()
    } catch {
      return []
    }
  }
}
async function releases() {
  const notes = await source(
    'releases',
    'https://www.warframe.com/en/patch-notes',
    (html) =>
      Array.from(
        html.matchAll(
          /href="(?:https:\/\/www.warframe.com)?(?:\/en)?(\/patch-notes\/pc\/[\w-]+)"[^>]*>\s*([^<]+)<\/a>/gi,
        ),
        (m) => ({
          url: 'https://www.warframe.com/en' + m[1],
          title: m[2].trim(),
        }),
      ).filter((x) => /^Update\s+\d/i.test(x.title)),
    true,
  )
  const entries = new Map()
  for (const note of notes.slice(0, 4)) {
    if (note.url === tau[0].url) break
    const extras = await source(
      'new-' + note.url.split('/').pop(),
      note.url,
      (html) => discoveries(html, note.url, note.title),
      true,
    )
    for (const entry of extras)
      if (!entries.has(entry.name)) entries.set(entry.name, entry)
  }
  for (const entry of tau) entries.set(entry.name, entry)
  return [...entries.values()]
}
export async function sources() {
  const planets =
    "Earth|Venus|Mercury|Mars|Deimos|Phobos|Ceres|Jupiter|Europa|Saturn|Uranus|Neptune|Pluto|Sedna|Eris|Void|Lua|Kuva Fortress|Zariman Ten Zero|Duviri|Albrecht's Laboratories|Höllvania|Baro Ki'Teer|Railjack|Relic|The Circuit|Nightwave|Steel Path|Market|Sanctuary Onslaught"
  return Promise.all([
    source('drops', 'https://api.warframestat.us/drops', (x) =>
      x.filter((d) => d.item && d.place && Number.isFinite(d.chance)),
    ),
    source(
      'places-v2',
      'https://wiki.warframe.com/api.php?action=query&format=json&prop=pageimages&piprop=thumbnail&pithumbsize=120&titles=' +
        encodeURIComponent(planets + '|Fornax'),
      (x) =>
        Object.values(x.query.pages)
          .filter((p) =>
            p.thumbnail?.source.startsWith('https://wiki.warframe.com/'),
          )
          .map((p) => [p.title, p.thumbnail.source]),
    ),
    market
      ? source('trades', 'https://api.warframe.market/v2/items', (x) =>
          x.data.map((i) => [i.i18n.en.name, i.slug, i.maxRank]),
        )
      : [],
    releases(),
  ])
}
