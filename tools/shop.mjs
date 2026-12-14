// Bakes the shop price list into index.html, between SHOP START and SHOP END, so it shows without JavaScript
// (the game's in-game browser). js/app.js replaces it with the live list when stats.json has one.
//   node tools/shop.mjs                 reads the live stats.json (STATS_URL)
//   node tools/shop.mjs path/to/x.json  reads a file instead
// Running it twice with the same data changes nothing.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { earnText, pictures, shopModel, shopTree, toHTML } from '../js/shop.js';
import { STATS_URL } from '../js/stats.js';

const OFF = '<p class="shop-off">The price list comes from the server and is not available right now. Type <kbd>!shop</kbd> in game to see it.</p>';

/** "2026-12-13T04:33:39Z" -> "13 December 2026". */
export function asOf(iso) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
}

/** The page with the list (or the "not available" line) between the markers, the rate and the earning line filled in.
    credits = shop/items/credits.json: the items it names get their picture and credit line. */
export function bake(html, stats, credits = {}) {
  const start = html.indexOf('<!-- SHOP START');
  const end = html.indexOf('<!-- SHOP END -->');
  if (start < 0 || end < start) throw new Error('index.html has no SHOP START / SHOP END markers');
  const open = html.indexOf('-->', start) + 3;
  const model = shopModel(stats);
  let body = OFF;
  if (model) {
    const day = asOf(stats.updated);
    body = [
      `<div class="shop-list" data-items="${model.items}">`,
      day ? `<p class="shop-asof">Prices as of ${day}.</p>` : '',
      toHTML(shopTree(model, pictures(credits))),
      '</div>',
    ].filter(Boolean).join('\n');
  }
  let out = `${html.slice(0, open)}\n${body}\n    ${html.slice(end)}`;
  if (model) {
    out = out.replace(/(data-field="shop-rate">)[^<]*(<)/, `$1${model.rate.toLocaleString('en-US')}$2`);
    const earn = earnText(model.earn);
    if (Number.isFinite(model.earn.round_min_players)) out = out.replace(/(data-field="shop-min">)[^<]*(<)/, `$1${model.earn.round_min_players}$2`);
    if (earn) out = out.replace(/(data-field="shop-earn">)[^<]*(<)/, `$1${earn.replace(/\$/g, '$$$$')}$2`);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv[2];
  const stats = arg ? JSON.parse(readFileSync(arg, 'utf8')) : await (await fetch(STATS_URL, { cache: 'no-store' })).json();
  const page = new URL('../index.html', import.meta.url);
  const before = readFileSync(page, 'utf8');
  const creditsFile = new URL('../shop/items/credits.json', import.meta.url);
  const credits = existsSync(creditsFile) ? JSON.parse(readFileSync(creditsFile, 'utf8')) : {};
  const after = bake(before, stats, credits);
  writeFileSync(page, after);
  const model = shopModel(stats);
  console.log(model ? `Shop: ${model.items} items in ${model.categories.length} categories, ${Object.keys(pictures(credits)).length} pictures, prices as of ${asOf(stats.updated)}.` : 'No shop in that file: the page says the list is not available.');
  console.log(after === before ? 'index.html unchanged.' : 'index.html updated.');
}
