import { escape as e } from './shared'
import { patchLabel } from './patches'

const marks = [
  '<path d="M12 14l11 9 9-18 9 18 11-9-4 26-16 18-16-18zM16 28l13 9 3 20 3-20 13-9M23 23l9 9 9-9"/>',
  '<circle cx="32" cy="32" r="21"/><circle cx="32" cy="32" r="8"/><path d="M32 3v14m0 30v14M3 32h14m30 0h14"/>',
]
export function choose(host, kind, gear, thumb, saved, hash) {
  const isFrame = kind === 'frame'
  if (!['frame', 'weapon'].includes(kind)) {
    host.innerHTML = `<div class="choose-start"><h2>What are you building?</h2><div class="paths">${['Warframe', 'Weapon'].map((label, i) => `<a href="#creator?kind=${i ? 'weapon' : 'frame'}"><svg viewBox="0 0 64 64" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${marks[i]}</svg><div><h3>${label}</h3><span>${i ? 'Primary, secondary or melee' : 'Abilities, auras and arcanes'}</span></div><b>→</b></a>`).join('')}</div><a class="gold" href="#builds">Browse community guides ↗</a></div>`
    return
  }
  const options = isFrame
    ? ['All', 'Standard', 'Prime']
    : ['All', 'Primary', 'Secondary', 'Melee']
  const group = gear.filter(
    (x) =>
      (x[1] === 'Warframes') === isFrame &&
      !['Helminth', 'Bonewidow', 'Voidrig'].includes(x[0]),
  )
  const plans = saved.filter((p) => group.some((x) => x[0] === p.gear))
  host.innerHTML = `<div class="choose-list"><a class="gold" href="#creator">← Build type</a><h2>Choose a ${isFrame ? 'Warframe' : 'weapon'}</h2>
 <div class="choose-tools"><input id="gear-query" type="search" aria-label="Find equipment" placeholder="Search ${group.length} ${isFrame ? 'Warframes' : 'weapons'}"><div class="actions">${options.map((x, i) => `<button aria-pressed="${!i}" data-filter="${x}">${x}</button>`).join('')}</div></div>
 ${plans.length ? '<details><summary>Saved builds (' + plans.length + ')</summary>' + plans.map((b) => '<a class="row" href="' + e(hash(b)) + '">' + e(b.title || b.gear) + ' · ' + e(b.gear) + ' · ' + patchLabel(b.patch) + '</a>').join('') + '</details>' : ''}<div id="gear-gallery"></div></div>`
  let filter = 'All'
  const query = host.querySelector('#gear-query')
  function show() {
    const words = query.value.toLowerCase().trim().split(/\s+/)
    const rows = group.filter(
      ([name, type]) =>
        words.every((w) => name.toLowerCase().includes(w)) &&
        (filter === 'All' ||
          (isFrame
            ? name.endsWith(' Prime') === (filter === 'Prime')
            : type === filter)),
    )
    host.querySelector('#gear-gallery').innerHTML =
      rows
        .map(
          ([name, type]) =>
            `<a data-gear="${e(name)}" href="#creator?q=${encodeURIComponent(name)}">${thumb(name)}<b>${e(name)}</b>${isFrame ? '' : '<small>' + type + '</small>'}</a>`,
        )
        .join('') || '<p>No matching equipment.</p>'
  }
  query.oninput = show
  host.querySelectorAll('[data-filter]').forEach(
    (btn) =>
      (btn.onclick = () => {
        filter = btn.dataset.filter
        host
          .querySelectorAll('[data-filter]')
          .forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
        show()
      }),
  )
  show()
}
