# Changelog

## 0.3.2 (2026-12-11)

- Changed: the server has moved to its own machine. The new address is 40.160.250.242:27015, and Play now, the address and the console line all use it. The old address no longer works.
- Removed: the backup address. There is only one address now.
- Changed: custom maps download faster. The biggest, 41 MB, took 5 seconds in our test (it was 18).
- Changed: the footer says "Made and run by Crisp Tech" (the server no longer runs through playit.gg).

## 0.3.1 (2026-12-06)

- Changed: on tablets and computers, the kill feed is back at the top right, level with the Crisp Jailbreak logo, and the server status, player count and map sit under it, level with Join the Discord (since 0.3.0 the status sat above the kill feed).

## 0.3.0 (2026-12-06)

- New: the kill feed moves. A kill comes in every few seconds and fades out like in the game, and now and then one is a joke ("AFK in armory", "the soccer ball" killing the Warden). It stops when you scroll away or switch tabs, and stays still if your system asks for less motion.
- New: Last guard now says what the server does: an adrenaline rush of 20% more speed for 12 seconds, 8% for the rest of the round, 25 more health (up to 125) and a heartbeat only the guard hears.
- Ready for later: if the game server ever sends who is on or more about itself, the player count opens a panel with the players (team, kills, deaths, time on) and server details, and the kill feed shows real kills. Until then the count is just a number.
- Changed: the current map shows as its file name ("Map: ba_iplay_jail"), the way players know it, without the .bsp ending.
- Changed: on tablets and computers, the server status, player count and current map sit at the top right of the first screen (they were at the bottom right), with the kill feed under them.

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
