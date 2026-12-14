import { escape as e } from './shared'
import {
  readBook,
  relicBookKey,
  levels,
  relicURL,
  runChance,
  traces,
  type Relic,
  type Rewards,
} from './relics'
import { playEquipTone } from './sound'
const icon = (s: string) => '<i data-lucide="' + s + '"></i>'
let cache: Rewards
export async function planner(
  host: HTMLElement,
  params: URLSearchParams,
  thumb: (s: string) => string,
  icons: () => void,
  index: any[],
) {
  if (!cache) {
    try {
      const res = await fetch('./data/relics.json')
      if (!res.ok) throw Error()
      cache = await res.json()
    } catch {
      if (!host.isConnected) return
      host.innerHTML =
        '<p>Could not load relic rewards.</p><button>Retry</button>'
      host.querySelector('button').onclick = () =>
        planner(host, params, thumb, icons, index)
      return
    }
  }
  if (!host.isConnected) return
  const book = readBook()
  book.acquired ??= {}
  const q = params.get('q')?.trim() || ''
  const names = Object.keys(cache).sort()
  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const target = names.find((n) => normalize(n) === normalize(q))
  const art = (name: string) =>
    thumb(name.replace(/^\d+x /i, '').replace(/^Forma Blueprint$/, 'Forma'))
  const detail = (r: Relic, i = 0) => r.name + (r.fixed ? '' : ' ' + levels[i])
  const counts = (r: Relic) =>
    levels.map((_, i) => {
      const n = book.owned[r.name]?.[i]
      return Number.isSafeInteger(n) && n > 0 ? n : 0
    })
  const total = (r: Relic) => counts(r).reduce((a, b) => a + b, 0)
  const $ = <T extends HTMLElement = HTMLElement>(s: string) =>
    host.querySelector<T>(s)
  if (!target) {
    host.innerHTML =
      '<p>Choose a reward to compare relics, refinement costs, and squad odds.</p><label class="reward-search">' +
      icon('search') +
      '<input type="search" aria-label="Find a relic reward" placeholder="Try Wisp Prime or Forma" value="' +
      e(q) +
      '"></label><div id="reward-results"></div>'
    const field = $<HTMLInputElement>('input')
    function search() {
      const words = field.value.trim().toLowerCase().split(/\s+/)
      const hits = names.filter((n) =>
        words.every((w) => n.toLowerCase().includes(w)),
      )
      const saved = names.filter((n) =>
        book.goals[n]?.startsWith?.('#planner?'),
      )
      const row = (n: string, saved = false) => {
        const rows = cache[n]
        return (
          '<a href="' +
          e(saved ? book.goals[n] : relicURL(n)) +
          '">' +
          art(n) +
          '<span><b>' +
          e(n) +
          '</b><small>' +
          (book.acquired[n] ? 'Acquired · ' : '') +
          rows.length +
          (rows.length === 1 ? ' relic' : ' relics') +
          (rows.every((r) => r.vaulted) ? ' · Vaulted' : '') +
          '</small></span>' +
          icon(saved ? 'bookmark-check' : 'arrow-right') +
          '</a>'
        )
      }
      const start = !field.value.trim()
      const picks = [
        'Wisp Prime Blueprint',
        'Forma Blueprint',
        'Rhino Prime Chassis Blueprint',
        'Lohk',
      ].filter((n) => names.includes(n))
      $('#reward-results').innerHTML =
        (start && saved.length
          ? '<h2>Saved goals</h2><div class="reward-grid">' +
            saved.map((n) => row(n, true)).join('') +
            '</div>'
          : '') +
        (start
          ? '<h2>Quick picks</h2><div class="reward-grid picks">' +
            picks.map((n) => row(n)).join('') +
            '</div>'
          : '') +
        '<h2>' +
        hits.length +
        ' rewards</h2>' +
        (hits.length
          ? '<div class="reward-grid" id="hits"></div>'
          : '<p>No matching rewards. Try a part name, or <a class="gold" href="#relic">search by relic code</a>.</p>')
      let offset = 0
      const more = document.createElement('button')
      more.textContent = 'Show more rewards'
      function batch() {
        const group = hits.slice(offset, offset + 24)
        $('#hits').insertAdjacentHTML(
          'beforeend',
          group.map((n) => row(n)).join(''),
        )
        if (offset)
          $('#hits').children[offset]?.scrollIntoView({ block: 'nearest' })
        offset += group.length
        if (offset < hits.length) $('#reward-results').append(more)
        else more.remove()
        icons()
      }
      more.onclick = batch
      if (hits.length) batch()
    }
    field.oninput = search
    field.onkeydown = (ev) => {
      if (ev.key === 'Enter' && field.value.trim()) $('#hits a')?.click()
    }
    search()
    icons()
    return
  }
  const rows = cache[target]
  let r =
    rows.find((x) => x.name === params.get('code')) ||
    rows.find((x) => total(x)) ||
    rows[0]
  let rank = levels.indexOf(params.get('level'))
  let squad = [1, 2, 3, 4].includes(Number(params.get('squad')))
    ? Number(params.get('squad'))
    : 1
  let owned = false
  let vault = 'all'
  let filter = ''
  let limit = 24
  const best = (x: Relic) =>
    x.chances.indexOf(Math.max(...x.chances.map((n) => n || 0)))
  if (!r.chances[rank]) rank = best(r)
  const url = () => relicURL(target, r.name, r.fixed ? '' : levels[rank], squad)
  const item = target.replace(/^\d+x /i, '')
  const targetTitle = index.some((x) => x[0] === item)
    ? '<a href="#items?q=' +
      encodeURIComponent(item) +
      '">' +
      e(target) +
      '</a>'
    : e(target)
  host.innerHTML =
    '<a href="#planner" class="back-plan">' +
    icon('arrow-left') +
    'All rewards</a><div class="plan-target">' +
    art(target) +
    '<div><h1>Relic Planner</h1><p>Target reward · <b>' +
    targetTitle +
    '</b></p></div><button id="save-goal"></button></div><div id="plan-status" role="status"></div><div class="plan-columns"><section class="matches"><div class="plan-head"><h2>' +
    icon('layers') +
    'Matching relics</h2><button id="owned">Owned only</button></div>' +
    (rows.some((x) => x.vaulted) && rows.some((x) => !x.vaulted)
      ? '<select id="vault" aria-label="Filter vault status"><option value="all">All relics</option><option value="available">Unvaulted</option><option value="vaulted">Vaulted</option></select>'
      : '') +
    (rows.length > 12
      ? '<label class="reward-search">' +
        icon('search') +
        '<input id="match-filter" type="search" placeholder="Filter by era or code" aria-label="Filter by era or code"></label>'
      : '') +
    '<div class="panel" id="relic-list"></div><p>Use the pencil to track copies on this device. You can open vaulted relics you own.</p><small>Reward data from WFCD · <a class="gold" href="https://wiki.warframe.com/w/Void_Relics">Refinement guide ↗</a></small></section><section class="panel run" id="run" tabindex="-1"></section></div><dialog id="count-editor" aria-labelledby="edit-title"></dialog>'
  host.parentElement.querySelector(':scope > h1')?.remove()

  const persist = (message: string) => {
    try {
      localStorage.setItem(relicBookKey, JSON.stringify(book))
      $('#plan-status').textContent = message
    } catch {
      $('#plan-status').textContent =
        'Browser storage unavailable. Changes only last on this page.'
    }
  }
  function list() {
    $('#owned').setAttribute('aria-pressed', String(owned))
    const filtered = rows.filter(
      (x) =>
        (!owned || total(x)) &&
        (vault === 'all' ||
          (vault === 'vaulted' ? x.vaulted : x.vaulted === false)) &&
        normalize(x.name).includes(filter),
    )
    const visible = filtered.slice(0, limit)
    if (!filter && !owned && vault === 'all' && !visible.includes(r))
      visible.unshift(r)
    $('#relic-list').innerHTML =
      '<div class="match-label"><span>Relic</span><span>Owned</span><span>Solo odds</span></div>' +
      visible
        .map((x) => {
          const i = rows.indexOf(x)
          const value = x.chances[x.fixed ? 0 : rank]
          const estimate = traces(counts(x), rank)
          return (
            '<div class="match-row"><button data-rel="' +
            i +
            '" aria-pressed="' +
            (r === x) +
            '">' +
            thumb(detail(x)) +
            '<span><b>' +
            e(x.name) +
            '</b><small>' +
            (x.vaulted
              ? 'Vaulted'
              : x.vaulted === false
                ? 'Unvaulted'
                : 'Status unknown') +
            '</small></span><span>' +
            total(x) +
            '</span><span>' +
            (value ? value + '%' : 'N/A') +
            (!x.fixed && rank > 0
              ? '<small>' +
                (estimate.start < 0 && total(x)
                  ? 'Need copy'
                  : estimate.cost + ' traces') +
                '</small>'
              : '') +
            '</span>' +
            (x === r ? icon('check') : '') +
            '</button><button data-edit="' +
            i +
            '" aria-label="Edit owned ' +
            e(x.name) +
            '" title="Edit owned copies">' +
            icon('pencil') +
            '</button></div>'
          )
        })
        .join('') +
      (!visible.length
        ? '<p>No matches. Clear the filter or turn off Owned only.</p>'
        : '') +
      (filtered.length > limit
        ? '<button id="load-relics">Show more · ' +
          limit +
          ' of ' +
          filtered.length +
          '</button>'
        : '')
    icons()
  }
  function draw(animate = false) {
    history.replaceState(history.state, '', url())
    const saved = book.goals[target] === url()
    const save = $('#save-goal')
    save.innerHTML =
      icon(saved ? 'bookmark-check' : 'bookmark') +
      '<span>' +
      (saved ? 'Saved' : book.goals[target] ? 'Update goal' : 'Save goal') +
      '</span>'
    save.setAttribute(
      'aria-label',
      saved ? 'Remove saved goal' : save.textContent,
    )
    save.setAttribute('aria-pressed', String(saved))
    const level = r.fixed ? '' : levels[rank]
    const chance = r.chances[rank]
    const result = runChance(chance, squad)
    const { start, cost } = traces(counts(r), rank)
    const era = r.name.split(' ')[0]
    const choices = (labels: string[], mode: string, selected: number) =>
      '<div class="choices">' +
      labels
        .map(
          (l, i) =>
            '<button data-' +
            mode +
            '="' +
            i +
            '" aria-pressed="' +
            (i === selected) +
            '" ' +
            (mode === 'rank' && !r.chances[i] ? 'disabled' : '') +
            '>' +
            l +
            '</button>',
        )
        .join('') +
      '</div>'
    const fissures =
      '#rotations?fissures=1&tier=' +
      encodeURIComponent(era) +
      '&' +
      url().split('?')[1]
    $('#run').innerHTML =
      '<div class="plan-head"><h2>' +
      icon('target') +
      'Plan a run</h2><button data-edit="' +
      rows.indexOf(r) +
      '" class="edit-copy">' +
      total(r) +
      ' owned ' +
      icon('pencil') +
      '</button></div>' +
      '<div class="forecast"><a aria-label="View ' +
      e(detail(r, rank)) +
      '" href="#relic?q=' +
      encodeURIComponent(detail(r, rank)) +
      '">' +
      thumb(detail(r, rank)) +
      '</a><div aria-live="polite"><b>' +
      e(r.name) +
      (level ? ' · ' + level : '') +
      '</b><strong class="' +
      (animate ? 'updated' : '') +
      '">' +
      (result === null ? 'N/A' : result + '%') +
      '</strong>Chance per run</div></div>' +
      (r.fixed
        ? '<p>This relic has no refinement levels.</p>'
        : '<div class="plan-field"><b>Refinement</b><span>' +
          (cost
            ? cost + ' Void Traces from ' + levels[Math.max(0, start)]
            : 'No Void Traces needed') +
          '</span></div>' +
          choices(levels, 'rank', rank)) +
      '<div class="plan-field"><b>Squad size</b><span>' +
      chance +
      '% each</span></div>' +
      choices(
        ['Solo', '2 players', '3 players', '4 players'],
        'squad',
        squad - 1,
      ) +
      '<p>' +
      (squad === 1
        ? 'Only your relic counts.'
        : 'All ' + squad + ' players open ' + e(detail(r, rank)) + '.') +
      (start < 0 && total(r) ? ' You only own higher refinements.' : '') +
      '</p>' +
      '<a class="find-run" href="' +
      e(fissures) +
      '">Find ' +
      e(era) +
      ' fissures ' +
      icon('arrow-right') +
      '</a>' +
      '<div class="plan-next"><a href="#relic?q=' +
      encodeURIComponent(detail(r, rank)) +
      '">Reward table</a><button id="acquired" aria-pressed="' +
      !!book.acquired[target] +
      '">' +
      (book.acquired[target]
        ? icon('check') + 'Acquired · Undo'
        : 'Mark acquired') +
      '</button></div>'
    list()
  }
  function edit(x: Relic) {
    const dialog = $<HTMLDialogElement>('dialog')
    dialog.innerHTML =
      '<form><h2 id="edit-title">' +
      e(x.name) +
      ' owned</h2>' +
      counts(x)
        .slice(0, x.fixed ? 1 : 4)
        .map(
          (n, i) =>
            '<label>' +
            thumb(detail(x, i)).replace('loading="lazy"', 'loading="eager"') +
            (x.fixed ? 'Copies' : levels[i]) +
            '<input required type="number" min="0" max="99999" inputmode="numeric" value="' +
            n +
            '"></label>',
        )
        .join('') +
      '<div><button type="button">Cancel</button><button class="find-run">Save counts</button></div></form>'
    dialog.querySelector('button').onclick = () => dialog.close()
    dialog.querySelector('form').onsubmit = (ev) => {
      ev.preventDefault()
      book.owned[x.name] = Array.from(
        dialog.querySelectorAll('input'),
        (el) => el.valueAsNumber,
      )
      dialog.close()
      persist('')
      draw()
      void playEquipTone()
      const trigger = host.querySelector<HTMLButtonElement>(
        '.match-row [data-edit="' + rows.indexOf(x) + '"]',
      )
      if (
        trigger &&
        trigger.getBoundingClientRect().top < innerHeight &&
        trigger.getBoundingClientRect().bottom > 0
      )
        trigger.focus({ preventScroll: true })
      else $('#run .edit-copy').focus({ preventScroll: true })
    }
    dialog.showModal()
  }
  const vaultFilter = $<HTMLSelectElement>('#vault')
  if (vaultFilter)
    vaultFilter.onchange = () => {
      vault = vaultFilter.value
      limit = 24
      list()
    }
  const filterBox = $<HTMLInputElement>('#match-filter')
  if (filterBox)
    filterBox.oninput = () => {
      filter = normalize(filterBox.value)
      limit = 24
      list()
    }
  host.onclick = (ev) => {
    const b = (ev.target as Element).closest('button')
    if (!b || b.closest('dialog')) return
    const d = b.dataset
    if (d.edit != null) return edit(rows[Number(d.edit)])
    if (b.id === 'acquired') {
      book.acquired[target] = !book.acquired[target]
      persist(
        book.acquired[target]
          ? 'Marked acquired on this device.'
          : 'Acquired mark removed.',
      )
      draw()
      $('#acquired').focus({ preventScroll: true })
      void playEquipTone()
      return
    }
    if (b.id === 'save-goal') {
      const remove = book.goals[target] === url()
      if (remove) delete book.goals[target]
      else book.goals[target] = url()
      persist(
        remove
          ? 'Goal removed.'
          : 'Saved on this device. Find it under All rewards.',
      )
      draw()
      void playEquipTone(remove)
      return
    }
    if (b.id === 'load-relics') {
      const before = limit
      limit += 24
      list()
      host.querySelectorAll<HTMLButtonElement>('[data-rel]')[before]?.focus()
      return
    }
    if (b.id === 'owned') {
      owned = !owned
      limit = 24
      list()
      return
    }
    if (d.rel != null) {
      r = rows[Number(d.rel)]
      if (!r.chances[rank]) rank = best(r)
    } else if (d.rank != null) rank = Number(d.rank)
    else if (d.squad != null) squad = Number(d.squad) + 1
    else return
    $('#plan-status').textContent = ''
    draw(true)
    void playEquipTone(true)
    if (d.rel != null && matchMedia('(max-width:780px)').matches) {
      $('#run').focus({ preventScroll: true })
      $('#run').scrollIntoView({ block: 'start' })
    } else {
      const attr = Object.keys(d)[0]
      $('[data-' + attr + '="' + d[attr] + '"]')?.focus({ preventScroll: true })
    }
  }
  draw()
}
