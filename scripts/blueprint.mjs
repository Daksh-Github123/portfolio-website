// Building blocks for the blueprint look: photo prints, taped notes, handwriting, pen lines, icons and
// the home page's cut-out of The Orca. Pure functions that return HTML strings.

export const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- Photo prints ----------

// Slightly curled photo edges, in 0–1 units so one path fits every photo shape.
const CURLS = [
  'M.012 .022C.3 .004 .68 .03 .99 .004C.978 .3 1 .66 .978 .986C.7 .968 .32 1 .008 .978C.022 .66 -.004 .34 .012 .022Z',
  'M.004 .01C.32 .032 .72 .006 .982 .026C1 .34 .972 .7 .994 .98C.66 1 .34 .966 .02 .994C.002 .7 .024 .3 .004 .01Z',
  'M.02 .004C.36 .024 .66 .002 .996 .018C.98 .34 .992 .68 .984 .996C.68 .972 .3 .99 .004 .972C.016 .66 .008 .32 .02 .004Z',
];

export const svgDefs = `
<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>${CURLS.map(
  (p, i) => `<clipPath id="curl-${i + 1}" clipPathUnits="objectBoundingBox"><path d="${p}"/></clipPath>`
).join('')}</defs></svg>`;

const img = (key, p, { sizes, eager }) =>
  `<img src="/assets/photos/${key}.webp" srcset="/assets/photos/${key}-s.webp ${p.sw}w, /assets/photos/${key}.webp ${p.w}w" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

// main.js draws a pen line round the photo when it is pointed at (or, on touch screens, when it is mid-screen).
// link: true when the photo sits inside a link; the line then also answers to the link's keyboard focus.
export function photoPrint(key, p, { curl = 1, cls = '', sizes = '(min-width: 1100px) 600px, 92vw', eager = false, link = false, caption = true } = {}) {
  const box = `<span class="print-photo" data-circle style="--ar:${p.w}/${p.h}"><span class="print-paper" style="clip-path:url(#curl-${curl})">${img(key, p, { sizes, eager })}</span></span>`;
  const cap = caption ? `<figcaption>${esc(p.label)}<span>${esc(p.date)}</span></figcaption>` : '';
  const tag = link ? 'span' : 'figure';
  return `<${tag} class="print ${cls}">${box}${cap}</${tag}>`;
}

// ---------- Taped notes ----------

// Three layers, so the paper can come down first, its shadow can close up under it, and the tape can follow.
export const stickyNote = (body, { tag = 'div', cls = '', tilt = -1, tape = 50, attrs = '' } = {}) => {
  const inner = tag === 'span' ? 'span' : 'div';
  return `<${tag} class="note ${cls}" style="--tilt:${tilt}deg;--tape-x:${tape}%"${attrs ? ` ${attrs}` : ''}><span class="note-shadow"></span><${inner} class="note-paper">${body}</${inner}><span class="note-tape"></span></${tag}>`;
};

// ---------- Handwriting ----------

// Plain text in the handwriting font. main.js writes it stroke by stroke as the reader scrolls.
export const handwritten = (text, cls = '') => `<p class="hand ${cls}" data-write>${esc(text.replace(/(\w)-(?=\w)/g, '$1-\u2060'))}</p>`; // word joiner: no line break at a hyphen

// ---------- Pen lines ----------

// paths: SVG path data drawn in order when the line scrolls into view.
export const penLine = (viewBox, paths, cls = '', { stretch = false } = {}) =>
  `<svg class="pen ${cls}" viewBox="${viewBox}"${stretch ? ' preserveAspectRatio="none"' : ''} data-draw aria-hidden="true" focusable="false">${paths
    .map((p, i) => `<path pathLength="1" style="--i:${i}" d="${p}"/>`)
    .join('')}</svg>`;

export const downArrow = (cls = '') => penLine('0 0 60 110', ['M34 4C22 34 44 56 30 102', 'M16 86L30 104L42 84'], `pen-down ${cls}`);

// ---------- Icons (one stroke weight, drawn here) ----------

const icon = (d) => `<svg class="icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
export const icons = {
  external: icon('M6 3.5H3.5v9h9V10M9 3h4v4M13 3L7.5 8.5'),
  next: icon('M2.5 8h11M9 3.5L13.5 8L9 12.5'),
  file: icon('M4 2h5l3 3v9H4zM9 2v3h3M6 8.5h4M6 11h4'),
  chevron: icon('M3 6l5 5l5-5'),
};

// ---------- The Orca, cut out of its photo ----------

const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const nearLine = (pts, w, x, y) =>
  pts.slice(1).some(([bx, by], i) => {
    const [ax, ay] = pts[i];
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2));
    return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) <= w / 2;
  });
const covers = (s, x, y) => {
  if (s.poly) return inPoly(s.poly, x, y);
  if (s.line) return nearLine(s.line, s.w, x, y);
  const [cx, cy, a, b] = s.ellipse;
  return ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
};

// A loose line round the robot: from its centre, look outwards in every direction for its furthest part,
// then ease those distances into one smooth loop. Points are fractions of the cut-out's size.
function outlineLoop(trace, w, h) {
  const [x0, y0] = trace.crop;
  const TURNS = 120;
  const reach = Array.from({ length: TURNS }, (_, i) => {
    const t = (i / TURNS) * 2 * Math.PI;
    for (let r = 660; r > 0; r -= 3) {
      const x = w / 2 + r * Math.cos(t);
      const y = h / 2 + r * Math.sin(t);
      if (trace.shapes.some((s) => covers(s, x + x0, y + y0))) return r;
    }
    return 0;
  });
  const around = (list, i, k) => Array.from({ length: 2 * k + 1 }, (_, j) => list[(i + j - k + TURNS) % TURNS]);
  const wide = reach.map((_, i) => Math.max(...around(reach, i, 4)));
  const soft = wide.map((_, i) => around(wide, i, 4).reduce((a, b) => a + b, 0) / 9 + 14);
  return soft
    .map((r, i) => [r, (i / TURNS) * 2 * Math.PI])
    .filter((_, i) => i % 3 === 0)
    .map(([r, t]) => `${(0.5 + (r * Math.cos(t)) / w).toFixed(3)},${(0.5 + (r * Math.sin(t)) / h).toFixed(3)}`)
    .join(' ');
}

export function orcaCutout(trace, p) {
  const [x0, y0, x1, y1] = trace.crop;
  return `
      <figure class="cut">
        <span class="cut-photo" data-circle="${outlineLoop(trace, x1 - x0, y1 - y0)}">${img('orca-cutout', p, { sizes: '(min-width: 1100px) 720px, 94vw', eager: true })}</span>
        <figcaption>${esc(p.label)}<span>${esc(p.date)}</span></figcaption>
      </figure>`;
}
