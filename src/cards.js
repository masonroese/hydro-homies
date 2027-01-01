// Hydro Homies: every card.
//  n name · a family · ty A attack / S skill / P power / X omen · r basic, common, uncommon, rare, or boss (only ever a boss's reward)
//  returns: 1 less for each time this copy was drawn this battle · practised: 1 less for each time it was played
//  need(C, u): can only be played while this is true (u: the diver who would), and no says why not
//  now(C): where a power has got to, added when its icon in battle is read
//  tally(C, v): what it adds up to right now, printed after the text as v.now
//  dmg, shk, rod, keg: which of v are attack damage, a Shock, a rod's strike, a barrel's blast (see UT.shown)
//  dry: like an Attack, can't be played by a diver stuck in water
//  moves: the diver is somewhere else by the time it hits · soaks: always hits from water · bubbles: gives its diver a Bubble first · counts: adds up from 0
//  c cost (cu upgraded) · tg target (tgu) · v numbers (vu) · x used up when played (xu) · d text · f effect
// {Curly words} in the text are keywords and get a tooltip.
(function (G) {
'use strict';
const UT = G.UT, { DIRS, at, on, ix } = UT, H = UT.H;
const unitAt = K => at(K.C, K.t.x, K.t.y);
const foes = C => UT.monsters(C);
const ring = (K, f) => { for (const [dx, dy] of DIRS) f(K.t.x + dx, K.t.y + dy, dx, dy); };
// who a blast shoves: if the blast sets something off that kills them first, they are shoved all the same
const beside = K => UT.knocked(DIRS.map(([a, b]) => at(K.C, K.t.x + a, K.t.y + b)));
const spawnObj = (K, type, hp) => UT.addUnit(K.C, type, K.t.x, K.t.y, hp ? { hp, max: hp } : null);
const MELEE = { k: 'melee', need: 'unit' }, STRIKE = { k: 'melee', need: 'strike' }, LINE = { k: 'line', need: 'strike' }, LINEU = { k: 'line', need: 'unit' }, ARC = { k: 'line', need: 'wire' };
const SELF = { k: 'self' }, DIR = { k: 'dir' };
const near = (r, need) => ({ k: 'near', r, need });
const lob = need => ({ k: 'lob', need: need || 'tile' });
const ANY = 20;
// bonuses to blasts spare houses
const burst = (v, too) => v.up ? `${v[0]} on monsters beside it, ${v.base[0]} on houses${too && ','}` : `${v[0]} on everything beside it${too}`;

UT.CARDS = {
// ===== FORCE: shove, pull, throw =====
shove: { n: 'Shove', a: 'force', ty: 'A', r: 'b', c: 1, tg: STRIKE, dmg: [0], v: [2, 1], vu: [3, 1],
  d: v => `Deal ${v[0]}. {Push} ${v[1]}.`,
  // the push lands even when the hit kills: the body still slams into what's behind it
  f: K => { const q = unitAt(K); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
harpoon: { n: 'Harpoon', a: 'force', ty: 'A', r: 'b', c: 1, tg: LINE, dmg: [0], v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]} and {pull} it ${v[1]}.`,
  // pulls even from point blank: an adjacent target is yanked into the diver and both take the collision
  f: K => { const q = unitAt(K); ev(K, 'line'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, -K.t.dx, -K.t.dy, K.v[1]); }); } },
charge: { n: 'Depth Charge', a: 'force', ty: 'A', r: 'b', c: 1, tg: lob(), dmg: [0], v: [1], vu: [2],
  d: v => `{Lob}. Deal ${v[0]}, then {push} everything beside it away 1.`,
  f: K => { lobEv(K, 'bomb'); UT.doomed(K.C, beside(K), () => { H.atk(K, K.t.x, K.t.y, K.v[0]); ring(K, (x, y, dx, dy) => H.push(K, at(K.C, x, y), dx, dy, 1)); }); } },
shoulder: { n: 'Shoulder Check', a: 'force', ty: 'A', r: 'c', c: 0, tg: MELEE, v: [1], vu: [2],
  d: v => `{Push} ${v[0]}.`,
  f: K => { H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0]); } },
haymaker: { n: 'Haymaker', a: 'force', ty: 'A', r: 'c', c: 2, tg: STRIKE, dmg: [0], v: [4, 2], vu: [5, 3],
  d: v => `Deal ${v[0]}. {Push} ${v[1]}.`,
  // the push lands even when the hit kills: the body still slams into what's behind it
  f: K => { const q = unitAt(K); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
bullrush: { n: 'Bull Rush', a: 'force', ty: 'A', r: 'c', c: 1, tg: DIR, dmg: [0], moves: 1, v: [2, 1], vu: [3, 1],
  d: v => `Charge until something is in the way. Deal it ${v[0]} and {push} it ${v[1]}.`,
  f: K => { const { C, u, t } = K; dash(K); const x = u.x + t.dx, y = u.y + t.dy; if (!on(x, y) || u.dead) return; const q = at(C, x, y); UT.doomed(C, q, () => { H.atk(K, x, y, K.v[0]); H.push(K, q, t.dx, t.dy, K.v[1]); }); } },
gust: { n: 'Foghorn', a: 'force', ty: 'A', r: 'c', c: 1, tg: DIR, v: [1], vu: [2],
  d: v => `{Push} everything in a line away ${v[0]}.`,
  f: K => { const { C, u, t } = K, l = []; for (let i = 1; i < 8; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (!on(x, y)) break; const q = at(C, x, y); if (q) l.push(q); }
    UT.ev(C, 'gust', { x: u.x, y: u.y, dx: t.dx, dy: t.dy }); l.reverse().forEach(q => H.push(K, q, t.dx, t.dy, K.v[0])); } },
reel: { n: 'Reel In', a: 'force', ty: 'A', r: 'c', c: 1, cu: 0, tg: LINEU, dmg: [0], v: [1],
  d: v => `{Pull} the first thing in a line all the way to you. Deal ${v[0]}.`,
  f: K => { const q = unitAt(K); ev(K, 'line'); const g = UT.dist(q, K.u) - 1; if (g > 0 && !q.heavy) UT.push(K.C, q, -K.t.dx, -K.t.dy, g); if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
toss: { n: 'Over the Shoulder', a: 'force', ty: 'A', r: 'c', c: 1, tg: { k: 'melee', need: 'other' }, dmg: [0], v: [1], vu: [2],
  d: v => `Throw something next to you onto the tile behind you. Monsters take ${v[0]}.`,
  f: K => { const { C, u, t } = K, q = unitAt(K), x = u.x - t.dx, y = u.y - t.dy;
    if (!on(x, y)) { if (q.side === 'e') H.atk(K, q.x, q.y, K.v[0]); return; }
    if (UT.blocked(C, x, y)) { UT.collide(C, q, x, y, { bump: UT.bumps(u) }); if (!q.dead && q.side === 'e') H.atk(K, q.x, q.y, K.v[0]); return; }
    q.x = x; q.y = y; UT.ev(C, 'hop', { id: q.id }); if (!UT.enter(C, q)) return; if (q.side === 'e') H.atk(K, x, y, K.v[0]); } },
keelhaul: { n: 'Keelhaul', a: 'force', ty: 'A', r: 'c', c: 1, tg: STRIKE, dmg: [0, 1], v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}. If something solid is right behind the target, deal ${v[1]} instead.`,
  f: K => { const { C, t } = K, x = t.x + t.dx, y = t.y + t.dy; H.atk(K, t.x, t.y, !on(x, y) || UT.blocked(C, x, y) ? K.v[1] : K.v[0]); } },
swap: { n: 'Trade Places', a: 'force', ty: 'S', r: 'u', c: 1, cu: 0, tg: near(4, 'other'), v: [],
  d: () => `Swap places with anything within 4 tiles.`,
  f: K => { swapWith(K); } },
billiards: { n: 'Skittles', a: 'force', ty: 'A', r: 'u', c: 1, tg: MELEE, v: [4, 1], vu: [7, 3],
  d: v => `{Push} up to ${v[0]}. Whatever it runs into is {pushed} ${v[1]} as well.`,
  f: K => { H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0], { chain: K.v[1] }); } },
leap: { n: 'Cannonball', a: 'force', ty: 'A', r: 'u', c: 2, cu: 1, tg: lob('land'), dmg: [0], moves: 1, v: [1],
  d: v => `Leap to a tile. Deal ${v[0]} to everything beside it and {push} it away 1.`,
  f: K => { const { C, u, t } = K; u.x = t.x; u.y = t.y; UT.ev(C, 'hop', { id: u.id, big: 1 }); ring(K, (x, y, dx, dy) => { const q = at(C, x, y); UT.doomed(C, q, () => { H.atk(K, x, y, K.v[0]); H.push(K, q, dx, dy, 1); }); }); UT.enter(C, u); } },
fullsail: { n: 'Full Sail', a: 'force', ty: 'A', r: 'u', c: 1, tg: LINEU, v: [7, 0], vu: [7, 1],
  d: v => `{Push} the first thing in a line until it stops. Its {collision} deals +1 for every tile it flew${v[1] ? ', and 1 more' : ''}.`,
  f: K => { const q = unitAt(K); ev(K, 'gust'); H.push(K, q, K.t.dx, K.t.dy, K.v[0], { sail: 1, bump: K.v[1] }); } },
magnet: { n: 'Four Lines Out', a: 'force', ty: 'A', r: 'u', c: 1, tg: SELF, dmg: [0], v: [1], vu: [2],
  d: v => `{Pull} the first monster in all four directions to your side. Deal ${v[0]} to each.`,
  f: K => { const { C, u } = K; for (const [dx, dy] of DIRS) { const r = UT.ray(C, u.x, u.y, dx, dy, u); const q = r && at(C, r[0], r[1]); if (!q || q.side !== 'e') continue;
    UT.ev(C, 'proj', { x: u.x, y: u.y, tx: q.x, ty: q.y, s: 'line' }); const g = UT.dist(q, u) - 1; if (g > 0 && !q.heavy) UT.push(C, q, -dx, -dy, g); if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } } },
broadside: { n: 'Broadside', a: 'force', ty: 'A', r: 'r', c: 2, tg: SELF, dmg: [0], v: [2, 1], vu: [3, 2],
  d: v => `Fire in all four directions. Each shot deals ${v[0]} and {pushes} ${v[1]}.`,
  f: K => { const { C, u } = K; const hits = DIRS.map(([dx, dy]) => ({ dx, dy, r: UT.ray(C, u.x, u.y, dx, dy, u) })).filter(h => h.r);
    for (const { dx, dy, r } of hits) { const q = at(C, r[0], r[1]); if (q && q.side === 'w') continue; if (!q && !UT.solid(C, r[0], r[1])) continue; UT.ev(C, 'proj', { x: u.x, y: u.y, tx: r[0], ty: r[1], s: 'ball' }); UT.doomed(C, q, () => { H.atk(K, r[0], r[1], K.v[0]); H.push(K, q, dx, dy, K.v[1]); }); } } },
swell: { n: 'Groundswell', a: 'force', ty: 'S', r: 'r', c: 2, cu: 1, tg: DIR, v: [1], x: 1,
  d: v => `{Push} every monster on the shore ${v[0]} in one direction. {Spent}.`,
  f: K => { const { C, t, u } = K; UT.ev(C, 'gale', { dx: t.dx, dy: t.dy }); UT.pushAll(C, foes(C), t.dx, t.dy, K.v[0] + UT.further(u), { bump: UT.bumps(u) }); if (UT.a2(u, 'bellows')) for (const q of foes(C)) if (!q.dead && !q.heavy) UT.burnUnit(C, q); } },
maelstrom: { n: 'Maelstrom', a: 'force', ty: 'A', r: 'r', c: 3, cu: 2, tg: near(5, 'tile'), dmg: [0], v: [1],
  d: v => `{Pull} every monster within 1 of a tile toward it, then deal ${v[0]} to each.`,
  f: K => { const { C, t } = K; UT.ev(C, 'whirl', { x: t.x, y: t.y });
    const l = foes(C).filter(q => Math.abs(q.x - t.x) + Math.abs(q.y - t.y) <= 1).sort((a, b) => UT.dist(a, t) - UT.dist(b, t));
    for (const q of l) { const ax = t.x - q.x, ay = t.y - q.y; if (!ax && !ay) continue; if (Math.abs(ax) >= Math.abs(ay)) H.push(K, q, Math.sign(ax), 0, 1); else H.push(K, q, 0, Math.sign(ay), 1); }
    for (const q of l) if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
momentum: { n: 'Momentum', a: 'force', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Monsters take +${v[0]} from {collisions}.`, f: K => { pw(K, 'momentum', K.v[0]); } },
undertow: { n: 'The Undertow', a: 'force', ty: 'P', r: 'r', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `Whenever a monster is {swept} away, gain 1 energy and draw 1.`, f: K => { pw(K, 'undertow', 1); } },

// ===== STORM: shock, stun, energy, cards =====
jolt: { n: 'Jolt', a: 'storm', ty: 'A', r: 'b', c: 1, tg: { k: 'melee', need: 'wire' }, shk: [0], v: [2], vu: [3],
  d: (v, up) => `{Shock} ${v[0]}.${up ? ' Allies unaffected.' : ''}`,
  f: K => { H.shock(K, K.t.x, K.t.y, K.v[0], K.up && 'foes'); } },
arc: { n: 'Arc Lance', a: 'storm', ty: 'A', r: 'c', c: 1, tg: ARC, shk: [0], v: [1], vu: [2],
  d: v => `{Shock} ${v[0]} to the first thing in a line.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
spark: { n: 'Spark', a: 'storm', ty: 'A', r: 'c', c: 0, tg: MELEE, dmg: [0], v: [1], vu: [2],
  d: v => `Deal ${v[0]}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); } },
flashbulb: { n: 'Flashbulb', a: 'storm', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(4, 'acts'), v: [], x: 1,
  d: () => `{Stun} a monster within 4. {Spent}.`, f: K => { UT.stun(K.C, unitAt(K)); } },
spyglass: { n: 'Spyglass', a: 'storm', ty: 'S', r: 'c', c: 1, tg: SELF, v: [2], vu: [3],
  d: v => `Draw ${v[0]}.`, f: K => { UT.drawCards(K.C, K.v[0]); } },
overcharge: { n: 'Overcharge', a: 'storm', ty: 'S', r: 'c', c: 0, tg: SELF, v: [2], vu: [3], x: 1,
  d: v => `Gain ${v[0]} energy. The diver using this takes 1. {Spent}.`, f: K => { K.C.energy += K.v[0]; UT.hurt(K.C, K.u, 1, 'self'); } },
snare: { n: 'Live Wire', a: 'storm', ty: 'A', r: 'c', c: 1, tg: { k: 'dir' }, dmg: [0], v: [1, 3], vu: [1, 6],
  d: v => `Deal ${v[0]} to everything in the next ${v[1]} tiles in a line.`,
  f: K => { const { C, u, t } = K, l = []; for (let i = 1; i <= K.v[1]; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (on(x, y)) l.push([x, y]); } UT.ev(C, 'shock', { tiles: [[u.x, u.y]].concat(l) }); l.forEach(([x, y]) => H.atk(K, x, y, K.v[0])); } },
rod: { n: 'Lightning Rod', a: 'storm', ty: 'S', r: 'u', c: 1, tg: near(3, 'empty'), rod: [1], v: [2, 1], vu: [4, 1],
  d: v => `Plant a rod with ${v[0]} health within 3. Each turn it strikes every monster beside it for ${v[1]}.`, f: K => { spawnObj(K, 'rod', K.v[0]); } },
thunder: { n: 'Thunderclap', a: 'storm', ty: 'A', r: 'u', c: 2, tg: lob('strike'), dmg: [0], v: [2], vu: [3],
  d: v => `{Lob}. Deal ${v[0]} and {stun}.`, f: K => { const q = unitAt(K); UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.stun(K.C, q); } },
static: { n: 'Static Burst', a: 'storm', ty: 'S', r: 'u', c: 1, tg: SELF, v: [], x: 1, xu: false,
  d: (v, up) => `{Stun} every monster beside you.${up ? '' : ' {Spent}.'}`, f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); ring(K, (x, y) => UT.stun(K.C, at(K.C, x, y))); } },
relay: { n: 'Relay', a: 'storm', ty: 'A', r: 'u', c: 1, tg: LINEU, dmg: [0], v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]}. If that kills a monster, gain 1 energy and draw ${v[1]}.`,
  f: K => { const q = unitAt(K); ev(K, 'spark'); H.atk(K, K.t.x, K.t.y, K.v[0]); if (q.dead && q.side === 'e') { K.C.energy++; UT.drawCards(K.C, K.v[1]); } } },
capacitor: { n: 'Capacitor', a: 'storm', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `Energy you don't spend carries over to next turn.`, f: K => { pw(K, 'capacitor', 1); } },
eye: { n: 'Eye of the Storm', a: 'storm', ty: 'S', r: 'r', c: 0, tg: SELF, v: [3], vu: [4], x: 1,
  d: v => `Draw ${v[0]}. {Spent}.`, f: K => { UT.drawCards(K.C, K.v[0]); } },
tempest: { n: 'Tempest', a: 'storm', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `Your {Shocks} and Lightning Rods deal +${v[0]}.`, f: K => { pw(K, 'tempest', K.v[0]); } },
century: { n: 'Storm of the Century', a: 'storm', ty: 'A', r: 'r', c: 3, cu: 2, tg: SELF, shk: [0], v: [2], x: 1,
  d: v => `Non-arcing {shock} ${v[0]} to every monster. {Spent}.`,
  // a Shock in every way, but each bolt stays with its own monster
  f: K => { const l = foes(K.C).filter(q => !q.dead), n = H.charge(K, K.v[0]); for (const q of l) if (!q.dead) { UT.ev(K.C, 'strike', { x: q.x, y: q.y }); H.atk(K, q.x, q.y, n, 'shock'); } H.earth(K, l.length); } },

// ===== EMBER: burn, barrels, blasts =====
flare: { n: 'Flare', a: 'ember', ty: 'A', r: 'b', c: 1, tg: lob(), dmg: [0], v: [1], vu: [2],
  d: v => `{Lob}. Deal ${v[0]} and {ignite}.`, f: K => { lobEv(K, 'flare'); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.ignite(K.C, K.t.x, K.t.y); } },
torch: { n: 'Blowtorch', a: 'ember', ty: 'A', r: 'c', c: 1, tg: DIR, dmg: [0], v: [1, 2], vu: [1, 3],
  d: v => `Deal ${v[0]} to and {ignite} the next ${v[1]} tiles in a line.`,
  f: K => { const { C, u, t } = K; for (let i = 1; i <= K.v[1]; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (!on(x, y)) break; H.atk(K, x, y, K.v[0]); UT.ignite(C, x, y); } } },
molotov: { n: 'Lamp Oil', a: 'ember', ty: 'S', r: 'c', c: 0, tg: near(2, 'tile'), v: [], tgu: near(4, 'tile'),
  d: (v, up) => `{Ignite} a tile within ${up ? 4 : 2}.`, f: K => { UT.ignite(K.C, K.t.x, K.t.y); } },
kindle: { n: 'Flare Gun', a: 'ember', ty: 'A', r: 'c', c: 1, tg: LINEU, dmg: [0], v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]}, {ignite} it and {push} it ${v[1]}.`,
  f: K => { const q = unitAt(K); ev(K, 'flare'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); UT.burnUnit(K.C, q); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
brand: { n: 'Branding Iron', a: 'ember', ty: 'A', r: 'c', c: 1, tg: STRIKE, dmg: [0, 1], v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}, or ${v[1]} if the target is {burning}.`, f: K => { const q = unitAt(K); H.atk(K, K.t.x, K.t.y, q && q.burn ? K.v[1] : K.v[0]); } },
barrel: { n: 'Powder Barrel', a: 'ember', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(3, 'empty'), keg: [0], v: [2],
  d: v => `Set down a barrel within 3. It bursts for ${burst(v, ', houses too,')} and {ignites} it.`, f: K => { spawnObj(K, 'barrel'); } },
ringfire: { n: 'Ring of Fire', a: 'ember', ty: 'A', r: 'u', c: 1, tg: SELF, dmg: [0], v: [0, 1], vu: [1, 1],
  d: v => `${v[0] ? `Deal ${v[0]} to` : '{Ignite}'} everything beside you${v[0] ? ', {ignite} it' : ''} and {push} it away ${v[1]}.`,
  f: K => { ring(K, (x, y, dx, dy) => { const q = at(K.C, x, y); UT.doomed(K.C, q, () => { if (K.v[0]) H.atk(K, x, y, K.v[0]); if (!q || q.side !== 'w') UT.ignite(K.C, x, y); H.push(K, q, dx, dy, K.v[1]); }); }); } },
detonate: { n: 'Backdraft', a: 'ember', ty: 'A', r: 'u', c: 1, tg: SELF, dmg: [0], v: [2], vu: [3],
  d: v => `Every {burning} monster takes ${v[0]} and stops {burning}.`,
  f: K => { for (const q of foes(K.C)) if (q.burn && !q.dead) { UT.ev(K.C, 'boom', { x: q.x, y: q.y, n: 1 }); H.atk(K, q.x, q.y, K.v[0]); q.burn = 0; } } },
furnace: { n: 'Stoke the Boiler', a: 'ember', ty: 'S', r: 'u', c: 0, tg: SELF, v: [0], vu: [1], x: 1,
  d: v => `Gain 1 energy for each {burning} monster.${v[0] ? ' Draw 1.' : ''} {Spent}.`, f: K => { K.C.energy += foes(K.C).filter(q => q.burn).length; if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
stoke: { n: 'White Heat', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Monsters take +${v[0]} from {Burn}.`, f: K => { pw(K, 'stoke', K.v[0]); } },
wildfire: { n: 'Wildfire', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `When a {burning} monster dies, {ignite} monsters beside it and draw 1.`, f: K => { pw(K, 'wildfire', 1); } },
firebreak: { n: 'Fire Line', a: 'ember', ty: 'S', r: 'u', c: 1, tg: lob(), v: [1], vu: [2],
  d: v => `{Ignite} a tile and the ${v[0]} on either side of it.`,
  f: K => { const { C, t } = K; for (let i = -K.v[0]; i <= K.v[0]; i++) UT.ignite(C, t.x + t.dy * i, t.y + t.dx * i); } },
powderkeg: { n: 'Magazine', a: 'ember', ty: 'A', r: 'r', c: 2, tg: lob(), dmg: [0, 1], v: [3, 1], vu: [4, 2],
  d: v => `{Lob}. Deal ${v[0]}, and ${v[1]} to everything beside it. {Ignite} it all. Spares houses.`,
  f: K => { const { C, t } = K; lobEv(K, 'bomb'); UT.ev(C, 'boom', { x: t.x, y: t.y, n: 3 }); H.atk(K, t.x, t.y, K.v[0]); UT.ignite(C, t.x, t.y); ring(K, (x, y) => { H.atk(K, x, y, K.v[1]); UT.ignite(C, x, y); }); } },
phoenix: { n: 'Ashes to Embers', a: 'ember', ty: 'S', r: 'r', c: 1, cu: 0, tg: SELF, v: [], x: 1,
  d: () => `Put out every burning tile and monster. Draw 1 for each, up to 5. {Spent}.`,
  f: K => { const { C } = K; let n = 0; for (let i = 0; i < 64; i++) if (C.F[i]) { C.F[i] = 0; n++; } for (const q of foes(C)) if (q.burn) { q.burn = 0; n++; } UT.ev(C, 'douse', {}); UT.drawCards(C, Math.min(5, n)); } },

// ===== TIDE: protect, position, outwit =====
sandbag: { n: 'Sandbags', a: 'tide', ty: 'S', r: 'b', c: 1, tg: near(1, 'guard'), tgu: SELF,
  d: (v, up) => up ? `{Bubble} every house and diver within 1.` : `{Bubble} a house or diver within 1.`,
  f: K => { UT.shieldTile(K.C, K.t.x, K.t.y); if (K.up) ring(K, (x, y) => UT.shieldTile(K.C, x, y)); } },
opener: { n: 'Shell Cracker', a: 'tide', ty: 'A', r: 'c', c: 1, tg: MELEE, dmg: [0], v: [1, 2], vu: [2, 3],
  d: v => `{Crack} ${v[1]}, then deal ${v[0]}.`, f: K => { const q = unitAt(K); UT.crack(K.C, q, K.v[1]); H.atk(K, K.t.x, K.t.y, K.v[0]); } },
bulwark: { n: 'Breakwater', a: 'tide', ty: 'S', r: 'c', c: 2, cu: 1, tg: SELF, v: [0], vu: [1],
  d: v => `{Bubble} yourself and every house and diver beside you.${v[0] ? ' Draw 1.' : ''}`, f: K => { UT.shieldUnit(K.C, K.u); ring(K, (x, y) => UT.shieldTile(K.C, x, y)); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
buoy: { n: 'Buoy', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(4, 'water'), v: [],
  d: () => `Set down a {buoy} in water within 4.`, f: K => { spawnObj(K, 'buoy'); } },
march: { n: 'Double Time', a: 'tide', ty: 'S', r: 'c', c: 0, tg: SELF, dry: 1, v: [0], vu: [1],
  d: v => `The diver using this may move again, unless stuck in water.${v[0] ? ' Draw 1.' : ''}`, need: (C, u) => !!u && !!u.moved, no: 'This diver can still move', f: K => { const q = K.u; q.moved = 0; UT.ev(K.C, 'text', { x: q.x, y: q.y, s: 'Move again', c: 'good' }); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
zip: { n: 'Grapple Line', a: 'tide', ty: 'S', r: 'c', c: 0, tg: { k: 'dir', open: 1 }, v: [0], vu: [1],
  d: v => `Fly in a straight line until something stops you.${v[0] ? ' Draw 1.' : ''}`, f: K => { dash(K); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
plug: { n: 'Plug the Hole', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(1, 'hole'), v: [], x: 1,
  d: () => `Seal a burrow within 1 with a rock. {Spent}.`, f: K => {
    const { C, t } = K, i = UT.ix(t.x, t.y); C.spawns = C.spawns.filter(s => s.x !== t.x || s.y !== t.y); C.st.blocked++;
    C.T[i] = UT.ROCK; C.H[i] = 2; C.K[i] = i % 3; C.F[i] = 0; UT.ev(C, 'blocked', { x: t.x, y: t.y, s: 'Sealed' });
  } },
repairs: { n: 'Field Repairs', a: 'tide', ty: 'S', r: 'c', c: 1, tg: near(3, 'hurt'), v: [2], vu: [3],
  d: v => `Repair ${v[0]} on a diver within 3 and {bubble} it.`, f: K => { const q = unitAt(K); q.hp = Math.min(q.max, q.hp + K.v[0]); UT.ev(K.C, 'heal', { x: q.x, y: q.y, id: q.id, n: K.v[0] }); UT.shieldUnit(K.C, q); } },
crossfire: { n: 'Crossfire', a: 'tide', ty: 'A', r: 'c', c: 1, tg: near(ANY, 'foe'), dmg: [0], v: [1], vu: [2],
  d: v => `Pick a monster. Every diver in the same row or column deals it ${v[0]}.`,
  f: K => { const { C } = K, q = unitAt(K); for (const w of UT.wardens(C)) if (!q.dead && (w.x === q.x || w.y === q.y)) { UT.ev(C, 'proj', { x: w.x, y: w.y, tx: q.x, ty: q.y, s: 'ball' }); H.atk(K, q.x, q.y, K.v[0]); } } },
bait: { n: 'Bait', a: 'tide', ty: 'S', r: 'u', c: 1, cu: 0, tg: near(4, 'turns'), v: [],
  d: () => `Turn a monster within 4 around. Its attack points the other way.`, f: K => { const q = unitAt(K); q.intent = Object.assign({}, q.intent, { dx: -q.intent.dx, dy: -q.intent.dy }); UT.ev(K.C, 'turned', { id: q.id }); } },
provoke: { n: 'Provoke', a: 'tide', ty: 'S', r: 'u', c: 1, tg: near(4, 'acts'), v: [], tgu: near(ANY, 'acts'), x: 1, xu: false,
  d: (v, up) => `A monster ${up ? 'anywhere' : 'within 4'} attacks right now instead of later.${up ? '' : ' {Spent}.'}`, f: K => { const q = unitAt(K); UT.ev(K.C, 'act', { id: q.id }); UT.attack(K.C, q); q.intent = null; } },
pincer: { n: 'Weak Point', a: 'tide', ty: 'S', r: 'u', c: 0, tg: near(3, 'foe'), v: [3], vu: [2], tgu: near(ANY, 'foe'), x: 1, xu: false,
  d: (v, up) => `{Crack} ${v[0]} to a monster ${up ? 'anywhere.' : 'within 3. {Spent}.'}`, f: K => { UT.crack(K.C, unitAt(K), K.v[0]); } },
echo: { n: 'Echo Shell', a: 'tide', ty: 'S', r: 'u', c: 0, tg: SELF, v: [0], vu: [1], x: 1,
  d: v => `The next Attack or Skill you play this turn returns to your hand.${v[0] ? ' Draw 1.' : ''} {Spent}.`, f: K => { K.C.fl.echo = 1; UT.ev(K.C, 'text', { x: K.u.x, y: K.u.y, s: 'Echo', c: 'good' }); if (K.v[0]) UT.drawCards(K.C, K.v[0]); } },
barbs: { n: 'Barbed Nets', a: 'tide', ty: 'P', r: 'u', c: 1, tg: SELF, v: [2], vu: [4],
  d: v => `When a monster pops one of your {Bubbles}, it takes ${v[0]}.`, f: K => { pw(K, 'barbs', K.v[0]); } },
legs: { n: 'Sea Legs', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [2],
  d: v => `Divers can walk ${v[0]} further.`, f: K => { pw(K, 'legs', K.v[0]); } },
rally: { n: 'All Hands', a: 'tide', ty: 'S', r: 'r', c: 1, tg: SELF, dry: 1, v: [1], vu: [3],
  d: v => `Every diver not stuck in water may move again. Draw ${v[0]}.`, f: K => { for (const w of UT.wardens(K.C)) if (!UT.sunk(K.C, w)) w.moved = 0; UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); UT.drawCards(K.C, K.v[0]); } },
rekindle: { n: 'Rekindle', a: 'tide', ty: 'S', r: 'r', c: 2, cu: 1, tg: SELF, v: [1], x: 1,
  d: v => `The {Beacon} recovers ${v[0]}. {Spent}.`, f: K => { UT.gainBeacon(K.C, K.v[0]); } },
night: { n: 'Night Watch', a: 'tide', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `At the start of each turn, {bubble} ${v[0]} house that is about to be hit.`, f: K => { pw(K, 'night', K.v[0]); } },
steam: { n: 'Full Steam', a: 'ember', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: () => `Gain 1 more energy every turn.`, f: K => { pw(K, 'steam', 1); } },

// ===== the first team cards (the rest are below) =====
channel: { n: 'Dig a Channel', by: 'sluicegate', a: 'tide', ty: 'S', r: 'b', c: 1, cu: 0, tg: near(3, 'dig'), v: [],
  d: () => `Turn an empty tile within 3 into deep water.`,
  f: K => { dig(K.C, [[K.t.x, K.t.y]]); } },
roll: { n: 'Roll Out the Barrel', by: 'powder', a: 'ember', ty: 'A', r: 'b', c: 1, cu: 0, tg: { k: 'dir', open: 1 }, keg: [0], v: [2],
  d: v => `Roll a barrel until it hits something. It bursts for ${burst(v, '')}.`,
  f: K => { const { C, t } = K, b = UT.addUnit(C, 'barrel', t.x, t.y); if (UT.enter(C, b)) UT.push(C, b, t.dx, t.dy, 7); } },
twist: { n: 'Twist', by: 'masquerade', a: 'tide', ty: 'S', r: 'b', c: 1, cu: 0, tg: near(3, 'turns'), v: [],
  d: () => `Turn a monster within 3 a quarter turn clockwise. Its attack turns with it.`,
  f: K => { const q = unitAt(K); q.intent = Object.assign({}, q.intent, { dx: -q.intent.dy, dy: q.intent.dx }); UT.ev(K.C, 'turned', { id: q.id }); } },
staccato: { n: 'Staccato', by: 'band', a: 'storm', ty: 'A', r: 'b', c: 0, tg: MELEE, dmg: [0], v: [1], vu: [2],
  d: v => `Deal ${v[0]}. Draw 1.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); UT.drawCards(K.C, 1); } },
bash: { n: 'Bubble Bash', by: 'ironworks', a: 'tide', ty: 'A', r: 'b', c: 1, tg: STRIKE, dmg: [0, 1], v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]}, or ${v[1]} if the diver using this has a {Bubble}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.u.shield ? K.v[1] : K.v[0]); } },

// ===== team cards: `by` names the only crew that can start with them or find them. Each deck starts with two. =====
// --- the Breakwater: cargo, stacking, collisions
cargo: { n: 'Shift Cargo', by: 'breakwater', a: 'force', ty: 'A', r: 'b', c: 1, tg: MELEE, v: [3], vu: [5],
  d: v => `{Push} ${v[0]}.`, f: K => { H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0]); } },
gaff: { n: 'Gaff Hook', by: 'breakwater', a: 'force', ty: 'A', r: 'b', c: 1, tg: { k: 'melee', need: 'other' }, dmg: [0], moves: 1, v: [1], vu: [2],
  d: v => `Swap places with something next to you. Monsters take ${v[0]}.`, f: K => { swapWith(K); const q = K.q; if (q.side === 'e' && !q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
pileup: { n: 'Pile Up', by: 'breakwater', a: 'force', ty: 'A', r: 'c', c: 1, tg: STRIKE, dmg: [0], v: [1], vu: [2],
  d: v => `Deal ${v[0]}, +1 for each house, rock or unit beside the target, counting you.`,
  f: K => { let n = K.v[0]; ring(K, (x, y) => { if (on(x, y) && UT.blocked(K.C, x, y)) n++; }); H.atk(K, K.t.x, K.t.y, n); } },
crates: { n: 'Buoy Crate', by: 'breakwater', a: 'tide', ty: 'S', r: 'c', c: 1, tg: near(4, 'water'), v: [],
  d: (v, up) => `Set down a {buoy} in water within 4${up ? ' and another near it' : ''}. Draw 1.`,
  f: K => {
    const { C, t } = K;
    spawnObj(K, 'buoy');
    // the second goes in the nearest open water, beside as many monsters as it can
    if (K.up) UT.moor(C, (x, y, foes) => foes - 9 * (Math.abs(x - t.x) + Math.abs(y - t.y)));
    UT.drawCards(C, 1);
  } },
longshore: { n: 'Longshoremen', by: 'breakwater', a: 'force', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `The first {collision} on each of your turns draws 1.`, f: K => { pw(K, 'longshore', 1); } },
claim: { n: 'Insurance Claim', by: 'breakwater', a: 'force', ty: 'A', r: 'u', c: 1, cu: 0, tg: near(2, 'foe'), v: [1], tally: C => C.fl.bumps || 0,
  d: v => `Deal ${v[0]} to a monster within 2 for each {collision} this turn.${v.now === undefined ? '' : ` (${v.now})`}`,
  need: C => C.fl.bumps > 0, no: 'No collisions yet this turn', f: K => { H.atk(K, K.t.x, K.t.y, K.v[0] * K.C.fl.bumps); } },
brace: { n: 'Brace for Impact', by: 'breakwater', a: 'tide', ty: 'S', r: 'u', c: 1, tg: SELF, v: [],
  d: (v, up) => `Houses take no damage from {collisions} this turn.${up ? ' Draw 1 for each house hit.' : ''}`,
  f: K => { K.C.fl.brace = Math.max(K.C.fl.brace || 0, K.card.up ? 2 : 1); UT.ev(K.C, 'text', { x: K.u.x, y: K.u.y, s: 'Brace!', c: 'good' }); } },
trap: { n: 'Buoby Trap', by: 'breakwater', a: 'force', ty: 'A', r: 'u', c: 1, tg: SELF, dmg: [0], v: [3],
  d: (v, up) => `Destroy every {buoy}. Each bursts for ${up ? `${v[0]} on every monster beside it` : burst(v, '')}.`,
  need: C => C.units.some(q => q.type === 'buoy'), no: 'There are no buoys',
  f: K => {
    const { C } = K, l = C.units.filter(q => q.type === 'buoy').map(q => [q.x, q.y, q]);
    for (const [,, q] of l) UT.die(C, q, 'boom');
    for (const [x, y] of l) {
      UT.ev(C, 'boom', { x, y, n: 3 });
      for (const [dx, dy] of UT.DIRS) {
        const a = x + dx, b = y + dy, q = at(C, a, b);
        if (!UT.on(a, b) || (K.up && !(q && q.side === 'e'))) continue;
        if (q || C.T[UT.ix(a, b)] !== 3) H.atk(K, a, b, K.v[0], 'boom'); else UT.hitTile(C, a, b, K.v[0], 'boom', null);
      }
    }
  } },
fort: { n: 'Buoy Fortification', by: 'breakwater', a: 'tide', ty: 'P', r: 'u', c: 1, tg: SELF, v: [2], vu: [3],
  d: v => `Monsters take +${v[0]} from {collisions} with {buoys}. Buoys take none.`, f: K => { pw(K, 'fort', K.v[0]); } },
deeptoll: { n: 'Toll of the Deep', by: 'breakwater', a: 'tide', ty: 'A', r: 'u', c: 2, cu: 1, tg: near(4, 'foe'), v: [1, 2], tally: C => 1 + 2 * C.st.swept,
  d: v => `Deal ${v[0]} to a monster within 4, +${v[1]} for each one {swept} away this battle.${v.now === undefined ? '' : ` (${v.now})`}`,
  f: K => { H.atk(K, K.t.x, K.t.y, K.v[0] + K.v[1] * K.C.st.swept); } },
domino: { n: 'Domino Effect', by: 'breakwater', a: 'force', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `When a monster is {pushed} into another, {push} that one ${v[0]} too.`, f: K => { pw(K, 'domino', K.v[0]); } },
allhands: { n: 'Jettison', by: 'breakwater', a: 'force', ty: 'S', r: 'u', c: 0, tg: SELF, v: [],
  d: (v, up) => `Discard your hand. For each card, your next {push} goes 2 further and its {collision} deals +1.${up ? ' Draw 1.' : ''}`,
  f: K => {
    const { C } = K, n = C.hand.length;
    C.discard.push(...C.hand.splice(0));
    C.st.hands = (C.st.hands || 0) + n;
    if (n) UT.ev(C, 'text', { x: K.u.x, y: K.u.y, s: `Next push +${2 * C.st.hands}`, c: 'good' });
    if (K.up) UT.drawCards(C, 1);
  } },
crane: { n: 'Harbour Crane', by: 'breakwater', a: 'force', ty: 'A', r: 'r', c: 2, cu: 1, tg: near(ANY, 'land'), dmg: [0], v: [2], x: 1,
  d: v => `Pick a tile. Drop the nearest monster there for ${v[0]}. {Spent}.`,
  f: K => { const { C, t } = K, q = foes(C).filter(m => !m.heavy).sort((a, b) => UT.dist(a, t) - UT.dist(b, t))[0]; if (!q) return;
    q.x = t.x; q.y = t.y; UT.ev(C, 'hop', { id: q.id, big: 1 }); UT.doomed(C, q, () => { H.atk(K, t.x, t.y, K.v[0]); UT.enter(C, q); }); } },
// --- the Stormwatch: herd them together, then shock
tether: { n: 'Copper Tether', by: 'stormwatch', a: 'storm', ty: 'A', r: 'b', c: 1, tg: ARC, shk: [1], v: [1, 1], vu: [1, 2],
  d: v => `{Pull} the first thing in a line ${v[0]}, then {Shock} it ${v[1]}.`,
  f: K => { const q = unitAt(K); ev(K, 'line'); if (!q) { H.shock(K, K.t.x, K.t.y, K.v[1]); return; } if (UT.dist(q, K.u) > 1) H.push(K, q, -K.t.dx, -K.t.dy, K.v[0]); if (!q.dead) H.shock(K, q.x, q.y, K.v[1]); } },
telegraph: { n: 'Telegraph', by: 'stormwatch', a: 'storm', ty: 'S', r: 'b', c: 0, tg: SELF, v: [2], vu: [3],
  d: v => `Draw ${v[0]}. Only works if two monsters are touching.`,
  need: C => { const l = foes(C); return l.some(a => l.some(b => UT.dist(a, b) === 1)); }, no: 'No two monsters are touching',
  f: K => { UT.drawCards(K.C, K.v[0]); } },
busbar: { n: 'Bus Bar', by: 'stormwatch', a: 'storm', ty: 'A', r: 'c', c: 1, tg: ARC, shk: [0], v: [1], vu: [2],
  d: v => `{Shock} ${v[0]} to the first thing in a line. If it reaches 2 or more monsters, gain 1 energy.`, f: K => { if (H.shock(K, K.t.x, K.t.y, K.v[0]) >= 2) K.C.energy++; } },
prime: { n: 'Prime the Coil', by: 'stormwatch', a: 'storm', ty: 'S', r: 'c', c: 0, tg: SELF, v: [1], vu: [2],
  d: v => `Your next {Shock} this turn deals +${v[0]}.`, f: K => { K.C.fl.prime = (K.C.fl.prime || 0) + K.v[0]; UT.ev(K.C, 'text', { x: K.u.x, y: K.u.y, s: 'Primed', c: 'good' }); } },
grid: { n: 'Power Grid', by: 'stormwatch', a: 'storm', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `Whenever a {Shock} reaches 2 or more monsters, draw 1.`, f: K => { pw(K, 'grid', 1); } },
ballight: { n: 'Ball Lightning', by: 'stormwatch', a: 'storm', ty: 'A', r: 'r', c: 2, tg: near(5, 'wirefoe'), shk: [0], v: [2], vu: [3],
  d: v => `{Shock} ${v[0]} to a monster or building within 5.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
// --- the Furnace: keep everything burning
poker: { n: 'Hot Poker', by: 'furnace', a: 'ember', ty: 'A', r: 'b', c: 1, tg: STRIKE, dmg: [0], v: [2], vu: [3],
  d: v => `Deal ${v[0]} and {ignite}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); UT.ignite(K.C, K.t.x, K.t.y); } },
draft: { n: 'Hot Draught', by: 'furnace', a: 'ember', ty: 'A', r: 'b', c: 1, cu: 0, tg: LINEU, v: [1],
  d: v => `{Push} the first thing in a line ${v[0]}. If it's {burning}, draw 1.`, f: K => { const q = unitAt(K), b = q.burn; ev(K, 'gust'); H.push(K, q, K.t.dx, K.t.dy, K.v[0]); if (b) UT.drawCards(K.C, 1); } },
spit: { n: 'Spitting Embers', by: 'furnace', a: 'ember', ty: 'A', r: 'c', c: 0, tg: lob(), dmg: [0], v: [0], vu: [1],
  d: v => `{Lob}. ${v[0] ? `Deal ${v[0]} and {ignite}` : '{Ignite}'} a tile.`, f: K => { lobEv(K, 'flare'); if (K.v[0]) H.atk(K, K.t.x, K.t.y, K.v[0]); UT.ignite(K.C, K.t.x, K.t.y); } },
shovel: { n: 'Shovel Coal', by: 'furnace', a: 'ember', ty: 'S', r: 'c', c: 1, cu: 0, tg: SELF, v: [1, 3],
  d: v => `Draw ${v[0]}, and 1 more for each {burning} monster, up to ${v[1]}.`, f: K => { UT.drawCards(K.C, Math.min(K.v[1], K.v[0] + foes(K.C).filter(q => q.burn).length)); } },
smoke: { n: 'Smoke in Their Eyes', by: 'furnace', a: 'ember', ty: 'P', r: 'u', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `{Burning} monsters deal ${v[0]} less damage.`, f: K => { pw(K, 'smoke', K.v[0]); } },
meltdown: { n: 'Meltdown', by: 'furnace', a: 'ember', ty: 'A', r: 'r', c: 2, tg: lob('strike'), dmg: [0], v: [2], vu: [4],
  d: v => `{Lob}. Deal ${v[0]}, +1 for every {burning} monster.`, f: K => { lobEv(K, 'bomb'); UT.ev(K.C, 'boom', { x: K.t.x, y: K.t.y, n: 3 }); H.atk(K, K.t.x, K.t.y, K.v[0] + foes(K.C).filter(q => q.burn).length); } },
// --- the Sluicegate: bring the sea to them
flush: { n: 'Flush', by: 'sluicegate', a: 'tide', ty: 'A', r: 'b', c: 1, tg: MELEE, v: [2], vu: [3],
  d: v => `{Push} ${v[0]}. If it's {swept} away, gain 1 energy.`, f: K => { const n = K.C.st.swept; H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0]); if (K.C.st.swept > n) K.C.energy++; } },
trench: { n: 'Trench', by: 'sluicegate', a: 'tide', ty: 'S', r: 'c', c: 1, tg: near(3, 'dig'), v: [2], vu: [3],
  d: v => `Turn an empty tile within 3 into deep water, and the next ${v[0] - 1 === 1 ? 'one' : v[0] - 1} behind it if empty.`, f: K => { dig(K.C, row(K, K.v[0]).filter(([x, y]) => canDig(K.C, x, y))); } },
scour: { n: 'Scour', by: 'sluicegate', a: 'tide', ty: 'A', r: 'c', c: 1, tg: LINEU, dmg: [0], v: [1, 1], vu: [2, 1],
  d: v => `Hit the first thing in a line for ${v[0]} and {push} it ${v[1]}, or ${v[1] + 2} if it's beside water.`,
  f: K => { const q = unitAt(K), w = byWater(K.C, q); ev(K, 'gust'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1] + (w ? 2 : 0)); }); } },
flotsam: { n: 'Flotsam', by: 'sluicegate', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `Whenever a monster is {swept} away, your diver with the least health gains a {Bubble}.`, f: K => { pw(K, 'flotsam', 1); } },
breach: { n: 'Breach the Dyke', by: 'sluicegate', a: 'tide', ty: 'S', r: 'r', c: 2, cu: 1, tg: DIR, v: [4], x: 1,
  d: v => `The next ${v[0]} tiles in a line become deep water, up to the first house or rock. Monsters there are {swept} away. {Spent}.`,
  f: K => { const l = []; for (let i = 1; i <= K.v[0]; i++) { const x = K.u.x + K.t.dx * i, y = K.u.y + K.t.dy * i; if (!on(x, y) || UT.solid(K.C, x, y)) break; l.push([x, y]); } dig(K.C, l); } },
// --- the Powder Room: barrels and bangs
dynamite: { n: 'Stick of Dynamite', by: 'powder', a: 'ember', ty: 'A', r: 'b', c: 1, tg: lob(), dmg: [0], v: [1], vu: [2],
  d: v => `{Lob}. Deal ${v[0]} to a tile and everything beside it. Spares houses.`, f: K => { lobEv(K, 'bomb'); UT.ev(K.C, 'boom', { x: K.t.x, y: K.t.y, n: 2 }); H.atk(K, K.t.x, K.t.y, K.v[0]); ring(K, (x, y) => H.atk(K, x, y, K.v[0])); } },
plunger: { n: 'Plunger', by: 'powder', a: 'ember', ty: 'S', r: 'c', c: 0, tg: near(ANY, 'barrel'), v: [1], vu: [2],
  d: v => `Set off a Powder Barrel anywhere. Draw ${v[0]}.`, f: K => { UT.hurt(K.C, unitAt(K), 9, 'burn'); UT.drawCards(K.C, K.v[0]); } },
stack: { n: 'Barrel Stack', by: 'powder', a: 'ember', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(3, 'empty'), v: [2],
  d: () => `Set down a Powder Barrel within 3, and another right behind it if there's room.`, f: K => { for (const [x, y] of row(K, K.v[0])) if (!UT.blocked(K.C, x, y) && !wet(K.C, x, y)) UT.addUnit(K.C, 'barrel', x, y); } },
bigger: { n: 'Double Charge', by: 'powder', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Powder Barrels deal +${v[0]}, except to houses.`, f: K => { pw(K, 'bigger', K.v[0]); } },
bigone: { n: 'The Big One', by: 'powder', a: 'ember', ty: 'A', r: 'r', c: 3, cu: 2, tg: lob(), dmg: [0, 1], v: [4, 2], x: 1,
  d: v => `{Lob}. Deal ${v[0]}, and ${v[1]} to everything within 2 of it. Spares houses. {Spent}.`,
  f: K => { const { C, t } = K; lobEv(K, 'bomb'); UT.ev(C, 'boom', { x: t.x, y: t.y, n: 4 }); H.atk(K, t.x, t.y, K.v[0]); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const g = Math.abs(x - t.x) + Math.abs(y - t.y); if (g && g < 3) H.atk(K, x, y, K.v[1]); } } },
// --- the Masquerade: let them hit each other
feint: { n: 'Pie in the Face', by: 'masquerade', a: 'tide', ty: 'A', r: 'b', c: 1, tg: STRIKE, dmg: [0], v: [1], vu: [2],
  d: v => `Deal ${v[0]}. The target now aims straight away from you.`,
  f: K => { const q = unitAt(K); H.atk(K, K.t.x, K.t.y, K.v[0]); if (q && !q.dead && aims(q)) turnTo(K, q, K.t.dx, K.t.dy); } },
costume: { n: 'Quick Change', by: 'masquerade', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: near(3, 'light'), v: [],
  d: () => `Swap places with a monster within 3 and gain a {Bubble}.`, f: K => { swapWith(K); if (!K.u.dead) UT.shieldUnit(K.C, K.u); } },
overact: { n: 'Overact', by: 'masquerade', a: 'tide', ty: 'S', r: 'c', c: 0, tg: near(4, 'turns'), v: [1], vu: [3],
  d: v => `Turn a monster within 4 a quarter turn clockwise. Its attack deals +${v[0]}.`, f: K => { const q = unitAt(K); turnTo(K, q, -q.intent.dy, q.intent.dx, K.v[0]); } },
applause: { n: 'Applause', by: 'masquerade', a: 'tide', ty: 'P', r: 'u', c: 1, tg: SELF, v: [1], vu: [2],
  d: v => `If monsters have hit each other since your last turn, draw ${v[0]} more.`, f: K => { pw(K, 'applause', K.v[0]); } },
finale: { n: 'Grand Finale', by: 'masquerade', a: 'tide', ty: 'S', r: 'r', c: 2, cu: 1, tg: SELF, v: [], x: 1,
  d: () => `Every monster but a boss turns around. Their attacks point the other way. {Spent}.`, f: K => { for (const q of foes(K.C)) if (aims(q)) turnTo(K, q, -q.intent.dx, -q.intent.dy); } },
// --- the Brass Band: play a lot of cards
crescendo: { n: 'Crescendo', by: 'band', a: 'storm', ty: 'A', r: 'b', c: 1, tg: STRIKE, dmg: [0, 1], v: [1, 4], vu: [2, 6],
  d: v => `Deal ${v[0]}, +1 for each other card you've played this turn, up to ${v[1]}.`, f: K => { H.atk(K, K.t.x, K.t.y, Math.min(K.v[1], K.v[0] + (K.C.fl.cards || 0))); } },
riff: { n: 'Riff', by: 'band', a: 'storm', ty: 'S', r: 'c', c: 0, tg: SELF, v: [2], vu: [3], x: 1,
  d: v => `Draw 1, or ${v[0]} if you've already played 2 cards this turn. {Spent}.`, f: K => { UT.drawCards(K.C, (K.C.fl.cards || 0) >= 2 ? K.v[0] : 1); } },
cymbals: { n: 'Crash Cymbals', by: 'band', a: 'force', ty: 'A', r: 'c', c: 1, tg: SELF, dmg: [0], v: [1, 1], vu: [2, 1],
  d: v => `Deal ${v[0]} to every monster beside you and {push} it away ${v[1]}.`, f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); ring(K, (x, y, dx, dy) => { const q = at(K.C, x, y); if (q && q.side === 'e') UT.doomed(K.C, q, () => { H.atk(K, x, y, K.v[0]); H.push(K, q, dx, dy, K.v[1]); }); }); } },
setlist: { n: 'Set List', by: 'band', a: 'storm', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: () => `The fifth card you play each turn gives 1 energy and draws 1.`, f: K => { pw(K, 'setlist', 1); } },
bravura: { n: 'Fortissimo', by: 'band', a: 'storm', ty: 'S', r: 'r', c: 1, cu: 0, tg: SELF, v: [1], x: 1,
  d: v => `Your Attacks deal +${v[0]} for the rest of this turn. {Spent}.`, f: K => { K.C.fl.loud = (K.C.fl.loud || 0) + K.v[0]; UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); } },
// --- the Ironworks: shields up, then hit back
plate: { n: 'Bolt On Plate', by: 'ironworks', a: 'tide', ty: 'S', r: 'b', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `The diver using this gains a {Bubble}. Draw ${v[0]}.`, f: K => { UT.shieldUnit(K.C, K.u); UT.drawCards(K.C, K.v[0]); } },
plough: { n: 'Snowplough', by: 'ironworks', a: 'force', ty: 'A', r: 'c', c: 1, tg: MELEE, dmg: [1], v: [2, 2], vu: [3, 3],
  d: v => `{Push} ${v[0]}, following right behind. If the diver using this has a {Bubble}, deal ${v[1]} first.`,
  f: K => { const { C, u, t } = K, q = unitAt(K), from = [u.x, u.y];
    UT.doomed(C, q, () => { if (u.shield) H.atk(K, t.x, t.y, K.v[1]); const k = H.push(K, q, t.dx, t.dy, K.v[0]); for (let i = 0; i < k && !UT.blocked(C, u.x + t.dx, u.y + t.dy); i++) { u.x += t.dx; u.y += t.dy; } });
    if (u.x !== from[0] || u.y !== from[1]) { UT.ev(C, 'dash', { id: u.id, from }); UT.enter(C, u); } } },
weld: { n: 'Spot Weld', by: 'ironworks', a: 'tide', ty: 'S', r: 'c', c: 1, tg: SELF, v: [1], vu: [2],
  d: v => `Repair ${v[0]} on every diver. The diver using this gains a {Bubble}.`, f: K => { for (const q of UT.wardens(K.C)) if (q.hp < q.max) { q.hp = Math.min(q.max, q.hp + K.v[0]); UT.ev(K.C, 'heal', { x: q.x, y: q.y, id: q.id, n: K.v[0] }); } UT.shieldUnit(K.C, K.u); } },
fists: { n: 'Riveted Fists', by: 'ironworks', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Attacks played by a diver with a {Bubble} deal +${v[0]}.`, f: K => { pw(K, 'fists', K.v[0]); } },
dreadnought: { n: 'Dreadnought', by: 'ironworks', a: 'tide', ty: 'A', r: 'r', c: 2, tg: SELF, dmg: [0], bubbles: 1, v: [2], vu: [4],
  d: v => `{Bubble} every diver. Then each monster beside a diver takes ${v[0]}.`, f: K => { const { C } = K, ws = UT.wardens(C); for (const w of ws) UT.shieldUnit(C, w); UT.ev(C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of foes(C)) if (!q.dead && ws.some(w => UT.dist(w, q) === 1)) H.atk(K, q.x, q.y, K.v[0]); } },
// --- the Riptide: get in the water, hit from there
surge: { n: 'Surge', by: 'riptide', a: 'tide', ty: 'A', r: 'b', c: 1, tg: LINE, dmg: [0, 1], v: [1, 2], vu: [2, 3],
  d: v => `Hit the first thing in a line for ${v[0]}, or ${v[1]} from water.`, f: K => { ev(K, 'gust'); H.atk(K, K.t.x, K.t.y, K.v[afloat(K) ? 1 : 0]); } },
sinkin: { n: 'Sink In', by: 'riptide', a: 'tide', ty: 'S', r: 'b', c: 0, tg: SELF, v: [0], vu: [1],
  d: v => `The tile the diver using this stands on becomes deep water.${v[0] ? ' Draw 1.' : ''}`, f: K => { dig(K.C, [[K.u.x, K.u.y]]); if (K.v[0]) UT.drawCards(K.C, 1); } },
torpedo: { n: 'Torpedo', by: 'riptide', a: 'force', ty: 'A', r: 'c', c: 1, tg: LINE, dmg: [0], v: [2, 2], vu: [3, 3],
  d: v => `Hit the first thing in a line for ${v[0]}. From water, {push} it ${v[1]} too.`, f: K => { const q = unitAt(K), w = afloat(K); ev(K, 'ball'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); if (w) H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
wake: { n: 'Wake', by: 'riptide', a: 'force', ty: 'A', r: 'c', c: 1, cu: 0, tg: SELF, dmg: [1], v: [1, 1],
  d: v => `{Push} everything beside you away ${v[0]}. From water, monsters take ${v[1]}.`, f: K => { const w = afloat(K); UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); ring(K, (x, y, dx, dy) => { const q = at(K.C, x, y); if (q) UT.doomed(K.C, q, () => { if (w && q.side === 'e') H.atk(K, x, y, K.v[1]); H.push(K, q, dx, dy, K.v[0]); }); }); } },
dive: { n: 'Crash Dive', by: 'riptide', a: 'tide', ty: 'S', r: 'c', c: 0, tg: near(5, 'water'), v: [0], vu: [1],
  d: v => `Dive to any open water within 5.${v[0] ? ' Draw 1.' : ''}`, f: K => { const { C, u, t } = K; u.x = t.x; u.y = t.y; UT.ev(C, 'hop', { id: u.id }); UT.enter(C, u); if (K.v[0]) UT.drawCards(C, 1); } },
dragunder: { n: 'Drag Under', by: 'riptide', a: 'force', ty: 'A', r: 'u', c: 1, cu: 0, tg: { k: 'melee', need: 'other' }, dmg: [0], moves: 1, v: [2],
  d: v => `Swap places with something next to you. Monsters take ${v[0]}. From water, drag it into the sea.`, f: K => { swapWith(K); const q = K.q; if (q.side === 'e' && !q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
geyser: { n: 'Geyser', by: 'riptide', a: 'tide', ty: 'A', r: 'u', c: 1, tg: near(4, 'strike'), dmg: [0], counts: 1, v: [0], vu: [1],
  d: v => `Strike anything within 4 for ${v[0] ? v[0] + ', +' : ''}1 for each of your divers in water.`, f: K => { UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[0] + UT.wardens(K.C).filter(w => wet(K.C, w.x, w.y)).length); } },
pressure: { n: 'Deep Pressure', by: 'riptide', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Attacks played from water deal +${v[0]}.`, f: K => { pw(K, 'pressure', K.v[0]); } },
tsunami: { n: 'Tsunami', by: 'riptide', a: 'tide', ty: 'A', r: 'r', c: 2, tg: SELF, dmg: [0], v: [2], vu: [3],
  d: v => `Every monster in or beside water takes ${v[0]}.`, f: K => { const { C } = K; UT.ev(C, 'whirl', { x: K.u.x, y: K.u.y }); for (const q of foes(C)) if (!q.dead && (wet(C, q.x, q.y) || byWater(C, q))) H.atk(K, q.x, q.y, K.v[0]); } },
springtide: { n: 'Spring Tide', by: 'riptide', a: 'tide', ty: 'S', r: 'r', c: 1, cu: 0, tg: SELF, v: [], x: 1,
  d: () => `Every diver's tile, and every empty tile beside a diver, becomes deep water. {Spent}.`, f: K => { const { C } = K, l = []; for (const w of UT.wardens(C)) { l.push([w.x, w.y]); for (const [a, b] of DIRS) if (canDig(C, w.x + a, w.y + b)) l.push([w.x + a, w.y + b]); } dig(C, l); } },

// ===== two per crew that start dear and get cheaper: Returning by being drawn, Practised by being played =====
fullcargo: { n: 'Full Cargo', by: 'breakwater', returns: 1, a: 'force', ty: 'A', r: 'u', c: 4, tg: STRIKE, dmg: [0], v: [5, 4], vu: [7, 5],
  d: v => `Deal ${v[0]}. {Push} ${v[1]}. {Returning}.`,
  f: K => { const q = unitAt(K); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
heaveho: { n: 'Heave Ho', by: 'breakwater', practised: 1, a: 'force', ty: 'A', r: 'u', c: 3, tg: LINEU, dmg: [0], v: [2, 4], vu: [3, 6],
  d: v => `Hit the first thing in a line for ${v[0]} and {push} it ${v[1]}. {Practised}.`,
  f: K => { const q = unitAt(K); ev(K, 'ball'); UT.doomed(K.C, q, () => { H.atk(K, K.t.x, K.t.y, K.v[0]); H.push(K, q, K.t.dx, K.t.dy, K.v[1]); }); } },
stormfront: { n: 'Storm Front', by: 'stormwatch', returns: 1, a: 'storm', ty: 'A', r: 'u', c: 4, tg: near(4, 'wirefoe'), shk: [0], v: [3], vu: [4],
  d: v => `{Shock} ${v[0]} to a monster or building within 4. {Returning}.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
rolling: { n: 'Rolling Thunder', by: 'stormwatch', practised: 1, a: 'storm', ty: 'A', r: 'u', c: 3, tg: ARC, shk: [0], v: [2], vu: [3],
  d: v => `{Shock} ${v[0]} to the first thing in a line. {Practised}.`, f: K => { H.shock(K, K.t.x, K.t.y, K.v[0]); } },
backdraught: { n: 'Backdraught', by: 'furnace', returns: 1, a: 'ember', ty: 'A', r: 'u', c: 4, tg: SELF, dmg: [0], v: [1], vu: [2],
  d: v => `Deal ${v[0]} to every monster and set it {burning}. {Returning}.`,
  f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of foes(K.C)) if (!q.dead) { H.atk(K, q.x, q.y, K.v[0]); UT.burnUnit(K.C, q); } } },
cindershot: { n: 'Cinder Shot', by: 'furnace', practised: 1, a: 'ember', ty: 'A', r: 'u', c: 3, tg: LINE, dmg: [0], v: [2], vu: [4],
  d: v => `Hit the first thing in a line for ${v[0]} and {ignite}. {Practised}.`, f: K => { ev(K, 'ball'); H.atk(K, K.t.x, K.t.y, K.v[0]); UT.ignite(K.C, K.t.x, K.t.y); } },
kingtide: { n: 'King Tide', by: 'sluicegate', returns: 1, a: 'tide', ty: 'A', r: 'u', c: 4, tg: SELF, dmg: [0], v: [1], vu: [3],
  d: v => `Deal ${v[0]} to every monster beside water, then {push} it in. {Returning}.`,
  f: K => { const { C } = K; UT.ev(C, 'whirl', { x: K.u.x, y: K.u.y }); for (const q of foes(C)) { if (q.dead || wet(C, q.x, q.y)) continue; const g = DIRS.find(([a, b]) => on(q.x + a, q.y + b) && wet(C, q.x + a, q.y + b)); if (!g) continue; UT.doomed(C, q, () => { H.atk(K, q.x, q.y, K.v[0]); H.push(K, q, g[0], g[1], 1); }); } } },
plughole: { n: 'Plughole', by: 'sluicegate', practised: 1, a: 'tide', ty: 'S', r: 'u', c: 3, tg: near(3, 'dig'), v: [],
  d: (v, up) => `Turn an empty tile within 3 into deep water. It {pulls} in ${up ? 'every monster' : 'a monster'} beside it. {Practised}.`,
  f: K => { const { C, t } = K, l = DIRS.map(([a, b]) => [on(t.x + a, t.y + b) && at(C, t.x + a, t.y + b), -a, -b]).filter(([q]) => q && q.side === 'e' && !q.heavy).sort((a, b) => !!UT.amph(a[0]) - !!UT.amph(b[0]) || b[0].hp - a[0].hp);
    dig(C, [[t.x, t.y]]); for (const [q, dx, dy] of K.up ? l : l.slice(0, 1)) H.push(K, q, dx, dy, 1); } },
deepstrike: { n: 'Deep Strike', by: 'riptide', returns: 1, a: 'tide', ty: 'A', r: 'u', c: 4, tg: near(4, 'strike'), dmg: [0, 1], v: [4, 6], vu: [5, 8],
  d: v => `Strike anything within 4 for ${v[0]}, or ${v[1]} from water. {Returning}.`, f: K => { UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[afloat(K) ? 1 : 0]); } },
wolfpack: { n: 'Wolf Pack', by: 'riptide', practised: 1, a: 'tide', ty: 'A', r: 'u', c: 3, tg: SELF, dmg: [0], v: [2], vu: [3],
  d: v => `Monsters beside any of your divers in water take ${v[0]}. {Practised}.`,
  f: K => { const { C } = K, ws = UT.wardens(C).filter(w => wet(C, w.x, w.y)); UT.ev(C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of foes(C)) if (!q.dead && ws.some(w => UT.dist(w, q) === 1)) H.atk(K, q.x, q.y, K.v[0]); } },
barrage: { n: 'Rolling Barrage', by: 'powder', returns: 1, a: 'ember', ty: 'A', r: 'u', c: 4, tg: lob(), dmg: [0], v: [3], vu: [4],
  d: v => `{Lob}. Deal ${v[0]} to a tile and everything beside it. Spares houses. {Returning}.`,
  f: K => { lobEv(K, 'bomb'); UT.ev(K.C, 'boom', { x: K.t.x, y: K.t.y, n: 3 }); H.atk(K, K.t.x, K.t.y, K.v[0]); ring(K, (x, y) => H.atk(K, x, y, K.v[0])); } },
blastdrill: { n: 'Blasting Drill', by: 'powder', practised: 1, a: 'ember', ty: 'A', r: 'u', c: 3, tg: lob(), dmg: [0], v: [3, 2], vu: [5, 3],
  d: v => `{Lob}. Deal ${v[0]}, then {push} everything beside it away ${v[1]}. {Practised}.`,
  f: K => { lobEv(K, 'bomb'); UT.doomed(K.C, beside(K), () => { H.atk(K, K.t.x, K.t.y, K.v[0]); ring(K, (x, y, dx, dy) => H.push(K, at(K.C, x, y), dx, dy, K.v[1])); }); } },
curtain: { n: 'Curtain Call', by: 'masquerade', returns: 1, a: 'tide', ty: 'S', r: 'u', c: 4, tg: SELF, v: [4, 1], vu: [6, 2],
  d: v => `Turn every monster within ${v[0]} a quarter turn clockwise. Their attacks deal +${v[1]}. {Returning}.`,
  f: K => { for (const q of foes(K.C)) if (aims(q) && UT.dist(q, K.u) <= K.v[0]) turnTo(K, q, -q.intent.dy, q.intent.dx, K.v[1]); } },
stagefight: { n: 'Stage Fight', by: 'masquerade', practised: 1, a: 'tide', ty: 'A', r: 'u', c: 3, tg: near(4, 'foe'), dmg: [0, 1], v: [2, 4], vu: [3, 6],
  d: v => `Deal ${v[0]} to a monster within 4, or ${v[1]} if another is beside it. {Practised}.`,
  f: K => { const q = unitAt(K); UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[foes(K.C).some(m => m !== q && UT.dist(m, q) === 1) ? 1 : 0]); } },
showstopper: { n: 'Showstopper', by: 'band', returns: 1, a: 'storm', ty: 'A', r: 'u', c: 4, tg: near(3, 'strike'), dmg: [0], v: [3], vu: [5],
  d: v => `Strike anything within 3 for ${v[0]}, +1 for each other card you've played this turn. {Returning}.`, f: K => { UT.ev(K.C, 'strike', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.v[0] + (K.C.fl.cards || 0)); } },
refrain: { n: 'Refrain', by: 'band', practised: 1, a: 'storm', ty: 'A', r: 'u', c: 3, tg: STRIKE, dmg: [0], v: [3], vu: [5],
  d: v => `Deal ${v[0]}. Draw 1. {Practised}.`, f: K => { H.atk(K, K.t.x, K.t.y, K.v[0]); UT.drawCards(K.C, 1); } },
drophammer: { n: 'Drop Hammer', by: 'ironworks', returns: 1, a: 'force', ty: 'A', r: 'u', c: 4, tg: STRIKE, dmg: [0], v: [5], vu: [7],
  d: v => `Deal ${v[0]}. If the diver using this has a {Bubble}, {stun} the target. {Returning}.`, f: K => { const q = unitAt(K); H.atk(K, K.t.x, K.t.y, K.v[0]); if (K.u.shield && q && !q.dead) UT.stun(K.C, q); } },
rivetstorm: { n: 'Rivet Storm', by: 'ironworks', practised: 1, a: 'tide', ty: 'A', r: 'u', c: 3, tg: SELF, dmg: [0], bubbles: 1, v: [2], vu: [3],
  d: v => `Gain a {Bubble}. Deal ${v[0]} to every monster beside you. {Practised}.`,
  f: K => { UT.shieldUnit(K.C, K.u); UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); ring(K, (x, y) => { const q = at(K.C, x, y); if (q && q.side === 'e') H.atk(K, x, y, K.v[0]); }); } },

// ===== two lines of play per crew, two cards for each. Every one is weak alone and strong in a deck built for it. =====
// --- the Furnace: a bonfire of burning monsters · hot ground to shove them through
fan: { n: 'Fan the Flames', by: 'furnace', a: 'ember', ty: 'S', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `Every {burning} monster takes its {Burn} damage right now.`, need: C => foes(C).some(q => q.burn), no: 'Nothing is burning',
  f: K => { const { C } = K; UT.ev(C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of foes(C)) if (q.burn && !q.dead) UT.hurt(C, q, UT.burnHit(C, q), 'burn'); } },
roast: { n: 'Slow Roast', by: 'furnace', a: 'ember', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `{Burn} deals +${v[0]} for each turn a monster has been {burning}.`, f: K => { pw(K, 'roast', K.v[0]); } },
coals: { n: 'Hot Coals', by: 'furnace', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Monsters take ${v[0]} for every burning tile they move onto.`, f: K => { pw(K, 'coals', K.v[0]); } },
flashover: { n: 'Flashover', by: 'furnace', a: 'ember', ty: 'A', r: 'u', c: 1, tg: SELF, v: [1], vu: [2],
  d: v => `Each burning tile deals ${v[0]} to monsters on or beside it.`, need: C => C.F.some(n => n), no: 'No tile is burning',
  f: K => { const { C } = K; for (const q of foes(C)) { const n = [[0, 0], ...DIRS].filter(([a, b]) => on(q.x + a, q.y + b) && C.F[ix(q.x + a, q.y + b)]).length; if (!n || q.dead) continue; UT.ev(C, 'boom', { x: q.x, y: q.y, n: 1 }); H.atk(K, q.x, q.y, K.v[0] * n); } } },
// --- the Sluicegate: one drowning leads to the next · dig until the map is the weapon
ripcurrent: { n: 'Rip Current', by: 'sluicegate', a: 'tide', ty: 'A', r: 'c', c: 1, tg: MELEE, v: [2], vu: [3],
  d: v => `{Push} ${v[0]}. If it's {swept} away, this returns to your hand.`, f: K => { const n = K.C.st.swept; H.push(K, unitAt(K), K.t.dx, K.t.dy, K.v[0]); K.back = K.C.st.swept > n; } },
chum: { n: 'Chum the Water', by: 'sluicegate', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `When a monster is {swept} away, monsters in or beside water take ${v[0]}.`, f: K => { pw(K, 'chum', K.v[0]); } },
spillway: { n: 'Spillway', by: 'sluicegate', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `When you dig a tile, monsters beside it take ${v[0]}.`, f: K => { pw(K, 'spillway', K.v[0]); } },
highwater: { n: 'High Water', by: 'sluicegate', a: 'tide', ty: 'A', r: 'u', c: 2, cu: 1, tg: near(4, 'foe'), v: [1], tally: (C, v) => v[0] * Math.floor((C.st.dug || 0) / 2),
  d: v => `Deal ${v[0]} to a monster within 4 for every 2 tiles you've dug this battle.${sofar(v)}`, need: C => C.st.dug > 1, no: 'Dig 2 tiles first',
  f: K => { UT.ev(K.C, 'whirl', { x: K.t.x, y: K.t.y }); H.atk(K, K.t.x, K.t.y, K.d.tally(K.C, K.v)); } },
// --- the Riptide: paid for diving and surfacing · all three in the water at once
inout: { n: 'In and Out', by: 'riptide', a: 'tide', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `Each turn, the first diver to enter water draws ${v[0]}. The first to leave gives ${v[0]} energy.`, f: K => { pw(K, 'inout', K.v[0]); } },
breaching: { n: 'Breaching Leap', by: 'riptide', a: 'tide', ty: 'A', r: 'c', c: 1, tg: near(3, 'empty'), dmg: [0], moves: 1, v: [2], vu: [3],
  d: v => `Only from water. Leap to dry land within 3 and deal ${v[0]} to monsters beside you.`, need: (C, u) => !!u && wet(C, u.x, u.y), no: 'Only from water',
  f: K => { const { C, u, t } = K; u.x = t.x; u.y = t.y; UT.ev(C, 'hop', { id: u.id, big: 1 }); UT.enter(C, u); ring(K, (x, y) => { const q = at(C, x, y); if (q && q.side === 'e') H.atk(K, x, y, K.v[0]); }); } },
fathom: { n: 'Full Fathom', by: 'riptide', a: 'tide', ty: 'S', r: 'u', c: 1, cu: 0, tg: SELF, v: [2, 2],
  d: v => `If all your divers are in water, gain ${v[0]} energy and draw ${v[1]}.`, need: C => UT.wardens(C).every(w => wet(C, w.x, w.y)), no: 'Not everyone is in the water',
  f: K => { K.C.energy += K.v[0]; UT.drawCards(K.C, K.v[1]); } },
salvo: { n: 'Salvo', by: 'riptide', a: 'tide', ty: 'A', r: 'r', c: 2, cu: 1, tg: SELF, dmg: [0], soaks: 1, v: [1],
  d: v => `Each diver in water fires in all four directions for ${v[0]}. Spares houses.`, need: C => UT.wardens(C).some(w => wet(C, w.x, w.y)), no: 'No diver is in the water',
  f: K => { const { C } = K; for (const u of UT.wardens(C)) if (wet(C, u.x, u.y)) for (const [dx, dy] of DIRS) {
    const r = UT.ray(C, u.x, u.y, dx, dy, u), q = r && at(C, r[0], r[1]); if (!r || (q ? q.side === 'w' : C.T[ix(r[0], r[1])] !== UT.ROCK)) continue;
    UT.ev(C, 'proj', { x: u.x, y: u.y, tx: r[0], ty: r[1], s: 'ball' }); H.atk(Object.assign({}, K, { u }), r[0], r[1], K.v[0]); } } },
// --- the Powder Room: set off a chain of barrels · one Lob after another
loose: { n: 'Loose Cargo', by: 'powder', a: 'ember', ty: 'S', r: 'u', c: 1, cu: 0, tg: DIR, v: [3],
  d: v => `{Push} every Powder Barrel ${v[0]} in one direction.`, need: C => C.units.some(q => q.type === 'barrel'), no: 'There are no barrels',
  f: K => { const { C, t } = K, l = C.units.filter(q => q.type === 'barrel').sort((a, b) => (b.x - a.x) * t.dx + (b.y - a.y) * t.dy); UT.ev(C, 'gale', { dx: t.dx, dy: t.dy }); for (const q of l) H.push(K, q, t.dx, t.dy, K.v[0]); } },
longfuse: { n: 'Long Fuse', by: 'powder', a: 'ember', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `A bursting barrel sets off barrels within 3. Each one after the first deals +${v[0]}, except to houses.`, f: K => { pw(K, 'longfuse', K.v[0]); } },
walkfire: { n: 'Walking Fire', by: 'powder', a: 'ember', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `{Lobs} deal +${v[0]} for each other {Lob} you've played this turn.`, f: K => { pw(K, 'walkfire', K.v[0]); } },
effect: { n: 'Fire for Effect', by: 'powder', a: 'ember', ty: 'S', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `Your next {Lob} this turn happens twice.`, f: K => { K.C.fl.effect = (K.C.fl.effect || 0) + 1; UT.ev(K.C, 'text', { x: K.u.x, y: K.u.y, s: 'Loaded', c: 'good' }); } },
// --- the Masquerade: turncoats · now you see me
places: { n: 'Places, Everyone', by: 'masquerade', a: 'tide', ty: 'S', r: 'r', c: 2, cu: 1, tg: SELF, v: [], x: 1,
  d: () => `Every monster aiming at another monster attacks right now. {Spent}.`, need: C => foes(C).some(q => crossed(C, q)), no: 'None of them is aiming at another',
  f: K => { const { C } = K; for (const q of foes(C).sort((a, b) => a.n - b.n)) if (!q.dead && !C.over && crossed(C, q)) { UT.ev(C, 'act', { id: q.id }); UT.attack(C, q); q.intent = null; } } },
badblood: { n: 'Bad Blood', by: 'masquerade', a: 'tide', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1], now: C => `Now +${C.st.blood || 0}.`,
  d: v => `Each time monsters hit each other, those hits deal +${v[0]} for the rest of the battle.`, f: K => { pw(K, 'badblood', K.v[0]); } },
mirrors: { n: 'Smoke and Mirrors', by: 'masquerade', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `A monster you swap places with takes ${v[0]} and gets {Crack} 1.`, f: K => { pw(K, 'mirrors', K.v[0]); } },
understudy: { n: 'Understudy', by: 'masquerade', a: 'tide', ty: 'A', r: 'u', c: 1, tg: near(4, 'light'), moves: 1, v: [1], vu: [2], tally: (C, v) => v[0] + (C.fl.swaps || 0),
  d: v => `Swap places with a monster within 4. Deal it ${v[0]}, +1 for each other swap this turn.${sofar(v)}`,
  f: K => { const n = K.d.tally(K.C, K.v); swapWith(K); if (!K.q.dead) H.atk(K, K.q.x, K.q.y, n); } },
// --- the Brass Band: lots of cheap cards · the same tune again
offbeat: { n: 'Off-Beat', by: 'band', a: 'storm', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `Each 0-cost card you play deals ${v[0]} to the nearest monster.`, f: K => { pw(K, 'offbeat', K.v[0]); } },
finalchord: { n: 'Final Chord', by: 'band', a: 'storm', ty: 'A', r: 'u', c: 1, cu: 0, tg: SELF, dmg: [0], v: [3],
  d: v => `Only after 4 other cards this turn. Deal ${v[0]} to every monster.`, need: C => C.fl.cards > 3, no: 'Play 4 other cards first',
  f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of foes(K.C)) if (!q.dead) H.atk(K, q.x, q.y, K.v[0]); } },
fromthetop: { n: 'From the Top', by: 'band', a: 'storm', ty: 'S', r: 'u', c: 1, cu: 0, tg: SELF, v: [],
  d: () => `Take the last Attack you played this turn back into your hand.`, need: C => C.discard.some(c => c.uid === C.fl.last), no: 'No Attack to take back',
  f: K => { const { C } = K, i = C.discard.findIndex(c => c.uid === C.fl.last); if (i < 0) return; const [c] = C.discard.splice(i, 1); C.hand.push(c); UT.ev(C, 'echo', { card: c, back: 1 }); } },
earworm: { n: 'Earworm', by: 'band', a: 'storm', ty: 'P', r: 'r', c: 2, cu: 1, tg: SELF, v: [1],
  d: v => `An Attack deals +${v[0]} for each time you've already played it this battle. Copies count.`, f: K => { pw(K, 'earworm', K.v[0]); } },
// --- the Ironworks: Bubbles as ammunition · hit me, I dare you
valve: { n: 'Pressure Valve', by: 'ironworks', a: 'tide', ty: 'P', r: 'u', c: 1, cu: 0, tg: SELF, v: [1],
  d: v => `When a diver gains a {Bubble}, monsters beside it take ${v[0]}.`, f: K => { pw(K, 'valve', K.v[0]); } },
overpressure: { n: 'Overpressure', by: 'ironworks', a: 'tide', ty: 'A', r: 'u', c: 1, tg: SELF, dmg: [0], v: [2], vu: [3],
  d: v => `Pop all your {Bubbles}, houses too. Each deals ${v[0]} to monsters beside it.`, need: C => bubbled(C).length > 0, no: 'You have no Bubbles',
  // the diver using this goes last, so a bonus for having a Bubble covers the lot
  f: K => { const { C } = K; for (const b of bubbled(C, K.u)) {
    const l = new Set(); for (const [x, y] of b.tiles) { UT.ev(C, 'ring', { x, y }); for (const [dx, dy] of DIRS) { const q = on(x + dx, y + dy) && at(C, x + dx, y + dy); if (q && q.side === 'e') l.add(q); } }
    for (const q of l) if (!q.dead) H.atk(K, q.x, q.y, K.v[0]);
    if (b.u) b.u.shield = 0; else for (const [x, y] of b.tiles) C.SH[ix(x, y)] = 0;
    UT.ev(C, 'unshield', Object.assign({ x: b.tiles[0][0], y: b.tiles[0][1] }, b.u && { id: b.u.id })); if (b.u && C.relics.includes('scrapbin')) C.st.scrap = (C.st.scrap || 0) + 1; } } },
comeget: { n: 'Come and Get It', by: 'ironworks', a: 'tide', ty: 'S', r: 'c', c: 1, cu: 0, tg: SELF, v: [2],
  d: v => `Monsters within ${v[0]} aim at you if they can.`, need: (C, u) => !!u && lure(C, u, 2).length > 0, no: 'Nothing near can turn on you',
  f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); for (const [q, it] of lure(K.C, K.u, K.v[0])) { q.intent = it; UT.ev(K.C, 'turned', { id: q.id }); } } },
grudge: { n: 'Grudge', by: 'ironworks', a: 'tide', ty: 'A', r: 'u', c: 1, tg: near(2, 'foe'), v: [2], vu: [3], tally: (C, v) => v[0] * (C.st.took || 0),
  d: v => `Deal ${v[0]} to a monster within 2 for each hit your divers took since your last turn.${sofar(v)}`, need: C => C.st.took > 0, no: 'Nobody has hit your divers',
  f: K => { H.atk(K, K.t.x, K.t.y, K.d.tally(K.C, K.v)); } },

// ===== only from an event, for any crew. Its damage grows for the rest of the run (K.grow, kept on the deck's card) =====
cutlass: { n: 'Notched Cutlass', a: 'force', ty: 'A', r: 'e', c: 3, cu: 2, tg: DIR, dmg: [0], v: [1, 2],
  d: v => `Deal ${v[0]} to the next ${v[1]} tiles in a line. Each monster it kills raises this by 1 for good.`,
  f: K => { const { C, u, t } = K, l = []; for (let i = 1; i <= K.v[1]; i++) { const x = u.x + t.dx * i, y = u.y + t.dy * i; if (on(x, y)) l.push([x, y]); }
    const was = l.map(([x, y]) => at(C, x, y)).filter(q => q && q.side === 'e'); UT.ev(C, 'gust', { x: u.x, y: u.y, dx: t.dx, dy: t.dy }); for (const [x, y] of l) H.atk(K, x, y, K.v[0]); K.grow = was.filter(q => q.dead).length; } },

// ===== boss cards: two for each crew, only offered after a boss (UT.rollCards). Those that start a turn are in dawn() in engine.js =====
wrecking: { n: 'Wrecking Crew', by: 'breakwater', a: 'force', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `Monsters take double damage from {collisions}.`, f: K => { pw(K, 'wrecking', K.v[0]); } },
minefield: { n: 'Minefield', by: 'breakwater', a: 'tide', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [2], vu: [3],
  d: v => `Each turn starts with a {buoy} near a monster. Broken {buoys} deal ${v[0]} to monsters beside them.`, f: K => { pw(K, 'minefield', K.v[0]); } },
thunderhead: { n: 'Thunderhead', by: 'stormwatch', a: 'storm', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [2], vu: [3],
  d: v => `Each turn starts with a {Shock} ${v[0]} on the healthiest monster. Allies unaffected.`, f: K => { pw(K, 'thunderhead', K.v[0]); } },
superconductor: { n: 'Superconductor', by: 'stormwatch', a: 'storm', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `Your {Shocks} jump across gaps of 1 tile.`, f: K => { pw(K, 'superconductor', K.v[0]); } },
hellmouth: { n: 'Hellmouth', by: 'furnace', a: 'ember', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `Each turn starts with every monster {burning}.`, f: K => { pw(K, 'hellmouth', K.v[0]); } },
salamander: { n: 'Salamander', by: 'furnace', a: 'ember', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [2], vu: [3],
  d: v => `Divers can't {Burn}. Attacks played from a burning tile deal +${v[0]}.`, f: K => { for (const w of UT.wardens(K.C)) w.burn = 0; pw(K, 'salamander', K.v[0]); } },
subsidence: { n: 'Subsidence', by: 'sluicegate', a: 'tide', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [2], vu: [3],
  d: v => `Each turn starts by turning ${v[0]} empty tiles beside monsters into deep water.`, f: K => { pw(K, 'subsidence', K.v[0]); } },
davy: { n: 'Davy Jones', by: 'sluicegate', a: 'tide', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [2],
  d: v => `When a monster is {swept} away, every other monster takes ${v[0]}.`, f: K => { pw(K, 'davy', K.v[0]); } },
weightless: { n: 'Weightless', by: 'riptide', a: 'tide', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: v => `Attacks played from water cost ${v[0]} less.`, f: K => { pw(K, 'weightless', K.v[0]); } },
bloodwater: { n: 'Blood in the Water', by: 'riptide', a: 'tide', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: v => `Each turn, divers in water start by dealing ${v[0]} to the nearest monster and repairing 1.`, f: K => { pw(K, 'bloodwater', K.v[0]); } },
magazine: { n: 'Powder Magazine', by: 'powder', a: 'ember', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [1], vu: [2],
  d: v => `Each turn starts with ${v[0] > 1 ? v[0] + ' Powder Barrels beside monsters' : 'a Powder Barrel beside a monster'}.`, f: K => { pw(K, 'magazine', K.v[0]); } },
bombardment: { n: 'Bombardment', by: 'powder', a: 'ember', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `The first {Lob} you play each turn happens twice.`, f: K => { pw(K, 'bombardment', K.v[0]); } },
strings: { n: 'Puppet Strings', by: 'masquerade', a: 'tide', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `Each turn starts with a monster turning to hit another, if one can.`, f: K => { pw(K, 'strings', K.v[0]); } },
doubles: { n: 'Stunt Doubles', by: 'masquerade', a: 'tide', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [1], vu: [2],
  d: v => `Each turn, the first ${v[0] > 1 ? v[0] + ' monster hits on divers land' : 'monster hit on a diver lands'} on the nearest other monster instead.`, f: K => { pw(K, 'doubles', K.v[0]); } },
wallsound: { n: 'Wall of Sound', by: 'band', a: 'storm', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1], now: C => `Played so far: ${C.fl.cards || 0}.`,
  d: v => `Every third card you play each turn deals ${v[0]} to every monster.`, f: K => { pw(K, 'wallsound', K.v[0]); } },
jazz: { n: 'Free Jazz', by: 'band', a: 'storm', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [1], vu: [2],
  d: v => `The first ${v[0] > 1 ? v[0] + ' cards' : 'card'} you play each turn that cost${v[0] > 1 ? '' : 's'} energy ${v[0] > 1 ? 'are' : 'is'} free.`, f: K => { pw(K, 'jazz', K.v[0]); } },
lung: { n: 'Iron Lung', by: 'ironworks', a: 'tide', ty: 'P', r: 'boss', c: 3, cu: 2, tg: SELF, v: [1],
  d: () => `Each turn starts with a {Bubble} on every diver.`, f: K => { pw(K, 'lung', K.v[0]); } },
headsteam: { n: 'Head of Steam', by: 'ironworks', a: 'ember', ty: 'P', r: 'boss', c: 2, tg: SELF, v: [2], vu: [3],
  d: v => `Each turn starts with 1 more energy and card for each hit your divers just took, up to ${v[0]}.`, f: K => { pw(K, 'headsteam', K.v[0]); } },

// ===== omens: bad cards you get stuck with =====
//  fester(C): what it does if it is still in your hand when your turn ends (C.bad is what carries into the next turn)
//  slow: how much less divers walk while it is in your hand
// Every omen that does something can be played, to be rid of it for the battle. Dented Hull does nothing, so it can't.
dent: { n: 'Dented Hull', a: 'scrap', ty: 'X', r: 'x', c: -1, d: () => `Can't be played. A diver fell; this is what's left to carry.` },
leak: { n: 'Slow Leak', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, have 1 less energy next turn. {Spent}.`, fester: C => { C.bad.energy++; } },
fog: { n: 'Fogged Visor', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, draw 1 less next turn. {Spent}.`, fester: C => { C.bad.draw++; } },
bends: { n: 'The Bends', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, your healthiest diver takes 1. {Spent}.`, fester: C => { const w = UT.wardens(C).sort((a, b) => b.hp - a.hp || a.slot - b.slot)[0]; if (w) UT.hurt(C, w, 1, 'omen'); } },
barnacles: { n: 'Barnacles', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {}, slow: 1,
  d: () => `While this card is in your hand, divers walk 1 less. {Spent}.` },
debt: { n: 'Old Debt', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, lose 8 pearls. {Spent}.`, fester: C => { C.st.lost = (C.st.lost || 0) + 8; UT.ev(C, 'pay', { n: 8 }); } },
dinner: { n: 'Dinner Bell', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, an extra burrow opens. {Spent}.`, fester: C => { C.bad.holes++; } },
albatross: { n: 'Albatross', a: 'scrap', ty: 'X', r: 'x', c: 1, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, the healthiest monster gains a {Bubble}. {Spent}.`, fester: C => { UT.shieldUnit(C, foes(C).filter(q => !q.shield).sort((a, b) => b.hp - a.hp || a.n - b.n)[0]); } },
frenzy: { n: 'Feeding Frenzy', a: 'scrap', ty: 'X', r: 'x', c: 2, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, every monster hits 1 harder. {Spent}.`, fester: C => { for (const q of foes(C)) if (q.intent && q.intent.d) q.intent = Object.assign({}, q.intent, { d: q.intent.d + 1 }); } },
gutter: { n: 'Guttering Lamp', a: 'scrap', ty: 'X', r: 'x', c: 2, tg: SELF, x: 1, f: () => {},
  d: () => `If this card is in your hand at the end of the turn, lose 1 {Beacon}. {Spent}.`, fester: C => { C.beacon = Math.max(0, C.beacon - 1); if (!C.beacon) C.over = 'lose'; UT.ev(C, 'dimmed', { n: 1 }); } },

// ===== what monsters put in your piles, for one battle =====
kelp: { n: 'Kelp', a: 'scrap', ty: 'S', r: 'x', c: 1, tg: SELF, v: [], x: 1, d: () => `Does nothing. {Spent}. Gone after this battle.`, f: () => {} },
//  blind: how much less Attacks deal while it is in your hand
ink: { n: 'Ink Blot', a: 'scrap', ty: 'S', r: 'x', c: 1, tg: SELF, v: [], x: 1, blind: 1, d: () => `While this card is in your hand, Attacks deal 1 less. {Spent}.`, f: () => {} }
};

const wet = (C, x, y) => C.T[ix(x, y)] === UT.WATER;
const afloat = K => wet(K.C, K.u.x, K.u.y);
const byWater = (C, q) => DIRS.some(([a, b]) => on(q.x + a, q.y + b) && wet(C, q.x + a, q.y + b));
const aims = q => !!q.intent && !!(q.intent.dx || q.intent.dy) && !q.boss;
// what a card adds up to right now, for the end of its text
function sofar(v) { return v.now === undefined ? '' : ` (${v.now})`; }
// Is this monster's attack about to land on another monster?
const crossed = (C, q) => !!q.intent && !q.stun && !['ward', 'call'].includes(q.intent.k) && UT.tilesOf(C, q, q.intent).some(([x, y]) => { const m = at(C, x, y); return m && m !== q && m.side === 'e'; });
// Monsters within r of a diver that aren't aiming at them but could be, each with the attack that would.
function lure(C, u, r) {
  const out = [], hits = (q, it) => UT.tilesOf(C, q, it).some(([x, y]) => x === u.x && y === u.y);
  for (const q of foes(C)) {
    if (!aims(q) || UT.dist(q, u) > r || hits(q, q.intent)) continue;
    const far = q.intent.dist ? [2, 3, 4, 5].filter(n => n <= (q.intent.max || 5)) : [undefined];
    const it = DIRS.flatMap(([dx, dy]) => far.map(dist => Object.assign({}, q.intent, { dx, dy }, dist && { dist }))).find(i => hits(q, i));
    if (it) out.push([q, it]);
  }
  return out;
}
// Every Bubble on your divers and houses: {u, tiles}. A big landmark has one. The diver `last` comes at the end.
function bubbled(C, last) {
  const l = UT.wardens(C).filter(u => u.shield).map(u => ({ u, tiles: [[u.x, u.y]] })), seen = new Set();
  for (let i = 0; i < 64; i++) if (C.SH[i] && !seen.has(i)) { const g = UT.grpOf(C, i); g.forEach(j => seen.add(j)); l.push({ tiles: g.map(j => [j % 8, (j / 8) | 0]) }); }
  return l.sort((a, b) => (a.u && a.u === last ? 1 : 0) - (b.u && b.u === last ? 1 : 0));
}
function turnTo(K, q, dx, dy, more) { q.intent = Object.assign({}, q.intent, { dx, dy, d: (q.intent.d || 0) + (more || 0) }); UT.ev(K.C, 'turned', { id: q.id }); }
const canDig = (C, x, y) => on(x, y) && !UT.blocked(C, x, y) && !wet(C, x, y) && !C.spawns.some(s => s.x === x && s.y === y);
// Turns tiles into deep water and lets it take whoever is standing there.
function dig(C, l) {
  if (!l.length) return;
  const dug = l.filter(([x, y]) => !wet(C, x, y));
  C.st.dug = (C.st.dug || 0) + dug.length;   // High Water counts these
  for (const [x, y] of l) { const i = ix(x, y); C.T[i] = UT.WATER; C.F[i] = 0; C.H[i] = 0; C.K[i] = 0; }
  C.spawns = C.spawns.filter(s => !wet(C, s.x, s.y));
  UT.ev(C, 'flood', { tiles: l });
  for (const [x, y] of l) { const q = at(C, x, y); if (q && !q.boss) UT.enter(C, q); }
  if (C.pw.spillway) for (const [x, y] of dug) for (const [a, b] of DIRS) { const q = on(x + a, y + b) && at(C, x + a, y + b); if (q && q.side === 'e') UT.hurt(C, q, C.pw.spillway, 'spill'); }
}
Object.assign(UT, { dig, canDig });
// n tiles on the board from the target on, leading away from the diver.
function row(K, n) {
  const ax = K.t.x - K.u.x, ay = K.t.y - K.u.y, dx = Math.abs(ax) >= Math.abs(ay) ? Math.sign(ax) : 0, dy = dx ? 0 : Math.sign(ay), l = [];
  for (let i = 0; i < n; i++) { const x = K.t.x + dx * i, y = K.t.y + dy * i; if (on(x, y)) l.push([x, y]); }
  return l;
}
function swapWith(K) {
  const { C, u } = K, q = K.q = unitAt(K), x = u.x, y = u.y;
  u.x = q.x; u.y = q.y; q.x = x; q.y = y; UT.ev(C, 'swap', { id: u.id, id2: q.id }); UT.enter(C, q); UT.enter(C, u);
  C.fl.swaps = (C.fl.swaps || 0) + 1;
  if (C.pw.mirrors && q.side === 'e' && !q.dead) { UT.hurt(C, q, C.pw.mirrors, 'mirror'); UT.crack(C, q); }
}
// C.st.who: which diver played each power, so what it kills later counts as theirs
function pw(K, k, n) { K.C.pw[k] = (K.C.pw[k] || 0) + n; K.C.st.who = Object.assign({}, K.C.st.who, { [k]: K.u.type }); UT.ev(K.C, 'power', { x: K.u.x, y: K.u.y, id: K.u.id, s: K.d.n }); }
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
  ember: { n: 'Ember', w: 'Fire and powder' }, tide: { n: 'Tide', w: 'Protect and outwit' }, scrap: { n: 'Scrap', w: 'Omens' }
};
UT.TYPE = { A: 'Attack', S: 'Skill', P: 'Power', X: 'Omen' };
// what a random omen can be: all but Dented Hull, which only comes from losing a diver
UT.OMENS = Object.keys(UT.CARDS).filter(id => UT.CARDS[id].ty === 'X' && id !== 'dent');
UT.RAR = { b: 'Basic', c: 'Common', u: 'Uncommon', r: 'Rare', e: 'Event', boss: 'Boss', x: '' };
})(typeof globalThis !== 'undefined' ? globalThis : window);
