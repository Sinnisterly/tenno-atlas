import { readFileSync, writeFileSync } from 'node:fs'
const path = 'scripts/pc-patches.json'
const entries = new Map(JSON.parse(readFileSync(path, 'utf8')))
// The English PC archive omits dates for some hotfixes. Cross-checked with Warframe Wiki update logs.
for (const [version, date] of Object.entries({
  '42.0.9': '2026-05-04',
  '43.5.4': '2026-08-19',
  '43.5.3': '2026-08-18',
  '43.5.2': '2026-08-13',
  '43.0.6': '2026-06-30',
  '43.0.5': '2026-06-25',
  '43.0.3': '2026-06-19',
  '44.1.3': '2026-10-22',
  '44.0.3': '2026-09-30',
  '44.0.2': '2026-09-28',
}))
  entries.set(version, date)
const get = async (part = '') => {
  const response = await fetch(
    'https://www.warframe.com/en/patch-notes/pc' + part,
    { signal: AbortSignal.timeout(8000) },
  )
  if (!response.ok) throw Error('Patch notes returned ' + response.status)
  return response.text()
}
if (process.env.GITHUB_ACTIONS === 'true' || process.env.REFRESH_PATCHES) {
  try {
    const html = await get()
    const versions = new Set(
      [
        ...html.matchAll(
          /href="(?:https:\/\/www.warframe.com\/en)?\/patch-notes\/pc\/([\d-]+)"/g,
        ),
      ].map((m) => m[1]),
    )
    for (const slug of versions) {
      const version = slug.replaceAll('-', '.')
      if (entries.has(version) || Number(version.split('.')[0]) < 41) continue
      const body = await get('/' + slug)
      const date = body.match(/<date[^>]*>([^<]+)<\/date>/i)?.[1]
      if (date && Number.isFinite(Date.parse(date + ' UTC')))
        entries.set(version, new Date(date + ' UTC').toISOString().slice(0, 10))
    }
  } catch (error) {
    console.warn('Using available PC patch dates.', error.message)
  }
}
const rows = [...entries].sort(([a], [b]) =>
  b.localeCompare(a, 'en', { numeric: true }),
)
if (process.env.REFRESH_PATCHES)
  writeFileSync(path, JSON.stringify(rows, null, 1) + '\n')
writeFileSync('public/data/patches.json', JSON.stringify(rows))
console.log(rows.length, 'PC patch dates, latest', rows[0])
