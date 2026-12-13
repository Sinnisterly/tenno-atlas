import { escape as e } from './shared'

export function activities(data, thumb, timer, live) {
  const shop = (name, price) =>
    `<a class="row entry" href="#wiki?q=${encodeURIComponent(name)}">${thumb(name)}<span>${e(name)}</span><b>${e(price)}</b></a>`
  function stages(x, title, requirement) {
    const missions = x?.variants?.length ? x.variants : x?.missions || []
    if (!missions.length || Date.parse(x.expiry) <= Date.now())
      return `<section class="panel dossier"><h2>${title}</h2>Mission details unavailable.</section>`
    return `<section class="panel dossier"><div class="operation"><span>${title} · ${e(x.faction)}</span><span>Ends in ${timer(x.expiry)}</span></div><h2>${e(x.boss)}</h2><p>${requirement} Use a rank 30 Warframe. At MR 30 or higher, a polarized frame also qualifies.</p>
 ${missions
   .map(
     (
       m,
       i,
     ) => `<div class="stage">${thumb(m.node?.split('(')[1]?.replace(')', '') || m.node, true)}<div><b>${i + 1}. ${e(m.missionType || m.type)} · ${e(m.node)}</b>
 <strong>${e([m.modifier, ...(m.requiredItems || []), m.archwingRequired ? 'Archwing required' : ''].filter(Boolean).join(' · '))}</strong>${m.modifierDescription ? '<p>' + e(m.modifierDescription) + '</p>' : ''}</div></div>`,
   )
   .join('')}
 <a class="gold" href="https://wiki.warframe.com/w/${title.replace(' ', '_')}#Mechanics">Mission rules ↗</a></section>`
  }
  const sp = data.steelPath,
    baro = data.voidTrader,
    arb = data.arbitration
  const reward = (x) => shop(x.name, x.cost + ' Steel Essence')
  const open =
    arb &&
    !arb.expired &&
    arb.type !== 'Unknown' &&
    Date.parse(arb.expiry) > Date.now()
  const stock = live ? baro.inventory || [] : []
  const offers = stock.map((x) =>
    shop(
      x.item,
      x.ducats +
        ' ducats · ' +
        Number(x.credits).toLocaleString('en-US') +
        ' credits',
    ),
  )
  return `<div class="activity-grid">
 ${stages(data.sortie, 'Sortie', 'Reach MR 5, finish The War Within and clear Oro on Earth.')}
 ${stages(data.archonHunt, 'Archon Hunt', 'Complete Veilbreaker.')}
 <section class="panel dossier" id="trader" tabindex="-1"><small>${e(baro.location)} · ${live ? 'Departs' : 'Arrives'} in ${timer(live ? baro.expiry : baro.activation)}</small><h2>Baro Ki'Teer</h2>
 ${offers.length ? offers.slice(0, 4).join('') + (offers.length > 4 ? '<details id="stock"><summary>Show ' + (offers.length - 4) + ' more offers</summary>' + offers.slice(4).join('') + '</details>' : '') : 'Inventory is unavailable.'}</section>
 <section class="panel dossier"><small>Teshin · ${sp?.expiry ? timer(sp.expiry) : ''}</small><h2>Steel Path Honors</h2>
 ${sp?.currentReward ? reward(sp.currentReward) : 'Weekly reward unavailable.'}
 <h3>Regular stock</h3>${(sp?.evergreens || []).slice(0, 3).map(reward).join('')}
 <details id="steel"><summary>Full stock and weekly rotation</summary>${(sp?.evergreens || []).slice(3).map(reward).join('')}<h3>Rotation order</h3>${(sp?.rotation || []).map(reward).join('')}</details></section>
 <section class="panel dossier"><small>Hourly mission${open ? ' · Ends in ' + timer(arb.expiry) : ''}</small><h2>Arbitrations</h2><strong>${open ? e(arb.node + ' · ' + arb.type + ' · ' + arb.enemy) : 'Current mission unavailable'}</strong>
 <p>Reach Pluto and complete the Eris Junction task to equip a Focus Lens. Destroy Arbitration Shield Drones first. They protect nearby enemies and can drop Vitus Essence.</p>
 <p>For farming, try Defense, Mirror Defense or Interception on small maps. Trade 25 Vitus Essence for 10,000 Kuva at the Arbiters of Hexis.</p>
 <a class="gold" href="https://docs.google.com/document/d/14yAA4rv82MVjDJKasm70oL_peegCHPQioDeMGdvf4DM/">Farming guide by Geek and Diza ↗</a></section>
 <section class="panel dossier" id="circuit" tabindex="-1"><small>Duviri</small><h2>The Circuit</h2>${(data.duviriCycle?.choices || []).map((x) => '<h3>' + (x.category === 'hard' ? 'Steel Path · Incarnon adapters' : 'Normal · Warframes') + '</h3><div class="actions">' + x.choices.map((n) => '<a href="#wiki?q=' + encodeURIComponent(n) + '">' + e(n) + '</a>').join('') + '</div>').join('')}</section>
 </div>`
}
