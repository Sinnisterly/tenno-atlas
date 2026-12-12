import wasmUrl from '@resvg/resvg-wasm/index_bg.wasm?url'
import fontUrl from '../server/Barlow.ttf?url'
import { render } from '../server/card'

async function binary(url: string) {
  const response = await fetch(url)
  if (!response.ok)
    throw Error('Card assets could not load. Refresh and try again.')
  return response.arrayBuffer()
}
const assets = Promise.all([binary(wasmUrl), binary(fontUrl)])
export async function drawCard(card, index, base) {
  if (
    typeof card.name !== 'string' ||
    card.name.length > 40 ||
    !Array.isArray(card.gear) ||
    card.gear.length !== 4 ||
    JSON.stringify(card).length > 1500
  )
    throw Error('Invalid profile card.')
  const [wasm, font] = await assets
  const cosmetics =
    card.skin || card.cosmetics
      ? await (await fetch('./data/cosmetics.json')).json()
      : []
  const png = await render(
    card,
    index,
    cosmetics,
    wasm,
    font,
    (file) => base + '/api/art?file=' + encodeURIComponent(file),
  )
  return new Blob([new Uint8Array(png)], { type: 'image/png' })
}
