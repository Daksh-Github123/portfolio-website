// Building blocks for the blueprint look: tinted photo prints, taped notes, pen lines, icons and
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

// link: true when the photo sits inside a link. Then hover and focus show the real colours and a tap
// follows the link. Otherwise the photo is a button, so a tap or the keyboard can show them.
export function photoPrint(key, p, { curl = 1, cls = '', sizes = '(min-width: 1100px) 600px, 92vw', eager = false, link = false, caption = true } = {}) {
  const inner = `${img(key, p, { sizes, eager })}<svg class="print-edge" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><path d="${CURLS[curl - 1]}"/></svg>`;
  const style = `style="--clip:url(#curl-${curl});--ar:${p.w}/${p.h}"`;
  const box = link
    ? `<span class="print-photo" ${style}>${inner}</span>`
    : `<button class="print-photo" type="button" aria-pressed="false" ${style}>${inner}<span class="visually-hidden">Show in full colour</span></button>`;
  const cap = caption ? `<figcaption>${esc(p.label)}<span>${esc(p.date)}</span></figcaption>` : '';
  const tag = link ? 'span' : 'figure';
  return `<${tag} class="print ${cls}">${box}${cap}</${tag}>`;
}

// ---------- Taped notes ----------

export const stickyNote = (body, { tag = 'div', cls = '', tilt = -1, tape = 50, attrs = '' } = {}) =>
  `<${tag} class="note ${cls}" style="--tilt:${tilt}deg;--tape-x:${tape}%"${attrs ? ` ${attrs}` : ''}>${body}</${tag}>`;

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

// ---------- The Orca, cut out of its photo and fading into its own tracing ----------

const STEP = 20; // size of one pixel block, in cut-out pixels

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
  if (s.poly) return inPoly(s.poly, x, y) && !(s.holes || []).some((h) => inPoly(h, x, y));
  if (s.line) return nearLine(s.line, s.w, x, y);
  const [cx, cy, a, b] = s.ellipse;
  return ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
};

export function orcaCutout(trace, p) {
  const [x0, y0, x1, y1] = trace.crop;
  const w = x1 - x0;
  const h = y1 - y0;
  const rows = Math.ceil(h / STEP);
  // The photo ends in steps running down and to the left; right of them only the tracing is left.
  const edge = Array.from({ length: rows }, (_, r) => 900 - Math.floor((r + 1) / 2) * STEP);

  const clip = ['0% 0%'];
  edge.forEach((x, r) => {
    const px = ((x / w) * 100).toFixed(2);
    clip.push(`${px}% ${(((r * STEP) / h) * 100).toFixed(2)}%`, `${px}% ${Math.min(100, (((r + 1) * STEP) / h) * 100).toFixed(2)}%`);
  });
  clip.push('0% 100%');

  const onRobot = (x, y) => trace.shapes.some((s) => covers(s, x + x0, y + y0));
  const blocks = edge
    .flatMap((x, r) =>
      [[-1, 0.95], [0, 0.55], [-2, 0.4], [1, 0.22]].map(([dx, o], i) => {
        const bx = x + dx * STEP;
        const by = r * STEP;
        const hit = [0.2, 0.5, 0.8].some((f) => [0.2, 0.5, 0.8].some((g) => onRobot(x - STEP * (f + 0.2), by + STEP * g)));
        return hit && (i < 2 || (r + i) % 2) ? `<rect x="${bx}" y="${by}" width="${STEP}" height="${STEP}" opacity="${o}"/>` : '';
      })
    )
    .join('');

  const pt = ([x, y]) => `${x - x0} ${y - y0}`;
  const closed = (pts) => `M${pts.map(pt).join('L')}Z`;
  const outline = (s) => {
    if (s.poly) return [s.poly, ...(s.holes || [])].map(closed).join('');
    if (s.line) return `M${s.line.map(pt).join('L')}`;
    const [cx, cy, a, b] = s.ellipse;
    return `M${cx - a - x0} ${cy - y0}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0`;
  };
  const rest = `M${edge.map((x, r) => `${x} ${r * STEP}V${Math.min(h, (r + 1) * STEP)}`).join('H').replace(/H(\d+) \d+V/g, 'H$1V')}H${w}V0Z`;
  const plate = trace.shapes.find((s) => s.id === 'plateL');

  return `
      <figure class="cut">
        <button class="cut-photo" type="button" aria-pressed="false" style="clip-path:polygon(${clip.join(',')})">${img('orca-cutout', p, { sizes: '(min-width: 1100px) 720px, 94vw', eager: true })}<span class="visually-hidden">Show in full colour</span></button>
        <svg class="cut-lines" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">
          <clipPath id="cut-rest"><path d="${rest}"/></clipPath>
          <path class="cut-red" d="${closed(plate.poly)}" transform="translate(-7 5)"/>
          <g class="cut-trace" clip-path="url(#cut-rest)">${trace.shapes.map((s) => `<path d="${outline(s)}"/>`).join('')}</g>
          <g class="cut-blocks">${blocks}</g>
        </svg>
        <figcaption>${esc(p.label)}<span>${esc(p.date)}</span></figcaption>
      </figure>`;
}
