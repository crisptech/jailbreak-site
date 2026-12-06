// Puts screenshots into their slots. Run after adding files to shots/:  node tools/shots.mjs
// A slot is <figure class="shot" data-shot="maps/x.webp">. If shots/maps/x.webp exists, the slot gets an <img>
// (lazy, with its size); if not, it keeps its placeholder. Background shots are shots/bg-1.webp, bg-2.webp, ...
// Running it twice changes nothing the second time.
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
    (whole, file, inner) => {
      if (!exists(file)) {
        missing.push(file);
        return whole;
      }
      const name = inner.match(/<span class="shot-empty"[^>]*>([^<]*)<\/span>/)?.[1] ?? inner.match(/alt="([^"]*)"/)?.[1] ?? '';
      const size = sizeOf(file);
      const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
      return `<figure class="shot" data-shot="${file}"><img src="shots/${file}" alt="${name}"${dims} loading="lazy" decoding="async"></figure>`;
    },
  );
  return { html: out, missing };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const shotPath = (f) => `${ROOT}shots/${f}`;
  let { html, missing } = fill(readFileSync(PAGE, 'utf8'), (f) => existsSync(shotPath(f)), (f) => webpSize(readFileSync(shotPath(f))));
  const bg = existsSync(`${ROOT}shots`) ? readdirSync(`${ROOT}shots`).filter((f) => /^bg-\d+\.webp$/.test(f)).sort() : [];
  html = html.replace(/(<div class="backdrop" aria-hidden="true" data-shots=")[^"]*(")/, `$1${bg.map((f) => `shots/${f}`).join(',')}$2`);
  writeFileSync(PAGE, html);
  console.log(`${bg.length} background shot(s); ${missing.length} slot(s) still empty${missing.length ? `: ${missing.join(', ')}` : ''}`);
}
