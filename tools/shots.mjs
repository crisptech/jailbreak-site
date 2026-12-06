// Puts screenshots into their slots. Run after adding files to shots/:  node tools/shots.mjs
// A slot is <figure class="shot" data-shot="maps/x.webp">. If shots/maps/x.webp exists, the slot gets an <img>
// (lazy, with its size, and alt="" since the card's heading right under it names the map); if not, it keeps its placeholder. Background shots are shots/bg-1.webp, bg-2.webp, ...
// Credits for other people's pictures come from shots/credits.json. Running it twice changes nothing the second time.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PAGE = `${ROOT}index.html`;

/** Width and height of a WebP, read from its header (VP8, VP8L and VP8X). */
export function webpSize(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  if (kind === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) };
  }
  if (kind === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  return null;
}

/** The page with every slot whose file exists filled in, and the list of slots still empty. */
export function fill(html, exists, sizeOf) {
  const missing = [];
  const out = html.replace(
    /<figure class="shot" data-shot="([^"]+)">([\s\S]*?)<\/figure>/g,
    (whole, file) => {
      if (!exists(file)) {
        missing.push(file);
        return whole;
      }
      const size = sizeOf(file);
      const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
      return `<figure class="shot" data-shot="${file}"><img src="shots/${file}" alt=""${dims} loading="lazy" decoding="async"></figure>`;
    },
  );
  return { html: out, missing };
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Credits for pictures by other people (shots/credits.json): a line on each map card that has a picture, naming the
    authors and linking to the map's page, and one line in the footer for the background pictures. Rerunning is safe. */
export function credit(html, credits, backgrounds) {
  let out = html.replace(/<li data-map="([^"]+)" data-name="([^"]+)">([\s\S]*?)<\/li>/g, (whole, map, name, inner) => {
    const c = credits[map];
    inner = inner.replace(/<p class="credit">[\s\S]*?<\/p>/, '');
    if (!c || !inner.includes('<img ')) return `<li data-map="${map}" data-name="${name}">${inner}</li>`;
    const line = `<p class="credit">Map and screenshot by ${c.authors.map(esc).join(', ')}, <a href="${esc(c.gamebanana)}" aria-label="${esc(name)} on GameBanana">on GameBanana</a></p>`;
    return `<li data-map="${map}" data-name="${name}">${inner.replace(/<p class="file">[\s\S]*?<\/p>/, (file) => file + line)}</li>`;
  });
  const names = Object.fromEntries([...out.matchAll(/<li data-map="([^"]+)" data-name="([^"]+)">/g)].map((m) => [m[1], m[2]]));
  const parts = backgrounds.filter((k) => credits[k]).map((k) => {
    const c = credits[k];
    const map = c.map ?? Object.keys(credits).find((m) => !m.startsWith('bg-') && credits[m].gamebanana === c.gamebanana);
    return `<a href="${esc(c.gamebanana)}">${esc(names[map] ?? map ?? k)}</a> by ${c.authors.map(esc).join(', ')}`;
  });
  const foot = parts.length ? `<p class="small credits-bg">Background pictures from GameBanana: ${parts.join('; ')}.</p>` : '<p class="small credits-bg" hidden></p>';
  out = out.replace(/<p class="small credits-bg"[^>]*>[\s\S]*?<\/p>/, foot);
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const shotPath = (f) => `${ROOT}shots/${f}`;
  let { html, missing } = fill(readFileSync(PAGE, 'utf8'), (f) => existsSync(shotPath(f)), (f) => webpSize(readFileSync(shotPath(f))));
  const bg = existsSync(`${ROOT}shots`) ? readdirSync(`${ROOT}shots`).filter((f) => /^bg-\d+\.webp$/.test(f)).sort() : [];
  html = html.replace(/(<div class="backdrop" aria-hidden="true" data-shots=")[^"]*(")/, `$1${bg.map((f) => `shots/${f}`).join(',')}$2`);
  const creditsFile = `${ROOT}shots/credits.json`;
  if (existsSync(creditsFile)) html = credit(html, JSON.parse(readFileSync(creditsFile, 'utf8')), bg.map((f) => f.replace('.webp', '')));
  writeFileSync(PAGE, html);
  console.log(`${bg.length} background shot(s); ${missing.length} slot(s) still empty${missing.length ? `: ${missing.join(', ')}` : ''}`);
}
