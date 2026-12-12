import { readFileSync, existsSync } from 'node:fs'
const config = existsSync('wrangler.host.json')
  ? JSON.parse(readFileSync('wrangler.host.json', 'utf8')).vars
  : {}
const { DISCORD_ID, BOT_TOKEN, TEST_GUILD, MARKET_ENABLED } = {
  ...config,
  ...process.env,
}
if (!DISCORD_ID || !BOT_TOKEN)
  throw Error('Set DISCORD_ID and BOT_TOKEN in the shell.')
const option = (name, description, required = false, choices = []) => ({
  name,
  description,
  type: 3,
  required,
  choices: choices.map(([name, value]) => ({ name, value })),
})
const item = { ...option('item', 'Item name', true), autocomplete: true }
const commands = [
  ['item', 'Find an item and its components', [item]],
  ['drops', 'Find drop locations and chances', [item]],
  ['relic', 'Look up a relic and its rewards', [item]],
  [
    'link',
    'Save a PC profile shortcut for this server',
    [option('account', '24-character PC account ID', true)],
  ],
  ['unlink', 'Remove your saved profile from this server', []],
  ['wiki', 'Search the Warframe Wiki', [option('query', 'Search term', true)]],
  [
    'profile',
    'Look up a public player profile',
    [
      option(
        'username',
        'Player name or PC account ID. Omit for your saved profile.',
      ),
      option('view', 'Profile card', false, [
        ['Career', 'Career'],
        ['Current', 'Current loadout'],
        ['Most used', 'Most used'],
        ['Fashion', 'Fashion'],
      ]),
    ],
  ],
  [
    'market',
    'Check online platinum offers',
    [
      item,
      option('side', 'Show buyers or sellers', false, [
        ['Buyers', 'buy'],
        ['Sellers', 'sell'],
      ]),
      option('platform', 'Trading platform', false, [
        ['PC', 'pc'],
        ['PlayStation', 'ps4'],
        ['Xbox', 'xbox'],
        ['Switch', 'switch'],
      ]),
      { name: 'crossplay', description: 'Include crossplay', type: 5 },
      {
        name: 'rank',
        description: 'Exact rank',
        type: 4,
        min_value: 0,
        max_value: 99,
      },
    ],
  ],
  ['rotations', 'See the latest rotations and fissures', []],
  ['updates', 'Read the latest PC patch notes', []],
]
const url =
  'https://discord.com/api/v10/applications/' +
  DISCORD_ID +
  (TEST_GUILD ? '/guilds/' + TEST_GUILD : '') +
  '/commands'
for (const [name, description, options] of commands) {
  if (name === 'market' && MARKET_ENABLED !== 'true') continue
  const result = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: 'Bot ' + BOT_TOKEN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, description, options }),
  })
  if (!result.ok) throw Error(name + ' registration failed: ' + result.status)
  console.log('Registered /' + name)
}
