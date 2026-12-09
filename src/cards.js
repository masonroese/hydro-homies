// Hydro Homies: every card.
//  n name · a family · ty A attack / S skill / P power / X dead weight · r basic, common, uncommon, rare
//  c cost (cu upgraded) · tg target (tgu) · v numbers (vu) · x used up when played (xu) · d text · f effect
// {Curly words} in the text are keywords and get a tooltip.
(function (G) {
'use strict';
const UT = G.UT, { DIRS, at, on, ix } = UT, H = UT.H;
const unitAt = K => at(K.C, K.t.x, K.t.y);
const foes = C => UT.monsters(C);
const ring = (K, f) => { for (const [dx, dy] of DIRS) f(K.t.x + dx, K.t.y + dy, dx, dy); };
const spawnObj = (K, type, hp) => UT.addUnit(K.C, type, K.t.x, K.t.y, hp ? { hp, max: hp } : null);
const MELEE = { k: 'melee', need: 'unit' }, STRIKE = { k: 'melee', need: 'strike' }, LINE = { k: 'line', need: 'strike' }, LINEU = { k: 'line', need: 'unit' };
const SELF = { k: 'self' }, DIR = { k: 'dir' };
const near = (r, need) => ({ k: 'near', r, need });
const lob = need => ({ k: 'lob', need: need || 'tile' });
const ANY = 20;

UT.CARDS = {
// ===== FORCE: shove, pull, throw =====
shove: { n: 'Shove', a: 'force', ty: 'A', r: 'b', c: 1, tg: STRIKE, v: [2, 1], vu: [3, 1],
  d: v => `Deal ${v[0]}. {Push} ${v[1]}.`,
  // the push lands even when the hit kills: the body still slams into what's behind it
  f: K => { const q = unitAt(K); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
harpoon: { n: 'Harpoon', a: 'force', ty: 'A', r: 'b', c: 1, tg: LINE, v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]} and {pull} it ${v[1]}.`,
  // pulls even from point blank: an adjacent target is yanked into the warden and both take the collision
  f: K => { const q = unitAt(K); ev(K, 'line'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, -K.t.dx, -K.t.dy, K.v[1]); }); } },
charge: { n: 'Depth Charge', a: 'force', ty: 'A', r: 'b', c: 1, tg: lob(), v: [1], vu: [2],
  d: v => `{Lob}. Deal ${v[0]}, then {push} everything beside it away 1.`,
  f: K => { lobEv(K, 'bomb'); H.atk(K, K.t.x, K.t.y, K.v[0]); ring(K, (x, y, dx, dy) => H.push(K, at(K.C, x, y), dx, dy, 1)); } },
shoulder: { n: 'Shoulder Check', a: 'force', ty: 'A', r: 'c', c: 0, tg: MELEE, v: [1], vu: [2],
  d: v => `{Push} ${v[0]}.`,
  f: K => { H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0]); } },
haymaker: { n: 'Haymaker', a: 'force', ty: 'A', r: 'c', c: 2, tg: STRIKE, v: [4, 2], vu: [5, 3],
  d: v => `Deal ${v[0]}. {Push} ${v[1]}.`,
  // the push lands even when the hit kills: the body still slams into what's behind it
  f: K => { const q = unitAt(K); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
bullrush: { n: 'Bull Rush', a: 'force', ty: 'A', r: 'c', c: 1, tg: DIR, v: [2, 1], vu: [3, 1],
  d: v => `Charge until something is in the way. Deal it ${v[0]} and {push} it ${v[1]}.`,
  f: K => { const { C, u, t } = K; dash(K); const x = u.x + t.dx, y = u.y + t.dy; if (!on(x, y) || u.dead) return; const q = at(C, x, y); H.atk(K, x, y, K.v[0]); H.push(K, q, t.dx, t.dy, K.v[1]); } },
gust: { n: 'Foghorn', a: 'force', ty: 'A', r: 'c', c: 1, tg: DIR, v: [1], vu: [2],
  d: v => `{Push} everything in a line away ${v[0]}.`,
  f: K => { const { C, u, t } = K, l = []; for (let i = 1; i < 8; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (!on(x, y)) break; const q = at(C, x, y); if (q) l.push(q); }
    UT.ev(C, 'gust', { x: u.x, y: u.y, dx: t.dx, dy: t.dy }); l.reverse().forEach(q => H.push(K, q, t.dx, t.dy, K.v[0])); } },
reel: { n: 'Reel In', a: 'force', ty: 'A', r: 'c', c: 1, cu: 0, tg: LINEU, v: [1],
  d: v => `{Pull} the first thing in a line all the way to you. Deal ${v[0]}.`,
  f: K => { const q = unitAt(K); ev(K, 'line'); const g = UT.dist(q, K.u) - 1; if (g > 0 && !q.heavy) UT.push(K.C, q, -K.t.dx, -K.t.dy, g); if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
toss: { n: 'Over the Shoulder', a: 'force', ty: 'A', r: 'c', c: 1, tg: { k: 'melee', need: 'other' }, v: [1], vu: [2],
  d: v => `Throw something next to you onto the tile behind you. Monsters take ${v[0]}.`,
  f: K => { const { C, u, t } = K, q = unitAt(K), x = u.x - t.dx, y = u.y - t.dy;
    if (!on(x, y)) { if (q.side === 'e') H.atk(K, q.x, q.y, K.v[0]); return; }
    if (UT.blocked(C, x, y)) { UT.collide(C, q, x, y, u.type === 'bosun' ? { bump: 1 } : null); if (!q.dead && q.side === 'e') H.atk(K, q.x, q.y, K.v[0]); return; }
    q.x = x; q.y = y; UT.ev(C, 'hop', { id: q.id }); if (!UT.enter(C, q)) return; if (q.side === 'e') H.atk(K, x, y, K.v[0]); } },
keelhaul: { n: 'Keelhaul', a: 'force', ty: 'A', r: 'c', c: 1, tg: STRIKE, v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}. If something solid is right behind the target, deal ${v[1]} instead.`,
  f: K => { const { C, t } = K, x = t.x + t.dx, y = t.y + t.dy; H.atk(K, t.x, t.y, !on(x, y) || UT.blocked(C, x, y) ? K.v[1] : K.v[0]); } },
swap: { n: 'Trade Places', a: 'force', ty: 'S', r: 'u', c: 1, cu: 0, tg: near(4, 'other'), v: [],
  d: () => `Swap places with anything within 4 tiles.`,
  f: K => { const { C, u } = K, q = unitAt(K), x = u.x, y = u.y; u.x = q.x; u.y = q.y; q.x = x; q.y = y; UT.ev(C, 'swap', { id: u.id, id2: q.id }); UT.enter(C, q); UT.enter(C, u); } },
billiards: { n: 'Skittles', a: 'force', ty: 'A', r: 'u', c: 1, tg: MELEE, v: [4, 1], vu: [7, 3],
  d: v => `{Push} up to ${v[0]}. Whatever it runs into is {pushed} ${v[1]} as well.`,
  f: K => { H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0], { chain: K.v[1] }); } },
leap: { n: 'Cannonball', a: 'force', ty: 'A', r: 'u', c: 2, cu: 1, tg: lob('land'), v: [1],
  d: v => `Leap to a tile. Deal ${v[0]} to everything beside it and {push} it away 1.`,
  f: K => { const { C, u, t } = K; u.x = t.x; u.y = t.y; UT.ev(C, 'hop', { id: u.id, big: 1 }); ring(K, (x, y, dx, dy) => { const q = at(C, x, y); H.atk(K, x, y, K.v[0]); H.push(K, q, dx, dy, 1); }); UT.enter(C, u); } },
fullsail: { n: 'Full Sail', a: 'force', ty: 'A', r: 'u', c: 1, tg: LINEU, v: [7, 0], vu: [7, 1],
  d: v => `{Push} the first thing in a line until it stops. Its {collision} deals +1 for every tile it flew${v[1] ? ', and 1 more' : ''}.`,
  f: K => { const q = unitAt(K); ev(K, 'gust'); H.push(K, q, K.t.dx, K.t.dy, K.v[0], { sail: 1, bump: K.v[1] }); } },
magnet: { n: 'Four Lines Out', a: 'force', ty: 'A', r: 'u', c: 1, tg: SELF, v: [1], vu: [2],
  d: v => `{Pull} the first monster in all four directions to your side. Deal ${v[0]} to each.`,
  f: K => { const { C, u } = K; for (const [dx, dy] of DIRS) { const r = UT.ray(C, u.x, u.y, dx, dy, u); const q = r && at(C, r[0], r[1]); if (!q || q.side !== 'e') continue;
    UT.ev(C, 'proj', { x: u.x, y: u.y, tx: q.x, ty: q.y, s: 'line' }); const g = UT.dist(q, u) - 1; if (g > 0 && !q.heavy) UT.push(C, q, -dx, -dy, g); if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } } },
broadside: { n: 'Broadside', a: 'force', ty: 'A', r: 'r', c: 2, tg: SELF, v: [2, 1], vu: [3, 2],
  d: v => `Fire in all four directions. Each shot deals ${v[0]} and {pushes} ${v[1]}.`,
  f: K => { const { C, u } = K; const hits = DIRS.map(([dx, dy]) => ({ dx, dy, r: UT.ray(C, u.x, u.y, dx, dy, u) })).filter(h => h.r);
    for (const { dx, dy, r } of hits) { const q = at(C, r[0], r[1]); if (q && q.side === 'w') continue; if (!q && !UT.solid(C, r[0], r[1])) continue; UT.ev(C, 'proj', { x: u.x, y: u.y, tx: r[0], ty: r[1], s: 'ball' }); H.atk(K, r[0], r[1], K.v[0]); H.push(K, q, dx, dy, K.v[1]); } } },
swell: { n: 'Groundswell', a: 'force', ty: 'S', r: 'r', c: 2, cu: 1, tg: DIR, v: [1], x: 1,
  d: v => `{Push} every monster on the shore ${v[0]} in one direction. {Spent}.`,
  f: K => { const { C, t, u } = K; UT.ev(C, 'gale', { dx: t.dx, dy: t.dy }); UT.pushAll(C, foes(C), t.dx, t.dy, K.v[0] + (u.type === 'bellows' ? 1 : 0), u.type === 'bosun' ? { bump: 1 } : null); } },
maelstrom: { n: 'Maelstrom', a: 'force', ty: 'A', r: 'r', c: 2, tg: near(5, 'tile'), v: [1, 2], vu: [2, 2],
  d: v => `{Pull} every monster within 2 of a tile toward it, then deal ${v[0]} to each.`,
  f: K => { const { C, t } = K; UT.ev(C, 'whirl', { x: t.x, y: t.y });
    const l = foes(C).filter(q => Math.abs(q.x - t.x) + Math.abs(q.y - t.y) <= 2).sort((a, b) => UT.dist(a, t) - UT.dist(b, t));
    for (const q of l) { const ax = t.x - q.x, ay = t.y - q.y; if (!ax && !ay) continue; if (Math.abs(ax) >= Math.abs(ay)) H.push(K, q, Math.sign(ax), 0, 1); else H.push(K, q, 0, Math.sign(ay), 1); }
    for (const q of l) if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
momentum: { n: 'Momentum', a: 'force', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Monsters take +${v[0]} from {collisions}.`, f: K => { pw(K, 'momentum', K.v[0]); } },
undertow: { n: 'The Undertow', a: 'force', ty: 'P', r: 'r', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `Whenever a monster is {swept} away, gain 1 energy and draw 1.`, f: K => { pw(K, 'undertow', 1); } },

// ===== STORM: shock, stun, energy, cards =====
jolt: { n: 'Jolt', a: 'storm', ty: 'A', r: 'b', c: 1, tg: MELEE, v: [2], vu: [3],
  d: v => `{Shock} for ${v[0]}.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
arc: { n: 'Arc Lance', a: 'storm', ty: 'A', r: 'c', c: 1, tg: LINEU, v: [1], vu: [2],
  d: v => `{Shock} the first thing in a line for ${v[0]}.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
spark: { n: 'Spark', a: 'storm', ty: 'A', r: 'c', c: 0, tg: MELEE, v: [1], vu: [2],
  d: v => `Deal ${v[0]}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); } },
flashbulb: { n: 'Flashbulb', a: 'storm', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(4, 'acts'), v: [], x: 1,
  d: () => `{Stun} a monster within 4. {Spent}.`, f: K => { UT.stun(K.C, unitAt(K)); } },
spyglass: { n: 'Spyglass', a: 'storm', ty: 'S', r: 'c', c: 1, tg: SELF, v: [2], vu: [3],
  d: v => `Draw ${v[0]}.`, f: K => { UT.drawCards(K.C, K.v[0]); } },
overcharge: { n: 'Overcharge', a: 'storm', ty: 'S', r: 'c', c: 0, tg: SELF, v: [2], vu: [3], x: 1,
  d: v => `Gain ${v[0]} energy. The warden using this takes 1. {Spent}.`, f: K => { K.C.energy += K.v[0]; UT.hurt(K.C, K.u, 1, 'self'); } },
snare: { n: 'Live Wire', a: 'storm', ty: 'A', r: 'c', c: 1, tg: { k: 'dir' }, v: [1, 3], vu: [1, 6],
  d: v => `Deal ${v[0]} to everything in the next ${v[1]} tiles in a line.`,
  f: K => { const { C, u, t } = K, l = []; for (let i = 1; i <= K.v[1]; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (on(x, y)) l.push([x, y]); } UT.ev(C, 'shock', { tiles: [[u.x, u.y]].concat(l) }); l.forEach(([x, y]) => H.atk(K, x, y, K.v[0])); } },
rod: { n: 'Lightning Rod', a: 'storm', ty: 'S', r: 'u', c: 1, tg: near(3, 'empty'), v: [2], vu: [4],
  d: v => `Plant a rod with ${v[0]} health within 3. Each turn it strikes every monster beside it for 1.`, f: K => { spawnObj(K, 'rod', K.v[0]); } },
thunder: { n: 'Thunderhead', a: 'storm', ty: 'A', r: 'u', c: 2, tg: lob('strike'), v: [2], vu: [3],
  d: v => `{Lob}. Deal ${v[0]} and {stun}.`, f: K => { const q = unitAt(K); UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.stun(K.C, q); } },
static: { n: 'Static Burst', a: 'storm', ty: 'S', r: 'u', c: 1, tg: SELF, v: [], x: 1, xu: false,
  d: (v, up) => `{Stun} every monster beside you.${up ? '' : ' {Spent}.'}`, f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); ring(K, (x, y) => UT.stun(K.C, at(K.C, x, y))); } },
relay: { n: 'Relay', a: 'storm', ty: 'A', r: 'u', c: 1, tg: LINEU, v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]}. If that kills a monster, gain 1 energy and draw ${v[1]}.`,
  f: K => { const q = unitAt(K); ev(K, 'spark'); H.atk(K, K.t.x, K.t.y, K.v[0]); if (q.dead && q.side === 'e') { K.C.energy++; UT.drawCards(K.C, K.v[1]); } } },
capacitor: { n: 'Capacitor', a: 'storm', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `Energy you don't spend carries over to next turn.`, f: K => { pw(K, 'capacitor', 1); } },
eye: { n: 'Eye of the Storm', a: 'storm', ty: 'S', r: 'r', c: 0, tg: SELF, v: [3], vu: [4], x: 1,
  d: v => `Draw ${v[0]}. {Spent}.`, f: K => { UT.drawCards(K.C, K.v[0]); } },
tempest: { n: 'Tempest', a: 'storm', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `Your {Shocks} and Lightning Rods deal +${v[0]}.`, f: K => { pw(K, 'tempest', K.v[0]); } },
century: { n: 'Storm of the Century', a: 'storm', ty: 'A', r: 'r', c: 3, cu: 2, tg: SELF, v: [2], x: 1,
  d: v => `Lightning deals ${v[0]} to every monster on the shore. {Spent}.`, f: K => { for (const q of foes(K.C)) if (!q.dead) { UT.ev(K.C, 'strike', { x: q.x, y: q.y }); H.atk(K, q.x, q.y, K.v[0]); } } },

// ===== EMBER: burn, barrels, blasts =====
flare: { n: 'Flare', a: 'ember', ty: 'A', r: 'b', c: 1, tg: lob(), v: [1], vu: [2],
  d: v => `{Lob}. Deal ${v[0]} and {ignite}.`, f: K => { lobEv(K, 'flare'); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.ignite(K.C, K.t.x, K.t.y); } },
torch: { n: 'Blowtorch', a: 'ember', ty: 'A', r: 'c', c: 1, tg: DIR, v: [1, 2], vu: [1, 3],
  d: v => `Deal ${v[0]} to and {ignite} the next ${v[1]} tiles in a line.`,
  f: K => { const { C, u, t } = K; for (let i = 1; i <= K.v[1]; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (!on(x, y)) break; H.atk(K, x, y, K.v[0]); UT.ignite(C, x, y); } } },
molotov: { n: 'Lamp Oil', a: 'ember', ty: 'S', r: 'c', c: 0, tg: near(2, 'tile'), v: [], tgu: near(4, 'tile'),
  d: (v, up) => `{Ignite} a tile within ${up ? 4 : 2}.`, f: K => { UT.ignite(K.C, K.t.x, K.t.y); } },
kindle: { n: 'Flare Gun', a: 'ember', ty: 'A', r: 'c', c: 1, tg: LINEU, v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]}, {ignite} it and {push} it ${v[1]}.`,
  f: K => { const q = unitAt(K); ev(K, 'flare'); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.burnUnit(K.C, q); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); } },
brand: { n: 'Branding Iron', a: 'ember', ty: 'A', r: 'c', c: 1, tg: STRIKE, v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}, or ${v[1]} if the target is {burning}.`, f: K => { const q = unitAt(K); H.atk(K, K.t.x, K.t.y, q && q.burn ? K.v[1] : K.v[0]); } },
barrel: { n: 'Powder Barrel', a: 'ember', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(3, 'empty'), v: [2],
  d: v => `Set down a barrel within 3. When it breaks it deals ${v[0]} to everything beside it, houses too, and {ignites} it.`, f: K => { spawnObj(K, 'barrel'); } },
ringfire: { n: 'Ring of Fire', a: 'ember', ty: 'A', r: 'u', c: 1, tg: SELF, v: [0, 1], vu: [1, 1],
  d: v => `${v[0] ? `Deal ${v[0]} to` : '{Ignite}'} everything beside you${v[0] ? ', {ignite} it' : ''} and {push} it away ${v[1]}.`,
  f: K => { ring(K, (x, y, dx, dy) => { const q = at(K.C, x, y); if (K.v[0]) H.atk(K, x, y, K.v[0]); if (!q || q.side !== 'w') UT.ignite(K.C, x, y); H.push(K, q, dx, dy, K.v[1]); }); } },
detonate: { n: 'Backdraft', a: 'ember', ty: 'A', r: 'u', c: 1, tg: SELF, v: [2], vu: [3],
  d: v => `Every {burning} monster takes ${v[0]} and stops burning.`,
  f: K => { for (const q of foes(K.C)) if (q.burn && !q.dead) { UT.ev(K.C, 'boom', { x: q.x, y: q.y, n: 1 }); H.atk(K, q.x, q.y, K.v[0]); q.burn = 0; } } },
furnace: { n: 'Stoke the Boiler', a: 'ember', ty: 'S', r: 'u', c: 0, tg: SELF, v: [0], vu: [1], x: 1,
  d: v => `Gain 1 energy for each {burning} monster.${v[0] ? ' Draw 1.' : ''} {Spent}.`, f: K => { K.C.energy += foes(K.C).filter(q => q.burn).length; if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
stoke: { n: 'White Heat', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Monsters take +${v[0]} from {Burn}.`, f: K => { pw(K, 'stoke', K.v[0]); } },
wildfire: { n: 'Wildfire', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `When a {burning} monster dies, monsters beside it catch fire and you draw 1.`, f: K => { pw(K, 'wildfire', 1); } },
firebreak: { n: 'Fire Line', a: 'ember', ty: 'S', r: 'u', c: 1, tg: lob(), v: [1], vu: [2],
  d: v => `{Ignite} a tile and the ${v[0]} on either side of it.`,
  f: K => { const { C, t } = K; for (let i = -K.v[0]; i <= K.v[0]; i++) UT.ignite(C, t.x + t.dy * i, t.y + t.dx * i); } },
powderkeg: { n: 'Magazine', a: 'ember', ty: 'A', r: 'r', c: 2, tg: lob(), v: [3, 1], vu: [4, 2],
  d: v => `{Lob}. Deal ${v[0]}, and ${v[1]} to everything beside it. {Ignite} it all. Spares houses.`,
  f: K => { const { C, t } = K; lobEv(K, 'bomb'); UT.ev(C, 'boom', { x: t.x, y: t.y, n: 3 }); H.atk(K, t.x, t.y, K.v[0]); UT.ignite(C, t.x, t.y); ring(K, (x, y) => { H.atk(K, x, y, K.v[1]); UT.ignite(C, x, y); }); } },
phoenix: { n: 'Ashes to Embers', a: 'ember', ty: 'S', r: 'r', c: 1, cu: 0, tg: SELF, v: [], x: 1,
  d: () => `Put out every fire on the shore. Draw 1 for each, up to 5. {Spent}.`,
  f: K => { const { C } = K; let n = 0; for (let i = 0; i < 64; i++) if (C.F[i]) { C.F[i] = 0; n++; } for (const q of C.units) if (q.burn) { q.burn = 0; n++; } UT.ev(C, 'douse', {}); UT.drawCards(C, Math.min(5, n)); } },

// ===== TIDE: protect, position, outwit =====
sandbag: { n: 'Sandbags', a: 'tide', ty: 'S', r: 'b', c: 1, tg: near(3, 'guard'), v: [0], vu: [1], tgu: near(ANY, 'guard'),
  d: (v, up) => `{Shield} a house or warden ${up ? 'anywhere. Draw 1.' : 'within 3.'}`, f: K => { UT.shieldTile(K.C, K.t.x, K.t.y); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
opener: { n: 'Shell Cracker', a: 'tide', ty: 'A', r: 'c', c: 1, tg: MELEE, v: [1], vu: [2],
  d: v => `{Crack} the target, then deal ${v[0]}.`, f: K => { const q = unitAt(K); UT.crack(K.C, q); H.atk(K, K.t.x, K.t.y, K.v[0]); } },
bulwark: { n: 'Breakwater', a: 'tide', ty: 'S', r: 'c', c: 1, tg: SELF, v: [0], vu: [1],
  d: v => `{Shield} yourself and every house and warden beside you.${v[0] ? ' Draw 1.' : ''}`, f: K => { UT.shieldUnit(K.C, K.u); ring(K, (x, y) => UT.shieldTile(K.C, x, y)); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
buoy: { n: 'Buoy', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(3, 'empty'), v: [2],
  d: v => `Set down a buoy with ${v[0]} health within 3. It blocks shots and monsters.`, f: K => { spawnObj(K, 'buoy'); } },
march: { n: 'Double Time', a: 'tide', ty: 'S', r: 'c', c: 0, tg: near(ANY, 'moved'), v: [0], vu: [1],
  d: v => `A warden who has moved may move again.${v[0] ? ' Draw 1.' : ''}`, f: K => { const q = unitAt(K); q.moved = 0; UT.ev(K.C, 'text', { x: q.x, y: q.y, s: 'Move again', c: 'good' }); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
zip: { n: 'Grapple Line', a: 'tide', ty: 'S', r: 'c', c: 0, tg: { k: 'dir', open: 1 }, v: [0], vu: [1],
  d: v => `Fly in a straight line until something stops you.${v[0] ? ' Draw 1.' : ''}`, f: K => { dash(K); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
plug: { n: 'Plug the Hole', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(ANY, 'hole'), v: [], x: 1,
  d: () => `Seal a burrow. Nothing comes out of it. {Spent}.`, f: K => { const { C, t } = K; C.spawns = C.spawns.filter(s => s.x !== t.x || s.y !== t.y); C.st.blocked++; UT.ev(C, 'blocked', { x: t.x, y: t.y }); } },
repairs: { n: 'Field Repairs', a: 'tide', ty: 'S', r: 'c', c: 1, tg: near(3, 'hurt'), v: [2], vu: [3],
  d: v => `Repair ${v[0]} on a warden within 3, {shield} it and put out its fire.`, f: K => { const q = unitAt(K); q.hp = Math.min(q.max, q.hp + K.v[0]); q.burn = 0; UT.ev(K.C, 'heal', { x: q.x, y: q.y, id: q.id, n: K.v[0] }); UT.shieldUnit(K.C, q); } },
crossfire: { n: 'Crossfire', a: 'tide', ty: 'A', r: 'c', c: 1, tg: near(ANY, 'foe'), v: [1], vu: [2],
  d: v => `Pick a monster. Every warden in the same row or column deals it ${v[0]}.`,
  f: K => { const { C } = K, q = unitAt(K); for (const w of UT.wardens(C)) if (!q.dead && (w.x === q.x || w.y === q.y)) { UT.ev(C, 'proj', { x: w.x, y: w.y, tx: q.x, ty: q.y, s: 'ball' }); H.atk(K, q.x, q.y, K.v[0]); } } },
bait: { n: 'Bait', a: 'tide', ty: 'S', r: 'u', c: 1, cu: 0, tg: near(4, 'turns'), v: [],
  d: () => `Turn a monster within 4 around. Its attack points the other way.`, f: K => { const q = unitAt(K); q.intent = Object.assign({}, q.intent, { dx: -q.intent.dx, dy: -q.intent.dy }); UT.ev(K.C, 'turned', { id: q.id }); } },
provoke: { n: 'Provoke', a: 'tide', ty: 'S', r: 'u', c: 1, tg: near(4, 'acts'), v: [], tgu: near(ANY, 'acts'), x: 1, xu: false,
  d: (v, up) => `A monster ${up ? 'anywhere' : 'within 4'} attacks right now instead of later.${up ? '' : ' {Spent}.'}`, f: K => { const q = unitAt(K); UT.ev(K.C, 'act', { id: q.id }); UT.attack(K.C, q); q.intent = null; } },
pincer: { n: 'Weak Point', a: 'tide', ty: 'S', r: 'u', c: 0, tg: near(3, 'foe'), v: [], tgu: near(ANY, 'foe'), x: 1, xu: false,
  d: (v, up) => `{Crack} a monster ${up ? 'anywhere.' : 'within 3. {Spent}.'}`, f: K => { UT.crack(K.C, unitAt(K)); } },
echo: { n: 'Echo Shell', a: 'tide', ty: 'S', r: 'u', c: 0, tg: SELF, v: [0], vu: [1], x: 1,
  d: v => `The next Attack or Skill you play this turn returns to your hand.${v[0] ? ' Draw 1.' : ''} {Spent}.`, f: K => { K.C.fl.echo = 1; UT.ev(K.C, 'text', { x: K.u.x, y: K.u.y, s: 'Echo', c: 'good' }); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
barbs: { n: 'Barbed Nets', a: 'tide', ty: 'P', r: 'u', c: 1, tg: SELF, v: [2], vu: [4],
  d: v => `When a monster breaks one of your {Shields}, it takes ${v[0]}.`, f: K => { pw(K, 'barbs', K.v[0]); } },
legs: { n: 'Sea Legs', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [2],
  d: v => `Wardens can walk ${v[0]} further.`, f: K => { pw(K, 'legs', K.v[0]); } },
rally: { n: 'All Hands', a: 'tide', ty: 'S', r: 'r', c: 1, tg: SELF, v: [1], vu: [3],
  d: v => `Every warden may move again. Draw ${v[0]}.`, f: K => { for (const w of UT.wardens(K.C)) w.moved = 0; UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); UT.drawCards(K.C, K.v[0]); } },
rekindle: { n: 'Rekindle', a: 'tide', ty: 'S', r: 'r', c: 2, cu: 1, tg: SELF, v: [1], x: 1,
  d: v => `The {Beacon} recovers ${v[0]}. {Spent}.`, f: K => { UT.gainBeacon(K.C, K.v[0]); } },
night: { n: 'Night Watch', a: 'tide', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `At the start of each turn, {shield} ${v[0]} house that is about to be hit.`, f: K => { pw(K, 'night', K.v[0]); } },
steam: { n: 'Full Steam', a: 'ember', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: () => `Gain 1 more energy every turn.`, f: K => { pw(K, 'steam', 1); } },

// ===== signature cards: only their own crew starts with them =====
channel: { n: 'Dig a Channel', a: 'tide', ty: 'S', r: 'b', c: 1, cu: 0, tg: near(3, 'dig'), v: [],
  d: () => `Turn an empty tile within 3 into deep water.`,
  f: K => { const { C, t } = K, i = ix(t.x, t.y); C.T[i] = UT.WATER; C.F[i] = 0; C.H[i] = 0; C.K[i] = 0; UT.ev(C, 'flood', { tiles: [[t.x, t.y]] }); } },
roll: { n: 'Roll Out the Barrel', a: 'ember', ty: 'A', r: 'b', c: 1, cu: 0, tg: { k: 'dir', open: 1 }, v: [2],
  d: v => `Roll a barrel until it hits something. It bursts for ${v[0]} on everything beside it.`,
  f: K => { const { C, t } = K, b = UT.addUnit(C, 'barrel', t.x, t.y); if (UT.enter(C, b)) UT.push(C, b, t.dx, t.dy, 7); } },
twist: { n: 'Twist', a: 'tide', ty: 'S', r: 'b', c: 1, cu: 0, tg: near(3, 'turns'), v: [],
  d: () => `Turn a monster within 3 a quarter turn clockwise. Its attack turns with it.`,
  f: K => { const q = unitAt(K); q.intent = Object.assign({}, q.intent, { dx: -q.intent.dy, dy: q.intent.dx }); UT.ev(K.C, 'turned', { id: q.id }); } },
staccato: { n: 'Staccato', a: 'storm', ty: 'A', r: 'b', c: 0, tg: MELEE, v: [1], vu: [2],
  d: v => `Deal ${v[0]}. Draw 1.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); UT.drawCards(K.C, 1); } },
bash: { n: 'Shield Bash', a: 'tide', ty: 'A', r: 'b', c: 1, tg: STRIKE, v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}, or ${v[1]} if the warden using this has a {Shield}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.u.shield ? K.v[1] : K.v[0]); } },

// ===== dead weight =====
dent: { n: 'Dented Hull', a: 'scrap', ty: 'X', r: 'x', c: -1, d: () => `Can't be played. A warden fell; this is what's left to carry.` },
leak: { n: 'Slow Leak', a: 'scrap', ty: 'X', r: 'x', c: -1, leak: 1, d: () => `Can't be played. If it's in your hand when the turn ends, start the next with 1 less energy.` },
kelp: { n: 'Kelp', a: 'scrap', ty: 'S', r: 'x', c: 1, tg: SELF, v: [], x: 1, d: () => `Does nothing. {Spent}. Gone after this battle.`, f: () => {} }
};

function pw(K, k, n) { K.C.pw[k] = (K.C.pw[k] || 0) + n; UT.ev(K.C, 'power', { x: K.u.x, y: K.u.y, id: K.u.id, s: K.d.n }); }
function ev(K, s) { UT.ev(K.C, 'proj', { x: K.u.x, y: K.u.y, tx: K.t.x, ty: K.t.y, s }); }
function lobEv(K, s) { UT.ev(K.C, 'lob', { x: K.u.x, y: K.u.y, tx: K.t.x, ty: K.t.y, s }); }
function dash(K) {
  const { C, u, t } = K, from = [u.x, u.y];
  while (on(u.x + t.dx, u.y + t.dy) && !UT.blocked(C, u.x + t.dx, u.y + t.dy)) { u.x += t.dx; u.y += t.dy; }
  if (from[0] !== u.x || from[1] !== u.y) UT.ev(C, 'dash', { id: u.id, from });
  UT.enter(C, u);
}
for (const id in UT.CARDS) UT.CARDS[id].id = id;
UT.FAM = {
  force: { n: 'Force', w: 'Shove, haul and throw' }, storm: { n: 'Storm', w: 'Shock, stun and tempo' },
  ember: { n: 'Ember', w: 'Fire and powder' }, tide: { n: 'Tide', w: 'Protect and outwit' }, scrap: { n: 'Scrap', w: 'Dead weight' }
};
UT.TYPE = { A: 'Attack', S: 'Skill', P: 'Power', X: 'Dead weight' };
UT.RAR = { b: 'Basic', c: 'Common', u: 'Uncommon', r: 'Rare', x: '' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
