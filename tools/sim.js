// node tools/sim.js [runs] [crew|all] [storm] [miss] [beam]   Plays whole runs and prints how they went.
// CAREER=1 plays [runs] in a row with one save instead, buying crews as it goes, to see how fast coins come in.
// CARDS=1 also prints how far runs got with each card.
'use strict';
const path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
for (const f of ['engine', 'cards', 'data', 'run', 'meta']) require(path.join(__dirname, '../src', f + '.js'));
const UT = globalThis.UT, bot = require('./bot.js');

const CARDW = { boss: 4, r: 3, u: 2, c: 1, b: 0 };
function playRun(crew, storm, seed, o) {
  const R = UT.newRun(crew, storm, seed), log = [], picked = [];
  let dead = null;
  for (;;) {
    // healthy players take elites, hurt ones avoid them
    const want = n => ({ elite: R.beacon >= 9 ? 3 : -4, shop: R.pearls > 90 ? 3 : 0, event: 1.5, fight: R.beacon >= 5 ? 1.2 : 0.5, rest: 2, chest: 5, boss: 9 })[n.k] + Math.random();
    const n = UT.nextNodes(R).map(n => [want(n), n]).sort((a, b) => b[0] - a[0])[0][1];
    R.row = n.r; R.col = n.c;
    if (['fight', 'elite', 'boss'].includes(n.k)) {
      const b0 = R.beacon, C = bot.fight(UT.startFight(R, n), o);
      let bounty = null;
      if (n.bounty) { const [a, z] = UT.BOUNTY[n.bounty].f(C); bounty = [n.bounty, a >= z]; }
      log.push({ a: R.act, r: n.r, k: n.k, en: n.enc.start, w: n.enc.weather, lost: b0 - C.beacon, house: C.st.house, win: C.over === 'win', rout: !!C.routed, turns: C.turn, fallen: C.fallen.length, kills: C.st.kills, swept: C.st.swept, stall: C.stall, cards: C.st.cards, bounty });
      const had = R.st.bounties, rw = UT.finishFight(R, C, n); if (rw) rw.hulls.forEach(h => UT.takeHull(R, h));
      if (o.meta) UT.metaBattle(o.meta, R, C, n, !!rw, R.st.bounties > had);
      if (!rw) { dead = `${R.act + 1}:${n.k}:${n.k === 'fight' ? 'r' + n.r : n.enc.start[0]}`; break; }
      R.pearls += rw.pearls;
      for (const o of UT.owed(R)) UT.levelUp(R, o.w, o.lv, Math.random() < .5 ? 'body' : 'skill');
      if (rw.relic) UT.addRelic(R, rw.relic);
      if (rw.bottle) UT.giveBottle(R, R, rw.bottle);
      const c = rw.fled ? null : rw.cards.map(c => [CARDW[UT.CARDS[c.id].r] + Math.random() * 3, c]).sort((a, b) => b[0] - a[0])[0][1];
      if (c && (R.deck.length < 20 || Math.random() < 0.4)) { UT.addCard(R, c.id, c.up); picked.push(c.id); }
      if (n.k === 'boss') {
        if (R.act === 2) { if (o.meta) { R.scr = { k: 'end' }; UT.metaRun(o.meta, R); } break; }
        UT.addRelic(R, rw.choose[0]);
        UT.nextAct(R);
      }
    } else if (n.k === 'rest') {
      if (R.beacon <= R.maxBeacon * 0.65 && !R.relics.includes('idol')) UT.heal(R, UT.restAmount(R)); else UT.upgradeRandom(R, R, 1);
    } else if (n.k === 'chest') UT.giveRelic(R, R);
    else if (n.k === 'shop') {
      const s = UT.makeShop(R), rl = s.relics.sort((a, b) => a.p - b.p)[0];
      if (R.pearls >= rl.p) { R.pearls -= rl.p; UT.addRelic(R, rl.id); }
      const rm = R.deck.find(c => UT.CARDS[c.id].ty === 'X') || R.deck.find(c => UT.CARDS[c.id].r === 'b' && !c.up);
      if (R.pearls >= UT.removePrice(R) && rm) { R.pearls -= UT.removePrice(R); R.removals++; UT.removeCard(R, rm.cid); }
      for (const c of s.cards) if (R.pearls >= c.p && Math.random() < 0.5) { R.pearls -= c.p; UT.addCard(R, c.id); picked.push(c.id); }
    } else if (n.k === 'event') {
      const e = UT.EVENTS[UT.rollEvent(R)], q = UT.pick(R, e.o.filter(q => !q.need || q.need(R)));
      if (q.pickCard) {
        const c = UT.pick(R, q.pickCard === 'upgrade' ? R.deck.filter(UT.canUpgrade) : R.deck);
        if (c) { if (q.pickCard === 'upgrade') c.up = 1; if (q.pickCard === 'remove') UT.removeCard(R, c.cid); if (q.pickCard === 'copy') UT.addCard(R, c.id, c.up); if (q.pickCard === 'transform') UT.transform(R, c.cid); }
      }
      const s = q.run(R, R); if (typeof s !== 'string' || /undefined|null/.test(s)) throw new Error('event text ' + s);
    }
  }
  return { crew, seed, dead, log, picked, beacon: R.beacon, relics: R.relics, deck: R.deck.length, act: R.act };
}
function report(res, secs) {
  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, f = x => x.toFixed(2);
  console.log(`${res.length} runs in ${secs.toFixed(0)}s`);
  for (const c of UT.CREWS) { const l = res.filter(r => r.crew === c.id), w = l.filter(r => !r.dead); if (l.length) console.log(`${c.id.padEnd(11)} wins ${w.length}/${l.length}  reached coast 2: ${l.filter(r => r.act > 0).length}, coast 3: ${l.filter(r => r.act > 1).length}  beacon after a win ${f(avg(w.map(r => r.beacon)))}`); }
  const d = {}; for (const r of res) if (r.dead) d[r.dead] = (d[r.dead] || 0) + 1;
  console.log('deaths', Object.entries(d).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e.join(' ')).join(', '));
  const L = res.flatMap(r => r.log);
  for (let a = 0; a < 3; a++) for (const k of ['fight', 'elite', 'boss']) {
    const l = L.filter(x => x.a === a && x.k === k), m = g => f(avg(l.map(g)));
    if (l.length) console.log(`coast ${a + 1} ${k.padEnd(5)} n=${String(l.length).padEnd(4)} win ${m(x => +x.win)} houses lost ${m(x => x.house)} flawless ${m(x => +!x.house)} rout ${m(x => +x.rout)} turns ${m(x => x.turns)} kills ${m(x => x.kills)} swept ${m(x => x.swept)} fallen ${m(x => x.fallen)} cards/turn ${m(x => x.cards / x.turns)}`);
  }
  const e = {}; for (const x of L) if (x.k !== 'fight') (e[x.en[0]] = e[x.en[0]] || []).push(x);
  for (const n in e) console.log(`  ${n.padEnd(11)} n=${e[n].length} houses ${f(avg(e[n].map(x => x.house)))} win ${f(avg(e[n].map(x => +x.win)))} turns ${f(avg(e[n].map(x => x.turns)))}`);
  const b = {}; for (const x of L) if (x.bounty) { const q = b[x.bounty[0]] = b[x.bounty[0]] || [0, 0]; q[1]++; if (x.bounty[1]) q[0]++; }
  console.log('bounties', Object.entries(b).map(([k, v]) => `${k} ${(100 * v[0] / v[1]).toFixed(0)}%`).join('  '));
  const w = {}; for (const x of L) if (x.k === 'fight') (w[x.w || 'clear'] = w[x.w || 'clear'] || []).push(x.house);
  console.log('houses lost by weather', Object.entries(w).map(([k, v]) => `${k} ${f(avg(v))}`).join('  '));
  if (L.some(x => x.stall)) console.log('STALLS', L.filter(x => x.stall).length);
  if (process.env.CARDS) {
    const s = {}, base = avg(res.map(r => r.log.length));
    for (const r of res) for (const c of new Set(r.picked)) (s[c] = s[c] || []).push(+!r.dead);
    console.log('win rate with card; base', f(avg(res.map(r => +!r.dead))), Object.entries(s).filter(x => x[1].length > 7).map(([k, v]) => [k, avg(v), v.length]).sort((a, b) => b[1] - a[1]).map(x => `${x[0]} ${f(x[1])} (${x[2]})`).join(', '), 'never picked:', Object.keys(UT.CARDS).filter(k => 'cur'.includes(UT.CARDS[k].r) && UT.CARDS[k].r && !s[k]).join(' '));
  }
}
if (!isMainThread) {
  for (const [crew, storm, seed] of workerData.list) parentPort.postMessage(playRun(crew, storm, seed, workerData.o));
} else if (process.env.CAREER) {
  const [runs = 12, , , miss = 0.45, beam = 1] = process.argv.slice(2), m = UT.metaInit({ wins: 0, storm: 0 }); let crew = 'breakwater', storm = 0;
  for (let i = 1; i <= +runs; i++) {
    const r = playRun(crew, storm, (Math.random() * 1e9) | 0, { miss: +miss, beam: +beam, meta: m }), got = m.coins;
    const next = UT.CREWS.find(c => c.price && !UT.hasCrew(m, c.id)), buy = next && UT.buyCrew(m, next.id);
    console.log(`run ${i} ${crew} storm ${storm}: ${r.dead ? 'lost at ' + r.dead : 'won'}, purse ${got}${buy ? ', bought ' + next.id : ''}, objectives ${Object.keys(m.done).join(' ')}`);
    if (!r.dead && storm < 5) storm++; const own = UT.CREWS.filter(c => UT.hasCrew(m, c.id)); crew = buy ? next.id : own[i % own.length].id;
  }
} else {
  const [runs = 30, crew = 'all', storm = 0, miss = 0.35, beam = 2] = process.argv.slice(2);
  const crews = crew === 'all' ? UT.CREWS.map(c => c.id) : [crew], jobs = [], res = [], t0 = Date.now();
  for (let i = 0; i < +runs; i++) for (const c of crews) jobs.push([c, +storm, 1000 + i * 7919]);
  const T = Math.min(jobs.length, Math.max(1, os.cpus().length - 2));
  let open = T;
  for (let t = 0; t < T; t++) {
    const w = new Worker(__filename, { workerData: { list: jobs.filter((_, i) => i % T === t), o: { miss: +miss, beam: +beam } } });
    w.on('message', r => res.push(r));
    w.on('error', e => { console.error('WORKER', e); process.exitCode = 1; });
    w.on('exit', () => { if (!--open) report(res, (Date.now() - t0) / 1000); });
  }
}
