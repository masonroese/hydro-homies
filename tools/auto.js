// Paste into the page console (or load with a script tag) to have the bot play the real interface.
// Battles go through the same action path as a player's; every other screen is clicked at random.
(async () => {
  const UT = globalThis.UT, dbg = UT.dbg, sleep = ms => new Promise(r => setTimeout(r, ms));
  const m = { exports: {} }; new Function('module', await (await fetch('tools/bot.js')).text())(m); const bot = m.exports;
  const A = window.AUTO = { log: [], errs: [], on: true, seen: {}, fights: 0, undos: 0, god: true };
  addEventListener('error', e => A.errs.push(e.message + ' @' + e.lineno)); addEventListener('unhandledrejection', e => A.errs.push('rejected ' + (e.reason && e.reason.stack || e.reason)));
  const vis = e => e.offsetParent !== null && !e.disabled, pick = l => l[Math.random() * l.length | 0];
  UT.BOARD.speed = 40;
  while (A.on) {
    await sleep(15);
    const over = document.querySelector('#over'), R = dbg.R;
    if (!R) { A.log.push('no run'); break; }
    if (!over.hidden) {
      const l = [...over.querySelectorAll('.card,.btn')].filter(vis); const b = l.filter(x => !/^(Back|Close)$/.test(x.textContent)); pick(b.length ? b : l).click(); continue;
    }
    const k = R.scr.k; A.seen[k] = (A.seen[k] || 0) + 1;
    if (k === 'end') { A.log.push(`end won=${R.scr.won} act=${R.act} row=${R.row}`); break; }
    if (k === 'fight') {
      const C = dbg.C; if (dbg.busy || !C || C.over) continue;
      if (C.placing) { dbg.drop(pick(UT.landings(C))); continue; }
      if (A.god) { C.beacon = Math.max(C.beacon, 9); for (const u of UT.wardens(C)) u.hp = u.max; if (C.boss && C.turn > 3) for (const b of UT.monsters(C)) if (b.boss) b.hp = Math.min(b.hp, 3); }
      if (A.pause && A.pause(C, R)) { A.log.push('paused'); A.on = false; break; }
      const plan = bot.turn(C, { beam: 2, miss: .5, plan: 1 });
      for (const a of plan) {
        while (dbg.busy) await sleep(5);
        if (dbg.C.over || dbg.R.scr.k !== 'fight') break;
        await dbg.play(c => bot.apply(c, a));
        if (Math.random() < .1 && !dbg.busy && !document.querySelector('#bUndo').disabled) { document.querySelector('#bUndo').click(); A.undos++; break; }
      }
      while (dbg.busy) await sleep(5);
      if (dbg.R.scr.k !== 'fight' || dbg.C.over) continue;
      if (R.bottles.length && Math.random() < .5) { const b = document.querySelector('.bot.full'); b.click(); const t = UT.BOARD.ui.targets && UT.BOARD.ui.targets[0]; if (t) { const p = UT.BOARD.screen(t.x, t.y); const cv = document.querySelector('#cv'); cv.dispatchEvent(new PointerEvent('pointerup', { clientX: p[0] ?? p.x, clientY: p[1] ?? p.y, pointerType: 'mouse' })); while (dbg.busy) await sleep(5); A.bott = (A.bott || 0) + 1; } }
      if (dbg.R.scr.k === 'fight' && !dbg.C.over) { const t = dbg.C.turn; document.querySelector('#bEnd').dataset.sure = 1; document.querySelector('#bEnd').click(); while (dbg.busy) await sleep(5); if (dbg.C && !dbg.C.over && dbg.C.turn === t) A.errs.push('turn stuck ' + t); if (t === 1) A.fights++; }
      continue;
    }
    const l = [...document.querySelectorAll('#screen .node.open,#screen .card,#screen .btn,#screen .opt,#screen button.loot')].filter(vis);
    if (!l.length) { A.errs.push('nothing to click on ' + k); break; }
    const e = pick(l); A.last = k + ':' + e.textContent.slice(0, 30); e.click();
  }
  A.done = true;
})();
