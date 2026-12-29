// Renders the home, portfolio, project, technical and resume pages into public/
// from data/resume.json (the single source of truth).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { esc, svgDefs, photoPrint, stickyNote, penLine, downArrow, icons, orcaCutout } from './blueprint.mjs';

// true: the portfolio wall links to the six project pages. false: it links to Technical Projects
// and the project pages are not built.
const projectPagesLive = false;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = JSON.parse(readFileSync(join(root, 'data', 'resume.json'), 'utf8'));
const trace = JSON.parse(readFileSync(join(root, 'data', 'orca-trace.json'), 'utf8'));

// Inline markup: **bold** only.
const md = (s = '') => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const pdfHref = `/${d.meta.pdfFile}`;
const print = (key, opts) => photoPrint(key, d.photos[key], opts);

// ---------- Shared page chrome ----------

const head = (title, description) => `<!DOCTYPE html>
<html lang="en" data-theme="blueprint">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#0a12f0">
  <script>document.documentElement.classList.add('js');try{if(localStorage.getItem('sheet')==='paper'){document.documentElement.dataset.theme='paper';document.querySelector('meta[name=theme-color]').content='#ffffff';}}catch(e){}</script>
  <link rel="preload" href="/fonts/archivo-latin-variable.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/ibm-plex-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/css/styles.css">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='%230a12f0' d='M0 0h32v32H0z'/%3E%3Cpath fill='none' stroke='%23fff' stroke-width='3' d='M10 7v18h5a8 9 0 0 0 0-18z'/%3E%3Cpath stroke='%23fff' stroke-opacity='.5' d='M0 16h32M16 0v32'/%3E%3C/svg%3E">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${svgDefs}
`;

// page: 'home' | 'portfolio' | 'project' | 'technical'. On home, in-page links are #anchors; elsewhere they point back to /.
const nav = (page) => {
  const home = page === 'home' ? '' : '/';
  const links = [
    [`${home}#projects`, 'Projects'],
    ['/portfolio/', 'Portfolio'],
    ['/technical/', 'Technical Projects'],
    [`${home}#leadership`, 'Leadership'],
    [`${home}#academics`, 'Academics'],
    [`${home}#honors`, 'Honors'],
  ];
  return `
<nav class="nav" aria-label="Main">
  <div class="nav-inner">
    <a class="nav-brand" href="${page === 'home' ? '#top' : '/'}">${esc(d.person.name)}</a>
    <button class="nav-toggle" id="navToggle" aria-label="Menu" aria-expanded="false" aria-controls="navLinks">Menu</button>
    <div class="nav-links" id="navLinks">${links
      .map(([href, label]) => {
        const here = `/${page}/` === href;
        const active = here || (page === 'project' && href === '/portfolio/');
        return `
      <a href="${href}"${active ? ' class="active"' : ''}${here ? ' aria-current="page"' : ''}>${label}</a>`;
      })
      .join('')}
    </div>
    <div class="nav-actions">
      <button class="theme-toggle" id="themeToggle" type="button" aria-label="Switch to the white paper version">Paper</button>
      <a class="btn btn-primary btn-sm" href="${pdfHref}" download>Resume<span class="hide-sm"> (PDF)</span></a>
    </div>
  </div>
</nav>
`;
};

const footer = `
<footer class="footer">
  <div class="wrap">
    <div class="footer-links">
      <a href="mailto:${esc(d.person.email)}">${esc(d.person.email)}</a>
      <a href="${esc(d.person.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>
      <a href="${esc(d.person.teamSite)}" target="_blank" rel="noopener">The Orcas (website)</a>
      <a href="${esc(d.person.teamPage)}" target="_blank" rel="noopener">The Orcas (LinkedIn team page)</a>
      <a href="/portfolio/">Portfolio</a>
      <a href="/technical/">Technical Projects</a>
      <a href="/resume/">Resume (web version)</a>
    </div>
    <p>Last updated: ${esc(d.meta.lastUpdated)}</p>
  </div>
</footer>

<script src="/js/main.js" defer></script>
</body>
</html>
`;

const evidence = (items = []) =>
  items.length
    ? `<div class="evidence">${items
        .map((e) => {
          const ext = e.external || e.cert ? ' target="_blank" rel="noopener"' : '';
          return `<a class="chip" href="${esc(e.href)}"${ext}>${e.cert ? `${icons.file}<span class="visually-hidden">Certificate: </span>` : ''}${esc(e.label)}${e.external ? icons.external : ''}</a>`;
        })
        .join('')}</div>`
    : '';

// ---------- Home page ----------

const techLink = (p) =>
  p.technical ? `<a class="tech-link" href="/technical/#${esc(p.technical)}">Technical details ${icons.next}</a>` : '';
const bulletList = (items) => `<ul class="bullets">${items.map((b) => `<li>${md(b)}</li>`).join('')}</ul>`;

// Title block and body shared by the photo feature, the notes and the compact list.
const itemHead = (x) => `
            <header class="item-head">
              <h3>${esc(x.title)}</h3>
              ${x.dates ? `<p class="dates">${esc(x.dates)}</p>` : ''}
              ${x.org ? `<p class="org">${esc(x.org)}</p>` : ''}
              ${x.role ? `<p class="role">${esc(x.role)}</p>` : ''}
            </header>`;
const itemBody = (x) => `
            <div class="item-body">
              ${x.result ? `<p class="result">${md(x.result)}</p>` : ''}
              ${bulletList(x.bullets)}
              ${x.spec ? `<p class="spec">${esc(x.spec)}</p>` : ''}
              ${evidence(x.evidence)}
              ${techLink(x)}
            </div>`;

const featureProject = (p, photoKey) => `
        <article class="feature" id="${esc(p.id)}">
          ${print(photoKey, { cls: 'feature-photo', curl: 2, sizes: '(min-width: 1100px) 800px, 94vw' })}
          <div class="feature-text">${itemHead(p)}${itemBody(p)}
          </div>
        </article>`;
const noteItem = (x, opts) => `
        ${stickyNote(`${itemHead(x)}${itemBody(x)}
        `, { tag: 'article', attrs: `id="${esc(x.id)}"`, ...opts })}`;
const rowItem = (x) => `
          <article class="row" id="${esc(x.id)}">${itemHead(x)}${itemBody(x)}
          </article>`;

const section = (id, title, body, { collapsible = false } = {}) =>
  collapsible
    ? `
  <section id="${id}" class="section">
    <details class="collapsible" open>
      <summary class="section-head"><h2>${esc(title)}</h2><span class="fold">${icons.chevron}</span></summary>
      <div class="collapsible-body">${body}
      </div>
    </details>
  </section>`
    : `
  <section id="${id}" class="section">
    <div class="section-head"><h2>${esc(title)}</h2></div>${body}
  </section>`;

// Wrap an approximate amount (~120, ~$600) so main.js can roll it up. Years are left alone.
const rolling = (key) => esc(key).replace(/(?<=~\$?)(\d+)$/, '<span class="roll" data-roll="$1">$1</span>');

const flagships = d.projects.filter((p) => p.flagship);
const moreProjects = d.projects.filter((p) => !p.flagship);
const a = d.academics;

const academicsBody = `
    <dl class="facts-list calm">
      <div><dt>School</dt><dd>${esc(a.school)}</dd></div>
      <div><dt>Current courses (Grade 12)</dt><dd>${esc(a.current)}</dd></div>
      <div><dt>${esc(a.asLevel.label)}</dt><dd>${a.asLevel.results
        .map(([s, g]) => `${esc(s)} <span class="grade">${esc(g)}</span>`)
        .join(', ')}<span class="aside">${esc(a.asLevel.note)}</span></dd></div>
      <div><dt>${esc(a.igcse.label)}</dt><dd>${a.igcse.groups
        .map(([g, s]) => `<span class="grade">${esc(g)}</span> ${esc(s)}`)
        .join('<br>')}<span class="aside">${esc(a.igcse.note)}</span></dd></div>
      <div><dt>SAT</dt><dd><span class="grade">${esc(a.sat.score)}</span> (${esc(a.sat.detail)})${a.sat.siteNote ? `<span class="aside">${esc(a.sat.siteNote)}</span>` : ''}</dd></div>
      <div><dt>${esc(a.ap.label)}</dt><dd><span class="grade">${esc(a.ap.score)}</span><span class="aside">${esc(a.ap.note)}</span></dd></div>
    </dl>`;

const honorsBody = `
    <ol class="honors calm">${d.honors
      .map(
        (h) => `
      <li><span class="honor-text">${esc(h.text)}${
          h.cert ? ` <a class="chip" href="${esc(h.cert)}" target="_blank" rel="noopener">${icons.file}Certificate</a>` : ''
        }</span><span class="dates">${esc(h.year)}</span></li>`
      )
      .join('')}
    </ol>`;

const [firstName, lastName] = d.person.name.split(' ');

const site = `${head(`${d.person.name} | Mechanical Engineering Portfolio`, d.person.identity)}${nav('home')}
<header class="hero" id="top">
  <div class="stage">
    <div class="stage-art">
      <h1 class="name"><span class="name-a"><span>${esc(firstName)}</span></span> <span class="name-b"><span>${esc(lastName)}</span></span></h1>${orcaCutout(trace, d.photos['orca-cutout'])}
    </div>
    <div class="intro">
      <p class="identity">${esc(d.person.identity)}</p>
      <p class="bio">${esc(d.person.bio)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${pdfHref}" download>Download resume (PDF)</a>
        <a class="btn btn-secondary" href="#projects">View projects</a>
      </div>
      ${downArrow('only-small')}
    </div>
    <div class="hero-prints">
      ${print('leviathan-mark-2-underwater', { cls: 'hp-1', curl: 1, sizes: '(min-width: 1100px) 310px, 92vw' })}
      ${print('profiling-float', { cls: 'hp-2', curl: 2, sizes: '(min-width: 1100px) 170px, 44vw' })}
      ${print('huayra-top', { cls: 'hp-3', curl: 3, sizes: '(min-width: 1100px) 270px, 50vw' })}
    </div>
    ${penLine('0 0 1240 830', [
      'M857 135L919 146',
      'M172 332L258 296',
      'M962 300H1000',
      'M500 354a104 104 0 1 0 208 0a104 104 0 1 0 -208 0',
      'M604 226V268M604 440V482',
      'M889 504V650',
    ], 'hero-lines')}
  </div>
</header>

<main id="main" class="wrap">
  <ul class="facts">${d.headlineFacts
    .map((f, i) => {
      const body = `<span class="fact-key">${rolling(f.key)}</span> <span class="fact-text">${esc(f.text)}</span>`;
      return i === 0
        ? `
    <li class="award">${body}</li>`
        : `
    ${stickyNote(body, { tag: 'li', cls: `note-hand fact fact-${i}`, tilt: [-2.2, 1.4, -1][i - 1], tape: [42, 60, 34][i - 1] })}`;
    })
    .join('')}
  </ul>
${downArrow('to-section')}
${section(
  'projects',
  'Projects',
  `
      ${featureProject(flagships[0], 'orca-pool')}
      <div class="note-pair">${noteItem(flagships[1], { cls: 'note-long', tilt: -0.8, tape: 24 })}${noteItem(flagships[2], { cls: 'note-long note-drop', tilt: 1.1, tape: 62 })}
      </div>
      <h3 class="subhead">More engineering &amp; research</h3>
      <div class="rows calm">${moreProjects.map(rowItem).join('')}
      </div>
      <p class="more"><a class="btn btn-secondary" href="/portfolio/">See the portfolio ${icons.next}</a></p>`,
  { collapsible: true }
)}
${downArrow('to-section')}
${section(
  'leadership',
  'Leadership & Service',
  `
      <div class="note-trio">${d.leadership.map((x, i) => noteItem(x, { cls: 'note-long', tilt: [0.9, -1.2, 1.6][i], tape: [56, 30, 48][i] })).join('')}
      </div>`,
  { collapsible: true }
)}
${section(
  'activities',
  'Other Activities',
  `
      <div class="rows calm">${d.activities.map(rowItem).join('')}
      <p class="interests"><strong>Interests:</strong> ${esc(d.interests)}</p>
      </div>`,
  { collapsible: true }
)}
${section('academics', 'Academics', academicsBody)}
${section('honors', 'Honors & Awards', honorsBody)}
</main>
${footer}`;

// ---------- Portfolio wall and project pages ----------

const projectHref = (p) => (projectPagesLive ? `/portfolio/${p.slug}/` : `/technical/#${p.technicalId}`);

const wallTile = (p, i) => {
  const text = `<span class="tile-line">${esc(p.line)}</span>`;
  const visual = p.photo
    ? print(p.photo, { link: true, curl: (i % 3) + 1, sizes: '(min-width: 1100px) 760px, 94vw' })
    : stickyNote(text, { tag: 'span', cls: 'note-hand tile-note', tilt: i ? 2 : -2, tape: i ? 60 : 38 });
  return `
    <li class="tile tile-${esc(p.slug)}"><a href="${esc(projectHref(p))}">
      ${visual}
      <div class="tile-text"><h2>${esc(p.name)}</h2><span class="tile-meta">${esc(p.years)}, ${esc(p.role)}</span>${p.photo ? text : ''}</div>
    </a></li>`;
};

const portfolioWall = `${head(`Portfolio | ${d.person.name}`, 'Six robotics and engineering projects by Daksh Singh.')}${nav('portfolio')}
<main id="main" class="wrap wall-page">
  <h1 class="page-title">Portfolio</h1>
  <div class="wall-wrap">
    ${penLine('0 0 100 100', ['M31 13C32 11 33 10.500 35 10', 'M62 33.500C60 38 55 38 48 41', 'M48 49H52', 'M62 67.500C58 73 50 71 40 75.500', 'M40 80C44 82.500 48 82 52 80'], 'wall-lines', { stretch: true })}
    <ol class="wall">${d.portfolio.map(wallTile).join('')}
    </ol>
  </div>
</main>
${footer}`;

const projectPlaceholder = (p, i) => `${head(`${p.name} | ${d.person.name}`, p.line)}${nav('project')}
<main id="main" class="wrap project">
  <p class="back"><a href="/portfolio/">All projects</a></p>
  <h1 class="page-title">${esc(p.name)}</h1>
  <div class="project-body">
    ${p.photo
      ? print(p.photo, { cls: 'project-photo', curl: (i % 3) + 1, eager: true, sizes: '(min-width: 1100px) 760px, 94vw' })
      : stickyNote(`<p>${esc(p.line)}</p>`, { cls: 'note-hand project-note', tilt: -1.8, tape: 40 })}
    <div class="project-side">
      <dl class="project-facts calm"><div><dt>Year</dt><dd>${esc(p.years)}</dd></div><div><dt>Role</dt><dd>${esc(p.role)}</dd></div></dl>
      ${p.photo ? `<p class="project-line calm">${esc(p.line)}</p>` : ''}
      ${stickyNote(`<p>Full page in progress</p><p><a href="/technical/#${esc(p.technicalId)}">See the details on Technical Projects ${icons.next}</a></p>`, { cls: 'note-hand progress', tilt: 1.6, tape: 58 })}
    </div>
  </div>
</main>
${footer}`;

// ---------- System diagrams (inline SVG, horizontal + vertical layouts) ----------

const LABEL_CH = 7.6; // approx px per char, 13px semibold
const SUB_CH = 6.7; // approx px per char, 11px mono
const boxSize = (n) => ({
  w: Math.max(96, Math.ceil(Math.max(n.label.length * LABEL_CH, (n.sub || '').length * SUB_CH)) + 28),
  h: n.sub ? 52 : 38,
});
const boxSvg = (n, x, y, w, h) => {
  const cx = x + w / 2;
  return `<rect class="dg-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>` +
    `<text class="dg-label" x="${cx}" y="${n.sub ? y + 21 : y + h / 2 + 4.5}" text-anchor="middle">${esc(n.label)}</text>` +
    (n.sub ? `<text class="dg-sub" x="${cx}" y="${y + 38}" text-anchor="middle">${esc(n.sub)}</text>` : '');
};
const arrow = (x1, y1, x2, y2, mid) => `<line class="dg-edge" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-end="url(#${mid})"/>`;
const marker = (mid) =>
  `<defs><marker id="${mid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="dg-head" d="M0 0L10 5L0 10z"/></marker></defs>`;

function describe(dg) {
  const parts = dg.nodes.map((n, i) => {
    const edge = i < dg.nodes.length - 1 && dg.edges && dg.edges[i] ? ` (via ${dg.edges[i]})` : '';
    return `${n.label}${n.sub ? ` [${n.sub}]` : ''}${edge}`;
  });
  let s = `Block diagram: ${parts.join(' → ')}`;
  if (dg.outputs && dg.outputs.length) s += ` → outputs: ${dg.outputs.map((o) => `${o.label}${o.sub ? ` [${o.sub}]` : ''}`).join('; ')}`;
  return `${s}.`;
}

function diagram(dg, key) {
  const nodes = dg.nodes;
  const outs = dg.outputs || [];
  const edges = dg.edges || [];
  const sizes = nodes.map(boxSize);
  const outSizes = outs.map(boxSize);
  const desc = describe(dg);

  // Horizontal
  const gapFor = (i) => Math.max(56, edges[i] ? edges[i].length * 6.4 + 22 : 0);
  const outStackH = outSizes.reduce((s, o) => s + o.h, 0) + Math.max(0, outs.length - 1) * 14;
  const H = Math.max(...sizes.map((s) => s.h), outStackH) + 8;
  const cy = H / 2;
  let x = 4;
  let hsvg = '';
  nodes.forEach((n, i) => {
    const { w, h } = sizes[i];
    hsvg += boxSvg(n, x, cy - h / 2, w, h);
    x += w;
    if (i < nodes.length - 1) {
      const g = gapFor(i);
      hsvg += arrow(x + 2, cy, x + g - 3, cy, `${key}-h`);
      if (edges[i]) hsvg += `<text class="dg-edge-label" x="${x + g / 2}" y="${cy - 7}" text-anchor="middle">${esc(edges[i])}</text>`;
      x += g;
    }
  });
  if (outs.length) {
    const g = 64;
    const startX = x;
    const ox = x + g;
    let oy = (H - outStackH) / 2;
    outs.forEach((o, i) => {
      const { w, h } = outSizes[i];
      hsvg += arrow(startX + 2, cy, ox - 3, oy + h / 2, `${key}-h`);
      hsvg += boxSvg(o, ox, oy, w, h);
      oy += h + 14;
    });
    x = ox + Math.max(...outSizes.map((s) => s.w));
  }
  const W = Math.ceil(x + 4);

  // Vertical
  const maxW = Math.max(...sizes.map((s) => s.w));
  const outRowW = outSizes.reduce((s, o) => s + o.w, 0) + Math.max(0, outs.length - 1) * 16;
  const labelW = Math.max(0, ...edges.map((e) => (e ? e.length * 6.4 + 12 : 0)));
  const VW = Math.ceil(Math.max(maxW + 2 * labelW, outRowW) + 8);
  const vcx = VW / 2;
  let y = 4;
  let vsvg = '';
  nodes.forEach((n, i) => {
    const { w, h } = sizes[i];
    vsvg += boxSvg(n, vcx - w / 2, y, w, h);
    y += h;
    if (i < nodes.length - 1) {
      vsvg += arrow(vcx, y + 2, vcx, y + 31, `${key}-v`);
      if (edges[i]) vsvg += `<text class="dg-edge-label" x="${vcx + 8}" y="${y + 21}">${esc(edges[i])}</text>`;
      y += 34;
    }
  });
  if (outs.length) {
    const fromY = y;
    y += 40;
    let ox = vcx - outRowW / 2;
    const rowH = Math.max(...outSizes.map((s) => s.h));
    outs.forEach((o, i) => {
      const { w, h } = outSizes[i];
      vsvg += arrow(vcx, fromY + 2, ox + w / 2, y - 3, `${key}-v`);
      vsvg += boxSvg(o, ox, y, w, h);
      ox += w + 16;
    });
    y += rowH;
  }
  const VH = Math.ceil(y + 4);

  const svg = (layout, w, h, body) => `
          <svg class="dg dg-${layout}" viewBox="0 0 ${w} ${h}" width="${w}" style="max-width:100%;height:auto" role="img" aria-labelledby="${key}-${layout}-t ${key}-${layout}-d">
            <title id="${key}-${layout}-t">${esc(dg.title)}</title>
            <desc id="${key}-${layout}-d">${esc(desc)}</desc>
            ${marker(`${key}-${layout[0]}`)}${body}
          </svg>`;

  // Horizontal layouts wider than the content column would shrink text below legibility; go vertical instead.
  const tall = W > 720;
  return `
        <figure class="diagram${tall ? ' diagram-tall' : ''}">
          <figcaption>${esc(dg.title)}</figcaption>${svg('h', W, H, hsvg)}${svg('v', VW, VH, vsvg)}
        </figure>`;
}

// ---------- Technical Projects page ----------

const tpSection = (p) => {
  const meta = [p.years, p.team].filter(Boolean).join(' · ');
  const specs = p.specs && p.specs.length
    ? `
        <div class="tp-block">
          <h3>At a glance</h3>
          <table class="spec-table"><tbody>${p.specs
            .map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`)
            .join('')}</tbody></table>
        </div>`
    : '';
  const diagrams = (p.diagrams || []).map((dg, i) => diagram(dg, `${p.id}-${i}`)).join('');
  const task = p.task
    ? `
        <div class="tp-task">
          <h3>The task</h3>${p.task.map((t) => `<p>${md(t)}</p>`).join('')}
          ${p.taskSource ? `<p class="tp-source">Source: <a href="${esc(p.taskSource.href)}" target="_blank" rel="noopener">${esc(p.taskSource.label)}${icons.external}</a></p>` : ''}
        </div>`
    : '';
  const photos = p.photos || {};
  const subs = p.subsystems && p.subsystems.length
    ? `
        <div class="tp-block">
          <h3>How it works</h3>${p.subsystems
            .map(([h, t]) => {
              const text = `<h4>${esc(h)}</h4><p>${md(t)}</p>`;
              return photos[h] ? `<div class="with-photo"><div>${text}</div>${print(photos[h], { curl: 3, sizes: '(min-width: 700px) 300px, 86vw' })}</div>` : text;
            })
            .join('')}
        </div>`
    : '';
  const decisions = p.decisions && p.decisions.length
    ? `
        <div class="tp-block">
          <h3>Design decisions</h3>
          <ol class="decisions">${p.decisions
            .map(
              (x) => `<li><p class="decision">${esc(x.decision)}</p>${
                x.why || x.tradeoff
                  ? `<dl>${x.why ? `<div><dt>Why</dt><dd>${esc(x.why)}</dd></div>` : ''}${x.tradeoff ? `<div><dt>Trade-off</dt><dd>${esc(x.tradeoff)}</dd></div>` : ''}</dl>`
                  : ''
              }</li>`
            )
            .join('')}</ol>
        </div>`
    : '';
  const list = (title, items) =>
    items && items.length
      ? `
        <div class="tp-block">
          <h3>${title}</h3>
          <ul class="bullets">${items.map((t) => `<li>${md(t)}</li>`).join('')}</ul>
        </div>`
      : '';
  return `
      <section class="tp" id="${esc(p.id)}" aria-labelledby="${esc(p.id)}-h">
        <header class="tp-head">
          <h2 id="${esc(p.id)}-h">${esc(p.name)}${p.subtitle ? `<span class="tp-subtitle">${esc(p.subtitle)}</span>` : ''}</h2>
          ${p.label ? `<p class="tp-label">${esc(p.label)}</p>` : ''}
          ${meta ? `<p class="tp-meta">${esc(meta)}</p>` : ''}
          ${p.role ? `<p class="role">${esc(p.role)}</p>` : ''}
          ${p.summary ? `<p class="tp-summary">${md(p.summary)}</p>` : ''}
        </header>${photos.header ? print(photos.header, { cls: 'tp-photo', curl: 1, sizes: '(min-width: 1100px) 860px, 94vw' }) : ''}
        <div class="calm">${task}${specs}${diagrams}${subs}${decisions}${list('What broke and what we changed', p.changes)}${list('My role', p.myRole)}
        ${p.result ? `<p class="tp-result"><strong>Result:</strong> ${md(p.result)}</p>` : ''}
        ${evidence(p.evidence)}
        </div>
      </section>`;
};

const tocItems = [...d.technicalProjects.map((p) => [p.id, p.toc]), ['small-builds', 'Smaller builds']];
const tocList = (cls) => `<ol class="${cls}">${tocItems.map(([id, label]) => `<li><a href="#${id}">${esc(label)}</a></li>`).join('')}</ol>`;

const technical = `${head(`Technical Projects | ${d.person.name}`, 'Engineering case studies: how each system works, the design decisions, what broke and what changed.')}${nav('technical')}
<main id="main" class="wrap tp-page">
  <header class="tp-intro">
    <h1 class="page-title">Technical Projects</h1>
    <p>${esc(d.technicalIntro)}</p>
  </header>

  <details class="toc-mobile">
    <summary>Jump to a project</summary>
    ${tocList('toc-list')}
  </details>

  <div class="tp-layout">
    <aside class="toc" aria-label="Projects on this page">
      <p class="toc-title">On this page</p>
      ${tocList('toc-list')}
    </aside>
    <div class="tp-content">${d.technicalProjects.map(tpSection).join('')}
      <section class="tp" id="small-builds" aria-labelledby="small-builds-h">
        <header class="tp-head"><h2 id="small-builds-h">Smaller builds</h2></header>
        <div class="small-builds calm">${d.smallBuilds
          .map((b) => `
          <div class="small-build"><h3>${esc(b.name)}</h3><p>${esc(b.text)}</p></div>`)
          .join('')}
        </div>
      </section>
    </div>
  </div>
</main>
${footer}`;

// ---------- Resume (print / PDF) ----------

const projectById = Object.fromEntries(d.projects.map((p) => [p.id, p]));
const leaderById = Object.fromEntries(d.leadership.map((x) => [x.id, x]));

// Roles share the title line when they fit (~one printed line), otherwise get their own line.
// `inlineRole: true` forces the role onto the title line (it may wrap there).
const INLINE_ROLE_MAX = 86;
const entry = ({ title, subtitle, role, dates, bullets, inlineRole }) => {
  const headHtml = `${esc(title)}${subtitle ? `<span class="r-sub">, ${esc(subtitle)}</span>` : ''}`;
  const inline = role && (inlineRole || `${title}${subtitle ? `, ${subtitle}` : ''} | ${role}`.length <= INLINE_ROLE_MAX);
  return `
      <div class="r-entry">
        <div class="r-line"><span class="r-title">${headHtml}${inline ? `<span class="r-role"> | ${esc(role)}</span>` : ''}</span><span class="r-date">${esc(dates)}</span></div>
        ${role && !inline ? `<div class="r-role">${esc(role)}</div>` : ''}
        <ul>${bullets.map((b) => `<li>${md(b)}</li>`).join('')}</ul>
      </div>`;
};

const engineering = ['mate-rov', 'blade', 'house-plants', 'wro', 'nrl', 'roboprenr']
  .map((id) => projectById[id])
  .map((p) => entry({ ...p.pdf, dates: p.dates }))
  .join('');

const leadershipPdf = d.pdfLeadershipOrder
  .map((id) => {
    if (id === 'tech-for-change') return entry({ ...d.pdfTechForChange, subtitle: 'Inventure Academy', dates: projectById[id].dates });
    const x = leaderById[id];
    return entry({ title: x.title, subtitle: '', role: x.pdf.role, dates: x.dates, bullets: x.pdf.bullets });
  })
  .join('');

const [topGrade, topSubjects] = a.igcse.groups[0];
const igcseCounts = a.igcse.groups.slice(1).map(([g, subj]) => `${subj.split(',').length} ${g}`).join(', ');
const igcsePdf = `${esc(topGrade)} in ${esc(topSubjects)}; ${esc(igcseCounts)}; ${esc(a.igcse.pdfSuffix)}`;

const contactLine1 = [esc(d.person.location), d.person.emailOnPdf ? `<a href="mailto:${esc(d.person.email)}">${esc(d.person.email)}</a>` : null]
  .filter(Boolean)
  .join(' · ');
const contactLine2 = `Portfolio: <a href="${esc(d.meta.siteUrl)}">${esc(d.meta.siteUrlLabel)}</a> · Team: <a href="${esc(d.person.teamPage)}">${esc(d.person.teamPageLabel)}</a>`;

const resume = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(d.meta.pdfTitle)}</title>
  <meta name="robots" content="noindex">
  <link rel="stylesheet" href="/css/resume.css">
</head>
<body>
<div class="r-toolbar"><a href="/">← Portfolio</a><a href="${pdfHref}" download>Download PDF</a></div>
<main class="r-page">
  <header class="r-header">
    <h1>${esc(d.person.name)}</h1>
    <p>${contactLine1}</p>
    <p>${contactLine2}</p>
  </header>

  <section>
    <h2>Education</h2>
    <div class="r-entry">
      <div class="r-line"><span class="r-title">Inventure Academy, Bengaluru<span class="r-sub">, Cambridge curriculum</span></span><span class="r-date">Class of 2027</span></div>
      <ul>
        <li><strong>Current:</strong> ${esc(a.currentPdf)}</li>
        <li><strong>${esc(a.asLevel.pdfLabel)}:</strong> ${a.asLevel.results.map(([s, g]) => `${esc(s)} ${esc(g)}`).join(', ')}${a.asLevel.pdfNote ? ` (${esc(a.asLevel.pdfNote)})` : ''}</li>
        <li><strong>IGCSE:</strong> ${igcsePdf}</li>
        <li><strong>SAT:</strong> ${esc(a.sat.score)} (${esc(a.sat.detail)}) · <strong>AP Computer Science A:</strong> ${esc(a.ap.score)}</li>
      </ul>
    </div>
  </section>

  <section>
    <h2>Engineering &amp; Research</h2>${engineering}
  </section>

  <section>
    <h2>Leadership &amp; Service</h2>${leadershipPdf}
  </section>

  <section>
    <h2>Honors &amp; Awards</h2>
    <ul class="r-honors">${d.honors
      .filter((h) => h.pdf !== false)
      .map((h) => `<li><span>${esc(h.text)}</span><span class="r-date">${esc(h.year)}</span></li>`)
      .join('')}</ul>
  </section>

  ${d.pdfSkills ? `<p class="r-interests r-skills"><strong>Technical Skills:</strong> ${esc(d.pdfSkills)}</p>` : ''}
  ${d.interestsOnPdf ? `<p class="r-interests"><strong>Interests:</strong> ${esc(d.interests)}</p>` : ''}
</main>
</body>
</html>
`;

const write = (dir, html) => {
  mkdirSync(join(root, 'public', dir), { recursive: true });
  writeFileSync(join(root, 'public', dir, 'index.html'), html.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'));
};
write('.', site);
write('technical', technical);
write('portfolio', portfolioWall);
d.portfolio.forEach((p, i) => {
  if (projectPagesLive) write(join('portfolio', p.slug), projectPlaceholder(p, i));
  else rmSync(join(root, 'public', 'portfolio', p.slug), { recursive: true, force: true });
});
write('resume', resume);
console.log(`built home, portfolio${projectPagesLive ? ` + ${d.portfolio.length} project pages` : ''}, technical and resume pages`);
