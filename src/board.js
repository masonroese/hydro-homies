// Hydro Homies: the canvas. Sea, shore, units, telegraphs, previews and animation playback.
// The rules push events with a snapshot of the state after each one; this file plays them back.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART, { N, DIRS, GROUND, WATER, ROCK, HOUSE, REEDS, ix, on } = UT, TAU = Math.PI * 2, INK = A.INK;
const B = UT.BOARD = { speed: 1, calm: false };
// Units on the board are drawn at this share of their full size.
const SPR = .8;
let cv, c, W = 0, H = 0, dpr = 1, hw = 50, hh = 25, k = 1, ox = 0, oy = 0, now = 0, last = 0;
let V = null;                       // what is on screen right now
let ground = null, groundKey = '';
const parts = [], floats = [], fxs = [], tweens = [];
let shake = 0, flashA = 0, flashC = '#fff';
B.ui = { active: null, hover: null, moves: null, targets: null, dim: null, pre: null, fc: null, C: null, focus: null, busy: false, demo: false };
B.act = 0; B.lit = 1;

B.init = canvas => {
  cv = canvas; c = cv.getContext('2d');
  B.resize();
  requestAnimationFrame(loop);
  // keep animations finishing when the tab is in the background
  setInterval(() => { const t = performance.now(); if (t - last > 220) frame(t, true); }, 110);
};
let area = null;
B.setArea = a => { area = a; fit(); };
B.resize = () => {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  back = null; fit();
};
function fit() {
  const a = area || { x: 0, y: 60, w: W, h: H - 240 };
  hw = Math.max(14, Math.min(a.w / 16.3, a.h / 9.5)); hh = hw / 2; k = hw / 46;
  ox = a.x + a.w / 2; oy = a.y + (a.h - 9.5 * hw) / 2 + 1.45 * hw + hh;
  groundKey = '';
}
const px = (x, y) => ox + (x - y) * hw, py = (x, y) => oy + (x + y) * hh;
B.screen = (x, y) => [px(x, y), py(x, y)];
B.scale = () => k;
// Which tile is under a point, and which unit's body is under it.
B.pick = (mx, my) => {
  const a = (mx - ox) / hw, b = (my - oy) / hh, x = Math.round((a + b) / 2), y = Math.round((b - a) / 2);
  let body = null, bd = -1;
  if (V) for (const u of V.units.values()) {
    const X = px(u.x, u.y), Y = py(u.x, u.y), wide = (A.WIDE[u.s.type] || 1);
    if (Math.abs(mx - X) < 19 * k * SPR * wide && my < Y + 4 * k && my > Y - (A.TOP[u.s.type] || 60) * .82 * k * SPR && u.x + u.y > bd) { body = [Math.round(u.x), Math.round(u.y)]; bd = u.x + u.y; }
  }
  return { tile: on(x, y) ? [x, y] : null, body };
};

// ---------- view state
const look = u => ({ s: u, x: u.x, y: u.y, z: 0, a: 1, sx: 1, sy: 1, rot: 0, flash: 0, face: u.side === 'w' ? 1 : -1, ph: (u.id * 1.7) % TAU, clip: 0 });
function applySnap(s, keep) {
  if (!V) V = { units: new Map() };
  V.T = s.T; V.H = s.H; V.F = s.F; V.SH = s.SH; V.K = s.K; V.spawns = s.spawns; V.env = s.env;
  if (V.beacon !== s.beacon) { V.beacon = s.beacon; if (B.onBeacon) B.onBeacon(s.beacon); }
  const ids = new Set();
  for (const u of s.units) {
    ids.add(u.id);
    let v = V.units.get(u.id);
    if (!v) { v = look(u); V.units.set(u.id, v); }
    v.s = u;
    if (!keep) { v.x = u.x; v.y = u.y; }
    if (u.intent && (u.intent.dx || u.intent.dy)) v.face = u.intent.dx - u.intent.dy > 0 ? 1 : -1;
  }
  for (const id of [...V.units.keys()]) if (!ids.has(id)) V.units.delete(id);
}
B.sync = C => { tweens.length = 0; V = null; parts.length = floats.length = fxs.length = 0; applySnap(UT.snap(C)); };
B.refresh = C => applySnap(UT.snap(C));
B.clear = () => { V = null; tweens.length = 0; };

// ---------- tweening
const ease = t => 1 - (1 - t) * (1 - t), smooth = t => t * t * (3 - 2 * t);
function tween(ms, f) {
  return new Promise(res => { f(0); tweens.push({ t: 0, ms: Math.max(1, ms), f, res }); });
}
const wait = ms => tween(ms, () => {});
B.wait = wait;
function moveTo(v, x, y, ms, hop) {
  const x0 = v.x, y0 = v.y; if (x !== x0 || y !== y0) { const d = (x - x0) - (y - y0); if (d) v.face = d > 0 ? 1 : -1; }
  return tween(ms, t => { v.x = x0 + (x - x0) * t; v.y = y0 + (y - y0) * t; v.z = hop ? Math.sin(t * Math.PI) * hop * k : 0; });
}
const lunge = (v, tx, ty, ms, d) => { const x0 = v.x, y0 = v.y, L = Math.max(1, Math.hypot(tx - x0, ty - y0)), ax = (tx - x0) / L * d, ay = (ty - y0) / L * d; const q = (tx - x0) - (ty - y0); if (q) v.face = q > 0 ? 1 : -1; return tween(ms, t => { const p = Math.sin(Math.min(1, t) * Math.PI); v.x = x0 + ax * p; v.y = y0 + ay * p; }); };

// ---------- particles and effects
const add = (x, y, n, o) => { if (B.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = o.up ? -Math.PI / 2 + (Math.random() - .5) * (o.spread || 1.6) : Math.random() * TAU, v = (o.v || 120) * (.4 + Math.random() * .8) * k; parts.push({ x: x + (Math.random() - .5) * (o.w || 8) * k, y: y + (Math.random() - .5) * 6 * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (o.flat || 1), g: (o.g === undefined ? 380 : o.g) * k, r: (o.r || 4) * k * (.6 + Math.random() * .7), l: 0, m: (o.m || .6) * (.6 + Math.random() * .7), c: Array.isArray(o.c) ? o.c[i % o.c.length] : o.c, grow: o.grow || 0 }); } };
const float = (x, y, s, col, big) => floats.push({ x, y, s, col, l: 0, m: big ? 1.3 : 1, big });
const fx = (ms, draw) => { const f = { l: 0, m: ms / 1000, draw }; fxs.push(f); return f; };
const bang = (n, f, col) => { if (!B.calm) shake = Math.max(shake, n); if (f) { flashA = B.calm ? f * .3 : f; flashC = col || '#fff'; } };
const at = (x, y) => [px(x, y), py(x, y)];
const fxProps = f => A.fx(c, dpr, f);

const snd = n => UT.SND && UT.SND.fx(n);
const ANIM = {
  async play(e) { const v = V.units.get(e.id); if (v) { snd('card'); if (e.tx !== undefined) { const d = (e.tx - v.x) - (e.ty2 - v.y); if (d) v.face = d > 0 ? 1 : -1; } await tween(90, t => { v.sy = 1 + Math.sin(t * Math.PI) * .09; v.sx = 1 - Math.sin(t * Math.PI) * .07; }); } },
  async walk(e) {
    const v = V.units.get(e.id); if (!v) return;
    if (e.hop) { const p = e.path[e.path.length - 1]; snd('whoosh'); await moveTo(v, p[0], p[1], 300, 70); snd('step'); dust(p); return; }
    for (const p of e.path.slice(1)) { snd('step'); await moveTo(v, p[0], p[1], v.s.side === 'w' ? 85 : 80, v.s.fly ? 0 : 7); }
  },
  async slide(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; const f = v.face; snd('slide'); if (Math.random() < .7) dust([v.x, v.y]); await moveTo(v, u.x, u.y, 85); v.face = f; },
  async dash(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; snd('whoosh'); const n = Math.abs(u.x - v.x) + Math.abs(u.y - v.y); if (n) { v.rot = v.face * .16; await moveTo(v, u.x, u.y, 60 + 38 * n); v.rot = 0; } },
  async hop(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; snd('whoosh'); await moveTo(v, u.x, u.y, 320, 88); snd(e.big ? 'boom' : 'bump'); dust([u.x, u.y]); bang(e.big ? 8 : 4); },
  async swap(e) { const a = V.units.get(e.id), b = V.units.get(e.id2), ua = e.snap.units.find(q => q.id === e.id), ub = e.snap.units.find(q => q.id === e.id2); snd('whoosh'); await Promise.all([a && ua && moveTo(a, ua.x, ua.y, 280, 40), b && ub && moveTo(b, ub.x, ub.y, 280, 14)]); },
  async bump(e) { const v = V.units.get(e.id); if (!v) return; const p = lunge(v, e.tx, e.ty, 130, v.s.heavy ? .12 : .34); setTimeout(() => {}, 0); await wait(55); snd('bump'); bang(5); const [x, y] = at((v.x + e.tx) / 2, (v.y + e.ty) / 2); add(x, y - 22 * k, 9, { c: ['#fffbe0', '#ffd35a', '#e8dcc0'], v: 170 }); fx(160, (t) => fxProps(p => p.hit(x, y - 24 * k, (10 + t * 12) * k))); await p; },
  async hit(e) {
    const v = V.units.get(e.id); const [x, y] = at(e.x, e.y);
    snd(e.src === 'burn' ? 'fire' : e.src === 'shock' ? 'tink' : 'hit'); bang(2 + e.n * 1.4);
    float(x, y - (A.TOP[v ? v.s.type : 'nipper'] || 60) * k * SPR * .8, '−' + e.n, v && v.s.side === 'w' ? '#ff9a8a' : '#fffbe0', e.n > 2);
    add(x, y - 24 * k, 5 + e.n * 2, { c: v && v.s.side === 'w' ? ['#d99a2b', '#fffbe0'] : ['#fffbe0', '#f2998a', '#c9e6dc'], v: 150 });
    if (v) { v.s = e.snap.units.find(q => q.id === e.id) || Object.assign({}, v.s, { hp: 0 }); v.flash = 1; await tween(120, t => { v.flash = 1 - t; v.rot = Math.sin(t * Math.PI * 2) * .1; }); v.rot = 0; }
  },
  async tink(e) { const [x, y] = at(e.x, e.y); snd('tink'); float(x, y - 50 * k, 'No damage', '#cfe9df'); await wait(120); },
  async die(e) {
    const v = V.units.get(e.id); const [x, y] = at(e.x, e.y);
    snd(e.side === 'w' ? 'dive' : 'die'); bang(e.side === 'w' ? 9 : 4);
    add(x, y - 22 * k, 16, { c: e.side === 'w' ? ['#d99a2b', '#8f5f17', '#fffbe0'] : ['#f2998a', '#8fd6d8', '#fffbe0', '#6b2f5e'], v: 220, r: 5 });
    if (v) await tween(170, t => { v.sx = 1 + t * .4; v.sy = 1 - t * .85; v.a = 1 - t * t; });
  },
  async swept(e) {
    const v = V.units.get(e.id); const [x, y] = at(e.x, e.y);
    snd('splash'); bang(4);
    add(x, y, 20, { up: 1, c: ['#e6fbff', '#8fd6d8', '#bfe8ee'], v: 250, r: 4.5, w: 26, m: .8 });
    fx(420, t => { c.globalAlpha = 1 - t; fxProps(p => p.splash(x, y + 2 * k, (.6 + t * .5) * k)); c.globalAlpha = 1; });
    float(x, y - 50 * k, 'Swept away', '#8fe0ee', 1);
    if (v) await tween(340, t => { v.z = -t * 62 * k; v.clip = 1; v.rot = t * .6 * v.face; });
  },
  async house(e) {
    const [x, y] = at(e.x, e.y); snd('house'); bang(11, .28, '#e8452f');
    float(x, y - 60 * k, 'Beacon −' + e.n, '#ff8a6a', 1);
    add(x, y - 18 * k, e.gone ? 26 : 12, { c: ['#efe6d0', '#c8452f', '#8f8577', '#ffd96a'], v: 230, r: 5.5 });
    add(x, y - 20 * k, 8, { c: 'rgba(90,86,80,.5)', v: 40, g: -50, r: 11, m: 1.3, grow: 1 });
    await wait(260);
  },
  async beacon(e) { snd('heal'); float(W / 2, 110, 'Beacon +' + e.n, '#ffe27a', 1); await wait(150); },
  async rock(e) { const [x, y] = at(e.x, e.y); snd('crack'); add(x, y - 14 * k, e.gone ? 16 : 7, { c: ['#8a948c', '#6b756e'], v: 150 }); await wait(70); },
  async shield(e) { const [x, y] = at(e.x, e.y); snd('shield'); fx(300, t => { c.globalAlpha = 1 - t * .6; fxProps(p => p.bubble(x, y - 22 * k, (46 - 16 * ease(t)) * k)); c.globalAlpha = 1; }); await wait(140); },
  async unshield(e) { const [x, y] = at(e.x, e.y); snd('unshield'); add(x, y - 24 * k, 14, { c: ['#e6fbff', '#9fdcf0'], v: 190, r: 4 }); float(x, y - 60 * k, 'Blocked', '#9fe4f6'); bang(2); await wait(150); },
  async burn(e) { const [x, y] = at(e.x, e.y); snd('fire'); add(x, y - 18 * k, 10, { up: 1, c: ['#ff8a2a', '#ffd35a'], v: 110, g: -60, m: .6 }); await wait(70); },
  async fire(e) { const [x, y] = at(e.x, e.y); snd('fire'); add(x, y, 10, { up: 1, c: ['#f0652a', '#ffd35a'], v: 120, g: -50, w: 34 }); await wait(45); },
  async douse() { snd('splash'); await wait(120); },
  async stun(e) { const [x, y] = at(e.x, e.y); snd('stun'); float(x, y - 62 * k, 'Stunned', '#ffe25a'); await wait(130); },
  async crack(e) { const [x, y] = at(e.x, e.y); snd('crack'); float(x, y - 62 * k, 'Cracked', '#ffd9a0'); add(x, y - 24 * k, 8, { c: ['#fffbe0', '#c8a06a'], v: 130 }); await wait(120); },
  async heal(e) { const [x, y] = at(e.x, e.y); snd('heal'); if (e.n) float(x, y - 70 * k, '+' + e.n, '#9ff08a'); add(x, y, 10, { up: 1, c: ['#9ff08a', '#e6ffe0'], v: 90, g: -40, w: 30, m: .9 }); await wait(160); },
  async power(e) { const [x, y] = at(e.x, e.y); snd('power'); float(x, y - 78 * k, e.s, '#ffe27a', 1); fx(480, t => ringFx(x, y, 20 + t * 60, '#ffe27a', 1 - t)); await wait(260); },
  async ring(e) { const [x, y] = at(e.x, e.y); snd('shock'); fx(380, t => ringFx(x, y, 14 + t * 90, '#bff1ff', 1 - t)); await wait(150); },
  async turned(e) { snd('whoosh'); const v = V.units.get(e.id); if (v) { await tween(170, t => { v.sx = Math.abs(Math.cos(t * Math.PI)) + .05; }); v.sx = 1; } },
  async proj(e) {
    const [x, y] = at(e.x, e.y), [X, Y] = at(e.tx, e.ty), d = Math.hypot(e.tx - e.x, e.ty - e.y); snd(e.s === 'line' ? 'whoosh' : 'shoot');
    const h = 26 * k, f = fx(1e9, () => {}); let T = 0;
    f.draw = () => {
      const a = x + (X - x) * T, b = y - h + (Y - y) * T;
      if (e.s === 'line') { A.line(c, [[x, y - h], [a, b]], INK, 5 * k); A.line(c, [[x, y - h], [a, b]], '#e8d5a0', 2.4 * k); A.dot(c, a, b, 5 * k, '#dfe7e2'); }
      else if (e.s === 'gust') fxProps(p => { c.save(); c.translate(a, b); c.scale(k, k); p.wind(0, 0, 14, X < x); c.restore(); });
      else if (e.s === 'flare' || e.s === 'spark') { A.glow(c, a, b, 26 * k, e.s === 'flare' ? 'rgba(255,150,50,.9)' : 'rgba(255,240,120,.9)'); A.dot(c, a, b, 5.4 * k, '#fffbe0'); }
      else { const col = e.s === 'ball' ? '#4b5a60' : '#a8e6c0'; A.dot(c, a, b, 7 * k, INK); A.dot(c, a, b, 5 * k, col); A.dot(c, a - 1.6 * k, b - 1.8 * k, 1.6 * k, '#fff'); }
    };
    await tween(60 + 34 * d, t => { T = t; }); f.m = 0;
  },
  async lob(e) {
    const [x, y] = at(e.x, e.y), [X, Y] = at(e.tx, e.ty); snd('shoot'); let T = 0; const f = fx(1e9, () => {}), hgt = (90 + Math.hypot(X - x, Y - y) / k * .2) * k;
    f.draw = () => { const a = x + (X - x) * T, b = y - 30 * k + (Y - y + 30 * k) * T - Math.sin(T * Math.PI) * hgt; c.save(); c.globalAlpha = .3; A.dot(c, a, y + (Y - y) * T, 8 * k, INK, 4 * k); c.restore();
      const col = { bomb: '#4b5a60', flare: '#ff8a2a', egg: '#f5d98a', kelp: '#4fa05a', spine: '#8a58c4' }[e.s] || '#4b5a60'; if (e.s === 'flare') A.glow(c, a, b, 30 * k, 'rgba(255,150,50,.9)'); A.dot(c, a, b, 8.4 * k, INK); A.dot(c, a, b, 6.2 * k, col); A.dot(c, a - 2 * k, b - 2.4 * k, 1.8 * k, '#fff'); };
    await tween(340, t => { T = t; }); f.m = 0; snd(e.s === 'bomb' ? 'boom' : 'bump'); bang(e.s === 'bomb' ? 6 : 3); add(X, Y, 9, { c: ['#e8dcc0', '#fffbe0'], v: 140, flat: .6 });
  },
  async shock(e) {
    snd('shock'); bang(3, .14, '#cdeeff');
    const ts = e.tiles.map(([a, b]) => at(a, b)), seg = [];
    for (let i = 1; i < ts.length; i++) { let best = 0, bd = 1e9; for (let j = 0; j < i; j++) { const d = Math.abs(e.tiles[i][0] - e.tiles[j][0]) + Math.abs(e.tiles[i][1] - e.tiles[j][1]); if (d < bd || (d === bd && j)) { bd = d; best = j; } } seg.push([ts[best], ts[i]]); }
    fx(260, t => { for (const [[a, b], [p, q]] of seg) { const pts = [[a, b - 26 * k]]; for (let i = 1; i < 5; i++) pts.push([a + (p - a) * i / 5 + (Math.random() - .5) * 16 * k, b - 26 * k + (q - b) * i / 5 + (Math.random() - .5) * 16 * k]); pts.push([p, q - 26 * k]); c.globalAlpha = 1 - t * .5; fxProps(z => z.bolt(pts, 4 * k)); c.globalAlpha = 1; } });
    await wait(200);
  },
  async beam(e) { snd('shock'); bang(3, .1, '#eaffb0'); const [x, y] = at(e.x, e.y); fx(280, t => { c.globalAlpha = 1 - t; for (const [a, b] of e.tiles) { const [p, q] = at(a, b); A.glow(c, p, q - 10 * k, 40 * k, 'rgba(220,255,120,.8)'); fxProps(z => { c.save(); c.translate(p, q); c.scale(k, k); z.zap(0, 4, 40); c.restore(); }); } c.globalAlpha = 1; }); await wait(190); },
  async strike(e) { const [x, y] = at(e.x, e.y); snd('strike'); bang(8, .4, '#eaf6ff'); fx(300, t => { const pts = [[x + 30 * k, -20]]; for (let i = 1; i < 7; i++) pts.push([x + 30 * k * (1 - i / 7) + Math.sin(i * 9.1 + x) * 16 * k, -20 + (y + 20) * i / 7]); pts.push([x, y]); c.globalAlpha = 1 - t; fxProps(z => z.bolt(pts, 7 * k)); A.glow(c, x, y, 80 * k, 'rgba(220,240,255,.9)'); c.globalAlpha = 1; }); add(x, y, 12, { c: ['#fffbe0', '#bfe8ee'], v: 200 }); await wait(210); },
  async boom(e) { const [x, y] = at(e.x, e.y); snd('boom'); bang(9, .16, '#ffd35a'); const r = 30 + e.n * 8; fx(300, t => { c.globalAlpha = 1 - t * t; fxProps(p => p.boom(x, y - 14 * k, r * (.5 + ease(t) * .9) * k)); c.globalAlpha = 1; }); add(x, y - 10 * k, 18, { c: ['#ff8a2a', '#ffd35a', '#4b4038'], v: 260 }); await wait(170); },
  async slam(e) { snd('boom'); bang(9); for (const [a, b] of e.tiles) { const [x, y] = at(a, b); add(x, y, 8, { c: ['#cfe9df', '#8fd6d8'], v: 180, up: 1 }); fx(300, t => ringFx(x, y, 8 + t * 46, '#ff8a6a', 1 - t)); } await wait(180); },
  async sting(e) { const v = V.units.get(e.id); snd('shock'); if (v) { const [x, y] = at(v.x, v.y); fx(320, t => ringFx(x, y, 14 + t * 70, '#ffb3dc', 1 - t)); await tween(170, t => { const p = Math.sin(t * Math.PI); v.sx = 1 + p * .25; v.sy = 1 - p * .12; }); } },
  async swing(e) { const v = V.units.get(e.id); if (v) { const p = lunge(v, e.x, e.y, 180, .5); await wait(85); snd('bump'); const [x, y] = at(e.x, e.y); fx(150, t => fxProps(z => z.hit(x, y - 22 * k, (12 + t * 10) * k))); await p; } },
  async act(e) { const v = V.units.get(e.id); if (v) { B.ui.acting = e.id; await tween(150, t => { v.z = Math.sin(t * Math.PI) * 9 * k; }); B.ui.acting = null; } },
  async gale(e) { snd('gale'); const d = (e.dx - e.dy) > 0 ? 1 : -1, v = (e.dx + e.dy) > 0 ? .5 : -.5, L = []; for (let i = 0; i < 24; i++) L.push([Math.random(), Math.random(), Math.random()]); fx(560, t => { for (const [a, b, q] of L) { const X = ox + (a - .5) * 15 * hw + d * (t - .5) * 460 * k, Y = oy + b * 8 * hw + v * (t - .5) * 460 * k; c.globalAlpha = Math.sin(t * Math.PI) * .8; A.line(c, [[X, Y], [X - d * (50 + q * 60) * k, Y - v * (50 + q * 60) * k]], '#f4fbf4', 2.4 * k); } c.globalAlpha = 1; }); await wait(260); },
  async whirl(e) { const [x, y] = at(e.x, e.y); snd('gale'); fx(480, t => { for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x, y, (1 - t * .6) * (30 + i * 26) * k, (1 - t * .6) * (15 + i * 13) * k, 0, t * 9 + i, t * 9 + i + 3.6); c.strokeStyle = `rgba(200,245,250,${1 - t})`; c.lineWidth = 4 * k; c.stroke(); } }); await wait(240); },
  async flood(e) { snd('splash'); bang(5); for (const [a, b] of e.tiles) { const [x, y] = at(a, b); add(x, y, 10, { up: 1, c: ['#e6fbff', '#8fd6d8'], v: 210, w: 40 }); } applySnap(e.snap, true); await wait(260); },
  async spawn(e) { applySnap(e.snap, true); const v = V.units.get(e.id); if (!v) return; const [x, y] = at(e.x, e.y); if (v.s.side === 'o') { snd('bump'); await tween(160, t => { v.z = (1 - t) * 60 * k; }); dust([e.x, e.y]); return; } snd('spawn'); add(x, y, 14, { up: 1, c: ['#5f4a34', '#8a6b4a'], v: 170, w: 30 }); await tween(230, t => { v.z = (1 - ease(t)) * -50 * k; v.clip = 1; }); v.clip = 0; v.z = 0; },
  async blocked(e) { const [x, y] = at(e.x, e.y); snd('bump'); bang(3); add(x, y, 10, { c: ['#5f4a34', '#8a6b4a'], v: 130 }); float(x, y - 66 * k, 'Burrow blocked', '#ffe27a'); await wait(170); },
  async intent() { await wait(30); },
  async text(e) { const [x, y] = at(e.x, e.y); float(x, y - 74 * k, e.s, e.c === 'good' ? '#ffe27a' : e.c === 'bad' ? '#ff9a8a' : '#fffbe0'); await wait(120); },
  async enemyphase() { snd('horn'); if (B.banner) B.banner('The sea moves', 'bad'); await wait(420); },
  async newturn() { await wait(160); },
  async turn(e) { snd('turn'); if (B.banner) B.banner('Turn ' + e.n, 'good'); await wait(120); },
  async shuffle() { snd('deal'); }
};
const dust = ([a, b]) => { const [x, y] = at(a, b); add(x, y, 4, { c: 'rgba(240,228,196,.7)', v: 60, g: -20, r: 5, m: .5, flat: .4, grow: .6 }); };
function ringFx(x, y, r, col, a) { c.save(); c.globalAlpha = Math.max(0, a); c.beginPath(); c.ellipse(x, y, r * k, r * .5 * k, 0, 0, TAU); c.lineWidth = 8 * k; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4 * k; c.strokeStyle = col; c.stroke(); c.restore(); }

let playing = null;
B.playing = () => !!playing;
B.play = log => {
  const run = async () => { for (const e of log) { if (!V) return; const f = ANIM[e.t]; if (f) await f(e); if (!V) return; applySnap(e.snap); for (const v of V.units.values()) { v.z = 0; v.sx = v.sy = v.a = 1; v.rot = 0; v.clip = 0; } } };
  const p = (playing || Promise.resolve()).then(run).finally(() => { if (playing === p) playing = null; });
  playing = p;
  return p;
};
B.rush = v => { B.hurry = v; };

// ---------- frame
function loop(t) { frame(t, false); requestAnimationFrame(loop); }
function frame(t, blind) {
  const dt = Math.min(.1, (t - last) / 1000 || 0); last = t; now = t / 1000;
  const sp = B.speed * (B.hurry ? 4 : 1);
  for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt * 1000 * sp; const q = Math.min(1, w.t / w.ms); w.f(q); if (q >= 1) { tweens.splice(i, 1); w.res(); } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.l += dt; if (p.l > p.m) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (let i = floats.length - 1; i >= 0; i--) { floats[i].l += dt; if (floats[i].l > floats[i].m) floats.splice(i, 1); }
  for (let i = fxs.length - 1; i >= 0; i--) { fxs[i].l += dt * Math.min(2, sp); if (fxs[i].l > fxs[i].m) fxs.splice(i, 1); }
  shake = Math.max(0, shake - dt * 34); flashA = Math.max(0, flashA - dt * 1.5);
  if (!blind) draw();
}

let back = null;
// Draw the rotating cone in blocks aligned to physical screen pixels.
function drawBeaconLight(x, y, scale, strength) {
  const step = Math.max(2, Math.round(3 * scale * dpr)) / dpr;
  const originX = Math.round(x * dpr) / dpr;
  const originY = Math.round(y * dpr) / dpr;
  const sweep = Math.cos(now * .5);
  const direction = Math.sign(sweep);
  const length = Math.round(Math.abs(sweep) * W * 1.1 / step);
  const visible = Math.ceil((direction > 0 ? W - originX : originX) / step);
  c.save();
  c.fillStyle = '#ffe896';
  for (let column = 0; column < Math.min(visible, length); column++) {
    const fraction = column / length;
    const height = Math.round((60 + 40 * Math.abs(sweep)) * fraction / step);
    const left = originX + (direction > 0 ? column : -column - 1) * step;
    c.globalAlpha = (.07 + .3 * strength) * Math.ceil(12 * (1 - fraction)) / 12;
    c.fillRect(left, originY - height * step, step, (2 * height + 1) * step);
  }
  // A stepped halo keeps the lamp visible when the beam turns edge-on.
  for (let row = -3; row <= 3; row++) {
    const half = 4 - Math.abs(row);
    c.globalAlpha = .12 + .15 * strength;
    c.fillRect(originX - half * step, originY + row * step, 2 * half * step, step);
  }
  c.restore();
}
function backdrop() {
  const P = A.PAL[B.act];
  if (!back || back.act !== B.act || back.w !== cv.width || back.h !== cv.height) {
    const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; o.act = B.act; o.w = cv.width; o.h = cv.height;
    const g = o.getContext('2d'); g.scale(dpr, dpr);
    const hz = H * .2, s = g.createLinearGradient(0, 0, 0, hz); s.addColorStop(0, P.sky[0]); s.addColorStop(1, P.sky[1]); g.fillStyle = s; g.fillRect(0, 0, W, hz + 2);
    // storm clouds
    for (let i = 0; i < 16; i++) { const x = (i * 173 % 100) / 100 * W * 1.1, y = (i * 67 % 100) / 100 * hz * .7; g.beginPath(); g.ellipse(x, y, 90 + i * 37 % 120, 14 + i * 13 % 16, 0, 0, TAU); g.fillStyle = i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.035)'; g.fill(); }
    const w = g.createLinearGradient(0, hz, 0, H); w.addColorStop(0, A.shade(P.far, .06)); w.addColorStop(.35, P.deep); w.addColorStop(1, A.shade(P.deep, -.42)); g.fillStyle = w; g.fillRect(0, hz, W, H - hz);
    back = o;
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const hz = H * .2;
  // the lighthouse: the run's health, always in sight
  const lx = B.ui.demo && W >= 1000 ? W * .5 : Math.max(54, W * .09), /* clear of the title */ ly = hz + 14, s = Math.min(1.5, Math.max(.8, H / 620)), ls = B.lit;
  if (ls > 0) drawBeaconLight(lx, ly - 66 * s, s, ls);
  c.fillStyle = A.shade(P.far, -.35); c.beginPath(); c.moveTo(lx - 80 * s, ly + 10); c.quadraticCurveTo(lx - 50 * s, ly - 22 * s, lx - 10 * s, ly - 20 * s); c.quadraticCurveTo(lx + 36 * s, ly - 18 * s, lx + 92 * s, ly + 10); c.fill();
  c.save(); c.translate(lx, ly - 14 * s); c.scale(s, s);
  spr(ls > 0 ? 'beacon-on' : 'beacon-off', g => {
    const face = (points, color) => A.poly(g, points, color, {s:0,lw:1.8});
    face([[-14,2],[-8,-44],[8,-44],[14,2]], '#e6d5af');
    face([[-11,-12],[-10,-23],[9,-28],[11,-17]], '#b64b40');
    face([[5,-44],[8,-44],[14,2],[6,2]], '#897f72');
    g.fillStyle = INK;
    g.fillRect(-3,-8,6,10);
    g.fillRect(-13,-47,26,4);
    for (const x of [-11,-6,5,10]) g.fillRect(x,-52,2,6);
    g.fillRect(-13,-52,26,2);
    face([[-7,-48],[-7,-59],[7,-59],[7,-48]], ls > 0 ? '#ffd886' : '#365260');
    g.fillRect(1,-59,2,11);
    face([[-12,-59],[-2,-68],[3,-68],[12,-59]], '#aa4840');
    g.fillRect(-1,-73,2,6);
  });
  c.restore();
  // waves
  const n = B.calm ? 16 : 34; c.lineCap = 'round';
  for (let i = 0; i < n; i++) { const f = i / n, y = hz + 8 + f * f * (H - hz), L = 14 + 46 * f, x = ((i * 271 + now * (6 + 18 * f) + (i % 3) * 90) % (W + 160)) - 80; c.strokeStyle = `rgba(200,235,230,${.08 + .1 * f})`; c.lineWidth = 1.2 + 1.6 * f; c.beginPath(); c.moveTo(x - L, y); c.quadraticCurveTo(x - L / 2, y - 5 * f - 2, x, y); c.quadraticCurveTo(x + L / 2, y - 5 * f - 2, x + L, y); c.stroke(); }
}
function rain() {
  if (B.calm) return;
  c.strokeStyle = B.act === 2 ? 'rgba(255,170,190,.16)' : 'rgba(210,235,240,.17)'; c.lineWidth = 1.2; c.beginPath();
  for (let i = 0; i < 70; i++) { const x = (i * 197.3 - now * 150) % (W + 60), y = (i * 131.7 + now * (620 + i % 5 * 60)) % (H + 60) - 30, X = x < -30 ? x + W + 60 : x; c.moveTo(X, y); c.lineTo(X - 4, y + 17); } c.stroke();
}
const dia = (g, x, y, s) => { const a = hw * s, b = hh * s; g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.closePath(); };
// Terrain is painted once and reused until a tile changes.
function paintGround() {
  const key = [V.T.join(''), V.K.join(''), B.act, hw.toFixed(2), ox.toFixed(1), oy.toFixed(1), cv.width, cv.height].join('|');
  if (key === groundKey) return;
  groundKey = key;
  ground = ground || document.createElement('canvas'); const cell = Math.max(A.pixelSize * k, 1 / dpr);
  ground.width = Math.ceil(W / cell);
  ground.height = Math.ceil(H / cell);
  const g = ground.getContext('2d'), P = A.PAL[B.act]; g.setTransform(ground.width / W, 0, 0, ground.height / H, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = 'round';
  const D = 20 * k, dip = 9 * k;
  // foam and shadow around the slab
  g.beginPath(); g.moveTo(px(-.5, -.5), py(-.5, -.5) - 4 * k); g.lineTo(px(7.5, -.5) + 14 * k, py(7.5, -.5) + D * .5); g.lineTo(px(7.5, 7.5), py(7.5, 7.5) + D + 12 * k); g.lineTo(px(-.5, 7.5) - 14 * k, py(-.5, 7.5) + D * .5); g.closePath(); g.fillStyle = 'rgba(215,240,232,.3)'; g.fill();
  for (let s = 0; s < 15; s++) for (let x = 0; x < 8; x++) {
    const y = s - x; if (y < 0 || y > 7) continue;
    const t = V.T[ix(x, y)], X = px(x, y), Y = py(x, y), w = t === WATER;
    const wet = (a, b) => !on(a, b) ? false : V.T[ix(a, b)] === WATER;
    if (w) {
      const yy = Y + dip; dia(g, X, yy, 1.01); g.fillStyle = (x + y) % 2 ? P.water : A.shade(P.water, .045); g.fill();
      const drift = ((x * 7 + y * 3) % 5 - 2) * 3 * k;
      g.fillStyle = P.water2;
      g.fillRect(X + drift - 16*k, yy - 5*k, 13*k, 2.5*k);
      g.fillRect(X + drift - 4*k, yy - 7.5*k, 7*k, 2.5*k);
      g.fillStyle = A.shade(P.water, -.16);
      g.fillRect(X - drift + 3*k, yy + 5*k, 14*k, 3*k);
      // banks behind the water
      if (on(x, y - 1) && !wet(x, y - 1)) { g.beginPath(); g.moveTo(X, Y - hh); g.lineTo(X + hw, Y); g.lineTo(X + hw, Y + dip); g.lineTo(X, Y - hh + dip); g.closePath(); g.fillStyle = P.side; g.fill(); g.strokeStyle = 'rgba(225,245,238,.75)'; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(X, Y - hh + dip + 1); g.lineTo(X + hw, Y + dip + 1); g.stroke(); }
      if (on(x - 1, y) && !wet(x - 1, y)) { g.beginPath(); g.moveTo(X, Y - hh); g.lineTo(X - hw, Y); g.lineTo(X - hw, Y + dip); g.lineTo(X, Y - hh + dip); g.closePath(); g.fillStyle = P.side2; g.fill(); g.strokeStyle = 'rgba(225,245,238,.75)'; g.lineWidth = 2.2 * k; g.beginPath(); g.moveTo(X, Y - hh + dip + 1); g.lineTo(X - hw, Y + dip + 1); g.stroke(); }
    } else {
      dia(g, X, Y, 1.005); g.fillStyle = P.top[(x + y) % 2]; g.fill();
      const shore = DIRS.some(([a, b]) => wet(x + a, y + b));
      if (shore) { g.save(); dia(g, X, Y, 1); g.clip(); for (const [a, b] of DIRS) if (wet(x + a, y + b)) { const ex = X + (a - b) * hw / 2, ey = Y + (a + b) * hh / 2; g.beginPath(); g.moveTo(ex + (a ? -hw / 2 * 1.1 * a * 0 : 0), ey); const p1 = a === 1 ? [[hw, 0], [0, hh]] : a === -1 ? [[0, -hh], [-hw, 0]] : b === 1 ? [[0, hh], [-hw, 0]] : [[0, -hh], [hw, 0]]; g.moveTo(X + p1[0][0], Y + p1[0][1]); g.lineTo(X + p1[1][0], Y + p1[1][1]); g.strokeStyle = P.shore; g.lineWidth = 17 * k; g.stroke(); } g.restore(); }
      // Broken turf and small patches of exposed shale inside the tile.
      const seed = x * 7 + y * 13;
      for (let n = 0; n < 3; n++) {
        const dx = ((seed + n * 11) % 29 - 14) * k;
        const dy = ((seed * 3 + n * 7) % 17 - 8) * k;
        g.fillStyle = A.shade(P.top[(x+y)%2], -.13);
        g.fillRect(X+dx, Y+dy, 7*k, 2.5*k);
        g.fillRect(X+dx+2.5*k, Y+dy-2.5*k, 2.5*k, 2.5*k);
        g.fillStyle = A.shade(P.top[(x+y)%2], .19);
        g.fillRect(X+dx+7*k, Y+dy-2.5*k, 5*k, 2.5*k);
      }
      dia(g, X, Y, .985); g.strokeStyle = 'rgba(12,27,31,.2)'; g.lineWidth = 1.2; g.stroke();
      g.strokeStyle = 'rgba(255,255,240,.2)'; g.beginPath(); g.moveTo(X - hw * .96, Y); g.lineTo(X, Y - hh * .96); g.lineTo(X + hw * .96, Y); g.stroke();
    }
    // the outer cliff
    const wall = (a, b, f, side) => { const top = w ? dip : 0; g.beginPath(); g.moveTo(X, Y + hh + top); g.lineTo(X + side * hw, Y + top); g.lineTo(X + side * hw, Y + D); g.lineTo(X, Y + hh + D); g.closePath(); g.fillStyle = w ? A.shade(P.water, side > 0 ? -.18 : -.3) : f; g.fill(); if (!w) { g.strokeStyle = 'rgba(12,27,31,.28)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X + side * hw * .55, Y + hh * .45 + 5 * k); g.lineTo(X + side * hw * .52, Y + hh * .45 + D * .75); g.stroke(); } };
    if (y === 7) wall(0, 1, P.side2, -1);
    if (x === 7) wall(1, 0, P.side, 1);
  }
  g.strokeStyle = INK; g.lineWidth = 2.6 * k; g.beginPath(); g.moveTo(px(-.5, 7.5), py(-.5, 7.5)); g.lineTo(px(-.5, 7.5), py(-.5, 7.5) + D); g.lineTo(px(7.5, 7.5), py(7.5, 7.5) + D); g.lineTo(px(7.5, -.5), py(7.5, -.5) + D); g.lineTo(px(7.5, -.5), py(7.5, -.5)); g.lineTo(px(-.5, -.5), py(-.5, -.5)); g.closePath(); g.stroke();
}
function tileFill(x, y, fill, stroke, s, lw) { const d = V.T[ix(x, y)] === WATER ? 7 * k : 0; dia(c, px(x, y), py(x, y) + d, s || .93); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = (lw || 2.4) * k; c.lineJoin = 'round'; c.stroke(); } }
function hatch(x, y, col) { const X = px(x, y), Y = py(x, y) + (V.T[ix(x, y)] === WATER ? 7 * k : 0); c.save(); dia(c, X, Y, .9); c.clip(); c.strokeStyle = col; c.lineWidth = 5 * k; c.beginPath(); const o = (now * 12 * k) % (14 * k); for (let i = -hw * 2; i < hw * 2; i += 14 * k) { c.moveTo(X + i + o, Y - hh); c.lineTo(X + i + o - hh, Y + hh); } c.stroke(); c.restore(); }

function arrowTo(x1, y1, x2, y2, col, w, dash, arc) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - (arc || 0), a = arc ? Math.atan2(y2 - my, x2 - mx) : Math.atan2(y2 - y1, x2 - x1), h = w * 2.3;
  const ex = x2 - Math.cos(a) * h, ey = y2 - Math.sin(a) * h;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const path = () => { c.beginPath(); c.moveTo(x1, y1); if (arc) c.quadraticCurveTo(mx, my - arc * .5, ex, ey); else c.lineTo(ex, ey); };
  if (dash) { c.setLineDash([w * 1.6, w * 2]); c.lineDashOffset = -now * 30; }
  path(); c.strokeStyle = INK; c.lineWidth = w + 3 * k; c.stroke(); path(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.setLineDash([]);
  c.beginPath(); c.moveTo(x2, y2); c.lineTo(ex + Math.sin(a) * h * .8, ey - Math.cos(a) * h * .8); c.lineTo(ex - Math.sin(a) * h * .8, ey + Math.cos(a) * h * .8); c.closePath(); c.strokeStyle = INK; c.lineWidth = 3 * k; c.stroke(); c.fillStyle = col; c.fill();
}
function label(x, y, s, size, fill, o) { c.font = `700 ${Math.round(size)}px "Passion One", Impact, "Arial Narrow", sans-serif`; c.textAlign = (o && o.align) || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * .26; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y); }

function draw() {
  backdrop();
  if (!V) { rain(); return; }
  const U = B.ui, C = U.C;
  c.save();
  if (shake > 0) c.translate((Math.random() - .5) * shake * k, (Math.random() - .5) * shake * k);
  paintGround();
  c.setTransform(1, 0, 0, 1, 0, 0); const tx = shake > 0 ? (Math.random() - .5) * shake * k * dpr : 0; c.save(); c.imageSmoothingEnabled = false; c.drawImage(ground, tx, tx, cv.width, cv.height); c.restore(); c.setTransform(dpr, 0, 0, dpr, 0, 0); if (tx) c.translate(tx / dpr, tx / dpr);
  // living water
  for (let i = 0; i < 64; i++) if (V.T[i] === WATER) { const x = i % 8, y = i >> 3, X = px(x, y), Y = py(x, y) + 9 * k; c.save(); dia(c, X, Y, .96); c.clip(); c.strokeStyle = 'rgba(225,245,240,.38)'; c.lineWidth = 2 * k; c.lineCap = 'round'; for (let j = 0; j < 2; j++) { const a = ((now * .16 + (x * 3 + y * 5 + j * 4) * .13) % 1), q = X + (a - .5) * hw * 1.1, r = Y + (j - .5) * hh * .7; c.globalAlpha = Math.sin(a * Math.PI); const cell = 2.5*k, crest = X + Math.round((q-X)/cell)*cell;
      c.fillStyle = 'rgba(221,249,237,.54)';
      c.fillRect(crest-3*cell, r, 3*cell, cell);
      c.fillRect(crest, r-cell, 2*cell, cell); } c.restore(); }

  const live = C && !U.busy, base = U.pre ? U.pre.D : C;
  for (const spawn of V.spawns) drawBurrow(spawn.x, spawn.y);
  // weather marks
  const e = V.env;
  if (e && e.tiles) for (const [x, y] of e.tiles) { const p = .5 + Math.sin(now * 4) * .2; if (e.k === 'lightning') { tileFill(x, y, `rgba(255,226,90,${.22 + p * .2})`, '#ffe25a', .86, 3); } else { tileFill(x, y, `rgba(70,190,210,${.2 + p * .25})`, '#8fe0ee', .86, 3); } }
  // where the active warden can go
  if (live && U.moves) for (const i of U.moves.keys()) { const x = i % 8, y = i >> 3; tileFill(x, y, V.T[i] === WATER ? 'rgba(120,200,255,.2)' : 'rgba(190,235,255,.42)', 'rgba(235,250,255,.75)', .84, 1.8); }
  // what the monsters will hit
  if (C && !U.demo) {
    const st = live ? base : null;
    if (st) for (const u of UT.monsters(st)) {
      if (!u.intent || u.stun) continue;
      const foc = U.focus === u.id, dim = U.focus && !foc;
      for (const [x, y] of UT.tilesOf(st, u, u.intent)) if (u.intent.d) { c.globalAlpha = dim ? .35 : 1; tileFill(x, y, foc ? 'rgba(232,60,40,.55)' : 'rgba(232,60,40,.28)', foc ? '#fff' : '#f0543c', .9, foc ? 3.4 : 2.4); hatch(x, y, 'rgba(232,60,40,.34)'); c.globalAlpha = 1; }
    }
  }
  if (live && U.targets) {
    for (const t of U.dim || []) tileFill(t.x, t.y, null, 'rgba(255,226,90,.65)', .74, 2);
    for (const t of U.targets) tileFill(t.x, t.y, 'rgba(255,214,60,.36)', '#ffe25a', .86, 2.8);
  }
  if (live && U.hover) tileFill(U.hover[0], U.hover[1], 'rgba(255,255,255,.16)', '#fffbe0', .93, 3);
  if (live && U.active !== null) { const v = V.units.get(U.active); if (v) { const p = Math.sin(now * 4) * .03; dia(c, px(v.x, v.y), py(v.x, v.y) + (V.T[ix(Math.round(v.x), Math.round(v.y))] === WATER ? 7 * k : 0), .9 + p); c.strokeStyle = INK; c.lineWidth = 6.5 * k; c.stroke(); c.strokeStyle = '#ffd35a'; c.lineWidth = 3.4 * k; c.stroke(); } }

  // everything that stands up, back to front
  const L = [];
  for (let i = 0; i < 64; i++) { const x = i % 8, y = i >> 3, t = V.T[i]; if (t === HOUSE || t === ROCK || t === REEDS || V.F[i] || (t === GROUND && V.K[i] === 9)) L.push([x + y, 0, i]); }
  for (const v of V.units.values()) L.push([v.x + v.y + .02, 1, v]);
  L.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const F = live && U.fc ? U.fc : null;
  for (const [, kind, q] of L) if (kind) unit(q, live, F); else {
    const x = q % 8, y = q >> 3, X = px(x, y), Y = py(x, y), t = V.T[q];
    c.save(); c.translate(X, Y); c.scale(k, k);
    if (t === HOUSE) { if (F && F.H[q] < (base || C).H[q]) c.translate(Math.sin(now * 38) * .7, 0); spr('h' + V.H[q] + V.K[q], g => A.house(g, V.H[q], V.K[q], B.act)); }
    else if (t === ROCK) spr('r' + V.H[q] + V.K[q], g => A.rock(g, V.H[q], V.K[q] % 3, B.act));
    else if (t === REEDS) spr('w' + V.K[q], g => A.reeds(g, V.K[q], B.act));
    else if (V.K[q] === 9) spr('x', g => A.rubble(g));
    if (V.F[q]) for (const [a, b, s] of [[-14, -3, .62], [13, 0, .7], [0, 7, .85]]) { const f = 1 + Math.sin(now * 11 + a + q) * .13; fxProps(p => { c.save(); c.translate(a, b); c.scale(.9, f); c.globalAlpha = V.F[q] > 1 ? 1 : .65; p.flame(0, 0, s); c.restore(); }); }
    if (t === HOUSE && V.SH[q]) fxProps(p => p.bubble(0, -18, 41));
    c.restore();
  }
  if (live) overlays(U, C, base, F);
  for (const f of fxs) { c.save(); f.draw(Math.min(1, f.l / f.m)); c.restore(); }
  for (const p of parts) { const q = p.l / p.m; c.globalAlpha = 1 - q * q; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (p.grow ? 1 + q * p.grow * 2 : 1 - q * .5), 0, TAU); c.fill(); } c.globalAlpha = 1;
  for (const f of floats) { const q = f.l / f.m; c.globalAlpha = q > .7 ? (1 - q) / .3 : 1; label(f.x, f.y - 34 * k * ease(q), f.s, (f.big ? 25 : 20) * Math.max(.8, k) * (q < .12 ? .6 + q * 4 : 1.08), f.col); } c.globalAlpha = 1;
  c.restore();
  rain();
  if (flashA > 0) { c.globalAlpha = flashA; c.fillStyle = flashC; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
// Embedded two-pose strip also loads when the game is opened directly from disk.
const burrowStrip = new Image();
burrowStrip.src = 'data:image/png;base64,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';

function drawBurrow(x, y) {
  const X = px(x, y), Y = py(x, y);
  if (!burrowStrip.naturalWidth) {
    A.dot(c, X, Y, 25 * k, '#221624', 11 * k);
    return;
  }
  // Two short jolts after a quiet hold. Offset nearby entrances independently.
  const phase = (now * 1000 + x * 219 + y * 377) % 1340;
  const lifted = !B.calm && ((phase >= 950 && phase < 1070) || phase >= 1220);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(burrowStrip, lifted ? 56 : 0, 0, 56, 30,
    X - 28 * k, Y - 17 * k, 56 * k, 30 * k);
  c.restore();
}

// terrain sprites, cached
const tc = new Map();
function spr(key, f) {
  const K = key + '|' + B.act;
  let im = tc.get(K);
  if (!im) {
    im = document.createElement('canvas');
    im.width = 110 / A.pixelSize;
    im.height = 120 / A.pixelSize;
    const g = im.getContext('2d');
    g.scale(1 / A.pixelSize, 1 / A.pixelSize);
    g.translate(55, 90);
    f(g);
    tc.set(K, im);
  }
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(im, -55, -90, 110, 120);
  c.restore();
}
function unit(v, live, F) {
  const u = v.s, X = px(v.x, v.y), i = ix(Math.max(0, Math.min(7, Math.round(v.x))), Math.max(0, Math.min(7, Math.round(v.y)))), wet = V.T[i] === WATER, sunk = wet && !u.fly && !u.boss;
  const Y = py(v.x, v.y) + (wet ? 7 * k : 0) + 6 * k, big = A.WIDE[u.type] || 1, s = k * SPR;
  c.globalAlpha = .3 * v.a; A.dot(c, X, Y - 2 * k, 23 * s * big, '#04141a', 10 * s * big); c.globalAlpha = 1;
  const bob = 0, lift = u.fly ? 8 * s : 0;  // standing units hold still; idle animations come later
  const can = u.side === 'w' && live && !u.moved;
  const o = { flip: v.face < 0, sx: v.sx * (1 - bob * .012), sy: v.sy * (1 + bob * .02), rot: v.rot, alpha: v.a };
  let y = Y - v.z - lift;
  if (sunk) { y += 24 * k; o.clip = -24 * k; }
  if (v.clip) o.clip = v.z;       // sinking or burrowing up
  if (u.side === 'o') o.flip = false;
  if (B.ui.focus === u.id || B.ui.acting === u.id) { A.glow(c, X, y - 28 * s, 60 * s * big, 'rgba(255,245,200,.5)'); }
  A.draw(c, u.type, X, y, s, dpr, o);
  if (v.flash > 0) A.draw(c, u.type, X, y, s, dpr, Object.assign({}, o, { tint: '#fff', alpha: v.flash * .85 }));
  if (u.stun) { c.save(); c.translate(X, y - ((A.TOP[u.type] || 60) - 2) * s); c.scale(k, k); c.rotate(Math.sin(now * 3) * .12); fxProps(p => p.stars(0, 0)); c.restore(); }
  if (u.burn) { c.save(); c.translate(X + 13 * s * big, y - 2 * k); c.scale(k, k * (1 + Math.sin(now * 12 + v.ph) * .14)); fxProps(p => p.flame(0, 0, .8)); c.restore(); }
  if (u.crack) { c.save(); c.translate(X - 4 * s, y - 24 * s); c.scale(s * .62, s * .62); fxProps(p => p.cracks(0, 0, 1)); c.restore(); }
  if (u.shield) { c.save(); c.translate(X, y - 27 * s); c.scale(s, s); fxProps(p => p.bubble(0, 0, 33 * Math.max(1, big * .95))); c.restore(); }
  if (v.a > .5 && !v.clip && !B.ui.demo) pips(v, X, y - (A.TOP[u.type] || 60) * s - (u.stun ? 15 * k : 5 * k), F, can);
}
// Health: solid pips are what is left after the forecast, blinking ones are about to go.
function pips(v, X, Y, F, can) {
  const u = v.s, U = B.ui, pre = U.pre && !U.busy;
  let now1 = u.hp, end = u.hp;
  if (pre) { const d = U.pre.D.units.find(q => q.id === u.id); now1 = d ? d.hp : 0; end = now1; }
  if (F) { const f = F.units.find(q => q.id === u.id); end = f ? Math.min(now1, f.hp) : 0; }
  const bl = Math.sin(now * 9) > 0, good = u.side === 'w' ? '#8ff0a0' : u.side === 'o' ? '#e8dcc0' : '#ff6a55', n = u.max;
  if (n > 8) {
    const w = 74 * k, h = 11 * k; c.fillStyle = INK; c.fillRect(X - w / 2 - 2 * k, Y - h - 2 * k, w + 4 * k, h + 4 * k); c.fillStyle = '#3b2a30'; c.fillRect(X - w / 2, Y - h, w, h);
    c.fillStyle = bl ? '#fff' : good; c.fillRect(X - w / 2, Y - h, w * u.hp / n, h); c.fillStyle = bl ? '#ffb347' : good; c.fillRect(X - w / 2, Y - h, w * now1 / n, h); c.fillStyle = good; c.fillRect(X - w / 2, Y - h, w * end / n, h);
    label(X, Y - h / 2 + k, String(now1), 15 * k, '#fffbe0');
  } else {
    const w = 8.4 * k, h = 9 * k, g = 1.8 * k, x0 = X - (n * (w + g) - g) / 2;
    c.fillStyle = INK; c.fillRect(x0 - 2.2 * k, Y - h - 2.2 * k, n * (w + g) - g + 4.4 * k, h + 4.4 * k);
    for (let i = 0; i < n; i++) { c.fillStyle = i < end ? good : i < now1 ? (bl ? '#ffb347' : '#7a3a22') : i < u.hp ? (bl ? '#fff' : '#8a9aa0') : '#34474c'; c.fillRect(x0 + i * (w + g), Y - h, w, h); }
    if (u.armor) { c.save(); c.translate(x0 - 10 * k, Y - h / 2); c.scale(k, k); A.poly(c, [[-5, -6], [5, -6], [5, 1], [0, 7], [-5, 1]], '#c8d2d0', { s: 1, lw: 1.8 }); c.restore(); }
  }
  if (can && U.active !== u.id) { const b = Math.sin(now * 4) * 2 * k; A.poly(c, [[X - 6 * k, Y - 22 * k + b], [X + 6 * k, Y - 22 * k + b], [X, Y - 15 * k + b]], '#9fe4f6', { s: 0, lw: 2 * k }); }
}
// Arrows, badges and ghosts drawn over the units
function overlays(U, C, base, F) {
  const st = base;
  for (const u of UT.monsters(st)) {
    const it = u.intent; if (!it || u.stun) continue;
    const foc = U.focus === u.id; if (U.focus && !foc) continue;
    const X = px(u.x, u.y), Y = py(u.x, u.y), w = (foc ? 5.4 : 3.6) * k, col = foc ? '#fff' : '#ff6a50';
    const ts = UT.tilesOf(st, u, it);
    if ((it.dx || it.dy) && ts.length) {
      const [a, b] = it.k === 'beam' ? ts[ts.length - 1] : ts[0], TX = px(a, b), TY = py(a, b);
      if (it.k === 'lob' || it.k === 'egg') arrowTo(X, Y - 24 * k, TX, TY - 3 * k, it.k === 'egg' ? '#f5d98a' : col, w, true, 40 * k + Math.hypot(TX - X, TY - Y) * .16);
      else { const L = Math.hypot(TX - X, TY - Y), ux = (TX - X) / L, uy = (TY - Y) / L; arrowTo(X + ux * 20 * k, Y + uy * 20 * k, TX - ux * 12 * k, TY - uy * 12 * k, col, w, it.k === 'shot' || it.k === 'pull'); }
    }
    if (it.k === 'ward' && foc) for (const q of UT.monsters(st)) if (q !== u) arrowTo(X, Y - 20 * k, px(q.x, q.y), py(q.x, q.y) - 20 * k, '#9fe4f6', 3 * k, true);
  }
  // houses about to be hit
  if (F && st) for (let i = 0; i < 64; i++) if (st.T[i] === HOUSE && F.H[i] < st.H[i]) { const x = i % 8, y = i >> 3, X = px(x, y), Y = py(x, y) - (st.H[i] > 1 ? 74 : 56) * k + Math.sin(now * 5) * 2.5 * k; c.save(); c.translate(X, Y); c.scale(k, k); fxProps(p => p.boom(0, 0, 20, '#d8392b')); c.restore(); label(X, Y + k, '−' + (st.H[i] - F.H[i]), 19 * k, '#fff'); }
  const e = V.env;
  if (e && e.tiles) for (const [x, y] of e.tiles) { c.save(); c.translate(px(x, y), py(x, y) - 2 * k + Math.sin(now * 4 + x) * 2 * k); c.scale(k, k); if (e.k === 'lightning') fxProps(p => p.zap(0, 10, 26)); else { c.beginPath(); c.moveTo(-11, 0); c.quadraticCurveTo(-5.5, -8, 0, 0); c.quadraticCurveTo(5.5, 8, 11, 0); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#bff4ff'; c.lineWidth = 3.4; c.stroke(); } c.restore(); }
  if (e && e.k === 'gale') for (const [a, b] of [[1.5, 1.5], [5.5, 1.5], [1.5, 5.5], [5.5, 5.5]]) { const q = (now * .8 + a * .1) % 1, x = a + e.dx * (q - .5) * 1.4, y = b + e.dy * (q - .5) * 1.4; c.globalAlpha = Math.sin(q * Math.PI) * .85; arrowTo(px(x - e.dx * .7, y - e.dy * .7), py(x - e.dx * .7, y - e.dy * .7), px(x + e.dx * .7, y + e.dy * .7), py(x + e.dx * .7, y + e.dy * .7), '#e6fbff', 8 * k); c.globalAlpha = 1; }
  if (U.walkTo) { const v = V.units.get(U.active); if (v) { c.globalAlpha = .55; A.draw(c, v.s.type, px(U.walkTo[0], U.walkTo[1]), py(U.walkTo[0], U.walkTo[1]) + 6 * k, k * SPR, dpr, { flip: v.face < 0 }); c.globalAlpha = 1; } }
  // what the hovered card would do
  if (U.pre) {
    const D = U.pre.D;
    if (U.pre.user !== undefined) { const a = C.units.find(q => q.id === U.pre.user); if (a && (a.x !== U.pre.t.x || a.y !== U.pre.t.y)) arrowTo(px(a.x, a.y), py(a.x, a.y) - 26 * k, px(U.pre.t.x, U.pre.t.y), py(U.pre.t.x, U.pre.t.y) - 22 * k, '#ffe25a', 4 * k, true, U.pre.lob ? 50 * k : 0); }
    for (const u of C.units) {
      const d = D.units.find(q => q.id === u.id), gone = U.pre.dead[u.id], p = d || gone; if (!p) continue;
      const X = px(p.x, p.y), Y = py(p.x, p.y), moved = p.x !== u.x || p.y !== u.y;
      if (moved) { arrowTo(px(u.x, u.y), py(u.x, u.y) - 4 * k, X, Y - 4 * k, '#fff', 5 * k); c.globalAlpha = .62; A.draw(c, u.type, X, Y + 6 * k, k * SPR, dpr, { flip: u.side !== 'w' }); c.globalAlpha = 1; }
      if (gone) { c.save(); c.translate(X, Y - 24 * k); c.scale(k, k); if (gone.how === 'swept') fxProps(q => q.splash(0, 22, .8)); for (const [w, f] of [[11, INK], [6, u.side === 'w' ? '#ff6a50' : '#fff']]) { c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -12); c.lineTo(12, 12); c.moveTo(12, -12); c.lineTo(-12, 12); c.stroke(); } c.restore(); }
      else if (d.hp < u.hp) label(X + 22 * k, Y - 46 * k, '−' + (u.hp - d.hp), 22 * k, '#fff');
      if (d && d.stun && !u.stun) { c.save(); c.translate(X, Y - 66 * k); c.scale(k, k); fxProps(q => q.stars(0, 0)); c.restore(); }
      if (d && d.shield && !u.shield) { c.save(); c.globalAlpha = .7; c.translate(X, Y - 22 * k); c.scale(k, k); fxProps(q => q.bubble(0, 0, 33)); c.restore(); }
      if (d && d.burn && !u.burn) { c.save(); c.translate(X - 14 * k, Y); c.scale(k, k); fxProps(q => q.flame(0, 0, .8)); c.restore(); }
      if (d && d.crack && !u.crack) { c.save(); c.translate(X, Y - 24 * k); c.scale(k, k); fxProps(q => q.cracks(0, 0, .9)); c.restore(); }
    }
    for (const d of D.units) if (!C.units.some(q => q.id === d.id)) { c.globalAlpha = .62; A.draw(c, d.type, px(d.x, d.y), py(d.x, d.y) + 6 * k, k * SPR, dpr); c.globalAlpha = 1; }
    for (let i = 0; i < 64; i++) {
      const X = px(i % 8, i >> 3), Y = py(i % 8, i >> 3);
      if (D.SH[i] && !C.SH[i]) { c.save(); c.globalAlpha = .75; c.translate(X, Y - 18 * k); c.scale(k, k); fxProps(q => q.bubble(0, 0, 41)); c.restore(); }
      if (D.F[i] && !C.F[i]) { c.save(); c.globalAlpha = .75; c.translate(X, Y + 8 * k); c.scale(k, k); fxProps(q => q.flame(0, 0, .9)); c.restore(); }
      if (C.T[i] === HOUSE && D.H[i] < C.H[i]) label(X, Y - 30 * k, '−' + (C.H[i] - D.H[i]) + ' Beacon', 20 * k, '#ff8a6a');
    }
  }
}
})(typeof globalThis !== 'undefined' ? globalThis : window);
