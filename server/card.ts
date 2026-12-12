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

export async function render(card, index) {
  ready ??= initWasm(wasm)
  await ready
  const frame = card.gear[0] || 'Unknown'
  const badge = emblem(card.rank)
  const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
  const [portrait, ...weapons] = await Promise.all(
    slots.map(async (slot, i) => {
      const file = index.find(
        (x) =>
          x[1] === slot && x[0].toLowerCase() === card.gear[i]?.toLowerCase(),
      )?.[3]
      if (!i) return illustration(file && art(file), -85, 7, 684)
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
      return `<g transform="translate(1018 ${238 + (i - 1) * 128 + (i === 1 ? 12 : i === 2 ? 6 : 0)}) rotate(${angle || 0})">${image}</g>`
    }),
  )
  const [accent, glow, panel, base] = portraitPalette(portrait)
  const checked =
    typeof card.checked === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(card.checked)
  const mode =
    checked && card.mode === 'Most used'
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
      ${type(557, y + 47, 22, slots[i + 1].toUpperCase(), accent, 3)}
      ${type(555, y + 97, Math.min(49, 585 / name.length), name)}
      <ellipse cx="1018" cy="${y + 64}" rx="165" ry="64" fill="url(#shine)"/><g filter="url(#detail)">${image}</g>`
    })
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" font-family="Barlow Semi Condensed" font-weight="600">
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
    </defs>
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
      <rect y="343" width="550" height="287" fill="url(#fade)"/>
      ${type(44, 503, 23, 'WARFRAME', accent, 4)}
      ${type(40, 588, Math.min(94, 650 / frame.length), frame)}
    </g>
    <path d="M540 0L470 630" stroke="${accent}" opacity=".6" stroke-width="2"/>
    ${type(557, 65, 25, mode, accent, 4)}
    ${type(553, 138, Math.min(78, 690 / card.name.length), card.name)}
    ${await badge}
    ${rows}
    <path d="M555 558H1154" stroke="${accent}" opacity=".27"/>
    ${type(557, 604, 21, 'TENNO ATLAS', accent, 3)}
    ${checked ? type(1154, 604, 21, card.checked.slice(0, 16).replace('T', ' ') + ' UTC', '#cad1d6', 1, 'end') : ''}
  </svg>`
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
