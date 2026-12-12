import { Resvg, initWasm } from '@resvg/resvg-wasm'
import { art as catalogArt, escape } from '../src/shared'
let ready: Promise<void>

function portraitPalette(portrait: string) {
  const fallback = ['#f0cd91', '#a57b45', '#222633', '#10141b']
  if (!portrait) return fallback
  const sampler = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="72" height="72" viewBox="-85 7 684 684">${portrait}</svg>`,
  )
  const sample = sampler.render()
  try {
    const pixels = sample.pixels
    const hues = Array.from({ length: 24 }, () => ({
      weight: 0,
      rgb: [0, 0, 0],
    }))
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 235) continue
      const r = pixels[i],
        g = pixels[i + 1],
        b = pixels[i + 2]
      const chroma = Math.max(r, g, b) - Math.min(r, g, b)
      if (chroma < 20) continue
      const angle = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b)
      const bucket = hues[(Math.round((angle * 12) / Math.PI) + 24) % 24]
      const weight = chroma ** 2.5
      bucket.weight += weight
      bucket.rgb[0] += weight * r
      bucket.rgb[1] += weight * g
      bucket.rgb[2] += weight * b
    }
    const winner = hues.sort((a, b) => b.weight - a.weight)[0]
    if (!winner.weight) return fallback
    const min = Math.min(...winner.rgb)
    const range = Math.max(...winner.rgb) - min
    const shade = (low, high) =>
      'rgb(' +
      winner.rgb
        .map((c) => Math.round(low + ((high - low) * (c - min)) / range))
        .join(',') +
      ')'
    return [shade(149, 255), shade(32, 168), shade(19, 46), shade(10, 23)]
  } finally {
    sample.free()
    sampler.free()
  }
}

async function illustration(url, x, y, size) {
  if (!url) return ''
  try {
    const image = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!image.ok) return ''
    const bytes = new Uint8Array(await image.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    return `<image x="${x}" y="${y}" width="${size}" height="${size}" xlink:href="data:image/png;base64,${btoa(binary)}"/>`
  } catch {
    return ''
  }
}

function type(
  x,
  y,
  size,
  value,
  fill = '#fffaf4',
  tracking = 0,
  anchor = 'start',
) {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" letter-spacing="${tracking}" text-anchor="${anchor}">${escape(value)}</text>`
}

async function emblem(rank) {
  if (!/^\d{1,2}$/.test(String(rank))) return ''
  const level = Number(rank)
  const label = level > 30 ? 'LR ' + (level - 30) : 'MR ' + level
  const url = `https://wiki.warframe.com/images/thumb/IconRank${level}.png/128px-IconRank${level}.png`
  const icon = level ? await illustration(url, 1040, 13, 116) : ''
  return (
    icon +
    type(1098, icon ? 151 : 105, icon ? 29 : 42, label, '#fffaf4', 1, 'middle')
  )
}

function duration(seconds) {
  if (!Number.isFinite(seconds)) return 'Unavailable'
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm'
  return (
    Math.floor(seconds / 3600) + 'h ' + (Math.floor(seconds / 60) % 60) + 'm'
  )
}
function count(value) {
  return Number.isFinite(value) ? value.toLocaleString('en-US') : 'N/A'
}
function swatches(colors, x, y, width) {
  if (!colors.some(Boolean)) return ''
  const step = width / colors.length
  return colors
    .map(
      (color, i) =>
        `<rect x="${x + i * step}" y="${y}" width="${step - 4}" height="24" rx="3" fill="${color || '#383940'}" stroke="#ffffff" stroke-opacity=".24"/>`,
    )
    .join('')
}
function career(card, portrait, badge, weapons, accent, base) {
  const totals = card.totals || []
  const ink = '#f8eee4'
  const gold = '#f1cb89'
  const fields = [
    'Missions completed',
    'Ciphers solved',
    'Melee kills',
    'Fish caught',
    'Revives',
    'Deaths',
  ]
  const stats = fields
    .map((field, i) => {
      const x = 48 + (i % 3) * 213
      const y = 319 + Math.floor(i / 3) * 100
      return (
        type(x, y, 47, count(totals[i + 1]), ink) +
        type(x, y + 30, 23, field, '#d8c8c2')
      )
    })
    .join('')
  const equipment = card.gear
    .map((name, i) => {
      const x = i === 0 ? 46 : 246 + (i - 1) * 315
      return (
        type(
          x,
          566,
          Math.min(36, 325 / (name?.length || 1)),
          name || 'Unknown',
        ) + type(x, 602, 25, duration(card.times?.[i]), accent)
      )
    })
    .join('')
  return `<defs>
    <linearGradient id="metal"><stop stop-color="#916734"/><stop offset=".48" stop-color="#ffe7a4"/><stop offset="1" stop-color="#ac7842"/></linearGradient>
    <clipPath id="hero"><path d="M768 0H1200V478H636Z"/></clipPath>
    </defs>
    <rect width="1200" height="630" fill="${base}"/>
    <rect width="1200" height="478" fill="url(#panel)"/>
    <g clip-path="url(#hero)">
      <rect x="630" width="620" height="505" fill="url(#aura)"/>
      <g fill="none" stroke="${gold}">
        <circle cx="965" cy="234" r="207" stroke-width="3"/>
        <circle cx="965" cy="234" r="222" stroke-dasharray="1 8" stroke-width="8"/>
        <circle cx="965" cy="234" r="250" opacity=".7"/>
        <path d="M610 410L1200 24M625 420L1200 44" opacity=".5"/>
      </g>
      <g transform="translate(686 6) scale(.94)">${portrait}</g>
      <rect x="630" y="315" width="570" height="163" fill="url(#fade)"/>
      ${type(1156, 447, 23, 'TENNO ATLAS', gold, 4, 'end')}
    </g>
    <path d="M755 0L623 478" stroke="#a27b46" fill="none"/>
    <path d="M768 0L636 478" stroke="url(#metal)" stroke-width="6"/>
    <path d="M38 0H145V132L92 158 38 132Z" fill="${base}" stroke="#b39059" stroke-width="2"/>
    <g transform="translate(-896 -4) scale(.9)">${badge}</g>
    ${type(172, 59, 24, 'CAREER', gold, 5)}
    ${type(169, 128, Math.min(74, 825 / card.name.length), card.name, ink)}
    <path d="M46 251H667M46 366H640" stroke="${accent}" opacity=".34"/>
    ${type(48, 220, 24, 'TIME PLAYED', gold, 3)}
    ${type(667, 226, 58, duration(totals[0]), ink, 0, 'end')}
    ${stats}
    <rect y="476" width="1200" height="4" fill="url(#metal)"/>
    ${type(46, 516, 21, 'MOST USED', gold, 4)}
    <path d="M207 509H1155M222 539V606M537 539V606M852 539V606" stroke="#867557" opacity=".72"/>
    ${equipment}
    ${weapons.join('')}`
}

async function cosmeticTile(name, file, i, fashion, art) {
  const x = fashion ? 644 + (i % 3) * 201 : 77 + i * 92
  const y = fashion ? 223 + Math.floor(i / 3) * 123 : 413
  const r = fashion ? 41 : 36
  const label = name.replace(' Animation Set', '').replace(' Armor', '')
  const img = await illustration(file && art(file), x - r, y - r, r * 2)
  return `<clipPath id="thumb${i}"><circle cx="${x}" cy="${y}" r="${r - 2}"/></clipPath>
    <circle cx="${x}" cy="${y}" r="${r}" fill="#242935" stroke="#cbbb98" stroke-opacity=".76" stroke-width="1.6"/>
    <g clip-path="url(#thumb${i})"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#shine)"/>
    <g filter="url(#detail)">${img}</g></g>
    ${fashion ? type(x, y + 66, Math.min(23, 352 / label.length), label, '#fffaf4', 0, 'middle') : ''}`
}

export async function render(
  card,
  index,
  cosmetics,
  wasm: WebAssembly.Module | ArrayBuffer,
  font: ArrayBuffer,
  art = catalogArt,
) {
  ready ??= initWasm(wasm).catch((error) => {
    ready = undefined
    throw error
  })
  await ready
  const frame = card.gear[0] || 'Unknown'
  const fashion = card.mode === 'Fashion'

  const careerMode = card.mode === 'Career'
  const cosmeticFile = (name) => cosmetics.find((x) => x[1] === name)?.[2]
  const pieces = Array.isArray(card.cosmetics)
    ? card.cosmetics
        .slice(0, fashion ? 9 : 3)
        .filter((n) => typeof n === 'string')
    : []
  const icons = Promise.all(
    pieces.map((name, i) =>
      cosmeticTile(name, cosmeticFile(name), i, fashion, art),
    ),
  )
  const badge = emblem(card.rank)
  const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
  const [portrait, ...weapons] = await Promise.all(
    slots.map(async (slot, i) => {
      if (i && fashion) return ''
      const file = index.find(
        (x) =>
          x[1] === slot && x[0].toLowerCase() === card.gear[i]?.toLowerCase(),
      )?.[3]
      if (!i) {
        const skin = cosmeticFile(card.skin)
        const custom =
          skin && skin !== file
            ? await illustration(art(skin), -85, 7, 684)
            : ''
        return custom || illustration(file && art(file), -85, 7, 684)
      }
      const rotations = {
        OmicrusBow: -47,
        TnOraxiaFlechette: 29,
        SpiderWhip: 90,
      }
      const angle = rotations[file?.replace(/\.png$/, '')]
      const size = careerMode
        ? angle && angle !== 90
          ? 116
          : 94
        : angle
          ? angle === 90
            ? 118
            : 166
          : 124
      const image = await illustration(
        file && art(file),
        -size / 2,
        -size / 2,
        size,
      )
      if (careerMode) {
        const x = 453 + (i - 1) * 315
        return `<ellipse cx="${x}" cy="571" rx="80" ry="51" fill="url(#shine)"/>
          <g transform="translate(${x} ${angle === -47 ? 580 : 571}) rotate(${angle || 0})" filter="url(#detail)">${image}</g>`
      }
      const center = 238 + (i - 1) * 128 + (i === 1 ? 12 : i === 2 ? 6 : 0)
      return `<g transform="translate(1040 ${center}) rotate(${angle || 0})">${image}</g>`
    }),
  )
  const colors = Array.isArray(card.colors)
    ? card.colors
        .slice(0, 8)
        .map((c) =>
          typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null,
        )
    : []
  const [sample, sampledGlow, panel, base] = portraitPalette(portrait)
  const accent =
    colors[0] && parseInt(colors[0].slice(3, 5), 16) > 145 ? colors[0] : sample
  const glow = colors[3] || sampledGlow
  const labels = [
    'Primary',
    'Secondary',
    'Tertiary',
    'Accents',
    'Emissive 1',
    'Emissive 2',
    'Energy',
    'Energy 2',
  ]
  const palette = !colors.some(Boolean)
    ? ''
    : fashion
      ? colors
          .map((color, i) => {
            const x = 36 + (i % 4) * 109
            const y = 470 + Math.floor(i / 4) * 73
            return type(x, y, 20, labels[i]) + swatches([color], x, y + 10, 100)
          })
          .join('')
      : swatches(colors, 42, 552, 390)
  const artTiles = (await icons).join('')
  const rankIcon = await badge
  const hasStats = Array.isArray(card.times)
  const details = (i) =>
    [
      Number.isFinite(card.times?.[i]) ? duration(card.times[i]) : '',
      Number.isFinite(card.kills?.[i]) ? count(card.kills[i]) + ' kills' : '',
    ]
      .filter(Boolean)
      .join('   /   ')
  const checked =
    typeof card.checked === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(card.checked)
  const mode = fashion
    ? 'FASHION'
    : checked && card.mode === 'Most used'
      ? 'MOST USED'
      : checked && card.mode === 'Current loadout'
        ? 'CURRENT LOADOUT'
        : 'CUSTOM LOADOUT'
  const stars = Array.from({ length: 130 }, (_, i) => {
    const x = (i * 271.31) % 550
    const y = (i * i * 83.1) % 615
    return `<circle cx="${x}" cy="${y}" r="${i % 5 === 0 ? 2 : 0.9}" opacity="${0.2 + (i % 7) / 10}"/>`
  }).join('')
  const rows = weapons
    .map((image, i) => {
      const y = 174 + 128 * i
      const name = card.gear[i + 1] || 'Unknown'
      return `<path d="M555 ${y}H1154" stroke="${accent}" opacity=".27"/>
      ${type(557, y + (hasStats ? 31 : 47), 21, slots[i + 1].toUpperCase(), accent, 3)}
      ${type(555, y + (hasStats ? 77 : 97), Math.min(46, 545 / name.length), name)}
      ${type(557, y + 110, 24, details(i + 1), '#dadce5')}<ellipse cx="1040" cy="${y + 64}" rx="165" ry="64" fill="url(#shine)"/><g filter="url(#detail)">${image}</g>`
    })
    .join('')
  const defs = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" font-family="Barlow Semi Condensed" font-weight="600">
    <defs>
      <filter id="detail" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.3" result="edge"/>
        <feFlood flood-color="#f5faff" flood-opacity=".68" result="light"/>
        <feComposite in="light" in2="edge" operator="in" result="rim"/>
        <feComponentTransfer in="SourceGraphic" result="weapon">
          <feFuncR type="gamma" amplitude="1.14" exponent=".74" offset=".025"/>
          <feFuncG type="gamma" amplitude="1.14" exponent=".74" offset=".025"/>
          <feFuncB type="gamma" amplitude="1.14" exponent=".74" offset=".025"/>
        </feComponentTransfer>
        <feMerge><feMergeNode in="rim"/><feMergeNode in="weapon"/></feMerge>
      </filter>
      <linearGradient id="panel" x2="1" y2=".6"><stop stop-color="${panel}"/><stop offset="1" stop-color="${base}"/></linearGradient>
      <radialGradient id="aura" cx=".5" cy=".43" r=".58"><stop stop-color="${accent}"/><stop offset=".52" stop-color="${glow}"/><stop offset="1" stop-color="${base}"/></radialGradient>
      <radialGradient id="shine"><stop stop-color="${accent}" stop-opacity=".22"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient><linearGradient id="fade" x2="0" y2="1"><stop stop-color="${base}" stop-opacity="0"/><stop offset="1" stop-color="${base}"/></linearGradient>
      <clipPath id="left"><path d="M0 0H540L470 630H0Z"/></clipPath>
    </defs>`
  const body = careerMode
    ? career(card, portrait, rankIcon, weapons, accent, base)
    : `
    <rect width="1200" height="630" fill="url(#panel)"/>
    <g clip-path="url(#left)">
      <rect width="550" height="630" fill="url(#aura)"/>
      <g fill="${accent}">${stars}</g>
      <g fill="none" stroke="${accent}">
        <circle cx="238" cy="264" r="213" stroke-width="2"/>
        <circle cx="238" cy="264" r="226" stroke-dasharray="1 7" stroke-width="6"/>
        <circle cx="238" cy="264" r="252" opacity=".55"/>
        <path d="M-70 465L540 65M-70 498L540 98M-25 580L540 210" opacity=".44"/>
      </g>
      ${portrait}
      <rect y="220" width="550" height="410" fill="url(#fade)"/>

      ${fashion ? '' : artTiles}
      ${type(40, fashion ? 421 : palette ? 535 : 526, Math.min(81, 625 / frame.length), frame)}
      ${fashion ? type(43, 355, Math.min(22, 540 / (card.skin?.length || 1)), card.skin || 'Warframe', accent, 2) : ''}
      ${palette || (!fashion ? type(44, 579, 29, details(0) || 'WARFRAME', accent, 1) : '')}
      ${!fashion && palette ? type(42, 608, 23, details(0)) : ''}
    </g>
    <path d="M540 0L470 630" stroke="${accent}" opacity=".6" stroke-width="2"/>
    ${type(557, 65, 25, mode, accent, 4)}
    ${type(553, 138, Math.min(78, 690 / card.name.length), card.name)}
    ${rankIcon}
    ${fashion ? artTiles || type(555, 334, 30, 'No cosmetic artwork available') : rows}
    <path d="M555 558H1154" stroke="${accent}" opacity=".27"/>
    ${type(557, 604, 21, 'TENNO ATLAS', accent, 3)}
    ${checked ? type(1154, 604, 21, card.checked.slice(0, 16).replace('T', ' ') + ' UTC', '#cad1d6', 1, 'end') : ''}
  `
  const svg = defs + body + '</svg>'
  const resvg = new Resvg(svg, {
    font: {
      fontBuffers: [new Uint8Array(font)],
      defaultFontFamily: 'Barlow Semi Condensed',
      loadSystemFonts: false,
    },
  })
  const rendered = resvg.render()
  try {
    return rendered.asPng()
  } finally {
    rendered.free()
    resvg.free()
  }
}
