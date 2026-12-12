import { Resvg, initWasm } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm'
import font from './Barlow.ttf'
import { art, escape } from '../src/shared'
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
function career(card, portrait, badge, accent) {
  const totals = card.totals || []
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
      const x = 48 + (i % 3) * 226,
        y = 338 + Math.floor(i / 3) * 102
      return (
        type(x, y, 44, count(totals[i + 1])) +
        type(x, y + 30, 23, field, accent)
      )
    })
    .join('')
  return `<rect width="1200" height="630" fill="url(#panel)"/>
    <g transform="translate(708 0)"><rect x="-60" width="650" height="630" fill="url(#aura)"/>${portrait}</g>
    <rect width="1200" height="630" fill="url(#veil)"/>
    <rect y="350" width="1200" height="280" fill="url(#fade)"/>
    <g transform="translate(-1022 8)">${badge}</g>
    ${type(160, 60, 24, 'CAREER', accent, 4)}
    ${type(157, 131, Math.min(76, 860 / card.name.length), card.name)}
    ${type(45, 249, 66, duration(totals[0]))}
    ${type(650, 239, 25, 'TIME PLAYED', accent, 3, 'end')}
    <path d="M46 270H660M46 505H1154" stroke="${accent}" opacity=".42"/>
    ${stats}
    ${type(48, 538, 21, 'MOST USED', accent, 3)}
    ${card.gear.map((name, i) => type(48 + i * 285, 578, Math.min(34, 410 / (name?.length || 1)), name || 'Unknown') + type(48 + i * 285, 609, 22, duration(card.times?.[i]), accent)).join('')}
    ${type(1150, 465, 24, 'TENNO ATLAS', accent, 3, 'end')}`
}

export async function render(card, index, cosmetics = []) {
  ready ??= initWasm(wasm)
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
    pieces.map(async (name, i) => {
      const file = cosmeticFile(name)
      if (!fashion) return illustration(file && art(file), 38 + i * 68, 393, 63)
      const x = 641 + (i % 3) * 201,
        y = 184 + Math.floor(i / 3) * 119
      const img = await illustration(file && art(file), x - 40, y, 80)
      const label = name.replace(' Animation Set', '').replace(' Armor', '')
      return (
        '<g filter="url(#detail)">' +
        img +
        '</g>' +
        type(
          x,
          y + 106,
          Math.min(23, 355 / label.length),
          label,
          '#fffaf4',
          0,
          'middle',
        )
      )
    }),
  )
  const badge = emblem(card.rank)
  const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
  const [portrait, ...weapons] = await Promise.all(
    slots.map(async (slot, i) => {
      if (i && (fashion || careerMode)) return ''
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
      const size = angle ? (angle === 90 ? 118 : 166) : 124
      const image = await illustration(
        file && art(file),
        -size / 2,
        -size / 2,
        size,
      )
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
      <linearGradient id="veil"><stop offset=".45" stop-color="${base}"/><stop offset=".56" stop-color="${base}" stop-opacity=".96"/><stop offset=".78" stop-color="${base}" stop-opacity="0"/></linearGradient><clipPath id="left"><path d="M0 0H540L470 630H0Z"/></clipPath>
    </defs>`
  const body = careerMode
    ? career(card, portrait, rankIcon, accent)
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

      ${!fashion && artTiles ? '<rect x="30" y="388" width="216" height="72" rx="12" fill="#0c0b12" opacity=".8"/>' + '<g filter="url(#detail)">' + artTiles + '</g>' : ''}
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
