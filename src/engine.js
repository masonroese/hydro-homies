// Hydro Homies: combat rules. No DOM in here, so it also runs headless (tools/sim.js).
// Everything the player can see is deterministic: the forecast simply runs the
// monsters' phase on a clone of the state (leaving out what the wind and the boat will move).
(function (G) {
'use strict';
const UT = G.UT = G.UT || {};
const N = 8;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const GROUND = 0, WATER = 1, ROCK = 2, HOUSE = 3, REEDS = 4;
Object.assign(UT, { N, DIRS, GROUND, WATER, ROCK, HOUSE, REEDS });

const ix = (x, y) => y * N + x;
const on = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
UT.ix = ix; UT.on = on;

// ---------- random numbers (the state lives on the object, so saves replay exactly)
UT.rnd = S => {
  S.rng = (S.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
UT.ri = (S, n) => Math.floor(UT.rnd(S) * n);
UT.pick = (S, a) => a[UT.ri(S, a.length)];
UT.shuffle = (S, a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = UT.ri(S, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
UT.weighted = (S, list, w) => {
  let tot = 0; for (const e of list) tot += w(e);
  let r = UT.rnd(S) * tot;
  for (const e of list) { r -= w(e); if (r < 0) return e; }
  return list[list.length - 1];
};

// ---------- cloning and events
UT.clone = C => {
  const D = Object.assign({}, C);
  D.T = C.T.slice(); D.H = C.H.slice(); D.F = C.F.slice(); D.SH = C.SH.slice(); D.K = C.K.slice();
  D.units = C.units.map(u => Object.assign({}, u));
  D.spawns = C.spawns.slice(); D.under = (C.under || []).map(u => Object.assign({}, u));
  D.hand = C.hand.slice(); D.draw = C.draw.slice(); D.discard = C.discard.slice(); D.exhaust = C.exhaust.slice();
  D.pw = Object.assign({}, C.pw); D.fl = Object.assign({}, C.fl); D.st = Object.assign({}, C.st);
  if (C.placing) D.placing = C.placing.map(u => Object.assign({}, u));
  D.fallen = C.fallen.slice(); if (C.xp) D.xp = Object.assign({}, C.xp);
  D.log = null;
  return D;
};
const snap = C => ({
  units: C.units.map(u => Object.assign({}, u)),
  T: C.T.slice(), H: C.H.slice(), F: C.F.slice(), SH: C.SH.slice(), K: C.K.slice(),
  spawns: C.spawns.slice(), beacon: C.beacon, env: C.env
});
UT.snap = snap;
const ev = (C, t, d) => { if (C.log) C.log.push(Object.assign({ t, snap: snap(C) }, d)); };
UT.ev = ev;

const has = (C, id) => C.relics.includes(id);
UT.has = has;
const at = (C, x, y) => { for (const u of C.units) if (u.x === x && u.y === y && !u.dead) return u; return null; };
const byId = (C, id) => C.units.find(u => u.id === id);
UT.at = at; UT.byId = byId;
const solid = (C, x, y) => { const t = C.T[ix(x, y)]; return t === ROCK || t === HOUSE; };
const blocked = (C, x, y) => solid(C, x, y) || !!at(C, x, y);
UT.solid = solid; UT.blocked = blocked;
const monsters = C => C.units.filter(u => u.side === 'e' && !u.dead);
// Divers, and the boat they are escorting: what you can Bubble and monsters want to hit.
const friend = u => u.side === 'w' || u.type === 'boat';
const wardens = C => C.units.filter(u => u.side === 'w' && !u.dead);
UT.monsters = monsters; UT.wardens = wardens;
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
UT.dist = dist;

// Is a diver of this type still standing? (for talents that work from anywhere)
// Has this diver learned its first (a1) or second (a2) ability? up: is one who has still standing?
const a1 = (u, type) => u.type === type && !!u.a1, a2 = (u, type) => u.type === type && !!u.a2;
const up1 = (C, type) => C.units.some(u => a1(u, type) && !u.dead), up2 = (C, type) => C.units.some(u => a2(u, type) && !u.dead);
// Extra push and collision damage from the diver behind a card.
UT.further = u => (a1(u, 'bellows') ? 1 : 0) + (a2(u, 'bosun') ? 1 : 0);
UT.bumps = u => (a1(u, 'bosun') ? 1 : 0) + (a2(u, 'bosun') ? 2 : 0);
UT.a2 = a2;
// C.actor is the diver whose card, move or fire is being worked out: kills are theirs. With nobody behind it (monsters hitting
// each other, charging into the sea, the weather) every diver learns a little.
function learn(C, u) {
  if (!C.xp) return;
  const top = UT.XP[UT.XP.length - 1], give = (t, n) => {
    const g = Math.min(n, top - C.xp[t]); if (g <= 0) return;
    C.xp[t] += g; const w = C.units.find(q => q.type === t); if (w) ev(C, 'xp', { x: w.x, y: w.y, n: g });
  };
  if (C.actor in C.xp) give(C.actor, UT.E[u.type].elite || u.boss ? 25 : 10);
  else for (const t in C.xp) give(t, 3);
}

// ---------- damage
function hurt(C, u, n, src, by) {
  if (u.dead || n <= 0 || u.hp <= 0 || u.ram) return 0;
  if (u.side === 'w' && by && by.side === 'e' && (C.pw.doubles || 0) > (C.fl.doubles || 0)) {   // Stunt Doubles
    const m = monsters(C).filter(q => q !== by).sort((a, b) => dist(a, u) - dist(b, u) || a.hp - b.hp || a.n - b.n)[0];
    if (m) { C.fl.doubles = (C.fl.doubles || 0) + 1; ev(C, 'text', { x: u.x, y: u.y, s: 'Stunt double', c: 'good' }); hurt(C, m, n, 'enemy', by); return 0; }
  }
  if (u.type === 'boat' && src === 'shock' && has(C, 'jar')) return 0;
  if (u.side === 'w' && src === 'shock') {
    if (a1(u, 'dynamo')) {
      if (!C.fl.dyn) { C.fl.dyn = 1; C.energy++; ev(C, 'text', { x: u.x, y: u.y, s: '+1 energy', c: 'good' }); }
      return 0;
    }
    if (has(C, 'boots') || has(C, 'jar')) return 0;
  }
  if (src === 'boom' && (a1(u, 'sapper') || (u.side === 'w' && has(C, 'earplugs')))) { ev(C, 'tink', { x: u.x, y: u.y, id: u.id }); return 0; }
  if (u.side === 'e' && src === 'boom' && up2(C, 'sapper')) n += 2;
  if (a1(u, 'anchor') && by && !by.dead && by.side === 'e') { const was = C.actor; C.actor = 'anchor'; hurt(C, by, 2, 'barb'); C.actor = was; }
  if (u.side === 'e' && src === 'enemy' && up1(C, 'jester')) n++;
  if (u.side === 'e' && src === 'enemy' && by && by !== u && by.side === 'e') {
    if (C.pw.badblood) { n += C.st.blood || 0; C.st.blood = (C.st.blood || 0) + C.pw.badblood; }
    if (has(C, 'script')) crack(C, by);
  }
  if (u.side === 'w' && by && by.side === 'e') C.st.took = (C.st.took || 0) + 1;   // Grudge counts these, Bubbled or not
  if (u.shield) {
    u.shield = 0;
    ev(C, 'unshield', { x: u.x, y: u.y, id: u.id });
    if (u.side === 'w') { barbs(C, by); if (has(C, 'scrapbin')) C.st.scrap = (C.st.scrap || 0) + 1; }
    return 0;
  }
  if (u.crack) n++;
  if (u.armor && (src === 'atk' || src === 'enemy' || src === 'shock')) n -= u.armor;
  if (n <= 0) { ev(C, 'tink', { x: u.x, y: u.y, id: u.id }); return 0; }
  n = Math.min(n, u.hp);
  u.hp -= n;
  if (u.side === 'w') C.st.wardHurt += n;
  if (u.side === 'e' && src === 'enemy') C.st.ff++;
  ev(C, 'hit', { x: u.x, y: u.y, id: u.id, n, src });
  // what a monster's attack leaves behind, if the hit got through
  const it = src === 'enemy' && by && by !== u && by.intent;
  if (it && u.hp > 0 && u.side !== 'o') { if (it.crack) crack(C, u, it.crack); if (it.stuck) stick(C, u, it.stuck); }
  if (u.hp <= 0) die(C, u, src);
  else if ((UT.E[u.type] || {}).dives) { u.dive = 1; u.intent = null; }   // it goes under once this card or attack is over (see duck)
  return n;
}
// Tentacles and Bristleworms (dives in data.js) vanish underground when damaged and lose their attack. They wait in C.under, off the board, until
// surface() brings them back. Runs after a whole card or attack, so a hit that also pushes still pushes.
function duck(C) {
  for (const u of C.units.slice()) if (u.dive) {
    u.dive = 0;
    if (u.dead || C.over) continue;
    C.units = C.units.filter(q => q !== u);
    C.under = (C.under || []).concat(Object.assign({}, u, { burn: 0, stun: 0, shield: 0, intent: null }));
    ev(C, 'dive', { x: u.x, y: u.y, id: u.id });
  }
}
// How many divers, houses and buoys an attack from x, y would strike.
const strikes = (C, u, it, x, y) => tilesOf(C, u, it, x, y).filter(([a, b]) => { const q = at(C, a, b); return q ? friend(q) || q.type === 'buoy' : C.T[ix(a, b)] === HOUSE; }).length;
// At the end of the enemy turn each one comes up, same health, on the tile where its next attack strikes the most divers and
// houses. Ties go to the better hit, then to the tile furthest from the divers. Nothing random, so no luck is spent here.
function surface(C) {
  const list = C.under || [];
  C.under = [];
  for (const d of list) {
    const u = Object.assign({}, d), ts = templates(C, u), claim = claimed(C);
    let best = null, bs = -1e9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!amph(u) && (C.T[ix(x, y)] === WATER || (x === d.x && y === d.y))) continue;   // a worm needs dry land, and moves on
      if (blocked(C, x, y) || C.F[ix(x, y)] || C.spawns.some(s => s.x === x && s.y === y)) continue;
      let near = 14; for (const w of wardens(C)) near = Math.min(near, Math.abs(w.x - x) + Math.abs(w.y - y));
      for (const it of ts) {
        const s = strikes(C, u, it, x, y) * 1000 + scoreAttack(C, u, it, x, y, claim) + near * 0.01;
        if (s > bs) { bs = s; best = [x, y]; }
      }
    }
    if (!best) { C.under.push(d); continue; }
    u.x = best[0]; u.y = best[1]; u.sly = 1;   // sly: it takes that best shot when it plans
    C.units.push(u);
    ev(C, 'spawn', { x: u.x, y: u.y, id: u.id, type: u.type });
  }
}
function barbs(C, by) {
  if (C.pw.barbs && by && !by.dead && by.side === 'e') hurt(C, by, C.pw.barbs, 'barb');
}
// Beacon lost per point of damage to the house on tile i: 1, or more for the battle's landmark.
const bldTiles = C => C.bld ? C.bld.tiles || [C.bld.i] : [];
function bldPer(C, i) { const d = bldTiles(C).includes(i) && UT.BLD[C.bld.id]; return d ? d.worth / d.hp : 1; }
// The tiles that are one building with tile i: all four of a big landmark, else just i. They share health and shields.
const grpOf = (C, i) => { const t = bldTiles(C); return t.length > 1 && t.includes(i) ? t : [i]; };
Object.assign(UT, { bldPer, grpOf });
function hurtHouse(C, x, y, n, by, tide) {
  const i = ix(x, y), grp = grpOf(C, i);
  if (grp.some(j => C.SH[j])) { for (const j of grp) C.SH[j] = 0; ev(C, 'unshield', { x, y }); barbs(C, by); return; }
  if (!tide) for (const [p, q] of DIRS) {
    const g = at(C, x + p, y + q);
    if (g && a1(g, 'bulkhead')) { ev(C, 'text', { x, y, s: 'Bulkhead takes it', c: 'good' }); hurt(C, g, n, 'guard', by); return; }
  }
  if (has(C, 'tar') && !C.st.tar) { C.st.tar = 1; ev(C, 'text', { x, y, s: 'Tar Pot', c: 'good' }); return; }
  const loss = Math.min(n, C.H[i]);
  if (loss <= 0) return;
  for (const j of grp) C.H[j] -= loss;
  C.st.house += loss;
  const b = loss * bldPer(C, i);   // a landmark dims the Beacon by more per point
  C.beacon = Math.max(0, C.beacon - b);
  const gone = C.H[i] <= 0;
  if (gone) for (const j of grp) { C.T[j] = GROUND; C.K[j] = 9; }
  ev(C, 'house', { x, y, n: loss, b, gone });
  if (C.beacon <= 0 && !C.over) C.over = 'lose';
}
// Damage whatever stands on a tile. opt.house === false spares houses.
function hitTile(C, x, y, n, src, by, opt) {
  if (!on(x, y)) return 0;
  const u = at(C, x, y), i = ix(x, y);
  let r = 0;
  if (u) r = hurt(C, u, n, src, by);
  else if (C.T[i] === HOUSE) { if ((!opt || opt.house !== false) && !(src === 'boom' && has(C, 'buckets'))) hurtHouse(C, x, y, n, by); }
  else if (C.T[i] === ROCK) {
    C.H[i] -= n;
    const gone = C.H[i] <= 0;
    if (gone) { C.T[i] = GROUND; C.K[i] = 0; }
    ev(C, 'rock', { x, y, gone });
  }
  if (C.T[i] === REEDS && n > 0) ignite(C, x, y);
  return r;
}
function die(C, u, how) {
  if (u.dead) return;
  // a unit whose death is held (see doomed) stays on the board until the card finishes; a sweep still counts as one
  if (C.hold && C.hold.has(u)) { if (!C.hold.get(u) || how === 'swept') C.hold.set(u, how); return; }
  if (u.side === 'w' && has(C, 'door') && !C.st.door) {
    C.st.door = 1; u.hp = 1;
    ev(C, 'text', { x: u.x, y: u.y, s: 'Watertight Door', c: 'good' }); shieldUnit(C, u); return;
  }
  u.dead = true;
  C.units = C.units.filter(q => q !== u);
  ev(C, how === 'swept' ? 'swept' : 'die', { x: u.x, y: u.y, id: u.id, type: u.type, side: u.side });
  if (u.type === 'boat') {
    const b = UT.O.boat.worth;
    C.beacon = Math.max(0, C.beacon - b);
    ev(C, 'wreck', { x: u.x, y: u.y, b });
    if (C.beacon <= 0 && !C.over) C.over = 'lose';
  }
  if (u.side === 'w') {
    C.fallen.push(u.type);
    if (!wardens(C).length && !C.over) C.over = 'lose';
    return;
  }
  if (u.side === 'e') {
    learn(C, u);
    if (C.actor === 'otter' && !C.sim) { const w = C.units.find(q => a2(q, 'otter')); if (w) { w.moved = 0; draw(C, 1); } }
    C.st.kills++; C.fl.kills = (C.fl.kills || 0) + 1; C.st.spree = Math.max(C.st.spree || 0, C.fl.kills);
    if (how === 'bump') C.st.bumpKills++;
    if (how === 'bump' && has(C, 'manifest') && !C.fl.manifest && !C.fl.theirs && !C.sim) { C.fl.manifest = 1; C.energy++; draw(C, 1); ev(C, 'text', { x: u.x, y: u.y, s: '+1 energy', c: 'good' }); }
    if (how === 'enemy' && has(C, 'tickets')) C.st.pearls += 5;
    if (how !== 'swept' && u.burn && has(C, 'cinders')) ignite(C, u.x, u.y);
    if (how === 'swept') {
      C.st.swept++;
      if (C.pw.flotsam) { const w = wardens(C).filter(q => !q.shield).sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0]; if (w) shieldUnit(C, w); }
      if (has(C, 'net')) C.st.pearls += 3;
      if (has(C, 'weir') && !C.st.weir) { C.st.weir = 1; gainBeacon(C, 1); }
      if (C.pw.undertow && !C.sim) { C.energy += C.pw.undertow; draw(C, C.pw.undertow); }
      if (C.pw.davy) for (const q of monsters(C)) hurt(C, q, C.pw.davy, 'chum');
      if (C.pw.chum) for (const q of monsters(C)) if (nearSea(C, q.x, q.y)) hurt(C, q, C.pw.chum, 'chum');
    }
    if (u.burn && C.pw.wildfire) {
      for (const [dx, dy] of DIRS) { const q = at(C, u.x + dx, u.y + dy); if (q && q.side === 'e') burnUnit(C, q); }
      if (!C.sim) draw(C, 1);
    }
    if (has(C, 'figurehead') && C.fl.kills === 3) gainBeacon(C, 1);
    if (u.boss && !C.over) C.over = 'win';
  }
  if (u.type === 'buoy' && how !== 'swept' && C.pw.minefield) {
    const was = C.actor; C.actor = was || whose(C, 'minefield');
    ev(C, 'boom', { x: u.x, y: u.y, n: C.pw.minefield });
    for (const [dx, dy] of DIRS) { const q = at(C, u.x + dx, u.y + dy); if (q && q.side === 'e') hurt(C, q, C.pw.minefield, 'boom'); }
    C.actor = was;
  }
  if (u.boom && how !== 'swept') {
    ev(C, 'boom', { x: u.x, y: u.y, n: u.boom });
    if (!C.fl.fuse && up1(C, 'fuse')) { C.fl.fuse = 1; C.energy++; ev(C, 'text', { x: u.x, y: u.y, s: '+1 energy', c: 'good' }); }
    if (!C.fl.fuse2 && !C.fl.theirs && !C.sim && up2(C, 'fuse')) { C.fl.fuse2 = 1; draw(C, 2); }
    // C.chain counts the barrels gone off in one go: with Long Fuse every one after the first is bigger, and they reach each other
    const barrel = u.type === 'barrel', later = barrel && C.chain;
    if (barrel) C.chain = (C.chain || 0) + 1;
    for (const [dx, dy] of DIRS) {
      const more = barrel && on(u.x + dx, u.y + dy) && C.T[ix(u.x + dx, u.y + dy)] !== HOUSE ? (C.pw.bigger || 0) + (later ? C.pw.longfuse || 0 : 0) : 0;
      hitTile(C, u.x + dx, u.y + dy, u.boom + more, 'boom', null);
      if (barrel) ignite(C, u.x + dx, u.y + dy);
    }
    if (barrel) ignite(C, u.x, u.y);
    if (barrel && C.pw.longfuse) for (const q of C.units.slice()) if (q.type === 'barrel' && !q.dead && dist(q, u) <= 3) hurt(C, q, 9, 'boom');
    if (barrel && !later) C.chain = 0;
  }
}
const whose = (C, k) => (C.st.who || {})[k] || null;   // the diver who played power k
function gainBeacon(C, n) {
  const g = Math.min(n, C.maxBeacon - C.beacon);
  if (g > 0) { C.beacon += g; ev(C, 'beacon', { n: g }); }
}
Object.assign(UT, { hurt, hitTile, die, gainBeacon, hurtHouse });

// ---------- statuses
function burnUnit(C, u) {
  if (!u || u.dead || u.burn || a1(u, 'stoker')) return;
  if (u.side === 'w' && (has(C, 'asbestos') || C.pw.salamander)) return;
  if (C.T[ix(u.x, u.y)] === WATER && (!u.fly || u.side === 'w')) return;
  u.burn = 1; u.hot = 0;   // hot: turns spent burning, for Slow Roast
  u.lit = C.actor || (C.lit && C.F[ix(u.x, u.y)] && C.lit[ix(u.x, u.y)]) || null;   // whose fire it is
  ev(C, 'burn', { x: u.x, y: u.y, id: u.id });
}
// What Burn deals to a monster.
UT.burnHit = (C, u) => 1 + (C.pw.stoke || 0) + (C.pw.roast || 0) * (u.hot || 0);
// Hot Coals: a monster stepping or shoved onto burning tile i.
function singe(C, u, i) {
  if (u.side !== 'e' || !C.pw.coals || !C.F[i]) return;
  const was = C.actor; C.actor = was || (C.lit && C.lit[i]) || null;
  hurt(C, u, C.pw.coals, 'burn'); C.actor = was;
}
function ignite(C, x, y) {
  if (!on(x, y)) return;
  const i = ix(x, y), t = C.T[i];
  if (t === WATER || t === HOUSE || t === ROCK) { burnUnit(C, at(C, x, y)); return; }
  if (t === REEDS) C.T[i] = GROUND;
  C.F[i] = 3; C.lit = Object.assign({}, C.lit, { [i]: C.actor || null });
  ev(C, 'fire', { x, y });
  burnUnit(C, at(C, x, y));
}
function shieldUnit(C, u) {
  if (!u || u.dead || u.shield) return;
  u.shield = 1; ev(C, 'shield', { x: u.x, y: u.y, id: u.id });
  if (u.side === 'w' && C.pw.valve) {   // Pressure Valve
    const was = C.actor; C.actor = was || u.type;
    for (const [p, q] of DIRS) { const m = at(C, u.x + p, u.y + q); if (m && m.side === 'e') hurt(C, m, C.pw.valve, 'steam'); }
    C.actor = was;
  }
}
function shieldHouse(C, x, y) { const i = ix(x, y); if (C.T[i] === HOUSE && !C.SH[i]) { for (const j of grpOf(C, i)) C.SH[j] = 1; ev(C, 'shield', { x, y }); } }
function shieldTile(C, x, y) {
  if (!on(x, y)) return;
  const u = at(C, x, y);
  if (u) { if (friend(u)) shieldUnit(C, u); } else shieldHouse(C, x, y);
}
function stun(C, u) {
  if (!u || u.dead || u.side !== 'e') return;
  if (u.boss) { if (u.stunned) return; u.stunned = 1; }   // a boss only falls for it once
  u.stun = 1; ev(C, 'stun', { x: u.x, y: u.y, id: u.id });
}
// u.crack: how many turns it stays Cracked, this one included. More Crack adds to it; endTurn counts it down.
function crack(C, u, n) { if (u && !u.dead) { u.crack = (u.crack || 0) + (n || 1); ev(C, 'crack', { x: u.x, y: u.y, id: u.id, n: u.crack }); } }
// u.stuck: how many turns it can't walk. A diver's counts down with Crack, in endTurn; a monster's when it would have moved (plan).
function stick(C, u, n) { if (u && !u.dead) { u.stuck = (u.stuck || 0) + (n || 1); ev(C, 'stuck', { x: u.x, y: u.y, id: u.id, n: u.stuck }); } }
Object.assign(UT, { burnUnit, ignite, shieldUnit, shieldHouse, shieldTile, stun, crack, stick });

// ---------- movement
// Amphibious units (amph in data.js, divers or monsters) are never swept away and can attack from deep water.
const amph = u => !!(UT.E[u.type] || UT.W[u.type] || UT.O[u.type] || {}).amph;
UT.amph = amph;
function enter(C, u) {
  const i = ix(u.x, u.y);
  if (C.T[i] === WATER && u.side === 'w') u.burn = 0;   // the only thing that puts a diver out; Kite dips in too
  if (C.T[i] === WATER && !u.fly) {
    u.burn = 0;
    if (u.side !== 'w' && !amph(u)) { die(C, u, 'swept'); return false; }
  }
  if (C.F[i]) { burnUnit(C, u); singe(C, u, i); }
  return !u.dead;
}
function bumpDmg(C, u, opt) {
  if (u.side !== 'e') return 1;
  return 1 + (C.pw.momentum || 0) + (has(C, 'ram') ? 1 : 0) + ((opt && opt.bump) || 0);
}
function collide(C, u, x, y, opt) {
  const q = at(C, x, y);
  ev(C, 'bump', { x: u.x, y: u.y, id: u.id, tx: x, ty: y });
  // Buoy Fortification: buoys shrug off collisions and monsters come off worse
  const fort = C.pw.fort || 0, buoy = m => !!m && m.type === 'buoy', knock = (m, o) => fort && buoy(m) ? 0 : (bumpDmg(C, m, opt) + (m.side === 'e' && buoy(o) ? fort : 0)) * (m.side === 'e' ? 1 + (C.pw.wrecking || 0) : 1);
  const a = knock(u, q), b = q ? knock(q, u) : 1;
  C.fl.bumps = (C.fl.bumps || 0) + 1;   // Insurance Claim counts these
  hurt(C, u, a, 'bump');
  if (q) hurt(C, q, b, 'bump');
  else if (C.fl.brace && C.T[ix(x, y)] === HOUSE) {   // Brace for Impact
    ev(C, 'text', { x, y, s: 'Braced', c: 'good' });
    if (C.fl.brace > 1 && !C.fl.theirs && !C.sim) draw(C, 1);
  } else hitTile(C, x, y, 1, 'bump', null);
  if (has(C, 'cargohook') && !C.fl.hook) for (const m of [u, q]) if (m && m.side === 'e') { C.fl.hook = 1; if (m.hp > 0) crack(C, m, 2); }
  if (C.pw.longshore && !C.fl.long && !C.sim) { C.fl.long = 1; draw(C, C.pw.longshore); }
  return q;
}
// Push a unit n tiles. Returns tiles travelled.
function push(C, u, dx, dy, n, opt) {
  if (!u || u.dead || n <= 0) return 0;
  // Heavy units shrug a push off. They only take collision damage when something is pushed into them (collide).
  if (u.heavy) { ev(C, 'text', { x: u.x, y: u.y, s: 'Heavy' }); return 0; }
  let k = 0;
  while (k < n) {
    const x = u.x + dx, y = u.y + dy;
    if (!on(x, y)) break;
    if (blocked(C, x, y)) {
      const o = opt && opt.sail ? Object.assign({}, opt, { bump: (opt.bump || 0) + k }) : opt;
      // Skittles sends on whatever it hit; Domino Effect does so whenever monster meets monster
      const q = at(C, x, y), on1 = (opt && opt.chain || 0) + (q && u.side === 'e' && q.side === 'e' ? C.pw.domino || 0 : 0);
      doomed(C, on1 ? knocked([q]) : null, () => { collide(C, u, x, y, o); if (on1 && q && !q.dead) push(C, q, dx, dy, on1, { bump: opt && opt.bump }); });
      break;
    }
    u.x = x; u.y = y; k++;
    ev(C, 'slide', { id: u.id });
    if (!enter(C, u)) break;
  }
  return k;
}
// Push a group, front-runners first, so they don't trip over each other.
function pushAll(C, list, dx, dy, n, opt) {
  list = list.slice().sort((a, b) => (b.x * dx + b.y * dy) - (a.x * dx + a.y * dy));
  for (const u of list) push(C, u, dx, dy, n, opt);
}
// Run f with the deaths of us (a unit or a list) held back. Anything that hurts a unit and then pushes it goes through here:
// a kill never cancels the push, so the body still slams into whatever is behind it. C.hold: unit -> how it died, if it did.
function doomed(C, us, f) {
  const mine = [].concat(us).filter(u => u && !u.dead && !(C.hold && C.hold.has(u)));
  if (!mine.length) return f();
  const hold = C.hold = C.hold || new Map();
  for (const u of mine) hold.set(u, null);
  try { f(); } finally {
    const l = mine.map(u => [u, hold.get(u)]);
    for (const u of mine) hold.delete(u);
    if (!hold.size) C.hold = null;
    for (const [u, how] of l) if (how) die(C, u, how);
  }
}
Object.assign(UT, { push, pushAll, enter, collide, doomed });

// Tiles a unit can walk to: Map index -> previous index.
function reach(C, u, mv) {
  const prev = new Map([[ix(u.x, u.y), -1]]);
  let q = [[u.x, u.y]];
  const air = u.fly || u.leap;
  for (let s = 0; s < mv; s++) {
    const nq = [];
    for (const [x, y] of q) for (const [dx, dy] of DIRS) {
      const a = x + dx, b = y + dy;
      if (!on(a, b)) continue;
      const i = ix(a, b);
      if (prev.has(i)) continue;
      if (!air) {
        if (solid(C, a, b)) continue;
        if (u.side === 'e' && C.T[i] === WATER && !amph(u)) continue;
        const o = at(C, a, b);
        if (o && o.side !== u.side && !a1(u, 'shade')) continue;
      }
      prev.set(i, ix(x, y)); nq.push([a, b]);
    }
    q = nq;
  }
  const out = new Map();
  for (const [i, p] of prev) {
    const x = i % N, y = (i / N) | 0;
    if (x === u.x && y === u.y) continue;
    if (blocked(C, x, y)) continue;
    if (u.side === 'e' && C.T[i] === WATER && !u.fly && !amph(u)) continue;
    out.set(i, p);
  }
  out.prev = prev;
  return out;
}
UT.reach = reach;
UT.path = (r, i) => { const p = []; while (i !== -1 && i !== undefined) { p.unshift([i % N, (i / N) | 0]); i = r.prev.get(i); } return p; };
UT.moveOf = (C, u) => u.stuck ? 0 : Math.max(1, u.move + (C.pw.legs || 0) + (has(C, 'sprung') ? 1 : 0) + (has(C, 'fins') && C.T[ix(u.x, u.y)] === WATER ? 2 : 0) - (has(C, 'compass') ? 1 : 0) - C.hand.reduce((n, c) => n + (UT.CARDS[c.id].slow || 0), 0));
// In and Out: compares which divers were in water (inSea) before a walk, card or bottle with now.
const inSea = C => wardens(C).filter(u => C.T[ix(u.x, u.y)] === WATER).map(u => u.id);
function tideline(C, was) {
  if (!C.pw.inout || C.over) return;
  const now = inSea(C), out = wardens(C).find(u => was.includes(u.id) && !now.includes(u.id));
  if (!C.fl.wentIn && now.some(id => !was.includes(id))) { C.fl.wentIn = 1; draw(C, C.pw.inout); }
  if (!C.fl.cameOut && out) { C.fl.cameOut = 1; C.energy += C.pw.inout; ev(C, 'text', { x: out.x, y: out.y, s: `+${C.pw.inout} energy`, c: 'good' }); }
}
UT.moveWarden = (C, id, x, y) => {
  const u = byId(C, id), sea = inSea(C);
  if (!u || u.moved || C.over) return false;
  const r = reach(C, u, UT.moveOf(C, u));
  if (!r.has(ix(x, y))) return false;
  const ox = u.x, oy = u.y, path = UT.path(r, ix(x, y));
  u.x = x; u.y = y; u.moved = 1; C.actor = u.type;
  if (a2(u, 'kite') && !C.fl.tail) { C.fl.tail = 1; u.moved = 0; }
  ev(C, 'walk', { id, path });
  if (a2(u, 'wick')) for (const [a, b] of path.slice(0, -1)) ignite(C, a, b);
  if (a1(u, 'wick') && !C.fl.wick) { C.fl.wick = 1; if (!C.F[ix(ox, oy)]) ignite(C, ox, oy); }
  enter(C, u);
  if (a1(u, 'drifter') && !u.dead && C.T[ix(x, y)] === WATER) shieldUnit(C, u);
  if (a1(u, 'otter') && !u.dead && C.T[ix(x, y)] === WATER && !C.fl.otter) { C.fl.otter = 1; draw(C, 1); }
  tideline(C, sea);
  C.actor = null;
  duck(C);
  checkWin(C);
  return true;
};

// ---------- monsters' attacks
function ray(C, x, y, dx, dy, self) {
  let a = x + dx, b = y + dy;
  if (!on(a, b)) return null;
  for (;;) {
    const u = at(C, a, b);
    if (solid(C, a, b) || (u && u !== self)) return [a, b];
    if (!on(a + dx, b + dy)) return [a, b];
    a += dx; b += dy;
  }
}
UT.ray = ray;
// The tiles an attack covers if it went off right now (or from px, py).
function tilesOf(C, u, it, px, py) {
  const x = px === undefined ? u.x : px, y = py === undefined ? u.y : py;
  const { dx, dy } = it, out = [], add = (a, b) => { if (on(a, b)) out.push([a, b]); };
  switch (it.k) {
    case 'melee': add(x + dx, y + dy); break;
    case 'tee': add(x + dx, y + dy); add(x + dx + dy, y + dy + dx); add(x + dx - dy, y + dy - dx); break;
    case 'shot': case 'charge': case 'pull': { const r = ray(C, x, y, dx, dy, u); if (r) out.push(r); break; }
    case 'beam': for (let i = 1; i <= it.n; i++) add(x + dx * i, y + dy * i); break;
    case 'lob': case 'egg':
      if (!on(x + dx * it.dist, y + dy * it.dist)) break;
      add(x + dx * it.dist, y + dy * it.dist);
      if (it.splash) for (const [p, q] of DIRS) add(x + dx * it.dist + p, y + dy * it.dist + q);
      break;
    case 'burst': for (const [p, q] of DIRS) add(x + p, y + q); break;
    case 'burst8': for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) if (p || q) add(x + p, y + q); break;
    case 'cross':
      for (const [p, q] of DIRS) for (let i = 1; i <= (it.n || N); i++) {
        if (!on(x + p * i, y + q * i)) break;
        add(x + p * i, y + q * i);
        if (C.T[ix(x + p * i, y + q * i)] === ROCK) break;
      }
      break;
    case 'marks': for (const [a, b] of it.at) add(a, b); break;
    // ultimates: the whole row or column through it, a square around it, the ring beside it
    case 'trench': for (let i = 1; i < N; i++) { add(x + dx * i, y + dy * i); add(x - dx * i, y - dy * i); } break;
    case 'toll': for (let p = -it.r; p <= it.r; p++) for (let q = -it.r; q <= it.r; q++) if (p || q) add(x + p, y + q); break;
    case 'drag': for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) if (p || q) add(x + p, y + q); break;
  }
  return out;
}
UT.tilesOf = tilesOf;
// Who is still shoved by a blow that kills them: divers and monsters. Barrels, buoys and the boat go off or break where they stand.
const knocked = UT.knocked = l => l.filter(q => q && q.side !== 'o');
function attack(C, u) {
  const it = u.intent;
  if (!it || u.dead) return;
  const d = Math.max(0, (it.d || 0) - (u.burn ? C.pw.smoke || 0 : 0));
  if (it.d && !d) { ev(C, 'text', { x: u.x, y: u.y, s: 'Choking' }); return; }
  switch (it.k) {
    case 'charge': {
      // it skims over water, lands its hit, and only then sinks if it came to rest in the sea
      const from = [u.x, u.y];
      for (;;) {
        const p = u.x + it.dx, q = u.y + it.dy;
        if (!on(p, q) || blocked(C, p, q)) break;
        u.x = p; u.y = q;
      }
      ev(C, 'dash', { id: u.id, from });
      const tx = u.x + it.dx, ty = u.y + it.dy;
      if (on(tx, ty)) {
        const q = at(C, tx, ty);
        ev(C, 'swing', { id: u.id, x: tx, y: ty });
        doomed(C, knocked([q]), () => { hitTile(C, tx, ty, d, 'enemy', u); if (q && !q.dead) push(C, q, it.dx, it.dy, 1); });
      }
      if (!u.dead) enter(C, u);
      return;
    }
    case 'pull': {
      const r = ray(C, u.x, u.y, it.dx, it.dy, u);
      if (!r) return;
      ev(C, 'proj', { x: u.x, y: u.y, tx: r[0], ty: r[1], s: 'line' });
      const q = at(C, r[0], r[1]);
      if (q) {
        const g = dist(u, q) - 1;
        if (!q.heavy) push(C, q, -it.dx, -it.dy, g);
        if (!q.dead && !u.dead && dist(u, q) === 1) { ev(C, 'swing', { id: u.id, x: q.x, y: q.y }); hurt(C, q, d, 'enemy', u); }
      } else hitTile(C, r[0], r[1], d, 'enemy', u);
      return;
    }
    case 'egg': {
      const [t] = tilesOf(C, u, it);
      if (!t) return;
      ev(C, 'lob', { x: u.x, y: u.y, tx: t[0], ty: t[1], s: 'egg' });
      if (blocked(C, t[0], t[1])) hitTile(C, t[0], t[1], 1, 'enemy', u);
      else if (C.T[ix(t[0], t[1])] !== WATER) addUnit(C, 'egg', t[0], t[1], { sup: u.sup || 0 });
      return;
    }
    case 'ward': {
      const o = monsters(C).filter(q => q !== u && !q.shield && q.type !== 'egg').sort((a, b) => dist(a, u) - dist(b, u) || a.n - b.n);
      for (const q of o.slice(0, it.n || 1)) shieldUnit(C, q);
      return;
    }
    case 'trench': return trench(C, u, tilesOf(C, u, it));
    case 'drag':
      // nearest first, so nobody is stuck behind someone who is about to move; the slam follows below
      ev(C, 'whirl', { x: u.x, y: u.y });
      for (const q of wardens(C).sort((a, b) => dist(a, u) - dist(b, u) || a.slot - b.slot)) for (let i = 0; i < it.pull && !q.dead; i++) {
        const X = u.x - q.x, Y = u.y - q.y;
        if (Math.max(Math.abs(X), Math.abs(Y)) <= 1) break;
        const side = Math.abs(X) >= Math.abs(Y);
        if (!push(C, q, side ? Math.sign(X) : 0, side ? 0 : Math.sign(Y), 1)) break;
      }
      break;
    case 'call': {
      for (let i = 0; i < it.n; i++) { const t = freeSpot(C, u); if (t) addUnit(C, it.type, t[0], t[1], { sup: u.sup || 0 }); }
      return;
    }
  }
  const ts = tilesOf(C, u, it);
  if (!ts.length) return;
  if (it.k === 'shot') ev(C, 'proj', { x: u.x, y: u.y, tx: ts[0][0], ty: ts[0][1], s: it.s || 'spit' });
  else if (it.k === 'lob') ev(C, 'lob', { x: u.x, y: u.y, tx: ts[0][0], ty: ts[0][1], s: it.s || 'spine' });
  else if (it.k === 'beam' || it.k === 'cross') ev(C, 'beam', { x: u.x, y: u.y, tiles: ts, s: it.s });
  else if (it.k === 'marks' || it.k === 'drag') ev(C, 'slam', { id: u.id, tiles: ts });
  else if (it.k === 'toll') ev(C, 'toll', { id: u.id, tiles: ts });
  else if (it.k === 'burst' || it.k === 'burst8') ev(C, 'sting', { id: u.id, tiles: ts });
  else ev(C, 'swing', { id: u.id, x: u.x + it.dx, y: u.y + it.dy });
  if (it.slam) ev(C, 'slam', { id: u.id, tiles: ts });
  const hits = ts.map(([a, b]) => at(C, a, b));
  doomed(C, it.push ? knocked(hits) : null, () => {
    for (const [a, b] of ts) hitTile(C, a, b, d, 'enemy', u);
    if (it.push) for (const q of hits) if (q && !q.dead) {
      let dx = it.dx, dy = it.dy;
      if (!dx && !dy) { dx = Math.sign(q.x - u.x); dy = dx ? 0 : Math.sign(q.y - u.y); }
      push(C, q, dx, dy, it.push);
    }
  });
  if (it.give && !C.sim) { const [id, n, pile] = it.give; foist(C, id, pile, ts[0][0], ts[0][1], n); }
}
// The enemy adds a card to your 'draw' pile (somewhere random), 'discard' pile or 'hand', for this battle. x, y: the tile it comes from.
function foist(C, id, pile, x, y, n) {
  for (let i = 0; i < n; i++) {
    const c = { uid: C.nid++, id, up: 0 };
    if (pile === 'draw') C.draw.splice(UT.ri(C, C.draw.length + 1), 0, c); else C[pile].push(c);
  }
  ev(C, 'foist', { id, pile, x, y, n });
}
UT.attack = attack;
// Every tile a monster's attack line crosses or covers.
UT.aimLine = (C, u) => {
  const it = u.intent, ts = tilesOf(C, u, it), out = ts.slice();
  if ((it.dx || it.dy) && ts.length) { const [a, b] = ts[0], n = Math.abs(a - u.x) + Math.abs(b - u.y); for (let i = 1; i < n; i++) out.push([u.x + it.dx * i, u.y + it.dy * i]); }
  return out;
};
// What a monster's next attack leaves behind besides damage: 'card', 'status' or ''. A status only takes on a diver, so an attack
// that is about to land on anything else doesn't count; one aimed at empty ground does, as a warning.
UT.ill = (C, u) => {
  const it = u.intent;
  if (!it) return '';
  if (it.give) return 'card';
  if (!it.crack && !it.stuck) return '';
  const ts = tilesOf(C, u, it);
  return ts.some(([x, y]) => (at(C, x, y) || {}).side === 'w') || !ts.some(([x, y]) => blocked(C, x, y)) ? 'status' : '';
};
// Monsters that watch what you play. nags: each Skill puts that card in your draw pile. rages: each Skill or Power makes it hit
// 1 harder for good. Cards the monsters gave you don't count, so getting rid of one is safe.
function watched(C, d) {
  if (C.over || d.r === 'x' || (d.ty !== 'S' && d.ty !== 'P')) return;
  for (const m of monsters(C).sort((a, b) => a.n - b.n)) {
    const e = UT.E[m.type];
    if (e.nags && d.ty === 'S') foist(C, e.nags, 'draw', m.x, m.y, 1);
    if (e.rages) {
      m.rage = (m.rage || 0) + 1;
      if (m.intent && m.intent.d) m.intent = Object.assign({}, m.intent, { d: m.intent.d + 1 });
      ev(C, 'rage', { x: m.x, y: m.y, id: m.id, n: m.rage });
    }
  }
}
// The Dredger's ultimate: nothing in the line survives, Bubbled or not, and the line itself becomes sea.
function trench(C, u, ts) {
  ev(C, 'trench', { id: u.id, tiles: ts });
  for (const [x, y] of ts) {
    const q = at(C, x, y), i = ix(x, y);
    if (q) { const n = q.hp; q.shield = 0; q.hp = 0; ev(C, 'hit', { x, y, id: q.id, n, src: 'ult' }); die(C, q, 'ult'); }
    if (C.T[i] === HOUSE) { for (const j of grpOf(C, i)) C.SH[j] = 0; hurtHouse(C, x, y, C.H[i], null, 1); if (C.T[i] === HOUSE) continue; }
    C.T[i] = WATER; C.F[i] = 0; C.H[i] = 0; C.K[i] = 0;
  }
  C.spawns = C.spawns.filter(s => C.T[ix(s.x, s.y)] !== WATER);
  ev(C, 'flood', { tiles: ts.filter(([x, y]) => C.T[ix(x, y)] === WATER) });
}
// Turns until a boss uses its ultimate: turn 3, then every fourth turn after. 0 means this turn.
const ULT_FIRST = 3, ULT_EVERY = 4;
UT.ultIn = C => ((ULT_FIRST - C.turn) % ULT_EVERY + ULT_EVERY) % ULT_EVERY;
function freeSpot(C, u) {
  const c = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = ix(x, y);
    if (blocked(C, x, y) || C.T[i] === WATER || C.F[i] || C.spawns.some(s => s.x === x && s.y === y)) continue;
    c.push([x, y, Math.abs(x - u.x) + Math.abs(y - u.y)]);
  }
  if (!c.length) return null;
  c.sort((a, b) => a[2] - b[2]);
  return UT.pick(C, c.slice(0, 5));
}

function addUnit(C, type, x, y, extra) {
  const d = UT.E[type] || UT.W[type] || UT.O[type];
  const side = UT.E[type] ? 'e' : UT.W[type] ? 'w' : 'o';
  const u = Object.assign({
    id: C.nid++, type, side, x, y, hp: d.hp, max: d.hp, move: d.mv || 0,
    shield: 0, burn: 0, stun: 0, crack: 0, stuck: 0, moved: 0, armor: d.armor || 0,
    fly: d.fly ? 1 : 0, leap: d.leap ? 1 : 0, heavy: d.heavy ? 1 : 0, boom: d.boom || 0, boss: d.boss ? 1 : 0,
    intent: null
  }, extra);
  if (side === 'e') {
    const b = d.boss || d.elite ? C.bossHp || 0 : d.small ? 0 : C.tough || 0;
    // an elite's or boss's extra health is the storm's (bossHp)
    const s = !u.sup || d.boss || d.elite ? 0 : d.small ? 1 : 2;
    u.hp += b + s; u.max += b + s;
    if (u.sup && u.boom) u.boom++;
    u.n = C.enemyNo = (C.enemyNo || 0) + 1;
  }
  C.units.push(u);
  ev(C, 'spawn', { x, y, id: u.id, type });
  return u;
}
UT.addUnit = addUnit;

// ---------- planning: where each monster goes and what it threatens
function claimed(C) {
  const m = {};
  for (const u of monsters(C)) if (u.intent) for (const [a, b] of tilesOf(C, u, u.intent)) m[ix(a, b)] = (m[ix(a, b)] || 0) + (u.intent.d || 0);
  return m;
}
const envTiles = C => {
  const s = new Set();
  if (C.env && C.env.tiles) for (const [a, b] of C.env.tiles) s.add(ix(a, b));
  return s;
};
function templates(C, u) {
  const d = UT.E[u.type];
  const a = d.ult && !UT.ultIn(C) ? d.ult.atk : d.plan ? d.plan(C) : d.atks ? d.atks[(C.turn + u.n) % d.atks.length] : d.atk;
  const out = [];
  if (!a) return out;
  if (['burst', 'burst8', 'cross', 'ward', 'call', 'marks', 'toll', 'drag'].includes(a.k)) out.push(Object.assign({ dx: 0, dy: 0 }, a));
  else for (const [dx, dy] of a.k === 'trench' ? DIRS.slice(0, 2) : DIRS) {
    if (a.k === 'lob' || a.k === 'egg') for (let i = 2; i <= (a.max || 5); i++) out.push(Object.assign({ dx, dy, dist: i }, a));
    else out.push(Object.assign({ dx, dy }, a));
  }
  return out;
}
// How much a monster wants each thing it could hit, before up to 5 points of luck. A house (or a buoy) is worth as much as a diver:
// divers can walk out of the way, houses can't.
const WANT = { diver: 8, house: 8, boat: 14 };
function scoreAttack(C, u, it, x, y, claim) {
  let s = 0;
  if (it.k === 'ward' || it.k === 'call') {
    if (UT.E[u.type].hunts) return 0;
    // keep out of reach of the divers
    let near = 99; for (const w of wardens(C)) near = Math.min(near, Math.abs(w.x - x) + Math.abs(w.y - y));
    return 3 + Math.min(near, 6);
  }
  for (const [a, b] of tilesOf(C, u, it, x, y)) {
    const i = ix(a, b), q = at(C, a, b);
    if (it.k === 'egg') { s += blocked(C, a, b) || C.T[i] === WATER || C.F[i] || C.spawns.some(p => p.x === a && p.y === b) ? -9 : 4; continue; }
    if (q && q !== u) {
      // the boat draws more fire than anything else, until somebody already has it covered. A pull can't move it, so it has to be close.
      if (q.type === 'boat') s += it.k === 'pull' && Math.abs(a - x) + Math.abs(b - y) > 1 ? 0 : (claim[i] || 0) > (q.shield ? it.d : 0) ? 2 : WANT.boat - (q.shield ? 3 : 0);
      else if (q.side === 'w') s += WANT.diver + (q.hp <= it.d ? 1 : 0) - (q.shield ? 3 : 0) + (it.crack || it.stuck ? 3 : 0);   // no use on a house
      else if (q.side === 'e') s -= 8;
      // a buoy is as good as a house, until somebody already has it covered
      else s += q.type === 'buoy' && q.hp > (claim[i] || 0) ? WANT.house - (q.shield ? 2 : 0) : 1;
    } else if (C.T[i] === HOUSE) {
      const left = C.H[i] - (claim[i] || 0);
      s += left > 0 ? WANT.house + (Math.min(left, it.d) - 1) * 0.5 - (C.SH[i] ? 2 : 0) + (bldPer(C, i) - 1) : 1;
    }
  }
  if (it.k === 'charge') {
    let a = x, b = y;
    for (;;) {
      const p = a + it.dx, q = b + it.dy;
      if (!on(p, q) || solid(C, p, q) || (at(C, p, q) && at(C, p, q) !== u)) break;
      a = p; b = q;
    }
    // ending in the sea is fatal: an ordinary monster may trade itself for a good hit, an elite won't
    if (C.T[ix(a, b)] === WATER && !amph(u)) s -= s > 0 && !UT.E[u.type].elite ? 3 : 30;
  }
  return s;
}
function plan(C, u) {
  const d = UT.E[u.type];
  u.intent = null;
  if (!d.atk && !d.atks && !d.plan) return;
  const r = reach(C, u, u.stuck ? 0 : u.move), claim = claimed(C), env = envTiles(C);
  if (u.stuck) u.stuck--;
  const spots = [[u.x, u.y]];
  if (!u.sly) for (const i of r.keys()) spots.push([i % N, (i / N) | 0]);   // fresh from underground it strikes from where it came up
  const ts = templates(C, u), boat = C.units.find(q => q.type === 'boat');
  const houses = [];
  for (let k = 0; k < 64; k++) if (C.T[k] === HOUSE) houses.push([k % N, (k / N) | 0]);
  // a buoy out at sea draws only those that can get beside it
  for (const q of C.units) if (q.type === 'buoy' && (u.fly || amph(u) || DIRS.some(([a, b]) => on(q.x + a, q.y + b) && !solid(C, q.x + a, q.y + b) && C.T[ix(q.x + a, q.y + b)] !== WATER))) houses.push([q.x, q.y]);
  // the burning tiles it would step on, on its way to x, y
  const onFire = (x, y) => (u.fly || u.leap ? [[x, y]] : UT.path(r, ix(x, y))).filter(([a, b]) => (a !== u.x || b !== u.y) && C.F[ix(a, b)]);
  let best = null, bs = -1e9;
  for (const [x, y] of spots) {
    const i = ix(x, y);
    let base = 0;
    if (C.F[i] && !u.burn) base -= 12;
    // Hot Coals: they go round fire when they can, and never walk to their death in it
    if (C.pw.coals) { const n = onFire(x, y).length; base -= n * 3; if (!u.shield && n * (C.pw.coals + (u.crack ? 1 : 0)) >= u.hp) base -= 99; }
    if (env.has(i)) base -= 14;
    if (C.spawns.some(s => s.x === x && s.y === y)) base -= 6;
    let nh = 12;
    for (const [a, b] of houses) nh = Math.min(nh, Math.abs(a - x) + Math.abs(b - y));
    base -= nh * 0.15;
    if (boat) base -= (Math.abs(boat.x - x) + Math.abs(boat.y - y)) * 0.25;   // they drift towards a boat
    // a hunter closes in on the nearest diver or house, whatever it is about to do
    if (d.hunts) { let t = nh; for (const w of wardens(C)) t = Math.min(t, Math.abs(w.x - x) + Math.abs(w.y - y)); base -= t * 3; }
    // Standing next to the sea is dangerous; monsters have learned that a little.
    if (!u.fly && !amph(u)) for (const [p, q] of DIRS) if (on(x + p, y + q) && C.T[ix(x + p, y + q)] === WATER) base -= 0.1;
    for (const it of ts) {
      const s = base + scoreAttack(C, u, it, x, y, claim) + (u.sly ? strikes(C, u, it, x, y) * 1000 : UT.rnd(C) * 5);
      if (s > bs) { bs = s; best = [x, y, it]; }
    }
  }
  u.sly = 0;
  if (!best) return;
  const [x, y, it] = best;
  if (x !== u.x || y !== u.y) {
    const path = UT.path(r, ix(x, y)), hot = C.pw.coals ? onFire(x, y).filter(([a, b]) => a !== x || b !== y) : [];
    u.x = x; u.y = y;
    ev(C, 'walk', { id: u.id, path, hop: d.leap });
    for (const [a, b] of hot) singe(C, u, ix(a, b));
    if (u.dead || !enter(C, u)) return;
  }
  u.intent = Object.assign({}, it);
  if (u.intent.d) u.intent.d += (C.mean || 0) + (u.sup ? 1 : 0) + (u.rage || 0);
  if (u.sup && u.intent.crack) u.intent.crack++;
  if (u.sup && d.giveSup) u.intent.give = d.giveSup;
  ev(C, 'intent', { id: u.id });
}
UT.plan = plan; UT.claimed = claimed;

// The next wave (UT.wave in data.js): what it may spend depends on the threat still standing, leaving out the ones that just emerged.
// Whatever a wave over- or underspends is carried to the next (C.purse). Blocked burrows stay open until the last turn and don't
// shrink the wave, so blocking only buys time. CROWD caps monsters and open burrows together. A boss calls a wave every second turn.
const CROWD = 6;
const about = C => monsters(C).concat(C.under || []);   // one that is underground is still about
const standing = C => about(C).reduce((n, u) => n + UT.threatIn(u), 0);
// more: extra ones, on top (Dinner Bell)
function opening(C, threat, more) {
  const room = (C.boss ? 5 : CROWD) - about(C).length - C.spawns.length;
  let l = [];
  if (!C.boss || C.turn % 2 === 0) {
    C.purse = Math.max(-1, Math.min(.5, C.purse || 0)) + UT.wave(C.level || 3, C.turn, threat);
    [l, C.purse] = UT.buy(C, C.pool, C.purse, (C.turn - 1) * .5, Math.max(0, Math.min(4, room)));
  }
  while (more-- > 0 && l.length < room) l.push(UT.weighted(C, C.pool, p => p[1])[0]);
  return l;
}
// Few of the first monsters are Super, and more of each wave after.
const rollSup = (C, k) => C.sup && UT.rnd(C) < C.sup * k ? 1 : 0;
function markSpawns(C, l) {
  for (let k = 0; k < l.length; k++) {
    const c = [], env = envTiles(C);
    for (let y = 0; y < N; y++) for (let x = 3; x < N; x++) {
      const i = ix(x, y);
      if (C.T[i] !== GROUND || C.F[i] || blocked(C, x, y) || env.has(i) || C.spawns.some(s => s.x === x && s.y === y)) continue;
      c.push([x, y]);
    }
    if (!c.length) return;
    const [x, y] = UT.weighted(C, c, t => t[0] >= 5 ? 3 : 1);
    const s = { x, y, type: l[k], sup: rollSup(C, .6 + .2 * Math.min(5, C.turn)) };
    C.spawns.push(s); if (s.sup) C.purse = (C.purse || 0) - (UT.threatIn(s) - UT.E[s.type].t);
    ev(C, 'hole', { x, y, i: k });
  }
}
function rollEnv(C) {
  C.env = null;
  if (!C.weather) return;
  if (C.weather === 'gale') {
    const [dx, dy] = UT.pick(C, DIRS);
    C.env = { k: 'gale', dx, dy };
  } else {
    const c = [];
    for (let y = 0; y < N; y++) for (let x = 1; x < N; x++) {
      const i = ix(x, y), u = at(C, x, y);
      if (solid(C, x, y) || C.T[i] === WATER || C.spawns.some(s => s.x === x && s.y === y) || (u && u.boss)) continue;
      if (C.weather === 'tide' && !DIRS.some(([p, q]) => on(x + p, y + q) && C.T[ix(x + p, y + q)] === WATER)) continue;
      c.push([x, y]);
    }
    C.env = { k: C.weather, tiles: UT.shuffle(C, c).slice(0, C.weather === 'tide' ? 2 : 3) };
  }
  ev(C, 'env', {});
}
// Boss fights have no clock: they only end when the boss dies (or you do). Instead the sea comes in, one column at a time.
function risingTide(C) {
  if (!C.boss || C.turn < C.floodFrom) return;
  const col = N - 1 - (C.turn - C.floodFrom);
  if (col < 2) return;
  const tiles = [];
  for (let y = 0; y < N; y++) { const i = ix(col, y); if (C.T[i] !== WATER && !monsters(C).some(b => b.boss && Math.abs(b.x - col) + Math.abs(b.y - y) <= 1)) tiles.push([col, y]); }
  C.env = { k: 'tide', rise: 1, tiles };
  ev(C, 'env', {});
}
function doEnv(C) {
  const e = C.env;
  if (!e) return;
  if (e.k === 'lightning') for (const [x, y] of e.tiles) { ev(C, 'strike', { x, y }); hitTile(C, x, y, 3, 'env', null); }
  if (e.k === 'gale' && !C.still) { ev(C, 'gale', { dx: e.dx, dy: e.dy }); pushAll(C, C.units.filter(u => !u.heavy), e.dx, e.dy, 1); }
  if (e.k === 'tide') {
    for (const [x, y] of e.tiles) {
      const i = ix(x, y);
      if (C.T[i] === HOUSE) { C.SH[i] = 0; hurtHouse(C, x, y, C.H[i], null, 1); if (C.T[i] === HOUSE) continue; }
      C.T[i] = WATER; C.F[i] = 0; C.H[i] = 0;
    }
    ev(C, 'flood', { tiles: e.tiles });
    for (const [x, y] of e.tiles) { const u = at(C, x, y); if (u && !u.boss) enter(C, u); }
    C.spawns = C.spawns.filter(s => C.T[ix(s.x, s.y)] !== WATER);
  }
  C.env = null;
}

// The boat sails one tile along its river. It kills a monster in its way, and goes down with it unless it is Bubbled.
// Anything else in the way (a diver, a barrel) makes it wait. boatNext: what is ahead of it, or null at the end of the trip.
const boatOf = C => C.units.find(u => u.type === 'boat') || null;
UT.boatNext = C => {
  const b = boatOf(C), x = b && b.x + b.dx;
  if (!b || !on(x, b.y)) return null;
  const q = at(C, x, b.y);
  return { b, x, y: b.y, foe: q && q.side === 'e' ? q : null, wait: C.T[ix(x, b.y)] !== WATER || !!(q && q.side !== 'e') };
};
function sail(C) {
  const s = UT.boatNext(C);
  if (!s) return;
  const { b, x, y, foe } = s;
  if (s.wait) { ev(C, 'text', { x: b.x, y: b.y, s: 'Waiting' }); return; }
  if (foe) {
    const safe = b.shield, kill = u => { const n = u.hp; u.hp = 0; ev(C, 'hit', { x: u.x, y: u.y, id: u.id, n, src: 'ram' }); die(C, u, 'ram'); };
    ev(C, 'bump', { x: b.x, y: b.y, id: b.id, tx: x, ty: y });
    if (safe) { b.shield = 0; ev(C, 'unshield', { x: b.x, y: b.y, id: b.id }); }
    b.ram = 1; foe.shield = 0; kill(foe); b.ram = 0;   // ram: one Bubble covers the whole crash, a Puffer's blast included
    if (!safe) kill(b);
    if (!safe || C.over) return;
  }
  b.x = x;
  ev(C, 'sail', { id: b.id, x, y });
}

// ---------- phases
// Omens still in your hand as the turn ends do their worst, before anything else moves (fester in cards.js).
function fester(C) {
  C.bad = { energy: 0, draw: 0, holes: 0 };
  for (const c of C.hand) { const d = UT.CARDS[c.id]; if (d.fester && !C.over) { ev(C, 'fester', { card: c.id }); d.fester(C); } }
}
// Everything the player can foresee: fire, weather, attacks, emergence.
function resolve(C) {
  for (const u of C.units.slice()) if (u.burn && !u.dead) {
    const w = u.side === 'w';
    C.actor = u.lit || null; hurt(C, u, w ? 1 : UT.burnHit(C, u), 'burn'); C.actor = null;
    u.hot = (u.hot || 0) + 1;
  }
  duck(C);
  if (C.over) return;
  doEnv(C); duck(C);
  if (C.over) return;
  for (const u of monsters(C).sort((a, b) => a.n - b.n)) {
    if (u.dead) continue;
    if (u.stun) { ev(C, 'text', { x: u.x, y: u.y, s: 'Stunned' }); u.intent = null; u.stun = 0; continue; }
    if (u.intent) { ev(C, 'act', { id: u.id }); attack(C, u); u.intent = null; duck(C); }
    if (C.over) return;
  }
  if (!C.still) sail(C);
  duck(C);
  if (C.over) return;
  C.stood = standing(C);
  for (const s of C.spawns.slice()) {
    const q = at(C, s.x, s.y);
    if (q || solid(C, s.x, s.y)) {
      C.st.blocked++;
      ev(C, 'blocked', { x: s.x, y: s.y });
      const lim = q && q.side === 'w' && has(C, 'limpet');
      if (q && !lim) hurt(C, q, 1, 'spawn');
      if (lim) C.spawns = C.spawns.filter(z => z !== s);
    } else {
      C.spawns = C.spawns.filter(z => z !== s);
      const u = addUnit(C, s.type, s.x, s.y, { sup: s.sup || 0 });
      if (has(C, 'coal') && !C.fl.coal) { C.fl.coal = 1; burnUnit(C, u); }
    }
    if (C.over) return;
  }
  duck(C); surface(C);
}
// What the blinking health shows: the board as it stands now. The wind and the boat move things later, and how that
// turns out is a surprise. all: count them too, for the tests.
UT.forecast = (C, all) => {
  const D = UT.clone(C);
  D.sim = 1; D.still = all ? 0 : 1;
  if (!D.over) fester(D);
  if (!D.over) resolve(D);
  return D;
};

UT.endTurn = C => {
  if (C.over) return;
  fester(C);
  C.discard.push(...C.hand); C.hand = [];
  if (C.over) return;
  C.st.took = 0;
  C.fl.long = C.fl.theirs = 1;   // Longshoremen and the Ship's Manifest only watch your own turn
  const left = C.energy, all = () => C.units.concat(C.under || []), cracked = new Set(all().filter(u => u.crack).map(u => u.id)), held = new Set(wardens(C).filter(u => u.stuck).map(u => u.id));
  ev(C, 'enemyphase', {});
  resolve(C);
  if (C.over) return;
  for (const u of all()) if (cracked.has(u.id) && u.crack) u.crack--;   // whatever was first Cracked just now keeps it for your next turn
  for (const u of wardens(C)) if (held.has(u.id) && u.stuck) u.stuck--;
  for (let i = 0; i < 64; i++) if (C.F[i]) C.F[i]--;
  if (!C.boss && C.turn >= C.limit) { C.over = 'win'; C.held = 1; return; }
  C.turn++;
  if (C.boss && C.turn > 8) { C.mean++; C.rage = (C.rage || 0) + 1; }   // long boss fights get worse, so they end
  ev(C, 'newturn', { n: C.turn });
  // whatever came up at the end of the last turn would never act, so burrows held shut until now close for good
  if (!C.boss && C.turn >= C.limit) { const l = C.spawns; C.spawns = []; for (const s of l) ev(C, 'text', { x: s.x, y: s.y, s: 'Closed' }); }
  for (const u of monsters(C)) if (u.type === 'egg') {
    C.units = C.units.filter(q => q !== u);
    const f = addUnit(C, 'fry', u.x, u.y, { sup: u.sup || 0 }); f.burn = u.burn; f.hot = u.hot; f.lit = u.lit; f.crack = u.crack;
  }
  rollEnv(C); risingTide(C);
  const wave = !C.boss && C.turn >= C.limit ? [] : opening(C, C.stood, C.bad.holes);
  for (const u of monsters(C).sort((a, b) => a.n - b.n)) if (!u.dead) plan(C, u);
  markSpawns(C, wave);
  startTurn(C, left);
  duck(C);
  checkWin(C);
};
function startTurn(C, left) {
  const bad = C.bad || { energy: 0, draw: 0 };   // what omens held over from the last turn cost
  C.fl = {}; C.bad = null;
  const first = C.turn === 1, steam = Math.min(C.pw.headsteam || 0, C.st.took || 0);   // Head of Steam
  C.energy = Math.max(0, C.maxEnergy + (C.pw.capacitor ? left : 0) + (C.pw.steam || 0) + steam - bad.energy
    + (first && has(C, 'lantern') ? 1 : 0)
    + (has(C, 'gauge') && monsters(C).filter(u => u.burn).length >= 2 ? 1 : 0)
    + (up2(C, 'keeper') ? 1 : 0));
  for (const u of wardens(C)) {
    u.moved = 0;
    if (C.pw.lung || a2(u, 'drifter') || (a2(u, 'walrus') && C.T[ix(u.x, u.y)] === WATER)) shieldUnit(C, u);
    if (a2(u, 'anchor')) { C.actor = 'anchor'; for (const [p, q] of DIRS) { const m = at(C, u.x + p, u.y + q); if (m && m.side === 'e') hurt(C, m, 2, 'barb'); } C.actor = null; }
    if (u.hp < u.max && up2(C, 'rivet')) { u.hp++; ev(C, 'heal', { x: u.x, y: u.y, id: u.id, n: 1 }); }
    if (a1(u, 'walrus') && u.hp < u.max && C.T[ix(u.x, u.y)] === WATER) { u.hp++; ev(C, 'heal', { x: u.x, y: u.y, id: u.id, n: 1 }); }
  }
  ev(C, 'turn', { n: C.turn });
  let n = 4 + (has(C, 'goldglass') ? 1 : 0) - (has(C, 'crate') ? 1 : 0) + (first && has(C, 'tobacco') ? 2 : 0);
  if (up2(C, 'lineman')) n++;
  if (up2(C, 'jester')) n += Math.min(2, C.st.ff - (C.ffSeen || 0));
  if (!first && has(C, 'battery') && left === 0) n++;
  n += steam + Math.min(2, C.st.scrap || 0); C.st.scrap = 0;
  if (has(C, 'mirror') && C.st.ff > (C.ffSeen || 0)) { n++; C.energy++; }
  if (C.pw.applause && C.st.ff > (C.ffSeen || 0)) n += C.pw.applause;
  C.ffSeen = C.st.ff;
  draw(C, Math.max(1, n - bad.draw));
  if (has(C, 'boiler')) { const w = wardens(C).filter(u => !u.shield).sort((a, b) => a.hp - b.hp || a.slot - b.slot)[0]; if (w && C.turn % 2) shieldUnit(C, w); }
  for (const u of C.units.slice()) if (u.type === 'rod' && !u.dead) {
    const list = DIRS.map(([p, q]) => at(C, u.x + p, u.y + q)).filter(q => q && q.side === 'e');
    if (list.length) ev(C, 'shock', { tiles: [[u.x, u.y]].concat(list.map(q => [q.x, q.y])) });
    for (const q of list) hurt(C, q, 1 + (C.pw.tempest || 0), 'shock');
  }
  dawn(C);
  if (C.pw.night && !C.over) {
    const D = UT.forecast(C), danger = [], rest = [];
    for (let i = 0; i < 64; i++) if (C.T[i] === HOUSE && !C.SH[i]) (D.H[i] < C.H[i] ? danger : rest).push(i);
    const l = UT.shuffle(C, danger).concat(UT.shuffle(C, rest));
    for (const i of l.slice(0, C.pw.night)) shieldHouse(C, i % N, (i / N) | 0);
  }
}
// The boss powers that go off at the start of a turn, after the monsters have moved and aimed.
function dawn(C) {
  const on1 = (k, f) => { if (C.pw[k] && !C.over) { C.actor = whose(C, k); f(C.pw[k]); C.actor = null; } };
  on1('subsidence', n => UT.dig(C, beside(C, n, UT.canDig, q => q.side === 'e' && !q.fly && !q.heavy && !amph(q) ? 1 : 0)));
  const free = (_, x, y) => !blocked(C, x, y) && C.T[ix(x, y)] === GROUND && !C.F[ix(x, y)] && !C.spawns.some(s => s.x === x && s.y === y);
  on1('minefield', () => { const l = monsters(C); if (l.length) UT.moor(C, (x, y, foes) => foes - 9 * Math.min(...l.map(m => Math.abs(m.x - x) + Math.abs(m.y - y)))); });
  // barrels keep clear of divers and houses if they can
  on1('magazine', n => { for (const [x, y] of beside(C, n, free, q => q.side === 'e' ? 1 : friend(q) ? -5 : 0, -5)) addUnit(C, 'barrel', x, y); });
  on1('strings', n => { for (let i = 0; i < n; i++) puppet(C); });
  on1('hellmouth', () => { for (const m of monsters(C)) burnUnit(C, m); });
  on1('bloodwater', n => {
    for (const w of wardens(C)) if (C.T[ix(w.x, w.y)] === WATER && !C.over) {
      const m = monsters(C).sort((a, b) => dist(a, w) - dist(b, w) || a.hp - b.hp || a.n - b.n)[0];
      C.actor = w.type;
      if (m) { ev(C, 'proj', { x: w.x, y: w.y, tx: m.x, ty: m.y, s: 'spit' }); hurt(C, m, n, 'bite'); }
      if (w.hp < w.max) { w.hp++; ev(C, 'heal', { x: w.x, y: w.y, id: w.id, n: 1 }); }
    }
  });
  on1('thunderhead', n => { const m = monsters(C).sort((a, b) => b.hp - a.hp || a.n - b.n)[0]; if (m) UT.H.shock({ C, u: { x: m.x, y: m.y }, d: { ty: 'P' }, v: [] }, m.x, m.y, n, 'sky'); });
}
// Floats a buoy in the open water that scores best (worth: x, y, how many monsters are beside it). Ties are random.
// It never picks a tile the boat has yet to cross, which would hold the boat up.
UT.moor = (C, worth) => {
  const b = boatOf(C), l = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (C.T[ix(x, y)] === WATER && !at(C, x, y) && !(b && y === b.y && (x - b.x) * b.dx > 0))
    l.push([x, y, worth(x, y, DIRS.filter(([p, q]) => { const m = on(x + p, y + q) && at(C, x + p, y + q); return m && m.side === 'e'; }).length)]);
  const t = UT.shuffle(C, l).sort((p, q) => q[2] - p[2])[0];
  if (t) addUnit(C, 'buoy', t[0], t[1]);
};
// n tiles beside monsters that pass ok, those with the best neighbours first (worth: each one's value, house: a house's). Ties are random.
function beside(C, n, ok, worth, house) {
  const l = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (ok(C, x, y)) {
    const near = DIRS.filter(([a, b]) => on(x + a, y + b)).map(([a, b]) => at(C, x + a, y + b) || (C.T[ix(x + a, y + b)] === HOUSE ? 0 : null));
    if (near.some(q => q && q.side === 'e')) l.push([x, y, near.reduce((s, q) => s + (q ? worth(q) : q === 0 ? house || 0 : 0), 0)]);
  }
  return UT.shuffle(C, l).sort((a, b) => b[2] - a[2]).slice(0, n);
}
// Puppet Strings: turns the monster whose attack does the most good on another monster, hitting nothing of yours.
function puppet(C) {
  const at1 = (m, it) => { let foes = 0, ours = 0; for (const [x, y] of tilesOf(C, m, it)) { const q = at(C, x, y); if (q ? q.side === 'e' && q !== m : 0) foes++; else if (q ? friend(q) || q.type === 'buoy' : C.T[ix(x, y)] === HOUSE) ours++; } return { foes, ours }; };
  let best = null, bs = 0;
  for (const m of monsters(C)) {
    const it = m.intent;
    if (!it || m.boss || m.stun || !(it.dx || it.dy)) continue;
    const now = at1(m, it);
    if (now.foes && !now.ours) continue;
    for (const [dx, dy] of DIRS) {
      const i = Object.assign({}, it, { dx, dy }), r = at1(m, i), s = r.foes * 10 + now.ours * 12 + (i.d || 0) * 2;
      if (r.foes && !r.ours && s > bs) { bs = s; best = [m, i]; }
    }
  }
  if (best) { best[0].intent = best[1]; ev(C, 'turned', { id: best[0].id }); }
}
// Normal battles are won by holding out to the last turn; more monsters keep coming until then.
// An empty shore no longer ends the battle, but it is remembered (the Sweep bounty, Early Night).
function checkWin(C) {
  if (C.over || C.boss) return;
  if (!monsters(C).length && !(C.under || []).length && !C.routed) { C.routed = 1; C.routedAt = C.turn; }
}
UT.checkWin = checkWin;

function draw(C, n) {
  for (let k = 0; k < n; k++) {
    if (C.hand.length >= 10) return;
    if (!C.draw.length) {
      if (!C.discard.length) return;
      C.draw = UT.shuffle(C, C.discard); C.discard = [];
      ev(C, 'shuffle', {});
    }
    let c = C.draw.pop();
    if (UT.CARDS[c.id].returns) c = Object.assign({}, c, { drawn: (c.drawn || 0) + 1 });   // a new object: copies of the battle share the old one
    C.hand.push(c);
    C.revealed = (C.revealed || 0) + 1;   // the UI uses this to know when undo would leak information
  }
}
UT.drawCards = draw;

// ---------- cards
// A card's numbers as diver u would play it now: damage counts every bonus that doesn't depend on what gets hit.
// d.dmg, d.shk, d.rod and d.keg say which numbers are attack damage, a Shock, a rod's strike and a barrel's blast.
UT.shown = (C, c, u) => {
  const d = UT.CARDS[c.id], base = UT.val(c), v = base.slice(), hit = (l, n) => { for (const i of l || []) v[i] += n; };
  v.base = base;
  if (d.ty === 'A') {
    let n = H.own(C, u, c, u && (d.soaks || !d.moves && C.T[ix(u.x, u.y)] === WATER), u && (u.shield || d.bubbles), u && !d.moves && C.F[ix(u.x, u.y)]);
    if (u && a2(u, 'shade') && UT.tgOf(c).k === 'melee') n += 2;
    const two = u && a2(u, 'harpooner') && !C.fl.shot ? 2 : 1;
    // a 0 is an upgrade the plain card lacks, not a hit, unless the card counts up from it
    for (const i of d.dmg || []) if (v[i] || d.counts) v[i] = Math.max(0, v[i] + n) * two;
    for (const i of d.shk || []) v[i] = Math.max(0, v[i] + H.spark(C, u) + n) * two;
    if (d.tally) { const k = d.tally(C, base); v.now = k && Math.max(0, k + n) * two; }   // what it would deal right now
  }
  hit(d.rod, C.pw.tempest || 0);
  hit(d.keg, (C.pw.bigger || 0) + (up2(C, 'sapper') ? 2 : 0));
  return v;
};
UT.val = c => { const d = UT.CARDS[c.id], v = c.up && d.vu ? d.vu : d.v || []; return c.grow ? [v[0] + c.grow, ...v.slice(1)] : v; };
// what is printed on the card, and what this copy costs by now: drawn and played count its own discounts this battle
UT.listCost = c => { const d = UT.CARDS[c.id]; return c.up && d.cu !== undefined ? d.cu : d.c; };
UT.baseCost = c => { const n = UT.listCost(c); return n < 0 ? n : Math.max(0, n - (c.drawn || 0) - (c.played || 0)); };
UT.costOf = (C, c, u) => {
  let n = UT.baseCost(c);
  if (n < 0) return n;
  if (C && u && a1(u, 'keeper') && UT.CARDS[c.id].ty === 'S' && !C.fl.keeper) n--;
  if (C && u && UT.CARDS[c.id].ty === 'A' && C.T[ix(u.x, u.y)] === WATER) n -= C.pw.weightless || 0;
  if (C && u && knifed(C, c, u)) n--;
  if (C && u && (silent(C, c, u) || onHouse(C, c))) n = 0;
  return Math.max(0, n);
};
// Frogman's Silent Strike: the turn's first Attack of theirs from water that costs anything is free.
const silent = (C, c, u) => a2(u, 'frogman') && !C.fl.silent && UT.CARDS[c.id].ty === 'A' && UT.baseCost(c) > (C.pw.weightless || 0) && C.T[ix(u.x, u.y)] === WATER;
// Diver's Knife: the turn's first Attack from water that costs anything is 1 cheaper.
const knifed = (C, c, u) => has(C, 'knife') && !C.fl.knife && UT.CARDS[c.id].ty === 'A' && UT.baseCost(c) > (C.pw.weightless || 0) && C.T[ix(u.x, u.y)] === WATER;
// Free Jazz: the turn's first card that costs anything.
const onHouse = (C, c) => (C.pw.jazz || 0) > (C.fl.jazz || 0) && UT.baseCost(c) > 0;
// Attacks can be aimed at any tile in their pattern but your houses (a Shock can start from those too, see 'wire'), so they can be played with
// nothing to hit. strict gives the card's real need, for hints about what is worth playing.
const AIMED = new Set(['unit', 'strike', 'foe', 'other', 'wire', 'wirefoe']), aimCache = new WeakMap();
UT.tgOf = (c, strict) => {
  const d = UT.CARDS[c.id], tg = (c.up && d.tgu) || d.tg;
  if (strict || d.ty !== 'A' || !tg || !AIMED.has(tg.need)) return tg;
  let a = aimCache.get(tg); if (!a) aimCache.set(tg, a = Object.assign({}, tg, { need: tg.need.startsWith('wire') ? 'any' : 'aim' }));
  return a;
};
// Lobbed Attacks: what Mortar, Walking Fire and Fire for Effect look at.
UT.isLob = c => UT.CARDS[c.id].ty === 'A' && UT.tgOf(c).k === 'lob';
UT.exhausts = c => { const d = UT.CARDS[c.id]; return c.up && d.xu !== undefined ? d.xu : !!d.x; };
UT.canPlay = (C, c, u) => {
  const d = UT.CARDS[c.id];
  if (!u || u.dead || C.over || d.c < 0) return false;
  if (UT.costOf(C, c, u) > C.energy) return false;
  if ((d.ty === 'A' || d.dry) && UT.sunk(C, u)) return false;
  return !d.need || d.need(C, u);
};
UT.sunk = (C, u) => C.T[ix(u.x, u.y)] === WATER && !u.fly && !amph(u) && !has(C, 'cork');
// Every legal target of a card or bottle for a given diver: {x, y, dx, dy}
UT.targets = (C, u, tg) => {
  const out = [];
  const ok = (x, y) => {
    const q = at(C, x, y), t = C.T[ix(x, y)];
    switch (tg.need) {
      case 'unit': return !!q;
      case 'foe': return !!q && q.side === 'e';
      case 'acts': return !!q && q.side === 'e' && !!q.intent && !q.stun;
      case 'turns': return !!q && q.side === 'e' && !!q.intent && !!(q.intent.dx || q.intent.dy) && !q.boss;
      case 'other': return !!q && q !== u && !q.heavy;
      case 'ally': return !!q && q.side === 'w';
      case 'hurt': return !!q && q.side === 'w' && q.hp < q.max;
      case 'guard': return q ? friend(q) && !q.shield : t === HOUSE && !C.SH[ix(x, y)];
      case 'empty': return !q && !solid(C, x, y) && t !== WATER;
      case 'dig': return !q && !solid(C, x, y) && t !== WATER && !C.spawns.some(s => s.x === x && s.y === y);
      case 'water': return !q && t === WATER;
      case 'barrel': return !!q && q.type === 'barrel';
      case 'land': return !q && !solid(C, x, y);
      case 'hole': return !q && C.spawns.some(s => s.x === x && s.y === y);
      case 'tile': return t !== HOUSE && t !== ROCK;
      case 'light': return !!q && q.side === 'e' && !q.heavy;
      case 'strike': return q ? true : t === ROCK;
      // what a Shock can start from: anyone (wirefoe: any monster), a house or a rock
      case 'wire': return !!q || solid(C, x, y);
      case 'wirefoe': return q ? q.side === 'e' : solid(C, x, y);
      case 'aim': return !!q || t !== HOUSE;
      default: return true;
    }
  };
  switch (tg.k) {
    case 'self': out.push({ x: u.x, y: u.y, dx: 0, dy: 0 }); break;
    case 'melee': for (const [dx, dy] of DIRS) if (on(u.x + dx, u.y + dy) && ok(u.x + dx, u.y + dy)) out.push({ x: u.x + dx, y: u.y + dy, dx, dy }); break;
    case 'line': for (const [dx, dy] of DIRS) { const r = ray(C, u.x, u.y, dx, dy, u); if (r && ok(r[0], r[1])) out.push({ x: r[0], y: r[1], dx, dy }); } break;
    case 'lob': for (const [dx, dy] of DIRS) for (let i = 2; i < N; i++) { const x = u.x + dx * i, y = u.y + dy * i; if (on(x, y) && ok(x, y)) out.push({ x, y, dx, dy }); } break;
    case 'dir': for (const [dx, dy] of DIRS) { const x = u.x + dx, y = u.y + dy; if (on(x, y) && (!tg.open || !blocked(C, x, y))) out.push({ x, y, dx, dy }); } break;
    case 'near': for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.abs(x - u.x) + Math.abs(y - u.y) <= tg.r + (a1(u, 'mimic') ? 2 : 0) && ok(x, y)) out.push({ x, y, dx: Math.sign(x - u.x), dy: Math.sign(y - u.y) }); break;
  }
  return out;
};
UT.play = (C, uid, userId, t) => {
  const i = C.hand.findIndex(c => c.uid === uid);
  if (i < 0) return false;
  let c = C.hand[i];
  const d = UT.CARDS[c.id], u = byId(C, userId);
  if (!UT.canPlay(C, c, u)) return false;
  const tt = UT.targets(C, u, UT.tgOf(c)).find(q => q.x === t.x && q.y === t.y);
  if (!tt) return false;
  C.energy -= UT.costOf(C, c, u);
  if (onHouse(C, c)) C.fl.jazz = (C.fl.jazz || 0) + 1;
  if (silent(C, c, u)) C.fl.silent = 1; else if (knifed(C, c, u)) C.fl.knife = 1;
  if (a1(u, 'keeper') && d.ty === 'S') C.fl.keeper = 1;
  C.hand.splice(i, 1);
  C.actor = u.type;
  const sea = inSea(C), beat = C.pw.offbeat || 0, wall = C.pw.wallsound || 0, lobbed = UT.isLob(c);
  // Mimic's first Attack and Piper's first Skill each turn come back, unless the card is Spent
  const again = !UT.exhausts(c) && !C.fl.again && ((a2(u, 'mimic') && d.ty === 'A') || (a2(u, 'piper') && d.ty === 'S'));
  if (again) C.fl.again = 1;
  const echo = C.fl.echo && c.id !== 'echo' && (d.ty === 'A' || d.ty === 'S');
  if (echo) C.fl.echo = 0;
  ev(C, 'play', { id: u.id, card: c.id, uid: c.uid, ty: d.ty, tx: tt.x, ty2: tt.y });
  const swept = C.st.swept;
  // an attack aimed at a tile its effect has no use for misses: paid for and played, but it does nothing
  const hits = d.ty !== 'A' || UT.targets(C, u, UT.tgOf(c, true)).some(q => q.x === tt.x && q.y === tt.y);
  const K = { C, u, t: tt, v: UT.val(c), up: c.up, card: c, d };
  if (d.ty === 'A' && a2(u, 'harpooner') && !C.fl.shot) { C.fl.shot = 1; K.twice = 1; }
  // Mortar's Big Shells: who stood beside the target before the card threw anyone about
  const beside = hits && d.ty === 'A' && a2(u, 'mortar') && lobbed ? DIRS.map(([p, q]) => at(C, tt.x + p, tt.y + q)).filter(m => m && m.side === 'e') : [];
  if (hits) d.f(K);
  else ev(C, 'text', { x: tt.x, y: tt.y, s: 'Miss' });
  if (lobbed && C.fl.effect) { C.fl.effect--; if (hits && !C.over && !u.dead) d.f(K); }   // Fire for Effect
  if (lobbed && hits && (C.pw.bombardment || 0) > (C.fl.lobs || 0) && !C.over && !u.dead) d.f(K);
  for (const m of beside) if (!m.dead) hurt(C, m, 1, 'atk');
  C.fl.cards = (C.fl.cards || 0) + 1;
  C.st.cards++;
  C.st.most = Math.max(C.st.most, C.fl.cards);
  if (d.ty === 'A') {
    C.fl.atk = (C.fl.atk || 0) + 1; C.fl.sheet = 0; C.fl.last = c.uid;
    C.st.plays = Object.assign({}, C.st.plays, { [c.id]: played(C, c) + 1 });   // a new object: copies of the battle share the old one
  }
  if (lobbed) C.fl.lobs = (C.fl.lobs || 0) + 1;
  if (beat && UT.baseCost(c) === 0) {
    const m = monsters(C).sort((a, b) => dist(a, u) - dist(b, u) || a.hp - b.hp || a.n - b.n)[0];
    if (m) { ev(C, 'proj', { x: u.x, y: u.y, tx: m.x, ty: m.y, s: 'spark' }); hurt(C, m, beat, 'beat'); }
  }
  if (wall && C.fl.cards % 3 === 0) { ev(C, 'ring', { x: u.x, y: u.y }); for (const m of monsters(C)) hurt(C, m, wall, 'beat'); }
  if (has(C, 'sheet') && UT.baseCost(c) === 0) C.fl.sheet = (C.fl.sheet || 0) + 1;
  if (a1(u, 'lineman') && UT.baseCost(c) === 0 && !C.fl.line) { C.fl.line = 1; draw(C, 1); }
  if (a2(u, 'selkie') && C.st.swept > swept && !C.fl.siren) { C.fl.siren = 1; C.energy += 2; ev(C, 'text', { x: u.x, y: u.y, s: '+2 energy', c: 'good' }); }
  if (a1(u, 'sluice') && C.st.swept > swept && !C.fl.sluice) { C.fl.sluice = 1; draw(C, 2); }
  if (a1(u, 'piper') && d.ty === 'S' && !C.fl.piper) { C.fl.piper = 1; draw(C, 1); }
  if (a1(u, 'bugler') && !C.fl.bugle) { C.fl.bugle = 1; shieldUnit(C, u); }
  if (a1(u, 'rivet') && d.ty === 'S' && !C.fl.rivet) {
    const w = wardens(C).filter(q => q.hp < q.max).sort((a, b) => a.hp - a.max - b.hp + b.max)[0];
    if (w) { C.fl.rivet = 1; w.hp++; ev(C, 'heal', { x: w.x, y: w.y, id: w.id, n: 1 }); }
  }
  if (C.fl.cards === 4 && up2(C, 'drummer')) { C.energy++; draw(C, 2); ev(C, 'text', { x: u.x, y: u.y, s: '+1 energy', c: 'good' }); }
  if (C.fl.cards === 3 && up1(C, 'drummer')) { C.energy++; ev(C, 'text', { x: u.x, y: u.y, s: '+1 energy', c: 'good' }); }
  if (C.fl.cards === 4 && has(C, 'metronome')) draw(C, 2);
  if (C.fl.cards === 5 && has(C, 'baton')) for (const w of wardens(C)) shieldUnit(C, w);
  if (C.fl.cards === 5 && C.pw.setlist) { C.energy += C.pw.setlist; draw(C, C.pw.setlist); }
  if (has(C, 'tally') && C.st.cards % 6 === 0) C.energy++;
  if (d.practised) c = Object.assign({}, c, { played: (c.played || 0) + 1 });
  if (K.grow) { c = Object.assign({}, c, { grow: (c.grow || 0) + K.grow }); ev(C, 'text', { x: u.x, y: u.y, s: `+${K.grow} damage for good`, c: 'good' }); }
  if (d.ty === 'P') C.exhaust.push(c);
  // it lands in the discard pile and comes straight back out, so it can be followed (B.onEcho in ui.js)
  else if (echo || again || K.back) { C.discard.push(c); ev(C, 'echo', { card: c }); C.discard.pop(); C.hand.push(c); }
  else if (UT.exhausts(c)) C.exhaust.push(c);
  else C.discard.push(c);
  watched(C, d);
  tideline(C, sea);
  C.actor = null;
  duck(C);
  checkWin(C);
  return true;
};
UT.useBottle = (C, id, userId, t) => {
  const d = UT.BOTTLES[id], u = byId(C, userId) || wardens(C)[0];
  if (!u || C.over) return false;
  const tt = UT.targets(C, u, d.tg).find(q => q.x === t.x && q.y === t.y);
  if (!tt) return false;
  ev(C, 'play', { id: u.id, card: id, ty: 'B', tx: tt.x, ty2: tt.y });
  const sea = inSea(C);
  C.actor = u.type; d.f({ C, u, t: tt, v: [], card: null, d }); tideline(C, sea); C.actor = null;
  duck(C);
  checkWin(C);
  return true;
};

// How often an Attack like this one has been played this battle, copies included (Earworm).
const played = (C, c) => (C.st.plays || {})[c.id] || 0;
const nearSea = (C, x, y) => [[0, 0], ...DIRS].some(([a, b]) => on(x + a, y + b) && C.T[ix(x + a, y + b)] === WATER);
// Helpers the card list uses. K = {C, u (diver), t (target), v (numbers)}
const H = UT.H = {
  // What an Attack deals on top of its number whatever it hits. Also what the cards in hand show (UT.shown).
  own(C, u, card, wet, bubble, hot) {
    let n = (C.fl.loud || 0) + (C.fl.sheet || 0) - C.hand.reduce((k, c) => k + (UT.CARDS[c.id].blind || 0), 0);
    if (has(C, 'whet') && !C.fl.atk) n++;
    if (up2(C, 'bugler') && !C.fl.atk) n += 2;
    if (card && UT.isLob(card)) n += (u && a1(u, 'mortar') ? 1 : 0) + (C.pw.walkfire || 0) * (C.fl.lobs || 0);
    if (card && C.pw.earworm) n += C.pw.earworm * played(C, card);
    if (u && a1(u, 'frogman') && wet) n++;
    if (wet) n += C.pw.pressure || 0;
    if (bubble) n += C.pw.fists || 0;
    if (hot) n += C.pw.salamander || 0;
    return n;
  },
  // What the next Shock deals on top of its number.
  spark: (C, u) => (C.fl.prime || 0) + (C.pw.tempest || 0) + (u && a2(u, 'dynamo') && !C.fl.live ? 2 : 0) + (has(C, 'coil') && !C.fl.coil ? 1 : 0),
  atk(K, x, y, n, src) {
    const { C, u } = K, q = at(C, x, y);
    if (K.d.ty === 'A') {
      n += H.own(C, u, K.card, C.T[ix(u.x, u.y)] === WATER, u.shield, C.F[ix(u.x, u.y)]);
      if (a1(u, 'harpooner') && Math.abs(x - u.x) + Math.abs(y - u.y) >= 3) n++;
      if (a2(u, 'shade') && Math.abs(x - u.x) + Math.abs(y - u.y) === 1) n += 2;
      if (a2(u, 'sluice') && q && nearSea(C, x, y)) n += 2;
      if (a1(u, 'stoker') && q && q.burn) n++;
      if (has(C, 'whirl') && q && q.side === 'e' && nearSea(C, x, y)) n++;
      n = Math.max(0, n);
      if (K.twice) n *= 2;
    }
    const r = hitTile(C, x, y, n, src || 'atk', null, { house: false });
    if (K.d.ty === 'A' && a2(u, 'stoker') && q && q.side === 'e' && !q.dead) burnUnit(C, q);
    return r;
  },
  push(K, q, dx, dy, n, o) {
    const { C, u } = K;
    if (!q || q.dead || n <= 0) return 0;
    const opt = Object.assign({}, o);
    n += UT.further(u);
    // Jettison: the first card to push something uses up everything that was saved
    if (C.st.hands && !q.heavy) { K.hands = (K.hands || 0) + C.st.hands; C.st.hands = 0; }
    if (K.hands) { n += 2 * K.hands; opt.bump = (opt.bump || 0) + K.hands; }
    if (a1(u, 'selkie') && DIRS.some(([a, b]) => on(q.x + a, q.y + b) && C.T[ix(q.x + a, q.y + b)] === WATER)) n++;
    if (UT.bumps(u)) opt.bump = (opt.bump || 0) + UT.bumps(u);
    const k = push(C, q, dx, dy, n, opt);
    if (k && a2(u, 'bellows') && q.side === 'e') burnUnit(C, q);
    return k;
  },
  // Hits a tile and everything chained to it edge to edge: units, houses and rocks all pass it on, except the diver using it.
  // Returns how many monsters it reached. how 'foes': it still travels through everything, but only monsters are hurt.
  // 'sky': the same, falling on x, y with no card or diver behind it, so it doesn't use up bonuses for the next Shock.
  shock(K, x, y, n, how) {
    const { C, u } = K, s = at(C, x, y), tempest = C.pw.tempest || 0, sky = how === 'sky', spare = sky || how === 'foes';
    if (!sky) n = H.charge(K, n) - tempest;
    if (!s && !(on(x, y) && solid(C, x, y))) { H.atk(K, x, y, n, 'shock'); return 0; }
    const tiles = [[x, y]], from = [0, 0], seen = s ? [s] : [], walls = [], rock = (a, b) => C.T[ix(a, b)] === ROCK;
    // it goes through houses, but a rock takes 1 and ends it there. from: which tile each one was reached from, for the lightning
    for (let i = 0; i < tiles.length; i++) if (!rock(...tiles[i])) for (const [dx, dy] of DIRS) {
      let p = tiles[i][0] + dx, r = tiles[i][1] + dy;
      // Superconductor carries it over an empty tile
      for (let gap = C.pw.superconductor || 0; gap > 0 && on(p, r) && !blocked(C, p, r); gap--) { p += dx; r += dy; }
      if (!on(p, r) || tiles.some(([e, f]) => e === p && f === r)) continue;
      const b = at(C, p, r);
      if (b === u || (!b && !solid(C, p, r))) continue;
      tiles.push([p, r]); from.push(i + 1); if (b) seen.push(b);
    }
    // a big landmark is hit once, however many of its tiles are reached
    for (const [p, r] of tiles) if (solid(C, p, r) && (!spare || (p === x && r === y && rock(p, r))) && !walls.some(([e, f]) => grpOf(C, ix(e, f)).includes(ix(p, r)))) walls.push([p, r]);
    if (sky) ev(C, 'strike', { x, y });
    if (!sky) ev(C, 'shock', { tiles: [[u.x, u.y]].concat(tiles), from });
    else if (tiles.length > 1) ev(C, 'shock', { tiles, from: from.slice(1).map(j => j - 1) });
    const foes = seen.filter(a => a.side === 'e').length;
    n += tempest;
    // Dynamo can't be hurt by it, and still gets energy from it
    for (const a of seen) if (!a.dead && (!spare || a.side === 'e' || a1(a, 'dynamo'))) H.atk(K, a.x, a.y, n, 'shock');
    for (const [p, r] of walls) if (C.T[ix(p, r)] !== HOUSE || !has(C, 'stake')) hitTile(C, p, r, rock(p, r) ? 1 : n, 'shock', null);
    H.earth(K, foes);
    return foes;
  },
  // What a Shock of n really deals, using up anything that waits for the next Shock.
  charge(K, n) {
    const { C, u } = K;
    n += H.spark(C, u);
    C.fl.prime = 0; C.fl.coil = 1; if (a2(u, 'dynamo')) C.fl.live = 1;
    return n;
  },
  // What a Shock pays back for the number of monsters it reached.
  earth(K, foes) {
    const { C } = K;
    if (has(C, 'wire') && foes >= 3 && !C.fl.wire) { C.fl.wire = 1; C.energy++; }
    if (C.pw.grid && foes >= 2) draw(C, C.pw.grid);
  }
};

// ---------- board and battle setup
// How many separate pieces these land tiles make.
function banks(land) {
  const left = new Set(land); let n = 0;
  while (left.size) {
    const q = [left.values().next().value]; left.delete(q[0]); n++;
    while (q.length) { const i = q.pop(), x = i % N, y = (i / N) | 0; for (const [dx, dy] of DIRS) { const j = ix(x + dx, y + dy); if (on(x + dx, y + dy) && left.delete(j)) q.push(j); } }
  }
  return n;
}
UT.makeBoard = (C, o) => {
  for (let tries = 0; tries < 4000; tries++) {
    for (const k of ['T', 'H', 'F', 'SH', 'K']) C[k] = Array(64).fill(0);
    const set = (x, y, t, h) => { const i = ix(x, y); C.T[i] = t; C.H[i] = h || 0; C.K[i] = UT.ri(C, 4); };
    // the sea: one ragged coastline, plus a pool or two
    const side = UT.ri(C, 3);   // 0 far end, 1 and 2 the flanks
    // the boat's river: a straight line of water from edge to edge, with less sea and fewer pools to make up for it
    const river = o.river ? 3 + UT.ri(C, 2) : -1;
    let depth = 1;
    for (let k = 0; k < N; k++) {
      depth = Math.max(0, Math.min(o.river ? 1 : 2, depth + UT.ri(C, 3) - 1));
      for (let d = 0; d < depth; d++) {
        if (side === 0) set(N - 1 - d, k, WATER);
        else if (k > 1 || d === 0) set(k, side === 1 ? d : N - 1 - d, WATER);
      }
    }
    for (let p = 0, n = (o.river ? 0 : 2) + UT.ri(C, 2) + (o.wet || 0); p < n; p++) {
      let x = 2 + UT.ri(C, 5), y = 1 + UT.ri(C, 6);
      for (let k = 0, len = 1 + UT.ri(C, 3); k < len; k++) { if (on(x, y)) set(x, y, WATER); if (UT.ri(C, 2)) x++; else y += UT.ri(C, 2) ? 1 : -1; }
    }
    if (o.river) {
      for (let x = 0; x < N; x++) set(x, river, WATER);
      let clear = true;   // nothing blurs its banks, except where it meets the sea
      for (let x = 0; x < N - 1; x++) if (C.T[ix(x, river - 1)] === WATER || C.T[ix(x, river + 1)] === WATER) clear = false;
      if (!clear) continue;
    }
    for (let k = 0, n = 2 + UT.ri(C, 3); k < n; k++) { const x = 1 + UT.ri(C, 7), y = UT.ri(C, 8); if (C.T[ix(x, y)] === GROUND) set(x, y, ROCK, 2); }
    for (let k = 0, n = 3 + UT.ri(C, 4); k < n; k++) { const x = 1 + UT.ri(C, 7), y = UT.ri(C, 8); if (C.T[ix(x, y)] === GROUND) set(x, y, REEDS); }
    // tall: how many are boarding houses, which take two hits and are worth 2 Beacon
    let left = o.houses, guard = 0; const tall = Math.floor((left + 1) / 4) + 1;
    while (left > 0 && guard++ < 200) {
      let a = UT.ri(C, 5), b = UT.ri(C, 8);
      for (let k = 0, size = 1 + UT.ri(C, 3); k < size && left > 0; k++) {
        if (on(a, b) && a <= 4 && (C.T[ix(a, b)] === GROUND || C.T[ix(a, b)] === REEDS)) { set(a, b, HOUSE, left % 2 === 0 && left <= 2 * tall ? 2 : 1); left--; }
        if (UT.ri(C, 2)) a++; else b++;
      }
    }
    if (left) continue;
    if (o.big) {
      const spots = [];
      // only the top and left corners of the screen: anywhere else it hides the tiles behind it
      for (const [a, b] of [[0, 0], [0, N - 2]]) { const t = [ix(a, b), ix(a + 1, b), ix(a, b + 1), ix(a + 1, b + 1)]; if (t.every(i => C.T[i] === GROUND || C.T[i] === REEDS)) spots.push(t); }
      if (!spots.length) continue;
      o.bigAt = UT.pick(C, spots);
      for (const i of o.bigAt) { C.T[i] = HOUSE; C.H[i] = o.big; C.K[i] = 0; }
    }
    const land = [];
    for (let i = 0; i < 64; i++) if (C.T[i] === GROUND || C.T[i] === REEDS) land.push(i);
    const starts = land.filter(i => i % N >= 1 && i % N <= 3 && C.T[i] === GROUND), far = land.filter(i => i % N >= 5);
    if (starts.length < 6 || far.length < 12) continue;
    // everywhere has to be reachable: all the land on foot, and no water shut in behind houses and rocks
    const reach = ok => {
      const seen = new Set([starts[0]]), q = [starts[0]];
      while (q.length) {
        const i = q.pop(), x = i % N, y = (i / N) | 0;
        for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy, j = ix(a, b); if (on(a, b) && !seen.has(j) && ok(C.T[j])) { seen.add(j); q.push(j); } }
      }
      return seen.size;
    };
    // a river splits the land into its two banks, and divers wade across: then each bank has to be in one piece
    if (o.river ? banks(land) !== 2 : reach(t => t === GROUND || t === REEDS) < land.length) continue;
    if ( reach(t => t !== HOUSE && t !== ROCK) < C.T.filter(t => t !== HOUSE && t !== ROCK).length) continue;
    const water = C.T.filter(t => t === WATER).length;
    if (o.river) o.riverAt = river;
    else if (water < 9 + (o.wet ? 4 : 0) || water > 19 + (o.wet ? 3 : 0)) continue;
    return starts;
  }
  throw new Error('no board');
};

// o: {seed, crew:[types], deck, relics, beacon, maxBeacon,
//     enc:{kind, start, pool, level, limit, boss, weather, houses, tough, mean, bossHp}}
UT.newCombat = o => {
  const e = o.enc;
  const C = {
    rng: o.seed | 0, nid: 1, turn: 1, limit: e.limit || 5, boss: e.boss ? 1 : 0, floodFrom: e.floodFrom || 5,
    units: [], xp: {}, actor: null, spawns: [], under: [], hand: [], draw: [], discard: [], exhaust: [], pw: {}, fl: {},
    st: { kills: 0, swept: 0, bumpKills: 0, ff: 0, blocked: 0, house: 0, wardHurt: 0, cards: 0, most: 0, pearls: 0, tar: 0 },
    fallen: [], relics: o.relics.slice(), beacon: o.beacon, maxBeacon: o.maxBeacon,
    maxEnergy: 3 + ['flag', 'compass', 'idol', 'crate'].filter(r => o.relics.includes(r)).length,
    energy: 0, pool: e.pool, level: e.level, purse: 0, weather: e.weather || null, env: null,
    tough: e.tough || 0, mean: e.mean || 0, bossHp: e.bossHp || 0, sup: e.sup || 0, over: null, log: null, kind: e.kind
  };
  const bd = e.bld && UT.BLD[e.bld], bo = { houses: (e.houses || 6) - (bd && bd.big ? 1 : 0), wet: (e.wet || 0) + (has(C, 'pump') ? 2 : 0), big: bd && bd.big ? bd.hp : 0, river: e.boat ? 1 : 0 };
  const starts = UT.shuffle(C, UT.makeBoard(C, bo));
  // a big landmark was laid on its own 2x2 block; a small one takes a cottage's place, the dry dock by the water
  if (bo.bigAt) C.bld = { id: e.bld, i: bo.bigAt[0], tiles: bo.bigAt };
  else if (bd) {
    const hs = [], wet = [];
    for (let i = 0; i < 64; i++) if (C.T[i] === HOUSE && C.H[i] === 1) { hs.push(i); if (DIRS.some(([dx, dy]) => on(i % N + dx, ((i / N) | 0) + dy) && C.T[ix(i % N + dx, ((i / N) | 0) + dy)] === WATER)) wet.push(i); }
    const i = UT.pick(C, e.bld === 'drydock' && wet.length ? wet : hs);
    C.H[i] = UT.BLD[e.bld].hp; C.bld = { id: e.bld, i };
  }
  // the boat sets out either way along its river, just far enough in to reach the end on the last turn
  if (e.boat) { const dx = UT.ri(C, 2) ? 1 : -1, s = Math.max(0, N - 1 - C.limit); addUnit(C, 'boat', dx > 0 ? s : N - 1 - s, bo.riverAt, { dx }); }
  // divers land on the near side, spread out where there is room
  let spots = [];
  for (const need of [3, 2, 1]) {
    spots = [];
    for (const i of starts) { if (spots.every(j => Math.abs(i % N - j % N) + Math.abs(((i / N) | 0) - ((j / N) | 0)) >= need)) spots.push(i); if (spots.length === 3) break; }
    if (spots.length === 3) break;
  }
  spots.sort((a, b) => a - b);
  o.crew.forEach((t, k) => {
    const u = addUnit(C, t, spots[k] % N, (spots[k] / N) | 0);
    const v = (o.div || {})[t] || { xp: 0, picks: [] }, body = v.picks.filter(p => p === 'body').length;
    C.xp[t] = v.xp; u.a1 = v.picks[0] === 'skill' ? 1 : 0; u.a2 = v.picks[1] === 'skill' ? 1 : 0;
    // the level 3 ability is strong, so it costs 1 health and 1 move (UT.LV3COST)
    u.max = Math.max(1, u.max + body - u.a2); u.hp = u.max; u.move = Math.max(1, u.move + body - u.a2);
    if (a1(u, 'kite')) u.fly = 1;
    if (a2(u, 'bulkhead')) u.armor = 1;
    if (has(C, 'plates')) u.hp = ++u.max;
    if (has(C, 'oilskin')) u.shield = 1;
    u.slot = k;
  });
  const put = type => {
    const d = UT.E[type], c = [];
    for (let y = 0; y < N; y++) for (let x = 5; x < N; x++) if (!blocked(C, x, y) && C.T[ix(x, y)] !== WATER) c.push([x, y]);
    if (d.boss) c.sort((a, b) => Math.abs(a[0] - 6) + Math.abs(a[1] - 3.5) - Math.abs(b[0] - 6) - Math.abs(b[1] - 3.5));
    const [x, y] = d.boss ? c[0] : UT.pick(C, c);
    return addUnit(C, type, x, y, { sup: d.boss || d.elite || d.small ? e.supBig || 0 : rollSup(C, .5) });
  };
  for (const t of e.start) put(t);
  if (has(C, 'flag')) put(UT.weighted(C, C.pool, p => p[1])[0]);
  const ms = monsters(C);
  if (has(C, 'bell')) { const h = []; for (let i = 0; i < 64; i++) if (C.T[i] === HOUSE) h.push(i); UT.shuffle(C, h).slice(0, 2).forEach(i => { for (const j of grpOf(C, i)) C.SH[j] = 1; }); }
  if (has(C, 'keg')) {
    const l = [];
    for (const m of ms) for (const [a, b] of DIRS) if (on(m.x + a, m.y + b) && !blocked(C, m.x + a, m.y + b) && C.T[ix(m.x + a, m.y + b)] !== WATER) l.push([m.x + a, m.y + b]);
    if (l.length) addUnit(C, 'barrel', ...UT.pick(C, l));
  }
  if (has(C, 'flint')) UT.pick(C, ms).burn = 1;
  if (has(C, 'tooth')) ms.slice().sort((a, b) => b.hp - a.hp)[0].crack = 3;
  C.draw = UT.shuffle(C, o.deck.map(c => Object.assign({ uid: C.nid++, id: c.id, up: c.up ? 1 : 0 }, c.id === 'cutlass' ? { cid: c.cid, grow: c.grow || 0 } : null)));
  // the player picks where the divers land: they wait off the board, and the battle begins with UT.deploy
  if (o.place) { C.placing = wardens(C); C.units = C.units.filter(u => u.side !== 'w'); } else begin(C);
  return C;
};
// Everybody is in place: weather, the monsters' first plans, the first burrows and the first hand.
function begin(C) {
  if (has(C, 'leaky')) for (const u of wardens(C)) { const i = ix(u.x, u.y); C.T[i] = WATER; C.H[i] = C.K[i] = 0; }
  rollEnv(C);
  for (const u of monsters(C).sort((a, b) => a.n - b.n)) if (!u.dead) plan(C, u);
  if (!C.boss) markSpawns(C, opening(C, standing(C) * .6, 0));   // as if a few were already dealt with, so turn 2 isn't a lull
  startTurn(C, 0);
  C.revealed = 0;
}
// The sea tile a diver would leap from to land on x, y.
const seaBy = (C, x, y) => DIRS.map(([a, b]) => [x + a, y + b]).find(([a, b]) => on(a, b) && C.T[ix(a, b)] === WATER);
// Where divers can land: any empty dry tile beside water. A board with too little shore opens the rest of the land up.
UT.landings = C => {
  const dry = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (C.T[ix(x, y)] !== WATER && !blocked(C, x, y)) dry.push([x, y]);
  const shore = dry.filter(([x, y]) => seaBy(C, x, y));
  return shore.length >= C.placing.length ? shore : dry;
};
// Lands the waiting divers, one tile each in crew order, and starts the battle.
UT.deploy = (C, tiles) => {
  if (!C.placing || tiles.length !== C.placing.length || new Set(tiles.map(t => ix(t[0], t[1]))).size !== tiles.length) return false;
  const l = UT.landings(C);
  if (!tiles.every(t => l.some(q => q[0] === t[0] && q[1] === t[1]))) return false;
  const crew = C.placing; delete C.placing;
  crew.forEach((u, k) => {
    [u.x, u.y] = tiles[k]; C.units.splice(k, 0, u);
    ev(C, 'land', { id: u.id, x: u.x, y: u.y, from: seaBy(C, u.x, u.y) || tiles[k] });
  });
  begin(C);
  return true;
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
