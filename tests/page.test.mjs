import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fill, webpSize } from '../tools/shots.mjs';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const html = read('index.html');
const text = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');

const MAPS = [
  'ba_iplay_jail', 'ba_jail_electric_razor_v6_2012', 'ba_jail_electric_vip_v2', 'ba_jail_lockdown_final',
  'ba_jail_lunar_mkiif', 'ba_jail_mars', 'ba_jail_sand_v3', 'jb_avalanche', 'jb_carceris_final_fixed',
  'jb_italia_final', 'jb_lego_jail_v4', 'jb_minecraft_z_v5e', 'jb_new_summer_v2', 'jb_parabellum_xg_v1-1',
  'jb_skyscraper_jail_v2', 'jb_space_jail_v1_fix2', 'jb_spy_vs_spy_beta7', 'jb_vipinthemix_v1_2',
];

test('every map has a card, a readable name and a screenshot slot', () => {
  for (const m of MAPS) {
    assert.match(html, new RegExp(`data-map="${m}" data-name="[^"]+"`), m);
    assert.ok(html.includes(`data-shot="maps/${m}.webp"`), m);
    assert.ok(!html.includes(`<img src="shots/maps/${m}.webp" alt="`) || html.includes(`<img src="shots/maps/${m}.webp" alt=""`), `${m}: the heading names the map, so the picture is not read out too`);
  }
  assert.equal((html.match(/data-map="/g) ?? []).length, 18);
});

test('the page order: joining, Discord, live, shop, features, maps, rules, community', () => {
  const at = (s) => html.indexOf(s);
  const order = ['Play now', 'Join the Discord', 'id="status"', 'id="shop"', 'id="different"', 'id="maps"', 'id="rules"', 'id="community"'];
  order.forEach((s) => assert.ok(at(s) > 0, s));
  for (let i = 1; i < order.length; i++) assert.ok(at(order[i - 1]) < at(order[i]), `${order[i - 1]} before ${order[i]}`);
});

test('joining: one Discord invite, a real game address in every place', () => {
  const invites = new Set(html.match(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g));
  assert.deepEqual([...invites], ['https://discord.gg/VcGqJb6eEx']);
  const addr = '40.160.250.242:27015';
  const join = (a) => `href="steam://run/240//+connect%20${a}"`;
  assert.doesNotMatch(html, /steam:\/\/connect/, 'keep run links until a connect link is tried from a real client');
  assert.ok(html.includes(join(addr)), 'Play now');
  assert.match(text, /Open Counter-Strike: Source first, then click Play now\./, 'says to open the game first');
  assert.ok(html.includes(`<code id="connect-cmd">connect ${addr}</code>`), 'the box holds the whole console command');
  assert.match(html, /<button class="copy" type="button" data-copy="connect-cmd" hidden>/, 'Copy copies the command, not just the address');
  assert.equal(html.match(/40\.160\.250\.242:27015/g).length, 2, 'one address, two copies: Play now and the console command');
  assert.doesNotMatch(html, /203\.0\.113\.|\[(MAIN|BACKUP) ADDRESS\]/, 'no placeholder addresses');
  assert.doesNotMatch(html, /ply\.gg|147\.185\.221\.218|addr-backup/, 'the old playit addresses are gone');
  assert.doesNotMatch(html, /\b(192\.168|10\.\d+\.\d+|172\.(1[6-9]|2\d|3[01]))\.\d+/, 'no home LAN address');
  assert.doesNotMatch(html, /mcgraw-unrigged|:42600/, 'the map-download tunnel never appears on the page');
});

test('last guard says what the game does, in the numbers the server measured', () => {
  assert.match(text, /adrenaline rush: 20% faster for 12 seconds, 8% faster for the rest of the round, 25 more health \(up to 125\)/);
  assert.doesNotMatch(text, /small boost/);
});

test('rules: six sections in one swappable block', () => {
  const block = html.match(/<!-- RULES START[\s\S]*?<!-- RULES END -->/)?.[0] ?? '';
  for (const h of ['General', 'Guards', 'Warden', 'Prisoners', 'Last requests', 'Admins']) assert.ok(block.includes(`<h3>${h}</h3>`), h);
});

test('works without JavaScript: the live parts say "Status unavailable" until data arrives', () => {
  assert.match(html, /about 63 MB, 629 files\) download once: about 2\.5 minutes/, 'first join: measured one-time download (154.7 s, 629 files, 63.3 MB, 2026-12-14)');
  assert.match(html, /the biggest, 41 MB, took 3 seconds/, 'biggest map: jb_italia_final, 2.6 and 2.7 s (2026-12-14)');
  assert.doesNotMatch(html, /up to 10 maps|replaces your head/, 'old map vote count; the hat head swap is switched off');
  assert.match(html, /<div class="tryon" hidden>/, 'Try it on needs JavaScript, so it starts hidden');
  assert.doesNotMatch(html, /class="tryon-chat"[^>]*aria-live/, 'the preview box is not read out on every key typed');
  assert.match(html, /<p class="sr-only" id="try-said" aria-live="polite"><\/p>/, 'one short announcement instead');
  assert.equal((html.match(/data-when="unavailable"/g) ?? []).length, 2);
  for (const m of html.matchAll(/<div data-when="live"([^>]*)>/g)) assert.match(m[1], /hidden/);
  for (const m of html.matchAll(/<button[^>]*data-copy[^>]*>/g)) assert.match(m[0], /hidden/, 'copy buttons appear only with JS');
});

test('nothing loads from another site, and no personal or old names', () => {
  const loads = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  const offsite = loads.filter((u) => /^(https?:)?\/\//.test(u));
  const allowed = /^https:\/\/(discord\.gg\/|crisptech\.dev$|github\.com\/crisptech$|gamebanana\.com\/mods\/\d+$|steamcommunity\.com\/sharedfiles\/filedetails\/\?id=\d+$)/; // credit links, not loads
  assert.deepEqual(offsite.filter((u) => !allowed.test(u)), []);
  assert.doesNotMatch(read('style.css'), /url\((?!'assets\/|"data:|data:)/, 'CSS loads only our own files');
  assert.doesNotMatch(html + read('style.css') + read('js/app.js'), /Pure Tech|puretech/i);
  assert.doesNotMatch(text, /—/, 'no em-dash in the copy');
});

test('the footer says who made and runs it, once, with both Crisp Tech links', () => {
  const foot = html.match(/<footer class="foot">[\s\S]*?<\/footer>/)?.[0] ?? '';
  assert.match(foot, /Made and run by Crisp Tech<\/span>/);
  assert.doesNotMatch(foot, /playit/);
  assert.equal((foot.match(/Crisp Tech/g) ?? []).length, 1, 'said once');
  for (const u of ['https://github.com/crisptech', 'https://crisptech.dev']) assert.ok(foot.includes(`href="${u}"`), u);
});

test('player text is never inserted as HTML', () => {
  const app = read('js/app.js');
  assert.doesNotMatch(app, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});

test('first load stays under 1.5 MB without screenshots', () => {
  const files = ['index.html', 'style.css', 'js/app.js', 'js/stats.js', 'assets/mark.svg', ...readdirSync(new URL('assets/fonts/', root)).filter((f) => f.endsWith('.woff2')).map((f) => `assets/fonts/${f}`)];
  const bytes = files.reduce((n, f) => n + statSync(new URL(f, root)).size, 0);
  assert.ok(bytes < 1.5e6, `${bytes} bytes`);
});

test('shots.mjs fills a slot once its file exists and leaves the others', () => {
  const page = '<figure class="shot" data-shot="maps/a.webp"><span class="shot-empty" aria-hidden="true">A</span></figure><figure class="shot" data-shot="maps/b.webp"><span class="shot-empty" aria-hidden="true">B</span></figure>';
  const once = fill(page, (f) => f === 'maps/a.webp', () => ({ w: 1280, h: 720 }));
  assert.match(once.html, /<img src="shots\/maps\/a\.webp" alt="" width="1280" height="720" loading="lazy" decoding="async">/);
  assert.deepEqual(once.missing, ['maps/b.webp']);
  assert.equal(fill(once.html, (f) => f === 'maps/a.webp', () => ({ w: 1280, h: 720 })).html, once.html, 'running twice changes nothing');
});

test('webpSize reads the three WebP header kinds', () => {
  const vp8x = Buffer.alloc(30); vp8x.write('RIFF', 0); vp8x.write('WEBP', 8); vp8x.write('VP8X', 12); vp8x.writeUIntLE(1279, 24, 3); vp8x.writeUIntLE(719, 27, 3);
  assert.deepEqual(webpSize(vp8x), { w: 1280, h: 720 });
  assert.equal(webpSize(Buffer.from('not a webp at all, no')), null);
});

test('every map picture names its authors and links to the map on GameBanana', () => {
  const credits = JSON.parse(read('shots/credits.json'));
  for (const m of MAPS) {
    const start = html.indexOf(`<li data-map="${m}"`);
    const card = html.slice(start, html.indexOf('</li>', start));
    if (!card.includes('<img ')) continue;
    const c = credits[m];
    assert.ok(c, `${m} has a credit entry`);
    assert.ok(card.includes(`href="${c.gamebanana}"`), `${m} links to ${c.gamebanana}`);
    for (const a of c.authors) assert.ok(card.includes(a.replace(/&/g, '&amp;').replace(/</g, '&lt;')), `${m} names ${a}`);
  }
  const foot = html.match(/<footer class="foot">[\s\S]*?<\/footer>/)?.[0] ?? '';
  for (const k of ['bg-1', 'bg-2', 'bg-3']) if (html.includes(`shots/${k}.webp`)) assert.ok(foot.includes(`href="${credits[k].gamebanana}"`), `${k} credited in the footer`);
});

test('credit() escapes names and changes nothing on a second run', async () => {
  const { credit } = await import('../tools/shots.mjs');
  const page = '<li data-map="jb_x" data-name="X"><figure class="shot" data-shot="maps/jb_x.webp"><img src="shots/maps/jb_x.webp" alt="X"></figure><h3>X</h3><p class="file">jb_x</p><div class="wins" hidden></div></li>\n<footer class="foot"><div class="wrap"><p class="small credits-bg" hidden></p></div></footer>';
  const credits = { jb_x: { authors: ['<b>A</b>', 'B&C', "$&$'$nake"], gamebanana: 'https://gamebanana.com/mods/1' }, 'bg-1': { authors: ['D'], gamebanana: 'https://gamebanana.com/mods/2', map: 'jb_x' } };
  const once = credit(page, credits, ['bg-1']);
  assert.match(once, /<p class="credit">Map and screenshot by &lt;b&gt;A&lt;\/b&gt;, B&amp;C, \$&amp;\$'\$nake, <a href="https:\/\/gamebanana\.com\/mods\/1" aria-label="X on GameBanana">on GameBanana<\/a><\/p>/);
  assert.match(once, /Background pictures from GameBanana: <a href="https:\/\/gamebanana\.com\/mods\/2">X<\/a> by D\./);
  assert.equal(credit(once, credits, ['bg-1']), once);
});

test('wide screens: the kill feed shares the top row with the logo, the player count sits under it', () => {
  const wide = read('style.css').split('@media (min-width: 700px)')[1];
  assert.match(wide, /grid-template-areas: 'logo feed' 'menu hud';/);
  assert.match(wide, /\.menu-side \{ display: contents; \}/, 'the logo and menu are grid items of their own, so the feed lines up with the logo');
  assert.match(wide, /\.feed \{ grid-area: feed; align-self: start; \}/);
});

test('the shop: a baked list or the "not available" line between the markers, and a link to it in both menus', () => {
  const block = html.match(/<!-- SHOP START[\s\S]*?<!-- SHOP END -->/)?.[0] ?? '';
  assert.ok(block, 'markers present');
  assert.ok(block.includes('class="shop-list"') || block.includes('class="shop-off"'));
  for (const d of block.matchAll(/<details[^>]*>/g)) assert.doesNotMatch(d[0], /\sopen/, 'categories start collapsed, so the shop does not push the rest of the page down');
  assert.equal((html.match(/href="#shop"/g) ?? []).length, 2, 'top bar and first-screen links');
  assert.match(text, /!shop/);
});
