// Hydro Homies: what carries over between runs. Coins, objectives, unlocked crews.
(function (G) {
'use strict';
const UT = G.UT;
// Each objective pays once. f reads the lifetime counters and returns [have, need].
const O = (id, n, d, coins, f) => ({ id, n, d, coins, f });
const most = (k, z) => c => [Math.min(c[k] || 0, z), z];
UT.OBJ = [
  O('spree', 'Three at Once', 'Defeat 3 monsters in a single turn.', 15, most('spree', 3)),
  O('sweep1', 'Man Overboard', 'Sweep 10 monsters out to sea.', 10, most('swept', 10)),
  O('ff1', 'Friendly Fire', 'Get monsters to hit each other 10 times.', 15, most('ff', 10)),
  O('bounty1', 'Odd Jobs', 'Complete 10 bounties.', 20, most('bounties', 10)),
  O('clean1', 'Not a Scratch', 'Win 5 battles with no house hit.', 15, most('clean', 5)),
  O('dredger', 'Dredged Up', 'Sink the boss of the first coast.', 15, most('boss', 1)),
  O('bump', 'Bumper Crop', 'Finish off 15 monsters by running them into things.', 15, most('bump', 15)),
  O('kill1', 'Hundred Fathoms', 'Defeat 100 monsters.', 20, most('kills', 100)),
  O('fast', 'Early Night', 'Sweep every monster off the shore by turn 2.', 20, most('fast', 1)),
  O('cards', 'Busy Hands', 'Play 8 cards in a single turn.', 20, most('most', 8)),
  O('tide', 'Spring Tide', 'Sweep 3 monsters out to sea in one battle.', 20, most('sweepBest', 3)),
  O('elite', 'Bigger Fish', 'Beat 5 elites.', 20, most('elites', 5)),
  O('bell', 'For Whom It Tolls', 'Sink the boss of the second coast.', 25, most('boss', 2)),
  O('win', 'Lamp Lighter', 'Finish a run.', 40, most('wins', 1)),
  O('sweep2', 'Clean Sweep', 'Sweep 60 monsters out to sea.', 30, most('swept', 60)),
  O('ff2', 'Infighting', 'Get monsters to hit each other 50 times.', 35, most('ff', 50)),
  O('bounty2', 'Handy to Have Around', 'Complete 40 bounties.', 40, most('bounties', 40)),
  O('clean2', 'Good Neighbours', 'Win 25 battles with no house hit.', 40, most('clean', 25)),
  O('bright', 'Blinding', 'Finish a run with 10 or more Beacon left.', 40, most('bright', 10)),
  O('thin', 'Travel Light', 'Finish a run with 12 cards or fewer.', 40, most('thin', 1)),
  O('crews3', 'Old Hands', 'Finish a run with 3 different crews.', 60, c => [Math.min(Object.keys(c.crews || {}).length, 3), 3]),
  O('storm1', 'Small Craft Warning', 'Finish a run at storm level 1 or higher.', 40, c => [(c.storm || 0) >= 1 ? 1 : 0, 1]),
  O('storm3', 'Gale Warning', 'Finish a run at storm level 3 or higher.', 60, c => [(c.storm || 0) >= 3 ? 1 : 0, 1]),
  O('storm5', 'Hurricane Party', 'Finish a run at storm level 5.', 100, c => [(c.storm || 0) >= 5 ? 1 : 0, 1]),
  O('kill2', 'Overfished', 'Defeat 500 monsters.', 50, most('kills', 500)),
  O('crews8', 'All Hands', 'Finish a run with all 9 crews.', 150, c => [Math.min(Object.keys(c.crews || {}).length, 9), 9])
];
UT.OBJBY = {}; for (const o of UT.OBJ) UT.OBJBY[o.id] = o;
UT.COIN = { win: 60, storm: 20, bounty: 2 };

// Bring any saved copy up to date. Wins from before coins existed are paid for.
UT.metaInit = m => {
  if (!m.ct) {
    m.ct = m.wins ? { wins: m.wins, boss: 3, storm: Math.max(0, (m.storm || 0) - 1) } : {};
    m.coins = UT.COIN.win * (m.wins || 0); m.own = []; m.done = {};
    settle(m);
  }
  return m;
};
// Pay for anything newly finished. Returns the ids.
function settle(m) {
  const out = [];
  for (const o of UT.OBJ) { if (m.done[o.id]) continue; const [a, z] = o.f(m.ct); if (a >= z) { m.done[o.id] = 1; m.coins += o.coins; out.push(o.id); } }
  return out;
}
const up = (c, k, n) => { c[k] = (c[k] || 0) + n; }, hi = (c, k, n) => { c[k] = Math.max(c[k] || 0, n || 0); };
// After every battle, won or lost. bounty: was one completed?
UT.metaBattle = (m, R, C, node, won, bounty) => {
  const c = m.ct, s = C.st; let coins = 0;
  up(c, 'kills', s.kills); up(c, 'swept', s.swept); up(c, 'bump', s.bumpKills); up(c, 'ff', s.ff);
  hi(c, 'spree', s.spree); hi(c, 'most', s.most); hi(c, 'sweepBest', s.swept);
  if (won) {
    if (!s.house) up(c, 'clean', 1);
    if (node.k === 'elite' && !UT.eliteLeft(C)) up(c, 'elites', 1);
    if (node.k === 'boss') hi(c, 'boss', R.act + 1);
    if (C.routed && C.routedAt <= 2) up(c, 'fast', 1);
    if (bounty) { up(c, 'bounties', 1); coins += UT.COIN.bounty; m.coins += coins; }
  }
  return log(R, { coins, done: settle(m) });
};
// After a finished run.
UT.metaRun = (m, R) => {
  const c = m.ct, coins = UT.COIN.win + UT.COIN.storm * R.storm;
  up(c, 'wins', 1); hi(c, 'storm', R.storm); hi(c, 'bright', R.beacon);
  (c.crews = c.crews || {})[R.crew] = 1;
  if (R.deck.length <= 12) up(c, 'thin', 1);
  m.coins += coins;
  return log(R, { coins, done: settle(m) });
};
// The run remembers what it earned, for the end screen.
function log(R, e) { const q = R.earn || (R.earn = { bounty: 0, win: 0, done: [] }); if (R.scr && R.scr.k === 'end') q.win += e.coins; else q.bounty += e.coins; q.done.push(...e.done); return e; }
UT.hasCrew = (m, id) => { const c = UT.CREWS.find(q => q.id === id); return !c.price || m.own.includes(id); };
UT.buyCrew = (m, id) => {
  const c = UT.CREWS.find(q => q.id === id);
  if (UT.hasCrew(m, id) || m.coins < c.price) return false;
  m.coins -= c.price; m.own.push(id); return true;
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
