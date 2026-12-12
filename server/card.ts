import { Resvg, initWasm } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm'
import font from './Barlow.ttf'
import { art, escape } from '../src/shared'
let ready: Promise<void>
export async function render(card, index) {
  ready ??= initWasm(wasm)
  await ready
  const file = index.find(
    (x) => x[0] === card.gear[0] && x[1] === 'Warframes',
  )?.[3]
  let portrait = ''
  if (file)
    try {
      const image = await fetch(art(file))
      if (image.ok) {
        const bytes = new Uint8Array(await image.arrayBuffer())
        let binary = ''
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
        portrait =
          '<image x="-45" y="36" width="540" height="540" xlink:href="data:image/png;base64,' +
          btoa(binary) +
          '"/>'
      }
    } catch {}
  const text = (x, y, size, value, color = '#f1f0ed') =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" font-size="' +
    size +
    '" fill="' +
    color +
    '">' +
    escape(value) +
    '</text>'
  const gold = '#e4bd79'
  const label = card.checked
    ? card.mode + '  /  ' + card.checked.slice(0, 16).replace('T', ' ') + ' UTC'
    : 'Player-selected loadout'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630" font-family="Barlow Semi Condensed" font-weight="600">
 <defs><linearGradient id="bg" x2="1" y2=".45"><stop stop-color="#494137"/><stop offset=".6" stop-color="#11171e"/></linearGradient></defs>
 <rect width="1200" height="630" fill="url(#bg)"/><path d="M-40 323 223 53 486 323 223 593Z M-70 323 223 23 516 323 223 623Z" stroke="#b5955d" fill="none"/>${portrait}
 <rect width="8" height="630" fill="${gold}"/>${text(512, 68, 26, label, gold)}
 ${text(512, 152, Math.min(64, 900 / Math.max(1, card.name.length)), card.name)}
 ${text(512, 202, 29, card.rank !== '' && card.rank != null ? 'Mastery Rank ' + card.rank : '', gold)}
 ${['Warframe', 'Primary', 'Secondary', 'Melee'].map((slot, i) => text(512, 275 + i * 85, 23, slot, gold) + text(512, 315 + i * 85, Math.min(38, 980 / (card.gear[i]?.length || 1)), card.gear[i] || 'Unknown')).join('')}
 ${text(38, 600, 25, 'Tenno Atlas')}</svg>`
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
