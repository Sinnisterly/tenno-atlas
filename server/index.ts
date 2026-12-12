import { catalog, lookup } from './data'
import { render } from './card'
import { discord, scheduled } from './discord'
export default {
  async fetch(request: Request, env, ctx) {
    const url = new URL(request.url)
    const action = url.pathname.split('/').pop()
    const headers = { 'Access-Control-Allow-Origin': '*' }
    try {
      if (action === 'config')
        return Response.json(
          {
            discord: env.DISCORD_ID || false,
            market: env.MARKET_ENABLED === 'true',
          },
          { headers },
        )
      if (
        url.pathname.startsWith('/auth/') ||
        url.pathname.startsWith('/api/admin/') ||
        action === 'interactions'
      )
        return await discord(request, env, ctx)
      if (action === 'card') {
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
