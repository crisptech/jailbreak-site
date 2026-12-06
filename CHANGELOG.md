# Changelog

## 0.2.1 (2026-12-06)

- Fixed: Play now and Join the backup never joined. Steam checks a join link against its own server list, which has nothing at our address, and gave up after about 25 seconds (3 of 3 tries). The buttons now start Counter-Strike: Source with the connect command instead: with the game open they joined in 1 to 4 seconds (4 of 4 tries).
- New: a note under Play now says to open Counter-Strike: Source first. If the game was closed, the button opens it to the main menu, and a second click joins.

## 0.2.0 (2026-12-06)

- New: a picture of every map, and three darkened map pictures behind the page. They are the map authors' own screenshots from GameBanana: each card names its authors and links to the map's page, and the footer credits the background pictures.
- Faster first load: each background picture is fetched just before its turn instead of all three at once (535 KB less on arrival).
- Fixed: with fresh numbers but empty leaderboards (a new season), the scoreboard said "Status unavailable". It now says no rounds have been recorded yet and still shows the totals.
- Changed: the backup address is now one line under Play now ("Main address not working? Use the backup.") that opens to the full backup. On a 1280x800 or 1366x768 screen the Scoreboard, Maps and Rules rows and the player count are back on the first screen.
- Changed: the footer says it once: "Made and run by Crisp Tech, with playit.gg", next to the Crisp Tech links.
- Fixed: the small grey text that sits on the background pictures was too faint over the brightest one (3.8:1). It is brighter now: 5.6:1 or more on all three.
- Fixed: screen readers read each map's name once, not twice (the picture and the heading under it both said it).
- Fixed: "on GameBanana" links and console commands no longer break across two lines.

## 0.1.0 (2026-12-06)

- New: the Crisp Jailbreak website at jailbreak.crisptech.dev. One page, opening like the game's own main menu: join the Discord (report a player, appeal a ban, suggest a map), Play now to open the game and join, a backup address, then the scoreboard, what makes the server different, the 18 maps, the rules and where to find us on Discord.
- Live numbers (players online, map, leaderboards, map results) come from the game server every 10 to 15 minutes. Missing, broken or older than 30 minutes, the page says "Status unavailable" and when the last update came in, and shows no old numbers.
- Map downloads: the biggest map, 41 MB, took 18 seconds in our test.
- Made by Crisp Tech, with links to github.com/crisptech and crisptech.dev at the bottom.
