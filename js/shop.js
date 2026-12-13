// The shop list: every item the server sells, its price in Smokes and about how long it takes to earn.
// stats.json carries a "shop" block written by the game server, so prices follow the server's own config.
// One description of the markup (small [tag, attrs, children] trees) feeds two outputs: DOM nodes in the browser
// (js/app.js) and an HTML string for tools/shop.mjs, which bakes the list into index.html so it shows without JavaScript
// (the game's in-game browser). Item text comes from the server config: always inserted as text, never as HTML.

/** Smokes an active player earns in an hour when the server does not say. */
export const DEFAULT_RATE = 100;

const HEX = /^[0-9a-f]{6}$/i;
const SPECIAL = { rainbow: 'Rainbow', strobe: 'Strobe', alternate: 'Alternates', flow: 'Flows' };
const RAINBOW = ['FF4D4D', 'FF9F1A', 'FFE14D', '5CD65C', '4DA6FF', 'B366FF'];
/** How Smokes are earned, when the server sends it (shop.earn): key, then the words around the number. */
export const EARN = [
  ['per_minute', 'for every minute you play'],
  ['survive', 'for surviving a round as a prisoner'],
  ['warden', 'if you are the warden and survive the round'],
  ['lr', 'for winning a last request'],
  ['team_win', 'when your team wins'],
  ['daily', 'for your first game of the day'],
];

/** "1 for every minute you play, plus 3 for surviving a round, ... and 20 once a day", or '' when the server sends nothing. */
export function earnText(earn = {}) {
  const parts = EARN.filter(([k]) => Number.isFinite(earn[k]) && earn[k] > 0).map(([k, words]) => `${earn[k].toLocaleString('en-US')} ${words}`);
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  const [first, ...rest] = parts;
  const last = rest.pop();
  return `${first}, plus ${rest.length ? `${rest.join(', ')} and ` : ''}${last}`;
}

const str = (v, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const count = (n) => (Number.isFinite(n) && n >= 0 ? n : null);

/** The shop block, cleaned: categories in the server's order, items cheapest first, bad rows dropped. null when there is no usable list. */
export function shopModel(stats) {
  const s = stats?.shop;
  if (!s || !Array.isArray(s.categories)) return null;
  const rate = Number.isFinite(s.rate_per_hour) && s.rate_per_hour > 0 ? s.rate_per_hour : DEFAULT_RATE;
  const currency = str(s.currency, 24) || 'Smokes';
  const categories = s.categories
    .filter((c) => c && str(c.name) && Array.isArray(c.items))
    .map((c) => ({
      key: str(c.key, 32).replace(/[^\w-]/g, '') || str(c.name).toLowerCase().replace(/[^\w]+/g, '-'),
      name: str(c.name, 40),
      items: c.items
        .filter((i) => i && str(i.name) && count(i.price) !== null)
        .map((i) => ({
          // The server marks moving tags in the name; the page says it with a chip instead.
          name: str(i.name, 60).replace(/\s*\(moving\)$/i, '') || str(i.name, 60),
          price: Math.round(i.price),
          tier: str(i.tier, 24),
          limited: Number.isInteger(i.limited) && i.limited > 0 ? i.limited : 0,
          description: str(i.description, 200),
          text: str(i.text, 32),
          colors: (Array.isArray(i.colors) ? i.colors : []).filter((h) => typeof h === 'string' && HEX.test(h)).slice(0, 8).map((h) => h.toUpperCase()),
          special: SPECIAL[i.special] ? i.special : '',
          moving: i.moving === true,
          frames: (Array.isArray(i.frames) ? i.frames : []).map((f) => str(f, 32)).filter(Boolean).slice(0, 16),
        }))
        .sort((a, b) => a.price - b.price || a.name.localeCompare(b.name)),
    }))
    .filter((c) => c.items.length);
  if (!categories.length) return null;
  const e = s.earn && typeof s.earn === 'object' ? s.earn : {};
  const earn = Object.fromEntries([...EARN.map(([k]) => k), 'round_min_players'].map((k) => [k, count(e[k])]).filter(([, v]) => v !== null));
  return { currency, rate, categories, earn, items: categories.reduce((n, c) => n + c.items.length, 0) };
}

/** 0 -> "Free", 30 at 100 an hour -> "about 18 min", 450 -> "about 4.5 h", 6000 -> "about 60 h". An estimate, so it says so. */
export function playtime(price, rate = DEFAULT_RATE) {
  if (!price) return 'Free';
  const h = price / rate;
  if (h < 1) return `about ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 10) return `about ${Math.round(h * 10) / 10} h`;
  return `about ${Math.round(h).toLocaleString('en-US')} h`;
}

const n = (v) => v.toLocaleString('en-US');

/** What an item looks like, as far as the page can show it: a tag's chat text in its colours, or colour swatches. */
function preview(item, cat) {
  const colors = item.special === 'rainbow' && !item.colors.length ? RAINBOW : item.colors;
  // A name colour shows on a stand-in name, the way it looks in chat and on the scoreboard. Same colouring as the chat preview,
  // still (the first message). A strobe picks new random colours every message, so the list shows it plain and its chip says Strobe.
  const text = item.text || (cat === 'color' && (colors.length || item.special === 'strobe') ? 'Your name' : '');
  if (text) {
    const pairs = item.special === 'strobe' ? [...text].map((c) => [c, '']) : colorize(text, item, 0);
    const plain = item.text ? PLAIN_TAG : '';
    const style = (h) => `color:#${h}${isDark(h) ? `;text-shadow:${HALO}` : ''}`;
    return ['span', { class: 'shop-tag', 'aria-hidden': 'true' }, pairs.map(([c, h]) => ((h || plain) ? ['span', { style: style(h || plain) }, [c]] : c))];
  }
  if (colors.length) {
    return ['span', { class: 'shop-sw', 'aria-hidden': 'true' }, colors.map((h) => ['i', { style: `background:#${h}` }, []])];
  }
  return null;
}

function itemRow(item, rate, currency, cat) {
  const tags = [];
  if (item.tier) tags.push(['span', { class: 'shop-chip' }, [item.tier]]);
  if (item.special) tags.push(['span', { class: 'shop-chip fx' }, [SPECIAL[item.special]]]);
  else if (item.moving) tags.push(['span', { class: 'shop-chip fx' }, ['Moves']]);
  if (item.limited) tags.push(['span', { class: 'shop-chip lim' }, [`Limited to ${n(item.limited)}`]]);
  const look = preview(item, cat);
  // A tag whose chat text is its name already shows the name: the plain name is then kept for screen readers only.
  const same = item.text && item.text.replace(/^\s*\[|\]\s*$/g, '').trim().toLowerCase() === item.name.toLowerCase();
  const name = ['div', { class: 'shop-name' }, [look, ['b', same ? { class: 'sr-only' } : {}, [item.name]], ...tags.flatMap((t) => [' ', t])].filter(Boolean)];
  const what = item.description ? [name, ['p', { class: 'shop-desc' }, [item.description]]] : [name];
  return ['tr', {}, [
    ['td', { class: 'shop-item' }, what],
    // On a phone the time column folds away and the same estimate shows under the price (style.css shows one or the other).
    ['td', { class: 'num price' }, [item.price ? n(item.price) : 'Free', item.price ? ['span', { class: 'sr-only' }, [` ${currency}`]] : null, item.price ? ['span', { class: 'time-sm' }, [playtime(item.price, rate)]] : null].filter(Boolean)],
    ['td', { class: 'num time' }, [playtime(item.price, rate)]],
  ]];
}

/** The whole list: one collapsed section per category, its count and price range in the summary line. */
export function shopTree(model) {
  const { rate, currency } = model;
  return model.categories.map((c) => {
    const lo = c.items[0].price;
    const hi = c.items[c.items.length - 1].price;
    const range = lo === hi ? (lo ? `${n(lo)} ${currency}` : 'Free') : `${lo ? n(lo) : 'Free'} to ${n(hi)} ${currency}`;
    return ['details', { class: 'shop-cat', 'data-cat': c.key }, [
      ['summary', {}, [['span', { class: 'shop-cat-name' }, [c.name]], ['span', { class: 'shop-cat-meta' }, [`${c.items.length} item${c.items.length === 1 ? '' : 's'}, ${range}`]]]],
      ['table', {}, [
        ['thead', {}, [['tr', {}, [['th', { scope: 'col' }, ['Item']], ['th', { scope: 'col', class: 'num' }, [currency]], ['th', { scope: 'col', class: 'num time' }, ['Time to earn']]]]]],
        ['tbody', {}, c.items.map((i) => itemRow(i, rate, currency, c.key))],
      ]],
    ]];
  });
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The tree as HTML text, everything escaped (for tools/shop.mjs). */
export function toHTML(node) {
  if (Array.isArray(node) && typeof node[0] === 'string') {
    const [tag, attrs, kids] = node;
    const a = Object.entries(attrs).map(([k, v]) => ` ${k}="${esc(v)}"`).join('');
    return `<${tag}${a}>${kids.map(toHTML).join('')}</${tag}>`;
  }
  if (Array.isArray(node)) return node.map(toHTML).join('\n');
  return esc(node);
}

/** The tree as DOM nodes, text only (for js/app.js). */
export function toDOM(node, doc = document) {
  if (typeof node === 'string') return doc.createTextNode(node);
  const [tag, attrs, kids] = node;
  const el = doc.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style') {
      for (const rule of v.split(';')) {
        const at = rule.indexOf(':');
        el.style.setProperty(rule.slice(0, at), rule.slice(at + 1));
      }
    } else {
      el.setAttribute(k, v);
    }
  }
  for (const kid of kids) el.append(toDOM(kid, doc));
  return el;
}

// ---- Try it on: chat lines drawn the way the server's shop plugin colours them (plugins/jb_shop.sp: ColorAt,
// Colorize, BuildName, ChatTagText, as the game-server session described them on 2026-12-13).

/** The game's chat colours: team names (no name colour bought), the level, a tag with no colours, the message. */
export const TEAM_COLOR = { t: 'FF4040', ct: '99CCFF', spec: 'CCCCCC' };
export const LEVEL_COLOR = 'B4B4B4';
export const PLAIN_TAG = 'D8D8D8';
export const TEXT_COLOR = 'FFFFFF';

const rgb = (h) => [0, 2, 4].map((o) => parseInt(h.slice(o, o + 2), 16));

/** A letter colour too dark to read on the page's near-black chat background (under 3:1, luminance below 0.13), such as
    Missing Textures' black. It keeps its colour and gets a light outline. */
export function isDark(h) {
  const [r, g, b] = rgb(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.13;
}
export const HALO = '0 0 2px rgba(255, 255, 255, 0.9), 0 0 1px #fff';
const hex = (c) => c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

/** The plugin's HueToRgb: full saturation and value, hue in degrees. */
export function hueHex(h) {
  const d = ((h % 360) + 360) % 360;
  const sector = Math.floor(d / 60);
  const f = d / 60 - sector;
  const c = [[1, f, 0], [1 - f, 1, 0], [0, 1, f], [0, 1 - f, 1], [f, 0, 1], [1, 0, 1 - f]][sector];
  return hex(c.map((v) => v * 255));
}

/** A colour at t (0 to 1) along a list of stops: linear per channel, the last letter exactly the last stop. */
function along(stops, t) {
  if (stops.length === 1) return stops[0];
  const p = t * (stops.length - 1);
  const k = Math.min(stops.length - 2, Math.floor(p));
  const [x, y] = [rgb(stops[k]), rgb(stops[k + 1])];
  return hex(x.map((v, j) => v + (y[j] - v) * (p - k)));
}

/** Whether a name colour flows (moves every message): the server marks those "moving": true. */
export function nameFlows(item) {
  return item.moving;
}

/** The plugin's shift for message k: names that flow move 1 a message (wrapping at 48); moving tags and tags with frames
    2k+1 (wrapping at 720), except alternate ones, which move k so two colours swap every message; anything else stays at 0. */
export function shiftFor(item, kind, k) {
  if (kind === 'name') return nameFlows(item) ? k % 48 : 0;
  if (!item.moving && !item.frames?.length) return 0;
  return item.special === 'alternate' ? k : (2 * k + 1) % 720;
}

/** Each letter's colour for one message, as [char, hex] pairs. Letters count by character, spaces included; a space gets no colour.
    strobe = the [hueA, hueB] the server picked at random for this message (the tag and the name share them). */
export function colorize(text, item, shift = 0, strobe = [0, 180]) {
  const chars = [...text];
  const groups = chars.length;
  const tOf = (i) => (groups > 1 ? i / (groups - 1) : 0);
  let at;
  if (item.special === 'strobe' && !item.colors.length) {
    const stops = strobe.map(hueHex);
    at = (i) => along(stops, tOf(i));
  } else if (item.special === 'rainbow' && !item.colors.length) {
    at = (i) => hueHex(Math.floor((i * 360) / groups) + shift * 30);
  } else if (!item.colors.length) {
    at = () => '';
  } else if (item.special === 'alternate') {
    at = (i) => item.colors[(i + shift) % item.colors.length];
  } else {
    at = (i) => {
      let t = tOf(i) + 0.125 * (shift % 16);
      if (t >= 2) t -= 2;
      if (t > 1) t = 2 - t; // ping-pong, so a flowing gradient loops without a jump
      return along(item.colors, t);
    };
  }
  return chars.map((c, i) => [c, c === ' ' ? '' : at(i)]);
}

/** Kept for the price list's previews: a still gradient across text. */
export function letterColors(text, colors) {
  return colorize(text, { colors, special: '' }, 0);
}

/** The text a tag shows in message k: animated tags step through their frames. */
export function tagText(tag, k = 0) {
  return tag.frames?.length ? tag.frames[k % tag.frames.length] : tag.text;
}

/** One chat line, "[*DEAD* ][Lv N] [TAG] Name :  message", as [{ text, color }] runs. k = which message (0 first). */
export function chatLine({ name, team = 't', level = 1, dead = false, tag = null, color = null, message, k = 0, strobe = [0, 180] }) {
  const runs = [];
  if (dead) runs.push({ text: '*DEAD* ', color: TEXT_COLOR });
  runs.push({ text: `[Lv ${level}] `, color: LEVEL_COLOR });
  if (tag) {
    for (const [c, h] of colorize(tagText(tag, k), tag, shiftFor(tag, 'tag', k), strobe)) runs.push({ text: c, color: h || PLAIN_TAG });
    runs.push({ text: ' ', color: '' });
  }
  const teamColor = TEAM_COLOR[team] ?? TEAM_COLOR.t;
  if (color) for (const [c, h] of colorize(name, color, shiftFor(color, 'name', k), strobe)) runs.push({ text: c, color: h || teamColor });
  else runs.push({ text: name, color: teamColor });
  runs.push({ text: ' :  ', color: TEXT_COLOR }, { text: message, color: TEXT_COLOR });
  return runs;
}
