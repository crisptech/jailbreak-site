import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOKE_EVERY, JOKES, makeFeed, weaponIcon, WEAPONS } from '../js/feed.js';
import { duration, hasPanelData, mapFile, onlinePlayers, realKills, serverDetails } from '../js/stats.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
// A seeded random so every run sees the same feed.
const seeded = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

test('the feed: jokes now and then, never two in a row, all of them before any repeats', () => {
  const jokes = new Set(JOKES.map((j) => `${j[0]}|${j[3]}`));
  const next = makeFeed(seeded(7));
  const lines = Array.from({ length: 2000 }, next);
  const isJoke = lines.map((l) => jokes.has(`${l.killer}|${l.victim}`));
  const share = isJoke.filter(Boolean).length / lines.length;
  assert.ok(share > 0.12 && share < 0.3, `jokes are ${(share * 100).toFixed(1)}% of lines (about 1 in ${JOKE_EVERY + 1})`);
  isJoke.forEach((j, i) => assert.ok(!(j && isJoke[i - 1]), `two jokes in a row at ${i}`));
  const firstRound = lines.filter((_, i) => isJoke[i]).slice(0, JOKES.length).map((l) => `${l.killer}|${l.victim}`);
  assert.equal(new Set(firstRound).size, JOKES.length, 'every joke once before a repeat');
  for (const l of lines) {
    assert.ok(WEAPONS.includes(l.weapon), l.weapon);
    assert.ok(['ct', 't', ''].includes(l.kt) && ['ct', 't'].includes(l.vt));
    if (l.kt && !jokes.has(`${l.killer}|${l.victim}`)) assert.notEqual(l.kt, l.vt, 'plain kills are guard on prisoner or the other way');
  }
});

test('joke lines fit the feed and read as plain text', () => {
  for (const [k, kt, w, v, vt] of JOKES) {
    assert.ok(k.length <= 24 && v.length <= 24, `${k} / ${v}`);
    assert.ok(WEAPONS.includes(w) && ['ct', 't', ''].includes(kt) && ['ct', 't'].includes(vt), `${k} / ${v}`);
    assert.doesNotMatch(k + v, /[—<>]/);
  }
});

test('every weapon the feed can show has an icon on the page', () => {
  for (const w of [...WEAPONS, 'hs']) assert.ok(html.includes(`<symbol id="w-${w}"`), w);
  assert.equal(weaponIcon('weapon_deagle'), 'pistol');
  assert.equal(weaponIcon('knife'), 'knife');
  assert.equal(weaponIcon('hegrenade'), 'nade');
  assert.equal(weaponIcon('worldspawn'), 'world');
  assert.equal(weaponIcon(''), 'world');
  assert.equal(weaponIcon('m4a1'), 'rifle');
  assert.equal(weaponIcon('awp'), 'rifle');
});

test('real kills: only the last 15 minutes, oldest first, bad rows dropped', () => {
  const now = Date.parse('2026-12-06T18:00:00Z');
  const at = (min) => new Date(now - min * 60000).toISOString();
  const kills = realKills({ feed: [
    { at: at(2), killer: 'A', killer_team: 'ct', victim: 'B', victim_team: 't', weapon: 'deagle', headshot: true },
    { at: at(20), killer: 'old', victim: 'old' },
    { at: at(-10), killer: 'future', victim: 'future' },
    { at: at(5), killer: '', victim: 'fell', victim_team: 't', weapon: 'worldspawn' },
    { at: at(1), killer: 'C', victim: '' },
    { at: 'soon', victim: 'X' },
    null,
    { at: at(3), killer: { html: 1 }, killer_team: 'blue', victim: '<b>D</b>', victim_team: 'ct' },
  ] }, now);
  assert.deepEqual(kills.map((k) => k.victim), ['fell', '<b>D</b>', 'B']);
  assert.deepEqual(kills[1], { killer: '', kt: '', weapon: '', victim: '<b>D</b>', vt: 'ct', hs: false, at: now - 180000 });
  assert.equal(kills[2].hs, true);
  assert.deepEqual(realKills({}, now), []);
  const many = { feed: Array.from({ length: 30 }, (_, i) => ({ at: at(i / 3), victim: `v${i}` })) };
  assert.equal(realKills(many, now).length, 12);
  assert.equal(realKills(many, now).at(-1).victim, 'v0', 'newest last');
});

test('who is on: null when not sent, guards first, best score first, names kept as text', () => {
  assert.equal(onlinePlayers({}), null);
  assert.deepEqual(onlinePlayers({ players_online: [] }), []);
  const list = onlinePlayers({ players_online: [
    { name: 'spec', team: 'spec' },
    { name: 'p1', team: 't', score: 3, steamid64: '76561198000000001' },
    { name: 'g1', team: 'ct', score: 1, warden: true, alive: false, time_s: 120 },
    { name: 'p2', team: 't', score: 9, steamid64: 'nope' },
    { name: '   ', team: 'ct' },
    { name: '<b>x</b>', team: 'purple', score: 'lots' },
    7,
  ] });
  assert.deepEqual(list.map((p) => p.name), ['g1', 'p2', 'p1', 'spec', '<b>x</b>']);
  assert.equal(list[0].warden, true);
  assert.equal(list[0].alive, false);
  assert.equal(list[0].time, 120);
  assert.equal(list[2].profile, 'https://steamcommunity.com/profiles/76561198000000001');
  assert.equal(list[1].profile, null);
  assert.equal(list[4].team, 'spec');
  assert.equal(list[4].score, null);
});

test('server details: only what the server sent', () => {
  const now = Date.parse('2026-12-06T18:00:00Z');
  const full = serverDetails({ server: { online: true, map: 'jb_avalanche', map_started: '2026-12-06T17:35:00Z', round: 7, next_map: 'jb_italia_final', bots: 0, started: '2026-12-05T16:00:00Z', tickrate: 66 } }, { jb_avalanche: 'Avalanche', jb_italia_final: 'Italia' }, now);
  assert.deepEqual(full, [
    ['Map', 'jb_avalanche, on for 25 min'],
    ['Round', '7 on this map'],
    ['Next map', 'jb_italia_final'],
    ['Server up for', '1 day 2 h'],
    ['Tick rate', '66'],
  ]);
  assert.deepEqual(serverDetails({ server: { online: true, map: 'jb_avalanche' } }, {}, now), [['Map', 'jb_avalanche']]);
  assert.deepEqual(serverDetails({ server: { online: true, map: 'maps/jb_avalanche.bsp' } }, {}, now), [['Map', 'jb_avalanche']]);
  assert.deepEqual(serverDetails({ server: { online: false, map: '', next_map: 'x', started: '2026-12-05T16:00:00Z' } }, {}, now), []);
});

test('maps show as their file name, without a folder or the .bsp ending', () => {
  assert.equal(mapFile('ba_iplay_jail'), 'ba_iplay_jail');
  assert.equal(mapFile('jb_italia_final.bsp'), 'jb_italia_final');
  assert.equal(mapFile('maps/jb_parabellum_xg_v1-1.BSP'), 'jb_parabellum_xg_v1-1');
  assert.equal(mapFile('maps\\jb_avalanche.bsp.bz2'), 'jb_avalanche');
  assert.equal(mapFile(undefined), '');
});

test('durations in words', () => {
  assert.equal(duration(30), 'under a minute');
  assert.equal(duration(600), '10 min');
  assert.equal(duration(3600), '1 h');
  assert.equal(duration(7500), '2 h 5 min');
  assert.equal(duration(86400), '1 day');
  assert.equal(duration(200000), '2 days 7 h');
  assert.equal(duration('x'), 'under a minute');
});

test('the player count opens only when there is something to show', () => {
  const today = { server: { online: true, map: 'ba_iplay_jail', players: 0, max_players: 32 } };
  assert.equal(hasPanelData(today), false, 'what the server sends today: just a number, no button');
  assert.equal(hasPanelData({ ...today, players_online: [] }), true);
  assert.equal(hasPanelData({ server: { ...today.server, tickrate: 66 } }), true);
  assert.equal(hasPanelData({ server: { ...today.server, round: null } }), false);
  assert.equal(hasPanelData(undefined), false);
});

test('the player count is a button that opens the panel, closed at first', () => {
  assert.match(html, /<button class="hud-count" type="button" aria-expanded="false" aria-controls="server-panel">/);
  assert.match(html, /<div class="server-panel" id="server-panel" hidden>/);
});
