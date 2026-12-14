# Crisp Jailbreak website

The website for Crisp Jailbreak, a Counter-Strike: Source jailbreak server run by [Crisp Tech](https://crisptech.dev). One static page: no build step, no backend, nothing loaded from another site, no trackers.

## What is where

- `index.html`: the page. The game address, the Discord invite, the map list and the rules are all written in here.
- `style.css`: the look, after the game's own menus (olive panels, amber HUD numbers, guards blue, prisoners red).
- `js/app.js`: copy buttons, background screenshots, live status, scoreboard, the live shop list and Try it on. Without it the page still works and the live parts say "Status unavailable".
- `js/stats.js`: reading `stats.json` (no page code, so the tests run it).
- `js/fx.js`: the drawings of effect items (trails, tracers, paint, gun tints, colour grenades, death effects, unusual effects), built from each item's colours and look keys (`style`, `death`, `paint`, `boom`, `effect` in stats.json; an item without one gets no drawing).
- `shop/items/`: one `<item id>.webp` per model item (knives, skins, hats, object grenades; 320x240, rendered from the server's model files by the game-server session) and `credits.json` (`title`, `author`, `url`, `also`, `studio`). An item shows its picture only if it has a credit; links must be https GameBanana or Steam Workshop pages. Pictures load when everything around them is open (`data-src`); the baked list also carries a `<noscript>` copy. Items that carry the server's `group` (skins) fold into one section per group, in `GROUP_ORDER` (the game menu's order; an unknown group goes last).
- `js/shop.js`: the shop list and the Try it on chat preview, as plain functions (the tests run them). One description of the list's markup gives both the live list in the browser and the HTML that `tools/shop.mjs` bakes into the page.
- `stats.sample.json`: made-up numbers for previews. They load only on this computer (localhost) or with `?sample=1`, and the page then says "Sample data".
- `assets/`: the logo (`mark.svg`) and the Archivo font (SIL Open Font License, `assets/fonts/archivo-OFL.txt`). Body text uses the system's Tahoma or Verdana.
- `shots/`: screenshots, as WebP. `tools/shots.mjs` puts them into their slots.

## Common changes

- **Join links**: `steam://run/240//+connect%20<address>` (240 is Counter-Strike: Source). A run link joins only when the game is already open (a closed game opens to the main menu), which the note under Play now says. Steam's own connect links failed at the old playit address (JoinError_AppNotFound, it was not on Steam's server list). The VPS address is on that list, so they may work now; a test keeps them out until one is tried from a real client.
- **Game address**: `40.160.250.242:27015` (a VPS since 2026-12-11; before that a playit.gg tunnel to a home PC). It appears twice in the join window: the Play now link and the console command (`connect 40.160.250.242:27015`, which the Copy button copies whole). Change both, a test counts them. There is no backup address.
- The old playit addresses and any home LAN address never appear on the page (a test checks).
- **Rules**: everything between `RULES START` and `RULES END` in `index.html`.
- **Screenshots**: save them as `shots/maps/<map file name>.webp` (1280x720) and `shots/bg-1.webp` to `bg-3.webp` (1920x1080), then run `npm run shots`. The current pictures are the map authors' screenshots from GameBanana; `shots/credits.json` holds each one's authors and map page, and `npm run shots` writes the credit under each card and the background credits in the footer. A picture without an entry there gets no credit line, so add one.
- **Maps**: one `<li data-map=... data-name=...>` per map in the Maps section.
- **Shop**: before each release run `npm run shop`. It reads the live `stats.json` and writes the price list into `index.html` between `SHOP START` and `SHOP END`, with "Prices as of" and the date, so the list shows without JavaScript (the game's in-game browser). In a normal browser the page swaps in the live list, so prices there are always current. `node tools/shop.mjs file.json` bakes from a saved file; a file without a shop puts back the "not available" line.

## Live data

The game server's exporter publishes `stats.json` to its own small repo, `crisptech/jailbreak-data`, and the page reads it from https://crisptech.dev/jailbreak-data/stats.json (`STATS_URL` in `js/stats.js`). Keeping it apart means the 10-to-20-minute updates never touch this repo. Older than 30 minutes, the page hides the numbers and says when the last update came in. Its shape:

```json
{
  "updated": "2026-12-06T18:00:00Z",
  "server": { "online": true, "map": "jb_vipinthemix_v1_2", "players": 14, "max_players": 32 },
  "leaderboards": { "warden": [], "guard": [], "prisoner": [], "lr": [], "playtime": [] },
  "maps": [ { "name": "ba_iplay_jail", "rounds": 120, "guard_wins": 64, "prisoner_wins": 56 } ],
  "totals": { "players_seen": 812, "rounds": 3400, "hours_played": 5100 }
}
```

Each leaderboard row is `{ "name", "steamid64", "value", "label" }`, at most 10, already sorted. Names are shown as text only and link to the player's Steam profile when the SteamID64 is valid.

Optional fields; the page leaves out whatever is missing:

- `server.map_started`, `server.started` (ISO times: how long the map and the server have been up), `server.round` (rounds on this map), `server.next_map`, `server.bots`, `server.tickrate`. Shown in the panel that opens from the player count.
- `players_online`: `[{ "name", "steamid64", "team": "ct" | "t" | "spec", "score", "deaths", "time_s", "warden", "alive" }]`, the panel's list of who is on. Without it the panel says how many are on but not who.
- `shop`: `{ "currency", "rate_per_hour", "earn", "categories": [{ "key", "name", "items": [...] }] }`, the shop's price list, written from the server's own shop config. Each item is `{ "name", "tier", "price", "hours", "limited", "description", "text", "colors", "special", "moving" }`: `text` is a tag's chat text, `colors` hex without `#`, `special` one of `rainbow`, `strobe`, `alternate`, `flow`, `limited` how many copies will ever be sold (0 = no limit), and optional `frames` (an animated tag's texts, one per message). Effects also carry look keys: tracer `style` (bullet, bolt, helix, lightning, rail, dragon), `death`, `paint`, grenade `boom` (ring, nova, sparks, confetti), unusual `effect`, and `model` (the game path) on hats and object grenades. Try it on colours chat the way the server's shop plugin does (per-letter gradients, alternate, flow, rainbow, strobe; the rules are written out in `js/shop.js`). `earn` holds the Smokes per active minute and the round bonuses (`per_minute`, `survive`, `warden`, `lr`, `team_win`, `daily`, `round_min_players`). The page shows categories in the server's order, collapsed, cheapest first, with "about N h" at `rate_per_hour`. Unlike the player count, prices are shown from a file of any age.
- `feed`: `[{ "at", "killer", "killer_team", "victim", "victim_team", "weapon", "headshot" }]`, the last few kills (`killer` "" for a world death; `weapon` as the game names it). The kill feed plays those from the last 15 minutes first. Without them it shows made-up role-on-role kills with a joke now and then (`JOKES` in `js/feed.js`); it is decoration, hidden from screen readers.

## Run and test

```powershell
py -m http.server 8396 --directory .
```

```powershell
npm test
```

Tests use Node's own runner and need no install.
