// Hydro Homies: the run around the battles. Map, rewards, shop, rests, events, saving.
(function (G) {
'use strict';
const UT = G.UT;
UT.ROWS = 12; UT.COLS = 6;   // how many stops before the boss, for maps made from now on; a saved run keeps the map it has (UT.rows)
UT.rows = R => R.map.nodes.length;
const START_BEACON = 10;

UT.newRun = (crewId, storm, seed) => {
  const crew = UT.CREWS.find(c => c.id === crewId);
  const R = {
    v: 1, seed: seed | 0, rng: seed | 0, storm: storm || 0, crew: crewId, act: 0, row: -1, col: -1,
    deck: [], relics: [crew.relic], bottles: [], slots: 3, pearls: 60,
    beacon: START_BEACON, maxBeacon: START_BEACON, removals: 0, cid: 1, rarePity: 0, seenEvents: [], seenRelics: [],
    path: [], map: null, scr: { k: 'map' },
    st: { fights: 0, kills: 0, swept: 0, houses: 0, bounties: 0, flawless: 0, turns: 0, t0: 0 }
  };
  for (const id of crew.deck) UT.addCard(R, id, 0, 1);
  R.map = UT.makeMap(R);
  return R;
};
// ---------- levels. R.div: {diver: {xp, picks}}, picks holding 'body' or 'skill' for level 2, then level 3
UT.diver = (R, t) => { R.div = R.div || {}; return R.div[t] = R.div[t] || { xp: 0, picks: [] }; };
UT.levelOf = xp => UT.XP.filter(n => xp >= n).length;
// The levels a diver has reached and not chosen anything for yet.
UT.owed = R => UT.crewOf(R).w.flatMap(w => { const d = UT.diver(R, w), l = []; for (let lv = 2; lv <= UT.levelOf(d.xp); lv++) if (!d.picks[lv - 2]) l.push({ w, lv }); return l; });
UT.levelUp = (R, w, lv, pick) => { UT.diver(R, w).picks[lv - 2] = pick; };
UT.crewOf = R => UT.CREWS.find(c => c.id === R.crew);
// When a battle plays the opener (src/music/opener.mp3) instead of the shuffle: all through the final boss, and once
// early in a run, as its first song or its second, whichever the seed says. 'now' starts the battle with it, 'next'
// plays it if the first battle outlasts its first song.
UT.songCue = (R, node) => {
  if (node.k === 'boss' && R.act === 2) return 'final';
  const second = R.seed & 1, n = R.st.fights;
  return R.dev ? '' : n === second ? 'now' : n === 0 ? 'next' : '';
};

UT.makeMap = R => {
  const ROWS = UT.ROWS, COLS = UT.COLS;
  for (;;) {
    const nodes = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const starts = UT.shuffle(R, Array.from({ length: COLS }, (_, col) => col)).slice(0, COLS - 1);
    const edges = new Set();
    for (const s of starts) {
      let c = s;
      for (let r = 0; r < ROWS; r++) {
        nodes[r][c] = nodes[r][c] || { r, c, to: [] };
        if (r === ROWS - 1) break;
        const opts = [c - 1, c, c + 1].filter(n => n >= 0 && n < COLS && !(n < c && edges.has(`${r},${c - 1},${c}`)) && !(n > c && edges.has(`${r},${c + 1},${c}`)));
        const n = UT.pick(R, opts);
        edges.add(`${r},${c},${n}`);
        if (!nodes[r][c].to.includes(n)) nodes[r][c].to.push(n);
        c = n;
      }
    }
    // Forks: nearly every stop gets a second way on, and some a third. Routes never cross.
    // Going row by row means a stop opened here gets its own ways on when its row comes up.
    for (let r = 0; r < ROWS - 1; r++) for (const n of UT.shuffle(R, nodes[r].filter(Boolean))) {
      const want = UT.rnd(R) < .3 ? 3 : UT.rnd(R) < .92 ? 2 : 1, c = n.c;
      for (const t of UT.shuffle(R, [c - 1, c, c + 1])) {
        if (n.to.length >= want) break;
        if (t < 0 || t >= COLS || n.to.includes(t) || (t !== c && edges.has(`${r},${t},${c}`))) continue;
        edges.add(`${r},${c},${t}`); n.to.push(t);
        nodes[r + 1][t] = nodes[r + 1][t] || { r: r + 1, c: t, to: [] };
      }
      n.to.sort((a, b) => a - b);
    }
    const w = [
      { fight: 1 }, { fight: 5, event: 4 }, { fight: 4, event: 4, shop: 2 }, { chest: 1 },
      { fight: 5, elite: R.act > 0 ? 3 : 2, event: 2 }, { event: 5, shop: 4, fight: 2 }, { fight: 5, elite: 4, event: 1 },
      { rest: 4, chest: 3, event: 1 },   // halfway: a breather
      { fight: 5, elite: 3, event: 2 }, { event: 4, shop: 4, fight: 2 }, { chest: 3, elite: 3, event: 1 }, { rest: 1 }
    ];
    const parents = (r, c) => r ? nodes[r - 1].filter(n => n && n.to.includes(c)) : [];
    for (let r = 0; r < ROWS; r++) for (const n of nodes[r]) if (n) {
      const ps = parents(r, n.c), beside = nodes[r].filter(q => q && q.k && ps.some(p => p.to.includes(q.c)));   // beside: the other ways on from the same stops
      const opts = Object.entries(w[r]).map(([k, v]) => [k, (k === 'elite' || k === 'shop') && ps.some(p => p.k === k) ? 0 : beside.some(q => q.k === k) ? v * .3 : v]);
      n.k = UT.weighted(R, opts, o => o[1])[0];
      if (n.k === 'fight' || n.k === 'elite') {
        n.enc = UT.encounter(R, n.k, r, R);
        const b = Object.keys(UT.BOUNTY).filter(k => !UT.BOUNTY[k].bld && !(UT.BOUNTY[k].act > R.act) && !(k === 'sweep' && r === 0 && R.act === 0));
        n.bounty = UT.weighted(R, b, k => UT.BOUNTY[k].odds || 1);
        if (UT.rnd(R) < .3) { n.bld = UT.pick(R, Object.keys(UT.BLD)); n.bounty = 'keep-' + n.bld; }
        else if (n.k === 'fight' && UT.rnd(R) < .2) boatFight(n);
        n.prize = UT.weighted(R, [['pearls', 5], ['bottle', 2], ['beacon', 2]], p => p[1])[0];
      }
    }
    const all = nodes.flat().filter(Boolean), cnt = k => all.filter(n => n.k === k).length;
    if (cnt('elite') < 3 || cnt('shop') < 3 || cnt('event') < 6) continue;
    const boss = { r: ROWS, c: 2, k: 'boss', enc: UT.encounter(R, 'boss', ROWS, R) };
    const chart = { rng: R.rng };
    // Give forced stops another way out whenever an existing stop fits the route.
    for (const n of UT.shuffle(chart, all.filter(n => n.to.length === 1))) {
      const r = n.r, c = n.c;
      const opts = nodes[r + 1].filter(q => q && Math.abs(q.c - c) <= 1 && !n.to.includes(q.c)
        && !(n.k === 'elite' && q.k === 'elite') && (q.c === c || !edges.has(r + ',' + q.c + ',' + c)));
      if (!opts.length) continue;
      const to = UT.pick(chart, opts).c;
      edges.add(r + ',' + c + ',' + to);
      n.to.push(to); n.to.sort((a, b) => a - b);
    }
    // Keep shops at their usual points on the map. Replacing a stop also drops its encounter and bounty.
    const market = [2, 5, 9].flatMap(r => nodes[r]).filter(Boolean);
    const spare = market.filter(n => n.k === 'fight');
    const shop = UT.pick(chart, spare.length ? spare
      : market.filter(n => (n.k === 'event' && cnt('event') > 2) || (n.k === 'elite' && cnt('elite') > 1)));
    if (shop) nodes[shop.r][shop.c] = { r: shop.r, c: shop.c, to: shop.to, k: 'shop' };
    return { nodes, boss };
  }
};
function boatFight(n) { delete n.bld; n.enc.boat = 1; n.bounty = 'boat'; }
UT.nodeAt = (R, r, c) => r >= UT.rows(R) ? R.map.boss : R.map.nodes[r][c];
UT.nextNodes = R => {
  if (R.row < 0) return R.map.nodes[0].filter(Boolean);
  if (R.row >= UT.rows(R) - 1) return [R.map.boss];
  return UT.nodeAt(R, R.row, R.col).to.map(c => R.map.nodes[R.row + 1][c]);
};

// ---------- deck, relics, bottles
UT.addCard = (R, id, up, quiet) => {
  const d = UT.CARDS[id];
  if (!quiet && !up && ((d.ty === 'A' && R.relics.includes('manual')) || (d.ty === 'S' && R.relics.includes('almanac')))) up = 1;
  const c = { cid: R.cid++, id, up: up ? 1 : 0 };
  R.deck.push(c);
  return c;
};
UT.removeCard = (R, cid) => { R.deck = R.deck.filter(c => c.cid !== cid); };
UT.canUpgrade = c => !c.up && UT.CARDS[c.id].ty !== 'X';
UT.upgradeRandom = (R, S, n) => UT.shuffle(S, R.deck.filter(UT.canUpgrade)).slice(0, n).map(c => { c.up = 1; return UT.CARDS[c.id].n; });
UT.heal = (R, n) => { const g = Math.max(0, Math.min(n, R.maxBeacon - R.beacon)); R.beacon += g; return g; };
UT.addRelic = (R, id) => {
  R.relics.push(id); R.seenRelics.push(id);
  if (id === 'bigwick') { R.maxBeacon += 5; R.beacon = R.maxBeacon; }
  if (id === 'crate2') R.slots += 2;
};
UT.rollRelic = (R, S, rar) => {
  const free = k => !R.relics.includes(k) && !R.seenRelics.includes(k), ours = k => (!UT.RELICS[k].by || UT.RELICS[k].by === R.crew) && UT.RELICS[k].not !== R.crew;
  // the crew's own two get a third of the rolls until they have turned up; other crews' never do
  const own = rar ? [] : Object.keys(UT.RELICS).filter(k => UT.RELICS[k].by === R.crew && UT.RELICS[k].r !== 'b' && free(k));
  if (own.length && UT.rnd(S) < 1 / 3) return UT.pick(S, own);
  const r = rar || UT.weighted(S, [['c', 5], ['u', 3.5], ['r', 1.5]], p => p[1])[0];
  let l = Object.keys(UT.RELICS).filter(k => UT.RELICS[k].r === r && ours(k) && free(k));
  if (!l.length) l = Object.keys(UT.RELICS).filter(k => 'cur'.includes(UT.RELICS[k].r) && ours(k) && !R.relics.includes(k));
  return l.length ? UT.pick(S, l) : 'purse';
};
// Adds a random omen the deck doesn't have yet (or any, once it has them all). Returns its name.
UT.giveOmen = (R, S) => { const l = UT.OMENS.filter(k => !R.deck.some(c => c.id === k)), id = UT.pick(S, l.length ? l : UT.OMENS); UT.addCard(R, id); return UT.CARDS[id].n; };
UT.giveRelic = (R, S) => { const id = UT.rollRelic(R, S); UT.addRelic(R, id); return id; };
UT.rollBottle = S => UT.weighted(S, Object.keys(UT.BOTTLES), k => UT.BOTTLES[k].rare ? 1 : 2);
UT.giveBottle = (R, S, id) => { if (R.bottles.length >= R.slots) return null; id = id || UT.rollBottle(S); R.bottles.push(id); return id; };
UT.randomCard = (R, S, rar, skip) => {
  return UT.pickCard(R, S, k => UT.CARDS[k].r === rar && !(skip || []).includes(k), UT.rnd(S) < .5);
};
// The cards a run can offer, in two halves: the crew's own (its exclusive cards and the ones in its pool) and the common
// stock, which is every reward card no crew has claimed. Other crews' cards never turn up.
const pools = {};
UT.pools = R => {
  if (!pools[R.crew]) {
    const all = Object.keys(UT.CARDS).filter(k => 'cur'.includes(UT.CARDS[k].r)), crew = UT.crewOf(R), claimed = new Set(UT.CREWS.flatMap(c => c.pool));
    pools[R.crew] = { own: all.filter(k => UT.CARDS[k].by === crew.id || crew.pool.includes(k)), stock: all.filter(k => !UT.CARDS[k].by && !claimed.has(k)) };
  }
  return pools[R.crew];
};
// A random card that passes ok from one half, or from the other if that half has none.
UT.pickCard = (R, S, ok, own) => {
  const p = UT.pools(R), a = p[own ? 'own' : 'stock'].filter(ok), l = a.length ? a : p[own ? 'stock' : 'own'].filter(ok);
  return l.length ? UT.pick(S, l) : null;
};
// Which of n offers come from the crew's half: exactly half of them, an odd one going either way.
const halves = (S, n) => { const k = Math.floor(n / 2) + (n % 2 && UT.rnd(S) < .5 ? 1 : 0); return UT.shuffle(S, Array.from({ length: n }, (_, i) => i < k)); };
// The crew's own boss cards that the deck doesn't have yet.
UT.bossCards = R => Object.keys(UT.CARDS).filter(k => UT.CARDS[k].r === 'boss' && UT.CARDS[k].by === R.crew && !R.deck.some(c => c.id === k));
UT.rollCards = (R, S, n, kind) => {
  const out = [], own = halves(S, n), chance = [0, 0.15, 0.3][R.act], add = id => out.push({ id, up: UT.rnd(S) < chance ? 1 : 0 });
  // after a boss each boss card has a 50% chance to be on offer, and every other card is rare
  if (kind === 'boss') for (const id of UT.bossCards(R)) if (UT.rnd(S) < .5) add(id);
  while (out.length < n) {
    const rare = kind === 'boss' ? 1 : (kind === 'elite' ? 0.12 : 0.04) + R.rarePity;
    const x = UT.rnd(S), rar = x < rare ? 'r' : x < rare + 0.36 ? 'u' : 'c';
    if (rar === 'r') R.rarePity = -0.02; else R.rarePity += 0.008;
    const id = UT.pickCard(R, S, k => UT.CARDS[k].r === rar && !out.some(c => c.id === k), own[out.length]);
    add(id);
  }
  return kind === 'boss' ? UT.shuffle(S, out) : out;
};

// ---------- battles
// place: the player chooses where the divers land (UT.deploy); otherwise they are set down for them
UT.startFight = (R, node, place) => {
  const enc = Object.assign({}, node.enc, UT.superOdds(R, node));
  enc.limit = UT.turnsIn(R, node.k); enc.level = UT.threat(R, node.k, node.r, UT.rows(R));
  if (node.bld) enc.bld = node.bld;
  const C = UT.newCombat({ seed: (R.rng ^ 0x5bd1e995) | 0, crew: UT.crewOf(R).w, deck: R.deck, div: R.div, relics: R.relics, beacon: R.beacon, maxBeacon: R.maxBeacon, enc, place });
  UT.rnd(R);
  C.bounty = node.bounty || null;
  return C;
};
// The elite of an elite battle, while it is still alive. Outlasting it wins the battle but none of the rewards.
UT.eliteLeft = C => C.kind === 'elite' ? UT.monsters(C).find(u => UT.E[u.type].elite) || null : null;
// What you have left mid-battle: Old Debt takes pearls as it goes (C.st.lost), but never more than you have.
UT.pearlsNow = (R, C) => Math.max(0, R.pearls - (C.st.lost || 0));
// Takes the finished battle's result and works out the rewards.
UT.finishFight = (R, C, node) => {
  R.beacon = C.beacon;
  R.pearls = UT.pearlsNow(R, C); C.st.lost = 0;
  R.st.fights++; R.st.kills += C.st.kills; R.st.swept += C.st.swept; R.st.houses += C.st.house; R.st.turns += C.turn;
  // what the Notched Cutlass learned stays with it
  for (const c of [].concat(C.hand || [], C.draw || [], C.discard || [], C.exhaust || [])) if (c.grow) { const o = R.deck.find(q => q.cid === c.cid); if (o) o.grow = c.grow; }
  if (C.xp) for (const w in C.xp) UT.diver(R, w).xp = C.xp[w];
  if (C.over !== 'win') return null;
  const S = R, rw = { kind: node.k, notes: [], pearls: 0, cards: [], bottle: null, relic: null };
  // each fallen diver leaves a Dented Hull, which joins the deck when it is taken on the rewards screen (takeHull)
  rw.ups = UT.owed(R);
  rw.hulls = C.fallen.map(w => ({ w, got: 0 }));
  const fled = UT.eliteLeft(C);
  if (fled) { rw.fled = fled.type; rw.fledN = UT.nameOf(fled); rw.cardDone = 1; if (R.relics.includes('wickbox')) UT.heal(R, 1); return rw; }
  const base = { fight: [14, 8], elite: [28, 10], boss: [70, 15] }[node.k];
  rw.pearls = base[0] + UT.ri(S, base[1]) + R.act * 3;
  if (R.relics.includes('purse')) rw.pearls = Math.round(rw.pearls * 4 / 3);
  rw.pearls += C.st.pearls;
  if (!C.st.house) { R.st.flawless++; const g = UT.heal(R, 1); rw.notes.push(g ? 'Not one house touched: +1 Beacon.' : 'Not one house touched.'); }
  if (R.relics.includes('wickbox')) UT.heal(R, 1);
  if (node.bounty) {
    const b = UT.BOUNTY[node.bounty], [a, z] = b.f(C);
    if (a >= z) {
      R.st.bounties++;
      const won = `Bounty “${b.n}”: ${node.prize === 'bottle' ? '' : '+'}${UT.prizeText(node)}.`;
      if (node.prize === 'pearls') rw.pearls += b.big ? 40 : 20;
      else if (node.prize === 'bottle') { rw.bottle = UT.rollBottle(S); if (b.big) rw.pearls += 20; }
      else UT.heal(R, b.big ? 2 : 1);
      rw.notes.push(won);
    } else rw.missed = b.n;
  }
  if (!rw.bottle && UT.rnd(S) < 0.35) rw.bottle = UT.rollBottle(S);
  if (node.k === 'elite') rw.relic = UT.rollRelic(R, S);
  rw.cards = UT.rollCards(R, S, R.relics.includes('needle') ? 5 : 3, node.k);
  if (node.k === 'boss' && R.act < 2) {
    const l = UT.shuffle(S, Object.keys(UT.RELICS).filter(k => UT.RELICS[k].r === 'b' && !R.relics.includes(k) && (UT.RELICS[k].by || R.crew) === R.crew));
    // a crew's own boss relic is always one of the three after the first boss
    if (!R.act) l.sort((a, b) => !!UT.RELICS[b].by - !!UT.RELICS[a].by);
    rw.choose = l.slice(0, 3);
  }
  return rw;
};
UT.takeHull = (R, h) => { if (!h.got) { h.got = 1; UT.addCard(R, 'dent', 0, 1); } };
UT.nextAct = R => {
  R.act++; R.row = -1; R.col = -1; R.path = [];
  UT.heal(R, Math.ceil((R.maxBeacon - R.beacon) * 0.75));
  R.map = UT.makeMap(R);
};

// ---------- drydock, shop, transform
UT.restAmount = R => Math.ceil(R.maxBeacon * 0.3) + (R.relics.includes('hammock') ? 2 : 0);
UT.makeShop = R => {
  const S = R, price = { c: 38, u: 56, r: 100 }, cards = [];
  const want = [['A', 'c'], ['A', 'u'], ['S', 'c'], ['S', 'u'], ['P', 'u']], own = halves(S, want.length);
  for (const [ty, rar] of want) {
    const rr = UT.rnd(S) < 0.12 ? 'r' : rar;
    const ok = r => k => UT.CARDS[k].ty === ty && UT.CARDS[k].r === r && !cards.some(c => c.id === k), o = own[cards.length];
    const id = UT.pickCard(R, S, ok(rr), o) || UT.pickCard(R, S, ok(rar), o);
    cards.push({ id, up: 0, p: Math.round(price[UT.CARDS[id].r] * (0.9 + UT.rnd(S) * 0.2)) });
  }
  const sale = UT.pick(S, cards); sale.p = Math.round(sale.p / 2); sale.sale = 1;
  const relics = [], rp = { c: 110, u: 140, r: 175 };
  for (let k = 0; k < 3; k++) { let id; let g = 0; do id = UT.rollRelic(R, S); while (relics.some(r => r.id === id) && g++ < 30); relics.push({ id, p: Math.round(rp[UT.RELICS[id].r] * (0.92 + UT.rnd(S) * 0.16)) }); }
  const bottles = [];
  for (let k = 0; k < 3; k++) { const id = UT.rollBottle(S); bottles.push({ id, p: UT.BOTTLES[id].rare ? 45 : 30 }); }
  return { cards, relics, bottles, repair: 30, removed: 0 };
};
UT.removePrice = R => 50 + 20 * R.removals;
UT.transform = (R, cid) => {
  const c = R.deck.find(q => q.cid === cid), r = UT.CARDS[c.id].r;
  const id = UT.randomCard(R, R, r === 'b' ? 'u' : r === 'c' ? 'u' : r === 'x' ? 'c' : 'r', [c.id]);
  UT.removeCard(R, cid);
  return UT.addCard(R, id);
};
UT.rollEvent = R => {
  let l = Object.keys(UT.EVENTS).filter(k => !R.seenEvents.includes(k));
  if (!l.length) { R.seenEvents = []; l = Object.keys(UT.EVENTS); }
  const id = UT.pick(R, l); R.seenEvents.push(id);
  return id;
};
// ---------- dev mode
// A run that has just reached a boss, elite or shop. It walks a real map up to there, taking each stop's
// rewards by the game's own rules but fighting nothing, so the deck and gear suit that point of a run.
// Returns the run and the node to enter next. what: 'boss', 'elite', 'shop' or 'boat' (an escort battle); foe: which elite.
UT.devRun = (crew, storm, act, what, foe, seed) => {
  const R = UT.newRun(crew, storm, seed); R.dev = 1;
  const route = n => { const l = [n]; while (l[0].r > 0) l.unshift(UT.pick(R, l[0].r >= UT.rows(R) ? R.map.nodes[UT.rows(R) - 1].filter(Boolean) : R.map.nodes[l[0].r - 1].filter(p => p && p.to.includes(l[0].c)))); return l; };
  const stop = n => {
    R.row = n.r; R.col = n.c; R.path.push([n.r, n.c]);
    if (n.enc) {
      const rw = UT.finishFight(R, { over: 'win', beacon: R.beacon, turn: 5, fallen: [], st: { kills: 0, swept: 0, house: 1, pearls: 0 } }, { k: n.k });
      R.pearls += rw.pearls;
      // about what a battle teaches a crew, with the choices made at random
      for (const w of UT.crewOf(R).w) { const d = UT.diver(R, w); d.xp = Math.min(150, d.xp + (n.k === 'fight' ? 15 : 25)); }
      for (const o of UT.owed(R)) UT.levelUp(R, o.w, o.lv, UT.rnd(R) < .5 ? 'body' : 'skill');
      if (rw.relic) UT.addRelic(R, rw.relic);
      if (rw.bottle) UT.giveBottle(R, R, rw.bottle);
      const worth = c => ['b', 'c', 'u', 'r', 'boss'].indexOf(UT.CARDS[c.id].r) + UT.rnd(R) * 3, c = rw.cards.map(c => [worth(c), c]).sort((a, b) => b[0] - a[0])[0][1];
      if (R.deck.length < 20 || UT.rnd(R) < .4) UT.addCard(R, c.id, c.up);
      if (n.k === 'boss') { UT.addRelic(R, UT.pick(R, rw.choose)); UT.nextAct(R); }
    } else if (n.k === 'rest') UT.upgradeRandom(R, R, 1);
    else if (n.k === 'chest') UT.giveRelic(R, R);
    else if (n.k === 'event') R.pearls += 30;
    else if (n.k === 'shop') {
      const s = UT.makeShop(R), q = s.relics.sort((a, b) => a.p - b.p)[0], rm = R.deck.find(c => UT.CARDS[c.id].r === 'b' && !c.up);
      if (R.pearls >= q.p) { R.pearls -= q.p; UT.addRelic(R, q.id); }
      if (rm && R.pearls >= UT.removePrice(R)) { R.pearls -= UT.removePrice(R); R.removals++; UT.removeCard(R, rm.cid); }
      for (const c of s.cards) if (R.pearls >= c.p && UT.rnd(R) < .5) { R.pearls -= c.p; UT.addCard(R, c.id); }
    }
  };
  while (R.act < act) route(R.map.boss).forEach(stop);
  const n = what === 'boss' ? R.map.boss : UT.pick(R, R.map.nodes.flat().filter(q => q && q.k === (what === 'boat' ? 'fight' : what)));
  route(n).slice(0, -1).forEach(stop);
  if (foe) n.enc.start[0] = foe;
  if (what === 'boat') boatFight(n);
  R.beacon = R.maxBeacon;
  return { R, node: n };
};
UT.score = (R, won) => R.act * 100 + Math.max(0, R.row + 1) * 8 + R.st.kills * 2 + R.st.bounties * 10 + R.st.flawless * 10 + (won ? 200 + R.beacon * 10 : 0) + R.storm * 50;
})(typeof globalThis !== 'undefined' ? globalThis : window);
