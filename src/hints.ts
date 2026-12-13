import { escape as e } from './shared.ts'
import { glyph, modCard } from './mod-card.ts'
import { capacity, polarityState } from './calculator.ts'
import { stacking } from './mechanics.ts'

let catalog: Promise<Map<string, any>>
export function upgrades() {
  return (catalog ??= fetch('./data/planner.json')
    .then((r) => r.json())
    .then((rows) => new Map<string, any>(rows.map((m) => [m.name, m])))
    .catch((err) => {
      catalog = undefined
      throw err
    }))
}

function header(m, thumb, meta: string) {
  return `<div class="hint-heading">${thumb(m.name)}<div><strong>${e(m.name)}</strong><small>${e(meta)}</small></div></div>`
}

export function upgradeHint(m, data, thumb) {
  const max = m.ranks?.length ? m.ranks.length - 1 : m.maxRank
  const rank = Number(data.level ?? max)
  const socket = data.socket === 'match' ? m.polarity : data.socket
  const slot = { name: m.name, rank, match: false, polarity: socket }
  const rule = stacking(m.name)
  const polarity = m.polarity === 'aura' ? 'universal' : m.polarity
  const cost = capacity(m, slot)
  const base = capacity(m, { ...slot, polarity: '' })
  const state = polarityState(socket, m)
  const label = cost < 0 ? 'Capacity +' : 'Drain '
  const change = socket && cost !== base ? ' (base ' + Math.abs(base) + ')' : ''
  const effect =
    m.ranks?.[rank]?.join(' · ') || m.info || 'No effect listed for this rank.'
  const meta = [
    Number.isFinite(max) ? 'Rank ' + rank + ' of ' + max : '',
    m.rarity,
    m.compat || m.type,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    header(m, thumb, meta) +
    `<p>${e(effect)}</p>` +
    (rule
      ? `<div class="hint-rule"><b>${e(rule[0])} · ${e(rule[1])}</b>${e(rule[2])}</div>`
      : '') +
    (m.drain != null
      ? `<div class="hint-drain"><span>${glyph(polarity)}${e(polarity)}</span><b class="${state}">${label}${Math.abs(cost)}${change}</b></div>`
      : '')
  )
}

function gearHint(m, thumb) {
  const stats = Object.entries(m.stats || {})
    .filter(([, v]) => v != null)
    .slice(0, 4)
  const meta = [m.category, m.mastery > 0 ? 'MR ' + m.mastery : '']
    .filter(Boolean)
    .join(' · ')
  return (
    header(m, thumb, meta) +
    (m.how || m.passive || m.info ? '<p>' + e(m.how || m.passive || m.info) + '</p>' : '') +
    (m.rewards?.length
      ? '<p>' + m.rewards.map(([name, chance]) => e(name) + ' · ' + e(chance) + '%').join('<br>') + '</p>'
      : m.drops?.length ? '<p>' + e(m.drops[0][0]) + ' · ' + e(m.drops[0][1]) + '%</p>' : '') +
    (stats.length
      ? `<dl>${stats.map(([k, v]) => `<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`
      : '')
  )
}

export function installHints(index, recordFor, thumb, modIndex) {
  const tip = document.createElement('div')
  tip.id = 'atlas-hint'
  tip.setAttribute('role', 'tooltip')
  tip.hidden = true
  document.body.append(tip)
  let active: HTMLElement
  let timer: number
  let leave: number
  let locked = false
  let dragging = false
  function hide() {
    clearTimeout(timer)
    clearTimeout(leave)
    active?.removeAttribute('aria-describedby')
    active = undefined
    locked = false
    tip.hidden = true
    tip.replaceChildren()
  }
  function anchor(node) {
    if (!(node instanceof Element)) return
    const target = node.closest('button,a')
    if (
      target?.matches('[data-gear],[data-upgrade],.peek,[data-power],[data-tip]') ||
      target?.querySelector('[data-upgrade]')
    )
      return target as HTMLElement
  }
  function place(target) {
    const r = target.getBoundingClientRect(),
      w = tip.offsetWidth,
      h = tip.offsetHeight
    const bound = (n, max) => Math.max(10, Math.min(max - 10, n))
    const right = r.right + 10,
      left = r.left - w - 10
    const roomAbove = r.top >= h + 20
    const roomBelow = innerHeight - r.bottom >= h + 20
    const side =
      ((!roomAbove && !roomBelow) || target.closest('#options')) &&
      (right + w <= innerWidth - 10 || left >= 10)
    const x = side
      ? right + w <= innerWidth - 10
        ? right
        : left
      : r.left + (r.width - w) / 2
    const y = side
      ? r.top + (r.height - h) / 2
      : roomAbove || (!roomBelow && r.top > innerHeight - r.bottom)
        ? r.top - h - 10
        : r.bottom + 10
    tip.style.left = bound(x, innerWidth - w) + 'px'
    tip.style.top = bound(y, innerHeight - h) + 'px'
  }
  function show(target: HTMLElement, instant = false) {
    clearTimeout(leave)
    if (target === active || dragging) return
    hide()
    active = target
    timer = window.setTimeout(
      async () => {
        if (active !== target || !target.isConnected) return
        const face = target.matches('.peek')
          ? target
              .closest('.cell,.shared-upgrade')
              .querySelector<HTMLElement>('[data-upgrade]')
          : target.matches('[data-upgrade]')
            ? target
            : target.querySelector<HTMLElement>('[data-upgrade]')
        const name =
          target.dataset.gear || target.dataset.power || target.dataset.tip || face?.dataset.upgrade
        if (!name) return
        try {
          const gear = target.dataset.gear
          const m = target.dataset.power || target.dataset.tip
            ? { name, info: target.dataset.description }
            : gear
              ? await recordFor(index.find((x) => x[0] === name))
              : (await upgrades().catch(() => null))?.get(name) ||
                modIndex.get(name)
          if (active !== target || !target.isConnected) return
          if (!m) return hide()
          const expanded =
            !gear &&
            !target.dataset.power &&
            m.category === 'Mods' &&
            innerWidth > 840 &&
            innerHeight > 650
          tip.classList.toggle('full-hint', !!expanded)
          tip.innerHTML = target.dataset.power || target.dataset.tip
            ? `<strong>${e(name)}</strong><p>${e(m.info)}</p>`
            : gear
              ? gearHint(m, thumb)
              : upgradeHint(m, face.dataset, thumb)
          if (expanded) {
            const data = face.dataset
            const s =
              data.level == null
                ? undefined
                : {
                    name,
                    rank: Number(data.level),
                    match: data.socket === 'match',
                    polarity:
                      data.socket === 'match' ? m.polarity : data.socket,
                  }
            tip.querySelector('.hint-heading .thumb')?.remove()
            tip.querySelector('p')?.remove()
            tip.insertAdjacentHTML(
              'afterbegin',
              `<div class="mod-preview">${modCard(m, thumb(name), s, true)}</div>`,
            )
          }
          tip.hidden = false
          tip.scrollTop = 0
          target.setAttribute('aria-describedby', tip.id)
          place(
            target.matches('.peek')
              ? target.closest('.cell,.shared-upgrade')
              : target,
          )
        } catch {
          if (active === target) hide()
        }
      },
      instant ? 0 : target.dataset.tip ? 380 : 210,
    )
  }
  document.addEventListener('pointerover', (ev) => {
    if (ev.pointerType === 'touch' || locked) return
    const target = anchor(ev.target)
    if (target) show(target)
    else if (tip.contains(ev.target as Node)) clearTimeout(leave)
  })
  document.addEventListener('pointerout', (ev) => {
    if (!active || locked || ev.pointerType === 'touch') return
    const next = ev.relatedTarget as Node
    if (next instanceof Node && (active.contains(next) || tip.contains(next)))
      return
    clearTimeout(leave)
    leave = window.setTimeout(hide, 120)
  })
  document.addEventListener('focusin', (ev) => {
    const target = anchor(ev.target)
    if (target?.matches(':focus-visible') && !target.matches('.peek'))
      show(target, true)
  })
  document.addEventListener('focusout', (ev) => {
    if (ev.target === active) hide()
  })
  document.addEventListener('pointerdown', (ev) => {
    const node = ev.target as Element
    if (!tip.contains(node) && !node.closest('.peek,[data-power],.page-help')) hide()
  })
  document.addEventListener('click', (ev) => {
    const peek = (ev.target as Element).closest<HTMLElement>(
      '.peek,[data-power],.page-help',
    )
    if (!peek) return
    if (active === peek && locked) return hide()
    show(peek, true)
    locked = true
  })
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') hide()
  })
  document.addEventListener('dragstart', () => {
    dragging = true
    hide()
  })
  document.addEventListener('dragend', () => (dragging = false))
  document.addEventListener('drop', () => (dragging = false), true)
  document.addEventListener(
    'scroll',
    (ev) => {
      if (ev.target !== tip) hide()
    },
    true,
  )
  for (const type of ['resize', 'hashchange', 'blur'])
    window.addEventListener(type, hide)
}
