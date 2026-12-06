// Copy buttons, the live status and the scoreboard. Everything else on the page works without this file.
import { ago, board, BOARDS, formatNumber, freshness, lastSeen, mapName, source, wins } from './stats.js';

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

// ---- live data
const set = (field, text) => {
  for (const el of document.querySelectorAll(`[data-field="${field}"]`)) el.textContent = text;
};
const show = (when, on) => {
  for (const el of document.querySelectorAll(`[data-when="${when}"]`)) el.hidden = !on;
};

async function live() {
  const src = source(location);
  let stats;
  try {
    const res = await fetch(src.url, { cache: 'no-store' });
    if (res.ok) stats = await res.json();
  } catch {
    stats = undefined;
  }
  // The sample file is a fixed file; give it the current time so a local preview always shows it.
  if (src.sample && stats) stats.updated = new Date().toISOString();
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
  set('map', server.online ? mapName(server.map, known) : 'none');
  set('mapfile', server.online ? server.map : 'offline');
  for (const k of ['players_seen', 'rounds', 'hours_played']) set(k, Number.isFinite(totals[k]) ? formatNumber(totals[k]) : '-');
  set('updated', ago(fresh.ageMin));

  scoreboard(stats);
  mapBars(stats, known);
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
