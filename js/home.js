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

  const links = [...document.querySelectorAll('#menu a')];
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
  if (!still) new IntersectionObserver(es => { clearInterval(timer); if (es[0].isIntersecting) timer = setInterval(raise, 2600); }).observe(wall);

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
