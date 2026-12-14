import { summary } from './analytics'
import { escape as e, platinum } from './shared'
import { categories, sampleGroups, type Quote, type Trade } from './market'

export function priceLabel(price: number, orders: Quote[]) {
  if (price) return platinum(price) + '<small>WFInfo average</small>'
  if (!orders?.length) return 'Check orders'
  const { label, value, band } = sampleGroups(orders)[0]
  return (
    platinum(value) +
    '<small>' +
    (band ? 'Median ' : 'Sampled ') +
    e(label.replace('Seller', 'ask').replace('Buyer', 'bid')) +
    '</small>'
  )
}

export function quotePanel(orders: Quote[]) {
  if (!orders?.length) return ''
  return (
    '<section class="panel quote-panel"><h3>Sampled orders · PC crossplay</h3><p>Sampled orders from the past week. A bid is a buyer’s offer. An ask is a seller’s price.</p>' +
    sampleGroups(orders)
      .map(
        ({ label, time, value, band }) =>
          '<div class="row"><div>' +
          e(label) +
          '<small>' +
          (band
            ? 'Median of ' +
              (band.count - band.excluded) +
              ' quotes · ' +
              band.excluded +
              ' outliers excluded'
            : 'Last sampled') +
          ' · ' +
          e(new Date(time).toLocaleString()) +
          '</small></div><b>' +
          platinum(value) +
          '</b></div>',
      )
      .join('') +
    '</section>'
  )
}

export function browse(
  rows: Trade[],
  filtered: boolean,
  orders: Map<string, Quote[]>,
  cards: (rows: Trade[], source: string) => string,
  icons: () => void,
) {
  const groups = Object.entries(categories).filter(([, tag]) =>
    rows.some((row) => row[4]?.includes(tag)),
  )
  const sort =
    '<select id="market-sort" aria-label="Sort market items"><option>Featured</option><option>Name</option><option>Lowest average</option><option>Highest average</option></select>'
  const header =
    '<div class="market-controls"><select aria-label="Item category" id="market-group"><option value="">All categories</option>' +
    groups
      .map(([name, tag]) => '<option value="' + tag + '">' + name + '</option>')
      .join('') +
    '</select><select id="market-source" aria-label="Price data"><option value="">All items</option><option value="avg">WFInfo</option><option value="quote">Samples</option><option value="analytics">Analytics</option></select>' +
    sort +
    '</div><div class="market-count"><span role="status"></span>' +
    '<a class="gold" href="https://warframe-app.digitalshopuy.com/">Market Analytics ↗</a>' +
    (filtered ? '<a class="gold" href="#market">Clear search</a>' : '') +
    '</div><div id="market-items"></div><div class="market-pages"><button type="button">Previous</button><select aria-label="Market page"></select><button type="button">Next</button></div>'
  const featured = [
    'Arcane Energize',
    'Hunter Adrenaline',
    'Wisp Prime Set',
    'Lith A1 Relic',
    'Ayatan Anasa Sculpture',
    'Secura Dual Cestra',
  ]
  function bind(host: HTMLElement) {
    const [category, source, sort, page] =
      host.querySelectorAll<HTMLSelectElement>('select')
    const [prev, next] = host.querySelectorAll<HTMLButtonElement>(
      '.market-pages button',
    )
    const grid = host.querySelector<HTMLElement>('#market-items')
    const count = host.querySelector('.market-count span')
    const size = 24
    const url = new URL(location.href)
    const state = new URLSearchParams(url.hash.split('?')[1])
    const controls = { category, source, sort }
    for (const [key, el] of Object.entries(controls)) {
      if (state.has(key)) el.value = state.get(key)
      if (el.selectedIndex < 0) el.selectedIndex = 0
    }
    function draw(n = 0, move = false) {
      const quotesOnly = ['quote', 'analytics'].includes(source.value)
      if (quotesOnly && sort.selectedIndex > 1) sort.selectedIndex = 0
      sort.options[2].disabled = sort.options[3].disabled = quotesOnly
      const list = rows.filter(
        (row) =>
          (!category.value || row[4]?.includes(category.value)) &&
          (!source.value ||
            (source.value === 'avg'
              ? row[3] > 0
              : source.value === 'analytics'
                ? !!summary(row)
                : orders.has(row[5]))),
      )
      if (sort.selectedIndex > 0 || !filtered)
        list.sort((a, b) => {
          if (!sort.selectedIndex) {
            const rank = (row: Trade) => featured.indexOf(row[0]) + 1 || 100
            const diff = rank(a) - rank(b)
            if (diff) return diff
            const priority = (row: Trade) =>
              orders.has(row[5]) ? 0 : row[3] || row[6] ? 1 : 2
            const priced = priority(a) - priority(b)
            if (priced) return priced
          }
          if (sort.selectedIndex > 1) {
            const diff =
              Number(!!b[3]) - Number(!!a[3]) ||
              (sort.selectedIndex === 2 ? 1 : -1) * (a[3] - b[3])
            if (diff) return diff
          }
          return a[0].localeCompare(b[0])
        })
      const total = Math.ceil(list.length / size)
      n = Math.max(0, Math.min(n, total - 1))
      for (const [key, el] of Object.entries(controls)) {
        if (el.selectedIndex) state.set(key, el.value)
        else state.delete(key)
      }
      if (n) state.set('page', String(n + 1))
      else state.delete('page')
      history.replaceState(
        null,
        '',
        '#market' + (state.size ? '?' + state : ''),
      )
      const start = n * size
      count.textContent = list.length
        ? start +
          1 +
          ' to ' +
          Math.min(start + size, list.length) +
          ' of ' +
          list.length.toLocaleString('en-US') +
          ' items'
        : 'No matching items'
      grid.innerHTML = list.length
        ? cards(
            list.slice(start, start + size),
            source.value || (sort.selectedIndex > 1 ? 'avg' : ''),
          )
        : '<p>Try another category or choose All items to include listings without prices.</p>'
      page.parentElement.hidden = total < 2
      page.innerHTML = Array.from(
        { length: total },
        (_, i) => '<option>Page ' + (i + 1) + '</option>',
      ).join('')
      page.selectedIndex = n
      prev.disabled = n === 0
      next.disabled = n >= total - 1
      icons()
      if (move) {
        grid.querySelector('a')?.focus({ preventScroll: true })
        host.scrollIntoView({ block: 'start' })
      }
    }
    for (const control of [category, source, sort])
      control.onchange = () => draw()
    page.onchange = () => draw(page.selectedIndex, true)
    prev.onclick = () => draw(page.selectedIndex - 1, true)
    next.onclick = () => draw(page.selectedIndex + 1, true)
    draw((parseInt(state.get('page')) || 1) - 1)
  }
  return { header, bind }
}
