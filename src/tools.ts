import { escape as e, findItems } from './shared'
import { byCode } from './relics'
import { bindSound } from './sound'

export function setupTools(
  index: any[],
  market: boolean,
  thumb: (name: string) => string,
  icons: () => void,
) {
  const nav = document.querySelector('.nav')
  nav
    .querySelector('.discord')
    .insertAdjacentHTML(
      'beforebegin',
      '<button id="tools" aria-label="Find a tool" aria-keyshortcuts="/" aria-haspopup="dialog" title="Find a tool (/)"><i data-lucide="search"></i><span>Tools</span></button><button id="atlas-sound" aria-label="Interface sounds"><i data-lucide="volume-x"></i></button>',
    )
  const trigger = document.querySelector<HTMLButtonElement>('#tools')
  bindSound(document.querySelector('#atlas-sound'), icons)
  const dialog = document.createElement('dialog')
  dialog.id = 'tool-menu'
  dialog.setAttribute('aria-labelledby', 'tool-title')
  dialog.innerHTML =
    '<div><h2 id="tool-title">Find a tool</h2><button aria-label="Close"><i data-lucide="x"></i></button></div><label><i data-lucide="search"></i><input type="search" autocomplete="off" aria-label="Search tools and items" placeholder="Search tools and items" autofocus><kbd>Esc</kbd></label><section></section>'
  document.body.append(dialog)
  const input = dialog.querySelector('input')
  const list = dialog.querySelector('section')
  const entries = [
    [
      'Relic Planner',
      'Relics',
      '#planner',
      'Axi A1 Radiant',
      'traces squad refine farming reward',
    ],
    [
      'Void fissures',
      'Rotations',
      '#rotations?fissures=1',
      'Neo W2 Flawless',
      'missions crack',
    ],
    [
      'Build creator',
      'Builds',
      '#creator',
      'Excalibur',
      'mods weapon warframe',
    ],
    [
      'Item drops',
      'Items',
      '#items',
      'Wisp Prime',
      'blueprints farm locations',
    ],
    ['Profile cards', 'Profiles', '#profile', 'Mag', 'player stats'],
    ['Build guides', 'Builds', '#builds', 'Braton Prime', 'community'],
    ['Live rotations', 'Rotations', '#rotations', 'Volt', 'baro trader sortie'],
    ['Relic rewards', 'Relics', '#relic', 'Lith A1 Intact', 'vaulted'],
    ...(market
      ? [['Price lookup', 'Market', '#market', 'Rhino Prime', 'trade platinum']]
      : []),
    ['Wiki search', 'Wiki', '#wiki', 'Frost', 'guides tips'],
    ['Patch notes', 'Updates', '#updates', 'Nova', 'news'],
    ['Discord setup', 'Discord', '#discord', 'Loki', 'bot'],
  ]
  function show() {
    const q = input.value.trim().toLowerCase()
    const tools = entries.filter(([title, area, , , terms]) =>
      (title + ' ' + area + ' ' + terms).toLowerCase().includes(q),
    )
    const code = byCode(q, index)
    const items = q
      ? findItems(index, code || q)
          .slice(0, 5)
          .map(([name, group]) => [
            name,
            group,
            (group === 'Relics' ? '#relic' : '#items') +
              '?q=' +
              encodeURIComponent(name),
            name,
          ])
      : []
    const matches = [...tools, ...items].sort(
      (a, b) =>
        Number(b[0].toLowerCase() === q) - Number(a[0].toLowerCase() === q),
    )
    list.innerHTML =
      matches
        .map(
          ([title, area, url, img]) =>
            '<a href="' +
            e(url) +
            '">' +
            thumb(img) +
            '<span><b>' +
            e(title) +
            '</b><small>' +
            e(area) +
            '</small></span><i data-lucide="arrow-right"></i></a>',
        )
        .join('') || '<p>No matches. Try a tool name or relic code.</p>'
    icons()
    list.scrollTop = 0
  }
  trigger.onclick = () => {
    input.value = ''
    show()
    dialog.showModal()
    input.focus()
  }
  dialog.querySelector('button').onclick = () => dialog.close()
  dialog.onclick = (ev) => {
    if ((ev.target as Element).closest('a')) dialog.close()
  }
  window.addEventListener('hashchange', () => dialog.close())
  input.oninput = show
  document.addEventListener('keydown', (ev) => {
    if (
      ev.key !== '/' ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.altKey ||
      ev.isComposing ||
      document.querySelector('dialog[open]') ||
      (ev.target as Element).closest('input,textarea,select,[contenteditable]')
    )
      return
    ev.preventDefault()
    trigger.focus()
    trigger.click()
  })
  dialog.onkeydown = (ev) => {
    if (ev.key === 'Enter' && ev.target === input) {
      ev.preventDefault()
      list.querySelector('a')?.click()
    }
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      const options: HTMLElement[] = [input, ...list.querySelectorAll('a')]
      const next =
        options.indexOf(document.activeElement as HTMLElement) +
        (ev.key === 'ArrowDown' ? 1 : -1)
      options[(next + options.length) % options.length].focus()
    }
  }
}
