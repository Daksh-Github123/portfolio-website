# Daksh Singh — Portfolio Website

Portfolio site and downloadable resume for US university applications (Mechanical Engineering).

**Live site:** https://dakshsingh.build

**Older version (in submitted applications; never change, rename or remove):**
https://portfolio-website-gamma-ivory-77.vercel.app

## How it works

All content lives in one file, `data/resume.json`. Both the website and the PDF resume
are generated from it, so they can't disagree.

```
data/resume.json          Single source of truth for every fact on the site and in the PDF
scripts/build.mjs         Renders the home, portfolio, project, technical and resume pages
scripts/blueprint.mjs     Pieces of the blueprint look: photo prints, taped notes, pen lines, robot cut-out
scripts/photos.py         Crops photos, strips their metadata, saves WebP files and cuts out The Orca
scripts/copy-fonts.mjs    Copies the web fonts from node_modules into public/fonts
data/orca-trace.json      Hand-traced outline of The Orca, used for the cut-out and its line drawing
scripts/resume-pdf.mjs    Renders /resume to public/Daksh_Singh_Resume.pdf (headless Chromium)
scripts/redact_certs.py   Renders certificate PDFs to WebP with signatures / ID codes blurred
public/                   Everything Vercel serves (and nothing else)
source/certificates/      Original certificate PDFs (not deployed)
```

## Updating content

```
npm install
npm run resume:pdf      # rebuilds the site AND regenerates the PDF
```

Commit everything in `public/` (including the PDF). Vercel serves `public/` as-is; there is no
build step at deploy time, so the PDF can never fail at request time.

## Photos

Originals stay out of this repo. Put them in any folder outside it, named by the letters listed in
`scripts/photos.py`, and run `python -I scripts/photos.py <that folder>`. Files are saved in full colour;
the blue tint is added in `public/css/styles.css`. Labels, dates and descriptions are under `photos` in
`data/resume.json`. Check every photo for faces, names and screens before adding it.

## Project pages

The `portfolio` list in `data/resume.json` sets the order and text of the Portfolio page. It
links to Technical Projects. When the six full project pages are ready, set `projectPagesLive` at the top of
`scripts/build.mjs` to `true` to build them and link to them instead.

## Deploying safely

- `claude/daksh-portfolio-site-i0r0eo-preview` goes public on dakshsingh.build as soon as it is pushed. For work
  that needs a look first, push another branch, which gives a private Vercel preview URL.
- `claude/daksh-portfolio-site-i0r0eo` serves the older address, which is in submitted applications. Do not push to it.

## Adding a certificate

1. Put the original PDF in `source/certificates/`.
2. Add its blur regions (signatures, QR/ID codes) to `scripts/redact_certs.py` and run
   `python3 scripts/redact_certs.py source/certificates public/assets/certificates /tmp/certs`.
3. Reference the `.webp` from `data/resume.json`.
