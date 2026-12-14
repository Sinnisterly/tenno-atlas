import { escape as e, platinum } from './shared'
const articles = [
  {
    id: 'capacity',
    name: 'Fit a build without wasting Forma',
    group: 'Modding',
    image: 'Steel Charge',
    match: /\bforma\b|reactor|catalyst|aura|polarity|steel charge|^mod$/i,
    lead: 'Check three things before you polarize a slot. How much capacity do you have, how much do you need, and which mods will stay in the build?',
    steps: [
      [
        'Start with capacity',
        'A regular rank 30 weapon has 30 points. An Orokin Catalyst doubles that to 60. Use an Orokin Reactor for a Warframe. Neither upgrade changes the cost printed on a mod.',
      ],
      [
        'Try another slot first',
        'A 9-drain mod costs 5 in a matching slot and 12 in a mismatched one. If a neutral slot is free, moving the mod there saves 3 points without using Forma.',
      ],
      [
        'Count the aura separately',
        'Auras give a Warframe capacity. An aura worth 7 adds 14 in a matching slot, 7 in a neutral slot and 5 in a mismatched slot. Check this slot before lowering the rank of another mod.',
      ],
      [
        'Spend Forma last',
        'For regular gear, wait until rank 30. Choose a polarity shared by the builds you actually use. Polarizing resets the item to rank 0. You will need to level it again.',
      ],
    ],
    tip: 'Try the change in the creator. Auto-polarize starts with the biggest savings and stops when the build fits. It does not spend Forma in the game.',
    action: ['#creator', 'Try the build creator'],
    sources: ['Polarity', 'Aura', 'Forma', 'Orokin Reactor', 'Orokin Catalyst'],
  },
  {
    id: 'damage',
    name: 'Which damage bonus helps this build?',
    group: 'Modding',
    image: 'Rifle Elementalist',
    match:
      /elementalist|merciless|serration|damage|status effect|heavy caliber/i,
    lead: 'A bonus can add to one group of stats and still multiply a different part of the damage calculation.',
    steps: [
      [
        'Choose a number to compare',
        'For a direct hit, start with the weapon’s base damage. For a damaging status effect, compare a single tick on the same enemy. Keep the hit location and active buffs the same.',
      ],
      [
        'Add bonuses in the same group',
        'Maxed Serration adds 165% base damage. Fully stacked Primary Merciless adds 360% to that same group. A base hit of 100 becomes 625 before other multipliers. With Merciless alone it would be 460.',
      ],
      [
        'Check what the multiplier affects',
        'Maxed Rifle Elementalist gives 90% status damage. With no other status damage bonus, a tick of 100 becomes 190. The initial hit stays the same. A build that rarely inflicts damaging status effects gains little from that bonus.',
      ],
      [
        'Compare active and inactive buffs',
        'A kill-triggered bonus may be down when you reach a boss. Check the first hit as well as the best case. The creator separates the status multiplier from direct hit damage.',
      ],
    ],
    tip: 'Status chance changes how often an effect starts. Status damage changes how hard a damaging effect ticks.',
    action: ['#items?q=Rifle%20Elementalist', 'Inspect Rifle Elementalist'],
    sources: ['Rifle Elementalist', 'Serration', 'Primary Merciless', 'Damage'],
  },
  {
    id: 'relics',
    name: 'Pick the right relic refinement',
    group: 'Farming',
    image: 'Lith A1 Intact',
    match: /relic|void traces|fissure|reactant|^((lith|meso|neo|axi) )/i,
    lead: 'Find the part you want in the reward list before spending Void Traces. A rarer refinement can hurt your odds for a common part.',
    steps: [
      [
        'Check the reward tier',
        'For a standard relic, the rare reward goes from 2% at Intact to 10% at Radiant. An individual common reward drops from about 25% to about 17%. Leave the relic Intact if you only want a common drop.',
      ],
      [
        'Coordinate before launching',
        'For a rare part, four players can bring the same Radiant relic. With four independent 10% rolls, the chance of seeing the rare part at least once is 1 minus 0.9 to the fourth power, or about 34%.',
      ],
      [
        'Finish the fissure',
        'Each player needs 10 Reactant. Check the counter before extraction or the end of an endless round. Players who open a relic can pick the same squad reward.',
      ],
    ],
    tip: 'You can collect Void Traces without equipping a relic, but you cannot select a relic reward that run.',
    action: ['#relic', 'Compare relic rewards'],
    sources: ['Void Relic', 'Void Fissure', 'Void Traces'],
  },
  {
    id: 'mastery',
    name: 'Find your next source of Mastery',
    group: 'Progression',
    image: 'Excalibur',
    match: /mastery|affinity|rank up|junction/i,
    lead: 'When your account rank stops moving, check which equipment ranks you have already earned.',
    steps: [
      [
        'Look for unfinished gear',
        'Open your in-game Profile and check Equipment. A standard weapon awards 100 Mastery per new rank, or 3,000 through rank 30. A Warframe awards 200 per rank, or 6,000 through rank 30.',
      ],
      [
        'Skip repeat ranks',
        'Leveling another copy of a mastered weapon gives no extra points for those ranks. The same applies after Forma. A distinct variant, such as a Prime, has its own progress.',
      ],
      [
        'Check the exceptions',
        'Some items can go past rank 30. New ranks on that gear can still award Mastery. Modular equipment such as a Zaw must be gilded before the ranks that count.',
      ],
    ],
    tip: 'Before selling a mastered weapon, check whether another Foundry recipe uses it as an ingredient.',
    action: ['#items', 'Browse equipment'],
    sources: ['Mastery Rank', 'Forma', 'Zaw'],
  },
  {
    id: 'lich',
    name: 'Solve a Kuva Lich’s Requiem sequence',
    group: 'Progression',
    image: 'Requiem Ultimatum',
    match: /kuva lich|requiem|parazon|oull|murmur/i,
    lead: 'Once you have a Lich, treat the three Parazon slots as an ordered code. A revealed symbol does not tell you where it belongs.',
    steps: [
      [
        'Reveal the symbols',
        'Run missions in territory controlled by your Lich. Use Mercy on Thralls to earn Murmurs. Check the Lich screen to see which Requiems you have identified.',
      ],
      [
        'Keep each confirmed slot',
        'Equip Requiem Mods on your Parazon. If the first symbol succeeds and the second fails, leave the first alone. Switch the second and third if you already know all three symbols. Oull can stand in for one unknown symbol.',
      ],
      [
        'Finish the confrontation',
        'Once you complete the sequence, follow the Lich to Saturn Proxima for the Railjack confrontation. Choose Vanquish if you want the weapon. Converting the Lich leaves you without its weapon.',
      ],
    ],
    tip: 'A wrong attempt can strengthen the Lich. If you are struggling, gather more Murmurs before testing another order.',
    action: ['#wiki?q=Requiem%20Mods', 'Look up Requiem Mods'],
    sources: ['Kuva Lich', 'Requiem Mods', 'Kuva Lich/Rewards'],
  },
  {
    id: 'arbitration',
    name: 'Keep an Arbitration squad alive',
    group: 'Farming',
    image: 'Vitus Essence',
    match: /arbitration|vitus essence|resurgence token/i,
    lead: 'The first target is often the drone hovering near the enemies you cannot hurt.',
    steps: [
      [
        'Check access and bring a backup',
        'Reach Pluto and complete the Eris Junction task to equip a Focus Lens. Bring a reliable weapon for Arbitration Shield Drones, even if you usually clear rooms with abilities.',
      ],
      [
        'Break the protection',
        'Look for enemies linked to a drone. Destroy the drone first, then clear the enemies it was protecting. Drones can drop Vitus Essence.',
      ],
      [
        'Recover a teammate',
        'Normal self-revives are disabled. After a teammate dies, collect Resurgence Tokens from drones. Players carrying a combined five tokens need to reach the Revive Tower together.',
      ],
    ],
    tip: 'Call out how many tokens you have. If one player has three and another has two, both should head to the tower.',
    action: ['#rotations', 'Check current missions'],
    sources: ['Arbitrations', 'Arbitration Shield Drone', 'Vitus Essence'],
  },
  {
    id: 'baro',
    name: 'Fund a Baro purchase with spare parts',
    group: 'Trading',
    image: 'Primed Continuity',
    match: /baro|ducats|void trader|primed continuity/i,
    lead: 'Baro asks for credits and usually Ducats. Check both costs before exchanging any Prime parts.',
    steps: [
      [
        'Make a shopping list',
        'Check Baro’s relay, departure timer and inventory. Add up the credit and Ducat costs of the items you want and subtract your balances.',
      ],
      [
        'Protect unfinished sets',
        'At a relay, review your spare Prime parts at a Ducat kiosk. Keep the last copy of any component you still need. Check the Market guide before trading away a scarce duplicate.',
      ],
      [
        'Compare the tradeoff',
        'Suppose two spare parts are worth 45 Ducats each. If you would trade one for 4 platinum and the other for 12 platinum, exchanging the first for Ducats gives up less trade value. Those numbers are examples, not live offers.',
      ],
    ],
    tip: 'Do the exchange in small batches. Stop as soon as you have enough for the purchase.',
    action: ['#rotations', 'See Baro’s inventory'],
    sources: ["Baro Ki'Teer", 'Ducats', 'Trading'],
  },
]
const url = (a) => '#wiki?guide=' + a.id
export function fieldGuides(
  host: HTMLElement,
  params: URLSearchParams,
  query: string,
  thumb,
) {
  const article = articles.find((a) => a.id === params.get('guide'))
  const card = (a) =>
    `<a class="guide-tile" href="${url(a)}">${thumb(a.image)}<div><small>${a.group}</small><h3>${e(a.name)}</h3><p>${e(a.lead)}</p></div></a>`
  if (article) {
    document.title = article.name + ' | Tenno Atlas'
    host.innerHTML = `<article class="lesson"><a class="gold" href="#wiki">← Guides and tips</a><header>${thumb(article.image)}<div><small>${article.group}</small><h2>${e(article.name)}</h2><p>${e(article.lead)}</p></div></header>
  ${article.steps.map(([name, text], i) => `<section><b>${i + 1}</b><div><h3>${e(name)}</h3><p>${e(text).replace(/(\d+) platinum/gi, (_, amount) => platinum(amount))}</p></div></section>`).join('')}
  <aside>${e(article.tip)}</aside><div class="actions"><a href="${article.action[0]}">${article.action[1]} →</a></div>
  <h3>Sources</h3><div class="citations">${article.sources.map((name) => `<a href="https://wiki.warframe.com/w/${encodeURIComponent(name.replaceAll(' ', '_'))}">${e(name)} ↗</a>`).join('')}</div></article>`
    return
  }
  const rows = query ? articles.filter((a) => a.match.test(query)) : articles
  if (!rows.length) return
  const panel = document.createElement('section')
  panel.className = 'tips-index'
  panel.innerHTML =
    '<h2>' +
    (query ? 'Related guides' : 'Guides and tips') +
    '</h2>' +
    (query
      ? ''
      : '<div class="tips-filter"><input type="search" aria-label="Filter guides" placeholder="Find a guide or topic"><select aria-label="Guide category"><option value="">All topics</option>' +
        [...new Set(rows.map((x) => x.group))]
          .map((x) => '<option>' + x + '</option>')
          .join('') +
        '</select></div>') +
    '<div class="lessons">' +
    rows.map(card).join('') +
    '</div>'
  if (query) host.querySelector('#guide')?.after(panel)
  else {
    host.prepend(panel)
    panel.oninput = () => {
      const q = panel.querySelector('input').value.toLowerCase().trim()
      const category = panel.querySelector('select').value
      const filtered = rows.filter(
        (x) =>
          (!category || x.group === category) &&
          [x.name, x.lead, ...x.sources, ...x.steps.flat(), x.tip]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      panel.querySelector('.lessons').innerHTML =
        filtered.map(card).join('') || '<p>No guide matches these filters.</p>'
    }
  }
}
