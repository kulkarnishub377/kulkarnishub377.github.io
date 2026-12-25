// Vehicles as a lane camera sees them, drawn on a canvas. Shared by js/highway.js and the toll demo in js/home.js.
// 1 unit = vehicle width, x = 0 is the middle, y = 0 is the road. draw() returns the boxes a detector would find.
window.vehicleArt = (function () {
  'use strict';
  let ctx;
  const SKIN = ['#A9744F', '#8E5D3D', '#BC8860', '#7A4E33'], SHIRT = ['#3B5B8C', '#8C3B3B', '#D9D2C0', '#4A6B45', '#2A2A2E'];
  const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function glow(x, y, r, rgb, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  function rrect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else ctx.rect(x, y, w, h); }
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

  // A head: helmet with visor, or hair and a blurred face, like the blurred evidence frames
  function head(x, y, r, skin, helmet, rear) {
    if (helmet) {
      const g = ctx.createRadialGradient(x + r * 0.35, y - r * 0.5, r * 0.1, x, y, r * 1.15); g.addColorStop(0, '#6d7781'); g.addColorStop(0.45, '#2c333a'); g.addColorStop(1, '#101316');
      oval(x, y, r, r * 1.1, g);
      if (!rear) {
        path([[x - r * 0.8, y - r * 0.34], [x + r * 0.8, y - r * 0.34], [x + r * 0.7, y + r * 0.4], [x - r * 0.7, y + r * 0.4]], r * 0.2); ctx.fillStyle = fade(y - r * 0.34, y + r * 0.4, '#2a3b47', '#0a0d10'); ctx.fill();
        stroke([[x - r * 0.45, y - r * 0.16], [x - r * 0.05, y - r * 0.2]], r * 0.1, 'rgba(210,230,245,.55)');
        stroke([[x - r * 0.3, y + r * 0.72], [x + r * 0.3, y + r * 0.72]], r * 0.1, 'rgba(0,0,0,.6)');
      } else stroke([[x - r * 0.6, y + r * 0.45], [x, y + r * 0.56], [x + r * 0.6, y + r * 0.45]], r * 0.09, 'rgba(255,255,255,.18)');
      return;
    }
    bar(x - r * 0.34, y + r * 0.55, r * 0.68, r * 0.85, r * 0.2, tone(skin, 0.72));
    if (rear) { oval(x - r * 0.86, y + r * 0.12, r * 0.14, r * 0.24, tone(skin, 0.9)); oval(x + r * 0.86, y + r * 0.12, r * 0.14, r * 0.24, tone(skin, 0.9)); const g = ctx.createRadialGradient(x + r * 0.3, y - r * 0.5, r * 0.1, x, y, r); g.addColorStop(0, '#4a4039'); g.addColorStop(1, '#120d0a'); oval(x, y - r * 0.02, r * 0.85, r * 1.02, g); return; }
    oval(x - r * 0.84, y + r * 0.1, r * 0.13, r * 0.22, tone(skin, 0.8)); oval(x + r * 0.84, y + r * 0.1, r * 0.13, r * 0.22, tone(skin, 0.95));
    oval(x, y + r * 0.02, r * 0.82, r * 1.02, skin);
    ctx.save(); ctx.beginPath(); ctx.ellipse(x, y + r * 0.02, r * 0.82, r * 1.02, 0, 0, Math.PI * 2); ctx.clip();
    const m = r * 0.34, T = [[1.02, 0.96, 0.98, 1.06], [0.74, 0.8, 0.78, 0.82], [0.92, 1.02, 1.08, 1], [0.86, 0.72, 0.76, 0.96], [0.94, 0.9, 0.92, 1]]; // privacy blur
    T.forEach((row, j) => row.forEach((f, i) => { ctx.fillStyle = tone(skin, f > 1 ? 1 + (f - 1) * 1.6 : f); ctx.fillRect(x - m * 2 + i * m, y - m * 1.5 + j * m, m * 1.03, m * 1.03); }));
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(x - r * 0.88, y + r * 0.02); ctx.quadraticCurveTo(x - r * 1.02, y - r * 1.22, x + r * 0.05, y - r * 1.16); ctx.quadraticCurveTo(x + r * 1.02, y - r * 1.12, x + r * 0.88, y + r * 0.02); ctx.quadraticCurveTo(x + r * 0.7, y - r * 0.55, x + r * 0.2, y - r * 0.5); ctx.quadraticCurveTo(x - r * 0.55, y - r * 0.55, x - r * 0.88, y + r * 0.02); ctx.fillStyle = '#17110d'; ctx.fill();
  }

  // Someone behind the windscreen. The driver sits on the right-hand side, which is the left of this picture
  function occupant(x, y, r, skin, shirt, belt) {
    shape([[x - r * 2.1, y + r * 6], [x - r * 1.95, y + r * 2.2], [x - r * 0.8, y + r * 1.3], [x + r * 0.8, y + r * 1.3], [x + r * 1.95, y + r * 2.2], [x + r * 2.1, y + r * 6]], across(x - r * 2.1, x + r * 2.1, tone(shirt, 0.62), tone(shirt, 1.02), tone(shirt, 0.86)), r * 0.7);
    shape([[x - r * 0.45, y + r * 1.32], [x + r * 0.45, y + r * 1.32], [x, y + r * 2.1]], tone(skin, 0.8));
    if (belt) { const s = x < 0 ? 1 : -1; stroke([[x - s * r * 1.45, y + r * 1.65], [x + s * r * 1.6, y + r * 4.9]], r * 0.46, '#121518'); stroke([[x - s * r * 1.35, y + r * 1.6], [x + s * r * 1.7, y + r * 4.85]], r * 0.08, 'rgba(255,255,255,.22)'); }
    head(x, y, r, skin, false);
  }

  function windscreen(o, pts, y, r, dx) {
    const top = pts[1][1], low = pts[0][1], mate = SKIN[(SKIN.indexOf(o.skin) + 2) % SKIN.length];
    shape(pts, fade(top, low, '#121b21', '#26343d'), 0.03);
    ctx.save(); path(pts, 0.03); ctx.clip();
    for (const sd of o.solo ? [-1] : [-1, 1]) { bar(sd * dx - r * 1.7, y - r * 0.9, r * 3.4, r * 8, r * 0.8, '#1f262b'); bar(sd * dx - r * 0.9, y - r * 1.9, r * 1.8, r * 1.6, r * 0.5, '#232b30'); }
    if (o.mate) occupant(dx, y, r, mate, '#7E92A6', true);
    occupant(-dx, y, r, o.skin, '#DAD8CF', o.belt);
    bar(pts[0][0], low - r * 0.7, pts[pts.length - 1][0] - pts[0][0], r, 0, '#0f1316'); // dashboard
    ctx.beginPath(); ctx.arc(-dx, low + r * 0.6, r * 1.9, Math.PI, 0); ctx.lineWidth = r * 0.36; ctx.strokeStyle = '#07090a'; ctx.stroke();
    ctx.fillStyle = fade(top, low, 'rgba(176,208,228,.42)', 'rgba(176,208,228,.1)', 'rgba(176,208,228,0)'); ctx.fillRect(-0.6, top, 1.2, low - top); // sky on the glass
    shape([[0.05, top], [0.17, top], [-0.01, low], [-0.17, low]], 'rgba(255,255,255,.08)');
    ctx.restore();
    path(pts, 0.03); ctx.lineWidth = 0.011; ctx.strokeStyle = '#0d1012'; ctx.stroke();
    return [-dx - r * 2.4, y - r * 1.6, r * 4.8, Math.min(r * 6.8, low - y + r * 1.4)];
  }

  function headlamp(x, y, w, h, s) { // s = -1 left, 1 right: the outer end sweeps up
    const o = s < 0 ? [[x, y - h * 0.25], [x + w, y + h * 0.12], [x + w * 0.96, y + h * 0.9], [x + w * 0.06, y + h]] : [[x, y + h * 0.12], [x + w, y - h * 0.25], [x + w * 0.94, y + h], [x + w * 0.04, y + h * 0.9]];
    shape(o, fade(y - h * 0.25, y + h, '#dfe8ec', '#8c9aa3', '#c8d2d8'), h * 0.25);
    ctx.lineWidth = 0.006; ctx.strokeStyle = 'rgba(15,18,20,.75)'; ctx.stroke();
    const cx = x + w * (s < 0 ? 0.6 : 0.4), cy = y + h * 0.5;
    oval(cx, cy, h * 0.36, h * 0.36, '#2f3a42'); oval(cx, cy, h * 0.25, h * 0.25, '#9fb0ba'); oval(cx + h * 0.06, cy - h * 0.07, h * 0.12, h * 0.12, '#fff');
    bar(s < 0 ? x + w * 0.05 : x + w * 0.79, y + h * 0.2, w * 0.16, h * 0.45, h * 0.1, '#e59a33');
  }
  const taillamp = (x, y, w, h) => { bar(x, y, w, h, h * 0.2, fade(y, y + h, '#e2473a', '#a51a12', '#6d0e09')); bar(x + w * 0.1, y + h * 0.14, w * 0.8, h * 0.13, h * 0.05, 'rgba(255,255,255,.32)'); ctx.lineWidth = 0.005; ctx.strokeStyle = 'rgba(20,10,10,.6)'; rrect(x, y, w, h, h * 0.2); ctx.stroke(); };
  // Soft shadow, longer on the side away from the sun
  const shadow = (w = 0.6) => { ctx.save(); ctx.translate(-0.05, -0.02); ctx.scale(1, 0.17); glow(0, 0, w * 1.32, '8,10,14', 0.85); glow(0, 0, w * 1.1, '8,10,14', 0.8); ctx.restore(); };
  const tyre = (x, w, h) => { bar(x, -h, w, h, w * 0.2, across(x, x + w, '#050607', '#2a2d30', '#0a0b0c')); for (let i = 1; i < 4; i++) stroke([[x + w * i / 4, -h * 0.55], [x + w * i / 4, -0.012]], 0.005, 'rgba(0,0,0,.55)'); };
  const tyres = (w, h) => { tyre(-0.47, w, h); tyre(0.47 - w, w, h); };
  const wiper = (x0, y0, x1, y1) => stroke([[x0, y0], [x1, y1]], 0.008, '#0b0d0f');
  const slats = (x, y, w, h, n) => { bar(x, y, w, h, h * 0.18, '#0d0f11'); for (let i = 1; i < n; i++) stroke([[x + h * 0.15, y + h * i / n], [x + w - h * 0.15, y + h * i / n]], h * 0.05, 'rgba(170,182,190,.75)'); ctx.lineWidth = h * 0.06; ctx.strokeStyle = 'rgba(214,222,227,.8)'; rrect(x, y, w, h, h * 0.18); ctx.stroke(); };
  const mirror = (s, x, y, w, h, c) => { stroke([[s * (x - w), y + h * 0.7], [s * x, y + h * 0.55]], 0.016, '#1b1f22'); shape(box4(s * x - w / 2, y, w, h), fade(y, y + h, tone(c, 1.18), tone(c, 0.7)), Math.min(w, h) * 0.35); };

  // Each returns the boxes the models would draw: vehicle, plate, and what was checked
  const SHOT = {
    car(o, rear) {
      const c = o.color; let belt = null;
      shadow(); tyres(0.17, 0.2);
      shape([[-0.45, -0.46], [-0.335, -0.86], [0.335, -0.86], [0.45, -0.46]], fade(-0.86, -0.46, tone(c, 0.86), tone(c, 0.6)), 0.05);
      shape([[-0.335, -0.84], [-0.27, -0.965], [0.27, -0.965], [0.335, -0.84]], fade(-0.965, -0.84, tone(c, 1.12), tone(c, 1.34)), 0.06); // roof, seen from above
      stroke([[-0.29, -0.93], [-0.32, -0.86]], 0.008, 'rgba(0,0,0,.3)'); stroke([[0.29, -0.93], [0.32, -0.86]], 0.008, 'rgba(0,0,0,.3)');
      const glass = [[-0.4, -0.49], [-0.3, -0.845], [0.3, -0.845], [0.4, -0.49]];
      if (rear) {
        shape(glass, fade(-0.845, -0.49, '#5f7685', '#1b242b', '#2a363e'), 0.04);
        for (let i = 1; i < 6; i++) stroke([[-0.3 - i * 0.012, -0.835 + i * 0.054], [0.3 + i * 0.012, -0.835 + i * 0.054]], 0.0035, 'rgba(220,160,100,.32)');
        path(glass, 0.04); ctx.lineWidth = 0.011; ctx.strokeStyle = '#0d1012'; ctx.stroke(); bar(-0.06, -0.86, 0.12, 0.02, 0.008, '#a3231a');
      } else belt = windscreen(o, glass, -0.72, 0.048, 0.165);
      mirror(-1, 0.525, -0.6, 0.1, 0.08, c); mirror(1, 0.525, -0.6, 0.1, 0.08, c);
      shape([[-0.44, -0.5], [0.44, -0.5], [0.495, -0.34], [-0.495, -0.34]], fade(-0.5, -0.34, tone(c, 0.94), tone(c, 1.38), tone(c, 1.1)), 0.03);
      if (!rear) {
        for (const s of [-1, 1]) { stroke([[s * 0.25, -0.485], [s * 0.3, -0.375]], 0.007, tone(c, 0.72)); stroke([[s * 0.243, -0.485], [s * 0.293, -0.375]], 0.004, tone(c, 1.5)); }
        wiper(-0.33, -0.492, -0.04, -0.515); wiper(0.02, -0.492, 0.31, -0.515);
      } else stroke([[-0.4, -0.47], [0.4, -0.47]], 0.006, tone(c, 0.6));
      body([[-0.5, -0.4], [0.5, -0.4], [0.505, -0.2], [0.47, -0.09], [-0.47, -0.09], [-0.505, -0.2]], c, 0.07);
      if (rear) {
        taillamp(-0.49, -0.395, 0.17, 0.095); taillamp(0.32, -0.395, 0.17, 0.095);
        bar(-0.25, -0.345, 0.5, 0.022, 0.01, 'rgba(232,238,241,.75)');
        bar(-0.24, -0.305, 0.48, 0.115, 0.02, 'rgba(0,0,0,.16)');
        bar(-0.46, -0.16, 0.92, 0.075, 0.03, '#191c1f'); oval(-0.4, -0.185, 0.03, 0.012, '#c8322a'); oval(0.4, -0.185, 0.03, 0.012, '#c8322a'); bar(0.26, -0.08, 0.07, 0.03, 0.012, '#8b949a');
      } else {
        headlamp(-0.487, -0.375, 0.215, 0.082, -1); headlamp(0.272, -0.375, 0.215, 0.082, 1);
        slats(-0.235, -0.375, 0.47, 0.07, 4); oval(0, -0.342, 0.032, 0.026, '#dfe6e9'); oval(0, -0.342, 0.021, 0.016, '#6c777e');
        shape([[-0.32, -0.19], [0.32, -0.19], [0.27, -0.11], [-0.27, -0.11]], '#111416', 0.02); for (let i = 1; i < 4; i++) stroke([[-0.28, -0.19 + i * 0.02], [0.28, -0.19 + i * 0.02]], 0.004, 'rgba(130,140,147,.6)');
        for (const s of [-1, 1]) { shape([[s * 0.36, -0.2], [s * 0.47, -0.215], [s * 0.455, -0.13], [s * 0.36, -0.125]], '#16191c', 0.015); oval(s * 0.412, -0.165, 0.026, 0.023, '#dbe4e8'); }
      }
      return { box: [-0.58, -0.985, 1.16, 1], plate: [-0.185, -0.292, 0.37, 0.08], belt };
    },
    truck(o, rear) {
      shadow(0.58); tyres(0.19, 0.21);
      const g = o.cargo;
      if (rear) {
        shape(box4(-0.49, -1.36, 0.98, 0.09), tone(g, 1.3), 0.015);
        body(box4(-0.49, -1.3, 0.98, 1.12), g, 0.015);
        for (let i = 1; i < 16; i++) if (i !== 8) stroke([[-0.49 + i * 0.06125, -1.28], [-0.49 + i * 0.06125, -0.27]], 0.006, i % 2 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.1)');
        stroke([[0, -1.29], [0, -0.24]], 0.014, 'rgba(0,0,0,.5)');
        for (const x of [-0.3, -0.12, 0.12, 0.3]) { stroke([[x, -1.27], [x, -0.27]], 0.013, '#aeb6ba'); stroke([[x - 0.003, -1.27], [x - 0.003, -0.27]], 0.004, '#eef2f3'); }
        for (const s of [-1, 1]) { bar(s * 0.21 - 0.07, -0.68, 0.14, 0.022, 0.008, '#d4dadd'); for (const y of [-1.15, -0.75, -0.4]) bar(s * 0.47 - 0.02, y, 0.04, 0.05, 0.006, tone(g, 0.6)); }
        for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#c93328' : '#ecece6'; ctx.fillRect(-0.48 + i * 0.08, -0.262, 0.08, 0.026); }
        bar(-0.5, -0.232, 1, 0.085, 0.01, fade(-0.232, -0.147, '#3a4045', '#15181a'));
        taillamp(-0.475, -0.217, 0.16, 0.05); taillamp(0.315, -0.217, 0.16, 0.05);
        bar(-0.45, -0.15, 0.2, 0.09, 0.01, '#141618'); bar(0.25, -0.15, 0.2, 0.09, 0.01, '#141618');
        return { box: [-0.54, -1.38, 1.08, 1.39], plate: [-0.18, -0.228, 0.36, 0.076] };
      }
      shape(box4(-0.47, -1.38, 0.94, 0.1), tone(g, 1.28), 0.02); body(box4(-0.47, -1.32, 0.94, 0.6), g, 0.02);
      for (let i = 1; i < 14; i++) stroke([[-0.47 + i * 0.067, -1.31], [-0.47 + i * 0.067, -0.95]], 0.005, 'rgba(0,0,0,.13)');
      ctx.fillStyle = fade(-1.1, -0.95, 'rgba(0,0,0,0)', 'rgba(0,0,0,.35)'); ctx.fillRect(-0.47, -1.1, 0.94, 0.15);
      shape([[-0.47, -0.93], [-0.44, -1.04], [0.44, -1.04], [0.47, -0.93]], tone(o.color, 1.35), 0.03);
      body([[-0.49, -0.96], [0.49, -0.96], [0.505, -0.5], [0.505, -0.14], [-0.505, -0.14], [-0.505, -0.5]], o.color, 0.05);
      const belt = windscreen(o, [[-0.455, -0.555], [-0.43, -0.865], [0.43, -0.865], [0.455, -0.555]], -0.75, 0.043, 0.235);
      bar(-0.46, -0.935, 0.92, 0.065, 0.02, fade(-0.935, -0.87, tone(o.color, 0.7), tone(o.color, 0.42))); // sun visor
      wiper(-0.42, -0.556, -0.08, -0.59); wiper(0.02, -0.556, 0.36, -0.59);
      mirror(-1, 0.585, -0.86, 0.075, 0.19, '#2b3034'); mirror(1, 0.585, -0.86, 0.075, 0.19, '#2b3034');
      slats(-0.31, -0.505, 0.62, 0.17, 6); oval(0, -0.42, 0.035, 0.035, '#d3dbdf');
      stroke([[-0.49, -0.315], [0.49, -0.315]], 0.006, 'rgba(0,0,0,.4)');
      headlamp(-0.485, -0.415, 0.15, 0.09, -1); headlamp(0.335, -0.415, 0.15, 0.09, 1);
      ctx.save(); path(box4(-0.505, -0.285, 1.01, 0.15), 0.02); ctx.fillStyle = fade(-0.285, -0.135, '#f0eee6', '#b9b6ab'); ctx.fill(); ctx.clip();
      for (let i = 0; i < 10; i++) shape([[-0.56 + i * 0.12, -0.13], [-0.5 + i * 0.12, -0.13], [-0.465 + i * 0.12, -0.165], [-0.525 + i * 0.12, -0.165]], '#1d2124');
      ctx.restore();
      return { box: [-0.64, -1.4, 1.28, 1.41], plate: [-0.18, -0.268, 0.36, 0.08], belt };
    },
    bus(o, rear) {
      const c = o.color;
      shadow(0.58); tyres(0.18, 0.2);
      shape([[-0.49, -1.18], [-0.44, -1.3], [0.44, -1.3], [0.49, -1.18]], tone(c, 1.36), 0.05); bar(-0.2, -1.275, 0.4, 0.045, 0.015, tone(c, 0.9));
      body([[-0.5, -1.22], [0.5, -1.22], [0.505, -0.3], [0.49, -0.12], [-0.49, -0.12], [-0.505, -0.3]], c, 0.07);
      ctx.fillStyle = fade(-0.5, -0.44, 'rgba(255,255,255,.86)', 'rgba(214,220,223,.86)'); ctx.fillRect(-0.503, -0.5, 1.006, 0.055);
      if (rear) {
        const gl = [[-0.38, -0.74], [-0.36, -1.08], [0.36, -1.08], [0.38, -0.74]]; shape(gl, fade(-1.08, -0.74, '#67808f', '#1b242b', '#2b3840'), 0.04); path(gl, 0.04); ctx.lineWidth = 0.014; ctx.strokeStyle = '#0d1012'; ctx.stroke();
        slats(-0.32, -0.42, 0.64, 0.14, 6);
        taillamp(-0.475, -0.43, 0.085, 0.19); taillamp(0.39, -0.43, 0.085, 0.19); oval(-0.43, -1.16, 0.025, 0.015, '#c8322a'); oval(0.43, -1.16, 0.025, 0.015, '#c8322a');
        bar(-0.5, -0.215, 1, 0.09, 0.02, fade(-0.215, -0.125, '#33393d', '#141719'));
        return { box: [-0.54, -1.32, 1.08, 1.33], plate: [-0.18, -0.212, 0.36, 0.08] };
      }
      bar(-0.47, -1.19, 0.94, 0.67, 0.05, '#0e1113');
      const belt = windscreen(o, [[-0.455, -0.555], [-0.445, -1.02], [0.445, -1.02], [0.455, -0.555]], -0.79, 0.045, 0.25);
      bar(-0.37, -1.165, 0.74, 0.11, 0.015, '#050606'); ctx.fillStyle = '#ffb547'; for (let i = 0; i < 74; i++) if (seeded(i * 3 + 5) > 0.42 && i % 9 !== 8) ctx.fillRect(-0.335 + (i % 37) * 0.018, -1.14 + Math.floor(i / 37) * 0.028, 0.013, 0.019);
      stroke([[0, -1.01], [0, -0.56]], 0.007, 'rgba(8,10,11,.8)');
      wiper(-0.4, -0.545, -0.06, -0.6); wiper(0.06, -0.545, 0.4, -0.6);
      mirror(-1, 0.575, -1.08, 0.085, 0.21, '#22272a'); mirror(1, 0.575, -1.08, 0.085, 0.21, '#22272a');
      headlamp(-0.475, -0.395, 0.19, 0.085, -1); headlamp(0.285, -0.395, 0.19, 0.085, 1); slats(-0.19, -0.39, 0.38, 0.075, 4);
      bar(-0.5, -0.235, 1, 0.115, 0.03, fade(-0.235, -0.12, '#33393d', '#141719')); oval(-0.36, -0.175, 0.03, 0.026, '#d3dce1'); oval(0.36, -0.175, 0.03, 0.026, '#d3dce1');
      return { box: [-0.64, -1.32, 1.28, 1.33], plate: [-0.18, -0.222, 0.36, 0.08], belt };
    },
    auto_rickshaw(o, rear) {
      const G = '#2F6B3C', Y = '#E3BC3A';
      shadow(0.52);
      if (rear) tyres(0.13, 0.2); else { tyre(-0.46, 0.09, 0.16); tyre(0.37, 0.09, 0.16); tyre(-0.065, 0.13, 0.25); }
      shape([[-0.41, -1.06], [-0.32, -1.24], [0.32, -1.24], [0.41, -1.06]], fade(-1.24, -1.06, tone(Y, 1.4), tone(Y, 1.12)), 0.09);
      body([[-0.47, -0.56], [-0.44, -1.02], [-0.35, -1.15], [0.35, -1.15], [0.44, -1.02], [0.47, -0.56]], Y, 0.07);
      body([[-0.48, -0.62], [0.48, -0.62], [0.47, -0.22], [0.42, -0.13], [-0.42, -0.13], [-0.47, -0.22]], G, 0.06);
      if (rear) {
        const gl = box4(-0.24, -1, 0.48, 0.23); shape(gl, fade(-1, -0.77, '#4d5f6a', '#161c20'), 0.05); path(gl, 0.05); ctx.lineWidth = 0.02; ctx.strokeStyle = '#1a1e20'; ctx.stroke();
        stroke([[-0.44, -0.67], [0.44, -0.67]], 0.012, 'rgba(60,40,0,.4)'); for (const x of [-0.4, 0.4]) stroke([[x, -1.05], [x * 1.06, -0.67]], 0.006, 'rgba(60,40,0,.3)');
        taillamp(-0.455, -0.47, 0.095, 0.1); taillamp(0.36, -0.47, 0.095, 0.1); bar(-0.27, -0.55, 0.54, 0.13, 0.02, 'rgba(0,0,0,.14)'); bar(-0.46, -0.2, 0.92, 0.055, 0.02, '#1d2125');
        return { box: [-0.53, -1.26, 1.06, 1.27], plate: [-0.21, -0.35, 0.42, 0.095] };
      }
      windscreen({ skin: o.skin, belt: false, mate: false, solo: true }, [[-0.4, -0.63], [-0.35, -1.06], [0.35, -1.06], [0.4, -0.63]], -0.875, 0.065, 0);
      shape([[-0.24, -0.62], [0.24, -0.62], [0.17, -0.24], [-0.17, -0.24]], fade(-0.62, -0.24, tone(G, 1.28), tone(G, 1.05), tone(G, 0.7)), 0.05);
      shape([[-0.13, -0.27], [-0.1, -0.33], [0.1, -0.33], [0.13, -0.27], [0.12, -0.2], [-0.12, -0.2]], tone(G, 0.85), 0.03);
      oval(0, -0.51, 0.088, 0.082, '#aeb9bf'); oval(0, -0.51, 0.07, 0.065, '#5d6a72'); oval(0.01, -0.52, 0.052, 0.048, '#f6fafc');
      for (const s of [-1, 1]) { bar(s * 0.4 - 0.045, -0.54, 0.09, 0.045, 0.012, '#e59a33'); mirror(s, 0.52, -0.86, 0.06, 0.09, '#2b3034'); }
      wiper(0, -0.625, 0.2, -0.68);
      return { box: [-0.57, -1.26, 1.14, 1.27], plate: [-0.21, -0.4, 0.42, 0.095] };
    },
    motorcycle(o, rear) {
      const heads = [], tones = [o.skin, SKIN[(SKIN.indexOf(o.skin) + 1) % 4], SKIN[(SKIN.indexOf(o.skin) + 2) % 4]], shirt = i => i ? SHIRT[(SHIRT.indexOf(o.shirt) + i * 2) % SHIRT.length] : o.shirt;
      ctx.save(); ctx.translate(-0.04, -0.02); ctx.scale(1, 0.2); glow(0, 0, 0.62, '8,10,14', 0.9); glow(0, 0, 0.4, '8,10,14', 0.7); ctx.restore();
      const legs = (x, k, c) => { for (const s of [-1, 1]) {
        stroke([[x + s * 0.12, -0.98], [x + s * 0.33 * k, -0.8]], 0.19 * k, tone(c, s < 0 ? 0.75 : 1)); stroke([[x + s * 0.33 * k, -0.78], [x + s * 0.26, -0.4]], 0.14 * k, tone(c, s < 0 ? 0.62 : 0.85)); oval(x + s * 0.26, -0.31, 0.085 * k, 0.055, '#15171a');
      } };
      const person = (i, x, y, k) => {
        const c = shirt(i);
        shape([[x - 0.24 * k, y + 1 * k], [x - 0.33 * k, y + 0.42 * k], [x - 0.15 * k, y + 0.22 * k], [x + 0.15 * k, y + 0.22 * k], [x + 0.33 * k, y + 0.42 * k], [x + 0.24 * k, y + 1 * k]], across(x - 0.33 * k, x + 0.33 * k, tone(c, 0.58), tone(c, 0.96), tone(c, 1.1), tone(c, 0.84)), 0.09 * k);
        if (rear) { stroke([[x, y + 0.4 * k], [x + 0.01, y + 0.9 * k]], 0.01, 'rgba(0,0,0,.18)'); stroke([[x - 0.16 * k, y + 0.62 * k], [x - 0.04 * k, y + 0.7 * k]], 0.012, 'rgba(0,0,0,.14)'); }
        else { stroke([[x, y + 0.34 * k], [x, y + 0.88 * k]], 0.009, 'rgba(0,0,0,.28)'); shape([[x - 0.09 * k, y + 0.22 * k], [x + 0.09 * k, y + 0.22 * k], [x, y + 0.38 * k]], tone(tones[i], 0.8)); }
        head(x, y, 0.165 * k, tones[i], o.helmet, rear);
        heads.push([x - 0.21 * k, y - 0.23 * k, 0.42 * k, 0.46 * k]);
      };
      if (!rear) for (const s of [-1, 1]) bar(s * 0.2 - 0.05, -0.62, 0.1, 0.24, 0.03, '#23282c'); // engine
      for (let i = o.riders - 1; i > 0; i--) { legs((i % 2 ? 1 : -1) * 0.06, 1.16, '#4a4438'); person(i, (i % 2 ? 1 : -1) * 0.25, -1.86 - i * 0.05, 0.9); }
      tyre(-0.075, 0.15, 0.54);
      legs(0, 1, '#38414d');
      person(0, 0, -1.72, 1);
      if (rear) {
        for (const s of [-1, 1]) { stroke([[s * 0.29, -1.36], [s * 0.41, -1.14], [s * 0.38, -1.02]], 0.12, tone(o.shirt, s < 0 ? 0.6 : 0.85)); stroke([[s * 0.36, -1.06], [s * 0.48, -1.26]], 0.018, '#23272b'); oval(s * 0.51, -1.3, 0.075, 0.05, '#262b2f'); }
        shape([[-0.23, -0.93], [0.23, -0.93], [0.17, -0.74], [-0.17, -0.74]], fade(-0.93, -0.74, '#33383c', '#0f1113'), 0.05);
        taillamp(-0.12, -0.785, 0.24, 0.085); shape([[-0.17, -0.68], [0.17, -0.68], [0.12, -0.36], [-0.12, -0.36]], '#141618', 0.04);
        for (const s of [-1, 1]) { bar(s * 0.25 - 0.045, -0.755, 0.09, 0.05, 0.02, '#e59a33'); stroke([[s * 0.12, -0.6], [s * 0.1, -0.27]], 0.028, '#70797f'); }
        stroke([[0.16, -0.26], [0.27, -0.44]], 0.075, '#59626a'); stroke([[0.15, -0.265], [0.25, -0.44]], 0.022, '#cfd6da');
        return { box: [-0.6, -2.13, 1.2, 2.14], plate: [-0.24, -0.645, 0.48, 0.145], heads };
      }
      for (const s of [-1, 1]) { stroke([[s * 0.28, -1.38], [s * 0.46, -1.15], [s * 0.41, -1.01]], 0.135, tone(o.shirt, s < 0 ? 0.62 : 0.92)); stroke([[s * 0.43, -1.06], [s * 0.4, -0.98]], 0.1, o.skin); stroke([[s * 0.34, -1], [s * 0.47, -1.24]], 0.018, '#23272b'); oval(s * 0.5, -1.29, 0.082, 0.054, '#262b2f'); oval(s * 0.5, -1.295, 0.062, 0.036, '#6f828e'); }
      stroke([[-0.47, -0.97], [-0.2, -0.95], [0.2, -0.95], [0.47, -0.97]], 0.05, '#17191b');
      body([[-0.19, -1.05], [0.19, -1.05], [0.25, -0.86], [0.14, -0.64], [-0.14, -0.64], [-0.25, -0.86]], o.color, 0.06);
      shape([[-0.13, -1.03], [0.13, -1.03], [0.16, -0.94], [-0.16, -0.94]], 'rgba(30,42,50,.8)', 0.03);
      oval(0, -0.82, 0.135, 0.108, '#878f95'); oval(0, -0.82, 0.115, 0.09, '#404b53'); oval(0.012, -0.83, 0.082, 0.064, '#f4f9fb');
      for (const s of [-1, 1]) { stroke([[s * 0.115, -0.66], [s * 0.115, -0.2]], 0.042, '#4a5157'); stroke([[s * 0.108, -0.66], [s * 0.108, -0.2]], 0.014, '#d5dce0'); bar(s * 0.29 - 0.055, -0.86, 0.11, 0.055, 0.022, '#e59a33'); }
      shape([[-0.105, -0.55], [0.105, -0.55], [0.095, -0.36], [-0.095, -0.36]], fade(-0.55, -0.36, tone(o.color, 1.3), tone(o.color, 0.7)), 0.03);
      return { box: [-0.6, -2.13, 1.2, 2.14], plate: [-0.24, -0.655, 0.48, 0.145], heads };
    },
    tractor(o) {
      const c = o.color;
      shadow(0.6);
      for (const s of [-1, 1]) { const x = s * 0.41 - 0.12; bar(x, -0.76, 0.24, 0.76, 0.06, across(x, x + 0.24, '#070809', '#33373a', '#0c0d0e')); for (let i = 1; i < 11; i++) { stroke([[s * 0.41 - 0.105, -0.76 + i * 0.066], [s * 0.41 - 0.01, -0.735 + i * 0.066]], 0.02, 'rgba(6,7,8,.75)'); stroke([[s * 0.41 + 0.105, -0.76 + i * 0.066], [s * 0.41 + 0.01, -0.735 + i * 0.066]], 0.02, 'rgba(6,7,8,.75)'); } }
      for (const s of [-1, 1]) shape([[s * 0.22, -0.78], [s * 0.55, -0.86], [s * 0.56, -0.76], [s * 0.26, -0.64]], fade(-0.86, -0.64, tone(c, 1.35), tone(c, 0.7)), 0.03);
      for (const x of [-0.27, 0.27]) stroke([[x, -0.7], [x, -1.18]], 0.024, '#2e3337');
      shape([[-0.38, -1.15], [-0.31, -1.27], [0.31, -1.27], [0.38, -1.15]], fade(-1.27, -1.15, tone(c, 1.4), tone(c, 1.02)), 0.03);
      shape([[-0.15, -0.6], [-0.165, -0.84], [-0.07, -0.91], [0.07, -0.91], [0.165, -0.84], [0.15, -0.6]], across(-0.16, 0.16, '#8f8d84', '#DAD8CF', '#b9b7ad'), 0.03);
      head(0, -0.99, 0.068, o.skin, false);
      body([[-0.16, -0.7], [0.16, -0.7], [0.18, -0.2], [-0.18, -0.2]], c, 0.04); slats(-0.135, -0.64, 0.27, 0.26, 8);
      for (const s of [-1, 1]) { oval(s * 0.215, -0.6, 0.044, 0.042, '#7e888e'); oval(s * 0.215, -0.6, 0.033, 0.031, '#f2f6f8'); tyre(s * 0.215 - 0.06, 0.12, 0.25); }
      stroke([[-0.16, -0.19], [0.16, -0.19]], 0.05, '#262b2f');
      return { box: [-0.57, -1.29, 1.14, 1.3], plate: [-0.15, -0.325, 0.3, 0.075] };
    }
  };
  // vehicle width as a part of the height of a lane-camera picture
  const UNIT = { car: 0.86, truck: 0.61, bus: 0.64, auto_rickshaw: 0.68, motorcycle: 0.415, tractor: 0.67 };
  return { UNIT, draw(c, type, look, rear) { ctx = c; return SHOT[type](look, rear); } };
})();
