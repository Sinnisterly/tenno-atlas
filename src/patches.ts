export const versionPattern = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/
export type Timeline = [string, string][]
let dates: Timeline = []
export async function loadPatches() {
  if (!dates.length)
    try {
      const data = await (await fetch('./data/patches.json')).json()
      if (Array.isArray(data))
        dates = data.filter(
          ([v, d]) => versionPattern.test(v) && /^\d{4}-\d\d-\d\d$/.test(d),
        )
    } catch {}
  return dates
}
export const currentPatch = () => dates[0]?.[0]
export function atDate(day: string, calendar = dates) {
  if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return ''
  const hit = calendar.find(([, d]) => d <= day)
  if (!hit) return ''
  const sameDay = calendar.filter(([, d]) => d === day)
  return sameDay.length > 1 && hit[1] === day
    ? hit[0].split('.').slice(0, 2).join('.') + '.x'
    : hit[0]
}
export function patchLabel(v?: string) {
  return v && (versionPattern.test(v) || /^\d+\.\d+\.x$/.test(v))
    ? 'PC ' + v
    : 'Patch unknown'
}
