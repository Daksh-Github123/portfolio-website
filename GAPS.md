# Open items (internal; not deployed)

`data/resume.json` is the source of truth for the site, the Technical Projects page and the PDF.

## Production status
- Daksh approved promoting round 4 (which includes round 3) on October 26, 2026; production
  (`portfolio-website-gamma-ivory-77.vercel.app`) now serves it, replacing `dpl_AtzateRwVfKRtFvCoZHRk99hdFve`.
- After each promotion: load `/`, `/technical/`, `/resume/`, `/Daksh_Singh_Resume.pdf` on the production URL and
  confirm the new content is served (no stale cache).

## Blueprint redesign (on the preview branch, waiting for Daksh's approval)
- New look on every page except the resume page and PDF, plus a Portfolio page and six project pages.
- Facts updated: SAT 1580 superscore, Sports Day in the past tense, Leviathan Mark 1 lead-screw clamp and
  Mark 2 servo-driven claw, "Last updated" date.
- Links added: The Orcas website, and public code for The Orca, Huayra and Zephyrus.
- The six project pages are short "in progress" pages. `projectPagesLive` in `scripts/build.mjs` decides whether
  the Portfolio page links to them (true) or straight to Technical Projects (false).
- No underwater clip: none of the available clips was clean enough, so the page uses photos only.

## Review round 4: done (promoted)
- Technical Skills line (PDF only, after Honors & Awards), per Daksh:
  `Python, OpenCV, Raspberry Pi, ESP32, Pixhawk/ArduSub, Onshape, PCB design, 3D printing` (one line).
  TensorFlow/TFLite removed: the model is pretrained and TFLite conversion is still in progress.
  Spacing 1.24 / 11 pt / 5 pt; one page, ~0.06 in spare.
- Daksh's follow-ups: P.A.C.E. "only software project" sentence removed; Leviathans "Software" subsection removed
  (kept under "My role"); "Acting Activities Captain" renamed "Beyond Academics Captain" on the site and PDF.

## Closed (no longer tracked)
- Scaler / YIIC internship: left out permanently.
- Government school tutoring: left out unless Daksh asks for it.
- iCode field size: keep "national finalist"; no number.
- "~350 hours" (Roboprenr): left out permanently unless Daksh brings it back.

## Waiting on Daksh
1. MIT Engineers Without Borders: exact certificate wording. Left out until then.
2. Further Mathematics: add only if he confirms he's registered as a private candidate.
3. Photos: BLADE, Zephyrus, Leviathan Mark 1, club showcase, physical Sharkpedo award + certificate.
4. The Orca: propulsion chain (tether? ESCs?) to restore specific diagram labels.
5. Leviathans: Arduino UNO R3 (left out), what else changed Mk 1 → Mk 2 besides the claw, what broke.
6. Voting machine: microcontrollers, RFID voter identification, vote storage/tally, double-vote prevention, display.
7. P.A.C.E.: stack, features, dates.
8. BLADE: is quantized TFLite done? Any real result numbers for the lab-to-field comparison?
These stay out; the site ships without them.

## NRL 2026 (done)
- Results from Daksh's team repo (doggylover314/Error404-NRL-2026, docs/STATUS.md and engineering log 20 Nov):
  Bangalore Regional 20 Nov 2026, Team Error 404: ranked 8th after qualification (Squad Captain), lost the
  quarterfinal by 5 points, one of three Tech Titans nominees; no Nationals place. Site, technical page and PDF
  updated. The losing margin and "no Nationals" are left off the site.
- Grade levels dropped from the 2026 team line: the repo lists Grades 7, 8, 9 and 12, the old site said "Grades 7 and 9".

## Later updates
Before each update: regenerate the PDF (`npm run resume:pdf`) and confirm it is still one page.
- AS Maths retake result (Jan 2027): replace the B and remove the retake note.
- Roboprenr ROS 2 course: the site still says "completing November 2026"; update the website and PDF lines once Daksh confirms.
- Replace the six "in progress" project pages with full ones.
