// Hydro Homies: the hand-made pixel-art roster. Each character has three idle frames, one per sheet,
// in 80x80 cells with the feet at (40, 72). Until the sheets load, or if they fail to, the sprites
// drawn in code (art.js) are used instead.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART, base = A.sprite;
A.drawnSprite = base;
// type: [cell x, cell y, rest ms, action ms]
const CELLS = {frogman: [160, 480, 920, 590], walrus: [240, 480, 1120, 540], otter: [320, 480, 1020, 440], bosun: [0, 0, 900, 650], harpooner: [80, 0, 1020, 490], keeper: [160, 0, 1120, 540], kite: [240, 0, 920, 590], dynamo: [320, 0, 1020, 440], lineman: [400, 0, 1120, 490], stoker: [480, 0, 920, 540], bellows: [560, 0, 1020, 590], wick: [0, 80, 1120, 440], selkie: [80, 80, 920, 490], drifter: [160, 80, 1020, 540], sluice: [240, 80, 1120, 590], sapper: [320, 80, 920, 440], fuse: [400, 80, 1020, 490], mortar: [480, 80, 1120, 540], mimic: [560, 80, 920, 590], jester: [0, 160, 1020, 440], shade: [80, 160, 1120, 490], drummer: [160, 160, 920, 540], bugler: [240, 160, 1020, 590], piper: [320, 160, 1120, 440], bulkhead: [400, 160, 920, 490], rivet: [480, 160, 1020, 540], anchor: [560, 160, 1120, 590], nipper: [0, 240, 1250, 340], spitter: [80, 240, 1020, 490], urchin: [160, 240, 1120, 540], skipper: [240, 240, 920, 590], puffer: [320, 240, 1020, 440], hermit: [400, 240, 1120, 490], sawfish: [480, 240, 920, 540], jelly: [560, 240, 1020, 590], eel: [0, 320, 1120, 440], angler: [80, 320, 920, 490], conch: [160, 320, 1020, 540], brood: [240, 320, 1120, 590], kelper: [320, 320, 920, 440], worm: [400, 320, 1020, 490], egg: [480, 320, 1120, 540], fry: [560, 320, 920, 590], oldpincers: [0, 400, 1020, 440], matron: [80, 400, 1120, 490], stormray: [160, 400, 920, 540], gulper: [240, 400, 1020, 590], ironsaw: [320, 400, 1120, 440], choir: [400, 400, 920, 490], dredger: [480, 400, 1020, 540], bell: [560, 400, 1120, 590], tentacle: [0, 480, 920, 440], mother: [80, 480, 1020, 490], barrel: [0, 560, 1120, 540], buoy: [80, 560, 920, 590], rod: [160, 560, 1020, 440]};
// How tall each pixel sprite stands, in game units (measured across all three poses): where health pips sit.
const TOPS = {frogman: 79, walrus: 78, otter: 75, bosun: 78, harpooner: 78, keeper: 75, kite: 83, dynamo: 78, lineman: 78, stoker: 78, bellows: 78, wick: 78, selkie: 78, drifter: 78, sluice: 78, sapper: 78, fuse: 75, mortar: 78, mimic: 78, jester: 75, shade: 77, drummer: 78, bugler: 78, piper: 78, bulkhead: 78, rivet: 78, anchor: 78, nipper: 55, spitter: 56, urchin: 55, skipper: 67, puffer: 57, hermit: 54, sawfish: 58, jelly: 58, eel: 56, angler: 60, conch: 54, brood: 54, kelper: 62, worm: 67, egg: 38, fry: 38, oldpincers: 68, matron: 74, stormray: 68, gulper: 67, ironsaw: 58, choir: 73, dredger: 68, bell: 75, tentacle: 77, mother: 80, barrel: 77, buoy: 77, rod: 74};
const CELL = 80, FX = 40, FY = 72;
// The separately packed monsters use the same origin and keep the timings from art.js.
const MONSTER_TOPS = { mantis: 55, hagfish: 65, inkfish: 67, bullshark: 78, wrack: 75 };
// The sprite box from art.js: 220 x 180 game units, feet at (110, 145), at A.pixelSize units a pixel.
const P = A.pixelSize, W = Math.round(220 / P), H = Math.round(180 / P), OX = Math.round(110 / P) - FX, OY = Math.round(145 / P) - FY;
const here = (document.currentScript && document.currentScript.src) || location.href;
const sheets = [0, 1, 2].map(i => { const im = new Image(); im.src = new URL('sprites/roster-' + i + '.png', here).href; return im; });
let ready = false;
Promise.all(sheets.map(im => im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; })))
  .then(() => { ready = true; cache.clear(); Object.assign(A.TOP, TOPS); if (A.onPixels) A.onPixels(); })
  .catch(() => { /* keep the drawn sprites */ });
A.pixelArt = () => ready;

const cache = new Map();
// The new monsters and all Super variants use horizontal strips of three frames.
const strips = new Map();
const stripReady = im => im.complete && im.naturalWidth === CELL * 3 && im.naturalHeight === CELL;
const strip = (folder, type) => {
  const path = 'sprites/' + folder + '/' + type + '.png';
  let im = strips.get(path);
  if (!im) {
    im = new Image();
    if (folder === 'monsters') im.onload = () => {
      if (!stripReady(im)) return;
      A.TOP[type] = MONSTER_TOPS[type];
      if (A.onPixels) A.onPixels();
    };
    strips.set(path, im);
    im.src = new URL(path, here).href;
  }
  return stripReady(im) ? im : null;
};
for (const type of Object.keys(MONSTER_TOPS)) strip('monsters', type);

A.sprite = (type, px, tint, frame, sup) => {
  const cell = ready && CELLS[type], monster = MONSTER_TOPS[type] && strip('monsters', type);
  const blue = sup && (cell || monster) && UT.E[type] ? strip('super', type) : null;
  if ((!cell && !monster) || (monster && sup && !blue)) return base(type, px, tint, frame, sup);
  const f = frame === 1 || frame === 2 ? frame : 0, key = type + '|' + f + '|' + (tint || '') + (blue ? '|s' : '');
  let im = cache.get(key);
  if (im) return im;
  if (cache.size > 300) cache.clear();
  im = document.createElement('canvas'); im.width = W; im.height = H;
  const c = im.getContext('2d');
  c.imageSmoothingEnabled = false;
  if (blue || monster) c.drawImage(blue || monster, f * CELL, 0, CELL, CELL, OX, OY, CELL, CELL);
  else c.drawImage(sheets[f], cell[0], cell[1], CELL, CELL, OX, OY, CELL, CELL);
  if (tint) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = tint; c.fillRect(0, 0, W, H); }
  cache.set(key, im);
  return im;
};
// How many times slower than the sheet timings every idle loop runs (characters, and burrows and bubbles in board.js).
A.idleSlow = 1.75;
// Which idle frame a character shows at time t (seconds); ph staggers units so they don't blink in step.
A.idle = (type, t, ph) => {
  const live = A.LIVE[type], cell = CELLS[type] || (live && [0, 0, live[0], live[1]]); if (!cell || (!live && !ready)) return 0;
  const ms = ((t / A.idleSlow + (ph || 0)) * 1000) % (cell[2] + cell[3]);
  if (ms < cell[2]) return 0;
  const action = (ms - cell[2]) / cell[3];
  return action < .28 || action >= .76 ? 1 : 2;
};
})(window);
