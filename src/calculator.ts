import { versionPattern } from './patches.ts'
export type Slot = {
  name: string
  rank: number
  match: boolean
  polarity?: string
}
export const polarities = [
  '',
  'madurai',
  'vazarin',
  'naramon',
  'zenurik',
  'unairu',
  'umbra',
  'universal',
]
export function basePolarity(x, i: number) {
  const value =
    i === 9
      ? Array.isArray(x.aura)
        ? x.aura[0]
        : x.aura
      : i === 8
        ? x.exilusPolarity
        : i < 8
          ? x.polarities?.[i]
          : ''
  return value === 'aura'
    ? 'universal'
    : polarities.includes(value)
      ? value
      : ''
}
export function polarityState(polarity: string | undefined, m) {
  if (!polarity || !m?.polarity) return ''
  if (polarity === 'universal') return m.polarity === 'umbra' ? '' : 'positive'
  return m.polarity === 'aura' || polarity === m.polarity
    ? 'positive'
    : 'negative'
}
export type Plan = {
  gear: string
  title: string
  about: string
  double: boolean
  stacked?: boolean
  patch?: string
  level?: number
  slots: Slot[]
}
export function newPlan(gear: string): Plan {
  return {
    gear,
    title: '',
    about: '',
    double: true,
    slots: Array.from({ length: 12 }, () => ({
      name: '',
      rank: 0,
      match: false,
    })),
  }
}
export function validPlan(b: any): b is Plan {
  return (
    b &&
    typeof b.gear === 'string' &&
    (b.patch === undefined ||
      (typeof b.patch === 'string' && versionPattern.test(b.patch))) &&
    (b.level === undefined ||
      (Number.isInteger(b.level) && b.level >= 0 && b.level <= 30)) &&
    (b.stacked === undefined || typeof b.stacked === 'boolean') &&
    b.gear.length > 0 &&
    b.gear.length <= 90 &&
    typeof b.title === 'string' &&
    b.title.length <= 80 &&
    typeof b.about === 'string' &&
    b.about.length <= 3000 &&
    typeof b.double === 'boolean' &&
    Array.isArray(b.slots) &&
    b.slots.length === 12 &&
    b.slots.every(
      (s) =>
        s &&
        typeof s.name === 'string' &&
        (s.polarity === undefined || polarities.includes(s.polarity)) &&
        s.name.length <= 100 &&
        Number.isInteger(s.rank) &&
        s.rank >= 0 &&
        s.rank <= 30 &&
        typeof s.match === 'boolean',
    )
  )
}
export const slotName = (i: number) =>
  i === 8
    ? 'Exilus'
    : i === 9
      ? 'Aura'
      : i >= 10
        ? 'Arcane ' + (i - 9)
        : 'Mod ' + (i + 1)
export function fits(x, m, i: number) {
  const frame = x.category === 'Warframes'
  const group = frame ? 'Warframe' : x.category
  if (i >= 10)
    return (
      (i === 10 || frame) &&
      m.category === 'Arcanes' &&
      [group + ' Arcane', x.type + ' Arcane'].includes(m.type)
    )
  if (m.category !== 'Mods' || m.drain == null || !m.ranks.length) return false
  if (i === 9 || m.compat === 'AURA')
    return frame && i === 9 && m.compat === 'AURA'
  if (i === 8 && (!m.exilus || group === 'Melee')) return false
  const tags = [
    x.name,
    x.name.replace(/ (Prime|Umbra)$/, ''),
    group.toUpperCase(),
  ]
  if (group === 'Primary')
    tags.push(x.type === 'Shotgun' ? 'Shotgun' : 'Rifle', x.type)
  if (group === 'Secondary') tags.push('Pistol', 'Secondary')
  if (group === 'Melee') tags.push('Melee')
  return tags.includes(m.compat)
}
export function capacity(m, s: Slot) {
  if (!m || m.category === 'Arcanes') return 0
  const cost = m.drain < 0 ? m.drain - s.rank : m.drain + s.rank
  if (s.polarity !== undefined) {
    const state = polarityState(s.polarity, m)
    if (!state) return cost
    if (state === 'negative')
      return cost < 0 ? -Math.floor(-cost * 0.8) : Math.ceil(cost * 1.25)
  } else if (!s.match) return cost
  return cost < 0 ? cost * 2 : Math.ceil(cost / 2)
}
const modifiers = [
  'Aim Glide/Wall Latch Duration', 'Gravity while Aim Gliding', 'Status Duration on Self',
  'Toxin Resistance', 'Radiation Resistance', 'Heat Resistance', 'Cold Resistance',
  'Electricity Resistance', 'Physical Damage Resistance', 'Ability Strength for your 4th Ability',
  'Mobility', 'Shield Recharge', 'Shield Recharge Delay', 'Casting Speed',
  'Parkour Velocity', 'Slide', 'Friction', 'Tau Resistance', 'Status Duration',
  'Weapon Recoil', 'Accuracy', 'Projectile Speed', 'Ammo Maximum', 'Zoom',
  'Heavy Attack Efficiency', 'Heavy Attack Wind Up Speed', 'Finisher Damage',
  'Blast Range', 'Chance to Resist Knockdown', 'Faster Knockdown Recovery',
]
const elements = ['Heat', 'Cold', 'Toxin', 'Electricity', 'Radiation', 'Corrosive', 'Magnetic']
const physical = ['Impact', 'Puncture', 'Slash']
const bonuses = [
  ...modifiers, ...physical, ...elements, 'Magazine Capacity', 'Reload Speed',
  'Damage',
  'Melee Damage',
  'Critical Chance',
  'Critical Damage',
  'Status Chance',
  'Status Damage',
  'Multishot',
  'Fire Rate',
  'Attack Speed',
  'Ability Strength',
  'Ability Duration',
  'Ability Efficiency',
  'Ability Range',
  'Health',
  'Energy Max',
  'Armor',
  'Shield Capacity',
  'Sprint Speed',
]
export function compute(
  x,
  b: Plan,
  mods: Map<string, any>,
  attack = x.attacks?.[0],
) {
  let left = (b.level ?? 30) * (b.double ? 2 : 1)
  const sums = new Map<string, number>(),
    skipped: string[] = [],
    notes: string[] = [],
    sets = new Map<string, number>()
  const family = new Set<string>()
  let stackable = false
  b.slots.forEach((s, i) => {
    if (!s.name) return
    const m = mods.get(s.name)
    const key =
      s.name === 'Galvanized Elementalist'
        ? 'Melee Elementalist'
        : s.name.replace(
            /^(Primed|Galvanized|Archon|Umbral|Sacrificial|Amalgam) /,
            '',
          )
    if (!m || !fits(x, m, i) || !m.ranks[s.rank] || family.has(key)) {
      notes.push(s.name + ' conflicts with this loadout.')
      return
    }
    family.add(key)
    left -= capacity(m, s)
    if (m.set) sets.set(m.set, (sets.get(m.set) || 0) + 1)
    const pending = []
    let conditional = false
    for (const line of m.ranks[s.rank]) {
      const stack = line.match(
        /^\+([\d.]+)% (Damage|Multishot|Status Chance) for [\d.]+s\. Stacks up to (\d+)x\.?$/,
      )
      if (stack) {
        stackable = true
        if (b.stacked) {
          sums.set(
            stack[2],
            (sums.get(stack[2]) || 0) + Number(stack[1]) * Number(stack[3]),
          )
          continue
        }
      }
      const radar = line.match(/^([+-][\d.]+)m (Enemy Radar|Loot Radar)$/)
      if (radar && !conditional && i < 9) {
        sums.set(radar[2], (sums.get(radar[2]) || 0) + Number(radar[1]))
        continue
      }
      const flat = line.match(/^(?:Warframe receives )?([+-][\d.]+) (Health|Energy|Shield Capacity|Armor|Health Regen\/s|Energy Regen\/s|Punch Through)$/)
      if (flat && !conditional && i < 9) {
        const key = 'flat ' + (flat[2] === 'Energy' ? 'Energy Max' : flat[2])
        sums.set(key, (sums.get(key) || 0) + Number(flat[1]))
        continue
      }
      const match = line.match(
        /^([+-][\d.]+)% (.+?)( \(x2 for (?:Bows|Heavy Attacks)\))?$/,
      )
      if (match?.[2] === 'Energy') match[2] = 'Energy Max'
      if (match?.[2] === 'to Parkour Velocity') match[2] = 'Parkour Velocity'
      if (!match || conditional || !bonuses.includes(match[2]) || i >= 9) {
        if (/:/.test(line)) conditional = true
        pending.push(line)
        continue
      }
      const k = match[2]
      sums.set(
        k,
        (sums.get(k) || 0) +
          Number(match[1]) *
            (match[3]?.includes('Bows') && x.type === 'Bow' ? 2 : 1),
      )
    }
    if (pending.length) skipped.push(s.name + ' · ' + pending.join(' '))
  })
  const pct = (k) => sums.get(k) || 0
  const mult = (k) => Math.max(0, 1 + pct(k) / 100)
  const stats: Record<string, number> = {}
  if (x.category === 'Warframes') {
    if (x.stats?.Sprint != null)
      stats.Sprint = x.stats.Sprint * mult('Sprint Speed')
    for (const k of ['Strength', 'Duration', 'Efficiency', 'Range'])
      stats[k + ' %'] = Math.max(0, 100 + pct('Ability ' + k))
    if (pct('Ability Strength for your 4th Ability'))
      stats['4th ability strength %'] = stats['Strength %'] + pct('Ability Strength for your 4th Ability')
    stats['Cost per 100 energy'] = Math.max(25, 200 - stats['Efficiency %'])
    for (const [name, k] of Object.entries({
      Health: 'Health',
      Energy: 'Energy Max',
      Armor: 'Armor',
      Shields: 'Shield Capacity',
    }))
      if (x.stats?.[name] != null) stats[name] = Math.max(0, x.stats[name] * mult(k) + pct('flat ' + k))
  } else if (x.stats?.Damage) {
    const base =
      Object.values<number>(attack?.damage || {}).reduce((a, v) => a + v, 0) ||
      x.stats.Damage
    const damage = attack?.damage || x.damage
    const physicalBonus = physical.reduce(
      (sum, type) => sum + (damage?.[type.toLowerCase()] || 0) * pct(type) / 100, 0,
    )
    const hit =
      (base + physicalBonus + base * elements.reduce((sum, k) => sum + pct(k), 0) / 100) *
      (1 + (pct('Damage') + pct('Melee Damage')) / 100)
    const chance =
      (attack?.crit ?? parseFloat(x.stats['Crit chance'])) *
      mult('Critical Chance')
    const crit =
      (attack?.mult ?? parseFloat(x.stats['Crit multiplier'])) *
      mult('Critical Damage')
    const projectiles = (x.projectiles || 1) * mult('Multishot')
    Object.assign(stats, {
      'Hit damage': hit,
      'Crit chance %': chance,
      'Crit multiplier': crit,
      'Status chance %':
        (attack?.status ?? parseFloat(x.stats['Status chance'])) *
        mult('Status Chance'),
      'Status damage ×': mult('Status Damage'),
      Multishot: projectiles,
      'Avg. attack': hit * (1 + (chance / 100) * (crit - 1)) * projectiles,
    })
    if (x.stats.Magazine > 0)
      stats.Magazine = Math.max(1, Math.round(x.stats.Magazine * mult('Magazine Capacity')))
    if (x.stats.Reload > 0 && mult('Reload Speed') > 0)
      stats['Reload (s)'] = x.stats.Reload / mult('Reload Speed')
    const speed = attack?.speed || x.stats['Fire rate']
    if (speed)
      stats['Attacks per sec'] =
        speed * mult(x.category === 'Melee' ? 'Attack Speed' : 'Fire Rate')
  }
  for (const key of ['Enemy Radar', 'Loot Radar'])
    if (pct(key)) stats[key + ' (m)'] = pct(key)
  for (const key of modifiers)
    if (!key.includes('4th Ability') && pct(key)) stats[key + ' %'] = pct(key)
  for (const key of ['Health Regen/s', 'Energy Regen/s', 'Punch Through'])
    if (pct('flat ' + key)) stats[key + ' bonus'] = pct('flat ' + key)
  if (left < 0)
    notes.push(
      'Over capacity by ' + -left + '. Lower a rank or match a polarity.',
    )
  return { stats, left, notes, skipped, sets, stackable }
}
