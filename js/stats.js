// What the live status and leaderboards need, without touching the page, so the tests can run it in node.
// stats.json is written on the game server by its own job; this file only reads it.

/** Older than this and the numbers are not shown at all. */
export const MAX_AGE_MIN = 30;

/** The scoreboard tabs, in order. team picks the colour: ct = guards (blue), t = prisoners (red). */
export const BOARDS = [
  { key: 'warden', tab: 'Wardens', team: 'ct' },
  { key: 'guard', tab: 'Guards', team: 'ct' },
  { key: 'prisoner', tab: 'Prisoners', team: 't' },
  { key: 'lr', tab: 'Last requests', team: 't' },
  { key: 'playtime', tab: 'Playtime', team: 'none' },
];

export function isLocal(hostname) {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname) || hostname.endsWith('.localhost');
}

/** Where the live numbers are published: a small repo of its own (crisptech/jailbreak-data on GitHub Pages, served under crisptech.dev), so the
    game server's updates every 10 to 20 minutes never touch this site's repo. GitHub Pages allows reading it from here. */
export const STATS_URL = 'https://crisptech.dev/jailbreak-data/stats.json';

/** Sample numbers load only on this computer or with ?sample=1, so they can never pass for real ones. */
export function source(loc) {
  const sample = isLocal(loc.hostname) || new URLSearchParams(loc.search).get('sample') === '1';
  return { url: sample ? 'stats.sample.json' : STATS_URL, sample };
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

/** Whether the file can be shown: the right shape and updated in the last 30 minutes. */
export function freshness(stats, now = Date.now()) {
  if (!stats || typeof stats !== 'object') return { ok: false, reason: 'missing' };
  const t = Date.parse(stats.updated);
  if (!Number.isFinite(t)) return { ok: false, reason: 'no time' };
  const ageMin = (now - t) / 60000;
  if (ageMin > MAX_AGE_MIN) return { ok: false, reason: 'stale', ageMin };
  if (ageMin < -5) return { ok: false, reason: 'from the future', ageMin };
  const s = stats.server;
  if (!s || typeof s.online !== 'boolean' || typeof s.map !== 'string' || !isCount(s.players) || !isCount(s.max_players)) {
    return { ok: false, reason: 'bad server block' };
  }
  return { ok: true, ageMin: Math.max(0, ageMin) };
}

/** A steamcommunity link only for a real-looking SteamID64; anything else gets no link. */
export function steamProfile(id) {
  return /^7656\d{13}$/.test(String(id ?? '')) ? `https://steamcommunity.com/profiles/${id}` : null;
}

/** Up to 10 rows, each with a text name and a finite number. Bad rows are dropped, not guessed at. */
export function board(stats, key) {
  const rows = stats?.leaderboards?.[key];
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && typeof r.name === 'string' && Number.isFinite(r.value))
    .slice(0, 10)
    .map((r) => ({ name: r.name, value: r.value, label: typeof r.label === 'string' ? r.label : '', profile: steamProfile(r.steamid64) }));
}

/** 1234 -> "1,234"; 112.5 -> "112.5" (one decimal at most). */
export function formatNumber(n) {
  return n.toLocaleString('en-US', { maximumFractionDigits: 1 });
}

/** "jb_skyscraper_jail_v2" -> "Skyscraper Jail", for maps the page does not list by name. */
export function prettyMap(file) {
  const base = String(file)
    .replace(/^(ba_jail_|ba_|jb_)/i, '')
    .replace(/(_(v\d[\w-]*|final|fixed|fix\d*|beta\d*|\d{4}))+$/i, '')
    .replace(/_(v\d[\w-]*|final|fixed|fix\d*|beta\d*)(?=_|$)/gi, '');
  return base
    .split(/[_-]+/)
    .filter(Boolean)
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

/** A map as players know it: its file name, without a folder or the .bsp / .bsp.bz2 ending. "maps/jb_x.bsp" -> "jb_x". */
export function mapFile(name) {
  return String(name ?? '').split(/[\\/]/).pop().replace(/\.bsp(\.bz2)?$/i, '');
}

/** The page's own name for a map if it has one, else a tidied file name. */
export function mapName(file, known = {}) {
  return known[file] ?? prettyMap(file);
}

/** Guard and prisoner wins for one map, or null when there is nothing to draw. */
export function wins(entry) {
  if (!entry || !isCount(entry.guard_wins) || !isCount(entry.prisoner_wins)) return null;
  const total = entry.guard_wins + entry.prisoner_wins;
  if (total === 0) return null;
  return { guards: entry.guard_wins, prisoners: entry.prisoner_wins, guardShare: entry.guard_wins / total };
}

/** "just now", "1 minute ago", "12 minutes ago". */
export function ago(minutes) {
  const m = Math.floor(minutes);
  if (m < 1) return 'just now';
  return `${m} minute${m === 1 ? '' : 's'} ago`;
}

/** For numbers too old to show: when the last update came in, so a dark page still says something true.
    Empty when there is no usable time at all. It never claims the server is down: the publisher may be the one that stopped. */
export function lastSeen(stats, now = Date.now()) {
  const t = Date.parse(stats?.updated);
  if (!Number.isFinite(t) || t > now + 5 * 60000) return '';
  const min = Math.floor((now - t) / 60000);
  const [n, unit] = min < 60 ? [min, 'minute'] : min < 48 * 60 ? [Math.floor(min / 60), 'hour'] : [Math.floor(min / 1440), 'day'];
  return `Last update ${n} ${unit}${n === 1 ? '' : 's'} ago.`;
}

/** 45 -> "under a minute", 600 -> "10 min", 7500 -> "2 h 5 min", 200000 -> "2 days 7 h". */
export function duration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s < 60) return 'under a minute';
  const m = Math.floor(s / 60) % 60;
  const h = Math.floor(s / 3600) % 24;
  const d = Math.floor(s / 86400);
  if (d) return `${d} day${d === 1 ? '' : 's'}${h ? ` ${h} h` : ''}`;
  if (h) return `${h} h${m ? ` ${m} min` : ''}`;
  return `${m} min`;
}

const TEAMS = ['ct', 't', 'spec'];
const num = (n) => (Number.isFinite(n) ? n : null);

/** Who is on the server right now, from stats.players_online. null when the server does not send the list
    (the panel then says so), [] when it sends an empty one. Guards first, then prisoners, then spectators; best score first. */
export function onlinePlayers(stats) {
  const rows = stats?.players_online;
  if (!Array.isArray(rows)) return null;
  return rows
    .filter((r) => r && typeof r.name === 'string' && r.name.trim())
    .slice(0, 64)
    .map((r) => ({
      name: r.name,
      team: TEAMS.includes(r.team) ? r.team : 'spec',
      score: num(r.score),
      deaths: num(r.deaths),
      time: num(r.time_s),
      warden: r.warden === true,
      alive: r.alive !== false,
      profile: steamProfile(r.steamid64),
    }))
    .sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || (b.score ?? -1) - (a.score ?? -1));
}

/** Whether the player count has anything to open: the list of who is on, or any of the extra server fields. */
export function hasPanelData(stats) {
  const s = stats?.server ?? {};
  return Array.isArray(stats?.players_online) || ['map_started', 'round', 'next_map', 'bots', 'started', 'tickrate'].some((k) => s[k] !== undefined && s[k] !== null);
}

/** The "more about the server" rows: only the ones the server actually sent, each as [label, text]. */
export function serverDetails(stats, known = {}, now = Date.now()) {
  const s = stats?.server ?? {};
  const rows = [];
  const since = (iso) => {
    const t = Date.parse(iso);
    return Number.isFinite(t) && t <= now + 5 * 60000 ? duration((now - t) / 1000) : null;
  };
  if (s.online && typeof s.map === 'string') {
    const on = since(s.map_started);
    rows.push(['Map', `${mapFile(s.map)}${on ? `, on for ${on}` : ''}`]);
  }
  if (isCount(s.round) && s.round > 0) rows.push(['Round', `${s.round} on this map`]);
  if (s.online && typeof s.next_map === 'string' && s.next_map) rows.push(['Next map', mapFile(s.next_map)]);
  if (s.online && isCount(s.bots) && s.bots > 0) rows.push(['Bots', String(s.bots)]);
  const up = s.online ? since(s.started) : null;
  if (up) rows.push(['Server up for', up]);
  if (isCount(s.tickrate) && s.tickrate > 0) rows.push(['Tick rate', `${s.tickrate}`]);
  return rows;
}

/** Real kills from the game server (stats.feed, oldest first), only from the last 15 minutes before now. */
export const FEED_MAX_AGE_MIN = 15;
export function realKills(stats, now = Date.now()) {
  const rows = stats?.feed;
  if (!Array.isArray(rows)) return [];
  const team = (t) => (t === 'ct' || t === 't' ? t : '');
  return rows
    .map((r) => ({ r, at: Date.parse(r?.at) }))
    .filter(({ r, at }) => r && typeof r.victim === 'string' && r.victim && Number.isFinite(at) && at <= now + 5 * 60000 && now - at <= FEED_MAX_AGE_MIN * 60000)
    .sort((a, b) => a.at - b.at)
    .slice(-12)
    .map(({ r, at }) => ({
      killer: typeof r.killer === 'string' ? r.killer : '',
      kt: team(r.killer_team),
      weapon: typeof r.weapon === 'string' ? r.weapon : '',
      victim: r.victim,
      vt: team(r.victim_team),
      hs: r.headshot === true,
      at,
    }));
}
