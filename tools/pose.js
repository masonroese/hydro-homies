// Test helper: jump straight to a screen. POSE('shop'), POSE('fight','elite',1,'furnace') ...
window.POSE = (k, kind, act, crew) => {
  const R = UT.newRun(crew || 'breakwater', 0, 77); window.TR = R; R.st.t0 = Date.now(); R.pearls = 160; R.beacon = 9;
  for (let i = 0; i < (act || 0); i++) { UT.nextAct(R); for (const c of UT.rollCards(R, R, 3)) UT.addCard(R, c.id, 0); UT.giveRelic(R, R); }
  UT.giveBottle(R, R, 'fire' in UT.BOTTLES ? 'fire' : Object.keys(UT.BOTTLES)[0]); UT.giveBottle(R, R, Object.keys(UT.BOTTLES)[3]);
  R.row = 2; R.col = R.map.nodes[2].findIndex(x => x); R.path = [[2, R.col]];
  if (k === 'fight') { const all = R.map.nodes.flat().filter(Boolean), n = kind === 'boss' ? R.map.boss : all.filter(q => q.k === (kind || 'fight')).pop() || all.filter(q => q.k === 'fight').pop(); R.row = n.r; R.col = n.c; R.scr = { k: 'fight' }; UT.dbg.set(R, UT.startFight(R, n), n); return n.enc.start.join(); }
  const S = { shop: () => ({ k, s: UT.makeShop(R) }), reward: () => ({ k, rw: { kind: kind || 'elite', notes: ['Bounty: 20 pearls'], pearls: 31, cards: UT.rollCards(R, R, 3), bottle: UT.rollBottle(R, R), bottleOpen: true, relic: UT.rollRelic(R, R), choose: kind === 'boss' ? Object.keys(UT.RELICS).filter(r => UT.RELICS[r].r === 'b').slice(0, 3) : undefined } }), rest: () => ({ k }), event: () => ({ k, id: kind || 'wreck' }), chest: () => ({ k, id: UT.giveRelic(R, R) }), map: () => ({ k }), end: () => ({ k, won: kind ? 1 : 0, why: 'The Beacon went out.' }) }[k]();
  R.scr = S; UT.dbg.set(R); (k === 'end' ? UT.dbg.endRun : UT.dbg[k])();
};
