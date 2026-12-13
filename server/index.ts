import wasm from '@resvg/resvg-wasm/index_bg.wasm'
import font from './Barlow.ttf'
import { art } from '../src/shared'
import { catalog, lookup, remote } from './data'
import { render } from './card'
import { discord, scheduled } from './discord'
export default {
  async fetch(request: Request, env, ctx) {
    const url = new URL(request.url)
    const action = url.pathname.split('/').pop()
    const headers = { 'Access-Control-Allow-Origin': '*' }
    try {
      if (action === 'art') {
        const file = url.searchParams.get('file') || ''
        if (
          file !== 'Rain&Shine.png' &&
          !/^[a-z0-9][a-z0-9_. ()-]{0,150}\.png$/i.test(file)
        )
          return new Response('Invalid artwork name', { status: 400, headers })
        const image = await remote(art(file), 86400)
        return new Response(image.body, {
          headers: {
            ...headers,
            'Content-Type': 'image/png',
            'Cache-Control': 'public, max-age=86400',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
      if (action === 'config')
        return Response.json(
          {
            discord: (env.DB && env.DISCORD_ID) || false,
            market:
              env.MARKET_ENABLED === 'true' && env.MARKET_GUIDE_ONLY !== 'true',
            priceGuide:
              env.MARKET_ENABLED === 'true' && env.MARKET_GUIDE_ONLY === 'true',
          },
          { headers },
        )
      if (
        url.pathname === '/api/community' ||
        url.pathname.startsWith('/auth/') ||
        url.pathname.startsWith('/api/admin/') ||
        action === 'interactions'
      )
        return await discord(request, env, ctx)
      if (action === 'card') {
        if (env.SELF_HOSTED_PNG !== 'true')
          return new Response('Render this card in the browser.', {
            status: 404,
            headers,
          })
        const card = JSON.parse(url.searchParams.get('card'))
        if (
          !card ||
          typeof card.name !== 'string' ||
          card.name.length > 40 ||
          !Array.isArray(card.gear) ||
          card.gear.length !== 4 ||
          card.gear.some(
            (x) => x != null && (typeof x !== 'string' || x.length > 80),
          ) ||
          JSON.stringify(card).length > 1500
        )
          throw Error('Invalid card.')
        return new Response(
          new Uint8Array(
            await render(
              card,
              await catalog(env),
              card.cosmetics || card.skin
                ? await catalog(env, 'cosmetics')
                : [],
              wasm,
              font,
            ),
          ).buffer,
          {
            headers: {
              ...headers,
              'Content-Type': 'image/png',
              'Cache-Control': 'public,max-age=86400',
            },
          },
        )
      }
      if (
        ![
          'world',
          'profile',
          'updates',
          'market',
          'trades',
          'item',
          'drops',
          'relic',
        ].includes(action)
      )
        return new Response('Missing route', { status: 404 })
      return Response.json(await lookup(action, url.searchParams, env), {
        headers,
      })
    } catch (error) {
      return Response.json({ error: error.message }, { status: 502, headers })
    }
  },
  scheduled,
}
