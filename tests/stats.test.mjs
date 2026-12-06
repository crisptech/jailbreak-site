import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ago, board, BOARDS, formatNumber, freshness, lastSeen, mapName, prettyMap, source, steamProfile, wins } from '../js/stats.js';

const NOW = Date.parse('2026-12-06T18:00:00Z');
const good = (updated = '2026-12-06T17:50:00Z') => ({
  updated,
  server: { online: true, map: 'jb_vipinthemix_v1_2', players: 14, max_players: 32 },
});

test('sample numbers load only on this computer or with ?sample=1', () => {
  const live = 'https://crisptech.dev/jailbreak-data/stats.json';
  assert.deepEqual(source({ hostname: 'jailbreak.crisptech.dev', search: '' }), { url: live, sample: false });
  assert.deepEqual(source({ hostname: 'jailbreak.crisptech.dev', search: '?sample=0' }), { url: live, sample: false });
  assert.deepEqual(source({ hostname: 'jailbreak.crisptech.dev', search: '?sample=1' }), { url: 'stats.sample.json', sample: true });
  assert.equal(source({ hostname: 'localhost', search: '' }).sample, true);
  assert.equal(source({ hostname: '127.0.0.1', search: '' }).sample, true);
  assert.equal(source({ hostname: 'localhost.evil.example', search: '' }).sample, false);
});

test('numbers older than 30 minutes, missing or malformed are not shown', () => {
  assert.equal(freshness(good(), NOW).ok, true);
  assert.equal(freshness(good('2026-12-06T17:30:00Z'), NOW).ok, true, 'exactly 30 minutes is still fresh');
  assert.equal(freshness(good('2026-12-06T17:29:00Z'), NOW).reason, 'stale');
  assert.equal(freshness(good('2026-12-06T18:10:00Z'), NOW).reason, 'from the future');
  assert.equal(freshness(undefined, NOW).reason, 'missing');
  assert.equal(freshness({ updated: 'yesterday' }, NOW).reason, 'no time');
  assert.equal(freshness({ ...good(), server: { online: 'yes', map: 'x', players: 1, max_players: 2 } }, NOW).ok, false);
  assert.equal(freshness({ ...good(), server: { online: true, map: 'x', players: -1, max_players: 2 } }, NOW).ok, false);
});

test('names link to Steam only for a real SteamID64', () => {
  assert.equal(steamProfile('76561198000000001'), 'https://steamcommunity.com/profiles/76561198000000001');
  assert.equal(steamProfile('7656'), null);
  assert.equal(steamProfile('javascript:alert(1)'), null);
  assert.equal(steamProfile(undefined), null);
});

test('a leaderboard keeps 10 good rows and drops bad ones', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ name: `p${i}`, steamid64: '76561198000000001', value: 12 - i, label: 'x' }));
  rows.splice(1, 0, { name: 5, value: 1 }, { name: 'no value' });
  const out = board({ leaderboards: { warden: rows } }, 'warden');
  assert.equal(out.length, 10);
  assert.deepEqual(out.map((r) => r.name).slice(0, 3), ['p0', 'p1', 'p2']);
  assert.deepEqual(board({}, 'warden'), []);
  assert.equal(BOARDS.length, 5);
});

test('numbers and map names read well', () => {
  assert.equal(formatNumber(5100), '5,100');
  assert.equal(formatNumber(112.5), '112.5');
  assert.equal(formatNumber(112.55), '112.6');
  assert.equal(prettyMap('jb_skyscraper_jail_v2'), 'Skyscraper Jail');
  assert.equal(prettyMap('ba_jail_electric_razor_v6_2012'), 'Electric Razor');
  assert.equal(prettyMap('jb_carceris_final_fixed'), 'Carceris');
  assert.equal(prettyMap('jb_space_jail_v1_fix2'), 'Space Jail');
  assert.equal(prettyMap('jb_spy_vs_spy_beta7'), 'Spy VS Spy');
  assert.equal(mapName('jb_spy_vs_spy_beta7', { jb_spy_vs_spy_beta7: 'Spy vs Spy' }), 'Spy vs Spy');
});

test('win bars only for maps with rounds played', () => {
  assert.deepEqual(wins({ guard_wins: 64, prisoner_wins: 56 }), { guards: 64, prisoners: 56, guardShare: 64 / 120 });
  assert.equal(wins({ guard_wins: 0, prisoner_wins: 0 }), null);
  assert.equal(wins({ guard_wins: 'a', prisoner_wins: 1 }), null);
});

test('updated time in words', () => {
  assert.equal(ago(0.4), 'just now');
  assert.equal(ago(1.2), '1 minute ago');
  assert.equal(ago(12), '12 minutes ago');
});

test('the sample file has the agreed shape', () => {
  const sample = JSON.parse(readFileSync(new URL('../stats.sample.json', import.meta.url), 'utf8'));
  assert.equal(freshness({ ...sample, updated: new Date(NOW).toISOString() }, NOW).ok, true);
  for (const { key } of BOARDS) assert.ok(board(sample, key).length > 0, key);
  assert.ok(sample.maps.filter((m) => m.rounds > 0).every((m) => wins(m)));
  assert.ok(sample.maps.some((m) => m.rounds === 0 && wins(m) === null), 'one map with no rounds, to show it gets no bar');
  for (const k of ['players_seen', 'rounds', 'hours_played']) assert.ok(Number.isFinite(sample.totals[k]), k);
});

test('stale numbers stay hidden, but say when the last update came in', () => {
  assert.equal(lastSeen(good('2026-12-06T17:00:00Z'), NOW), 'Last update 1 hour ago.');
  assert.equal(lastSeen(good('2026-12-06T15:00:00Z'), NOW), 'Last update 3 hours ago.');
  assert.equal(lastSeen(good('2026-12-06T17:25:00Z'), NOW), 'Last update 35 minutes ago.');
  assert.equal(lastSeen(good('2026-12-04T18:00:00Z'), NOW), 'Last update 2 days ago.');
  assert.equal(lastSeen(undefined, NOW), '', 'no file: nothing to say');
  assert.equal(lastSeen({ updated: 'x' }, NOW), '', 'no time: nothing to say');
  assert.equal(lastSeen(good('2026-12-06T18:30:00Z'), NOW), '', 'from the future: nothing to say');
});
