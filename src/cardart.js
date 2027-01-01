// Hydro Homies: little staged scenes for the cards, and drawings for relics, bottles, map marks and statuses.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART, { ell, poly, dot, line, tube, glow, shape, EL, INK } = A, TAU = Math.PI * 2;
let c = null, D = 1;

// ---------- props
const u = (type, x, y, k, flip, o) => A.draw(c, type, x, y, k || .62, D, Object.assign({ flip: !!flip }, o));
const house = (x, y, k, hp, kind) => { c.save(); c.translate(x, y); c.scale(k, k); A.house(c, hp || 1, kind === undefined ? 1 : kind, 0); c.restore(); };
const rock = (x, y, k) => { c.save(); c.translate(x, y); c.scale(k, k); A.rock(c, 2, 1, 0); c.restore(); };
const arrow = (x1, y1, x2, y2, col, w) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = (w || 6) * 1.5;
  const bx = x2 - Math.cos(a) * h, by = y2 - Math.sin(a) * h;
  const body = (ww, cc) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(bx, by); c.lineWidth = ww; c.strokeStyle = cc; c.lineCap = 'butt'; c.stroke(); };
  body((w || 6) + 4, INK);
  c.beginPath(); c.moveTo(x2, y2); c.lineTo(bx + Math.sin(a) * h, by - Math.cos(a) * h); c.lineTo(bx - Math.sin(a) * h, by + Math.cos(a) * h); c.closePath();
  c.fillStyle = col || '#fff8e4'; c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fill(); body(w || 6, col || '#fff8e4');
};
const bolt = (pts, w) => { line(c, pts, INK, (w || 4) + 4); line(c, pts, '#ffe25a', w || 4); line(c, pts, '#fffbe0', (w || 4) * .4); };
const zap = (x, y, h) => { poly(c, [[x + 2, y - h], [x - h * .26, y - h * .42], [x - 1, y - h * .45], [x - h * .12, y], [x + h * .28, y - h * .62], [x + h * .05, y - h * .58], [x + h * .24, y - h]], '#ffe25a', { s: 0 }); };
const flame = (x, y, s) => {
  const rows = [
    '.....o.....', '.....oo....', '....ooo....', '..o.oyoo...',
    '..oooyoo.o.', '.oooyyyooo.', '.ooyyyyyo..', 'oooywyyoooo',
    'ooywwwyyooo', 'ooywwwyyooo', '.ooyyyyooo.', '..ooooooo..'
  ];
  const colors = { o: '#f3652a', y: '#ffb635', w: '#fff1a0' };
  const pixel = 2.5 * s;
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < rows[row].length; col++) {
      const color = colors[rows[row][col]];
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(x + (col - 5) * pixel, y + (row - 11) * pixel, pixel, pixel);
    }
  }
};
const bubble = (x, y, r) => {
  const steps = 15, pixel = r / steps;
  for (let row = -steps; row <= steps; row++) {
    const outer = Math.floor(Math.sqrt(steps * steps - row * row));
    const inner = Math.max(0, Math.floor(Math.sqrt(Math.max(0, 13 * 13 - row * row))));
    const top = y + row * pixel;
    c.fillStyle = 'rgba(97,196,240,.16)';
    c.fillRect(x - outer * pixel, top, (outer * 2 + 1) * pixel, pixel);
    c.fillStyle = row < -5 ? 'rgba(218,254,255,.83)' : 'rgba(97,209,241,.64)';
    if (!inner) c.fillRect(x - outer * pixel, top, (2 * outer + 1) * pixel, pixel);
    else {
      c.fillRect(x - outer * pixel, top, (outer - inner + 1) * pixel, pixel);
      c.fillRect(x + inner * pixel, top, (outer - inner + 1) * pixel, pixel);
    }
  }
  c.fillStyle = 'rgba(236,255,255,.84)';
  c.fillRect(x - 9 * pixel, y - 9 * pixel, 4 * pixel, pixel);
  c.fillRect(x - 10 * pixel, y - 8 * pixel, 2 * pixel, pixel);
};
const boom = (x, y, r, col) => { const pts = (R, q) => { const a = []; for (let i = 0; i < 18; i++) { const t = i / 18 * TAU + .2, rr = i % 2 ? R * q : R; a.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr]); } return a; }; poly(c, pts(r, .62), col || '#f0652a', { s: 0 }); poly(c, pts(r * .68, .6), '#ffd35a', { s: 0, lw: 0 }); poly(c, pts(r * .36, .6), '#fffbe0', { s: 0, lw: 0 }); };
const hit = (x, y, r) => boom(x, y, r || 13, '#fffbe0');
const splash = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s || 1, s || 1); shape(c, '#bfe8ee', p => { p.moveTo(-30, 4); p.quadraticCurveTo(-30, -12, -38, -20); p.quadraticCurveTo(-20, -16, -16, -4); p.quadraticCurveTo(-16, -22, -20, -34); p.quadraticCurveTo(-4, -22, -2, -6); p.quadraticCurveTo(4, -24, 14, -32); p.quadraticCurveTo(10, -16, 16, -4); p.quadraticCurveTo(22, -14, 36, -18); p.quadraticCurveTo(28, -8, 30, 4); p.quadraticCurveTo(0, 14, -30, 4); }, { s: 3 }); for (const [a, b] of [[-28, -32], [0, -40], [24, -38]]) ell(c, a, b, 3, 4, '#e6fbff', { s: 0, lw: 1.8 }); c.restore(); };
const sea = (y, col) => { c.beginPath(); c.moveTo(-10, 100); c.lineTo(-10, y); for (let x = -10; x < 170; x += 20) c.quadraticCurveTo(x + 10, y - 7, x + 20, y); c.lineTo(170, 100); c.closePath(); c.fillStyle = col || '#1f7f86'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); };
const stars = (x, y) => { for (const [a, b, r] of [[-13, 0, 5], [0, -5, 6.5], [13, 0, 5]]) { const p = []; for (let i = 0; i < 10; i++) { const t = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * .45 : r; p.push([x + a + Math.cos(t) * q, y + b + Math.sin(t) * q]); } poly(c, p, '#ffe25a', { s: 0, lw: 1.8 }); } };
const cracks = (x, y, s) => { s = s || 1; for (const p of [[[0, 0], [5, -8], [2, -14], [9, -22]], [[0, 0], [-8, -4], [-13, -12]], [[0, 0], [9, 4], [16, 2]], [[0, 0], [-4, 8], [-12, 11]], [[0, 0], [4, 9], [2, 16]]]) { const q = p.map(([a, b]) => [x + a * s, y + b * s]); line(c, q, '#fffbe0', 5.4); line(c, q, INK, 2.6); } };
const wind = (x, y, w, flip) => { const f = flip ? -1 : 1; for (const [a, l] of [[-9, 1], [0, 1.25], [9, .9]]) { const p = [[x, y + a], [x + f * w * l, y + a], [x + f * (w * l + 9), y + a - 8, x + f * (w * l + 1), y + a - 8]]; line(c, p, INK, 7); line(c, p, '#f4fbf4', 3); } };
const rope = (x1, y1, x2, y2, sag) => { const p = [[x1, y1], [(x1 + x2) / 2, (y1 + y2) / 2 + (sag || 0), x2, y2]]; line(c, p, INK, 5.4); line(c, p, '#e8d5a0', 2.6); };
const ground = (y, col) => { c.fillStyle = col || 'rgba(8,28,32,.28)'; c.beginPath(); c.ellipse(75, y, 70, 9, 0, 0, TAU); c.fill(); };
const ring = (x, y, r, col) => { c.beginPath(); c.ellipse(x, y, r, r * .5, 0, 0, TAU); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = col || '#ffe25a'; c.lineWidth = 3.4; c.stroke(); };
const ball = (x, y, r) => ell(c, x, y, r, r, '#4b5a60', { s: 3 });
const plus = (x, y, s, col) => { const a = s * .34; poly(c, [[x - a, y - s], [x + a, y - s], [x + a, y - a], [x + s, y - a], [x + s, y + a], [x + a, y + a], [x + a, y + s], [x - a, y + s], [x - a, y + a], [x - s, y + a], [x - s, y - a], [x - a, y - a]], col || '#7fd06a', { s: 1.5 }); };
const cardp = (x, y, r, col) => { c.save(); c.translate(x, y); c.rotate(r); shape(c, '#f7f3e4', p => p.rect(-11, -16, 22, 32), { s: 2 }); c.fillStyle = col || '#e9b92f'; c.fillRect(-8, -13, 16, 12); c.fillStyle = 'rgba(12,27,31,.4)'; c.fillRect(-7, 3, 14, 2.5); c.fillRect(-7, 8, 10, 2.5); c.restore(); };
const hole = (x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * .45, 0, 0, TAU); c.fillStyle = '#5f4a34'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.beginPath(); c.ellipse(x, y + 1, r * .68, r * .28, 0, 0, TAU); c.fillStyle = '#1a1210'; c.fill(); };
const lamp = (x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); glow(c, 0, -20, 40, 'rgba(255,215,100,.8)'); poly(c, [[-9, 0], [-6, -34], [6, -34], [9, 0]], '#f7f3e4', { s: 2.5 }); poly(c, [[-8, -8], [-7, -17], [7, -17], [8, -8]], '#d8392b', { s: 1 }); shape(c, '#ffe9a0', p => p.rect(-5.5, -45, 11, 11), { s: 1 }); poly(c, [[-8, -45], [0, -54], [8, -45]], '#d8392b', { s: 1 }); c.restore(); };

// ---------- the scenes (150 wide, 84 tall)
const night = a => { c.fillStyle = `rgba(14,16,40,${a})`; c.fillRect(0, 0, 150, 84); };
const fin = (x, y, s) => shape(c, '#4b5a60', p => { p.moveTo(x - 15 * s, y); p.quadraticCurveTo(x - 2 * s, y - 8 * s, x + 5 * s, y - 25 * s); p.quadraticCurveTo(x + 8 * s, y - 8 * s, x + 14 * s, y); p.closePath(); }, { s: 2 });
const S = {
  // the omens
  fog: () => { night(.35); ell(c, 75, 46, 38, 36, '#b98a3e', { s: 6 }); dot(c, 75, 46, 25, INK); dot(c, 75, 46, 21, '#cfdcdc'); for (const [x, y, r] of [[66, 40, 11], [84, 50, 12], [70, 57, 9]]) ell(c, x, y, r, r * .7, '#eef4f2', { s: 0, lw: 0 }); line(c, [[64, 34], [76, 44, 88, 36]], '#1d3338', 5); for (const [x, y] of [[43, 28], [107, 28], [43, 64], [107, 64]]) dot(c, x, y, 3.4, INK); },
  bends: () => { c.fillStyle = '#1d5f73'; c.fillRect(0, 0, 150, 84); u('bosun', 78, 80, .72, 0, { rot: .55 }); for (const [x, y, r] of [[34, 60, 8], [46, 36, 5], [28, 22, 10], [112, 62, 6], [124, 34, 11], [102, 14, 6], [58, 12, 7]]) bubble(x, y, r); stars(96, 20); },
  barnacles: () => { sea(60); for (const x of [54, 92]) { tube(c, [[x, -4], [x, 56]], '#2d6ca8', 18); shape(c, '#5b4a3c', p => { p.moveTo(x - 13, 74); p.lineTo(x - 13, 48); p.lineTo(x + 11, 48); p.lineTo(x + 12, 60); p.quadraticCurveTo(x + 27, 62, x + 27, 74); p.closePath(); }, { s: 3 }); for (const [a, b, r] of [[-8, 26, 6], [6, 34, 7], [-5, 46, 7], [8, 56, 6], [-7, 64, 7], [13, 68, 6], [4, 16, 5]]) { poly(c, [[x + a - r, b + r * .7], [x + a - r * .5, b - r * .7], [x + a + r * .5, b - r * .7], [x + a + r, b + r * .7]], '#d9d3bd', { s: 1.5 }); dot(c, x + a, b - r * .5, r * .3, INK); } } },
  debt: () => { ground(78); c.save(); c.translate(75, 44); c.rotate(-.06); shape(c, '#e8dcb8', p => p.rect(-36, -36, 72, 74), { s: 4 }); for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { const x = -26 + k * 30, y = -26 + r * 20; for (let i = 0; i < 4; i++) line(c, [[x + i * 5, y], [x + i * 5, y + 12]], INK, 2.4); line(c, [[x - 3, y + 11], [x + 18, y + 1]], '#a3312c', 2.8); } c.restore(); poly(c, [[106, -4], [114, -4], [112, 30], [108, 30]], '#c9d3d2', { s: 2 }); },
  dinner: () => { night(.3); sea(60); for (const [x, s] of [[22, .8], [52, .6], [128, .9]]) fin(x, 64, s); line(c, [[84, -4], [84, 10]], INK, 6); shape(c, '#d99a2b', p => { p.moveTo(62, 50); p.quadraticCurveTo(68, 42, 69, 26); p.quadraticCurveTo(70, 9, 84, 9); p.quadraticCurveTo(98, 9, 99, 26); p.quadraticCurveTo(100, 42, 106, 50); p.closePath(); }, { s: 4 }); dot(c, 84, 53, 5.5, INK); dot(c, 84, 53, 3.4, '#f5d98a'); for (const r of [32, 41]) for (const f of [0, Math.PI]) { c.beginPath(); c.arc(84, 30, r, f - .45, f + .45); c.strokeStyle = '#fffbe0'; c.lineWidth = 2.6; c.stroke(); } },
  albatross: () => { night(.28); shape(c, '#f1efe4', p => { p.moveTo(75, 40); p.quadraticCurveTo(44, 10, -4, 26); p.quadraticCurveTo(38, 32, 64, 58); p.quadraticCurveTo(75, 68, 86, 58); p.quadraticCurveTo(112, 32, 154, 26); p.quadraticCurveTo(106, 10, 75, 40); p.closePath(); }, { s: 3 }); for (const f of [-1, 1]) poly(c, [[75 + f * 79, 26], [75 + f * 52, 21], [75 + f * 48, 31]], '#39464b', { s: 1 }); ell(c, 75, 32, 10, 11, '#f1efe4', { s: 2 }); poly(c, [[70, 36], [80, 36], [76, 54]], '#e79a5a', { s: 1 }); dot(c, 71, 29, 2, INK); dot(c, 79, 29, 2, INK); sea(74); },
  frenzy: () => { night(.3); sea(40, '#8a2b2b'); shape(c, '#6d1d20', p => { p.moveTo(30, 66); p.quadraticCurveTo(60, 50, 92, 62); p.quadraticCurveTo(122, 70, 104, 78); p.quadraticCurveTo(60, 88, 30, 66); p.closePath(); }, { s: 0 }); fin(40, 48, 1.2); fin(84, 44, 1); fin(120, 56, 1.4); },
  gutter: () => { night(.62); lamp(75, 88, 1.35); night(.5); flame(75, 26, .7); for (const [x, y, r] of [[82, 8, 5], [90, -1, 7]]) ell(c, x, y, r, r * .8, '#8a939a', { s: 0, lw: 1.6 }); wind(2, 26, 30); },
  // the boss cards
  wrecking: () => { ground(78); line(c, [[112, -4], [84, 34]], INK, 7); line(c, [[112, -4], [84, 34]], '#8f9a9c', 3); boom(66, 52, 30, '#f0a02a'); ball(80, 42, 19); u('bosun', 126, 78, .62, 1); u('nipper', 26, 78, .56, 0, { rot: -.5 }); stars(28, 20); },
  minefield: () => { sea(56, '#2b98a0'); for (const [x, y, k] of [[30, 60, .56], [120, 58, .56]]) u('buoy', x, y, k); boom(75, 44, 24, '#f0a02a'); u('buoy', 75, 76, .7); u('nipper', 52, 82, .42, 0, { rot: -.6 }); u('nipper', 100, 82, .42, 1, { rot: .6 }); sea(74, '#1f7f86'); },
  thunderhead: () => { c.fillStyle = 'rgba(20,28,56,.72)'; c.fillRect(0, 0, 150, 84); ground(78); glow(c, 75, 18, 70, 'rgba(140,200,255,.55)'); for (const [x, y, r] of [[34, 14, 24], [116, 14, 24], [58, 8, 28], [92, 8, 28], [75, 18, 26]]) ell(c, x, y, r, 13, '#56657f', { s: 2 }); zap(75, 66, 46); u('hermit', 75, 80, .56); zap(36, 50, 24); zap(114, 50, 24); },
  superconductor: () => { ground(78); for (const [x, t] of [[18, 'nipper'], [75, 'spitter'], [132, 'nipper']]) u(t, x, 78, .5); glow(c, 75, 40, 60, 'rgba(255,236,120,.5)'); bolt([[22, 46], [36, 30], [46, 46], [58, 28], [72, 44]], 6); bolt([[78, 44], [92, 28], [102, 46], [114, 30], [128, 46]], 6); },
  hellmouth: () => { c.fillStyle = '#3a1512'; c.fillRect(0, 0, 150, 84); shape(c, '#1c0a0a', p => { p.moveTo(10, 90); p.quadraticCurveTo(14, 10, 75, 8); p.quadraticCurveTo(136, 10, 140, 90); p.closePath(); }, { s: 4 }); glow(c, 75, 74, 70, 'rgba(255,120,40,.85)'); for (const x of [30, 48, 66, 84, 102, 120]) poly(c, [[x - 8, x < 40 || x > 110 ? 32 : 14], [x + 8, x < 40 || x > 110 ? 32 : 14], [x, x < 40 || x > 110 ? 48 : 32]], '#f7f3e4', { s: 2 }); for (const [x, k] of [[36, 1.2], [75, 1.8], [114, 1.2]]) flame(x, 84, k); u('nipper', 56, 84, .4, 0, { rot: -.4 }); u('nipper', 96, 84, .4, 1, { rot: .4 }); },
  salamander: () => { ground(78); glow(c, 75, 60, 66, 'rgba(255,140,50,.7)'); for (const [x, k] of [[18, 1.1], [44, 1.6], [106, 1.6], [132, 1.1]]) flame(x, 80, k); u('stoker', 75, 80, .8); flame(58, 84, .8); flame(92, 84, .8); },
  subsidence: () => { ground(40); sea(60, '#1f7f86'); poly(c, [[-4, 40], [40, 40], [48, 58], [36, 72], [-4, 70]], '#c8a06a', { s: 3 }); poly(c, [[154, 40], [110, 40], [102, 58], [114, 72], [154, 70]], '#c8a06a', { s: 3 }); u('nipper', 22, 46, .5); u('nipper', 128, 46, .5, 1); poly(c, [[62, 50], [90, 46], [96, 58], [70, 64]], '#c8a06a', { s: 3 }); splash(75, 72, .9); arrow(75, 8, 75, 34, '#8fe0ee', 7); },
  davy: () => { c.fillStyle = '#0f3c48'; c.fillRect(0, 0, 150, 84); glow(c, 75, 40, 60, 'rgba(120,230,200,.45)'); shape(c, '#d9e2d4', p => { p.moveTo(52, 34); p.quadraticCurveTo(52, 8, 75, 8); p.quadraticCurveTo(98, 8, 98, 34); p.quadraticCurveTo(96, 46, 88, 48); p.lineTo(88, 58); p.lineTo(62, 58); p.lineTo(62, 48); p.quadraticCurveTo(54, 46, 52, 34); p.closePath(); }, { s: 4 }); dot(c, 65, 33, 7, INK); dot(c, 85, 33, 7, INK); dot(c, 65, 33, 2.6, '#8ff0c0'); dot(c, 85, 33, 2.6, '#8ff0c0'); for (const x of [69, 75, 81]) line(c, [[x, 50], [x, 58]], INK, 2); for (const [x, k] of [[58, -10], [68, -4], [82, 4], [92, 10]]) line(c, [[x, 60], [x + k, 72], [x + k * .4, 86]], '#3f8f7a', 6); u('nipper', 22, 74, .42, 0, { rot: 2.6 }); u('spitter', 128, 74, .42, 1, { rot: -2.6 }); for (const [x, y] of [[30, 24], [120, 20], [112, 34]]) bubble(x, y, 5); },
  weightless: () => { c.fillStyle = '#14616c'; c.fillRect(0, 0, 150, 84); glow(c, 75, 0, 80, 'rgba(180,240,240,.5)'); u('frogman', 40, 60, .62, 0, { rot: -.7 }); u('otter', 110, 48, .58, 1, { rot: .6 }); for (const [x, y, r] of [[70, 20, 7], [78, 40, 5], [66, 62, 4], [132, 18, 5], [16, 22, 5]]) bubble(x, y, r); },
  bloodwater: () => { sea(34, '#7a2530'); poly(c, [[60, 46], [80, 10], [88, 46]], '#5f7078', { s: 4 }); u('nipper', 122, 60, .52, 1, { rot: .4 }); hit(104, 40, 11); u('walrus', 28, 66, .56); sea(56, '#9c3038'); },
  magazine: () => { c.fillStyle = 'rgba(30,20,14,.55)'; c.fillRect(0, 0, 150, 84); ground(80); for (const [x, y] of [[30, 78], [62, 78], [94, 78], [46, 48], [78, 48], [62, 20]]) u('barrel', x, y, .56); line(c, [[126, 78], [126, 46]], INK, 6); line(c, [[126, 78], [126, 46]], '#c48a50', 3); flame(126, 48, .9); },
  bombardment: () => { c.fillStyle = 'rgba(60,20,20,.5)'; c.fillRect(0, 0, 150, 84); ground(80); u('mortar', 22, 80, .62); for (const [x, y, r] of [[62, 12, 8], [92, 8, 8], [122, 14, 8]]) { line(c, [[x - 14, y + 8], [x - 5, y + 3]], '#ffd35a', 3); ball(x, y, r); } boom(82, 62, 20, '#d8392b'); boom(122, 58, 24, '#f0a02a'); },
  strings: () => { ground(80); line(c, [[34, 12], [116, 12]], INK, 9); line(c, [[34, 12], [116, 12]], '#a8753f', 5); line(c, [[75, 2], [75, 22]], INK, 9); line(c, [[75, 2], [75, 22]], '#a8753f', 5); for (const [x, X] of [[38, 34], [54, 52], [96, 98], [112, 116]]) line(c, [[x, 14], [X, 56]], '#f7f3e4', 1.8); u('nipper', 43, 80, .6); u('nipper', 107, 80, .6, 1); hit(75, 60, 13); },
  doubles: () => { poly(c, [[-4, -4], [24, -4], [8, 88], [-4, 88]], '#b3262e', { s: 3 }); poly(c, [[154, -4], [126, -4], [142, 88], [154, 88]], '#b3262e', { s: 3 }); ground(80); u('jester', 40, 78, .6); u('nipper', 88, 78, .6, 1); shape(c, '#d8493a', p => { p.moveTo(72, 34); p.lineTo(78, 12); p.lineTo(88, 24); p.lineTo(98, 12); p.lineTo(104, 34); p.closePath(); }, { s: 3 }); for (const [x, y] of [[78, 12], [98, 12]]) dot(c, x, y, 3, '#ffd35a'); boom(120, 50, 16, '#f0a02a'); },
  wallsound: () => { ground(80); for (const [x, k] of [[24, 1], [58, 1]]) { shape(c, '#4b3a34', p => p.rect(x - 16, 10, 32, 70), { s: 4 }); dot(c, x, 28, 9, INK); dot(c, x, 28, 6.4, '#c8a06a'); dot(c, x, 58, 13, INK); dot(c, x, 58, 10, '#c8a06a'); dot(c, x, 58, 3.4, INK); } for (const r of [12, 24, 36]) { c.beginPath(); c.arc(78, 44, r, -.9, .9); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#ffd35a'; c.stroke(); } u('nipper', 134, 80, .54, 1, { rot: .5 }); },
  jazz: () => { c.fillStyle = 'rgba(38,24,64,.62)'; c.fillRect(0, 0, 150, 84); poly(c, [[60, -6], [18, 88], [106, 88]], 'rgba(255,226,140,.35)', { s: 0, lw: 0 }); u('bugler', 60, 80, .72); for (const [x, y, k] of [[100, 26, 1], [122, 44, 1], [112, 68, 1], [24, 24, 1]]) { line(c, [[x + 5, y], [x + 5, y - 17]], INK, 6); line(c, [[x + 5, y], [x + 5, y - 17], [x + 13, y - 12]], '#ffe25a', 2.6); ell(c, x, y, 6, 4.6, '#ffe25a', { s: 0, r: -.4 }); } },
  lung: () => { ground(80); for (const [t, x] of [['rivet', 30], ['anchor', 120], ['bulkhead', 75]]) { u(t, x, 78, t === 'bulkhead' ? .66 : .54); bubble(x, t === 'bulkhead' ? 46 : 52, t === 'bulkhead' ? 32 : 26); } },
  headsteam: () => { ground(80); u('bulkhead', 66, 80, .76); for (const [x, y, r] of [[52, 12, 9], [68, 7, 11], [86, 13, 9]]) dot(c, x, y, r, 'rgba(244,251,244,.85)'); ell(c, 122, 42, 19, 19, '#e9dfc4', { s: 4 }); for (const a of [-2.8, -2.1, -1.4, -.7, 0]) line(c, [[122 + 11 * Math.cos(a), 42 + 11 * Math.sin(a)], [122 + 15 * Math.cos(a), 42 + 15 * Math.sin(a)]], INK, 2); line(c, [[122, 42], [133, 36]], '#d8392b', 3.4); dot(c, 122, 42, 3, INK); hit(28, 46, 12); u('nipper', 14, 80, .4); },
  // the two-lines-per-crew cards
  fan: () => { ground(76); wind(6, 44, 22); u('stoker', 26, 78, .6); for (const [x, t] of [[84, 'nipper'], [124, 'spitter']]) { u(t, x, 78, .5, 1); flame(x, 58, 1.5); } },
  roast: () => { rope(10, 40, 140, 40); u('nipper', 75, 54, .56, 0, { rot: 1.5 }); for (const x of [44, 75, 106]) flame(x, 82, 1.05); },
  coals: () => { for (let i = 0; i < 6; i++) { ell(c, 14 + i * 25, 76 - (i % 2) * 6, 13, 7, '#34302f', { s: 2 }); ell(c, 14 + i * 25, 74 - (i % 2) * 6, 7, 3, '#ff7a2a', { s: 0, lw: 0 }); } u('nipper', 84, 66, .6, 0, { rot: .2 }); wind(18, 40, 20); flame(112, 66, .7); },
  flashover: () => { ground(78); for (const [x, y, k] of [[28, 80, 1.5], [122, 80, 1.5], [52, 40, 1], [98, 40, 1]]) flame(x, y, k); u('hermit', 75, 78, .6); hit(75, 46, 13); },
  ripcurrent: () => { ground(62); u('selkie', 30, 66, .6); sea(60, '#1f7f86'); wind(58, 44, 24); u('nipper', 116, 70, .5, 1, { rot: 1.2 }); cardp(84, 22, -.2); arrow(68, 18, 44, 22, 0, 5); },
  chum: () => { sea(44, '#2b98a0'); u('nipper', 75, 74, .44, 0, { rot: 2.8 }); for (const [x, f] of [[22, 0], [128, 1]]) { u('spitter', x, 62, .5, f); hit(x, 34, 10); } sea(64, '#1f7f86'); splash(75, 66, .8); },
  spillway: () => { sea(58, '#1f7f86'); for (const x of [26, 124]) shape(c, '#8f9a9c', p => p.rect(x - 12, 14, 24, 66), { s: 4 }); shape(c, '#8fd6d8', p => { p.moveTo(40, 30); p.lineTo(110, 30); p.lineTo(118, 84); p.lineTo(32, 84); p.closePath(); }, { s: 3 }); for (const x of [54, 75, 96]) line(c, [[x, 36], [x, 74]], '#e6fbff', 4); splash(75, 80, 1); },
  highwater: () => { sea(30, '#2b98a0'); house(112, 60, .8, 1, 1); u('drifter', 40, 60, .62); sea(54, '#1f7f86'); line(c, [[80, 8], [80, 50]], INK, 7); line(c, [[80, 8], [80, 50]], '#f7f3e4', 3.4); for (const y of [14, 24, 34, 44]) line(c, [[76, y], [84, y]], '#d8392b', 3); },
  inout: () => { sea(48, '#2b98a0'); u('otter', 34, 72, .56); u('frogman', 114, 48, .56, 1); arrow(60, 18, 60, 44, '#8fe0ee', 7); arrow(84, 44, 84, 18, '#ffd35a', 7); sea(66, '#1f7f86'); },
  breaching: () => { sea(60, '#1f7f86'); splash(36, 66, 1.1); u('walrus', 72, 46, .66, 0, { rot: -.35 }); arrow(30, 38, 58, 14, 0, 5); u('nipper', 126, 66, .5, 1, { rot: .3 }); hit(106, 46, 12); },
  fathom: () => { c.fillStyle = '#0f4c58'; c.fillRect(0, 0, 150, 84); for (const [t, x] of [['frogman', 28], ['walrus', 75], ['otter', 122]]) u(t, x, 80, .58); for (const [x, y] of [[50, 18], [98, 14], [60, 8], [112, 24]]) bubble(x, y, 5); },
  salvo: () => { sea(46, '#1f7f86'); u('frogman', 75, 66, .62); sea(62, '#2b98a0'); for (const [x, y, X, Y] of [[52, 44, 16, 44], [98, 44, 134, 44], [75, 18, 75, 2]]) arrow(x, y, X, Y, 0, 5); for (const [x, y] of [[24, 24], [126, 24], [20, 70], [130, 70]]) ball(x, y, 6); },
  loose: () => { ground(78); wind(2, 40, 18); for (const [x, k] of [[46, .6], [82, .66], [120, .6]]) u('barrel', x, 78, k, 0, { rot: .5 }); arrow(50, 18, 122, 18, 0, 7); },
  longfuse: () => { ground(78); u('barrel', 26, 78, .66); u('barrel', 124, 78, .66); rope(36, 48, 114, 48, 22); boom(26, 40, 16); hit(75, 60, 9); flame(86, 62, .5); },
  walkfire: () => { ground(78); boom(26, 62, 12, '#f0a02a'); boom(66, 54, 18, '#f0652a'); boom(116, 46, 28, '#d8392b'); ball(116, 10, 8); ball(66, 18, 6); ball(26, 30, 5); },
  effect: () => { ground(78); u('mortar', 30, 78, .72); ball(66, 26, 9); ball(88, 16, 9); arrow(76, 34, 116, 58, 0, 5); boom(124, 66, 16); },
  places: () => { poly(c, [[-4, -4], [30, -4], [10, 88], [-4, 88]], '#b3262e', { s: 3 }); poly(c, [[154, -4], [120, -4], [140, 88], [154, 88]], '#b3262e', { s: 3 }); ground(78); u('nipper', 48, 78, .56); u('skipper', 104, 78, .56, 1); hit(76, 48, 15); },
  badblood: () => { ground(78); u('hermit', 38, 78, .66); u('nipper', 112, 78, .66, 1); zap(75, 44, 34); hit(75, 58, 11); for (const x of [30, 120]) line(c, [[x - 9, 14], [x + 9, 14]], '#d8392b', 5); },
  mirrors: () => { ground(78); ell(c, 75, 44, 26, 34, '#cdeff2', { s: 4 }); cracks(75, 42, 1.1); u('shade', 26, 78, .6); u('nipper', 124, 78, .54, 1); for (const [x, y] of [[48, 74], [102, 74], [60, 80], [90, 80]]) dot(c, x, y, 9, 'rgba(244,251,244,.7)'); },
  understudy: () => { ground(78); u('mimic', 38, 78, .68); u('nipper', 118, 78, .54, 1); arrow(62, 18, 100, 18, '#8fe0ee', 5); arrow(100, 34, 62, 34, '#ffd35a', 5); hit(98, 54, 11); },
  offbeat: () => { ground(78); u('drummer', 36, 78, .7); for (const [x, y] of [[74, 26], [92, 42]]) { line(c, [[x + 5, y], [x + 5, y - 18]], INK, 4); ell(c, x, y, 6, 4.6, '#fffbe0', { s: 0, r: -.4 }); } hit(108, 50, 11); u('nipper', 128, 78, .5, 1); },
  finalchord: () => { glow(c, 75, 42, 70, 'rgba(255,220,110,.7)'); boom(75, 42, 38, '#d8392b'); for (const x of [58, 75, 92]) { line(c, [[x + 6, 52], [x + 6, 20]], INK, 5); ell(c, x, 52, 8, 6, '#fffbe0', { s: 1, r: -.4 }); } line(c, [[64, 20], [98, 20]], INK, 8); },
  fromthetop: () => { u('bugler', 32, 78, .66); cardp(100, 50, .1); line(c, [[124, 60], [142, 34, 112, 14], [90, 4, 76, 22]], INK, 9); line(c, [[124, 60], [142, 34, 112, 14], [90, 4, 76, 22]], '#ffd35a', 4.6); arrow(80, 16, 74, 34, '#ffd35a', 5); },
  earworm: () => { u('nipper', 75, 82, .78); for (const [x, y] of [[22, 34], [128, 34], [40, 16], [110, 16]]) { line(c, [[x + 5, y], [x + 5, y - 14]], INK, 4); ell(c, x, y, 6, 4.6, '#ffe25a', { s: 0, r: -.4 }); } stars(75, 14); },
  valve: () => { ground(78); shape(c, '#8f9a9c', p => p.rect(56, 50, 38, 30), { s: 4 }); ell(c, 75, 44, 17, 6, '#d8392b', { s: 2 }); for (const f of [-1, 1]) wind(75 + f * 22, 58, 22, f < 0); bubble(75, 24, 16); u('nipper', 16, 80, .42, 0, { rot: -.3 }); u('nipper', 136, 80, .42, 1, { rot: .3 }); },
  overpressure: () => { ground(78); u('bulkhead', 75, 78, .66); boom(75, 44, 40, '#8fe0ee'); u('bulkhead', 75, 78, .6); for (const [x, y] of [[20, 20], [130, 20], [16, 60], [134, 60]]) bubble(x, y, 6); },
  comeget: () => { ground(78); u('anchor', 75, 78, .74); for (const [x, f] of [[18, 0], [132, 1]]) u('nipper', x, 78, .48, f); arrow(24, 26, 50, 38, '#d8392b', 5); arrow(126, 26, 100, 38, '#d8392b', 5); },
  grudge: () => { ground(78); u('bulkhead', 44, 78, .72); cracks(44, 44, .7); shape(c, '#8f9a9c', p => p.rect(82, 32, 26, 24), { s: 4 }); wind(62, 44, 10); hit(114, 44, 14); u('nipper', 132, 78, .52, 1, { rot: .3 }); },
  fullcargo: () => { ground(76); u('bosun', 32, 76, .74); boom(74, 48, 20, '#f0a02a'); u('hermit', 108, 74, .66, 1, { rot: .25 }); u('spitter', 136, 74, .5, 1); wind(56, 20, 24); },
  heaveho: () => { ground(76); u('harpooner', 28, 76, .72); u('bosun', 58, 78, .62); arrow(76, 48, 112, 48, 0, 9); u('nipper', 130, 74, .62, 1, { rot: .3 }); },
  stormfront: () => { ground(76); glow(c, 75, 10, 80, 'rgba(120,200,255,.6)'); for (const [x, y] of [[40, 14], [66, 8], [94, 12], [118, 16]]) ell(c, x, y, 24, 12, '#4a5a72', { s: 2 }); zap(48, 66, 44); zap(78, 70, 52); zap(110, 66, 44); u('nipper', 78, 80, .5, 1); },
  rolling: () => { ground(76); u('kite', 28, 76, .66); bolt([[46, 48], [64, 36], [78, 54], [96, 40], [112, 52]], 6); u('spitter', 128, 76, .56, 1); ring(75, 70, 26, '#8fe0ee'); },
  backdraught: () => { ground(76); u('stoker', 75, 78, .72); for (const [x, y, s] of [[18, 78, 1], [44, 74, .7], [108, 74, .7], [132, 78, 1]]) flame(x, y, s); },
  cindershot: () => { ground(76); u('wick', 28, 76, .72); wind(48, 46, 22); glow(c, 92, 44, 26, 'rgba(255,150,50,.9)'); ball(92, 44, 9); flame(90, 40, .7); u('nipper', 130, 76, .56, 1); },
  kingtide: () => { sea(48, '#2b98a0'); u('nipper', 38, 56, .56, 0, { rot: -.5 }); u('spitter', 104, 58, .56, 1, { rot: .5 }); splash(38, 68, .8); splash(106, 70, .8); sea(66, '#1f7f86'); },
  plughole: () => { hole(75, 60, 44); ring(75, 60, 34, '#8fd6d8'); ring(75, 61, 20, '#2b98a0'); ring(75, 62, 8, '#bfe8ee'); u('nipper', 112, 46, .54, 1, { rot: .5 }); arrow(100, 26, 84, 46, 0, 6); },
  deepstrike: () => { sea(44, '#2b98a0'); u('frogman', 34, 66, .72); arrow(58, 36, 104, 36, 0, 8); hit(120, 40, 17); u('spitter', 124, 66, .56, 1); sea(66, '#1f7f86'); },
  wolfpack: () => { sea(40, '#2b98a0'); u('frogman', 26, 66, .6); u('otter', 124, 66, .6, 1); u('walrus', 75, 48, .56); u('nipper', 75, 78, .5, 1); sea(68, '#1f7f86'); },
  barrage: () => { ground(76); boom(30, 50, 18, '#f0a02a'); boom(75, 40, 28, '#d8392b'); boom(120, 50, 18, '#f0a02a'); ball(75, 14, 9); ball(34, 18, 6); ball(116, 18, 6); },
  blastdrill: () => { ground(76); u('mortar', 26, 76, .72); boom(92, 50, 24, '#f0a02a'); arrow(92, 26, 92, 6, 0, 5); arrow(114, 50, 140, 50, 0, 5); arrow(92, 72, 92, 84, 0, 5); ball(62, 26, 8); },
  curtain: () => { c.fillStyle = '#a82f3a'; c.fillRect(0, 0, 26, 84); c.fillRect(124, 0, 26, 84); c.fillRect(0, 0, 150, 13); for (const x of [8, 18, 132, 142]) line(c, [[x, 12], [x, 84]], '#7a1f2a', 3); ground(76); u('nipper', 52, 76, .56); u('spitter', 98, 76, .56, 1); ring(52, 28, 13); ring(98, 28, 13); },
  stagefight: () => { ground(76); u('nipper', 46, 76, .64); u('spitter', 106, 76, .62, 1); boom(76, 46, 20, '#d8392b'); stars(76, 16); },
  showstopper: () => { ground(76); poly(c, [[75, -6], [28, 84], [122, 84]], 'rgba(255,240,170,.45)', { s: 0, lw: 0 }); u('drummer', 75, 78, .78); stars(26, 26); stars(124, 26); },
  refrain: () => { ground(76); u('bugler', 34, 76, .72); hit(98, 48, 16); u('nipper', 122, 76, .54, 1); cardp(78, 22, -.15); cardp(100, 18, .15); },
  drophammer: () => { ground(76); u('nipper', 92, 78, .56, 1); u('bulkhead', 34, 76, .74); c.fillStyle = INK; c.fillRect(68, 8, 50, 28); c.fillStyle = '#8d9aa3'; c.fillRect(71, 11, 44, 22); line(c, [[93, 0], [93, 10]], INK, 8); hit(93, 44, 13); stars(126, 34); },
  rivetstorm: () => { ground(76); u('rivet', 75, 76, .72); bubble(75, 46, 32); for (const [x, y] of [[20, 30], [16, 54], [32, 72], [130, 30], [134, 54], [118, 72]]) ball(x, y, 5); },
  cutlass: () => { ground(76); glow(c, 75, 40, 50, 'rgba(255,240,180,.6)'); poly(c, [[34, 66], [96, 18], [128, 6], [120, 26], [46, 78]], '#dfe8ea', { s: 3 }); for (const [x, y] of [[64, 45], [76, 36], [88, 27], [100, 19]]) line(c, [[x, y], [x + 5, y + 7]], INK, 3); line(c, [[30, 54], [54, 84]], INK, 9); line(c, [[30, 54], [54, 84]], '#e9b92f', 5); line(c, [[38, 72], [22, 84]], INK, 11); line(c, [[38, 72], [22, 84]], '#7a5a3c', 6); },
  // --- team cards
  cargo: () => { ground(74); u('bosun', 34, 75, .7); wind(58, 50, 20); u('hermit', 112, 74, .64, 1, { rot: .15 }); arrow(92, 18, 142, 18, 0, 8); },
  claim: () => { ground(76); u('bosun', 30, 76, .7); boom(108, 44, 24, '#f0a02a'); u('nipper', 94, 76, .56); u('hermit', 124, 76, .56, 1); cardp(62, 30, -.2); cardp(74, 24, .15); },
  brace: () => { ground(76); house(104, 78, .8, 2); u('bosun', 66, 78, .66); wind(4, 44, 16); u('nipper', 32, 76, .52, 0, { rot: .3 }); },
  trap: () => { ground(76); u('buoy', 75, 76, .8); boom(75, 44, 26, '#f0a02a'); u('nipper', 28, 76, .56); u('hermit', 124, 76, .56, 1); },
  fort: () => { ground(76); u('buoy', 78, 76, .8); u('buoy', 104, 76, .8); u('buoy', 130, 76, .8); u('nipper', 34, 76, .6, 0, { rot: -.3 }); hit(58, 48, 13); },
  deeptoll: () => { sea(44, '#2b98a0'); u('harpooner', 28, 62, .6); hit(112, 34, 18); u('hermit', 112, 62, .62, 1); u('nipper', 60, 80, .42, 0, { rot: 2.6 }); u('spitter', 84, 82, .4, 1, { rot: 2.8 }); sea(68, '#1f7f86'); },
  domino: () => { ground(76); wind(4, 46, 14); u('nipper', 44, 76, .54, 0, { rot: .5 }); u('nipper', 74, 76, .54, 0, { rot: .35 }); u('nipper', 104, 76, .54, 0, { rot: .2 }); arrow(100, 18, 142, 18, 0, 7); },
  allhands: () => { ground(76); u('keeper', 34, 76, .58); u('bosun', 75, 78, .66); u('harpooner', 116, 76, .58, 1); cardp(56, 18, -.3); cardp(75, 14, 0); cardp(94, 18, .3); },
  gaff: () => { ground(74); u('harpooner', 34, 74, .64); u('nipper', 116, 74, .6, 1); arrow(48, 20, 102, 20); arrow(102, 36, 48, 36); },
  pileup: () => { ground(76); rock(126, 72, .9); house(22, 74, .62, 1, 0); u('spitter', 75, 74, .62, 1); hit(48, 46, 13); hit(102, 46, 13); boom(75, 22, 14); },
  crates: () => { ground(76); u('buoy', 106, 76, .95); u('keeper', 38, 76, .66); arrow(60, 24, 92, 24); },
  longshore: () => { ground(76); u('bosun', 30, 76, .6); u('harpooner', 66, 76, .56); cardp(106, 34, -.2); cardp(124, 40, .2); hit(104, 66, 11); },
  crane: () => { ground(78); line(c, [[18, 82], [18, 12], [96, 12]], INK, 9); line(c, [[18, 82], [18, 12], [96, 12]], '#d99a2b', 4.6); line(c, [[18, 38], [44, 12]], INK, 4); rope(94, 12, 94, 34); u('puffer', 94, 64, .58, 1, { rot: .2 }); arrow(126, 24, 126, 62); },
  tether: () => { ground(74); u('dynamo', 30, 74, .68); bolt([[54, 46], [70, 38], [84, 52], [102, 46]], 4); u('spitter', 118, 74, .6, 1); arrow(112, 18, 78, 18); },
  telegraph: () => { ground(76); u('lineman', 30, 76, .66); u('nipper', 94, 74, .48, 1); u('nipper', 126, 74, .48, 1); bolt([[50, 22], [78, 16], [102, 26], [130, 18]], 3); },
  busbar: () => { shape(c, '#b5651d', p => p.rect(-6, 34, 162, 14), { s: 4 }); u('nipper', 44, 80, .5); u('spitter', 104, 80, .5, 1); zap(44, 36, 30); zap(104, 36, 30); zap(75, 40, 34); },
  prime: () => { glow(c, 75, 42, 60, 'rgba(255,225,90,.55)'); for (let i = 0; i < 6; i++) ell(c, 75, 70 - i * 9, 25 - i * 1.6, 8, i % 2 ? '#b5651d' : '#e28a3a', { s: 2, lw: 2.4 }); zap(75, 26, 24); zap(34, 62, 30); zap(118, 62, 30); },
  grid: () => { for (const x of [24, 75, 126]) { line(c, [[x, 84], [x, 14]], INK, 7); line(c, [[x, 84], [x, 14]], '#7a5a3c', 3.6); line(c, [[x - 14, 22], [x + 14, 22]], INK, 6); line(c, [[x - 13, 22], [x + 13, 22]], '#7a5a3c', 3); } bolt([[24, 20], [50, 34], [75, 20]], 3); bolt([[75, 20], [100, 34], [126, 20]], 3); },
  ballight: () => { ground(76); glow(c, 88, 36, 46, 'rgba(120,220,255,.8)'); dot(c, 88, 36, 19, INK); dot(c, 88, 36, 16, '#bff1ff'); zap(88, 50, 28); u('kite', 30, 76, .6); bolt([[104, 44], [116, 54], [124, 50], [134, 64]], 3); },
  poker: () => { ground(74); u('stoker', 30, 75, .66); line(c, [[56, 46], [100, 44]], INK, 8); line(c, [[56, 46], [84, 45]], '#8f9a9c', 4); line(c, [[82, 45], [100, 44]], '#ff7a2a', 4.4); flame(104, 50, .9); u('hermit', 128, 74, .54, 1); },
  draft: () => { ground(74); u('bellows', 28, 74, .68); wind(58, 46, 22); flame(106, 70, 1.1); u('nipper', 126, 72, .5, 1, { rot: .25 }); },
  spit: () => { ground(76); u('wick', 28, 76, .6); for (const [x, y, s] of [[66, 34, .5], [88, 24, .6], [112, 34, .7], [128, 66, 1]]) flame(x, y, s); },
  shovel: () => { poly(c, [[70, 84], [84, 58], [102, 46], [122, 52], [146, 84]], '#34302f', { s: 5 }); flame(104, 52, 1); u('stoker', 38, 78, .72); },
  smoke: () => { for (const [x, y, r] of [[30, 26, 20], [62, 16, 22], [98, 20, 22], [128, 30, 18]]) ell(c, x, y, r, r * .8, '#66696b', { s: 3, lw: 2 }); u('spitter', 75, 78, .68, 1); flame(50, 80, .8); flame(102, 80, .8); },
  meltdown: () => { boom(75, 46, 38, '#f0652a'); flame(75, 74, 2.3); flame(36, 80, 1); flame(116, 80, 1); },
  flush: () => { ground(66); u('sluice', 34, 68, .64); arrow(60, 24, 92, 24); sea(62, '#1f7f86'); u('nipper', 112, 62, .52, 1, { rot: .5 }); splash(112, 70, .8); },
  trench: () => { c.fillStyle = '#7fb069'; c.fillRect(0, 26, 150, 58); line(c, [[-4, 26], [154, 26]], INK, 2.4); poly(c, [[44, 46], [154, 46], [154, 72], [32, 72]], '#1f7f86', { s: 0 }); line(c, [[66, 58], [78, 53, 90, 58], [102, 63, 114, 58]], '#8fd6d8', 2.6); u('sluice', 26, 70, .6); },
  scour: () => { sea(58, '#1f7f86'); u('selkie', 28, 72, .62); splash(84, 56, .9); u('hermit', 118, 62, .54, 1, { rot: .3 }); arrow(74, 18, 136, 18); },
  flotsam: () => { sea(50, '#2b98a0'); poly(c, [[16, 48], [54, 42], [58, 54], [20, 60]], '#a8753f', { s: 3 }); u('nipper', 104, 56, .46, 1, { rot: 2.8 }); bubble(60, 30, 20); sea(66, '#1f7f86'); },
  breach: () => { for (const x of [18, 44, 106, 132]) shape(c, '#8f9a9c', p => p.rect(x - 13, 20, 26, 50), { s: 4 }); splash(75, 62, 1.5); sea(66, '#1f7f86'); u('nipper', 75, 74, .44, 0, { rot: .7 }); },
  dynamite: () => { c.save(); c.translate(64, 50); c.rotate(-.5); for (const x of [-14, 0, 14]) shape(c, '#d8392b', p => p.rect(x - 6, -22, 12, 44), { s: 3 }); line(c, [[-20, 0], [20, 0]], INK, 5); line(c, [[0, -22], [6, -32, 14, -34]], INK, 3); c.restore(); flame(70, 20, .6); boom(122, 56, 18); },
  plunger: () => { ground(76); shape(c, '#d8392b', p => p.rect(38, 44, 40, 32), { s: 4 }); line(c, [[58, 44], [58, 18]], INK, 8); line(c, [[58, 44], [58, 18]], '#8f9a9c', 4); line(c, [[42, 18], [74, 18]], INK, 9); line(c, [[42, 18], [74, 18]], '#8f9a9c', 4.6); line(c, [[78, 66], [96, 78, 106, 62]], INK, 3); boom(124, 46, 20); },
  stack: () => { ground(78); u('barrel', 96, 78, .8); u('barrel', 128, 78, .8); u('sapper', 34, 78, .68); },
  bigger: () => { ground(78); u('barrel', 34, 78, .72); arrow(56, 52, 78, 52); u('barrel', 112, 80, 1.25); },
  bigone: () => { boom(75, 44, 44, '#d8392b'); boom(75, 44, 28, '#f0a02a'); ball(75, 44, 17); flame(88, 26, .7); },
  feint: () => { ground(74); u('jester', 32, 75, .64); u('skipper', 112, 74, .62); ell(c, 108, 44, 15, 13, '#fffbe8', { s: 3 }); dot(c, 108, 33, 4, '#d8392b'); hit(86, 40, 9); },
  costume: () => { ground(76); u('mimic', 34, 76, .64); u('nipper', 116, 76, .58, 1); bubble(34, 50, 32); arrow(62, 26, 98, 26); arrow(98, 42, 62, 42); },
  overact: () => { ground(76); u('puffer', 75, 74, .68, 1); hit(118, 34, 14); c.beginPath(); c.arc(75, 46, 38, -1.5, .2); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#ffd35a'; c.lineWidth = 4.4; c.stroke(); },
  applause: () => { ground(78); for (const [x, t] of [[26, 'jester'], [60, 'mimic']]) u(t, x, 78, .56); stars(106, 26); cardp(98, 58, -.2); cardp(122, 58, .2); },
  finale: () => { poly(c, [[-4, -4], [44, -4], [16, 88], [-4, 88]], '#b3262e', { s: 4 }); poly(c, [[154, -4], [106, -4], [134, 88], [154, 88]], '#b3262e', { s: 4 }); u('jester', 75, 78, .74); stars(75, 14); },
  crescendo: () => { ground(78); for (let i = 0; i < 6; i++) shape(c, i > 3 ? '#d8392b' : '#f2c14a', p => p.rect(16 + i * 14, 66 - i * 9, 10, 12 + i * 9), { s: 2, lw: 2 }); hit(122, 34, 20); },
  riff: () => { u('piper', 40, 78, .72); for (const [x, y] of [[84, 46], [104, 32], [126, 44]]) { line(c, [[x + 5, y], [x + 5, y - 22]], INK, 5); ell(c, x, y, 7, 5.4, '#fffbe0', { s: 0, r: -.4 }); } cardp(110, 66, .15); },
  cymbals: () => { ring(75, 54, 60); u('drummer', 75, 78, .62); ell(c, 34, 40, 9, 22, '#f2c14a', { s: 3 }); ell(c, 116, 40, 9, 22, '#f2c14a', { s: 3 }); hit(18, 22, 9); hit(134, 22, 9); },
  setlist: () => { c.save(); c.translate(54, 42); c.rotate(-.08); shape(c, '#f7f3e4', p => p.rect(-28, -34, 56, 70), { s: 3 }); for (let i = 0; i < 5; i++) line(c, [[-18, -22 + i * 12], [i % 2 ? 12 : 18, -22 + i * 12]], i === 4 ? '#d8392b' : INK, 4); c.restore(); u('bugler', 116, 80, .62, 1); },
  bravura: () => { u('bugler', 36, 78, .74); for (const r of [16, 30, 44]) { c.beginPath(); c.arc(74, 42, r, -.7, .7); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#ffd35a'; c.lineWidth = 4.6; c.stroke(); } hit(132, 42, 13); },
  plate: () => { u('rivet', 34, 78, .7); shape(c, '#8f9a9c', p => p.rect(74, 18, 58, 48), { s: 5 }); for (const x of [81, 125]) for (const y of [25, 59]) dot(c, x, y, 3, INK); plus(103, 42, 12); },
  plough: () => { ground(76); u('bulkhead', 48, 77, .66); poly(c, [[80, 36], [102, 54], [106, 76], [78, 76]], '#8f9a9c', { s: 4 }); u('nipper', 126, 72, .5, 1, { rot: .4 }); hit(108, 42, 10); wind(0, 46, 12); },
  weld: () => { shape(c, '#77858a', p => p.rect(60, 30, 100, 46), { s: 4 }); line(c, [[104, 30], [104, 76]], INK, 3); u('rivet', 36, 80, .7); glow(c, 102, 46, 34, 'rgba(160,230,255,.9)'); hit(102, 46, 13); },
  fists: () => { for (const [x, f] of [[46, 1], [104, -1]]) { shape(c, '#8f9a9c', p => p.rect(x - 20, 28, 40, 34), { s: 5 }); for (let i = 0; i < 3; i++) line(c, [[x - 8 + i * 9, 30], [x - 8 + i * 9, 46]], INK, 2.6); dot(c, x - 13 * f, 55, 3, '#f2c14a'); } hit(75, 44, 16); },
  dreadnought: () => { ground(80); u('anchor', 30, 80, .58); u('rivet', 120, 80, .58, 1); u('bulkhead', 75, 80, .72); bubble(75, 46, 42); },
  surge: () => { sea(56, '#1f7f86'); u('frogman', 30, 70, .64); splash(82, 60, .9); splash(106, 58, 1.1); u('spitter', 130, 64, .46, 1, { rot: .2 }); },
  sinkin: () => { u('walrus', 75, 72, .74); sea(52, '#2b98a0'); for (const [x, y] of [[42, 40], [108, 36], [114, 22]]) bubble(x, y, 6); arrow(130, 24, 130, 56); },
  torpedo: () => { c.fillStyle = '#1f7f86'; c.fillRect(0, 0, 150, 84); wind(2, 42, 22); shape(c, '#8f9a9c', p => { p.moveTo(40, 30); p.lineTo(96, 30); p.quadraticCurveTo(118, 42, 96, 54); p.lineTo(40, 54); p.closePath(); }, { s: 5 }); shape(c, '#d8392b', p => { p.moveTo(94, 30); p.quadraticCurveTo(118, 42, 94, 54); p.closePath(); }, { s: 0 }); poly(c, [[42, 32], [28, 20], [28, 64], [42, 52]], '#66736f', { s: 2 }); hit(132, 42, 14); },
  wake: () => { sea(44, '#2b98a0'); ring(75, 58, 58, '#bfe8ee'); ring(75, 58, 38, '#bfe8ee'); u('otter', 75, 74, .6); arrow(34, 30, 10, 30, 0, 5); arrow(116, 30, 140, 30, 0, 5); },
  dive: () => { u('frogman', 62, 46, .6, 0, { rot: 1.9 }); sea(58, '#1f7f86'); splash(100, 64, 1.1); arrow(74, 10, 102, 34, 0, 5); },
  dragunder: () => { u('nipper', 92, 46, .6, 1, { rot: -.3 }); sea(48, '#2b98a0'); u('otter', 50, 80, .6); arrow(122, 34, 122, 74); sea(74, '#0f4c58'); },
  geyser: () => { ground(78); shape(c, '#8fd6d8', p => { p.moveTo(62, 82); p.quadraticCurveTo(70, 50, 58, 30); p.lineTo(98, 30); p.quadraticCurveTo(86, 50, 94, 82); p.closePath(); }, { s: 4 }); splash(78, 36, 1.1); u('skipper', 78, 24, .46, 1, { rot: .6 }); },
  pressure: () => { c.fillStyle = '#0f4c58'; c.fillRect(0, 0, 150, 84); u('walrus', 75, 78, .72); arrow(10, 42, 40, 42); arrow(140, 42, 110, 42); for (const [x, y] of [[50, 16], [98, 12], [108, 22]]) bubble(x, y, 5); },
  tsunami: () => { shape(c, '#2b98a0', p => { p.moveTo(-4, 88); p.lineTo(-4, 34); p.quadraticCurveTo(38, -10, 92, 12); p.quadraticCurveTo(116, 24, 104, 44); p.quadraticCurveTo(88, 24, 70, 40); p.quadraticCurveTo(58, 62, 92, 88); p.closePath(); }, { s: 6 }); line(c, [[8, 40], [44, 8, 88, 18]], '#bfe8ee', 5); u('nipper', 124, 80, .5, 1); },
  springtide: () => { sea(50, '#2b98a0'); u('frogman', 30, 70, .5); u('walrus', 75, 72, .54); u('otter', 120, 70, .5); dot(c, 126, 14, 9, '#fffbe0'); sea(66, '#1f7f86'); },
  shove: () => { ground(74); u('bosun', 42, 74, .72); u('nipper', 106, 74, .62, 1, { rot: .18 }); hit(74, 48, 13); arrow(112, 22, 140, 22); },
  harpoon: () => { ground(74); u('harpooner', 32, 74, .7); rope(58, 48, 104, 50, 3); u('spitter', 116, 74, .62, 1); arrow(106, 18, 76, 18); },
  charge: () => { ground(74); ball(75, 26, 9); boom(75, 60, 20); u('nipper', 26, 74, .48, 1, { rot: -.2 }); u('nipper', 124, 74, .48, 0, { rot: .2 }); arrow(52, 46, 36, 30, 0, 4); arrow(98, 46, 114, 30, 0, 4); },
  shoulder: () => { ground(74); u('lineman', 46, 76, .72, 0, { rot: .22 }); u('hermit', 108, 74, .62, 1); hit(79, 50, 10); },
  haymaker: () => { ground(74); u('bosun', 36, 76, .78, 0, { rot: .1 }); boom(82, 46, 23, '#d8392b'); u('skipper', 122, 50, .6, 1, { rot: .6 }); wind(60, 22, 18); },
  bullrush: () => { ground(74); wind(4, 50, 22); u('stoker', 62, 75, .72, 0, { rot: .26 }); hit(94, 50, 12); u('angler', 120, 74, .56, 1); },
  gust: () => { ground(74); u('bellows', 28, 74, .68); wind(60, 46, 22); u('spitter', 114, 70, .5, 1, { rot: .15 }); u('nipper', 138, 66, .42, 1, { rot: .3 }); },
  reel: () => { ground(74); u('harpooner', 26, 74, .7); rope(52, 48, 72, 52); u('sawfish', 92, 74, .58, 1); arrow(140, 24, 96, 24); wind(144, 56, 10, 1); },
  toss: () => { ground(76); u('bosun', 75, 77, .7); u('nipper', 75, 24, .5, 0, { rot: 3 }); arrow(112, 40, 100, 14, 0, 4); arrow(48, 14, 34, 42, 0, 4); },
  keelhaul: () => { ground(74); rock(128, 70, .9); u('bosun', 34, 75, .7); u('hermit', 90, 74, .6, 1); hit(112, 46, 14); hit(64, 48, 9); },
  swap: () => { ground(74); u('keeper', 32, 72, .64); u('nipper', 118, 72, .58, 1); arrow(58, 28, 98, 28, '#8fe0ee', 5); arrow(96, 52, 56, 52, '#ffd35a', 5); },
  billiards: () => { ground(74); u('puffer', 34, 70, .5, 0, { rot: .3 }); hit(58, 50, 10); u('puffer', 82, 70, .5, 0, { rot: .6 }); hit(106, 50, 8); u('urchin', 130, 70, .46); wind(0, 24, 22); },
  leap: () => { ground(76); u('bosun', 75, 60, .72, 0, { rot: -.15 }); boom(75, 74, 18); u('nipper', 20, 74, .44, 1, { rot: -.4 }); u('spitter', 132, 74, .44, 0, { rot: .4 }); },
  fullsail: () => { sea(70); wind(4, 40, 26); u('skipper', 84, 56, .58, 0, { rot: .25 }); rock(132, 68, .8); arrow(50, 16, 122, 16); },
  magnet: () => { ground(76); rope(75, 44, 16, 22); rope(75, 44, 134, 22); rope(75, 50, 14, 66); rope(75, 50, 136, 66); u('harpooner', 75, 74, .66); u('nipper', 16, 34, .36); u('urchin', 134, 34, .4); u('spitter', 16, 78, .36); u('puffer', 134, 78, .38, 1); },
  broadside: () => { ground(76); u('dynamo', 75, 76, .66); for (const [x, y] of [[18, 24], [132, 24], [18, 66], [132, 66]]) boom(x, y, 14); ball(44, 34, 6); ball(106, 34, 6); ball(44, 58, 6); ball(106, 58, 6); },
  swell: () => { u('nipper', 40, 46, .44, 0, { rot: .2 }); u('spitter', 82, 40, .44, 0, { rot: .25 }); u('puffer', 124, 46, .42, 0, { rot: .2 }); sea(54, '#2b98a0'); sea(68, '#1f7f86'); arrow(34, 72, 118, 72, 0, 5); },
  maelstrom: () => { c.save(); c.translate(75, 46); for (let i = 5; i > 0; i--) { c.beginPath(); c.ellipse(0, 0, i * 15, i * 7.4, 0, 0, TAU); c.fillStyle = i % 2 ? '#1f7f86' : '#8fd6d8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke(); } c.restore(); dot(c, 75, 46, 7, INK, 3.6); u('nipper', 28, 44, .42, 0, { rot: .5 }); u('spitter', 118, 70, .42, 1, { rot: -.5 }); u('urchin', 112, 34, .4); },
  momentum: () => { ground(74); wind(2, 46, 18); ball(78, 48, 22); dot(c, 71, 40, 5, 'rgba(255,255,255,.5)'); hit(112, 48, 16); },
  undertow: () => { u('nipper', 75, 52, .62, 0, { rot: .5 }); sea(46, '#2b98a0'); splash(75, 56, 1); sea(70, '#0f4c58'); },
  jolt: () => { ground(74); u('dynamo', 34, 74, .68); bolt([[58, 48], [72, 38], [78, 52], [92, 44]], 5); u('nipper', 112, 74, .56, 1); zap(112, 36, 24); },
  arc: () => { ground(74); u('lineman', 24, 74, .64); bolt([[42, 46], [60, 34], [70, 50], [88, 36], [96, 48], [112, 40]], 5); u('spitter', 126, 72, .52, 1); },
  spark: () => { zap(78, 72, 62); dot(c, 48, 30, 3, '#fffbe0'); dot(c, 108, 56, 4, '#fffbe0'); dot(c, 40, 58, 2.4, '#ffe25a'); dot(c, 114, 28, 3, '#ffe25a'); },
  flashbulb: () => { ground(74); glow(c, 40, 40, 60, 'rgba(255,255,230,.95)'); u('keeper', 30, 75, .68); u('angler', 108, 74, .62, 1); stars(108, 22); },
  spyglass: () => { c.save(); c.translate(66, 52); c.rotate(-.42); shape(c, '#c97a42', p => p.rect(-44, -8, 34, 16), { s: 3 }); shape(c, '#d99a2b', p => p.rect(-12, -11, 32, 22), { s: 3 }); shape(c, '#c97a42', p => p.rect(18, -14, 34, 28), { s: 3 }); shape(c, '#d99a2b', p => p.rect(50, -17, 8, 34), { s: 2 }); ell(c, 59, 0, 5, 15, '#cdeff2', { s: 2 }); c.restore(); cardp(118, 66, .3); cardp(28, 22, -.25, '#2d6ca8'); },
  overcharge: () => { glow(c, 75, 42, 60, 'rgba(120,220,255,.7)'); u('dynamo', 75, 76, .74); zap(28, 64, 38); zap(122, 64, 38); },
  snare: () => { ground(70); bolt([[6, 50], [26, 38], [44, 56], [66, 40], [88, 56], [108, 40], [128, 54], [148, 44]], 5); u('nipper', 38, 72, .42); u('urchin', 82, 72, .42); u('eel', 124, 72, .42, 1); },
  rod: () => { ground(76); u('rod', 75, 78, .8); bolt([[66, 22], [44, 32], [52, 44], [28, 50]], 4); bolt([[84, 22], [104, 30], [98, 44], [122, 50]], 4); u('spitter', 22, 76, .4); u('nipper', 126, 76, .4, 1); },
  thunder: () => { ground(74); for (const [x, y, r] of [[50, 16, 15], [72, 12, 18], [98, 16, 15]]) ell(c, x, y, r, r * .8, '#5b6b78', { s: 3, lw: 2 }); zap(75, 66, 46); u('hermit', 78, 78, .5); stars(112, 48); },
  static: () => { ground(76); ring(75, 64, 58); ring(75, 64, 40, '#bff1ff'); u('dynamo', 75, 72, .6); u('nipper', 18, 72, .4); stars(18, 40); u('skipper', 130, 72, .44, 1); stars(130, 40); },
  relay: () => { ground(74); bolt([[4, 60], [30, 46], [38, 58], [64, 42]], 5); u('egg', 78, 70, .8); boom(80, 52, 17); cardp(118, 48, .2); zap(138, 34, 20); },
  capacitor: () => { for (const x of [42, 75, 108]) { shape(c, '#cdeff2', p => { p.moveTo(x - 12, 74); p.lineTo(x - 12, 34); p.quadraticCurveTo(x - 12, 28, x - 6, 28); p.lineTo(x + 6, 28); p.quadraticCurveTo(x + 12, 28, x + 12, 34); p.lineTo(x + 12, 74); p.closePath(); }, { s: 3 }); shape(c, '#e28a3a', p => p.rect(x - 12, 50, 24, 24), { s: 3 }); line(c, [[x, 28], [x, 18]], INK, 5); dot(c, x, 15, 6, INK); dot(c, x, 15, 4, '#ffe25a'); } bolt([[42, 13], [54, 5], [62, 18], [75, 13]], 3); bolt([[75, 13], [88, 5], [96, 18], [108, 13]], 3); },
  eye: () => { c.save(); c.translate(75, 44); for (let i = 5; i > 1; i--) { c.beginPath(); c.ellipse(0, 0, i * 14, i * 8, .1 * i, 0, TAU); c.fillStyle = i % 2 ? '#5b6b78' : '#8fa4b0'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); } A.eye(c, 0, 0, 15, { dx: 0, w: '#fffbe0' }); c.restore(); cardp(20, 24, -.3); cardp(132, 64, .25, '#d8392b'); },
  tempest: () => { for (const [x, y, r] of [[28, 20, 17], [56, 14, 20], [90, 14, 20], [122, 20, 17]]) ell(c, x, y, r, r * .8, '#44525e', { s: 3, lw: 2 }); zap(38, 76, 46); zap(76, 80, 56); zap(114, 76, 46); },
  century: () => { c.fillStyle = 'rgba(12,20,40,.55)'; c.fillRect(0, 0, 150, 84); zap(26, 62, 60); zap(62, 70, 68); zap(98, 62, 60); zap(130, 70, 68); u('nipper', 26, 80, .36); u('spitter', 62, 82, .36); u('urchin', 98, 80, .36); u('puffer', 130, 82, .36); },
  flare: () => { ground(74); line(c, [[14, 60], [50, -6, 98, 34]], '#fffbe0', 3); flame(104, 66, 1.35); u('nipper', 104, 78, .5); },
  torch: () => { ground(74); u('stoker', 26, 75, .66); for (const [x, s] of [[62, .8], [88, 1.1], [118, 1.4]]) { c.save(); c.translate(x, 58); c.rotate(1.1); flame(0, 6, s); c.restore(); } },
  molotov: () => { c.save(); c.translate(66, 44); c.rotate(-.5); shape(c, '#7fae9a', p => { p.moveTo(-14, 28); p.lineTo(-14, -2); p.quadraticCurveTo(-12, -12, -5, -14); p.lineTo(-5, -26); p.lineTo(5, -26); p.lineTo(5, -14); p.quadraticCurveTo(12, -12, 14, -2); p.lineTo(14, 28); p.closePath(); }, { s: 4 }); shape(c, '#f2b63a', p => p.rect(-14, 8, 28, 20), { s: 3, lw: 2 }); c.restore(); flame(52, 20, .9); flame(116, 76, .9); },
  kindle: () => { ground(74); u('wick', 28, 76, .6); flame(78, 56, .7); wind(46, 48, 10); u('urchin', 114, 74, .54); flame(118, 50, .8); },
  brand: () => { ground(74); line(c, [[8, 22], [72, 48]], INK, 8); line(c, [[8, 22], [72, 48]], '#8f9a9c', 4); shape(c, '#ff7a2a', p => EL(p, 80, 52, 9, 12, .4), { s: 0 }); dot(c, 80, 52, 4, '#ffe07a', 6); u('hermit', 112, 74, .64, 1); flame(120, 34, .7); },
  barrel: () => { ground(76); u('barrel', 75, 78, 1.2); flame(96, 30, .6); },
  ringfire: () => { ground(76); ring(75, 64, 50, '#f0652a'); flame(26, 70, .8); flame(124, 70, .8); flame(48, 52, .6); flame(102, 52, .6); u('stoker', 75, 76, .66); flame(60, 84, .7); flame(92, 84, .7); },
  detonate: () => { ground(76); boom(34, 46, 24); boom(112, 48, 26); u('nipper', 36, 76, .4, 0, { rot: -.3 }); u('spitter', 112, 78, .42, 1, { rot: .3 }); boom(74, 26, 14); },
  furnace: () => { shape(c, '#4b5a60', p => { p.moveTo(32, 78); p.lineTo(32, 34); p.quadraticCurveTo(75, 2, 118, 34); p.lineTo(118, 78); p.closePath(); }, { s: 6 }); shape(c, '#1a1210', p => { p.moveTo(52, 70); p.lineTo(52, 48); p.quadraticCurveTo(75, 34, 98, 48); p.lineTo(98, 70); p.closePath(); }, { s: 0 }); flame(64, 70, .8); flame(86, 70, .8); flame(75, 70, 1.05); for (const x of [40, 110]) for (const y of [40, 56, 72]) dot(c, x, y, 2.2, INK); },
  stoke: () => { flame(75, 80, 2.2); flame(34, 78, 1); flame(118, 78, 1); },
  wildfire: () => { ground(76); u('nipper', 24, 76, .4); flame(28, 58, .9); u('spitter', 74, 76, .42); flame(76, 54, 1.1); u('urchin', 124, 76, .42); flame(124, 56, .9); arrow(42, 24, 62, 24, '#ffd35a', 4); arrow(92, 24, 112, 24, '#ffd35a', 4); },
  firebreak: () => { for (let i = 0; i < 6; i++) flame(16 + i * 24, 56 + i * 4, .95 + (i % 2) * .2); u('skipper', 128, 34, .42, 1); },
  powderkeg: () => { boom(75, 44, 42); u('barrel', 30, 80, .5, 0, { rot: -.5 }); u('nipper', 122, 30, .42, 0, { rot: 1 }); u('spitter', 22, 30, .4, 0, { rot: -1 }); },
  phoenix: () => { for (const x of [26, 124]) { ell(c, x, 72, 18, 6, '#5b5750', { s: 2 }); dot(c, x - 4, 70, 3, '#ff7a2a'); line(c, [[x, 64], [x - 8, 52, x, 42], [x + 8, 32, x, 22]], 'rgba(60,60,60,.55)', 5); } cardp(52, 40, -.3, '#e8662a'); cardp(75, 34, 0, '#e8662a'); cardp(98, 40, .3, '#e8662a'); },
  sandbag: () => { ground(76); house(75, 46, .95, 1, 1); for (const [x, y] of [[34, 72], [60, 76], [88, 76], [114, 72], [47, 62], [101, 62]]) ell(c, x, y, 15, 7.5, '#d9bd84', { s: 2.5, lw: 2 }); },
  opener: () => { ground(74); u('hermit', 84, 76, .92, 1); cracks(82, 38, 1.1); line(c, [[6, 12], [58, 40]], INK, 9); line(c, [[6, 12], [58, 40]], '#8f9a9c', 5); },
  bulwark: () => { ground(76); u('keeper', 75, 74, .6); house(24, 62, .64, 1, 0); house(126, 62, .64, 1, 1); bubble(75, 46, 33); bubble(24, 54, 24); bubble(126, 54, 24); },
  buoy: () => { u('buoy', 75, 70, 1.15); sea(62); u('nipper', 18, 62, .3); },
  march: () => { ground(76); wind(6, 48, 12); u('lineman', 66, 76, .66, 0, { rot: .12 }); arrow(94, 34, 140, 34, '#8fe0ee'); arrow(94, 56, 132, 56, '#8fe0ee'); },
  zip: () => { rope(0, 16, 146, 10, -4); u('harpooner', 72, 76, .66, 0, { rot: .35 }); line(c, [[70, 24], [72, 13]], INK, 5); wind(4, 52, 18); rock(140, 78, .6); },
  plug: () => { ground(70, 'rgba(8,28,32,.2)'); hole(75, 66, 34); ell(c, 75, 48, 22, 19, '#8a948c', { s: 5 }); arrow(75, 2, 75, 28); },
  repairs: () => { ground(76); u('dynamo', 54, 76, .7); plus(112, 36, 17); c.save(); c.translate(92, 64); c.rotate(.8); shape(c, '#8f9a9c', p => p.rect(-4, -18, 8, 34), { s: 2 }); shape(c, '#8f9a9c', p => { p.moveTo(-10, -30); p.lineTo(-4, -22); p.lineTo(4, -22); p.lineTo(10, -30); p.lineTo(11, -18); p.lineTo(4, -12); p.lineTo(-4, -12); p.lineTo(-11, -18); p.closePath(); }, { s: 2 }); c.restore(); },
  crossfire: () => { ground(76); u('nipper', 75, 58, .56); for (const [x, y, t, f] of [[18, 44, 'bosun', 0], [132, 44, 'keeper', 1], [75, 94, 'harpooner', 0]]) u(t, x, y, .42, f); ball(46, 34, 5); ball(104, 34, 5); hit(58, 40, 8); hit(92, 40, 8); },
  bait: () => { ground(74); u('angler', 84, 74, .74, 1); c.beginPath(); c.arc(84, 34, 46, -2.5, -.7); c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#fff8e4'; c.lineWidth = 4; c.stroke(); poly(c, [[38, 18], [48, 0], [56, 14]], '#fff8e4', { s: 0 }); poly(c, [[112, 6], [130, 0], [124, 18]], '#fff8e4', { s: 0 }); u('fry', 24, 76, .5); },
  provoke: () => { ground(76); u('skipper', 40, 74, .62); hit(78, 52, 14); u('hermit', 112, 74, .58); poly(c, [[38, 4], [46, 4], [44, 22], [40, 22]], '#d8392b', { s: 1 }); dot(c, 42, 29, 4.4, INK); dot(c, 42, 29, 2.8, '#d8392b'); },
  pincer: () => { ground(76); u('nipper', 75, 78, .95); for (const r of [26, 15]) { c.beginPath(); c.arc(75, 44, r, 0, TAU); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#fffbe0'; c.lineWidth = 2.8; c.stroke(); } for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { line(c, [[75 + a * 18, 44 + b * 18], [75 + a * 34, 44 + b * 34]], INK, 6); line(c, [[75 + a * 18, 44 + b * 18], [75 + a * 34, 44 + b * 34]], '#fffbe0', 2.8); } },
  echo: () => { for (const r of [58, 46, 34]) { c.beginPath(); c.arc(62, 46, r, -.8, .8); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#8fe0ee'; c.lineWidth = 3.4; c.stroke(); } u('conch', 50, 76, .86); cardp(128, 46, .15); },
  barbs: () => { ground(76); house(75, 54, .8, 1, 1); bubble(75, 44, 34); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, x = 75 + Math.cos(a) * 34, y = 44 + Math.sin(a) * 34; poly(c, [[x - Math.sin(a) * 4, y + Math.cos(a) * 4], [x + Math.cos(a) * 14, y + Math.sin(a) * 14], [x + Math.sin(a) * 4, y - Math.cos(a) * 4]], '#dfe7e2', { s: 0, lw: 1.8 }); } },
  legs: () => { sea(58); for (const x of [56, 92]) { tube(c, [[x, -4], [x, 56]], '#2d6ca8', 18); shape(c, '#5b4a3c', p => { p.moveTo(x - 13, 72); p.lineTo(x - 13, 50); p.lineTo(x + 11, 50); p.lineTo(x + 12, 60); p.quadraticCurveTo(x + 25, 62, x + 25, 72); p.closePath(); }, { s: 3 }); } },
  rally: () => { ground(76); u('bosun', 28, 74, .58); u('harpooner', 118, 74, .58, 1); u('keeper', 74, 78, .68); line(c, [[10, 18], [75, 6, 140, 18]], INK, 3); for (let i = 0; i < 7; i++) { const x = 18 + i * 17, y = 17 - Math.sin(i / 6 * Math.PI) * 5; poly(c, [[x, y], [x + 13, y - 1], [x + 6, y + 13]], ['#d8392b', '#ffd35a', '#2d6ca8', '#fffbe0'][i % 4], { s: 0, lw: 1.6 }); } },
  rekindle: () => { c.fillStyle = 'rgba(10,30,50,.5)'; c.fillRect(0, 0, 150, 84); c.beginPath(); c.moveTo(75, 22); c.lineTo(-6, -6); c.lineTo(-6, 48); c.closePath(); c.moveTo(75, 22); c.lineTo(156, -6); c.lineTo(156, 48); c.closePath(); c.fillStyle = 'rgba(255,225,120,.6)'; c.fill(); lamp(75, 82, 1.35); },
  night: () => { c.fillStyle = 'rgba(10,24,60,.5)'; c.fillRect(0, 0, 150, 84); dot(c, 126, 18, 11, '#fffbe0'); dot(c, 121, 15, 10, '#33557c'); house(46, 62, .74, 1, 1); bubble(46, 54, 29); u('keeper', 104, 78, .62, 1); },
  steam: () => { for (const [x, y, r] of [[44, 16, 12], [60, 10, 14], [86, 12, 13], [104, 18, 10]]) ell(c, x, y, r, r * .85, '#f4fbf4', { s: 2.5, lw: 2 }); shape(c, '#b5651d', p => { p.moveTo(34, 76); p.quadraticCurveTo(24, 54, 38, 34); p.lineTo(112, 34); p.quadraticCurveTo(126, 54, 116, 76); p.closePath(); }, { s: 6 }); shape(c, '#4b5a60', p => p.rect(64, 18, 22, 16), { s: 3 }); ell(c, 75, 55, 14, 14, '#f7f3e4', { s: 2 }); line(c, [[75, 55], [84, 47]], '#d8392b', 3.4); for (const x of [42, 108]) for (const y of [42, 66]) dot(c, x, y, 2.4, INK); },
  channel: () => { c.fillStyle = '#7fb069'; c.fillRect(0, 34, 150, 50); line(c, [[-4, 34], [154, 34]], INK, 2.4); shape(c, '#e3d3a0', p => { p.moveTo(50, 33); p.lineTo(104, 33); p.lineTo(134, 88); p.lineTo(18, 88); p.closePath(); }, { s: 0 }); shape(c, '#1f7f86', p => { p.moveTo(56, 33); p.lineTo(98, 33); p.lineTo(122, 88); p.lineTo(30, 88); p.closePath(); }, { s: 0, lw: 2 }); line(c, [[58, 60], [66, 55, 74, 60], [80, 65, 88, 60]], '#8fd6d8', 2.6); u('sluice', 24, 72, .6); line(c, [[128, 20], [112, 58]], INK, 6); line(c, [[128, 20], [112, 58]], '#c48a50', 2.8); poly(c, [[104, 54], [120, 60], [114, 76], [101, 70]], '#8f9a9c', { s: 2 }); },
  roll: () => { ground(74); u('sapper', 28, 75, .62); wind(52, 52, 14); c.save(); c.translate(96, 52); c.rotate(1.35); c.translate(0, 16); A.draw(c, 'barrel', 0, 0, .95, D); c.restore(); rock(136, 72, .8); hit(120, 46, 12); },
  twist: () => { ground(74); u('spitter', 78, 74, .72); c.beginPath(); c.arc(76, 44, 40, -2.7, .35); c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#ffd35a'; c.lineWidth = 4.4; c.stroke(); poly(c, [[102, 54], [126, 52], [112, 72]], '#ffd35a', { s: 0 }); },
  staccato: () => { ground(76); u('bugler', 34, 76, .6); for (const [x, y] of [[82, 46], [106, 30], [130, 42]]) { line(c, [[x + 5, y], [x + 5, y - 24], [x + 14, y - 18]], INK, 6); ell(c, x, y, 7, 5.4, '#fffbe0', { s: 0, r: -.4 }); line(c, [[x + 5, y - 1], [x + 5, y - 23], [x + 13, y - 18]], '#fffbe0', 2.4); } hit(84, 66, 9); hit(112, 62, 11); },
  bash: () => { ground(74); u('bulkhead', 44, 76, .68, 0, { rot: .14 }); bubble(48, 48, 34); hit(90, 46, 15); u('hermit', 124, 68, .54, 1, { rot: .3 }); },
  dent: () => { ground(76); ell(c, 75, 44, 30, 29, '#8a7a5a', { s: 7 }); dot(c, 84, 46, 14, INK); dot(c, 84, 46, 11, '#1d3338'); cracks(84, 46, .7); shape(c, 'rgba(12,27,31,.45)', p => EL(p, 56, 30, 9, 7, -.6), { s: 0, lw: 2 }); },
  leak: () => { shape(c, '#7f8d8c', p => p.rect(-6, 22, 162, 22), { s: 5 }); shape(c, '#66736f', p => p.rect(64, 16, 22, 34), { s: 3 }); for (const [x, y, s] of [[75, 66, 1], [60, 78, .6], [92, 80, .7]]) shape(c, '#8fd6d8', p => { p.moveTo(x, y - 14 * s); p.quadraticCurveTo(x + 9 * s, y, x, y + 4 * s); p.quadraticCurveTo(x - 9 * s, y, x, y - 14 * s); }, { s: 1.5, lw: 2 }); },
  ink: () => { c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, 150, 84); u('inkfish', 30, 80, .62); const sp = [[84, 40, 25], [110, 30, 15], [104, 58, 13], [66, 24, 9], [130, 52, 8], [124, 16, 5], [64, 62, 6], [140, 34, 4]]; for (const [x, y, r] of sp) dot(c, x, y, r + 2, INK); for (const [x, y, r] of sp) dot(c, x, y, r, '#2a1a4a'); dot(c, 76, 30, 6, 'rgba(190,160,255,.5)', 4); dot(c, 106, 24, 3, 'rgba(190,160,255,.5)', 2); },
  kelp: () => { sea(26, '#2b6a5a'); for (const [x, h] of [[26, 60], [50, 74], [76, 64], [102, 76], [126, 58]]) { line(c, [[x, 86], [x + 12, 86 - h * .5, x - 4, 86 - h]], INK, 13); line(c, [[x, 86], [x + 12, 86 - h * .5, x - 4, 86 - h]], '#4fa05a', 8); } }
};

// ---------- flags behind the scenes
const FLAG = { force: ['#d8493a', '#f5e9d6'], storm: ['#eebb30', '#31444c'], ember: ['#ee7d32', '#f8e3b4'], tide: ['#3377b4', '#e6f0ee'], scrap: ['#7b827c', '#a4aaa2'] };
A.FLAG = FLAG;
function flag(id, fam, w, h) {
  const [a, b] = FLAG[fam]; let n = 0; for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) % 997;
  c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b;
  switch (n % 7) {
    case 0: c.fillRect(0, h * .36, w, h * .28); c.fillRect(w * .42, 0, w * .16, h); break;
    case 1: c.beginPath(); c.moveTo(0, 0); c.lineTo(w * .16, 0); c.lineTo(w, h * .84); c.lineTo(w, h); c.lineTo(w * .84, h); c.lineTo(0, h * .16); c.moveTo(w, 0); c.lineTo(w, h * .16); c.lineTo(w * .16, h); c.lineTo(0, h); c.lineTo(0, h * .84); c.lineTo(w * .84, 0); c.fill('nonzero'); break;
    case 2: c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); break;
    case 3: for (let i = 1; i < 5; i += 2) c.fillRect(w * i / 5, 0, w / 5, h); break;
    case 4: c.fillRect(w * .14, h * .2, w * .72, h * .6); break;
    case 5: c.beginPath(); c.moveTo(w / 2, h * .04); c.lineTo(w * .96, h / 2); c.lineTo(w / 2, h * .96); c.lineTo(w * .04, h / 2); c.fill(); break;
    case 6: c.beginPath(); c.moveTo(0, h); c.lineTo(w, 0); c.lineTo(w, h); c.fill(); break;
  }
  const g = c.createLinearGradient(0, 0, w, h * .4); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? 'rgba(6,20,30,.16)' : 'rgba(255,255,255,.10)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
const shots = new Map();
A.cardArt = id => {
  if (!shots.has(id)) {
    const k = document.createElement('canvas'), d = Math.min(2.5, Math.max(1.5, window.devicePixelRatio || 1));
    k.width = 150 * d; k.height = 84 * d;
    const pc = c, pd = D; c = k.getContext('2d'); D = d; c.scale(d, d);
    // Use the sprites drawn in code: the pixel sheets are image files, and from file:// (the Android app)
    // a canvas holding one can't be exported, so toDataURL would throw and the hand would never draw.
    const sprite = A.sprite; A.sprite = A.drawnSprite || sprite;
    try { flag(id, UT.CARDS[id].a, 150, 84); if (S[id]) S[id](); } finally { A.sprite = sprite; c = pc; D = pd; }
    shots.set(id, k.toDataURL('image/png'));
  }
  return shots.get(id);
};
// Painted art (src/sprites/cards/<id>.webp). A card with no painting, or whose painting won't load, gets the drawn scene
// instead. The two are never layered, or the drawn one would flash up while the painting loads.
const paintings = new Map();   // id -> { im, bad }
function painting(id) {
  let p = paintings.get(id);
  if (!p) {
    const url = `src/sprites/cards/${id}.webp`, im = new Image();
    paintings.set(id, p = { im, bad: false });
    p.done = new Promise(ok => {
      im.onload = () => ok();
      im.onerror = () => { p.bad = true; for (const e of document.querySelectorAll('.card .art')) if (e.style.backgroundImage.includes(url)) e.style.backgroundImage = `url(${A.cardArt(id)})`; ok(); };
    });
    im.src = url;
  }
  return p;
}
A.cardBg = id => painting(id).bad ? `url(${A.cardArt(id)})` : `url(src/sprites/cards/${id}.webp)`;
// Fetch every painting in the background, a few at a time, so cards are ready before they are first dealt or offered.
addEventListener('load', () => { const ids = Object.keys(UT.CARDS), next = () => { const id = ids.shift(); if (id) painting(id).done.then(next); }; for (let i = 0; i < 6; i++) next(); });
A.SCENES = S;

// ---------- small drawings on a 48 by 48 box
const bottle = (liq, f) => () => { shape(c, '#d4ece6', p => { p.moveTo(13, 42); p.lineTo(13, 25); p.quadraticCurveTo(13, 18, 19, 16); p.lineTo(19, 8); p.lineTo(29, 8); p.lineTo(29, 16); p.quadraticCurveTo(35, 18, 35, 25); p.lineTo(35, 42); p.quadraticCurveTo(24, 46, 13, 42); }, { s: 3 }); shape(c, liq, p => { p.moveTo(14.4, 41); p.lineTo(14.4, 27); p.quadraticCurveTo(24, 31, 33.6, 27); p.lineTo(33.6, 41); p.quadraticCurveTo(24, 44.6, 14.4, 41); }, { s: 3, lw: 0 }); shape(c, '#b5651d', p => p.rect(19.5, 3, 9, 7), { s: 1.5, lw: 2 }); if (f) f(); line(c, [[17, 22], [17, 38]], 'rgba(255,255,255,.75)', 2); };
const R = {
  bell: () => { line(c, [[24, 4], [24, 12]], INK, 5); shape(c, '#e0a83a', p => { p.moveTo(6, 36); p.quadraticCurveTo(13, 30, 13, 20); p.quadraticCurveTo(14, 9, 24, 9); p.quadraticCurveTo(34, 9, 35, 20); p.quadraticCurveTo(35, 30, 42, 36); p.closePath(); }, { s: 4 }); ell(c, 24, 39, 5, 4.6, '#8f5f17', { s: 1 }); },
  jar: () => { shape(c, '#cdeff2', p => { p.moveTo(12, 44); p.lineTo(12, 18); p.quadraticCurveTo(24, 10, 36, 18); p.lineTo(36, 44); p.closePath(); }, { s: 3 }); shape(c, '#e28a3a', p => p.rect(12, 28, 24, 16), { s: 3, lw: 2 }); line(c, [[24, 14], [24, 5]], INK, 4); dot(c, 24, 5, 4.4, INK); dot(c, 24, 5, 2.8, '#ffe25a'); zap(25, 40, 20); },
  coal: () => { poly(c, [[6, 34], [10, 20], [22, 14], [36, 18], [43, 32], [34, 43], [15, 43]], '#34302f', { s: 4 }); line(c, [[14, 30], [22, 26], [25, 36], [34, 30]], '#ff7a2a', 3); flame(27, 20, .55); },
  pump: () => { shape(c, '#3f7a58', p => p.rect(14, 16, 16, 27), { s: 3 }); shape(c, '#8f9a9c', p => p.rect(10, 40, 24, 5), { s: 1 }); line(c, [[22, 16], [22, 7], [42, 4]], INK, 6); line(c, [[22, 16], [22, 7], [42, 4]], '#b4bec0', 2.8); line(c, [[30, 23], [41, 23], [42, 30]], INK, 8); line(c, [[30, 23], [41, 23], [42, 30]], '#8f9a9c', 4); shape(c, '#8fd6d8', p => { p.moveTo(42, 33); p.quadraticCurveTo(48, 42, 42, 45); p.quadraticCurveTo(36, 42, 42, 33); }, { s: 1, lw: 2 }); },
  buckets: () => { c.beginPath(); c.arc(24, 17, 14, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); poly(c, [[7, 17], [41, 17], [36, 44], [12, 44]], '#d8392b', { s: 4 }); ell(c, 24, 17, 17, 6, '#e8cf98', { s: 1.5 }); dot(c, 20, 15, 1.4, '#a8875a'); dot(c, 29, 17, 1.4, '#a8875a'); line(c, [[10, 31], [38, 31]], '#f7f3e4', 3); },
  mirror: () => { line(c, [[24, 30], [24, 45]], INK, 8); line(c, [[24, 30], [24, 44]], '#f2c14a', 4); ell(c, 24, 19, 15, 16, '#f2c14a', { s: 3 }); ell(c, 24, 19, 11, 12, '#cdeff2', { s: 2, lw: 2 }); line(c, [[18, 9], [24, 17], [20, 22], [30, 30]], INK, 2.2); line(c, [[24, 17], [33, 14]], INK, 1.8); },
  metronome: () => { poly(c, [[18, 4], [30, 4], [40, 44], [8, 44]], '#a8753f', { s: 4 }); poly(c, [[20, 10], [28, 10], [33, 34], [15, 34]], '#f7f3e4', { s: 0, lw: 2 }); line(c, [[24, 36], [36, 8]], INK, 4.4); line(c, [[24, 36], [36, 8]], '#d8392b', 2); ell(c, 32, 17, 4, 4, '#f2c14a', { s: 1, lw: 2 }); },
  // team relics, drawn here until they have paintings
  cargohook: () => { line(c, [[24, 4], [24, 16]], INK, 9); line(c, [[24, 4], [24, 16]], '#a8753f', 5); const h = [[24, 15], [40, 20, 36, 34], [28, 45, 14, 38], [8, 33, 11, 26]]; line(c, h, INK, 10); line(c, h, '#b4bec0', 5.5); poly(c, [[5, 28], [11, 17], [16, 28]], '#b4bec0', { s: 1 }); },
  manifest: () => { poly(c, [[9, 8], [39, 8], [39, 44], [9, 44]], '#a8753f', { s: 3 }); poly(c, [[13, 13], [35, 13], [35, 40], [13, 40]], '#f7f3e4', { s: 0, lw: 2 }); shape(c, '#b4bec0', p => p.rect(17, 4, 14, 8), { s: 1.5 }); for (const y of [19, 26, 33]) { line(c, [[23, y], [32, y]], '#4b5a60', 2.4); line(c, [[15, y], [17, y + 2], [20, y - 2]], '#d8392b', 2.2); } },
  stake: () => { poly(c, [[20, 12], [28, 12], [28, 34], [24, 45], [20, 34]], '#c97a42', { s: 2.5 }); shape(c, '#8f9a9c', p => p.rect(14, 6, 20, 8), { s: 2 }); line(c, [[30, 10], [44, 14, 42, 28]], INK, 5.5); line(c, [[30, 10], [44, 14, 42, 28]], '#4fae4a', 2.8); for (const [y, w] of [[36, 15], [41, 10]]) { line(c, [[24 - w, y], [18, y]], INK, 2.6); line(c, [[30, y], [24 + w, y]], INK, 2.6); } },
  coil: () => { shape(c, '#7a5a3c', p => p.rect(8, 38, 32, 7), { s: 2 }); shape(c, '#e2ece8', p => p.rect(19, 12, 10, 27), { s: 2 }); for (const y of [17, 23, 29, 35]) { line(c, [[13, y + 1], [35, y - 2]], INK, 6); line(c, [[13, y + 1], [35, y - 2]], '#e28a3a', 3); } ell(c, 24, 10, 9, 5, '#b4bec0', { s: 2 }); zap(41, 20, 16); zap(7, 20, 16); },
  cinders: () => { c.beginPath(); c.arc(24, 21, 15, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); flame(17, 24, .5); flame(31, 24, .5); flame(24, 24, .75); poly(c, [[7, 21], [41, 21], [36, 44], [12, 44]], '#4b5a60', { s: 4 }); for (const [x, y] of [[16, 29], [24, 34], [32, 28], [20, 39], [30, 38]]) dot(c, x, y, 2.1, '#ff7a2a'); },
  gauge: () => { shape(c, '#8f9a9c', p => p.rect(19, 38, 10, 8), { s: 1.5 }); ell(c, 24, 23, 18, 18, '#e0b23a', { s: 3 }); ell(c, 24, 23, 13.5, 13.5, '#f7f3e4', { s: 0, lw: 2 }); c.beginPath(); c.arc(24, 23, 10.5, -.9, .6); c.lineWidth = 3.4; c.strokeStyle = '#d8392b'; c.stroke(); for (const t of [2.5, 3.3, 4.1, 4.9]) line(c, [[24 + Math.cos(t) * 8.5, 23 + Math.sin(t) * 8.5], [24 + Math.cos(t) * 11.5, 23 + Math.sin(t) * 11.5]], INK, 2); line(c, [[24, 23], [32, 18]], INK, 3); dot(c, 24, 23, 2.8, INK); },
  weir: () => { for (const [x, y, q] of [[12, 12, .8], [20, 21, .8], [28, 30, .8]]) { c.save(); c.translate(x, y); c.rotate(q); c.beginPath(); c.ellipse(0, 0, 8.5, 5.5, 0, 0, TAU); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#b4bec0'; c.stroke(); c.restore(); } splash(33, 43, .4); },
  whirl: () => { poly(c, [[5, 10], [18, 6], [31, 10], [43, 6], [43, 39], [31, 43], [18, 39], [5, 43]], '#e8cf98', { s: 2 }); const w = []; for (let i = 0; i < 26; i++) { const t = i * .52, r = 1.5 + i * .46; w.push([24 + Math.cos(t) * r, 24.5 + Math.sin(t) * r]); } line(c, w, INK, 5.4); line(c, w, '#3aa0b0', 3); },
  fins: () => { for (const [x, q] of [[15, -.22], [33, .22]]) { c.save(); c.translate(x, 24); c.rotate(q); poly(c, [[-4, -18], [4, -18], [5, -4], [11, 18], [4, 14], [0, 19], [-4, 14], [-11, 18], [-5, -4]], '#2f9a8a', { s: 3 }); line(c, [[0, -2], [0, 13]], INK, 2); shape(c, INK, p => p.rect(-6, -12, 12, 4), { s: 0, lw: 1 }); c.restore(); } },
  knife: () => { c.save(); c.translate(24, 24); c.rotate(.78); shape(c, '#cfdadb', p => { p.moveTo(-5, 4); p.lineTo(-5, -14); p.quadraticCurveTo(-4, -22, 2, -26); p.quadraticCurveTo(6, -16, 5, 4); p.closePath(); }, { s: 2 }); for (const y of [-10, -5, 0]) line(c, [[-5, y], [-2, y + 1.5]], INK, 1.8); shape(c, '#e0b23a', p => p.rect(-9, 4, 18, 5), { s: 1 }); shape(c, '#d8392b', p => p.rect(-4.5, 9, 9, 16), { s: 2 }); for (const y of [13, 17, 21]) line(c, [[-4, y], [4, y]], INK, 1.6); c.restore(); },
  keg: () => { ell(c, 22, 41, 15, 4, 'rgba(3,18,24,.3)', { s: 0, lw: 0 }); shape(c, '#a85a2c', p => { p.moveTo(9, 14); p.quadraticCurveTo(3, 28, 9, 42); p.lineTo(35, 42); p.quadraticCurveTo(41, 28, 35, 14); p.closePath(); }, { s: 4 }); for (const y of [20, 35]) { line(c, [[6.5, y], [37.5, y]], INK, 5.5); line(c, [[6.5, y], [37.5, y]], '#8f9a9c', 2.6); } ell(c, 22, 14, 13, 4, '#c97a42', { s: 1 }); line(c, [[24, 13], [28, 4, 37, 7]], INK, 4); line(c, [[24, 13], [28, 4, 37, 7]], '#e8d5a0', 1.8); dot(c, 39, 8, 4.5, '#ff9a3a'); dot(c, 39, 8, 2.2, '#fff1a0'); },
  earplugs: () => { const w = [[12, 32], [14, 46, 24, 40], [34, 34, 37, 32]]; line(c, w, INK, 5); line(c, w, '#4fa8d8', 2.4); for (const [x, q] of [[13, -.3], [35, .3]]) { c.save(); c.translate(x, 20); c.rotate(q); shape(c, '#ff9a3a', p => { p.moveTo(-6, 13); p.lineTo(-5, -8); p.quadraticCurveTo(0, -16, 5, -8); p.lineTo(6, 13); p.closePath(); }, { s: 3 }); line(c, [[-5.4, 6], [5.4, 6]], INK, 2); c.restore(); } },
  tickets: () => { for (const [x, y, q, k] of [[21, 19, -.35, '#e9b92f'], [27, 30, .12, '#d8392b']]) { c.save(); c.translate(x, y); c.rotate(q); poly(c, [[-18, -9], [18, -9], [18, -3], [14, 0], [18, 3], [18, 9], [-18, 9], [-18, 3], [-14, 0], [-18, -3]], k, { s: 2.5 }); for (const v of [-6, -1, 4]) line(c, [[9, v], [9, v + 2]], INK, 1.8); const p = []; for (let i = 0; i < 10; i++) { const t = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 2.4 : 5.4; p.push([-4 + Math.cos(t) * r, Math.sin(t) * r]); } poly(c, p, '#fffbe0', { s: 0, lw: 1.4 }); c.restore(); } },
  script: () => { poly(c, [[7, 7], [33, 5], [36, 42], [10, 44]], '#f7f3e4', { s: 3 }); for (const [y, w] of [[13, 18], [19, 20], [25, 15], [31, 19], [37, 12]]) line(c, [[13, y], [13 + w, y - 1]], '#4b5a60', 2); line(c, [[12, 20], [34, 18]], '#d8392b', 3); line(c, [[13, 32], [33, 30]], '#d8392b', 3); c.save(); c.translate(36, 25); c.rotate(.6); shape(c, '#d8392b', p => p.rect(-3, -18, 6, 24), { s: 1.5 }); poly(c, [[-3, 6], [3, 6], [0, 13]], '#e8d5a0', { s: 0, lw: 2 }); c.restore(); },
  sheet: () => { poly(c, [[8, 6], [40, 6], [40, 44], [8, 44]], '#f7f3e4', { s: 3 }); for (const y of [14, 19, 24, 29, 34]) line(c, [[11, y], [37, y]], '#8f9a9c', 1.4); line(c, [[19, 33], [19, 15], [33, 11], [33, 29]], INK, 3.4); line(c, [[19, 18], [33, 14]], INK, 4); ell(c, 16, 34, 4.6, 3.6, INK, { s: 0, lw: 1 }); ell(c, 30, 30, 4.6, 3.6, INK, { s: 0, lw: 1 }); },
  baton: () => { line(c, [[13, 36], [42, 6]], INK, 6); line(c, [[13, 36], [42, 6]], '#f7f3e4', 3); c.save(); c.translate(12, 37); c.rotate(-.8); ell(c, 0, 0, 9, 5.6, '#8f3a24', { s: 2.5 }); c.restore(); line(c, [[20, 11], [27, 5, 32, 10]], INK, 2.6); line(c, [[34, 30], [43, 27, 42, 18]], INK, 2.6); dot(c, 42, 6, 3, '#f2c14a'); },
  scrapbin: () => { poly(c, [[12, 20], [16, 5], [23, 8], [22, 20]], '#8f9a9c', { s: 1.5 }); poly(c, [[24, 20], [29, 8], [38, 12], [34, 20]], '#c97a42', { s: 1.5 }); ell(c, 24, 12, 6, 6, '#e0b23a', { s: 1.5 }); dot(c, 24, 12, 2.4, INK); poly(c, [[6, 19], [42, 19], [38, 45], [10, 45]], '#3f7a58', { s: 4 }); for (const x of [15, 24, 33]) line(c, [[x, 25], [x + (24 - x) * .12, 40]], INK, 2.4); line(c, [[5, 20], [43, 20]], INK, 5); line(c, [[6, 20], [42, 20]], '#8fd6a8', 2); },
  door: () => { shape(c, '#77858a', p => { p.moveTo(8, 16); p.quadraticCurveTo(8, 4, 24, 4); p.quadraticCurveTo(40, 4, 40, 16); p.lineTo(40, 45); p.lineTo(8, 45); p.closePath(); }, { s: 4 }); for (const [x, y] of [[13, 13], [35, 13], [12, 27], [36, 27], [13, 40], [35, 40]]) dot(c, x, y, 1.8, INK); ell(c, 24, 26, 9.5, 9.5, '#77858a', { s: 0, lw: 7 }); c.beginPath(); c.arc(24, 26, 9.5, 0, TAU); c.lineWidth = 3.4; c.strokeStyle = '#d8392b'; c.stroke(); for (let i = 0; i < 3; i++) { const t = i * TAU / 6 + .5; line(c, [[24 - Math.cos(t) * 9, 26 - Math.sin(t) * 9], [24 + Math.cos(t) * 9, 26 + Math.sin(t) * 9]], '#d8392b', 2.6); } dot(c, 24, 26, 3.2, INK); },
  leaky: () => { for (const x of [0, 19]) { shape(c, '#4fae4a', p => { p.moveTo(6 + x, 8); p.lineTo(18 + x, 8); p.lineTo(18 + x, 27); p.quadraticCurveTo(27 + x, 29, 26 + x, 37); p.lineTo(6 + x, 37); p.closePath(); }, { s: 3 }); line(c, [[6 + x, 14], [18 + x, 14]], '#f7f3e4', 3); } line(c, [[3, 43], [12, 39, 22, 43], [32, 47, 45, 42]], INK, 6); line(c, [[3, 43], [12, 39, 22, 43], [32, 47, 45, 42]], '#8fd6d8', 3); },
  boiler: () => { shape(c, '#77858a', p => { p.moveTo(24, 3); p.lineTo(42, 10); p.quadraticCurveTo(42, 36, 24, 46); p.quadraticCurveTo(6, 36, 6, 10); p.closePath(); }, { s: 5 }); for (const [x, y] of [[12, 14], [36, 14], [24, 9], [14, 28], [34, 28], [24, 39]]) dot(c, x, y, 1.9, INK); ell(c, 24, 23, 7, 7, '#e0b23a', { s: 2, lw: 2 }); },
  oilskin: () => { shape(c, '#f0c23a', p => { p.moveTo(16, 6); p.quadraticCurveTo(24, 12, 32, 6); p.lineTo(44, 18); p.lineTo(38, 25); p.lineTo(35, 22); p.lineTo(37, 44); p.lineTo(11, 44); p.lineTo(13, 22); p.lineTo(10, 25); p.lineTo(4, 18); p.closePath(); }, { s: 4 }); line(c, [[24, 11], [24, 43]], INK, 2); for (const y of [20, 28, 36]) dot(c, 28, y, 1.6, INK); },
  lantern: () => { glow(c, 24, 26, 22, 'rgba(255,215,100,.8)'); c.beginPath(); c.arc(24, 12, 8, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); poly(c, [[13, 15], [35, 15], [31, 10], [17, 10]], '#4b5a60', { s: 1.5 }); shape(c, '#ffe9a0', p => p.rect(15, 15, 18, 21), { s: 0 }); flame(24, 35, .55); shape(c, '#4b5a60', p => p.rect(12, 36, 24, 7), { s: 1.5 }); },
  tobacco: () => { poly(c, [[6, 20], [34, 10], [43, 18], [42, 32], [15, 42], [6, 34]], '#8a5a34', { s: 4 }); poly(c, [[6, 20], [34, 10], [43, 18], [15, 29]], '#a8753f', { s: 0, lw: 2 }); for (const x of [14, 22, 30]) line(c, [[x, 18], [x + 8, 25]], INK, 1.6); },
  tar: () => { shape(c, '#4b5a60', p => { p.moveTo(8, 18); p.lineTo(40, 18); p.quadraticCurveTo(42, 42, 34, 43); p.lineTo(14, 43); p.quadraticCurveTo(6, 42, 8, 18); }, { s: 4 }); ell(c, 24, 18, 16, 6, '#141414', { s: 0 }); line(c, [[34, 18], [35, 28]], '#141414', 5); c.beginPath(); c.arc(24, 17, 15, Math.PI, 0); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); line(c, [[28, 20], [38, 2]], INK, 5); line(c, [[28, 20], [38, 2]], '#a8753f', 2.4); },
  net: () => { shape(c, '#2f8a7a', p => { p.moveTo(4, 12); p.quadraticCurveTo(24, 20, 44, 12); p.quadraticCurveTo(40, 44, 24, 45); p.quadraticCurveTo(8, 44, 4, 12); }, { s: 3 }); for (const [a, b] of [[[10, 16], [34, 42]], [[20, 18], [40, 34]], [[38, 16], [14, 42]], [[28, 18], [8, 34]]]) line(c, [a, b], '#e8d5a0', 2); for (const x of [6, 18, 30, 42]) ell(c, x, 13 + (x > 10 && x < 40 ? 3 : 0), 4, 4, '#d8392b', { s: 1, lw: 1.8 }); },
  purse: () => { shape(c, '#a8753f', p => { p.moveTo(18, 15); p.quadraticCurveTo(2, 28, 8, 41); p.quadraticCurveTo(24, 47, 40, 41); p.quadraticCurveTo(46, 28, 30, 15); p.closePath(); }, { s: 4 }); poly(c, [[16, 15], [12, 6], [20, 9], [24, 5], [28, 9], [36, 6], [32, 15]], '#c48a50', { s: 1.5 }); line(c, [[16, 15], [32, 15]], '#f2c14a', 3); ell(c, 24, 31, 6.4, 6.4, '#f7f3e4', { s: 2, lw: 2 }); },
  tooth: () => { shape(c, '#f7f3e4', p => { p.moveTo(6, 10); p.quadraticCurveTo(24, 4, 42, 10); p.quadraticCurveTo(34, 24, 24, 45); p.quadraticCurveTo(16, 24, 6, 10); }, { s: 4 }); line(c, [[8, 12], [24, 18, 40, 12]], '#b5a98a', 3); },
  flint: () => { poly(c, [[4, 34], [12, 22], [24, 26], [26, 40], [12, 44]], '#4b5a60', { s: 3 }); c.beginPath(); c.arc(33, 18, 9, 1, 5.4); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#b4bec0'; c.stroke(); for (const [x, y] of [[20, 16], [14, 12], [24, 9], [18, 20]]) dot(c, x, y, 2.2, '#ff9a3a'); },
  limpet: () => { for (const x of [14, 32]) { shape(c, '#5b4a3c', p => { p.moveTo(x - 8, 40); p.lineTo(x - 7, 8); p.lineTo(x + 5, 8); p.lineTo(x + 5, 28); p.quadraticCurveTo(x + 12, 31, x + 12, 40); p.closePath(); }, { s: 3 }); poly(c, [[x - 4, 43], [x + 2, 35], [x + 8, 43]], '#e8c06a', { s: 1.5, lw: 2 }); } },
  hammock: () => { line(c, [[5, 4], [5, 46]], INK, 7); line(c, [[5, 4], [5, 46]], '#7a5a3c', 3.4); line(c, [[43, 4], [43, 46]], INK, 7); line(c, [[43, 4], [43, 46]], '#7a5a3c', 3.4); shape(c, '#e6f0ee', p => { p.moveTo(6, 14); p.quadraticCurveTo(24, 32, 42, 14); p.quadraticCurveTo(36, 40, 24, 40); p.quadraticCurveTo(12, 40, 6, 14); }, { s: 3 }); line(c, [[14, 26], [20, 37]], '#3377b4', 3); line(c, [[34, 26], [28, 37]], '#3377b4', 3); },
  cork: () => { shape(c, '#d9a766', p => { p.moveTo(10, 8); p.lineTo(19, 8); p.quadraticCurveTo(24, 20, 29, 8); p.lineTo(38, 8); p.lineTo(40, 43); p.lineTo(8, 43); p.closePath(); }, { s: 4 }); line(c, [[24, 15], [24, 43]], INK, 2); for (const y of [22, 32]) line(c, [[9, y], [39, y]], '#8a5a34', 3); },
  boots: () => { for (const x of [13, 31]) shape(c, '#e0b23a', p => { p.moveTo(x - 8, 43); p.lineTo(x - 7, 6); p.lineTo(x + 5, 6); p.lineTo(x + 5, 30); p.quadraticCurveTo(x + 13, 33, x + 13, 43); p.closePath(); }, { s: 3.5 }); line(c, [[6, 11], [18, 11]], INK, 2); line(c, [[24, 11], [36, 11]], INK, 2); },
  asbestos: () => { for (const [x, f] of [[14, 1], [34, -1]]) { c.save(); c.translate(x, 0); c.scale(f, 1); shape(c, '#cfd0c4', p => { p.moveTo(-7, 43); p.lineTo(-8, 22); p.lineTo(-6, 8); p.lineTo(-2, 8); p.lineTo(-1, 18); p.lineTo(1, 6); p.lineTo(5, 7); p.lineTo(5, 20); p.lineTo(10, 18); p.lineTo(11, 23); p.lineTo(6, 32); p.lineTo(6, 43); p.closePath(); }, { s: 3 }); c.restore(); } line(c, [[7, 37], [20, 37]], '#ee7d32', 4); line(c, [[28, 37], [41, 37]], '#ee7d32', 4); },
  sprung: () => { shape(c, '#8c3f5e', p => { p.moveTo(10, 30); p.lineTo(11, 4); p.lineTo(25, 4); p.lineTo(25, 18); p.quadraticCurveTo(39, 20, 39, 30); p.closePath(); }, { s: 4 }); line(c, [[14, 32], [34, 35], [14, 38], [34, 41], [14, 45]], INK, 5); line(c, [[14, 32], [34, 35], [14, 38], [34, 41], [14, 45]], '#c8d2d0', 2.4); },
  whet: () => { poly(c, [[3, 36], [32, 26], [44, 32], [16, 44]], '#8a948c', { s: 3 }); poly(c, [[12, 30], [40, 4], [44, 8], [22, 33]], '#e6f0ee', { s: 2 }); poly(c, [[12, 30], [22, 33], [12, 40], [5, 36]], '#7a5a3c', { s: 1.5 }); },
  plates: () => { for (const [x, y] of [[4, 10], [18, 18]]) { shape(c, '#b5651d', p => p.rect(x, y, 25, 25), { s: 4 }); for (const a of [4, 21]) for (const b of [4, 21]) dot(c, x + a, y + b, 1.8, INK); } },
  battery: () => { c.save(); c.translate(22, 46); c.scale(.72, .72); A.ALL.eel(c); c.restore(); zap(40, 24, 20); },
  tally: () => { c.save(); c.translate(24, 24); c.rotate(-.5); shape(c, '#c48a50', p => p.rect(-21, -7, 42, 14), { s: 3 }); for (let i = 0; i < 6; i++) line(c, [[-15 + i * 6, -6], [-15 + i * 6, 2]], INK, 2.2); c.restore(); },
  crate2: () => { shape(c, '#c48a50', p => p.rect(5, 20, 38, 23), { s: 4 }); line(c, [[5, 31], [43, 31]], INK, 2); for (const [x, f] of [[13, '#7fae9a'], [24, '#d8493a'], [35, '#3377b4']]) { shape(c, f, p => p.rect(x - 3.4, 8, 6.8, 13), { s: 1.5, lw: 2 }); shape(c, '#b5651d', p => p.rect(x - 2, 4, 4, 5), { s: 0, lw: 1.6 }); } },
  manual: () => { poly(c, [[7, 8], [36, 4], [41, 38], [12, 44]], '#d8493a', { s: 4 }); poly(c, [[12, 44], [41, 38], [42, 42], [14, 47]], '#f7f3e4', { s: 0, lw: 2 }); line(c, [[16, 32], [32, 14]], '#fffbe0', 3.4); line(c, [[15, 16], [33, 29]], '#fffbe0', 3.4); },
  almanac: () => { poly(c, [[7, 8], [36, 4], [41, 38], [12, 44]], '#3377b4', { s: 4 }); poly(c, [[12, 44], [41, 38], [42, 42], [14, 47]], '#f7f3e4', { s: 0, lw: 2 }); dot(c, 24, 23, 9, '#fffbe0'); dot(c, 28, 21, 8, '#3377b4'); },
  wire: () => { for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(24, 34 - i * 5, 17, 7, 0, 0, TAU); c.lineWidth = 6.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = i % 2 ? '#e28a3a' : '#c96f24'; c.stroke(); } line(c, [[40, 20], [46, 10, 36, 5]], INK, 5.4); line(c, [[40, 20], [46, 10, 36, 5]], '#e28a3a', 2.6); },
  figurehead: () => { shape(c, '#c48a50', p => { p.moveTo(12, 45); p.quadraticCurveTo(4, 24, 18, 12); p.quadraticCurveTo(28, 0, 36, 10); p.lineTo(44, 14); p.lineTo(37, 19); p.quadraticCurveTo(34, 32, 24, 45); p.closePath(); }, { s: 4 }); dot(c, 31, 12, 2, INK); line(c, [[18, 18], [14, 32, 20, 42]], '#8a5a34', 2.6); line(c, [[25, 18], [22, 30, 24, 40]], '#8a5a34', 2.6); },
  ram: () => { poly(c, [[3, 16], [28, 12], [28, 36], [3, 32]], '#7a5a3c', { s: 3 }); shape(c, '#8f9a9c', p => { p.moveTo(26, 8); p.lineTo(36, 10); p.lineTo(46, 24); p.lineTo(36, 38); p.lineTo(26, 40); p.closePath(); }, { s: 4 }); for (const y of [15, 33]) dot(c, 31, y, 2, INK); },
  shears: () => { for (const s of [-1, 1]) { c.beginPath(); c.ellipse(24 + s * 9, 38, 6.5, 7, 0, 0, TAU); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#d99a2b'; c.stroke(); poly(c, [[24 - s * 2, 29], [24 + s * 3, 32], [24 - s * 7, 8], [24 - s * 11, 12]], '#c8d2d0', { s: 1.5, lw: 2.2 }); } poly(c, [[10, 6], [22, 6], [22, 14], [12, 14]], '#8f9a9c', { s: 2, lw: 2.2 }); dot(c, 24, 27, 3.4, INK); dot(c, 24, 27, 1.9, '#d99a2b'); flame(38, 15, .34); },
  wickbox: () => { shape(c, '#d8493a', p => p.rect(6, 22, 36, 21), { s: 3 }); for (const x of [13, 24, 35]) { line(c, [[x, 23], [x - 2, 14, x + 1, 8]], INK, 5.6); line(c, [[x, 23], [x - 2, 14, x + 1, 8]], '#f7f3e4', 3); } flame(25, 11, .36); },
  needle: () => { ell(c, 24, 24, 20, 20, '#d99a2b', { s: 4 }); dot(c, 24, 24, 15, INK); dot(c, 24, 24, 13.4, '#f7f3e4'); poly(c, [[24, 12], [28, 24], [20, 24]], '#d8392b', { s: 0, lw: 1.6 }); poly(c, [[24, 36], [28, 24], [20, 24]], '#31444c', { s: 0, lw: 1.6 }); },
  tides: () => { poly(c, [[7, 5], [41, 5], [41, 44], [7, 44]], '#f7f3e4', { s: 3 }); for (const [y, f] of [[14, '#3377b4'], [23, '#2b98a0'], [32, '#3377b4']]) line(c, [[11, y], [16, y - 5, 21, y], [26, y + 5, 31, y], [34, y - 3, 37, y]], f, 2.8); line(c, [[12, 39], [28, 39]], INK, 2); },
  flag: () => { line(c, [[9, 3], [9, 46]], INK, 6); line(c, [[9, 3], [9, 46]], '#7a5a3c', 2.6); shape(c, '#22292c', p => { p.moveTo(11, 6); p.quadraticCurveTo(26, 0, 44, 8); p.quadraticCurveTo(40, 18, 44, 30); p.quadraticCurveTo(26, 24, 11, 31); p.closePath(); }, { s: 3 }); c.save(); c.translate(27, 25); c.scale(.34, .34); A.ALL.nipper(c); c.restore(); },
  compass: () => { R.needle(); cracks(26, 24, .9); },
  idol: () => { shape(c, '#f2f2ea', p => { p.moveTo(12, 45); p.lineTo(14, 26); p.quadraticCurveTo(8, 6, 24, 4); p.quadraticCurveTo(40, 6, 34, 26); p.lineTo(36, 45); p.closePath(); }, { s: 5 }); dot(c, 19, 19, 3.4, INK, 4.4); dot(c, 29, 19, 3.4, INK, 4.4); line(c, [[20, 31], [28, 31]], INK, 2.6); },
  crate: () => { ell(c, 24, 26, 20, 18, '#8a948c', { s: 5 }); ell(c, 24, 24, 6, 5, '#22292c', { s: 0 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; line(c, [[24 + Math.cos(a) * 9, 24 + Math.sin(a) * 8], [24 + Math.cos(a) * 16, 25 + Math.sin(a) * 14]], INK, 1.8); } },
  goldglass: () => { c.save(); c.translate(22, 26); c.rotate(-.55); shape(c, '#b5651d', p => p.rect(-20, -5, 15, 10), { s: 2 }); shape(c, '#f2c14a', p => p.rect(-7, -7.5, 15, 15), { s: 2.5 }); shape(c, '#f2c14a', p => p.rect(7, -10, 16, 20), { s: 2.5 }); ell(c, 23, 0, 3, 10, '#cdeff2', { s: 1 }); c.restore(); },
  bigwick: () => { lamp(16, 46, .74); lamp(33, 47, .84); }
};
const B = {
  rum: bottle('#8a4a1c', () => { c.save(); line(c, [[19, 31], [29, 39]], '#fffbe0', 2.6); line(c, [[29, 31], [19, 39]], '#fffbe0', 2.6); c.restore(); }), grog: bottle('#d8493a', () => cardp2()), bolt: bottle('#31444c', () => zap(25, 42, 20)), fire: bottle('#7a2a14', () => flame(24, 41, .55)),
  fog: bottle('#b8c4c8', () => { for (const [x, y] of [[20, 34], [27, 32], [25, 38]]) dot(c, x, y, 4, '#f4fbf4'); }), pitch: bottle('#22292c', () => bubble(24, 34, 7)), brine: bottle('#8a9a3c', () => cracks(24, 35, .5)), tonic: bottle('#4fa05a', () => plus(24, 35, 6, '#fffbe0')), squall: bottle('#8fd6d8', () => { line(c, [[18, 33], [28, 33], [31, 29, 27, 28]], INK, 2.4); line(c, [[18, 38], [30, 38]], INK, 2.4); }), oil: bottle('#f2b63a', () => glow(c, 24, 34, 12, 'rgba(255,245,190,.9)'))
};
function cardp2() { c.save(); c.translate(24, 35); c.scale(.36, .36); cardp(0, 0, .15); c.restore(); }
// map marks
const M = {
  fight: () => { c.save(); c.translate(24, 39); c.scale(.66, .66); A.ALL.nipper(c); c.restore(); },
  elite: () => { c.save(); c.translate(25, 43); c.scale(.62, .62); A.ALL.gulper(c); c.restore(); },
  event: () => { c.font = '700 38px Fraunces, Georgia, serif'; c.textAlign = 'center'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = INK; c.strokeText('?', 24, 38); c.fillStyle = '#f7f3e4'; c.fillText('?', 24, 38); },
  shop: () => { poly(c, [[7, 20], [41, 20], [39, 43], [9, 43]], '#c48a50', { s: 3 }); shape(c, '#31444c', p => p.rect(19, 28, 11, 15), { s: 0, lw: 2 }); for (let i = 0; i < 5; i++) poly(c, [[4 + i * 8, 20], [8 + i * 6.6, 7], [14.6 + i * 6.6, 7], [12 + i * 8, 20]], i % 2 ? '#f7f3e4' : '#d8493a', { s: 0, lw: 1.8 }); },
  rest: () => { line(c, [[24, 12], [24, 42]], INK, 8); line(c, [[24, 12], [24, 42]], '#b4bec0', 4); c.beginPath(); c.arc(24, 8, 5, 0, TAU); c.lineWidth = 6.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#b4bec0'; c.stroke(); line(c, [[14, 18], [34, 18]], INK, 7); line(c, [[14, 18], [34, 18]], '#b4bec0', 3.4); const p = [[6, 28], [9, 43, 24, 43], [39, 43, 42, 28]]; line(c, p, INK, 8); line(c, p, '#b4bec0', 4); },
  chest: () => { shape(c, '#a8753f', p => { p.moveTo(5, 24); p.quadraticCurveTo(6, 9, 24, 9); p.quadraticCurveTo(42, 9, 43, 24); p.closePath(); }, { s: 3 }); shape(c, '#8a5a34', p => p.rect(5, 23, 38, 20), { s: 4 }); for (const x of [12, 36]) line(c, [[x, 13], [x, 42]], '#f2c14a', 3.6); shape(c, '#f2c14a', p => p.rect(19.5, 19, 9, 11), { s: 1.5, lw: 2 }); dot(c, 24, 24, 1.8, INK); },
  beacon: () => lamp(24, 46, .78),
  coin: () => { ell(c, 24, 24, 19, 19, '#e9b22f', { s: 4 }); c.beginPath(); c.arc(24, 24, 14, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#8a5a12'; c.stroke(); line(c, [[24, 15], [24, 33]], '#8a5a12', 3.2); line(c, [[19, 19], [29, 19]], '#8a5a12', 2.8); line(c, [[15, 27], [17, 34, 24, 34], [31, 34, 33, 27]], '#8a5a12', 3); dot(c, 24, 13, 2.6, '#8a5a12'); },
  lock: () => { c.beginPath(); c.arc(24, 20, 10, Math.PI, 0); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#b4bec0'; c.stroke(); shape(c, '#e9b22f', p => p.rect(9, 20, 30, 23), { s: 4 }); dot(c, 24, 29, 3.6, INK); line(c, [[24, 30], [24, 37]], INK, 3.4); },
  tick: () => { line(c, [[8, 26], [20, 37], [40, 11]], INK, 12); line(c, [[8, 26], [20, 37], [40, 11]], '#8ff0a0', 6); },
  pearl: () => { ell(c, 24, 25, 15, 15, '#f4f0ea', { s: 5 }); dot(c, 18, 18, 4, '#fff'); dot(c, 29, 31, 4, 'rgba(240,160,190,.5)'); },
  energy: () => {
    ell(c, 24, 24, 19, 19, '#c89b5e', { s: 2.5 });
    ell(c, 24, 24, 15, 15, '#21363e', { s: 1.5 });
    for (const a of [-2.6, -2.1, -1.6, -1.1, -.6]) {
      const dx = Math.cos(a), dy = Math.sin(a);
      line(c, [[24 + 10 * dx, 24 + 10 * dy], [24 + 12.5 * dx, 24 + 12.5 * dy]], '#eed09a', 1.2);
    }
    line(c, [[24, 25], [31, 16]], '#f3dbab', 2);
    dot(c, 24, 25, 2.5, '#f3dbab');
  },
  sound: () => { poly(c, [[6, 18], [15, 18], [26, 8], [26, 40], [15, 30], [6, 30]], '#f7f3e4', { s: 0 }); for (const r of [8, 15]) { c.beginPath(); c.arc(27, 24, r, -.8, .8); c.strokeStyle = '#f7f3e4'; c.lineWidth = 3.4; c.stroke(); } },
  mute: () => { poly(c, [[6, 18], [15, 18], [26, 8], [26, 40], [15, 30], [6, 30]], '#f7f3e4', { s: 0 }); line(c, [[32, 18], [43, 31]], '#f0988a', 4); line(c, [[43, 18], [32, 31]], '#f0988a', 4); },
  deck: () => { c.save(); c.scale(1.05, 1.05); cardp(17, 24, -.22, '#3377b4'); cardp(28, 24, .16, '#d8493a'); c.restore(); },
  map: () => { poly(c, [[4, 10], [17, 5], [31, 11], [44, 6], [44, 38], [31, 43], [17, 37], [4, 42]], '#e8dcc0', { s: 3 }); line(c, [[17, 6], [17, 37]], INK, 1.6); line(c, [[31, 11], [31, 43]], INK, 1.6); line(c, [[9, 34], [15, 22], [26, 28], [37, 14]], '#d8392b', 2.8); },
  help: () => { c.font = '700 36px Fraunces, Georgia, serif'; c.textAlign = 'center'; c.fillStyle = '#f7f3e4'; c.fillText('?', 24, 37); },
  shield: () => bubble(24, 24, 18), burn: () => flame(24, 44, 1.3), stun: () => stars(24, 28), crack: () => { dot(c, 24, 24, 19, INK); dot(c, 24, 24, 16.6, '#ffd35a'); cracks(22, 22, .95); }, swept: () => splash(24, 40, .6), push: () => arrow(4, 24, 44, 24, '#fff8e4', 8),
  lightning: () => { ell(c, 24, 13, 18, 10, '#8fa4b0', { s: 3 }); zap(24, 46, 30); }, tide: () => { poly(c, [[4, 12], [26, 12], [20, 24], [26, 32], [4, 32]], '#c8a06a', { s: 2 }); splash(30, 40, .55); }, gale: () => wind(6, 26, 20),
  sword: () => { hit(24, 24, 19); }, card: () => cardp(24, 24, 0)
};
const ic = new Map();
A.icon = (kind, id) => {
  if ((kind === 'r' && id !== 'leaky' && id !== 'shears' && !UT.RELICS[id].by) || (kind === 'b' && Object.hasOwn(B, id))) {   // the rest have no painting yet
    return `src/sprites/items/${kind}-${id}.webp`;
  }
  const key = kind + id;
  if (!ic.has(key)) {
    const k = document.createElement('canvas'); k.width = k.height = 108;
    const pc = c, pd = D; c = k.getContext('2d'); D = 2.25; c.scale(2.25, 2.25);
    const f = ({ r: R, b: B, m: M })[kind][id];
    if (f) f(); else { dot(c, 24, 24, 16, INK); dot(c, 24, 24, 13, '#d99a2b'); }
    c = pc; D = pd; ic.set(key, k.toDataURL('image/png'));
  }
  return ic.get(key);
};
// the same props, for effects on the board
A.fx = (ctx, dpr, f) => { const pc = c, pd = D; c = ctx; D = dpr; f({ flame, bubble, boom, splash, stars, cracks, zap, arrow, lamp, hit, bolt, wind }); c = pc; D = pd; };
A.ICONS = { R, B, M };
})(typeof globalThis !== 'undefined' ? globalThis : window);
