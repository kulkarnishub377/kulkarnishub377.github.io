/* Shubham Kulkarni, home page v6: "The Engineer Card" */
(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.matchMedia('(max-width: 759px)');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const live = $('#live');
  const announce = msg => { live.textContent = ''; setTimeout(() => { live.textContent = msg; }, 40); };
  const flash = (btn, label, text, ms = 2000) => {
    const orig = label.dataset.orig || (label.dataset.orig = label.textContent);
    label.textContent = text;
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { label.textContent = orig; }, ms);
  };

  // ── Theme ──
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const currentTheme = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');
  $$('[data-theme-toggle]').forEach(b => b.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
  }));

  // ── Menu (the rail turns into a panel below 1120px) ──
  const rail = $('#rail');
  const menuBtn = $('#menuBtn');
  const setMenu = open => {
    rail.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  menuBtn.addEventListener('click', () => setMenu(!rail.classList.contains('open')));
  $$('.toc a', rail).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && rail.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  document.addEventListener('click', e => {
    if (rail.classList.contains('open') && !rail.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
  });

  // ── Lens and view state (both live in the URL, so a link can carry them) ──
  const LENS = {
    all: { label: 'everything', roles: 'Computer vision, ML and GenAI engineering', note: '' },
    cv: { label: 'computer vision', roles: 'Computer vision engineering (also ML and GenAI)', note: 'Tuned for computer vision roles.' },
    mle: { label: 'ML engineering', roles: 'ML engineering (also computer vision and GenAI)', note: 'Tuned for ML engineering roles.' },
    genai: { label: 'GenAI and LLMs', roles: 'GenAI and LLM engineering (also computer vision and ML)', note: 'Tuned for GenAI and LLM roles.' },
    backend: { label: 'backend for AI', roles: 'Backend engineering for AI systems (also computer vision and ML)', note: 'Tuned for backend roles on AI systems.' }
  };
  const params = new URLSearchParams(location.search);
  let lens = Object.prototype.hasOwnProperty.call(LENS, params.get('lens')) ? params.get('lens') : 'all';
  let view = params.get('view') === 'brief' ? 'brief' : 'full';

  const projList = $('#projList');
  const projRows = $$('.proj', projList);
  projRows.forEach((r, i) => { r.dataset.i = i; });
  const tagged = $$('[data-lens]');
  const rolesEl = $('#fieldRoles');
  const BRIEF_PROJECTS = 3;

  const syncUrl = () => {
    const u = new URL(location.href);
    u.searchParams.delete('lens'); u.searchParams.delete('view');
    if (lens !== 'all') u.searchParams.set('lens', lens);
    if (view !== 'full') u.searchParams.set('view', view);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  };

  const layoutProjects = animate => {
    const before = animate ? new Map(projRows.map(r => [r, r.getBoundingClientRect().top])) : null;
    const order = projRows.slice().sort((a, b) => {
      const ma = lens !== 'all' && a.dataset.lens.split(/\s+/).includes(lens) ? 0 : 1;
      const mb = lens !== 'all' && b.dataset.lens.split(/\s+/).includes(lens) ? 0 : 1;
      return ma - mb || a.dataset.i - b.dataset.i;
    });
    order.forEach(r => projList.appendChild(r));
    order.forEach((r, i) => r.classList.toggle('brief-hidden', view === 'brief' && i >= BRIEF_PROJECTS));
    const shown = view === 'brief' ? BRIEF_PROJECTS : order.length;
    $('#projCount').textContent = view === 'brief' ? `Showing ${shown} of ${order.length} projects` : `${order.length} projects`;
    if (before && !reduceMotion) {
      order.forEach(r => {
        const dy = before.get(r) - r.getBoundingClientRect().top;
        if (!dy) return;
        r.style.transition = 'none'; r.style.transform = `translateY(${dy}px)`;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          r.style.transition = 'transform .25s cubic-bezier(.2,.7,.2,1)'; r.style.transform = '';
          setTimeout(() => { r.style.transition = ''; }, 300);
        }));
      });
    }
  };

  const applyLens = (next, opts = {}) => {
    lens = next;
    root.dataset.lens = lens;
    $$('[data-lens-select]').forEach(s => { s.value = lens; });
    tagged.forEach(el => {
      const t = el.dataset.lens.split(/\s+/);
      const neutral = lens === 'all' || t.includes('all');
      const on = !neutral && t.includes(lens);
      el.classList.toggle('on-lens', on);
      el.classList.toggle('off-lens', !neutral && !on);
    });
    $$('.lens-note').forEach(n => { n.hidden = lens === 'all'; $('[data-lens-text]', n).textContent = LENS[lens].note; });
    const rolesText = LENS[lens].roles;
    if (rolesEl) { rolesEl.textContent = rolesText; if (ocr) ocr.finish(); }
    layoutProjects(opts.animate);
    if (!opts.silent) { syncUrl(); announce(lens === 'all' ? 'Showing everything' : `Tuned for ${LENS[lens].label}`); }
  };

  const anchorSection = () => {
    const secs = $$('main section[id]').filter(s => s.offsetParent !== null);
    return secs.find(s => s.getBoundingClientRect().bottom > 90) || null;
  };
  const applyView = (next, opts = {}) => {
    const anchor = opts.silent ? null : anchorSection();
    const top0 = anchor ? anchor.getBoundingClientRect().top : 0;
    view = next;
    root.dataset.view = view;
    $$('.seg button[data-set-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setView === view)));
    $$('[data-brief-only]').forEach(el => { el.hidden = view !== 'brief'; });
    layoutProjects(false);
    if (anchor && anchor.offsetParent !== null) {
      window.scrollTo({ top: window.scrollY + anchor.getBoundingClientRect().top - top0, behavior: 'instant' });
    }
    updateToc(true);
    if (!opts.silent) { syncUrl(); announce(view === 'brief' ? 'Showing the 60-second brief' : 'Showing the full page'); }
  };

  $$('[data-lens-select]').forEach(s => s.addEventListener('change', () => applyLens(s.value, { animate: true })));
  $$('[data-set-lens]').forEach(b => b.addEventListener('click', () => applyLens(b.dataset.setLens, { animate: true })));
  $$('[data-set-view]').forEach(b => b.addEventListener('click', () => applyView(b.dataset.setView)));

  const copyViewBtn = $('[data-copy-view]');
  copyViewBtn.addEventListener('click', async () => {
    const qs = new URLSearchParams();
    if (lens !== 'all') qs.set('lens', lens);
    if (view !== 'full') qs.set('view', view);
    const url = 'https://shubhamkulkarni.me/' + (qs.toString() ? '?' + qs : '');
    const label = $('span', copyViewBtn);
    try { await navigator.clipboard.writeText(url); flash(copyViewBtn, label, 'Link copied'); }
    catch (e) { flash(copyViewBtn, label, url, 5000); }
  });

  // ── Contents: active section and the sliding marker ──
  const toc = $('#toc');
  const tocMark = $('#tocMark');
  const tocLinks = $$('a', toc);
  let activeId = null;
  const moveMark = a => {
    tocLinks.forEach(x => x.classList.toggle('active', x === a));
    if (!a) { tocMark.style.height = '0'; return; }
    const y = a.getBoundingClientRect().top - toc.getBoundingClientRect().top;
    tocMark.style.height = a.offsetHeight + 'px';
    tocMark.style.transform = `translateY(${y}px)`;
  };
  const updateToc = force => {
    const line = window.innerHeight * 0.35;
    let cur = null;
    $$('main section[id]').forEach(s => { if (s.offsetParent !== null && s.getBoundingClientRect().top <= line) cur = s.id; });
    if (!cur) cur = 'card';
    if (force || cur !== activeId) {
      activeId = cur;
      moveMark(tocLinks.find(a => a.getAttribute('href') === '#' + cur && a.offsetParent !== null) || null);
    }
  };

  // ── Mobile action bar ──
  const card = $('.ecard');
  const contact = $('#contact');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    updateToc(false);
    const past = card.getBoundingClientRect().bottom < 0;
    const inContact = contact.getBoundingClientRect().top < window.innerHeight * 0.85;
    document.body.classList.toggle('show-bar', past && !inContact);
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', () => { updateToc(true); placePanel(); });

  // ── Metric footnotes ──
  $$('[data-fn]').forEach(b => b.addEventListener('click', () => {
    const row = document.getElementById(b.dataset.fn);
    if (!row) return;
    row.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    row.classList.add('hl');
    setTimeout(() => row.classList.remove('hl'), 1200);
  }));

  // ── Flow explorer ──
  const FLOW = {
    ingest: ['Ingest', 'RTSP streams decode straight into GPU memory with GStreamer. Each camera keeps only its newest frame.', 'Drop old frames instead of queuing them, so latency can\'t drift.', '126 ms median detect-and-track on an Orin Nano'],
    detect: ['Detect', 'A custom-trained YOLO model finds vehicles in 7 classes, running as a TensorRT FP16 engine.', 'FP16 engines on every node; all GPU work goes through one lock so contexts never collide on an 8 GB Jetson.', '6 TensorRT FP16 engines + PP-OCRv4 per node'],
    track: ['Track', 'ByteTrack follows each vehicle and its trajectory gives its speed from one camera, no radar.', 'A speed is published only after 12 quality gates pass, with a 95% confidence range.', 'Readings outside 5 to 250 km/h are held back'],
    filter: ['Filter', 'Cheap checks (ROI, lane, direction, size, track quality) drop irrelevant vehicles before any expensive model runs.', 'Filter first, run models later; models whose rules are off stay idle.', 'Every dropped detection is counted per minute'],
    anpr: ['ANPR', 'A plate detector finds the plate, PP-OCRv4 reads it after contrast fixes and sharpening.', 'A plate is final only after 2 matching reads, with a blur penalty and O/0, I/1 fixes by position.', '90%+ plates read correctly in the field'],
    helmet: ['Helmet and triple riding', 'Checks two-wheelers in a parallel worker pool.', 'Parallel pools on bounded queues, so one slow model can\'t block a record.', 'Runs only on two-wheelers'],
    seatbelt: ['Seatbelt', 'Checks the windshield area of cars and larger vehicles.', 'A windshield the model can\'t see through counts as safe, not as a fine.', 'Night tint and glare filtered'],
    speedrules: ['Speed and lane rules', 'Overspeed, slow moving, wrong lane, wrong way and banned vehicle class.', 'The stricter of the lane limit and the class limit wins.', '7 violation types'],
    trajectory: ['Trajectory rules', 'Stopped vehicle, illegal parking, probable accident and queues from the overview camera.', 'A stop needs near-zero movement and near-zero speed for the full dwell time.', '40 s default dwell'],
    rtdetr: ['RT-DETR', 'Finds pedestrians, animals and debris on the road.', 'A shared engine pool instead of one engine per camera.', '~90% of frame time was lock wait before the pool'],
    visibility: ['Visibility, fire and smoke', 'Flags fog or a dirty lens, and flames or smoke beside the road.', 'Visibility and pothole scans run on a schedule to stay inside the GPU budget.', 'One alert per scene, 5-minute cooldowns'],
    finalize: ['Finalize', 'Joins every result for one vehicle into a single record: a violation or a clean passage.', 'A finalizer with a timeout, and a 60-second dedup across overlapping cameras.', 'One vehicle, one record'],
    store: ['Store', 'An async writer puts records into PostgreSQL; evidence clips are encoded on their own threads.', 'Camera threads never wait on SQL; a database trigger enforces the 8 allowed status steps.', 'Nothing is deleted; closed records are frozen'],
    deliver: ['Deliver', 'SSE to Socket.IO to the operator dashboard, and a store-and-forward sync to the customer\'s ATMS.', 'Three services with no shared code, so each can be restarted on site alone.', 'Under 150 ms from detection to the operator']
  };
  const flow = $('#flow');
  const panel = $('#flowPanel');
  const nodes = $$('.node', flow);
  let selected = nodes[0];
  const placePanel = () => {
    if (!panel) return;
    if (isMobile.matches) selected.after(panel); else flow.append(panel);
  };
  const selectNode = (node, focus) => {
    selected = node;
    nodes.forEach(n => n.setAttribute('aria-pressed', String(n === node)));
    const d = FLOW[node.dataset.node];
    panel.innerHTML = `<h5></h5><div class="fp-grid"><div><h6>What it does</h6><p></p></div><div><h6>Decision</h6><p></p></div><div><h6>Number</h6><p></p></div></div>`;
    $('h5', panel).textContent = d[0];
    $$('.fp-grid p', panel).forEach((p, i) => { p.textContent = d[i + 1]; });
    panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap');
    placePanel();
    if (focus) node.focus();
  };
  nodes.forEach((n, i) => {
    n.addEventListener('click', () => selectNode(n));
    n.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      selectNode(nodes[(i + step + nodes.length) % nodes.length], true);
    });
  });
  if (flow && !reduceMotion) {
    new IntersectionObserver((entries, obs) => {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      if (isMobile.matches || !flow.animate) return;
      const tier = $('.tier-main', flow);
      const kids = $$('.node', tier);
      const fr = flow.getBoundingClientRect(), a = kids[0].getBoundingClientRect(), z = kids[kids.length - 1].getBoundingClientRect();
      const dot = document.createElement('span');
      dot.className = 'flow-dot';
      dot.style.left = (a.left - fr.left) + 'px';
      dot.style.top = (a.top - fr.top + a.height / 2 - 5) + 'px';
      flow.appendChild(dot);
      dot.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${z.right - a.left - 10}px)` }], { duration: 1400, easing: 'ease-in-out' }).finished.then(() => dot.remove(), () => dot.remove());
    }, { threshold: 0.4 }).observe(flow);
  }

  // ── Projects: open a row when a link points at it ──
  const openFromHash = () => {
    const el = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
    if (el && el.matches('details.proj')) el.open = true;
  };
  $$('a[href^="#p-"]').forEach(a => a.addEventListener('click', () => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (el) el.open = true;
  }));
  window.addEventListener('hashchange', openFromHash);

  // ── Copy email ──
  const copyBtn = $('#copyMail');
  copyBtn.addEventListener('click', async () => {
    const label = $('span', copyBtn);
    try { await navigator.clipboard.writeText(copyBtn.dataset.copy); flash(copyBtn, label, 'Copied'); }
    catch (e) {
      const r = document.createRange(); r.selectNodeContents($('.mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      flash(copyBtn, label, 'Press Ctrl+C');
    }
  });

  // ── Contact form (validated before it goes to FormSubmit) ──
  const form = $('#contactForm');
  const note = $('#formNote');
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const setBad = (input, bad) => {
    input.closest('.field').classList.toggle('bad', bad);
    input.setAttribute('aria-invalid', String(bad));
    $('#e-' + input.id).hidden = !bad;
  };
  form.addEventListener('submit', e => {
    const fields = ['fname', 'femail', 'fsub', 'fmsg'].map(id => $('#' + id));
    let firstBad = null;
    fields.forEach(f => {
      const v = f.value.trim();
      const bad = !v || (f.type === 'email' && !emailOk(v));
      setBad(f, bad);
      if (bad && !firstBad) firstBad = f;
    });
    if (firstBad) {
      e.preventDefault();
      note.textContent = 'Fix the fields marked above.';
      note.classList.add('err');
      firstBad.focus();
      return;
    }
    form.querySelector('input[name="_subject"]').value = `Portfolio: ${fields[2].value.trim()}`;
    note.classList.remove('err');
    note.textContent = 'Sending…';
    $('#formBtn').disabled = true;
  });
  form.addEventListener('input', e => { if (e.target.id && $('#e-' + e.target.id)) { setBad(e.target, false); note.classList.remove('err'); } });
  if (new URLSearchParams(location.search).get('sent') === '1') {
    note.textContent = 'Message sent. I usually reply within 24 hours.';
    const u = new URL(location.href); u.searchParams.delete('sent');
    history.replaceState(null, '', u.pathname + u.search + u.hash);
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  // ── Engineer card: values settle like an OCR read reaching consensus ──
  let ocr = null;
  const runOcr = () => {
    const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
    const glyph = () => GLYPHS[Math.random() * GLYPHS.length | 0];
    const alnum = /[A-Za-z0-9]/;
    const jobs = $$('#cardFields dd').map((dd, i) => {
      const walker = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT);
      const list = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement.closest('.fn') || !n.nodeValue.trim()) continue;
        list.push({ n, orig: n.nodeValue });
      }
      const total = list.reduce((s, x) => s + x.orig.length, 0);
      const h = dd.offsetHeight;
      return { dd, list, total, h, start: 300 + i * 90, dur: 450, done: false };
    });
    const paint = (job, frac) => {
      let reveal = Math.floor(frac * job.total), used = 0;
      job.list.forEach(({ n, orig }) => {
        let s = '';
        for (let k = 0; k < orig.length; k++) s += (used + k < reveal || !alnum.test(orig[k])) ? orig[k] : glyph();
        n.nodeValue = s; used += orig.length;
      });
    };
    const finishJob = job => {
      if (job.done) return;
      job.done = true;
      job.list.forEach(({ n, orig }) => { n.nodeValue = orig; });
      job.dd.style.minHeight = ''; job.dd.removeAttribute('aria-busy');
    };
    jobs.forEach(j => { j.dd.style.minHeight = j.h + 'px'; j.dd.setAttribute('aria-busy', 'true'); paint(j, 0); });
    let t0 = 0, raf = 0;
    const step = now => {
      if (!t0) t0 = now;
      let pending = false;
      jobs.forEach(j => {
        if (j.done) return;
        const p = (now - t0 - j.start) / j.dur;
        if (p >= 1) finishJob(j); else { pending = true; if (p > 0) paint(j, p); }
      });
      if (pending) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    setTimeout(() => jobs.forEach(finishJob), 1800);
    return { finish() { cancelAnimationFrame(raf); jobs.forEach(finishJob); } };
  };

  // ── Initial state ──
  applyLens(lens, { silent: true });
  applyView(view, { silent: true });
  placePanel();
  openFromHash();
  onScroll();
  if (!reduceMotion) ocr = runOcr();

  // Highway camera simulation (copied unchanged from the previous version)
  initFeed();

  function initFeed() {
    const cv = $('#feedCanvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const logEl = $('#feedLog');
    const tracksEl = $('#hudTracks');
    const latEl = $('#hudLat');
    const clockEl = $('#hudClock');

    // World units: x across the road (1 unit ≈ one lane), z = distance from the camera. India drives on the left.
    const CAM_X = -0.35, Z_NEAR = 6.5, Z_FAR = 62, Z_DETECT = 36;
    const AWAY = [-1.65, -0.65], TOWARD = [0.65, 1.65], SHOULDER_L = -2.45, SHOULDER_R = 2.5;
    const GATE_IN = 10, GATE_OUT = 16, KMH = 16, LIMIT = 100;
    // Overhead ANPR gantry: distance from camera, height, and one camera above each lane
    const GZ = 17, G_H = 4.3, CAMS = [-1.65, -0.65, 0.65, 1.65];
    // Wide overview camera on a short mast at the middle of the gantry (above the median): watches the whole road for incidents
    const OV = { x: 0, h: G_H + 0.95, post: 0 };
    const OV_EVENTS = ['STOPPED', 'PEDESTRIAN', 'WRONG_WAY'];
    const TYPES = {
      car: { w: 0.72, h: 0.56, p: 0.52 },
      truck: { w: 0.94, h: 1.2, p: 0.15 },
      bus: { w: 0.96, h: 1.08, p: 0.08 },
      auto_rickshaw: { w: 0.56, h: 0.66, p: 0.11 },
      motorcycle: { w: 0.26, h: 0.66, p: 0.14 }
    };
    const PAINT = ['#9AA3AE', '#5E6672', '#C9CED4', '#6E83A0', '#9C6B5E', '#7F8C6B', '#B7A98A', '#4C5A6E', '#A33A36', '#E2E4E6'];
    const CARGO = ['#C9B48A', '#7C8FA3', '#B5553C', '#D8D2C4', '#5B7B5A'];
    const BUS = ['#C8452F', '#2E6FA8', '#D9A441', '#DCDCD6'];
    const SHIRT = ['#3B5B8C', '#8C3B3B', '#D9D2C0', '#4A6B45', '#2A2A2E'];
    const C = { box: '#34D3A0', cand: '#FFC247', stop: '#FF5A1F', wrong: '#FF5B7A', speed: '#FF4D6A', helmet: '#FF9F43' };
    const MONO = '"Atkinson Hyperlegible Mono", ui-monospace, monospace';
    const LABEL = { car: 'car', truck: 'truck', bus: 'bus', auto_rickshaw: 'auto', motorcycle: 'bike', person: 'person' };

    let W = 0, H = 0, hy = 0, cx = 0, f = 0, CAM_H = 3, U = 1;
    let objs = [], nextId = 1, t = 0, lastAnpr = -10;
    const timers = { spawn: 0, stop: 5, ped: 12, wrong: 26, speed: 8, helmet: 16 };
    let running = false, raf = 0, last = 0, latency = 41;

    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const clock = () => new Date().toLocaleTimeString('en-GB', { hour12: false });
    const hex = n => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
    const plate = (type) => {
      // Real-world Maharashtra RTO codes (weighted towards Pune & Mumbai corridors)
      const MH_RTO = [
        '12', '12', '12', '12', // Pune (Central / NH-48 corridor)
        '14', '14', '14',       // Pimpri-Chinchwad (PCMC)
        '01', '02', '03',       // Mumbai (South, West, East)
        '04',                   // Thane
        '05',                   // Kalyan
        '06',                   // Raigad (Panvel / Expressway)
        '09',                   // Kolhapur (NH-48)
        '10',                   // Sangli
        '11',                   // Satara (NH-48)
        '15',                   // Nashik
        '16',                   // Ahilyanagar
        '17',                   // Shrirampur
        '20',                   // Chhatrapati Sambhajinagar
        '31',                   // Nagpur
        '43', '46',             // Navi Mumbai / Panvel
        '47', '48'              // Borivali / Vasai-Virar
      ];
      const TRANSIT = ['KA 01', 'KA 03', 'KA 05', 'GJ 01', 'GJ 06', 'DL 01', 'DL 08', 'HR 26'];

      // Real vehicle series codes (excluding invalid letters I and O)
      const CAR_SERIES = ['AB', 'AF', 'BK', 'BT', 'CK', 'CR', 'DE', 'DN', 'EQ', 'FA', 'FR', 'HB', 'JC', 'KM', 'LQ', 'MC', 'NA', 'NB', 'PD', 'QM', 'RN', 'SP', 'VB', 'WA', 'ZA'];
      const BIKE_SERIES = ['EB', 'EZ', 'FB', 'HM', 'JN', 'KN', 'LU', 'MS', 'NX', 'PS', 'QU', 'RV', 'SM', 'TZ', 'UB', 'VL', 'WS', 'XJ', 'YR', 'ZS'];
      const COMM_SERIES = ['TA', 'TB', 'TC', 'TD', 'TR', 'TT', 'AA', 'G', 'Y'];

      const num = String(Math.floor(1 + Math.random() * 9998)).padStart(4, '0');

      // Modern Bharat (BH) series seen on expressways (e.g. 24 BH 4821 AA)
      if (Math.random() < 0.06 && (type === 'car' || !type)) {
        const yr = pick(['23', '24', '25', '26']);
        const s = pick(['AA', 'AB', 'AC', 'AD', 'AE', 'AF', 'AG', 'AH', 'AK', 'AL']);
        return `${yr} BH ${num} ${s}`;
      }

      // Highway interstate transit vehicles (Karnataka, Gujarat, Delhi, Haryana)
      if (Math.random() < 0.08) {
        const prefix = pick(TRANSIT);
        const s = pick(['A', 'B', 'C', 'AB', 'AC', 'AE', 'AF', 'AK', 'BA', 'CA']);
        return `${prefix} ${s} ${num}`;
      }

      // Default: Real Maharashtra RTO registration
      const rto = pick(MH_RTO);
      let series;
      if (type === 'truck' || type === 'bus') {
        series = pick(COMM_SERIES);
      } else if (type === 'motorcycle') {
        series = pick(BIKE_SERIES);
      } else {
        series = pick(CAR_SERIES);
      }

      return `MH ${rto} ${series} ${num}`;
    };
    const shade = (c, a) => {
      const n = parseInt(c.slice(1), 16), k = v => Math.max(0, Math.min(255, Math.round(v + 255 * a)));
      return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`;
    };
    const pickType = () => {
      let r = Math.random();
      for (const k in TYPES) { r -= TYPES[k].p; if (r <= 0) return k; }
      return 'car';
    };

    function resize() {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hy = H * 0.24; cx = W * 0.5;
      f = (W * 0.47 / (2.75 - CAM_X)) * Z_NEAR;
      CAM_H = (H - hy) * Z_NEAR / f;
      U = Math.max(1, W / 600);
    }

    const proj = (x, z) => { const s = f / z; return [cx + (x - CAM_X) * s, hy + CAM_H * s, s]; };
    const projH = (x, h, z) => { const p = proj(x, z); return [p[0], p[1] - h * p[2], p[2]]; };

    function spawn(o) {
      const type = o.type || pickType();
      const d = TYPES[type] || { w: 0.22, h: 0.8 };
      const obj = Object.assign({
        type, w: d.w, h: d.h, id: 0, conf: rnd(0.84, 0.97), spd: 0, dir: 1,
        color: type === 'bus' ? pick(BUS) : pick(PAINT), cargo: pick(CARGO), shirt: pick(SHIRT),
        helmet: true, state: 'drive', dwell: 0, incident: null, seen: 0, flash: 0, alpha: 1, brake: false,
        plate: plate(type)
      }, o);
      obj.cruise = obj.spd;
      objs.push(obj);
      return obj;
    }

    const laneBusy = (x, z0, z1) => objs.some(p => Math.abs(p.x - x) < 0.4 && p.z > z0 && p.z < z1);

    function spawnTraffic() {
      const away = Math.random() < 0.55;
      const wrongActive = objs.some(o => o.role === 'wrong');
      const type = pickType();
      const heavy = type === 'truck' || type === 'bus';
      let x = away ? pick(AWAY) : pick(TOWARD);
      if (heavy) x = away ? AWAY[0] : TOWARD[1];
      if (away && wrongActive && x === AWAY[0]) return;
      const z = away ? Z_NEAR - 1.2 : Z_FAR;
      if (laneBusy(x, z - 4, z + 4)) return;
      const slow = x === AWAY[0] || x === TOWARD[1];
      const spd = heavy ? rnd(3.3, 4.2) : slow ? rnd(3.7, 4.8) : rnd(4.8, 6.1);
      let helmet = true;
      if (type === 'motorcycle' && timers.helmet <= 0) { helmet = false; timers.helmet = rnd(20, 28); }
      spawn({ type, x, z, spd, dir: away ? 1 : -1, helmet });
    }

    function spawnSpecials() {
      const has = r => objs.some(o => o.role === r);
      const entry = Z_NEAR - 1.2;
      if (timers.stop <= 0 && !has('stopper') && !has('wrong') && !laneBusy(AWAY[0], entry - 4, entry + 5)) {
        spawn({ type: 'car', x: AWAY[0], z: entry, spd: 4.4, role: 'stopper', stopAt: rnd(10.5, 12) });
        timers.stop = rnd(18, 24);
      }
      if (timers.ped <= 0 && !has('ped')) {
        spawn({ type: 'person', x: SHOULDER_R + 0.25, z: rnd(10.5, 12.5), dir: 0, role: 'ped', phase: 'in', conf: rnd(0.8, 0.9) });
        timers.ped = rnd(24, 32);
      }
      if (timers.wrong <= 0 && !has('wrong') && !has('stopper') && !laneBusy(AWAY[0], Z_NEAR - 2, 48)) {
        spawn({ type: 'motorcycle', x: AWAY[0], z: 46, spd: 3.3, dir: -1, role: 'wrong' });
        timers.wrong = rnd(32, 42);
      }
      if (timers.speed <= 0 && !has('speed') && !laneBusy(AWAY[1], entry - 4, 26)) {
        spawn({ type: 'car', x: AWAY[1], z: entry, spd: 7.6, role: 'speed', color: '#D8DCE0' });
        timers.speed = rnd(22, 30);
      }
    }

    function log(kind, cls, text) {
      const li = document.createElement('li');
      li.innerHTML = `<time>${clock()}</time><b class="${cls}">${kind}</b><span></span>`;
      li.lastChild.textContent = text;
      logEl.prepend(li);
      while (logEl.children.length > 5) logEl.lastChild.remove();
    }

    function stepPed(o, dt) {
      if (o.phase === 'in') {
        o.x -= 0.5 * dt;
        if (o.x <= 0.42) { o.phase = 'wait'; o.wait = 1.4; }
      } else if (o.phase === 'wait') {
        o.wait -= dt;
        if (o.wait <= 0) o.phase = 'out';
      } else {
        o.x += 0.55 * dt;
        if (o.x > SHOULDER_R + 0.2) o.alpha -= dt * 1.2;
      }
      if (o.phase !== 'wait') o.walk = (o.walk || 0) + dt * 7;
      if (!o.id) o.id = nextId++;
      o.seen += dt;
      if (o.seen > 1.5 && !o.incident && o.x < SHOULDER_R - 0.3) {
        o.incident = 'PEDESTRIAN';
        o.flash = 0.9;
        log('PEDESTRIAN', 'ev-ped', `ID ${o.id} · carriageway · conf ${o.conf.toFixed(2)} · 8/8 frames`);
      }
    }

    function onGate(o) {
      if (o.kmh < 20) { o.kmh = null; return; }
      if (!o.plate) o.plate = plate(o.type);
      if (o.kmh > LIMIT) {
        o.incident = 'OVERSPEED';
        o.flash = 0.9;
        log('OVERSPEEDING', 'ev-speed', `ID ${o.id} · ${o.kmh} km/h · limit ${LIMIT} · ${o.plate}`);
      } else if (t - lastAnpr > 3.2 && Math.random() < 0.6) {
        lastAnpr = t;
        o.flash = 0.9;
        log('ANPR', 'ev-ok', `ID ${o.id} · ${LABEL[o.type]} · ${o.plate} · ${o.kmh} km/h`);
      }
    }

    function update(dt) {
      t += dt;
      for (const k in timers) timers[k] -= dt;
      for (const o of objs) if (o.flash > 0) o.flash -= dt;
      if (timers.spawn <= 0) { spawnTraffic(); timers.spawn = rnd(0.6, 1.3); }
      spawnSpecials();

      const ped = objs.find(o => o.role === 'ped' && o.x < SHOULDER_R - 0.1);
      const wrongActive = objs.some(o => o.role === 'wrong');

      for (const o of objs) {
        if (o.role === 'ped') { stepPed(o, dt); continue; }
        let target = o.cruise;

        if (o.role === 'stopper') {
          if (o.state === 'drive' && o.z > o.stopAt - 4) o.state = 'pull';
          if (o.state === 'pull') {
            o.x += (SHOULDER_L - o.x) * Math.min(1, dt * 1.4);
            target = Math.max(0, (o.stopAt - o.z) * 0.9);
            if (o.stopAt - o.z < 0.08) { o.state = 'stopped'; o.spd = 0; }
          } else if (o.state === 'stopped') {
            target = 0;
            o.dwell += dt;
            if (o.dwell > 3 && !o.incident) {
              o.incident = 'STOPPED';
              o.flash = 0.9;
              log('STOPPED_VEHICLE', 'ev-stop', `ID ${o.id} · left shoulder · conf ${o.conf.toFixed(2)} · sha256 ${hex(8)}…`);
            }
            if (o.dwell > 11) o.state = 'leave';
          } else if (o.state === 'leave') {
            target = 4.2;
            if (o.z > o.stopAt + 4 && !wrongActive) o.x += (AWAY[0] - o.x) * Math.min(1, dt * 0.8);
          }
        }

        if (o.state !== 'stopped' && o.role !== 'wrong') {
          let gap = Infinity, lead = null;
          for (const p of objs) {
            if (p === o || p.role === 'ped' || p.role === 'wrong' || Math.abs(p.x - o.x) > 0.4) continue;
            const g = (p.z - o.z) * o.dir;
            if (g > 0 && g < gap) { gap = g; lead = p; }
          }
          if (lead) {
            const lspd = lead.dir === o.dir ? lead.spd : 0;
            if (gap < 1.5) target = Math.min(target, lspd * 0.8);
            else if (gap < 4.5) target = Math.min(target, lspd + (gap - 1.5) * 0.9);
          }
          if (ped && o.dir < 0 && Math.abs(ped.x - o.x) < 0.7) {
            const g = o.z - ped.z;
            if (g > 0 && g < 8) target = Math.min(target, Math.max(0, (g - 1.8) * 0.9));
          }
        }

        const acc = target < o.spd ? 5 : 2.2;
        o.spd += Math.max(-acc * dt, Math.min(acc * dt, target - o.spd));
        o.brake = o.spd - target > 0.1 || o.spd < 0.25;
        o.z += o.dir * o.spd * dt;

        if (o.z < Z_DETECT && o.z > Z_NEAR - 0.6) {
          if (!o.id) o.id = nextId++;
          o.seen += dt;
          if (o.role === 'wrong' && o.seen > 1.4 && !o.incident) {
            o.incident = 'WRONG_WAY';
            o.flash = 0.9;
            log('WRONG_WAY', 'ev-wrong', `ID ${o.id} · lane 1 · against lane vector 5/5 frames`);
          }
          if (o.type === 'motorcycle' && !o.helmet && o.role !== 'wrong' && o.seen > 1.2 && !o.incident) {
            o.incident = 'HELMET';
            o.flash = 0.9;
            log('HELMET_MISSING', 'ev-helmet', `ID ${o.id} · rider 1 · no-helmet ratio 0.82 · 5 s window`);
          }
        }

        if (o.dir > 0 && o.id) {
          if (o.tIn == null && o.z >= GATE_IN) o.tIn = t;
          if (o.tIn != null && o.kmh === undefined && o.z >= GATE_OUT) {
            o.kmh = Math.round((GATE_OUT - GATE_IN) / Math.max(0.01, t - o.tIn) * KMH);
            onGate(o);
          }
        }
        if (Math.random() < dt * 4) o.conf = Math.min(0.99, Math.max(0.62, o.conf + rnd(-0.02, 0.02)));
      }

      objs = objs.filter(o => o.alpha > 0 && (o.role === 'ped' || (o.z > Z_NEAR - 1.6 && o.z < Z_FAR + 1)));
      latency = Math.max(37, Math.min(44, latency + rnd(-0.6, 0.6)));
    }

    // ── Drawing ──
    function roadPoly(x0, x1, z0, z1, fill) {
      const a = proj(x0, z1), b = proj(x1, z1), c = proj(x1, z0), d = proj(x0, z0);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    }

    function line(x, z0, z1, color, wScale) {
      const a = proj(x, z0), b = proj(x, z1);
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.5, wScale * (a[2] + b[2]) / 2);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }

    function glow(x, y, r, rgb, a) {
      if (r < 0.5) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    function rrect(x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else ctx.rect(x, y, w, h);
    }

    function drawScene() {
      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, '#06080B'); sky.addColorStop(1, '#1A2029');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, hy + 1);
      ctx.fillStyle = '#0F1318';
      for (let i = 0; i < 24; i++) {
        const x = (i / 23) * W, h = 3 + ((i * 53) % 17);
        ctx.fillRect(x - W / 46, hy - h, W / 23 + 1, h);
      }
      const hz = ctx.createLinearGradient(0, hy - 16, 0, hy + 4);
      hz.addColorStop(0, 'rgba(255,150,90,0)'); hz.addColorStop(1, 'rgba(255,150,90,.1)');
      ctx.fillStyle = hz; ctx.fillRect(0, hy - 16, W, 20);
      ctx.fillStyle = '#0A0D10'; ctx.fillRect(0, hy, W, H - hy);

      const zn = Z_NEAR - 1.6;
      roadPoly(-2.75, 2.75, zn, Z_FAR, '#181C22');
      roadPoly(-2.75, -2.2, zn, Z_FAR, '#13161B');
      roadPoly(2.2, 2.75, zn, Z_FAR, '#13161B');
      roadPoly(-0.16, 0.16, zn, Z_FAR, '#262B32');

      for (let z = 8; z < Z_FAR; z += 12) {
        const [sx, sy, s] = proj(0, z);
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.32);
        glow(0, 0, s * 2.4, '255,190,120', 0.07);
        ctx.restore();
      }

      line(2.2, zn, Z_FAR, 'rgba(230,232,235,.55)', 0.05);
      line(-2.2, zn, Z_FAR, 'rgba(230,232,235,.55)', 0.05);
      line(0.16, zn, Z_FAR, 'rgba(255,196,71,.45)', 0.04);
      line(-0.16, zn, Z_FAR, 'rgba(255,196,71,.45)', 0.04);
      for (let z = zn; z < Z_FAR; z += 3.5) {
        line(1.15, z, z + 1.5, 'rgba(230,232,235,.38)', 0.045);
        line(-1.15, z, z + 1.5, 'rgba(230,232,235,.38)', 0.045);
      }

      const small = W < 420;
      ctx.font = `500 ${small ? 7 : 8}px ${MONO}`;
      ctx.setLineDash([3, 3]);
      [[GATE_IN, 'T-ENTRY'], [GATE_OUT, 'T-EXIT']].forEach(([z, label]) => {
        const a = proj(-2.2, z), b = proj(-0.16, z);
        ctx.strokeStyle = 'rgba(127,168,255,.55)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.fillStyle = 'rgba(127,168,255,.75)';
        ctx.fillText(label, a[0] - ctx.measureText(label).width - 4, a[1] + 3);
      });

      const r0 = proj(-2.75, 28), r1 = proj(-0.16, 28), r2 = proj(-0.16, Z_NEAR + 1.5), r3 = proj(-2.75, Z_NEAR + 1.5);
      ctx.strokeStyle = 'rgba(52,211,160,.32)';
      ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.lineTo(r3[0], r3[1]);
      ctx.closePath(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(52,211,160,.6)';
      ctx.fillText('ROI · LANES 1–2', r0[0] - ctx.measureText('ROI · LANES 1–2').width - 4, r0[1] + 3);

      for (let z = 8; z < Z_FAR; z += 12) {
        const [sx, sy, s] = proj(0, z);
        const top = sy - 2.8 * s, arm = 0.9 * s;
        ctx.strokeStyle = '#2A2F37'; ctx.lineWidth = Math.max(0.6, s * 0.05);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, top); ctx.moveTo(sx - arm, top + s * 0.08); ctx.lineTo(sx + arm, top + s * 0.08); ctx.stroke();
        ctx.fillStyle = '#FFE2B0';
        const lw = Math.max(1, s * 0.22), lh = Math.max(0.6, s * 0.06);
        ctx.fillRect(sx - arm, top + s * 0.08, lw, lh);
        ctx.fillRect(sx + arm - lw, top + s * 0.08, lw, lh);
        glow(sx - arm + lw / 2, top + s * 0.1, s * 0.5, '255,214,150', 0.18);
        glow(sx + arm - lw / 2, top + s * 0.1, s * 0.5, '255,214,150', 0.18);
      }
    }

    // Overhead ANPR gantry: posts, truss, one camera per lane with its view cone, and the roadside Edge AI cabinet
    function drawGantry() {
      const L = -3.05, R = 3.05;
      const [lx, ly, s] = proj(L, GZ), [rx, ry] = proj(R, GZ);
      const top = G_H * s, top2 = (G_H - 0.42) * s;
      CAMS.forEach((x, i) => {
        const c = projH(x, G_H - 0.55, GZ);
        const a = proj(x - 0.42, GZ - 9), b = proj(x + 0.42, GZ - 9), d = proj(x + 0.36, GZ - 3.2), e = proj(x - 0.36, GZ - 3.2);
        const pulse = 0.05 + 0.035 * (0.5 + 0.5 * Math.sin(t * 2.2 + i));
        ctx.fillStyle = `rgba(127,168,255,${pulse})`;
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(127,168,255,.22)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); ctx.stroke();
      });
      ctx.strokeStyle = '#4A5568'; ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - top); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - top); ctx.stroke();
      ctx.lineWidth = Math.max(1, s * 0.045);
      ctx.beginPath(); ctx.moveTo(lx, ly - top); ctx.lineTo(rx, ry - top); ctx.moveTo(lx, ly - top2); ctx.lineTo(rx, ry - top2);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const x0 = lx + (rx - lx) * i / n, x1 = lx + (rx - lx) * (i + 1) / n;
        ctx.moveTo(x0, ly - (i % 2 ? top : top2)); ctx.lineTo(x1, ly - (i % 2 ? top2 : top));
      }
      ctx.stroke();
      CAMS.forEach((x) => {
        const [cxp, cyp, cs] = projH(x, G_H - 0.42, GZ);
        const w = Math.max(5, cs * 0.3), h = Math.max(3, cs * 0.16);
        ctx.fillStyle = '#1F2733'; ctx.strokeStyle = '#7FA8FF'; ctx.lineWidth = 1;
        rrect(cxp - w / 2, cyp, w, h, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = Math.floor(t * 1.6 + x) % 2 ? '#FF4D4D' : 'rgba(255,77,77,.35)';
        ctx.beginPath(); ctx.arc(cxp + w * 0.3, cyp + h * 0.5, Math.max(1, h * 0.16), 0, Math.PI * 2); ctx.fill();
      });
      const [kx, ky, ks] = proj(R + 0.6, GZ);
      const kw = ks * 0.5, kh = ks * 0.85;
      ctx.setLineDash([3, 3]); ctx.lineDashOffset = -t * 18;
      ctx.strokeStyle = 'rgba(52,211,160,.75)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(rx - 2, ry - top2); ctx.lineTo(rx - 2, ky - kh * 0.6); ctx.lineTo(kx - kw / 2, ky - kh * 0.6); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      ctx.fillStyle = '#1B2230'; ctx.strokeStyle = '#34D3A0'; ctx.lineWidth = 1.2;
      rrect(kx - kw / 2, ky - kh, kw, kh, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = Math.floor(t * 2.4) % 2 ? '#34D3A0' : 'rgba(52,211,160,.3)';
      ctx.beginPath(); ctx.arc(kx, ky - kh * 0.78, Math.max(1.2, ks * 0.05), 0, Math.PI * 2); ctx.fill();
      ctx.font = `600 ${Math.round(8 * U)}px ${MONO}`;
      ctx.fillStyle = 'rgba(52,211,160,.9)';
      ctx.fillText('EDGE AI', kx + kw * 0.75, ky - kh * 0.45);
      ctx.fillStyle = 'rgba(200,215,235,.75)';
      ctx.fillText('GANTRY · 4 ANPR + 1 OVERVIEW', lx + 4, ly - top - 6);
      drawOverview();
    }

    // Overview camera: mast at the middle of the truss, a wide view cone and its dashed footprint over every lane
    function drawOverview() {
      const z0 = Z_NEAR + 0.6, z1 = GZ - 1.2;
      const c = projH(OV.x, OV.h - 0.2, GZ);
      const fl = proj(-2.75, z0), fr = proj(2.75, z0), bl = proj(-2.75, z1), br = proj(2.75, z1);
      const pulse = 0.022 + 0.014 * (0.5 + 0.5 * Math.sin(t * 1.4));
      ctx.fillStyle = `rgba(255,194,71,${pulse})`;
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(fl[0], fl[1]); ctx.lineTo(fr[0], fr[1]); ctx.lineTo(br[0], br[1]); ctx.closePath(); ctx.fill();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,194,71,.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(fl[0], fl[1]); ctx.lineTo(fr[0], fr[1]); ctx.lineTo(br[0], br[1]); ctx.lineTo(bl[0], bl[1]); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(fl[0], fl[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(fr[0], fr[1]); ctx.stroke();
      ctx.setLineDash([]);

      const base = projH(OV.post, G_H, GZ), mast = projH(OV.post, OV.h + 0.15, GZ), arm = projH(OV.x, OV.h + 0.15, GZ);
      ctx.strokeStyle = '#4A5568'; ctx.lineWidth = Math.max(1.2, base[2] * 0.06);
      ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(mast[0], mast[1]); ctx.lineTo(arm[0], arm[1]); ctx.stroke();

      const s = c[2], w = Math.max(8, s * 0.42), h = Math.max(4, s * 0.2);
      ctx.fillStyle = '#2A2418'; ctx.strokeStyle = '#FFC247'; ctx.lineWidth = 1.2;
      rrect(c[0] - w / 2, c[1] - h * 0.6, w, h, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(c[0], c[1] + h * 0.4, h * 0.45, 0, Math.PI); ctx.fillStyle = '#121820'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = Math.floor(t * 1.2) % 2 ? '#FFC247' : 'rgba(255,194,71,.3)';
      ctx.beginPath(); ctx.arc(c[0] + w * 0.32, c[1] - h * 0.1, Math.max(1, h * 0.14), 0, Math.PI * 2); ctx.fill();
      ctx.font = `600 ${Math.round(8 * U)}px ${MONO}`;
      ctx.fillStyle = 'rgba(255,194,71,.9)';
      ctx.fillText('OVERVIEW', c[0] + w * 0.65, c[1] - h * 0.9);
    }

    // Capture ray from the nearest gantry camera to a vehicle that was just plate-read or flagged
    function drawFlashes(items) {
      for (const { o, b } of items) {
        if (!(o.flash > 0)) continue;
        let c;
        if (OV_EVENTS.includes(o.incident)) c = projH(OV.x, OV.h - 0.2, GZ); // incidents: overview camera
        else {
          let best = CAMS[0];
          CAMS.forEach(x => { if (Math.abs(x - o.x) < Math.abs(best - o.x)) best = x; });
          c = projH(best, G_H - 0.3, GZ);
        }
        const a = Math.min(1, o.flash / 0.5);
        const col = o.incident ? '255,154,90' : '127,168,255';
        ctx.strokeStyle = `rgba(${col},${0.85 * a})`; ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(b.x + b.w / 2, b.y + b.h * 0.35); ctx.stroke();
        ctx.setLineDash([]);
        glow(c[0], c[1], 10 * U, col, 0.6 * a);
      }
    }

    function lights(o, x, y, w, h, ly) {
      const lw = Math.max(1.2, w * 0.13), lh = Math.max(1, h * 0.07);
      const hazard = o.state === 'stopped' || o.state === 'pull';
      const blink = hazard && Math.floor(t * 2.6) % 2 === 0;
      if (o.dir > 0) {
        const col = blink ? '#FFB020' : o.brake ? '#FF3B30' : '#A8231C';
        ctx.fillStyle = col;
        ctx.fillRect(x + w * 0.05, ly, lw, lh); ctx.fillRect(x + w * 0.95 - lw, ly, lw, lh);
        if (o.brake || blink) {
          const rgb = blink ? '255,176,32' : '255,59,48';
          glow(x + w * 0.05 + lw / 2, ly + lh / 2, w * 0.3, rgb, 0.45);
          glow(x + w * 0.95 - lw / 2, ly + lh / 2, w * 0.3, rgb, 0.45);
        }
      } else {
        ctx.fillStyle = '#FFF4D6';
        ctx.fillRect(x + w * 0.06, ly, lw, lh); ctx.fillRect(x + w * 0.94 - lw, ly, lw, lh);
        glow(x + w * 0.06 + lw / 2, ly + lh / 2, w * 0.32, '255,240,200', 0.45);
        glow(x + w * 0.94 - lw / 2, ly + lh / 2, w * 0.32, '255,240,200', 0.45);
      }
    }

    function drawRider(o, sx, y, w, h) {
      ctx.fillStyle = o.shirt;
      rrect(sx - w * 0.42, y + h * 0.2, w * 0.84, h * 0.36, w * 0.25); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, y + h * 0.11, w * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = o.helmet ? '#16191E' : '#B98C66'; ctx.fill();
      if (o.helmet) {
        ctx.fillStyle = 'rgba(160,190,220,.35)';
        ctx.fillRect(sx - w * 0.2, y + h * 0.1, w * 0.4, Math.max(0.8, h * 0.04));
      } else {
        ctx.fillStyle = '#1C1410';
        ctx.beginPath(); ctx.arc(sx, y + h * 0.09, w * 0.3, Math.PI, 0); ctx.fill();
      }
    }

    function drawObj(o) {
      const [sx, sy, s] = proj(o.x, o.z);
      if (sy < hy - 1) return null;
      const w = o.w * s, h = o.h * s, x = sx - w / 2, y = sy - h;
      ctx.globalAlpha = o.alpha * Math.max(0.3, Math.min(1, 1 - (o.z - 30) / 34));

      if (o.type === 'person') {
        const sw = Math.sin(o.walk || 0) * w * 0.28;
        ctx.strokeStyle = '#2B3340'; ctx.lineWidth = Math.max(1, w * 0.22); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, y + h * 0.58); ctx.lineTo(sx - sw, sy); ctx.moveTo(sx, y + h * 0.58); ctx.lineTo(sx + sw, sy); ctx.stroke();
        ctx.fillStyle = '#D9B24A';
        rrect(sx - w * 0.36, y + h * 0.2, w * 0.72, h * 0.42, w * 0.2); ctx.fill();
        ctx.beginPath(); ctx.arc(sx, y + h * 0.1, w * 0.24, 0, Math.PI * 2); ctx.fillStyle = '#B98C66'; ctx.fill();
        ctx.globalAlpha = 1;
        return { x, y, w, h };
      }

      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.62, Math.max(1.2, w * 0.09), 0, 0, Math.PI * 2); ctx.fill();
      if (o.dir < 0 && s > 6) {
        ctx.save(); ctx.translate(sx, sy + h * 0.1); ctx.scale(1, 0.3);
        glow(0, 0, w * 1.3, '255,236,190', 0.14);
        ctx.restore();
      }

      if (o.type !== 'motorcycle') {
        ctx.fillStyle = '#07080A';
        const ww = w * 0.15, wh = Math.max(1.2, h * 0.11);
        ctx.fillRect(x + w * 0.07, sy - wh, ww, wh); ctx.fillRect(x + w * 0.93 - ww, sy - wh, ww, wh);
      }
      const r = Math.min(5, w * 0.1);

      if (o.type === 'car') {
        ctx.fillStyle = shade(o.color, -0.08);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.12, y + h * 0.46); ctx.lineTo(x + w * 0.22, y); ctx.lineTo(x + w * 0.78, y); ctx.lineTo(x + w * 0.88, y + h * 0.46);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#121820';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.19, y + h * 0.4); ctx.lineTo(x + w * 0.26, y + h * 0.07); ctx.lineTo(x + w * 0.74, y + h * 0.07); ctx.lineTo(x + w * 0.81, y + h * 0.4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = o.color; rrect(x, y + h * 0.4, w, h * 0.5, r); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, y + h * 0.74, w, h * 0.16);
        lights(o, x, y, w, h, y + h * 0.5);
      } else if (o.type === 'truck') {
        if (o.dir > 0) {
          ctx.fillStyle = o.cargo; rrect(x, y, w, h * 0.84, Math.min(3, r)); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(sx - Math.max(0.5, w * 0.01), y + h * 0.06, Math.max(1, w * 0.02), h * 0.74);
          ctx.fillStyle = '#E8E1D0'; ctx.fillRect(x + w * 0.04, y + h * 0.76, w * 0.92, Math.max(1, h * 0.03));
          ctx.fillStyle = '#1B1E23'; ctx.fillRect(x + w * 0.02, y + h * 0.84, w * 0.96, h * 0.06);
          lights(o, x, y, w, h, y + h * 0.8);
        } else {
          ctx.fillStyle = o.cargo; rrect(x + w * 0.04, y, w * 0.92, h * 0.46, Math.min(3, r)); ctx.fill();
          ctx.fillStyle = o.color; rrect(x, y + h * 0.4, w, h * 0.5, r); ctx.fill();
          ctx.fillStyle = '#121820'; rrect(x + w * 0.1, y + h * 0.45, w * 0.8, h * 0.2, r * 0.6); ctx.fill();
          lights(o, x, y, w, h, y + h * 0.74);
        }
      } else if (o.type === 'bus') {
        ctx.fillStyle = o.color; rrect(x, y, w, h * 0.9, r); ctx.fill();
        ctx.fillStyle = '#10161D';
        if (o.dir > 0) rrect(x + w * 0.14, y + h * 0.1, w * 0.72, h * 0.26, r * 0.5);
        else rrect(x + w * 0.06, y + h * 0.12, w * 0.88, h * 0.34, r * 0.5);
        ctx.fill();
        if (o.dir < 0) { ctx.fillStyle = '#FFB547'; ctx.fillRect(x + w * 0.2, y + h * 0.03, w * 0.6, Math.max(1, h * 0.05)); }
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, y + h * 0.72, w, h * 0.18);
        lights(o, x, y, w, h, y + h * 0.66);
      } else if (o.type === 'auto_rickshaw') {
        ctx.fillStyle = '#E5C33A'; rrect(x + w * 0.06, y, w * 0.88, h * 0.52, w * 0.22); ctx.fill();
        ctx.fillStyle = '#12161B'; rrect(x + w * 0.2, y + h * 0.12, w * 0.6, h * 0.34, w * 0.1); ctx.fill();
        ctx.fillStyle = '#2D6B3A'; rrect(x, y + h * 0.46, w, h * 0.44, r); ctx.fill();
        lights(o, x, y, w, h, y + h * 0.58);
      } else if (o.type === 'motorcycle') {
        ctx.fillStyle = '#0A0B0D'; ctx.fillRect(sx - w * 0.14, y + h * 0.6, w * 0.28, h * 0.4);
        ctx.fillStyle = o.color; rrect(sx - w * 0.36, y + h * 0.5, w * 0.72, h * 0.2, w * 0.1); ctx.fill();
        drawRider(o, sx, y, w, h);
        const lw = Math.max(1.2, w * 0.28), lh = Math.max(1, h * 0.05), ly = y + h * 0.62;
        if (o.dir > 0) { ctx.fillStyle = o.brake ? '#FF3B30' : '#A8231C'; ctx.fillRect(sx - lw / 2, ly, lw, lh); }
        else { ctx.fillStyle = '#FFF4D6'; ctx.fillRect(sx - lw / 2, ly, lw, lh); glow(sx, ly, w * 0.9, '255,240,200', 0.5); }
      }
      ctx.globalAlpha = 1;
      return { x, y, w, h };
    }

    function style(o) {
      const id = `#${o.id}`;
      switch (o.incident) {
        case 'STOPPED': return [C.stop, `STOPPED · ${id} · ${o.dwell.toFixed(1)}s`, true];
        case 'PEDESTRIAN': return [C.cand, `PEDESTRIAN · ${id}`, true];
        case 'WRONG_WAY': return [C.wrong, `WRONG-WAY · ${id}`, true];
        case 'HELMET': return [C.helmet, `NO HELMET · ${id}`, true];
        case 'OVERSPEED': return [C.speed, `OVERSPEED · ${o.kmh} km/h`, true];
      }
      if (o.state === 'pull' || o.state === 'stopped') return [C.cand, `candidate · ${id} · ${o.dwell.toFixed(1)}s`, false];
      if (o.type === 'person') return [C.cand, `person ${o.conf.toFixed(2)} ${id}`, false];
      return [C.box, `${LABEL[o.type]} ${o.conf.toFixed(2)} ${id}${o.kmh ? ` · ${o.kmh} km/h` : ''}`, false];
    }

    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    function drawOverlays(items) {
      const small = W < 420;
      const placed = [{ x: 0, y: 0, w: W, h: 30 }, { x: 0, y: H - 30, w: W, h: 30 }];
      const labels = [];
      items.sort((a, b) => (a.o.incident ? 0 : 1000) + a.o.z - ((b.o.incident ? 0 : 1000) + b.o.z));
      for (const { o, b } of items) {
        if (!o.id || o.z >= Z_DETECT || o.alpha < 0.3) continue;
        if (b.w < 8 && !o.incident) continue;
        const [color, text, full] = style(o);
        const pad = Math.max(1.5, b.w * 0.05);
        const x = b.x - pad, y = b.y - pad, w = b.w + pad * 2, h = b.h + pad * 2;
        ctx.strokeStyle = color; ctx.lineWidth = full ? 1.6 : 1.1;
        if (full) ctx.strokeRect(x, y, w, h);
        else {
          const c = Math.max(3, Math.min(w, h) * 0.28);
          ctx.beginPath();
          ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
          ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
          ctx.moveTo(x + w, y + h - c); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - c, y + h);
          ctx.moveTo(x + c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - c);
          ctx.stroke();
        }
        if (!full && b.w < 24) continue;
        labels.push({ color, text, full, x, y, h });
      }
      for (const { color, text, full, x, y, h } of labels) {
        const fs = full ? (small ? 9 : 10) : (small ? 8 : 9);
        ctx.font = `500 ${fs}px ${MONO}`;
        const tw = ctx.measureText(text).width + 8, th = fs + 5;
        const lx = Math.max(2, Math.min(x - 0.5, W - tw - 2));
        const spots = [{ x: lx, y: y - th, w: tw, h: th }, { x: lx, y: y + h, w: tw, h: th }];
        let spot = spots.find(r => !placed.some(p => hit(r, p)));
        if (!spot) { if (!full) continue; spot = spots[0]; }
        placed.push(spot);
        ctx.fillStyle = color; ctx.fillRect(spot.x, spot.y, spot.w, spot.h);
        ctx.fillStyle = '#0A0B0D'; ctx.fillText(text, spot.x + 4, spot.y + th - 4);
      }
    }

    function render() {
      ctx.clearRect(0, 0, W, H);
      drawScene();
      // Paint far traffic, then the gantry, then near traffic, so vehicles pass under it
      const items = [], sorted = objs.slice().sort((a, b) => b.z - a.z);
      sorted.filter(o => o.z > GZ && o.role !== 'ped').forEach(o => { const b = drawObj(o); if (b) items.push({ o, b }); });
      drawGantry();
      sorted.filter(o => o.z <= GZ || o.role === 'ped').forEach(o => { const b = drawObj(o); if (b) items.push({ o, b }); });
      drawOverlays(items);
      drawFlashes(items);
      tracksEl.textContent = objs.filter(o => o.id && o.z < Z_DETECT && o.alpha > 0.3).length;
      latEl.textContent = Math.round(latency);
      clockEl.textContent = clock();
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      update(dt);
      render();
      if (running) raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running || reduceMotion) return;
      running = true; last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    resize();
    logEl.firstElementChild.querySelector('time').textContent = clock();
    for (let i = 0; i < 600; i++) update(1 / 30);
    render();

    let visible = false;
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(cv);
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : visible && start(); });
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); render(); }, 120); });
  }
})();
