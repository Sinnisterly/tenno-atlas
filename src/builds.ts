import { atDate } from './patches'
import { escape as e } from './shared'
import { guides, reviewed, selectGuides, gearDirectory } from './guides'
const star =
  '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.65" fill="none" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.6 15 9l7 .9-5 4.9 1.2 7L12 18.4l-6.2 3.4 1.2-7-5-4.9L9 9Z"/></svg>'
export function directory(
  host: HTMLElement,
  params: URLSearchParams,
  index: any[],
  thumb: (name: string) => string,
) {
  const types = new Map<string, string>(
    index.map(([item, group]) => [
      item,
      group === 'Sentinels' ? 'Companions' : group,
    ]),
  )
  const key = 'tenno-atlas:guides:' + location.pathname
  let saved = new Set<string>()
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]')
    if (Array.isArray(stored))
      saved = new Set(
        guides.filter((g) => stored.includes(g.url)).map((g) => g.url),
      )
  } catch {}
  function select(name: string, title: string, options: string[][]) {
    return (
      '<select name="' +
      name +
      '" aria-label="' +
      (name === 'sort' ? 'Sort guides by' : title) +
      '">' +
      [['', title], ...options]
        .map(
          ([v, label]) =>
            '<option value="' +
            e(v) +
            '" ' +
            (params.get(name) === v ? 'selected' : '') +
            '>' +
            e(label) +
            '</option>',
        )
        .join('') +
      '</select>'
    )
  }
  const values = (list: string[]) =>
    [...new Set(list)].sort().map((x) => [x, x])
  const gear = params.getAll('item')
  host.innerHTML = `<form id="build-controls">
 <div class="build-tools"><input type="search" name="q" aria-label="Search guides" placeholder="Search gear, creators, or playstyles" value="${e(params.get('q'))}" maxlength="100">
 <button type="button" id="favorites">${star} Favorites <span></span></button></div>
 <button type="button" id="filter-toggle" aria-expanded="false" aria-controls="guide-filters">Filters</button>
 <div class="build-filters" id="guide-filters">
 ${select('type', 'All gear', values(guides.map((g) => types.get(g.item) || 'Other')))}
 ${select('style', 'All playstyles', values(guides.map((g) => g.style)))}
 ${select('max', 'Any Forma', [
   ['0', 'No Forma'],
   ['2', 'Up to 2 Forma'],
   ['4', 'Up to 4 Forma'],
   ['6', 'Up to 6 Forma'],
 ])}
 ${select('source', 'All sources', values(guides.map((g) => g.source)))}
 ${select('patch', 'All patches', [
   ...[...new Set(guides.map((g) => g.patch.split('.')[0]).filter(Boolean))]
     .sort()
     .reverse()
     .map((v) => [v, 'Update ' + v]),
   ['unknown', 'Unknown patch'],
 ])}
 </div>
 ${gear.length ? '<div class="gear-scope">Gear · ' + gear.map(e).join(' · ') + '</div>' : ''}
 <div id="filter-summary"></div>
 <div class="build-range"><div class="guide-count"><span aria-live="polite" id="count"></span><button type="button" id="clear">Reset</button></div><label>Sort by ${select(
   'sort',
   'Featured',
   [
     ['votes', 'Most votes'],
     ['recent', 'Newest posted'],
     ['forma', 'Lowest Forma'],
     ['name', 'Gear name'],
     ['creator', 'Creator'],
   ],
 )}</label></div>
 <div id="vote-note" hidden>Overframe votes as of ${reviewed}. Guides without a count appear last.</div></form><div id="save-status" role="status"></div>
 <details class="patch-help"><summary>How we estimate patches</summary>We compare the original post date with <a class="gold" href="https://www.warframe.com/en/patch-notes/pc">PC patch notes ↗</a>. For collections, we use the date the collection began. Check the guide for changes since then. If the source only shows how long ago it was edited, the patch stays unknown.</details><div id="guide-list"></div>
 <p class="source-note">Guides open on the creator’s site. <span id="snapshot-date">Overframe votes are snapshots from ${reviewed}.</span> Favorites stay in this browser.</p>`
  const form = host.querySelector('form')
  const favorites = host.querySelector<HTMLButtonElement>('#favorites')
  const results = host.querySelector<HTMLElement>('#guide-list')
  const toggle = form.querySelector<HTMLButtonElement>('#filter-toggle')
  toggle.onclick = () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'))
  }
  let limit = 24
  const more = document.createElement('button')
  more.className = 'more-guides'
  const external = document.createElement('div')
  external.className = 'actions'
  results.after(more, external)
  more.onclick = () => {
    const firstNew = limit
    limit += 24
    refresh()
    const link = results.children[firstNew].querySelector<HTMLElement>('.guide-link')
    link.focus({ preventScroll: true })
    link.scrollIntoView({ block: 'nearest' })
  }
  function refresh() {
    favorites.setAttribute('aria-pressed', String(params.has('saved')))
    favorites.querySelector('span').textContent = String(saved.size)
    form.querySelector<HTMLElement>('#clear').hidden = !params.toString()
    form.querySelector<HTMLElement>('#vote-note').hidden =
      params.get('sort') !== 'votes'
    host.querySelector<HTMLElement>('#snapshot-date').hidden =
      params.get('sort') === 'votes'
    const filters = Array.from(form.querySelectorAll<HTMLSelectElement>('.build-filters select'))
      .filter((el) => el.value)
      .map((el) => el.selectedOptions[0].text)
    form.querySelector('#filter-summary').textContent = filters.join(' · ')
    const list = selectGuides(params, types, saved)
    more.hidden = list.length <= limit
    more.textContent = 'Show ' + Math.min(24, list.length - limit) + ' more'
    const names = params.getAll('item')
    const name =
      names.length === 1
        ? names[0]
        : names.length === 0
          ? Array.from(types.keys()).find(
              (x) => x.toLowerCase() === params.get('q')?.trim().toLowerCase(),
            )
          : ''
    external.innerHTML =
      name && gearDirectory(name, types.get(name)) && !params.has('saved')
        ? '<a target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=' +
          encodeURIComponent('Warframe ' + name + ' build') +
          '">Search YouTube for ' +
          e(name) +
          ' builds ↗</a>'
        : ''
    host.querySelector('#count').textContent =
      (list.length > limit ? limit + ' of ' : '') + list.length + (list.length === 1 ? ' guide' : ' guides')
    results.innerHTML =
      list
        .slice(0, limit)
        .map((g) => {
          const active = saved.has(g.url)
          return `<article class="build-card">
 <a class="guide-link" data-gear="${e(g.item)}" href="${e(g.url)}" target="_blank" rel="noopener noreferrer">
 <div class="build-art">${thumb(g.item)}<small>${g.forma === null ? (g.source === 'YouTube' ? 'Video' : 'Loadout') : g.forma + ' Forma'}</small></div>
 <div class="build-caption"><h2>${e(g.item)}</h2><div>${e(g.title || g.style)}</div><small>${e(g.creator)}${g.title !== g.style ? ' · ' + e(g.style) : ''}</small></div>
 <div class="patch-stamp">${g.patch ? 'PC ' + e(g.patch) + ' · estimated' : 'Patch unknown'}${g.posted ? '<small>Posted ' + g.posted + (g.updated && g.updated !== g.posted ? '<br>Updated ' + g.updated + ' · PC ' + atDate(g.updated) : '') + '</small>' : ''}</div>
 <div class="byline"><span>${e(g.source)} ↗</span>${g.votes != null ? '<small>' + g.votes.toLocaleString('en-US') + ' votes</small>' : ''}</div></a>
 <button class="save" type="button" aria-pressed="${active}" title="${active ? 'Remove from favorites' : 'Save to favorites'}" aria-label="Favorite ${e(g.item)} by ${e(g.creator)}">${star}</button>
 </article>`
        })
        .join('') ||
      '<div class="no-guides"><h2>' +
        (params.has('saved') && !saved.size
          ? 'No favorites yet'
          : 'No matching guides') +
        '</h2><p>' +
        (params.has('saved') && !saved.size
          ? 'Use the star on a guide to save it here.'
          : 'Try a different search or clear your filters.') +
        '</p><a class="gold" href="#builds">Browse all guides</a></div>'
    results
      .querySelectorAll<HTMLButtonElement>('.save')
      .forEach((button, i) => {
        button.onclick = () => {
          const id = list[i].url
          if (saved.has(id)) saved.delete(id)
          else saved.add(id)
          try {
            localStorage.setItem(key, JSON.stringify([...saved]))
          } catch {
            host.querySelector('#save-status').textContent =
              'Browser storage is unavailable. Favorites will reset when you leave this page.'
          }
          if (!params.has('saved')) {
            const active = saved.has(id)
            button.setAttribute('aria-pressed', String(active))
            button.title = active ? 'Remove from favorites' : 'Save to favorites'
            button.classList.toggle('just-saved', active)
            favorites.querySelector('span').textContent = String(saved.size)
            return
          }
          const keyboard = button.matches(':focus-visible')
          refresh()
          if (keyboard)
            (
              results.querySelectorAll<HTMLButtonElement>('.save')[
                Math.min(i, results.children.length - 1)
              ] || favorites
            ).focus()
        }
      })
  }
  function update() {
    limit = 24
    const qs = params.toString()
    history.replaceState(null, '', '#builds' + (qs ? '?' + qs : ''))
    refresh()
  }
  form.onsubmit = (ev) => ev.preventDefault()
  form.oninput = (ev) => {
    const el = ev.target as HTMLInputElement
    if (el.value) params.set(el.name, el.value)
    else params.delete(el.name)
    update()
  }
  favorites.onclick = () => {
    if (params.has('saved')) params.delete('saved')
    else params.set('saved', '1')
    update()
  }
  host.querySelector<HTMLButtonElement>('#clear').onclick = () => {
    form
      .querySelectorAll('select,input')
      .forEach((el: HTMLInputElement) => (el.value = ''))
    params = new URLSearchParams()
    host.querySelector('.gear-scope')?.remove()
    form.querySelector('input').focus()
    update()
  }
  refresh()
}
