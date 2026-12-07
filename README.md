# Crisp Jailbreak website

The website for Crisp Jailbreak, a Counter-Strike: Source jailbreak server run by [Crisp Tech](https://crisptech.dev). One static page: no build step, no backend, nothing loaded from another site, no trackers.

## What is where

- `index.html`: the page. The game address, the Discord invite, the map list and the rules are all written in here.
- `style.css`: the look, after the game's own menus (olive panels, amber HUD numbers, guards blue, prisoners red).
- `js/app.js`: copy buttons, background screenshots, live status and scoreboard. Without it the page still works and the live parts say "Status unavailable".
- `js/stats.js`: reading `stats.json` (no page code, so the tests run it).
- `stats.sample.json`: made-up numbers for previews. They load only on this computer (localhost) or with `?sample=1`, and the page then says "Sample data".
- `assets/`: the logo (`mark.svg`) and the Archivo font (SIL Open Font License, `assets/fonts/archivo-OFL.txt`). Body text uses the system's Tahoma or Verdana.
- `shots/`: screenshots, as WebP. `tools/shots.mjs` puts them into their slots.

## Common changes

- **Game address**: search `index.html` for the address and change every copy (the link, the box, the console line). It is the server's public UDP address.
- **Join links**: `steam://run/240//+connect%20<address>` (240 is Counter-Strike: Source). Never `steam://connect/`: Steam looks that address up in its own server list, finds nothing at a playit tunnel and fails with JoinError_AppNotFound. A run link joins only when the game is already open (a closed game opens to the main menu), which the note under Play now says; a test keeps connect links out.
- **Backup address**: the same playit tunnel by its IP (`147.185.221.218:24024`), in the `BACKUP` block under Play now (a closed "Main address not working?" section players open). If playit changes the tunnel's IP, change every copy.
- The map-download tunnel is never shown on the page (a test checks).
- **Rules**: everything between `RULES START` and `RULES END` in `index.html`.
- **Screenshots**: save them as `shots/maps/<map file name>.webp` (1280x720) and `shots/bg-1.webp` to `bg-3.webp` (1920x1080), then run `npm run shots`. The current pictures are the map authors' screenshots from GameBanana; `shots/credits.json` holds each one's authors and map page, and `npm run shots` writes the credit under each card and the background credits in the footer. A picture without an entry there gets no credit line, so add one.
- **Maps**: one `<li data-map=... data-name=...>` per map in the Maps section.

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
- `feed`: `[{ "at", "killer", "killer_team", "victim", "victim_team", "weapon", "headshot" }]`, the last few kills (`killer` "" for a world death; `weapon` as the game names it). The kill feed plays those from the last 15 minutes first. Without them it shows made-up role-on-role kills with a joke now and then (`JOKES` in `js/feed.js`); it is decoration, hidden from screen readers.

## Run and test

```powershell
py -m http.server 8396 --directory .
```

```powershell
npm test
```

Tests use Node's own runner and need no install.
