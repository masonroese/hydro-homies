// A player for testing: beam search over (walk, play card) using the same forecast the UI shows.
'use strict';
const UT = globalThis.UT;
const N = 8;
const PW = { momentum: 4, undertow: 4, capacitor: 2, tempest: 4, stoke: 3, wildfire: 3, barbs: 3, legs: 3, night: 8, steam: 9, longshore: 4, grid: 4, smoke: 6, flotsam: 3, bigger: 3, applause: 3, setlist: 4, fists: 4, pressure: 5, roast: 4, inout: 4, earworm: 4, valve: 4, wrecking: 6, minefield: 4, thunderhead: 5, superconductor: 5, hellmouth: 7, salamander: 2, subsidence: 3, davy: 3, weightless: 6, bloodwater: 6, magazine: 4, bombardment: 5, strings: 7, doubles: 6, wallsound: 6, jazz: 6, lung: 7, headsteam: 3 };
function value(C) {
  // Judge a position by what the board looks like after the monsters have acted.
  const D = UT.forecast(C);
  if (C.over === 'win' || D.over === 'win') return 1000 + (C.over === 'win' ? C : D).beacon * 12;
  if (D.over === 'lose') return -2000;
  let s = D.beacon * 12;
  for (const u of D.units) {
    if (u.side === 'w') s += 9 + u.hp * 2.5 + u.shield * 1.2 - (UT.sunk(D, u) ? 1.5 : 0);
    else if (u.side === 'e') {
      const d = UT.E[u.type];
      s -= (u.boss ? 4 : d.elite ? 7 : u.type === 'egg' ? 3 : 5) + u.hp * (u.boss ? 3.4 : 1.6) - u.burn * 1.4 - Math.min(3, u.crack) * .6 + u.shield * 1.2;
      if (!u.fly && !u.heavy && !UT.amph(u)) for (const [a, b] of UT.DIRS) if (UT.on(u.x + a, u.y + b) && D.T[UT.ix(u.x + a, u.y + b)] === 1) { s += 0.4; break; }
    }
  }
  for (let i = 0; i < 64; i++) if (D.SH[i]) s += 1;
  const left = C.boss ? 5 : Math.max(0, C.limit - C.turn);
  for (const k in C.pw) s += (PW[k] || 2) * C.pw[k] * left / 2;
  return s + C.energy * 0.3 + C.hand.length * 0.15;
}
function actions(C) {
  const out = [], ws = UT.wardens(C), seen = new Set();
  for (const c of C.hand) {
    const key = c.id + c.up, tg = UT.tgOf(c);
    if (seen.has(key) || !tg) continue;
    seen.add(key);
    for (const u of ws) {
      if (!UT.canPlay(C, c, u)) continue;
      for (const t of UT.targets(C, u, tg)) out.push(['p', c.uid, u.id, t]);
      if (tg.k === 'self' && (UT.CARDS[c.id].ty === 'P' || c.id === 'spyglass')) break;
    }
  }
  for (const u of ws) if (!u.moved) for (const i of UT.reach(C, u, UT.moveOf(C, u)).keys()) out.push(['m', u.id, i % N, (i / N) | 0]);
  return out;
}
const apply = (C, a) => a[0] === 'p' ? UT.play(C, a[1], a[2], a[3]) : UT.moveWarden(C, a[1], a[2], a[3]);
const sig = C => C.units.map(u => `${u.type[0]}${u.x}${u.y}${u.hp}${u.moved}${u.burn}${u.shield}`).join() + '|' + C.energy + '|' + C.hand.length + C.SH.join('');
// miss: chance to overlook any given option, which makes for a more human player.
function turn(C, o) {
  const beam = o.beam || 4, miss = o.miss || 0;
  let front = [{ C, v: value(C), p: [] }], best = front[0];
  for (let d = 0; d < 9; d++) {
    const next = [], seen = new Set();
    for (const f of front) for (const a of actions(f.C)) {
      if (miss && Math.random() < miss) continue;
      const D = UT.clone(f.C);
      if (!apply(D, a)) continue;
      const k = sig(D); if (seen.has(k)) continue;
      seen.add(k);
      next.push({ C: D, v: value(D), p: f.p.concat([a]) });
    }
    if (!next.length) break;
    next.sort((a, b) => b.v - a.v);
    front = next.slice(0, beam);
    if (front[0].v > best.v + 0.01) best = front[0];
    if (best.C.over) break;
  }
  return o.plan ? best.p : best.C;
}
function fight(C, o) {
  let g = 0;
  while (!C.over && g++ < 40) { C = turn(C, o); if (!C.over) UT.endTurn(C); }
  if (!C.over) { C.over = 'lose'; C.stall = 1; }
  return C;
}
module.exports = { fight, turn, value, actions, apply };
