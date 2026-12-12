const schedules = {
  cetusCycle: { day: 6000, night: 3000 },
  cambionCycle: { fass: 6000, vome: 3000 },
  vallisCycle: { warm: 400, cold: 1200 },
  duviriCycle: { sorrow: 7200, fear: 7200, joy: 7200, anger: 7200, envy: 7200 },
}
// Advance a stale cycle from its reported boundary using WFCD's rotation lengths.
export function advanceCycles(data, now = Date.now()) {
  for (const [key, schedule] of Object.entries(schedules)) {
    const cycle = data[key]
    const states = Object.keys(schedule)
    if (!cycle || !states.includes(cycle.state)) continue
    let end = Date.parse(cycle.expiry)
    if (!Number.isFinite(end) || end > now) continue
    const period = Object.values(schedule).reduce((sum, n) => sum + n, 0) * 1000
    end += Math.floor((now - end) / period) * period
    while (end <= now) {
      cycle.state = states[(states.indexOf(cycle.state) + 1) % states.length]
      end += schedule[cycle.state] * 1000
    }
    cycle.expiry = new Date(end).toISOString()
    cycle.estimated = true
  }
  return data
}
