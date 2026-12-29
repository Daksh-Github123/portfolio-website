/* Mobile menu, blueprint/paper switch, photo colours, pen lines, rolling numbers, active-section highlight.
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

  // Tap a photo to see its real colours; tap again for the blue tint.
  document.querySelectorAll('button.print-photo, button.cut-photo').forEach(function (photo) {
    photo.addEventListener('click', function () {
      photo.setAttribute('aria-pressed', photo.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    });
  });

  var jump = document.querySelector('.toc-mobile');
  if (jump) {
    jump.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { jump.removeAttribute('open'); });
    });
  }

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

  // Highlight the nav or table-of-contents link for the section in view (in-page #links only).
  var navAnchors = Array.prototype.slice.call(document.querySelectorAll('.nav-links a, .toc-list a'));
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
