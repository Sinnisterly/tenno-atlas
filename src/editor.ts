import { modCard, glyph, upgradeData } from './mod-card'
import { upgrades } from './hints'
import { choose } from './choose'
import MarkdownIt from 'markdown-it'
import { escape as e, art } from './shared'
import {
  compute,
  capacity,
  slotName,
  fits,
  validPlan,
  newPlan,
  type Plan,
} from './calculator'
import { mechanics, overview } from './mechanics'
import { loadPatches, currentPatch, patchLabel, atDate } from './patches'
import { basePolarity, polarities, polarityState } from './calculator'

const md = new MarkdownIt({ html: false, breaks: true })
md.disable('image')
const key = 'atlas:plans:' + location.pathname
const resume = key + ':resume'
const hash = (plan: Plan) =>
  '#creator?' + new URLSearchParams({ build: JSON.stringify(plan) })
function readPlans(): Plan[] {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]').filter(validPlan)
  } catch {
    return []
  }
}
async function request(base, body?, params = '') {
  const r = await fetch(
    base + '/api/community' + params,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  if (r.status === 404)
    throw Error(
      'Player builds need Discord sign-in and a database on this host. You can still save builds and share links.',
    )
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Could not update the build.')
  return data
}
function signIn(base, plan?: Plan) {
  if (base && new URL(base).origin !== location.origin) {
    location.href = base + '/' + (plan ? hash(plan) : '#community')
    return
  }
  if (plan) sessionStorage.setItem(resume, JSON.stringify(plan))
  else sessionStorage.removeItem(resume)
  location.href = '/auth/login?for=builds'
}
async function gallery(host, params, thumb, base, modIndex) {
  if (params.has('resume')) {
    const saved = sessionStorage.getItem(resume)
    sessionStorage.removeItem(resume)
    if (saved && validPlan(JSON.parse(saved))) {
      location.replace(hash(JSON.parse(saved)))
      return
    }
  }
  const data = await request(base, null, '?' + params)
  const page = Math.max(0, parseInt(params.get('page')) || 0)
  const pager = (n) =>
    '#community?sort=' +
    (params.get('sort') === 'new' ? 'new' : 'top') +
    '&page=' +
    n
  host.innerHTML = `<div class="actions"><a href="#creator">Create build</a><a href="#community">Top rated</a><a href="#community?sort=new">Newest</a>${!data.signedIn ? '<button id="login">' + (base ? 'Open voting on the Worker' : 'Sign in with Discord') + '</button>' : ''}</div><p role="status"></p>${
    data.rows
      .map((row) => {
        const p = JSON.parse(row.plan)
        const stamp = patchLabel(
          p.patch || atDate(new Date(row.created).toISOString().slice(0, 10)),
        )
        return `<article class="panel public-plan"><div class="plan-entry">${thumb(p.gear)}<div><a href="${e(hash(p))}"><small>${e(p.gear)} · ${stamp}${p.patch ? '' : ' (estimated)'}</small><h2>${e(p.title)}</h2></a><div class="mod-row">${p.slots
          .filter((s) => s.name)
          .map(
            (s) =>
              `<div class="shared-upgrade"><a href="#wiki?q=${encodeURIComponent(s.name)}">${
                modIndex.has(s.name)
                  ? modCard(modIndex.get(s.name), thumb(s.name), s)
                  : `<span class="arcane-art" ${upgradeData(s.name, s)}>${thumb(s.name)}<b>${e(s.name)}</b><small>Rank ${s.rank}</small></span>`
              }</a><button class="peek" aria-label="Details for ${e(s.name)}" type="button">i</button></div>`,
          )
          .join('')}</div></div></div><div class="actions">${
          row.mine
            ? '<button data-id="' +
              row.id +
              '" data-action="remove">Remove my build</button>'
            : [-1, 1]
                .reverse()
                .map(
                  (v) =>
                    `<button data-action="vote" data-id="${row.id}" data-value="${row.vote === v ? 0 : v}" aria-pressed="${row.vote === v}">${v === 1 ? 'Upvote' : 'Downvote'}</button>`,
                )
                .join('')
        }<b>Score ${row.score}</b></div></article>`
      })
      .join('') || '<p>No builds published yet.</p>'
  }<div class="actions">${page ? '<a href="' + pager(page - 1) + '">Previous</a>' : ''}${data.more ? '<a href="' + pager(page + 1) + '">Next</a>' : ''}</div>`
  host.querySelectorAll('button[data-action], #login').forEach(
    (button) =>
      (button.onclick = async () => {
        const { action, id, value } = button.dataset
        if (!data.signedIn) return signIn(base)
        if (
          action === 'remove' &&
          !confirm('Remove this public build and its votes?')
        )
          return
        try {
          button.disabled = true
          await request(base, { action, id, value: Number(value) })
          await gallery(host, params, thumb, base, modIndex)
        } catch (err) {
          host.querySelector('[role=status]').textContent = err.message
          button.disabled = false
        }
      }),
  )
}

export async function editor(
  host,
  params,
  index,
  recordFor,
  thumb,
  base,
  community,
  playerBuilds,
  modIndex,
) {
  host.innerHTML =
    '<div class="actions"><a href="#creator">Create build</a><a href="#builds">Build directory</a></div>'
  try {
    await loadPatches()
    if (community) return await gallery(host, params, thumb, base, modIndex)
    const gear = index.filter((x) =>
      ['Warframes', 'Primary', 'Secondary', 'Melee'].includes(x[1]),
    )
    const saved = readPlans()
    if (!params.get('q') && !params.has('build'))
      return choose(host, params.get('kind'), gear, thumb, saved, hash)
    host.insertAdjacentHTML('beforeend', '<p role="status">Loading mods and Arcanes...</p>')
    const loading = host.querySelector('[role="status"]')
    const mods = await upgrades().catch(() => null)
    if (!mods) {
      loading.textContent = 'Could not load mods and Arcanes. '
      const retry = document.createElement('button')
      retry.textContent = 'Try again'
      retry.onclick = () => editor(host, params, index, recordFor, thumb, base, community, playerBuilds, modIndex)
      loading.append(retry)
      return
    }
    loading.remove()
    const list = [...mods.values()]
    const incoming = params.has('build')
      ? JSON.parse(params.get('build'))
      : newPlan(params.get('q'))
    if (!validPlan(incoming)) throw Error('Invalid build link.')
    let plan: Plan = incoming
    plan.level ??= 30
    plan.stacked ??= false
    const row = gear.find((x) => x[0] === plan.gear)
    if (!row) throw Error('This gear is unavailable.')
    const item = await recordFor(row)
    const frame = item.category === 'Warframes'
    if (!params.has('build')) {
      plan.patch = currentPatch()
      plan.slots.forEach((s, i) => (s.polarity = basePolarity(item, i)))
    } else {
      plan.slots.forEach((s) => {
        if (s.polarity == null)
          s.polarity = s.match ? mods.get(s.name)?.polarity || '' : ''
      })
    }
    const el = (s: string): any => host.querySelector(s)
    const button = (id, title) =>
      '<button type="button" id="' + id + '">' + title + '</button>'
    let active = 0
    const available = plan.slots.map((_, i) =>
      list.filter((m) => fits(item, m, i)),
    )
    const categories = frame ? 'frame' : 'weapon'
    const activeSlots = [9, 8, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7].filter(
      (i) => available[i].length || plan.slots[i].name,
    )
    const labels = ['A', 'B', 'C']
    const configs: Plan[] = labels.map((label, i) => {
      if (!i) return plan
      const draft = newPlan(plan.gear)
      draft.level = 30
      draft.patch = currentPatch()
      draft.stacked = false
      draft.slots.forEach((s, j) => (s.polarity = basePolarity(item, j)))
      draft.title = plan.gear + ' · Config ' + label
      return draft
    })
    const histories: Plan[][] = labels.map(() => [])
    let currentConfig = 0
    let history = histories[0]
    const special = (i: number) => i >= 8
    const short = (v: string) =>
      v ? v[0].toUpperCase() + v.slice(1) : 'Neutral'
    const options = (values: string[]) =>
      values
        .map((v) => `<option value="${e(v)}">${e(short(v))}</option>`)
        .join('')
    const upgrade = frame ? 'Reactor' : 'Catalyst'
    host.innerHTML = `<div class="workshop">
    <div class="benchhead"><div class="equipment-art">${thumb(plan.gear)}</div><div class="identity"><small>${e(item.category)} · <span id="version"></span></small><h2>${e(plan.gear)}</h2><a href="#creator?kind=${categories}" id="swap">Change equipment</a></div>
    <label class="plantitle">Build title<input id="title" maxlength="80" value="${e(plan.title)}" placeholder="Name this build"></label>
    <div class="bench-actions">${button('share-plan', 'Copy link')}${button('save-plan', 'Save build')}${playerBuilds ? button('publish', 'Publish') : ''}</div></div>
    <div class="jump">${['Slots', 'Upgrades', 'Stats'].map((name, i) => `<button data-jump="${['.capacity-strip', '#picker', '.totals'][i]}">${name}</button>`).join('')}</div>
    <div id="feedback" role="status"></div>
    <div class="desk">
    <div class="readouts">
    <section class="capacity-strip" aria-label="Mod capacity">
    <div class="capacity-readout"><div><strong id="capacity" role="status"></strong><small id="spent"></small></div>
    <meter id="meter" min="0" max="60" value="0" aria-label="Capacity used"></meter>
    <small id="breakdown"></small></div>
    <div class="power-controls">
    <label>Base capacity<select aria-label="Base capacity" id="level">${Array.from({ length: 31 }, (_, i) => '<option ' + (plan.level === i ? 'selected' : '') + '>' + i + '</option>').join('')}</select></label>
    <button id="double" type="button" aria-label="Orokin ${upgrade}" aria-pressed="${plan.double}"><img alt="" src="./scenes/Orokin${upgrade}.png"><span>Orokin ${upgrade}<small></small></span><i aria-hidden="true"></i></button>
    </div></section>
    <aside class="totals"><div class="stat-tools">${item.attacks?.length ? '<label>Attack<select id="attack">' + item.attacks.map((a, i) => '<option value="' + i + '">' + e(a.name) + '</option>').join('') + '</select></label>' : ''}
    <label>Compare<select id="compare" aria-label="Compare against"></select></label></div>
    <div id="numbers"></div>
    ${item.abilities?.length ? `<div class="powers">${item.abilities.map(([title, description, image]) => `<button data-power="${e(title)}" data-description="${e(description)}" aria-label="${e(title)}">${image ? `<img class="thumb" src="${e(art(image))}" alt="">` : e(title)}</button>`).join('')}</div>` : ''}
    <details class="math-notes"><summary>Calculation notes</summary><div id="warnings"></div></details></aside>
    </div>
    <div class="rack">
    <div class="racktools">
    <div class="configs" role="group" aria-label="Build configurations">${labels.map((x, i) => `<button data-config="${i}" aria-pressed="${i === 0}">Config ${x}</button>`).join('')}</div>
    <span id="forma"></span>${button('auto', 'Auto-polarize')}${button('strip', 'Remove all')}${button('undo', 'Undo')}</div>
    <div id="issues" role="status"></div><div id="slots"></div>
    </div>
    <section id="picker" class="bin"><div class="mod-search"><div class="bin-title"><h3></h3><small id="found"></small>
    <button type="button" id="equip-tone" aria-pressed="false" aria-label="Equip sound" title="Turn on equip sound">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z"/><path class="muted" d="m16 10 5 5m0-5-5 5"/><path class="waves" d="M16 9q3 3 0 6m3-9q6 6 0 12"/>
      </svg>
    </button></div>
    <small id="pick-hint"></small>
    <input id="find-mod" type="search" aria-label="Filter compatible upgrades" placeholder="Find a mod or effect">
    <div class="marks" role="group" aria-label="Polarity">${polarities.map((p) => `<button data-mark="${p}" title="${p ? short(p) : 'Any polarity'}" aria-label="${p ? short(p) : 'Any polarity'}" aria-pressed="${!p}">${glyph(p) || 'All'}</button>`).join('')}</div>
    <div class="narrow"><select id="polar" aria-label="Filter by polarity"><option value="">Any polarity</option>${options(polarities.slice(1))}</select>
    <select id="rare" aria-label="Filter by rarity"><option value="">All rarities</option>${options([...new Set<string>(list.map((m) => m.rarity).filter(Boolean))].sort())}</select>
    <select id="order" aria-label="Sort upgrades"><option value="name">Name</option><option value="drain">Lowest drain</option><option value="high">Highest drain</option></select></div>
    </div><div id="options"></div></section>
    </div>
    <div id="detail"></div>
    <div class="notes-grid"><section class="writing"><div class="bin-title"><h2>About this build</h2><div>${button('write', 'Write')}${button('read', 'Preview')}</div></div>
    <div id="compose"><textarea id="about" aria-label="About this build" rows="7" maxlength="3000" placeholder="Explain when to use this build and which mods you can swap.">${e(plan.about)}</textarea><small>Use **bold**, headings, lists and links. Images and HTML are disabled.</small></div>
    <div class="prose" id="preview" hidden></div></section>
    <div id="saved"></div></div><details class="base-info"><summary>Equipment details and base stats</summary>${overview(item)}</details>
    </div>`
    const status = el('#feedback')
    function library() {
      el('#saved').innerHTML =
        '<h2>Saved on this device</h2><small>Save each config separately. Links include the active config and its notes.</small>' +
        saved
          .map(
            (b, i) =>
              `<div class="row"><a class="gold" href="${e(hash(b))}">${e(b.title || b.gear)} · ${e(b.gear)} · ${patchLabel(b.patch)}</a><button data-remove="${i}">Delete</button></div>`,
          )
          .join('')
      el('#compare').innerHTML =
        '<option value="">Unmodded</option>' +
        labels
          .map((x, i) =>
            i === currentConfig
              ? ''
              : '<option value="config' + i + '">Config ' + x + '</option>',
          )
          .join('') +
        saved
          .map((b, i) =>
            b.gear === plan.gear
              ? '<option value="' +
                i +
                '">' +
                e(b.title || b.gear) +
                '</option>'
              : '',
          )
          .join('')
    }
    function picker() {
      for (const b of host.querySelectorAll('[data-mark]'))
        b.setAttribute(
          'aria-pressed',
          String(b.dataset.mark === el('#polar').value),
        )
      el('#picker').classList.toggle('arcane-picker', active >= 10)
      const current = plan.slots[active].name
      const target = active < 8 ? 'slot ' + (active + 1) : slotName(active)
      el('#picker h3').textContent =
        (current ? 'Replace in ' : 'Add to ') + target
      el('#pick-hint').textContent = current
        ? 'Equipped · ' + current
        : active >= 10
          ? 'Choose a compatible Arcane.'
          : 'Cards show max rank before slot discounts.'
      el('#find-mod').placeholder =
        active >= 10 ? 'Find an Arcane or effect' : 'Find a mod or effect'
      const words = el('#find-mod').value.trim().toLowerCase().split(/\s+/)
      const drain = (m) =>
        capacity(m, { name: m.name, rank: m.ranks.length - 1, match: false })
      const order = el('#order').value
      const results = available[active]
        .filter(
          (m) =>
            (!el('#polar').value || m.polarity === el('#polar').value) &&
            (!el('#rare').value || m.rarity === el('#rare').value) &&
            words.every((w) =>
              (m.name + ' ' + m.ranks.at(-1).join(' '))
                .toLowerCase()
                .includes(w),
            ),
        )
        .sort(
          (a, b) =>
            (order === 'name'
              ? 0
              : (drain(a) - drain(b)) * (order === 'high' ? -1 : 1)) ||
            a.name.localeCompare(b.name),
        )
      el('#found').textContent =
        results.length + (results.length === 1 ? ' result' : ' results')
      el('#options').classList.toggle('card-tray', active < 10)
      el('#options').innerHTML =
        results
          .map((m) => {
            const worn = plan.slots.findIndex((s) => s.name === m.name)
            if (m.category === 'Mods')
              return `<button data-add="${e(m.name)}" draggable="true" ${worn >= 0 ? 'disabled' : ''}>${modCard(m, thumb(m.name))}<small>${worn >= 0 ? 'Equipped · ' + slotName(worn) : e(m.ranks.at(-1).join(' · '))}</small></button>`
            return `<button data-add="${e(m.name)}" ${upgradeData(m.name)} draggable="true" ${worn >= 0 ? 'disabled' : ''}>${thumb(m.name)}<span><b>${e(m.name)}</b><small>${e(m.ranks.at(-1).join(' · '))}</small><em>${worn >= 0 ? 'Equipped · ' + slotName(worn) : [m.polarity, m.rarity].filter(Boolean).map(short).join(' · ')}</em></span>${m.drain != null ? '<strong>' + Math.abs(drain(m)) + '</strong>' : ''}</button>`
          })
          .join('') || '<p>No matches. Try another search or filter.</p>'
    }
    function socket(i: number) {
      const s = plan.slots[i],
        m = mods.get(s.name)
      const style = polarityState(s.polarity, m)
      const face =
        m?.category === 'Mods'
          ? modCard(m, thumb(m.name), s)
          : m
            ? `<span class="arcane-art" ${upgradeData(m.name, s)}>${thumb(m.name)}<b>${e(s.name)}</b></span>`
            : `<span class="vacant">${glyph(s.polarity)}${s.name ? e(s.name) : '+'}</span>`
      return `<div class="cell ${active === i ? 'selected' : ''} ${special(i) ? 'utility-slot' : ''}" data-cell="${i}">
      <span class="cell-head">${slotName(i)}${m ? `<button class="peek" aria-label="Details for ${e(s.name)}" type="button">i</button>` : ''}${s.name ? `<button class="clear-mod" data-clear="${i}" aria-label="Remove ${e(s.name)}">×</button>` : ''}</span>
      <button data-slot="${i}" aria-label="${slotName(i)} · ${e(s.name || 'Empty')}" aria-pressed="${active === i}" draggable="${!!m}">${face}</button>
      <div class="slot-controls">${m ? `<select data-rank="${i}" aria-label="${e(s.name)} rank">${m.ranks.map((_, j) => '<option value="' + j + '" ' + (s.rank === j ? 'selected' : '') + '>R' + j + '</option>').join('')}</select>` : ''}
      ${i < 10 ? `<label class="pol-control ${style}" title="${short(s.polarity)}">${glyph(s.polarity)}<span>${short(s.polarity)}</span><select data-polarity="${i}" aria-label="${slotName(i)} polarity">${polarities.map((p) => '<option value="' + p + '" ' + (p === s.polarity ? 'selected' : '') + '>' + short(p) + '</option>').join('')}</select></label>` : ''}</div></div>`
    }
    function draw() {
      const attack = item.attacks?.[el('#attack')?.value || 0]
      const r = compute(item, plan, mods, attack)
      el('#capacity').textContent =
        r.left < 0 ? -r.left + ' over capacity' : r.left + ' capacity left'
      el('.capacity-strip').classList.toggle('excess', r.left < 0)
      el('#double').setAttribute('aria-pressed', String(plan.double))
      el('#double small').textContent = plan.double
        ? 'Installed · +' + plan.level
        : 'Install for +' + plan.level
      const base = (plan.level ?? 30) * (plan.double ? 2 : 1)
      const aura = plan.slots[9]
      const max = base - capacity(mods.get(aura.name), aura)
      el('#spent').textContent = max - r.left + ' / ' + max + ' used'
      el('#breakdown').textContent = [
        plan.level + ' base',
        plan.double ? '+' + plan.level + ' ' + upgrade : '',
        max > base ? '+' + (max - base) + ' Aura' : '',
      ]
        .filter(Boolean)
        .join('  ')
      el('#meter').max = Math.max(1, max)
      el('#meter').value = Math.max(0, max - r.left)
      el('#version').textContent = patchLabel(plan.patch)
      el('#undo').disabled = !history.length
      el('#auto').disabled = r.left >= 0
      el('#auto').title = 'Match slot polarities until the build fits.'
      const edits = activeSlots.filter(
        (i) => i < 10 && plan.slots[i].polarity !== basePolarity(item, i),
      ).length
      el('#forma').textContent =
        edits + ' polarity change' + (edits === 1 ? '' : 's')
      el('#issues').textContent = r.notes.join(' ')
      el('#strip').disabled = !plan.slots.some((s) => s.name)
      el('#slots').innerHTML =
        `<div class="mounts"><div class="slotstrip">${activeSlots
          .filter((i) => i === 8 || i === 9)
          .map(socket)
          .join('')}</div><div class="modfield">${activeSlots
          .filter((i) => !special(i))
          .map(socket)
          .join('')}</div></div><div class="arcane-slots">${activeSlots
          .filter((i) => i >= 10)
          .map(socket)
          .join('')}</div>`
      const compare = el('#compare').value
      const against = compute(
        item,
        compare.startsWith('config')
          ? configs[Number(compare.slice(6))]
          : saved[compare] || newPlan(plan.gear),
        mods,
        attack,
      )
      const fmt = (n) => (Number.isFinite(n) ? Number(n.toFixed(2)) : '?')
      let stacks = el('#stacks')
      if (!stacks) {
        el('#numbers').insertAdjacentHTML(
          'beforebegin',
          '<div id="stacks"><label><input type="checkbox">Full damage, multishot and status stacks</label></div>',
        )
        stacks = el('#stacks')
        stacks.querySelector('input').onchange = (event) => {
          touch()
          plan.stacked = event.target.checked
          draw()
        }
      }
      stacks.hidden = !r.stackable
      stacks.querySelector('input').checked = !!plan.stacked
      if ('4th ability strength %' in r.stats || '4th ability strength %' in against.stats)
        for (const build of [r, against])
          build.stats['4th ability strength %'] ??= build.stats['Strength %']
      el('#numbers').innerHTML =
        Object.keys({ ...r.stats, ...against.stats })
          .map((k) => {
            const v = r.stats[k] ?? 0
            const base = against.stats[k] ?? 0
            const delta = (v - base) * (['Reload (s)', 'Shield Recharge Delay %', 'Weapon Recoil %', 'Cost per 100 energy'].includes(k) ? -1 : 1)
            return `<div class="metric ${delta > 0 ? 'higher' : delta < 0 ? 'lower' : ''}"><span>${e(k)}</span><small>${fmt(base)}</small><b>${fmt(v)}</b></div>`
          })
          .join('') || '<p>Base stats are unavailable for this item.</p>'
      el('.math-notes summary').textContent = r.skipped.length
        ? 'Calculation notes · ' + r.skipped.length + ' excluded'
        : 'Calculation notes'
      el('#warnings').innerHTML =
        '<p>' +
        (item.category === 'Warframes'
          ? 'Ability percentages are relative to base values. Channeled costs vary with duration.'
          : 'Average attack includes crits and added multishot using the weapon’s base projectile count. Armor, status ticks and separate explosions are excluded.') +
        '</p>' +
        [...r.sets]
          .map(([set, n]) => '<p>' + e(set) + ' · ' + n + ' equipped here</p>')
          .join('') +
        '<p>Set bonuses are excluded. Conditional or unsupported effects outside the totals appear below.</p>' +
        r.skipped.map((t) => '<p>' + e(t) + '</p>').join('')
      const selected = plan.slots[active]
      const m = mods.get(selected.name)
      el('#detail').innerHTML = m
        ? '<section class="panel dossier"><h3>' +
          e(m.name) +
          '</h3><p>' +
          e(m.ranks[selected.rank]?.join(' · ')) +
          '</p>' +
          mechanics(m.name) +
          '<a class="gold" target="_blank" rel="noopener" href="#wiki?q=' +
          encodeURIComponent(m.name) +
          '">Mod details ↗</a></section>'
        : ''
    }
    function preview() {
      el('#preview').innerHTML = md.render(plan.about)
    }
    library()
    picker()
    draw()
    preview()
    const dirty = new Set<number>()
    function touch() {
      dirty.add(currentConfig)
      if (currentPatch()) plan.patch = currentPatch()
      el('#version').textContent = patchLabel(plan.patch)
      status.textContent = ''
    }
    function modify(fn) {
      history.push(structuredClone(plan))
      if (history.length > 40) history.shift()
      fn()
      touch()
      draw()
      picker()
    }
    function select(i) {
      active = i
      for (const id of ['#find-mod', '#rare', '#polar']) el(id).value = ''
      draw()
      picker()
      el('#options').scrollTop = 0
      if (matchMedia('(max-width: 920px)').matches)
        el('#picker').scrollIntoView({ block: 'start' })
      else {
        el('#find-mod').focus({ preventScroll: true })
        el('#find-mod').scrollIntoView({ block: 'nearest' })
      }
    }
    const tone = el('#equip-tone')
    tone.hidden = !window.AudioContext
    function setSound(enabled: boolean) {
      tone.setAttribute('aria-pressed', String(enabled))
      tone.title = enabled ? 'Mute equip sound' : 'Turn on equip sound'
      tone.setAttribute('aria-label', 'Equip sound')
    }
    setSound(soundEnabled)
    tone.onclick = () => {
      soundEnabled = !soundEnabled
      setSound(soundEnabled)
      if (soundEnabled) playEquipTone()
    }
    function equip(name, i, keyboard = false) {
      const m = mods.get(name)
      if (!m || !fits(item, m, i) || plan.slots.some((s) => s.name === name)) {
        el('#issues').textContent =
          'Choose a compatible slot and use each upgrade once.'
        return
      }
      modify(() => {
        plan.slots[i] = { ...plan.slots[i], name, rank: m.ranks.length - 1 }
        active = i
      })
      const slot = el('[data-slot="' + i + '"]')
      if (keyboard) slot.focus()
      if (matchMedia('(prefers-reduced-motion: no-preference)').matches)
        slot.classList.add('equipping')
      if (soundEnabled) playEquipTone()
    }
    function showNotes(reading) {
      el('#read').setAttribute('aria-pressed', String(reading))
      el('#write').setAttribute('aria-pressed', String(!reading))
      el('#compose').hidden = reading
      el('#preview').hidden = !reading
      if (reading) preview()
    }
    showNotes(!!plan.about)
    el('#write').onclick = () => showNotes(false)
    el('#read').onclick = () => showNotes(true)
    el('#title').oninput = (ev) => {
      plan.title = ev.target.value
      touch()
    }
    el('#about').oninput = (ev) => {
      plan.about = ev.target.value
      touch()
      preview()
    }
    el('#double').onclick = () => modify(() => (plan.double = !plan.double))
    el('#level').onchange = (ev) =>
      modify(() => (plan.level = Number(ev.target.value)))
    el('#compare').onchange = draw
    if (el('#attack')) el('#attack').onchange = draw
    for (const id of ['#find-mod', '#rare', '#polar', '#order'])
      el(id).oninput = () => {
        picker()
        el('#options').scrollTop = 0
      }
    el('#swap').onclick = (ev) => {
      if (dirty.size && !confirm('Discard your unsaved changes?'))
        ev.preventDefault()
    }
    el('#undo').onclick = () => {
      if (!history.length) return
      Object.assign(plan, history.pop(), {
        title: plan.title,
        about: plan.about,
      })

      el('#level').value = plan.level ?? 30
      touch()
      draw()
      picker()
    }
    el('#auto').onclick = () =>
      modify(() => {
        const slots = activeSlots.filter((i) => plan.slots[i].name && i < 10)
        const saving = (i) => {
          const s = plan.slots[i],
            m = mods.get(s.name)
          return m?.polarity
            ? capacity(m, s) - capacity(m, { ...s, polarity: m.polarity })
            : 0
        }
        for (const i of slots.sort((a, b) => saving(b) - saving(a))) {
          if (compute(item, plan, mods).left >= 0) break
          if (saving(i) > 0)
            plan.slots[i].polarity = mods.get(plan.slots[i].name).polarity
        }
      })
    el('#slots').onchange = (ev) => {
      const t = ev.target
      const i = Number(t.dataset.rank ?? t.dataset.polarity)
      modify(() => {
        active = i
        if (t.dataset.rank != null) plan.slots[i].rank = Number(t.value)
        else plan.slots[i].polarity = t.value
      })
      el(
        t.dataset.rank != null
          ? '[data-rank="' + i + '"]'
          : '[data-polarity="' + i + '"]',
      ).focus({ preventScroll: true })
    }
    el('#strip').onclick = () =>
      modify(() => {
        plan.slots.forEach((s) => {
          s.name = ''
          s.rank = 0
        })
        active = 0
        for (const id of ['#find-mod', '#rare', '#polar']) el(id).value = ''
      })
    const desk = el('.workshop')
    let drag
    desk.ondragstart = (ev) => {
      const b = ev.target.closest('button')
      if (!b || b.disabled) return ev.preventDefault()
      drag = b.dataset
      ev.dataTransfer.setData('text/plain', drag.add || drag.slot)
    }
    desk.ondragend = () => (drag = null)
    desk.ondragover = (ev) => {
      if (drag && ev.target.closest('[data-cell]')) ev.preventDefault()
    }
    desk.ondrop = (ev) => {
      const dest = ev.target.closest('[data-cell]')
      if (!dest || !drag) return
      ev.preventDefault()
      const i = Number(dest.dataset.cell),
        j = Number(drag.slot)
      if (drag.add) equip(drag.add, i)
      else if (i !== j) {
        const a = plan.slots[i],
          b = plan.slots[j]
        if (
          !mods.has(b.name) ||
          !fits(item, mods.get(b.name), i) ||
          (a.name && (!mods.has(a.name) || !fits(item, mods.get(a.name), j)))
        ) {
          el('#issues').textContent = 'These slots are incompatible.'
          return
        }
        modify(() => {
          plan.slots[i] = { ...b, polarity: a.polarity }
          plan.slots[j] = { ...a, polarity: b.polarity }
          active = i
        })
      }
      drag = null
    }
    desk.onclick = (ev) => {
      const b = ev.target.closest('button')
      if (!b) return
      if (b.dataset.jump)
        return el(b.dataset.jump).scrollIntoView({ block: 'start' })
      if (b.hasAttribute('data-mark')) {
        el('#polar').value = b.dataset.mark
        picker()
        el('#options').scrollTop = 0
        return
      }
      if (b.hasAttribute('data-config')) {
        const next = Number(b.dataset.config)
        if (next === currentConfig) return
        currentConfig = next
        plan = configs[next]
        history = histories[next]
        for (const tab of host.querySelectorAll('[data-config]'))
          tab.setAttribute('aria-pressed', String(tab === b))
        el('#title').value = plan.title
        el('#level').value = plan.level
        el('#about').value = plan.about
        showNotes(!!plan.about)
        status.textContent = ''
        active = 0
        for (const id of ['#find-mod', '#rare', '#polar']) el(id).value = ''
        library()
        draw()
        picker()
        preview()
        return
      }
      const { slot, clear, add, remove } = b.dataset
      if (remove != null) {
        if (confirm('Delete this saved build?'))
          try {
            const next = saved.filter((_, i) => i !== Number(remove))
            localStorage.setItem(key, JSON.stringify(next))
            saved.splice(Number(remove), 1)
            library()
            draw()
          } catch {
            status.textContent = 'Could not update browser storage.'
          }
      } else if (slot != null) select(Number(slot))
      else if (clear != null) {
        modify(() => {
          active = Number(clear)
          Object.assign(plan.slots[active], { name: '', rank: 0 })
        })
        if (ev.detail === 0)
          el('[data-slot="' + active + '"]').focus({ preventScroll: true })
      } else if (add) {
        equip(add, active, ev.detail === 0)
        if (matchMedia('(max-width: 920px)').matches)
          el('[data-cell="' + active + '"]').scrollIntoView({ block: 'center' })
      }
    }
    el('#save-plan').onclick = () => {
      const next = JSON.parse(JSON.stringify(plan))
      const existing = saved.findIndex(
        (p) => p.title === plan.title && p.gear === plan.gear,
      )
      if (existing >= 0 && !confirm('Replace the saved build with this name?'))
        return
      try {
        const rows = saved.slice()
        if (existing >= 0) rows[existing] = next
        else rows.push(next)
        localStorage.setItem(key, JSON.stringify(rows))
        saved.splice(0, saved.length, ...rows)
        library()
        draw()
        dirty.delete(currentConfig)
        status.textContent =
          'Config ' + labels[currentConfig] + ' saved in this browser.'
      } catch {
        status.textContent = 'Could not save. Copy the link instead.'
      }
    }
    el('#share-plan').onclick = async () => {
      const url = new URL(hash(plan), location.href).href
      try {
        await navigator.clipboard.writeText(url)
        status.textContent = 'Copied a link with the full build and notes.'
      } catch {
        prompt('Copy your build link', url)
      }
    }
    if (el('#publish'))
      el('#publish').onclick = async () => {
        try {
          if (base && new URL(base).origin !== location.origin)
            return signIn(base, plan)
          if (!(await request(base)).signedIn) return signIn(base, plan)
          if (!confirm('Publish your build and notes for everyone to read?'))
            return
          await request(base, { action: 'publish', plan })
          location.hash = '#community?sort=new'
        } catch (err) {
          status.textContent = err.message
        }
      }
  } catch (err) {
    host.insertAdjacentHTML(
      'beforeend',
      '<p role="status">' + e(err.message) + '</p>',
    )
  }
}

let soundEnabled = false
let audio: AudioContext | undefined

async function playEquipTone() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') await audio.resume()
    if (!soundEnabled) return
    const now = audio.currentTime
    // A short low strike followed by a higher resonant note.
    for (const [pitch, delay, level, length] of [
      [392, 0, 0.12, 0.17],
      [784, 0.034, 0.085, 0.25],
      [1176, 0.038, 0.032, 0.19],
    ]) {
      const start = now + delay
      const note = audio.createOscillator()
      const gain = audio.createGain()
      note.frequency.value = pitch
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(level, start + 0.007)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
      note.connect(gain).connect(audio.destination)
      note.start(start)
      note.stop(start + length)
    }
  } catch {
    // Audio can be unavailable even when the browser exposes AudioContext.
  }
}
