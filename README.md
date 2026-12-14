# Tenno Atlas

[Open Tenno Atlas](https://sinnisterly.github.io/tenno-atlas/) · [Create a build](https://sinnisterly.github.io/tenno-atlas/#creator) · [Browse guides](https://sinnisterly.github.io/tenno-atlas/#builds) · [Host your own copy](public/setup.txt)

Plan a Warframe or weapon build, find the parts you need, and check today's missions. The site works without a Discord account.

## Try a build

[Open this Ash build][ash] and raise Continuity from rank 3 to rank 5. Watch how much duration you gain and how much capacity it costs. Four mod slots are open for you to try other combinations.

![Ash with Steel Charge, Power Drift, four regular mods and Arcane Energize installed. The panel on the left compares stats with unmodded Ash.](docs/showcase/ash.jpg)

- **Inspect a mod.** Hover over it, focus it with the keyboard, or tap the info button on a phone. The preview uses the installed rank.
- **Compare setups.** Config A, B and C each have their own mods, notes and undo history. Open **Calculation notes** to see which effects the stats include.
- **Keep a copy.** Save each configuration separately before leaving the editor. **Save build** stores it in this browser. **Copy link** includes the current setup and your Markdown notes so someone else can open it.

The [build directory](https://sinnisterly.github.io/tenno-atlas/#builds) lets you filter community guides by patch, sort the results and save favorites. An estimated patch comes from the original post date. If only an edit time is available, the patch stays unknown.

## Check how a mod works

Try [Rifle Elementalist](https://sinnisterly.github.io/tenno-atlas/#wiki?q=Rifle%20Elementalist). Move the rank slider to see the effect and drain at each rank. At max rank, a status tick that normally deals 100 damage deals 190 if you have no other status damage bonuses. The initial hit stays the same.

![Rifle Elementalist at rank 5 with its Vazarin polarity, drain, status damage bonus and stacking notes.](docs/showcase/rifle-elementalist.jpg)

## Check the next mission

[Rotations](https://sinnisterly.github.io/tenno-atlas/#rotations) lists each Sortie stage, its location and the modifier to plan around. Check the Archon Hunt and world timers on the same page, then scroll down for Steel Path Honors and Baro Ki'Teer's inventory when available.

![World timers above a three-stage Sortie and Archon Hunt, with mission types, requirements and modifiers.](docs/showcase/rotations.jpg)

## More tools

| Task | Where to start |
| --- | --- |
| Find a blueprint | Look up [Gauss](https://sinnisterly.github.io/tenno-atlas/#wiki?q=Gauss) for mission rotations or [browse relics](https://sinnisterly.github.io/tenno-atlas/#relic) for Prime parts. |
| Check a price | [Market](https://sinnisterly.github.io/tenno-atlas/#market) compares bids and asks from [Warframe Market Analytics](https://warframe-app.digitalshopuy.com/), WFInfo averages, and sampled Warframe.Market orders. Check the timestamp, rank, and quantity before trading. |
| Share a player card | [Profiles](https://sinnisterly.github.io/tenno-atlas/#profile) exports Career, Current loadout, Most used and Fashion as PNGs. If the lookup fails, follow the [PC import instructions](public/player-guide.txt). Keep your game log and raw profile data private. |
| Catch up on changes | Read [PC patch summaries](https://sinnisterly.github.io/tenno-atlas/#updates) and open the official notes for details. |

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm test
npm run worker
```

Open [the local site](http://localhost:8787/). For live UI edits, keep Wrangler running and start `npm run dev` in a second terminal.

## Host your own copy

Follow the [installation guide](public/setup.txt) for Cloudflare Workers Free or GitHub Pages with a Worker for the API. Run `npm run configure` to prepare the local Worker configuration and `npm run host:check` for a dry run. Keep credentials out of the repository.

For Pages, set the repository variable `VITE_API_URL` to your Worker origin and run **Publish Tenno Atlas** in Actions. Public repositories also have a six-hour refresh schedule. The workflow updates the Pages catalog. Deploy the Worker separately with `npm run host:deploy` when you update its code or bundled data.

Discord commands, alerts, public build posts and voting require your own Discord application and D1 database. The free setup sends Discord Components V2 summaries with card links. The browser renders the PNGs. See the [privacy notice](public/privacy.txt) for storage and sharing details.

## Verification

Run `npm run build` and then `node scripts/check-catalog.mjs` to check the generated catalog. The browser tests require Chrome.

- **Local site.** With the local Worker running, set `VITE_API_URL` to `http://127.0.0.1:8787`, rebuild and run `npm run smoke` to test under a repository subpath.
- **Published site.** Set `SITE_URL` to the public site URL and run `npm run smoke`. Set `TEST_WIKI=true` for live wiki searches and redirects.
- **Discord.** The automated tests simulate Discord traffic. Complete the two-server and webhook checks in the installation guide before opening installs to the public.

## Data and artwork

The catalog uses [WFCD items](https://github.com/WFCD/warframe-items) and [community API data](https://docs.warframestat.us/). GitHub Actions checks the [PC patch archive](https://www.warframe.com/en/patch-notes/pc) on each build. To refresh local patch dates, set `REFRESH_PATCHES=1` and run `npm run catalog`. Review `scripts/pc-patches.json` before committing.

The [Warframe Wiki](https://wiki.warframe.com/) provides [polarity icons](https://wiki.warframe.com/w/Polarity), [Orbiter and Star Chart views](https://wiki.warframe.com/w/Orbiter), [Lua](https://wiki.warframe.com/w/Orokin_Moon) and [Void](https://wiki.warframe.com/w/Orokin_Tower) scenes, and artwork for [Forma](https://wiki.warframe.com/w/Forma), [Reactors](https://wiki.warframe.com/w/Orokin_Reactor) and [Catalysts](https://wiki.warframe.com/w/Orokin_Catalyst). Original filenames are preserved under `public/polarities` and `public/scenes`. Warframe and its game artwork belong to Digital Extremes.

[ash]: https://sinnisterly.github.io/tenno-atlas/#creator?build=%7B%22gear%22%3A%22Ash%22%2C%22title%22%3A%22Ash+%C2%B7+Smoke+Screen%22%2C%22about%22%3A%22**Smoke+Screen**%5Cn%5CnCompare+the+duration+and+energy+cost+as+you+change+Continuity+and+Streamline.+Four+slots+are+open.%22%2C%22double%22%3Atrue%2C%22slots%22%3A%5B%7B%22name%22%3A%22Intensify%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22madurai%22%7D%2C%7B%22name%22%3A%22Continuity%22%2C%22rank%22%3A3%2C%22match%22%3Afalse%2C%22polarity%22%3A%22madurai%22%7D%2C%7B%22name%22%3A%22Stretch%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22Streamline%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22%22%2C%22rank%22%3A0%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22%22%2C%22rank%22%3A0%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22%22%2C%22rank%22%3A0%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22%22%2C%22rank%22%3A0%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22Power+Drift%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22Steel+Charge%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22madurai%22%7D%2C%7B%22name%22%3A%22Arcane+Energize%22%2C%22rank%22%3A5%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%2C%7B%22name%22%3A%22%22%2C%22rank%22%3A0%2C%22match%22%3Afalse%2C%22polarity%22%3A%22%22%7D%5D%2C%22level%22%3A30%2C%22stacked%22%3Afalse%2C%22patch%22%3A%2245.0.2%22%7D
