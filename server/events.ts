export function events(config, world, notes, now) {
  const result = []
  const baro = world?.voidTrader
  if (
    config.baro &&
    baro &&
    Date.parse(baro.activation) <= now &&
    Date.parse(baro.expiry) > now
  )
    result.push([
      'baro',
      baro.activation,
      'Baro Ki’Teer',
      baro.location,
      'Departs <t:' + Math.floor(Date.parse(baro.expiry) / 1000) + ':R>',
    ])
  if (config.updates && notes) {
    const stop = notes.findIndex((n) => n.url === config.patch)
    for (const note of notes.slice(0, stop < 0 ? 1 : stop).reverse())
      result.push(['updates', note.url, note.title, 'PC patch notes', ''])
  }
  const archon = world?.archonHunt
  const acts = world?.nightwave?.activeChallenges?.filter(
    (x) =>
      !x.isDaily &&
      Date.parse(x.expiry) > now &&
      Date.parse(x.activation) >= Date.parse(archon?.activation) - 3600000,
  )
  if (
    config.weekly &&
    acts?.length &&
    Date.parse(archon.activation) > config.since &&
    Date.parse(archon.activation) <= now &&
    Date.parse(archon.expiry) > now
  )
    result.push([
      'weekly',
      archon.activation,
      'Weekly reset',
      archon.boss,
      acts.map((x) => x.desc).join('\n'),
    ])
  return result
}
