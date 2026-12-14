import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { tau } from './releases.mjs'
const server = process.env.SITE_URL
  ? null
  : await preview({
      base: '/tenno-atlas/',
      preview: { host: '127.0.0.1', port: 4179, strictPort: true },
    })
const url = (
  process.env.SITE_URL || 'http://127.0.0.1:4179/tenno-atlas/'
).replace(/\/?$/, '/')
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
})
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
page.setDefaultTimeout(18000)
const failures = []
const artwork = new Set()
page.on('response', (r) => {
  if (r.ok() && new URL(r.url()).pathname === '/api/art')
    artwork.add(new URL(r.url()).searchParams.get('file'))
  if (
    r.ok() &&
    /^(cdn.warframestat.us|wiki.warframe.com)$/.test(new URL(r.url()).hostname)
  )
    artwork.add(new URL(r.url()).hostname)
})
page.on('pageerror', (error) => failures.push(error.message))
page.on('response', (r) => {
  if (r.status() >= 400)
    console.log('HTTP', r.status(), new URL(r.url()).pathname)
})
async function check(label, task) {
  try {
    await task()
    console.log('PASS', label)
  } catch (e) {
    failures.push(label)
    console.log('FAIL', label, e.message.split('\n')[0].slice(0, 80))
  }
}
async function visit(hash, selector) {
  await page.goto(url + hash)
  await page.locator(selector).first().waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
}
async function checkCard() {
  await page.waitForFunction(
    () => document.querySelector('.card')?.naturalWidth === 1200,
  )
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#download'),
  ])
  assert.equal(await file.failure(), null)
  const bytes = await (
    await import('node:fs/promises')
  ).readFile(await file.path())
  assert.ok(bytes.length > 160000, 'Check the downloaded portrait')
  if (process.env.CARD_CHECK_DIR)
    await file.saveAs(
      process.env.CARD_CHECK_DIR +
        '/' +
        (await page
          .locator('.profile-tab[aria-current]')
          .textContent({ timeout: 150 })
          .catch(() => 'manual')) +
        '.png',
    )
}
try {
  await check('Build filters, favorites, sorting and favicon', async () => {
    await visit('#builds', '.build-card')
    const href = await page.locator('link[rel="icon"]').getAttribute('href')
    const icon = await page.request.get(new URL(href, url).href)
    assert.ok(icon.ok() && icon.headers()['content-type'].includes('image/svg'))
    await page.click('.more-guides')
    assert.equal(await page.locator('.build-card').count(), 48)
    assert.ok(await page.locator('.guide-link').nth(24).evaluate(el => el === document.activeElement))
    await page.fill('#build-controls [name=q]', 'Uriel ninjase')
    if (await page.isVisible('#filter-toggle')) await page.click('#filter-toggle')
    await page.selectOption('#build-controls [name=style]', 'Hybrid')
    assert.equal(await page.locator('.build-card').count(), 1)
    assert.match(
      await page.locator('.guide-link').first().getAttribute('href'),
      /935570/,
    )
    await page.click('.build-card .save')
    await page.click('#favorites')
    await page.reload()
    await page.waitForSelector('.build-card .save[aria-pressed=true]')
    assert.equal(await page.locator('.build-card').count(), 1)
    await page.click('.save')
    await page.waitForSelector('.no-guides')
    await page.click('#clear')
    await page.selectOption('[name=sort]', 'forma')
    assert.equal(
      await page.locator('.build-art small').first().innerText(),
      '0 Forma',
    )
  })
  await check('Item to guides', async () => {
    await visit('#items?q=Uriel', '.detail')
    await page.locator('.detail a[href^="#builds"]').click()
    await page.waitForSelector('.build-card')
    assert.ok((await page.locator('.build-card').count()) >= 3)
    assert.deepEqual(
      [...new Set(await page.locator('.build-card h2').allTextContents())],
      ['Uriel'],
    )
  })
  await check('Keyboard search keeps the query and restores focus', async () => {
    await visit('#items', '#search input')
    const field = page.locator('#search input')
    await field.fill('Ash')
    await field.press('ArrowDown')
    assert.equal(await page.locator('#suggest a:focus b').innerText(), 'Ash')
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('#search input:focus').count(), 1)
    assert.equal(await field.inputValue(), 'Ash')
    assert.equal(await page.locator('#suggest a').count(), 0)
    await field.press('ArrowDown')
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'Ash', exact: true }).first().waitFor()
  })
  await check('World cycles', () => visit('', '.cycle'))
  await check('Latest equipment', async () => {
    await page.locator('.fresh-list a').first().waitFor()
  })
  for (const { name } of tau)
    await check('Tau lookup ' + name, async () => {
      const q = encodeURIComponent(name.toLowerCase())
      await visit('#wiki?q=' + q, '.acquisition')
      assert.ok((await page.locator('.acquisition').innerText()).includes(name))
      if (process.env.TEST_WIKI && !['Rain & Shine', 'Vondar'].includes(name))
        await page.locator('.reference').waitFor()
      await page.locator('a.entry').first().click()
      await page.locator('.detail').waitFor()
      assert.equal(await page.locator('.detail h2').innerText(), name)
      assert.ok((await page.locator('.entry').count()) >= 3)
      await page
        .getByText(name + ' Blueprint', { exact: true })
        .first()
        .click()
      await page
        .getByRole('heading', { name: name + ' Blueprint', exact: true })
        .waitFor()
      if (name === 'Brysko')
        assert.match(
          await page.locator('.acquisition').innerText(),
          /Tau quest/,
        )
      else
        assert.match(
          await page.locator('#results').innerText(),
          name.endsWith('Prime') ? /Relic/ : /Fornax/,
        )
    })
  if (process.env.TEST_WIKI)
    await check('Live wiki prefix search and article redirects', async () => {
      await visit('#wiki', '#search input')
      await page.fill('#search input', 'kullervo pri')
      await page
        .locator('#suggest a')
        .filter({ hasText: 'Kullervo Prime' })
        .filter({ has: page.locator('small', { hasText: 'Wiki' }) })
        .first()
        .waitFor()
      await visit('#wiki?q=kullervo%20prime', '.reference')
      assert.match(
        await page.locator('.reference').innerText(),
        /Kullervo\/Prime/,
      )
    })
  await check('Player guide and privacy notice', async () => {
    for (const file of ['player-guide.txt', 'privacy.txt']) {
      const r = await page.request.get(new URL(file, url).href)
      assert.ok(r.ok() && (await r.text()).includes('EE.log'))
    }
  })
  await check('Rotations', () => visit('#rotations', '#world .cycle'))
  await check('Mission details and vendor panels', async () => {
    await page.waitForSelector('#trader')
    await page.locator('[data-jump="fissures"]').press('Enter')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fissures')
    const types = page.locator('#mission-type')
    if (await types.locator('option').count() > 1) {
      await types.selectOption({ index: 1 })
      const type = await types.inputValue()
      const rows = await page.locator('.mission span:nth-child(3)').allTextContents()
      assert.ok(rows.length && rows.every((name) => name === type))
      await types.selectOption({ index: 0 })
    }
    assert.match(
      await page.locator('.activity-grid').innerText(),
      /Steel Path Honors/,
    )
    assert.match(await page.locator('.activity-grid').innerText(), /Sortie/)
  })
  await check('Patch filters and guide sources', async () => {
    await visit('#builds?patch=45', '.patch-stamp')
    assert.match(
      await page.locator('.patch-stamp').first().innerText(),
      /PC 45\..*estimated\s+Posted/,
    )
    await visit('#wiki', '.guide-tile')
    await page.fill('.tips-filter input', 'reactant')
    await page.locator('.guide-tile').first().click()
    await page.waitForSelector('.lesson .citations a')
    assert.match(await page.locator('.lesson').innerText(), /reactant/i)
  })
  await check('Mod catalog and rank previews', async () => {
    await visit('#items?group=Mods', '.mod-entry .mod-card')
    await visit('#items?q=Primed%20Continuity', '.mod-preview .Legendary')
    await page.locator('.mod-preview input').press('ArrowLeft')
    assert.equal(await page.locator('.mod-preview .lit').count(), 9)
    assert.match(
      await page.locator('.mod-preview .mod-effect').innerText(),
      /50%/,
    )
    assert.equal(await page.locator('.mod-preview .drain').innerText(), '13')
    await visit('#items?q=Blind%20Justice', '.mod-preview small')
    assert.equal(await page.locator('.mod-preview .lit').count(), 3)
    assert.equal(await page.locator('.mod-preview .drain').innerText(), '+5')
    assert.equal(await page.locator('.mod-preview input').count(), 0)
  })
  await check('Mod ranks and damage stacking', async () => {
    await visit('#wiki?q=Rifle%20Elementalist', '.stacking')
    assert.match(
      await page.locator('.stacking').first().innerText(),
      /Multiplicative/,
    )
    assert.equal(await page.locator('.rankline').count(), 6)
    assert.equal(await page.locator('.mod-preview .lit').count(), 5)
    await page.getByText('All ranks and capacity', { exact: true }).click()
    await page.locator('button.rankline').nth(2).click()
    assert.equal(await page.locator('.mod-preview input').inputValue(), '2')
    assert.equal(await page.locator('.mod-preview .drain').innerText(), '6')
    await page.getByRole('button', { name: 'Decrease rank' }).press('Enter')
    assert.equal(await page.locator('.mod-preview .lit').count(), 1)
    assert.match(await page.locator('.rankline[aria-pressed=true]').innerText(), /30% Status Damage/)
  })
  await check('Create, save and reopen a build', async () => {
    await visit('#creator', '.paths')
    assert.equal(await page.locator('main img,#gear-gallery').count(), 0)
    await page.click('[href="#creator?kind=weapon"]')
    await page.fill('#gear-query', 'Braton')
    await page.click('#gear-gallery [href="#creator?q=Braton"]')
    await page.waitForSelector('#slots')
    assert.match(await page.locator('#version').innerText(), /PC \d+/)
    await page.fill('#title', 'Sample rifle')
    await page.fill('#find-mod', 'Serration')
    await page.waitForSelector('[data-add="Serration"] .mod-card')
    await page.click('[data-add="Serration"]')
    await page.selectOption('[data-rank="0"]', '5')
    assert.equal(await page.locator('[data-cell="0"] .lit').count(), 5)
    await page.selectOption('[data-polarity="0"]', 'madurai')
    assert.equal(await page.locator('[data-cell="0"] .drain').innerText(), '5')
    await page.hover('[data-slot="0"]')
    await page.waitForSelector('#atlas-hint')
    assert.match(await page.locator('#atlas-hint').innerText(), /Rank 5 of 10/)
    assert.match(
      await page.locator('#atlas-hint').innerText(),
      /Drain 5 \(base 9\)/,
    )
    await page.keyboard.press('Escape')
    await page.waitForSelector('#atlas-hint', { state: 'hidden' })
    await page.click('#undo')
    await page.click('#double')
    assert.match(await page.locator('#capacity').innerText(), /21 capacity/)
    assert.equal(
      await page.locator('#double').getAttribute('aria-pressed'),
      'false',
    )
    await page.click('#undo')
    assert.equal(
      await page.locator('#double').getAttribute('aria-pressed'),
      'true',
    )
    await page.fill('#about', '**Test** <script>throw 1</script>')
    await page.click('[data-config="1"]')
    assert.equal(await page.locator('[data-cell="0"] .mod-card').count(), 0)
    assert.equal(await page.locator('#about').inputValue(), '')
    await page.fill('#find-mod', 'Split Chamber')
    await page.click('[data-add="Split Chamber"]')
    await page.selectOption('#compare', 'config0')
    await page.click('#strip')
    assert.equal(await page.locator('#slots .mod-card').count(), 0)
    await page.click('#undo')
    assert.equal(
      await page.locator('#slots .mod-name').innerText(),
      'Split Chamber',
    )
    await page.click('[data-config="0"]')
    assert.equal(
      await page.locator('#slots .mod-name').innerText(),
      'Serration',
    )
    assert.equal(await page.locator('[data-rank="0"]').inputValue(), '5')
    await page.click('#read')
    assert.equal(await page.locator('#preview strong').innerText(), 'Test')
    assert.equal(await page.locator('#preview script').count(), 0)
    await page.click('#save-plan')
    await page.click('#saved a')
    await page.waitForSelector('[data-rank="0"]')
    assert.equal(await page.locator('[data-rank="0"]').inputValue(), '5')
    assert.match(await page.locator('#capacity').innerText(), /51 capacity/)
  })
  await check(
    'Arsenal layout, polarity filters and expanded cards',
    async () => {
      await page.setViewportSize({ width: 1440, height: 1000 })
      try {
        await visit('#creator?q=Ash', '.powers')
        const rect = (selector) => page.locator(selector).boundingBox()
        const grid = await rect('.modfield')
        assert.ok((await rect('.readouts')).x < grid.x)
        assert.ok((await rect('.arcane-slots')).x >= grid.x + grid.width)
        assert.ok((await rect('#picker')).y >= grid.y + grid.height)
        await page.click('[data-mark="madurai"]')
        await page.fill('#find-mod', 'Intensify')
        await page.click('[data-add="Intensify"]')
        await page.hover('[data-slot="0"]')
        await page.waitForSelector('#atlas-hint .mod-preview')
        assert.match(
          await page.locator('#atlas-hint .mod-effect').innerText(),
          /30% Ability Strength/,
        )
        await page.keyboard.press('Escape')
        await page.locator('[data-cell="0"] .clear-mod').press('Enter')
        assert.equal(
          await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
          'Mod 1 · Empty',
        )
        await page.click('#undo')
        await page.waitForSelector('[data-cell="0"] .mod-card')
        await page.hover('[data-power="Smoke Screen"]')
        await page.waitForSelector('#atlas-hint')
        assert.match(
          await page.locator('#atlas-hint').innerText(),
          /Smoke Screen/,
        )
      } finally {
        await page.setViewportSize({ width: 390, height: 844 })
      }
    },
  )
  await check('Item and wiki link', async () => {
    await visit('#items?q=Wisp%20Prime', '.detail')
    assert.match(
      await page
        .locator('.detail a[href*="wiki.warframe.com"]')
        .getAttribute('href'),
      /Wisp/,
    )
  })
  await check('Wiki rotations and component rewards', async () => {
    await visit('#wiki?q=Gauss', '.drop-group .drop-tier')
    assert.match(
      await page.locator('.drop-group').first().innerText(),
      /Rotation C/,
    )
    await visit('#wiki?q=Ivara%20Systems%20Blueprint', '.drop-group .drop-tier')
    assert.match(
      await page
        .locator('.drop-group .entry')
        .filter({ hasText: '(Spy)' })
        .first()
        .innerText(),
      /3 vaults/,
    )
    await visit('#items?q=Dabormu', '.detail')
    await page.locator('.detail a[href^="#builds"]').click()
    await page.waitForSelector('a[href*="youtube.com/results"]')
  })
  for (const width of [390, 1440]) {
    await check('Tools and Relic Planner at ' + width, async () => {
      try {
        await page.setViewportSize({ width, height: 844 })
        await visit('#relic', '.open-planner')
        await page.locator('#tools').focus()
        await page.keyboard.press('/')
        await page.fill('#tool-menu input', 'planner')
        await page.keyboard.press('Enter')
        await page.fill('.reward-search input', 'wisp prime blueprint')
        await page.keyboard.press('Enter')
        await page.locator('[data-rel="0"]').click()
        await page.locator('[data-rank="3"]').click()
        await page.locator('[data-squad="3"]').click()
        assert.equal(await page.locator('.forecast strong').innerText(), '34.39%')
        await page.locator('.edit-copy').click()
        await page.locator('#count-editor input').nth(2).fill('2')
        await page.locator('#count-editor .find-run').click()
        assert.match(await page.locator('.plan-field').first().innerText(), /50 Void Traces from Flawless/)
        await page.click('#owned')
        assert.equal(await page.locator('.match-row').count(), 1)
        await page.click('#save-goal')
        await page.reload()
        await page.waitForSelector('#save-goal[aria-pressed=true]')
        assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
        assert.match(await page.locator('.edit-copy').innerText(), /2 owned/)
        await page.click('#run .find-run')
        await page.waitForSelector('#fissures .back-plan')
        assert.equal(await page.inputValue('#tier'), 'Axi')
        await page.click('#fissures .back-plan')
        await page.waitForSelector('.forecast')
        assert.equal(await page.locator('.forecast strong').innerText(), '34.39%')
        await page.click('#save-goal')
        await page.click('.edit-copy')
        await page.locator('#count-editor input').nth(2).fill('0')
        await page.click('#count-editor .find-run')
      } finally {
        await page.setViewportSize({width:390,height:844})
      }
    })
  }
  await check('Compare relic drops and open the selected refinement', async () => {
    await visit('#items?q=Wisp%20Prime%20Blueprint', '.odds .row')
    const radiant = page.locator('.odds a[href*="Axi%20W3%20Radiant"]').first()
    assert.equal(await radiant.innerText(), '10%')
    await radiant.click()
    await page.locator('.odds [aria-current]').waitFor()
    const reward = page.locator('.odds .row').filter({ hasText: 'Wisp Prime Blueprint' })
    assert.deepEqual(await reward.locator('td').allTextContents(), ['2%', '4%', '6%', '10%'])
    await page.locator('.odds thead a').first().press('Enter')
    await page.locator('.odds thead a[aria-current][href*="Intact"]').waitFor()
    assert.equal(await reward.locator('.chosen').innerText(), '2%')
  })
  await check('Relics', () =>
    visit('#relic?q=Axi%20A1%20Intact', '#results .row'),
  )
  await check('Blueprint cost and component sources', async () => {
    await visit('#items?q=Ash%20Blueprint', '.purchase')
    assert.match(await page.locator('.purchase').innerText(), /35,000 credits/)
    assert.equal(await page.locator('.detail [data-trade]:visible').count(), 0)
    await visit('#items?q=Ash%20Chassis%20Blueprint', '.entry')
    assert.match(await page.locator('#results').innerText(), /Pluto/)
  })
  await check('Patch notes', () => visit('#updates', '.notes .row p'))
  await check('Discord setup', () => visit('#discord', 'a[href="./setup.txt"]'))
  if (await page.locator('header a[href="#market"]').count()) {
    await check('Market catalog and non-Prime lookups', async () => {
      await visit('#market', '#market-items .entry')
      assert.ok(await page.locator('.market-pages option').count() > 100)
      await page.selectOption('#market-group','mod')
      assert.ok(await page.locator('.market-pages option').count() > 30)
      await visit('#market?q=Arcane%20Energize', '.market-title')
      assert.ok(await page.locator('a[href="https://warframe.market/items/arcane_energize"]').count())
    })
    await check('Market orders or WFInfo price guide', async () => {
      await visit('#market?q=Loki%20Prime%20Set', '#filters, .guide-price')
      if (await page.locator('.guide-price').count())
        assert.match(
          await page.locator('.guide-price h2').innerText(),
          /\d+/,
        )
      if (await page.locator('.guide-price').count())
        await page.waitForFunction(() => document.querySelector('.guide-price h2 img[alt="Platinum"]')?.naturalWidth > 0)
      assert.ok(
        await page.locator('#results a[href*="warframe.market/items"]').count(),
      )
    })
  } else console.log('SKIP Market disabled')
  await check('Local log reader', async () => {
    await visit('#profile', '#editor')
    await page.locator('#login-file').setInputFiles({
      name: 'EE.log',
      mimeType: 'text/plain',
      buffer: Buffer.from('Logged in Demo (' + 'a'.repeat(24) + ')'),
    })
    await page.waitForFunction(
      () => document.querySelector('#search input').value.length === 24,
    )
  })
  await check('Manual PNG and snapshot reload', async () => {
    await page.fill('#editor [name=name]', 'Pilot')
    await page.fill('[name=rank]', '12')
    await page.fill('[name=Warframes]', 'Volt')
    await page.click('#editor button')
    await checkCard()
    assert.match(
      await page.getByText('Find builds', { exact: true }).getAttribute('href'),
      /item=Volt/,
    )
    assert.ok(
      artwork.has('Volt.png') && artwork.has('wiki.warframe.com'),
      'Missing portrait or rank artwork',
    )
    await page.reload()
    await checkCard()
  })
  const id = process.env.TEST_PLAYER_ID
  if (id) {
    await check('PC profile, four views and local storage', async () => {
      if (process.env.TEST_PROFILE_IMPORT === 'true') {
        await page.route('**/api/profile?*', (route) =>
          route.fulfill({
            status: 502,
            json: { error: 'Profile unavailable.' },
            headers: { 'access-control-allow-origin': '*' },
          }),
        )
        await visit('#profile?q=' + id, '.profile-import')

        const tabPromise = page.waitForEvent('popup')
        await page.click('.profile-import a')
        const tab = await tabPromise
        await tab.waitForLoadState()
        const raw = await tab.locator('body').innerText()
        console.log('Warframe response', raw.length)
        await tab.close()
        const payload = JSON.parse(raw)
        payload.Results[0].AccountId.$oid = '000000000000000000000000'
        await page.fill('textarea', JSON.stringify(payload))
        await page.click('.profile-import button')
        await page
          .getByText('This profile belongs to a different account.')
          .waitFor()
        await page.fill('textarea', raw)
        await page.click('.profile-import button')
        await page.waitForSelector('#remember')
      } else await visit('#profile?q=' + id, '#remember')
      await checkCard()
      await page.click('#remember')
      await page.waitForSelector('#forget')
      for (const view of [
        'Career',
        'Current loadout',
        'Fashion',
        'Most used',
      ]) {
        await page.getByRole('link', { name: view, exact: true }).click()
        await page.waitForFunction(
          (v) =>
            document.querySelector('.profile-tab[aria-current]')
              ?.textContent === v,
          view,
        )
        const before = performance.now()
        await checkCard()
        console.log(
          view,
          Math.round(performance.now() - before),
          'ms including artwork and download',
        )
      }
      await page.click('#forget')
      await page.waitForFunction(
        () => !localStorage.getItem('tenno-atlas:profile:' + location.pathname),
      )
    })
  }
} finally {
  await browser.close()
  await server?.close()
}
if (failures.length) {
  console.error(failures)
  process.exitCode = 1
}
