import MarkdownIt from 'markdown-it'
import { escape as e } from './shared'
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
async function gallery(host, params, thumb, base) {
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
        return `<article class="panel public-plan"><a href="${e(hash(p))}">${thumb(p.gear)}<div><small>${e(p.gear)}</small><h2>${e(p.title)}</h2>${e(
          p.slots
            .filter((s) => s.name)
            .map((s) => s.name)
            .join(' · '),
        )}</div></a><div class="actions">${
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
  host.querySelectorAll('button').forEach(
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
          await gallery(host, params, thumb, base)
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
) {
  host.innerHTML =
    '<div class="actions"><a href="#creator">Create build</a><a href="#builds">Build directory</a></div>'
  try {
    if (community) return await gallery(host, params, thumb, base)
    const gear = index.filter((x) =>
      ['Warframes', 'Primary', 'Secondary', 'Melee'].includes(x[1]),
    )
    const list = await (await fetch('./data/planner.json')).json()
    const mods = new Map<string, any>(list.map((m) => [m.name, m]))
    const incoming = params.has('build')
      ? JSON.parse(params.get('build'))
      : newPlan(params.get('q') || 'Braton')
    if (!validPlan(incoming)) throw Error('Invalid build link.')
    const plan: Plan = incoming
    const row = gear.find((x) => x[0] === plan.gear)
    if (!row) throw Error('This gear is unavailable.')
    const item = await recordFor(row)
    const saved = readPlans()
    const el = (s: string): any => host.querySelector(s)
    const button = (id, title) =>
      '<button type="button" id="' + id + '">' + title + '</button>'
    let active = 0
    const available = plan.slots.map((_, i) =>
      list.filter((m) => fits(item, m, i)),
    )
    const choices = gear
      .map((x) => '<option value="' + e(x[0]) + '"></option>')
      .join('')
    host.innerHTML = `<div class="actions creator-links"><a href="#builds">Build directory</a>${playerBuilds ? '<a href="#community">Player builds</a>' : ''}</div>
 <div class="planner"><div>
 <section class="panel dossier loadout">${thumb(plan.gear)}<div><label>Equipment<input id="equipment" list="equipment-list" value="${e(plan.gear)}"></label><datalist id="equipment-list">${choices}</datalist>${button('swap', 'Start new build')}</div></section>
 <label>Build title<input id="title" maxlength="80" value="${e(plan.title)}" placeholder="Name your build"></label>
 <div class="build-range"><strong id="capacity"></strong><label><input id="double" type="checkbox" ${plan.double ? 'checked' : ''}> ${item.category === 'Warframes' ? 'Reactor' : 'Catalyst'}</label></div>
 <div id="slots"></div><div id="issues" role="status"></div>
 <div class="panel dossier" id="picker"><h3></h3><input id="find-mod" type="search" aria-label="Filter compatible upgrades" placeholder="Search by name or effect"><div id="options"></div></div>
 <label>About this build<textarea id="about" rows="6" maxlength="3000" placeholder="Explain the setup, rotation and alternatives.">${e(plan.about)}</textarea></label>
 <small>Markdown supports **bold**, lists, headings and links. Images and HTML are disabled.</small>
 <div class="prose" id="preview"></div>
 <div class="actions">${button('save-plan', 'Save locally')}${button('share-plan', 'Copy link')}${playerBuilds ? button('publish', base ? 'Open publishing on the Worker' : 'Publish build') : ''}</div><p role="status" id="feedback"></p>
 <div id="saved"></div></div>
 <aside><section class="panel dossier"><h2>Comparison</h2>${item.attacks?.length ? '<label>Attack<select id="attack">' + item.attacks.map((a, i) => '<option value="' + i + '">' + e(a.name) + '</option>').join('') + '</select></label>' : ''}<small>Compare against</small><select id="compare" aria-label="Compare against"></select><div id="numbers"></div><div id="warnings"></div></section><div id="detail"></div>${overview(item)}</aside></div>`
    const status = el('#feedback')
    function library() {
      el('#saved').innerHTML =
        '<h2>Saved on this device</h2>' +
        saved
          .map(
            (b, i) =>
              `<div class="row"><a class="gold" href="${e(hash(b))}">${e(b.title || b.gear)} · ${e(b.gear)}</a><button data-remove="${i}">Delete</button></div>`,
          )
          .join('')
      el('#compare').innerHTML =
        '<option value="">Unmodded</option>' +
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
      el('#picker h3').textContent = slotName(active)
      const q = el('#find-mod').value.trim().toLowerCase()
      const results = available[active].filter((m) =>
        (m.name + ' ' + m.ranks.at(-1).join(' ')).toLowerCase().includes(q),
      )
      el('#options').innerHTML =
        results
          .slice(0, 60)
          .map(
            (m) =>
              `<button data-add="${e(m.name)}">${thumb(m.name)}<span>${e(m.name)}<small>${e(m.ranks.at(-1).join(' · '))}</small></span></button>`,
          )
          .join('') || '<p>No compatible upgrades found.</p>'
      if (results.length > 60)
        el('#options').insertAdjacentHTML(
          'beforeend',
          '<small>Showing 60 of ' +
            results.length +
            '. Narrow your search.</small>',
        )
    }
    function draw() {
      const attack = item.attacks?.[el('#attack')?.value || 0]
      const r = compute(item, plan, mods, attack)
      el('#capacity').textContent = r.left + ' capacity left'
      el('#issues').textContent = r.notes.join(' ')
      el('#slots').innerHTML = plan.slots
        .map((s, i) => {
          const m = mods.get(s.name)
          if (!available[i].length && !s.name) return ''
          return `<div class="socket ${i === active ? 'selected' : ''}"><button data-slot="${i}" aria-pressed="${i === active}"><small>${slotName(i)}${m && m.drain != null ? ' · ' + capacity(m, s) : ''}</small>${m ? thumb(m.name) : '<span>+</span>'}${e(s.name || 'Choose')}</button>${m ? `<select data-rank="${i}" aria-label="${e(m.name)} rank">${m.ranks.map((_, j) => '<option value="' + j + '" ' + (j === s.rank ? 'selected' : '') + '>Rank ' + j + '</option>').join('')}</select>${m.drain != null ? '<label><input type="checkbox" data-match="' + i + '" ' + (s.match ? 'checked' : '') + '> Match polarity</label>' : ''}` : ''}${s.name ? '<button class="remove" data-clear="' + i + '" aria-label="Remove ' + e(s.name) + '">×</button>' : ''}</div>`
        })
        .join('')
      const against = compute(
        item,
        saved[el('#compare').value] || newPlan(plan.gear),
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
          plan.stacked = event.target.checked
          draw()
        }
      }
      stacks.hidden = !r.stackable
      stacks.querySelector('input').checked = !!plan.stacked
      el('#numbers').innerHTML =
        Object.entries(r.stats)
          .map(
            ([k, v]) =>
              `<div class="metric"><span>${e(k)}</span><small>${fmt(against.stats[k])}</small><b>${fmt(v)}</b></div>`,
          )
          .join('') || '<p>Base stats are unavailable for this item.</p>'
      el('#warnings').innerHTML =
        '<p>' +
        (item.category === 'Warframes'
          ? 'Ability percentages are relative to base values. Channeled costs vary with duration.'
          : 'Average attack includes crits and added multishot using the weapon’s base projectile count. Armor, status ticks and separate explosions are excluded.') +
        '</p>' +
        [...r.sets]
          .map(([set, n]) => '<p>' + e(set) + ' · ' + n + ' equipped here</p>')
          .join('') +
        '<details><summary>Excluded effects (' +
        r.skipped.length +
        ')</summary>Set bonuses and the effects listed below are excluded.' +
        r.skipped.map((t) => '<p>' + e(t) + '</p>').join('') +
        '</details>'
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
    el('#title').oninput = (ev) => (plan.title = ev.target.value)
    el('#about').oninput = (ev) => {
      plan.about = ev.target.value
      preview()
    }
    el('#double').onchange = (ev) => {
      plan.double = ev.target.checked
      draw()
    }
    el('#compare').onchange = draw
    if (el('#attack')) el('#attack').onchange = draw
    el('#find-mod').oninput = picker
    el('#swap').onclick = () => {
      const choice = gear.find(
        (x) =>
          x[0].toLowerCase() === el('#equipment').value.trim().toLowerCase(),
      )
      if (!choice) {
        el('#equipment').setCustomValidity('Choose an item from the list.')
        el('#equipment').reportValidity()
        return
      }
      if (
        (plan.slots.some((s) => s.name) || plan.about || plan.title) &&
        !confirm('Start over? Save this build first if you want to keep it.')
      )
        return
      const next = '#creator?q=' + encodeURIComponent(choice[0])
      if (location.hash === next) location.reload()
      else location.hash = next
    }
    el('#equipment').oninput = () => el('#equipment').setCustomValidity('')
    el('#slots').onchange = (ev) => {
      const t = ev.target
      if (t.dataset.rank != null)
        plan.slots[t.dataset.rank].rank = Number(t.value)
      if (t.dataset.match != null) plan.slots[t.dataset.match].match = t.checked
      draw()
    }
    el('.planner').onclick = (ev) => {
      const b = ev.target.closest('button')
      if (!b) return
      const { slot, clear, add, remove } = b.dataset
      if (remove != null) {
        if (confirm('Delete this saved build?')) {
          try {
            const next = saved.filter((_, i) => i !== Number(remove))
            localStorage.setItem(key, JSON.stringify(next))
            saved.splice(Number(remove), 1)
            library()
            draw()
          } catch {
            status.textContent = 'Could not update browser storage.'
          }
        }
        return
      }
      if (slot != null || clear != null) {
        active = Number(slot ?? clear)
        if (clear != null)
          plan.slots[active] = { name: '', rank: 0, match: false }
        el('#find-mod').value = ''
        picker()
        draw()
        if (slot != null) el('#find-mod').focus()
      }
      if (add) {
        plan.slots[active] = {
          name: add,
          rank: mods.get(add).ranks.length - 1,
          match: false,
        }
        draw()
        el('#slots').scrollIntoView({ block: 'nearest' })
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
        status.textContent = 'Build saved in this browser.'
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
