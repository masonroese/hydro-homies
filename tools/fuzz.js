// Plays thousands of random battles and checks the rules never break.
'use strict';
const path = require('path');
for (const f of ['engine', 'cards', 'data', 'run']) require(path.join(__dirname, '../src', f + '.js'));
const UT = globalThis.UT, bot = require('./bot.js');
const ids = Object.keys(UT.CARDS), rel = Object.keys(UT.RELICS), n = +process.argv[2] || 3000, used = {}, ends = {};
const fail = (m, C) => { throw new Error(m + ' ' + JSON.stringify(C.units)); };
function check(C, size) {
  const pos = new Set();
  for (const u of C.units) {
    if (u.dead || u.hp <= 0) fail('dead unit on the board', C);
    if (!UT.on(u.x, u.y)) fail('off the board', C);
    const i = UT.ix(u.x, u.y);
    if (pos.has(i)) fail('two units on one tile', C); pos.add(i);
    if (UT.solid(C, u.x, u.y)) fail('inside a wall', C);
    if (u.side === 'e' && !u.boss && !u.fly && !UT.amph(u) && C.T[i] === UT.WATER) fail('monster standing in the sea', C);
    if (Number.isNaN(u.hp) || u.hp > u.max) fail('bad health', C);
  }
  if (new Set(C.spawns.map(s => UT.ix(s.x, s.y))).size !== C.spawns.length) fail('two burrows on one tile', C);
  if (!C.boss && C.turn >= C.limit && C.spawns.length) fail('a burrow on the last turn', C);
  for (const u of C.units) if (u.dive) fail('hurt unit did not go under', C);
  for (const d of C.under) if (d.hp <= 0 || C.units.some(u => u.id === d.id)) fail('bad ducked unit', C);
  for (let i = 0; i < 64; i++) if (C.T[i] === UT.HOUSE && C.H[i] <= 0) fail('empty house', C);
  if (C.energy < 0 || Number.isNaN(C.energy)) fail('energy ' + C.energy, C);
  if (C.beacon > C.maxBeacon || C.beacon < 0) fail('beacon', C);
  const have = C.hand.length + C.draw.length + C.discard.length + C.exhaust.length, uids = new Set([].concat(C.hand, C.draw, C.discard, C.exhaust).map(c => c.uid));
  if (have < size || uids.size !== have) fail('cards lost or duplicated ' + have + ' of ' + size, C);
}
for (let k = 0; k < n; k++) {
  const S = { rng: k * 977 + 5 }, crew = UT.pick(S, UT.CREWS), R = UT.newRun(crew.id, UT.ri(S, 6), k);
  R.act = UT.ri(S, 3); R.map = UT.makeMap(R); R.beacon = R.maxBeacon = 40;
  for (let j = 0; j < 14; j++) UT.addCard(R, UT.pick(S, ids), UT.ri(S, 2));
  for (let j = 0; j < 6; j++) { const r = UT.pick(S, rel); if (!R.relics.includes(r)) R.relics.push(r); }
  for (const w of crew.w) { const d = UT.diver(R, w); d.xp = UT.pick(S, [0, 60, 150]); for (const o of UT.owed(R)) UT.levelUp(R, o.w, o.lv, UT.pick(S, ['body', 'skill', 'skill'])); }
  const node = UT.pick(S, R.map.nodes.flat().filter(q => q && q.enc).concat([R.map.boss]));
  const C = UT.startFight(R, node, k % 2), size = R.deck.length;
  if (C.placing) { const l = UT.landings(C); if (l.length < 3 || !UT.deploy(C, UT.shuffle(S, l).slice(0, 3))) fail('could not land', C); check(C, size); }
  let g = 0;
  while (!C.over && g++ < 60) {
    for (let a = 0; a < 14 && !C.over; a++) {
      const l = bot.actions(C);
      if (UT.rnd(S) < 0.06) {
        const b = UT.BOTTLES[UT.pick(S, Object.keys(UT.BOTTLES))], u = UT.pick(S, UT.wardens(C)), t = UT.targets(C, u, b.tg);
        if (t.length) { if (!UT.useBottle(C, b.id, u.id, UT.pick(S, t))) fail('bottle refused ' + b.id, C); check(C, size); continue; }
      }
      if (!l.length) break;
      const q = UT.pick(S, l);
      if (q[0] === 'p') { const id = C.hand.find(c => c.uid === q[1]).id; used[id] = (used[id] || 0) + 1; }
      C.log = k % 5 ? null : [];
      if (!bot.apply(C, q)) fail('legal action refused ' + q, C);
      check(C, size);
    }
    if (C.over) break;
    // the full forecast must match what really happens
    const F = UT.forecast(C, 1), D = UT.clone(C); UT.endTurn(D);
    const later = C.units.some(u => u.type === 'rod' || UT.a2(u, 'anchor')) || C.pw.valve || C.pw.bloodwater || C.pw.thunderhead || C.pw.subsidence || C.relics.includes('figurehead');   // these act after the forecast window
    if (D.beacon !== F.beacon && !later) fail(`forecast said ${F.beacon}, got ${D.beacon}`, C);
    C.log = k % 5 ? null : [];
    UT.endTurn(C); check(C, size);
  }
  ends[C.over || 'timeout'] = (ends[C.over || 'timeout'] || 0) + 1;
}
console.log(n + ' battles, no broken rules.', ends, 'never played:', ids.filter(i => !used[i]).join(' ') || 'none');
