import { community } from './community.ts'
import { atDate } from './patches.ts'
const published: Record<string, string> = {
  'https://www.youtube.com/watch?v=5Ql-3xog6dg': '2026-12-11',
  'https://www.youtube.com/watch?v=DK-TO4AO96o': '2025-11-14',
  'https://simarislabs.com/builds/Lz2yTBwEKo': '2026-11-11',
}
// Page creation and revision dates from the author's build index.
const collections = [
  ['Titania', 'Titania', 5, '02-03', '09-07'],
  ['Saryn', 'Saryn', 7, '02-03', '09-07'],
  ['Uriel', 'Uriel', 1, '02-03', '09-07'],
  ['Volt', 'Volt', 10, '02-03', '09-07'],
  ['Sevagoth', 'Sevagoth', 4, '02-03', '09-07'],
  ['Mesa', 'Mesa', 4, '02-02', '09-07'],
  ['Torid', 'torid', 2, '03-09', '03-09'],
  ['Mirage', 'mirage', 7, '02-02', '06-15'],
  ['Wisp', 'wisp', 4, '02-03', '06-12'],
  ['Khora', 'khora', 4, '02-02', '06-14'],
  ['Gyre', 'gyre', 4, '02-01', '06-07'],
  ['Xaku', 'xaku', 2, '02-03', '06-12'],
  ['Nova', 'nova', 3, '02-02', '06-14'],
  ['Gauss', 'gauss', 5, '02-01', '06-07'],
  ['Caliban', 'Caliban', 2, '01-31', '11-16'],
  ['Burston', 'burston', 2, '02-24', '07-16'],
  ['Nekros', 'Nekros', 2, '02-02', '09-07'],
  ['Hildryn', 'Hildryn', 3, '02-01', '11-14'],
  ['Ocucor', 'ocucor', 2, '03-24', '03-24'],
  ['Voruna', 'Voruna', 4, '02-03', '09-07'],
  ['Wukong', 'wukong', 3, '02-02', '06-13'],
  ['Panzer Vulpaphyla', 'vulpaphyla-panzer', 3, '02-15', '06-07'],
  ['Dual Toxocyst', 'doubles-toxocyste', 2, '03-21', '03-21'],
  ['Cedo', 'cedo', 2, '02-24', '02-24'],
] as const
// Curated links. Votes are observations from public Overframe pages, not live totals.
export const reviewed = 'Dec 11, 2026'
function guide(
  item: string,
  title: string,
  creator: string,
  style: string,
  forma: number | null,
  path: string,
  votes?: number,
  posted = published[path],
  updated?: string,
) {
  const url = path.startsWith('https://')
    ? path
    : 'https://overframe.gg/build/' + path
  const host = new URL(url).hostname
  const source =
    host === 'overframe.gg'
      ? 'Overframe'
      : host === 'www.youtube.com'
        ? 'YouTube'
        : host === 'pandaahh.com'
          ? 'Pandaahh'
          : 'Simaris Labs'
  return {
    item,
    title,
    creator,
    style,
    forma,
    url,
    source,
    votes,
    posted,
    updated,
    get patch() {
      return atDate(posted)
    },
  }
}
export const guides = [
  guide(
    'Uriel',
    'Fire and Brimstone',
    'ninjase',
    'Hybrid',
    5,
    '935570/uriel/fire-and-brimstone-uriel-hybrid-nuke-and-weapon-platform/',
    1863,
  ),
  guide(
    'Brysko',
    'Sentient encounters',
    'iFlynn',
    'Survival',
    null,
    'https://www.youtube.com/watch?v=5Ql-3xog6dg',
  ),
  guide(
    'Wisp Prime',
    'Mote support',
    'ninjase',
    'Support',
    4,
    '511107/wisp-prime/',
    156,
  ),
  guide(
    'Nataruk',
    'Starting Steel Path',
    'GrainedLotus515',
    'Steel Path',
    0,
    '628869/nataruk/starter-steel-path-nataruk/',
    0,
  ),
  guide(
    'Kullervo Prime',
    'Steel Path setup',
    'JörmungandrNiflheim',
    'Steel Path',
    6,
    '1097008/kullervo-prime/kullervo-prime-sp/',
  ),
  guide(
    'Mesa Prime',
    'Point and shoot',
    'Sygnano',
    'General use',
    null,
    'https://simarislabs.com/builds/Lz2yTBwEKo',
  ),
  guide(
    'Laetum',
    'Noncritical damage',
    'ninjase',
    'Steel Path',
    6,
    '315005/laetum/',
    4460,
  ),
  guide(
    'Volt',
    'Starter progression',
    'matador1',
    'Beginner',
    0,
    '1090521/volt/',
    2,
  ),
  guide(
    'Khora Prime',
    'Endurance and loot',
    'ninjase',
    'Farming',
    3,
    '357969/khora-prime/thunderdome-khora-steel-path-endurance-survival-and-looting/',
    3733,
  ),
  guide(
    'Revenant Prime',
    'Mesmer Skin and Reave',
    'ninjase',
    'Survival',
    5,
    '374539/revenant-prime/the-lich-king-revenant-general-use-endurance-steel-path-mesmer-tank-and-one-shot-reave/',
    4506,
  ),
  guide(
    'Rain & Shine',
    'Steel Path setup',
    'mattias6',
    'Steel Path',
    4,
    '1097545/rain-shine/',
    0,
  ),
  guide(
    'Vondar',
    'Fornax loadout',
    'drayth_drake',
    'General use',
    5,
    '1097395/vondar/',
    0,
  ),
  guide(
    'Nekros Prime',
    'Farming guide',
    'frederic104',
    'Farming',
    1,
    '1019660/nekros-prime/freds-nekros-farming-guide/',
  ),
  guide(
    'Volt Prime',
    'Eidolon hunts',
    'TDoooG_G',
    'Eidolons',
    6,
    '59808/volt-prime/eidolon-dps/',
    524,
  ),
  guide(
    'Scyotid',
    'The Spider Queen',
    'sirianblackheart',
    'General use',
    5,
    '938817/scyotid/scyotid-the-spider-queen/',
  ),
  guide(
    'Spinnerex',
    'General setup',
    'justin769',
    'General use',
    5,
    '1082116/spinnerex/spinnerex-general/',
  ),
  guide(
    'Diriga',
    'Status primer',
    'peacemaker51',
    'Support',
    2,
    '1093917/diriga/diriga-primer/',
    0,
  ),
  guide(
    'Nataruk',
    'Critical bleed',
    'itz.vyx',
    'Steel Path',
    4,
    '1062613/nataruk/nataruk-perfect-execution-critical-bleed-steel-path/',
  ),
  guide(
    'Wisp Prime',
    'Nourish for endurance',
    'ninjase',
    'Steel Path',
    5,
    '511102/wisp-prime/',
    2226,
  ),
  guide(
    'Volt',
    'Budget mods',
    'ELTip0',
    'Beginner',
    null,
    'https://www.youtube.com/watch?v=DK-TO4AO96o',
  ),
  guide(
    'Uriel',
    'Fast room clearing',
    'BROWN787791',
    'Steel Path',
    5,
    '1042030/uriel/uriel-fly-fast-nuke-rooms-steel-path-build/',
    0,
  ),
  guide(
    'Rauta Prime',
    'Four Forma setup',
    'Spectre_SF',
    'General use',
    4,
    '1097106/rauta-prime/rauta-prime-build/',
  ),
  guide(
    'Vitrica Prime',
    'One Forma setup',
    'Spectre_SF',
    'General use',
    1,
    '1097110/vitrica-prime/vitrica-prime-build/',
  ),
  guide(
    'Brysko',
    'Corecracker damage',
    'ninjase',
    'General use',
    5,
    '1097210/brysko/',
  ),
  guide(
    'Nekros Prime',
    'Roar and Desecrate',
    'HEKPYTO',
    'Farming',
    6,
    '1089378/nekros-prime/nekros-prime-roar-desecrate-steel-path-level-cap-farm/',
  ),
  ...collections.map(([name, slug, count, created, updated]) =>
    guide(
      name,
      count === 1 ? 'Single build' : count + ' builds',
      'Pandaahh',
      'Collection',
      null,
      'https://pandaahh.com/warframe/en/builds/' + slug,
      undefined,
      '2026-' + created,
      '2026-' + updated,
    ),
  ),
  ...community.map(([item, creator, forma, style, path, focus]) =>
    guide(item, focus || style, creator, style, forma, path),
  ),
]
export function gearDirectory(name: string, category: string) {
  if (
    ![
      'Warframes',
      'Primary',
      'Secondary',
      'Melee',
      'Sentinels',
      'Pets',
      'Archwing',
      'Arch-Gun',
      'Arch-Melee',
      'SentinelWeapons',
    ].includes(category)
  )
    return ''
  return '#builds?' + new URLSearchParams({ item: name })
}
export function matchGear(gear: string[]) {
  const matches = gear.filter((name) => guides.some((g) => g.item === name))
  return matches.length
    ? '#builds?' + new URLSearchParams(matches.map((name) => ['item', name]))
    : ''
}
export function selectGuides(
  params: URLSearchParams,
  types: Map<string, string>,
  saved: Set<string>,
) {
  const items = params.getAll('item')
  const words = (params.get('q') || '').toLowerCase().trim().split(/\s+/)
  const result = guides.filter((g) => {
    const search = [g.item, g.title, g.creator, g.style, g.source]
      .join(' ')
      .toLowerCase()
    return (
      (!items.length || items.includes(g.item)) &&
      words.every((w) => search.includes(w)) &&
      (!params.get('type') || types.get(g.item) === params.get('type')) &&
      (!params.get('style') || g.style === params.get('style')) &&
      (!params.get('source') || g.source === params.get('source')) &&
      (!params.get('patch') ||
        (params.get('patch') === 'unknown'
          ? !g.patch
          : g.patch.split('.')[0] === params.get('patch'))) &&
      (!params.get('max') ||
        (g.forma != null && g.forma <= Number(params.get('max')))) &&
      (!params.has('saved') || saved.has(g.url))
    )
  })
  switch (params.get('sort')) {
    case 'recent':
      return result.sort((a, b) =>
        (b.posted || '').localeCompare(a.posted || ''),
      )
    case 'forma':
      return result.sort(
        (a, b) => (a.forma ?? Infinity) - (b.forma ?? Infinity),
      )
    case 'name':
      return result.sort((a, b) => a.item.localeCompare(b.item))
    case 'votes':
      return result.sort((a, b) => (b.votes ?? -1) - (a.votes ?? -1))
    case 'creator':
      return result.sort((a, b) => a.creator.localeCompare(b.creator))
    default:
      return result
  }
}
