import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fxPreview } from '../js/fx.js';
import { GROUP_ORDER, groupsOf, pictures, teamOnly } from '../js/shop.js';
import { readdirSync } from 'node:fs';
import { chatLine, colorize, earnText, hueHex, isDark, LEVEL_COLOR, letterColors, nameFlows, PLAIN_TAG, playtime, shiftFor, shopModel, shopTree, tagText, TEAM_COLOR, toDOM, toHTML } from '../js/shop.js';
import { asOf, bake } from '../tools/shop.mjs';

const root = new URL('../', import.meta.url);
const sample = JSON.parse(readFileSync(new URL('stats.sample.json', root), 'utf8'));
const html = readFileSync(new URL('index.html', root), 'utf8');

test('shopModel keeps the server order, drops bad rows and empty categories, cheapest first', () => {
  const m = shopModel(sample);
  const real = sample.shop.categories.filter((c) => c.key !== 'bad').map((c) => c.key);
  assert.deepEqual(m.categories.map((c) => c.key), real, 'server order; the made-up "Rows that must be dropped" category has no valid item');
  const valid = sample.shop.categories.filter((c) => c.key !== 'bad').reduce((n, c) => n + c.items.length, 0);
  assert.equal(m.items, valid, 'every valid item, none lost');
  for (const c of m.categories) for (let i = 1; i < c.items.length; i++) assert.ok(c.items[i - 1].price <= c.items[i].price, `${c.key} sorted`);
  assert.equal(m.rate, 100);
  assert.equal(shopModel({}), null);
  assert.equal(shopModel({ shop: { categories: [{ name: 'X', items: [{ name: 'no price' }] }] } }), null);
});

test('item fields are cleaned: "(moving)" becomes a chip, bad colours are dropped', () => {
  const tags = shopModel(sample).categories[0].items;
  const wanted = tags.find((i) => i.text === '[WANTED]');
  assert.equal(wanted.name, 'WANTED');
  assert.equal(wanted.moving, true);
  const test = tags.find((i) => i.name === '<b>Sample tag test</b>');
  assert.deepEqual(test.colors, ['00FF00'], 'NOTHEX is dropped');
});

test('playtime is an estimate at the server rate', () => {
  assert.equal(playtime(0), 'Free');
  assert.equal(playtime(60), 'about 36 min');
  assert.equal(playtime(450), 'about 4.5 h', 'bunny hop, as the server says: 4.5 h');
  assert.equal(playtime(6000), 'about 60 h');
  assert.equal(playtime(60000), 'about 600 h');
  assert.equal(playtime(450, 50), 'about 9 h');
});

test('earnText reads the server\'s earning rules', () => {
  assert.equal(earnText(shopModel(sample).earn), '1 for every minute you play, plus 3 for surviving a round as a prisoner, 5 if you are the warden and survive the round, 10 for winning a last request, 2 when your team wins and 20 for your first game of the day');
  assert.equal(earnText({}), '');
  assert.equal(earnText({ daily: 20 }), '20 for your first game of the day');
});

test('toHTML escapes server text: an item name or tag can never become markup', () => {
  const out = toHTML(shopTree(shopModel(sample)));
  assert.ok(out.includes('&lt;b&gt;Sample tag test&lt;/b&gt;'));
  assert.ok(!out.includes('<b>Sample tag test</b>'));
  assert.ok(!out.includes('<i>[X]'));
  assert.doesNotMatch(out, /<details[^>]*open/);
  assert.match(out, /Limited to 10</, 'limited = copies ever sold, not copies left');
  assert.doesNotMatch(out, />Only \d/);
  const strobeRow = out.split('<tr>').find((r) => r.includes('<b>Strobe</b>'));
  assert.doesNotMatch(strobeRow, /color:#/, 'a strobe is random each message, so the list shows it plain');
  const strobeColor = out.split('<tr>').find((r) => r.includes('<b>Strobe</b>') && r.includes('shop-tag'));
  assert.ok(strobeColor && strobeColor.includes('Your name'), 'the Strobe name colour still shows a stand-in name, plain');
});

test('dark letters get a light outline so they stay readable; bright ones do not', () => {
  assert.equal(isDark('000000'), true);
  assert.equal(isDark('7A0000'), true);
  assert.equal(isDark('6A0DAD'), true);
  for (const h of ['FF2D2D', 'FFFFFF', 'D8D8D8', '00B400', 'FF00FF', 'B4B4B4']) assert.equal(isDark(h), false, h);
  const out = toHTML(shopTree(shopModel(sample)));
  const mt = out.split('<tr>').find((r) => r.includes('Missing Textures</b>'));
  assert.match(mt, /color:#000000;text-shadow:/);
  assert.doesNotMatch(mt, /color:#FF00FF;text-shadow/);
});

test('letterColors spreads a gradient end to end', () => {
  const c = letterColors('abc', ['000000', 'FFFFFF']);
  assert.deepEqual(c.map(([, h]) => h), ['000000', '808080', 'FFFFFF']);
  assert.deepEqual(letterColors('ab', []), [['a', ''], ['b', '']]);
});

const model = shopModel(sample);
const tagsOf = model.categories[0].items;
const colorsOf = model.categories[1].items;
const item = (list, name) => list.find((i) => i.name === name);
const hexes = (pairs) => pairs.map(([, h]) => h);

test('chat line: "[*DEAD* ][Lv N] [TAG] Name :  message", in the plugin\'s colours', () => {
  const wanted = item(tagsOf, 'WANTED');
  const line = chatLine({ name: 'Bob', team: 'ct', level: 5, dead: true, tag: wanted, message: 'hi' });
  assert.equal(line.map((r) => r.text).join(''), '*DEAD* [Lv 5] [WANTED] Bob :  hi');
  assert.equal(line.find((r) => r.text === '[Lv 5] ').color, LEVEL_COLOR);
  assert.equal(line.find((r) => r.text === 'Bob').color, TEAM_COLOR.ct, 'no name colour: the team colour');
  assert.deepEqual(TEAM_COLOR, { t: 'FF4040', ct: '99CCFF', spec: 'CCCCCC' });
  const plain = chatLine({ name: 'Bob', tag: item(tagsOf, 'Got Flashed'), message: 'hi' });
  assert.equal(plain.find((r) => r.text === 'G').color, PLAIN_TAG, 'a tag without colours is D8D8D8');
  const text = chatLine({ name: '<img src=x>', message: '<b>x</b>' }).map((r) => r.text).join('');
  assert.equal(text, '[Lv 1] <img src=x> :  <b>x</b>', 'runs are plain text; app.js sets textContent');
});

test('alternate: per letter, spaces counted, as the plugin\'s Missing Textures example', () => {
  const mt = item(tagsOf, 'Missing Textures');
  assert.deepEqual(hexes(colorize('Missing Textures', mt, 0)).slice(0, 8), ['FF00FF', '000000', 'FF00FF', '000000', 'FF00FF', '000000', 'FF00FF', '']);
  assert.equal(colorize('Missing Textures', mt, 0)[8][1], 'FF00FF', 'the space at 7 still counts, so T at 8 is FF00FF');
  const lock = item(tagsOf, 'LOCKDOWN');
  assert.deepEqual(chatLine({ name: 'x', tag: lock, message: '', k: 0 }).slice(1, 3).map((r) => r.color), ['FFD700', 'FF2D2D']);
  assert.deepEqual(chatLine({ name: 'x', tag: lock, message: '', k: 1 }).slice(1, 3).map((r) => r.color), ['FF2D2D', 'FFD700'], 'a moving alternate tag swaps every message');
});

test('gradient: linear per letter, last letter exactly the last stop, still unless it flows', () => {
  const fw = item(colorsOf, 'Fresh Wound');
  const c = hexes(colorize('Prisoner', fw, 0));
  assert.equal(c[0], '7A0000');
  assert.equal(c.at(-1), 'FF2D2D');
  assert.deepEqual(hexes(colorize('AB C', { colors: ['000000', 'FFFFFF'], special: '' }, 0)), ['000000', '555555', '', 'FFFFFF']);
  assert.equal(shiftFor(fw, 'name', 3), 0, 'a still name colour never shifts');
  const gold = item(colorsOf, 'Vaporwave');
  assert.equal(shiftFor(gold, 'name', 3), 3, 'a flowing name shifts one step a message');
  assert.equal(shiftFor(gold, 'name', 49), 1, 'wraps at 48');
  assert.equal(shiftFor(item(tagsOf, 'WANTED'), 'tag', 0), 1, 'a moving tag: 2k+1');
  assert.equal(shiftFor(item(tagsOf, 'WANTED'), 'tag', 2), 5);
  assert.equal(shiftFor(item(tagsOf, 'ERROR'), 'tag', 4), 0, 'a tag without animation is static');
  const two = { colors: ['000000', 'FFFFFF'], special: 'flow' };
  assert.deepEqual(hexes(colorize('ABC', two, 8)), hexes(colorize('ABC', two, 0)).reverse(), 'shift 8 = t+1: ping-pong runs the gradient backwards');
  assert.deepEqual(hexes(colorize('ABC', two, 16)), hexes(colorize('ABC', two, 0)), 'shift 16 loops back');
});

test('rainbow: hue per letter, Flowing Rainbow turns 30 degrees a message, Rainbow Puke stays', () => {
  assert.deepEqual([hueHex(0), hueHex(30), hueHex(120), hueHex(240), hueHex(390)], ['FF0000', 'FF8000', '00FF00', '0000FF', 'FF8000']);
  const puke = item(colorsOf, 'Rainbow Puke');
  const flowing = { ...puke, name: 'Flowing rainbow (made up)', moving: true };
  assert.equal(nameFlows(flowing), true);
  assert.equal(nameFlows(puke), false);
  const first = (it, k) => chatLine({ name: 'Abcdef', color: it, message: '', k })[1].color;
  assert.deepEqual([first(flowing, 0), first(flowing, 1)], ['FF0000', 'FF8000']);
  assert.deepEqual([first(puke, 0), first(puke, 1)], ['FF0000', 'FF0000']);
  assert.deepEqual(hexes(colorize('ABCDEF', puke, 0)), [0, 60, 120, 180, 240, 300].map(hueHex));
});

test('strobe: the tag and the name share the message\'s two random hues', () => {
  const alarm = item(tagsOf, 'ALARM');
  const strobe = item(colorsOf, 'Strobe');
  const line = chatLine({ name: 'Bob', tag: alarm, color: strobe, message: '', strobe: [0, 240] });
  const tag = line.slice(1, 8).map((r) => r.color);
  const name = line.slice(9, 12).map((r) => r.color);
  assert.equal(tag[0], 'FF0000');
  assert.equal(tag.at(-1), '0000FF');
  assert.deepEqual([name[0], name.at(-1)], ['FF0000', '0000FF']);
});

test('tags with frames also get the moving shift; moving alternate tags swap every message', () => {
  const loading = item(tagsOf, 'Loading...');
  assert.deepEqual([0, 1, 2, 3].map((k) => tagText(loading, k)), ['[Loading.]', '[Loading..]', '[Loading...]', '[Loading.]']);
  assert.equal(shiftFor({ ...loading, moving: false }, 'tag', 1), 3, 'frames alone mean 2k+1');
  const vac = item(tagsOf, 'VAC');
  assert.equal(shiftFor(vac, 'tag', 1), 1, 'alternate with frames: k');
  const first = (k) => chatLine({ name: 'x', tag: vac, message: '', k }).slice(1, 3).map((r) => r.color);
  assert.deepEqual([first(0), first(1)], [['FF2D2D', 'FFFFFF'], ['FFFFFF', 'FF2D2D']]);
  const fk = item(tagsOf, 'Free Kill');
  assert.equal(shiftFor(fk, 'tag', 3), 3);
});

test('animated tags step through their frames, one per message', () => {
  const alarm = item(tagsOf, 'ALARM');
  assert.deepEqual([0, 1, 2, 3, 4].map((k) => tagText(alarm, k)), ['[ALARM]', '(ALARM)', '<ALARM>', '(ALARM)', '[ALARM]']);
  assert.equal(tagText(item(tagsOf, 'WANTED'), 3), '[WANTED]', 'no frames: the tag text');
  assert.equal(chatLine({ name: 'x', tag: alarm, message: '', k: 2 }).slice(1, 8).map((r) => r.text).join(''), '<ALARM>');
});

test('bake writes the list between the markers, the same twice, and says "not available" without a shop', () => {
  const once = bake(html, sample);
  assert.equal(bake(once, sample), once, 'idempotent');
  assert.match(once, /<p class="shop-asof">Prices as of \d{1,2} \w+ \d{4}\.<\/p>/);
  assert.ok(once.includes(`data-items="${shopModel(sample).items}"`));
  const none = bake(once, {});
  assert.match(none, /class="shop-off"/);
  assert.doesNotMatch(none, /class="shop-list"/);
  assert.equal(asOf('2026-12-13T04:33:39Z'), '13 December 2026');
  assert.throws(() => bake('<p>no markers</p>', sample));
});

test('effects get a drawing; models, bunny hop and unknown looks do not', () => {
  const m = shopModel(sample);
  const cat = (k) => m.categories.find((c) => c.key === k);
  for (const k of ['trail', 'tracer', 'paint', 'gun', 'death', 'unusual']) {
    for (const it of cat(k).items) assert.equal(fxPreview(it, k)?.[0], 'svg', `${k}: ${it.name}`);
  }
  const nades = cat('grenade').items;
  assert.deepEqual(nades.filter((it) => fxPreview(it, 'grenade')).map((it) => it.id).sort(), ['nade_hula', 'nade_inferno', 'nade_party', 'nade_plasma', 'nade_toxic', 'nade_void']);
  for (const k of ['knife', 'skin', 'hat', 'bhop']) for (const it of cat(k).items) assert.equal(fxPreview(it, k), null, `${k}: ${it.name} waits for a picture`);
  assert.equal(fxPreview({ id: 'paint_x', colors: [], special: '', look: { paint: 'mauve' } }, 'paint'), null, 'an unknown look draws nothing');
});

test('drawings follow the look keys: tracer styles, two helix colours, nova = three rings', () => {
  const html = (it, k) => toHTML(fxPreview(it, k));
  const t = (id, look = {}) => ({ id, colors: ['00E5FF', 'FF40F0'], special: '', look });
  assert.match(html(t('tracer_helix', { style: 'helix' }), 'tracer'), /stroke="#00E5FF"[\s\S]*stroke="#FF40F0"/);
  assert.equal((html({ ...t('x', { style: 'lightning' }), colors: ['9CC8FF'] }, 'tracer').match(/<polyline/g) || []).length, 2);
  assert.match(html({ ...t('x', { style: 'rail' }), colors: ['40A0FF'] }, 'tracer'), /<ellipse/);
  assert.match(html({ ...t('x'), colors: ['3080FF'] }, 'tracer'), /<circle[^>]*r="3"/, 'no style = the default bullet');
  const nova = html({ id: 'nade_plasma', colors: ['00E5FF'], special: '', look: { boom: 'nova' } }, 'grenade');
  assert.equal((nova.match(/<ellipse/g) || []).length, 3);
  assert.equal((html({ id: 'nade_void', colors: ['8A2BE2'], special: '', look: { boom: 'ring' } }, 'grenade').match(/<ellipse/g) || []).length, 1);
  assert.equal(fxPreview({ id: 'nade_melon', colors: [], special: '', look: {} }, 'grenade'), null, 'an object grenade (no boom) waits for its picture');
  assert.equal(fxPreview({ id: 'death_x', colors: [], special: '', look: {} }, 'death'), null, 'no look key, no guess');
});

test('shopModel keeps only short look words, never markup', () => {
  const m = shopModel({ shop: { categories: [{ key: 'tracer', name: 'Tracers', items: [
    { id: 'a', name: 'A', price: 1, colors: ['FF0000'], style: 'helix' },
    { id: 'b', name: 'B', price: 2, colors: ['FF0000'], style: '<script>x</script>' },
  ] }] } });
  assert.deepEqual(m.categories[0].items.map((i) => i.look), [{ style: 'helix' }, {}]);
});

test('toDOM makes a drawing in the SVG namespace and plain markup in HTML', () => {
  const made = [];
  const node = (name) => ({ name, kids: [], attrs: {}, style: { setProperty() {} }, setAttribute(k, v) { this.attrs[k] = v; }, append(k) { this.kids.push(k); } });
  const doc = {
    createElement: (t) => (made.push(['html', t]), node(t)),
    createElementNS: (ns, t) => (made.push([ns.endsWith('svg') ? 'svg' : ns, t]), node(t)),
    createTextNode: (s) => ({ text: s }),
  };
  toDOM(['span', {}, [['svg', { viewBox: '0 0 80 32' }, [['circle', { r: '1' }, []]]]]], doc);
  assert.deepEqual(made, [['html', 'span'], ['svg', 'svg'], ['svg', 'circle']]);
});

const creditsFile = JSON.parse(readFileSync(new URL('shop/items/credits.json', root), 'utf8'));

test('every model item has a picture, every picture has a credit, nothing extra', () => {
  const files = readdirSync(new URL('shop/items/', root)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort();
  assert.deepEqual(Object.keys(pictures(creditsFile)).sort(), files, 'one credit per picture');
  const m = shopModel(sample);
  const models = m.categories.filter((c) => ['knife', 'skin', 'hat', 'grenade'].includes(c.key))
    .flatMap((c) => c.items).filter((i) => i.look.model || ['knife', 'skin'].some((k) => i.id.startsWith(`${k}_`)));
  assert.deepEqual(models.map((i) => i.id).filter((id) => !files.includes(id)), [], 'no model item without a picture');
});

test('credits: https GameBanana or Workshop links only, no author no picture, markup stays text', () => {
  const p = pictures({
    good: { title: 'Bowie', author: 'A', url: 'https://gamebanana.com/mods/1' },
    js: { title: 'X', author: 'B', url: 'javascript:alert(1)' },
    other: { title: 'Y', author: 'C', url: 'https://example.com/x' },
    noauthor: { title: 'Z' },
    'bad id!': { author: 'D' },
    prop: { author: 'Valve' },
  });
  assert.deepEqual(Object.keys(p), ['good', 'js', 'other', 'prop']);
  assert.equal(p.js.url, '');
  assert.equal(p.other.url, '');
  const row = (id, pic, extra = {}) => toHTML(shopTree({ rate: 100, currency: 'Smokes', categories: [{ key: 'knife', name: 'Knives', items: [{ id, name: 'Item', price: 1, tier: '', limited: 0, description: '', text: '', colors: [], special: '', moving: false, frames: [], look: {}, ...extra }] }] }, pic));
  const good = row('good', p);
  assert.match(good, /<img class="shop-pic" data-src="shop\/items\/good\.webp" width="120" height="90" decoding="async" alt="">/, 'loads when its category opens');
  assert.match(good, /<noscript><img class="shop-pic" src="shop\/items\/good\.webp" width="120" height="90" loading="lazy" alt=""><\/noscript>/, 'without JavaScript');
  assert.doesNotMatch(good.replace(/<noscript>[\s\S]*?<\/noscript>/g, ''), /\ssrc=/, 'nothing loads with the page');
  assert.doesNotMatch(good, /<\/img>/, 'img is a void element');
  assert.match(good, /Model: <a href="https:\/\/gamebanana\.com\/mods\/1" rel="noopener">Bowie<\/a> by A\./);
  assert.doesNotMatch(row('js', p), /href/);
  assert.match(row('prop', p), /Model: Valve, from the game\./);
  assert.doesNotMatch(row('missing', p), /<img/, 'no credit, no picture');
  const evil = pictures({ x: { title: '<b>t</b>', author: '<i>a</i>', url: 'https://gamebanana.com/mods/1' } });
  assert.match(row('x', evil), /&lt;b&gt;t&lt;\/b&gt;<\/a> by &lt;i&gt;a&lt;\/i&gt;/);
});

test('the real credits name the studio for every game rip', () => {
  const rips = ['skin_deadpool', 'skin_thor', 'skin_joker', 'skin_catwoman', 'skin_harley', 'skin_titan_joker', 'skin_batman'];
  for (const id of rips) assert.ok(creditsFile[id].studio && creditsFile[id].also.includes(creditsFile[id].studio.split(' ')[0]), id);
});

test('a server credit in the description gives way to the credit line; its team limit becomes a chip', () => {
  assert.equal(teamOnly('Model by vad36 (gamebanana.com/mods/220255), T team'), 'T only');
  assert.equal(teamOnly('Model by Kodua (gamebanana.com/mods/323314), CT team'), 'CT only');
  assert.equal(teamOnly('Model by natko (gamebanana.com/mods/218777), any team'), '');
  const out = toHTML(shopTree(shopModel(sample), pictures(creditsFile)));
  assert.doesNotMatch(out, /shop-desc">[^<]*gamebanana\.com\/mods/, 'no credit said twice');
  assert.doesNotMatch(out, /shop-desc">[^<]*Steam Workshop \d/);
  assert.ok((out.match(/>T only</g) || []).length >= 1 && (out.match(/>CT only</g) || []).length >= 1);
  assert.match(out, /shop-desc">You see it too, from the inside|shop-desc">Got milk\?/, 'other descriptions stay');
});

test('skins fold into the server groups, in menu order; other categories stay one table', () => {
  const m = shopModel(sample);
  const skin = m.categories.find((c) => c.key === 'skin');
  const groups = groupsOf(skin.items);
  assert.deepEqual(groups.map((g) => g.name), GROUP_ORDER, 'Marvel, DC, Oddballs, Cartoons, Prison and cops');
  assert.equal(groups.reduce((a, g) => a + g.items.length, 0), skin.items.length, 'every skin lands in exactly one group');
  for (const g of groups) assert.deepEqual(g.items.map((i) => i.price), [...g.items.map((i) => i.price)].sort((a, b) => a - b), `${g.name} stays cheapest first`);
  const out = toHTML(shopTree(m));
  const skinHtml = out.slice(out.indexOf('data-cat="skin"'), out.indexOf('data-cat="', out.indexOf('data-cat="skin"') + 10));
  assert.equal((skinHtml.match(/class="shop-sub"/g) || []).length, 5, 'five folded groups inside Skins');
  assert.equal((skinHtml.match(/<table>/g) || []).length, 5, 'one table per group, none for the whole category');
  assert.doesNotMatch(skinHtml, /shop-sub"[^>]*open/, 'groups start closed');
  const knife = out.slice(out.indexOf('data-cat="knife"'), out.indexOf('data-cat="', out.indexOf('data-cat="knife"') + 10));
  assert.doesNotMatch(knife, /shop-sub/, 'no groups sent: one table');
  assert.equal(groupsOf([{ group: 'A' }, { group: '' }]), null, 'an item without a group keeps the category whole');
  assert.equal(groupsOf([{ group: 'A' }, { group: 'A' }]), null, 'one group is no split');
  assert.deepEqual(groupsOf([{ group: 'Zed' }, { group: 'DC' }]).map((g) => g.name), ['DC', 'Zed'], 'an unknown group comes after the known ones');
});

test('the shop text points to the commands list instead of repeating it', () => {
  const shopText = html.slice(html.indexOf('id="shop"'), html.indexOf('SHOP START'));
  assert.doesNotMatch(shopText, /!level|!top|!coinflip/);
  assert.match(shopText, /href="#commands"/);
  assert.match(html, /id="commands"/);
  assert.match(html, /<kbd>!coinflip <var>amount<\/var> <var>player<\/var><\/kbd>/);
});
