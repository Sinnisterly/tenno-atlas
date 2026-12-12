# Tenno Atlas

A standalone Warframe reference site with optional Discord commands and channel alerts. The website works without Discord sign-in or a configured server.

## Run locally

Use Node.js 24 or later. Run `npm ci`, then `npm run worker`. Open [Tenno Atlas](http://localhost:8787/) when Wrangler starts. For frontend development, keep the Worker running and start `npm run dev` in another terminal.

Run `npm test` for the logic checks and `npm run build` to refresh the item catalog, check TypeScript, and build the site. See the [setup guide](public/setup.txt) for GitHub Pages, optional Discord setup, and artwork sources.

The site uses a local WFCD item index. Live lookups need internet access. A timer marked with ≈ uses the last known cycle boundary. Profile availability depends on the public API. Use the loadout editor if the service cannot find a player.

For a PC profile, enter your 24-character Warframe account ID in Profiles. Username searches through WFCD can fail even for an active account.

On Windows, sign in to Warframe and load into your Orbiter. Press Windows + R, enter `%LOCALAPPDATA%\Warframe\EE.log`, and open the file in Notepad. Search for `Logged in` followed by your player name. If present, copy only the 24-character ID in parentheses. Keep the log private.

Choose **Current loadout** or **Most used** to preview a card, then select **Download PNG**.

## First release

| Tool | What it does |
| --- | --- |
| Item, drop, and relic lookup | Find item variants, farming locations, drop chances, rotation details, relic rewards by refinement, and Ducat values where available. |
| Market | Show up to three online platinum offers. Default to the lowest sell offers and let players switch to buy offers or filter by platform, crossplay, and rank where supported. |
| Wiki | Find relevant articles or open the query in the Warframe Wiki's search. |
| Live rotations and patch notes | Show Baro, Fissures, open-world cycles, Nightwave, Archon Hunt, Sortie, and Steel Path Honors. Link PC updates and hotfixes to the official notes. |
| Profiles and loadout cards | Show available public stats. Let anyone preview, download, and share a loadout card without signing in. |
| Discord | Offer the same lookups as slash commands and send optional webhook alerts for Baro's arrival, new PC patches and hotfixes, and the weekly Nightwave and Archon Hunt recap. |

Use [WarframeStat.us](https://docs.warframestat.us/), [WFCD item data](https://github.com/WFCD/warframe-items), [WFCD drop data](https://github.com/WFCD/warframe-drop-data), and the [official patch notes](https://www.warframe.com/en/patch-notes). Use [Warframe.market v2](https://docs.warframe.market/docs/api/orders/) for prices and review [WFCD's query library](https://github.com/WFCD/warframe-nexus-query) as a reference. Follow the Market API rules and contact Market staff before making the integration public.

## Website and cards

Put search first and group Drops, Market, and Wiki on shareable item pages. Use graphite, warm white, and muted gold with Barlow Semi Condensed headings and Source Sans 3 controls and tables. Use item artwork where it helps identify a result.

Create one original landscape profile card template for the website, PNG exports, and Discord Components V2. Place the Warframe portrait on the left, player name and Mastery Rank at the top right, and the weapon slots below. Use original backgrounds and accents drawn from the featured Warframe's palette.

Verify public profile response fields before showing Mastery Rank, most-used equipment, or the latest equipped slots. Label the source of the gear and show when a current loadout was checked. Offer a player-selected loadout editor whenever equipped gear is unavailable. A shared card link preserves the displayed snapshot when the public profile refreshes.

## Deployment

- Host the public site on GitHub Pages and use a TypeScript Cloudflare Worker for lookups and card rendering.
- Support a website-only deployment without Discord credentials, a server ID, or webhooks.
- Offer a shared Add to Discord flow and a self-hosted option using the same code. Keep credentials in Worker secrets.
- Store Discord settings and delivery history by server in D1. Let admins set channels, alert toggles, card density, accent color, and artwork. Provide previews and a test post.
- Start alerts off. Check for changes every five minutes, skip existing patch notes on setup, wait for fresh weekly rotation data, and deduplicate by server and event.

## Build order

1. Design and review the search page, results, profile card, and Discord settings with real Warframe examples.
2. Build an item lookup from search through Drops, Market, and Wiki. Add the other lookups and card sharing. Test the website with Discord disabled.
3. Add Discord commands, the admin dashboard, and alerts. Review rendered messages on desktop and mobile. Test both install paths and verify alert and settings isolation in two servers.
4. After launch, prioritize Fissure reward comparisons with platinum and Ducat values, then Synthesis targets and fishing.

Use short, plain American English in the UI, Discord messages, documentation, and code comments. Leave out em dashes.
