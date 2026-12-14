// Copy buttons, the kill feed, the live status, the player panel, the scoreboard and the live shop list. Everything else on the page works without this file.
import { ago, board, BOARDS, duration, formatNumber, freshness, hasPanelData, lastSeen, mapFile, mapName, onlinePlayers, realKills, serverDetails, source, wins } from './stats.js';
import { makeFeed, weaponIcon, WEAPONS } from './feed.js';
import { chatLine, earnText, HALO, isDark, PICTURES, pictures, shopModel, shopTree, toDOM } from './shop.js';

document.documentElement.classList.replace('no-js', 'js');

// ---- copy buttons: shown only when this script runs, so a button never does nothing
for (const button of document.querySelectorAll('[data-copy]')) {
  const target = document.getElementById(button.dataset.copy);
  if (!target) continue;
  button.hidden = false;
  button.setAttribute('aria-label', `Copy ${target.textContent.trim()}`);
  button.addEventListener('click', async () => {
    const text = target.textContent.trim();
    let said = 'Copied';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // No clipboard access (old browser, or not https): select it so Ctrl+C works.
      getSelection().selectAllChildren(target);
      said = 'Press Ctrl+C';
    }
    button.textContent = said;
    setTimeout(() => (button.textContent = 'Copy'), 2000);
  });
}

// ---- the top bar's links hide while the main menu (which has the same links) is on screen
const nav = document.querySelector('.bar nav');
const menu = document.querySelector('.menu');
if (nav && menu && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => nav.classList.toggle('quiet', entry.isIntersecting)).observe(menu);
}

// ---- background screenshots, crossfaded unless the visitor asked for less motion
const backdrop = document.querySelector('.backdrop');
const shots = (backdrop?.dataset.shots ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (shots.length) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Each picture is fetched 2 s before its turn in the crossfade, not all at once on arrival (they are 180 to 360 KB).
  const add = (src, delay) => {
    const img = new Image();
    img.alt = '';
    img.decoding = 'async';
    img.src = src;
    img.style.animationDelay = `${delay}s`;
    if (!still && shots.length > 1) img.className = 'fade';
    backdrop.append(img);
  };
  (still ? shots.slice(0, 1) : shots).forEach((src, i) => {
    if (i === 0) add(src, 0);
    else setTimeout(() => add(src, 2), (i * 8 - 2) * 1000);
  });
  backdrop.style.setProperty('--shots', shots.length);
}

// ---- the kill feed: a line every few seconds, each gone after a while, like the game's. Real kills from the server
// (stats.feed) play first when there are any; otherwise plain role-on-role kills with a joke now and then.
const SVG = 'http://www.w3.org/2000/svg';
const feed = (() => {
  const list = document.querySelector('.feed');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const real = [];
  if (!list) return { real() {} };
  const icon = (id, cls) => {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', cls);
    const use = document.createElementNS(SVG, 'use');
    use.setAttribute('href', `#${id}`);
    svg.append(use);
    return svg;
  };
  const name = (text, team) => {
    const b = document.createElement('b');
    b.className = team;
    b.textContent = text; // real names are typed by players: text only
    return b;
  };
  const line = (k) => {
    const li = document.createElement('li');
    if (k.killer) li.append(name(k.killer, k.kt));
    li.append(icon(`w-${WEAPONS.includes(k.weapon) ? k.weapon : weaponIcon(k.weapon)}`, 'gun'));
    if (k.hs) li.append(icon('w-hs', 'hs'));
    li.append(name(k.victim, k.vt));
    return li;
  };
  if (still) {
    // No movement: the three lines in the page stay, unless real kills came in (then the last three of those).
    return { real(kills) { if (kills.length) list.replaceChildren(...kills.slice(-3).map(line)); } };
  }
  const next = makeFeed();
  const LIFE = 9000;
  let seen = true;
  const fade = (li, after) => setTimeout(() => {
    li.classList.add('out');
    setTimeout(() => li.remove(), 500);
  }, after);
  [...list.children].forEach((li, i) => fade(li, 2500 + i * 2000));
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(list);
  const tick = () => {
    if (seen && !document.hidden) {
      const li = line(real.length ? real.shift() : next());
      li.classList.add('in');
      list.append(li);
      while (list.children.length > 4) list.firstElementChild.remove();
      fade(li, LIFE);
    }
    setTimeout(tick, real.length ? 1800 : 2600 + Math.random() * 4200);
  };
  setTimeout(tick, 3000);
  return { real(kills) { real.push(...kills); } };
})();

// ---- live data
const set = (field, text) => {
  for (const el of document.querySelectorAll(`[data-field="${field}"]`)) el.textContent = text;
};
const show = (when, on) => {
  for (const el of document.querySelectorAll(`[data-when="${when}"]`)) el.hidden = !on;
};

// The item pictures' credits: a picture shows only with its credit, so without this file the live list has no pictures.
const credits = fetch(`${PICTURES}credits.json`)
  .then((res) => (res.ok ? res.json() : {}))
  .catch(() => ({}));

async function live() {
  const src = source(location);
  let stats;
  try {
    const res = await fetch(src.url, { cache: 'no-store' });
    if (res.ok) stats = await res.json();
  } catch {
    stats = undefined;
  }
  // The sample file is a fixed file; move its times to now so a local preview always shows it (kills, uptime included).
  if (src.sample && stats) {
    const shift = Date.now() - Date.parse(stats.updated);
    const move = (iso) => new Date(Date.parse(iso) + shift).toISOString();
    stats.updated = new Date().toISOString();
    for (const k of Array.isArray(stats.feed) ? stats.feed : []) if (k?.at) k.at = move(k.at);
    for (const f of ['map_started', 'started']) if (stats.server?.[f]) stats.server[f] = move(stats.server[f]);
  }
  // Prices do not go stale like a player count: the shop list comes from any readable file, old or not.
  shop(stats, src.sample, await credits);
  const fresh = freshness(stats);
  if (!fresh.ok) {
    // The page already says "Status unavailable"; add when the last numbers came in, if there were any.
    const seen = lastSeen(stats);
    for (const el of document.querySelectorAll('[data-field="last-seen"]')) {
      el.textContent = seen;
      el.hidden = !seen;
    }
    return;
  }

  const known = Object.fromEntries([...document.querySelectorAll('[data-map]')].map((el) => [el.dataset.map, el.dataset.name]));
  const { server, totals = {} } = stats;
  show('unavailable', false);
  show('live', true);
  show('sample', src.sample);
  document.querySelector('.hud').dataset.online = String(server.online);
  set('state', server.online ? 'Online' : 'Offline');
  set('players', server.online ? String(server.players) : '0');
  set('max', String(server.max_players));
  // Players know a map by its file name (ba_iplay_jail), so the HUD shows that, without the .bsp ending.
  set('map', server.online ? mapFile(server.map) : 'none');
  set('mapfile', server.online ? mapFile(server.map) : 'offline');
  for (const k of ['players_seen', 'rounds', 'hours_played']) set(k, Number.isFinite(totals[k]) ? formatNumber(totals[k]) : '-');
  set('updated', ago(fresh.ageMin));

  scoreboard(stats);
  mapBars(stats, known);
  serverPanel(stats, known);
  feed.real(realKills(stats));
}

// The shop: the live list replaces the one baked into the page (tools/shop.mjs). No shop block, and the baked one stays.
function shop(stats, sample, credits) {
  const model = shopModel(stats);
  const box = document.querySelector('.shop');
  const old = box?.querySelector('.shop-list, .shop-off');
  if (!model || !old) return;
  // What is open stays open when the live list replaces the baked one: categories by key, groups as "key/group".
  const key = (d) => d.dataset.cat ?? `${d.parentElement.closest('.shop-cat')?.dataset.cat}/${d.dataset.group}`;
  const open = new Set([...box.querySelectorAll('.shop-cat[open], .shop-sub[open]')].map(key));
  const list = document.createElement('div');
  list.className = 'shop-list';
  list.dataset.items = String(model.items);
  for (const node of shopTree(model, pictures(credits))) list.append(toDOM(node));
  for (const d of list.querySelectorAll('.shop-cat, .shop-sub')) d.open = open.has(key(d));
  old.replaceWith(list);
  showPictures(list);
  set('shop-rate', model.rate.toLocaleString('en-US'));
  const earn = earnText(model.earn);
  if (earn) set('shop-earn', earn);
  if (Number.isFinite(model.earn.round_min_players)) set('shop-min', String(model.earn.round_min_players));
  show('shop-sample', sample);
  tryOn(model);
}

// Item pictures load when everything around them is open (shop.js leaves them in data-src), for the live list and the baked one.
const shown = (el) => {
  for (let d = el.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open) return false;
  return true;
};
function showPictures(root) {
  for (const img of root.querySelectorAll('img[data-src]')) {
    if (!shown(img)) continue;
    img.src = img.dataset.src;
    img.removeAttribute('data-src');
  }
}
document.querySelector('.shop')?.addEventListener('toggle', (e) => {
  if (e.target.matches?.('details') && e.target.open) showPictures(e.target);
}, true);

// Try it on: pick a tag and a name colour, see three chat messages the way the game would draw them.
const LINES = ['warden can we play soccer', 'nice laser', 'gg'];
function tryOn(model) {
  const box = document.querySelector('.tryon');
  if (!box) return;
  const items = (key) => model.categories.find((c) => c.key === key)?.items ?? [];
  const tags = items('tag').filter((i) => i.text);
  const colors = items('color');
  if (!tags.length && !colors.length) return;
  const fill = (select, list) => {
    list.forEach((item, i) => {
      const option = document.createElement('option');
      option.value = String(i);
      option.textContent = `${item.text || item.name} (${item.price ? `${item.price.toLocaleString('en-US')} ${model.currency}` : 'Free'})`;
      select.append(option);
    });
  };
  const [name, team, tag, color, level, dead] = ['try-name', 'try-team', 'try-tag', 'try-color', 'try-level', 'try-dead'].map((id) => document.getElementById(id));
  fill(tag, tags);
  fill(color, colors);
  const chat = box.querySelector('.tryon-chat');
  const hue = () => Math.floor(Math.random() * 360);
  // Screen readers hear one line once things settle, not three lines after every key typed.
  const said = document.getElementById('try-said');
  let quiet;
  const announce = () => {
    clearTimeout(quiet);
    quiet = setTimeout(() => (said.textContent = chat.firstElementChild?.textContent ?? ''), 800);
  };
  const draw = (speak = true) => {
    const who = name.value.trim() || 'Prisoner';
    const lv = Math.min(999, Math.max(1, Math.floor(Number(level.value)) || 1));
    chat.replaceChildren(
      ...LINES.map((message, k) => {
        const p = document.createElement('p');
        // A strobe picks two random hues per message; the tag and the name share them, as on the server.
        const strobe = [hue(), hue()];
        for (const run of chatLine({ name: who, team: team.value, level: lv, dead: dead.checked, tag: tags[tag.value] ?? null, color: colors[color.value] ?? null, message, k, strobe })) {
          const span = document.createElement('span');
          span.textContent = run.text; // the visitor's own typing: text only
          if (run.color) span.style.color = `#${run.color}`;
          if (run.color && isDark(run.color)) span.style.textShadow = HALO; // black letters stay readable on the dark box
          p.append(span);
        }
        return p;
      }),
    );
    if (speak) announce();
  };
  for (const el of [name, level]) el.addEventListener('input', draw);
  for (const el of [team, tag, color, dead]) el.addEventListener('change', draw);
  draw(false);
  box.hidden = false;
}

// The player count opens a panel: who is on, and what the server says about itself. It sits under the count, not over the page.
function serverPanel(stats, known) {
  const button = document.querySelector('.hud-count');
  const panel = document.getElementById('server-panel');
  if (!button || !panel) return;
  const { server } = stats;
  // Until the server sends who is on or more about itself, the count is just a number: no button that opens to nothing.
  if (!hasPanelData(stats)) {
    const plain = document.createElement('p');
    plain.className = 'hud-count';
    plain.append(button.querySelector('.hud-nums'));
    button.replaceWith(plain);
    return;
  }
  const players = server.online ? onlinePlayers(stats) : [];
  const table = panel.querySelector('.sp-players');
  const note = panel.querySelector('.sp-note');
  table.querySelector('tbody').replaceChildren(
    ...(players ?? []).map((p) => {
      const tr = document.createElement('tr');
      tr.className = p.team;
      const who = document.createElement('td');
      who.className = 'who';
      if (p.profile) {
        const a = document.createElement('a');
        a.href = p.profile;
        a.rel = 'noopener';
        a.textContent = p.name;
        who.append(a);
      } else {
        who.textContent = p.name;
      }
      const tag = (text, cls = '') => {
        const span = document.createElement('span');
        span.className = `sp-tag ${cls}`;
        span.textContent = text;
        who.append(' ', span);
      };
      if (p.warden) tag('Warden');
      if (!p.alive) tag('Dead', 'dead');
      const cell = (text) => {
        const td = document.createElement('td');
        td.className = 'num';
        td.textContent = String(text);
        return td;
      };
      tr.append(who, cell(p.score ?? '-'), cell(p.deaths ?? '-'), cell(p.time === null ? '-' : duration(p.time)));
      return tr;
    }),
  );
  table.hidden = !players?.length;
  note.textContent = !server.online
    ? 'The server is offline.'
    : players === null && server.players > 0
      ? `${server.players} on, but the server does not send their names yet.`
      : players?.length
        ? ''
        : 'Nobody is on right now.';
  note.hidden = !note.textContent;
  const details = panel.querySelector('.sp-details');
  details.replaceChildren(
    ...serverDetails(stats, known).flatMap(([label, text]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = text;
      return [dt, dd];
    }),
  );
  details.hidden = !details.children.length;
  button.setAttribute('aria-label', `${server.online ? server.players : 0} of ${server.max_players} players. Who's on`);
  const open = (yes) => {
    panel.hidden = !yes;
    button.setAttribute('aria-expanded', String(yes));
  };
  button.addEventListener('click', () => open(panel.hidden));
  for (const el of [button, panel]) {
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || panel.hidden) return;
      open(false);
      button.focus();
    });
  }
}

function scoreboard(stats) {
  const list = document.querySelector('.tabs');
  const panel = document.getElementById('score-panel');
  const body = panel.querySelector('tbody');
  const boards = BOARDS.filter((b) => board(stats, b.key).length);
  if (!boards.length) {
    // Fresh data, nobody on the boards yet (a new season, or a quiet start): say so, never "unavailable".
    list.hidden = true;
    panel.hidden = true;
    panel.closest('.scoreboard').querySelector('.sb-empty').hidden = false;
    return;
  }
  const tabs = boards.map((b, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.role = 'tab';
    tab.id = `tab-${b.key}`;
    tab.className = `tab ${b.team}`;
    tab.textContent = b.tab;
    tab.setAttribute('aria-controls', panel.id);
    tab.addEventListener('click', () => pick(i));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: tabs.length - 1 - i }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      pick((i + step + tabs.length) % tabs.length, true);
    });
    list.append(tab);
    return tab;
  });

  function pick(index, focus = false) {
    const b = boards[index];
    tabs.forEach((t, i) => {
      t.setAttribute('aria-selected', String(i === index));
      t.tabIndex = i === index ? 0 : -1;
    });
    if (focus) tabs[index].focus();
    panel.setAttribute('aria-labelledby', tabs[index].id);
    panel.dataset.team = b.team;
    const rows = board(stats, b.key);
    set('label', rows[0]?.label ? rows[0].label[0].toUpperCase() + rows[0].label.slice(1) : 'Score');
    body.replaceChildren(
      ...rows.map((r, i) => {
        const tr = document.createElement('tr');
        const rank = document.createElement('td');
        rank.className = 'rank';
        rank.textContent = String(i + 1);
        const who = document.createElement('td');
        who.className = 'who';
        // Player names are typed by players: text only, never HTML.
        if (r.profile) {
          const a = document.createElement('a');
          a.href = r.profile;
          a.rel = 'noopener';
          a.textContent = r.name;
          who.append(a);
        } else {
          who.textContent = r.name;
        }
        const value = document.createElement('td');
        value.className = 'num';
        value.textContent = formatNumber(r.value);
        tr.append(rank, who, value);
        return tr;
      }),
    );
  }
  pick(0);
}

function mapBars(stats, known) {
  if (!Array.isArray(stats.maps)) return;
  for (const entry of stats.maps) {
    const card = document.querySelector(`[data-map="${CSS.escape(String(entry?.name ?? ''))}"]`);
    const w = wins(entry);
    if (!card || !w) continue;
    const box = card.querySelector('.wins');
    const pct = Math.round(w.guardShare * 100);
    box.style.setProperty('--g', `${pct}%`);
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', `${mapName(entry.name, known)}: guards won ${w.guards} rounds, prisoners ${w.prisoners}.`);
    const bar = document.createElement('span');
    bar.className = 'wins-bar';
    const g = document.createElement('span');
    g.className = 'ct';
    g.textContent = `Guards ${w.guards}`;
    const t = document.createElement('span');
    t.className = 't';
    t.textContent = `${w.prisoners} Prisoners`;
    const labels = document.createElement('span');
    labels.className = 'wins-text';
    labels.append(g, t);
    box.replaceChildren(bar, labels);
    box.hidden = false;
  }
}

live();
