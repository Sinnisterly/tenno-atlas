import { writeFileSync, readFileSync } from 'node:fs'
const file = 'public/data/prices.json'
const repo = process.env.GITHUB_REPOSITORY
const interval = 21600000
const current = Math.floor(Date.now() / interval)
async function load(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(9000) })
  if (!r.ok) throw Error('Price source unavailable')
  return r.json()
}
let history = {}
try {
  history = repo
    ? await load(
        'https://' +
          repo.split('/')[0] +
          '.github.io/' +
          repo.split('/')[1] +
          '/data/prices.json',
      )
    : JSON.parse(readFileSync(file, 'utf8'))
} catch {}
const rows = Object.fromEntries(
  Object.entries(history || {}).filter(
    ([key, row]) =>
      Number.isInteger(+key) &&
      +key > current - 28 &&
      +key <= current &&
      row &&
      typeof row === 'object',
  ),
)
if (!rows[current]) {
  try {
    const prices = await load('https://api.warframestat.us/wfinfo/prices')
    const entries = prices
      .filter(
        (p) => p.name && Number.isFinite(+p.custom_avg) && +p.custom_avg > 0,
      )
      .map((p) => [p.name.toLowerCase(), +p.custom_avg])
    if (entries.length) rows[current] = Object.fromEntries(entries)
  } catch {
    console.warn('No new WFInfo price sample.')
  }
}
writeFileSync(file, JSON.stringify(rows))
console.log(Object.keys(rows).length, 'WFInfo snapshots in the past week')
