import { escape as e } from './shared.ts'
import { capacity, polarityState, type Slot } from './calculator.ts'

const symbols = [
  'Madurai',
  'Naramon',
  'Vazarin',
  'Zenurik',
  'Unairu',
  'Penjaga',
  'Umbra',
  'Any',
]
export function glyph(p: string) {
  const key = p === 'universal' || p === 'aura' ? 'any' : p
  const name = symbols.find((x) => x.toLowerCase() === key)
  if (!name) return ''
  const file = name + '_Pol(xBlack).' + (name === 'Any' ? 'png' : 'svg')
  return `<i class="polarity-symbol" aria-hidden="true" style="mask-image:url('./polarities/${file}')"></i>`
}
export function upgradeData(name: string, slot?: Slot) {
  return `data-upgrade="${e(name)}"${slot ? ` data-level="${slot.rank}" data-socket="${e(slot.polarity ?? (slot.match ? 'match' : ''))}"` : ''}`
}
function rankState(m, slot?: Slot) {
  const max = m.maxRank ?? Math.max(0, (m.ranks?.length || 1) - 1)
  const rank = slot?.rank ?? max
  const cost =
    m.drain == null
      ? null
      : capacity(m, slot ?? { rank, name: m.name, match: false })
  const tint = polarityState(slot?.polarity, m)
  const value = cost == null ? '' : cost < 0 ? '+' + Math.abs(cost) : cost
  const desc = [
    m.name,
    m.rarity,
    m.polarity,
    'Rank ' + rank + ' of ' + max,
    cost != null ? 'Capacity ' + value : '',
    m.ranks?.[rank]?.join(' '),
  ]
    .filter(Boolean)
    .join(' · ')
  return { max, rank, tint, value, desc }
}
export function modCard(m, art: string, slot?: Slot, full = false) {
  const { max, rank, tint, value, desc } = rankState(m, slot)
  const tier = ['Common', 'Uncommon', 'Rare', 'Legendary'].includes(m.rarity)
    ? m.rarity
    : ''
  const long = m.name.length > 25 ? 'long' : m.name.length > 17 ? 'medium' : ''
  return `<span class="mod-card ${tier} ${long}" ${full ? '' : upgradeData(m.name, slot)} role="img" aria-label="${e(desc)}">
 <span class="foil"><span class="painting">${art}</span>
 <span class="drain ${tint}">${value}${glyph(m.polarity)}</span>
 <span class="mod-name">${e(m.name)}</span>
 ${full ? `<span class="mod-effect">${m.ranks?.[rank]?.map(e).join('<br>') || e(m.type)}</span><span class="mod-kind">${e(m.compat || '')}</span>` : ''}
 <span class="pips">${Array.from({ length: max }, (_, i) => (i < rank ? '<i class="lit"></i>' : '<i></i>')).join('')}</span>
 </span></span>`
}
export function inspectMod(m, thumb) {
  const rank = m.maxRank ?? m.ranks.length - 1
  if (!m.ranks?.length)
    return `<div class="mod-preview">${modCard(m, thumb(m.name), undefined, true)}<small>Max rank ${rank} · No rank breakdown</small></div>`
  return `<div class="mod-preview">${modCard(m, thumb(m.name), undefined, true)}${rank > 0 ? `<div class="rank-controls">
    <button type="button" aria-label="Decrease rank">−</button>
    <output>Rank ${rank} of ${rank}</output>
    <button type="button" aria-label="Increase rank" aria-disabled="true">+</button>
    <input aria-label="Preview mod rank" type="range" min="0" max="${rank}" value="${rank}"></div>` : ''}</div>`
}
export function bindPreview(host, m) {
  const slider = host.querySelector('.mod-preview input')
  if (!slider) return
  const preview = slider.closest('.mod-preview')
  const [lower, higher] = preview.querySelectorAll('.rank-controls button')
  const rows = host.querySelectorAll('button.rankline')
  const max = Number(slider.max)
  let current = slider.valueAsNumber
  const select = (rank: number) => {
    if (rank === current || rank < 0 || rank > max) return
    const previous = current
    current = rank
    slider.valueAsNumber = rank
    lower.setAttribute('aria-disabled', String(rank === 0))
    higher.setAttribute('aria-disabled', String(rank === max))
    preview.querySelector('output').value = 'Rank ' + rank + ' of ' + max
    rows[previous]?.setAttribute('aria-pressed', 'false')
    rows[rank]?.setAttribute('aria-pressed', 'true')
    const { value, desc } = rankState(m, { name: m.name, rank, match: false })
    preview.querySelector('.mod-card').setAttribute('aria-label', desc)
    preview.querySelector('.drain').innerHTML = value + glyph(m.polarity)
    preview.querySelector('.mod-effect').innerHTML = m.ranks[rank].map(e).join('<br>') || e(m.type)
    preview.querySelectorAll('.pips i').forEach((pip, i) => {
      const changed = (i < previous) !== (i < rank)
      pip.classList.toggle('lit', i < rank)
      pip.classList.toggle('rank-changed', changed)
    })
    const effect = host.querySelector('.rank-effect')
    if (effect) {
      effect.querySelector('h3').textContent = 'Rank ' + rank
      effect.querySelector('p').innerHTML = m.ranks[rank].map(e).join('<br>')
    }
  }
  lower.onclick = () => select(current - 1)
  higher.onclick = () => select(current + 1)
  slider.oninput = () => select(slider.valueAsNumber)
  rows.forEach((row, i) => (row.onclick = () => select(i)))
}
