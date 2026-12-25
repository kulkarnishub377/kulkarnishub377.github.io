/* Highway simulation (vector drawing, no images, no network).
   VIDES: four lane cameras on a gantry plus an overview camera. VIDS: only the overview camera, on a roadside pole. */
(function () {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  function initFeed() {
    const cv = $('#feedCanvas');
    if (!cv) return;
    let ctx = cv.getContext('2d'); // swapped for a moment while a scenery layer is painted
    const logEl = $('#feedLog');
    const tracksEl = $('#hudTracks');
    const laneCv = $('#laneCanvas'), lctx = laneCv.getContext('2d');
    const laneEl = { plate: $('#lanePlate'), verdict: $('#laneVerdict'), meta: $('#laneMeta'), fig: $('#laneFig') };

    // World units: x across the road (1 unit ≈ one lane), z = distance from the camera. India drives on the left.
    const CAM_X = -0.35, Z_NEAR = 6.5, Z_FAR = 62, Z_DETECT = 36;
    const AWAY = [-1.65, -0.65], TOWARD = [0.65, 1.65], SHOULDER_L = -2.45, SHOULDER_R = 2.5;
    // Overhead gantry: distance from camera and height
    const GZ = 17; let G_H = 2.75; // height is set in resize so the gantry always fits the picture
    let mode = 'vides'; // which product is shown: 'vides' or 'vids'
    // Wide overview camera: on a short mast above the gantry (VIDES) or on its own pole behind the left barrier (VIDS)
    const OV = { get x() { return mode === 'vids' ? -2.72 : 0; }, get h() { return G_H + (mode === 'vids' ? 0.5 : 0.62); }, get post() { return mode === 'vids' ? -3.3 : 0; } };
    // One lane camera (ANPR) per lane under the truss. Each sees its lane between two timing lines [enter, leave]:
    // lanes 1-2 come towards the camera (front plate, windscreen), lanes 3-4 drive away from it (rear plate).
    const CAMS = [...AWAY, ...TOWARD], ZONE = { front: [8.2, 13.2], rear: [14.8, 9.4] };
    const LIMIT = 100, KMH = 16; // speed limit, and km/h for one world unit per second
    const TYPES = {
      car: { w: 0.72, h: 0.56, p: 0.52 },
      truck: { w: 0.94, h: 1.2, p: 0.15 },
      bus: { w: 0.96, h: 1.08, p: 0.08 },
      auto_rickshaw: { w: 0.56, h: 0.66, p: 0.11 },
      motorcycle: { w: 0.26, h: 0.66, p: 0.14 }
    };
    // Objects that are never picked as ordinary traffic
    const EXTRA = {
      tractor: { w: 0.8, h: 0.86 }, person: { w: 0.22, h: 0.8 }, cow: { w: 1.05, h: 0.74 },
      debris: { w: 0.44, h: 0.32 }, pothole: { w: 0.56, h: 0.2 }, fire: { w: 1.1, h: 0.9 }
    };
    const POTHOLE = { x: 1.65, z: 9.6 };              // always in the road, flagged now and then
    const NO_PARK = { z0: 9.6, z1: 13.4, stop: 11.4 }; // no-parking zone on the right shoulder
    const PAINT = ['#9AA3AE', '#5E6672', '#C9CED4', '#6E83A0', '#9C6B5E', '#7F8C6B', '#B7A98A', '#4C5A6E', '#A33A36', '#E2E4E6'];
    const CARGO = ['#C9B48A', '#7C8FA3', '#B5553C', '#D8D2C4', '#5B7B5A'];
    const BUS = ['#C8452F', '#2E6FA8', '#D9A441', '#DCDCD6'];
    const SKIN = ['#A9744F', '#8E5D3D', '#BC8860', '#7A4E33'];
    const SHIRT = ['#3B5B8C', '#8C3B3B', '#D9D2C0', '#4A6B45', '#2A2A2E'];
    const C = { box: '#34D3A0', cand: '#FFC247', stop: '#FF7A3D', wrong: '#FF5B7A' };
    const MONO = 'Archivo, sans-serif';
    const LABEL = { car: 'car', truck: 'truck', bus: 'bus', auto_rickshaw: 'auto', motorcycle: 'bike', person: 'person', tractor: 'tractor', cow: 'animal', debris: 'object', pothole: 'road damage', fire: 'smoke' };

    let W = 0, H = 0, hy = 0, cx = 0, f = 0, CAM_H = 3, U = 1;
    let objs = [], nextId = 1, t = 0;
    const timers = { spawn: 0 };
    let queue = null; // congestion on the oncoming side
    let visible = false;
    let held = reduceMotion; // reduced motion: a still picture until the visitor presses play
    let running = false, raf = 0, last = 0;

    const rnd = (a, b) => a + Math.random() * (b - a);
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    let ahead = 0; // seconds still to be played while the road fills up before the first picture
    const clock = () => new Date(Date.now() - ahead * 1000).toLocaleTimeString('en-GB', { hour12: false });
    // Sample plates only: these district codes have never been issued, so no plate can belong to a real vehicle
    const plate = type => {
      const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ', a = () => L[Math.floor(Math.random() * L.length)];
      return `MH ${Math.floor(rnd(71, 99))} ${type === 'truck' || type === 'bus' ? 'T' : a()}${a()} ${String(Math.floor(rnd(1000, 9999)))}`;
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
      const r = { width: cv.offsetWidth, height: cv.offsetHeight };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hy = H * (W < 700 ? 0.3 : 0.28); cx = W * 0.5;
      f = (W * 0.47 / (2.75 - CAM_X)) * Z_NEAR;
      CAM_H = (H - hy) * Z_NEAR / f;
      { const g = proj(0, GZ); G_H = Math.max(2.1, Math.min(4.05, (g[1] - hy * 0.5) / g[2])); }
      U = Math.max(1, Math.min(1.7, W / 600));
      laneSize();
    }
    function laneSize() {
      const ld = Math.min(window.devicePixelRatio || 1, 2);
      LW = laneCv.offsetWidth || 300; LH = laneCv.offsetHeight || 200;
      laneCv.width = Math.round(LW * ld); laneCv.height = Math.round(LH * ld); BED = still = null;
    }
    const paintLayers = [() => { setPlants(); SKY = layer(paintSky); NIGHT = layer(paintNight); }, () => { STREET.length = 0; LAND = layer(paintLand); }];

    const proj = (x, z) => { const s = f / z; return [cx + (x - CAM_X) * s, hy + CAM_H * s, s]; };
    const projH = (x, h, z) => { const p = proj(x, z); return [p[0], p[1] - h * p[2], p[2]]; };

    function spawn(o) {
      const type = o.type || pickType();
      const d = TYPES[type] || EXTRA[type];
      const obj = Object.assign({
        type, w: d.w, h: d.h, id: 0, conf: rnd(0.84, 0.97), spd: 0, dir: 1,
        color: type === 'bus' ? pick(BUS) : pick(PAINT), cargo: pick(CARGO), shirt: pick(SHIRT),
        helmet: true, belt: true, mate: Math.random() < 0.5, riders: Math.random() < 0.35 ? 2 : 1, skin: pick(SKIN),
        state: 'drive', dwell: 0, incident: null, seen: 0, flash: 0, alpha: 1, brake: false
      }, o);
      obj.cruise = obj.spd;
      objs.push(obj);
      return obj;
    }

    const lane = o => o.tx == null ? o.x : o.tx; // where a vehicle is, or the lane it is moving to
    const laneBusy = (x, z0, z1, self) => objs.some(p => p !== self && Math.min(Math.abs(p.x - x), Math.abs(lane(p) - x)) < 0.4 && p.z > z0 && p.z < z1);

    function spawnTraffic() {
      const away = Math.random() < (queue ? 0.3 : 0.55);
      const type = pickType();
      const heavy = type === 'truck' || type === 'bus';
      let x = away ? pick(AWAY) : pick(TOWARD);
      if (heavy) x = away ? AWAY[0] : TOWARD[1];
      if (away && (x === AWAY[0] ? laneHeld() : LANES.next)) return;
      const z = away ? Z_NEAR - 1.2 : Z_FAR;
      if (laneBusy(x, z - 4, z + 4)) return;
      const slow = x === AWAY[0] || x === TOWARD[1];
      const spd = heavy ? rnd(3.3, 4.2) : type === 'auto_rickshaw' ? rnd(2.9, 3.5) : type === 'motorcycle' ? rnd(3.7, 4.7) : slow ? rnd(3.9, 4.9) : rnd(4.9, 6);
      spawn({ type, x, z, spd, dir: away ? 1 : -1 });
    }

    // ── Events ──
    // Lanes 1-2, lanes 3-4, the lane cameras and the roadside each play their own events one after another, in random order.
    const ENTRY = Z_NEAR - 1.2;
    const CRASH_X = -2.68; // car side touching the left crash barrier
    const find = r => objs.find(o => o.role === r);
    const newQueue = () => { queue = { phase: 'build', t: 0, slow: 0, n: 0, z0: 11, z1: 0, id: 0, flash: 0 }; };
    let fog = null; // a bank of fog drifting over the road
    const gone = o => !objs.includes(o);
    const read = o => gone(o) || !!(o.rec && o.rec.done); // its lane-camera record is complete
    const lane2 = o => !laneBusy(AWAY[1], ENTRY - 4, ENTRY + 4.5) && spawn(Object.assign({ x: AWAY[1], z: ENTRY, role: 'lane' }, o));
    // an ordinary oncoming two-wheeler becomes the offender, seen from behind by the camera of lane 3 or 4
    const oncoming = o => {
      const m = !queue && !RIGHT.cur && Math.random() < 0.6 && objs.find(v => v.type === 'motorcycle' && v.dir < 0 && !v.role && v.z > 19 && v.z < 40);
      return m && Object.assign(m, o, { role: 'lane' });
    };
    const EVENTS = {
      STOPPED: {
        start: () => !laneBusy(AWAY[0], ENTRY - 4, ENTRY + 5) &&
          spawn({ type: 'car', x: AWAY[0], z: ENTRY, spd: 4.4, role: 'stopper', stopAt: rnd(10.5, 12), side: SHOULDER_L }),
        done: () => { const o = find('stopper'); return !o || (o.state === 'leave' && o.z > 20); }
      },
      ACCIDENT: {
        start: () => !laneBusy(AWAY[0], ENTRY - 4, 16) &&
          spawn({ type: 'car', x: AWAY[0], z: ENTRY, spd: 5, role: 'crash', color: '#C9CED4' }),
        done: () => !find('crash')
      },
      DEBRIS: {
        start: () => !laneBusy(AWAY[0], ENTRY - 4, ENTRY + 5) &&
          spawn({ type: 'truck', x: AWAY[0], z: ENTRY, spd: 3.9, role: 'dropper' }),
        done: () => !find('debris') && !objs.some(o => o.role === 'dropper' && !o.dropped)
      },
      WRONG_WAY: {
        start: () => !laneBusy(AWAY[0], Z_NEAR - 2, 48) &&
          spawn({ type: 'motorcycle', x: AWAY[0], z: 46, spd: 3.3, dir: -1, role: 'wrong' }),
        done: () => !find('wrong')
      },
      BANNED: {
        start: () => !laneBusy(AWAY[0], ENTRY - 4, ENTRY + 5) &&
          spawn({ type: 'tractor', x: AWAY[0], z: ENTRY, spd: 2.4, role: 'banned', viol: ['BANNED'], block: true, color: '#B8402F' }),
        done: s => gone(s.obj) || s.obj.z > 22
      },
      SLOW: {
        start: () => !laneBusy(AWAY[0], ENTRY - 4, ENTRY + 5) &&
          spawn({ type: 'truck', x: AWAY[0], z: ENTRY, spd: 1.5, role: 'slow', viol: ['SLOW'], block: true }),
        done: s => gone(s.obj) || s.obj.z > 18
      },
      SEATBELT: {
        start: () => lane2({ type: 'car', spd: rnd(4.6, 5.6), belt: false, viol: ['BELT'], color: pick(['#C9CED4', '#A33A36', '#6E83A0', '#E2E4E6']) }),
        done: s => read(s.obj)
      },
      HELMET: {
        start: asked => (!asked && oncoming({ helmet: false, riders: 1, viol: ['HELMET'] })) || lane2({ type: 'motorcycle', spd: rnd(4, 4.6), helmet: false, riders: 1, viol: ['HELMET'] }),
        done: s => read(s.obj)
      },
      TRIPLE: {
        start: asked => (!asked && oncoming({ helmet: false, riders: 3, viol: ['TRIPLE', 'HELMET'] })) || lane2({ type: 'motorcycle', spd: rnd(3.8, 4.3), helmet: false, riders: 3, viol: ['TRIPLE', 'HELMET'] }),
        done: s => read(s.obj)
      },
      OVERSPEED: {
        start: () => {
          const belt = Math.random() < 0.6;
          return !laneBusy(AWAY[1], ENTRY, 21) && lane2({ type: 'car', spd: rnd(7.2, 8), belt, viol: belt ? [] : ['BELT'], color: pick(['#E2E4E6', '#4C5A6E', '#A33A36']) });
        },
        done: s => read(s.obj)
      },
      WRONG_LANE: {
        start: () => lane2({ type: Math.random() < 0.7 ? 'truck' : 'bus', spd: rnd(4, 4.5), viol: ['LANE'] }),
        done: s => read(s.obj)
      },
      FIRE: {
        start: asked => spawn({ type: 'fire', x: 5.1, z: 14.6, dir: 0, role: 'fire', seen: asked ? 1.6 : 0 }),
        done: () => !find('fire')
      },
      SMOKE: {
        start: () => spawn({ type: 'fire', x: 5.1, z: 14.6, dir: 0, role: 'fire', smokeOnly: true }),
        done: () => !find('fire')
      },
      PLATE: {
        start: () => lane2({ type: pick(['car', 'car', 'motorcycle']), spd: rnd(4.6, 5.6) }),
        done: s => read(s.obj)
      },
      QUEUE: { // traffic that has to wait behind someone on the road
        start: () => EVENTS.PEDESTRIAN.start(),
        done: () => EVENTS.PEDESTRIAN.done()
      },
      FOG: {
        start: () => (fog = { k: 0, t: 0, out: false }),
        done: () => !fog
      },
      PEDESTRIAN: {
        start: () => { newQueue(); return spawn({ type: 'person', x: SHOULDER_R + 0.6, z: rnd(9.8, 10.6), dir: 0, role: 'ped', phase: 'in', conf: rnd(0.8, 0.9) }); },
        done: () => !find('ped') && !queue
      },
      ANIMAL: {
        start: () => { newQueue(); return spawn({ type: 'cow', x: SHOULDER_R + 0.7, z: rnd(9.8, 10.6), dir: 0, role: 'animal', phase: 'in', conf: rnd(0.8, 0.9) }); },
        done: () => !find('animal') && !queue
      },
      PARKING: {
        // an ordinary oncoming vehicle turns into the no-parking zone
        start: asked => {
          let o = objs.find(v => v.dir < 0 && !v.role && v.x === TOWARD[1] && v.z > 22 && v.z < 50 && (v.type === 'car' || v.type === 'auto_rickshaw'));
          for (let z = 26; asked && !o && z < 56; z += 3) if (!laneBusy(TOWARD[1], z - 3, z + 3)) o = spawn({ type: 'car', x: TOWARD[1], z, spd: 4.4, dir: -1 }); // a visitor is waiting: use the first free spot
          if (!o) return false;
          o.role = 'parker'; o.stopAt = NO_PARK.stop; o.side = SHOULDER_R;
          return o;
        },
        done: () => { const o = find('parker'); return !o || o.state === 'leave'; }
      },
      POTHOLE: {
        start: () => spawn({ type: 'pothole', x: POTHOLE.x, z: POTHOLE.z, dir: 0, role: 'pothole', conf: rnd(0.78, 0.88) }),
        done: () => !find('pothole')
      }
    };
    const LEFT = { events: ['STOPPED', 'ACCIDENT', 'DEBRIS', 'WRONG_WAY', 'BANNED', 'SLOW'], bag: [], cur: null, next: null, last: null, wait: 1 };
    const RIGHT = { events: ['PEDESTRIAN', 'ANIMAL', 'PARKING', 'POTHOLE'], bag: [], cur: null, next: null, last: null, wait: 4 };
    RIGHT.extra = ['QUEUE'];
    const LANES = { events: ['SEATBELT', 'HELMET', 'OVERSPEED', 'TRIPLE', 'WRONG_LANE'], bag: [], cur: null, next: null, last: null, wait: 2, gap: [3, 5.5], extra: ['PLATE'] };
    const SIDE = { events: ['FIRE', 'FOG'], bag: [], cur: null, next: null, last: null, wait: 46, gap: [24, 40], extra: ['SMOKE'] };
    const TRACKS = [LEFT, RIGHT, LANES, SIDE];
    // VIDS has no lane cameras: it never sees plates, speeds or violations
    const VIDES_ONLY = ['WRONG_WAY', 'BANNED', 'SLOW', ...LANES.events, ...LANES.extra];
    const allowed = name => mode === 'vides' || !VIDES_ONLY.includes(name);

    // A visitor asked for this event: end what the same part of the road is doing and start it next
    let ask = null, onAsk = null; // { name, state: waiting, playing, detected }
    const tell = state => { ask.state = state; if (onAsk) onAsk(ask); };
    function play(name) {
      const s = TRACKS.find(k => k.events.includes(name) || (k.extra || []).includes(name));
      if (!s || !allowed(name)) return;
      if (s.cur && s !== LANES) {
        objs.forEach(o => { if (TRACK_ROLES[s.events[0]].includes(o.role)) o.fade = true; });
        if (s === RIGHT) queue = null;
        if (fog && s === SIDE) fog.out = true;
      }
      s.cur = null; s.next = name; s.asked = true; s.wait = 0.2; s.last = name;
      s.bag = s.bag.filter(n => n !== name);
      ask = { name, track: s }; tell('waiting');
    }
    function followAsk() {
      if (!ask || ask.state === 'detected') return;
      const s = ask.track, o = s.obj;
      if (ask.state === 'waiting') { if (s.cur === ask.name) tell('playing'); return; }
      if (ask.name === 'QUEUE' ? queue && queue.id : ask.name === 'FOG' ? !fog || fog.flagged : ask.name === 'FIRE' ? o.incident === 'FIRE' : ask.name === 'DEBRIS' ? gone(o) || objs.some(p => p.role === 'debris' && p.incident && !p.fade) : o.incident || gone(o) || (o.rec && (ask.name === 'PLATE' || ask.name === 'SLOW' || ask.name === 'OVERSPEED' ? o.rec.done : o.rec.viol.length))) tell('detected');
    }
    const TRACK_ROLES = { STOPPED: ['stopper', 'crash', 'dropper', 'debris', 'wrong', 'banned', 'slow'], PEDESTRIAN: ['ped', 'animal', 'parker', 'pothole'], FIRE: ['fire'] };

    // Lane 1 takes no new traffic while an event waits for it, a wrong-way rider is on it, or a skid / falling load is being set up
    const laneHeld = () => !!LEFT.next || LEFT.cur === 'WRONG_WAY' ||
      (LEFT.cur === 'ACCIDENT' && !objs.some(o => o.state === 'crashed')) || (LEFT.cur === 'DEBRIS' && !find('debris'));

    function runEvents(dt) {
      for (const s of TRACKS) {
        if (s === LANES && mode === 'vids') continue;
        if (s.cur) {
          if (EVENTS[s.cur].done(s)) { s.last = s.cur; s.cur = null; s.wait = rnd(...(s.gap || [2, 4])); }
          continue;
        }
        s.wait -= dt;
        if (s.wait > 0) continue;
        if (!s.next) {
          if (!s.bag.length) {
            s.bag = s.events.filter(allowed);
            for (let i = s.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]]; }
            if (s.bag[s.bag.length - 1] === s.last) s.bag.unshift(s.bag.pop());
          }
          s.next = s.bag.pop();
        }
        const o = EVENTS[s.next].start(s.asked);
        if (o) { s.cur = s.next; s.obj = o; s.next = null; o.asked = s.asked; s.asked = false; }
      }
    }

    function flag(o, incident, kind, cls, text) {
      o.incident = incident;
      o.flash = 0.9;
      log(kind, cls, text);
    }

    const ROWS = 8, rows = []; // rows on the page, and the last rows of both kinds
    function log(kind, cls, text) {
      const li = document.createElement('li');
      li.innerHTML = `<time>${clock()}</time><b class="${cls}">${kind}</b><span></span>`;
      li.lastChild.textContent = text;
      logEl.prepend(li);
      while (logEl.children.length > ROWS) logEl.lastChild.remove();
      rows.unshift({ li, vides: cls === 'ev-viol' || cls === 'ev-ok' || kind === 'Wrong way' });
      const same = rows.filter(q => q.vides === rows[0].vides);
      if (same.length > ROWS) rows.splice(rows.indexOf(same[ROWS]), 1);
    }

    // Switch the product. Traffic stays on the road; what one product cannot see leaves with it
    function setMode(name) {
      if (name === mode || (name !== 'vides' && name !== 'vids')) return;
      mode = name;
      if (mode === 'vids') {
        objs = objs.filter(o => o.role !== 'wrong' && o.role !== 'banned');
        for (const o of objs) {
          if (o.role === 'lane' || o.role === 'slow') { o.role = undefined; o.block = false; o.cruise = Math.max(3.6, Math.min(5.8, o.cruise)); }
          if (o.rec) { o.rec = null; o.flash = 0; }
          if (o.viol) o.viol = o.viol.filter(v => v !== 'SLOW');
          o.skip = false;
        }
        if (view && !view.done) view = null;
        for (const s of TRACKS) {
          if (s.cur && !allowed(s.cur)) { s.cur = null; s.wait = 1.5; }
          if (s.next && !allowed(s.next)) { s.next = null; s.asked = false; }
          s.bag = s.bag.filter(allowed);
        }
        SIDE.wait = Math.min(SIDE.wait, 14);
        if (ask && !allowed(ask.name)) ask = null;
      } else {
        laneSize();
        LANES.wait = 0.4;
      }
      logEl.replaceChildren(...rows.filter(q => mode === 'vides' || !q.vides).slice(0, ROWS).map(q => q.li));
      render();
    }

    // A person or an animal walks in from the right, pauses on the carriageway and goes back
    function stepCrosser(o, dt) {
      const cow = o.role === 'animal';
      if (o.phase === 'in') {
        o.x -= (cow ? 0.45 : 0.5) * dt;
        if (o.x <= (cow ? 1.1 : 1.15)) { o.phase = 'wait'; o.wait = 18; }
      } else if (o.phase === 'wait') {
        // stays until the queue behind it has been on screen for a while
        o.wait -= dt;
        if (o.wait <= 0 || (queue && queue.phase === 'hold' && queue.t > 6)) o.phase = 'out';
      } else {
        o.x += 0.55 * dt;
        if (o.x > SHOULDER_R + 0.2) o.alpha -= dt * 1.2;
      }
      if (o.phase !== 'wait') o.walk = (o.walk || 0) + dt * (cow ? 5 : 7);
      if (!o.id) o.id = nextId++;
      o.seen += dt;
      if (o.seen > 1.5 && !o.incident && o.x < SHOULDER_R - 0.3) {
        if (cow) flag(o, 'ANIMAL', 'Animal on road', 'ev-ped', 'Cattle on the carriageway, lane 4');
        else flag(o, 'PEDESTRIAN', 'Pedestrian', 'ev-ped', 'Walking on the carriageway, lane 4');
      }
    }

    function stepStatic(o, dt) {
      if (o.fall > 0) { o.fall = Math.max(0, o.fall - dt * 1.8); return; }
      if (!o.id) o.id = nextId++;
      o.seen += dt;
      if (o.seen > 1.4 && !o.incident) {
        if (o.role === 'debris') flag(o, 'DEBRIS', 'Debris', 'ev-ped', 'Fallen load in lane 1');
        else flag(o, 'POTHOLE', 'Pothole', 'ev-ped', 'Road damage in lane 4');
      }
      if (o.seen > (o.role === 'debris' ? 12 : 8)) o.alpha -= dt * 1.2;
    }

    // One car loses control, skids across the shoulder and hits the crash barrier
    function stepCrash(o, dt) {
      if (o.state === 'crashed') {
        o.dwell += dt;
        if (o.dwell > 1.6 && !o.incident) flag(o, 'ACCIDENT', 'Accident', 'ev-wrong', 'Hit the crash barrier, left shoulder');
        if (o.dwell > 13) o.alpha -= dt * 1.2;
        return 0;
      }
      if (o.state === 'drive' && o.z > 8) { o.state = 'skid'; o.trail = []; o.skid = 0; }
      if (o.state !== 'skid') return o.cruise;
      o.skid += dt;
      o.x = AWAY[0] + (o.skid < 0.45 ? 0.2 * Math.sin(o.skid / 0.45 * Math.PI) : -(Math.min(1, (o.skid - 0.45) / 0.75) ** 1.4) * (CRASH_X * -1 + AWAY[0]));
      o.tilt = Math.sin(o.skid * 9) * 0.06;
      o.trail.push([o.x, o.z]);
      if (o.x <= CRASH_X + 0.01) { o.state = 'crashed'; o.spd = 0; o.tilt = -0.07; }
      return 3;
    }

    // Traffic waits behind a person or an animal on the oncoming side: the queue that builds up is flagged as congestion
    function stepQueue(dt) {
      if (!queue) return;
      const c = find('ped') || find('animal');
      queue.t += dt;
      if (queue.flash > 0) queue.flash -= dt;
      if (c) queue.z0 = c.z + 1;
      const slow = objs.filter(o => o.dir < 0 && !o.role && o.z > queue.z0 && o.z < 30 && o.spd < 1.1);
      queue.n = slow.length;
      const z1 = slow.reduce((m, o) => Math.max(m, o.z), queue.z0 + 1) + 0.8;
      queue.z1 += (z1 - queue.z1) * Math.min(1, dt * 3);
      if (queue.phase === 'build') {
        queue.slow = queue.n >= 5 ? queue.slow + dt : 0;
        if (queue.slow > 1.2) {
          queue.phase = 'hold'; queue.t = 0; queue.id = nextId++; queue.flash = 0.9; queue.z1 = z1;
          log('Queue', 'ev-stop', `${queue.n} vehicles held in lanes 3 and 4`);
        } else if (!c) queue = null;
      } else if ((!c || c.phase === 'out') && queue.n < 3) queue = null; // traffic is moving again
    }

    function update(dt) {
      t += dt;
      for (const k in timers) timers[k] -= dt;
      for (const o of objs) { if (o.flash > 0) o.flash -= dt; if (o.fade) o.alpha -= dt * 1.6; }
      if (fog) stepFog(dt);
      followAsk();
      if (timers.spawn <= 0) { spawnTraffic(); timers.spawn = queue ? rnd(0.4, 0.8) : rnd(0.6, 1.3); }
      runEvents(dt);
      stepQueue(dt);

      const crossers = objs.filter(o => (o.role === 'ped' || o.role === 'animal') && o.x - o.w / 2 < SHOULDER_R - 0.2);

      const spawned = [];
      for (const o of objs.slice()) {
        if (o.role === 'ped' || o.role === 'animal') { stepCrosser(o, dt); continue; }
        if (o.role === 'debris' || o.role === 'pothole') { stepStatic(o, dt); continue; }
        if (o.role === 'fire') { stepFire(o, dt); continue; }
        let target = o.cruise;
        if (o.role === 'slow' && o.rec && o.rec.done) target = 3.6;

        if (o.role === 'stopper' || o.role === 'parker') {
          const left = (o.stopAt - o.z) * o.dir;
          if (o.state === 'drive' && left < 4) o.state = 'pull';
          if (o.state === 'pull') {
            o.x += (o.side - o.x) * Math.min(1, dt * 1.4);
            target = Math.max(0, left * 0.9);
            if (left < 0.08) { o.state = 'stopped'; o.spd = 0; }
          } else if (o.state === 'stopped') {
            target = 0;
            o.dwell += dt;
            if (o.dwell > 3 && !o.incident) {
              if (o.role === 'parker') flag(o, 'PARKING', 'Illegal parking', 'ev-stop', 'No-parking zone, right shoulder');
              else flag(o, 'STOPPED', 'Stopped vehicle', 'ev-stop', 'Left shoulder, photo and clip saved');
            }
            if (o.dwell > 11) o.state = 'leave';
          } else if (o.state === 'leave') {
            target = 4.2;
            if (o.role === 'stopper' && o.tx == null && o.z > o.stopAt + 4 && !laneBusy(AWAY[0], o.z - 3.5, o.z + 3, o)) o.tx = AWAY[0]; // rejoins when lane 1 is clear
          }
        }
        if (o.role === 'crash') target = stepCrash(o, dt);
        if (o.role === 'dropper' && !o.dropped && !o.fade && o.z > 11.6) {
          o.dropped = true;
          spawned.push({ type: 'debris', x: o.x + 0.05, z: o.z - 0.7, dir: 0, role: 'debris', block: true, fall: 0.8, conf: rnd(0.76, 0.86) });
        }

        if (o.state !== 'stopped' && o.role !== 'wrong' && o.role !== 'crash') {
          let gap = Infinity, lead = null;
          for (const p of objs) {
            if (p === o || p.role === 'ped' || p.role === 'animal' || p.role === 'pothole' || p.role === 'wrong' || Math.min(Math.abs(p.x - o.x), Math.abs(lane(p) - lane(o)), Math.abs(p.x - lane(o))) > 0.4) continue;
            const g = (p.z - o.z) * o.dir;
            if (g > 0 && g < gap) { gap = g; lead = p; }
          }
          if (lead) {
            const lspd = lead.dir === o.dir ? lead.spd : 0;
            if (gap < 1.5) target = Math.min(target, lspd * 0.8);
            else if (gap < 4.5) target = Math.min(target, lspd + (gap - 1.5) * 0.9);
            // lane 1 blocked ahead (debris, tractor): move to lane 2 when there is room
            if (lead.block && !o.role && o.tx == null && gap < 7 && !laneBusy(AWAY[1], o.z - 2.4, o.z + 2.8)) o.tx = AWAY[1];
          }
          if (o.tx != null) {
            const step = 1.3 * dt * Math.min(1, 0.25 + o.spd / 2);
            o.x += Math.max(-step, Math.min(step, o.tx - o.x));
          }
          for (const c of crossers) {
            if (o.dir > 0 || Math.abs(c.x - o.x) > c.w / 2 + 0.6) continue;
            const g = o.z - c.z;
            if (g > 0.9 && g < 8) target = Math.min(target, Math.max(0, (g - 1.8) * 0.9));
          }
        }

        const acc = target < o.spd ? (o.role === 'crash' ? 9 : 5) : 2.2;
        o.spd += Math.max(-acc * dt, Math.min(acc * dt, target - o.spd));
        o.brake = o.spd - target > 0.1 || o.spd < 0.25;
        o.z += o.dir * o.spd * dt;

        if (o.z < Z_DETECT && o.z > Z_NEAR - 0.6) {
          if (!o.id) o.id = nextId++;
          o.seen += dt;
          if (o.role === 'wrong' && o.seen > 1.4 && !o.incident) {
            flag(o, 'WRONG_WAY', 'Wrong way', 'ev-wrong', 'Riding against traffic in lane 1');
          }
        }
        laneCamera(o);
        if (Math.random() < dt * 4) o.conf = Math.min(0.99, Math.max(0.62, o.conf + rnd(-0.02, 0.02)));
      }

      spawned.forEach(spawn);
      objs = objs.filter(o => o.alpha > 0 && (o.dir === 0 || (o.z > Z_NEAR - 1.6 && o.z < Z_FAR + 1)));
      chooseView();
    }

    // ── Lane cameras (ANPR) ──
    // Every vehicle that crosses a lane camera's zone gets one record: plate, class, lane, speed and all its violations.
    const RULE = { BELT: 'Seatbelt missing', HELMET: 'Helmet missing', TRIPLE: 'Triple riding', SPEED: 'Overspeed', SLOW: 'Slow moving', LANE: 'Wrong lane', BANNED: 'Banned vehicle' };
    const NAMES = { car: 'Car', truck: 'Truck', bus: 'Bus', auto_rickshaw: 'Auto rickshaw', motorcycle: 'Motorcycle', tractor: 'Tractor' };
    const READS = ['lane', 'banned', 'slow', 'dropper'];
    let view = null, lastRead = -9, LW = 300, LH = 200;

    function laneCamera(o) {
      if (mode === 'vids' || !o.dir || o.skip || o.fade || (o.role && !READS.includes(o.role))) return;
      const side = o.dir > 0 ? 'front' : 'rear', [a, b] = ZONE[side], k = (o.z - a) / (b - a);
      if (k < 0) return;
      let r = o.rec;
      if (!r) {
        if (k > 0.3) { o.skip = true; return; }
        const lane = CAMS.reduce((m, x, i) => Math.abs(x - o.x) < Math.abs(CAMS[m] - o.x) ? i : m, 0) + 1;
        r = o.rec = { o, side, lane, plate: plate(o.type), viol: [], k: 0, kmh: null, z0: o.z, t0: t, planned: o.viol || [], done: false };
      }
      if (r.done) return;
      r.k = Math.min(1, k);
      if (r.k > 0.6 && !r.checked) { // seen on enough frames: helmet, seatbelt, riders, lane and class are decided here
        r.checked = true;
        r.viol = r.planned.filter(v => v !== 'SLOW');
        if (r.viol.length) o.flash = 0.9;
      }
      if (k < 1) return;
      r.kmh = Math.round(Math.abs(o.z - r.z0) / Math.max(0.01, t - r.t0) * KMH); // speed between the two timing lines
      if (r.kmh < 15) r.kmh = null; // crawling in a queue
      if (r.kmh > LIMIT) r.viol.unshift('SPEED');
      if (r.planned.includes('SLOW')) r.viol.push('SLOW');
      r.done = true; r.doneAt = t; o.flash = 0.9;
      const where = `${r.plate}, lane ${r.lane}${r.kmh ? `, ${r.kmh} km/h` : ''}`;
      if (r.viol.length) log(r.viol.map((v, i) => i ? RULE[v].toLowerCase() : RULE[v]).join(', '), 'ev-viol', where);
      else if (o.asked || t - lastRead > 4.5) { lastRead = t; log('Plate read', 'ev-ok', where); }
    }

    // The lane-camera picture follows one vehicle at a time; one with a violation always comes first
    function chooseView() {
      const live = objs.map(o => o.rec).filter(r => r && !r.done && r.k < 0.4);
      const asked = live.find(r => r.o.asked), bad = asked || live.find(r => r.planned.length || r.o.spd * KMH > LIMIT + 5);
      const age = !view ? 99 : view.done ? t - view.doneAt : 0, stuck = view && !view.done && (gone(view.o) || t - view.t0 > 7);
      const kept = !view ? 0 : view.o.asked ? 6 : view.bad ? 4.5 : 1.6;
      let next = null;
      if (bad && bad !== view && (!view || asked || !view.bad || stuck || age > (view.o.asked ? 6 : 2.6))) next = bad;
      else if (!view || stuck || age > kept) next = live[0];
      if (next) { view = next; view.bad = next === bad; }
    }

    let shown = '';
    function laneText() {
      const r = view, o = r.o, key = `${r.plate}${r.done}${r.checked}`;
      if (key === shown) return;
      shown = key;
      const bad = r.viol.length > 0;
      laneEl.plate.textContent = r.done || r.k > 0.6 ? r.plate : 'Reading plate';
      laneEl.verdict.textContent = bad ? r.viol.map((v, i) => i ? RULE[v].toLowerCase() : RULE[v]).join(', ') : r.done ? 'No violation' : 'Checking';
      laneEl.verdict.className = bad ? 'bad' : r.done ? 'ok' : '';
      laneEl.meta.textContent = `Lane ${r.lane} camera, ${NAMES[o.type].toLowerCase()}${r.kmh ? `, ${r.kmh} km/h` : ''}`;
    }

    // ── What a lane camera sees. Vehicles are drawn close up; 1 unit = vehicle width, y = 0 is the road ──
    const path = (pts, r) => { // closed shape, corners rounded by r
      ctx.beginPath();
      if (!r) { pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); return; }
      const n = pts.length, m = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
      ctx.moveTo(m[0], m[1]);
      pts.forEach((p, i) => { const q = pts[(i + 1) % n]; ctx.arcTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, r); });
      ctx.closePath();
    };
    const shape = (pts, fill, r) => { path(pts, r); ctx.fillStyle = fill; ctx.fill(); };
    const bar = (x, y, w, h, r, fill) => { rrect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
    const fade = (y0, y1, ...cols) => { const g = ctx.createLinearGradient(0, y0, 0, y1); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; };
    const across = (x0, x1, ...cols) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c)); return g; };
    const oval = (x, y, rx, ry, fill) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
    const stroke = (pts, w, col) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); };
    // Paint under daylight: f above 1 mixes in white, below 1 takes light away
    const tone = (c, f) => { const n = parseInt(c.slice(1), 16), k = v => Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f); return `rgb(${k(n >> 16)},${k((n >> 8) & 255)},${k(n & 255)})`; };
    const paint = (c, y0, y1) => fade(y0, y1, tone(c, 1.3), tone(c, 1.04), c, tone(c, 0.62));
    const EDGE = ['rgba(0,0,0,.34)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(255,255,255,.05)', 'rgba(0,0,0,.2)'];
    const body = (pts, c, r) => { const ys = pts.map(p => p[1]), xs = pts.map(p => p[0]); shape(pts, paint(c, Math.min(...ys), Math.max(...ys)), r); ctx.fillStyle = across(Math.min(...xs), Math.max(...xs), ...EDGE); ctx.fill(); };
    const box4 = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

    const { UNIT, draw: drawVehicle } = window.vehicleArt; // js/vehicles.js, loaded first

    let still = null, BED = null;
    function roadBed(d) { // the empty lane, painted once per size
      const c = canvas(laneCv.width, laneCv.height), main = ctx;
      ctx = c.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.fillStyle = fade(0, LH, '#8b8d8b', '#6f7170'); ctx.fillRect(0, 0, LW, LH);
      for (const s of [-1, 1]) { // worn tracks
        const g = across(LW * (0.5 + s * 0.21) - LW * 0.09, LW * (0.5 + s * 0.21) + LW * 0.09, 'rgba(34,35,37,0)', 'rgba(34,35,37,.2)', 'rgba(34,35,37,0)');
        ctx.fillStyle = g; ctx.fillRect(LW * (0.5 + s * 0.21) - LW * 0.09, 0, LW * 0.18, LH);
      }
      for (let i = 0; i < 5200; i++) { const k = seeded(i + 0.3), y = seeded(i + 0.7) * LH; ctx.fillStyle = k < 0.55 ? `rgba(24,25,27,${0.1 + k * 0.3})` : `rgba(236,236,230,${(k - 0.5) * 0.42})`; const z = 0.5 + y / LH * 0.8; ctx.fillRect(seeded(i) * LW, y, z * 1.3, z); }
      stroke([[LW * 0.06, LH * 0.34], [LW * 0.3, LH * 0.31], [LW * 0.52, LH * 0.35], [LW * 0.9, LH * 0.32]], 0.8, 'rgba(30,31,33,.35)');
      for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { // lane paint, slightly worn
        const y0 = LH * i / 40, y1 = LH * (i + 1.05) / 40, x = y => LW * (0.5 + s * (0.355 + 0.13 * y / LH));
        stroke([[x(y0), y0], [x(y1), y1]], 3.4 + 3 * i / 40, `rgba(226,224,214,${0.72 + seeded(i * 5 + s) * 0.24})`);
      }
      ctx = main;
      return c;
    }

    function drawLaneView() {
      if (mode === 'vids' || !view || (view === still && t - view.doneAt > 0.4)) return; // a saved photo does not change
      const main = ctx, d = laneCv.width / LW, r = view, o = r.o;
      still = r.done && t - r.doneAt > 0.3 ? r : null;
      ctx = lctx;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      if (!BED) BED = roadBed(d);
      ctx.drawImage(BED, 0, 0, LW, LH);
      const k = r.k, u = LH * UNIT[o.type] * (0.76 + 0.24 * k), cx0 = LW * 0.5 + Math.sin(r.t0 * 9) * LW * 0.02, base = LH * (0.74 + 0.21 * k);
      ctx.save(); ctx.translate(cx0, base); ctx.scale(u, u);
      const b = drawVehicle(ctx, o.type, o, r.side === 'rear');
      ctx.restore();
      const px = ([x, y, w, h]) => [cx0 + x * u, base + y * u, w * u, h * u];

      const [ax, ay, aw, ah] = px(b.plate), white = o.type === 'car' || o.type === 'motorcycle' || o.type === 'tractor';
      bar(ax, ay, aw, ah, 1.5, white ? '#F8F9F6' : '#F5C933');
      ctx.lineWidth = 0.8; ctx.strokeStyle = '#22262a'; ctx.stroke();
      ctx.fillStyle = '#17191c'; ctx.textAlign = 'center';
      ctx.font = `750 ${(ah * 0.86).toFixed(1)}px Archivo, sans-serif`;
      ctx.fillText(r.plate, ax + aw / 2, ay + ah * 0.81, aw * 0.92);
      ctx.textAlign = 'left';

      // lens: a little softness, noise and darker corners
      ctx.filter = night ? 'blur(0.5px) grayscale(1) contrast(1.12)' : 'blur(0.45px)'; // infrared after dark
      ctx.drawImage(laneCv, 0, 0, LW, LH); ctx.filter = 'none';
      ctx.drawImage(GRAIN, (r.lane * 37) % 40 - 40, (r.k * 900) % 40 - 40, 640, 640);
      { const g = ctx.createRadialGradient(LW / 2, LH / 2, LH * 0.4, LW / 2, LH / 2, LW * 0.62); g.addColorStop(0, 'rgba(8,10,14,0)'); g.addColorStop(1, 'rgba(8,10,14,.34)'); ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH); }

      const mark = (q, col, text, full, under) => {
        const [x, y, w, h] = q, c = Math.min(w, h) * 0.24;
        ctx.strokeStyle = col; ctx.lineWidth = full ? 2 : 1.6; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2;
        if (full) ctx.strokeRect(x, y, w, h);
        else {
          ctx.beginPath();
          for (const [mx, my, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]]) { ctx.moveTo(mx, my + sy * c); ctx.lineTo(mx, my); ctx.lineTo(mx + sx * c, my); }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
        if (!text) return;
        const f = Math.max(0.82, Math.min(1.15, LW / 300)), hh = 17 * f;
        ctx.font = `600 ${11.5 * f}px Archivo, sans-serif`;
        const tw = ctx.measureText(text).width + 10 * f, tx = Math.max(2, Math.min(LW - tw - 2, x - 1)), ty = under ? y + h : Math.max(2, y - hh);
        ctx.fillStyle = col; ctx.fillRect(tx, ty, tw, hh); ctx.fillStyle = '#0c0e10'; ctx.fillText(text, tx + 5 * f, ty + 12.5 * f);
      };
      const has = v => r.viol.includes(v), only = r.viol.find(v => v === 'LANE' || v === 'BANNED' || v === 'SPEED' || v === 'SLOW');
      const name = only ? (only === 'SPEED' ? `${r.kmh} km/h, limit ${LIMIT}` : only === 'SLOW' ? `${r.kmh} km/h` : RULE[only]) : has('TRIPLE') ? `${o.riders} riders` : '';
      const vb = px(b.box); vb[1] = Math.max(4, vb[1]);
      if (b.belt && k > 0.25) { const bad = has('BELT'); mark(px(b.belt), bad ? C.wrong : r.checked ? C.box : C.cand, bad ? 'No seatbelt' : '', bad, true); }
      if (b.heads && k > 0.25) b.heads.forEach((q, i) => { const bad = has('HELMET'); mark(px(q), bad ? C.wrong : r.checked ? C.box : C.cand, bad && i === b.heads.length - 1 ? 'No helmet' : '', false, true); });
      if (k > 0.35) mark([ax - 4, ay - 4, aw + 8, ah + 8], r.done ? C.box : C.cand, '', true);
      mark(vb, r.viol.length ? C.wrong : C.box, name, !!name);
      if (r.done && t - r.doneAt < 0.22) { ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - (t - r.doneAt) / 0.22)})`; ctx.fillRect(0, 0, LW, LH); } // photo saved
      ctx = main;
      laneText();
    }

    function drawLaneCams() {
      CAMS.forEach((x, i) => {
        const c = projH(x, G_H - 0.55, GZ), w = Math.max(4, c[2] * 0.2), h = Math.max(3, c[2] * 0.15);
        const side = i < 2 ? 'front' : 'rear', [z0, z1] = i < 2 ? ZONE.front : ZONE.rear;
        const a = proj(x - 0.45, Math.min(z0, z1)), b = proj(x + 0.45, Math.min(z0, z1)), d = proj(x + 0.45, Math.max(z0, z1)), e = proj(x - 0.45, Math.max(z0, z1));
        ctx.fillStyle = `rgba(150,226,255,${0.05 + 0.02 * Math.sin(t * 2 + i)})`;
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(214,244,255,.8)'; ctx.lineWidth = 1.3; // the two timing lines
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
        const top = projH(x, G_H - 0.42, GZ);
        ctx.strokeStyle = '#74808B'; ctx.lineWidth = Math.max(1, c[2] * 0.035);
        ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
        ctx.fillStyle = '#EEF1F1'; ctx.strokeStyle = '#4E5759'; ctx.lineWidth = 0.9;
        rrect(c[0] - w / 2, c[1] - h * 0.2, w, h, 2); ctx.fill(); ctx.stroke();
        disc(c[0], c[1] + h * 0.32, h * 0.27, '#1B2226'); disc(c[0], c[1] + h * 0.32, h * 0.12, side === 'front' ? '#7FC4DD' : '#9FB4BC');
      });
    }

    // ── Fire beside the road: smoke first, flames after ──
    function stepFire(o, dt) {
      if (!o.id) o.id = nextId++;
      o.seen += dt;
      if (o.seen > 2.6 && !o.incident) flag(o, 'SMOKE', 'Smoke', 'ev-ped', 'Smoke beside the carriageway');
      if (o.seen > 7 && o.incident === 'SMOKE' && !o.smokeOnly) flag(o, 'FIRE', 'Fire', 'ev-wrong', 'Flames beside the carriageway');
      if (o.seen > (o.smokeOnly ? 12 : 17)) o.alpha -= dt * 0.7;
    }

    function drawFire(o, sx, sy, s) {
      const a = Math.max(0, o.alpha), smoke = Math.min(1, o.seen / 2.5) * a, flames = o.smokeOnly ? 0 : Math.max(0, Math.min(1, (o.seen - 4.6) / 2)) * a;
      ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.24); glow(0, 0, s * 0.8 * smoke, '30,24,17', 0.95 * smoke); glow(0, 0, s * 0.5 * smoke, '20,16,12', 0.9 * smoke); ctx.restore();
      const dark = flames > 0.4;
      for (let i = 0; i < 26; i++) { // smoke leans with the wind and thins out as it rises
        const k = (t * 0.17 + i / 26) % 1;
        glow(sx + Math.sin(i * 2.4 + t * 0.6) * s * (0.1 + k * 0.12) + k * k * s * 1.05, sy - s * (0.1 + k * 1.8), s * (0.12 + k * 0.46), dark && k < 0.7 ? '64,61,58' : '196,198,197', (dark ? 0.55 : 0.6) * smoke * (1 - k) * Math.min(1, k * 9));
      }
      if (flames) {
        ctx.globalCompositeOperation = 'lighter';
        glow(sx, sy - s * 0.18, s * 0.85, '255,96,20', 0.3 * flames);
        for (let i = 0; i < 64; i++) { // hot gas: white-yellow at the base, orange, then red wisps
          const v = 1.1 + seeded(i) * 0.9, k = (t * v + seeded(i + 0.4)) % 1, u = (seeded(i + 0.7) - 0.5) * 2, tall = 0.72 * (1 - u * u * 0.75);
          const x = sx + u * s * 0.42 * (1 - k * 0.72) + Math.sin(t * 7 + i * 1.7 + k * 4) * s * 0.035 + k * s * 0.09, y = sy - s * (0.02 + k * tall);
          ctx.save(); ctx.translate(x, y); ctx.scale(0.62, 1.25);
          glow(0, 0, s * (0.15 * (1 - k) + 0.035), k < 0.28 ? '255,206,110' : k < 0.62 ? '255,126,28' : '214,52,10', (k < 0.28 ? 0.42 : 0.5) * (1 - k * 0.75) * flames);
          ctx.restore();
        }
        for (let i = 0; i < 9; i++) { const k = (t * 0.7 + seeded(i + 3)) % 1; disc(sx + (seeded(i + 5) - 0.5) * s * 0.6 + Math.sin(t * 5 + i) * s * 0.08 + k * s * 0.3, sy - s * (0.2 + k * 1.2), Math.max(0.5, s * 0.008), `rgba(255,170,70,${0.9 * (1 - k) * flames})`); }
        ctx.globalCompositeOperation = 'source-over';
        LAMPS.push([sx, sy - s * 0.25, s * 1.5, '255,130,40', o]);
      }
      return o.incident === 'FIRE' ? { x: sx - s * 0.52, y: sy - s * 0.86, w: s * 1.08, h: s * 0.96 } : { x: sx - s * 0.45, y: sy - s * 1.5, w: s * 1.4, h: s * 1.6 };
    }

    // ── Fog ──
    function stepFog(dt) {
      fog.t += dt;
      fog.k += (fog.out ? -0.35 : 0.3) * dt;
      if (fog.k >= 1) fog.k = 1;
      if (fog.k > 0.75 && !fog.flagged) { fog.flagged = true; log('Low visibility', 'ev-ped', 'Fog over all lanes'); }
      if (fog.t > 9.5) fog.out = true;
      if (fog.k <= 0) fog = null;
    }

    function drawFog() {
      const y0 = hy - H * 0.1, g = ctx.createLinearGradient(0, y0, 0, H), k = fog.k;
      g.addColorStop(0, 'rgba(226,232,233,0)'); g.addColorStop(0.17, `rgba(226,232,233,${0.86 * k})`); g.addColorStop(0.45, `rgba(226,232,233,${0.52 * k})`); g.addColorStop(1, `rgba(226,232,233,${0.16 * k})`);
      ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
      for (let i = 0; i < 7; i++) glow(((t * (14 + i * 3) + i * W * 0.21) % (W * 1.3)) - W * 0.15, hy + H * (0.05 + (i % 3) * 0.11), W * 0.2, '236,240,240', 0.3 * k);
    }

    // ── Sky and clouds. Drawn last and behind everything, so the night tint does not touch them ──
    let night = false, NIGHT = null;
    const STREET = [], LAMPS = [];

    function paintNight() {
      ctx.fillStyle = fade(0, hy * 1.1, '#070E14', '#14252F', '#405862'); ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) { const u = seeded(i + 0.2); disc(seeded(i) * W, u * u * hy, 0.4 + seeded(i + 0.6) * 0.9, `rgba(232,240,244,${0.25 + seeded(i + 0.8) * 0.6})`); }
      const x = W * 0.86, y = hy * 0.3, r = Math.max(12, H * 0.028);
      glow(x, y, r * 5, '208,226,234', 0.3); disc(x, y, r, '#EEF1F4'); disc(x - r * 0.3, y - r * 0.2, r * 0.22, 'rgba(160,172,190,.5)'); disc(x + r * 0.28, y + r * 0.3, r * 0.3, 'rgba(160,172,190,.4)');
    }

    function drawSky() {
      ctx.globalCompositeOperation = 'destination-over';
      if (!night) birds();
      for (const [u, v, k, spd, i] of DRIFT) {
        const w = H * 0.62 * k, x = ((u * W + t * spd) % (W + w)) - w * 0.5;
        ctx.globalAlpha = night ? 0.14 : 0.85; ctx.drawImage(CLOUDS[i], x, v * H, w, w * 0.36); ctx.globalAlpha = 1;
      }
      ctx.drawImage(night ? NIGHT : SKY, 0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Night: darken what is already painted, then let the lamps light it again
    function nightFall(items) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(6,13,19,.69)'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const pool = (x, y, r, flat, rgb, a) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, flat); glow(0, 0, r, rgb, a); ctx.restore(); };
      for (const [x, y, s] of STREET) { glow(x, y, s * 0.5, '255,214,150', 0.75); pool(x, y + s * 2.8, s * 1.9, 0.24, '255,196,120', 0.3); }
      if (mode === 'vides') for (const x of CAMS) { const [sx, sy, s] = proj(x, 11.4); pool(sx, sy, s * 0.95, 0.4, '196,220,255', 0.2); }
      for (const { o } of items) if (o.spd && o.type !== 'tractor') { const [sx, sy, s] = proj(o.x, o.z + o.dir * 1.7); pool(sx, sy, s * 0.85, 0.4, '255,238,200', 0.22); }
      for (const [x, y, r, rgb, o] of LAMPS) {
        if (items.some(({ o: p, b }) => p.z < o.z - 0.4 && x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) continue;
        const q = o.dir < 0 ? Math.min(r * 0.62, 30 * U) : r; // headlights stay small enough to see the vehicle behind them
        glow(x, y, q, rgb, o.dir < 0 ? 0.42 : 0.6); glow(x, y, q * 0.34, '255,255,255', o.dir < 0 ? 0.8 : 0.22);
      }
      ctx.globalCompositeOperation = 'source-over';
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

    // ── Daytime scenery. It never changes, so it is painted once per size into two layers (sky, land) ──
    let SKY = null, LAND = null;
    const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

    function layer(paint) {
      const c = document.createElement('canvas'), main = ctx;
      c.width = cv.width; c.height = cv.height;
      ctx = c.getContext('2d');
      ctx.scale(cv.width / W, cv.height / H);
      paint();
      ctx = main;
      return c;
    }

    function disc(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, Math.max(0.3, r), 0, Math.PI * 2); ctx.fill(); }

    // Natural colours: hue/saturation/lightness with a little spread per leaf, so nothing looks flat
    const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%,${a})`;

    // ── Plants. Each one is grown once (branches, then thousands of leaves lit by the sun) into a picture, then placed by depth ──
    const PS = 400, PU = 340; // picture size, and pixels for one plant height
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    let front = null; // second leaf layer of the plant being grown
    function plant(seed, grow) {
      let n = seed * 1000;
      const rnd = () => seeded(++n), back = canvas(PS, PS), top = canvas(PS, PS), all = canvas(PS, PS), far = canvas(PS, PS), main = ctx;
      front = top.getContext('2d'); ctx = back.getContext('2d');
      for (const g of [ctx, front]) { g.translate(PS / 2, PS - 14); g.scale(PU, PU); }
      grow(rnd);
      ctx = main;
      const a = all.getContext('2d'), f = far.getContext('2d');
      a.drawImage(back, 0, 0); a.drawImage(top, 0, 0);
      f.drawImage(all, 0, 0); f.globalCompositeOperation = 'source-in'; f.fillStyle = '#B4C6CB'; f.fillRect(0, 0, PS, PS); // same shape in air colour, blended in with distance
      const small = c => { const m = canvas(PS / 2, PS / 2), g = m.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, PS / 2, PS / 2); return m; };
      return { c: all, far, big: [back, top], small: [small(back), small(top)] };
    }

    function limb(x0, y0, x1, y1, w0, w1, light) {
      const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      const g = ctx.createLinearGradient(x0 - w0, 0, x0 + w0, 0);
      g.addColorStop(0, hsl(28, 16, light * 0.55)); g.addColorStop(1, hsl(32, 20, light * 1.25));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0 + nx * w0 / 2, y0 + ny * w0 / 2); ctx.lineTo(x1 + nx * w1 / 2, y1 + ny * w1 / 2);
      ctx.lineTo(x1 - nx * w1 / 2, y1 - ny * w1 / 2); ctx.lineTo(x0 - nx * w0 / 2, y0 - ny * w0 / 2);
      ctx.closePath(); ctx.fill();
    }

    // Leaves of all twig clusters [x, y, radius], painted dark and deep first, sunlit last
    function foliage(rnd, clusters, count, size, hue, sat, droop, bloom) {
      const x0 = Math.min(...clusters.map(c => c[0] - c[2])), x1 = Math.max(...clusters.map(c => c[0] + c[2]));
      const y0 = Math.min(...clusters.map(c => c[1] - c[2])), y1 = Math.max(...clusters.map(c => c[1] + c[2]));
      const leaves = [];
      for (const [cx, cy, r] of clusters) for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * (0.75 + rnd() * 0.45), ux = Math.cos(a) * d, uy = Math.sin(a) * d;
        const x = cx + ux * r, y = cy + uy * r * 0.78;
        const sun = 0.34 * (ux * 0.45 - uy * 0.9) + 0.42 * ((x - x0) / (x1 - x0) * 0.35 + (y1 - y) / (y1 - y0) * 0.75);
        leaves.push([x, y, sun + (rnd() - 0.5) * 0.3, rnd()]);
      }
      leaves.sort((a, b) => a[2] - b[2]);
      for (const [x, y, sun, k] of leaves) {
        const v = Math.max(0, Math.min(1, 0.22 + sun * 1.25));
        const g = k * 7 % 1 < 0.45 ? front : ctx;
        g.fillStyle = bloom && k > bloom[1] && v > 0.3 ? hsl(bloom[0] + k * 8, bloom[2], 38 + v * 34) : hsl(hue + 14 - v * 26 + (k - 0.5) * 12, sat - v * 4 + k * 8, 10 + v * 40);
        g.beginPath(); g.ellipse(x, y, size * (0.7 + k * 0.7), size * (0.32 + k * 0.25), droop + (k - 0.5) * 2.6, 0, Math.PI * 2); g.fill();
      }
    }

    // Neem, mango or banyan like tree: branches fork at random, leaves sit on the twigs
    const broadleaf = (hue, sat, spread, trunk) => rnd => {
      const tips = [];
      const fork = (x, y, a, len, w, depth) => {
        const nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len;
        limb(x, y, nx, ny, w, w * 0.68, 26);
        if (depth < 3) tips.push([nx, ny, 0.075 + rnd() * 0.05]);
        if (!depth) return;
        const kids = depth > 2 ? 3 : 2 + (rnd() < 0.45 ? 1 : 0);
        for (let i = 0; i < kids; i++) fork(nx, ny, a + (i - (kids - 1) / 2) * spread * (0.75 + rnd() * 0.5) + (rnd() - 0.5) * 0.3, len * (0.62 + rnd() * 0.2), w * 0.6, depth - 1);
      };
      fork(0, 0, -Math.PI / 2 + (rnd() - 0.5) * 0.14, trunk, 0.05, 4);
      const top = Math.min(...tips.map(p => p[1]));
      foliage(rnd, tips.map(p => [p[0], top < -0.95 ? p[1] * 0.95 / -top : p[1], p[2]]), Math.round(5200 / tips.length), 0.0105, hue, sat, 0.3);
    };

    // Tall ashoka / eucalyptus like tree: a narrow column of hanging leaves
    const column = (hue, sat, wide) => rnd => {
      limb(0, 0, 0.015, -0.8, 0.034, 0.012, 34);
      const cl = [];
      for (let i = 0; i < 34; i++) { const u = i / 33, w = wide * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.8)); cl.push([(rnd() - 0.5) * 2 * w, -0.2 - u * 0.72, 0.045 + rnd() * 0.035]); }
      foliage(rnd, cl, 95, 0.012, hue, sat, 1.35);
    };

    function palm(rnd) {
      let px = 0, py = 0;
      for (let i = 1; i <= 26; i++) { const u = i / 26, x = 0.07 * u * u, y = -0.7 * u; limb(px, py, x, y, 0.034 - u * 0.012, 0.031 - u * 0.012, i % 2 ? 33 : 27); px = x; py = y; }
      const back = ctx;
      for (let i = 0; i < 17; i++) {
        const ctx = i % 3 ? back : front, a = -Math.PI / 2 + (i % 2 ? 1 : -1) * (0.12 + (i / 17) * 2.1) + (rnd() - 0.5) * 0.2, len = 0.3 + rnd() * 0.07, sag = 0.12 + rnd() * 0.12, v = 1 - i / 17;
        for (let k = 1; k < 34; k++) {
          const u = k / 34, x = px + Math.cos(a) * len * u, y = py + Math.sin(a) * len * u + sag * u * u, l = 0.075 * Math.sin(Math.PI * Math.min(1, u + 0.12)) + 0.012;
          ctx.strokeStyle = hsl(82 + rnd() * 14, 32, 15 + (1 - v) * 22 + rnd() * 14); ctx.lineWidth = 0.0055;
          ctx.beginPath(); for (const sd of [-1, 1]) { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + sd * 0.8) * l * 0.7, y + Math.sin(a + sd * 0.8) * l * 0.5 + l * 0.6); } ctx.stroke();
        }
      }
    }

    const shrub = (hue, sat, bloom) => rnd => {
      const cl = [];
      for (let i = 0; i < 20; i++) { const a = Math.PI * rnd(), d = 0.12 + rnd() * 0.25; cl.push([Math.cos(a) * d * 1.25, -0.1 - Math.sin(a) * d * 1.15, 0.08 + rnd() * 0.06]); }
      for (let i = 0; i < 7; i++) limb(0, 0, (rnd() - 0.5) * 0.6, -0.2 - rnd() * 0.3, 0.014, 0.006, 24);
      foliage(rnd, cl, 130, 0.017, hue, sat, 0.2, bloom);
    };

    const grass = (hue, sat) => rnd => {
      const back = ctx;
      for (let i = 0; i < 240; i++) {
        const ctx = i % 2 ? front : back, x = (rnd() - 0.5) * 0.55, h = (0.25 + rnd() * 0.6) * (1 - Math.abs(x)), lean = x * 0.7 + (rnd() - 0.5) * 0.25;
        ctx.strokeStyle = hsl(hue + rnd() * 22, sat + rnd() * 12, 18 + rnd() * 34); ctx.lineWidth = 0.006 + rnd() * 0.007;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + lean * 0.3, -h * 0.7, x + lean, -h); ctx.stroke();
      }
    };

    let TREES, PALMS, SHRUBS, GRASS, CLOUDS, GRAIN, SHADE, SHEEN;
    function soft(rgb, a) { const c = canvas(64, 64), main = ctx; ctx = c.getContext('2d'); glow(32, 32, 32, rgb, a); ctx = main; return c; }
    // Growing the plants is the slow part, so it is spread over many short steps and the page stays responsive
    function growPlants(then) {
      const T = [[broadleaf(92, 34, 0.62, 0.27)], [broadleaf(84, 30, 0.7, 0.24)], [broadleaf(100, 30, 0.56, 0.29)], [broadleaf(78, 34, 0.66, 0.25)], [broadleaf(95, 26, 0.75, 0.22)], [column(98, 32, 0.085)], [column(88, 24, 0.12)],
        [palm], [palm], [shrub(92, 34)], [shrub(80, 34)], [shrub(94, 30, [8, 0.62, 62])], [shrub(88, 32, [44, 0.86, 78])], [shrub(100, 28)], [grass(70, 30)], [grass(52, 34)], [grass(80, 32)]], P = [];
      const step = () => {
        P.push(plant(P.length + 1, T[P.length][0]));
        if (P.length < T.length) { setTimeout(step, 0); return; }
        TREES = P.slice(0, 7); PALMS = P.slice(7, 9); SHRUBS = P.slice(9, 14); GRASS = P.slice(14);
        paintTiles();
        setTimeout(then, 0);
      };
      step();
    }

    function paintTiles() {
      CLOUDS = [21, 22, 23].map(cloud);
      SHADE = soft('14,24,18', 0.26); SHEEN = soft('214,222,150', 0.16);
      GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 160;
      const g = GRAIN.getContext('2d'), px = g.createImageData(160, 160);
      for (let i = 0; i < px.data.length; i += 4) { px.data[i] = px.data[i + 1] = px.data[i + 2] = Math.random() < 0.5 ? 0 : 255; px.data[i + 3] = Math.random() * 9; }
      g.putImageData(px, 0, 0);
    }

    // Soft cumulus: many faint puffs, grey underneath, white on the sunlit top
    function cloud(seed) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = 420; c.height = 180;
      for (let i = 0; i < 190; i++) {
        const u = seeded(seed * 50 + i), v = seeded(seed * 90 + i), env = Math.sin(Math.PI * u) * (0.65 + 0.35 * Math.sin(u * 11 + seed));
        const x = 60 + u * 300, y = 132 - v * env * 88, r = 14 + seeded(seed * 70 + i) * 24 * (0.4 + env), k = Math.min(255, 206 + v * env * 75) | 0;
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, `rgba(${k},${Math.min(255, k + 4)},${Math.min(255, k + 9)},.3)`); q.addColorStop(1, `rgba(${k},${k},${Math.min(255, k + 9)},0)`);
        g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      return c;
    }

    // One plant standing at (x, z); size is its height in scene units; sway leans it with the wind
    function put(p, x, z, size, flip) {
      const [sx, sy, s] = proj(x, z), k = size * s / PU, air = Math.max(0, Math.min(0.6, (z - 16) / 75));
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(flip ? -k : k, k);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(p.c, -PS / 2, 14 - PS);
      if (air > 0.02) { ctx.globalAlpha = air; ctx.drawImage(p.far, -PS / 2, 14 - PS); }
      ctx.restore();
    }

    function groundShadow(x, y, rx, a = 0.4) {
      ctx.save(); ctx.translate(x - rx * 0.45, y); ctx.scale(1, 0.2);
      glow(0, 0, rx * 1.25, '18,28,14', a);
      ctx.restore();
    }

    function paintSky() {
      const g = ctx.createLinearGradient(0, 0, 0, hy);
      g.addColorStop(0, '#5C93C4'); g.addColorStop(0.55, '#9CC0DA'); g.addColorStop(1, '#DCE5E6');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy + 2);
      glow(W * 0.86, 0, H * 0.55, '255,248,226', 0.8);
    }

    // Distant ridge with a rough tree-covered edge
    function hills(base, amp, k, fill, rough) {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(0, hy + 2);
      for (let x = 0; x <= W; x += 1.5) {
        const u = x / W, v = Math.sin(u * 7 * k + k) * 0.5 + Math.sin(u * 15 * k + 2 * k) * 0.25 + Math.sin(u * 37 * k) * 0.07;
        ctx.lineTo(x, hy - (base + v * amp + seeded(x + k) * rough) * H);
      }
      ctx.lineTo(W, hy + 2); ctx.closePath(); ctx.fill();
    }

    function house(x, z, wall, roof) {
      const [sx, sy, s] = proj(x, z), w = 2.2 * s, h = 1.1 * s;
      groundShadow(sx, sy, w * 0.6);
      const g = ctx.createLinearGradient(sx - w / 2, 0, sx + w / 2, 0);
      g.addColorStop(0, shade(wall, -0.25)); g.addColorStop(1, wall);
      ctx.fillStyle = g; ctx.fillRect(sx - w / 2, sy - h, w, h);
      ctx.fillStyle = roof; ctx.fillRect(sx - w * 0.54, sy - h * 1.1, w * 1.08, h * 0.13);
      ctx.fillRect(sx + w * 0.1, sy - h * 1.42, w * 0.2, h * 0.34); // water tank
      ctx.fillStyle = '#4B4039'; ctx.fillRect(sx - w * 0.08, sy - h * 0.62, w * 0.16, h * 0.62);
      ctx.fillStyle = '#4F5F69'; ctx.fillRect(sx - w * 0.36, sy - h * 0.68, w * 0.16, h * 0.26); ctx.fillRect(sx + w * 0.2, sy - h * 0.68, w * 0.16, h * 0.26);
    }

    // Crash barrier: posts and a weathered steel beam
    function barrier(x, z0, z1) {
      const a = proj(x, z0), b = proj(x, z1), band = (h0, h1, fill) => {
        ctx.fillStyle = fill; ctx.beginPath();
        ctx.moveTo(a[0], a[1] - h0 * a[2]); ctx.lineTo(b[0], b[1] - h0 * b[2]); ctx.lineTo(b[0], b[1] - h1 * b[2]); ctx.lineTo(a[0], a[1] - h1 * a[2]);
        ctx.closePath(); ctx.fill();
      };
      roadPoly(x - 0.14, x + 0.03, z0, z1, 'rgba(30,32,24,.28)');
      ctx.strokeStyle = '#6F7678';
      for (let z = z1; z > z0; z -= 1.4) {
        const p = proj(x, z);
        ctx.lineWidth = Math.max(0.5, p[2] * 0.045);
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 0.3 * p[2]); ctx.stroke();
      }
      band(0.17, 0.35, '#B4BABB'); band(0.31, 0.35, '#D5D9D9'); band(0.235, 0.285, '#81898B'); band(0.17, 0.195, '#747C7E');
    }

    const oneOf = (list, n) => list[Math.floor(seeded(n + 0.5) * list.length)];

    // Every plant of the scene. Far ones are part of the still picture, the others (z < WIND_Z) move in the wind
    let noParkTag = null;
    const WIND_Z = 27, PLANTS = [];
    const FLEX = { tree: 0.03, palm: 0.05, shrub: 0.075, grass: 0.2 }; // how far the top bends, in plant heights
    function setPlants() {
      if (PLANTS.length) return;
      const add = (kind, n, p, x, z, size, flip) => PLANTS.push({ kind, n, p, x, z, size, flip, push: 0 });
      for (let i = 0; i < 120; i++) { // loose line of trees thinning towards the camera
        const z = 20.5 + seeded(i + 40) * 42, x = (i % 2 ? 1 : -1) * (4.7 + Math.pow(seeded(i + 60), 1.4) * (6 + z * 0.55)), pm = i % 11 === 0;
        add(pm ? 'palm' : 'tree', i, pm ? PALMS[i % 2] : oneOf(TREES, i + 11), x, z, 1.7 + seeded(i + 80) * 1.9, i % 3 === 0);
      }
      for (let i = 0; i < 10; i++) add(i === 4 ? 'palm' : 'tree', i, i === 4 ? PALMS[0] : TREES[(i * 3 + 1) % 7], (i % 2 ? 1 : -1) * (7.2 + i * 0.32 + seeded(i + 5) * 0.8), 19.5 - i * 0.85, 2.7 + seeded(i + 3) * 1.1, i % 3 === 0);
      for (let i = 0; i < 70; i++) add('shrub', i, oneOf(SHRUBS, i + 5), (i % 2 ? 1 : -1) * (3.9 + seeded(i + 360) * 6), 17 + seeded(i + 330) * 26, 0.45 + seeded(i + 390) * 0.6, i % 3 === 0);
      for (let i = 0; i < 26; i++) add('shrub', i, oneOf(SHRUBS, i + 3), (i % 2 ? 1 : -1) * (4.3 + seeded(i + 130) * 3.4), 17 - i * 0.4 + seeded(i + 31) * 0.5, 0.5 + seeded(i + 150) * 0.5, i % 3 === 0);
      for (let i = 0; i < 64; i++) add('grass', i, oneOf(GRASS, i + 3), (i % 2 ? 1 : -1) * (3.45 + seeded(i + 230) * 4), 15 - i * 0.15 + seeded(i + 61) * 0.6, 0.22 + seeded(i + 250) * 0.26, i % 3 === 0);
      for (let z = 60; z > 5.2; z -= 0.42) { // median
        const gr = seeded(z * 3) < 0.3;
        add(gr ? 'grass' : 'shrub', z * 5, gr ? GRASS[2] : oneOf(SHRUBS, z * 7), (seeded(z) - 0.5) * 0.1, z, 0.3 + seeded(z + 4) * 0.16, seeded(z + 8) < 0.5);
      }
      PLANTS.sort((a, b) => b.z - a.z);
    }

    // Wind strength at a place: a light breeze, with gusts that travel over the land from left to right
    function wind(x, z) {
      const g = Math.max(0, Math.sin(t * 0.75 - x * 0.3 - z * 0.12)), h = Math.max(0, Math.sin(t * 0.31 - x * 0.12 + 1));
      return 0.3 + 0.75 * g * g + 0.55 * h * h * h;
    }

    // One moving plant: the trunk base stands still, the crown bends, and the two leaf layers flutter against each other
    function sway(q) {
      const [sx, sy, s] = proj(q.x, q.z), k = q.size * s / PU, half = k * PS / 2;
      if (sx + half < 0 || sx - half > W) return;
      const blow = wind(q.x, q.z), flex = FLEX[q.kind] * PU, dir = q.flip ? -1 : 1, near = q.z < 12, wood = q.kind === 'tree' || q.kind === 'palm';
      const img = k * PS * (cv.width / W) > 210 ? q.p.big : q.p.small, r = img[0].width / PS, parts = wood ? 4 : near ? 3 : 2;
      const speed = wood ? 1.5 : 2.7;
      const lean = flex * (blow * (0.72 + 0.28 * Math.sin(t * speed + q.n * 1.7)) + q.push);
      const air = Math.max(0, Math.min(0.6, (q.z - 16) / 75));
      ctx.save();
      ctx.translate(sx, sy); ctx.scale(dir * k, k);
      for (let l = 0; l < 2; l++) {
        const flutter = flex * 0.3 * (0.35 + blow) * (l ? 1 : -0.4);
        const at = u => dir * (lean * Math.pow(u, 1.7) + flutter * u * Math.sin(t * speed * 2.3 + q.n * 2.1 + u * 5 + l * 2));
        for (let i = 0; i < parts; i++) {
          const u0 = i / parts, u1 = (i + 1) / parts, y0 = -u0 * PU, y1 = -u1 * PU, d0 = at(u0), m = (at(u1) - d0) / (y1 - y0);
          const top = i === parts - 1 ? 14 - PS : y1 - 0.7, bottom = i ? y0 : 14; // picture coordinates, y up is negative
          ctx.save(); ctx.transform(1, 0, m, 1, d0 - m * y0, 0);
          ctx.drawImage(img[l], 0, (top + PS - 14) * r, PS * r, (bottom - top) * r, -PS / 2, top, PS, bottom - top);
          if (l && air > 0.08) { ctx.globalAlpha = air; ctx.drawImage(q.p.far, 0, top + PS - 14, PS, bottom - top, -PS / 2, top, PS, bottom - top); ctx.globalAlpha = 1; }
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Passing vehicles push the plants next to the road aside, heavy ones more
    function draught(dt) {
      for (const q of PLANTS) {
        if (q.z > 20 || Math.abs(q.x) > 4.6) continue;
        let f = 0;
        for (const o of objs) {
          const dz = Math.abs(o.z - q.z), dx = q.x - o.x;
          if (!o.dir || dz > 1.5 || Math.abs(dx) > 2.4) continue;
          f += Math.sign(dx) * (o.type === 'bus' || o.type === 'truck' ? 1.7 : 0.9) * (o.spd / 5) * (1 - dz / 1.5) * (1 - Math.abs(dx) / 3);
        }
        q.push += (f - q.push) * Math.min(1, dt * (Math.abs(f) > Math.abs(q.push) ? 9 : 2.2));
      }
    }

    // Moving plants are painted into their own picture, at most 30 times a second
    let GREEN = null, greenAt = -1, greenStep = 0.03, slow = 0; // slow = average frame time
    function windPlants() {
      if (GREEN && Math.abs(t - greenAt) < greenStep) return;
      const dt = Math.min(0.1, Math.max(0, t - greenAt)), main = ctx;
      greenAt = t;
      if (!GREEN || GREEN.width !== cv.width || GREEN.height !== cv.height) GREEN = canvas(cv.width, cv.height);
      draught(dt);
      ctx = GREEN.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, GREEN.width, GREEN.height);
      ctx.scale(cv.width / W, cv.height / H);
      for (const q of PLANTS) if (q.z < WIND_Z) sway(q);
      ctx = main;
    }

    // Shadows of the clouds slide over the land; gusts show as light bands running through the grass
    function landLight() {
      for (let i = 0; i < 3; i++) {
        const z = 9 + i * 7, x = ((t * 0.55 + i * 13) % 40) - 20, [sx, sy, s] = proj(x, z);
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.24); ctx.drawImage(SHADE, -s * 6, -s * 6, s * 12, s * 12); ctx.restore();
      }
      ctx.save(); ctx.beginPath();
      for (const sd of [-1, 1]) { const a = proj(sd * 3.4, Z_NEAR - 1.6), b = proj(sd * 3.4, 40), e = sd < 0 ? 0 : W; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(e, b[1]); ctx.lineTo(e, H); }
      ctx.clip();
      for (let i = 0; i < 7; i++) {
        const z = 6.5 + i * 2.2, x = ((t * 2.4 + i * 9.7) % 34) - 17, [sx, sy, s] = proj(x, z);
        ctx.save(); ctx.translate(sx, sy); ctx.transform(1, 0, -0.9, 0.2, 0, 0); ctx.drawImage(SHEEN, -s * 1.7, -s * 1.7, s * 3.4, s * 3.4); ctx.restore();
      }
      ctx.restore();
    }

    // Loose leaves carried across by the wind
    function looseLeaves() {
      for (let i = 0; i < 16; i++) {
        const life = 6 + seeded(i) * 5, n = Math.floor((t + i * 3.1) / life), u = (t + i * 3.1) / life - n, k = seeded(i * 17 + n);
        const z = 7 + seeded(i + n * 3) * 9, x = (i % 2 ? 1 : -1) * (3.8 + k * 4) + u * (2.4 + k * 2), h = (1.9 + k) * (1 - u) + 0.14 * Math.sin(u * 22 + i), [sx, sy, s] = proj(x, z);
        const r = Math.max(0.9, s * 0.032), a = Math.min(1, u * 8, (1 - u) * 6);
        ctx.save(); ctx.translate(sx, sy - Math.max(0, h) * s); ctx.rotate(t * 3 + i); ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.sin(t * 4 + i * 2)));
        ctx.globalAlpha = a; ctx.fillStyle = hsl(46 + k * 44, 48, 34 + k * 16);
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }

    function paintLand() {
      hills(0.05, 0.05, 1, '#A9BCC6', 0.002);
      hills(0.026, 0.035, 1.7, '#8DA5A2', 0.005);
      hills(0.012, 0.012, 3.1, '#788F7C', 0.009);
      const zn = Z_NEAR - 1.6;
      const g = ctx.createLinearGradient(0, hy, 0, H);
      g.addColorStop(0, '#A3AE8B'); g.addColorStop(0.22, '#8A9A63'); g.addColorStop(1, '#5F7339');
      ctx.fillStyle = g; ctx.fillRect(0, hy, W, H - hy);

      // fields
      const CROP = ['#96A263', '#B5A872', '#7F9558', '#A08E62', '#8C9C62'];
      let n = 0;
      for (const [z0, z1] of [[44, 62], [31, 43], [22, 30]]) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x0 = side * (7.5 + i * 8), x1 = side * (15 + i * 8);
        roadPoly(x0, x1, z0, z1, CROP[n++ % 5]);
        for (let k = 1; k < 12; k++) line(x0 + (x1 - x0) * k / 12, z0, z1, 'rgba(60,66,30,.12)', 0.1);
      }
      // ground cover: thousands of small blades and dry patches, denser where a slow noise is high
      for (let i = 0; i < 9000; i++) {
        const u = seeded(i), z = 5 + u * u * 34, x = (i % 2 ? 1 : -1) * (3.3 + seeded(i + 0.31) * (5 + z * 0.75)), [sx, sy, s] = proj(x, z);
        if (sx < -5 || sx > W + 5) continue;
        const dry = Math.sin(x * 1.3 + z * 0.7) + Math.sin(x * 0.5 - z * 0.9 + 2) + (Math.abs(x) < 3.9 ? 1.1 : 0), k = seeded(i + 0.77);
        ctx.fillStyle = dry > 0.9 ? hsl(44 + k * 16, 26, 34 + k * 24, 0.5) : hsl(74 + k * 24, 30, 18 + k * 26, 0.5);
        ctx.fillRect(sx, sy, Math.max(0.6, s * (0.012 + k * 0.02)), -Math.max(0.6, s * (0.03 + k * 0.08)));
      }

      // road
      roadPoly(-3.3, 3.3, zn, Z_FAR, '#9C8E73');
      roadPoly(-2.75, 2.75, zn, Z_FAR, '#7A7A78');
      roadPoly(-2.2, 2.2, zn, Z_FAR, '#6C6D6D');
      [...AWAY, ...TOWARD].forEach(x => {
        for (const d of [-0.22, 0.22]) { roadPoly(x + d - 0.11, x + d + 0.11, zn, Z_FAR, 'rgba(30,30,32,.07)'); roadPoly(x + d - 0.06, x + d + 0.06, zn, Z_FAR, 'rgba(30,30,32,.08)'); }
        roadPoly(x - 0.05, x + 0.05, zn, Z_FAR, 'rgba(25,25,26,.08)'); // oil line
      });
      for (let i = 0; i < 9; i++) { // repaired patches and joints
        const x = [...AWAY, ...TOWARD][i % 4], z = 6 + seeded(i + 21) * 26;
        roadPoly(x - 0.4, x + 0.4, z, z + 0.5 + seeded(i + 44) * 1.6, 'rgba(38,39,42,.06)');
      }
      for (let i = 0; i < 6500; i++) { // stone chips, and sand on the shoulder
        const u = seeded(i + 0.13), z = 5 + u * u * 26, x = (seeded(i + 0.59) - 0.5) * 6.6, [sx, sy, s] = proj(x, z), k = seeded(i + 0.91);
        ctx.fillStyle = Math.abs(x) > 2.72 ? (k < 0.5 ? 'rgba(70,58,38,.3)' : 'rgba(215,200,165,.3)') : k < 0.5 ? 'rgba(20,20,22,.16)' : 'rgba(235,235,230,.13)';
        ctx.fillRect(sx, sy, Math.max(0.6, s * 0.018), Math.max(0.5, s * 0.008));
      }
      line(2.2, zn, Z_FAR, '#DAD9D3', 0.055);
      line(-2.2, zn, Z_FAR, '#DAD9D3', 0.055);
      for (let z = zn; z < Z_FAR; z += 3.5) { line(1.15, z, z + 1.5, 'rgba(228,227,221,.88)', 0.05); line(-1.15, z, z + 1.5, 'rgba(228,227,221,.88)', 0.05); }

      drawRoadMarks();

      // houses, then a loose line of trees thinning towards the camera, far to near
      const items = [];
      for (const q of PLANTS) {
        const wood = q.kind === 'tree' || q.kind === 'palm', [sx, sy, s] = proj(q.x, q.z);
        if (Math.abs(q.x) < 1 || q.kind === 'grass') continue; // median plants come after its kerb
        items.push([q.z, () => { groundShadow(sx, sy, q.size * s * (wood ? 0.38 : 0.48), q.z < WIND_Z ? 0.42 : 0.34); if (q.z >= WIND_Z) put(q.p, q.x, q.z, q.size, q.flip); }]);
      }
      items.push([42, () => house(-11, 42, '#D9CDB8', '#8E8377')], [36, () => house(12.5, 36, '#CDD0CC', '#7D7872')], [47, () => house(9, 47, '#D6C6A4', '#94694F')]);
      items.sort((a, b) => b[0] - a[0]).forEach(it => it[1]());

      // median: kerb, soil, lamp posts and planted shrubs
      roadPoly(-0.2, 0.2, zn, Z_FAR, '#B9B5AA');
      roadPoly(-0.15, 0.15, zn, Z_FAR, '#6B6A42');
      line(0.24, zn, Z_FAR, '#CFA544', 0.032);
      line(-0.24, zn, Z_FAR, '#CFA544', 0.032);
      for (const q of PLANTS) if (Math.abs(q.x) < 1 && q.z >= WIND_Z) put(q.p, q.x, q.z, q.size, q.flip);
      for (let z = 60; z > 5.2; z -= 0.42) {
        if (z > 18 && Math.floor(z / 12) !== Math.floor((z - 0.42) / 12)) {
          const [sx, sy, s] = proj(0, z), top = sy - 2.8 * s, arm = 0.9 * s;
          ctx.strokeStyle = '#838B90'; ctx.lineWidth = Math.max(0.6, s * 0.05);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, top); ctx.moveTo(sx - arm, top + s * 0.02); ctx.lineTo(sx, top + s * 0.1); ctx.lineTo(sx + arm, top + s * 0.02); ctx.stroke();
          ctx.fillStyle = '#D3D7D8';
          ctx.fillRect(sx - arm, top, s * 0.24, Math.max(0.8, s * 0.06)); ctx.fillRect(sx + arm - s * 0.24, top, s * 0.24, Math.max(0.8, s * 0.06));
          STREET.push([sx - arm * 0.86, top, s], [sx + arm * 0.86, top, s]);
        }
      }

      barrier(-3.02, zn, Z_FAR);
      barrier(3.02, 14.6, Z_FAR);
      barrier(3.02, zn, 9);

      // haze at the horizon
      const hz = ctx.createLinearGradient(0, hy - H * 0.06, 0, hy + H * 0.12);
      hz.addColorStop(0, 'rgba(220,229,230,0)'); hz.addColorStop(0.4, 'rgba(220,229,230,.42)'); hz.addColorStop(1, 'rgba(220,229,230,0)');
      ctx.fillStyle = hz; ctx.fillRect(0, hy - H * 0.06, W, H * 0.18);
    }

    const DRIFT = [[0.02, 0.0, 1.15, 2.2, 0], [0.36, 0.05, 0.7, 1.5, 1], [0.62, -0.02, 0.95, 1.8, 2], [0.86, 0.09, 0.55, 1.1, 0]];

    function birds() {
      ctx.strokeStyle = 'rgba(45,52,60,.6)'; ctx.lineWidth = 0.9 * U;
      for (let i = 0; i < 4; i++) {
        const x = ((W * 0.2 + t * 9 + i * 15 * U + (i % 2) * 5) % (W + 80)) - 40, y = H * (0.12 + (i % 3) * 0.014), b = 2.6 * U, fl = Math.sin(t * 7 + i * 1.4) * 1.4 * U;
        ctx.beginPath(); ctx.moveTo(x - b, y - fl); ctx.quadraticCurveTo(x - b * 0.4, y - 1, x, y + 0.6); ctx.quadraticCurveTo(x + b * 0.4, y - 1, x + b, y - fl); ctx.stroke();
      }
    }

    function drawLand() {
      ctx.drawImage(LAND, 0, 0, W, H);
      if (!night) landLight();
      windPlants();
      ctx.drawImage(GREEN, 0, 0, W, H);
      looseLeaves();
      if (noParkTag) noParkTag();
    }

    // Fine sensor noise over the picture, like a real camera
    function drawGrain() {
      const ox = Math.random() * 160, oy = Math.random() * 160;
      for (let y = -oy; y < H; y += 160) for (let x = -ox; x < W; x += 160) ctx.drawImage(GRAIN, x, y);
    }

    // Painted metal: lighter where the sky reflects, darker towards the road
    function bodyPaint(color, y, h) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, shade(color, 0.14)); g.addColorStop(0.45, color); g.addColorStop(1, shade(color, -0.34));
      return g;
    }

    // Small text on a dark plate, readable on the bright scene
    function tag(text, x, y, color) {
      const fs = Math.round(8 * U);
      ctx.font = `600 ${fs}px ${MONO}`;
      ctx.fillStyle = 'rgba(12,17,22,.74)'; rrect(x - 4, y - fs, ctx.measureText(text).width + 8, fs + 4, 2); ctx.fill();
      ctx.fillStyle = color; ctx.fillText(text, x, y);
    }

    // Number plate, for looks only: strokes instead of characters, so it can never be read as a real one
    function numberPlate(o, sx, y, w) {
      const pw = w * 0.3, ph = pw * 0.27;
      if (pw < 5) return;
      ctx.fillStyle = o.type === 'car' || o.type === 'motorcycle' ? '#F7F8F6' : '#F4C62F';
      ctx.fillRect(sx - pw / 2, y, pw, ph);
      ctx.strokeStyle = 'rgba(20,22,25,.7)'; ctx.lineWidth = 0.6; ctx.strokeRect(sx - pw / 2, y, pw, ph);
      if (pw < 9) return;
      ctx.fillStyle = '#23262A';
      for (let i = 0; i < 8; i++) if (i !== 2 && i !== 5) ctx.fillRect(sx - pw * 0.42 + i * pw * 0.108, y + ph * 0.26, pw * 0.066, ph * 0.5);
    }

    // No-parking zone on the right shoulder and the pothole in lane 4
    function drawRoadMarks() {
      const { z0, z1 } = NO_PARK, a = 2.24, b = 2.75;
      roadPoly(a, b, z0, z1, 'rgba(214,40,40,.3)');
      ctx.strokeStyle = 'rgba(255,236,232,.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      const seg = (x0, za, x1, zb) => { const p = proj(x0, za), q = proj(x1, zb); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
      seg(a, z0, b, z0); seg(b, z0, b, z1); seg(b, z1, a, z1); seg(a, z1, a, z0);
      for (let z = z0; z < z1 - 0.3; z += 0.76) seg(a, z, b, Math.min(z1, z + 0.76));
      ctx.stroke();
      const l = proj(b + 0.12, (z0 + z1) / 2);
      noParkTag = () => tag('NO PARKING', l[0] + 6, l[1] + 3, '#FF9C92'); // drawn after the plants

      const [px, py, s] = proj(POTHOLE.x, POTHOLE.z);
      ctx.fillStyle = '#8B8F93';
      ctx.beginPath(); ctx.ellipse(px, py, s * 0.27, s * 0.085, 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3B3A38';
      ctx.beginPath(); ctx.ellipse(px, py, s * 0.23, s * 0.065, 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#24211E';
      ctx.beginPath(); ctx.ellipse(px + s * 0.02, py - s * 0.008, s * 0.15, s * 0.038, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(150,160,172,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(px, py, s * 0.23, s * 0.065, 0.06, 0.2, Math.PI - 0.2); ctx.stroke();
    }

    // Overhead gantry: posts, truss, the overview camera and the roadside Edge AI cabinet
    function drawGantry() {
      const L = -3.05, R = 3.05;
      const [lx, ly, s] = proj(L, GZ), [rx, ry] = proj(R, GZ);
      const top = G_H * s, top2 = (G_H - 0.42) * s;
      ctx.strokeStyle = '#74808B'; ctx.lineWidth = Math.max(1.5, s * 0.09);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - top); ctx.moveTo(rx, ry); ctx.lineTo(rx, ry - top); ctx.stroke();
      ctx.lineWidth = Math.max(1, s * 0.045);
      ctx.beginPath(); ctx.moveTo(lx, ly - top); ctx.lineTo(rx, ry - top); ctx.moveTo(lx, ly - top2); ctx.lineTo(rx, ry - top2);
      const n = 16;
      for (let i = 0; i < n; i++) {
        const x0 = lx + (rx - lx) * i / n, x1 = lx + (rx - lx) * (i + 1) / n;
        ctx.moveTo(x0, ly - (i % 2 ? top : top2)); ctx.lineTo(x1, ly - (i % 2 ? top2 : top));
      }
      ctx.stroke();
      const [kx, ky, ks] = projH(-1.25, G_H, GZ);
      const kw = ks * 0.44, kh = ks * 0.56, cam = projH(OV.x, G_H + 0.12, GZ);
      ctx.setLineDash([3, 3]); ctx.lineDashOffset = -t * 18;
      ctx.strokeStyle = 'rgba(10,120,86,.9)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cam[0], cam[1]); ctx.lineTo(kx + kw / 2, cam[1]); ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      const steel = ctx.createLinearGradient(kx - kw / 2, 0, kx + kw / 2, 0);
      steel.addColorStop(0, '#A9B0B2'); steel.addColorStop(1, '#E6E9E8');
      ctx.fillStyle = steel; ctx.strokeStyle = '#4E5759'; ctx.lineWidth = 0.9;
      rrect(kx - kw / 2, ky - kh, kw, kh, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#C9CECE'; ctx.fillRect(kx - kw * 0.58, ky - kh * 1.06, kw * 1.16, kh * 0.1); // rain hood
      ctx.strokeStyle = 'rgba(60,68,70,.6)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(kx - kw * 0.28, ky - kh * (0.2 + i * 0.12)); ctx.lineTo(kx + kw * 0.28, ky - kh * (0.2 + i * 0.12)); } ctx.stroke();
      ctx.fillStyle = Math.floor(t * 2.4) % 2 ? '#12B886' : 'rgba(18,184,134,.35)';
      ctx.beginPath(); ctx.arc(kx, ky - kh * 0.78, Math.max(1.2, ks * 0.05), 0, Math.PI * 2); ctx.fill();
      drawLaneCams();
      drawOverview();
    }

    // VIDS: one steel pole behind the left barrier carries the overview camera, with its cabinet at eye height
    function drawPole() {
      const [px, py, s] = proj(OV.post, GZ), top = projH(OV.post, OV.h + 0.15, GZ), w0 = Math.max(3, s * 0.13), w1 = Math.max(2, s * 0.075);
      ctx.fillStyle = '#A7ABA9'; ctx.fillRect(px - w0 * 1.1, py - s * 0.1, w0 * 2.2, s * 0.13); // concrete base
      ctx.fillStyle = across(px - w0 / 2, px + w0 / 2, '#6C7780', '#C3CACD', '#87929A');
      ctx.beginPath(); ctx.moveTo(px - w0 / 2, py - s * 0.08); ctx.lineTo(px - w1 / 2, top[1]); ctx.lineTo(px + w1 / 2, top[1]); ctx.lineTo(px + w0 / 2, py - s * 0.08); ctx.closePath(); ctx.fill();
      const bw = s * 0.4, bh = s * 0.52, by = py - s * 1.35;
      ctx.fillStyle = across(px - bw / 2, px + bw / 2, '#A9B0B2', '#E6E9E8'); ctx.strokeStyle = '#4E5759'; ctx.lineWidth = 0.9;
      rrect(px - bw / 2, by, bw, bh, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#C9CECE'; ctx.fillRect(px - bw * 0.58, by - bh * 0.06, bw * 1.16, bh * 0.1); // rain hood
      ctx.fillStyle = Math.floor(t * 2.4) % 2 ? '#12B886' : 'rgba(18,184,134,.35)';
      disc(px, by + bh * 0.24, Math.max(1.2, s * 0.045), ctx.fillStyle);
      drawOverview();
    }

    // Overview camera: a wide view cone and its dashed footprint over every lane
    function drawOverview() {
      const z0 = Z_NEAR + 0.6, z1 = GZ - 1.2;
      const c = projH(OV.x, OV.h - 0.2, GZ);
      const fl = proj(-2.75, z0), fr = proj(2.75, z0), bl = proj(-2.75, z1), br = proj(2.75, z1);
      const pulse = 0.05 + 0.03 * (0.5 + 0.5 * Math.sin(t * 1.4));
      ctx.fillStyle = `rgba(255,194,71,${pulse})`;
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(fl[0], fl[1]); ctx.lineTo(fr[0], fr[1]); ctx.lineTo(br[0], br[1]); ctx.closePath(); ctx.fill();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,214,90,.65)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(fl[0], fl[1]); ctx.lineTo(fr[0], fr[1]); ctx.lineTo(br[0], br[1]); ctx.lineTo(bl[0], bl[1]); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(fl[0], fl[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(fr[0], fr[1]); ctx.stroke();
      ctx.setLineDash([]);

      const base = projH(OV.post, mode === 'vids' ? OV.h : G_H, GZ), mast = projH(OV.post, OV.h + 0.15, GZ), arm = projH(OV.x, OV.h + 0.15, GZ);
      ctx.strokeStyle = '#74808B'; ctx.lineWidth = Math.max(1.2, base[2] * 0.06);
      ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(mast[0], mast[1]); ctx.lineTo(arm[0], arm[1]); if (mode === 'vids') ctx.lineTo(c[0], c[1]); ctx.stroke();

      const s = c[2], w = Math.max(8, s * 0.42), h = Math.max(4, s * 0.2);
      ctx.fillStyle = '#2A2418'; ctx.strokeStyle = '#FFC247'; ctx.lineWidth = 1.2;
      rrect(c[0] - w / 2, c[1] - h * 0.6, w, h, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(c[0], c[1] + h * 0.4, h * 0.45, 0, Math.PI); ctx.fillStyle = '#121820'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = Math.floor(t * 1.2) % 2 ? '#FFC247' : 'rgba(255,194,71,.3)';
      ctx.beginPath(); ctx.arc(c[0] + w * 0.32, c[1] - h * 0.1, Math.max(1, h * 0.14), 0, Math.PI * 2); ctx.fill();
    }

    // Capture ray from the camera that made the record, and its name for as long as the ray is visible
    function drawFlashes(items) {
      for (const { o, b } of items) {
        const against = o.incident === 'WRONG_WAY', lane = against || (o.rec && !o.incident);
        if (!(o.flash > 0) || (!o.incident && !lane)) continue;
        const c = lane ? projH(CAMS[against ? 0 : o.rec.lane - 1], G_H - 0.6, GZ) : projH(OV.x, OV.h - 0.2, GZ);
        const a = Math.min(1, o.flash / 0.5), col = !lane ? '255,190,70' : against || o.rec.viol.length ? '255,91,122' : '120,225,255';
        ctx.strokeStyle = `rgba(${col},${0.9 * a})`; ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(b.x + b.w / 2, b.y + b.h * 0.35); ctx.stroke();
        ctx.setLineDash([]);
        glow(c[0], c[1], 13 * U, col, 0.8 * a);
        ctx.globalAlpha = a;
        tag(lane ? `Lane ${against ? 1 : o.rec.lane} camera` : 'Overview camera', c[0] + 9 * U, c[1] + (lane ? 14 : 2) * U, '#fff');
        ctx.globalAlpha = 1;
      }
    }

    function lights(o, x, y, w, h, ly) {
      const lw = Math.max(1.2, w * 0.13), lh = Math.max(1, h * 0.07);
      const lamp = o.dir > 0 ? '255,60,44' : '255,244,214', r = w * (o.dir > 0 ? 0.24 : 0.5);
      LAMPS.push([x + w * 0.05 + lw / 2, ly + lh / 2, r, lamp, o], [x + w * 0.95 - lw / 2, ly + lh / 2, r, lamp, o]);
      const hazard = o.role !== 'parker' && (o.state === 'stopped' || o.state === 'pull' || o.state === 'crashed');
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
        ctx.fillStyle = '#F4F7F8'; // headlamps are off by day
        ctx.fillRect(x + w * 0.06, ly, lw, lh); ctx.fillRect(x + w * 0.94 - lw, ly, lw, lh);
      }
    }

    function drawRider(o, sx, y, w, h) {
      const head = (hx, hyy, r) => {
        ctx.beginPath(); ctx.arc(hx, hyy, r, 0, Math.PI * 2); ctx.fillStyle = o.helmet ? '#16191E' : o.skin; ctx.fill();
        if (o.helmet) { ctx.fillStyle = 'rgba(160,190,220,.35)'; ctx.fillRect(hx - r * 0.66, hyy - r * 0.1, r * 1.32, Math.max(0.8, h * 0.04)); }
        else { ctx.fillStyle = '#1C1410'; ctx.beginPath(); ctx.arc(hx, hyy - r * 0.08, r, Math.PI, 0); ctx.fill(); }
      };
      for (let i = o.riders - 1; i > 0; i--) { // people sitting further from us show at the sides
        const d = (i % 2 ? 1 : -1) * w * 0.3;
        ctx.fillStyle = SHIRT[(i * 2 + o.id) % SHIRT.length]; rrect(sx + d - w * 0.3, y + h * 0.17, w * 0.6, h * 0.34, w * 0.2); ctx.fill();
        head(sx + d, y + h * 0.07, w * 0.26);
      }
      ctx.fillStyle = o.shirt;
      rrect(sx - w * 0.42, y + h * 0.2, w * 0.84, h * 0.36, w * 0.25); ctx.fill();
      head(sx, y + h * 0.11, w * 0.3);
    }

    function drawCow(o, sx, sy, w, h) {
      const face = o.phase === 'out' ? 1 : -1, y = sy - h, sw = Math.sin(o.walk || 0) * w * 0.07;
      ctx.save(); ctx.translate(sx, 0); ctx.scale(face, 1);
      ctx.fillStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.ellipse(0, sy, w * 0.45, Math.max(1.2, w * 0.05), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#A9967C'; ctx.lineWidth = Math.max(1, w * 0.07); ctx.lineCap = 'round';
      ctx.beginPath();
      [[-0.3, sw], [-0.21, -sw], [0.14, sw], [0.23, -sw]].forEach(([lx, d]) => { ctx.moveTo(lx * w, y + h * 0.6); ctx.lineTo(lx * w + d, sy - 1); });
      ctx.stroke();
      ctx.lineWidth = Math.max(0.8, w * 0.025);
      ctx.beginPath(); ctx.moveTo(-w * 0.36, y + h * 0.3); ctx.quadraticCurveTo(-w * 0.44, y + h * 0.45, -w * 0.4, y + h * 0.68); ctx.stroke();
      ctx.fillStyle = '#D8CBB5';
      rrect(-w * 0.37, y + h * 0.24, w * 0.66, h * 0.42, h * 0.16); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.14, y + h * 0.25, w * 0.1, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.2, y + h * 0.28); ctx.lineTo(w * 0.36, y + h * 0.1); ctx.lineTo(w * 0.42, y + h * 0.26); ctx.lineTo(w * 0.27, y + h * 0.56); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.41, y + h * 0.2, w * 0.09, h * 0.09, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7A6248';
      ctx.beginPath(); ctx.ellipse(-w * 0.12, y + h * 0.38, w * 0.12, h * 0.1, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w * 0.47, y + h * 0.25, w * 0.03, h * 0.04, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#4A3B2C'; ctx.lineWidth = Math.max(0.8, w * 0.03);
      ctx.beginPath(); ctx.moveTo(w * 0.36, y + h * 0.12); ctx.quadraticCurveTo(w * 0.33, y, w * 0.4, y - h * 0.02); ctx.stroke();
      ctx.restore();
    }

    function drawSkid(o) {
      ctx.strokeStyle = 'rgba(18,18,20,.5)'; ctx.lineCap = 'butt';
      for (const side of [-0.24, 0.24]) for (let i = 1; i < o.trail.length; i++) {
        const a = proj(o.trail[i - 1][0] + side, o.trail[i - 1][1]), b = proj(o.trail[i][0] + side, o.trail[i][1]);
        ctx.lineWidth = Math.max(1, a[2] * 0.07);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }

    // Bent barrier beam, broken parts on the road and steam from the bonnet
    function drawWreck(o, sx, sy, w, h) {
      ctx.globalAlpha = o.alpha;
      ctx.strokeStyle = '#C3CACF'; ctx.lineWidth = Math.max(2, w * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx - w * 0.5, sy - h * 0.14); ctx.quadraticCurveTo(sx - w * 0.92, sy - h * 0.5, sx - w * 0.42, sy - h * 0.72); ctx.stroke();
      [[0.62, 0.05, '#C9CED4'], [0.82, -0.1, '#2A2E33'], [0.7, 0.2, '#D8573C'], [1.05, 0.08, '#C9CED4'], [0.5, 0.26, '#2A2E33']].forEach(([dx, dy, c], i) => {
        ctx.fillStyle = c; ctx.fillRect(sx + dx * w, sy + dy * h * 0.6, w * (0.05 + (i % 3) * 0.02), Math.max(1.2, h * 0.05));
      });
      for (let i = 0; i < 7; i++) {
        const k = (t * 0.45 + i / 7) % 1, r = w * (0.1 + k * 0.32);
        glow(sx - w * 0.18 + Math.sin(i * 2.3 + t) * w * 0.1 + k * w * 0.3, sy - h * (0.95 + k * 1.3), r, '240,243,245', 0.8 * (1 - k) * o.alpha);
      }
      ctx.globalAlpha = 1;
    }

    function drawTractor(o, sx, sy, x, y, w, h) {
      ctx.strokeStyle = '#3A3F47'; ctx.lineWidth = Math.max(1, w * 0.04);
      ctx.beginPath(); ctx.moveTo(x + w * 0.27, y + h * 0.08); ctx.lineTo(x + w * 0.27, y + h * 0.5); ctx.moveTo(x + w * 0.73, y + h * 0.08); ctx.lineTo(x + w * 0.73, y + h * 0.5); ctx.stroke();
      ctx.fillStyle = o.color; rrect(x + w * 0.18, y, w * 0.64, h * 0.1, 2); ctx.fill();
      ctx.fillStyle = '#4A5B7A'; rrect(sx - w * 0.12, y + h * 0.24, w * 0.24, h * 0.28, w * 0.06); ctx.fill();
      ctx.fillStyle = '#B98C66'; ctx.beginPath(); ctx.arc(sx, y + h * 0.18, w * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(o.color, -0.1); rrect(x + w * 0.24, y + h * 0.48, w * 0.52, h * 0.34, w * 0.05); ctx.fill();
      ctx.fillStyle = '#0B0C0E';
      rrect(x, y + h * 0.36, w * 0.25, h * 0.64, w * 0.07); ctx.fill();
      rrect(x + w * 0.75, y + h * 0.36, w * 0.25, h * 0.64, w * 0.07); ctx.fill();
      ctx.strokeStyle = 'rgba(150,160,172,.28)'; ctx.lineWidth = Math.max(0.6, w * 0.015);
      ctx.beginPath();
      for (let i = 1; i < 6; i++) {
        const ty = y + h * (0.36 + 0.64 * i / 6);
        ctx.moveTo(x + w * 0.03, ty); ctx.lineTo(x + w * 0.22, ty - h * 0.03); ctx.moveTo(x + w * 0.78, ty - h * 0.03); ctx.lineTo(x + w * 0.97, ty);
      }
      ctx.stroke();
      ctx.fillStyle = '#A8231C';
      ctx.fillRect(x + w * 0.28, y + h * 0.54, w * 0.08, h * 0.05); ctx.fillRect(x + w * 0.64, y + h * 0.54, w * 0.08, h * 0.05);
    }

    function drawObj(o) {
      const [sx, sy, s] = proj(o.x, o.z);
      if (sy < hy - 1) return null;
      const w = o.w * s, h = o.h * s, x = sx - w / 2, y = sy - h;
      ctx.globalAlpha = o.alpha * Math.max(0.55, Math.min(1, 1 - (o.z - 34) / 40));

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

      if (o.type === 'cow') {
        drawCow(o, sx, sy, w, h);
        ctx.globalAlpha = 1;
        return { x, y, w, h };
      }
      if (o.type === 'fire') { const b = drawFire(o, sx, sy, s); ctx.globalAlpha = 1; return b; }
      if (o.type === 'pothole') { // painted with the road, only the box is drawn here
        ctx.globalAlpha = 1;
        return { x, y: sy - h / 2, w, h };
      }
      if (o.type === 'debris') {
        const dy = (o.fall || 0) * s, top = y - dy;
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.beginPath(); ctx.ellipse(sx, sy, w * 0.6, Math.max(1.2, w * 0.1), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#A9824F'; ctx.fillRect(x, top + h * 0.3, w * 0.62, h * 0.7);
        ctx.fillStyle = '#C9A26B';
        ctx.beginPath(); ctx.moveTo(x, top + h * 0.3); ctx.lineTo(x + w * 0.16, top + h * 0.08); ctx.lineTo(x + w * 0.74, top + h * 0.08); ctx.lineTo(x + w * 0.62, top + h * 0.3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7F5F37';
        ctx.beginPath(); ctx.moveTo(x + w * 0.62, top + h * 0.3); ctx.lineTo(x + w * 0.74, top + h * 0.08); ctx.lineTo(x + w * 0.74, top + h * 0.76); ctx.lineTo(x + w * 0.62, top + h); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8C6A40'; ctx.fillRect(x + w * 0.76, top + h * 0.68, w * 0.24, h * 0.32);
        ctx.globalAlpha = 1;
        return { x, y: top, w, h };
      }
      if (o.trail) drawSkid(o);

      if (o.tilt) { ctx.save(); ctx.translate(sx, sy); ctx.rotate(o.tilt); ctx.translate(-sx, -sy); }
      ctx.fillStyle = 'rgba(15,18,22,.42)';
      ctx.beginPath(); ctx.ellipse(sx - w * 0.14, sy, w * 0.66, Math.max(1.2, w * 0.09), 0, 0, Math.PI * 2); ctx.fill();

      if (o.type !== 'motorcycle' && o.type !== 'tractor') {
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
        const gl = ctx.createLinearGradient(x, y, x + w * 0.6, y + h * 0.42);
        gl.addColorStop(0, '#29394A'); gl.addColorStop(0.55, '#55738C'); gl.addColorStop(0.62, '#A9C4D6'); gl.addColorStop(0.7, '#3F596F'); gl.addColorStop(1, '#26343F');
        ctx.fillStyle = gl;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.19, y + h * 0.4); ctx.lineTo(x + w * 0.26, y + h * 0.07); ctx.lineTo(x + w * 0.74, y + h * 0.07); ctx.lineTo(x + w * 0.81, y + h * 0.4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = shade(o.color, -0.2); // mirrors
        ctx.fillRect(x - w * 0.05, y + h * 0.34, w * 0.09, h * 0.1); ctx.fillRect(x + w * 0.96, y + h * 0.34, w * 0.09, h * 0.1);
        ctx.fillStyle = bodyPaint(o.color, y, h); rrect(x, y + h * 0.4, w, h * 0.5, r); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + w * 0.05, y + h * 0.42, w * 0.9, h * 0.05);
        ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(x, y + h * 0.76, w, h * 0.14);
        if (o.dir < 0) { ctx.fillStyle = '#23272C'; rrect(x + w * 0.27, y + h * 0.53, w * 0.46, h * 0.12, h * 0.03); ctx.fill(); }
        lights(o, x, y, w, h, y + h * 0.5);
        numberPlate(o, sx, y + h * 0.69, w);
      } else if (o.type === 'truck') {
        if (o.dir > 0) {
          ctx.fillStyle = o.cargo; rrect(x, y, w, h * 0.84, Math.min(3, r)); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(sx - Math.max(0.5, w * 0.01), y + h * 0.06, Math.max(1, w * 0.02), h * 0.74);
          ctx.fillStyle = '#E8E1D0'; ctx.fillRect(x + w * 0.04, y + h * 0.76, w * 0.92, Math.max(1, h * 0.03));
          ctx.fillStyle = '#1B1E23'; ctx.fillRect(x + w * 0.02, y + h * 0.84, w * 0.96, h * 0.06);
          ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = Math.max(0.5, w * 0.01);
          ctx.beginPath(); for (let i = 1; i < 6; i++) if (i !== 3) { ctx.moveTo(x + w * i / 6, y + h * 0.05); ctx.lineTo(x + w * i / 6, y + h * 0.74); } ctx.stroke();
          lights(o, x, y, w, h, y + h * 0.8);
          numberPlate(o, sx, y + h * 0.83, w * 0.8);
        } else {
          ctx.fillStyle = o.cargo; rrect(x + w * 0.04, y, w * 0.92, h * 0.46, Math.min(3, r)); ctx.fill();
          ctx.fillStyle = bodyPaint(o.color, y, h); rrect(x, y + h * 0.4, w, h * 0.5, r); ctx.fill();
          ctx.fillStyle = '#121820'; rrect(x + w * 0.1, y + h * 0.45, w * 0.8, h * 0.2, r * 0.6); ctx.fill();
          ctx.fillStyle = '#2A2E33'; ctx.fillRect(x + w * 0.24, y + h * 0.7, w * 0.52, h * 0.09);
          lights(o, x, y, w, h, y + h * 0.74);
          numberPlate(o, sx, y + h * 0.82, w * 0.8);
        }
      } else if (o.type === 'bus') {
        ctx.fillStyle = bodyPaint(o.color, y, h); rrect(x, y, w, h * 0.9, r); ctx.fill();
        ctx.fillStyle = '#10161D';
        if (o.dir > 0) rrect(x + w * 0.14, y + h * 0.1, w * 0.72, h * 0.26, r * 0.5);
        else rrect(x + w * 0.06, y + h * 0.12, w * 0.88, h * 0.34, r * 0.5);
        ctx.fill();
        if (o.dir < 0) { ctx.fillStyle = '#FFB547'; ctx.fillRect(x + w * 0.2, y + h * 0.03, w * 0.6, Math.max(1, h * 0.05)); }
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, y + h * 0.72, w, h * 0.18);
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillRect(x, y + h * 0.54, w, h * 0.04);
        lights(o, x, y, w, h, y + h * 0.66);
        numberPlate(o, sx, y + h * 0.77, w * 0.8);
      } else if (o.type === 'auto_rickshaw') {
        ctx.fillStyle = '#E5C33A'; rrect(x + w * 0.06, y, w * 0.88, h * 0.52, w * 0.22); ctx.fill();
        ctx.fillStyle = '#12161B'; rrect(x + w * 0.2, y + h * 0.12, w * 0.6, h * 0.34, w * 0.1); ctx.fill();
        ctx.fillStyle = '#2D6B3A'; rrect(x, y + h * 0.46, w, h * 0.44, r); ctx.fill();
        lights(o, x, y, w, h, y + h * 0.58);
        numberPlate(o, sx, y + h * 0.74, w);
      } else if (o.type === 'tractor') {
        drawTractor(o, sx, sy, x, y, w, h);
      } else if (o.type === 'motorcycle') {
        ctx.fillStyle = '#0A0B0D'; ctx.fillRect(sx - w * 0.14, y + h * 0.6, w * 0.28, h * 0.4);
        ctx.fillStyle = bodyPaint(o.color, y, h); rrect(sx - w * 0.36, y + h * 0.5, w * 0.72, h * 0.2, w * 0.1); ctx.fill();
        drawRider(o, sx, y, w, h);
        numberPlate(o, sx, y + h * 0.71, w * 1.7);
        const lw = Math.max(1.2, w * 0.28), lh = Math.max(1, h * 0.05), ly = y + h * 0.62;
        LAMPS.push([sx, ly + lh / 2, w * (o.dir > 0 ? 0.6 : 1.5), o.dir > 0 ? '255,60,44' : '255,244,214', o]);
        if (o.dir > 0) { ctx.fillStyle = o.brake ? '#FF3B30' : '#A8231C'; ctx.fillRect(sx - lw / 2, ly, lw, lh); }
        else { ctx.fillStyle = '#FFF4D6'; ctx.fillRect(sx - lw / 2, ly, lw, lh); }
      }
      if (o.tilt) ctx.restore();
      if (o.state === 'crashed') drawWreck(o, sx, sy, w, h);
      ctx.globalAlpha = 1;
      return { x, y, w, h };
    }

    function style(o) {
      const id = `#${o.id}`, r = o.rec;
      switch (o.incident) {
        case 'STOPPED': return [C.stop, `Stopped ${o.dwell.toFixed(1)} s`, true];
        case 'PEDESTRIAN': return [C.cand, 'Pedestrian', true];
        case 'WRONG_WAY': return [C.wrong, 'Wrong way', true];
        case 'ACCIDENT': return [C.wrong, 'Accident', true];
        case 'DEBRIS': return [C.cand, 'Debris', true];
        case 'ANIMAL': return [C.cand, 'Animal', true];
        case 'PARKING': return [C.stop, `Illegal parking ${o.dwell.toFixed(0)} s`, true];
        case 'POTHOLE': return [C.cand, 'Pothole', true];
        case 'SMOKE': return [C.cand, 'Smoke', true];
        case 'FIRE': return [C.wrong, 'Fire', true];
      }
      if (r && r.viol.length) return [C.wrong, r.viol.map((v, i) => v === 'SPEED' ? `${RULE.SPEED} ${r.kmh} km/h` : i ? RULE[v].toLowerCase() : RULE[v]).join(', '), true];
      if (r && r.done) return [C.box, r.plate + (r.kmh ? `  ${r.kmh} km/h` : ''), false];
      if (o.state === 'pull' || o.state === 'stopped' || o.state === 'crashed') return [C.cand, `Checking ${o.dwell.toFixed(1)} s`, false];
      if (o.dir === 0) return [C.cand, `${LABEL[o.type]} ${o.conf.toFixed(2)} ${id}`, false];
      return [C.box, `${LABEL[o.type]} ${o.conf.toFixed(2)} ${id}`, false];
    }

    const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

    function drawOverlays(items) {
      const small = W < 420;
      const placed = [{ x: 0, y: 0, w: W, h: 30 }, { x: 0, y: H - 30, w: W, h: 30 }];
      const labels = [];
      if (fog && fog.flagged && !fog.out) labels.push({ color: C.cand, text: 'Low visibility', full: true, x: proj(0, 24)[0] - 40, y: hy + 6, h: 0 });
      if (queue && queue.id && queue.phase === 'hold') {
        const p = [proj(0.16, queue.z0), proj(2.2, queue.z0), proj(2.2, queue.z1), proj(0.16, queue.z1)];
        ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
        ctx.fillStyle = 'rgba(255,90,31,.22)'; ctx.fill();
        ctx.strokeStyle = C.stop; ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
        labels.push({ color: C.stop, text: `Queue, ${queue.n} vehicles`, full: true, x: p[3][0], y: p[3][1] - 24 * U, h: 0 });
      }
      items.sort((a, b) => (a.o.incident ? 0 : 1000) + a.o.z - ((b.o.incident ? 0 : 1000) + b.o.z));
      for (const { o, b } of items) {
        if (!o.id || o.z >= Z_DETECT || o.alpha < 0.3) continue;
        if (b.w < 8 && !o.incident) continue;
        if (!o.dir && o.type !== 'fire' && items.some(i => i.o.z < o.z && i.o.dir && b.x + b.w / 2 > i.b.x && b.x + b.w / 2 < i.b.x + i.b.w && b.y + b.h / 2 > i.b.y && b.y + b.h / 2 < i.b.y + i.b.h)) continue; // hidden behind a vehicle
        const [color, text, full] = style(o);
        const pad = Math.max(1.5, b.w * 0.05);
        const x = b.x - pad, y = b.y - pad, w = b.w + pad * 2, h = b.h + pad * 2;
        ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 2.5;
        ctx.strokeStyle = color; ctx.lineWidth = full ? 2 : 1.5;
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
        ctx.shadowBlur = 0;
        if (!full && (b.w < (small ? 24 : 32) || (queue && queue.id && !o.role && o.dir < 0 && o.z > queue.z0 && o.z < queue.z1))) continue;
        labels.push({ color, text, full, x, y, h });
      }
      for (const { color, text, full, x, y, h } of labels) {
        const fs = full ? (small ? 11 : 13) : (small ? 9.5 : 11.5);
        ctx.font = `600 ${fs}px ${MONO}`;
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
      if (!SKY) return; // the panel is hidden on small screens
      ctx.clearRect(0, 0, W, H);
      LAMPS.length = 0;
      drawLand();
      // Paint far traffic, then the gantry, then near traffic, so vehicles pass under it
      const items = [], sorted = objs.slice().sort((a, b) => b.z - a.z);
      sorted.filter(o => o.z > GZ && o.role !== 'ped').forEach(o => { const b = drawObj(o); if (b) items.push({ o, b }); });
      if (mode === 'vids') drawPole(); else drawGantry();
      sorted.filter(o => o.z <= GZ || o.role === 'ped').forEach(o => { const b = drawObj(o); if (b) items.push({ o, b }); });
      if (fog) drawFog();
      if (night) nightFall(items);
      drawSky();
      drawGrain();
      drawOverlays(items);
      if (queue && queue.flash > 0) {
        const c = proj(1.18, queue.z0 + 2);
        items.push({ o: { flash: queue.flash, incident: 'CONGESTION' }, b: { x: c[0], y: c[1], w: 0, h: 0 } });
      }
      drawFlashes(items);
      tracksEl.textContent = objs.filter(o => o.id && o.dir !== 0 && o.z < Z_DETECT && o.alpha > 0.3).length;
      drawLaneView();
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      update(dt);
      render();
      slow += ((dt || 0.016) - slow) * 0.03;
      greenStep = slow > 0.03 ? 0.09 : slow > 0.022 ? 0.06 : 0.03; // slow computer: renew the plant picture less often
      if (running) raf = requestAnimationFrame(frame);
    }

    function start() {
      if (running || held) return;
      running = true; last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // Scenery, then half a minute of traffic so the road is not empty: in short steps, so scrolling stays smooth
    function prepare(then) {
      resize();
      const steps = paintLayers.slice();
      for (let n = 900; n > 0; n -= 30) steps.push(() => { for (let i = 0; i < 30; i++) { ahead = (n - i) / 30; update(1 / 30); } });
      steps.push(() => { ahead = 0; });
      const next = () => { steps.shift()(); setTimeout(steps.length ? next : then, 0); };
      next();
    }

    growPlants(() => prepare(() => {
    render();
    if (document.fonts) document.fonts.load('750 80px Archivo').then(render, render);
    window.highway = {
      play,
      mode: setMode,
      onAsk(fn) { onAsk = fn; },
      pause(on) { held = on; if (on) stop(); else if (visible) start(); },
      get paused() { return held; },
      night(on) { if (on === night) return; night = on; still = null; render(); }
    };
    if (window.highwayReady) window.highwayReady();

    new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(cv);
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : visible && start(); });
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); paintLayers.forEach(f => f()); render(); }, 120); });
    }));
  }
  initFeed();
})();
