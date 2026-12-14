// Drawn previews for shop items that are effects, not models: trails, tracers, paintball, gun tints, colour grenades,
// death effects and unusual effects. Small SVG pictures as [tag, attrs, children] trees (the format shop.js uses), drawn
// from each item's colours and look keys. They show colour and shape only; in game these glow and move, and the page says so.
// The look keys come from stats.json (style, death, paint, boom, effect); what each looks like in game was described by the
// CSS Server Manager session on 2026-12-14.

const RAINBOW = ['FF4D4D', 'FF9F1A', 'FFE14D', '5CD65C', '4DA6FF', 'B366FF'];
const PAINT = { red: 'FF3030', blue: '3080FF', green: '40D040', yellow: 'FFE14D', purple: 'A040FF' };
const SPARK = 'FFD86B';

const f = (v) => Number(v.toFixed(1));
const c = (h) => `#${h}`;

/** A left-to-right gradient over the colours; fade = see-through at the left, full at the right (a trail's tail). */
function grad(id, cols, fade = false) {
  const stops = (cols.length > 1 ? cols : [cols[0], cols[0]]).map((h, i, all) => {
    const at = i / (all.length - 1);
    return ['stop', { offset: String(f(at)), 'stop-color': c(h), 'stop-opacity': String(fade ? f(Math.min(1, at * 1.2)) : 1) }, []];
  });
  return ['defs', {}, [['linearGradient', { id, x1: '0', y1: '0', x2: '1', y2: '0' }, stops]]];
}

/** Small coloured bits scattered around (x, y), always the same so the page does not change between visits. */
function confetti(x, y, spread, count = 14) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * 2.39996; // golden angle: an even scatter without randomness
    const r = spread * Math.sqrt((i + 0.5) / count);
    const px = f(x + r * Math.cos(a) * 1.6);
    const py = f(y + r * Math.sin(a));
    return ['rect', { x: String(px), y: String(py), width: '2.4', height: '1.4', fill: c(RAINBOW[i % RAINBOW.length]), transform: `rotate(${(i * 47) % 180} ${px} ${py})` }, []];
  });
}

function sparks(x, y, len, count = 10, color = SPARK) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + 0.3;
    const r0 = len * 0.35;
    const r1 = len * (i % 2 ? 0.75 : 1);
    return ['line', { x1: String(f(x + r0 * Math.cos(a) * 1.3)), y1: String(f(y + r0 * Math.sin(a))), x2: String(f(x + r1 * Math.cos(a) * 1.3)), y2: String(f(y + r1 * Math.sin(a))), stroke: c(color), 'stroke-width': '1.2', 'stroke-linecap': 'round' }, []];
  });
}

const trail = (cols, id) => [
  grad(id, cols, true),
  // A ribbon that is widest at the player (right) and tapers to nothing behind them.
  ['path', { d: 'M4,17 C28,15 46,21 76,11 L76,21 C48,25 30,19 4,17 Z', fill: `url(#${id})` }, []],
];

function tracer(cols, style, id) {
  const [a, b = cols[0]] = cols;
  switch (style) {
    case 'bolt':
      return [
        grad(id, [a], true),
        ['rect', { x: '30', y: '15.4', width: '18', height: '1.2', fill: `url(#${id})` }, []],
        ['rect', { x: '46', y: '13', width: '26', height: '6', rx: '3', fill: c(a) }, []],
        ['rect', { x: '50', y: '15.2', width: '19', height: '1.6', rx: '0.8', fill: '#fff' }, []],
      ];
    case 'helix': {
      const strand = (phase) => Array.from({ length: 37 }, (_, i) => `${4 + i * 2},${f(16 + 6 * Math.sin(i * 0.7 + phase))}`).join(' ');
      return [
        ['polyline', { points: strand(0), fill: 'none', stroke: c(a), 'stroke-width': '1.6' }, []],
        ['polyline', { points: strand(Math.PI), fill: 'none', stroke: c(b), 'stroke-width': '1.6' }, []],
      ];
    }
    case 'lightning': {
      const zig = '4,16 12,11 18,19 27,12 34,20 43,13 50,18 58,10 66,19 74,15';
      return [
        ['polyline', { points: zig, fill: 'none', stroke: c(a), 'stroke-width': '2.4', 'stroke-linejoin': 'round' }, []],
        ['polyline', { points: zig, fill: 'none', stroke: '#fff', 'stroke-width': '0.8', 'stroke-linejoin': 'round' }, []],
        ...sparks(74, 15, 5, 6, a),
      ];
    }
    case 'rail':
      return [
        ['line', { x1: '4', y1: '16', x2: '73', y2: '16', stroke: c(a), 'stroke-width': '4', 'stroke-opacity': '0.5', 'stroke-linecap': 'round' }, []],
        ['line', { x1: '4', y1: '16', x2: '73', y2: '16', stroke: '#fff', 'stroke-width': '1' }, []],
        ['ellipse', { cx: '74', cy: '16', rx: '3', ry: '8', fill: 'none', stroke: c(a), 'stroke-width': '1.2' }, []],
      ];
    case 'dragon': {
      const d = 'M4,16 C14,10 22,22 32,16 S50,10 60,16 S70,21 74,16';
      return [
        ['path', { d, fill: 'none', stroke: c(a), 'stroke-width': '5', 'stroke-linecap': 'round', 'stroke-opacity': '0.85' }, []],
        ['path', { d, fill: 'none', stroke: c('FFD27A'), 'stroke-width': '1.6', 'stroke-linecap': 'round' }, []],
        ...[[40, 8], [55, 25], [68, 9], [24, 25]].map(([x, y]) => ['circle', { cx: String(x), cy: String(y), r: '1', fill: c(SPARK) }, []]),
      ];
    }
    default: // bullet: a glowing dot with a short streak behind it
      return [
        grad(id, cols, true),
        ['rect', { x: '8', y: '15.2', width: '62', height: '1.6', fill: `url(#${id})` }, []],
        ['circle', { cx: '71', cy: '16', r: '3', fill: c(cols[cols.length - 1]) }, []],
        ['circle', { cx: '71', cy: '16', r: '1.2', fill: '#fff' }, []],
      ];
  }
}

const SPLAT = 'M0,-7 C3,-7 3,-3 6,-4 C9,-5 9,0 6,1 C9,3 6,7 3,5 C2,8 -2,8 -3,5 C-6,7 -9,3 -6,1 C-9,-1 -7,-5 -4,-4 C-3,-7 -2,-7 0,-7 Z';
function paint(look) {
  const splat = (x, y, s, h) => ['path', { d: SPLAT, fill: c(h), transform: `translate(${x} ${y}) scale(${s})` }, []];
  if (look.paint === 'rainbow') return ['red', 'blue', 'green', 'yellow', 'purple'].map((k, i) => splat(10 + i * 15, i % 2 ? 19 : 13, 0.85, PAINT[k]));
  const h = PAINT[look.paint];
  if (!h) return null;
  return [splat(40, 16, 1.6, h), ['circle', { cx: '58', cy: '9', r: '1.6', fill: c(h) }, []], ['circle', { cx: '23', cy: '23', r: '1.2', fill: c(h) }, []]];
}

const RIFLE = 'M4,13 L18,11 L20,10 L58,10 L58,9 L62,9 L62,10 L76,10 L76,12 L60,12 L58,14 L46,14 L44,22 L40,22 L41,14 L32,14 L30,19 L26,19 L27,14 L20,14 L6,18 Z';
const gun = (cols, id) => [
  ...(cols.length > 1 ? [grad(id, cols)] : []),
  ['path', { d: RIFLE, fill: cols.length > 1 ? `url(#${id})` : c(cols[0]), stroke: 'rgba(0,0,0,0.45)', 'stroke-width': '0.6' }, []],
];

function grenade(cols, look, id) {
  if (!look.boom) return null; // an object grenade: its picture comes from the renders, not a drawing
  const [a, b = cols[0]] = cols;
  const fill = cols.length > 1 ? `url(#${id})` : c(a);
  const rings = look.boom === 'nova' ? [[24, 16], [19, 13], [14, 10]] : [[24, 16]];
  return [
    ...(cols.length > 1 ? [grad(id, cols)] : []),
    ['path', { d: 'M3,27 Q10,12 19,12', fill: 'none', stroke: c(a), 'stroke-width': '1.4', 'stroke-opacity': '0.6' }, []],
    ['circle', { cx: '23', cy: '12', r: '7', fill: c(b), 'fill-opacity': '0.25' }, []],
    ['circle', { cx: '23', cy: '12', r: '4.4', fill }, []],
    ['rect', { x: '21.5', y: '6', width: '3', height: '2.4', fill: '#9AA0A6' }, []],
    ...rings.map(([y, rx], i) => ['ellipse', { cx: '58', cy: String(y), rx: String(rx), ry: String(f(rx / 4)), fill: 'none', stroke: c(i % 2 ? b : a), 'stroke-width': '1.4' }, []]),
    ...(look.boom === 'sparks' ? sparks(58, 17, 9, 10, a) : []),
    ...(look.boom === 'confetti' ? confetti(58, 15, 9) : []),
  ];
}

function death(look) {
  switch (look.death) {
    case 'explode':
      return [
        ['circle', { cx: '31', cy: '19', r: '6', fill: '#6B6B6B', 'fill-opacity': '0.7' }, []],
        ['circle', { cx: '50', cy: '18', r: '6', fill: '#6B6B6B', 'fill-opacity': '0.7' }, []],
        ['circle', { cx: '40', cy: '16', r: '11', fill: c('FF6A00') }, []],
        ['circle', { cx: '40', cy: '16', r: '7', fill: c('FFB000') }, []],
        ['circle', { cx: '40', cy: '16', r: '3.5', fill: c('FFF2B0') }, []],
      ];
    case 'sparks':
      return sparks(40, 16, 12, 12);
    case 'smoke':
      return [[32, 18, 7, '8A8A8A'], [43, 13, 8, 'A0A0A0'], [51, 19, 6, '8A8A8A'], [40, 21, 6, '737373']]
        .map(([x, y, r, h]) => ['circle', { cx: String(x), cy: String(y), r: String(r), fill: c(h), 'fill-opacity': '0.85' }, []]);
    case 'confetti':
      return confetti(40, 16, 12, 22);
    default:
      return null;
  }
}

/** A point on the halo ellipse over the head, i of n. */
const halo = (i, n, rx = 15) => {
  const a = (i / n) * Math.PI * 2;
  return [f(40 + rx * Math.cos(a)), f(9 + 4 * Math.sin(a))];
};
const STAR = (x, y) => Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
  const r = i % 2 ? 1.3 : 3;
  return `${f(x + r * Math.cos(a))},${f(y + r * Math.sin(a))}`;
}).join(' ');

function unusual(look) {
  const head = [
    ['circle', { cx: '40', cy: '22', r: '6', fill: '#6F7780' }, []],
    ['path', { d: 'M26,32 C28,28 33,27.5 40,27.5 C47,27.5 52,28 54,32 Z', fill: '#6F7780' }, []],
  ];
  let fx;
  switch (look.effect) {
    case 'flames':
      fx = Array.from({ length: 7 }, (_, i) => {
        const [x, y] = halo(i, 7);
        return ['g', { transform: `translate(${x} ${y + 2})` }, [
          ['path', { d: 'M0,0 C-2.6,-2 -1.4,-5 0,-7.5 C1.4,-5 2.6,-2 0,0 Z', fill: c('FF6A1A') }, []],
          ['path', { d: 'M0,0 C-1.2,-1.2 -0.6,-3 0,-4 C0.6,-3 1.2,-1.2 0,0 Z', fill: c('FFD24A') }, []],
        ]];
      });
      break;
    case 'stars':
      fx = Array.from({ length: 5 }, (_, i) => ['polygon', { points: STAR(...halo(i, 5)), fill: c('FFD700') }, []]);
      break;
    case 'plasma':
      fx = [
        ['ellipse', { cx: '40', cy: '9', rx: '15', ry: '4', fill: 'none', stroke: c('4DA6FF'), 'stroke-width': '1.6' }, []],
        ...[0, 1, 2].map((i) => {
          const [x, y] = halo(i + 0.3, 3);
          return ['circle', { cx: String(x), cy: String(y), r: '1.8', fill: c('B8F0FF') }, []];
        }),
      ];
      break;
    case 'storm':
      fx = [[30, 2], [39, 1], [48, 2]].map(([x, y]) => ['polyline', { points: `${x},${y} ${x + 3},${y + 5} ${x},${y + 6} ${x + 3},${y + 12}`, fill: 'none', stroke: c('9CC8FF'), 'stroke-width': '1.4', 'stroke-linejoin': 'round' }, []]);
      break;
    case 'rainbow':
      fx = Array.from({ length: 12 }, (_, i) => {
        const [x, y] = halo(i, 12);
        return ['circle', { cx: String(x), cy: String(y), r: '1.6', fill: c(RAINBOW[i % RAINBOW.length]) }, []];
      });
      break;
    case 'krackle':
      fx = [
        ['ellipse', { cx: '40', cy: '9', rx: '15', ry: '4', fill: 'none', stroke: c('5CFF5C'), 'stroke-width': '3', 'stroke-opacity': '0.45' }, []],
        ...Array.from({ length: 9 }, (_, i) => {
          const [x, y] = halo(i, 9);
          return ['circle', { cx: String(x), cy: String(y), r: '1.4', fill: '#111', stroke: c('5CFF5C'), 'stroke-width': '0.6' }, []];
        }),
      ];
      break;
    default:
      return null;
  }
  return [...head, ...fx];
}

/** The drawing for an effect item, or null when it has none (models, bunny hop, an unknown look). cat = the category key. */
export function fxPreview(item, cat) {
  const look = item.look || {};
  const cols = item.colors.length ? item.colors : item.special === 'rainbow' ? RAINBOW : [];
  const id = `fx-${item.id || cat}`;
  let body = null;
  if (cat === 'trail' && cols.length) body = trail(cols, id);
  else if (cat === 'tracer' && cols.length) body = tracer(cols, look.style, id);
  else if (cat === 'paint') body = paint(look);
  else if (cat === 'gun' && cols.length) body = gun(cols, id);
  else if (cat === 'grenade') body = grenade(cols.length ? cols : ['FFFFFF'], look, id);
  else if (cat === 'death') body = death(look);
  else if (cat === 'unusual') body = unusual(look);
  if (!body) return null;
  return ['svg', { class: 'shop-fx', viewBox: '0 0 80 32', width: '80', height: '32', 'aria-hidden': 'true', focusable: 'false' }, body];
}
