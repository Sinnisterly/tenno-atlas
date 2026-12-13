import { escape as e, art } from './shared.ts'

export function stacking(name: string) {
  if (/^(Rifle|Shotgun|Pistol|Melee|Galvanized) Elementalist$/.test(name))
    return [
      'Multiplicative',
      'Status damage',
      'Multiplies damage from damaging status effects after faction bonuses. Adds to other status damage bonuses. It does not change the initial hit or status chance.',
      'At max rank, a 100 damage tick becomes ' +
        (name === 'Galvanized Elementalist' ? 180 : 190) +
        ' with no other status damage bonus.',
    ]
  if (
    /^(Serration|Heavy Caliber|Hornet Strike|Magnum Force|Point Blank|Primed Point Blank|Pressure Point|Primed Pressure Point|Spoiled Strike|Primary Merciless|Secondary Merciless|Primary Deadhead|Secondary Deadhead|Primary Dexterity|Secondary Dexterity)$/.test(
      name,
    )
  )
    return [
      'Additive',
      'Base damage',
      'Add the active weapon damage bonuses together before multiplying by elemental and faction bonuses.',
      'Serration (+165%) and fully stacked Primary Merciless (+360%) give 6.25× base damage together.',
    ]
  if (
    /^(Primed )?(Bane|Smite|Expel|Cleanse) of (Grineer|Infested|Corpus|Corrupted|Orokin|The Murmur)$/.test(
      name,
    )
  )
    return [
      'Multiplicative',
      'Faction damage',
      'Multiplies the hit against the named faction. Adds to other faction bonuses such as Roar. Some damaging status effects apply this bonus twice.',
    ]
  if (
    [
      'Venom Dose',
      'Smite Infusion',
      'Shock Trooper',
      'Fireball Frenzy',
      'Freeze Force',
    ].includes(name)
  )
    return [
      'Additive',
      'Elemental damage',
      'Adds ' +
        {
          'Venom Dose': 'Corrosive',
          'Smite Infusion': 'Radiation',
          'Shock Trooper': 'Electricity',
          'Fireball Frenzy': 'Heat',
          'Freeze Force': 'Cold',
        }[name] +
        ' damage alongside elemental mods. Ability Strength scales the bonus.',
    ]
  if (
    [
      'Condition Overload',
      'Galvanized Aptitude',
      'Galvanized Savvy',
      'Galvanized Shot',
    ].includes(name)
  )
    return [
      'Conditional',
      'Status types',
      'The bonus depends on the distinct status effects on the enemy. Check the attack type before applying it. Direct hits and radial damage can behave differently.',
    ]
}
export function mechanics(name: string) {
  const rule = stacking(name)
  if (!rule) return ''
  const [kind, group, why, example] = rule
  return (
    '<div class="stacking"><strong>' +
    kind +
    ' · ' +
    group +
    '</strong><p>' +
    why +
    '</p>' +
    (example ? '<p>' + example + '</p>' : '') +
    '<a class="gold" href="https://wiki.warframe.com/w/' +
    encodeURIComponent(name.replaceAll(' ', '_')) +
    '#Notes">Wiki notes ↗</a></div>'
  )
}
export function facts(stats) {
  return (
    '<dl class="statline">' +
    Object.entries(stats || {})
      .filter(
        ([, v]) => v != null && v !== '' && !/NaN|undefined/.test(String(v)),
      )
      .map(
        ([k, v]) =>
          '<div><dt>' +
          e(k) +
          '</dt><dd>' +
          e(typeof v === 'number' ? Number(v.toFixed(2)) : v) +
          '</dd></div>',
      )
      .join('') +
    '</dl>'
  )
}
export function attacks(x) {
  if (!x.attacks?.length) return ''
  return (
    '<details><summary>Attack modes (' +
    x.attacks.length +
    ')</summary>' +
    x.attacks
      .map(
        (a) =>
          '<h3>' +
          e(a.name) +
          '</h3>' +
          facts({
            'Crit %': a.crit,
            'Crit multiplier': a.mult,
            'Status %': a.status,
            ...a.damage,
          }),
      )
      .join('') +
    '</details>'
  )
}
export function overview(x) {
  if (!x) return ''
  const ranks = x.ranks || []
  const last = ranks.length - 1
  const selectable = x.category === 'Mods' && last > 0
  const cost = (i) => x.drain == null ? '' : x.drain < 0 ? '+' + (-x.drain + i) : x.drain + i
  const costLabel = x.drain == null ? '' : x.drain < 0 ? 'Capacity' : 'Drain'
  const rankLine = (i) =>
    '<b>' +
    i +
    '</b><span>' +
    ranks[i].map(e).join('<br>') +
    '</span><b>' +
    cost(i) +
    '</b>'
  return (
    (last >= 0
      ? '<section class="panel dossier">' +
        facts({
          Fits: x.compat || x.type,
          Rarity: x.rarity,
          Polarity: x.polarity,
          Set: x.set,
          Slot: x.exilus ? 'Exilus' : null,
        }) +
        '<div class="rank-effect"><h3>Rank ' +
        last +
        '</h3><p>' +
        ranks[last].map(e).join('<br>') +
        '</p></div>' +
        (mechanics(x.name) || '<div class="wiki-stacking"></div>') +
        '<details><summary>All ranks' +
        (x.drain != null ? ' and capacity' : '') +
        '</summary>' +
        (selectable
          ? '<div class="rank-head"><span>Rank</span><span>Effect</span><span>' +
            costLabel +
            '</span></div>'
          : '') +
        ranks
          .map((_, i) => selectable
            ? `<button type="button" class="rankline" aria-pressed="${i === last}" aria-label="Preview rank ${i}, ${e(ranks[i].join(', '))} ${costLabel} ${cost(i)}">${rankLine(i)}</button>`
            : '<div class="rankline">' + rankLine(i) + '</div>',
          )
          .join('') +
        '</details></section>'
      : '') +
    (x.stats
      ? '<section class="panel dossier"><h3>Base stats</h3>' +
        facts(x.stats) +
        facts(x.damage) +
        attacks(x) +
        (x.abilities
          ? '<div class="passive" data-frame="' +
            e(x.name) +
            '">' +
            (x.passive ? '<h3>Passive</h3><p>' + e(x.passive) + '</p>' : '') +
            '</div>'
          : '') +
        (x.abilities || [])
          .map(
            ([name, description, image]) =>
              '<div class="ability">' +
              (image
                ? '<img class="thumb" alt="" src="' + e(art(image)) + '">'
                : '') +
              '<div><b>' +
              e(name) +
              '</b><p>' +
              e(description) +
              '</p></div></div>',
          )
          .join('') +
        '</section>'
      : '')
  )
}
