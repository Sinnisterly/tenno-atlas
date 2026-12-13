# Tenno Atlas

A Warframe reference site with optional Discord commands and alerts. Search gear, drops, relics, and wiki articles, check world cycles and PC updates, or export a player card. Market quotes are optional.

## Run locally

Use Node.js 24 or later. Run `npm ci`, `npm test`, then `npm run worker`. Open [the local site](http://localhost:8787/). For live UI edits keep Wrangler running and run `npm run dev` in a second terminal.

## Builds and guides

Open Builds, select Create build, then choose Warframe or Weapon. Hover over a mod or focus it with the keyboard to read its effect at the installed rank. On a phone, tap the info button above it. Changing the base capacity or toggling the Reactor or Catalyst only changes your plan. Save builds in this browser or copy a link that includes the build and its notes.

Use Config A, B and C to compare setups while the editor is open. Each tab has its own mods, notes and undo history. Save or share each configuration separately before leaving the editor.

The Wiki includes seven guides with sources. Build patches use the [PC release dates](https://www.warframe.com/en/patch-notes/pc). GitHub Actions checks the archive when it builds the site. To update the local snapshot, run the catalog script with `REFRESH_PATCHES=1`. Check changes to `scripts/pc-patches.json` before committing. The directory estimates a guide’s patch from its original post date. A relative edit time alone leaves the patch unknown.

The [Warframe Wiki](https://wiki.warframe.com/) provides [polarity icons](https://wiki.warframe.com/w/Polarity), [Orbiter and Star Chart views](https://wiki.warframe.com/w/Orbiter), [Lua](https://wiki.warframe.com/w/Orokin_Moon) and [Void](https://wiki.warframe.com/w/Orokin_Tower) scenes, and artwork for [Forma](https://wiki.warframe.com/w/Forma), [Reactors](https://wiki.warframe.com/w/Orokin_Reactor) and [Catalysts](https://wiki.warframe.com/w/Orokin_Catalyst). Original filenames are preserved under `public/polarities` and `public/scenes`. Warframe and its game artwork belong to Digital Extremes.

## Host your own copy

Follow the [installation guide](public/setup.txt). Run `npm run configure` to prepare a local Cloudflare configuration and `npm run host:check` for a dry run. The site can run on Workers Free alone or on GitHub Pages with a Worker for the API. The manual Pages workflow expects the public repository variable `VITE_API_URL`. Each operator can connect an independent Discord application and D1 database. Website-only installations skip both.

The browser renders PNGs. On the free configuration Discord posts Components V2 summaries with card links. Use the [player guide](public/player-guide.txt) for PC profile setup and the [privacy notice](public/privacy.txt) for storage and sharing details.

## Verification

Run `npm run build` to generate the static catalog and compile the app. With a local Worker on port 8787, build with `VITE_API_URL` set to `http://127.0.0.1:8787` and run `npm run smoke` to test under a repository subpath. To check the public deployment set `SITE_URL` to its address instead. Chrome must be installed.

The suite uses simulated Discord traffic. Finish the real two-server and webhook checks in the installation guide before enabling public installs.
