/* Mobile menu, blueprint/paper switch, pen lines round photos, notes being stuck down, handwriting that follows
   the scroll, rolling numbers, active-section highlight.
   The page is fully readable without this file. */
(function () {
  var root = document.documentElement;

  var toggle = document.getElementById('navToggle');
  var links = document.getElementById('navLinks');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  var themeBtn = document.getElementById('themeToggle');
  var themeColour = document.querySelector('meta[name="theme-color"]');
  function syncTheme() {
    var paper = root.dataset.theme === 'paper';
    if (themeColour) themeColour.content = paper ? '#ffffff' : '#0a12f0';
    if (!themeBtn) return;
    themeBtn.textContent = paper ? 'Blueprint' : 'Paper';
    themeBtn.setAttribute('aria-label', paper ? 'Blueprint: switch to the blue version' : 'Paper: switch to the white version');
  }
  syncTheme();
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'paper' ? 'blueprint' : 'paper';
      try { localStorage.setItem('sheet', root.dataset.theme); } catch (e) {}
      syncTheme();
    });
  }

  // The technical write-ups fold open under their project. A link to one opens it, along with its section.
  // vercel.json sends the old /technical/ and /portfolio/ addresses here as /?projects, keeping any #part.
  function reveal(first) {
    var id = decodeURIComponent(location.hash.slice(1));
    if (first && location.search === '?projects') {
      if (id === 'blade') id = 'blade-details';
      if (!document.getElementById(id)) id = 'projects';
      history.replaceState(null, '', '/#' + id);
    }
    var el = id && document.getElementById(id);
    if (!el) return;
    for (var box = el; box; box = box.parentElement) if (box.tagName === 'DETAILS') box.open = true;
    el.scrollIntoView({ behavior: first === undefined ? 'smooth' : 'instant' });
  }
  if (location.hash || location.search === '?projects') {
    reveal(true);
    addEventListener('load', function () { reveal(false); }, { once: true }); // fonts can shift the page
  }
  addEventListener('hashchange', function () { reveal(); });

  // Pen lines draw and numbers roll up once, when they come into view.
  var still = !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pens = document.querySelectorAll('[data-draw]');
  var rolls = document.querySelectorAll('[data-roll]');
  if (still) {
    pens.forEach(function (pen) { pen.classList.add('drawn'); });
  } else {
    var once = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        once.unobserve(entry.target);
        if (entry.target.hasAttribute('data-draw')) entry.target.classList.add('drawn');
        else roll(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    pens.forEach(function (pen) { once.observe(pen); });
    rolls.forEach(function (el) { once.observe(el); });
  }

  circlePhotos();
  if (!still) {
    stickNotes();
    writeOnScroll();
  }

  // ---------- A pen line round each photo ----------
  // Drawn when the photo (or the link it sits in) is pointed at or reached by keyboard. Touch screens have
  // nothing to point with, so there it is drawn while the photo is in the middle of the screen.
  function circlePhotos() {
    var NS = 'http://www.w3.org/2000/svg';
    var middle = !still && matchMedia('(hover: none)').matches
      ? new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { e.target.circle[e.isIntersecting ? 'draw' : 'lift'](); });
        }, { rootMargin: '-42% 0px -42% 0px' })
      : null;

    document.querySelectorAll('[data-circle]').forEach(function (photo, n) {
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'circle');
      svg.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS(NS, 'path');
      path.style.visibility = 'hidden';
      svg.appendChild(path);
      photo.appendChild(svg);
      var wants = 0;
      var move = null;

      function animate(from, to, ms, easing, then) {
        if (move) move.cancel();
        path.style.visibility = 'visible';
        path.style.strokeDashoffset = to;
        if (still || !path.animate) { if (then) then(); return; }
        move = path.animate([{ strokeDashoffset: from }, { strokeDashoffset: to }], { duration: ms, easing: easing });
        move.onfinish = function () { move = null; if (then) then(); };
      }
      photo.circle = {
        draw: function () {
          if (wants++) return;
          path.setAttribute('d', loopRound(photo, n));
          var length = Math.ceil(path.getTotalLength()) + 2;
          path.style.strokeDasharray = length + ' ' + length;
          animate(length, 0, Math.max(620, Math.min(1300, length * .5)), 'cubic-bezier(.5, .05, .2, 1)');
        },
        lift: function () {
          if (!wants || --wants) return;
          var length = parseFloat(path.style.strokeDasharray);
          animate(0, -length, 340, 'cubic-bezier(.5, 0, .8, .4)', function () { path.style.visibility = 'hidden'; });
        },
      };
      var target = photo.closest('a') || photo;
      if (middle) middle.observe(photo);
      else {
        target.addEventListener('pointerenter', photo.circle.draw);
        target.addEventListener('pointerleave', photo.circle.lift);
      }
      if (target !== photo) {
        target.addEventListener('focus', function () {
          if (target.matches(':focus-visible')) { target.circled = true; photo.circle.draw(); }
        });
        target.addEventListener('blur', function () {
          if (target.circled) { target.circled = false; photo.circle.lift(); }
        });
      }
    });

    // One quick loop by hand: starts near the top left, runs clockwise a little outside the edge, never quite
    // straight, and overshoots where it began. The cut-out robot brings its own outline in data-circle.
    function loopRound(photo, n) {
      var w = photo.clientWidth;
      var h = photo.clientHeight;
      var seed = n * 97 + 13;
      function wobble(size) {
        seed = (seed * 9301 + 49297) % 233280;
        return (seed / 233280 - .5) * 2 * size;
      }
      var pts;
      if (photo.dataset.circle) {
        pts = photo.dataset.circle.split(' ').map(function (p) {
          var xy = p.split(',');
          return [xy[0] * w + wobble(2), xy[1] * h + wobble(2)];
        });
        var turn = Math.round(pts.length * .62);
        pts = pts.slice(turn).concat(pts.slice(0, turn));
        pts = pts.concat(pts.slice(0, 4).map(function (p, i) { return [p[0], p[1] - 5 - i * 2]; }));
      } else {
        var o = Math.min(10, 5 + w * .012);
        var c = Math.min(26, Math.min(w, h) * .09);
        pts = [
          [w * .1, -o - 5], [w * .36, -o + wobble(2)], [w * .68, -o + wobble(2.5)], [w - c, -o + 1],
          [w + o - 2, c * .45], [w + o, h * .34 + wobble(6)], [w + o + wobble(2), h * .7], [w + o - 1, h - c],
          [w - c * .5, h + o - 1], [w * .66, h + o + wobble(2)], [w * .32, h + o + wobble(2.5)], [c, h + o],
          [-o + 2, h - c * .5], [-o, h * .68 + wobble(6)], [-o + wobble(2), h * .32], [-o + 1, c],
          [c * .6, -o + 3], [w * .16, -o + 1], [w * .3, -o - 6],
        ];
      }
      return curve(pts);
    }
    function curve(p) {
      var d = 'M' + p[0][0].toFixed(1) + ' ' + p[0][1].toFixed(1);
      for (var i = 0; i < p.length - 1; i++) {
        var a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
        d += 'C' + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]]
          .map(function (v) { return v.toFixed(1); }).join(' ');
      }
      return d;
    }
  }

  // ---------- Notes being stuck down ----------
  // The movement itself is in styles.css; this picks the moment and spaces out notes that arrive together.
  function stickNotes() {
    var next = 0;
    // Loading pictures can hold the page up for a moment. Start on smooth frames, or after half a second anyway.
    function whenSteady(go) {
      var began = performance.now();
      var before = began;
      var smooth = 0;
      requestAnimationFrame(function check(now) {
        smooth = now - before < 28 ? smooth + 1 : 0;
        before = now;
        if (smooth >= 4 || now - began > 500) go();
        else requestAnimationFrame(check);
      });
    }
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var note = entry.target;
        seen.unobserve(note);
        var now = performance.now();
        var start = Math.max(now, next);
        next = start + 260;
        setTimeout(function () {
          whenSteady(function () {
            note.classList.add('land');
            note.classList.remove('wait');
            note.querySelector('.note-tape').addEventListener('animationend', function () { note.classList.remove('land'); }, { once: true });
          });
        }, start - now);
      });
    }, { rootMargin: '0px 0px -18% 0px', threshold: .15 });
    document.querySelectorAll('.note').forEach(function (note, i) {
      note.classList.add('wait');
      note.style.setProperty('--from-x', (i % 2 ? -70 : 70) + 'px');
      note.style.setProperty('--from-r', (i % 2 ? -10 : 8) + 'deg');
      seen.observe(note);
    });
  }

  // ---------- Handwriting that follows the scroll ----------
  // strokes.js holds the pen strokes of every letter. Each stroke is laid exactly over its letter in the real
  // text, which stays in the page (see-through) for screen readers, search and copying, and takes over at the end.
  function writeOnScroll() {
    var lines = Array.prototype.slice.call(document.querySelectorAll('[data-write]'));
    if (!lines.length || !document.fonts) return;
    var script = document.createElement('script');
    script.src = '/js/strokes.js';
    script.onload = function () {
      document.fonts.load('32px "Architects Daughter"').then(function (found) { if (found.length) start(); });
    };
    document.head.appendChild(script);

    var NS = 'http://www.w3.org/2000/svg';
    var running = false;
    var last = 0;
    var pen = document.createElement('canvas').getContext('2d');

    function start() {
      lines = lines.map(function (el) { return { el: el, done: 0, share: 0 }; });
      lines.forEach(function (line) {
        // Anything already scrolled past stays as it is.
        if (line.el.getBoundingClientRect().bottom < 0) line.over = true;
        else line.el.classList.add('writing');
      });
      lines = lines.filter(function (line) { return !line.over; });
      addEventListener('scroll', wake, { passive: true });
      addEventListener('resize', function () {
        lines.forEach(function (line) { if (line.svg && line.width !== line.el.clientWidth) clear(line); });
        wake();
      });
      addEventListener('beforeprint', function () { lines.slice().forEach(finish); });
      document.querySelectorAll('details').forEach(function (d) { d.addEventListener('toggle', wake); });
      wake();
    }
    function wake() {
      if (running || !lines.length) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    }
    function clear(line) {
      line.share = line.total ? line.done / line.total : 0;
      line.svg.remove();
      line.svg = null;
    }
    function finish(line) {
      lines.splice(lines.indexOf(line), 1);
      line.el.classList.add('written');
      line.el.classList.remove('writing');
      var svg = line.svg;
      if (svg) setTimeout(function () { svg.remove(); }, 260);
    }

    // Lay the strokes over the letters, in writing order, and note how far along the line each one starts.
    function layOut(line) {
      var el = line.el;
      var box = el.getBoundingClientRect();
      var style = getComputedStyle(el);
      var size = parseFloat(style.fontSize);
      pen.font = size + 'px "Architects Daughter"';
      var metrics = pen.measureText('x');
      var ascent = metrics.fontBoundingBoxAscent;
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'ink');
      svg.setAttribute('aria-hidden', 'true');
      var strokes = [];
      var at = 0;
      var node = el.firstChild;
      var range = document.createRange();
      for (var i = 0; i < node.length; i++) {
        var glyph = window.STROKES[node.data[i]];
        if (!glyph) { if (node.data[i] === ' ') at += size * .5; continue; }
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        var r = range.getBoundingClientRect();
        var x = r.left - box.left;
        var y = r.top - box.top + (r.height - ascent - metrics.fontBoundingBoxDescent) / 2 + ascent;
        for (var k = 1; k < glyph.length; k++) {
          var p = glyph[k];
          var d = '';
          var length = 0;
          for (var j = 0; j < p.length; j += 2) {
            d += (j ? 'L' : 'M') + (x + p[j] * size / 1000).toFixed(2) + ' ' + (y + p[j + 1] * size / 1000).toFixed(2);
            if (j) length += Math.hypot(p[j] - p[j - 2], p[j + 1] - p[j - 1]) * size / 1000;
          }
          length = Math.max(length, .1);
          var path = document.createElementNS(NS, 'path');
          path.setAttribute('d', d);
          path.setAttribute('stroke-width', (glyph[0] * size / 1000).toFixed(2));
          path.style.strokeDasharray = length + ' ' + (length + 9);
          svg.appendChild(path);
          strokes.push({ path: path, from: at, length: length });
          at += length + size * .16; // lifting the pen
        }
      }
      el.appendChild(svg);
      line.svg = svg;
      line.strokes = strokes;
      line.size = size;
      line.width = el.clientWidth;
      line.total = at;
      line.done = line.share * at;
      line.next = 0;
    }

    function frame(now) {
      var dt = Math.min(.05, (now - last) / 1000);
      last = now;
      var busy = false;
      var tall = innerHeight;
      var atEnd = scrollY + tall >= root.scrollHeight - 4;
      lines.slice().forEach(function (line) {
        var r = line.el.getBoundingClientRect();
        if (!r.width) return; // inside a closed section
        if (r.bottom < 0) return finish(line);
        // Starts as the line comes up from the bottom of the screen, done well before it reaches the middle third.
        var goal = atEnd && r.top < tall ? 1 : (tall * .9 - r.top) / (tall * .26 + r.height);
        if (goal <= 0) return;
        if (!line.svg) layOut(line);
        goal = Math.min(1, goal) * line.total;
        if (goal > line.done) {
          // The pen chases the scroll at a hand's pace: quicker when it is far behind, never instant.
          var speed = Math.max(9, Math.min(95, (goal - line.done) / line.size * 3.2));
          line.done = Math.min(goal, line.done + speed * line.size * dt);
        }
        while (line.next < line.strokes.length) {
          var s = line.strokes[line.next];
          var drawn = line.done - s.from;
          if (drawn <= 0) break;
          s.path.style.visibility = 'visible';
          s.path.style.strokeDashoffset = Math.max(0, s.length - drawn);
          if (drawn < s.length) break;
          line.next++;
        }
        if (line.done >= line.total) finish(line);
        else if (line.done < goal) busy = true;
      });
      running = busy;
      if (busy) requestAnimationFrame(frame);
    }
  }

  // Each digit becomes a strip of numbers that slides to its value, then the plain text comes back.
  function roll(el) {
    var text = el.dataset.roll;
    var box = document.createElement('span');
    box.className = 'roll-on';
    box.setAttribute('aria-hidden', 'true');
    var strips = text.split('').map(function (ch, i) {
      var strip = document.createElement('i');
      var steps = Number(ch) + 10 * i;
      var lines = [];
      for (var n = 0; n <= steps; n++) lines.push(n % 10);
      strip.textContent = lines.join('\n');
      strip.dataset.steps = steps;
      strip.style.transitionDelay = i * 70 + 'ms';
      box.appendChild(strip);
      return strip;
    });
    var label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = text;
    el.textContent = '';
    el.append(label, box);
    box.getBoundingClientRect();
    strips.forEach(function (strip) { strip.style.transform = 'translateY(-' + strip.dataset.steps + 'em)'; });
    setTimeout(function () { el.textContent = text; }, 1200);
  }

  // Highlight the nav link for the section in view (in-page #links only).
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
  var targets = navAnchors
    .map(function (a) {
      var href = a.getAttribute('href');
      var el = href.charAt(0) === '#' ? document.getElementById(href.slice(1)) : null;
      return el ? { a: a, el: el } : null;
    })
    .filter(Boolean);
  if (!('IntersectionObserver' in window) || !targets.length) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) {
        // Scrolled back up past this section, so it is no longer current.
        if (entry.boundingClientRect.top > 0) {
          targets.forEach(function (t) { if (t.el === entry.target) t.a.classList.remove('active'); });
        }
        return;
      }
      targets.forEach(function (t) { t.a.classList.toggle('active', t.el === entry.target); });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach(function (t) { observer.observe(t.el); });
})();
