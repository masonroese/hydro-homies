// Hydro Homies: the canvas. Sea, shore, units, telegraphs, previews and animation playback.
// The rules push events with a snapshot of the state after each one; this file plays them back.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART, { N, DIRS, GROUND, WATER, ROCK, HOUSE, REEDS, ix, on } = UT, TAU = Math.PI * 2, INK = A.INK;
const B = UT.BOARD = { speed: 1, calm: false };
// Units on the board are drawn at this share of their full size.
const SPR = .8;
// The bubble sprite (shown while something has a Bubble): three 104x112 frames, side by side. Its middle is at x 52 and its base at y 97.
const BUB = new Image(); BUB.src = 'src/sprites/buildings/shield.png';
// A soft sheen across the middle, on the sprite's own pixel grid: a faint glow with two slanted glints that drift a pixel a frame.
let sheen = null;
function sheenSheet() {
  if (sheen) return sheen;
  sheen = document.createElement('canvas'); sheen.width = 312; sheen.height = 112;
  const g = sheen.getContext('2d');
  for (let f = 0; f < 3; f++) for (let y = 22; y < 95; y++) for (let x = 9; x < 95; x++) {
    const d = Math.hypot((x - 52) / 40, (y - 60) / 34);
    // along and across the slant, measured from a point just up and left of the middle
    const p = (x - 46 - f) - (y - 55), q = (x - 46 - f) + (y - 55), bend = p * p / 260;
    let a = d < .55 ? .1 : d < .8 ? .07 : d < 1 ? .04 : 0;
    if (Math.abs(p) < 30 && Math.abs(q - bend) < 5 - Math.abs(p) / 9) a = .5;
    else if (Math.abs(p + 2) < 17 && Math.abs(q - bend - 13) < 2) a = .36;
    if (a) { g.fillStyle = `rgba(${a > .2 ? '236,255,253' : '140,236,232'},${a})`; g.fillRect(f * 104 + x, y, 1, 1); }
  }
  return sheen;
}
// Draw it with its base at (X, baseY), sx and sy canvas units to a sprite pixel. ph keeps neighbours out of step.
function bubble(X, baseY, sx, sy, ph) {
  if (!BUB.complete || !BUB.naturalWidth) { c.save(); c.translate(X, baseY - 39 * sy); c.scale(sx, sy); fxProps(p => p.bubble(0, 0, 40)); c.restore(); return; }
  const f = Math.floor(now / (.28 * (A.idleSlow || 1)) + (ph || 0)) % 3;
  // crisp pixels, unless it is being shrunk: then the thin outline would lose some
  c.save(); c.imageSmoothingEnabled = c.getTransform().a * sx < 1; for (const im of [sheenSheet(), BUB]) c.drawImage(im, f * 104, 0, 104, 112, X - 52 * sx, baseY - 97 * sy, 104 * sx, 112 * sy); c.restore();
}
// A bubble around a unit at (X, feetY), drawn at scale s. Its pixels match the unit's; only units wider than a tile get a bigger one.
function shieldAround(type, X, feetY, s, grow, ph) {
  const w = A.WIDE[type] || 1, g = s * A.pixelSize * (w > 1 ? Math.max(w, (A.TOP[type] || 60) / 84) : 1) * (grow || 1);
  bubble(X, feetY + 9 * s, g, g, ph);
}
let cv, c, W = 0, H = 0, dpr = 1, hw = 50, hh = 25, k = 1, ox = 0, oy = 0, now = 0, last = 0;
let V = null;                       // what is on screen right now
let ground = null, groundKey = '';
const parts = [], floats = [], fxs = [], tweens = [], swells = [];
let shake = 0, flashA = 0, flashC = '#fff';
B.ui = { active: null, hover: null, moves: null, targets: null, dim: null, pre: null, fc: null, C: null, focus: null, busy: false, lamp: null };   // lamp: {x, y, s} puts the lighthouse there instead of its corner
B.act = 0; B.lit = 1;

B.init = canvas => {
  cv = canvas; c = cv.getContext('2d');
  B.resize();
  requestAnimationFrame(loop);
  // keep animations finishing when the tab is in the background
  setInterval(() => { const t = performance.now(); if (t - last > 220) frame(t, true); }, 110);
};
let area = null;
const ROOM = 1.05;
B.setArea = a => { area = a; fit(); };
B.resize = () => {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  back = null; fit();
};
function fit() {
  const a = area || { x: 0, y: 60, w: W, h: H - 240 };
  // k sizes whatever stands on the board; tiles are ROOM bigger than that, so their outlines show around it.
  // Where the width is the limit (phones) the tiles fill it and the rest gives way instead.
  const fits = Math.max(14, Math.min(a.w / 16.3, a.h / 9.5));
  hw = Math.min(fits * ROOM, Math.max(14, a.w / 16.1)); hh = hw / 2; k = hw / (46 * ROOM);
  ox = a.x + a.w / 2; oy = a.y + (a.h - 9.5 * fits) / 2 + 1.45 * fits - 4 * (hw - fits) + hh;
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
  // the nearest house whose walls or roof are under the pointer: roofs stand in front of the tiles behind them
  let house = null, hd = -1; const bld = (B.ui.C && B.ui.C.bld) || {}, big = bld.tiles && bld.tiles.length > 1 ? bld.tiles : [];
  if (V) for (let i = 0; i < 64; i++) if (V.T[i] === HOUSE && (i >> 3) + i % 8 > hd) {
    const X = px(i % 8, i >> 3), Y = py(i % 8, i >> 3), tall = i === big[3] ? 150 : V.H[i] > 1 ? 70 : 52;
    if ((on(x, y) && ix(x, y) === i) || (Math.abs(mx - X) < 30 * k && my < Y && my > Y - tall * k)) { house = i; hd = (i >> 3) + i % 8; }
  }
  return { tile: on(x, y) ? [x, y] : null, body, house };
};

// ---------- view state
const look = u => ({ s: u, x: u.x, y: u.y, z: 0, a: 1, sx: 1, sy: 1, rot: 0, flash: 0, face: u.side === 'w' ? 1 : -1, ph: (u.id * 1.7) % TAU, clip: 0 });
function applySnap(s, keep) {
  if (!V) V = { units: new Map(), burrowTimes: new Map() };
  // Forget closed holes so a later spawn on the same tile opens afresh.
  for (const tile of V.burrowTimes.keys()) {
    if (!s.spawns.some(p => ix(p.x, p.y) === tile)) V.burrowTimes.delete(tile);
  }
  V.snap = s; V.T = s.T; V.H = s.H; V.F = s.F; V.SH = s.SH; V.K = s.K; V.spawns = s.spawns; V.env = s.env;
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
B.sync = C => { if (B.onCut) B.onCut(); tweens.length = swells.length = 0; V = null; parts.length = floats.length = fxs.length = 0; applySnap(UT.snap(C)); };
B.refresh = C => applySnap(UT.snap(C));
B.clear = () => { if (B.onCut) B.onCut(); V = null; tweens.length = 0; };

// ---------- tweening
const ease = t => 1 - (1 - t) * (1 - t), smooth = t => t * t * (3 - 2 * t);
function tween(ms, f) {
  return new Promise(res => { f(0); tweens.push({ t: 0, ms: Math.max(1, ms), f, res }); });
}
const wait = ms => tween(ms, () => {});
B.wait = wait;
// ease: 'in' (set off), 'out' (settle), 'line' (keep pace), default both, so a walk only eases at its ends
function moveTo(v, x, y, ms, hop, ease) {
  const x0 = v.x, y0 = v.y; if (x !== x0 || y !== y0) { const d = (x - x0) - (y - y0); if (d) v.face = d > 0 ? 1 : -1; }
  const E = ease === 'line' ? t => t : ease === 'in' ? t => t * t : ease === 'out' ? t => t * (2 - t) : t => t * t * (3 - 2 * t);
  return tween(ms, t => { const e = E(t); v.x = x0 + (x - x0) * e; v.y = y0 + (y - y0) * e; v.z = hop ? Math.sin(t * Math.PI) * hop * k : 0; });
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
    if (e.hop) { const p = e.path[e.path.length - 1]; snd('whoosh'); await moveTo(v, p[0], p[1], 480, 70); snd('step'); dust(p); return; }
    // a deliberate pace, so you can follow who went where
    const l = e.path.slice(1);
    for (let i = 0; i < l.length; i++) { snd('step'); await moveTo(v, l[i][0], l[i][1], 210, v.s.fly ? 0 : 7, l.length === 1 ? 'both' : !i ? 'in' : i === l.length - 1 ? 'out' : 'line'); }
  },
  async slide(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; const f = v.face; snd('slide'); if (Math.random() < .7) dust([v.x, v.y]); await moveTo(v, u.x, u.y, 170); v.face = f; },
  async dash(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; snd('whoosh'); const n = Math.abs(u.x - v.x) + Math.abs(u.y - v.y); if (n) { v.rot = v.face * .16; await moveTo(v, u.x, u.y, 110 + 80 * n); v.rot = 0; } },
  async hop(e) { const v = V.units.get(e.id), u = e.snap.units.find(q => q.id === e.id); if (!v || !u) return; snd('whoosh'); await moveTo(v, u.x, u.y, 460, 88); snd(e.big ? 'boom' : 'bump'); dust([u.x, u.y]); bang(e.big ? 8 : 4); },
  async swap(e) { const a = V.units.get(e.id), b = V.units.get(e.id2), ua = e.snap.units.find(q => q.id === e.id), ub = e.snap.units.find(q => q.id === e.id2); snd('whoosh'); await Promise.all([a && ua && moveTo(a, ua.x, ua.y, 420, 40), b && ub && moveTo(b, ub.x, ub.y, 420, 14)]); },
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
    if (v) await tween(340, t => { v.z = -t * 62 * k; v.clip = 1; v.rot = t * .6 * v.face; });
  },
  async house(e) {
    const [x, y] = at(e.x, e.y); snd('house'); bang(11, .28, '#e8452f');
    float(x, y - 60 * k, 'Beacon −' + (e.b || e.n), '#ff8a6a', 1);
    add(x, y - 18 * k, e.gone ? 26 : 12, { c: ['#efe6d0', '#c8452f', '#8f8577', '#ffd96a'], v: 230, r: 5.5 });
    add(x, y - 20 * k, 8, { c: 'rgba(90,86,80,.5)', v: 40, g: -50, r: 11, m: 1.3, grow: 1 });
    await wait(260);
  },
  async beacon(e) { snd('heal'); float(W / 2, 110, 'Beacon +' + e.n, '#ffe27a', 1); await wait(150); },
  async sail(e) {
    const v = V.units.get(e.id); if (!v) return; snd('splash');
    const [x, y] = at(v.x, v.y); add(x, y, 10, { up: 1, c: ['#e6fbff', '#8fd6d8'], v: 100, w: 34, r: 3.5 });
    await moveTo(v, e.x, e.y, 700, 0, 'both');
  },
  async wreck(e) { const [x, y] = at(e.x, e.y); snd('house'); bang(9, .2, '#e8452f'); float(x, y - 60 * k, 'Beacon −' + e.b, '#ff8a6a', 1); add(x, y - 10 * k, 20, { c: ['#8a5a34', '#c8452f', '#efe6d0', '#8fd6d8'], v: 220, r: 5 }); await wait(320); },
  async rock(e) { const [x, y] = at(e.x, e.y); snd('crack'); add(x, y - 14 * k, e.gone ? 16 : 7, { c: ['#8a948c', '#6b756e'], v: 150 }); await wait(70); },
  async shield(e) {
    const [x, y] = at(e.x, e.y), v = e.id != null && V.units.get(e.id); snd('shield');
    // the bubble starts wide and settles into place
    if (v) fx(300, t => { c.globalAlpha = 1 - t * .6; shieldAround(v.s.type, x, y + 6 * k, k * SPR, 1.4 - .4 * ease(t)); c.globalAlpha = 1; });
    else { const q = ix(e.x, e.y), C = B.ui.C, g = C && C.bld && C.bld.tiles, i = g && g.length > 1 && g.includes(q) ? g[3] : q, [X, Y] = at(i % 8, i >> 3); fx(300, t => { c.save(); c.globalAlpha = 1 - t * .6; c.translate(X, Y); c.scale(k, k); houseBubble(C, i, 1.4 - .4 * ease(t)); c.restore(); }); }
    await wait(140);
  },
  async unshield(e) { const [x, y] = at(e.x, e.y); snd('unshield'); add(x, y - 24 * k, 14, { c: ['#e6fbff', '#9fdcf0'], v: 190, r: 4 }); float(x, y - 60 * k, 'Blocked', '#9fe4f6'); bang(2); await wait(150); },
  async burn(e) { const [x, y] = at(e.x, e.y); snd('fire'); add(x, y - 18 * k, 10, { up: 1, c: ['#ff8a2a', '#ffd35a'], v: 110, g: -60, m: .6 }); await wait(70); },
  async fire(e) { const [x, y] = at(e.x, e.y); snd('fire'); add(x, y, 10, { up: 1, c: ['#f0652a', '#ffd35a'], v: 120, g: -50, w: 34 }); await wait(45); },
  async douse() { snd('splash'); await wait(120); },
  async stun(e) { const [x, y] = at(e.x, e.y); snd('stun'); float(x, y - 62 * k, 'Stunned', '#ffe25a'); await wait(130); },
  async crack(e) { const [x, y] = at(e.x, e.y); snd('crack'); float(x, y - 62 * k, 'Crack ' + e.n, '#ffd9a0'); add(x, y - 24 * k, 8, { c: ['#fffbe0', '#c8a06a'], v: 130 }); await wait(120); },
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
      else { const col = e.s === 'ball' ? '#4b5a60' : e.s === 'slime' ? '#9be36b' : '#a8e6c0'; A.dot(c, a, b, 7 * k, INK); A.dot(c, a, b, 5 * k, col); A.dot(c, a - 1.6 * k, b - 1.8 * k, 1.6 * k, '#fff'); }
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
    const seg = links(e);
    fx(420, t => { for (const [a, b] of seg) arc(a, b, t); });
    await wait(220);
  },
  async stuck(e) { const [x, y] = at(e.x, e.y); snd('splash'); float(x, y - 62 * k, 'Stuck ' + e.n, '#b8f08c'); add(x, y - 8 * k, 12, { c: ['#9be36b', '#5fae3c', '#d6ffb0'], v: 120, flat: .5 }); await wait(120); },
  async rage(e) {
    const v = V.units.get(e.id), [x, y] = at(e.x, e.y); snd('power'); float(x, y - 78 * k, '+1 damage', '#ff9a8a'); fx(420, t => ringFx(x, y, 16 + t * 52, '#ff7a5c', 1 - t));
    if (v) { v.s = Object.assign({}, v.s, { rage: e.n }); await tween(260, t => { const p = Math.sin(t * Math.PI); v.sx = 1 + p * .16; v.sy = 1 + p * .12; }); v.sx = v.sy = 1; }
  },
  async beam(e) {
    // ink and weed fly out along the line; everything else is a jolt
    if (e.s === 'ink' || e.s === 'weed') {
      const ink = e.s === 'ink', [x, y] = at(e.x, e.y), [X, Y] = at(...e.tiles[e.tiles.length - 1]), h = 22 * k, L = Math.hypot(X - x, Y - y) || 1; snd(ink ? 'splash' : 'whoosh');
      const f = fx(1e9, () => {}); let T = 0;
      f.draw = () => {
        const p = ink ? T : Math.sin(T * Math.PI), a = x + (X - x) * p, b = y - h + (Y - y + h * .7) * p;
        if (ink) for (let i = 0; i < 7; i++) { const q = Math.max(0, p - i * .07), w = Math.sin(i * 2.4) * 7 * k; A.dot(c, x + (X - x) * q, y - h + (Y - y + h * .7) * q + w, (9 - i) * k, i % 2 ? '#5a2f8c' : '#24143d'); }
        else for (const [w, col] of [[13, INK], [8, '#3f8f4a'], [2.5, '#9fdc7a']]) A.line(c, [[x, y - h], [(x + a) / 2, (y - h + b) / 2 - 30 * k * (L / 100 / k > 1 ? 1 : .6), a, b]], col, w * k);
      };
      await tween(ink ? 260 : 340, t => { T = t; }); f.m = 0; bang(3);
      for (const t of e.tiles) { const [p, q] = at(t[0], t[1]); add(p, q, 9, { c: ink ? ['#24143d', '#5a2f8c', '#9a6ad0'] : ['#3f8f4a', '#9fdc7a'], v: 150, flat: .6 }); }
      return;
    }
    snd('shock'); bang(3, .1, '#eaffb0'); const [x, y] = at(e.x, e.y); fx(280, t => { c.globalAlpha = 1 - t; for (const [a, b] of e.tiles) { const [p, q] = at(a, b); A.glow(c, p, q - 10 * k, 40 * k, 'rgba(220,255,120,.8)'); fxProps(z => { c.save(); c.translate(p, q); c.scale(k, k); z.zap(0, 4, 40); c.restore(); }); } c.globalAlpha = 1; }); await wait(190); },
  async strike(e) { const [x, y] = at(e.x, e.y); snd('strike'); bang(8, .4, '#eaf6ff'); fx(300, t => { const pts = [[x + 30 * k, -20]]; for (let i = 1; i < 7; i++) pts.push([x + 30 * k * (1 - i / 7) + Math.sin(i * 9.1 + x) * 16 * k, -20 + (y + 20) * i / 7]); pts.push([x, y]); c.globalAlpha = 1 - t; fxProps(z => z.bolt(pts, 7 * k)); A.glow(c, x, y, 80 * k, 'rgba(220,240,255,.9)'); c.globalAlpha = 1; }); add(x, y, 12, { c: ['#fffbe0', '#bfe8ee'], v: 200 }); await wait(210); },
  async boom(e) { const [x, y] = at(e.x, e.y); snd('boom'); bang(9, .16, '#ffd35a'); const r = 30 + e.n * 8; fx(300, t => { c.globalAlpha = 1 - t * t; fxProps(p => p.boom(x, y - 14 * k, r * (.5 + ease(t) * .9) * k)); c.globalAlpha = 1; }); add(x, y - 10 * k, 18, { c: ['#ff8a2a', '#ffd35a', '#4b4038'], v: 260 }); await wait(170); },
  async slam(e) { snd('boom'); bang(9); for (const [a, b] of e.tiles) { const [x, y] = at(a, b); add(x, y, 8, { c: ['#cfe9df', '#8fd6d8'], v: 180, up: 1 }); fx(300, t => ringFx(x, y, 8 + t * 46, '#ff8a6a', 1 - t)); } await wait(180); },
  // ultimates
  async trench(e) {
    const v = V.units.get(e.id);
    if (v) await tween(420, t => { v.rot = Math.sin(t * 40) * .07; v.sy = 1 + Math.sin(t * Math.PI) * .16; }); if (v) { v.rot = 0; v.sy = 1; }
    const d = ([a, b]) => v ? Math.abs(a - v.x) + Math.abs(b - v.y) : 0, l = e.tiles.slice().sort((a, b) => d(a) - d(b));
    for (const p of l) { const [x, y] = at(p[0], p[1]); snd('crack'); bang(10); add(x, y, 12, { up: 1, c: ['#5f4a34', '#8a6b4a', '#e6fbff', '#8fd6d8'], v: 260, w: 40, r: 5 }); fx(340, t => ringFx(x, y, 10 + t * 44, '#ff8a6a', 1 - t)); await wait(65); }
    snd('boom'); await wait(160);
  },
  async toll(e) { const v = V.units.get(e.id); snd('bell'); if (!v) return; const [x, y] = at(v.x, v.y); await tween(320, t => { v.rot = Math.sin(t * Math.PI * 4) * .2; }); v.rot = 0; bang(12, .2, '#ffe9b0'); snd('boom'); for (let i = 0; i < 3; i++) { fx(620, t => ringFx(x, y, 20 + t * 190, '#ffe27a', 1 - t)); await wait(110); } },
  async sting(e) { const v = V.units.get(e.id); snd('shock'); if (v) { const [x, y] = at(v.x, v.y); fx(320, t => ringFx(x, y, 14 + t * 70, '#ffb3dc', 1 - t)); await tween(170, t => { const p = Math.sin(t * Math.PI); v.sx = 1 + p * .25; v.sy = 1 - p * .12; }); } },
  async swing(e) { const v = V.units.get(e.id); if (v) { const p = lunge(v, e.x, e.y, 180, .5); await wait(85); snd('bump'); const [x, y] = at(e.x, e.y); fx(150, t => fxProps(z => z.hit(x, y - 22 * k, (12 + t * 10) * k))); await p; } },
  async act(e) { const v = V.units.get(e.id); if (v) { if (v.s.intent && v.s.intent.ult) { if (B.banner) B.banner(UT.E[v.s.type].ult.n, 'bad'); snd('foghorn'); await wait(900); } B.ui.acting = e.id; await tween(150, t => { v.z = Math.sin(t * Math.PI) * 9 * k; }); B.ui.acting = null; } },
  async gale(e) { snd('gale'); const d = (e.dx - e.dy) > 0 ? 1 : -1, v = (e.dx + e.dy) > 0 ? .5 : -.5, L = []; for (let i = 0; i < 24; i++) L.push([Math.random(), Math.random(), Math.random()]); fx(560, t => { for (const [a, b, q] of L) { const X = ox + (a - .5) * 15 * hw + d * (t - .5) * 460 * k, Y = oy + b * 8 * hw + v * (t - .5) * 460 * k; c.globalAlpha = Math.sin(t * Math.PI) * .8; A.line(c, [[X, Y], [X - d * (50 + q * 60) * k, Y - v * (50 + q * 60) * k]], '#f4fbf4', 2.4 * k); } c.globalAlpha = 1; }); await wait(260); },
  async whirl(e) { const [x, y] = at(e.x, e.y); snd('gale'); fx(480, t => { for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x, y, (1 - t * .6) * (30 + i * 26) * k, (1 - t * .6) * (15 + i * 13) * k, 0, t * 9 + i, t * 9 + i + 3.6); c.strokeStyle = `rgba(200,245,250,${1 - t})`; c.lineWidth = 4 * k; c.stroke(); } }); await wait(240); },
  async flood(e) { snd('splash'); bang(5); for (const [a, b] of e.tiles) { const [x, y] = at(a, b); add(x, y, 10, { up: 1, c: ['#e6fbff', '#8fd6d8'], v: 210, w: 40 }); } applySnap(e.snap, true); await wait(260); },
  async spawn(e) {
    const fromBurrow = V.spawns.some(p => p.x === e.x && p.y === e.y)
      && !e.snap.spawns.some(p => p.x === e.x && p.y === e.y);
    // out of a burrow: the ground cracks, cracks wider, then bursts with the monster inside the water
    const w = fromBurrow && groundswell.naturalWidth ? { x: e.x, y: e.y, f: 0, a: 1 } : null;
    if (w) { swells.push(w); snd('crack'); await tween(130, () => {}); w.f = 1; await tween(150, () => {}); if (!V) return; w.f = 2; }
    applySnap(e.snap, true); const v = V.units.get(e.id); if (!v) return; const [x, y] = at(e.x, e.y); if (v.s.side === 'o') { snd('bump'); await tween(160, t => { v.z = (1 - t) * 60 * k; }); dust([e.x, e.y]); return; } snd('spawn');
    add(x, y, 14, { up: 1, c: ['#5f4a34', '#8a6b4a'], v: 170, w: 30 }); await tween(w ? 300 : 230, t => { v.z = (1 - ease(t)) * -50 * k; v.clip = 1; }); v.clip = 0; v.z = 0;
    if (w) { w.f = 3; tween(520, t => { w.a = Math.min(1, (1 - t) * 2); }).then(() => { const i = swells.indexOf(w); if (i >= 0) swells.splice(i, 1); }); } },
  // a diver bursts out of the sea and lands on the shore
  async land(e) {
    applySnap(e.snap, true); const v = V.units.get(e.id); if (!v) return;
    const [a, b] = e.from, [X, Y] = at(a, b), wet = V.T[ix(a, b)] === WATER;
    v.leap = 1; v.face = (e.x - a) - (e.y - b) < 0 ? -1 : 1; snd(wet ? 'splash' : 'whoosh');
    add(X, Y, 26, { up: 1, c: ['#e6fbff', '#8fd6d8', '#bfe8ee'], v: 270, r: 4.5, w: 30, m: .8 });
    fx(460, t => { c.globalAlpha = 1 - t; fxProps(p => p.splash(X, Y + 2 * k, (.7 + t * .6) * k)); c.globalAlpha = 1; });
    fx(420, t => ringFx(X, Y, 12 + t * 44, '#8fe9f2', 1 - t));
    await tween(640, t => { v.x = a + (e.x - a) * t; v.y = b + (e.y - b) * t; v.z = ((t - 1) * 56 + Math.sin(t * Math.PI) * 104) * k; v.clip = v.z < 0 ? 1 : 0; });
    v.leap = 0; v.z = v.clip = 0; snd('bump'); dust([e.x, e.y]); const [x, y] = at(e.x, e.y); add(x, y, 8, { up: 1, c: ['#e6fbff', '#8fd6d8'], v: 110, w: 26 });
    await tween(150, t => { const p = Math.sin(t * Math.PI); v.sx = 1 + p * .16; v.sy = 1 - p * .16; }); },
  // the enemy slips a card into your pile: the interface shows it (B.onFoist in ui.js)
  async foist(e) { if (B.onFoist) await B.onFoist(e, at(e.x, e.y), tween); },
  // an omen left in your hand takes effect: the interface shows which (B.onFester in ui.js)
  async fester(e) { snd('no'); if (B.onFester) await B.onFester(e, tween); },
  async pay(e) { snd('coin'); if (B.onPay) B.onPay(); float(W / 2, 110, `−${e.n} pearls`, '#ff8a6a', 1); await wait(260); },
  async dimmed(e) { snd('house'); bang(5, .16, '#3b2a45'); float(W / 2, 110, 'Beacon −' + e.n, '#ff8a6a', 1); await wait(260); },
  // a played card that returns to your hand by way of the discard pile (B.onEcho in ui.js)
  async echo(e) { if (B.onEcho) await B.onEcho(e, tween); },
  // a new burrow: a wave crashes over the tile and leaves the ground cracked. A second passes between one and the next.
  async hole(e) {
    if (e.i) { await wait(BURROW_GAP); if (!V) return; }
    applySnap(e.snap, true); snd('wave'); const [x, y] = at(e.x, e.y);
    add(x, y, 16, { up: 1, c: ['#e6fbff', '#8fd6d8', '#54b9cf'], v: 190, w: 40 }); fx(420, t => ringFx(x, y, 12 + t * 46, '#8fe9f2', 1 - t)); await wait(260); },
  async dive(e) { const v = V.units.get(e.id), [x, y] = at(e.x, e.y); snd('spawn'); float(x, y - 66 * k, 'Goes under', '#ffe27a'); add(x, y, 12, { up: 1, c: V.T[ix(e.x, e.y)] === WATER ? ['#e6fbff', '#8fd6d8'] : ['#5f4a34', '#8a6b4a'], v: 150, w: 30 }); if (v) await tween(260, t => { v.z = -t * t * 62 * k; v.clip = 1; }); },
  async blocked(e) { const [x, y] = at(e.x, e.y); snd('bump'); bang(3); add(x, y, 10, { c: ['#5f4a34', '#8a6b4a'], v: 130 }); float(x, y - 66 * k, e.s || 'Burrow blocked', '#ffe27a'); await wait(170); },
  // an enemy has settled on its next attack: its marks and its place in the order show before the next one moves
  async intent(e) {
    const u = e.snap.units.find(q => q.id === e.id); if (!u || !u.intent || u.stun || u.side !== 'e') return;
    applySnap(e.snap); if (!aimed) { aimed = new Map(); turnNo = new Map(); }
    aimed.set(u.id, now); turnNo.set(u.id, aimed.size); snd('pick'); await wait(AIM_GAP);
  },
  async text(e) { const [x, y] = at(e.x, e.y); float(x, y - 74 * k, e.s, e.c === 'good' ? '#ffe27a' : e.c === 'bad' ? '#ff9a8a' : '#fffbe0'); await wait(120); },
  async xp(e) { const [x, y] = at(e.x, e.y); float(x, y - 88 * k, `+${e.n} XP`, '#9fe4f6'); await wait(60); },
  async enemyphase() { snd('horn'); if (B.banner) B.banner('The sea moves', 'bad'); await wait(420); },
  async newturn() { await wait(160); },
  async turn(e) { const b = e.snap.units.find(u => u.intent && u.intent.ult); snd(b ? 'foghorn' : 'turn'); if (B.banner) B.banner('Turn ' + e.n + (b ? ': ' + UT.E[b.type].ult.n : ''), b ? 'bad' : 'good'); await wait(120); },
  async shuffle() { snd('deal'); }
};
const dust = ([a, b]) => { const [x, y] = at(a, b); add(x, y, 4, { c: 'rgba(240,228,196,.7)', v: 60, g: -20, r: 5, m: .5, flat: .4, grow: .6 }); };
function ringFx(x, y, r, col, a) { c.save(); c.globalAlpha = Math.max(0, a); c.beginPath(); c.ellipse(x, y, r * k, r * .5 * k, 0, 0, TAU); c.lineWidth = 8 * k; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4 * k; c.strokeStyle = col; c.stroke(); c.restore(); }

let playing = null;
const BURROW_GAP = 1000;   // ms between one burrow opening and the next
const ENEMY_GAP = 1000;   // ms between one enemy's attack and the next, at normal animation speed
const AIM_GAP = 450;   // ms each enemy's next attack shows before the next enemy moves
let aimed = null;   // while a turn plays out: enemies whose next attack has been shown -> when
B.playing = () => !!playing;
B.play = log => {
  let acted = 0;   // enemies that have attacked so far in this log: each one after the first waits a beat, so you can follow them
  const run = async () => { for (const e of log) { if (!V) return; if (e.t === 'act' && acted++) { await wait(ENEMY_GAP); if (!V) return; } const f = ANIM[e.t]; if (f) await f(e); if (!V) return; applySnap(e.snap); for (const v of V.units.values()) { v.z = 0; v.sx = v.sy = v.a = 1; v.rot = 0; v.clip = 0; } } };
  const p = (playing || Promise.resolve()).then(run).finally(() => { if (playing === p) { playing = null; aimed = null; } });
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
// Load the paintings once so the title and battles share the same background art.
const paint = n => Object.assign(new Image(), { src: 'src/sprites/lighthouse/' + n + '.webp' });
const okIm = im => im.complete && im.naturalWidth;
const tower = paint('lighthouse'), darkTower = paint('lighthouse-dark');
const beams = [paint('beam-0'), paint('beam-1'), paint('beam-2')];
const crayonIsland = paint('crayon-island'), crayonWaves = paint('crayon-waves');

// The brush washes share a pivot at the tip. Crossfade a different wash on each sweep.
function drawBeaconLight(x, y, scale, strength) {
  // depth: 1 pointing straight at us, -1 straight out to sea. Perspective swells the beam as it comes round to the front.
  const angle = now * .5, sweep = Math.cos(angle), depth = Math.sin(angle), near = 1 / (1 - .45 * depth);
  const reach = Math.abs(sweep) * W * 1.1 * Math.max(1, near);
  const sweepsRight = sweep >= 0, pulse = .5 + .5 * Math.sin(now * (sweepsRight ? 2.1 : 3.2));
  const height = (120 + 80 * Math.abs(sweep)) * (1 + .07 * pulse) * near;
  const base = beams[0], accent = beams[sweepsRight ? 1 : 2];
  if (reach > 1 && okIm(base)) {
    const mix = okIm(accent) ? .10 + .78 * smooth(pulse) : 0;
    const alpha = (.16 + .46 * Math.min(1, strength)) * (1 + .3 * Math.min(0, depth)) * Math.min(1, reach / height) * c.globalAlpha;
    const x0 = -reach * 6 / 1440, y0 = -height * 270 / 478;
    c.save();
    c.translate(x, y);
    c.scale(sweepsRight ? 1 : -1, 1);
    c.rotate(.09 * Math.sin(angle));
    c.imageSmoothingEnabled = true;
    c.globalAlpha = alpha * (1 - mix);
    c.drawImage(base, x0, y0, reach, height);
    if (mix) {
      c.globalAlpha = alpha * mix;
      c.drawImage(accent, x0, y0, reach, height);
    }
    c.restore();
  }
  // The open end of the cone: a thin oval that rounds into a full disc of light as the beam swings past us.
  if (depth > 0) {
    c.save();
    c.translate(x, y); c.scale(sweepsRight ? 1 : -1, 1); c.rotate(.09 * depth); c.translate(reach * .86, 0);
    c.scale(height * .46 * depth, height * .46);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(255,240,190,.95)'); g.addColorStop(.45, 'rgba(255,222,130,.6)'); g.addColorStop(.8, 'rgba(255,205,95,.25)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    c.globalAlpha *= (.2 + .6 * Math.min(1, strength)) * depth * depth; c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill();
    c.restore();
  }
  // When the cone crosses edge-on, the lantern still gives a little soft light.
  const r = 10 * scale;
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, 'rgba(255,232,172,' + (.18 + .22 * Math.min(1, strength)) + ')');
  glow.addColorStop(1, 'rgba(255,232,172,0)');
  c.save();
  c.fillStyle = glow;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
function drawBackgroundWaves(hz) {
  const count = B.calm ? 16 : 34, textured = okIm(crayonWaves);
  const frameH = textured ? crayonWaves.naturalHeight / 3 : 0;
  c.save();
  const alpha = c.globalAlpha;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const f = i / count, y = hz + 8 + f * f * (H - hz), L = 14 + 46 * f;
    const x = ((i * 271 + now * (6 + 18 * f) + (i % 3) * 90) % (W + 160)) - 80;
    if (textured) {
      const bob = Math.sin(now * (1.2 + .4 * f) + i * 2.4) * (1 + 2 * f);
      const width = 2 * L, height = 1.7 * width * frameH / crayonWaves.naturalWidth;
      c.globalAlpha = alpha * (.38 + .33 * f) * (.9 + .1 * Math.cos(now * 1.5 + i * 1.7));
      c.drawImage(crayonWaves, 0, (i % 3) * frameH, crayonWaves.naturalWidth, frameH,
        x - L, y + bob - height / 2, width, height);
    } else {
      c.strokeStyle = 'rgba(200,235,230,' + (.08 + .1 * f) + ')';
      c.lineWidth = 1.2 + 1.6 * f;
      c.beginPath(); c.moveTo(x - L, y);
      c.quadraticCurveTo(x - L / 2, y - 5 * f - 2, x, y);
      c.quadraticCurveTo(x + L / 2, y - 5 * f - 2, x + L, y); c.stroke();
    }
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
  drawBackgroundWaves(hz);
  // the lighthouse: the run's health, always in sight, except in a battle with a lighthouse on the board itself
  const onBoard = B.ui.C && B.ui.C.bld && B.ui.C.bld.id === 'lighthouse';
  if (!onBoard) {
    const L = B.ui.lamp, lx = L ? L.x : Math.max(54, W * .09), ly = L ? L.y : hz + 14;
    const s = L ? L.s : Math.min(1.5, Math.max(.8, H / 620)), ls = B.lit;
    const portrait = ls > 0 ? tower : darkTower, painted = okIm(portrait);
    const h = 76 * s, w = painted ? h * portrait.naturalWidth / portrait.naturalHeight : 0;
    const left = lx - w / 2, top = ly - 12 * s - h;
    // The glowing window is at (150, 197) in the 298 x 768 painting.
    // The beam passes behind the tower on its way out to sea, and in front of it on its way past us.
    const front = Math.sin(now * .5) > 0, shine = () => { if (ls > 0) drawBeaconLight(painted ? left + w * 150 / 298 : lx, painted ? top + h * 197 / 768 : ly - 66 * s, s, ls); };
    if (!front) shine();
    if (okIm(crayonIsland)) {
      const width = 104 * s, height = width * crayonIsland.naturalHeight / crayonIsland.naturalWidth;
      // The shelf at the center begins a fifth of the way down the crayon art.
      c.save();
      c.imageSmoothingEnabled = true;
      c.drawImage(crayonIsland, lx - width / 2, ly - 12.8 * s - height * .2, width, height);
      c.restore();
    } else {
      c.fillStyle = A.shade(P.far, -.35); c.beginPath(); c.moveTo(lx - 80 * s, ly + 10); c.quadraticCurveTo(lx - 50 * s, ly - 22 * s, lx - 10 * s, ly - 20 * s); c.quadraticCurveTo(lx + 36 * s, ly - 18 * s, lx + 92 * s, ly + 10); c.fill();
    }
    if (painted) {
      c.save();
      c.imageSmoothingEnabled = true;
      c.drawImage(portrait, left, top, w, h);
      c.restore();
    }
    if (front) shine();
  }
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
      dia(g, X, Y, .985); g.strokeStyle = 'rgba(12,27,31,.42)'; g.lineWidth = Math.max(1.2, 1.5 * k); g.stroke();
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
// Inked harpoon points for enemy intents. The barbs follow the tangent at impact.
function intentTrail(x1, y1, x2, y2, kind, focus, lift = 0, ill) {
  const distance = Math.hypot(x2 - x1, y2 - y1);
  if (!distance) return;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - lift;
  const angle = Math.atan2(y2 - my, x2 - mx);
  const head = Math.min((focus ? 16 : 13) * k, distance * .47);
  const wide = (focus ? 5.1 : kind === 'beam' ? 4.6 : 3.7) * k;
  const color = ill ? focus ? '#dcb0ff' : '#ae62f0' : kind === 'egg' ? '#ecc46a' : kind === 'ward' ? '#76bdc6' : focus ? '#ffaf87' : '#f37358';
  const edge = ill ? '#f1ddff' : kind === 'egg' ? '#fff0b7' : kind === 'ward' ? '#d8f7f1' : '#ffe1b6';
  const shaft = new Path2D();
  shaft.moveTo(x1, y1);
  shaft.quadraticCurveTo(mx, my, x2 - Math.cos(angle) * head * .66, y2 - Math.sin(angle) * head * .66);
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round';
  if (['shot', 'pull', 'lob', 'egg', 'ward'].includes(kind)) {
    c.setLineDash([6 * k, 7 * k]); c.lineDashOffset = B.calm ? 0 : -now * 16 * k;
  }
  c.strokeStyle = INK; c.lineWidth = wide + 2.8 * k; c.stroke(shaft);
  c.strokeStyle = color; c.lineWidth = wide; c.stroke(shaft);
  c.strokeStyle = edge; c.lineWidth = wide * .26; c.stroke(shaft);
  c.setLineDash([]);
  c.translate(x2, y2); c.rotate(angle); c.scale(head, head);
  c.beginPath();
  c.moveTo(0, 0); c.lineTo(-.98, -.63); c.lineTo(-.78, -.21);
  c.lineTo(-1.18, 0); c.lineTo(-.78, .21); c.lineTo(-.98, .63); c.closePath();
  c.strokeStyle = INK; c.lineWidth = 2.8 * k / head; c.stroke();
  c.fillStyle = color; c.fill();
  c.beginPath(); c.moveTo(-.87, -.22); c.lineTo(-.18, 0); c.lineTo(-.92, .04); c.closePath();
  c.fillStyle = edge; c.fill();
  c.restore();
}

function windTrail(x1, y1, x2, y2, phase) {
  const length = Math.hypot(x2 - x1, y2 - y1) / k;
  if (!length) return;
  c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1)); c.scale(k, k);
  c.lineCap = c.lineJoin = 'round';
  const stream = new Path2D();
  stream.moveTo(0, 3); stream.bezierCurveTo(length * .21, -14, length * .43, 12, length * .65, 2);
  stream.quadraticCurveTo(length * .83, -7, length, 0);
  stream.moveTo(length - 11, -7); stream.lineTo(length, 0); stream.lineTo(length - 12, 6);
  c.strokeStyle = '#173a46'; c.lineWidth = 5.8; c.stroke(stream);
  c.strokeStyle = '#d3f6ed'; c.lineWidth = 2.8; c.stroke(stream);
  const wisps = new Path2D();
  wisps.moveTo(4, -4); wisps.quadraticCurveTo(length * .23, -14, length * .40, -6);
  wisps.moveTo(length * .31, 8);
  wisps.bezierCurveTo(length * .55, 17, length * .77, -1, length * .91, 6);
  c.strokeStyle = '#214754'; c.lineWidth = 3.7; c.stroke(wisps);
  c.strokeStyle = '#8dd6d1'; c.lineWidth = 1.7; c.stroke(wisps);
  for (let i = 0; i < 2; i++) {
    const t = (phase + i * .48) % 1;
    c.save();
    c.globalAlpha *= .45 + .55 * Math.sin(t * Math.PI);
    c.translate(length * (.13 + .69 * t), Math.sin(t * TAU + i * 2.1) * 5.5 + (i ? 3 : -3));
    c.rotate(Math.sin(t * TAU + i) * .85);
    c.scale(1, .62 + Math.abs(Math.cos(t * TAU + i)) * .38);
    A.poly(c, [[-5, 0], [-3, -2.5], [1, -3.5], [5.5, -2.5], [4, 1], [1, 3], [-2, 2]], i ? '#e6b96c' : '#afcd78', { lw: 1.8 });
    A.line(c, [[-5.7, 1.7], [-1.6, .4], [2.8, -1.7]], i ? '#806232' : '#536b42', 1.1);
    c.restore();
  }
  c.restore();
}
function label(x, y, s, size, fill, o) { c.font = `700 ${Math.round(size)}px "Work Sans", Arial, sans-serif`; c.textAlign = (o && o.align) || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * .26; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y); }

function draw() {
  numberTurns(B.ui);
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
  // mid-turn, the marks come from the moment being shown, and only for enemies that have got that far
  const st = !C ? null : live ? base : aimed ? Object.assign({}, C, V.snap) : null;
  for (const spawn of V.spawns) drawBurrow(spawn.x, spawn.y);
  for (const w of swells) if (w.f !== 2) drawSwell(w);
  // weather marks
  const e = V.env;
  if (e && e.tiles) for (const [x, y] of e.tiles) { const p = .5 + Math.sin(now * 4) * .2; if (e.k === 'lightning') { tileFill(x, y, `rgba(255,226,90,${.22 + p * .2})`, '#ffe25a', .86, 3); } else { tileFill(x, y, `rgba(70,190,210,${.2 + p * .25})`, '#8fe0ee', .86, 3); } }
  // where the active diver can go
  if (live && U.moves) for (const i of U.moves.keys()) { const x = i % 8, y = i >> 3; tileFill(x, y, V.T[i] === WATER ? 'rgba(120,200,255,.2)' : 'rgba(190,235,255,.42)', 'rgba(235,250,255,.75)', .84, 1.8); }
  // where a diver can surface, before the battle
  if (live && U.place) for (const [x, y] of U.place.spots) tileFill(x, y, 'rgba(190,235,255,.42)', 'rgba(235,250,255,.75)', .84, 1.8);
  // what the monsters will hit
  if (C) {
    // purple where the attack leaves a status or a card behind (UT.ill), over the red ones
    if (st) for (const [u, ill] of UT.monsters(st).map(u => [u, UT.ill(st, u)]).sort((a, b) => !!a[1] - !!b[1])) {
      const seen = live ? 1 : aimAlpha(u.id);
      if (!u.intent || u.stun || !seen) continue;
      const foc = live && U.focus === u.id, dim = live && U.focus && !foc;
      for (const [x, y] of UT.tilesOf(st, u, u.intent)) if (u.intent.d) { c.globalAlpha = dim ? .35 : seen; if (u.intent.ult) tileFill(x, y, `rgba(120,10,40,${.46 + Math.sin(now * 5) * .12})`, '#ffd35a', .92, 3.4); else tileFill(x, y, ill ? foc ? 'rgba(150,60,225,.6)' : 'rgba(150,60,225,.36)' : foc ? 'rgba(232,60,40,.55)' : 'rgba(232,60,40,.28)', foc ? '#fff' : ill ? '#c07aff' : '#f0543c', .9, foc ? 3.4 : 2.4); hatch(x, y, ill ? 'rgba(150,60,225,.42)' : 'rgba(232,60,40,.34)'); c.globalAlpha = 1; }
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
  // someone standing in reeds has half of them in front; floating monsters stay above them all
  for (let i = 0; i < 64; i++) if (V.T[i] === REEDS) L.push([i % 8 + (i >> 3) + .022, 3, i]);
  for (const v of V.units.values()) L.push([v.x + v.y + (v.s.fly && v.s.type !== 'kite' ? .024 : .02), 1, v]);
  for (const w of swells) if (w.f === 2) L.push([w.x + w.y + .03, 2, w]);   // the burst stands in front of what it throws up
  L.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const F = live && U.fc ? U.fc : null;
  seeThrough(C);
  for (const [, kind, q] of L) if (kind === 2) drawSwell(q); else if (kind === 3) {
    c.save(); c.translate(px(q % 8, q >> 3), py(q % 8, q >> 3)); c.scale(k, k); c.globalAlpha = thin[q];
    if (!terrain('reeds', q, true)) spr('v' + V.K[q], g => A.reeds(g, V.K[q], B.act, true));
    c.restore();
  } else if (kind) unit(q, live, F); else {
    const x = q % 8, y = q >> 3, X = px(x, y), Y = py(x, y), t = V.T[q];
    c.save(); c.translate(X, Y); c.scale(k, k); c.globalAlpha = thin[q];
    if (t === HOUSE) { if (F && F.H[q] < (base || C).H[q]) c.translate(Math.sin(now * 38) * .7, 0); if (!(C && C.bld && (C.bld.tiles || [C.bld.i]).includes(q) && (q !== (C.bld.tiles || [C.bld.i]).slice(-1)[0] || landmark(C.bld.id))) && !landmark(V.H[q] > 1 ? 'boarding' : 'cottage')) spr('h' + V.H[q] + V.K[q], g => A.house(g, V.H[q], V.K[q], B.act)); }
    else if (t === ROCK) {
      if (!terrain('rock', q, V.H[q] < 2)) spr('r' + V.H[q] + V.K[q], g => A.rock(g, V.H[q], V.K[q] % 3, B.act));
    } else if (t === REEDS) {
      if (!terrain('reeds', q, false)) spr('w' + V.K[q], g => A.reeds(g, V.K[q], B.act, false));
    } else if (V.K[q] === 9) spr('x', g => A.rubble(g));
    if (V.F[q]) for (const [a, b, s] of [[-14, -3, .62], [13, 0, .7], [0, 7, .85]]) { const f = 1 + Math.sin(now * 11 + a + q) * .13; fxProps(p => { c.save(); c.translate(a, b); c.scale(.9, f); c.globalAlpha = V.F[q] > 1 ? 1 : .65; p.flame(0, 0, s); c.restore(); }); }
    if (t === HOUSE && V.SH[q]) houseBubble(C, q);
    c.restore();
  }
  if (st) arrows(st, live ? U.focus : null, live);
  if (live) overlays(U, C, base, F);
  for (const f of fxs) { c.save(); f.draw(Math.min(1, f.l / f.m)); c.restore(); }
  for (const p of parts) { const q = p.l / p.m; c.globalAlpha = 1 - q * q; c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, p.r * (p.grow ? 1 + q * p.grow * 2 : 1 - q * .5), 0, TAU); c.fill(); } c.globalAlpha = 1;
  for (const f of floats) { const q = f.l / f.m; c.globalAlpha = q > .7 ? (1 - q) / .3 : 1; label(f.x, f.y - 34 * k * ease(q), f.s, (f.big ? 25 : 20) * Math.max(.8, k) * (q < .12 ? .6 + q * 4 : 1.08), f.col); } c.globalAlpha = 1;
  c.restore();
  rain();
  if (flashA > 0) { c.globalAlpha = flashA; c.fillStyle = flashC; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
}
// src/sprites/shock.png: the lightning between shocked things. 64x40 frames (striking, full, fading), leading down to the
// right in the top row and up to the right in the bottom one. ARC has the two ends of each row's bolt: x, y, x, y.
const shockSheet = new Image(); shockSheet.src = 'src/sprites/shock.png';
const ARC = [[10, 9, 55, 31], [10, 31, 55, 9]], PAD = 14, arcs = [];
// A frame laid out flat, for links that aren't one tile long: the ends keep their size and only the middle stretches.
function flatArc(f) {
  if (!arcs[f]) {
    const [x1, y1, x2, y2] = ARC[0], cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = Math.round(Math.hypot(x2 - x1, y2 - y1)) + PAD * 2; cv.height = 40;
    g.imageSmoothingEnabled = false; g.translate(PAD, 20); g.rotate(-Math.atan2(y2 - y1, x2 - x1));
    g.drawImage(shockSheet, f * 64, 0, 64, 40, -x1, -y1, 64, 40);
    arcs[f] = cv;
  }
  return arcs[f];
}
// The bolts of one shock: pairs of tiles, each reached tile with the one it was reached from.
function links(e) {
  const seg = [];
  for (let i = 1; i < e.tiles.length; i++) {
    let best = e.from ? e.from[i] : 0, bd = 1e9;
    if (!e.from) for (let j = 0; j < i; j++) { const d = Math.abs(e.tiles[i][0] - e.tiles[j][0]) + Math.abs(e.tiles[i][1] - e.tiles[j][1]); if (d < bd || (d === bd && j)) { bd = d; best = j; } }
    seg.push([e.tiles[best], e.tiles[i]]);
  }
  return seg;
}
// Lightning from the middle of one tile to the middle of another, t from 0 to 1 through the animation.
function arc([x1, y1], [x2, y2], t) {
  const a = px(x1, y1), b = py(x1, y1), p = px(x2, y2), q = py(x2, y2), dx = p - a, dy = q - b, f = t < .24 ? 0 : t < .7 ? 1 : 2;
  if (!shockSheet.complete || !shockSheet.naturalWidth) { c.globalAlpha = 1 - t * .5; fxProps(z => z.bolt([[a, b], [p, q]], 4 * k)); return; }
  c.save(); c.imageSmoothingEnabled = false; c.translate(a, b);
  if (Math.abs(Math.abs(dx) - hw) < 1 && Math.abs(Math.abs(dy) - hh) < 1) {
    const row = dy > 0 ? 0 : 1, [x1, y1, x2, y2] = ARC[row];
    c.scale(dx / (x2 - x1), dy / (y2 - y1)); c.drawImage(shockSheet, f * 64, row * 40, 64, 40, -x1, -y1, 64, 40);
  } else {
    const m = flatArc(f), z = hw / 45, len = Math.hypot(dx, dy) / z, w = m.width, e = Math.min(PAD + 10, PAD + len / 2), h = m.height;
    c.rotate(Math.atan2(dy, dx)); c.scale(z, z);
    c.drawImage(m, 0, 0, e, h, -PAD, -h / 2, e, h);
    c.drawImage(m, e, 0, w - e * 2, h, e - PAD, -h / 2, len + PAD * 2 - e * 2, h);
    c.drawImage(m, w - e, 0, e, h, len + PAD - e, -h / 2, e, h);
  }
  c.restore();
}
// src/sprites/groundswell.png: four 64x80 frames (cracks, wider cracks, burst, settling), the slab's top centred on (32, 57.5)
const groundswell = new Image(); groundswell.src = 'src/sprites/groundswell.png';
// Drawn as part of the board: the slab's top fills the tile's diamond and its thick sides are trimmed off. Once it starts to break
// up, stones and water may rise above the tile, but nothing hangs over the tiles in front.
function drawSwell(w) {
  const z = hw / 23.5, X = px(w.x, w.y), Y = py(w.x, w.y) + (V.T[ix(w.x, w.y)] === WATER ? 7 * k : 0), far = 70 * z;
  c.save(); c.imageSmoothingEnabled = false; c.globalAlpha *= w.a;
  c.save();
  if (w.f) { c.beginPath(); c.moveTo(X - far, Y - far); c.lineTo(X + far, Y - far); c.lineTo(X + far, Y); c.lineTo(X + hw, Y); c.lineTo(X, Y + hh); c.lineTo(X - hw, Y); c.lineTo(X - far, Y); c.closePath(); }
  else dia(c, X, Y, .985);
  c.clip(); c.drawImage(groundswell, w.f * 64, 0, 64, 80, X - 32.5 * z, Y - 57 * z, 64 * z, 80 * z); c.restore();
  if (!w.f) { dia(c, X, Y, .97); c.strokeStyle = 'rgba(12,27,31,.7)'; c.lineWidth = Math.max(1.2, 2 * k); c.lineJoin = 'round'; c.stroke(); }
  c.restore();
}
// A burrow is the groundswell's first frame, waiting; it fades in as the wave that brings it breaks.
// Houses, rocks and reeds standing in front of a burrow turn see-through, easing in and out, so no burrow is hidden behind one.
const thin = Array(64).fill(1), THIN = .42;
function seeThrough(C) {
  const front = new Set();
  for (const s of V.spawns) for (const [a, b] of [[1, 0], [0, 1], [1, 1]]) if (s.x + a < 8 && s.y + b < 8) {
    const i = ix(s.x + a, s.y + b); for (const j of C ? UT.grpOf(C, i) : [i]) front.add(j);
  }
  for (let i = 0; i < 64; i++) { const to = front.has(i) ? THIN : 1; thin[i] = Math.abs(to - thin[i]) < .01 ? to : thin[i] + (to - thin[i]) * .14; }
}
function drawBurrow(x, y) {
  const tile = ix(x, y);
  if (!groundswell.naturalWidth) { A.dot(c, px(x, y), py(x, y), 4 * k, '#221624', 2 * k); return; }
  if (!V.burrowTimes.has(tile)) V.burrowTimes.set(tile, now);
  drawSwell({ x, y, f: 0, a: Math.min(1, (now - V.burrowTimes.get(tile)) / .25) });
}

// terrain sprites, cached
const tc = new Map();
// Landmark sprites (src/sprites/buildings), with each one's footprint centre and footprint width in sprite pixels
// from footprints.json. A board tile is 92 units wide. A 2x2 landmark is drawn once, from its front tile, centred on its block.
// Ordinary houses are a cottage, or a two-storey boarding house while they can take two hits.
const BLDS = { lighthouse: [70, 157, 72], bar: [32, 56, 75], drydock: [35, 62, 75], cottage: [35, 50, 75], boarding: [35, 67, 75] }, bldIm = {};
// footprints.json is the source of truth when it loads (the numbers above are its last known values)
fetch('src/sprites/buildings/footprints.json').then(r => r.json()).then(j => { for (const id in j) if (j[id].anchor_px) BLDS[id] = [j[id].anchor_px[0], j[id].anchor_px[1], j[id].tile_width_px || 72]; }).catch(() => {});
function landmark(id) {
  let m = bldIm[id];
  if (!m) { m = bldIm[id] = new Image(); m.src = 'src/sprites/buildings/' + id + '.png'; }
  if (!m.complete || !m.naturalWidth) return false;
  const f = BLDS[id], s = 92 / f[2], dy = UT.BLD[id] && UT.BLD[id].big ? -23 * ROOM : 0; c.drawImage(m, -f[0] * s, dy - f[1] * s, m.naturalWidth * s, m.naturalHeight * s);
  return true;
}
for (const id in BLDS) (bldIm[id] = new Image()).src = 'src/sprites/buildings/' + id + '.png';   // ready before the first battle
// Terrain sheets have three variants and two rows, with the tile centred at (40, 44).
// The second row is either cracked rock or the reeds in front of a unit.
const terrainSheets = {};
for (const kind of ['rock', 'reeds']) terrainSheets[kind] = A.PAL.map((_, act) => {
  const im = new Image();
  im.src = 'src/sprites/terrain/' + kind + '-' + act + '.png';
  return im;
});
function terrain(kind, tile, lower) {
  const im = terrainSheets[kind][B.act], w = 80, h = 64, s = 92 / 72;
  if (!im || !im.complete || im.naturalWidth !== 3 * w || im.naturalHeight !== 2 * h) return false;
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(im, (V.K[tile] % 3) * w, lower ? h : 0, w, h, -40 * s, -44 * s, w * s, h * s);
  c.restore();
  return true;
}
// the bubble over a house tile, at the houses' own pixel size, or one big one over a 2x2 landmark (in tile units, origin at the tile centre)
function houseBubble(C, q, grow) {
  const t = C && C.bld && C.bld.tiles, p = 92 / 72 * (grow || 1);
  if (t && t.length > 1 && t.includes(q)) { if (q === t[3]) bubble(0, 22, p * 1.8, p * 2.5); }
  else bubble(0, 20, p, p, q * .37);
}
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
  const u = v.s, X = px(v.x, v.y), i = ix(Math.max(0, Math.min(7, Math.round(v.x))), Math.max(0, Math.min(7, Math.round(v.y)))), wet = V.T[i] === WATER && !v.leap, boat = u.type === 'boat', afloat = wet && u.type === 'buoy', sunk = wet && !u.fly && !boat && !afloat, art = boat && u.dx < 0 ? 'boat2' : u.type;
  const Y = py(v.x, v.y) + (wet ? 7 * k : 0) + 6 * k, big = A.WIDE[u.type] || 1, s = k * SPR;
  // a flyer over water hovers: it drifts up and down, easing in and out as it crosses the shoreline, and its shadow tightens as it rises
  v.hov = (v.hov || 0) + ((wet && u.fly && !v.clip && !B.calm ? 1 : 0) - (v.hov || 0)) * .1;
  const rise = v.hov * (5 + Math.sin(now * 2.8 + v.ph) * 5) * k, small = 1 - rise / k * .02;
  // a buoy afloat sits on its own drawn waves, so it casts no shadow
  if (!afloat) { c.globalAlpha = .3 * v.a; A.dot(c, X, Y - 2 * k, 23 * s * big * small, '#04141a', 10 * s * big * small); c.globalAlpha = 1; }
  const bob = 0, lift = u.fly ? 8 * s : 0;  // standing units hold still; idle animations come later
  const can = u.side === 'w' && live && !u.moved;
  const o = { flip: v.face < 0, sx: v.sx * (1 - bob * .012), sy: v.sy * (1 + bob * .02), rot: v.rot, alpha: v.a, sup: u.sup, frame: u.type === 'kite' && (wet || v.leap) ? 2 : A.idle ? A.idle(u.type, now, v.ph) : 0 };   // Kite glides, feet up, over water
  let y = Y - v.z - lift - rise;
  if ((boat || afloat) && !B.calm) { y += Math.sin(now * 1.7) * 2 * k; o.rot += Math.sin(now * 1.3) * .025; }   // it rides the swell
  if (sunk) { y += 24 * k; o.clip = -24 * k; }
  if (v.clip) o.clip = v.z;       // sinking or burrowing up
  if (u.side === 'o') o.flip = false;
  if (B.ui.focus === u.id || B.ui.acting === u.id) { A.glow(c, X, y - 28 * s, 60 * s * big, 'rgba(255,245,200,.5)'); }
  A.draw(c, art, X, y, s, dpr, o);
  if (v.flash > 0) A.draw(c, art, X, y, s, dpr, Object.assign({}, o, { tint: '#fff', alpha: v.flash * .85 }));
  if (u.stun) { c.save(); c.translate(X, y - ((A.TOP[u.type] || 60) - 2) * s); c.scale(k, k); c.rotate(Math.sin(now * 3) * .12); fxProps(p => p.stars(0, 0)); c.restore(); }
  if (u.burn) { c.save(); c.translate(X + 13 * s * big, y - 2 * k); c.scale(k, k * (1 + Math.sin(now * 12 + v.ph) * .14)); fxProps(p => p.flame(0, 0, .8)); c.restore(); }
  if (u.shield) shieldAround(u.type, X, y, s, 1, v.ph);
  if (v.a > .5 && !v.clip) faded(pips, v, X, y + rise - v.hov * 5 * k - (A.TOP[u.type] || 60) * s - (u.stun ? 15 * k : 5 * k), F, can);
}
// Health: solid pips are what is left after the forecast, blinking ones are about to go.
// Height of a unit's health bar above its tile point (as unit() places it), for previews drawn without the unit.
// a unit as the previewed card would leave it, on the board or underground
const after = (D, id) => D.units.find(q => q.id === id) || (D.under || []).find(q => q.id === id);
const v0lift = u => (A.TOP[u.type] || 60) * k * SPR + (u.fly ? 8 * k * SPR : 0) + (u.stun ? 15 * k : 5 * k);
// Which monster acts when: unit id -> 1, 2, 3... Worked out between actions and left alone while they play,
// so the numbers don't shuffle down as monsters take their turns.
let turnNo = new Map();
function numberTurns(U) {
  if (U.busy || !U.C) return;
  turnNo = new Map(UT.monsters(U.C).filter(m => m.intent && !m.stun).sort((a, b) => a.n - b.n).map((m, i) => [m.id, i + 1]));
}
function orderBadge(cx, cy, n) {
  const z = Math.max(.8, k);
  A.dot(c, cx, cy, 10.5 * z, INK); A.dot(c, cx, cy, 8.6 * z, '#d8392b');
  c.save(); c.font = `700 ${Math.round(15 * z)}px "Work Sans", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fffbe0'; c.fillText(n, cx, cy + z); c.restore();
}
// Half the width of a unit's health bar, for placing badges beside it.
const barHalf = n => n > 8 ? 37 * k : (n * 10.2 - 1.8) * k / 2;
// The badges just right of the health bar (cx, cy is the centre of one): Cracked, Stuck, and how much harder a Bull Shark hits, each with its number.
const BADGE = {
  crack: ['#ffd35a', [[[0, 0], [1.5, -2.5], [.5, -4.5]], [[0, 0], [-3, -1.5], [-4.5, -3.5]], [[0, 0], [3.5, 1.5]], [[0, 0], [-1.5, 3], [-3.5, 4]], [[0, 0], [1.5, 4.5]]]],
  stuck: ['#9be36b', [[[-4.2, -2.6], [4.2, -2.6]], [[-2.6, -2.6], [-2.6, 2]], [[.4, -2.6], [.4, 4.2]], [[3, -2.6], [3, .8]]]],
  rage: ['#ff7a5c', [[[0, 4.2], [0, -4]], [[-3.2, -.6], [0, -4.2], [3.2, -.6]]]]
};
function badge(kind, cx, cy, n) {
  const [col, lines] = BADGE[kind];
  label(cx + (n > 9 ? 17.5 : 13.5) * k, cy + k, String(n), 14 * k, col);
  c.save(); c.translate(cx, cy); c.scale(k, k);
  c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
  c.beginPath(); c.arc(0, 0, 6.2, 0, Math.PI * 2); c.fillStyle = col; c.fill();
  c.strokeStyle = INK; c.lineWidth = 1.5; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const l of lines) { c.beginPath(); c.moveTo(l[0][0], l[0][1]); for (const [a, b] of l.slice(1)) c.lineTo(a, b); c.stroke(); }
  c.restore();
}
// Health bars and their badges are drawn on a small side canvas, then laid down in one go slightly see-through, so the board
// shows behind them evenly. The unit being pointed at keeps a solid one.
let barCv = null;
function faded(draw, v, X, Y, F, can) {
  const U = B.ui, u = v.s;
  if (U.focus === u.id || (U.hover && U.hover[0] === u.x && U.hover[1] === u.y)) return draw(v, X, Y, F, can);
  const w = 210 * k, up = 46 * Math.max(.8, k), h = up + 10 * k, m = c;
  barCv = barCv || document.createElement('canvas');
  const cw = Math.ceil(w * dpr), ch = Math.ceil(h * dpr), L = Math.round((X - w / 2) * dpr) / dpr, T = Math.round((Y - up) * dpr) / dpr;
  if (barCv.width !== cw || barCv.height !== ch) { barCv.width = cw; barCv.height = ch; }
  c = barCv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(dpr, 0, 0, dpr, -L * dpr, -T * dpr);
  try { draw(v, X, Y, F, can); } finally { c = m; }
  c.save(); c.globalAlpha = .68; c.drawImage(barCv, L, T, cw / dpr, ch / dpr); c.restore();
}
function pips(v, X, Y, F, can) {
  const u = v.s, U = B.ui, pre = U.pre && !U.busy;
  let now1 = u.hp, end = u.hp;
  if (pre) { const d = after(U.pre.D, u.id); now1 = d ? d.hp : 0; end = now1; }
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
  let bx = X + barHalf(n) + 11 * k;
  for (const b in BADGE) if (u[b]) { badge(b, bx, Y - 4.5 * k, u[b]); bx += (u[b] > 9 ? 35 : 28) * k; }
  if (turnNo.has(u.id)) {
    if (u.intent && !u.stun) orderBadge(X, Y - (n > 8 ? 13 : 11) * k - 11 * Math.max(.8, k), turnNo.get(u.id));
    else if (U.busy) turnNo.delete(u.id);   // it has had its go
  }
  if (can && U.active !== u.id) { const b = Math.sin(now * 4) * 2 * k; A.poly(c, [[X - 6 * k, Y - 22 * k + b], [X + 6 * k, Y - 22 * k + b], [X, Y - 15 * k + b]], '#9fe4f6', { s: 0, lw: 2 * k }); }
}
// A house's health, shown only when something is about to take some: now in C, after the picked card in D, after the turn in F.
function houseBar(C, i, D, F) {
  const n = C.H[i], now1 = Math.max(0, D.H[i]), end = F ? Math.min(now1, Math.max(0, F.H[i])) : now1, bl = Math.sin(now * 9) > 0;
  const z = Math.max(.8, k), w = 12 * z, h = 11 * z, g = 2 * z, X = px(i % 8, i >> 3), Y = py(i % 8, i >> 3) - (n > 1 ? 80 : 62) * k, x0 = X - (n * (w + g) - g) / 2;
  c.fillStyle = INK; c.fillRect(x0 - 2.6 * z, Y - h - 2.6 * z, n * (w + g) - g + 5.2 * z, h + 5.2 * z);
  for (let j = 0; j < n; j++) { c.fillStyle = j < end ? '#8ff0a0' : j < now1 ? (bl ? '#ffb347' : '#7a3a22') : (bl ? '#fff' : '#8a9aa0'); c.fillRect(x0 + j * (w + g), Y - h, w, h); }
}
const aimAlpha = id => aimed && aimed.has(id) ? Math.min(1, .15 + (now - aimed.get(id)) * 5) : 0;
// Which way each enemy will strike
function arrows(st, focus, live) {
  for (const u of UT.monsters(st)) {
    const it = u.intent, seen = live ? 1 : aimAlpha(u.id); if (!it || u.stun || !seen) continue;
    const foc = focus === u.id; if (focus && !foc) continue;
    c.globalAlpha = seen;
    const X = px(u.x, u.y), Y = py(u.x, u.y);
    const ts = UT.tilesOf(st, u, it), ill = UT.ill(st, u);
    if ((it.dx || it.dy) && ts.length && !it.ult) {
      const [a, b] = it.k === 'beam' ? ts[ts.length - 1] : ts[0], TX = px(a, b), TY = py(a, b);
      if (it.k === 'lob' || it.k === 'egg') intentTrail(X, Y - 24 * k, TX, TY - 3 * k, it.k, foc, 54 * k + Math.hypot(TX - X, TY - Y) * .21, ill);
      else {
        const L = Math.hypot(TX - X, TY - Y);
        if (!L) continue;
        const ux = (TX - X) / L, uy = (TY - Y) / L;
        intentTrail(X + ux * 20 * k, Y + uy * 20 * k, TX - ux * 12 * k, TY - uy * 12 * k, it.k, foc, 0, ill);
      }
    }
    if (it.k === 'ward' && foc) for (const q of UT.monsters(st)) if (q !== u) intentTrail(X, Y - 20 * k, px(q.x, q.y), py(q.x, q.y) - 20 * k, 'ward', false);
  }
  c.globalAlpha = 1;
}
// Badges and ghosts drawn over the units
function overlays(U, C, base, F) {
  const st = base;
  // what a house is about to lose, only while it is pointed at or tapped (it trembles either way)
  const i = U.house == null ? -1 : UT.grpOf(C, U.house).slice(-1)[0];
  if (F && C && i >= 0 && C.T[i] === HOUSE && F.H[i] < C.H[i]) houseBar(C, i, st, F);
  const e = V.env;
  if (e && e.tiles) for (const [x, y] of e.tiles) { c.save(); c.translate(px(x, y), py(x, y) - 2 * k + Math.sin(now * 4 + x) * 2 * k); c.scale(k, k); if (e.k === 'lightning') fxProps(p => p.zap(0, 10, 26)); else { c.beginPath(); c.moveTo(-11, 0); c.quadraticCurveTo(-5.5, -8, 0, 0); c.quadraticCurveTo(5.5, 8, 11, 0); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#bff4ff'; c.lineWidth = 3.4; c.stroke(); } c.restore(); }
  if (e?.k === 'gale') {
    c.globalAlpha = .84;
    for (const [a, b] of [[1.5, 1.5], [5.5, 1.5], [1.5, 5.5], [5.5, 5.5]]) {
      const phase = (a * .17 + b * .21 + (B.calm ? 0 : now * .75)) % 1;
      const drift = B.calm ? 0 : Math.sin(phase * TAU) * .19;
      const x = a + e.dx * drift, y = b + e.dy * drift;
      windTrail(px(x - e.dx * .62, y - e.dy * .62), py(x - e.dx * .62, y - e.dy * .62),
        px(x + e.dx * .62, y + e.dy * .62), py(x + e.dx * .62, y + e.dy * .62), phase);
    }
    c.globalAlpha = 1;
  }
  // where the boat is headed, while it is your turn
  const bt = C && !U.busy && UT.boatNext(C);
  if (bt && !bt.wait) { const a = .3, d = bt.b.dx, by = 8 * k; c.globalAlpha = .9; arrowTo(px(bt.b.x + d * a, bt.y), py(bt.b.x + d * a, bt.y) + by, px(bt.x + d * .1, bt.y), py(bt.x + d * .1, bt.y) + by, bt.foe ? '#ffb347' : '#e6fbff', 5 * k); c.globalAlpha = 1; }
  if (U.walkTo) { const v = V.units.get(U.active); if (v) { c.globalAlpha = .55; A.draw(c, v.s.type, px(U.walkTo[0], U.walkTo[1]), py(U.walkTo[0], U.walkTo[1]) + 6 * k, k * SPR, dpr, { flip: v.face < 0 }); c.globalAlpha = 1; } }
  // where the picked card's shock would go: the same lightning, over and over
  // (a whole bolt nearly all the time, with a quick flicker, so the path can always be read)
  if (U.zaps) { const q = now % 1, t = B.calm || (q > .08 && q < .9) ? .5 : q < .5 ? 0 : .9; for (const e of U.zaps) for (const [a, b] of links(e)) arc(a, b, t); }
  c.globalAlpha = 1;
  // divers waiting on their chosen tiles, and the next one over the tile being pointed at
  if (U.place) for (const p of U.place.picks) { c.globalAlpha = p.set ? .9 : .55; A.draw(c, p.type, px(p.x, p.y), py(p.x, p.y) + 6 * k, k * SPR, dpr, {}); c.globalAlpha = 1; }
  // what the hovered card would do
  if (U.pre) {
    const D = U.pre.D;
    if (U.pre.user !== undefined && !U.zaps) { const a = C.units.find(q => q.id === U.pre.user); if (a && (a.x !== U.pre.t.x || a.y !== U.pre.t.y)) arrowTo(px(a.x, a.y), py(a.x, a.y) - 26 * k, px(U.pre.t.x, U.pre.t.y), py(U.pre.t.x, U.pre.t.y) - 22 * k, '#ffe25a', 4 * k, true, U.pre.lob ? 50 * k : 0); }
    for (const u of C.units) {
      const d = after(D, u.id), gone = U.pre.dead[u.id], p = d || gone; if (!p) continue;
      const X = px(p.x, p.y), Y = py(p.x, p.y), moved = p.x !== u.x || p.y !== u.y;
      if (moved) { arrowTo(px(u.x, u.y), py(u.x, u.y) - 4 * k, X, Y - 4 * k, '#fff', 5 * k); c.globalAlpha = .62; A.draw(c, u.type, X, Y + 6 * k, k * SPR, dpr, { flip: u.side !== 'w', sup: u.sup }); c.globalAlpha = 1; }
      if (gone) { c.save(); c.translate(X, Y - 24 * k); c.scale(k, k); if (gone.how === 'swept') fxProps(q => q.splash(0, 22, .8)); for (const [w, f] of [[11, INK], [6, u.side === 'w' ? '#ff6a50' : '#fff']]) { c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-12, -12); c.lineTo(12, 12); c.moveTo(12, -12); c.lineTo(-12, 12); c.stroke(); } c.restore(); }
      else if (d.hp < u.hp) label(X + 22 * k, Y - 46 * k, '−' + (u.hp - d.hp), 22 * k, '#fff');
      if (d && D.under && D.under.includes(d)) label(X, Y + 4 * k, 'Goes under', 15 * k, '#ffe27a');
      if (d && d.stun && !u.stun) { c.save(); c.translate(X, Y - 66 * k); c.scale(k, k); fxProps(q => q.stars(0, 0)); c.restore(); }
      if (d && d.shield && !u.shield) { c.save(); c.globalAlpha = .7; shieldAround(u.type, X, Y + 6 * k, k * SPR); c.restore(); }
      if (d && d.burn && !u.burn) { c.save(); c.translate(X - 14 * k, Y); c.scale(k, k); fxProps(q => q.flame(0, 0, .8)); c.restore(); }
      if (d && d.crack > (u.crack || 0)) { c.save(); c.globalAlpha = .55 + Math.sin(now * 6) * .3; badge('crack', X + barHalf(u.max) + 11 * k, Y + 6 * k - v0lift(u) - 4.5 * k, d.crack); c.restore(); }
    }
    for (const d of D.units) if (!C.units.some(q => q.id === d.id)) { c.globalAlpha = .62; A.draw(c, d.type, px(d.x, d.y), py(d.x, d.y) + 6 * k, k * SPR, dpr, { sup: d.sup }); c.globalAlpha = 1; }
    for (let i = 0; i < 64; i++) {
      const X = px(i % 8, i >> 3), Y = py(i % 8, i >> 3);
      if (D.SH[i] && !C.SH[i]) { c.save(); c.globalAlpha = .75; c.translate(X, Y); c.scale(k, k); houseBubble(C, i); c.restore(); }
      if (D.F[i] && !C.F[i]) { c.save(); c.globalAlpha = .75; c.translate(X, Y + 8 * k); c.scale(k, k); fxProps(q => q.flame(0, 0, .9)); c.restore(); }
      // a house the card would hit: its health blinks, as a monster's does (one bar for a big landmark)
      if (C.T[i] === HOUSE && D.H[i] < C.H[i] && UT.grpOf(C, i).slice(-1)[0] === i) houseBar(C, i, D, F);
    }
  }
}
})(typeof globalThis !== 'undefined' ? globalThis : window);
