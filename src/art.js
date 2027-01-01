// Hydro Homies: every sprite, drawn in code. Units are roughly 60 wide and 70 tall with the
// origin between the feet. Sprites are rasterized on a fixed pixel grid and cached.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART = {};
const INK = '#0c1b1f', TAU = Math.PI * 2;
A.INK = INK;

// ---------- cel shading: a flat fill, a shadow on the lower right, a light on the upper left
const EL = (c, x, y, rx, ry, r) => { r = r || 0; c.moveTo(x + rx * Math.cos(r), y + rx * Math.sin(r)); c.ellipse(x, y, rx, ry === undefined ? rx : ry, r, 0, TAU); };
function vol(c, path, base, o) {
  o = o || {};
  const s = o.s === undefined ? 4 : o.s;
  c.save();
  c.beginPath(); path(c); c.fillStyle = base; c.fill(); c.clip();
  const cut = (dx, dy, f) => { c.save(); c.beginPath(); c.rect(-300, -300, 600, 600); c.translate(dx, dy); path(c); c.restore(); c.fillStyle = f; c.fill('evenodd'); };
  if (s) { cut(-s, -s * 1.1, o.dark || 'rgba(4,16,40,.34)'); cut(s * .55, s * .6, o.light || 'rgba(255,255,255,.26)'); }
  c.restore();
  if (o.lw !== 0) { c.beginPath(); path(c); c.lineWidth = o.lw || 2.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
}
const ell = (c, x, y, rx, ry, f, o) => vol(c, p => EL(p, x, y, rx, ry, (o || {}).r), f, o);
const poly = (c, pts, f, o) => vol(c, p => { pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); p.closePath(); }, f, o);
const shape = (c, f, path, o) => vol(c, path, f, o);
const dot = (c, x, y, r, f, ry) => { c.beginPath(); c.ellipse(x, y, r, ry || r, 0, 0, TAU); c.fillStyle = f; c.fill(); };
const line = (c, pts, col, w) => { c.beginPath(); pts.forEach((q, i) => i ? (q.length === 4 ? c.quadraticCurveTo(...q) : q.length === 6 ? c.bezierCurveTo(...q) : c.lineTo(...q)) : c.moveTo(...q)); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const tube = (c, pts, col, w) => { line(c, pts, INK, w + 4.6); line(c, pts, col, w); c.save(); c.translate(-w * .16, -w * .18); line(c, pts, 'rgba(255,255,255,.25)', w * .32); c.restore(); };
const glow = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
const eye = (c, x, y, r, o) => { o = o || {}; dot(c, x, y, r + 1.6, INK); dot(c, x, y, r, o.w || '#fff8dc'); dot(c, x + (o.dx === undefined ? r * .3 : o.dx), y + r * .12, r * .52, INK); dot(c, x - r * .15, y - r * .35, r * .2, '#fff'); };
const teeth = (c, x, y, n, w, h, f) => { c.beginPath(); for (let i = 0; i < n; i++) { c.moveTo(x + i * w, y); c.lineTo(x + i * w + w / 2, y + h); c.lineTo(x + (i + 1) * w, y); } c.fillStyle = f || '#fdf6de'; c.fill(); };
Object.assign(A, { vol, ell, poly, dot, line, tube, glow, shape, eye, EL });

// ---------- divers: brass helmets, canvas suits, one strong accent each
function diver(c, o) {
  const suit = o.suit, brass = o.brass || '#d99a2b', acc = o.acc;
  if (o.back) o.back(c);
  // legs and boots
  poly(c, [[-13, -20], [-3, -20], [-4, -6], [-14, -6]], suit, { s: 2.5 });
  poly(c, [[4, -20], [14, -20], [15, -6], [5, -6]], suit, { s: 2.5 });
  shape(c, '#5b4a3c', p => { p.moveTo(-17, 0); p.lineTo(-17, -5); p.quadraticCurveTo(-15, -9, -9, -9); p.lineTo(-3, -9); p.lineTo(-3, 0); p.closePath(); }, { s: 2.5 });
  shape(c, '#5b4a3c', p => { p.moveTo(3, 0); p.lineTo(3, -9); p.lineTo(10, -9); p.quadraticCurveTo(19, -9, 20, -4); p.lineTo(20, 0); p.closePath(); }, { s: 2.5 });
  if (o.behindArm) o.behindArm(c);
  // body
  shape(c, suit, p => { p.moveTo(-17, -17); p.quadraticCurveTo(-21, -36, -13, -43); p.lineTo(13, -43); p.quadraticCurveTo(21, -36, 17, -17); p.quadraticCurveTo(0, -11, -17, -17); p.closePath(); }, { s: 5 });
  line(c, [[-17.5, -23], [0, -18, 17.5, -23]], INK, 6.4); line(c, [[-17, -23], [0, -18, 17, -23]], acc, 3.2);
  dot(c, 0, -20.6, 3.6, INK); dot(c, 0, -20.6, 2.2, brass);
  if (o.belly) o.belly(c);
  // collar
  shape(c, brass, p => { EL(p, 0, -42, 17, 6.5); }, { s: 3 });
  for (const x of [-11, -4, 4, 11]) dot(c, x, -39.5 + Math.abs(x) * -.12, 1.3, INK);
  // helmet
  if (o.hat0) o.hat0(c);
  ell(c, 0, -56, 18, 17, brass, { s: 5.5 });
  dot(c, -11.5, -55, 4.2, INK, 5); dot(c, -11.5, -55, 2.6, '#2f5a60', 3.4);
  ell(c, 5, -55, 10.4, 10.4, '#8f5f17', { s: 2 });
  dot(c, 5, -55, 7.8, '#0f3a40');
  const g = c.createRadialGradient(4, -56, 1, 5, -55, 8); g.addColorStop(0, o.eye || '#fff3b0'); g.addColorStop(.55, o.eye2 || '#f6b73c'); g.addColorStop(1, '#7a3b12');
  dot(c, 5, -55, 6.6, g);
  line(c, [[5, -62], [5, -48]], '#6d4711', 1.6); line(c, [[-2, -55], [12, -55]], '#6d4711', 1.6);
  dot(c, 1.6, -58.6, 1.7, 'rgba(255,255,255,.95)');
  if (o.hat) o.hat(c);
  if (o.front) o.front(c);
}
const arm = (c, pts, col, gl, gx, gy, r) => { tube(c, pts, col, 7.5); ell(c, gx, gy, r || 6, r || 6, gl, { s: 2 }); };
const W = {
  bosun(c) {
    diver(c, { suit: '#b9402f', acc: '#f4e3b8',
      behindArm: c => arm(c, [[-14, -37], [-25, -34, -26, -24]], '#b9402f', '#d99a2b', -27, -19, 9.5),
      front: c => { arm(c, [[15, -37], [27, -35, 27, -25]], '#b9402f', '#d99a2b', 28, -20, 10.5); for (const y of [-24, -19, -14]) line(c, [[33, y], [37.6, y + .6]], INK, 1.8); },
      hat: c => { shape(c, '#f4e3b8', p => { p.moveTo(-9, -71); p.lineTo(9, -71); p.lineTo(7, -77); p.lineTo(-7, -77); p.closePath(); }, { s: 2 }); } });
  },
  harpooner(c) {
    diver(c, { suit: '#e0b23a', acc: '#22343a', brass: '#c9c2a6', eye: '#e9fff6', eye2: '#5fd0c0',
      behindArm: c => arm(c, [[-14, -37], [-22, -32, -16, -25]], '#e0b23a', '#4a3a2c', -12, -24, 5.5),
      front: c => { tube(c, [[-16, -22], [26, -33]], '#6d5138', 6); line(c, [[24, -32.5], [44, -38]], INK, 4.6); line(c, [[24, -32.5], [44, -38]], '#dfe7e2', 2.2); poly(c, [[50, -39.6], [40, -42], [42, -33]], '#dfe7e2', { s: 1.5, lw: 2 }); arm(c, [[14, -37], [22, -35, 19, -31]], '#e0b23a', '#4a3a2c', 18, -30, 5.5); line(c, [[-15, -22], [-24, -14, -14, -10, -6, -15]], '#f4e3b8', 1.6); } });
  },
  keeper(c) {
    diver(c, { suit: '#2d6ca8', acc: '#f4e3b8', eye: '#fff', eye2: '#ffd86b',
      behindArm: c => arm(c, [[-14, -37], [-23, -32, -20, -22]], '#2d6ca8', '#f4e3b8', -20, -19, 5.5),
      front: c => { line(c, [[27, 0], [27, -62]], INK, 6); line(c, [[27, 0], [27, -62]], '#7a5a3c', 2.8); line(c, [[27, -62], [27, -70, 34, -70]], INK, 4.4); glow(c, 35, -60, 26, 'rgba(255,205,90,.75)'); shape(c, '#ffe9a0', p => { p.rect(29.5, -66, 11, 12); }, { s: 2 }); poly(c, [[28, -66], [42, -66], [35, -72]], '#d99a2b', { s: 1.5 }); poly(c, [[28.5, -54], [41.5, -54], [39.5, -50], [30.5, -50]], '#d99a2b', { s: 1 }); arm(c, [[14, -37], [24, -36, 26, -31]], '#2d6ca8', '#f4e3b8', 27, -30, 5.5); } });
  },
  kite(c) {
    diver(c, { suit: '#5c4a9c', acc: '#ffd35a', brass: '#c9c2a6', eye: '#fff', eye2: '#ffd35a',
      back: c => { poly(c, [[0, -86], [38, -62], [0, -24], [-38, -62]], '#f2efe2', { s: 5 }); poly(c, [[0, -86], [38, -62], [0, -62]], '#ffd35a', { s: 0, lw: 2 }); poly(c, [[0, -62], [-38, -62], [0, -24]], '#ffd35a', { s: 0, lw: 2 }); line(c, [[0, -86], [0, -24]], INK, 2.2); line(c, [[-38, -62], [38, -62]], INK, 2.2); line(c, [[-36, -60], [-46, -50, -38, -42], [-44, -34, -36, -28]], '#ffd35a', 2.4); },
      behindArm: c => arm(c, [[-14, -37], [-25, -42, -27, -51]], '#5c4a9c', '#22343a', -28, -54, 5),
      front: c => arm(c, [[14, -37], [25, -42, 27, -51]], '#5c4a9c', '#22343a', 28, -54, 5) });
  },
  dynamo(c) {
    diver(c, { suit: '#3a4f58', acc: '#ffd35a', eye: '#f2ffff', eye2: '#6fd8ff',
      back: c => { for (const x of [-20, 20]) { for (let i = 0; i < 5; i++) ell(c, x, -38 - i * 7, 8 - i * .5, 4.4, i % 2 ? '#b5651d' : '#e28a3a', { s: 1.5, lw: 2 }); dot(c, x, -73, 6, INK); dot(c, x, -73, 4.2, '#dff7ff'); glow(c, x, -73, 16, 'rgba(110,215,255,.8)'); } line(c, [[-20, -75], [-12, -84], [-5, -76], [4, -86], [11, -78], [20, -75]], '#bff1ff', 2.4); },
      behindArm: c => arm(c, [[-14, -36], [-22, -30, -20, -20]], '#3a4f58', '#22343a', -20, -18, 6),
      belly: c => { dot(c, 0, -31, 7, INK); dot(c, 0, -31, 5, '#f2efe2'); line(c, [[0, -31], [3, -34]], '#d8392b', 1.8); },
      front: c => arm(c, [[14, -36], [23, -30, 22, -20]], '#3a4f58', '#22343a', 22, -18, 6) });
  },
  lineman(c) {
    diver(c, { suit: '#2f8a7a', acc: '#22343a', eye: '#fffbe0', eye2: '#ffd35a',
      back: c => { line(c, [[-22, 0], [-22, -82]], INK, 7); line(c, [[-22, 0], [-22, -82]], '#7a5a3c', 3.6); line(c, [[-34, -74], [-10, -74]], INK, 6.4); line(c, [[-33, -74], [-11, -74]], '#7a5a3c', 3); for (const x of [-32, -12]) { dot(c, x, -79, 4, INK); dot(c, x, -79, 2.6, '#dff3ea'); } },
      behindArm: c => arm(c, [[-14, -37], [-21, -36, -21, -31]], '#2f8a7a', '#d99a2b', -21, -30, 5.5),
      front: c => { ell(c, 22, -17, 11, 11, '#b5651d', { s: 2.5 }); for (const r of [8, 5.5]) { c.beginPath(); c.arc(22, -17, r, 0, TAU); c.strokeStyle = '#f2b98a'; c.lineWidth = 1.2; c.stroke(); } dot(c, 22, -17, 3, INK); arm(c, [[14, -37], [24, -35, 24, -28]], '#2f8a7a', '#d99a2b', 23, -26, 5.5); } });
  },
  stoker(c) {
    diver(c, { suit: '#4b4038', acc: '#e8662a', eye: '#fff0b8', eye2: '#ff7a2a',
      back: c => { shape(c, '#5f6a6c', p => p.rect(-26, -74, 11, 42), { s: 3 }); shape(c, '#3c4648', p => p.rect(-28, -78, 15, 6), { s: 1.5 }); },
      behindArm: c => arm(c, [[-14, -37], [-24, -33, -22, -23]], '#4b4038', '#e8662a', -21, -21, 6.5),
      belly: c => { shape(c, '#22282a', p => { p.moveTo(-8, -24); p.lineTo(-8, -32); p.quadraticCurveTo(0, -40, 8, -32); p.lineTo(8, -24); p.closePath(); }, { s: 0 }); dot(c, 0, -28.5, 5.4, '#ff7a2a', 4); dot(c, 0, -27.8, 3, '#ffe07a', 2.4); glow(c, 0, -29, 18, 'rgba(255,120,40,.7)'); line(c, [[-3.5, -33], [-3.5, -24]], INK, 1.5); line(c, [[3.5, -33], [3.5, -24]], INK, 1.5); },
      front: c => { line(c, [[38, -60], [16, -8]], INK, 6); line(c, [[38, -60], [16, -8]], '#8a6a46', 2.8); shape(c, '#8f9a9c', p => { p.moveTo(10, -12); p.lineTo(22, -7); p.lineTo(16, 5); p.quadraticCurveTo(8, 6, 4, 0); p.closePath(); }, { s: 2 }); arm(c, [[14, -37], [28, -38, 29, -37]], '#4b4038', '#e8662a', 29, -38, 6.5); } });
  },
  bellows(c) {
    diver(c, { suit: '#8c3f5e', acc: '#f4e3b8', eye: '#fffbe0', eye2: '#ffb06b',
      behindArm: c => arm(c, [[-14, -37], [-24, -32, -20, -24]], '#8c3f5e', '#4a3a2c', -19, -23, 6),
      front: c => { shape(c, '#a8753f', p => { p.moveTo(2, -36); p.lineTo(24, -42); p.lineTo(40, -26); p.lineTo(24, -10); p.lineTo(2, -16); p.closePath(); }, { s: 3.5 }); for (const x of [10, 17]) line(c, [[x, -37 - (x - 10) * .2], [x + 4, -26], [x, -14 + (x - 10) * .1]], INK, 1.8); poly(c, [[38, -30], [50, -28], [50, -24], [38, -22]], '#d99a2b', { s: 1.5 }); arm(c, [[14, -38], [20, -44, 22, -43]], '#8c3f5e', '#4a3a2c', 22, -43, 5.5); arm(c, [[6, -20], [14, -8, 20, -9]], '#8c3f5e', '#4a3a2c', 21, -9, 5.5); } });
  },
  wick(c) {
    diver(c, { suit: '#e9dcc0', acc: '#e8662a', brass: '#c97b3a', eye: '#fff', eye2: '#ffb03a',
      hat: c => { shape(c, '#f7f0de', p => { p.moveTo(-6, -71); p.lineTo(-6, -82); p.quadraticCurveTo(0, -85, 6, -82); p.lineTo(6, -71); p.lineTo(9, -66); p.lineTo(-9, -68); p.closePath(); }, { s: 2 }); glow(c, 0, -92, 24, 'rgba(255,150,50,.85)'); shape(c, '#ff8a2a', p => { p.moveTo(0, -103); p.quadraticCurveTo(9, -92, 4, -85); p.quadraticCurveTo(0, -82, -4, -85); p.quadraticCurveTo(-8, -92, 0, -103); }, { s: 0, lw: 2 }); dot(c, 0, -88, 2.6, '#fff0a8', 4); },
      behindArm: c => arm(c, [[-14, -37], [-23, -32, -21, -22]], '#e9dcc0', '#c97b3a', -21, -20, 5.5),
      front: c => { shape(c, '#7f8d8c', p => { p.moveTo(18, -22); p.lineTo(34, -22); p.lineTo(35, -8); p.lineTo(17, -8); p.closePath(); }, { s: 2.5 }); line(c, [[34, -18], [43, -25]], INK, 5.5); line(c, [[34, -18], [43, -25]], '#7f8d8c', 2.6); c.beginPath(); c.arc(26, -22, 6, Math.PI, 0); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(); arm(c, [[14, -37], [25, -36, 26, -30]], '#e9dcc0', '#c97b3a', 26, -28, 5.5); } });
  },
  // ---- the Sluicegate
  selkie(c) {
    diver(c, { suit: '#5f7f92', acc: '#cfe9df', brass: '#8fb3ba', eye: '#f2ffff', eye2: '#7fe0e6',
      back: c => { shape(c, '#4a5f70', p => { p.moveTo(-12, -44); p.quadraticCurveTo(-34, -30, -33, -2); p.quadraticCurveTo(-20, -8, -8, -3); p.lineTo(6, -40); p.closePath(); }, { s: 4 }); for (const [x, y] of [[-25, -22], [-20, -12], [-28, -10]]) dot(c, x, y, 2.4, '#8fa9b8'); },
      behindArm: c => arm(c, [[-14, -37], [-24, -32, -24, -22]], '#5f7f92', '#33464f', -24, -19, 6),
      hat: c => { for (const s of [-1, 1]) line(c, [[5 + s * 5, -49], [5 + s * 14, -46]], '#f2ffff', 1.4); shape(c, '#4a5f70', p => { p.moveTo(-18, -60); p.quadraticCurveTo(-12, -80, 6, -77); p.quadraticCurveTo(16, -76, 17, -64); p.quadraticCurveTo(0, -72, -18, -60); }, { s: 3 }); for (const x of [-9, 10]) ell(c, x, -75, 3.6, 4.4, '#4a5f70', { s: 1, lw: 2 }); },
      front: c => { line(c, [[28, -2], [28, -56]], INK, 5.6); line(c, [[28, -2], [28, -56]], '#cfe9df', 2.6); for (const x of [20, 28, 36]) line(c, [[x, -56], [x, -68]], INK, 5); line(c, [[20, -56], [36, -56]], INK, 5.4); line(c, [[20, -56], [36, -56]], '#cfe9df', 2.4); for (const x of [20, 28, 36]) line(c, [[x, -56], [x, -67]], '#cfe9df', 2.2); arm(c, [[14, -37], [25, -37, 28, -31]], '#5f7f92', '#33464f', 28, -29, 6); } });
  },
  drifter(c) {
    diver(c, { suit: '#e88f6a', acc: '#f7f3e4', brass: '#c9c2a6', eye: '#fff', eye2: '#ffc36b',
      behindArm: c => arm(c, [[-14, -37], [-26, -36, -30, -28]], '#e88f6a', '#f7f3e4', -31, -26, 5.5),
      belly: c => { for (let i = 0; i < 6; i++) { const a = -22 + i * 8.8; shape(c, i % 2 ? '#d8392b' : '#f7f3e4', p => { p.moveTo(a, -31 + Math.abs(i - 2.5) * -.6); p.lineTo(a + 8.8, -31 + Math.abs(i - 1.5) * -.6); p.lineTo(a + 8.8, -18 + Math.abs(i - 1.5) * -.9); p.lineTo(a, -18 + Math.abs(i - 2.5) * -.9); p.closePath(); }, { s: 1.5, lw: 2 }); } },
      hat: c => { line(c, [[-9, -70], [-12, -88, -24, -88]], INK, 7.4); line(c, [[-9, -70], [-12, -88, -24, -88]], '#f2c14a', 3.6); },
      front: c => arm(c, [[14, -37], [27, -38, 31, -47]], '#e88f6a', '#f7f3e4', 32, -50, 5.5) });
  },
  sluice(c) {
    diver(c, { suit: '#3f7a58', acc: '#f2c14a', eye: '#fffbe0', eye2: '#9fe08a',
      behindArm: c => arm(c, [[-14, -37], [-24, -36, -22, -26]], '#3f7a58', '#5b4a3c', -21, -24, 6),
      hat: c => { shape(c, '#e8d5a0', p => { p.moveTo(-24, -66); p.quadraticCurveTo(0, -76, 24, -66); p.quadraticCurveTo(0, -61, -24, -66); }, { s: 2 }); shape(c, '#e8d5a0', p => { p.moveTo(-12, -69); p.quadraticCurveTo(0, -86, 12, -69); p.closePath(); }, { s: 2.5 }); line(c, [[-11, -70.5], [0, -73, 11, -70.5]], '#3f7a58', 2.6); },
      front: c => { c.beginPath(); c.arc(29, -27, 14, 0, TAU); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.6; c.strokeStyle = '#d8392b'; c.stroke(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + .3; line(c, [[29 - Math.cos(a) * 12, -27 - Math.sin(a) * 12], [29 + Math.cos(a) * 12, -27 + Math.sin(a) * 12]], INK, 5); line(c, [[29 - Math.cos(a) * 12, -27 - Math.sin(a) * 12], [29 + Math.cos(a) * 12, -27 + Math.sin(a) * 12]], '#d8392b', 2.2); } ell(c, 29, -27, 4, 4, '#f2c14a', { s: 1, lw: 2 }); arm(c, [[14, -38], [22, -44, 26, -42]], '#3f7a58', '#5b4a3c', 27, -41, 5.5); } });
  },
  // ---- the Riptide
  frogman(c) {
    diver(c, { suit: '#4fae4a', acc: '#f2c14a', eye: '#f2ffff', eye2: '#5ab7e6',
      behindArm: c => arm(c, [[-14, -37], [-25, -33, -24, -22]], '#4fae4a', '#e0a83a', -24, -19, 6.5),
      hat: c => { for (const x of [-9, 9]) { ell(c, x, -76, 6, 7, '#6cc85a', { s: 2 }); dot(c, x + 1.5, -77, 2.4, INK); } },
      front: c => { for (const x of [-10, 11]) poly(c, [[x - 9, 0], [x - 6, -7], [x + 4, -7], [x + 15, 0]], '#6cc85a', { s: 2 }); arm(c, [[14, -37], [25, -33, 25, -22]], '#4fae4a', '#e0a83a', 25, -19, 6.5); } });
  },
  walrus(c) {
    c.save(); c.scale(1.14, 1);
    diver(c, { suit: '#7a8fa6', acc: '#d99a2b', brass: '#b98256', eye: '#f2ffff', eye2: '#5ab7e6',
      behindArm: c => arm(c, [[-14, -37], [-25, -33, -24, -22]], '#7a8fa6', '#e0a83a', -24, -19, 7),
      front: c => { for (const x of [0, 10]) poly(c, [[x - 2.5, -45], [x + 2.5, -45], [x, -28]], '#fffbe8', { s: 1.5 }); for (const x of [-1, 11]) ell(c, x, -45, 7, 4.5, '#e6d9bc', { s: 2 }); arm(c, [[14, -37], [25, -33, 25, -22]], '#7a8fa6', '#e0a83a', 25, -19, 7); } });
    c.restore();
  },
  otter(c) {
    diver(c, { suit: '#8a5a38', acc: '#ecd2a2', brass: '#a87245', eye: '#fffbe0', eye2: '#ffd35a',
      behindArm: c => arm(c, [[-14, -37], [-25, -33, -24, -22]], '#8a5a38', '#5c3826', -24, -19, 6),
      hat: c => { for (const x of [-11, 10]) ell(c, x, -73, 4.6, 4.6, '#7f5033', { s: 1.5 }); },
      front: c => { arm(c, [[14, -37], [26, -36, 28, -32]], '#8a5a38', '#5c3826', 29, -31, 6); ell(c, 30, -42, 10, 6.5, '#f08a8a', { s: 2 }); line(c, [[21, -42], [39, -42]], '#fffbe8', 2.6); } });
  },
  // ---- the Powder Room
  sapper(c) {
    diver(c, { suit: '#7a7f4a', acc: '#f2c14a', brass: '#8f9a9c', eye: '#fff6d0', eye2: '#f0a03a',
      behindArm: c => arm(c, [[-14, -37], [-26, -33, -26, -22]], '#7a7f4a', '#4a3a2c', -26, -19, 7.5),
      belly: c => { shape(c, '#5f643a', p => { p.moveTo(-18, -18); p.lineTo(-17, -39); p.lineTo(17, -39); p.lineTo(18, -18); p.quadraticCurveTo(0, -12, -18, -18); }, { s: 3 }); line(c, [[0, -39], [0, -16]], INK, 2); for (const y of [-33, -25]) { line(c, [[-16, y], [16, y]], INK, 1.6); } },
      hat: c => { shape(c, '#f2c14a', p => { p.moveTo(-21, -62); p.quadraticCurveTo(-18, -80, 0, -80); p.quadraticCurveTo(18, -80, 21, -62); p.quadraticCurveTo(0, -69, -21, -62); }, { s: 3 }); line(c, [[0, -79], [0, -67]], INK, 2); },
      front: c => { shape(c, '#d8392b', p => p.rect(18, -22, 22, 20), { s: 3 }); line(c, [[29, -22], [29, -36]], INK, 5.4); line(c, [[29, -22], [29, -36]], '#8f9a9c', 2.4); line(c, [[21, -36], [37, -36]], INK, 7); line(c, [[21, -36], [37, -36]], '#8f9a9c', 3.4); arm(c, [[14, -38], [24, -46, 28, -41]], '#7a7f4a', '#4a3a2c', 29, -40, 7); dot(c, 29, -12, 3, '#ffe25a'); } });
  },
  fuse(c) {
    diver(c, { suit: '#c8452f', acc: '#22343a', brass: '#e0b23a', eye: '#fff', eye2: '#ffe25a',
      back: c => { for (const [x, r] of [[-20, -.25], [-27, -.45]]) { c.save(); c.translate(x, -38); c.rotate(r); shape(c, '#d8493a', p => p.rect(-4.5, -24, 9, 30), { s: 2.5 }); line(c, [[-4, -12], [4, -12]], '#f7f3e4', 3); line(c, [[0, -24], [3, -32, -1, -36]], INK, 3); c.restore(); } },
      behindArm: c => arm(c, [[-14, -37], [-25, -40, -27, -49]], '#c8452f', '#22343a', -27, -51, 5.5),
      hat: c => { line(c, [[0, -72], [2, -84, 10, -86], [18, -88, 16, -96]], INK, 5); line(c, [[0, -72], [2, -84, 10, -86], [18, -88, 16, -96]], '#e8d5a0', 2.2); glow(c, 16, -97, 18, 'rgba(255,190,60,.95)'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; line(c, [[16 + Math.cos(a) * 3, -97 + Math.sin(a) * 3], [16 + Math.cos(a) * 9, -97 + Math.sin(a) * 9]], '#ffe25a', 2); } dot(c, 16, -97, 3, '#fff'); },
      front: c => { arm(c, [[14, -37], [26, -40, 28, -46]], '#c8452f', '#22343a', 29, -49, 5.5); line(c, [[30, -52], [36, -64]], INK, 5); line(c, [[30, -52], [36, -64]], '#e8d5a0', 2.4); dot(c, 36.5, -65, 4, INK); dot(c, 36.5, -65, 2.6, '#ff7a2a'); } });
  },
  mortar(c) {
    diver(c, { suit: '#4f6a86', acc: '#f7f3e4', brass: '#d99a2b', eye: '#fffbe0', eye2: '#ff9a5a',
      back: c => { c.save(); c.translate(-14, -46); c.rotate(-.42); shape(c, '#3c4648', p => { p.moveTo(-11, 10); p.lineTo(-12, -38); p.lineTo(12, -38); p.lineTo(11, 10); p.closePath(); }, { s: 4 }); ell(c, 0, -38, 13, 5, '#1a1f20', { s: 0 }); for (const y of [-24, -6]) { line(c, [[-12, y], [0, y + 3, 12, y]], INK, 5.4); line(c, [[-12, y], [0, y + 3, 12, y]], '#b5651d', 2.6); } c.restore(); },
      behindArm: c => arm(c, [[-14, -37], [-25, -32, -25, -23]], '#4f6a86', '#b5651d', -25, -20, 6),
      hat: c => { shape(c, '#4f6a86', p => { p.moveTo(-15, -67); p.lineTo(-11, -77); p.lineTo(13, -77); p.lineTo(17, -66); p.quadraticCurveTo(0, -72, -15, -67); }, { s: 2 }); shape(c, '#22343a', p => { p.moveTo(2, -70); p.quadraticCurveTo(16, -71, 25, -64); p.quadraticCurveTo(12, -65, 2, -70); }, { s: 1, lw: 2 }); },
      front: c => { arm(c, [[14, -37], [25, -34, 25, -26]], '#4f6a86', '#b5651d', 25, -24, 6); ell(c, 29, -12, 10, 10, '#4b5a60', { s: 3 }); line(c, [[31, -21], [34, -28]], INK, 3); dot(c, 34, -29, 2.4, '#ff9a3a'); } });
  },
  // ---- the Masquerade
  mimic(c) {
    diver(c, { suit: '#7a3f8c', acc: '#f2c14a', brass: '#f2efe2', eye: '#2a1030', eye2: '#5a2a68',
      behindArm: c => { shape(c, '#7a3f8c', p => { p.moveTo(-12, -40); p.quadraticCurveTo(-30, -40, -36, -20); p.lineTo(-24, -14); p.quadraticCurveTo(-18, -24, -10, -26); p.closePath(); }, { s: 3 }); ell(c, -32, -14, 5, 5.5, '#f2efe2', { s: 1.5, lw: 2 }); },
      hat: c => { shape(c, '#f7f3e4', p => { p.moveTo(-8, -66); p.quadraticCurveTo(6, -74, 20, -66); p.quadraticCurveTo(21, -48, 6, -40); p.quadraticCurveTo(-8, -48, -8, -66); }, { s: 3 }); for (const x of [0, 12]) shape(c, INK, p => { p.moveTo(x - 4, -57); p.quadraticCurveTo(x, -63, x + 4, -57); p.quadraticCurveTo(x, -54, x - 4, -57); }, { s: 0, lw: 0 }); line(c, [[0, -48], [6, -44, 12, -48]], '#d8392b', 2.6); dot(c, -2, -52, 2, 'rgba(216,57,43,.6)'); dot(c, 14, -52, 2, 'rgba(216,57,43,.6)'); shape(c, '#7a3f8c', p => { p.moveTo(-18, -62); p.quadraticCurveTo(-20, -84, -2, -84); p.quadraticCurveTo(12, -82, 18, -68); p.quadraticCurveTo(0, -76, -18, -62); }, { s: 3 }); line(c, [[-6, -82], [-16, -98, -28, -94]], INK, 5.6); line(c, [[-6, -82], [-16, -98, -28, -94]], '#f2c14a', 3); },
      front: c => { shape(c, '#7a3f8c', p => { p.moveTo(12, -40); p.quadraticCurveTo(30, -42, 37, -24); p.lineTo(25, -17); p.quadraticCurveTo(18, -26, 10, -26); p.closePath(); }, { s: 3 }); ell(c, 33, -17, 5, 5.5, '#f2efe2', { s: 1.5, lw: 2 }); } });
  },
  jester(c) {
    diver(c, { suit: '#d8392b', acc: '#f2c14a', brass: '#d99a2b', eye: '#fff', eye2: '#8ff0a0',
      behindArm: c => arm(c, [[-14, -37], [-25, -40, -28, -49]], '#2f8a7a', '#f7f3e4', -28, -51, 5.5),
      belly: c => { c.save(); c.beginPath(); c.moveTo(0, -43); c.lineTo(14, -43); c.quadraticCurveTo(21, -36, 17, -17); c.lineTo(0, -14); c.closePath(); c.clip(); c.fillStyle = '#2f8a7a'; c.fillRect(0, -46, 24, 34); c.restore(); line(c, [[0, -42], [0, -15]], INK, 2); },
      hat: c => { for (const [s, f, f2] of [[-1, '#d8392b', 0], [1, '#2f8a7a', 0]]) { shape(c, f, p => { p.moveTo(s * -2, -82); p.quadraticCurveTo(s * 26, -94, s * 33, -70); p.quadraticCurveTo(s * 24, -78, s * 17, -63); p.quadraticCurveTo(s * 8, -70, s * -2, -71); p.closePath(); }, { s: 3 }); ell(c, s * 33, -67, 4.4, 4.4, '#f2c14a', { s: 1, lw: 2 }); } },
      front: c => { arm(c, [[14, -37], [26, -38, 28, -33]], '#d8392b', '#f7f3e4', 29, -32, 5.5); line(c, [[29, -12], [29, -50]], INK, 5); line(c, [[29, -12], [29, -50]], '#f2c14a', 2.2); ell(c, 29, -56, 8, 8, '#f7f3e4', { s: 2 }); dot(c, 27, -57, 1.5, INK); dot(c, 32, -57, 1.5, INK); line(c, [[26, -53], [29.5, -50.5, 33, -53]], INK, 1.6); } });
  },
  shade(c) {
    diver(c, { suit: '#343a55', acc: '#8f8ac0', brass: '#6a6f8c', eye: '#f2ffff', eye2: '#b0a6ff',
      back: c => { shape(c, '#22263c', p => { p.moveTo(-14, -46); p.quadraticCurveTo(-36, -24, -34, 0); p.lineTo(-26, -5); p.lineTo(-18, 1); p.lineTo(-8, -5); p.lineTo(0, 1); p.lineTo(10, -5); p.lineTo(20, 1); p.lineTo(28, -5); p.quadraticCurveTo(30, -28, 14, -46); p.closePath(); }, { s: 4 }); },
      behindArm: c => arm(c, [[-14, -37], [-23, -32, -20, -24]], '#343a55', '#8f8ac0', -20, -22, 5),
      hat: c => { shape(c, '#22263c', p => { p.moveTo(-21, -40); p.quadraticCurveTo(-28, -72, -4, -80); p.quadraticCurveTo(8, -84, 14, -92); p.quadraticCurveTo(22, -74, 18, -64); p.quadraticCurveTo(8, -72, -3, -66); p.quadraticCurveTo(-11, -56, -8, -42); p.quadraticCurveTo(-14, -38, -21, -40); }, { s: 3.5 }); glow(c, 5, -55, 15, 'rgba(176,166,255,.65)'); },
      front: c => { arm(c, [[14, -37], [24, -36, 26, -30]], '#343a55', '#8f8ac0', 27, -29, 5); c.save(); c.translate(27, -29); c.rotate(.5); poly(c, [[-2.5, -2], [0, -26], [3.5, -2]], '#dfe7e2', { s: 1.2, lw: 2 }); line(c, [[-6, 0], [7, 0]], INK, 4.6); c.restore(); } });
  },
  // ---- the Brass Band
  drummer(c) {
    diver(c, { suit: '#b02f3a', acc: '#f7f3e4', eye: '#fffbe0', eye2: '#ffd35a',
      behindArm: c => { arm(c, [[-14, -37], [-28, -42, -24, -50]], '#b02f3a', '#f7f3e4', -23, -51, 5.5); },
      hat: c => bandcap(c, '#b02f3a', '#f2c14a'),
      front: c => { shape(c, '#f2c14a', p => { p.moveTo(-18, -30); p.lineTo(-16, -8); p.quadraticCurveTo(2, 0, 20, -8); p.lineTo(22, -30); p.closePath(); }, { s: 4 }); for (let i = 0; i < 4; i++) line(c, [[-16 + i * 10, -27], [-11 + i * 10, -7], [-6 + i * 10, -27]], '#b02f3a', 2); ell(c, 2, -30, 20, 7, '#f7f3e4', { s: 2 }); line(c, [[-23, -52], [-4, -34]], INK, 4.8); line(c, [[-23, -52], [-4, -34]], '#c48a50', 2.2); arm(c, [[14, -38], [30, -42, 30, -50]], '#b02f3a', '#f7f3e4', 30, -51, 5.5); line(c, [[30, -51], [10, -33]], INK, 4.8); line(c, [[30, -51], [10, -33]], '#c48a50', 2.2); } });
  },
  bugler(c) {
    diver(c, { suit: '#2f5f9c', acc: '#f2c14a', eye: '#fff', eye2: '#8fe0ee',
      behindArm: c => arm(c, [[-14, -37], [-24, -32, -19, -23]], '#2f5f9c', '#f7f3e4', -18, -22, 5.5),
      hat: c => bandcap(c, '#2f5f9c', '#f7f3e4'),
      front: c => { line(c, [[12, -50], [30, -48]], INK, 7); c.beginPath(); c.ellipse(29, -42, 8, 6, 0, 0, TAU); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#f2c14a'; c.stroke(); line(c, [[12, -50], [34, -48]], '#f2c14a', 3.6); poly(c, [[33, -52], [50, -60], [50, -36], [33, -45]], '#f2c14a', { s: 3 }); ell(c, 50, -48, 3.6, 12, '#b5651d', { s: 0, lw: 2 }); arm(c, [[14, -36], [22, -32, 26, -35]], '#2f5f9c', '#f7f3e4', 26, -36, 5.5); poly(c, [[22, -36], [38, -38], [38, -22], [31, -26], [23, -21]], '#d8392b', { s: 2, lw: 2 }); } });
  },
  piper(c) {
    diver(c, { suit: '#3f7a4a', acc: '#d8392b', brass: '#c9c2a6', eye: '#fffbe0', eye2: '#ffb06b',
      back: c => { for (const [x, r] of [[-16, -.5], [-8, -.2], [2, .12]]) { c.save(); c.translate(x, -50); c.rotate(r); line(c, [[0, 4], [0, -40]], INK, 7); line(c, [[0, 4], [0, -40]], '#5b4a3c', 3.4); line(c, [[-3, -22], [3, -22]], '#f7f3e4', 3); line(c, [[-3, -38], [3, -38]], '#f7f3e4', 4); c.restore(); } },
      belly: c => { c.save(); c.beginPath(); c.moveTo(-18, -18); c.lineTo(18, -18); c.lineTo(20, -8); c.lineTo(-20, -8); c.closePath(); c.fillStyle = '#d8392b'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); for (const x of [-10, 0, 10]) line(c, [[x, -17], [x, -9]], '#f2c14a', 1.8); line(c, [[-18, -13], [18, -13]], '#22343a', 1.8); c.restore(); },
      behindArm: c => arm(c, [[-14, -37], [-24, -32, -19, -24]], '#3f7a4a', '#f7f3e4', -18, -23, 5.5),
      front: c => { ell(c, 22, -32, 15, 11, '#b02f3a', { s: 4, r: -.3 }); for (const [x, y] of [[16, -34], [24, -30], [28, -36]]) dot(c, x, y, 1.8, '#f2c14a'); line(c, [[14, -50], [18, -42]], INK, 5); line(c, [[28, -24], [32, -6]], INK, 6); line(c, [[28, -24], [32, -6]], '#5b4a3c', 2.8); arm(c, [[15, -38], [34, -34, 31, -20]], '#3f7a4a', '#f7f3e4', 30, -17, 5.5); } });
  },
  // ---- the Ironworks
  bulkhead(c) {
    c.save(); c.scale(1.14, 1.1);
    diver(c, { suit: '#5b666b', acc: '#e0b23a', brass: '#8f9a9c', eye: '#fffbe0', eye2: '#ffb03a',
      behindArm: c => { ell(c, -19, -37, 9, 9, '#8f9a9c', { s: 3 }); arm(c, [[-19, -34], [-27, -30, -27, -20]], '#5b666b', '#8f9a9c', -27, -16, 8); },
      hat: c => { for (const a of [-2.6, -1.9, -1.2, -.5]) dot(c, Math.cos(a) * 14.5, -56 + Math.sin(a) * 13.5, 1.6, INK); },
      front: c => { shape(c, '#77858a', p => { p.moveTo(9, -48); p.lineTo(41, -48); p.quadraticCurveTo(44, -48, 44, -44); p.lineTo(44, -4); p.quadraticCurveTo(44, 0, 41, 0); p.lineTo(9, 0); p.quadraticCurveTo(6, 0, 6, -4); p.lineTo(6, -44); p.quadraticCurveTo(6, -48, 9, -48); }, { s: 5 }); for (const x of [11, 39]) for (const y of [-43, -24, -5]) dot(c, x, y, 1.9, INK); c.beginPath(); c.arc(25, -24, 8, 0, TAU); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#e0b23a'; c.stroke(); line(c, [[17, -24], [33, -24]], '#e0b23a', 2.6); line(c, [[25, -32], [25, -16]], '#e0b23a', 2.6); } });
    c.restore();
  },
  rivet(c) {
    diver(c, { suit: '#c98a3a', acc: '#22343a', brass: '#8f9a9c', eye: '#f2ffff', eye2: '#6fd8ff',
      behindArm: c => arm(c, [[-14, -37], [-25, -34, -25, -24]], '#c98a3a', '#4a3a2c', -25, -21, 6.5),
      hat: c => { shape(c, '#3c4648', p => { p.moveTo(-6, -68); p.quadraticCurveTo(6, -78, 20, -68); p.lineTo(22, -62); p.quadraticCurveTo(6, -70, -8, -62); p.closePath(); }, { s: 2 }); },
      belly: c => { shape(c, '#7a5a3c', p => { p.moveTo(-12, -38); p.lineTo(12, -38); p.lineTo(15, -14); p.lineTo(-15, -14); p.closePath(); }, { s: 2.5 }); line(c, [[-6, -26], [6, -26]], INK, 1.8); },
      front: c => { line(c, [[26, -18], [34, -48]], INK, 6); line(c, [[26, -18], [34, -48]], '#7a5a3c', 3); c.save(); c.translate(35, -51); c.rotate(.26); shape(c, '#8f9a9c', p => p.rect(-12, -7, 24, 13), { s: 2.5 }); c.restore(); arm(c, [[14, -37], [26, -38, 28, -31]], '#c98a3a', '#4a3a2c', 29, -29, 6.5); for (const [x, y] of [[49, -62], [54, -54], [47, -68]]) dot(c, x, y, 2, '#ffd35a'); } });
  },
  anchor(c) {
    diver(c, { suit: '#33464f', acc: '#d8392b', brass: '#a8753f', eye: '#fff0b8', eye2: '#ff8a5a',
      behindArm: c => { arm(c, [[-14, -37], [-26, -33, -25, -22]], '#33464f', '#a8753f', -25, -19, 7); },
      hat0: c => { for (const a of [-2.75, -2.25, -1.75, -1.25, -.75]) poly(c, [[Math.cos(a - .16) * 16, -56 + Math.sin(a - .16) * 15], [Math.cos(a) * 30, -56 + Math.sin(a) * 29], [Math.cos(a + .16) * 16, -56 + Math.sin(a + .16) * 15]], '#dfe7e2', { s: 1.2, lw: 2 }); },
      front: c => { for (const x of [-17, 17]) poly(c, [[x - 5, -42], [x + Math.sign(x) * 5, -54], [x + 5, -42]], '#dfe7e2', { s: 1, lw: 2 }); line(c, [[30, -48], [30, -4]], INK, 9); line(c, [[18, -8], [20, 4, 30, 2], [40, 4, 43, -8]], INK, 9); line(c, [[21, -40], [39, -40]], INK, 8); line(c, [[30, -48], [30, -2]], '#8f9a9c', 4.4); line(c, [[18, -8], [20, 4, 30, 2], [40, 4, 43, -8]], '#8f9a9c', 4.4); line(c, [[21, -40], [39, -40]], '#8f9a9c', 3.6); c.beginPath(); c.arc(30, -54, 5, 0, TAU); c.lineWidth = 6.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8f9a9c'; c.stroke(); arm(c, [[14, -37], [26, -34, 29, -27]], '#33464f', '#a8753f', 30, -25, 7); } });
  }
};
function bandcap(c, f, t) {
  shape(c, f, p => { p.moveTo(-14, -68); p.lineTo(-15, -86); p.quadraticCurveTo(0, -91, 15, -86); p.lineTo(14, -68); p.quadraticCurveTo(0, -74, -14, -68); }, { s: 3.5 });
  line(c, [[-13, -70], [0, -75.5, 13, -70]], INK, 5.6); line(c, [[-13, -70], [0, -75.5, 13, -70]], t, 3);
  shape(c, '#22343a', p => { p.moveTo(-2, -69); p.quadraticCurveTo(14, -71, 22, -63); p.quadraticCurveTo(10, -65, -2, -69); }, { s: 1, lw: 2 });
  shape(c, t, p => { p.moveTo(0, -86); p.quadraticCurveTo(-9, -98, 0, -107); p.quadraticCurveTo(9, -98, 0, -86); }, { s: 2 }); dot(c, 0, -81, 3, INK); dot(c, 0, -81, 1.8, t);
}

// ---------- monsters. They face right by default.
const claw = (c, x, y, s, f, r) => { c.save(); c.translate(x, y); c.rotate(r || 0); c.scale(s, s); shape(c, f, p => { p.moveTo(-8, 5); p.quadraticCurveTo(-10, -10, 4, -12); p.quadraticCurveTo(13, -12, 16, -3); p.lineTo(6, -3); p.lineTo(14, 3); p.quadraticCurveTo(8, 11, -2, 10); p.closePath(); }, { s: 3, lw: 2.4 / s }); c.restore(); };
const leg = (c, a, b, d, f, w) => tube(c, [a, b, d], f, w || 4);
function crab(c, f, f2, o) {
  o = o || {};
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) leg(c, [s * 14, -14], [s * (25 + i * 2), -19 + i * 5], [s * (27 + i * 1.5 - i * 4), 0 - i * -1], f2);
  shape(c, f, p => { p.moveTo(-25, -15); p.quadraticCurveTo(-24, -34, 0, -35); p.quadraticCurveTo(24, -34, 25, -15); p.quadraticCurveTo(14, -5, 0, -5); p.quadraticCurveTo(-14, -5, -25, -15); }, { s: 5 });
  for (const [x, y, r] of [[-12, -25, 3], [-3, -29, 2], [12, -27, 2.4]]) dot(c, x, y, r, 'rgba(255,240,210,.55)');
  for (const x of [1, 12]) { line(c, [[x, -32], [x + 1, -41]], INK, 5); line(c, [[x, -32], [x + 1, -41]], f, 2.4); eye(c, x + 1.5, -43, 4.6); }
  line(c, [[0, -13], [7, -9.5, 15, -14]], INK, 2.6);
  tube(c, [[-21, -19], [-33, -20, -33, -29]], f2, 5); claw(c, -33, -36, .95, f, -1.9);
  tube(c, [[21, -18], [33, -18, 34, -26]], f2, 5); claw(c, 35, -33, 1.25, f, -.5);
}
const fin = (c, pts, f) => poly(c, pts, f, { s: 2.5 });
const E = {
  nipper: c => crab(c, '#e8553a', '#b93c28'),
  spitter(c) {
    tube(c, [[-4, -14], [-8, -6], [-6, 0]], '#2f7d62', 4.5); tube(c, [[8, -14], [11, -6], [15, 0]], '#2f7d62', 4.5);
    fin(c, [[-18, -28], [-38, -42], [-34, -27], [-39, -14]], '#f2c14a');
    fin(c, [[-8, -42], [4, -58], [12, -42]], '#f2c14a');
    ell(c, 0, -28, 23, 18, '#3fa882', { s: 5.5 });
    c.save(); c.beginPath(); EL(c, 0, -28, 22, 17); c.clip(); dot(c, 4, -13, 20, '#cfeec0', 9); for (const x of [-12, -4]) line(c, [[x, -46], [x + 4, -28, x, -10]], 'rgba(14,50,50,.35)', 3); c.restore();
    ell(c, 24, -27, 6.5, 8, '#f29a8a', { s: 1.5 }); dot(c, 26, -27, 3.2, INK, 4.8);
    eye(c, 10, -35, 6.4);
  },
  urchin(c) {
    c.save(); c.translate(0, -22);
    for (let i = 0; i < 17; i++) { const a = i / 17 * TAU + .1, r = i % 2 ? 35 : 29; poly(c, [[Math.cos(a - .13) * 15, Math.sin(a - .13) * 15], [Math.cos(a) * r, Math.sin(a) * r * .95], [Math.cos(a + .13) * 15, Math.sin(a + .13) * 15]], i % 2 ? '#7c4bb0' : '#5a3390', { s: 0, lw: 2 }); }
    c.restore();
    ell(c, 0, -22, 18, 17, '#8a58c4', { s: 5 });
    eye(c, 5, -23, 8.5, { w: '#ffe27a', dx: 2 });
    line(c, [[-5, -32], [4, -36, 15, -30]], INK, 3);
    dot(c, 0, -42, 5.4, INK); dot(c, 0, -42, 3.2, '#ff8a6a');
  },
  skipper(c) {
    shape(c, '#8a9a3c', p => { p.moveTo(-40, -4); p.quadraticCurveTo(-30, -24, -8, -28); p.lineTo(10, -20); p.lineTo(0, -4); p.closePath(); }, { s: 4 });
    fin(c, [[-22, -20], [-18, -42], [-4, -26]], '#e07ab0');
    tube(c, [[-12, -12], [-22, -14], [-18, 0]], '#75842f', 6); tube(c, [[12, -14], [20, -6], [26, 0]], '#75842f', 6);
    ell(c, 9, -23, 19, 15, '#9fb046', { s: 4.5 });
    line(c, [[10, -15], [20, -12, 28, -20]], INK, 2.6); teeth(c, 13, -15, 3, 4.4, 5);
    eye(c, 4, -38, 7); eye(c, 18, -37, 7);
    dot(c, 2, -22, 2.2, '#5d6b22'); dot(c, -4, -18, 1.7, '#5d6b22');
  },
  puffer(c) {
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; poly(c, [[Math.cos(a - .12) * 21, -27 + Math.sin(a - .12) * 21], [Math.cos(a) * 33, -27 + Math.sin(a) * 31], [Math.cos(a + .12) * 21, -27 + Math.sin(a + .12) * 21]], '#f2d98a', { s: 0, lw: 2 }); }
    fin(c, [[-20, -30], [-36, -38], [-35, -20]], '#e8903a');
    ell(c, 0, -27, 24, 23, '#f5c23c', { s: 6 });
    c.save(); c.beginPath(); EL(c, 0, -27, 23, 22); c.clip(); dot(c, 4, -7, 22, '#fff4d0', 13); for (const [x, y] of [[-12, -38], [-4, -43], [-15, -28], [4, -46]]) dot(c, x, y, 2.6, '#c5762a'); c.restore();
    eye(c, 3, -33, 6); eye(c, 17, -32, 5.4);
    ell(c, 13, -20, 5, 3.6, '#e8705a', { s: 0, lw: 2 });
  },
  hermit(c) {
    for (const x of [4, 14, 22]) leg(c, [x, -12], [x + 7, -10], [x + 7, 0], '#c9573a', 4);
    shape(c, '#b59a7a', p => { p.moveTo(-30, -2); p.quadraticCurveTo(-40, -30, -14, -50); p.quadraticCurveTo(-2, -58, -4, -50); p.quadraticCurveTo(20, -44, 18, -20); p.quadraticCurveTo(16, -4, 4, -2); p.closePath(); }, { s: 7 });
    c.beginPath(); for (let i = 0; i < 46; i++) { const a = i * .26 + 1, r = 21 - i * .44; const x = -8 + Math.cos(a) * r, y = -24 + Math.sin(a) * r * .95; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    for (const [x, y] of [[-27, -14], [-22, -38], [4, -40]]) { dot(c, x, y, 3.4, INK); dot(c, x, y, 2, '#e8e0cc'); }
    ell(c, 20, -17, 9, 8, '#e0684a', { s: 2.5 });
    for (const x of [18, 26]) { line(c, [[x, -22], [x + 1, -32]], INK, 4.4); line(c, [[x, -22], [x + 1, -32]], '#e0684a', 2); eye(c, x + 1, -33, 3.8); }
    claw(c, 31, -11, .9, '#e0684a', .2);
  },
  sawfish(c) {
    tube(c, [[-14, -12], [-20, -5], [-17, 0]], '#3f6a86', 5); tube(c, [[4, -12], [10, -5], [13, 0]], '#3f6a86', 5);
    fin(c, [[-24, -22], [-44, -40], [-38, -22], [-42, -8]], '#4f86a8'); fin(c, [[-10, -34], [-8, -54], [8, -34]], '#4f86a8');
    shape(c, '#5f9cc0', p => { p.moveTo(-30, -22); p.quadraticCurveTo(-10, -42, 16, -34); p.quadraticCurveTo(26, -30, 26, -22); p.quadraticCurveTo(20, -8, -8, -8); p.quadraticCurveTo(-24, -10, -30, -22); }, { s: 5 });
    c.beginPath(); c.ellipse(0, -12, 18, 4, 0, 0, TAU); c.fillStyle = 'rgba(240,250,245,.8)'; c.fill();
    for (let i = 0; i < 5; i++) { poly(c, [[27 + i * 5, -27], [31 + i * 5, -34], [33 + i * 5, -27]], '#fdf6de', { s: 0, lw: 1.6 }); poly(c, [[27 + i * 5, -21], [31 + i * 5, -14], [33 + i * 5, -21]], '#fdf6de', { s: 0, lw: 1.6 }); }
    shape(c, '#e2d8b8', p => { p.moveTo(22, -29); p.lineTo(52, -26); p.lineTo(54, -23.5); p.lineTo(52, -21); p.lineTo(22, -18); p.closePath(); }, { s: 1.8 });
    eye(c, 13, -27, 5); line(c, [[7, -34], [19, -31]], INK, 3);
  },
  jelly(c) {
    c.translate(0, -12);
    glow(c, 0, -28, 46, 'rgba(255,120,200,.45)');
    for (let i = -3; i <= 3; i++) { const x = i * 6.4; line(c, [[x, -20], [x + 6, -8, x - 4, 0], [x - 8, 8, x + 1, 12 - Math.abs(i) * 3]], INK, 5); line(c, [[x, -20], [x + 6, -8, x - 4, 0], [x - 8, 8, x + 1, 12 - Math.abs(i) * 3]], i % 2 ? '#ffb3dc' : '#f07ab8', 2.6); }
    shape(c, '#f283c0', p => { p.moveTo(-26, -18); p.quadraticCurveTo(-28, -50, 0, -51); p.quadraticCurveTo(28, -50, 26, -18); p.quadraticCurveTo(20, -13, 15, -18); p.quadraticCurveTo(8, -12, 0, -18); p.quadraticCurveTo(-8, -12, -15, -18); p.quadraticCurveTo(-20, -13, -26, -18); }, { s: 6 });
    dot(c, 0, -34, 9, 'rgba(255,245,180,.75)', 8); dot(c, -14, -38, 3, 'rgba(255,255,255,.75)', 4.5);
    eye(c, 1, -26, 5); eye(c, 14, -26, 5);
  },
  eel(c) {
    tube(c, [[-32, -5], [-12, 4, 0, -6], [14, -18, -8, -22], [-30, -26, -18, -42], [-8, -54, 10, -46]], '#4fae4a', 13);
    c.save(); line(c, [[-32, -5], [-12, 4, 0, -6], [14, -18, -8, -22], [-30, -26, -18, -42], [-8, -54, 10, -46]], 'rgba(240,255,140,.55)', 3); c.restore();
    shape(c, '#5fc458', p => { p.moveTo(4, -56); p.quadraticCurveTo(22, -60, 37, -46); p.lineTo(24, -44); p.lineTo(34, -38); p.quadraticCurveTo(20, -32, 6, -38); p.closePath(); }, { s: 3.5 });
    teeth(c, 21, -46.5, 3, 4, 4);
    eye(c, 15, -50, 4.6, { w: '#ffe27a' });
    for (const [x, y] of [[-26, -30], [12, -12]]) line(c, [[x, y - 7], [x + 4, y - 1], [x - 2, y], [x + 3, y + 7]], '#fffbc0', 2.2);
  },
  angler(c) {
    tube(c, [[-10, -8], [-12, 0]], '#33326a', 6); tube(c, [[10, -8], [13, 0]], '#33326a', 6);
    fin(c, [[-24, -26], [-42, -42], [-40, -12]], '#5653a8');
    shape(c, '#4a4790', p => { p.moveTo(-28, -24); p.quadraticCurveTo(-22, -52, 8, -50); p.quadraticCurveTo(32, -46, 32, -30); p.lineTo(10, -24); p.lineTo(33, -16); p.quadraticCurveTo(24, -4, 0, -4); p.quadraticCurveTo(-22, -6, -28, -24); }, { s: 6 });
    shape(c, '#a83a5a', p => { p.moveTo(32, -30); p.lineTo(10, -24); p.lineTo(33, -16); p.quadraticCurveTo(28, -23, 32, -30); }, { s: 0, lw: 2 });
    c.beginPath(); for (const [x, y, d] of [[14, -25, 7], [20, -27, 8], [26, -28, 7], [16, -22, -6], [22, -20, -7], [28, -18, -6]]) { c.moveTo(x - 2.6, y); c.lineTo(x, y + d); c.lineTo(x + 2.6, y); } c.fillStyle = '#fdf6de'; c.fill();
    eye(c, 8, -37, 6, { w: '#d8f5ff' });
    line(c, [[0, -49], [4, -72, 26, -66]], INK, 4); line(c, [[0, -49], [4, -72, 26, -66]], '#7a76d0', 1.8);
    glow(c, 28, -63, 24, 'rgba(190,255,150,.9)'); dot(c, 28, -63, 6.4, INK); dot(c, 28, -63, 4.6, '#eaffb0');
  },
  conch(c) {
    shape(c, '#d8798a', p => { p.moveTo(-14, -2); p.lineTo(18, -2); p.quadraticCurveTo(26, -6, 14, -10); p.lineTo(-10, -10); p.closePath(); }, { s: 2 });
    shape(c, '#f5b0a0', p => { p.moveTo(-18, -10); p.quadraticCurveTo(-30, -34, -10, -44); p.lineTo(-8, -54); p.lineTo(0, -48); p.lineTo(6, -62); p.lineTo(12, -46); p.quadraticCurveTo(28, -40, 24, -20); p.quadraticCurveTo(20, -6, 0, -6); p.closePath(); }, { s: 6 });
    for (const [a, b, d] of [[-20, -26, -2], [-14, -38, 6], [-4, -46, 14]]) line(c, [[a, b], [a + 12, b + 4, a + 24, b - 4 + d * .2]], 'rgba(150,60,70,.6)', 2.4);
    shape(c, '#8c2f50', p => EL(p, 13, -24, 9, 12, .2), { s: 2 });
    dot(c, 14, -22, 5, '#3d0f26', 7);
    eye(c, 4, -38, 3.8); eye(c, 14, -41, 3.8);
    for (const r of [9, 15]) { c.beginPath(); c.arc(24, -26, r, -.8, .6); c.strokeStyle = 'rgba(255,240,210,.9)'; c.lineWidth = 2.2; c.stroke(); }
  },
  brood(c) {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) leg(c, [s * 12, -18], [s * (28 + i * 3), -34 + i * 8], [s * (32 - i * 3), 0], '#5e2f63', 4.4);
    ell(c, -10, -34, 22, 21, '#8c4a94', { s: 6 });
    for (const [x, y, r] of [[-20, -40, 6], [-8, -46, 5], [-12, -30, 6.5], [-24, -27, 4]]) { dot(c, x, y, r + 1.4, INK); dot(c, x, y, r, '#f5d98a'); dot(c, x - r * .3, y - r * .3, r * .35, '#fff'); }
    ell(c, 14, -21, 14, 12, '#a55cae', { s: 3.5 });
    eye(c, 12, -26, 4.2); eye(c, 22, -25, 4.2); eye(c, 17, -33, 3);
    poly(c, [[14, -12], [17, -4], [20, -12]], '#fdf6de', { s: 0, lw: 1.6 }); poly(c, [[21, -13], [25, -5], [27, -14]], '#fdf6de', { s: 0, lw: 1.6 });
  },
  kelper(c) {
    for (const [x, h, w] of [[-18, 50, -8], [-8, 62, 4], [4, 56, -5], [14, 46, 9]]) { line(c, [[x, -12], [x + w, -h * .5, x - w * .6, -h]], INK, 11); line(c, [[x, -12], [x + w, -h * .5, x - w * .6, -h]], '#3f8f4a', 6.6); dot(c, x + w * .3, -h * .55, 3, '#d8c05a'); }
    shape(c, '#2f7440', p => { p.moveTo(-27, 0); p.quadraticCurveTo(-30, -30, 0, -32); p.quadraticCurveTo(30, -30, 27, 0); p.lineTo(18, -5); p.lineTo(10, 0); p.lineTo(2, -5); p.lineTo(-8, 0); p.lineTo(-17, -5); p.closePath(); }, { s: 5 });
    eye(c, 3, -20, 6, { w: '#ffe27a' }); eye(c, 17, -19, 5, { w: '#ffe27a' });
    tube(c, [[22, -12], [36, -16, 36, -30]], '#3f8f4a', 5); ell(c, 36, -36, 8, 7, '#57a860', { s: 2 });
  },
  worm(c) {
    const seg = [[-30, -2, 11], [-27, -14, 12], [-19, -26, 13], [-6, -35, 14], [8, -37, 14.5], [20, -30, 15]];
    for (const [x, y, r] of seg) { for (const s of [-1, 1]) line(c, [[x, y], [x + s * 4 - 3, y - r - 5]], '#f5d98a', 2); ell(c, x, y, r, r * .95, '#b8604a', { s: 3.5 }); }
    ell(c, 24, -24, 12, 13, '#e2907a', { s: 2.5 }); dot(c, 26, -22, 8, '#4a1420', 9);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; poly(c, [[26 + Math.cos(a - .25) * 8, -22 + Math.sin(a - .25) * 9], [26 + Math.cos(a) * 3, -22 + Math.sin(a) * 3.4], [26 + Math.cos(a + .25) * 8, -22 + Math.sin(a + .25) * 9]], '#fdf6de', { s: 0, lw: 0 }); }
    eye(c, 14, -40, 3.4); eye(c, 24, -41, 3.4);
    c.beginPath(); c.ellipse(-28, 0, 18, 5, 0, 0, TAU); c.fillStyle = '#5f4a34'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  },
  // the newer ones have no sheet of their own (A.LIVE): three poses drawn here, f 0 at rest, 1 winding up, 2 in the act
  mantis(c, f) {
    const p = [0, -5, 9][f || 0], b = [0, 1.5, -1][f || 0];
    poly(c, [[-28, -12], [-47, -25], [-45, -12]], '#ff9a3a', { s: 2.5 }); poly(c, [[-28, -8], [-50, -9], [-43, 0], [-28, -3]], '#2fb6c4', { s: 2.5 });
    for (const x of [-17, -7, 3]) leg(c, [x, -9], [x + 6, -7], [x + 7, 0], '#f2842f', 3.6);
    tube(c, [[2, -20], [14, -8, 20 + p * .5, -16]], '#c9402c', 5); ell(c, 24 + p * .5, -18, 7.5, 7, '#d8452e', { s: 2.5 });
    for (const [x, y, rx, ry, col] of [[-29, -9, 9, 8, '#2a9a68'], [-19, -12, 10.5, 9.5, '#39b67c'], [-7, -16, 12, 11.5, '#2a9a68'], [5, -22 + b * .5, 12.5, 13, '#39b67c']]) ell(c, x, y, rx, ry, col, { s: 3.5 });
    for (const [x, y] of [[-24, -14], [-13, -18], [0, -23]]) dot(c, x, y, 2, '#ffe27a');
    c.save(); c.translate(0, b);
    poly(c, [[4, -44], [-10, -58], [1, -36]], '#f0558c', { s: 2 });
    ell(c, 12, -38, 13, 11, '#39b67c', { s: 4 }); ell(c, 9, -28, 12, 4.6, '#d99a2b', { s: 2 });
    for (const [x, y, X, Y] of [[6, -46, 2, -58], [16, -47, 20, -59]]) { line(c, [[x, y], [X, Y]], INK, 6); line(c, [[x, y], [X, Y]], '#39b67c', 3); eye(c, X, Y - 2, 6.2, { w: '#ffc4ee' }); line(c, [[X - 6, Y - 2], [X + 6, Y - 2]], 'rgba(160,60,170,.55)', 1.6); }
    line(c, [[14, -33], [19, -31, 24, -35]], INK, 2.4);
    c.restore();
    tube(c, [[6, -24], [20, -12, 27 + p, -25]], '#e0492f', 6.5); ell(c, 32 + p, -29, 10.5, 9.5, '#f25a38', { s: 4 }); ell(c, 24 + p, -24, 4, 6, '#d99a2b', { s: 1.5, lw: 2 });
    dot(c, 29 + p, -33, 2.4, 'rgba(255,255,255,.8)');
  },
  hagfish(c, f) {
    const o = [0, 1, 3][f || 0], b = [0, -2, 2][f || 0];
    shape(c, '#7ccf4c', p => { p.moveTo(-36, -1); p.quadraticCurveTo(-30, -9, -12, -7); p.quadraticCurveTo(8, -11, 30, -5); p.quadraticCurveTo(38, 0, 26, 3); p.quadraticCurveTo(0, 6, -26, 4); p.closePath(); }, { s: 2 });
    const body = [[-33, -10], [-16, 3, 0, -9], [14, -20, -4, -27], [-24, -36, -8, -48 + b], [-2, -53 + b, 8, -51 + b]];
    line(c, body, INK, 21); line(c, body, '#a8708f', 16.4);
    c.save(); c.translate(-2.2, -2.6); line(c, body, '#cf9ab4', 6); c.restore();
    for (const [x, y] of [[-25, -6], [-6, -5], [5, -17], [-11, -30], [-15, -41]]) dot(c, x, y, 1.9, '#6f4260');
    for (const [x, y, r] of [[-20, -13, 4.4], [1, -25, 4.8]]) { dot(c, x, y, r + 1.5, INK); dot(c, x, y, r, '#9be36b'); dot(c, x - 1.4, y - 1.6, 1.3, '#efffd8'); }
    c.save(); c.translate(0, b);
    ell(c, -7, -43, 6, 10.5, '#d99a2b', { s: 2.5, r: .5 });
    ell(c, 10, -51, 17, 13.5, '#b97c9c', { s: 4.5 });
    for (const [x, y, X, Y] of [[18, -62, 27, -69], [25, -58, 36, -62]]) { line(c, [[x, y], [X, Y]], INK, 4.6); line(c, [[x, y], [X, Y]], '#cf9ab4', 2); }
    ell(c, 24, -49, 9 + o, 10 + o, '#e7a9b8', { s: 2 }); dot(c, 25, -49, 6.4 + o, '#4a1026', 7.4 + o);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = 6.4 + o; poly(c, [[25 + Math.cos(a - .28) * r, -49 + Math.sin(a - .28) * (r + 1)], [25 + Math.cos(a) * r * .42, -49 + Math.sin(a) * r * .46], [25 + Math.cos(a + .28) * r, -49 + Math.sin(a + .28) * (r + 1)]], '#fff3d8', { s: 0, lw: 0 }); }
    eye(c, 5, -56, 4.8, { w: '#ffe27a' }); line(c, [[-1, -61], [10, -60]], INK, 3.4);
    for (const [x, y, l] of [[20, -38 + o, 12 + o * 2], [28, -38 + o, 7 + o]]) { line(c, [[x, y], [x, y + l]], INK, 7); line(c, [[x, y - 1], [x, y + l]], '#9be36b', 3.8); }
    c.restore();
  },
  inkfish(c, f) {
    const h = [0, 4, -5][f || 0], r = [5, 7.5, 3.5][f || 0];
    for (const [x, X, Y] of [[-11, -27, -3], [-5, -14, 0], [8, 15, 0], [13, 27, -4]]) { tube(c, [[x, -18], [X * .7, -2, X, Y], [X + (X < 0 ? -7 : 7), Y - 3, X + (X < 0 ? -5 : 5), Y - 9]], '#7d5ad0', 5); }
    c.save(); c.translate(0, h);
    poly(c, [[-8, -66], [-30, -58], [-16, -46]], '#9a78ec', { s: 2.5 }); poly(c, [[8, -68], [26, -62], [16, -47]], '#9a78ec', { s: 2.5 });
    shape(c, '#6a48c0', p => { p.moveTo(-18, -27); p.quadraticCurveTo(-21, -56, 0, -80); p.quadraticCurveTo(21, -56, 18, -27); p.closePath(); }, { s: 6 });
    for (const [x, y, q] of [[-7, -56, 3], [3, -64, 2.2], [7, -52, 2.6], [-10, -44, 2]]) dot(c, x, y, q, '#3c2480');
    c.restore();
    ell(c, 0, -31 + h * .6, 20, 5.4, '#d99a2b', { s: 2.5 }); for (const x of [-13, -4, 5, 14]) dot(c, x, -30 + h * .6, 1.4, INK);
    ell(c, 1, -20, 19, 12, '#7d5ad0', { s: 4 });
    eye(c, -3, -22, 6.6, { w: '#fff0b8' }); eye(c, 12, -22, 6, { w: '#fff0b8' });
    line(c, [[-10, -30], [1, -27]], INK, 3); line(c, [[18, -30], [9, -27]], INK, 3);
    tube(c, [[10, -11], [20, -7, 29, -12]], '#b97a24', 6); ell(c, 32, -13, 4, 6, '#d99a2b', { s: 1.5 });
    dot(c, 38, -13, r + 1.4, '#05080f'); dot(c, 38, -13, r, '#2a1a4a'); dot(c, 36.4, -15, r * .3, '#a98af0');
  },
  egg(c) {
    ell(c, 0, -15, 14, 17, '#f5d98a', { s: 4.5 }); ell(c, -13, -8, 8, 9, '#e8c06a', { s: 2.5 }); ell(c, 13, -7, 8, 9, '#e8c06a', { s: 2.5 });
    dot(c, 3, -15, 6, 'rgba(120,50,110,.75)', 8); eye(c, 4, -17, 2.6);
    line(c, [[-8, -24], [-4, -20], [-7, -16]], INK, 1.8);
  },
  fry(c) {
    c.save(); c.scale(.8, .8);
    fin(c, [[-12, -18], [-30, -30], [-28, -8]], '#f07ab8');
    tube(c, [[-2, -8], [-4, 0]], '#8c4a94', 4); tube(c, [[8, -8], [10, 0]], '#8c4a94', 4);
    ell(c, 3, -18, 18, 14, '#b56ac0', { s: 4 }); eye(c, 8, -23, 7); line(c, [[8, -9], [15, -8, 20, -15]], INK, 2.6); teeth(c, 10, -10, 2, 4.4, 4); c.restore();
  },
  bullshark(c, f) {
    const g = f || 0, b = [0, 2, -2][g], sw = [0, -6, 8][g];
    poly(c, [[-24, -26], [-56, -52 + sw], [-46, -27 + sw * .5], [-56, -6 + sw], [-22, -14]], '#4f6578', { s: 4 });
    for (const [x, X] of [[-12, -15], [12, 16]]) { tube(c, [[x, -12], [X, -2]], '#4f6578', 10); ell(c, X + 4, -3, 10, 5, '#3c4f60', { s: 2 }); }
    c.save(); c.translate(0, b);
    poly(c, [[-22, -56], [-34, -84], [-4, -66]], '#4f6578', { s: 4 });
    tube(c, [[-20, -42], [-34, -32, -30, -20]], '#5d7589', 9); ell(c, -29, -17, 9.5, 9, '#5d7589', { s: 3 }); ell(c, -32, -28, 7, 4.4, '#d99a2b', { s: 2 });
    shape(c, '#6b869c', p => { p.moveTo(-28, -16); p.quadraticCurveTo(-36, -62, -2, -72); p.quadraticCurveTo(28, -74, 50, -52); p.quadraticCurveTo(50, -44, 30, -42); p.lineTo(26, -36); p.quadraticCurveTo(32, -18, 20, -9); p.quadraticCurveTo(-8, -2, -28, -16); }, { s: 7 });
    shape(c, '#e9efe6', p => { p.moveTo(-8, -10); p.quadraticCurveTo(-14, -32, 6, -38); p.lineTo(25, -36); p.quadraticCurveTo(31, -18, 19, -10); p.quadraticCurveTo(6, -6, -8, -10); }, { s: 3, lw: 1.8 });
    shape(c, '#7a1c28', p => { p.moveTo(8, -46); p.lineTo(46, -47); p.quadraticCurveTo(40, -34 + g, 22, -33 + g); p.quadraticCurveTo(10, -36, 8, -46); }, { s: 1.5 });
    teeth(c, 13, -46.5, 5, 6, 6); c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(16 + i * 6, -34.6 + g); c.lineTo(19 + i * 6, -41 + g); c.lineTo(22 + i * 6, -35.4 + g); } c.fillStyle = '#fdf6de'; c.fill();
    for (const [x, y, X, Y, q] of [[-4, -69, -14, -90, -20], [14, -71, 20, -93, 26]]) shape(c, '#f0dfb2', p => { p.moveTo(x - 6, y); p.quadraticCurveTo(q - 4, (y + Y) / 2, X, Y); p.quadraticCurveTo(q + 6, (y + Y) / 2 + 4, x + 7, y - 1); p.closePath(); }, { s: 2.5 });
    ell(c, -3, -69, 9, 3.6, '#d99a2b', { s: 1.5, r: -.2 }); ell(c, 14, -71, 9, 3.6, '#d99a2b', { s: 1.5, r: .1 });
    eye(c, 20, -58, 5.6, { w: '#ffd35a' }); dot(c, 22, -57, 2.2, '#c9281a'); line(c, [[10, -65], [27, -59]], INK, 4.4);
    for (const x of [-8, -2, 4]) line(c, [[x, -52], [x - 3, -42]], INK, 2);
    c.beginPath(); c.arc(46, -43, 6, 0, TAU); c.strokeStyle = INK; c.lineWidth = 5.4; c.stroke(); c.strokeStyle = '#f2c14a'; c.lineWidth = 2.6; c.stroke();
    if (g === 2) for (const [x, y, q] of [[56, -56, 4.5], [62, -61, 3.4], [58, -49, 3]]) { dot(c, x, y, q + 1.4, INK); dot(c, x, y, q, '#f6fbf4'); }
    tube(c, [[4, -38], [16, -26, 26, -26 - sw * .6]], '#5d7589', 10); ell(c, 22, -27 - sw * .4, 5, 7, '#d99a2b', { s: 2 }); ell(c, 32, -27 - sw * .6, 10.5, 10, '#6b869c', { s: 3.5 });
    for (const y of [-31, -26, -21]) line(c, [[37, y - sw * .6], [41.5, y - sw * .6]], INK, 2);
    c.restore();
  },
  wrack(c, f) {
    const g = f || 0, w = [0, 3, -4][g], up = [0, 6, -12][g];
    const frond = (pts, col, t) => { line(c, pts, INK, t + 4.6); line(c, pts, col, t); c.save(); c.translate(-1.2, -1.4); line(c, pts, 'rgba(220,255,170,.3)', t * .28); c.restore(); };
    for (const [x, h, q] of [[-26, 54, -12], [-14, 74, -7], [16, 76, 9], [28, 52, 13]]) frond([[x * .6, -26], [x - q * .4 + w, -h * .7, x + q + w, -h], [x + q * 2.3 + w, -h - 5, x + q * 2.4 + w, -h + 12]], '#2c6e3e', 7.5);
    shape(c, '#1f5636', p => { p.moveTo(-36, 0); p.quadraticCurveTo(-42, -48, 0, -60); p.quadraticCurveTo(42, -48, 36, 0); p.lineTo(25, -6); p.lineTo(15, 1); p.lineTo(4, -6); p.lineTo(-7, 1); p.lineTo(-17, -6); p.lineTo(-27, 1); p.closePath(); }, { s: 7 });
    for (const [x, X, col] of [[-16, -38, '#3f8f4a'], [-9, -24, '#57a860'], [18, 37, '#3f8f4a'], [-3, -11, '#3f8f4a'], [13, 25, '#57a860']]) frond([[x * .5, -56], [X * 1.05 + w * .5, -44, X + w * .5, -8]], col, 7);
    ell(c, 7, -34, 19, 13, '#0b1f18', { s: 0 });
    for (const x of [0, 15]) { glow(c, x, -35, 13, 'rgba(255,226,90,.75)'); eye(c, x, -35, 5.6, { w: '#ffe27a' }); }
    c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(-5 + i * 5, -25); c.lineTo(-2.5 + i * 5, -20.5); c.lineTo(i * 5, -25); } c.fillStyle = '#e9efe6'; c.fill();
    for (const [x, X, Y] of [[-12, -19, -76], [-3, -4, -84], [8, 11, -79], [16, 25, -71]]) poly(c, [[x - 5, -55], [X, Y], [x + 5, -55]], '#b07a42', { s: 2 });
    ell(c, 2, -55, 21, 5, '#d99a2b', { s: 2.5 }); dot(c, 2, -55, 3.4, INK); dot(c, 2, -55, 2, '#ff6a50');
    c.save(); c.translate(-22, -25); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - TAU / 4, r = i % 2 ? 3.6 : 9; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = '#ff8a4a'; c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke(); c.fill(); c.restore();
    frond([[26, -30], [44, -26, 46, -40 + up], [47, -54 + up, 56, -52 + up]], '#57a860', 8);
    for (const [x, y] of [[43, -33 + up * .6], [49, -46 + up]]) { dot(c, x + 5, y, 4.6, INK); dot(c, x + 5, y, 3, '#d8c05a'); }
    ell(c, 30, -28, 6, 7.5, '#d99a2b', { s: 2 });
  },
  oldpincers(c) {
    c.save(); c.scale(1.22, 1.22); crab(c, '#a8323e', '#7a2230');
    for (const [x, y, r] of [[-16, -29, 5], [-7, -34, 4], [17, -27, 4]]) { ell(c, x, y, r, r * .9, '#cfd6c4', { s: 1.2, lw: 1.8 }); dot(c, x, y, r * .4, INK); }
    line(c, [[-4, -24], [3, -18], [0, -14]], '#f0b8a8', 2); c.restore();
  },
  matron(c) {
    c.save(); c.scale(1.25, 1.25); E.brood(c);
    for (const [x, h] of [[-22, 12], [-14, 17], [-5, 13]]) poly(c, [[x - 4, -51], [x, -51 - h], [x + 4, -51]], '#f2c14a', { s: 1.2, lw: 2 });
    c.restore();
  },
  stormray(c) {
    c.translate(0, -14);
    glow(c, 0, -26, 56, 'rgba(120,200,255,.5)');
    tube(c, [[-26, -22], [-44, -20, -50, -4]], '#2f5f9c', 4);
    shape(c, '#3f7cc4', p => { p.moveTo(34, -26); p.quadraticCurveTo(14, -36, 2, -60); p.quadraticCurveTo(-6, -40, -30, -24); p.quadraticCurveTo(-12, -14, -2, 8); p.quadraticCurveTo(14, -12, 34, -26); }, { s: 7 });
    for (const [x, y] of [[2, -46], [-10, -28], [0, -8], [8, -34]]) dot(c, x, y, 3, '#d8f5ff');
    line(c, [[2, -54], [-3, -42], [5, -36], [-1, -20], [4, -8], [-1, 2]], '#f2ffff', 2.2);
    eye(c, 18, -33, 4.6, { w: '#ffe27a' }); eye(c, 19, -20, 4.6, { w: '#ffe27a' });
  },
  gulper(c) {
    tube(c, [[-24, -18], [-46, -14, -44, -34], [-42, -46, -52, -48]], '#2b2438', 8);
    shape(c, '#3d3350', p => { p.moveTo(-30, -16); p.quadraticCurveTo(-28, -66, 12, -68); p.quadraticCurveTo(44, -66, 46, -46); p.lineTo(6, -40); p.lineTo(46, -22); p.quadraticCurveTo(40, 0, 0, 0); p.quadraticCurveTo(-26, 0, -30, -16); }, { s: 8 });
    shape(c, '#d8446a', p => { p.moveTo(46, -46); p.lineTo(6, -40); p.lineTo(46, -22); p.quadraticCurveTo(34, -34, 46, -46); }, { s: 3, lw: 2 });
    c.beginPath(); for (let i = 0; i < 6; i++) { const x = 13 + i * 5.6; c.moveTo(x - 3, -40.6 - i * .9); c.lineTo(x, -32 - i); c.lineTo(x + 3, -41 - i * .9); c.moveTo(x - 3, -37 + i * 2.5); c.lineTo(x, -42 + i * 1.6); c.lineTo(x + 3, -35 + i * 2.5); } c.fillStyle = '#fdf6de'; c.fill();
    eye(c, 18, -56, 5.4, { w: '#ff9a5a' }); eye(c, 31, -55, 4.6, { w: '#ff9a5a' });
    for (const [x, y] of [[-16, -44], [-20, -28], [-8, -16], [10, -9]]) { glow(c, x, y, 10, 'rgba(120,255,220,.8)'); dot(c, x, y, 2.6, '#c8fff0'); }
  },
  ironsaw(c) {
    c.save(); c.scale(1.2, 1.2); E.sawfish(c);
    shape(c, '#77858a', p => { p.moveTo(-26, -24); p.quadraticCurveTo(-10, -41, 10, -37); p.lineTo(6, -22); p.lineTo(-18, -18); p.closePath(); }, { s: 4 });
    line(c, [[-10, -35], [-8, -20]], INK, 2); for (const [x, y] of [[-18, -25], [-13, -31], [-3, -33], [2, -27], [-4, -23]]) dot(c, x, y, 1.7, INK);
    c.restore();
  },
  choir(c) {
    for (const [x, y, s, f] of [[-20, -16, .8, -1], [20, -14, .8, 1], [0, 0, 1.1, 1]]) { c.save(); c.translate(x, y); c.scale(s * f, s); E.conch(c); c.restore(); }
  },
  dredger(c) {
    c.save(); c.scale(1.62, 1.62);
    crab(c, '#7f8a4a', '#5d6832');
    shape(c, '#6f5a42', p => { p.moveTo(-22, -30); p.lineTo(-16, -48); p.lineTo(12, -50); p.lineTo(18, -32); p.quadraticCurveTo(0, -38, -22, -30); }, { s: 4 });
    for (const x of [-12, -2, 8]) shape(c, '#3d4a4c', p => p.rect(x - 3.4, -46, 6.8, 7), { s: 1.2, lw: 1.6 });
    line(c, [[-10, -49], [-10, -60], [4, -60]], INK, 4.6); line(c, [[-10, -49], [-10, -60], [4, -60]], '#b5651d', 2); dot(c, 4, -57, 3, INK);
    for (const [x, y] of [[-20, -22], [18, -20], [-9, -10]]) { ell(c, x, y, 3.6, 3.2, '#cfd6c4', { s: 1, lw: 1.6 }); dot(c, x, y, 1.3, INK); }
    c.restore();
  },
  bell(c) {
    c.translate(0, -16);
    glow(c, 0, -40, 78, 'rgba(110,230,200,.5)');
    for (let i = -4; i <= 4; i++) { const x = i * 8; line(c, [[x, -20], [x + 8, -4, x - 6, 8], [x - 10, 16, x + 2, 22 - Math.abs(i) * 3]], INK, 5.6); line(c, [[x, -20], [x + 8, -4, x - 6, 8], [x - 10, 16, x + 2, 22 - Math.abs(i) * 3]], i % 2 ? '#8ff0d4' : '#4fb8a4', 3); }
    shape(c, '#3d8f7c', p => { p.moveTo(-44, -18); p.quadraticCurveTo(-30, -28, -29, -56); p.quadraticCurveTo(-26, -88, 0, -90); p.quadraticCurveTo(26, -88, 29, -56); p.quadraticCurveTo(30, -28, 44, -18); p.quadraticCurveTo(0, -4, -44, -18); }, { s: 9 });
    line(c, [[-33, -32], [0, -22, 33, -32]], INK, 2.6); line(c, [[-28, -62], [0, -54, 28, -62]], INK, 2.6);
    for (const [x, y, r] of [[-20, -44, 7], [16, -72, 5], [-12, -78, 4]]) { dot(c, x, y, r, 'rgba(180,220,120,.5)', r * .7); }
    line(c, [[12, -24], [8, -38], [15, -46], [10, -56]], INK, 2.4);
    c.beginPath(); c.arc(0, -96, 8, Math.PI * .85, TAU + .5); c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#3d8f7c'; c.lineWidth = 3.6; c.stroke();
    eye(c, 2, -44, 9, { w: '#eaffb0', dx: 2 }); eye(c, 21, -44, 7, { w: '#eaffb0', dx: 2 });
    dot(c, 4, -10, 9.5, INK); dot(c, 4, -10, 7, '#c9a24a');
  },
  tentacle(c) {
    tube(c, [[-6, 0], [-14, -30, 2, -48], [16, -64, 30, -54], [38, -46, 28, -40]], '#7a3a6e', 14);
    for (const [x, y, r] of [[-1, -12, 3.6], [-1, -25, 3.4], [5, -38, 3.2], [14, -48, 2.8], [23, -49, 2.4]]) { dot(c, x, y, r + 1, INK); dot(c, x, y, r, '#f0b0c8'); dot(c, x, y, r * .4, '#7a3a6e'); }
    c.beginPath(); c.ellipse(-6, 0, 18, 5.4, 0, 0, TAU); c.fillStyle = '#123f48'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    line(c, [[-20, 0], [-12, -3, -4, 0], [4, 3, 10, 0]], '#cfe9df', 1.8);
  },
  mother(c) {
    glow(c, 0, -50, 100, 'rgba(255,80,120,.3)');
    for (const [a, w] of [[[[-26, -6], [-60, -2, -54, -32], [-50, -48, -62, -50]], 11], [[[26, -6], [60, -2, 56, -30], [52, -48, 64, -52]], 11], [[[-14, -2], [-30, 10, -46, 2]], 10], [[[14, -2], [30, 10, 48, 2]], 10]]) tube(c, a, '#6b2f5e', w);
    shape(c, '#8c3f78', p => { p.moveTo(-34, -10); p.quadraticCurveTo(-46, -50, -30, -84); p.quadraticCurveTo(-18, -112, 8, -110); p.quadraticCurveTo(36, -104, 38, -70); p.quadraticCurveTo(42, -34, 34, -10); p.quadraticCurveTo(0, 8, -34, -10); }, { s: 10 });
    for (const [x, y, r] of [[-18, -88, 6], [-4, -98, 4.5], [18, -94, 5], [-28, -66, 4]]) dot(c, x, y, r, 'rgba(255,190,210,.35)');
    for (const [x, y, r] of [[-6, -54, 12], [22, -54, 10.5]]) { dot(c, x, y, r + 2.4, INK); dot(c, x, y, r, '#ffd35a'); c.beginPath(); c.ellipse(x + 2, y, r * .8, r * .3, 0, 0, TAU); c.fillStyle = INK; c.fill(); dot(c, x - r * .3, y - r * .45, r * .2, '#fff'); }
    line(c, [[-22, -72], [-4, -68]], INK, 5); line(c, [[34, -72], [18, -67]], INK, 5);
    poly(c, [[2, -32], [16, -32], [9, -16]], '#e2d8b8', { s: 2 }); line(c, [[3, -32], [9, -27, 15, -32]], INK, 2.4);
    for (const x of [-24, -12, 26]) { dot(c, x, -12, 4.4, INK); dot(c, x, -12, 3, '#f0b0c8'); }
  }
};
// A little trawler sitting along the river (the board's x axis). d: which way the bow points.
function boat(c, d) {
  const P = (l, w, h) => [50 * (l - w), 25 * (l + w) - h], wood = '#b8693a', red = '#c8452f', cream = '#efe6d0';
  const box = (l0, l1, w, h0, h1, f) => {
    poly(c, [P(l0, w, h0), P(l1, w, h0), P(l1, w, h1), P(l0, w, h1)], f, { s: 0, lw: 2 });
    poly(c, [P(l1, w, h0), P(l1, -w, h0), P(l1, -w, h1), P(l1, w, h1)], shade(f, -.2), { s: 0, lw: 2 });
    poly(c, [P(l0, w, h1), P(l1, w, h1), P(l1, -w, h1), P(l0, -w, h1)], shade(f, .15), { s: 0, lw: 2 });
  };
  // foam where it meets the water, then the hull: near side, a painted band, and the deck inside its rail
  c.beginPath(); c.ellipse(0, 1, 35, 11, .46, 0, TAU); c.fillStyle = 'rgba(230,251,255,.5)'; c.fill();
  const bow = P(.6 * d, 0, 25), stern = P(-.54 * d, 0, 20), ends = d > 0 ? [stern, bow] : [bow, stern], lift = d > 0 ? [16, 18] : [18, 16];
  const near = [ends[0], P(-.3, .24, lift[0]), P(.3, .24, lift[1]), ends[1]], far = [P(.3, -.24, lift[1]), P(-.3, -.24, lift[0])];
  poly(c, [...near, P(.46, 0, 0), P(.24, .18, -1), P(-.24, .18, -1), P(-.44, 0, 0)], red, { s: 4 });
  poly(c, [...near, ...near.slice().reverse().map(([x, y]) => [x, y + 6])], cream, { s: 0, lw: 1.8 });
  poly(c, [...near, ...far], wood, { s: 2 });
  // wheelhouse towards the stern, mast and lamp towards the bow
  const a = d > 0 ? -.34 : .02;
  box(a, a + .32, .14, 17, 40, cream);
  const win = (l) => poly(c, [P(l, .14, 27), P(l + .1, .14, 27), P(l + .1, .14, 35), P(l, .14, 35)], '#8fd6d8', { s: 0, lw: 1.6 });
  win(a + .04); win(a + .18);
  box(a - .03, a + .35, .18, 40, 45, '#37657a');
  const [mx, my] = P(.26 * d, 0, 18);
  line(c, [[mx, my], [mx, my - 46]], INK, 6); line(c, [[mx, my], [mx, my - 46]], '#8a5a34', 3);
  poly(c, [[mx, my - 46], [mx - 17 * d, my - 40], [mx, my - 33]], '#f2c14a', { s: 0, lw: 2 });
  ell(c, mx, my - 25, 4, 5, '#ffe9a0', { s: 0, lw: 2 }); glow(c, mx, my - 25, 15, 'rgba(255,210,90,.7)');
}
const O = {
  barrel(c) {
    shape(c, '#a85a2c', p => { p.moveTo(-14, -2); p.quadraticCurveTo(-21, -18, -14, -34); p.lineTo(14, -34); p.quadraticCurveTo(21, -18, 14, -2); p.quadraticCurveTo(0, 4, -14, -2); }, { s: 5 });
    for (const y of [-27, -9]) { line(c, [[-16.5, y], [0, y + 5, 16.5, y]], INK, 5.6); line(c, [[-16, y], [0, y + 5, 16, y]], '#8f9a9c', 2.8); }
    ell(c, 0, -34, 14, 4.6, '#c97a42', { s: 1.5 }); line(c, [[2, -35], [8, -44, 14, -42]], INK, 3.6); line(c, [[2, -35], [8, -44, 14, -42]], '#f4e3b8', 1.6); glow(c, 14, -42, 10, 'rgba(255,170,60,.9)');
    shape(c, '#f4e3b8', p => EL(p, 0, -16, 6.4, 6.4), { s: 0, lw: 1.8 }); line(c, [[-2.6, -18.6], [2.6, -13.4]], '#d8392b', 2); line(c, [[2.6, -18.6], [-2.6, -13.4]], '#d8392b', 2);
  },
  buoy(c) {
    shape(c, '#d8392b', p => { p.moveTo(-20, -8); p.lineTo(20, -8); p.lineTo(16, 1); p.lineTo(-16, 1); p.closePath(); }, { s: 2.5 });
    poly(c, [[-14, -8], [-6, -44], [6, -44], [14, -8]], '#f7f3e4', { s: 4 }); poly(c, [[-11.4, -20], [-8.8, -32], [8.8, -32], [11.4, -20]], '#d8392b', { s: 2 });
    ell(c, 0, -49, 7, 6.5, '#ffe9a0', { s: 1.5 }); glow(c, 0, -49, 18, 'rgba(255,210,90,.7)');
  },
  boat(c) { boat(c, 1); },
  boat2(c) { boat(c, -1); },
  rod(c) {
    poly(c, [[-16, 0], [-8, -10], [8, -10], [16, 0]], '#7a5a3c', { s: 2.5 });
    line(c, [[0, -8], [0, -64]], INK, 7); line(c, [[0, -8], [0, -64]], '#c97a42', 3.2);
    for (const y of [-22, -32, -42]) ell(c, 0, y, 9 - (y + 22) * -.15, 3.8, '#e2ece8', { s: 1.2, lw: 2 });
    poly(c, [[-4, -62], [0, -82], [4, -62]], '#f2c14a', { s: 1 }); glow(c, 0, -78, 20, 'rgba(130,220,255,.9)');
  }
};
A.ALL = Object.assign({}, W, E, O);
// Where the health pips go and how wide the shadow is.
A.TOP = { boat: 84, boat2: 84, bosun: 84, frogman: 86, walrus: 78, otter: 82, harpooner: 78, keeper: 82, kite: 94, dynamo: 92, lineman: 90, stoker: 84, bellows: 78, wick: 108, selkie: 84, drifter: 92, sluice: 88, sapper: 86, fuse: 110, mortar: 96, mimic: 100, jester: 92, shade: 96, drummer: 110, bugler: 110, piper: 98, bulkhead: 86, rivet: 80, anchor: 90, nipper: 56, spitter: 62, urchin: 62, skipper: 52, puffer: 64, hermit: 62, sawfish: 60, jelly: 70, eel: 66, angler: 78, conch: 68, brood: 62, kelper: 70, worm: 62, egg: 38, fry: 34, oldpincers: 68, bullshark: 88, wrack: 86, mantis: 68, hagfish: 72, inkfish: 78, matron: 92, stormray: 82, gulper: 76, ironsaw: 72, choir: 80, dredger: 106, bell: 126, mother: 118, tentacle: 76, barrel: 52, buoy: 62, rod: 88 };
A.WIDE = { bullshark: 1.3, wrack: 1.4, dredger: 1.7, mother: 1.8, bell: 1.5, oldpincers: 1.3, matron: 1.3, gulper: 1.3, ironsaw: 1.3, choir: 1.3, stormray: 1.1, egg: .7, fry: .6 };

// One fixed pixel grid for every sprite, independent of zoom and display density.
const SPRITE_PIXEL = A.pixelSize = 1.25;
const cache = new Map();
// Monsters drawn in code with three idle poses, as the sheets have: [rest ms, action ms].
A.LIVE = { mantis: [980, 420], hagfish: [1120, 560], inkfish: [1020, 520], bullshark: [1040, 520], wrack: [1180, 600] };
// Super monsters are blue: brightness picked off this ramp, for any that have no blue sheet.
const BLUES = [[0, 8, 18, 38], [70, 20, 58, 134], [130, 47, 114, 214], [190, 127, 188, 255], [255, 234, 246, 255]];
const blue = v => { const i = BLUES.findIndex(b => v <= b[0]), b = BLUES[Math.max(1, i)], a = BLUES[Math.max(1, i) - 1], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => a[j] + (b[j] - a[j]) * t); };
A.sprite = (type, _px, tint, frame, sup) => {
  const live = A.LIVE[type], f = live && (frame === 1 || frame === 2) ? frame : 0, sb = sup && E[type];
  const key = type + '|' + f + '|' + (tint || '') + (sb ? '|s' : '');
  let im = cache.get(key);
  if (im) return im;
  if (cache.size > 260) cache.clear();

  im = document.createElement('canvas');
  im.width = 220 / SPRITE_PIXEL;
  im.height = 180 / SPRITE_PIXEL;
  const c = im.getContext('2d');
  c.scale(1 / SPRITE_PIXEL, 1 / SPRITE_PIXEL);
  c.translate(110, 145);
  (A.ALL[type] || E.nipper)(c, f);

  // Step the edge coverage and glow opacity so each pixel reads as a block.
  const pixels = c.getImageData(0, 0, im.width, im.height);
  for (let i = 3; i < pixels.data.length; i += 4) {
    pixels.data[i] = live ? pixels.data[i] > 118 ? 255 : 0 : Math.round(pixels.data[i] * 4 / 255) * 255 / 4;
    if (sb && pixels.data[i]) { const d = pixels.data, n = blue(d[i - 3] * .3 + d[i - 2] * .59 + d[i - 1] * .11); d[i - 3] = n[0]; d[i - 2] = n[1]; d[i - 1] = n[2]; }
  }
  c.putImageData(pixels, 0, 0);

  if (tint) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = tint;
    c.fillRect(0, 0, im.width, im.height);
  }
  cache.set(key, im);
  return im;
};
// Draws a cached sprite at x, y (feet), k = board scale, dpr = device pixels per css pixel.
A.draw = (c, type, x, y, k, dpr, o) => {
  o = o || {};
  const im = A.sprite(type, k * dpr, o.tint, o.frame, o.sup);
  c.save();
  c.translate(x, y);
  if (o.rot) c.rotate(o.rot);
  c.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  if (o.clip !== undefined) { c.beginPath(); c.rect(-110 * k, -145 * k, 220 * k, 145 * k + o.clip); c.clip(); }
  c.imageSmoothingEnabled = false;
  c.drawImage(im, -110 * k, -145 * k, 220 * k, 180 * k);
  c.restore();
};
// A portrait for the HUD and menus: divers have watercolour paintings (src/sprites/crew-portraits, 240x276),
// anything else is its board sprite on a canvas, at the given zoom and offset.
A.portrait = (type, w, h, zoom, yoff) => {
  if (UT.W[type]) {
    const i = new Image(); i.className = 'face'; i.alt = ''; i.draggable = false; i.decoding = 'sync';
    i.style.width = w + 'px'; i.style.height = h + 'px'; i.src = `src/sprites/crew-portraits/${type}.webp`;
    return i;
  }
  const d = Math.min(3, window.devicePixelRatio || 1), el = document.createElement('canvas');
  el.width = w * d; el.height = h * d; el.style.width = w + 'px'; el.style.height = h + 'px';
  const c = el.getContext('2d'); c.scale(d, d);
  A.draw(c, type, w / 2, h - 4 + (yoff || 0), zoom, d);
  return el;
};

// ---------- houses, rocks, reeds; origin is the middle of the tile top
A.house = (c, hp, kind, act, lit) => {
  const wall = ['#efe6d0', '#d9cdb8', '#9aa5a8'][act], roof = [['#c8452f', '#37657a', '#c8452f', '#4a7a55'], ['#7d5a8c', '#a0543f', '#7d5a8c', '#54708c'], ['#454f63', '#6b3f4c', '#454f63', '#39565a']][act][kind % 4];
  const win = lit === false ? '#33464a' : '#ffd96a';
  const block = (x, y, w, h, r, tall) => {
    // two visible faces of a small iso house
    const hw = w, hh = w * .5;
    poly(c, [[x - hw, y - hh * 0], [x, y + hh], [x, y + hh - h], [x - hw, y - h]], wall, { s: 0, lw: 2 });
    poly(c, [[x + hw, y], [x, y + hh], [x, y + hh - h], [x + hw, y - h]], shade(wall, -.2), { s: 0, lw: 2 });
    poly(c, [[x - hw - 3, y - h + 1], [x + 1, y + hh - h + 3], [x - 1, y - h - r + hh * .4], [x - hw * .55, y - h - r - hh * .1]], roof, { s: 0, lw: 2 });
    poly(c, [[x + hw + 3, y - h + 1], [x + 1, y + hh - h + 3], [x - 1, y - h - r + hh * .4], [x + hw * .45, y - h - r - hh * .12]], shade(roof, -.24), { s: 0, lw: 2 });
    poly(c, [[x - hw * .55, y - h - r - hh * .1], [x - 1, y - h - r + hh * .4], [x + hw * .45, y - h - r - hh * .12]], shade(roof, .14), { s: 0, lw: 1.6 });
    // Raised seams catch salt light on the weather side of the tin roof.
    for (const u of [.32, .65]) {
      const ax = x - hw * .55 * u, ay = y - h - r + hh * (.4 - .5 * u);
      const bx = x - (hw + 3) * u, by = y - h + hh * (1 - u);
      line(c, [[ax, ay], [bx, by]], shade(roof, .36), 2.6);
    }
    // A cross-braced storm shutter on the seaward wall.
    poly(c, [[x+3,y+hh-12],[x+11,y+hh-16],[x+11,y+hh-6],[x+3,y+hh-2]], '#364e52', {s:0,lw:1});
    line(c, [[x+4,y+hh-5],[x+10,y+hh-13]], '#ba9767', 2);
    const rows = tall ? [[0, .34], [0, .68]] : [[0, .5]];
    for (const [, v] of rows) for (const u of [.28, .68]) {
      const a = x - hw + hw * u, b = y + hh * u - h * v;
      poly(c, [[a - 3, b - 4.5], [a + 3, b - 1.5], [a + 3, b + 5], [a - 3, b + 2]], win, { s: 0, lw: 1.5 });
      if (lit !== false) glow(c, a, b, 9, 'rgba(255,200,80,.55)');
      const a2 = x + hw * (1 - u), b2 = y + hh * u - h * v;
      poly(c, [[a2 - 3, b2 - 1.5], [a2 + 3, b2 - 4.5], [a2 + 3, b2 + 2], [a2 - 3, b2 + 5]], lit === false ? win : '#f0b048', { s: 0, lw: 1.5 });
    }
  };
  c.beginPath(); c.ellipse(5, 5, 36, 16, 0, 0, TAU); c.fillStyle = 'rgba(3,18,24,.28)'; c.fill();
  if (hp >= 2) { block(0, 1, 25, 37, 17, true); poly(c, [[8, -62], [14, -59], [14, -48], [8, -50]], shade(wall, -.3), { s: 0, lw: 1.8 }); }
  else if (kind % 2) { block(0, 1, 25, 18, 16); poly(c, [[9, -41], [15, -38], [15, -27], [9, -29]], shade(wall, -.3), { s: 0, lw: 1.8 }); }
  else { block(9, -4, 17, 16, 12); block(-9, 5, 16, 14, 11); }
};
A.rock = (c, hp, kind, act) => {
  const f = ['#8a948c', '#97857c', '#4f5568'][act];
  c.beginPath(); c.ellipse(4, 5, 34, 15, 0, 0, TAU); c.fillStyle = 'rgba(3,18,24,.28)'; c.fill();
  poly(c, [[-30, 4], [-26, -16], [-12, -30 - kind * 2], [2, -20], [8, 8], [-8, 13]], f, { s: 6 });
  poly(c, [[2, 10], [0, -14], [12, -36 + kind * 3], [27, -18], [32, 4], [16, 13]], shade(f, -.08), { s: 6 });
  const lichen = ['#a4bc71', '#d9b27a', '#aaa0c9'][act];
  poly(c, [[-26,-16],[-12,-30-kind*2],[-5,-25],[-13,-21],[-17,-16]], lichen, {s:0,lw:0});
  poly(c, [[12,-36+kind*3],[27,-18],[20,-15],[14,-20],[7,-13]], shade(f,.33), {s:0,lw:0});
  line(c, [[4,1],[12,-7],[18,-6],[26,-13]], shade(f,.46), 2.5);
  if (hp < 2) { line(c, [[12, -32], [8, -16], [16, -8], [10, 4]], INK, 2.4); line(c, [[-14, -26], [-18, -10], [-10, -2]], INK, 2.4); }
};
// front: only the clumps nearer than whoever is standing in them; false: only the ones behind
A.reeds = (c, kind, act, front) => {
  const f = [['#5f9a48', '#7fb85a'], ['#a08a3c', '#c8b05a'], ['#5a4a7a', '#8068a8']][act];
  // Back-to-front clumps of salt grass, with bent blades and copper seed heads.
  for (let i = front ? 6 : 0; i < (front === false ? 6 : 9); i++) {
    const x = ((i * 17 + kind * 7) % 47) - 23;
    const y = i * 2 - 8, h = (14 + (i * 7 + kind) % 13) * (i < 6 ? 1 : .7);   // the front ones are short, so small monsters can be seen
    poly(c, [[x-3,y],[x-11,y-h*.65],[x-5,y-h*.49],[x,y-3],
      [x+1,y-h*.8],[x+7,y-h],[x+4,y-6],[x+10,y-11],[x+4,y+1]], f[i%2], {s:2,lw:1.6});
    if (i % 3 === 0) {
      line(c, [[x,y],[x-2,y-h],[x+1,y-h-4]], '#475940', 2.5);
      dot(c,x+1,y-h-4,2.6,'#ba8650',4.4);
    }
  }
};
A.rubble = c => { for (const [x, y, w] of [[-14, 0, 9], [2, 5, 11], [12, -3, 8], [-2, -6, 7]]) poly(c, [[x - w, y], [x - w * .4, y - w * .7], [x + w * .6, y - w * .5], [x + w, y + 1], [x, y + w * .5]], '#8f8577', { s: 2, lw: 1.8 }); line(c, [[-6, -2], [6, -14]], INK, 5); line(c, [[-6, -2], [6, -14]], '#7a5a3c', 2.4); };
function shade(h, k) {
  const n = parseInt(h.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
A.shade = shade;
A.PAL = [
  { top: ['#7fb069', '#76a862', '#88b872'], side: '#8a6b4a', side2: '#6b5038', shore: '#e3d3a0', water: '#1f7f86', water2: '#2b98a0', deep: '#0f4c58', sky: ['#0d3b48', '#1a6470'], far: '#134f5b' },
  { top: ['#c2b07a', '#b8a56e', '#cbb985'], side: '#7a5f54', side2: '#5c4540', shore: '#e8dcc0', water: '#5f7f8c', water2: '#7a9aa4', deep: '#37505f', sky: ['#33354f', '#6d6a80'], far: '#4b4f68' },
  { top: ['#6b6a80', '#62617a', '#757488'], side: '#3d3a52', side2: '#2b283d', shore: '#9a8fa8', water: '#2b3b72', water2: '#42589e', deep: '#171a40', sky: ['#1c1226', '#57284a'], far: '#34182f' }
];
})(typeof globalThis !== 'undefined' ? globalThis : window);
