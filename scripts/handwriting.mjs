// Turns each letter of the handwriting font into the pen strokes that would write it, and saves them to
// public/js/strokes.js. main.js uses them to write text on the page as the reader scrolls.
//
// The font is close to one line thick, so the middle line of each letter is the path of the pen:
// draw the letter large, thin it to one pixel, then walk that line from end to end.
//
// Usage: CHROMIUM_PATH=<chrome> node scripts/handwriting.mjs   (only needed if the font changes)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const font = readFileSync(join(root, 'public/fonts/architects-daughter-latin-400-normal.woff2')).toString('base64');
const CHARS = [...Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)), '–', '’', '“', '”', 'é', '·'];

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:H;src:url(data:font/woff2;base64,${font})}</style><p style="font-family:H">a</p>`);
await page.evaluate(() => document.fonts.load('300px H'));

const glyphs = await page.evaluate(trace, CHARS);
await browser.close();

const out = `/* Pen strokes for the handwriting font, made by scripts/handwriting.mjs. Units: 1/1000 of the font size. */\nwindow.STROKES=${JSON.stringify(glyphs)};\n`;
writeFileSync(join(root, 'public/js/strokes.js'), out);
console.log(`${Object.keys(glyphs).length} letters, ${Math.round(out.length / 1024)} KB`);

function trace(chars) {
  const EM = 300, W = 560, H = 560, OX = 120, OY = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const at = (x, y) => y * W + x;
  const AROUND = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const result = {};

  for (const ch of chars) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#000'; ctx.font = `${EM}px H`; ctx.fillText(ch, OX, OY);
    const px = ctx.getImageData(0, 0, W, H).data;
    const ink = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) ink[i] = px[i * 4] < 128 ? 1 : 0;

    // Distance from each ink pixel to the edge of the letter: half the pen width.
    const depth = new Float32Array(W * H).fill(0);
    for (let i = 0; i < W * H; i++) depth[i] = ink[i] ? 1e6 : 0;
    const relax = (i, j, c) => { if (depth[j] + c < depth[i]) depth[i] = depth[j] + c; };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = at(x, y); relax(i, i - 1, 1); relax(i, i - W, 1); relax(i, i - W - 1, 1.414); relax(i, i - W + 1, 1.414); }
    for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = at(x, y); relax(i, i + 1, 1); relax(i, i + W, 1); relax(i, i + W + 1, 1.414); relax(i, i + W - 1, 1.414); }

    // Zhang-Suen thinning.
    const thin = ink.slice();
    for (let changed = true; changed; ) {
      changed = false;
      for (const pass of [0, 1]) {
        const drop = [];
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          if (!thin[at(x, y)]) continue;
          const n = AROUND.map(([dx, dy]) => thin[at(x + dx, y + dy)]);
          const count = n.reduce((a, b) => a + b, 0);
          if (count < 2 || count > 6) continue;
          let turns = 0;
          for (let k = 0; k < 8; k++) if (!n[k] && n[(k + 1) % 8]) turns++;
          if (turns !== 1) continue;
          if (pass === 0 ? n[0] * n[2] * n[4] || n[2] * n[4] * n[6] : n[0] * n[2] * n[6] || n[0] * n[4] * n[6]) continue;
          drop.push(at(x, y));
        }
        if (drop.length) changed = true;
        drop.forEach((i) => { thin[i] = 0; });
      }
    }

    // The thin line as a graph: pixels joined to their neighbours, without the diagonal short cuts at corners.
    const pts = [];
    const id = new Map();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (thin[at(x, y)]) { id.set(at(x, y), pts.length); pts.push([x, y]); }
    if (!pts.length) continue;
    const links = pts.map(([x, y]) => AROUND.filter(([dx, dy]) => {
      if (!thin[at(x + dx, y + dy)]) return false;
      return !(dx && dy && (thin[at(x + dx, y)] || thin[at(x, y + dy)]));
    }).map(([dx, dy]) => id.get(at(x + dx, y + dy))));

    // Edges: runs of pixels between ends and junctions.
    const isNode = (i) => links[i].length !== 2;
    let edges = [];
    const used = new Set();
    const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    const walk = (from, next) => {
      const run = [from]; let prev = from, cur = next;
      used.add(key(prev, cur));
      for (;;) {
        run.push(cur);
        if (isNode(cur) || cur === from) break;
        const go = links[cur].find((n) => n !== prev && !used.has(key(cur, n)));
        if (go === undefined) break;
        used.add(key(cur, go)); prev = cur; cur = go;
      }
      return run;
    };
    pts.forEach((_, i) => { if (isNode(i)) links[i].forEach((n) => { if (!used.has(key(i, n))) edges.push(walk(i, n)); }); });
    pts.forEach((_, i) => { if (!isNode(i)) links[i].forEach((n) => { if (!used.has(key(i, n))) edges.push(walk(i, n)); }); });
    pts.forEach((_, i) => { if (!links[i].length) edges.push([i]); });
    edges = edges.map((run) => run.map((i) => pts[i]));

    // Junctions a few pixels apart are one crossing. Give every edge end the id of its crossing.
    const ends = [];
    const nodeOf = (p) => {
      let n = ends.findIndex((e) => dist(e.p, p) < 9);
      if (n < 0) { ends.push({ p }); n = ends.length - 1; }
      return n;
    };
    const len = (run) => run.slice(1).reduce((s, p, i) => s + dist(p, run[i]), 0);
    let graph = edges.map((run) => ({ run, a: nodeOf(run[0]), b: nodeOf(run[run.length - 1]), n: len(run) })).filter((e, _, all) => {
      // Drop specks at a crossing, but keep a speck that stands alone: that is a dot.
      const alone = all.every((o) => o === e || (o.a !== e.a && o.b !== e.a));
      return alone || !(e.a === e.b && e.n > 0 && e.n < 14);
    });
    const degree = (n) => graph.reduce((s, e) => s + (e.a === n) + (e.b === n), 0);

    // Thinning leaves short whiskers at corners; drop those no longer than the pen is wide.
    for (let again = true; again; ) {
      again = false;
      for (const e of graph) {
        const loose = degree(e.a) === 1 ? e.b : degree(e.b) === 1 ? e.a : -1;
        if (loose < 0 || degree(loose) < 3) continue;
        const [x, y] = ends[loose].p;
        if (e.n < depth[at(x, y)] * 1.35) { graph = graph.filter((o) => o !== e); again = true; break; }
      }
    }

    // Join edges into strokes: at a crossing the pen carries on in the straightest direction.
    const heading = (run, atEnd) => {
      const p = atEnd ? run.slice(-16) : run.slice(0, 16);
      return Math.atan2(p[p.length - 1][1] - p[0][1], p[p.length - 1][0] - p[0][0]);
    };
    const left = new Set(graph);
    const strokes = [];
    while (left.size) {
      const all = [...left];
      const degLeft = (n) => all.reduce((s, e) => s + (e.a === n) + (e.b === n), 0);
      // Start at a loose end if there is one, highest and furthest left first; else at the top of a loop.
      const starts = all.flatMap((e) => [[e, false, e.run[0], degLeft(e.a)], [e, true, e.run[e.run.length - 1], degLeft(e.b)]]);
      const loose = starts.filter((s) => s[3] === 1);
      const pick = (loose.length ? loose : starts).sort((s, t) => s[2][1] + s[2][0] * 0.55 - (t[2][1] + t[2][0] * 0.55))[0];
      let [edge, flip] = pick;
      let run = [];
      while (edge) {
        left.delete(edge);
        const part = flip ? [...edge.run].reverse() : edge.run;
        run = run.concat(run.length ? part.slice(1) : part);
        const node = flip ? edge.a : edge.b;
        const dir = heading(run, true);
        let best = null;
        for (const e of left) for (const f of [false, true]) {
          if ((f ? e.b : e.a) !== node) continue;
          const h = heading(f ? [...e.run].reverse() : e.run, false);
          const turn = Math.abs(Math.atan2(Math.sin(h - dir), Math.cos(h - dir)));
          if (turn < 1.15 && (!best || turn < best.turn)) best = { e, f, turn };
        }
        edge = best && best.e; flip = best && best.f;
      }
      strokes.push(run);
    }

    // People start a stroke at its top, or at its left if it runs across.
    const tidy = strokes.map((run) => {
      const [p, q] = [run[0], run[run.length - 1]];
      const closed = dist(p, q) < 12 && run.length > 40;
      const across = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]) * 2.2;
      let r = !closed && (across ? q[0] < p[0] : q[1] < p[1] - 4) ? [...run].reverse() : run;
      if (closed) {
        // Loops start at the top and go anticlockwise.
        const top = r.reduce((m, s, i) => (s[1] < r[m][1] ? i : m), 0);
        r = [...r.slice(top), ...r.slice(1, top + 1)];
        const area = r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
        if (area > 0) r.reverse();
      }
      return r;
    });

    // Smooth out the pixel steps, then keep only the points the curve needs.
    const smooth = (run) => {
      if (run.length < 6) return run;
      const out = run.map((p, i) => {
        const k = Math.min(7, i, run.length - 1 - i);
        let x = 0, y = 0, w = 0;
        for (let j = -k; j <= k; j++) { const g = Math.exp(-(j * j) / 18); x += run[i + j][0] * g; y += run[i + j][1] * g; w += g; }
        return [x / w, y / w];
      });
      return out;
    };
    const simplify = (run, tol) => {
      if (run.length < 3) return run;
      const [a, b] = [run[0], run[run.length - 1]];
      const l = dist(a, b);
      let far = 0, m = 0;
      run.forEach((p, i) => { const h = l < 1 ? dist(p, a) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l; if (h > far) { far = h; m = i; } });
      return far <= tol ? [a, b] : [...simplify(run.slice(0, m + 1), tol).slice(0, -1), ...simplify(run.slice(m), tol)];
    };

    const widths = pts.map(([x, y]) => depth[at(x, y)]).sort((p, q) => p - q);
    const unit = ([x, y]) => [Math.round(((x + 0.5 - OX) / EM) * 1000), Math.round(((y + 0.5 - OY) / EM) * 1000)];
    // Dots and other small marks come last, as in real writing.
    const isDot = (r) => len(r) < 14;
    const body = tidy.filter((r) => !isDot(r));
    const dots = tidy.filter(isDot).map((r) => (r.length > 1 ? r : [r[0], [r[0][0] + 1, r[0][1] + 1]]));
    result[ch] = [
      Math.round(((widths[Math.floor(widths.length / 2)] * 2 - 0.6) / EM) * 1000),
      ...[...body, ...dots].map((r) => simplify(smooth(r), 0.55).map(unit).flat()),
    ];
  }
  return result;
}
