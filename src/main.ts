import {summary, analyticsPanel} from './analytics'
import '@fontsource/barlow-semi-condensed/latin-600.css'
import '@fontsource/barlow-semi-condensed/latin-700.css'
import '@fontsource/source-sans-3/latin-400.css'
import '@fontsource/source-sans-3/latin-600.css'
import './style.css'
import './directory.css'
import { marketMatches, mergeTrades, type Quote } from './market'
import { browse, quotePanel, priceLabel } from './market-view'
import { priceBand } from './prices'
import './utility.css'
import './workshop.css'
import './mod-card.css'
import './hints.css'
import './atlas.css'
import './arsenal.css'
import './motion.css'
import './planner.css'
import { setupTools } from './tools'
import { readBook, byCode, relicURL, levels as refinements } from './relics'
import { installHints } from './hints'
import { modCard, inspectMod, bindPreview } from './mod-card'
import { fieldGuides } from './field-guides'
import { loadPatches } from './patches'
import { activities } from './activities'
import { overview } from './mechanics'
import { profileUrl, readProfile } from './direct-profile'
import { directory } from './builds'
import { matchGear, gearDirectory } from './guides'
import { guide, wikiTitles, passive } from './guide'
import {
  Search,
  Globe2,
  Sun,
  Moon,
  Snowflake,
  Flame,
  Wind,
  Orbit,
  ArrowUpRight,
  ArrowRight,
  Clock3,
  RefreshCw,
  Newspaper,
  ChevronRight,
  UserRound,
  Layers,
  Bookmark, BookmarkCheck, Volume2, VolumeX, X, Target, Check, Pencil, ArrowLeft,
  createIcons,
} from 'lucide'
import {
  art,
  platinum,
  cycles,
  escape as e,
  findItems,
  findLogin,
  slots,
  wiki,
  cardQuery,
} from './shared'
import { admin } from './settings'
const main = document.querySelector('main')
const icons = () =>
  createIcons({
    icons: {
      Bookmark, BookmarkCheck, Volume2, VolumeX, X, Target, Check, Pencil, ArrowLeft,
      Search,
      Globe2,
      Sun,
      Moon,
      Snowflake,
      Flame,
      Wind,
      Orbit,
      ArrowUpRight,
      ArrowRight,
      Clock3,
      RefreshCw,
      Newspaper,
      ChevronRight,
      UserRound,
      Layers,
    },
  })
const icon = (name: string) => '<i data-lucide="' + name + '"></i>'
const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
let marketEnabled = false
let guideOnly = false
let playerBuilds = false

const modIndex = new Map()
const images = new Map<string, string>()
const places = new Map<string, string>()
let releases = []
function whatsNew() {
  if (!releases.length) return ''
  const latest = releases[0]
  return (
    '<section class="fresh">' +
    section(
      'newspaper',
      'What’s New',
      '<a class="gold" href="' +
        e(latest.url) +
        '">' +
        e(latest.release) +
        ' ↗</a>',
    ) +
    '<div class="fresh-list">' +
    releases
      .filter((x) => x.release === latest.release)
      .map(
        (x) =>
          '<a data-gear="' + e(x.name) + '" href="' +
          link('items', x.name) +
          '">' +
          thumb(x.name) +
          '<span>' +
          e(x.name) +
          '</span></a>',
      )
      .join('') +
    '</div></section>'
  )
}
function normalize(s: string) {
  return s
    .replace(/_/g, ' ')
    .replace(/\band\b/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}
function official(record) {
  if (!record?.how) return ''
  return (
    '<aside class="panel acquisition"><small>How to get ' +
    e(record.name) +
    '</small><p>' +
    e(record.how) +
    '</p><a class="gold" href="' +
    e(record.source) +
    '">Official patch notes ↗</a></aside>'
  )
}
async function recordFor(row) {
  return (await (await fetch('./data/' + row[2] + '.json')).json()).find(
    (x) => x.name === row[0],
  )
}
function itemArt(name: string, file: string) {
  return file === 'blueprint.png'
    ? images.get(name.replace(/ Blueprint$/, '')) || file
    : file
}
function thumb(name, location = false) {
  const place = name.split('/')[0].split(',')[0]
  const item =
    images.get(name) ||
    images.get(name.replace(/ Relic.*$/, ' Intact')) ||
    images.get(name.replace(/ Set$/, ''))
  const url = (location && places.get(place)) || (item && art(itemArt(name, item)))
  const rarity = !location && modIndex.get(name)?.rarity
  return url
    ? '<img class="thumb' +
        (rarity ? ' mod-icon ' + e(rarity) : '') +
        '" alt="" loading="lazy" src="' +
        e(url) +
        '">'
    : '<span class="thumb">' + icon(location ? 'orbit' : 'layers') + '</span>'
}
document.addEventListener(
  'error',
  (event) => {
    const el = event.target
    if (el instanceof HTMLImageElement && el.closest('.platinum')) el.replaceWith('pt')
    if (el instanceof HTMLImageElement && el.classList.contains('thumb')) {
      const fallback = document.createElement('span')
      fallback.className = 'thumb missing'
      fallback.setAttribute('aria-hidden', 'true')
      el.replaceWith(fallback)
    }
  },
  true,
)
let lastProfile: { id: string; expires: number; value: any }
let cardUrl = ''
export async function api(path, options = {}) {
  const r = await fetch(base + '/api/' + path, options)
  if (!r.headers.get('content-type')?.includes('json'))
    throw Error('The lookup service is unavailable.')
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Request failed.')
  return data
}
const $ = (selector: string) => document.querySelector<any>(selector)
const link = (page, q = '') =>
  '#' + page + (q ? '?q=' + encodeURIComponent(q) : '')
const empty = (s) => '<p class="empty">' + e(s) + '</p>'
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : 'Unknown')
let index = [],
  trades = [],
  page = '',
  query = '',
  version = 0
let params = new URLSearchParams()
const help = {
  home: 'Search by item, mod or relic name. Select a world timer to see its cycle.',
  items: 'Select a component to find its blueprint, drop chances and mission rotations. Mods have a rank slider.',
  builds: 'Filter guides by patch and Forma. A star saves a favorite in this browser. Estimated patches use the original post date.',
  relic: 'Search by era and code, such as Axi A1. Switch refinement levels to compare reward chances.',
  rotations: 'Check mission restrictions before choosing your loadout. Times marked ≈ are estimates. Scroll down for trader stock.',
  wiki: 'Search for a specific item or filter the guides by topic. A mod’s stacking notes explain which damage bonuses add or multiply.',
  market: 'Analytics shows recent bids and asks. WFInfo shows averages. Samples are individual orders or medians from the past week. Check listings before trading.',
  profile: 'Enter a PC account ID or choose your game log. The log stays on your device. Only the ID is needed for a lookup.',
  updates: 'Open a summary to read the full PC patch notes. Check the version when comparing older builds.',
  discord: 'The website works without Discord. The setup guide covers bot registration, server alerts and self-hosting.',
}
const pages = {
  home: 'Overview',
  items: 'Items',
  builds: 'Builds',
  relic: 'Relics',
  rotations: 'Rotations',
  wiki: 'Wiki',
  market: 'Market',
  profile: 'Profiles',
  updates: 'Patch notes',
}
const fromForm = (form) => new URLSearchParams(new FormData(form) as any)
const searchBox = (hint = 'Search items, relics, mods...') =>
  `<form id="search" autocomplete="off">${icon('search')}<input aria-label="Search" name="q" placeholder="${hint}" value="${e(query)}" required maxlength="110"><button title="Search" aria-label="Search">${icon('arrow-right')}</button><div id="suggest"></div></form>`
function wireSearch() {
  const form = $('#search')
  if (!form) return
  const input = form.elements.q
  let timerId: number
  let pending: AbortController
  const cancel = () => {
    clearTimeout(timerId)
    pending?.abort()
  }
  input.addEventListener('blur', cancel)
  const box = form.querySelector('#suggest')
  form.addEventListener('keydown', (ev) => {
    if (ev.isComposing || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return
    const field = ev.target === input
    if (!field && !box.contains(ev.target)) return
    if (ev.key === 'Escape') {
      if (!field) input.focus()
      cancel()
      box.replaceChildren()
      return
    }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    if (field && !box.childElementCount && input.value.trim()) input.oninput()
    if (!box.childElementCount) return
    ev.preventDefault()
    const down = ev.key === 'ArrowDown'
    const next = down
      ? field ? box.firstElementChild : ev.target.nextElementSibling
      : field ? box.lastElementChild : ev.target.previousElementSibling
    if (next) next.focus()
    else input.focus()
  })
  const target = ['profile', 'market', 'wiki', 'relic'].includes(page)
    ? page
    : 'items'
  input.oninput = () => {
    cancel()
    const q = input.value.trim()
    const list = target === 'market' ? trades : index
    if (!q || target === 'profile') {
      box.innerHTML = ''
      return
    }
    const local = target === 'market' ? marketMatches(trades,q).slice(0,6) : findItems(
      list,
      target === 'wiki' ? normalize(q) : q,
      target === 'relic' ? 'Relics' : '',
    ).slice(0, 6)
    function show(rows) {
      box.innerHTML = rows
        .slice(0, 6)
        .map(
          ([name, type]) =>
            `<a href="${link(target==='items' && type==='Relics'?'relic':target, name)}">${thumb(name)}<b>${e(name)}</b><small>${e(target === 'market' ? 'Market' : type)}</small></a>`,
        )
        .join('')
      if (document.querySelector('#suggest i')) icons()
    }
    show(local)
    if(target==='relic'&&!local.length){box.innerHTML='<a href="'+e(relicURL(q))+'">'+icon('target')+'<b>Find '+e(q)+' in relic rewards</b><small>Planner</small></a>';icons()}
    if (target === 'wiki' && q.length >= 2)
      timerId = window.setTimeout(async () => {
        if (!input.isConnected) return
        const controller = (pending = new AbortController())
        try {
          const titles = await wikiTitles(q, controller.signal)
          if (
            !box.isConnected ||
            controller.signal.aborted ||
            input.value.trim() !== q
          )
            return
          const rows = new Map()
          for (const row of [...titles.map((t) => [t, 'Wiki']), ...local])
            if (!rows.has(normalize(row[0]))) rows.set(normalize(row[0]), row)
          show(
            [...rows.values()].sort(
              (a, b) =>
                Number(normalize(b[0]) === normalize(q)) -
                Number(normalize(a[0]) === normalize(q)),
            ),
          )
        } catch {
          /* Local matches stay visible. */
        }
      }, 300)
  }
  input.onfocus = (ev) => {
    if (!(ev.relatedTarget instanceof Node && box.contains(ev.relatedTarget))) input.oninput()
  }
  form.onsubmit = (event) => {
    cancel()
    event.preventDefault()
    $('#suggest').innerHTML = ''
    const value=input.value.trim()
    const code=['items','relic'].includes(target) && byCode(value,index)
    const next = code
      ? link('relic', code)
      : target === 'relic' && !findItems(index, value, 'Relics').length
        ? relicURL(value)
        : link(target, value)
    if (location.hash === next) void route()
    else location.hash = next
  }
}
document.addEventListener('click', (ev) => {
  if ($('#suggest') && !$('#search').contains(ev.target))
    $('#suggest').innerHTML = ''
})
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('#suggest')) $('#suggest').innerHTML = ''
})
function remaining(date) {
  const s = Math.max(0, Math.floor((Date.parse(date) - Date.now()) / 1000))
  if (!s) return 'Refreshing'
  const h = Math.floor(s / 3600)
  return (
    (h >= 24 ? Math.floor(h / 24) + 'd ' : '') +
    (h ? (h % 24) + 'h ' : '') +
    String(Math.floor(s / 60) % 60).padStart(2, '0') +
    (h >= 24 ? 'm' : 'm ' + String(s % 60).padStart(2, '0') + 's')
  )
}
function timer(d, hint = true) {
  const title = hint ? ' title="' + e(new Date(d).toLocaleString()) + ' local time"' : ''
  return '<time datetime="' + e(d) + '"' + title + '>' + remaining(d) + '</time>'
}
setInterval(
  () =>
    document
      .querySelectorAll('time')
      .forEach((t) => (t.textContent = remaining(t.dateTime))),
  1000,
)
const section = (symbol, title, more = '') =>
  `<div class="heading"><h2>${icon(symbol)}${title}</h2>${more}</div>`
function home() {
  const book = readBook()
  const last = Object.keys(book.goals).reverse().find(name =>
    !book.acquired?.[name] && book.goals[name]?.startsWith?.('#planner?'),
  )
  const resume = last
    ? '<a href="' + e(book.goals[last]) + '" class="resume-goal">Resume · ' + e(last) + ' ' + icon('arrow-right') + '</a>'
    : ''
  return `<div class="hero"><div class="wrap"><h1>Search the Origin System</h1>${searchBox()}<div class="popular">Popular ${['Wisp Prime', 'Galvanized Chamber', 'Axi A1'].map((x) => `<a href="${x==='Axi A1'?link('relic','Axi A1 Intact'):link('items', x)}">${x}</a>`).join('')}</div><div class="quick-tools"><a href="#planner">${icon('target')}Relic Planner</a><a href="#rotations?fissures=1">${icon('orbit')}Void fissures</a><a href="#creator">${icon('layers')}Build creator</a></div>${resume}</div></div><div class="wrap">${whatsNew()}</div><div class="wrap" id="world">${empty('Loading world cycles...')}</div>`
}
let tier = 'All tiers'
let missionType = 'All missions'
async function world() {
  const host = $('#world')
  if (!host) return
  try {
    const data = await api('world')
    if (!host.isConnected) return
    const baro = data.voidTrader
    const live =
      Date.parse(baro.activation) <= Date.now() &&
      Date.parse(baro.expiry) > Date.now()
    const fissures = data.fissures
      .filter((x) => Date.parse(x.expiry) > Date.now())
      .sort((a, b) => a.tierNum - b.tierNum || a.expiry.localeCompare(b.expiry))
    const more = page === 'rotations'
    const tiers = ['All tiers', ...new Set<string>(fissures.map((x) => x.tier))]
    if(more && params.has('fissures') && tier!=='All tiers' && !tiers.includes(tier))tiers.push(tier)
    const types = ['All missions', ...Array.from(new Set<string>(fissures.map((x) => x.missionType).filter(Boolean))).sort()]
    if (!tiers.includes(tier)) tier = tiers[0]
    if (more && !types.includes(missionType)) missionType = types[0]
    const options = (values: string[], selected: string) =>
      values.map((x) => '<option' + (x === selected ? ' selected' : '') + '>' + e(x) + '</option>').join('')
    const tierFilter = '<select aria-label="Filter fissure tier" id="tier">' + options(tiers, tier) + '</select>'
    const sections = cycles
      .map(([key, label, image], i) => {
        const c = data[key]
        const symbol =
          {
            day: 'sun',
            night: 'moon',
            cold: 'snowflake',
            warm: 'sun',
            fass: 'flame',
            vome: 'moon',
          }[c?.state] || 'wind'
        return `<a href="#rotations?cycle=${key}" class="cycle c${i}" data-tip="${e(label)}" data-description="${c?.expiry ? e((c.estimated ? 'Estimated change at ' : 'Changes at ') + new Date(c.expiry).toLocaleString() + ' local time.') : 'No end time reported.'}" style="background-image:linear-gradient(0deg,#080b10f5,transparent 100%),url('./${image}')"><h3>${label}</h3><div><span>${icon(symbol)}${e(cap(c?.state))}</span>${c?.expiry ? '<strong>' + (c.estimated ? '≈ ' : '') + timer(c.expiry, false) + '</strong>' : ''}</div></a>`
      })
      .join('')
    const expanded = [...host.querySelectorAll('details[open]')].map(
      (x) => x.id,
    )
    const weekly = [
      ['Archon Hunt', data.archonHunt?.boss],
      ['Sortie', data.sortie?.boss],
      ['Steel Path Honors', data.steelPath?.currentReward?.name],
      ...(data.duviriCycle?.choices || []).map((x) => [
        'Circuit · ' + cap(x.category),
        x.choices.join(', '),
      ]),
    ]
    const previousBack=host.querySelector('.back-plan')
    const jump=more && params.has('fissures') && !host.querySelector('#fissures')
    const focused = host.contains(document.activeElement) ? document.activeElement.id : ''
    host.innerHTML =
      (more ? '<div class="rotation-jumps" role="group" aria-label="Jump to activity">' +
        [['trader', 'Traders', 'clock-3'], ['circuit', 'Circuit', 'layers'], ['fissures', 'Fissures', 'orbit'], ['nightwave', 'Nightwave', 'moon']]
          .map(([id, title, symbol]) => '<button type="button" data-jump="' + id + '">' + icon(symbol) + title + '</button>').join('') + '</div>' : '') +
      section(
        'globe-2',
        'World cycles',
        '<button class="subtle" id="refresh">' +
          icon('refresh-cw') +
          ' Source ' +
          new Date(data.timestamp).toLocaleTimeString([], {
            hour: 'numeric',
            minute: '2-digit',
          }) +
          '</button>',
      ) +
      `<div class="cycles">${sections}</div>
 ${params.get('cycle') ? '<p><a class="gold" href="' + wiki(cycles.find((c) => c[0] === params.get('cycle'))?.[1] || 'Open World') + '">Open region guide ↗</a></p>' : ''}
 ${more ? activities(data, thumb, timer, live) : '<a href="#rotations" class="more">Sortie missions, restrictions and trader stock ' + icon('arrow-right') + '</a>'}
 <div class="columns"><div id="fissures" tabindex="-1">${section('orbit', 'Void fissures', more ? '<small id="fissure-count" role="status"></small>' : tierFilter)}
 ${more ? '<div class="fissure-filters">' + tierFilter + '<select aria-label="Filter mission type" id="mission-type">' + options(types, missionType) + '</select></div>' : ''}
 <div class="panel" id="missions"></div>${more ? '' : '<a class="more" href="#rotations">All rotations ' + icon('arrow-right') + '</a>'}</div>
 <div>${section('clock-3', 'Void Trader')}<a href="${wiki("Baro Ki'Teer")}" class="baro panel"><h3>Baro Ki'Teer</h3><p>${e(baro.location)}</p><small>${live ? 'Departs' : 'Arrives'} in</small>${timer(live ? baro.expiry : baro.activation)}</a>
 ${section('layers', 'Current rotations')}<div class="panel">${weekly
   .slice(0, more ? weekly.length : 3)
   .map(
     ([name, value]) =>
       '<div class="row"><span>' +
       e(name) +
       '</span><b>' +
       e(value || 'Unavailable') +
       '</b></div>',
   )
   .join('')}</div></div></div>
 ${more ? '<div id="nightwave" tabindex="-1">' + section('moon', 'Nightwave') + '<div class="panel">' + (data.nightwave?.activeChallenges || []).map((x) => '<div class="row">' + e(x.desc) + '<b>' + e(x.reputation) + ' standing</b></div>').join('') + '</div></div>' : ''}`
    expanded.forEach((key) => {
      const el = document.getElementById(key) as HTMLDetailsElement
      if (el) el.open = true
    })
    function show() {
      const rows = fissures.filter(
        (x) => (tier === 'All tiers' || x.tier === tier) &&
          (!more || missionType === 'All missions' || x.missionType === missionType),
      )
      if (more) $('#fissure-count').textContent = rows.length + ' of ' + fissures.length + ' active'
      $('#missions').innerHTML =
        rows
          .slice(0, more ? rows.length : 6)
          .map(
            (x) =>
              `<div class="mission"><span class="tier t${x.tierNum}"><i></i>${e(x.tier)}</span><span>${e(x.node)}<small>${x.isHard ? 'Steel Path' : x.isStorm ? 'Void Storm' : e(x.enemy)}</small></span><span>${e(x.missionType)}</span>${timer(x.expiry)}</div>`,
          )
          .join('') || empty(more ? 'No matching fissures. Try another tier or mission type.' : 'No active fissures for this tier.')
    }
    $('#tier').onchange = (ev) => {
      tier = ev.target.value
      show()
    }
    if (more) {
      $('#mission-type').onchange = (ev) => {
        missionType = ev.target.value
        show()
      }
      host.querySelectorAll('[data-jump]').forEach((button) => {
        button.onclick = () => {
          const target = document.getElementById(button.dataset.jump)
          target.focus({ preventScroll: true })
          target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
        }
      })
    }
    $('#refresh').onclick = world
    show()
    icons()
    if(previousBack)$('#fissures').prepend(previousBack)
    if(jump){
      const block=$('#fissures')
      const back=document.querySelector('.back-plan')
      if(back)block.prepend(back)
      block.focus({preventScroll:true})
      block.scrollIntoView()
    }
    if (focused) document.getElementById(focused)?.focus({ preventScroll: true })
  } catch (err) {
    if (!host.isConnected) return
    const previousBack=host.querySelector('.back-plan')
    host.innerHTML = empty(err.message) + '<button id="retry">Retry</button>'
    if(previousBack)host.prepend(previousBack)
    host.querySelector('button').onclick = world
  }
}
setInterval(() => {
  if (!document.hidden) world()
}, 60000)
function itemLinks(rows) {
  return (
    '<div class="gear-grid">' +
    rows
      .map(([name, type]) =>
        modIndex.has(name)
          ? `<a class="mod-entry" href="${link('items', name)}">${modCard(modIndex.get(name), thumb(name))}<small>${e(type === 'Mods' ? modIndex.get(name).compat || type : type)}</small></a>`
          : `<a class="row entry" data-gear="${e(name)}" href="${link(images.has(name) && / (Intact|Exceptional|Flawless|Radiant)$/.test(name) ? 'relic' : 'items', name)}">${thumb(name)}<b>${e(name)}</b><span>${e(type)} ${icon('chevron-right')}</span></a>`,
      )
      .join('') +
    '</div>'
  )
}

type Odds = Map<string, Map<string, number>>

function oddsTable(rows: Odds, relic = '', selected = '') {
  if (!rows.size) return ''
  const headings = refinements.map((level, i) => {
    if (!relic) return '<th scope="col">' + level + '</th>'
    if (![...rows.values()].some(row => row.has(level)))
      return '<th scope="col">' + level + '<small>No data</small></th>'
    const traces = [0, 25, 50, 100][i]
    const label = traces ? traces + ' Void Traces from Intact.' : 'No Void Traces required.'
    return `<th scope="col"><a href="${link('relic', relic + ' ' + level)}" data-tip="${level}" data-description="${label}" ${level === selected ? 'aria-current="page"' : ''}>${level}<small>${traces} traces</small></a></th>`
  })
  const body = [...rows].map(([name, chances]) => {
    const max = Math.max(...chances.values())
    const differs = max > Math.min(...chances.values())
    const title = relic
      ? `<a href="${link('items', name)}" data-gear="${e(name)}">${thumb(name)}${e(name)}</a><a class="plan-reward" href="${e(relicURL(name,relic,selected))}" aria-label="Plan ${e(name)}">Plan</a>`
      : thumb(name + ' Relic') + e(name)
    const cells = refinements.map((level) => {
      const chance = chances.get(level)
      if (chance == null) return '<td aria-label="No data">-</td>'
      const best = differs && chance === max
      const label = e(name) + ' ' + level + ', ' + chance + '%'
      const available = images.has(name + ' ' + level)
      const value = relic || !available ? chance + '%' :
        `<a href="${link('relic', name + ' ' + level)}" aria-label="${label}">${chance}%</a>`
      return `<td class="${best ? 'best' : ''} ${level === selected ? 'chosen' : ''}">${value}</td>`
    })
    return `<tr class="row"><th scope="row"><span>${title}</span></th>${cells.join('')}</tr>`
  })
  return `<table class="odds"><caption>${relic ? 'Select a refinement' : 'Select a chance to open that relic'}. Gold marks the highest listed chance per row.</caption><thead><tr><th scope="col">${relic ? 'Reward' : 'Relic'}</th>${headings.join('')}</tr></thead><tbody>${body.join('')}</tbody></table>`
}

function splitDrops(drops) {
  const odds: Odds = new Map()
  const rest = [...drops].sort((a, b) => b[1] - a[1]).filter(([location, chance, amount]) => {
    if (/^Requiem Eterna Relic$/i.test(location)) return true
    const match = location.match(/^((?:Axi|Lith|Meso|Neo|Requiem|Vanguard) \w+) Relic(?: \((Intact|Exceptional|Flawless|Radiant)\))?$/)
    if (!match || amount || !Number.isFinite(chance)) return true
    const [, root, level = 'Intact'] = match
    if (!odds.has(root)) odds.set(root, new Map())
    const row = odds.get(root)
    if (row.has(level)) {
      if(row.get(level)!==chance)row.set(level,Number((row.get(level)+chance).toFixed(4)))
      return false
    }
    row.set(level, chance)
    return false
  })
  return { odds, rest }
}

async function rewardOdds(root, current) {
  const odds: Odds = new Map()
  const variants = await Promise.all(refinements.map(async level => {
    const name = root + ' ' + level
    if (current.name === name) return current
    const row = index.find(x => x[0] === name && x[1] === 'Relics')
    return row ? recordFor(row).catch(() => null) : null
  }))
  variants.forEach((variant, i) => {
    for (const [name, chance] of variant?.rewards || []) {
      if (!Number.isFinite(chance)) continue
      if (!odds.has(name)) odds.set(name, new Map())
      const row = odds.get(name)
      row.set(refinements[i], Number(((row.get(refinements[i]) || 0) + chance).toFixed(4)))
    }
  })
  return oddsTable(odds, root, current.name.slice(root.length + 1))
}


async function items(onRecord) {
  const matches = findItems(index, query, page === 'relic' ? 'Relics' : '')
  if (
    !query ||
    !matches.length ||
    (matches[0][0].toLowerCase() !== query.toLowerCase() && matches.length > 1)
  ) {
    if (!matches.length)
      return (
        empty('No matching items.') +
        '<a class="gold" href="' +
        wiki(query) +
        '">Search the wiki ↗</a>'
      )
    const groups =
      page === 'relic'
        ? ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem']
        : [
            'Warframes',
            'Primary',
            'Secondary',
            'Melee',
            'Mods',
            'Arcanes',
            'Resources',
          ]
    const group = groups.includes(params.get('group'))
      ? params.get('group')
      : groups[0]
    const groupNav =
      '<div class="actions categories">' +
      groups
        .map(
          (x) =>
            '<a ' +
            (group === x ? 'aria-current="page"' : '') +
            ' href="#' +
            page +
            '?group=' +
            x +
            '">' +
            x +
            '</a>',
        )
        .join('') +
      '</div>'
    return (
      (query ? '' : groupNav) +
      '<div class="browse">' +
      itemLinks(
        query
          ? matches.slice(0, 60)
          : index
              .filter((x) =>
                page === 'relic'
                  ? x[1] === 'Relics' && x[0].startsWith(group + ' ')
                  : x[1] === group,
              )
              .filter((x) => page !== 'relic' || x[0].endsWith(' Intact'))
              .sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))
              .slice(0, params.has('all') ? undefined : 24),
      ) +
      '</div>' +
      (!query && !params.has('all')
        ? '<a class="more" href="#' +
          page +
          '?group=' +
          group +
          '&all=1">Show all ' +
          group +
          ' ' +
          icon('arrow-right') +
          '</a>'
        : '')
    )
  }
  const row = matches[0]
  const record = await recordFor(row)
  onRecord(record)
  const { name, info, parts, parent, image, ducats, drops, rewards, category } =
    record
  const { odds, rest } = splitDrops(drops)
  const root = name.replace(/ (Intact|Exceptional|Flawless|Radiant)$/, '')
  const comparison = rewards.length && root !== name ? await rewardOdds(root, record) : ''
  const market = rewards.length
    ? root + ' Relic'
    : name.endsWith(' Prime')
      ? name + ' Set'
      : name
  const subject = parent || (rewards.length ? root + ' Relic' : name)
  const builds = gearDirectory(
    subject,
    index.find((x) => x[0] === subject)?.[1],
  )
  const facts = [
    record.mastery > 0 ? 'MR ' + record.mastery : '',
    record.buildPrice
      ? record.buildPrice.toLocaleString('en-US') + ' credits to craft'
      : '',
    record.buildTime
      ? Math.ceil(record.buildTime / 60) >= 60
        ? Number((record.buildTime / 3600).toFixed(1)) + ' hr build'
        : Math.ceil(record.buildTime / 60) + ' min build'
      : '',
    record.vaulted ? 'Vaulted' : '',
  ].filter(Boolean)
  const purchase = record.bpCost
    ? '<div class="panel row purchase">' +
      thumb('Market', true) +
      '<div><small>In-game Market</small>Buy the ' +
      e(parent ? name : name + ' Blueprint') +
      ' for <b>' +
      Number(record.bpCost).toLocaleString('en-US') +
      ' credits</b>.</div></div>'
    : ''
  const mod =
    category === 'Mods' && (record.ranks?.length || record.maxRank != null)
  return `<div class="panel detail">${mod ? inspectMod(record, thumb) : image ? '<img src="' + art(itemArt(name, image)) + '" alt="">' : icon('layers')}<div><small>${category}${ducats ? ' · ' + ducats + ' Ducats' : ''}</small><h2>${e(name)}</h2><p>${e(info || '')}</p><div class="facts">${e(facts.join(' · '))}</div>${mod ? overview(record) : ''}<div class="actions">${odds.size?'<a class="gold" href="'+e(relicURL(name))+'">Plan relics</a>':''}<a href="${wiki(subject)}">Wiki ↗</a>${parent ? '<a href="' + link('items', parent) + '">' + e(parent) + '</a>' : ''}${builds ? '<a href="' + e(builds) + '">Builds</a>' : ''}${['Warframes', 'Primary', 'Secondary', 'Melee'].includes(category) ? '<a href="' + link('creator', name) + '">Create build</a>' : ''}<a hidden data-trade="${e(market)}" href="${link('market', market)}">Market</a></div></div></div>
 ${mod ? '' : overview(record)}${purchase}${official(record)}<div id="guide" data-title="${e(subject)}"></div>
 ${parts.length ? section('layers', 'Components') + itemLinks(parts.map((n, i) => [n, record.sources?.[i] || 'Details'])) : ''}
 ${rewards.length ? section('layers', 'Relic rewards') + (comparison ? '<div class="panel">' + comparison + '</div>' : itemLinks(rewards.map(([n, ch]) => [n, ch + '%']))) : ''}
 ${drops.length ? section('orbit', 'Drop locations') : ''}${
   drops.length
     ? '<div class="panel">' +
       oddsTable(odds) +
       rest
         .map(([location, ch, amount]) => {
           const m = location.match(/^(.+) Relic(?: \((.+)\))?$/)
           return (
             '<div class="row entry">' +
             thumb(location, true) +
             '<div>' +
             (amount ? e(amount) + ' · ' : '') +
             (m
               ? '<a class="gold" href="' +
                 link('relic', /^Requiem Eterna$/i.test(m[1]) ? 'Requiem Eterna Relic' : m[1] + ' ' + (m[2] || 'Intact')) +
                 '">' +
                 e(location) +
                 '</a>'
               : '<a href="' +
                 wiki(location.split('/')[0]) +
                 '">' +
                 rotationLabel(location) +
                 '</a>') +
             '</div><b>' +
             e(ch) +
             '%</b></div>'
           )
         })
         .join('') +
       '</div>'
     : purchase || parts.length || record.how
       ? ''
       : empty(
           record.vaulted
             ? 'This relic is vaulted. You can still open relics you own.'
             : 'No mission rewards are listed. Check the wiki for other ways to get this item.',
         )
 }`
}
const recent = new Map<string, Quote[]>()
let priceList: Promise<any[]> | undefined
async function priceCatalog() {
  if (trades.length) return trades
  priceList ??= Promise.all([
    api('trades').catch(() => []),
    fetch('./data/market.json').then(r => r.json()).catch(() => ({})),
  ]).then(async ([worker, snapshot]) => {
    const rows = mergeTrades(worker, snapshot.items || [])
    for (const row of rows) row[6] = snapshot.analytics?.[row[1]]
    if (!rows.length) throw Error('Market data is unavailable. Try again shortly.')
    for (const [name,file] of Object.entries<string>(snapshot.art || {}))
      if (!images.has(name)) images.set(name, file)
    if (!worker.length || (guideOnly && !worker.some(row => row[3]))) {
      const history = await fetch('./data/prices.json').then(r => r.json()).catch(() => ({}))
      const last = Math.max(...Object.keys(history).map(Number))
      if (last >= Math.floor(Date.now()/21600000)-1)
        for (const row of rows) row[3] = history[last][row[0].toLowerCase()] || null
    }
    const cutoff = Date.now() - 7 * 86400000
    for (const order of snapshot.orders || []) {
      if (order[2] <= cutoff) continue
      if (!recent.has(order[1])) recent.set(order[1], [])
      recent.get(order[1]).push(order)
    }
    return rows
  })
  try {
    trades = await priceList
    return trades
  } finally {
    priceList = undefined
  }
}
async function market(host: HTMLElement) {
  if (!marketEnabled) return empty('Market is disabled on this host.')
  if (!trades.length) {
    await priceCatalog()
    if (!host.isConnected) return ''
    if (page === 'market' && document.activeElement === $('#search input'))
      $('#search input').oninput()
  }
  const choices = (rows, source = '') =>
    '<div class="gear-grid">' +
    rows
      .map(
        (row) => {
          const [name, , , price, , id] = row
          const useSummary = source === 'analytics' || (!source && !price && (!recent.has(id) || row[6]?.ranks))
          const quote = useSummary ? summary(row) : ''
          return '<a class="row entry" data-tip="' + e(name) + '" data-description="' +
          (quote ? 'A recent offer from Warframe Market Analytics. Open to check the time and compare prices.' : source !== 'quote' && price ? 'WFInfo average in platinum. Open for trade volume and recent prices.' :
            recent.has(id) ? 'Compare sampled bids and asks by rank and bundle size.' : 'View item details and check current orders on Warframe.Market.') + '" href="' +
          link('market', name) +
          '">' +
          thumb(name) +
          '<b>' +
          e(name) +
          '</b><span>' +
          (quote || priceLabel(source === 'quote' ? null : price, recent.get(id))) +
          '</span>' +
          '</a>'
        }
      )
      .join('') +
    '</div>'
  const possible = query ? marketMatches(trades, query) : trades
  const item = possible[0]
  if (!item || !query || ![item[0].toLowerCase(),item[1]].includes(query.trim().toLowerCase())) {
    const directory = browse(possible, !!query, recent, choices, icons)
    host.innerHTML = directory.header
    directory.bind(host)
    return null
  }
  const comparisons = analyticsPanel(item) + quotePanel(recent.get(item[5]))
  const samplesPanel = comparisons ? '<div class="market-comparison">' + comparisons + '</div>' : ''
  const related = item[0].replace(/ Set$/, '').replace(/ Relic$/, ' Intact')
  const details = '<div class="actions"><a href="#market">All items</a>' +
    (index.some(row => row[0] === related) ? '<a href="' + link(related.endsWith(' Intact') ? 'relic' : 'items', related) + '">Item details</a>' : '') + '</div>'
  const select = (key, opts) =>
    '<select aria-label="' +
    key +
    '" name="' +
    key +
    '">' +
    Object.entries(opts)
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (params.get(key) === v ? 'selected' : '') +
          '>' +
          t +
          '</option>',
      )
      .join('') +
    '</select>'
  const filters =
    '<form id="filters" class="actions">' +
    select('side', { sell: 'Sellers', buy: 'Buyers' }) +
    select('platform', {
      pc: 'PC',
      ps4: 'PlayStation',
      xbox: 'Xbox',
      switch: 'Switch',
    }) +
    select('crossplay', { true: 'Crossplay', false: 'Same platform' }) +
    (possible[0][2]
      ? '<label class="order-rank">Rank <input type="number" min="0" max="' +
        possible[0][2] +
        '" name="rank" aria-label="Rank" placeholder="Any" value="' +
        e(params.get('rank')) +
        '"></label>'
      : '') +
    '<button>Apply</button></form>'
  let result
  try {
    const request = new URLSearchParams(params)
    request.set('q', item[0])
    result = await api('market?' + request)
  } catch {
    result = {guide:true, average:item[3], slug:item[1], unavailable:true}
  }
  if (result.guide && !result.average && item[3]) result.average = item[3]
  const headline =
    details + '<div class="market-title">' +
    thumb(possible[0][0]) +
    '<h2>' +
    e(possible[0][0]) +
    '</h2></div>'
  if (result.guide && !result.average) {
    return headline + (result.unavailable ? '<p>The live lookup is unavailable.</p>' : '') +
      (samplesPanel || '<p>No recent price data for this item.</p>') +
      '<div class="actions"><a href="https://warframe.market/items/' + e(item[1]) + '">View orders on Warframe.Market ↗</a></div>'
  }
  if (result.guide) {
    const history = await fetch('./data/prices.json')
      .then((r) => r.json())
      .catch(() => ({}))
    const bucket = Math.floor(Date.now() / 21600000)
    const samples = Object.entries(history)
      .filter(([k]) => +k > bucket - 28 && +k <= bucket)
      .map(([, row]) => row[possible[0][0].toLowerCase()])
      .filter((v) => Number.isFinite(v) && v > 0)
    const band = priceBand(samples)
    const parts = trades.filter(
      (x) =>
        possible[0][0].endsWith(' Set') &&
        x[0].startsWith(possible[0][0].slice(0, -3)) &&
        x[0] !== possible[0][0],
    )
    return (
      headline +
      '<div class="panel guide-price"><small>WFInfo · Average price</small><h2>' +
      (result.average ? platinum(result.average) : 'No recent average') +
      '</h2>' +
      (result.volume != null
        ? '<p>Trade volume today <b>' +
          e(result.volume) +
          '</b> · Yesterday <b>' +
          e(result.previousVolume) +
          '</b></p>'
        : '') +
      (band
        ? '<h3>Typical price · ' +
          platinum(Number(band.center.toFixed(2))) +
          '</h3><p>' +
          platinum(band.low) +
          ' to ' +
          platinum(band.high) +
          ' after excluding ' +
          band.excluded +
          ' unusual averages from ' +
          band.count +
          ' snapshots over the past week.</p>'
        : '<p>' +
          samples.length +
          ' of 5 snapshots needed for a typical price.</p>') +
      '<p>WFInfo provides averages without individual orders. The typical price uses the median of recent snapshots. Check live offers before trading.</p><a class="gold" href="https://warframe.market/items/' +
      e(result.slug) +
      '">View orders ↗</a></div>' +
      samplesPanel +
      (parts.length ? section('layers', 'Set parts') + choices(parts) : '')
    )
  }
  const orderRow = (o) =>
    '<div class="row order-row"><b>' + platinum(o.platinum) +
    (o.perTrade > 1 ? ' for ' + e(o.perTrade) : '') + '</b><span>' +
    e(o.user.ingameName) + ' · ' + (o.user.status === 'ingame' ? 'In game' : 'Online') + '</span><span>Qty ' +
    e(o.quantity) + (o.rank != null ? ' · Rank ' + e(o.rank) : '') +
    (o.subtype ? ' · ' + e(o.subtype) : '') + '</span></div>'
  return (
    headline +
    filters +
    (result.band
      ? '<p>Median ' +
        platinum(result.band.center) +
        ' · ' +
        result.band.count +
        ' quotes · ' +
        result.band.excluded +
        ' outliers excluded</p>'
      : '<p>Prices are checked separately by rank, variant and bundle size when at least five quotes match. ' +
        (result.excluded || 0) + ' outliers excluded.</p>') +
    '<div class="panel">' +
    (result.orders.slice(0, 3).map(orderRow).join('') || empty('No matching online listings.')) +
    (result.orders.length > 3 ? '<details class="more-orders"><summary>Show ' +
      (result.orders.length - 3) + ' more orders</summary>' + result.orders.slice(3).map(orderRow).join('') + '</details>' : '') +
    '</div><p>Checked ' +
    new Date(result.checked).toLocaleTimeString() +
    ' · <a class="gold" href="https://warframe.market/items/' +
    e(result.slug) +
    '">Open on Warframe.market ↗</a></p>'
  )
}
function cardView(card) {
  const q = cardQuery(card)
  const builds = matchGear(card.gear)
  const photo =
    card.mode === 'Fashion'
      ? `<details class="login-help"><summary>Use a screenshot for this PNG</summary>
    <p>Choose a centered screenshot. It stays on this device. Shared links use the standard artwork.</p>
    <input type="file" id="photo" aria-label="Warframe screenshot" accept="image/png,image/jpeg,image/webp">
    <button id="restore">Restore artwork</button><p role="status" id="photo-status"></p></details>`
      : ''
  return `<img crossorigin="anonymous" class="card" data-snapshot="${e(q)}" hidden alt="${e([card.name, card.mode, ...card.gear].filter(Boolean).join(', '))}"><p id="rendering" role="status">Drawing card...</p><div class="actions"><button id="download" disabled>Download PNG</button><button id="copy">Copy card link</button>${builds ? '<a href="' + e(builds) + '">Find builds</a>' : ''}</div>${photo}`
}
function wirePhoto() {
  const input = $('#photo') as HTMLInputElement
  const card = $('.card') as HTMLImageElement
  const original = card.src
  const status = $('#photo-status')
  $('#restore').onclick = () => {
    input.value = ''
    card.src = original
    status.textContent = ''
  }
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    const artwork = new Image()
    artwork.crossOrigin = 'anonymous'
    artwork.src = original
    try {
      await artwork.decode()
      const photo = await createImageBitmap(file)
      try {
        if (input.files?.[0] !== file) return
        const canvas = document.createElement('canvas')
        canvas.width = 1200
        canvas.height = 630
        const ctx = canvas.getContext('2d')
        ctx.drawImage(artwork, 0, 0)
        const scale = Math.max(540 / photo.width, 330 / photo.height)
        const w = photo.width * scale,
          h = photo.height * scale
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(539, 0)
        ctx.lineTo(502, 330)
        ctx.lineTo(0, 330)
        ctx.clip()
        ctx.drawImage(photo, (540 - w) / 2, (330 - h) / 2, w, h)
        card.src = canvas.toDataURL('image/png')
        status.textContent = 'Screenshot applied to the PNG.'
      } finally {
        photo.close()
      }
    } catch {
      status.textContent = 'Could not apply the screenshot. Try a PNG or JPEG.'
    }
  }
}
const savedKey = 'tenno-atlas:profile:' + location.pathname
function savedProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(savedKey))
    if (typeof saved?.name === 'string' && /^[a-f0-9]{24}$/i.test(saved.id))
      return saved
  } catch {}
}
async function profiles() {
  const saved = savedProfile()
  const targetId =
    saved && query.toLowerCase() === saved.name.toLowerCase() ? saved.id : query
  let remember = ''

  if (params.has('card')) return cardView(JSON.parse(params.get('card')))
  let result = ''
  if (query) {
    try {
      const cached =
        lastProfile?.id === targetId && lastProfile.expires > Date.now()
      const p = cached
        ? lastProfile.value
        : await api('profile?' + new URLSearchParams({ q: targetId }))
      if (!cached)
        lastProfile = { id: targetId, expires: Date.now() + 120000, value: p }
      if (/^[a-f0-9]{24}$/i.test(targetId) && saved?.id !== targetId) {
        remember =
          '<button id="remember" data-id="' +
          e(targetId) +
          '" data-name="' +
          e(p.name) +
          '">Remember ' +
          e(p.name) +
          ' on this device</button>'
      }
      const selected =
        p.cards.find((c) => c.mode === params.get('view')) || p.cards[0]
      const tabs = p.cards
        .map((c) => {
          const target = new URLSearchParams({ q: query, view: c.mode })
          return (
            '<a class="profile-tab" data-tip="' + e(c.mode) + '" data-description="' +
            e(({ Career: 'Career stats and playtime.', 'Current loadout': 'Gear from the most recent profile snapshot.', 'Most used': 'Equipment ranked by usage.', Fashion: 'Appearance details and an optional local screenshot.' })[c.mode] || 'Preview this card before downloading.') + '" href="#profile?' +
            e(target.toString()) +
            '"' +
            (selected === c ? ' aria-current="page"' : '') +
            '>' +
            e(c.mode) +
            '</a>'
          )
        })
        .join('')
      result = selected
        ? '<nav class="profile-tabs" aria-label="Profile cards">' +
          tabs +
          '</nav>' +
          cardView(selected)
        : empty('No equipment data returned.')
    } catch (err) {
      result = /^[a-f0-9]{24}$/i.test(targetId)
        ? `<section class="panel profile-import" data-id="${targetId}">
      <h2>Import your profile</h2>
      <p>Automatic lookup failed. <a class="gold" target="_blank" rel="noopener noreferrer" href="${profileUrl + targetId}">Open your Warframe data ↗</a>, select all the text, copy it, and paste it below.</p>
      <p>Your browser reads the data locally. Keep the full text private.</p>
      <textarea rows="3" autocomplete="off" spellcheck="false" aria-label="Warframe profile data" placeholder="Paste your Warframe data here"></textarea>
      <div class="actions"><button type="button">Import profile</button><span role="status"></span></div></section>`
        : empty(err.message + ' Try your PC account ID or build a card below.')
    }
  }
  return (
    (saved || remember
      ? '<div class="actions">' +
        (saved
          ? '<a href="' +
            link('profile', saved.name) +
            '">Open ' +
            e(saved.name) +
            '</a><button id="forget">Forget profile</button>'
          : '') +
        remember +
        '<span id="storage-status" role="status"></span></div>'
      : '') +
    result +
    `<details class="login-help">
      <summary>Find my account ID on Windows</summary>
      <p>Sign in to Warframe and load into your Orbiter. Choose the file below by pasting <code>%LOCALAPPDATA%\\Warframe\\EE.log</code> into the file picker.</p>
      <p>Your browser checks the latest login locally. Only the account ID is sent when you search.</p>
      <input id="login-file" type="file" accept=".log" aria-label="Choose Warframe EE.log">
      <p id="login-status" role="status"></p>
    </details><p class="instructions"><a href="./player-guide.txt" download>Player guide ↓</a> · <a href="./privacy.txt">Privacy</a></p>` +
    '<details class="manual" ' +
    (result ? '' : 'open') +
    '><summary>' +
    icon('user-round') +
    ' Build a loadout card</summary><p>Choose your gear to make a card without a profile lookup.</p>' +
    `<form id="editor" class="panel editor"><label>Player name<input name="name" maxlength="36" required value="${e(/^[a-f\d]{24}$/i.test(query) ? '' : query)}"></label><label>Mastery Rank<input type="number" name="rank" min="0" max="99" placeholder="Optional"></label>
 ${slots
   .map(
     (type, i) =>
       '<label class="gear-field"><span>' +
       thumb(['Volt', 'Nataruk', 'Scyotid', 'Spinnerex'][i]) +
       '</span>' +
       (i ? type : 'Warframe') +
       '<input name="' +
       type +
       '" placeholder="' +
       (i ? 'Optional' : 'Choose a Warframe') +
       '" list="' +
       type +
       '" maxlength="65" ' +
       (!i ? 'required' : '') +
       '><datalist id="' +
       type +
       '">' +
       index
         .filter((x) => x[1] === type)
         .map((x) => '<option value="' + e(x[0]) + '"></option>')
         .join('') +
       '</datalist></label>',
   )
   .join('')}<button>Preview card</button></form></details>`
  )
}
function noteRows(entries) {
  return entries
    .map(
      (x) =>
        '<a class="row note" href="' +
        e(x.url) +
        '">' +
        (x.image
          ? '<img loading="lazy" src="' + e(x.image) + '" alt="">'
          : '<span class="note-art">' + icon('newspaper') + '</span>') +
        '<div><small>' +
        e(x.date || 'PC') +
        '</small><h2>' +
        e(x.title) +
        '</h2>' +
        (x.summary ? '<p>' + e(x.summary) + '</p>' : '') +
        '</div>' +
        icon('arrow-up-right') +
        '</a>',
    )
    .join('')
}
function rotationLabel(location: string) {
  const match = location.match(/, Rot(?:ation)? ([ABC])$/i)
  if (!match) return e(location)
  const tier = match[1].toUpperCase()
  const node = location.slice(0, match.index)
  let hint = ''
  if (node.endsWith('(Spy)'))
    hint = ['1 vault', '2 vaults', '3 vaults']['ABC'.indexOf(tier)]
  if (node.endsWith('(Survival)'))
    hint =
      ['5 and 10 min', '15 min', '20 min']['ABC'.indexOf(tier)] +
      ' per 20-minute cycle'
  if (node.endsWith('(Disruption)') && tier === 'C')
    hint =
      'Defend all 4 conduits in round 3 or at least 3 per round after that.'
  return (
    e(node) +
    '<small class="drop-tier">Rotation ' +
    tier +
    (hint ? ' · ' + hint : '') +
    '</small>'
  )
}

async function wikiDrops(record) {
  if (!record) return ''
  const rows = record.parts
    .map((name) => index.find((x) => x[0] === name))
    .filter(Boolean)
  const parts = await Promise.all(rows.map(recordFor))
  const groups = [record, ...parts]
    .filter((x) => x?.drops?.length)
    .map((x) => {
      const { odds, rest } = splitDrops(x.drops)
      const list = rest.map(
        ([location, chance, amount]) =>
          '<div class="row entry">' +
          thumb(location, true) +
          '<div>' +
          (amount ? e(amount) + ' · ' : '') +
          rotationLabel(location) +
          '</div><b>' +
          e(chance) +
          '%</b></div>',
      )
      return (
        '<section class="panel drop-group"><a class="gold" href="' +
        link('items', x.name) +
        '">' +
        e(x.name) +
        '</a>' +
        (odds.size?'<a class="back-plan" href="'+e(relicURL(x.name))+'">Plan relics</a>':'')+
        oddsTable(odds) +
        list.slice(0, 4).join('') +
        (list.length > 4
          ? '<details><summary>Show ' +
            (list.length - 4) +
            ' more</summary>' +
            list.slice(4).join('') +
            '</details>'
          : '') +
        '</section>'
      )
    })
  return groups.length
    ? section('orbit', 'Drop locations and rotations') +
        groups.join('') +
        '<a class="more" href="' +
        wiki('Mission Rewards') +
        '">How mission rewards work ↗</a>'
    : ''
}
async function route() {
  if (cardUrl) URL.revokeObjectURL(cardUrl)
  cardUrl = ''
  const focusedLevel = document.activeElement?.closest('.odds thead a')
  const levelTop = focusedLevel?.getAttribute('href') === location.hash
    ? focusedLevel.getBoundingClientRect().top
    : null
  const id = ++version
  const [path, qs] = location.hash.slice(1).split('?')
  page = path || 'home'
  params = new URLSearchParams(qs)
  query = params.get('q') || ''
  if (query && ['wiki', 'items', 'relic'].includes(page)) {
    const key = normalize(query)
    query = index.find((row) => normalize(row[0]) === key)?.[0] || query.trim()
  }
  $('nav').innerHTML = Object.entries(pages)
    .filter(([key]) => key !== 'market' || marketEnabled)
    .map(
      ([key, label]) =>
        '<a class="' +
        (page === key || (page==='planner' && key==='relic') ||
        (key === 'builds' && ['creator', 'community'].includes(page))
          ? 'active'
          : '') +
        '" data-tip="' + label + '" data-description="' + e(help[key]) + '" href="#' +
        key +
        '">' +
        label +
        '</a>',
    )
    .join('')
  const title =
    pages[page] ||
    {
      planner: 'Relic Planner',
      creator: 'Build creator',
      community: 'Player builds',
      wiki: 'Wiki search',
      rotations: 'Live rotations',
      discord: 'Discord',
      admin: 'Server settings',
    }[page] ||
    'Search'
  const search = ['items', 'market', 'relic', 'profile', 'wiki'].includes(page)
  main.innerHTML =
    page === 'home'
      ? home()
      : `<div class="wrap inner ${Object.hasOwn(pages, page) || ['creator', 'community'].includes(page) ? page : page==='planner'?'relic planning':'other'} ${!query && !params.has('card') ? 'landing' : ''}"><h1>${title}</h1>${page === 'profile' && !query && !params.has('card') ? "<p class='intro'>Look up a PC account to see career stats, gear, and appearance. Use your account ID if your name isn’t found.</p>" : ''}${search ? searchBox({ profile: 'Player name or PC account ID', market: 'Search mods, arcanes, relics, sets...', wiki: 'Search the Warframe Wiki', relic: 'Find a relic or reward' }[page]) : ''}<div id="results">${empty('Loading...')}</div></div>`
  if (help[page]) {
    const heading = main.querySelector('h1')
    heading?.insertAdjacentHTML('beforeend',
      '<button class="page-help" aria-label="Help for ' + e(title) +
      '" data-tip="' + e(title) + '" data-description="' + e(help[page]) + '">?</button>')
  }
  document.title = title + ' | Tenno Atlas'
  if (page === 'profile' && params.has('card')) $('#search').remove()
  if (page === 'profile' && /^[a-f0-9]{24}$/i.test(query))
    $('#search input').value = ''
  wireSearch()
  icons()
  if (levelTop == null) window.scrollTo(0, 0)
  if (page === 'home') return world()
  const host = $('#results')
  try {
    if(page==='planner'){
      const {planner}=await import('./planner')
      if(host.isConnected)await planner(host,params,thumb,icons,index)
      return
    }
    if (page === 'rotations' && params.has('fissures')) {
      tier = params.get('tier') || 'All tiers'
      missionType = 'All missions'
      if(params.get('q')){
        const back=new URLSearchParams(params)
        back.delete('fissures');back.delete('tier')
        host.insertAdjacentHTML('beforebegin','<a class="back-plan" href="#planner?'+e(back.toString())+'">'+icon('arrow-left')+'Back to plan · '+e(params.get('q'))+' · '+e(params.get('code'))+'</a>')
        icons()
      }
    }
    let previewRecord
    let content = ''
    if (page === 'builds') {
      await loadPatches()
      if (!host.isConnected) return
      directory(host, params, index, thumb)
      host.insertAdjacentHTML(
        'afterbegin',
        '<div class="actions creator-links"><a href="#creator">Create build</a>' +
          (playerBuilds ? '<a href="#community">Player builds</a>' : '') +
          '</div>',
      )
      return
    }
    if (page === 'creator' || page === 'community') {
      const { editor } = await import('./editor')
      if (host.isConnected)
        await editor(
          host,
          params,
          index,
          recordFor,
          thumb,
          base,
          page === 'community',
          playerBuilds,
          modIndex,
        )
      void passive(host)
      return
    }
    if (page === 'rotations') {
      host.id = 'world'
      return world()
    } else if (page === 'profile') content = await profiles()
    else if (page === 'market') {
      content = await market(host)
      if (content === null) return
    }
    else if (page === 'wiki') {
      const match = query && index.find((row) => row[0] === query)
      const record = match ? await recordFor(match) : null
      previewRecord = record
      content = query
        ? (record?.ranks || record?.maxRank != null
            ? record.category === 'Mods' &&
              (record.ranks?.length || record.maxRank != null)
              ? `<div class="panel detail">${inspectMod(record, thumb)}<div><h2>${e(record.name)}</h2>${overview(record)}</div></div>`
              : '<div class="upgrade">' +
                thumb(record.name) +
                '<h2>' +
                e(record.name) +
                '</h2></div>' +
                overview(record)
            : '') +
          '<div id="guide" data-title="' +
          e(query) +
          '"></div>' +
          official(record) +
          (record
            ? '<a class="row panel entry" href="' +
              link('items', record.name) +
              '">' +
              thumb(record.name) +
              '<b>' +
              e(record.name) +
              '</b><span>Item details ' +
              icon('chevron-right') +
              '</span></a>'
            : '') +
          (record?.ranks ? '' : overview(record)) +
          (await wikiDrops(record)) +
          '<a class="more" href="' +
          wiki(query) +
          '">All wiki results for ' +
          e(query) +
          ' ↗</a>'
        : whatsNew() +
          section('layers', 'Explore the wiki') +
          '<div class="panel">' +
          [
            'Warframes',
            'Void Relic',
            'Mod',
            'The Circuit',
            'Steel Path',
            'Nightwave',
            'Railjack',
            'Orokin Cell',
          ]
            .map(
              (n) =>
                '<a class="row entry" href="' +
                link('wiki', n) +
                '">' +
                thumb(n, true) +
                '<b>' +
                e(n) +
                '</b>' +
                icon('chevron-right') +
                '</a>',
            )
            .join('') +
          '</div>'
    } else if (page === 'updates') {
      const list = await api('updates?preview=1')
      content =
        whatsNew() +
        '<div class="panel notes">' +
        noteRows(list) +
        '</div>' +
        (list.length === 3
          ? '<button id="older">Older patch notes</button>'
          : '')
    } else if (page === 'discord' || page === 'admin')
      return await admin(host, base, api)
    else {
      content = await items((record) => (previewRecord = record))
      if(page==='relic'&&!previewRecord)content='<a href="#planner" class="open-planner">'+icon('target')+'Relic Planner <small>Find relics by reward</small>'+icon('arrow-right')+'</a>'+content
    }
    if (id !== version) return
    host.innerHTML = content
    if (levelTop != null) {
      const level = host.querySelector('.odds [aria-current]')
      level?.focus({ preventScroll: true })
      if (level) window.scrollBy(0, level.getBoundingClientRect().top - levelTop)
    }
    if (host.querySelector('.mod-preview input')) {
      bindPreview(host, previewRecord)
    }
    if (page === 'wiki') fieldGuides(host, params, query, thumb)
    const listing = $('[data-trade]')
    void passive(host)
    if (marketEnabled && listing)
      void priceCatalog()
        .then((rows) => {
          if (
            listing.isConnected &&
            rows.some(([name]) => name === listing.dataset.trade)
          )
            listing.hidden = false
        })
        .catch(() => {})
    if ($('#guide'))
      void guide($('#guide'), $('#guide').dataset.title, page !== 'wiki')
    if ($('#older')) {
      const older = $('#older')
      older.onclick = async () => {
        older.disabled = true
        try {
          const offset = $('.notes').children.length
          const entries = await api('updates?preview=1&offset=' + offset)
          if (id !== version) return
          $('.notes').insertAdjacentHTML('beforeend', noteRows(entries))
          if (entries.length < 3 || offset >= 12) older.remove()
          icons()
        } catch {
          older.textContent = 'Try loading older notes again'
        } finally {
          older.disabled = false
        }
      }
    }
    icons()
    for (const action of ['remember', 'forget']) {
      const button = $('#' + action)
      if (!button) continue
      button.onclick = () => {
        try {
          if (action === 'forget') {
            localStorage.removeItem(savedKey)
            lastProfile = undefined
          } else
            localStorage.setItem(
              savedKey,
              JSON.stringify({
                name: button.dataset.name,
                id: button.dataset.id,
              }),
            )
          if (action === 'forget') location.hash = '#profile'
          else location.hash = link('profile', button.dataset.name)
          if (!query) route()
        } catch {
          $('#storage-status').textContent = 'Browser storage unavailable.'
        }
      }
    }
    const importer = $('.profile-import')
    if (importer) {
      const button = importer.querySelector('button')
      const input = importer.querySelector('textarea')
      const status = importer.querySelector('[role=status]')
      button.onclick = async () => {
        button.disabled = true
        status.textContent = 'Reading profile...'
        try {
          const account = importer.dataset.id
          const payload = JSON.parse(input.value)
          input.value = ''
          const [gear, cosmetics] = await Promise.all(
            ['gear', 'cosmetics'].map(async (file) =>
              (await fetch('./data/' + file + '.json')).json(),
            ),
          )
          if (id !== version) return
          const value = readProfile(payload, account, gear, cosmetics)
          if (!value.cards.length) throw Error()
          lastProfile = { id: account, expires: Date.now() + 300000, value }
          await route()
        } catch (error) {
          status.textContent =
            error.message === 'This profile belongs to a different account.'
              ? error.message
              : 'Could not read this profile. Copy all the text from the Warframe page and try again.'
        } finally {
          button.disabled = false
        }
      }
    }
    const fileInput = $('#login-file') as HTMLInputElement
    if (fileInput)
      fileInput.onchange = async () => {
        const file = fileInput.files?.[0]
        if (!file) return
        const status = $('#login-status')
        const search = $('#search input') as HTMLInputElement
        search.value = ''
        status.textContent = 'Checking for a login...'
        try {
          if (file.name.toLowerCase() !== 'ee.log') {
            status.textContent =
              'Choose the EE.log file from your Warframe folder.'
            return
          }
          const login = findLogin(await file.text())
          if (fileInput.files?.[0] !== file) return
          if (!login) {
            status.textContent =
              'No login found. Sign in to Warframe and choose EE.log again.'
            return
          }
          search.value = login.id
          status.textContent =
            'Found ' +
            login.name +
            '. Press Enter in the search box to look up this profile.'
          search.focus()
        } catch {
          status.textContent =
            'Could not read EE.log. Choose the file again or enter your account ID.'
        } finally {
          if (fileInput.files?.[0] === file) fileInput.value = ''
        }
      }
    if ($('#filters'))
      $('#filters').onsubmit = (ev) => {
        ev.preventDefault()
        const p = fromForm(ev.target)
        if (p.get('platform') === 'switch') p.set('crossplay', 'false')
        p.set('q', query)
        location.hash = '#market?' + p
      }
    for (const input of document.querySelectorAll<HTMLInputElement>(
      '.gear-field input',
    )) {
      input.oninput = () => {
        const match = index.find(
          (x) =>
            x[1] === input.name &&
            x[0].toLowerCase() === input.value.trim().toLowerCase(),
        )
        const slot = input.closest('label').querySelector('span')
        slot.innerHTML = thumb(
          match?.[0] ||
            ['Volt', 'Nataruk', 'Scyotid', 'Spinnerex'][
              slots.indexOf(input.name)
            ],
        )
        slot.classList.toggle('selected', Boolean(match))
      }
    }
    if ($('#editor'))
      $('#editor').onsubmit = (ev) => {
        ev.preventDefault()
        const p = fromForm(ev.target)
        location.hash =
          '#profile?' +
          cardQuery({
            name: p.get('name'),
            rank: p.get('rank'),
            gear: slots.map((s) => p.get(s)),
            mode: 'Player-selected loadout',
          })
      }
    const preview = $('.card')
    if (preview) {
      const card = JSON.parse(
        new URLSearchParams(preview.dataset.snapshot).get('card'),
      )
      const { drawCard } = await import('./draw')
      const png = await drawCard(card, index, base)
      if (id !== version) return
      cardUrl = URL.createObjectURL(png)
      preview.src = cardUrl
      preview.hidden = false
      $('#rendering').remove()
      $('#download').disabled = false
      if ($('#photo')) wirePhoto()
    }
    if ($('#copy'))
      $('#copy').onclick = async () => {
        const snapshot = new URL(location.href)
        snapshot.hash = 'profile?' + $('.card').dataset.snapshot
        await navigator.clipboard.writeText(snapshot.href)
        $('#copy').textContent = 'Link copied'
      }
    if ($('#download'))
      $('#download').onclick = async () => {
        const response = await fetch($('.card').src)
        if (!response.ok) {
          $('#download').textContent = 'Card unavailable'
          return
        }
        const a = document.createElement('a')
        a.href = URL.createObjectURL(await response.blob())
        a.download = 'tenno-atlas.png'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      }
  } catch (err) {
    if (id === version) host.innerHTML = empty(err.message)
  }
}
Promise.all([
  fetch('./data/index.json').then((r) => r.json()),
  fetch('./data/places.json')
    .then((r) => r.json())
    .then((rows) => rows.forEach(([name, url]) => places.set(name, url)))
    .catch(() => {}),
  api('config').catch(() => ({ priceGuide: true })),
  fetch('./data/releases.json')
    .then((r) => r.json())
    .catch(() => []),
])
  .then(([data, , config, news]) => {
    releases = news
    for (const [name, , , file, , meta] of data) {
      if (file) images.set(name, file)
      if (meta) {
        const [rarity, polarity, drain, maxRank, compat] = meta
        modIndex.set(name, { name, rarity, polarity, drain, maxRank, compat })
      }
    }
    guideOnly = !!config.priceGuide
    playerBuilds = !!config.discord
    marketEnabled = config.market || guideOnly
    index = data
    setupTools(index, marketEnabled, thumb, icons)
    installHints(data, recordFor, thumb, modIndex)
    route()
    window.onhashchange = route
  })
  .catch(
    () =>
      (main.innerHTML = empty(
        'The item catalog could not load. Refresh to try again.',
      )),
  )
