import { Resvg, initWasm } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm'
import font from './Barlow.ttf'
import { art, escape } from '../src/shared'
let ready: Promise<void>
const palettes = {
  volt: ['#8aeaff', '#168bb8', '#0a1b2c', '#08101b'],
  uriel: ['#ffad79', '#cc4220', '#301619', '#130e15'],
  default: ['#f0cd91', '#a57b45', '#222633', '#10141b'],
}

async function illustration(file, x, y, size) {
  if (!file) return ''
  try {
    const image = await fetch(art(file), { signal: AbortSignal.timeout(8000) })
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

function emblem(rank, accent) {
  if (rank == null || rank === '' || !/^\d{1,2}$/.test(String(rank))) return ''
  const wing =
    '<path d="M-40 -21 L-86 -45 -66 -10 -44 3 Z M-43 10 L-61 -1 -48 20 -18 42 Z M-31 -27 L-55 -54 -13 -36 Z"/>'
  return `<g transform="translate(1076 94)">
    <g fill="${accent}">${wing}<g transform="scale(-1 1)">${wing}</g></g>
    <path d="M0 -51 L39 -23 35 19 0 50 -35 19 -39 -23Z" fill="#10141c" stroke="${accent}" stroke-width="2"/>
    ${type(0, -8, 19, 'MR', accent, 2, 'middle')}${type(0, 28, 42, rank, '#fffaf4', 0, 'middle')}
  </g>`
}

export async function render(card, index) {
  ready ??= initWasm(wasm)
  await ready
  const frame = card.gear[0] || 'Unknown'
  const key = frame.toLowerCase().replace(/ prime$/, '')
  const [accent, glow, panel, base] = Object.hasOwn(palettes, key)
    ? palettes[key]
    : palettes.default
  const slots = ['Warframes', 'Primary', 'Secondary', 'Melee']
  const [portrait, ...weapons] = await Promise.all(
    slots.map(async (slot, i) => {
      const file = index.find(
        (x) =>
          x[1] === slot && x[0].toLowerCase() === card.gear[i]?.toLowerCase(),
      )?.[3]
      if (!i) return illustration(file, -85, 7, 684)
      const rotations = {
        OmicrusBow: -47,
        TnOraxiaFlechette: 29,
        SpiderWhip: 90,
      }
      const angle = rotations[file?.replace(/\.png$/, '')]
      const size = angle ? (angle === 90 ? 112 : 160) : 124
      const image = await illustration(file, -size / 2, -size / 2, size)
      return `<g transform="translate(1035 ${238 + (i - 1) * 128 + (i === 1 ? 12 : i === 2 ? 6 : 0)}) rotate(${angle || 0})">${image}</g>`
    }),
  )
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
      <ellipse cx="1035" cy="${y + 64}" rx="134" ry="64" fill="url(#shine)"/>${image}`
    })
    .join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" font-family="Barlow Semi Condensed" font-weight="600">
    <defs>
      <linearGradient id="panel" x2="1" y2=".6"><stop stop-color="${panel}"/><stop offset="1" stop-color="${base}"/></linearGradient>
      <radialGradient id="aura" cx=".5" cy=".43" r=".58"><stop stop-color="${accent}"/><stop offset=".52" stop-color="${glow}"/><stop offset="1" stop-color="${base}"/></radialGradient>
      <radialGradient id="shine"><stop stop-color="${accent}" stop-opacity=".19"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient><linearGradient id="fade" x2="0" y2="1"><stop stop-color="${base}" stop-opacity="0"/><stop offset="1" stop-color="${base}"/></linearGradient>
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
    ${emblem(card.rank, accent)}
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
