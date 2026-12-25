/* Navigation and theme */
(function () {
  'use strict';
  const nav = document.getElementById('nav'), burger = document.getElementById('burger'), root = document.documentElement;
  const setMenu = open => { nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); burger.textContent = open ? 'Close' : 'Menu'; document.body.style.overflow = open ? 'hidden' : ''; };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  document.getElementById('menu').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); } });
  matchMedia('(min-width:901px)').addEventListener('change', () => setMenu(false));

  document.getElementById('themeToggle').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* private mode: the choice lasts for this visit */ }
    document.dispatchEvent(new Event('themechange'));
  });

  const hero = document.getElementById('top');
  let end = 0;
  const place = () => { nav.classList.toggle('solid', scrollY >= end); nav.classList.toggle('over', scrollY > 24 && scrollY < end); };
  const measure = () => { end = hero ? hero.offsetTop + hero.offsetHeight - nav.offsetHeight : 0; place(); };
  addEventListener('scroll', place, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  measure();

  const links = [...document.querySelectorAll('#menu a[href^="#"]')];
  const spy = new IntersectionObserver(es => es.forEach(en => {
    const a = links.find(l => l.hash === '#' + en.target.id);
    if (a) en.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }), { rootMargin: '-45% 0px -54%' });
  links.forEach(l => { const s = document.querySelector(l.hash); if (s) spy.observe(s); });
  document.getElementById('year').textContent = new Date().getFullYear();
})();

/* ── First screen: the photo is cut into slices, one per layer. Scrolling opens them in turn; pointing, tapping or tabbing opens any of them ── */
(() => {
  const fig = document.getElementById('heroFigure');
  if (!fig) return;
  const run = document.getElementById('top'), hero = fig.closest('.hero'), note = document.getElementById('heroNote');
  const layers = [...fig.querySelectorAll('.hero-layer')], buttons = [...fig.querySelectorAll('.hero-slices button')];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
  const REST = [0, 0.4706, 0.5441, 0.655, 0.762, 0.912, 1], WHOLE = [0, 1, 1, 1, 1, 1, 1], SHUT = 0.064, idle = note.innerHTML;
  const NOTES = [
    ['Photo', 'To you, a face. To a computer, about 4.5 million numbers.'],
    ['Pixels', 'Far from the camera, this is all a detector gets. A dog that once raised no alert was smaller still.', 'Read about the dog', 'blog/dog-that-never-alerted.html'],
    ['Edges', 'What five filters in the first layer of YOLO11m react to. The rest of the network builds on this.'],
    ['Depth', 'Yellow is near, dark blue is far. Depth Anything V2 worked it out from this one flat photo.'],
    ['Body points', 'Eyes, ears, nose and shoulders, found by YOLO11m-pose. The joints outside the photo got almost no confidence.'],
    ['Detection', 'YOLO11m is 94% sure this is a person, and just as sure about the tie. At work, the boxes go around vehicles.', 'See it on a highway', '#work']
  ];
  const opened = i => i < 0 ? REST : REST.map((_, k) => k <= i ? k * SHUT : 1 - (6 - k) * SHUT);

  // Drawing: the cuts glide towards their target, whoever set it
  let edges = REST.slice(), target = REST, tau = 0.16, raf = 0, last = 0, wide = fig.clientWidth;
  function cut() {
    layers.forEach((l, i) => { l.style.clipPath = `inset(0 ${(100 - edges[i + 1] * 100).toFixed(2)}% 0 ${(edges[i] * 100).toFixed(2)}%)`; });
    // moved with transforms: browsers count a changing `left` as the page jumping about
    buttons.forEach((b, i) => { const w = `${((edges[i + 1] - edges[i]) * wide).toFixed(1)}px`; b.style.transform = `translateX(${(edges[i] * wide).toFixed(1)}px)`; b.style.width = w; b.style.setProperty('--w', w); });
  }
  function glide(ts) {
    const k = still ? 1 : 1 - Math.exp(-Math.min(0.05, (ts - last) / 1000 || 0.016) / tau);
    last = ts;
    let far = 0;
    edges = edges.map((e, i) => { const d = target[i] - e; far = Math.max(far, Math.abs(d)); return e + d * k; });
    if (far < 0.0006) edges = target.slice();
    cut();
    raf = far < 0.0006 ? 0 : requestAnimationFrame(glide);
  }
  function aim(to, speed) { target = to; tau = speed; if (!raf) { last = performance.now(); raf = requestAnimationFrame(glide); } }

  let shown = -1;
  function tell(i) {
    if (i === shown) return;
    shown = i;
    fig.classList.toggle('open', i >= 0);
    fig.classList.toggle('cut', i >= 0 && i < 5);
    hero.classList.toggle('hero-reading', i >= 0);
    buttons.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    if (i < 0) { note.innerHTML = idle; return; }
    const [t, p, l, u] = NOTES[i]; // fixed strings from this file
    note.innerHTML = `<p class="hero-note-t">${t}</p><p class="hero-note-p">${p}${l ? ` <a href="${u}">${l}</a>` : ''}</p>`;
  }

  // Scroll: rest, then pixels, edges, depth, body points, detection. Each cut moves with the scroll, then holds
  let ready = still, by = 'scroll', wait = 0, lastScroll = 0;
  const STEPS = 5;
  function follow(speed) {
    const room = run.offsetHeight - hero.offsetHeight;
    if (room < 200) { tell(-1); aim(REST, speed); return; }
    const p = Math.max(0, Math.min(1, (scrollY + parseFloat(getComputedStyle(hero).top || 0)) / room)) * (STEPS + 0.55), step = Math.min(STEPS, Math.floor(p)), part = step < STEPS ? p - step : 0;
    const k = Math.max(0, Math.min(1, (part - 0.3) / 0.7)), s = k * k * (3 - 2 * k), a = opened(step || -1), b = opened(step + 1);
    aim(step < STEPS ? a.map((v, i) => v + (b[i] - v) * s) : a, speed);
    tell(s > 0.5 ? step + 1 : step || -1);
  }
  function show(i) { by = 'hand'; tell(i); aim(opened(i), 0.16); }
  function back(ms) { clearTimeout(wait); wait = setTimeout(() => { by = 'scroll'; follow(0.16); }, ms); }

  addEventListener('scroll', () => {
    hero.classList.toggle('hero-moved', scrollY > 24);
    if (!ready || scrollY > run.offsetHeight) return;
    lastScroll = performance.now();
    clearTimeout(wait);
    by = 'scroll';
    follow(0.07);
  }, { passive: true });
  addEventListener('resize', () => { wide = fig.clientWidth; cut(); if (ready && by === 'scroll') follow(0.07); });

  buttons.forEach((b, i) => {
    // pointermove, so that a slice sliding under a resting pointer while scrolling does not count as pointing at it
    if (!touch) b.addEventListener('pointermove', e => {
      if (!ready || (!e.movementX && !e.movementY) || performance.now() - lastScroll < 250 || (shown === i && by === 'hand')) return;
      clearTimeout(wait);
      wait = setTimeout(() => show(i), 80);
    });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(i); });
    b.addEventListener('click', () => { clearTimeout(wait); touch && by === 'hand' && shown === i ? back(0) : show(i); });
  });
  if (!touch) {
    fig.addEventListener('pointerleave', () => { if (by === 'hand') back(1100); else clearTimeout(wait); });
    note.addEventListener('pointerenter', () => clearTimeout(wait));
    note.addEventListener('pointerleave', () => { if (by === 'hand') back(1100); });
  }
  fig.addEventListener('focusout', e => { if (by === 'hand' && !fig.contains(e.relatedTarget) && !note.contains(e.relatedTarget)) back(0); });

  if (still) { cut(); return; }
  // Opening: the whole photo, then the slices cut in from the right
  fig.classList.add('whole');
  edges = WHOLE.slice();
  cut();
  const photo = layers[0].querySelector('img');
  (photo.decode ? photo.decode().catch(() => {}) : Promise.resolve()).then(() => setTimeout(() => {
    fig.classList.remove('whole');
    ready = true;
    if (by === 'scroll') follow(scrollY > 40 ? 0.12 : 0.34);
  }, 650));
})();

// ── Work: VIDES / VIDS switch, highway simulation (loaded when it comes near), evidence viewer, stream wall ──
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const demo = $('#workDemo');
  if (!demo) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isNight = () => document.documentElement.dataset.theme === 'dark';
  const state = $('#workState'), pause = $('#workPause'), picks = $$('.work-btns button');
  let wanted = null; // picked before the simulation had loaded

  // Two products: the stage, the picker and the log follow the choice
  const choices = $$('.work-choose button'), feed = $('#feedCanvas');
  const SAY = {
    vides: ['Pick something for it to catch.', 'Simulation, sample number plates', feed.getAttribute('aria-label')],
    vids: ['Pick an incident for it to spot.', 'Simulation', 'Simulated four-lane highway seen by one overview camera on a pole. Vehicles are tracked and incidents are marked as they happen.']
  };
  const choose = name => {
    if (demo.dataset.mode === name) return;
    demo.dataset.mode = name;
    choices.forEach(c => c.setAttribute('aria-pressed', c.dataset.mode === name));
    picks.forEach(p => { p.setAttribute('aria-pressed', false); p.classList.remove('seen'); });
    state.textContent = SAY[name][0]; $('#workNote').textContent = SAY[name][1]; feed.setAttribute('aria-label', SAY[name][2]);
    if (name === 'vids' && wanted && picks.find(p => p.dataset.ev === wanted).closest('.work-only')) wanted = null;
    if (window.highway) highway.mode(name);
  };
  const fromLink = () => { const n = location.hash.slice(1); if (SAY[n]) choose(n); };
  choices.forEach(c => c.addEventListener('click', () => {
    choose(c.dataset.mode);
    history.replaceState(history.state, '', location.pathname + location.search + '#' + c.dataset.mode);
  }));
  addEventListener('hashchange', fromLink);
  // a second click on the same link does not change the address, so listen for the click as well
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href$="#vides"],a[href$="#vids"]'); if (a && a.pathname === location.pathname) choose(a.hash.slice(1)); });
  fromLink();

  const showPause = () => { pause.textContent = window.highway && highway.paused ? 'Play' : 'Pause'; };
  const load = () => {
    if (load.done) return;
    load.done = true;
    window.highwayReady = () => {
      highway.mode(demo.dataset.mode);
      highway.night(isNight());
      highway.onAsk(a => {
        const b = picks.find(p => p.dataset.ev === a.name);
        if (demo.dataset.mode === 'vids' && b.closest('.work-only')) return;
        picks.forEach(p => { p.setAttribute('aria-pressed', p === b); p.classList.toggle('seen', p === b && a.state === 'detected'); });
        state.textContent = a.state === 'waiting' ? `${b.textContent}: waiting for a gap in traffic` : a.state === 'playing' ? `${b.textContent}: happening now` : `${b.textContent}: detected and logged`;
      });
      showPause();
      if (wanted) { highway.pause(false); showPause(); highway.play(wanted); }
    };
    for (const src of ['js/vehicles.js', 'js/highway.js']) { // in this order: the demo uses the vehicle drawings
      if (src === 'js/vehicles.js' && window.vehicleArt) continue;
      const s = document.createElement('script');
      s.src = src; s.async = false;
      document.body.append(s);
    }
  };
  new IntersectionObserver((es, io) => { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '700px 0px' }).observe(demo);
  document.addEventListener('themechange', () => window.highway && highway.night(isNight()));

  picks.forEach(b => b.addEventListener('click', () => {
    if (!window.highway) { wanted = b.dataset.ev; load(); return; }
    if (highway.paused) { highway.pause(false); showPause(); }
    highway.play(b.dataset.ev);
  }));
  pause.addEventListener('click', () => { if (window.highway) { highway.pause(!highway.paused); showPause(); } });

  // Evidence: open the full record
  const dlg = $('#workDlg'), img = $('#workDlgImg');
  $$('.work-shots button').forEach(b => b.addEventListener('click', () => {
    const name = b.querySelector('b').textContent;
    img.src = b.dataset.src; img.alt = `${b.closest('ul').dataset.p} event record: ${name}`;
    $('#workDlgT').textContent = `${name}.`; $('#workDlgC').textContent = b.dataset.cap;
    dlg.showModal();
  }));
  $('#workDlgX').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

  // TMCS wall: one stream at a time raises an incident
  const wall = $('#workWall'), cells = [...wall.children], tones = ['#17384A', '#24587A', '#2E7794', '#1F6A7A', '#21918C', '#2B6884'];
  const rules = ['Stopped vehicle', 'Wrong way', 'Pedestrian', 'Animal', 'Debris', 'Queue', 'Parked vehicle'], big = [0, 15, 25];
  cells.forEach((c, i) => c.style.setProperty('--c', tones[(i * 5 + (i >> 2)) % tones.length]));
  let n = 0, timer = 0;
  const raise = () => {
    cells.forEach(c => { c.classList.remove('on'); c.textContent = ''; });
    const c = cells[n % 2 ? (n * 7 + 3) % 26 : big[(n >> 1) % 3]], e = document.createElement('em');
    e.textContent = rules[n % rules.length]; c.append(e); c.classList.add('on'); n++;
  };
  raise();
  if (!still) {
    const stop = $('#wallPause');
    let near = false, held = false;
    const tick = () => { clearInterval(timer); if (near && !held) timer = setInterval(raise, 2600); };
    new IntersectionObserver(es => { near = es[0].isIntersecting; tick(); }).observe(wall);
    stop.addEventListener('click', () => { held = !held; stop.textContent = held ? 'Play' : 'Pause'; tick(); });
  }

  // The dog as the detector saw it
  const d = $('#workDog').getContext('2d'), tone = { '.': 96, a: 150, b: 186, s: 74 };
  let seed = 7;
  ['....................', '..............aa....', '.............abba...', '.a...........bbbbaa.', '.ab..........bbbbba.',
    '..bb..aabbbbbbbb....', '...bbbbbbbbbbbb.....', '....bbbbbbbbbbb.....', '....bbbbbbbbbba.....', '....bba..aabb.......',
    '....bb.....bb.......', '....ba.....ba.......', '...sab.ss..ab.ss....', '..ssssssssssssss....'].forEach((r, y) => [...r].forEach((ch, x) => {
    seed = (seed * 16807) % 2147483647;
    const v = tone[ch] + (seed % 17) - 8, warm = ch === 'a' || ch === 'b';
    d.fillStyle = `rgb(${v + (warm ? 10 : 0)},${v},${v - (warm ? 26 : -3)})`;
    d.fillRect(x, y, 1, 1);
  }));
})();

/* Projects: seven slices, one open, each with a small demo that runs only while it can be seen */
(function () {
  'use strict';
  const root = document.getElementById('projects');
  if (!root) return;
  const slices = [...root.querySelectorAll('.proj-s')], btns = slices.map(s => s.querySelector('.proj-h button'));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, wide = window.matchMedia('(min-width: 1200px)');
  const cards = () => !wide.matches && !calm; // phones and tablets: every slice is an open card, see 30-projects.css
  root.classList.add('is-js');

  // ── helpers ──
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const shade = (c, a) => `rgb(${rgb(c).map(v => clamp(Math.round(v + 255 * a), 0, 255)).join(',')})`;
  const FONT = 'Archivo, system-ui, sans-serif';
  const HOT = '#FDE725', INK = '#1D2025', BAD = '#D42A4A';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
  function fillr(c, x, y, w, h, r, f) { rr(c, x, y, w, h, r); c.fillStyle = f; c.fill(); }
  function lin(c, x0, y0, x1, y1, ...cols) { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); return g; }
  function oval(c, x, y, rx, ry, f) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fillStyle = f; c.fill(); }
  function path(c, pts, f) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } }
  function stroke(c, pts, w, col) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  function fit(cv) { // match the canvas to its size on the page
    const d = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    return [c, w, h];
  }
  function label(c, text, x, y, bg, fg, W) { // tag above a box
    c.font = `600 13px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const w = c.measureText(text).width + 12; if (W) x = clamp(x, 0, W - w);
    if (y < 19) y = 19;
    c.fillStyle = bg; c.fillRect(x, y - 19, w, 19); c.fillStyle = fg; c.fillText(text, x + 6, y - 5);
  }
  function corners(c, x, y, w, h, col, lw = 2) {
    const k = Math.min(14, w * 0.3, h * 0.3);
    c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'butt'; c.beginPath();
    for (const [a, b, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]]) { c.moveTo(a, b + sy * k); c.lineTo(a, b); c.lineTo(a + sx * k, b); }
    c.stroke();
  }
  const at = (cv, e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  // ── 1. Traffic counting: lanes from above ──
  const TOP = { car: [92, 40], two: [44, 17], auto: [58, 30], bus: [206, 50], mini: [132, 45], truck: [186, 50], tractor: [84, 44] };
  const COLORS = ['#E9ECEE', '#B9C1C7', '#8E2F33', '#3E5C7E', '#5C646B', '#D8D2C2', '#30363C', '#6E7F5E'];
  function fromAbove(c, o) {
    const [L, B] = TOP[o.k], x = -L / 2, y = -B / 2, col = o.col;
    fillr(c, x + 5, y + 6, L, B, 9, 'rgba(8,10,14,.32)');
    if (o.k === 'car') {
      for (const wx of [0.17, 0.74]) for (const s of [-1, 1]) fillr(c, x + L * wx, s < 0 ? y - 1.5 : -y - 3.5, 15, 5, 2, '#121416');
      fillr(c, x, y, L, B, [9, 14, 14, 9], lin(c, 0, y, 0, -y, shade(col, -0.16), shade(col, 0.05), col, shade(col, -0.2)));
      path(c, [[x + L * 0.6, y + 5], [x + L * 0.7, y + 3.5], [x + L * 0.7, -y - 3.5], [x + L * 0.6, -y - 5]], '#1d2a33'); path(c, [[x + L * 0.12, y + 5], [x + L * 0.2, y + 6], [x + L * 0.2, -y - 6], [x + L * 0.12, -y - 5]], '#1d2a33');
      fillr(c, x + L * 0.21, y + 3, L * 0.37, 3, 1, '#26343e'); fillr(c, x + L * 0.21, -y - 6, L * 0.37, 3, 1, '#26343e');
      fillr(c, x + L * 0.22, y + 7, L * 0.37, B - 14, 4, lin(c, 0, y, 0, -y, shade(col, 0.03), shade(col, 0.12), shade(col, 0.02)));
      stroke(c, [[x + L * 0.73, y + 9], [x + L * 0.95, y + 11]], 0.8, shade(col, -0.15)); stroke(c, [[x + L * 0.73, -y - 9], [x + L * 0.95, -y - 11]], 0.8, shade(col, -0.15));
      for (const s of [-1, 1]) { fillr(c, x + L - 6, s * (B / 2 - 7) - 3, 5, 6, 2, '#F6F3DD'); fillr(c, x + 1, s * (B / 2 - 7) - 3.5, 3, 7, 1, '#B3231B'); fillr(c, x + L * 0.6, s < 0 ? y - 4 : -y - 1, 5, 5, 2, shade(col, -0.12)); }
    } else if (o.k === 'two') {
      fillr(c, x, -2.6, 13, 5.2, 2.6, '#101214'); fillr(c, x + L - 13, -2.6, 13, 5.2, 2.6, '#101214'); fillr(c, x + 7, -3.8, L - 15, 7.6, 3.5, col); stroke(c, [[x + L - 14, y], [x + L - 11, 0], [x + L - 14, -y]], 2, '#2a2f33');
      stroke(c, [[-4, y + 2], [9, y + 1.5]], 3.6, o.coat); stroke(c, [[-4, -y - 2], [9, -y - 1.5]], 3.6, o.coat); oval(c, -4, 0, 6, 8.2, o.coat); oval(c, -1, 0, 5.4, 5, '#23282d'); oval(c, 0, -1.4, 2.6, 1.6, 'rgba(255,255,255,.28)');
    } else if (o.k === 'auto') {
      fillr(c, x, y, L * 0.86, B, 8, '#2D6B3A'); fillr(c, x + 3, y + 1.5, L * 0.66, B - 3, 7, lin(c, 0, y, 0, -y, '#C39A20', '#F0CF45', '#B98F1A')); path(c, [[x + L * 0.7, y + 3], [x + L * 0.82, y + 7], [x + L * 0.82, -y - 7], [x + L * 0.7, -y - 3]], '#1d2a33'); fillr(c, x + L * 0.82, -5, L * 0.18, 10, 5, '#2D6B3A'); oval(c, x + L - 3, 0, 2.5, 3, '#F6F3DD');
    } else if (o.k === 'tractor') {
      for (const s of [-1, 1]) { fillr(c, x, s < 0 ? y : -y - 13, 38, 13, 4, '#15171a'); for (let i = 0; i < 7; i++) stroke(c, [[x + 4 + i * 5, s < 0 ? y + 2 : -y - 11], [x + 6 + i * 5, s < 0 ? y + 11 : -y - 2]], 1.3, '#3d4349'); fillr(c, x + L - 22, s < 0 ? y + 5 : -y - 13, 18, 8, 3, '#15171a'); }
      fillr(c, x + 14, -9, L - 16, 18, 4, lin(c, 0, -9, 0, 9, '#8f2c20', '#C44A34', '#8f2c20')); fillr(c, x + 12, -12, 24, 24, 4, '#2b3034'); oval(c, x + 24, 0, 5, 5, '#e4ddcc');
    } else {
      const cab = o.k === 'truck' ? 38 : 0;
      for (const wx of [0.12, 0.24, 0.8]) for (const s of [-1, 1]) fillr(c, x + L * wx, s < 0 ? y - 1.5 : -y - 3.5, 18, 5, 2, '#121416');
      fillr(c, x, y, L - cab - (cab ? 5 : 0), B, cab ? 2 : 7, lin(c, 0, y, 0, -y, shade(col, -0.18), shade(col, 0.05), shade(col, 0.02), shade(col, -0.2)));
      if (cab) {
        for (let i = 1; i < 12; i++) stroke(c, [[x + i * 12, y + 2], [x + i * 12, -y - 2]], 1, 'rgba(0,0,0,.13)');
        fillr(c, x + L - cab, y + 1, cab, B - 2, [3, 9, 9, 3], lin(c, 0, y, 0, -y, shade(o.cab, -0.15), shade(o.cab, 0.07), shade(o.cab, -0.15))); path(c, [[x + L - 13, y + 5], [x + L - 5, y + 8], [x + L - 5, -y - 8], [x + L - 13, -y - 5]], '#1d2a33');
      } else {
        path(c, [[x + L - 14, y + 4], [x + L - 5, y + 7], [x + L - 5, -y - 7], [x + L - 14, -y - 4]], '#1d2a33');
        for (let i = 0; i < (o.k === 'bus' ? 3 : 1); i++) { fillr(c, x + L * (0.18 + i * 0.25), -9, 22, 18, 3, shade(col, -0.1)); stroke(c, [[x + L * (0.18 + i * 0.25) + 4, -4], [x + L * (0.18 + i * 0.25) + 18, -4]], 1, 'rgba(0,0,0,.2)'); stroke(c, [[x + L * (0.18 + i * 0.25) + 4, 3], [x + L * (0.18 + i * 0.25) + 18, 3]], 1, 'rgba(0,0,0,.2)'); }
        c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + 5, y + 5, L - 22, 1.6);
      }
      for (const s of [-1, 1]) { fillr(c, x + L - 4, s * (B / 2 - 9) - 3, 4, 6, 2, '#F6F3DD'); fillr(c, x, s * (B / 2 - 7) - 3, 3, 6, 1, '#B3231B'); }
    }
  }
  const NAMES = { car: 'Car', two: 'Two wheeler', auto: 'Auto rickshaw', bus: 'Bus', mini: 'Mini bus', truck: 'Truck', tractor: 'Tractor' };
  function count(box) {
    const cv = box.querySelector('canvas'), tally = {}, hint = box.querySelector('.proj-hint');
    box.querySelectorAll('.proj-tally div').forEach(d => { tally[d.dataset.k] = { d, b: d.querySelector('dd'), n: 0 }; });
    let c, W, H, road, S = 1, objs = [], id = 118, next = 0, N = 4, lanes = [0, 0, 0, 0], flash = 0, wrongIn = 7;
    const laneY = i => H * (0.07 + 0.86 * (i + 0.5) / N), line = () => W * 0.66;
    function size() {
      [c, W, H] = fit(cv); N = H > 330 ? 4 : 3; objs.forEach(o => { o.lane = Math.min(o.lane, N - 1); o.y = laneY(o.lane); }); S = clamp(H * 0.86 / N / 88, 0.62, 1.3);
      road = document.createElement('canvas'); road.width = cv.width; road.height = cv.height;
      const g = road.getContext('2d'); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
      g.fillStyle = '#74777B'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < W * H / 26; i++) { const k = seeded(i + 0.7); g.fillStyle = k < 0.5 ? 'rgba(20,22,26,.13)' : 'rgba(240,240,236,.1)'; g.fillRect(seeded(i) * W, seeded(i + 0.3) * H, 1 + k, 1); }
      for (let i = 0; i < N; i++) for (const s of [-1, 1]) { g.fillStyle = lin(g, 0, laneY(i) + s * 14 * S - 9, 0, laneY(i) + s * 14 * S + 9, 'rgba(25,27,30,0)', 'rgba(25,27,30,.16)', 'rgba(25,27,30,0)'); g.fillRect(0, laneY(i) + s * 14 * S - 9, W, 18); }
      g.fillStyle = '#A79F8D'; g.fillRect(0, 0, W, H * 0.045); g.fillRect(0, H * 0.955, W, H * 0.045);
      g.fillStyle = '#E8E6DE'; g.fillRect(0, H * 0.065, W, 3.5); g.fillRect(0, H * 0.935 - 3, W, 3.5);
      for (let i = 1; i < N; i++) for (let x = 10; x < W; x += 78) g.fillRect(x, H * (0.07 + 0.86 * i / N) - 1.6, 40, 3.2);
    }
    const free = (i, dir) => !objs.some(o => o.lane === i && (dir > 0 ? o.x < 130 * S + 60 : o.x > W - 200));
    function add(i, wrong) {
      const r = Math.random(), k = wrong ? (Math.random() < 0.6 ? 'two' : 'car') : i === 0 ? (r < 0.34 ? 'truck' : r < 0.47 ? 'bus' : r < 0.55 ? 'mini' : r < 0.77 ? 'auto' : r < 0.84 ? 'tractor' : 'two') : i === 1 && r > 0.9 ? 'truck' : r < 0.6 ? 'car' : r < 0.83 ? 'two' : r < 0.9 ? 'mini' : 'car';
      const heavy = k === 'truck' || k === 'bus' || k === 'tractor';
      objs.push({ k, lane: i, id: ++id, dir: wrong ? -1 : 1, x: wrong ? W + 60 : -TOP[k][0] * S * 0.6, y: laneY(i) + (Math.random() - 0.5) * (k === 'two' ? 26 : 8) * S, v: (k === 'tractor' ? 62 : heavy ? 95 : k === 'auto' ? 92 : 118 + i * 24) * S * (0.92 + Math.random() * 0.16), col: k === 'truck' ? ['#B4552F', '#6C7F8E', '#A99A78'][id % 3] : k === 'bus' ? ['#A53A30', '#2F6890', '#D9D8D0'][id % 3] : COLORS[id % COLORS.length], cab: ['#D9A32C', '#E3E1DA', '#3E6D8E'][id % 3], coat: ['#3B5B8C', '#8C3B3B', '#D9D2C0', '#4A6B45'][id % 4], seen: 0 });
    }
    function step(dt) {
      next -= dt; wrongIn -= dt; if (flash > 0) flash -= dt;
      if (next <= 0) { const i = Math.floor(Math.random() * N); if (free(i, 1) && !(wrongIn <= 0 && i === N - 1)) add(i); next = 0.32 + Math.random() * 0.5; }
      if (wrongIn <= 0 && free(N - 1, -1)) { add(N - 1, true); wrongIn = 24; } // waits for a gap
      for (const o of objs) {
        const was = o.x; let v = o.v;
        for (const p of objs) if (p !== o && p.lane === o.lane && p.dir === o.dir) { const gap = (p.x - o.x) * o.dir - (TOP[p.k][0] + TOP[o.k][0]) / 2 * S; if (p.x * o.dir > o.x * o.dir && gap < 42 * S) v = Math.min(v, p.v * (gap < 14 * S ? 0.8 : 1)); }
        if (o.dir < 0) for (const p of objs) if (p.dir > 0 && p.lane === o.lane && p.x < o.x && o.x - p.x < 260 * S) { p.dodge = (p.dodge || 0) + dt; } // others keep to the far side of their lane
        o.now = v; o.x += v * dt * o.dir; o.seen += dt;
        const off = o.dodge ? Math.min(1, o.dodge * 2) * 20 * S : o.dir < 0 ? -22 * S : 0; o.dy = mix(o.dy || 0, off, Math.min(1, dt * 3));
        if (o.dir > 0 && !o.hit && was < line() && o.x >= line()) { o.hit = 1.1; flash = 0.35; o.flashLane = o.lane; lanes[o.lane]++; const q = tally[o.k]; q.b.textContent = ++q.n; q.d.classList.remove('is-hit'); void q.d.offsetWidth; q.d.classList.add('is-hit'); }
        else if (o.hit > 0) o.hit = Math.max(0.001, o.hit - dt);
      }
      objs = objs.filter(o => o.x > -260 && o.x < W + 260);
    }
    function draw() {
      c.drawImage(road, 0, 0, W, H);
      const lx = line();
      c.fillStyle = flash > 0 ? 'rgba(253,231,37,.5)' : 'rgba(253,231,37,.18)'; c.fillRect(lx - 5, H * 0.07, 10, H * 0.86); c.fillStyle = HOT; c.fillRect(lx - 1.5, H * 0.07, 3, H * 0.86);
      for (let i = 0; i < N; i++) { c.save(); c.translate(W - 16, laneY(i) + 12); c.textAlign = 'right'; c.font = `700 34px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.82)'; c.fillText(lanes[i], 0, 0); c.restore(); }
      for (const o of objs) { c.save(); c.translate(o.x, o.y + o.dy); c.scale(S * o.dir, S); fromAbove(c, o); c.restore(); }
      for (const o of objs) {
        if (o.seen < 0.35) continue;
        const [L, B] = TOP[o.k], w = L * S + 12, h = B * S + 12, x = o.x - w / 2, y = o.y + o.dy - h / 2, bad = o.dir < 0;
        if (bad) { c.strokeStyle = BAD; c.lineWidth = 2.5; c.strokeRect(x, y, w, h); label(c, 'Wrong way', x, y, BAD, '#fff', W); }
        else { corners(c, x, y, w, h, o.hit ? HOT : '#fff', 2); if (o.hit > 0.01) label(c, `${NAMES[o.k]}, lane ${o.lane + 1}`, x, y, HOT, INK, W); else if (W > 480 && !o.hit) { c.font = `600 12.5px ${FONT}`; c.textAlign = 'left'; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(o.id, x + 1, y - 4); c.fillStyle = '#fff'; c.fillText(o.id, x, y - 5); } }
      }
    }
    cv.addEventListener('click', e => { const i = clamp(Math.floor((at(cv, e)[1] / H - 0.07) / 0.86 * N), 0, N - 1); if (free(i, 1)) { add(i); hint.textContent = `Sent one down lane ${i + 1}. It counts once, at the yellow line.`; } if (calm) { for (let k = 0; k < 40; k++) step(0.05); draw(); } });
    box.querySelector('[data-act=wrong]').addEventListener('click', () => { wrongIn = 0; hint.textContent = `Watch lane ${N}. It is marked, and never counted as normal traffic.`; if (calm) { for (let k = 0; k < 50; k++) step(0.05); draw(); } });
    let ready = false;
    return { size() { size(); if (!ready) { ready = true; for (let i = 0; i < 1300; i++) step(0.05); } }, frame(dt) { step(dt); draw(); }, still: draw };
  }

  // ── 2. Re-identification at a toll plaza: match a vehicle at the exit with the photo from its entry ──
  // Lanes as their cameras see them. js/vehicles.js draws the vehicles and is loaded when this demo is first needed.
  const V = {
    red: { type: 'car', color: '#A5282B', rack: true, plate: 'MH 71 KD 4821', mate: true },
    white: { type: 'car', color: '#E4E5E2', garland: true, plate: 'MH 83 BR 2067', skin: '#8E5D3D' },
    truck: { type: 'truck', color: '#C8642A', cargo: '#7C8FA3', plate: 'MH 92 T 7350', skin: '#7A4E33' },
    bus: { type: 'bus', color: '#D9A02E', plate: 'MH 77 T 1184' },
    d1: { type: 'car', color: '#35557F', mate: true }, d2: { type: 'car', color: '#9E2B30' }, d3: { type: 'truck', color: '#4B6E57', cargo: '#C9B48A' }, d4: { type: 'car', color: '#DADCDA', mate: true },
    d5: { type: 'bus', color: '#DCDCD6' }, d6: { type: 'car', color: '#3A4147' }, d7: { type: 'truck', color: '#C98A2E', cargo: '#D8D2C4' }, d8: { type: 'car', color: '#9AA3AE' }
  };
  Object.values(V).forEach((v, i) => { v.skin = v.skin || ['#A9744F', '#BC8860', '#8E5D3D'][i % 3]; v.belt = true; v.commercial = v.type !== 'car'; v.plate = v.plate || `MH ${72 + i * 2} ${v.commercial ? 'T' : 'CK'} ${3107 + i * 419}`; });
  const PICKS = [['red', 'Red car with a loaded roof rack'], ['white', 'White car with a marigold garland'], ['truck', 'Orange truck'], ['bus', 'Yellow bus']];
  const EXIT = { exit: true, n: 3, t: '14:02', sky: ['#A9C4D8', '#E6E6DD'], road: '#85878A', tree: '#5F7255', light: [1, 0.99, 0.96], shade: 0.26 };
  const CAMS = [ // entry lanes, at different times of the day; each vehicle entered once
    { n: 1, t: '09:12', sky: ['#8DB6D6', '#E9E2CF'], road: '#8F8C84', tree: '#64784F', light: [1, 0.97, 0.88], shade: 0.32, v: ['d1', 'red', 'd3'] },
    { n: 2, t: '07:38', sky: ['#B9C1C6', '#DADAD4'], road: '#85898C', tree: '#8A958D', light: [0.88, 0.92, 0.97], shade: 0.1, haze: 0.4, flip: true, v: ['d2', 'bus', 'd4'] },
    { n: 3, t: '05:51', sky: ['#33415A', '#C08B6B'], road: '#4B4F58', tree: '#2C3536', light: [0.58, 0.6, 0.72], shade: 0.05, dark: true, flip: true, v: ['d7', 'white', 'd8'] },
    { n: 4, t: '11:26', sky: ['#9FB0BC', '#D5D8D5'], road: '#6B6F73', tree: '#57695A', light: [0.82, 0.86, 0.9], shade: 0.06, wet: true, v: ['d5', 'd6', 'truck'] }
  ];
  const WIDE = { car: 1.75, truck: 2.12, bus: 2.18 }, TALL = { car: 0.985, truck: 1.4, bus: 1.32 }; // metres across, and height as a part of the width
  // Pinhole camera on a pole beside the lane. X = metres right of the lane centre, Y = height, z = metres beyond the stop line
  const POLE = 3.05, OFF = 1.2, NEAR = 5, HZ = 0.17;
  const lens = (w, h, flip) => {
    const u = h * 0.285, vx = Math.max(w * 0.5, h * 0.42) - OFF * u * 0.8, k = z => NEAR / (NEAR + z), fx = x => flip ? w - x : x;
    return { u, k, x: (X, z) => fx(vx + (X + OFF) * u * k(z)), y: (Y, z) => h * HZ + (POLE - Y) * u * k(z), p: (X, Y, z) => [fx(vx + (X + OFF) * u * k(z)), h * HZ + (POLE - Y) * u * k(z)] };
  };
  const tint = (cv, light, read) => { // the camera's light on a cut-out picture
    const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height; const g = m.getContext('2d', { willReadFrequently: !!read });
    g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${light.map(l => Math.round(l * 255)).join(',')})`; g.fillRect(0, 0, m.width, m.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(cv, 0, 0); g.globalCompositeOperation = 'source-over';
    return m;
  };
  function front(g, v, x, y, w, muddy, plate = true) { // one vehicle from the front, w = its width, y = the road under it
    g.save(); g.translate(x, y); g.scale(w, w);
    const r = window.vehicleArt.draw(g, v.type, v, false);
    if (v.rack) { // bags tied to the roof
      for (const [bx, by, bw, bh, col] of [[-0.29, -1.1, 0.27, 0.13, '#5C6B4A'], [-0.03, -1.13, 0.31, 0.16, '#3E4E6B'], [-0.17, -1.2, 0.27, 0.1, '#8A5A34']]) { fillr(g, bx, by, bw, bh, 0.035, lin(g, 0, by, 0, by + bh, shade(col, 0.12), shade(col, -0.1))); }
      for (const rx of [-0.2, 0.02, 0.19]) stroke(g, [[rx, -1.19], [rx + 0.02, -0.97]], 0.012, '#D9C27A');
      stroke(g, [[-0.33, -0.975], [0.33, -0.975]], 0.022, '#2A2E32');
    }
    if (v.garland) for (let i = 0; i <= 22; i++) { const q = i / 22, gx = mix(-0.33, 0.33, q), gy = -0.45 + Math.sin(q * Math.PI) * 0.1; oval(g, gx, gy, 0.021, 0.021, i % 4 === 3 ? '#F4D03A' : '#E8842A'); oval(g, gx - 0.005, gy - 0.006, 0.009, 0.009, 'rgba(255,240,190,.55)'); }
    const [px, py, pw, ph] = r.plate;
    if (plate) {
      fillr(g, px, py, pw, ph, 0.01, v.commercial ? '#EBC233' : '#F4F4F0'); g.lineWidth = 0.005; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeRect(px, py, pw, ph);
      g.save(); g.translate(px + pw / 2, py + ph * 0.8); g.scale(0.01, 0.01); g.font = `700 ${ph * 82}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#15181A'; g.fillText(v.plate, 0, 0, pw * 94); g.restore();
    }
    if (muddy) { // dried mud from the road, thick on the plate
      g.save(); g.beginPath(); g.rect(-0.5, -0.42, 1, 0.42); g.clip();
      for (let i = 0; i < 46; i++) { const s = seeded(i + 3.3); oval(g, mix(-0.47, 0.47, seeded(i + 1.1)), -0.07 - s * s * 0.3, 0.012 + seeded(i + 8.8) * 0.045, 0.008 + seeded(i + 6.1) * 0.022, `rgba(${i % 2 ? '116,92,64' : '98,76,52'},${0.16 + seeded(i + 2.2) * 0.3})`); }
      if (plate) for (let i = 0; i < 26; i++) oval(g, px + pw * seeded(i + 21), py + ph * mix(0.1, 0.95, seeded(i + 31)), pw * (0.05 + seeded(i + 41) * 0.1), ph * (0.2 + seeded(i + 51) * 0.28), `rgba(${i % 2 ? '121,97,68' : '104,82,57'},.88)`);
      g.restore();
    }
    g.restore();
    return r;
  }
  function crop(cv, v, cam, n) { // one camera's picture of a vehicle, and its colour-and-shape signature
    const w = 132, h = 132, c = cv.getContext('2d'); cv.width = w; cv.height = h;
    const len = v.type === 'car' ? w * (0.79 + seeded(n) * 0.04) : w * (0.65 + seeded(n) * 0.03), x = w / 2 + (seeded(n + 5) - 0.5) * 5, y = h * 0.95;
    const raw = document.createElement('canvas'); raw.width = w; raw.height = h;
    front(raw.getContext('2d', { willReadFrequently: true }), v, x, y, len, cam.exit, false); // the plate is left out: this compares looks only
    const px = tint(raw, cam.light, true).getContext('2d').getImageData(0, 0, w, h).data, X = 6, Y = 7, f = new Float32Array(X * Y * 4), n2 = new Uint16Array(X * Y);
    // the vehicle pixels only, corrected for the camera's light, on a grid tied to the vehicle's own width
    for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) {
      const o = (j * w + i) * 4, a = Math.floor(((i - x) / len + 0.56) / 1.12 * X), b = Math.floor((y - j) / len / 1.42 * Y);
      if (px[o + 3] < 225 || a < 0 || a >= X || b < 0 || b >= Y) continue;
      const q = b * X + a; n2[q]++; for (let k = 0; k < 3; k++) f[q * 4 + k] += px[o + k] / 255 / cam.light[k];
    }
    const full = (len / 2 * 1.12 / X) * (len / 2 * 1.42 / Y);
    for (let q = 0; q < X * Y; q++) { const m = n2[q], part = Math.min(1, m / full); for (let k = 0; k < 3; k++) f[q * 4 + k] = m ? (f[q * 4 + k] / m - 0.44) * part * 1.7 : 0; f[q * 4 + 3] = (part - 0.5) * 0.7; }
    const size = Math.hypot(...f) || 1; for (let i = 0; i < f.length; i++) f[i] /= size;
    // what the visitor sees
    c.fillStyle = lin(c, 0, 0, 0, h, shade(cam.road, 0.2), cam.road); c.fillRect(0, 0, w, h);
    const show = document.createElement('canvas'); show.width = w; show.height = h; front(show.getContext('2d'), v, x, y, len, cam.exit); c.drawImage(show, 0, 0);
    return f;
  }
  function plaza(v, cam, d) { // the empty lane, painted once per size
    const { w, h } = v, m = document.createElement('canvas'); m.width = Math.round(w * d); m.height = Math.round(h * d);
    const g = m.getContext('2d'); g.scale(d, d);
    const L = lens(w, h, cam.flip), hz = h * HZ, seed = cam.exit ? 9 : cam.n * 13, dim = a => cam.dark ? a * 0.45 : a;
    const face = (pts, f) => path(g, pts.map(q => L.p(...q)), f), lit = (col, k) => `rgb(${rgb(col).map((q, i) => clamp(Math.round(q * k * cam.light[i]), 0, 255)).join(',')})`;
    // sky, trees and the road coming in
    g.fillStyle = lin(g, 0, 0, 0, hz * 1.1, ...cam.sky); g.fillRect(0, 0, w, hz * 1.2);
    for (let i = 0; i < 46; i++) { const x = seeded(i + seed) * w, r = h * (0.022 + seeded(i + seed + 40) * 0.05); oval(g, x, hz - r * 0.4, r * 1.7, r, shade(cam.tree, (seeded(i + 4) - 0.5) * 0.09)); }
    g.fillStyle = lin(g, 0, hz, 0, h, lit('#9FA081', 1), lit('#85836A', 0.9)); g.fillRect(0, hz, w, h);
    const tar = lin(g, 0, hz, 0, h, shade(cam.road, 0.1), cam.road, shade(cam.road, -0.07));
    face([[-13, 0, -4], [12, 0, -4], [12, 0, 24], [4.5, 0, 160], [-5, 0, 160], [-13, 0, 24]], tar);
    for (const X of [-4.7, 4.7]) for (let z = 26; z < 90; z += 9) face([[X * 0.5 - 0.09, 0, z], [X * 0.5 + 0.09, 0, z], [X * 0.5 + 0.09, 0, z + 4], [X * 0.5 - 0.09, 0, z + 4]], 'rgba(240,240,232,.6)');
    face([[-0.42, 0, -4], [0.42, 0, -4], [0.36, 0, 22], [-0.36, 0, 22]], 'rgba(16,18,20,.16)'); // oil in the middle of the lane
    for (const s of [-1, 1]) face([[s * 0.98, 0, -4], [s * 0.66, 0, -4], [s * 0.66, 0, 20], [s * 0.98, 0, 20]], 'rgba(20,22,24,.09)'); // where the wheels run
    for (let i = 0; i < w * h / 70; i++) { const y = hz + (h - hz) * Math.sqrt(seeded(i + 0.7 + seed)); g.fillStyle = i % 2 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.06)'; g.fillRect(seeded(i + 0.3) * w, y, 1.2, 0.8); }
    if (cam.wet) for (let i = 0; i < 9; i++) { const [x, y] = L.p(mix(-1.4, 1.4, seeded(i + 60)), 0, mix(0, 12, seeded(i + 70))), r = h * 0.1 * L.k(mix(0, 12, seeded(i + 70))); oval(g, x, y, r, r * 0.2, 'rgba(214,226,234,.28)'); }
    // vehicles waiting in the lanes on both sides
    const park = (type, color, X, z, more) => { const cv = document.createElement('canvas'), W = WIDE[type] * L.u * L.k(z), a = document.createElement('canvas'); a.width = Math.ceil(W * 1.5 * d); a.height = Math.ceil(W * 1.6 * d); const q = a.getContext('2d'); q.scale(d, d); front(q, { type, color, skin: '#8E5D3D', belt: true, plate: '', ...more }, W * 0.75, W * 1.5, W, false, false); const [x, y] = L.p(X, 0, z); g.drawImage(tint(a, cam.light), x - W * 0.75, y - W * 1.5, W * 1.5, W * 1.6); };
    park('truck', ['#6C7F8E', '#A4553A', '#5C7363', '#B08A3C'][seed % 4], -4.9, 15, { cargo: '#C9B48A' }); park('car', ['#D5D8DA', '#5E6672', '#8C3B3B', '#4C5A6E'][(seed + 1) % 4], 4.9, 11);
    if (cam.haze) { g.fillStyle = lin(g, 0, 0, 0, h * 0.62, `rgba(214,217,214,${cam.haze + 0.3})`, `rgba(214,217,214,${cam.haze})`, 'rgba(214,217,214,0)'); g.fillRect(0, 0, w, h * 0.62); }
    // islands with a painted kerb
    for (const s of [1, -1]) {
      face([[s * 1.65, 0.26, -4], [s * 3.2, 0.26, -4], [s * 3.2, 0.26, 13], [s * 1.65, 0.26, 13]], lin(g, 0, hz, 0, h, lit('#B4B2A9', 1), lit('#C2C0B7', 0.94)));
      for (let z = 12.4, i = 0; z > -4; z -= 0.8, i++) face([[s * 1.65, 0, z], [s * 1.65, 0.26, z], [s * 1.65, 0.26, z - 0.8], [s * 1.65, 0, z - 0.8]], i % 2 ? lit('#23272A', 1) : lit('#E9E7DE', s > 0 ? 0.98 : 0.86));
      face([[s * 1.65, 0, -4], [s * 1.42, 0, -4], [s * 1.56, 0, 13], [s * 1.65, 0, 13]], 'rgba(0,0,0,.17)');
      for (let j = 0; j < 4; j++) face([[s * 2.1, 0.26 + j * 0.24, 12.6], [s * 2.8, 0.26 + j * 0.24, 12.6], [s * 2.8, 0.5 + j * 0.24, 12.6], [s * 2.1, 0.5 + j * 0.24, 12.6]], j % 2 ? lit('#24282B', 1) : lit('#E2B322', 1)); // crash drum at the nose
    }
    // shade of the canopy, and its posts
    face([[-14, 0, -4], [14, 0, -4], [14, 0, 5.4], [-14, 0, 5.4]], `rgba(18,24,32,${cam.shade})`);
    const post = (X, z) => { const y0 = 0.26; face([[X - 0.16, y0, z], [X + 0.16, y0, z], [X + 0.16, 7, z], [X - 0.16, 7, z]], lin(g, L.x(X - 0.16, z), 0, L.x(X + 0.16, z), 0, lit('#8D9498', 1), lit('#E4E7E7', 1), lit('#7F868A', 1))); for (let j = 0; j < 5; j++) face([[X - 0.17, y0 + j * 0.24, z], [X + 0.17, y0 + j * 0.24, z], [X + 0.17, y0 + j * 0.24 + 0.24, z], [X - 0.17, y0 + j * 0.24 + 0.24, z]], j % 2 ? lit('#24282B', 1) : lit('#E2B322', 1)); };
    post(2.45, 5.2); post(-2.45, 5.2);
    // the booth: its lane side has the window the operator works at
    const B = { x0: -3.05, x1: -1.98, z0: 1.5, z1: 3.9, y0: 0.26, y1: 2.62 }, q = (z0, z1, y0, y1, f) => face([[B.x1, y0, z0], [B.x1, y0, z1], [B.x1, y1, z1], [B.x1, y1, z0]], f), n = (x0, x1, y0, y1, f) => face([[x0, y0, B.z0], [x1, y0, B.z0], [x1, y1, B.z0], [x0, y1, B.z0]], f);
    const glass = cam.dark ? '#F3D9A0' : '#33434C';
    q(B.z0, B.z1, B.y0, B.y1, lit('#CDD2D2', 1)); q(B.z0, B.z1, 1.02, 1.2, lit('#2E7794', 1)); q(1.85, 3.5, 1.24, 2.25, glass);
    n(B.x0, B.x1, B.y0, B.y1, lit('#EDEFEE', 1)); n(B.x0, B.x1, 1.02, 1.2, lit('#2E7794', 1.05)); n(-2.9, -2.12, 1.24, 2.25, glass);
    g.save(); g.beginPath(); [[-2.9, 1.24], [-2.12, 1.24], [-2.12, 2.25], [-2.9, 2.25]].forEach(([X, Y], i) => g[i ? 'lineTo' : 'moveTo'](...L.p(X, Y, B.z0))); g.clip();
    const [ox, oy] = L.p(-2.46, 1.82, B.z0), o = L.u * L.k(B.z0); fillr(g, ox - o * 0.23, oy + o * 0.13, o * 0.46, o * 0.6, o * 0.1, lit('#8FA3B5', 1)); oval(g, ox, oy, o * 0.105, o * 0.135, lit('#8E5D3D', 1)); oval(g, ox, oy - o * 0.07, o * 0.11, o * 0.09, '#1D1A18');
    path(g, [L.p(-2.62, 2.25, B.z0), L.p(-2.42, 2.25, B.z0), L.p(-2.62, 1.24, B.z0), L.p(-2.82, 1.24, B.z0)], 'rgba(255,255,255,.1)'); g.restore();
    face([[B.x0 - 0.12, B.y1, B.z0 - 0.12], [B.x1 + 0.14, B.y1, B.z0 - 0.12], [B.x1 + 0.14, B.y1 + 0.14, B.z0 - 0.12], [B.x0 - 0.12, B.y1 + 0.14, B.z0 - 0.12]], lit('#7F878B', 1));
    // barrier post, on the far island; entry barriers stand open
    const [bx, by] = L.p(1.98, 0.26, 0.25), s1 = L.u * L.k(0.25); fillr(g, bx - s1 * 0.13, by - s1 * 0.95, s1 * 0.26, s1 * 0.97, s1 * 0.03, lin(g, bx - s1 * 0.13, 0, bx + s1 * 0.13, 0, lit('#E0A81E', 1), lit('#B98612', 1))); fillr(g, bx - s1 * 0.15, by - s1 * 1, s1 * 0.3, s1 * 0.07, 1, lit('#2B2F33', 1));
    if (!cam.exit) arm(g, L, 1);
    if (cam.dark) { const [lx, ly] = L.p(-1.5, 1.7, 2.2); for (const [x, y, r, a] of [[lx, ly, h * 0.42, 0.34], [L.x(0, 1), L.y(0, 1), h * 0.6, 0.2]]) { const e = g.createRadialGradient(x, y, 0, x, y, r); e.addColorStop(0, `rgba(255,214,140,${a})`); e.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h); } }
    // what the lens and sensor add, drawn over the vehicles too
    const over = document.createElement('canvas'); over.width = m.width; over.height = m.height; const k = over.getContext('2d'); k.scale(d, d);
    const e = k.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.56); e.addColorStop(0, 'rgba(8,12,18,0)'); e.addColorStop(1, 'rgba(8,12,18,.36)'); k.fillStyle = e; k.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 22; i++) { k.fillStyle = i % 2 ? 'rgba(0,0,0,.075)' : 'rgba(255,255,255,.07)'; k.fillRect(seeded(i + 0.21) * w, seeded(i + 0.83) * h, 1, 1); }
    if (cam.wet) for (let i = 0; i < 60; i++) { const x = seeded(i + 5.5) * w, y = seeded(i + 9.5) * h; stroke(k, [[x, y], [x - 1.5, y + h * 0.045]], 0.7, 'rgba(230,238,244,.26)'); }
    return { bg: m, over, L };
  }
  function arm(g, L, open) { // a red and white arm, hinged on the far island
    const a = open * 1.38, y0 = 1.13, p = r => L.p(1.98 - Math.cos(a) * r, y0 + Math.sin(a) * r, 0.25), t = L.u * L.k(0.25) * 0.1;
    stroke(g, [p(-0.35), p(0)], t * 1.7, '#3B4045');
    for (let i = 0; i < 9; i++) { g.lineCap = 'butt'; const [x0, y1] = p(i * 0.4), [x1, y2] = p((i + 1) * 0.4); g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y2); g.lineWidth = t; g.strokeStyle = i % 2 ? '#F2F1EC' : '#C22A2A'; g.stroke(); }
    const [lx, ly] = p(0); oval(g, lx, ly - t * 1.9, t * 0.62, t * 0.62, open > 0.5 ? '#35D07F' : '#E23B3B');
  }
  const withArt = build => box => { // waits for the vehicle drawings, then starts
    let inner = null, sized = false;
    const ready = () => { if (inner || !window.vehicleArt) return; inner = build(box); if (sized) { inner.size(); inner.still(); } };
    if (!window.vehicleArt) { let s = document.querySelector('script[src="js/vehicles.js"]'); if (!s) { s = document.createElement('script'); s.src = 'js/vehicles.js'; document.body.append(s); } s.addEventListener('load', ready); }
    ready();
    return { size() { sized = true; if (inner) inner.size(); }, still() { if (inner) inner.still(); }, open() { if (inner && inner.open) inner.open(); }, frame(dt) { ready(); if (inner) inner.frame(dt); } };
  };
  function toll(box) {
    const cv = box.querySelector('canvas'), picks = box.querySelector('.proj-picks'), hint = box.querySelector('.proj-hint'), spare = document.createElement('canvas');
    const RAMP = ['#17384A', '#24587A', '#2E7794', '#21918C', '#35B779', '#90D743', '#FDE725'];
    // seconds: the vehicle stops at the exit, the search starts, one entry record per lane, a vehicle's way to the entry camera
    const LOCK = 1.5, SEARCH = 2.6, EVERY = 1.55, COME = 1.6, STOP = 1.15, GAP = 7.5;
    let c, W, H, views = [], sprites = new Map(), t = 0, who = 0, chosen = false, told = '';
    const q = PICKS.map(([k, name], i) => {
      const b = el('button', 'proj-pick'), th = document.createElement('canvas'); b.type = 'button'; b.setAttribute('aria-label', name); b.append(th); picks.append(b);
      b.addEventListener('click', () => { chosen = true; hint.setAttribute('aria-live', 'polite'); start(i); if (calm) still(); });
      return { b, k, name, f: crop(th, V[k], EXIT, i + 3) };
    });
    // Signatures of the passing vehicles, worked out one at a time so that the page stays smooth
    const seenAs = CAMS.map((cam, r) => cam.v.map((k, i) => ({ k, f: null, make() { this.f = this.f || crop(spare, V[k], cam, r * 10 + i); } }))), todo = seenAs.flat();
    const score = (r, i) => { const s = seenAs[r][i]; s.make(); return Math.max(0, s.f.reduce((a, v, k) => a + v * q[who].f[k], 0)); };
    const enters = (r, i) => SEARCH - 0.9 + r * 0.22 + i * EVERY, reads = (r, i) => enters(r, i) + COME;
    let match = null; // the entry record that fits, worked out once per search
    const best = () => match || (match = CAMS.flatMap((cam, r) => cam.v.map((_, i) => ({ r, i, s: score(r, i) }))).sort((x, y) => y.s - x.s)[0]);
    const foundAt = () => reads(best().r, best().i) + 0.12;

    function sprite(k, cam, v) { // the vehicle in this camera's light, drawn once
      const key = k + (cam.exit ? 'x' : cam.n);
      if (!sprites.has(key)) {
        const d = cv.width / W, o = V[k], w = WIDE[o.type] * v.L.u, m = document.createElement('canvas'); m.width = Math.ceil(w * 1.5 * d); m.height = Math.ceil(w * 1.6 * d);
        const g = m.getContext('2d'); g.scale(d, d); front(g, o, w * 0.75, w * 1.5, w, cam.exit);
        const s = tint(m, cam.light);
        if (cam.dark) { // headlamps on
          const e = s.getContext('2d'); e.setTransform(d, 0, 0, d, 0, 0); e.globalCompositeOperation = 'lighter';
          for (const sx of [-1, 1]) { const x = w * (0.75 + sx * 0.385), y = w * (1.5 - (o.type === 'car' ? 0.335 : 0.3)), r = w * 0.27, l = e.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, 'rgba(255,248,226,1)'); l.addColorStop(0.16, 'rgba(255,240,200,.75)'); l.addColorStop(1, 'rgba(255,226,160,0)'); e.fillStyle = l; e.fillRect(x - r, y - r, r * 2, r * 2); }
        }
        sprites.set(key, { m: s, w });
      }
      return sprites.get(key);
    }
    function size() {
      [c, W, H] = fit(cv); sprites.clear();
      if (!W || !H) return;
      const big = W >= 620, p = big ? 16 : 12, gap = big ? 34 : 8, lw = big ? Math.round((W - 2 * p - gap) * 0.43) : Math.round((W - 2 * p - 10) * 0.56), h1 = big ? Math.round((H - 2 * p) * 0.7) : Math.round(H * 0.42);
      const x2 = big ? p + lw + gap : p, y2 = big ? p : p + h1 + 8, w2 = (W - p - x2 - 8) / 2, h2 = (H - p - y2 - 8) / 2;
      views = [{ x: p, y: p, w: lw, h: h1 }, ...[0, 1, 2, 3].map(r => ({ x: x2 + (r % 2) * (w2 + 8), y: y2 + (r >> 1) * (h2 + 8), w: w2, h: h2 }))];
      views.forEach((v, i) => Object.assign(v, plaza(v, i ? CAMS[i - 1] : EXIT, cv.width / W)));
      views.sig = big ? { x: p, y: p + h1, w: lw, h: H - 2 * p - h1, cols: 28, head: 34, big } : { x: p + lw + 10, y: p, w: W - 2 * p - lw - 10, h: h1, cols: 12, head: 40 };
    }
    function vehicle(v, k, cam, z) { // returns the box a detector would draw
      const s = sprite(k, cam, v), n = v.L.k(z), w = s.w * n, [x, y] = v.L.p(0, 0, z), o = V[k], tall = w * (TALL[o.type] + (o.rack ? 0.22 : 0));
      c.drawImage(s.m, x - w * 0.75, y - w * 1.5, w * 1.5, w * 1.6);
      return [x - w * 0.6, y - tall - w * 0.02, w * 1.2, tall + w * 0.04];
    }
    function inView(v, cam, clock, fn, tags) { // clip to one camera picture, then its caption
      c.save(); c.beginPath(); c.rect(v.x, v.y, v.w, v.h); c.clip(); c.translate(v.x, v.y); c.drawImage(v.bg, 0, 0, v.w, v.h);
      fn(); c.drawImage(v.over, 0, 0, v.w, v.h); if (tags) tags();
      const chip = (text, right) => { const cw = c.measureText(text).width + 12, x = right ? v.w - cw : 0; c.fillStyle = 'rgba(16,18,20,.72)'; c.fillRect(x, v.h - 20, cw, 20); c.fillStyle = '#fff'; c.fillText(text, x + 6, v.h - 6); };
      c.font = `600 13px ${FONT}`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; // in the two corners, clear of the vehicle
      chip(`${cam.exit ? 'Exit' : 'Entry'} ${cam.n}`); chip(cam.t + (v.w > 300 ? ':' + String(Math.floor(10 + clock * 2) % 60).padStart(2, '0') : ''), true);
      c.restore();
    }
    const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3), gone = (s, a) => STOP - s * s * a; // braking to the stop line, then driving off under the camera
    function say(s) { if (s !== told) { told = s; hint.textContent = s; } }
    function draw() {
      if (!W || !H) return;
      const me = q[who], [v1] = views, S = views.sig, m = t > SEARCH ? best() : null, stop = m ? foundAt() : Infinity, found = t >= stop, clock = Math.min(t, stop), short = v1.w < 260;
      c.clearRect(0, 0, W, H);
      let b = null;
      const away = Math.max(0, t - stop - 1.7), z = away ? gone(away, 5) : mix(STOP + GAP, STOP, ease(t / LOCK));
      inView(v1, EXIT, t, () => { // the exit lane, with the next vehicle waiting behind
        vehicle(v1, q[(who + 1) % q.length].k, EXIT, mix(STOP + GAP * 2, STOP + GAP, ease(t / LOCK)));
        if (z > -3.4) b = vehicle(v1, me.k, EXIT, z);
        arm(c, v1.L, ease((t - stop - 0.6) / 0.8));
      }, () => {
        if (!b || away > 0.35) return;
        if (t < LOCK) { corners(c, ...b, '#fff'); return; }
        c.strokeStyle = HOT; c.lineWidth = 3; c.strokeRect(...b);
        label(c, found ? `${short ? '' : 'Entered '}${CAMS[m.r].t}, lane ${CAMS[m.r].n}` : short ? 'Plate unread' : 'Plate cannot be read', b[0] - 1.5, b[1], HOT, INK, v1.w);
      });
      // its signature: the real numbers this demo compares
      const rows = 168 / S.cols, top = S.y + S.head, cw = S.w / S.cols, ch = Math.min((S.h - S.head) / rows, cw * 1.35), on = Math.floor(clamp((t - LOCK) / (SEARCH - LOCK), 0, 1) * 168);
      c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = INK; c.font = `600 ${S.big ? 15 : 13}px ${FONT}`;
      if (S.big) c.fillText('Its signature: 168 numbers', S.x, S.y + 24); else { c.fillText('Its signature:', S.x, S.y + 13); c.fillText('168 numbers', S.x, S.y + 30); }
      for (let i = 0; i < 168; i++) { c.fillStyle = i < on ? RAMP[clamp(Math.floor((me.f[i] * 4.4 + 0.5) * 7), 0, 6)] : '#D3D6DB'; c.fillRect(S.x + (i % S.cols) * cw, top + Math.floor(i / S.cols) * ch, cw - 1.5, ch - 1.5); }
      CAMS.forEach((cam, r) => { // the entry lanes, replayed; everything stops at the match
        const v = views[r + 1], here = m && m.r === r, tags = [];
        inView(v, cam, clock, () => {
          for (let i = cam.v.length - 1; i >= 0; i--) { // the one furthest away first
            const s = clock - enters(r, i), left = s - COME - 0.45;
            if (s <= 0 || left > 0.75) continue;
            const b = vehicle(v, cam.v[i], cam, left > 0 ? gone(left, 8.5) : mix(26, STOP, 1 - Math.pow(1 - Math.min(1, s / COME), 1.7)));
            const ahead = i ? clock - enters(r, i - 1) - COME - 0.45 : 9; // still in front of it, or gone
            if (left < 0.25 && s > 0.5 && ahead > 0.5) tags.push([b, i, clock >= reads(r, i)]);
          }
        }, () => {
          for (const [b, i, read] of tags) {
            if (!read) { corners(c, ...b, '#fff', 1.5); continue; }
            const is = here && m.i === i; c.strokeStyle = is ? HOT : 'rgba(255,255,255,.8)'; c.lineWidth = is ? 3 : 1.5; c.strokeRect(...b);
            label(c, `${score(r, i).toFixed(2)}${is ? ' match' : ''}`, b[0] - (is ? 1.5 : 0.75), b[1], is ? HOT : 'rgba(16,18,20,.8)', is ? INK : '#fff', v.w);
          }
          if (found && !here) { c.fillStyle = `rgba(233,234,238,${0.62 * ease((t - stop) / 0.4)})`; c.fillRect(0, 0, v.w, v.h); }
        });
      });
      if (found) {
        const v = views[m.r + 1]; c.strokeStyle = HOT; c.lineWidth = 4; c.strokeRect(v.x + 2, v.y + 2, v.w - 4, v.h - 4);
        if (S.big) { const k = ease((t - stop) / 0.5), x0 = v1.x + v1.w, gx = x0 + 17, y0 = v1.y + v1.h * 0.5, yb = v.y + v.h * 0.5, mid = views[1].y + views[1].h + 4, far = m.r % 2; // the line runs between the pictures
          stroke(c, [[x0, y0], [gx, y0], [gx, mix(y0, far ? mid : yb, k)], ...(k > 0.98 ? far ? [[v.x + v.w * 0.5, mid], [v.x + v.w * 0.5, m.r > 1 ? v.y : v.y + v.h]] : [[v.x, yb]] : [])], 3, '#24587A'); }
      }
      const name = me.name[0].toLowerCase() + me.name.slice(1), an = /^[aeiou]/.test(name) ? 'An' : 'A';
      say(t < SEARCH ? `${an} ${name} stops at the exit. Its plate is covered in mud.` : found ? `Entry found: lane ${CAMS[m.r].n} at ${CAMS[m.r].t}, plate ${V[me.k].plate}.` : 'Comparing it with the photos from the entry lanes.');
    }
    function start(i) { who = i; t = 0; match = null; q.forEach((p, j) => p.b.setAttribute('aria-pressed', j === i)); }
    function still() { if (calm) { t = SEARCH + 0.01; t = foundAt() + 1.6; } draw(); }
    start(0);
    return {
      size, still, open() { start(who); },
      frame(dt) { t += dt; const n = todo.shift(); if (n) n.make(); if (t > SEARCH && t > foundAt() + 3.4) { if (chosen) t = foundAt() + 1.65; else start((who + 1) % q.length); } draw(); }
    };
  }

  // ── 3. Data capture, then labelling: one clean picture per vehicle, then boxes that snap ──
  const CLS = [['Car', '#FDE725'], ['Truck', '#8FD4FF'], ['Bus', '#FFB27A'], ['Auto rickshaw', '#5EE0A0'], ['Motorcycle', '#FF9DB0']], KIND = { car: 0, truck: 1, bus: 2, auto_rickshaw: 3, motorcycle: 4 };
  const BULK = { car: [1.75, 0.985, 0.58], truck: [2.15, 1.4, 0.64], bus: [2.2, 1.32, 0.64], auto_rickshaw: [1.35, 1.26, 0.57], motorcycle: [0.8, 2.13, 0.6] }; // metres across; height and half the box as parts of that
  const roadCam = (w, h) => { const u = Math.min(h * 0.135, w * 0.125), k = z => 9 / (9 + z); return { u, k, p: (X, Y, z) => [w * 0.5 + X * u * k(z), h * 0.2 + (5.4 - Y) * u * k(z)] }; };
  function highwayView(w, h, d) { // an empty three-lane road from a gantry
    const m = document.createElement('canvas'); m.width = Math.round(w * d); m.height = Math.round(h * d); const g = m.getContext('2d'); g.scale(d, d);
    const L = roadCam(w, h), hz = h * 0.2, face = (pts, f) => path(g, pts.map(q => L.p(...q)), f);
    g.fillStyle = lin(g, 0, 0, 0, hz * 1.1, '#9DBDD3', '#E3E4DA'); g.fillRect(0, 0, w, hz * 1.2);
    for (let i = 0; i < 7; i++) { const x = w * (i / 6), r = w * (0.12 + seeded(i + 3) * 0.1); oval(g, x, hz + r * 0.24, r * 1.5, r * 0.42, `rgba(134,150,146,${0.35 + seeded(i) * 0.2})`); }
    for (let i = 0; i < 60; i++) { const r = h * (0.014 + seeded(i + 40) * 0.028); oval(g, seeded(i + 9) * w, hz - r * 0.35, r * 1.8, r, shade('#6A7F5E', (seeded(i + 4) - 0.5) * 0.09)); }
    g.fillStyle = lin(g, 0, hz, 0, h, '#A9A786', '#8C8B66'); g.fillRect(0, hz, w, h);
    for (let i = 0; i < w * h / 160; i++) { const y = hz + (h - hz) * Math.sqrt(seeded(i + 0.7)); g.fillStyle = i % 2 ? 'rgba(70,82,42,.22)' : 'rgba(214,206,160,.18)'; g.fillRect(seeded(i + 0.3) * w, y, 2.2, 1.1); }
    face([[-6.9, 0, -4], [6.9, 0, -4], [6.9, 0, 500], [-6.9, 0, 500]], lin(g, 0, hz, 0, h, '#A3A5A5', '#7C7F82', '#6C6F72'));
    for (const X of [-3.5, 0, 3.5]) for (const s of [-0.75, 0.75]) face([[X + s - 0.3, 0, -4], [X + s + 0.3, 0, -4], [X + s + 0.3, 0, 120], [X + s - 0.3, 0, 120]], 'rgba(28,30,32,.09)');
    for (const X of [-5.25, 5.25]) face([[X - 0.09, 0, -4], [X + 0.09, 0, -4], [X + 0.09, 0, 400], [X - 0.09, 0, 400]], X < 0 ? '#E3C24A' : '#EDEDE6');
    for (const X of [-1.75, 1.75]) for (let z = -4; z < 160; z += 9) face([[X - 0.08, 0, z], [X + 0.08, 0, z], [X + 0.08, 0, z + 3.4], [X - 0.08, 0, z + 3.4]], 'rgba(240,240,234,.88)');
    for (let i = 0; i < w * h / 70; i++) { const y = hz + (h - hz) * Math.sqrt(seeded(i + 0.9)); g.fillStyle = i % 2 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(seeded(i + 0.1) * w, y, 1.2, 0.8); }
    for (let z = 150; z > -4; z -= 1.7) { // shrubs on the median, kerb in front of them
      const [x, y] = L.p(-8.1 - seeded(z) * 0.5, 0.2, z), r = L.u * L.k(z) * (0.55 + seeded(z + 3) * 0.35); oval(g, x, y - r * 0.55, r, r * 0.8, shade('#5E7A45', (seeded(z + 6) - 0.5) * 0.12)); oval(g, x - r * 0.2, y - r * 0.8, r * 0.55, r * 0.4, 'rgba(176,196,120,.28)');
    }
    for (let z = 119, i = 0; z > -4; z -= 1, i++) face([[-7, 0, z], [-7, 0.24, z], [-7, 0.24, z - 1], [-7, 0, z - 1]], i % 2 ? '#2A2D2F' : '#DAD8CF');
    for (let z = 120; z > -4; z -= 4) { const [x, y] = L.p(7.5, 0, z), [, y1] = L.p(7.5, 0.75, z), t = L.u * L.k(z) * 0.09; g.fillStyle = '#6E7579'; g.fillRect(x - t / 2, y1, t, y - y1); } // guard rail
    face([[7.45, 0.45, -4], [7.45, 0.8, -4], [7.45, 0.8, 300], [7.45, 0.45, 300]], lin(g, w * 0.5, 0, w, 0, '#B9BFC1', '#D7DBDC')); face([[7.45, 0.6, -4], [7.45, 0.65, -4], [7.45, 0.65, 300], [7.45, 0.6, 300]], 'rgba(60,66,70,.4)');
    for (const z of [95, 60, 36, 19]) { const a = L.p(-8.2, 0, z), b = L.p(-8.2, 8.6, z), e = L.p(-6.4, 8.9, z), t = Math.max(1, L.u * L.k(z) * 0.13); stroke(g, [a, b, e], t, '#8B9296'); stroke(g, [e, [e[0] - t * 4, e[1]]], t * 1.7, '#5C6367'); }
    return { bg: m, L };
  }
  function annotate(box) {
    const cv = box.querySelector('canvas'), list = box.querySelector('ol'), file = box.querySelector('.proj-file p'), hint = box.querySelector('.proj-hint'), act = n => box.querySelector(`[data-act=${n}]`);
    const LOOK = { skin: '#8E5D3D', belt: true, shirt: '#3B5B8C', helmet: true, riders: 1, cargo: '#C9B48A', plate: '' };
    // the capture run: type, colour, lane, metres away when it starts. The fourth one loses its track for a moment.
    const RUN = [['car', '#A5282B', 0, 24], ['auto_rickshaw', '#E0B02C', 1, 33], ['truck', '#C8642A', -1, 44], ['car', '#DADCDA', 1, 57], ['motorcycle', '#3A5F8C', 0, 68], ['bus', '#2E6FA8', -1, 82]].map(([type, color, lane, z], i) => ({ ...LOOK, type, color, X: lane * 3.5, z, id: i + 3 }));
    const STILL = [['bus', '#C8452F', -1, 30], ['car', '#9AA3AE', 1, 24], ['motorcycle', '#8C3B3B', 0.1, 15], ['truck', '#4B6E57', -1, 11.5], ['auto_rickshaw', '#E0B02C', 1, 7.5], ['car', '#E4E5E2', 0, 2.6]].map(([type, color, lane, z]) => ({ ...LOOK, type, color, X: lane * 3.5, z, cargo: '#D8D2C4' }));
    const SPEED = 10.5, IN = 14, OUT = 2.4, HOLD = 0.9, wrong = STILL.findIndex(v => v.type === 'auto_rickshaw'), ZONE = [[-5.2, IN], [5.2, IN], [5.2, OUT - 0.9], [-5.2, OUT - 0.9]];
    let c, W, H, view, sprites = new Map(), mode = 'capture', manual = false, t = 0, saved = [], things = [], marks = [], drag = null, told = '', hand = null;
    const say = s => { if (s !== told) { told = s; hint.textContent = s; } };
    function sprite(v) {
      const key = v.type + v.color;
      if (!sprites.has(key)) { const d = cv.width / W, w = BULK[v.type][0] * view.L.u * 1.15, m = document.createElement('canvas'), hi = BULK[v.type][1] + 0.12; m.width = Math.ceil(w * 1.5 * d); m.height = Math.ceil(w * (hi + 0.12) * d); const g = m.getContext('2d'); g.scale(d, d); front(g, v, w * 0.75, w * hi, w, false, v.type !== 'motorcycle'); sprites.set(key, { m, w, hi }); }
      return sprites.get(key);
    }
    function put(v, z) { // draws it and returns the box a detector would give
      const s = sprite(v), [m, tall, half] = BULK[v.type], w = m * view.L.u * view.L.k(z), [x, y] = view.L.p(v.X, 0, z);
      c.drawImage(s.m, x - w * 0.75, y - w * s.hi, w * 1.5, w * (s.hi + 0.12));
      return [x - half * w, y - tall * w, half * 2 * w, tall * w + w * 0.02];
    }
    function size() { [c, W, H] = fit(cv); sprites.clear(); if (W && H) { view = highwayView(W, H, cv.width / W); if (mode === 'label') label2(true); } }
    const slot = i => { const n = RUN.length, p = 10, w = Math.min(104, (W - p * 2 - (n - 1) * 6) / n); return [p + i * (w + 6), H - w * 0.72 - 8, w, w * 0.72]; };
    function begin() { mode = 'capture'; manual = false; t = 0; saved = []; marks = []; hand = null; file.textContent = 'Saved pictures'; list.replaceChildren(); }
    function drawCapture() {
      c.drawImage(view.bg, 0, 0, W, H);
      const zone = ZONE.map(([X, z]) => view.L.p(X, 0, z)); path(c, zone, 'rgba(53,183,121,.16)'); c.strokeStyle = '#5EE0A0'; c.lineWidth = 2; c.stroke();
      const on = RUN.map(v => [v, v.z - SPEED * t]).filter(q => q[1] > -3.2), tags = [];
      for (const [v, z] of on.slice().reverse()) { // far ones first
        const b = put(v, z), lost = v.id === 6 && z < 9.2 && z > 7.2; if (z > IN + 8 || z < -1.5) continue;
        if (z <= OUT && !saved.some(s => s.v === v)) { const m = document.createElement('canvas'), d = cv.width / W, pad = b[2] * 0.12, w = Math.max(b[2] + pad * 2, (b[3] + pad) / 0.72), x = clamp(b[0] + b[2] / 2 - w / 2, 0, Math.max(0, W - w)), y = b[1] + b[3] / 2 - w * 0.36; m.width = 208; m.height = 150; m.getContext('2d').drawImage(cv, x * d, y * d, w * d, w * 0.72 * d, 0, 0, 208, 150); saved.push({ v, m, at: t, from: [x, y, w, w * 0.72] }); const li = el('li'), sw = el('i'); sw.style.background = CLS[KIND[v.type]][1]; li.append(sw, `${CLS[KIND[v.type]][0]}, ID ${v.id}${v.id === 6 ? ' and 9' : ''}`); list.append(li); }
        tags.push([v, z, b, lost]);
      }
      for (const [v, z, b, lost] of tags) {
        if (lost) continue;
        const inside = z <= IN && z > OUT, id = v.id === 6 && z <= 7.2 ? 9 : v.id;
        if (!inside) { corners(c, ...b, z <= OUT ? '#5EE0A0' : '#fff'); continue; }
        c.strokeStyle = CLS[KIND[v.type]][1]; c.lineWidth = 2; c.strokeRect(...b); label(c, W < 480 ? `ID ${id}` : `ID ${id}, best view ${Math.round(b[2] * cv.width / W)} px`, b[0] - 1, b[1], CLS[KIND[v.type]][1], INK, W);
      }
      const [, sy] = slot(0); c.fillStyle = 'rgba(16,18,20,.74)'; c.fillRect(0, sy - 8, W, H);
      RUN.forEach((_, i) => { c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; c.strokeRect(...slot(i)); });
      saved.forEach((s, i) => { const k = 1 - Math.pow(1 - clamp((t - s.at) / 0.55, 0, 1), 3), a = slot(i), r = s.from.map((v, j) => mix(v, a[j], k)); c.drawImage(s.m, ...r); c.strokeStyle = '#5EE0A0'; c.lineWidth = 2; c.strokeRect(...r); });
      const swap = on.some(([v, z]) => v.id === 6 && z < 9.2 && z > 0.5);
      say(saved.length === RUN.length ? `${RUN.length} vehicles, ${RUN.length} pictures, no duplicates.` : swap ? 'The tracker gave this car a new ID. It is still saved once.' : 'The best view of each vehicle is kept until it leaves the green area.');
    }
    function label2(keep) { // freeze one frame and get it ready for labelling
      const old = keep ? marks.map(m => [m.i, m.cls]) : []; mode = 'label'; file.textContent = 'frame_0412.txt';
      const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height; const real = c; c = m.getContext('2d'); c.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); c.drawImage(view.bg, 0, 0, W, H);
      things = STILL.map(v => ({ cls: KIND[v.type], b: put(v, v.z) })); c = real; label2.scene = m; if (!keep) { t = 0; hand = null; }
      marks = []; old.forEach(([i, cls]) => mark(i, null, cls)); write();
    }
    function mark(i, from, cls) {
      if (i < 0 || !things[i] || marks.some(m => m.i === i)) return;
      marks.push({ i, cls: cls == null ? things[i].cls : cls, from: from || things[i].b, k: from && !calm ? 0 : 1 }); write();
    }
    function write() {
      list.replaceChildren(...marks.map(m => { const [x, y, w, h] = things[m.i].b, li = el('li'), sw = el('i'); sw.style.background = CLS[m.cls][1]; li.append(sw, `${m.cls} ${[(x + w / 2) / W, (y + h / 2) / H, w / W, h / H].map(v => clamp(v, 0, 1).toFixed(3)).join(' ')}`); return li; }));
    }
    function drawLabel() {
      c.drawImage(label2.scene, 0, 0, W, H);
      for (const m of marks) {
        const k = 1 - Math.pow(1 - m.k, 3), b = things[m.i].b, q = b.map((v, j) => mix(m.from[j], v, k)), [n, col] = CLS[m.cls];
        c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(...q); c.lineWidth = 3.6; c.strokeStyle = 'rgba(16,18,20,.55)'; c.strokeRect(...q); c.lineWidth = 2; c.strokeStyle = col; c.strokeRect(...q); if (m.k > 0.5 && (b[2] > 26 || W > 500)) label(c, n, q[0] - 1, q[1], col, INK, W);
      }
      if (hand) { const [x, y] = hand; c.save(); c.translate(x, y); c.scale(1.15, 1.15); c.beginPath(); [[0, 0], [0, 17], [4.2, 13.4], [7, 19.6], [9.8, 18.3], [7.1, 12.3], [12.4, 12]].forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = '#16181A'; c.stroke(); c.restore(); }
      if (drag) { const [x, y, w, h] = rect(); c.setLineDash([5, 4]); c.lineWidth = 2; c.strokeStyle = '#fff'; c.strokeRect(x, y, w, h); c.setLineDash([]); }
    }
    function autoLabel() { // the model labels, a person corrects the one mistake
      const n = things.length, done = 0.7 + n * 0.32, m = marks.find(q => q.i === wrong);
      for (let i = 0; i < n; i++) if (t > 0.7 + i * 0.32) { const b = things[i].b; mark(i, [b[0] - b[2] * 0.2, b[1] - b[3] * 0.16, b[2] * 1.4, b[3] * 1.3], i === wrong ? 0 : null); }
      if (t > done + 0.5 && t < done + 2.4) { const b = things[wrong].b, k = 1 - Math.pow(1 - clamp((t - done - 0.5) / 0.8, 0, 1), 3); hand = [mix(W * 0.96, b[0] + 20, k), mix(H * 0.94, b[1] - 8, k)]; } else hand = null;
      if (m && m.cls === 0 && t > done + 1.45) { m.cls = 3; write(); }
      say(t < 0.7 ? 'Now the labels. The model does the first pass.' : t < done + 0.5 ? 'The model does the first pass and draws every box.' : t < done + 1.45 ? 'One is wrong: that is an auto rickshaw, not a car.' : t < done + 3 ? 'Corrected by hand. The label file is updated.' : 'Your turn: clear the boxes and drag your own.');
      return t > done + 6.5;
    }
    const draw = () => { if (!W || !H) return; mode === 'capture' ? drawCapture() : drawLabel(); };
    const rect = () => [Math.min(drag.a[0], drag.b[0]), Math.min(drag.a[1], drag.b[1]), Math.abs(drag.a[0] - drag.b[0]), Math.abs(drag.a[1] - drag.b[1])];
    const iou = (p, q) => { const w = Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0]), h = Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]); if (w <= 0 || h <= 0) return 0; return w * h / (p[2] * p[3] + q[2] * q[3] - w * h); };
    function take(clear) { // the visitor takes over
      manual = true; hand = null; if (mode === 'capture') label2(); else if (!clear) { const m = marks.find(q => q.i === wrong); if (m) m.cls = 3; } if (clear) marks = []; write();
    }
    cv.addEventListener('pointerdown', e => { take(mode === 'label' && !manual && marks.length === things.length); drag = { a: at(cv, e), b: at(cv, e) }; cv.setPointerCapture(e.pointerId); draw(); });
    cv.addEventListener('pointermove', e => { if (drag) { drag.b = at(cv, e); draw(); } });
    const up = () => {
      if (!drag) return; const r = rect(); drag = null;
      const tap = r[2] < 8 && r[3] < 8, on = q => r[0] > q.b[0] && r[0] < q.b[0] + q.b[2] && r[1] > q.b[1] && r[1] < q.b[1] + q.b[3];
      const best = things.map((q, i) => [tap ? (on(q) ? 1 + i / 99 : 0) : iou(r, q.b), i]).sort((a, b) => b[0] - a[0])[0]; // a tap picks the vehicle in front
      if (best[0] < 0.2) say('Nothing to label there. Try a vehicle.');
      else if (marks.some(m => m.i === best[1])) say('That one already has a box.');
      else { mark(best[1], r); say(`Snapped to the ${CLS[things[best[1]].cls][0].toLowerCase()} and added to the label file.`); }
      draw();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = null; draw(); });
    act('auto').addEventListener('click', () => { take(); things.forEach((q, i) => mark(i, [q.b[0] - 16, q.b[1] - 16, q.b[2] + 32, q.b[3] + 32])); say(`${things.length} vehicles labelled. Now you only correct what is wrong.`); draw(); });
    act('clear').addEventListener('click', () => { take(true); say('Drag a box around a vehicle, or tap it. The box snaps to it.'); draw(); });
    act('capture').addEventListener('click', () => { begin(); if (calm) still(); else draw(); });
    function still() { if (calm && !manual && mode === 'capture') { label2(); things.forEach((_, i) => mark(i)); say('Drag a box around a vehicle, or tap it. The box snaps to it.'); } draw(); }
    begin();
    return {
      size, still, open() { if (!manual) begin(); },
      frame(dt) {
        t += dt; marks.forEach(m => { m.k = Math.min(1, m.k + dt * 2.6); });
        if (mode === 'capture') { if (saved.length === RUN.length && t > saved[RUN.length - 1].at + 2.2) label2(); }
        else if (!manual && autoLabel()) begin();
        draw();
      }
    };
  }

  // ── 4. AgroNex: a phone photographs one leaf. What the photo covers decides the answer ──
  const TONGUE = {
    en: { 'Late blight': 'Late blight', 'Early blight': 'Early blight', 'Septoria leaf spot': 'Septoria leaf spot', Healthy: 'Healthy', unsure: 'Not sure. Take a closer photo.', little: 'Too little leaf in the photo.',
      rot: 'Remove and destroy badly affected leaves; do not put them in compost.', air: 'Improve air flow by proper spacing and pruning; water at the base in the morning, not on the leaves.', ok: 'No treatment suggested; keep up regular scouting.' },
    hi: { 'Late blight': 'पछेती झुलसा', 'Early blight': 'अगेती झुलसा', 'Septoria leaf spot': 'सेप्टोरिया पत्ती धब्बा', Healthy: 'स्वस्थ', unsure: 'पक्का नहीं। पास से फ़ोटो लें।', little: 'फ़ोटो में पत्ती कम है।',
      rot: 'ज्यादा प्रभावित पत्तियाँ तोड़कर नष्ट करें; खाद के गड्ढे में न डालें।', air: 'उचित दूरी और छँटाई से हवा का प्रवाह बढ़ाएँ; पानी सुबह जड़ के पास दें, पत्तियों पर नहीं।', ok: 'किसी उपचार की आवश्यकता नहीं दिखती; नियमित निरीक्षण जारी रखें।' },
    mr: { 'Late blight': 'उशिरा येणारा करपा', 'Early blight': 'लवकर येणारा करपा', 'Septoria leaf spot': 'सेप्टोरिया पानांवरील ठिपके', Healthy: 'निरोगी', unsure: 'खात्री नाही. जवळून फोटो घ्या.', little: 'फोटोमध्ये पान कमी आहे.',
      rot: 'जास्त बाधित पाने काढून नष्ट करा; कंपोस्टमध्ये टाकू नका.', air: 'योग्य अंतर व छाटणी करून हवा खेळती ठेवा; पाणी सकाळी बुंध्याजवळ द्या, पानांवर नको.', ok: 'उपचाराची गरज दिसत नाही; नियमित पाहणी सुरू ठेवा.' }
  }, CARE = { 'Late blight': 'rot', 'Septoria leaf spot': 'rot', 'Early blight': 'air', Healthy: 'ok' };
  function leaf(box) {
    const cv = box.querySelector('canvas'), out = box.querySelector('.proj-verdict'), ol = box.querySelector('ol'), hint = box.querySelector('.proj-hint'), tip = box.querySelector('.proj-advice'), langs = [...box.querySelectorAll('[data-lang]')];
    const SHOT = 0.4, READ = 1.45, STAY = 5; // seconds after the phone is held still: photo, answer, next spot
    let c, W, H, pic, data, d = 1, pos = null, from = null, held = false, spots = [], R = 62, outline = null, spot = 0, move = 1, still = 0, away = 0, res = null, tongue = 'en', fixed = false, told = '', state = '';
    const bars = [0, 1, 2].map(() => { const li = el('li'), s = el('span'), a = el('span'), b = el('b'); a.style.display = 'inline'; s.append(a, b); li.append(s); ol.append(li); return { li, a, b }; });
    const say = s => { if (s !== told) { told = s; hint.textContent = s; } };
    function backdrop(g) { // the rest of the plant, out of focus
      g.fillStyle = lin(g, 0, 0, W, H, '#5F7449', '#46593A', '#3A4A31'); g.fillRect(0, 0, W, H);
      const soft = (x, y, rx, ry, rot, col, hard = 0.6) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1), v = rgb(col).join(','); q.addColorStop(0, `rgba(${v},.95)`); q.addColorStop(hard, `rgba(${v},.85)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
      for (let i = 0; i < 46; i++) { const k = seeded(i + 0.15), r = H * (0.12 + seeded(i + 0.8) * 0.22); soft(seeded(i) * W, seeded(i + 0.4) * H, r * 1.5, r * 0.62, seeded(i + 0.6) * 3, k < 0.45 ? '#6A8250' : k < 0.8 ? '#3C4A30' : '#93A066', 0.35); }
      for (let i = 0; i < 5; i++) stroke(g, [[W * (0.05 + i * 0.24), 0], [W * (0.12 + i * 0.22), H]], H * 0.02, 'rgba(122,146,86,.28)');
      for (const [x, y, r, col] of [[0.1, 0.2, 0.17, '#C23A25'], [0.215, 0.07, 0.14, '#B5451F'], [0.93, 0.8, 0.19, '#C4402A'], [0.8, 0.97, 0.15, '#CE7A2C'], [0.985, 0.42, 0.12, '#8FA04A']]) { // tomatoes
        const m = r * H, X = x * W, Y = y * H; soft(X, Y, m * 1.12, m * 1.04, 0, shade2(col, -34), 0.82); soft(X - m * 0.12, Y - m * 0.14, m * 0.86, m * 0.8, 0, col, 0.45); soft(X - m * 0.34, Y - m * 0.4, m * 0.3, m * 0.2, -0.5, '#F6D9C6', 0.15); soft(X, Y - m * 0.92, m * 0.46, m * 0.16, 0.1, '#5C7A3A', 0.5);
      }
    }
    const shade2 = (col, a) => '#' + rgb(col).map(v => clamp(v + a, 0, 255).toString(16).padStart(2, '0')).join('');
    function size() {
      [c, W, H] = fit(cv); if (!W || !H) return; d = cv.width / W; R = Math.max(46, Math.min(W * 0.17, H * 0.185));
      pic = document.createElement('canvas'); pic.width = cv.width; pic.height = cv.height;
      const g = pic.getContext('2d', { willReadFrequently: true }); g.setTransform(d, 0, 0, d, 0, 0); backdrop(g);
      const L = Math.min(W * 0.92, H * 1.95), cx = W / 2 - L * 0.48, cy = H * 0.54, half = u => 0.262 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.9) * (1 - u * 0.12);
      const bend = u => -0.05 * Math.sin(u * Math.PI) + 0.03 * u; // the middle vein curves a little
      const P = (u, v) => [cx + u * L, cy + (bend(u) + v) * L];
      const edge = [], n = 90; for (let i = 0; i <= n; i++) { const u = i / n, tooth = 0.013 * ((i % 5) / 5) + 0.008 * Math.sin(i * 0.9); edge.push(P(u, -half(u) - (u > 0.03 && u < 0.97 ? tooth : 0))); } for (let i = n; i >= 0; i--) { const u = i / n, tooth = 0.013 * ((i % 6) / 6) + 0.007 * Math.sin(i * 1.1); edge.push(P(u, half(u) + (u > 0.03 && u < 0.97 ? tooth : 0))); }
      outline = new Path2D(); edge.forEach(([x, y], i) => i ? outline.lineTo(x, y) : outline.moveTo(x, y)); outline.closePath();
      g.save(); g.shadowColor = 'rgba(14,22,10,.6)'; g.shadowBlur = 26 * d; g.shadowOffsetY = 12 * d; path(g, edge, '#4c7a34'); g.restore();
      stroke(g, [P(-0.09, 0.05), P(-0.03, 0.012), P(0.03, 0)], L * 0.013, '#7f9a55');
      g.save(); path(g, edge); g.clip();
      g.fillStyle = lin(g, cx, cy - L * 0.25, cx + L * 0.4, cy + L * 0.28, '#77a748', '#4f8536', '#3a6c2c'); g.fillRect(0, 0, W, H);
      const veins = []; for (let i = 1; i < 11; i++) for (const s of [-1, 1]) { const u = 0.05 + i * 0.083 + (s > 0 ? 0.025 : 0), h = half(Math.min(0.99, u + 0.1)); if (u < 0.95) veins.push([P(u, 0), P(u + 0.055, s * h * 0.5), P(u + 0.13 * (1 - u * 0.3), s * h * 0.98), s, u]); }
      for (const [a, b, e, s] of veins) { // the leaf swells between its veins
        g.save(); g.translate(0, s * L * 0.017); g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...e); g.lineWidth = L * 0.03; g.strokeStyle = s < 0 ? 'rgba(20,48,14,.13)' : 'rgba(190,220,130,.12)'; g.stroke(); g.translate(0, -s * L * 0.032); g.strokeStyle = s < 0 ? 'rgba(196,224,138,.13)' : 'rgba(18,44,12,.12)'; g.stroke(); g.restore();
      }
      for (let i = 0; i < 520; i++) { const u = 0.04 + seeded(i) * 0.92, v = (seeded(i + 0.5) * 2 - 1) * half(u), a = P(u, v), k = seeded(i + 0.9) * TAU, m = L * (0.012 + seeded(i + 0.2) * 0.02); stroke(g, [a, [a[0] + Math.cos(k) * m, a[1] + Math.sin(k) * m * 0.8]], 0.7, 'rgba(178,206,120,.2)'); }
      for (const [a, b, e] of veins) { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(...b, ...e); g.lineWidth = L * 0.0034; g.strokeStyle = 'rgba(188,212,130,.62)'; g.stroke(); }
      const mid = []; for (let i = 0; i <= 20; i++) mid.push(P(i / 20, 0)); stroke(g, mid, L * 0.0105, 'rgba(48,80,32,.45)'); stroke(g, mid, L * 0.0066, '#b7cd84');
      const blot = (u, v, r, late, seed) => { // a diseased spot: yellow halo, uneven edge, dead centre
        const [x, y] = P(u, v), sh = (k, wob) => { g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, q = r * L * k * (1 + wob * (Math.sin(a * 3 + seed) * 0.5 + Math.sin(a * 5 + seed * 2) * 0.35 + Math.sin(a * 8 + seed * 3) * 0.2)); i ? g.lineTo(x + Math.cos(a) * q * 1.15, y + Math.sin(a) * q * 0.86) : g.moveTo(x + Math.cos(a) * q * 1.15, y + Math.sin(a) * q * 0.86); } g.closePath(); };
        const q = g.createRadialGradient(x, y, r * L * 0.7, x, y, r * L * 1.75); q.addColorStop(0, 'rgba(214,200,84,.95)'); q.addColorStop(0.45, 'rgba(196,196,84,.6)'); q.addColorStop(1, 'rgba(150,180,80,0)'); g.fillStyle = q; g.fillRect(x - r * L * 2, y - r * L * 2, r * L * 4, r * L * 4);
        const wob = late ? 0.24 : 0.1; sh(1.06, wob); g.fillStyle = late ? '#8a8152' : '#9a7a3c'; g.fill(); sh(0.95, wob); g.fillStyle = late ? '#5a4a32' : '#6d4a25'; g.fill(); sh(0.7, wob); g.fillStyle = late ? '#3f3326' : '#7d5a30'; g.fill();
        if (!late) { sh(0.5, wob); g.fillStyle = '#5c3e20'; g.fill(); sh(0.3, wob); g.fillStyle = '#80603a'; g.fill(); }
        else for (let i = 0; i < 60; i++) { const a = seeded(i + seed) * TAU, m = Math.sqrt(seeded(i + seed + 0.5)) * r * L * 0.85; g.fillStyle = i % 3 ? 'rgba(30,22,16,.28)' : 'rgba(150,135,105,.22)'; g.beginPath(); g.ellipse(x + Math.cos(a) * m * 1.1, y + Math.sin(a) * m * 0.8, 2 + seeded(i) * 4, 1.5 + seeded(i + 0.3) * 2.5, a, 0, TAU); g.fill(); }
      };
      blot(0.7, -0.075, 0.074, true, 2); blot(0.8, 0.035, 0.05, true, 5); blot(0.615, -0.155, 0.032, true, 8); blot(0.36, 0.115, 0.026, false, 3); blot(0.43, 0.17, 0.014, false, 6); blot(0.31, 0.165, 0.011, false, 9);
      g.fillStyle = lin(g, cx, cy - L * 0.3, cx, cy + L * 0.3, 'rgba(255,255,230,.17)', 'rgba(255,255,230,0)', 'rgba(8,20,6,.2)'); g.fillRect(0, 0, W, H);
      g.restore();
      data = g.getImageData(0, 0, pic.width, pic.height).data; spots = [P(0.71, -0.05), P(0.37, 0.12), P(0.2, -0.06), P(0.53, 0.02)]; pos = pos ? [clamp(pos[0], R, W - R), clamp(pos[1], R, H - R)] : spots[0].slice(); if (move < 1 || !held) { pos = spots[spot].slice(); from = pos.slice(); move = 1; }
      draw();
    }
    function look() {
      let dead = 0, yel = 0, green = 0, all = 0;
      for (let y = -R; y < R; y += R / 13) for (let x = -R; x < R; x += R / 13) {
        const i = (Math.round((pos[1] + y) * d) * pic.width + Math.round((pos[0] + x) * d)) * 4, r = data[i], g = data[i + 1], b = data[i + 2]; all++;
        if (r === undefined || !c.isPointInPath(outline, (pos[0] + x) * d, (pos[1] + y) * d)) continue; if (r > g * 0.98 && r + g < 330) dead++; else if (r > g * 0.88 && r > 130 && b < g * 0.72) yel++; else green++;
      }
      return [dead / all, yel / all, green / all];
    }
    function verdict() {
      const [dead, yel, green] = look(), on = dead + yel + green;
      if (on < 0.45) return { t: 'little', p: null };
      const z = [['Late blight', 1 + dead * 13], ['Early blight', 1.5 + yel * 9 + Math.min(dead, 0.12) * 9 - Math.max(0, dead - 0.16) * 6], ['Septoria leaf spot', 0.9 + yel * 5 + Math.min(dead, 0.07) * 5], ['Healthy', 4.3 - dead * 32 - yel * 22]], e = z.map(q => Math.exp(q[1])), s = e.reduce((a, b) => a + b);
      const p = z.map((q, i) => [q[0], e[i] / s * 0.97]).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return { t: p[0][1] < 0.6 ? 'unsure' : p[0][0], p };
    }
    function write() { // the panel beside the picture
      const w = TONGUE[tongue], key = state + tongue + (res ? res.t + pos.map(Math.round) : ''); if (key === write.key) return; write.key = key;
      out.lang = tip.lang = ol.lang = tongue; out.textContent = res ? w[res.t] : state === 'read' ? 'Checking 38 classes' : 'Hold the phone still'; if (!res) out.lang = 'en';
      bars.forEach((b, i) => { const q = res && res.p && res.p[i]; b.li.style.setProperty('--v', q ? q[1].toFixed(3) : 0); b.a.textContent = q ? w[q[0]] : '\u00a0'; b.b.textContent = q ? `${Math.round(q[1] * 100)}%` : ''; });
      tip.textContent = res && CARE[res.t] ? w[CARE[res.t]] : ''; langs.forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === tongue));
    }
    function phone() {
      const [x, y] = pos, s = R * 1.16, b = R * 0.075, top = R * 0.3, foot = R * 0.56, X = x - s - b, Y = y - s - top - b, w = 2 * (s + b), h = 2 * s + top + foot + 2 * b, r = R * 0.22, big = R > 60;
      c.save(); c.shadowColor = 'rgba(6,12,4,.55)'; c.shadowBlur = R * 0.5; c.shadowOffsetX = R * 0.1; c.shadowOffsetY = R * 0.24; fillr(c, X, Y, w, h, r, '#111315'); c.restore();
      fillr(c, X - 1.5, Y - 1.5, w + 3, h + 3, r + 1.5, lin(c, X, Y, X + w, Y + h, '#9AA2A8', '#3B4146', '#6D757B', '#24282B')); fillr(c, X, Y, w, h, r, '#0D0F10'); for (const [k, l] of [[0.24, 0.1], [0.38, 0.16]]) fillr(c, X + w + 1, Y + h * k, 2.5, h * l, 1, '#4A5157');
      c.save(); rr(c, x - s, Y + b, s * 2, h - b * 2, r * 0.78); c.clip(); c.fillStyle = '#14532F'; c.fillRect(x - s, Y + b, s * 2, top); c.fillStyle = '#fff'; c.font = `650 ${Math.round(clamp(R * 0.17, 10, 15))}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('AgroNex AI', x - s + R * 0.15, Y + b + top * 0.54); oval(c, x + s - R * 0.18, Y + b + top * 0.5, R * 0.035, R * 0.035, '#0B2E1A');
      c.drawImage(pic, (x - R) * d, (y - R) * d, 2 * R * d, 2 * R * d, x - s, y - s, 2 * s, 2 * s);
      const k = s * 0.8; if (state === 'live') corners(c, x - k, y - k, k * 2, k * 2, '#fff', 2.5);
      if (state === 'read') { const q = clamp((still - SHOT) / (READ - SHOT), 0, 1), ly = y - s + 2 * s * q; c.fillStyle = lin(c, 0, ly - s * 0.5, 0, ly, 'rgba(94,224,160,0)', 'rgba(94,224,160,.38)'); c.fillRect(x - s, Math.max(y - s, ly - s * 0.5), 2 * s, Math.min(s * 0.5, ly - y + s)); c.fillStyle = '#C9F7DC'; c.fillRect(x - s, ly, 2 * s, 1.6); const f = 1 - clamp((still - SHOT) / 0.22, 0, 1); if (f > 0 && !calm) { c.fillStyle = `rgba(255,255,255,${0.85 * f})`; c.fillRect(x - s, y - s, 2 * s, 2 * s); } }
      const fy = y + s, fh = foot; c.fillStyle = res ? '#fff' : '#16181A'; c.fillRect(x - s, fy, 2 * s, fh + 2);
      if (!res) { oval(c, x, fy + fh * 0.5, fh * 0.34, fh * 0.34, '#fff'); oval(c, x, fy + fh * 0.5, fh * 0.28, fh * 0.28, '#16181A'); const p = state === 'read' ? 0.17 : 0.235; oval(c, x, fy + fh * 0.5, fh * p, fh * p, '#fff'); }
      else { const sure = CARE[res.t], v = res.p ? res.p[0][1] : 0, col = !sure ? '#B7791F' : res.t === 'Healthy' ? '#21794B' : '#B3362A', px = Math.round(clamp(R * 0.185, 10.5, 16)); c.fillStyle = col; c.fillRect(x - s, fy, R * 0.07, fh + 2); c.fillStyle = INK; c.font = `650 ${px}px ${FONT}`; c.fillText(sure ? TONGUE[tongue][res.t] : { en: 'Not sure', hi: 'पक्का नहीं', mr: 'खात्री नाही' }[tongue], x - s + R * 0.2, fy + fh * 0.34, s * 1.75); fillr(c, x - s + R * 0.2, fy + fh * 0.66, s * 1.4, R * 0.075, R * 0.03, '#DADCE4'); fillr(c, x - s + R * 0.2, fy + fh * 0.66, Math.max(2, s * 1.4 * v), R * 0.075, R * 0.03, col); if (big) { c.font = `600 ${px - 2}px ${FONT}`; c.textAlign = 'right'; c.fillText(`${Math.round(v * 100)}%`, x + s - R * 0.12, fy + fh * 0.7); } }
      c.restore();
    }
    function draw() { if (!W || !H || !pos) return; c.drawImage(pic, 0, 0, W, H); c.fillStyle = 'rgba(14,18,10,.16)'; c.fillRect(0, 0, W, H); phone(); write(); }
    function point(e) { held = true; const p = at(cv, e), q = [clamp(p[0], R * 0.6, W - R * 0.6), clamp(p[1], R * 0.6, H - R * 0.6)]; if (Math.hypot(q[0] - pos[0], q[1] - pos[1]) < 1.5) return; pos = q; move = 1; still = 0; away = 0; res = null; state = 'live'; if (calm) { state = 'done'; res = verdict(); } draw(); }
    cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) point(e); }); cv.addEventListener('pointerdown', point); cv.addEventListener('pointerleave', () => { held = false; }); cv.addEventListener('pointercancel', () => { held = false; });
    langs.forEach(b => b.addEventListener('click', () => { fixed = true; tongue = b.dataset.lang; draw(); }));
    return {
      size, still() { if (calm && pos && !res) { state = 'done'; res = verdict(); say('Move the phone over the leaf.'); } draw(); },
      frame(dt) {
        if (!pos) return;
        if (move < 1) { move = Math.min(1, move + dt / 0.95); const k = move * move * (3 - 2 * move), to = spots[spot]; pos = [mix(from[0], to[0], k), mix(from[1], to[1], k)]; still = 0; state = 'live'; say('The phone moves to the next spot.'); }
        else {
          still += dt; if (still < SHOT) state = 'live'; else if (still < READ) state = 'read'; else if (!res) { state = 'done'; res = verdict(); }
          say(state === 'live' ? 'Hold still. The photo is taken.' : state === 'read' ? 'The model compares the photo with 38 classes.' : !res.p ? 'Too little leaf, so it asks for a new photo.' : res.t === 'unsure' ? 'No clear winner, so it says it is not sure.' : fixed ? 'Three most likely answers, with the advice.' : 'The advice comes in English, Hindi and Marathi.');
          if (!held && still > STAY) { spot = (spot + 1) % spots.length; from = pos.slice(); move = 0; res = null; state = 'live'; if (!fixed) tongue = { en: 'hi', hi: 'mr', mr: 'en' }[tongue]; }
        }
        draw();
      }
    };
  }

  // ── 5. Documents: find, rerank, answer with the page ──
  const ASK = [
    { q: 'How often do I clean the filter?', best: 'clean', page: 4, a: 'Every 250 running hours or once a month, whichever comes first.' },
    { q: 'What does fault E7 mean?', best: 'e7', page: 9, a: 'The motor is too hot. Switch it off for 30 minutes and check the vents.' },
    { q: 'Who approves new parts?', best: 'buy', page: 12, a: 'The site engineer, for parts above ₹25,000.' }
  ];
  function docs(box) {
    const s = {}, hint = box.querySelector('.proj-hint'), ans = box.querySelector('.proj-ans p'), src = box.querySelector('.proj-ans span'), qs = [...box.querySelectorAll('[data-q]')], pages = box.querySelector('.proj-pages'), form = box.querySelector('form'), input = form.querySelector('input');
    box.querySelectorAll('[data-s]').forEach(p => { s[p.dataset.s] = p; });
    // BM25 over the passages of the sample manual: the same keyword score the real app uses for one half of its search
    const STOP = new Set('a an the is it its of to in on at for and or i do does did how what who when why which my me we you your be are was with from by this that there should can must have has if'.split(' '));
    const words = q => (q.toLowerCase().match(/[a-z0-9₹,]+/g) || []).map(w => w.replace(/,/g, '')).filter(w => w && !STOP.has(w)).map(w => w.replace(/(ings?|ed|es|s|al)$/, '').replace(/e$/, ''));
    const keys = Object.keys(s), bags = keys.map(k => words(s[k].textContent)), mean = bags.reduce((a, b) => a + b.length, 0) / bags.length;
    const bm25 = q => keys.map((k, i) => [k, [...new Set(words(q))].reduce((sum, w) => { const f = bags[i].filter(x => x === w).length, n = bags.filter(b => b.includes(w)).length; return f ? sum + Math.log(1 + (keys.length - n + 0.5) / (n + 0.5)) * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * bags[i].length / mean)) : sum; }, 0)]).sort((a, b) => b[1] - a[1]);
    let i = 0, job = null, t = 0, manual = false, stage = -1;
    function ask(q) { // q: { q, best?, page?, a? }
      const rank = bm25(q.q), hits = rank.filter(r => r[1] > 0.01).slice(0, 3), top = q.best || (hits[0] && hits[0][0]);
      const also = [...new Set([top, ...hits.map(h => h[0]), ...(q.best ? rank.map(r => r[0]) : [])])].filter(Boolean).slice(0, 3);
      job = { ...q, also, score: Object.fromEntries(rank), top, page: q.page || (top && +s[top].closest('.proj-page').dataset.page), text: q.a || (top && s[top].textContent.trim()) }; t = 0; stage = -1;
      qs.forEach((b, j) => b.setAttribute('aria-pressed', !!q.best && ASK[j] === q));
      Object.values(s).forEach(p => { p.classList.remove('is-found', 'is-best'); delete p.dataset.n; }); ans.textContent = ''; src.textContent = '';
    }
    const TYPE = 0.045;
    function step(now) { // the whole run is worked out from the time, so it can also be shown finished
      const typed = manual && !job.best ? 0 : job.q.length * TYPE, a = now - typed;
      if (typed && now < typed + 0.1) { input.value = job.q.slice(0, Math.ceil(now / TYPE)); input.scrollLeft = input.scrollWidth; }
      const n = a < 0.25 ? 0 : a < 1.5 ? 1 : a < 2.2 ? 2 : 3;
      if (n !== stage) {
        for (let k = Math.max(stage + 1, 0); k <= n; k++) {
          if (k === 0) hint.textContent = manual ? 'Reading the question.' : 'Someone types a question.';
          if (k === 1) { job.also.forEach(q => { s[q].classList.add('is-found'); if (job.score[q] > 0.01) s[q].dataset.n = job.score[q].toFixed(1); }); hint.textContent = !job.top ? 'No passage matches.' : `${job.also.length} passage${job.also.length > 1 ? 's' : ''} found. The number is the real keyword score (BM25).`; }
          if (k === 2 && job.top) { job.also.forEach(q => q !== job.top && s[q].classList.remove('is-found')); s[job.top].classList.add('is-best'); hint.textContent = 'Reranked. The best passage stays.'; const p = s[job.top].closest('.proj-page'); if (pages.scrollWidth > pages.clientWidth + 4) pages.scrollTo({ left: p.offsetLeft - pages.offsetLeft, behavior: calm ? 'instant' : 'smooth' }); }
          if (k === 3) { hint.textContent = job.top ? 'The answer names the page it came from.' : 'It says so when the document has no answer.'; }
        }
        stage = n;
      }
      if (n === 3) { const full = job.top ? job.text : 'The manual does not say.', parts = full.split(' '), k = clamp(Math.ceil((a - 2.2) / 0.075), 0, parts.length), now2 = parts.slice(0, k).join(' '); if (ans.textContent !== now2) ans.textContent = now2; if (k === parts.length && job.top && !src.textContent) src.textContent = `Page ${job.page}`; }
      return a;
    }
    qs.forEach((b, j) => b.addEventListener('click', () => { manual = true; i = j; input.value = ''; ask(ASK[j]); if (calm) step(99); }));
    form.addEventListener('submit', e => { e.preventDefault(); const q = input.value.trim(); if (!q) { input.focus(); return; } manual = true; ask({ q }); if (calm) step(99); });
    input.addEventListener('focus', () => { if (!manual) { manual = true; input.value = ''; hint.textContent = 'Type a question about the pump and press Ask.'; job = null; } });
    ask(ASK[0]);
    return {
      open() { if (!manual) { i = 0; ask(ASK[0]); } }, still() { if (calm && job) step(99); },
      frame(dt) { if (!job) return; t += dt; const a = step(t); if (!manual && a > 6.6) { i = (i + 1) % ASK.length; ask(ASK[i]); } }
    };
  }

  // ── 6. E-Zero: the bin recognises what is dropped in, and the van only visits full bins ──
  const SCRAP = [['Phones', 'Phone', '#FDE725'], ['Batteries', 'Battery', '#5EE0A0'], ['Boards', 'Circuit board', '#8FD4FF'], ['Chargers', 'Charger', '#FFB27A']];
  const WASTE = [ // from above, 1 = the length of the item; returns its size
    (g, n) => { // phone with a broken screen
      const c0 = ['#23262A', '#3B4A5A', '#6B2F35'][n % 3]; fillr(g, -0.255, -0.5, 0.51, 1, 0.075, lin(g, -0.25, 0, 0.25, 0, shade(c0, 0.2), c0, shade(c0, 0.1))); fillr(g, -0.232, -0.477, 0.464, 0.954, 0.058, lin(g, -0.2, -0.5, 0.2, 0.5, '#39434C', '#0D1013', '#1C2329'));
      path(g, [[-0.2, -0.47], [0.05, -0.47], [-0.23, 0.12], [-0.23, -0.3]], 'rgba(255,255,255,.08)'); fillr(g, -0.05, -0.452, 0.1, 0.022, 0.011, '#060708');
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, m = 0.16 + seeded(i + n) * 0.42; const p = [[0.09, -0.16]]; for (let k = 1; k < 5; k++) p.push([clamp(0.09 + Math.cos(a + seeded(i + k) * 0.5) * m * k / 4, -0.23, 0.23), clamp(-0.16 + Math.sin(a + seeded(i + k + 5) * 0.4) * m * k / 4, -0.47, 0.47)]); stroke(g, p, 0.0055, 'rgba(226,234,240,.62)'); }
      for (let i = 1; i < 3; i++) { g.beginPath(); g.ellipse(0.09, -0.16, 0.05 * i, 0.06 * i, 0.4, 0, TAU); g.lineWidth = 0.004; g.strokeStyle = 'rgba(226,234,240,.45)'; g.stroke(); }
      return [0.51, 1];
    },
    (g, n) => { // round cell
      const c0 = ['#2F7D4F', '#B5532F', '#2E5E94'][n % 3], metal = lin(g, -0.14, 0, 0.14, 0, '#6E767B', '#F1F4F4', '#A5ADB1', '#565D61'); fillr(g, -0.045, -0.5, 0.09, 0.06, 0.02, metal); fillr(g, -0.14, -0.452, 0.28, 0.95, 0.03, metal);
      fillr(g, -0.14, -0.425, 0.28, 0.9, 0.012, lin(g, -0.14, 0, 0.14, 0, shade(c0, -0.22), shade(c0, 0.2), c0, shade(c0, -0.26))); fillr(g, -0.14, -0.425, 0.28, 0.2, 0.012, lin(g, -0.14, 0, 0.14, 0, '#8A6A2E', '#F2D58A', '#C79B45', '#6E5222')); stroke(g, [[-0.035, -0.325], [0.035, -0.325]], 0.017, '#2A2115'); stroke(g, [[0, -0.36], [0, -0.29]], 0.017, '#2A2115'); stroke(g, [[-0.03, 0.4], [0.03, 0.4]], 0.017, 'rgba(255,255,255,.85)');
      return [0.28, 1];
    },
    (g, n) => { // circuit board
      const c0 = ['#1F6B45', '#205A77', '#1F6B45'][n % 3]; path(g, [[-0.5, -0.36], [0.5, -0.36], [0.5, 0.36], [-0.12, 0.36], [-0.12, 0.31], [-0.5, 0.31]], lin(g, -0.5, -0.36, 0.5, 0.36, shade(c0, 0.09), c0, shade(c0, -0.05)));
      for (let i = 0; i < 26; i++) { const x = -0.46 + seeded(i) * 0.9, y = -0.32 + seeded(i + 0.5) * 0.6, a = 0.05 + seeded(i + 2) * 0.16, b = (seeded(i + 7) - 0.5) * 0.16; stroke(g, [[x, y], [clamp(x + a, -0.47, 0.47), y], [clamp(x + a + Math.abs(b), -0.47, 0.47), clamp(y + b, -0.33, 0.28)]], 0.0055, 'rgba(178,222,160,.4)'); }
      const chip = (x, y, w, h) => { for (let k = 0; k < 7; k++) { g.fillStyle = '#C5CBCD'; const q = x + (k + 0.5) * w / 7 - 0.004; g.fillRect(q, y - 0.016, 0.009, h + 0.032); const r = y + (k + 0.5) * h / 7 - 0.004; g.fillRect(x - 0.016, r, w + 0.032, 0.009); } fillr(g, x, y, w, h, 0.008, lin(g, x, y, x + w, y + h, '#3A3F44', '#15181A')); oval(g, x + 0.022, y + 0.022, 0.008, 0.008, '#6B7277'); };
      chip(-0.17, -0.2, 0.25, 0.25); chip(0.2, 0.06, 0.17, 0.15); chip(-0.42, 0.06, 0.13, 0.12);
      for (const [x, y, r] of [[0.21, -0.23, 0.052], [0.34, -0.23, 0.052], [0.21, -0.1, 0.036], [-0.38, -0.22, 0.045], [-0.38, -0.1, 0.033]]) { oval(g, x + 0.008, y + 0.012, r, r, 'rgba(0,0,0,.4)'); oval(g, x, y, r, r, lin(g, x - r, y - r, x + r, y + r, '#F0F3F3', '#8E979B')); path(g, [[x - r * 0.95, y - r * 0.2], [x - r * 0.35, y - r * 0.9], [x - r * 0.6, y + r * 0.75]], '#23303C'); stroke(g, [[x - r * 0.4, y], [x + r * 0.5, y]], 0.004, 'rgba(60,66,70,.6)'); }
      fillr(g, 0.38, -0.12, 0.115, 0.13, 0.006, lin(g, 0.38, 0, 0.5, 0, '#E8ECEC', '#9AA3A7')); for (let i = 0; i < 15; i++) { g.fillStyle = '#D9B24A'; g.fillRect(-0.09 + i * 0.037, 0.3, 0.024, 0.052); } for (const [x, y] of [[-0.46, -0.32], [0.46, -0.32], [0.46, 0.26]]) { oval(g, x, y, 0.02, 0.02, '#D9B24A'); oval(g, x, y, 0.011, 0.011, '#2A3033'); }
      return [1, 0.72];
    },
    (g, n) => { // charger with its cable
      const c0 = ['#ECEDEA', '#25282B', '#ECEDEA'][n % 3], cab = n % 3 === 1 ? '#1A1C1F' : '#D9DBD7', loop = (w, col, o) => { g.beginPath(); g.moveTo(-0.16 + o, 0.2 + o); g.bezierCurveTo(-0.1, 0.62, 0.42, 0.55, 0.36, 0.16); g.bezierCurveTo(0.3, -0.2, -0.02, 0.02, 0.1, 0.24); g.bezierCurveTo(0.2, 0.42, 0.5, 0.3, 0.42, -0.06); g.bezierCurveTo(0.38, -0.24, 0.26, -0.3, 0.22, -0.38); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.stroke(); };
      loop(0.048, 'rgba(0,0,0,.28)', 0.012); loop(0.038, shade(cab, -0.16), 0); loop(0.02, shade(cab, 0.05), 0);
      g.save(); g.translate(0.22, -0.42); g.rotate(-0.25); fillr(g, -0.045, -0.02, 0.09, 0.1, 0.02, c0); fillr(g, -0.032, -0.085, 0.064, 0.07, 0.006, '#AEB6B9'); g.restore();
      fillr(g, -0.4, -0.3, 0.36, 0.5, 0.06, lin(g, -0.4, -0.3, -0.04, 0.2, shade(c0, 0.06), c0, shade(c0, -0.14))); fillr(g, -0.37, -0.27, 0.3, 0.44, 0.045, lin(g, -0.37, 0, -0.07, 0, shade(c0, 0.03), shade(c0, -0.05))); for (const x of [-0.3, -0.16]) fillr(g, x, -0.42, 0.03, 0.13, 0.008, lin(g, x, 0, x + 0.03, 0, '#F2F5F5', '#878F93')); for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(120,126,130,.5)'; g.fillRect(-0.31, -0.09 + i * 0.045, 0.17 - i * 0.03, 0.012); }
      return [0.94, 0.98];
    }
  ];
  function ezero(box) {
    const cv = box.querySelector('canvas'), title = box.querySelector('.proj-inc-t'), van = box.querySelector('.proj-van'), hint = box.querySelector('.proj-hint'), btns = [...box.querySelectorAll('[data-drop]')];
    const bars = [...box.querySelectorAll('.proj-bins li')], FULL = 0.8, DROP = 2.5, GX = [0.09, 0.3, 0.5, 0.71, 0.92], GY = [0.1, 0.3, 0.5, 0.7, 0.9], DEPOT = [0.09, 0.9];
    const BINS = [[0.5, 0.5, 0], [0.3, 0.1, 0.9], [0.92, 0.3, 0.35], [0.71, 0.7, 0.86], [0.09, 0.3, 0.2], [0.92, 0.9, 0.93], [0.5, 0.9, 0.42], [0.71, 0.1, 0.55]]; // the first one is ours
    let c, W, H, d, tray, city, sprites, queue = [], now = null, t = 0, n = 0, level, counts, drive = null, told = '', auto = 0;
    const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), long = r => r.reduce((s, p, i) => s + (i ? far(r[i - 1], p) : 0), 0);
    function tour(stops) { // nearest bin first, then swap stretches while that makes the round shorter
      let left = stops.slice(), r = [DEPOT]; while (left.length) { const p = r[r.length - 1]; left.sort((a, b) => far(a, p) - far(b, p)); r.push(left.shift()); } r.push(DEPOT);
      for (let better = true; better;) { better = false; for (let i = 1; i < r.length - 2; i++) for (let j = i + 1; j < r.length - 1; j++) { const q = [...r.slice(0, i), ...r.slice(i, j + 1).reverse(), ...r.slice(j + 1)]; if (long(q) < long(r) - 1e-6) { r = q; better = true; } } }
      return r;
    }
    const say = s => { if (s !== told) { told = s; hint.textContent = s; } };
    const chute = i => [tray.w * (0.14 + i * 0.24), H * 0.9];
    function paint() {
      const tw = tray.w, g0 = document.createElement('canvas'); g0.width = Math.round(tw * d); g0.height = Math.round(H * d); let g = g0.getContext('2d'); g.scale(d, d); tray.bg = g0;
      g.fillStyle = lin(g, 0, 0, tw, H, '#8E979C', '#B9C0C3', '#949DA2', '#7C858A'); g.fillRect(0, 0, tw, H); // brushed steel under a ring light
      for (let i = 0; i < H * 1.6; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.05)'; g.fillRect(seeded(i) * tw * 0.4, seeded(i + 0.5) * H, tw * (0.3 + seeded(i + 0.2) * 0.5), 0.8); }
      const r = Math.min(tw, H) * 0.62, e = g.createRadialGradient(tw * 0.5, H * 0.42, r * 0.1, tw * 0.5, H * 0.42, r); e.addColorStop(0, 'rgba(255,255,255,.3)'); e.addColorStop(0.7, 'rgba(255,255,255,.06)'); e.addColorStop(1, 'rgba(12,18,24,.3)'); g.fillStyle = e; g.fillRect(0, 0, tw, H);
      for (let i = 0; i < 14; i++) { const x = tw * (0.1 + seeded(i + 11) * 0.8), y = H * (0.1 + seeded(i + 12) * 0.56), a = seeded(i + 13) * 3; stroke(g, [[x, y], [x + Math.cos(a) * 22, y + Math.sin(a) * 9]], 0.6, 'rgba(40,48,54,.3)'); }
      g.fillStyle = 'rgba(16,20,24,.5)'; g.fillRect(0, H * 0.765, tw, 3); fillr(g, 0, H * 0.775, tw, H * 0.225, 0, '#3A4147');
      SCRAP.forEach(([name, , col], i) => { const [x] = chute(i), w = tw * 0.21; fillr(g, x - w / 2, H * 0.795, w, H * 0.16, 4, lin(g, 0, H * 0.795, 0, H * 0.955, '#07090A', '#1B2024', '#2A3036')); g.fillStyle = col; g.fillRect(x - w / 2, H * 0.968, w, 3); if (W > 520) { g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#E9EBEE'; g.fillText(name, x, H * 0.9); } });
      // the town: blocks between the streets
      const mx = tray.w + 10, mw = W - mx, g1 = document.createElement('canvas'); g1.width = Math.round(mw * d); g1.height = Math.round(H * d); g = g1.getContext('2d'); g.scale(d, d); city = { bg: g1, x: mx, w: mw };
      g.fillStyle = '#E3E1D8'; g.fillRect(0, 0, mw, H); const xs = [-0.12, ...GX, 1.1], ys = [-0.1, ...GY, 1.1];
      for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) { const x = xs[i] * mw + 5, y = ys[j] * H + 5, w = (xs[i + 1] - xs[i]) * mw - 10, h = (ys[j + 1] - ys[j]) * H - 10, k = seeded(i * 7 + j * 3); if (k > 0.87) { fillr(g, x, y, w, h, 3, '#B9CFA4'); for (let q = 0; q < 7; q++) oval(g, x + w * seeded(q + i), y + h * seeded(q + j + 4), 4, 4, '#93B27C'); continue; } fillr(g, x, y, w, h, 3, '#D3D0C4'); for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) { const bw = w / 3 - 4, bh = h / 2 - 4; if (bw > 3 && bh > 3 && seeded(i + j * 5 + a * 3 + b) > 0.16) { fillr(g, x + 3 + a * (w / 3), y + 4 + b * (h / 2), bw, bh, 1, 'rgba(90,90,84,.2)'); fillr(g, x + 2 + a * (w / 3), y + 2 + b * (h / 2), bw, bh, 1, ['#C4BEAE', '#BDB6A6', '#CBC6B8', '#B8B9B4'][Math.floor(seeded(a + b * 2 + i * 3 + j) * 4)]); } } }
    }
    function size() {
      [c, W, H] = fit(cv); if (!W || !H) return; d = cv.width / W; tray = { w: Math.round(W * (W > 520 ? 0.58 : 0.55)) }; paint();
      sprites = new Map();
    }
    const unit = k => Math.min(tray.w, H) * [0.42, 0.34, 0.44, 0.44][k];
    function sprite(k, v) {
      const key = k * 3 + v % 3; if (!sprites.has(key)) { const u = unit(k), m = document.createElement('canvas'); m.width = m.height = Math.ceil(u * 1.24 * d); const g = m.getContext('2d'); g.scale(d * u, d * u); g.translate(0.62, 0.62); const dim = WASTE[k](g, v), sh = document.createElement('canvas'), far = m.width * 2; sh.width = sh.height = m.width; const q = sh.getContext('2d'); q.shadowColor = 'rgba(8,12,16,.75)'; q.shadowBlur = u * 0.05 * d; q.shadowOffsetX = far; q.drawImage(m, -far, 0); sprites.set(key, { m, sh, u, dim }); } return sprites.get(key);
    }
    const share = () => { title.textContent = `Bin 7 is ${Math.round(level * 100)}% full`; bars.forEach((b, i) => { b.style.setProperty('--v', Math.min(1, counts[i] / 12).toFixed(2)); b.querySelector('b').textContent = counts[i]; }); };
    function reset() { level = 0.47; counts = [5, 7, 3, 4]; drive = null; now = null; t = 0; auto = 0; BINS.forEach((b, i) => { b[3] = i ? b[2] : level; }); van.textContent = 'Van: waiting at the depot'; share(); }
    function draw() {
      if (!W || !H) return;
      c.drawImage(tray.bg, 0, 0, tray.w, H); c.clearRect(tray.w, 0, 10, H); // the gap shows the panel colour
      if (now) { // falls in, is recognised, is pushed into its box
        const { k, v } = now, s = sprite(k, v), u = s.u, home = [tray.w * (0.5 + (seeded(v + k) - 0.5) * 0.14), H * 0.39], to = chute(k), f = clamp(t / 0.42, 0, 1), fall = 1 + (1 - f * f) * 0.85, g = clamp((t - 1.65) / 0.6, 0, 1), e = g * g, spin = (seeded(v + k * 3) - 0.5) * 1.3 + (1 - f) * 0.5 + e * 0.7, zoom = fall * (1 - 0.55 * Math.max(0, e - 0.35) / 0.65);
        const x = mix(home[0], to[0], Math.min(1, e * 1.05)), y = mix(home[1], to[1], e); c.save(); c.beginPath(); c.rect(0, 0, tray.w, H); c.clip();
        const lift = (fall - 1) * 40 + 5; c.save(); c.globalAlpha = 0.7 * (1 - e) * (0.35 + f * 0.65); c.translate(x + lift, y + lift * 1.2); c.rotate(spin); c.scale(zoom, zoom); c.drawImage(s.sh, -u * 0.62, -u * 0.62, u * 1.24, u * 1.24); c.restore();
        c.save(); c.globalAlpha = 1 - clamp((e - 0.72) / 0.28, 0, 1); c.translate(x, y); c.rotate(spin); c.scale(zoom, zoom); c.drawImage(s.m, -u * 0.62, -u * 0.62, u * 1.24, u * 1.24); c.restore();
        if (t > 0.45 && e < 0.5) { const a = Math.abs(Math.cos(spin)), b = Math.abs(Math.sin(spin)), w = (s.dim[0] * a + s.dim[1] * b) * u * zoom + 10, h = (s.dim[0] * b + s.dim[1] * a) * u * zoom + 10, q = [x - w / 2, y - h / 2, w, h];
          if (t < 1) { corners(c, ...q, '#fff', 2.5); const z = clamp((t - 0.45) / 0.5, 0, 1); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(q[0], q[1] + h * z, w, 2); } else { c.strokeStyle = SCRAP[k][2]; c.lineWidth = 3; c.strokeRect(...q); label(c, SCRAP[k][1], q[0] - 1.5, q[1], SCRAP[k][2], INK, tray.w); } }
        c.restore();
      }
      c.font = `600 13px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const chip = (text, x) => { const w = c.measureText(text).width + 12; c.fillStyle = 'rgba(16,18,20,.74)'; c.fillRect(x, 0, w, 20); c.fillStyle = '#fff'; c.fillText(text, x + 6, 14); };
      chip('Camera in bin 7', 0);
      c.save(); c.translate(city.x, 0); c.beginPath(); c.rect(0, 0, city.w, H); c.clip(); c.drawImage(city.bg, 0, 0, city.w, H);
      const P = p => [p[0] * city.w, p[1] * H];
      if (drive) { const pts = drive.pts.map(P); stroke(c, pts, 5, 'rgba(36,88,122,.32)'); let left = drive.len * drive.k; const done = [pts[0]]; let head = drive.pts[0], dir = 0; for (let i = 1; i < drive.pts.length && left > 0; i++) { const a = drive.pts[i - 1], b = drive.pts[i], L = far(a, b); if (!L) continue; const q = Math.min(1, left / L); head = [mix(a[0], b[0], q), mix(a[1], b[1], q)]; dir = Math.atan2((b[1] - a[1]) * H, (b[0] - a[0]) * city.w); done.push(P(head)); left -= L; } stroke(c, done, 5, '#24587A'); drive.head = head; drive.dir = dir; }
      BINS.forEach((b, i) => { const [x, y] = P(b), full = b[3] >= FULL, r = W > 520 ? 13 : 10; oval(c, x, y + 1.5, r + 2, r + 2, 'rgba(0,0,0,.2)'); oval(c, x, y, r + 1.5, r + 1.5, '#fff'); c.beginPath(); c.moveTo(x, y); c.arc(x, y, r - 1, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.03, b[3])); c.closePath(); c.fillStyle = full ? '#D4672C' : '#21918C'; c.fill(); if (!i) { c.beginPath(); c.arc(x, y, r + 4, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); } });
      const [hx, hy] = P(DEPOT); fillr(c, hx - 11, hy - 9, 22, 18, 2, INK); path(c, [[hx - 13, hy - 8], [hx, hy - 17], [hx + 13, hy - 8]], INK); fillr(c, hx - 5, hy - 2, 10, 11, 1, '#fff');
      const at2 = drive && drive.head ? P(drive.head) : null; if (at2) { c.save(); c.translate(...at2); c.rotate(drive.dir); fillr(c, -12, -7, 25, 15, 3, 'rgba(0,0,0,.25)'); fillr(c, -13, -7.5, 18, 15, 2, '#FDFDFB'); fillr(c, 5, -6.5, 8, 13, 3, '#2E7794'); fillr(c, 7, -5, 3, 10, 1, '#16323F'); c.restore(); }
      chip('Collection round', 0); c.restore();
    }
    function send() { // the round over the bins that are full enough
      const stops = BINS.filter(b => b[3] >= FULL).map(b => [b[0], b[1]]), r = tour(stops), all = tour(BINS.map(b => [b[0], b[1]])), pts = [r[0]];
      for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i]; if (a[0] !== b[0] && a[1] !== b[1]) pts.push(i % 2 ? [b[0], a[1]] : [a[0], b[1]]); pts.push(b); } // along the streets
      drive = { pts, len: long(pts), k: 0, stops: stops.length, less: Math.round((1 - long(r) / long(all)) * 100) };
      van.textContent = `Van: on its way to ${stops.length} of ${BINS.length} bins`; say(`The van visits ${stops.length} full bins. That round is ${drive.less}% shorter.`);
    }
    const add = k => { queue.push(k); auto = 0; };
    btns.forEach((b, k) => b.addEventListener('click', () => { if (queue.length < 3) add(k); if (calm) { counts[k]++; level = Math.min(0.98, level + 0.09); BINS[0][3] = level; queue = []; now = { k, v: n++ }; t = 1.2; share(); if (level >= FULL) { send(); drive.k = 1; } draw(); } }));
    reset();
    return {
      size, still() { if (calm && !now) { now = { k: 0, v: 0 }; t = 1.2; say('Drop something in and the bin recognises it.'); } draw(); }, open() { reset(); queue = []; },
      frame(dt) {
        t += dt;
        if (drive) {
          drive.k = Math.min(1, drive.k + dt / 5.2); let run = drive.len * drive.k; for (let i = 1; i < drive.pts.length; i++) { run -= far(drive.pts[i - 1], drive.pts[i]); if (run < 0) break; const b = BINS.find(q => q[0] === drive.pts[i][0] && q[1] === drive.pts[i][1]); if (b && b[3] >= FULL) { b[3] = 0.02; if (b === BINS[0]) { level = 0.02; counts = [0, 0, 0, 0]; share(); } } }
          if (drive.k === 1 && (drive.rest = (drive.rest || 0) + dt) > 1.6) reset();
        } else if (!now) {
          auto += dt; if (queue.length || auto > 0.35) { now = { k: queue.length ? queue.shift() : [0, 2, 1, 3][n % 4], v: n++ }; t = 0; auto = 0; }
        } else {
          if (t > 0.45 && t < 1) say('The camera looks at what was dropped in.'); else if (t >= 1 && t < 2.2) say(`${SCRAP[now.k][1]} recognised. It goes to its own box.`);
          if (t > 2.2 && !now.in) { now.in = true; counts[now.k]++; level = Math.min(0.98, level + 0.09); BINS[0][3] = level; share(); }
          if (t > DROP) { now = null; if (level >= FULL) send(); }
        }
        draw();
      }
    };
  }

  // ── 7. MHADA: the loan sum ──
  function emi(box) {
    const f = box.querySelector('form'), out = f.querySelector('.proj-emi-r b'), split = f.querySelector('.proj-split'), show = { price: v => `₹${v} lakh`, down: v => `${v}%`, rate: v => `${(+v).toFixed(1)}%`, years: v => `${v}` }, el2 = n => f.querySelector(`[name=${n}]`);
    const sum = () => {
      const v = {}; f.querySelectorAll('input').forEach(i => { v[i.name] = +i.value; i.previousElementSibling.querySelector('output').textContent = show[i.name](i.value); });
      const P = v.price * 1e5 * (1 - v.down / 100), r = v.rate / 1200, m = v.years * 12, k = Math.pow(1 + r, m), e = P * r * k / (k - 1), more = e * m - P;
      out.textContent = `₹${Math.round(e).toLocaleString('en-IN')}`; split.style.setProperty('--v', (P / (P + more)).toFixed(3)); split.firstElementChild.textContent = `Loan ₹${(P / 1e5).toFixed(1)} lakh`; split.lastElementChild.textContent = `Interest ₹${(more / 1e5).toFixed(1)} lakh`;
    };
    // the sliders move by themselves, one at a time, until someone touches them
    const PLAY = [['years', 20, 10], ['years', 10, 25], ['price', 26, 42], ['price', 42, 26], ['rate', 8.5, 7.5], ['rate', 7.5, 8.5], ['years', 25, 20]]; let t = 0, held = false;
    f.addEventListener('input', () => { held = true; sum(); }); f.addEventListener('pointerdown', () => { held = true; }); sum();
    return { still() { }, frame(dt) { if (held) return; t += dt; const i = Math.floor(t / 2.6) % PLAY.length, [name, a, b] = PLAY[i], k = clamp((t % 2.6 - 0.7) / 1.5, 0, 1), v = mix(a, b, k * k * (3 - 2 * k)), q = el2(name), s = +q.step; const now = (Math.round(v / s) * s).toFixed(s < 1 ? 1 : 0); if (q.value !== now) { q.value = now; sum(); } } };
  }

  // ── Opening slices, and running only the demo that is on screen ──
  const MAKE = { count, reid: withArt(toll), label: withArt(annotate), leaf, docs, ezero, emi }, made = new Map();
  let now = -1, seen = false, raf = 0, last = 0, paused = false;
  // One pause button per demo, all with the same state. Using a paused demo starts it again.
  const ICON = ['<path d="M5 3h4v14H5zM11 3h4v14h-4z"/>', '<path d="M5 3l12 7-12 7z"/>'], stops = [];
  const pause = on => { paused = on; stops.forEach(b => { b.setAttribute('aria-label', on ? 'Play the demo' : 'Pause the demo'); b.firstElementChild.innerHTML = ICON[+on]; }); run(); };
  if (!calm) slices.forEach(s => {
    const b = document.createElement('button'), box = s.querySelector('.proj-demo');
    b.type = 'button'; b.className = 'proj-stop'; b.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true"></svg>';
    b.addEventListener('click', () => pause(!paused)); stops.push(b); box.querySelector('.proj-bar').prepend(b);
    ['pointerdown', 'click', 'submit'].forEach(n => box.addEventListener(n, e => { if (paused && !b.contains(e.target) && e.target.closest('button,canvas,input,form')) pause(false); }));
  });
  const demo = i => {
    const key = slices[i].dataset.proj, box = slices[i].querySelector('.proj-demo');
    if (!made.has(i)) { const m = MAKE[key](box), cv = box.querySelector('.proj-cv'); made.set(i, m); if (m.size) { m.size(); let w = cv.clientWidth, h = cv.clientHeight; new ResizeObserver(() => { if (cv.clientWidth && cv.clientHeight && (cv.clientWidth !== w || cv.clientHeight !== h)) { w = cv.clientWidth; h = cv.clientHeight; m.size(); m.still(); } }).observe(cv); } }
    return made.get(i);
  };
  function loop(ts) { const m = made.get(now), dt = clamp((ts - last) / 1000 || 0, 0, 0.05); last = ts; if (m && m.frame) m.frame(dt); raf = requestAnimationFrame(loop); }
  function run() {
    cancelAnimationFrame(raf); raf = 0;
    if (!seen || document.hidden || now < 0) return;
    const m = demo(now); m.still();
    if (m.frame && !calm && !paused) { last = performance.now(); raf = requestAnimationFrame(loop); }
    const next = now + 1;
    if (next < slices.length && !made.has(next)) setTimeout(() => demo(next).still(), cards() ? 200 : 900); // the next one is drawn before it opens, after this one has finished sliding
  }
  function open(i, focus) {
    if (i === now) return;
    const y = btns[i].getBoundingClientRect().top;
    slices.forEach((s, j) => { s.classList.toggle('is-open', j === i); btns[j].setAttribute('aria-expanded', cards() || j === i); });
    if (!wide.matches && !cards() && now >= 0) window.scrollBy({ top: btns[i].getBoundingClientRect().top - y, behavior: 'instant' }); // the tapped bar stays under the finger
    now = i;
    if (focus) btns[i].focus({ preventScroll: true });
    if (seen) { const m = demo(i); if (m.open) m.open(); }
    run();
  }
  // Scroll opens the slices in turn while the row is held in place. A click goes to that slice's place in the scroll.
  const pin = root.querySelector('.proj-pin'), row = root.querySelector('.proj-row');
  const room = () => pin.offsetHeight - row.offsetHeight, start = () => pin.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(row).top || 0);
  let going = -1, goTimer = 0;
  const place = i => slices.slice(0, i).reduce((y, s) => y + s.offsetHeight, row.getBoundingClientRect().top + scrollY); // where card i sits in the page before it sticks
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(es => es.forEach(e => e.target.style.setProperty('--card-h', e.target.offsetHeight + 'px'))); slices.forEach(s => ro.observe(s)); }
  function follow() {
    if (cards()) {
      let i = 0;
      const line = scrollY + innerHeight * 0.55;
      while (i + 1 < slices.length && place(i + 1) < line) i++;
      open(i);
      return;
    }
    const r = room();
    if (r < 200) return;
    const at = (scrollY - start()) / r, i = clamp(Math.floor(at * slices.length), 0, slices.length - 1);
    if (going >= 0) { if (i === going) going = -1; return; }
    if (at > -0.5 && at < 1.5) open(i);
  }
  function go(i, focus) {
    if (cards()) { if (focus) btns[i].focus({ preventScroll: true }); window.scrollTo({ top: place(i) - document.getElementById('nav').offsetHeight }); return; }
    open(i, focus);
    const r = room();
    if (r < 200) return;
    going = i;
    clearTimeout(goTimer);
    goTimer = setTimeout(() => { going = -1; }, 1200);
    const at = (scrollY - start()) / r;
    window.scrollTo({ top: start() + r * (i + 0.5) / slices.length, behavior: at >= 0 && at <= 1 ? 'instant' : 'smooth' });
  }
  let queued = false;
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; follow(); }); } }, { passive: true });

  btns.forEach((b, i) => {
    b.addEventListener('click', () => go(i));
    b.addEventListener('keydown', e => {
      const n = btns.length, to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
      if (to !== undefined) { e.preventDefault(); go((to + n) % n, true); }
    });
  });
  if (!calm) pause(false);
  open(0);
  wide.addEventListener('change', () => { const i = now; now = -1; open(i); });
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen !== was) run(); }, { rootMargin: '120px' }).observe(root.querySelector('.proj-row'));
  document.addEventListener('visibilitychange', run);
  if (document.fonts) document.fonts.ready.then(() => { const m = made.get(now); if (m) m.still(); });
  root.projOpen = go;
})();

/* Skills */
(function () {
  'use strict';
  const list = document.getElementById('sklList'), btns = [...document.querySelectorAll('.skl-pick button')];
  btns.forEach(b => b.addEventListener('click', () => {
    const use = b.dataset.use;
    btns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    list.classList.toggle('on', !!use);
    list.querySelectorAll('span').forEach(s => s.classList.toggle('hit', !!use && s.dataset.in.split(' ').includes(use)));
  }));
})();

/* Contact form */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), form = $('contactForm'), note = $('formNote');
  form.addEventListener('submit', e => {
    const fields = ['fname', 'femail', 'fsub', 'fmsg'].map($);
    let bad = null;
    fields.forEach(f => {
      const wrong = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim()));
      f.closest('.field').classList.toggle('invalid', wrong);
      f.setAttribute('aria-invalid', String(wrong));
      if (wrong && !bad) bad = f;
    });
    if (bad) {
      e.preventDefault();
      note.textContent = bad.type === 'email' && bad.value.trim() ? 'That email address looks incomplete. Check it and send again.' : 'Fill in the highlighted fields and send again.';
      note.classList.add('err');
      bad.focus();
      return;
    }
    form.elements._subject.value = 'Portfolio: ' + fields[2].value.trim();
    note.classList.remove('err');
    note.textContent = 'Sending your message';
    $('formBtn').disabled = true;
  });
  form.addEventListener('input', e => {
    const f = e.target.closest('.field');
    if (f) { f.classList.remove('invalid'); e.target.removeAttribute('aria-invalid'); }
  });
  window.addEventListener('pageshow', () => { $('formBtn').disabled = false; });
  if (new URLSearchParams(location.search).get('sent') === '1') {
    note.textContent = 'Message sent. I usually reply within 24 hours.';
    history.replaceState(null, '', location.pathname + location.hash);
  }
})();
