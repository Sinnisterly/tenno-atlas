import { escape as e } from './shared'
export async function passive(host: HTMLElement) {
  const el = host.querySelector<HTMLElement>('.passive:empty')
  if (!el) return
  const title = el.dataset.frame.replace(/ (Prime|Umbra)$/, '') + '/Abilities'
  const q = new URLSearchParams({
    action: 'query',
    prop: 'extracts',
    explaintext: '1',
    redirects: '1',
    format: 'json',
    titles: title,
  })
  try {
    const r = await fetch('https://wiki.warframe.com/api.php?' + q, {
      signal: AbortSignal.timeout(5000),
      referrerPolicy: 'no-referrer',
    })
    const page: any = Object.values((await r.json()).query.pages)[0]
    const body = page.extract?.split('== Passive ==')[1]?.split(/\n==/)[0]
    if (body)
      el.innerHTML =
        '<h3>Passive</h3><p>' +
        e(clip(body, 350)) +
        '</p><a class="gold" href="https://wiki.warframe.com/w/' +
        encodeURIComponent(page.title.replaceAll(' ', '_')) +
        '#Passive">Wiki passive ↗</a>'
  } catch {}
}
export async function wikiTitles(
  query: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const q = new URLSearchParams({
    action: 'query',
    format: 'json',
    list: 'prefixsearch',
    pslimit: '8',
    pssearch: query,
  })
  const response = await fetch('https://wiki.warframe.com/api.php?' + q, {
    referrerPolicy: 'no-referrer',
    signal: signal || AbortSignal.timeout(4500),
  })
  const titles: string[] = (await response.json()).query.prefixsearch.map(
    (x) => x.title,
  )
  return titles.sort(
    (a, b) =>
      Number(b.toLowerCase() === query.toLowerCase()) -
      Number(a.toLowerCase() === query.toLowerCase()),
  )
}
const clip = (s: string, max = 265) => {
  const text = s
    .replace(/\s+/g, ' ')
    .replace(/\u2014/g, ', ')
    .trim()
  if (text.length <= max) return text
  const short = text.slice(0, max)
  const end = short.lastIndexOf('. ')
  return end > 65 ? short.slice(0, end + 1) : short.replace(/\s+\S*$/, '') + '…'
}
export async function guide(
  target: HTMLElement,
  title: string,
  acquisition = false,
) {
  if (!target || !title) return
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    prop: 'extracts|pageimages',
    piprop: 'thumbnail',
    pithumbsize: '200',
    explaintext: '1',
    redirects: '1',
    titles: title.replace(/\|/g, ' '),
  })
  try {
    const r = await fetch('https://wiki.warframe.com/api.php?' + params, {
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(6500),
    })
    let page: any = Object.values((await r.json()).query.pages)[0]
    if (!page.extract && !acquisition) {
      const titles = await wikiTitles(title)
      const exact = titles.find((n) => n.toLowerCase() === title.toLowerCase())
      if (exact && exact !== title) {
        params.set('titles', exact)
        const retry = await fetch(
          'https://wiki.warframe.com/api.php?' + params,
          { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(5000) },
        )
        page = Object.values((await retry.json()).query.pages)[0]
      }
      if (!page.extract && titles.length && target.isConnected)
        target.innerHTML =
          '<div class="panel">' +
          titles
            .slice(0, 6)
            .map(
              (n) =>
                '<a class="row" href="#wiki?q=' +
                encodeURIComponent(n) +
                '">' +
                e(n) +
                '</a>',
            )
            .join('') +
          '</div>'
    }
    const text = page.extract || ''
    const intro = text.split(/\n==/)[0].replace(/^Release Date:[^\n]*\n/i, '')
    const sections = [
      ...text.matchAll(
        /^== ([^=\n]+) ==[ \t]*$([\s\S]*?)(?=^== |(?![\s\S]))/gm,
      ),
    ]
      .map(([, title, body]) => [
        title.trim(),
        clip(body.replace(/^={3,} (.+?) ={3,}$/gm, '$1. '), 520),
      ])
      .filter(
        ([title, body]) =>
          body.length > 25 &&
          !/gallery|trivia|history|references|see also|bugs|media|external links/i.test(
            title,
          ),
      )
    const description = clip(intro, 420)
    if ((!description && !sections.length) || !target.isConnected) return
    const url =
      'https://wiki.warframe.com/w/' +
      encodeURIComponent(page.title.replaceAll(' ', '_'))
    const photo = page.thumbnail?.source
    const note = text
      .split(/^== Notes ==/m)[1]
      ?.split(/^== /m)[0]
      ?.split('\n')
      .find((line) => /\b(?:additive|multiplicative)(?:ly)?\b/i.test(line))
    const hint = target.parentElement.querySelector('.wiki-stacking')
    if (hint && note)
      hint.innerHTML =
        '<div class="stacking"><strong>Stacking · Wiki notes</strong><p>' +
        e(clip(note, 410)) +
        '</p><a class="gold" href="' +
        url +
        '#Notes">Full notes ↗</a></div>'
    target.innerHTML =
      '<a class="reference panel" href="' +
      url +
      '">' +
      (!acquisition && photo?.startsWith('https://wiki.warframe.com/')
        ? '<img alt="" src="' + e(photo) + '">'
        : '') +
      '<div><small>Warframe Wiki · ' +
      e(page.title) +
      ' ↗</small><p>' +
      e(description) +
      '</p></div></a>' +
      (sections.length
        ? '<div class="wiki-sections">' +
          sections
            .map(
              ([title, body]) =>
                '<details ' +
                (/^(Acquisition|Obtaining|Sources)$/i.test(title)
                  ? 'open'
                  : '') +
                '><summary>' +
                e(title) +
                '</summary><p>' +
                e(body) +
                '</p><a class="gold" href="' +
                url +
                '#' +
                encodeURIComponent(title.replaceAll(' ', '_')) +
                '">Full section ↗</a></details>',
            )
            .join('') +
          '</div>'
        : '') +
      '<small class="wiki-credit">Excerpts from Warframe Wiki contributors · <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a></small>'
  } catch {
    // The catalog and direct wiki link remain available during an outage.
  }
}
