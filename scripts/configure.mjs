import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
const input = createInterface({ input: process.stdin, output: process.stdout })
const lines = input[Symbol.asyncIterator]()
const ask = async (label, pattern) => {
  process.stdout.write(label + ' ')
  const answer = await lines.next()
  if (answer.done) throw Error('Setup canceled.')
  const value = answer.value.trim()
  if (!pattern.test(value)) throw Error('Invalid setting for ' + label)
  return value
}
try {
  const name = await ask(
    'Worker name (lowercase letters, digits and hyphens)',
    /^[a-z][a-z0-9-]{0,61}[a-z0-9]$/,
  )
  const address = await ask(
    'Public site address, including final slash',
    /^https:\/\/[^\s?#]+\/$/,
  )
  const site = new URL(address)
  if (site.username || site.password)
    throw Error('Use a public address without credentials.')
  const config = {
    name,
    main: 'server/index.ts',
    compatibility_date: '2026-01-01',
    assets: { directory: './dist', binding: 'ASSETS' },
    rules: [{ type: 'Data', globs: ['**/*.ttf'], fallthrough: true }],
    vars: {
      SITE_URL: site.href,
      PROFILE_SOURCE: 'wfcd',
      MARKET_ENABLED: 'false',
      SELF_HOSTED_PNG: 'false',
    },
  }
  if (
    (await ask('Enable Market lookups? [y/N]', /^[yn]?$/i)).toLowerCase() ===
    'y'
  )
    config.vars.MARKET_ENABLED = 'true'
  if (
    (
      await ask('Configure your own Discord app? [y/N]', /^[yn]?$/i)
    ).toLowerCase() === 'y'
  ) {
    config.vars.DISCORD_ID = await ask('Discord application ID', /^\d{16,22}$/)
    config.vars.PUBLIC_KEY = await ask('Discord public key', /^[a-f0-9]{64}$/i)
    const guild = await ask(
      'Test server ID (leave blank for all servers)',
      /^(\d{16,22})?$/,
    )
    if (guild) config.vars.TEST_GUILD = guild
    const database_name = await ask('D1 database name', /^[\w-]+$/)
    const database_id = await ask(
      'D1 database ID',
      /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i,
    )
    config.d1_databases = [{ binding: 'DB', database_name, database_id }]
    config.triggers = { crons: ['*/5 * * * *'] }
  }
  writeFileSync('wrangler.host.json', JSON.stringify(config, null, 2) + '\n')
  console.log(
    'Saved wrangler.host.json. Follow public/setup.txt for secrets and deployment.',
  )
} finally {
  input.close()
}
