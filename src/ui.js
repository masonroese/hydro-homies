// Hydro Homies: screens, input, saving.
(function (G) {
'use strict';
const UT = G.UT, A = UT.ART, B = UT.BOARD, SND = UT.SND, { CARDS, RELICS, BOTTLES, ix } = UT;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (cls, html, tag) => { const d = document.createElement(tag || 'div'); if (cls) d.className = cls; if (html !== undefined) d.innerHTML = html; return d; };
const img = (kind, id) => A.icon(kind, id);
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const snd = n => SND.fx(n);
const hud = $('#hud'), scr = $('#screen'), over = $('#over'), tip = $('#tip'), hand = $('#hand');

// ---------- what is being played
let R = null, C = null, node = null;
let undo = [], turnStart = null, rewound = false;
let active = null, sel = null, selBottle = -1, hov = null, lastHover = null, fc = null, pre = null, busy = false, dealing = false;
let meta = { wins: 0, runs: 0, best: 0, storm: 0, seen: {}, set: { sound: true, music: true, vol: .5, speed: 1, calm: false } };

// ---------- saving (one browser, best effort)
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('undertow.' + k)); } catch (e) { return null; } },
  set(k, v) { try { if (v === null) localStorage.removeItem('undertow.' + k); else localStorage.setItem('undertow.' + k, JSON.stringify(v)); } catch (e) { /* private window: play on without saving */ } }
};
const saveMeta = () => store.set('meta', meta);
// a dev mode run (R.dev) never touches the saved run, coins, objectives or records
const save = () => { if (R && !R.dev) store.set('run', { R, C: R.scr.k === 'fight' ? C : null, turnStart: R.scr.k === 'fight' ? turnStart : null, rewound }); };

// ---------- text
const fmt = s => s.replace(/\{([^}]+)\}/g, (m, w) => { const k = keyOf(w.split(' ')[0]); return `<b${k ? ` data-key="${k}"` : ''}>${w}</b>`; });
// Keywords left out of the tooltip that covers a whole card. Pointing at the word itself still explains them.
const NOTIP = new Set(['push', 'pull']);
function keysIn(s) {
  const out = [];
  for (const m of s.matchAll(/\{([^}]+)\}/g)) { let k = m[1].toLowerCase(); k = UT.KEYALIAS[k] || k; if (UT.KEY[k] && !NOTIP.has(k) && !out.includes(k)) out.push(k); }
  return out;
}
const keyTip = ks => ks.map(k => `<div><h4>${UT.KEY[k][0]}</h4>${UT.KEY[k][1]}</div>`).join('');
// Every keyword on screen carries data-key: hover or tap one to read what it means. kw finds them in plain text and
// makes them buttons; kwIn does the same for text that may itself sit inside a button, which can't hold another.
const UKEY = { floats: ['Floats', 'Flies over everything and can\'t be swept away by water.'], armoured: ['Armoured', 'Attacks do less damage to it. Collisions and fire get through.'], stunned: ['Stunned', 'Skips its attack this turn.'] };
const keyOf = w => { w = w.toLowerCase(); const k = UT.KEYALIAS[w] || w; return UKEY[w] ? w : UT.KEY[k] || UKEY[k] ? k : null; };
const mark = (s, tag) => s.replace(/[{}]/g, '').replace(/[A-Za-z]+/g, w => { const k = keyOf(w); return k ? `<${tag} class="kw" data-key="${k}">${w}</${tag}>` : w; });
const kw = s => mark(s, 'button'), kwIn = s => mark(s, 'u');
const relicTip = r => { const s = RELICS[r].d, ks = [...new Set((s.match(/[A-Za-z]+/g) || []).map(keyOf))].filter(k => UT.KEY[k] && !NOTIP.has(k) && k !== 'beacon'); return `<div><h4>${RELICS[r].n}</h4>${s}</div>${keyTip(ks)}`; };
const showKey = e => { const [t, d] = UKEY[e.dataset.key] || UT.KEY[e.dataset.key]; const cd = !touch && e.closest('.card'); showTip(`<div><h4>${t}</h4>${d}</div>`, (cd || e).getBoundingClientRect(), !!cd); };
let touch = false;   // was the last press a finger?
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-key]'); if (!b || b.closest('#hand')) return;   // cards in hand: see pointerup
  // inside something that does its own thing when pressed (a reward, a shop item, a choice): a finger on the word
  // explains it instead, and a mouse, which has already read it by hovering, goes through
  const p = b.closest('.card,button:not(.kw)');
  if (p && p.onclick) { if (!touch) return; e.stopPropagation(); e.preventDefault(); }
  showKey(b);
}, true);
// With a battle's hand (live: the diver who would play it, or null) damage shows what it would really deal, coloured where it differs.
function cardText(c, live) {
  if (live === undefined || !C) return CARDS[c.id].d(UT.val(c), c.up);
  const v = UT.shown(C, c, live), t = v.map((n, i) => n === v.base[i] ? n : `<em class="${n > v.base[i] ? 'more' : 'fewer'}">${n}</em>`);
  t.base = v.base; t.now = v.now; t.up = v.some((n, i) => n !== v.base[i]);
  return CARDS[c.id].d(t, c.up);
}
const RARITY = { b: 'Starter', c: 'Common', u: 'Uncommon', r: 'Rare', e: 'Event', boss: 'Boss' };

function setCost(dial, cost, base) {
  const reduced = cost < base;
  dial.firstElementChild.textContent = cost;
  dial.classList.toggle('less', reduced);
  dial.setAttribute('aria-label', reduced ? `${cost} energy, reduced from ${base}` : `${cost} energy`);
}

function cardEl(c, o) {
  o = o || {};
  const d = CARDS[c.id], tx = cardText(c, o.live), plain = tx.replace(/<[^>]+>|[{}]/g, ''), base = UT.listCost(c), cost = o.u ? UT.costOf(C, c, o.u) : UT.baseCost(c);
  const nm = d.n + (c.up ? '+' : '');
  const longName = nm.length > 13 || /\S{12}/.test(nm);
  const type = UT.TYPE[d.ty], rank = RARITY[d.r];
  const rankLabel = ['u', 'r', 'boss'].includes(d.r) ? `<span class="rank">${rank}</span>` : '';
  const e = el(`card a-${d.a} r-${d.r}${d.ty === 'X' ? ' ominous' : ''}${c.up ? ' up' : ''}`,
    `<div class="art" style="background-image:${A.cardBg(c.id)}"></div><div class="nm${longName ? ' long' : ''}">${nm}</div><div class="tx${plain.length > 55 ? ' long' : ''}${plain.length > 78 ? ' dense' : ''}"><span>${fmt(tx)}</span></div><div class="ty" title="${rank ? rank + ' ' : ''}${type}">${type}${rankLabel}</div>`);
  if (d.c >= 0) {
    const dial = el('co gauge', '<span></span>');
    dial.setAttribute('role', 'img');
    setCost(dial, cost, base);
    e.append(dial);
  }
  e.dataset.card = c.id; e.dataset.up = c.up ? 1 : 0; e.tabIndex = 0;
  return e;
}

// ---------- tooltips
const TIPS = {
  beacon: () => `<div><h4>Beacon ${R.beacon} of ${R.maxBeacon}</h4>${UT.KEY.beacon[1]} A battle where no house is touched restores 1.</div>`,
  pearls: () => '<div><h4>Pearls</h4>Spend them at the shop.</div>',
  deck: () => '<div><h4>Your deck (D)</h4></div>', map: () => '<div><h4>Chart (M)</h4></div>', menu: () => '<div><h4>Menu</h4></div>',
  energy: () => '<div><h4>Energy</h4>Cards cost energy. It refills every turn.</div>',
  draw: () => '<div><h4>Draw pile</h4>Tap to look. The order is hidden.</div>', discard: () => '<div><h4>Discard pile</h4>Shuffled back in when the draw pile runs out.</div>',
  undo: () => '<div><h4>Undo (Z)</h4>Take back a move. Playing a card or using a bottle locks in your moves so far; Rewind turn can still take those back.</div>',
  rewind: () => '<div><h4>Rewind turn</h4>Start this turn again from the top. Once per battle.</div>'
};
const powerTip = e => { if (e.dataset.say) return showTip(`<div><h4>${CARDS[e.dataset.power].n}</h4>${fmt(e.dataset.say)}</div>`, e.getBoundingClientRect(), false, true); const c = { id: e.dataset.power, up: +e.dataset.up }, n = +e.dataset.n; showTip(`<div><h4>${CARDS[c.id].n}${c.up ? '+' : ''}${n > 1 ? ` ×${n}` : ''}</h4>${fmt(cardText(c))}${CARDS[c.id].now && C ? ' ' + CARDS[c.id].now(C) : ''}</div>${keyTip(keysIn(cardText(c)))}`, e.getBoundingClientRect(), false, true); };
function showTip(html, r, side, over) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = side ? r.right + 10 : r.left + r.width / 2 - w / 2, y = side ? r.top : r.bottom + 9;
  if (side && x + w > innerWidth - 8) x = r.left - w - 10;
  if (!side && (over || y + h > innerHeight - 8)) y = r.top - h - 9;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px'; tip.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px';
}
const hideTip = () => { tip.hidden = true; };
document.addEventListener('pointerover', e => {
  const t = e.target.closest && e.target.closest('[data-tip],[data-relic],[data-bottle],[data-power],[data-card],[data-key]');
  if (!t) return hideTip();
  if (t.dataset.power) return powerTip(t);
  if (t.dataset.key) return showKey(t);
  if (t.dataset.relic) return showTip(relicTip(t.dataset.relic), t.getBoundingClientRect());
  if (t.dataset.bottle) { const b = BOTTLES[t.dataset.bottle]; return showTip(`<div><h4>${b.n}</h4>${fmt(b.d)}</div>${keyTip(keysIn(b.d))}`, t.getBoundingClientRect()); }
  if (t.dataset.card) {
    const ks = keysIn(CARDS[t.dataset.card].d(UT.val({ id: t.dataset.card, up: +t.dataset.up }), +t.dataset.up));
    if (!ks.length || e.pointerType === 'touch') return hideTip();
    return showTip(keyTip(ks), t.getBoundingClientRect(), true);
  }
  if (TIPS[t.dataset.tip] && R) showTip(TIPS[t.dataset.tip](), t.getBoundingClientRect());
});
document.addEventListener('pointerdown', ev => {
  SND.wake(); touch = ev.pointerType === 'touch'; if (!tip.hidden) hideTip();
  // any press outside the enemy card closes it; pressing the same enemy again leaves it closed
  if (!(ev.target.closest && ev.target.closest('#foe'))) { foeWas = foeId; closeFoe(); }
  if (ev.pointerType === 'touch' && !drag && C && R && R.scr.k === 'fight' && !busy) hover(null);
}, true);

// ---------- top bar
function topbar() {
  if (!R) return;
  const b = C && R.scr.k === 'fight' ? B.shown === undefined ? C.beacon : B.shown : R.beacon;
  $('#beacon b').textContent = `${b}/${R.maxBeacon}`; $('#beacon i').style.width = 100 * b / R.maxBeacon + '%';
  $('#beacon').classList.toggle('low', b <= R.maxBeacon * .34);
  $('#pearls b').textContent = C && R.scr.k === 'fight' ? UT.pearlsNow(R, C) : R.pearls; $('#bDeck b').textContent = R.deck.length;
  $('#relics').innerHTML = R.relics.map(r => `<img src="${img('r', r)}" alt="${RELICS[r].n}" data-relic="${r}">`).join('');
  const bx = $('#bottles'); bx.innerHTML = '';
  for (let i = 0; i < R.slots; i++) {
    const id = R.bottles[i], e = el('bot' + (id ? ' full' : '') + (i === selBottle ? ' sel' : ''), id ? `<img src="${img('b', id)}" alt="${BOTTLES[id].n}">` : '', 'button');
    if (id) { e.dataset.bottle = id; e.onclick = () => clickBottle(i); } else e.disabled = true;
    bx.append(e);
  }
  B.lit = b / R.maxBeacon;
}
B.onBeacon = n => {
  if (!R || R.scr.k !== 'fight') return;
  if (B.shown !== undefined && n < B.shown) { const e = $('#beacon'); e.classList.remove('hurt'); void e.offsetWidth; e.classList.add('hurt'); }
  B.shown = n; topbar();
};
B.onPay = () => { const e = $('#pearls'); e.classList.remove('hurt'); void e.offsetWidth; e.classList.add('hurt'); topbar(); };
// leaving a battle mid-animation takes its card with it
B.onCut = () => $$('.foist').forEach(e => e.remove());
// A card the enemy gives you comes up off its tile, holds in the middle long enough to read, then drops into its pile.
B.onFoist = async (e, [tx, ty], tween) => {
  const c0 = C, n = e.n || 1, cards = Array.from({ length: n }, () => cardEl({ id: e.id, up: 0 })), pile = $(e.pile === 'draw' ? '#pDraw' : '#pDisc'), b = cv.getBoundingClientRect(), p = pile.getBoundingClientRect();
  for (const card of cards) { card.classList.add('foist'); document.body.append(card); }
  cards[0].setAttribute('role', 'status'); cards[0].setAttribute('aria-label', `${n > 1 ? n + ' ' : ''}${CARDS[e.id].n} added to your ${e.pile === 'hand' ? 'hand' : e.pile + ' pile'}`);
  // several come together, side by side in the middle
  const wide = Math.min(cards[0].offsetWidth + 10, (innerWidth - 16 - cards[0].offsetWidth) / Math.max(1, n - 1)), off = i => (i - (n - 1) / 2) * wide;
  const from = [tx + b.left, ty + b.top, .12], mid = [innerWidth / 2, innerHeight * .44, 1], to = e.pile === 'hand' ? [innerWidth / 2, innerHeight - 40, .75] : [p.left + p.width / 2, p.top + p.height / 2, .16];
  const go = (a, z, arc, turn) => t => { const q = t * t * (3 - 2 * t); cards.forEach((card, i) => { const s = a[2] + (z[2] - a[2]) * q; card.style.transform = `translate(${a[0] + (z[0] - a[0]) * q + off(i) * s}px,${a[1] + (z[1] - a[1]) * q - Math.sin(Math.PI * q) * arc}px) translate(-50%,-50%) scale(${a[2] + (z[2] - a[2]) * q}) rotate(${turn * q}deg)`; }); };
  try {
    go(from, mid, 0, 0)(0); snd('deal'); await tween(380, go(from, mid, 40, 0));
    await tween(950, go(mid, mid, 0, 0));
    snd('whoosh'); await tween(460, go(mid, to, 50, e.pile === 'hand' ? 0 : -14));
  } finally { for (const card of cards) card.remove(); }
  if (C !== c0 || e.pile === 'hand') return;
  const b1 = pile.querySelector('b'); b1.textContent = +b1.textContent + n; snd('deal');
  pile.classList.remove('took'); void pile.offsetWidth; pile.classList.add('took');
};
// An omen still in hand as the turn ends: it looms up long enough to read, then what it does happens.
B.onFester = async (e, tween) => {
  const card = cardEl({ id: e.card, up: 0 }); card.classList.add('foist', 'festers'); document.body.append(card);
  card.setAttribute('role', 'status'); card.setAttribute('aria-label', `${CARDS[e.card].n}: ${CARDS[e.card].d().replace(/[{}]/g, '')}`);
  const [x, y] = midCard(), put = (s, o, q) => { card.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s}) rotate(${q || 0}deg)`; card.style.opacity = o; };
  try {
    put(.6, 0); await tween(220, t => put(.6 + .4 * t, t));
    await tween(780, t => put(1, 1, t < .4 ? Math.sin(t * 60) * 2.2 : 0));
    await tween(220, t => put(1 + t * .15, 1 - t));
  } finally { card.remove(); }
};
// ---------- cards on the move between hand and piles. None of this holds the game up: it plays alongside whatever the card does.
const midCard = () => [innerWidth / 2, innerHeight * .5, .85];
let held = null;   // a card that will return waits here, over the board, until its effect is done (B.onEcho)
const centre = r => [r.left + r.width / 2, r.top + r.height / 2];
const hop = (e, cls) => { e.classList.remove('got', 'took'); void e.offsetWidth; e.classList.add(cls); };
// Moves a copy of a hand card from where it was (its rect) to a point. to: [x, y, scale, opacity at the end]
function flyCard(c, r, to, ms, wait, stay, done) {
  const card = cardEl(c, { live: null }); card.classList.add('foist'); document.body.append(card);
  const [x, y] = centre(r), w = card.offsetWidth, at = (a, b, s, q) => `translate(${a}px,${b}px) translate(-50%,-50%) scale(${s}) rotate(${q}deg)`, end = at(to[0], to[1], to[2], stay ? 0 : -10);
  card.style.transform = at(x, y, r.width / w, 0);
  const fin = () => { if (stay) card.style.transform = end; else card.remove(); if (done) done(); };
  card.animate([{ transform: card.style.transform, opacity: 1 }, { opacity: 1, offset: .7 }, { transform: end, opacity: to[3] === undefined ? 1 : to[3] }], { duration: ms, delay: wait || 0, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' });
  setTimeout(fin, ms + (wait || 0));
  return card;
}
const toPile = p => [...centre(p.getBoundingClientRect()), .14];
// The card just played leaves the hand: to the discard pile, up in smoke if it is Spent, to its icon if it is a power.
function sendOff(uid, r, returns) {
  const c0 = C, pile = $('#pDisc'), b1 = pile.querySelector('b'), find = l => l.find(c => c.uid === uid);
  let c;
  if (returns) { c = find(C.hand); if (c) held = flyCard(c, r, midCard(), 300, 0, true); }
  else if ((c = find(C.discard))) {
    b1.textContent = C.discard.length - 1;
    flyCard(c, r, toPile(pile), 430, 0, false, () => { if (C !== c0 || !c0) return; b1.textContent = C.discard.length; hop(pile, 'got'); });
  } else if ((c = find(C.exhaust))) {
    const icon = CARDS[c.id].ty === 'P' && $(`#powers [data-power="${c.id}"][data-up="${c.up ? 1 : 0}"]`);
    if (icon) { const q = icon.getBoundingClientRect(); flyCard(c, r, [q.left + 17, q.top + 17, .14, .6], 430); }
    else flyCard(c, r, [centre(r)[0], centre(r)[1] - 130, r.width / 190 * 1.1, 0], 430);
  }
}
// Cards that have just been drawn slide out of the draw pile one after another, and its count runs down as they leave.
let deals = 0;
function dealIn(l, gap, sound) {
  const c0 = C, no = ++deals, pile = $('#pDraw'), b1 = pile.querySelector('b'), [px, py] = centre(pile.getBoundingClientRect()), top = hand.getBoundingClientRect().top, left = C.draw.length;
  if (l.length) b1.textContent = left + l.length;
  l.forEach((e, i) => {
    const h = e.offsetHeight;   // the card turns about a point 20% below itself, so shrinking pulls it down by that much
    e.style.setProperty('--fx', px - innerWidth / 2 + 'px'); e.style.setProperty('--fy', py - (top + e.offsetTop + h / 2) - .82 * .7 * h + 'px');
    e.classList.add('in'); e.style.animationDelay = i * gap + 'ms';
    setTimeout(() => { if (C !== c0 || no !== deals) return; b1.textContent = left + l.length - i - 1; if (sound) snd('deal'); }, i * gap);
  });
  setTimeout(() => l.forEach(e => e.classList.remove('in')), 480 + l.length * gap);   // even if the page wasn't being drawn
}
// A played card that returns (Echo Shell, Mimic, Piper) drops into the discard pile, then flies back to its place in your hand.
// back: it was in the pile already (From the Top), so it only does the second half.
B.onEcho = async (e, tween) => {
  const c0 = C, card = (!e.back && held && held.isConnected && held) || cardEl(e.card), pile = $('#pDisc'), b1 = pile.querySelector('b'), p = pile.getBoundingClientRect(), slot = $(`#hand .card[data-uid="${e.card.uid}"]`);
  const s = slot && slot.getBoundingClientRect(), disc = [p.left + p.width / 2, p.top + p.height / 2, .16];
  if (card !== held) { card.classList.add('foist'); document.body.append(card); }
  if (!e.back) held = null;
  for (const a of card.getAnimations()) a.cancel();
  const home = s ? [s.left + s.width / 2, s.top + s.height / 2, slot.offsetWidth / card.offsetWidth] : [innerWidth / 2, innerHeight - 40, .75], mid = midCard();
  const go = (a, z, arc, r0, r1) => t => { const q = t * t * (3 - 2 * t); card.style.transform = `translate(${a[0] + (z[0] - a[0]) * q}px,${a[1] + (z[1] - a[1]) * q - Math.sin(Math.PI * q) * arc}px) translate(-50%,-50%) scale(${a[2] + (z[2] - a[2]) * q}) rotate(${r0 + (r1 - r0) * q}deg)`; };
  const bump = () => { pile.classList.remove('took'); void pile.offsetWidth; pile.classList.add('took'); };
  try {
    if (!e.back) {
      go(mid, disc, 0, 0, 0)(0); snd('whoosh'); await tween(480, go(mid, disc, 50, 0, -14));
      if (C !== c0) return;
      card.style.visibility = 'hidden'; b1.textContent = +b1.textContent + 1; snd('deal'); bump();
      await tween(320, () => {});
      if (C !== c0) return;
    }
    card.style.visibility = ''; b1.textContent = C.discard.length; bump(); snd('whoosh');
    await tween(520, go(disc, home, 70, -14, 0));
    snd('deal');
  } finally { card.remove(); if (slot) slot.classList.remove('away'); }
};
$('#beacon img').src = img('m', 'beacon'); $('#pearls img').src = img('m', 'pearl'); $('#bDeck img').src = img('m', 'deck'); $('#bMap img').src = img('m', 'map');

let bt = 0;
B.banner = (s, cls) => { const e = $('#banner'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'go ' + (cls || ''); clearTimeout(bt); bt = setTimeout(() => { e.className = ''; }, 1100); };

// ---------- layout of the board area
function layout() {
  const w = innerWidth, h = innerHeight;
  if (!R || R.scr.k !== 'fight') {
    // the title has nothing but the lighthouse behind it: beside the menu, or between logo and menu on a narrow screen
    const t = $('#title'), side = t && t.querySelector('.lock').offsetWidth < w * .7;
    if (t && side) B.ui.lamp = { x: w * .76, y: h * .74, s: Math.min(h / 155, w / 260) };
    else if (t) { const top = t.querySelector('h1').getBoundingClientRect().bottom, end = t.querySelector('.menu').getBoundingClientRect().top; B.ui.lamp = { x: w / 2, y: end - 12, s: Math.max(.5, Math.min(3.4, (end - top - 24) / 92)) }; }
    return;
  }
  if (w >= 1000) B.setArea({ x: 150, y: 60, w: w - 300, h: h - 60 - (h < 640 ? 104 : 142) });
  else { const s = $('#side').getBoundingClientRect(), top = Math.max(120, s.top + Math.max(...['#turnbox', '#goal'].map(q => $(q).offsetHeight)) + 4); B.setArea({ x: 4, y: top, w: w - 8, h: h - top - 262 - ($('#coach').hidden || $('#coach').classList.contains('brew') ? 0 : $('#coach').offsetHeight + 2) }); }
}
addEventListener('resize', () => { B.resize(); layout(); fitScene(); for (const p of pages) if (p.isConnected) p.fit(); if (R && R.scr.k === 'map') map(); if (C && !busy) drawHand(); });

// ======================================================= battle
function startFight() {
  C = UT.startFight(R, node, true); rewound = false;
  R.scr = { k: 'fight' };
  B.shown = undefined;
  openFight(true);
}
function openFight(fresh) {
  hud.hidden = false; $('#fight').hidden = false; scr.hidden = true; over.hidden = true; B.ui.lamp = null;
  scr.className = '';
  B.act = R.act; B.sync(C); B.shown = C.beacon;
  SND.act = R.act; SND.cue = UT.songCue(R, node); SND.run = R.seed; SND.mood = node.k === 'boss' ? 'boss' : 'fight';
  if (node.k === 'boss') primeBossDap(R.crew);
  if (!rewindArt) {
    rewindArt = new Image();
    rewindArt.src = 'src/sprites/effects/rewind-hourglass.webp';
  }
  undo = []; drops = {}; dropFor = 0; if (fresh || !turnStart) turnStart = pack();
  sel = null; selBottle = -1; busy = false;
  active = null; pin = null;   // nobody is chosen until the player chooses, so a card never goes to the wrong diver
  B.ui.busy = false; B.ui.C = C;
  topbar(); update(); layout(); drawHand(true);
  if (fresh) { B.banner(node.k === 'boss' ? UT.E[node.enc.start[0]].n : node.k === 'elite' ? UT.E[node.enc.start[0]].n : C.limit < 99 ? `Hold for ${C.limit} turns` : 'Fight', node.k === 'fight' ? 'good' : 'bad'); if (node.k === 'boss') snd('bell'); }
  coach(); save();
}
// ---------- choosing where the divers surface, before the first turn
// drops: crew index -> [x, y]. dropFor: whose tile is being chosen.
let drops = {}, dropFor = 0;
const dropSpots = () => UT.landings(C).filter(([x, y]) => !Object.values(drops).some(d => d[0] === x && d[1] === y));
function dropPick(i) { if (busy) return; delete drops[i]; dropFor = i; snd('ui'); update(); inspectUnit(C.placing[i]); }
function dropUndo() { const l = Object.keys(drops); if (busy || !l.length) return; dropPick(+l.sort((a, b) => drops[b][2] - drops[a][2])[0]); }
function dropAt(t) {
  if (busy || !dropSpots().some(([x, y]) => x === t[0] && y === t[1])) return false;
  drops[dropFor] = [t[0], t[1], Object.keys(drops).length]; dropFor = C.placing.findIndex((_, i) => !drops[i]);
  if (dropFor < 0) { diveIn(); return true; }
  snd('step'); hover(null); update(); return true;
}
// All three have a tile: up they come, and the battle begins.
async function diveIn() {
  const c0 = C, tiles = C.placing.map((_, i) => drops[i].slice(0, 2)); drops = {}; dropFor = 0;
  busy = true; closeFoe(); inspect(null); B.ui.hover = null;
  C.log = []; UT.deploy(C, tiles); const log = C.log; C.log = null;
  turnStart = pack(); undo = []; update();
  await B.play(log);
  if (C !== c0 || !R || R.scr.k !== 'fight') return;
  settle(); drawHand(true);
}
const pack = () => ({ C: UT.clone(C), b: R.bottles.slice() });
const unpack = p => { C = UT.clone(p.C); R.bottles = p.b.slice(); };

function refreshForecast() { fc = C.over || C.placing ? null : UT.forecast(C); }
function pushUI() {
  const U = B.ui, u = UT.byId(C, active);
  U.C = C; U.active = active; U.busy = busy; U.pre = pre; U.fc = pre ? pre.F : fc;
  U.moves = !busy && !sel && selBottle < 0 && u && !u.moved ? UT.reach(C, u, UT.moveOf(C, u)) : null;
  U.targets = null; U.dim = null; U.zaps = pre && pre.zaps || null; U.place = null;
  if (C.placing) {
    const spots = dropSpots(), h = U.hover && spots.some(([x, y]) => x === U.hover[0] && y === U.hover[1]) && U.hover;
    U.place = { spots, picks: Object.keys(drops).map(i => ({ type: C.placing[i].type, x: drops[i][0], y: drops[i][1], set: 1 })).concat(h ? [{ type: C.placing[dropFor].type, x: h[0], y: h[1] }] : []) };
    return;
  }
  if (!busy && (sel || selBottle >= 0)) {
    const tg = curTg(), cs = casters(); U.targets = []; U.dim = [];
    if (isGlob()) U.targets = cs.map(q => ({ x: q.x, y: q.y }));
    else for (const q of cs) for (const t of UT.targets(C, q, tg)) (q.id === active || cs[0] !== UT.byId(C, active) ? U.targets : U.dim).push(t);
  }
}
function update() {
  refreshForecast(); pushUI(); sidebar(); crewbar(); if (!passing) inspect(null);
  const u = UT.byId(C, active);
  const orb = $('#orb');
  orb.querySelector('b').textContent = C.energy;
  orb.classList.toggle('none', !C.energy);
  orb.setAttribute('aria-label', `${C.energy} energy remaining`);
  $('#pDraw b').textContent = C.draw.length; $('#pDisc b').textContent = C.discard.length;
  $('#bUndo').disabled = busy || !(C.placing ? Object.keys(drops) : undo).length; $('#bRewind').disabled = busy || rewound || !undo.length && !C.fl.cards && UT.wardens(C).every(w => !w.moved);
  const can = C.hand.some(c => UT.wardens(C).some(w => UT.canPlay(C, c, w) && UT.targets(C, w, UT.tgOf(c, true)).some(t => !(CARDS[c.id].shk && UT.solid(C, t.x, t.y)))));   // a house to Shock isn't worth a reminder
  const E = $('#bEnd'); E.disabled = busy || !!C.placing; E.classList.toggle('ready', !busy && !can && !C.placing); E.classList.remove('doom'); E.textContent = 'End turn';
  if (fc && fc.over === 'lose' && !busy) { E.classList.add('doom'); }
  topbar(); if (selBottle >= 0 || $('#coach').classList.contains('brew')) coach();
  for (const e of $$('#hand .card')) {
    const c = C.hand.find(q => q.uid === +e.dataset.uid); if (!c) continue;
    const w = casterFor(c), dial = e.querySelector('.co');
    e.classList.toggle('off', !w);
    if (dial) setCost(dial, UT.costOf(C, c, w || u), UT.listCost(c));
    const tx = fmt(cardText(c, u || null)), s = e.querySelector('.tx span'); if (e.said !== tx) { e.said = tx; s.innerHTML = tx; }
  }
}
function sidebar() {
  const last = C.turn === C.limit;
  $('#turnbox').innerHTML = C.placing ? `<h2>Choose a landing</h2><span>${UT.W[C.placing[dropFor].type].n}: pick a pale tile.</span>` : C.boss ? `<h2>Turn ${C.turn}</h2><span class="ult${UT.ultIn(C) ? '' : ' now'}">${UT.ultIn(C) ? `Ultimate in ${UT.ultIn(C)} turn${UT.ultIn(C) === 1 ? '' : 's'}` : 'Ultimate this turn!'}</span><span>${C.rage ? `Enraged: +${C.rage} damage` : C.turn < C.floodFrom ? `The tide rises on turn ${C.floodFrom}` : 'The tide is rising'}</span>` : `<h2>Turn ${C.turn} of ${C.limit}</h2>${last ? '<span>Last one</span>' : ''}${C.kind === 'elite' ? UT.eliteLeft(C) ? `<span class="ult${last ? ' now' : ''}">Kill ${UT.nameOf(UT.eliteLeft(C))} or get no rewards</span>` : '<span>Elite down: rewards are yours</span>' : ''}`;
  // the bonus objective and weather: a small chip of icons that opens into the full text
  let rows = '', chips = '';
  if (node.bounty) {
    const b = UT.BOUNTY[node.bounty], [a, z] = b.f(C), done = a >= z && !b.end, miss = b.end && !a, n = b.left ? UT.monstersLeft(C) : 0;
    rows += `<div class="row${done ? ' done' : ''}"><img src="${prizeIcon(node.prize)}" alt=""><span><b>${kwIn(b.d)}</b><br>${done ? 'Done' : b.end ? (miss ? 'Missed' : 'Bounty') : b.left ? n ? plural(n, 'monster') + ' left' : 'Clear for now' : `${Math.min(a, z)} of ${z}`}</span></div>`;
    chips += `<span class="gi${done ? ' done' : ''}"><img src="${prizeIcon(node.prize)}" alt=""><i>${done ? '✓' : miss ? '✗' : b.end ? '' : `${Math.min(a, z)}/${z}`}</i></span>`;
  }
  if (C.weather) { rows += `<div class="row"><img src="${img('m', C.weather)}" alt=""><span><b>${UT.WEATHER[C.weather][0]}</b><br>${kwIn(UT.WEATHER[C.weather][1])}</span></div>`; chips += `<span class="gi"><img src="${img('m', C.weather)}" alt=""></span>`; }
  else if (C.env && C.env.rise) { rows += `<div class="row"><img src="${img('m', 'tide')}" alt=""><span><b>Rising tide</b><br>Marked tiles go under when you end your turn.</span></div>`; chips += `<span class="gi"><img src="${img('m', 'tide')}" alt=""></span>`; }
  const warn = untold(), open = warn || !!meta.seen.goalOpen, G = $('#goal');
  G.classList.toggle('open', open); G.classList.toggle('warn', warn);
  G.innerHTML = rows ? `<button class="gtog" type="button" aria-expanded="${open}" aria-label="${open ? 'Hide' : 'Show'} the bonus objective">${chips}<b class="chev"></b></button><div class="gbody">${rows}${warn ? '<b class="x" aria-hidden="true">✕</b>' : ''}</div>` : '';
  // whoever is being looked at is described below the open box, not behind it
  const g = open && G.querySelector('.gbody'); $('#inspect').style.marginTop = g ? g.offsetHeight + 6 + 'px' : '';
}
// a battle with weather starts with that box open and highlighted, until the player closes it
const untold = () => !!C.weather && !node.told;
$('#goal').addEventListener('click', e => {
  if (e.target.closest('.kw')) return;
  if ($('#goal').classList.contains('warn')) { node.told = 1; meta.seen.goalOpen = 0; save(); }   // a click anywhere on it closes it
  else if (e.target.closest('.gtog')) meta.seen.goalOpen = meta.seen.goalOpen ? 0 : 1;
  else return;
  saveMeta(); snd('ui'); sidebar(); coach();
});
const prizeIcon = p => p === 'bottle' ? img('b', 'rum') : img('m', p === 'beacon' ? 'beacon' : 'pearl');
const faces = {};
// the pixel-art sheets load a moment after start: redraw any face made before them
A.onPixels = () => { for (const t in faces) delete faces[t]; if (C && R && R.scr.k === 'fight') crewbar(); };
const xpNow = t => C && C.xp ? C.xp[t] || 0 : R ? UT.diver(R, t).xp : 0, levelNow = t => UT.levelOf(xpNow(t));
// XP towards the next level, counted from the last one: 20/50, then 20/100, then nothing left to earn
const xpBar = t => { const n = levelNow(t), x = xpNow(t); return n > 2 ? '' : `${x - UT.XP[n - 1]}/${UT.XP[n] - UT.XP[n - 1]}`; };
function crewbar() {
  const bx = $('#crew'); bx.innerHTML = '';
  UT.crewOf(R).w.forEach((t, i) => {
    const pl = C.placing, u = (pl || C.units).find(q => q.type === t), d = UT.W[t];
    const e = el('war' + (u && (pl ? i === dropFor : u.id === active) ? ' on' : '') + (u ? '' : ' dead'), '', 'button');
    const inf = el('', `<b>${d.n}</b><div class="p">${u ? Array.from({ length: u.max }, (_, k) => `<i class="${k < u.hp ? '' : 'x'}"></i>`).join('') : ''}</div><small class="${u && !u.moved && !u.stuck ? 'can' : ''}">${pl ? drops[i] ? 'Ready' : i === dropFor ? 'Choosing' : 'Waiting' : !u ? 'Down' : u.stuck ? 'Stuck' : UT.sunk(C, u) ? 'In water' : u.moved ? 'Moved' : 'Can move'}</small>`);
    faces[t] = faces[t] || A.portrait(t, 52, 54, .56, 1);
    e.append(faces[t], inf, el('lv', `<small>${xpBar(t) ? xpBar(t) + 'xp' : 'Max'}</small>Lv ${levelNow(t)}`, 'span'));
    e.onclick = () => { if (C.placing) return dropPick(i); if (u) { if (sel && curTg().k === 'self' && !isGlob()) return commit({ u, t: { x: u.x, y: u.y } }); pickWarden(u.id); } };
    e.onpointerenter = () => inspectUnit(u || null, d); e.onpointerleave = () => inspect(null);
    e.setAttribute('aria-label', `${d.n}, level ${levelNow(t)}${xpBar(t) ? `, ${xpBar(t)} XP` : ''}`);
    bx.append(e);
  });
  bx.prepend(powersIn());
}
// Every power played this battle, as a round icon over the crew: point at one or tap it to read what it does.
const powersBox = el(''); powersBox.id = 'powers';
let powersFor = null;   // the battle these icons belong to
function powersIn() {
  const l = [];
  for (const c of C.exhaust) if (CARDS[c.id].ty === 'P') { const q = l.find(p => p.id === c.id && p.up === (c.up ? 1 : 0)); if (q) q.n++; else l.push({ id: c.id, up: c.up ? 1 : 0, n: 1 }); }
  const hands = C.st.hands || 0; if (hands) l.push({ id: 'allhands', up: 0, n: hands, say: `Your next {push} goes ${2 * hands} further and its {collision} deals +${hands}.` });   // waiting for a push
  if (C.fl.effect) l.push({ id: 'effect', up: 0, n: C.fl.effect, say: `Your next ${C.fl.effect > 1 ? C.fl.effect + ' {Lobs}' : '{Lob}'} this turn ${C.fl.effect > 1 ? 'happen' : 'happens'} twice.` });
  const old = powersFor === node ? [...powersBox.children].map(e => e.dataset.key0) : null;
  const key = p => `${p.id}|${p.up}|${p.n}`;
  if (old && old.join() === l.map(key).join()) return powersBox;
  powersFor = node; powersBox.innerHTML = '';
  for (const p of l) {
    const e = el(old && !old.includes(key(p)) ? 'new' : '', p.n > 1 ? `<b>${p.n}</b>` : '', 'button');
    e.dataset.power = p.id; e.dataset.up = p.up; e.dataset.n = p.n; e.dataset.key0 = key(p); e.style.backgroundImage = A.cardBg(p.id);
    if (p.say) e.dataset.say = p.say;
    e.setAttribute('aria-label', `${CARDS[p.id].n}: ${(p.say || cardText(p)).replace(/<[^>]+>|[{}]/g, '')}`);
    e.onclick = () => powerTip(e); e.onfocus = () => { if (e.matches(':focus-visible')) powerTip(e); }; e.onblur = hideTip;
    setTimeout(() => e.classList.remove('new'), 800);
    powersBox.append(e);
  }
  return powersBox;
}
// Pressing a diver chooses them and keeps their info up; pressing them again, or anywhere else, lets them go.
function dropWarden() { if (busy || active === null) return; active = null; pin = null; sel = null; pre = null; hand.className = ''; for (const e of $$('#hand .card')) e.classList.remove('sel'); snd('ui'); hover(null); update(); }
function pickWarden(id) {
  if (busy) return;
  if (active === id && !sel) return dropWarden();
  pin = id; active = id; snd('ui');
  // a card the new diver can't play lets go; one it can stays picked
  if (sel && !casterFor(sel)) { sel = null; pre = null; hand.className = ''; for (const e of $$('#hand .card')) e.classList.toggle('sel', false); }
  hover(null); update();
}

// ---------- the hand
function drawHand(deal) {
  hand.innerHTML = '';
  const n = C.hand.length; if (!n) { hand.className = ''; return; }
  const wide = innerWidth >= 1000, probe = cardEl(C.hand[0]); hand.append(probe); const cw = probe.offsetWidth; probe.remove();
  const room = wide ? innerWidth - 2 * 250 - cw : innerWidth - cw - 22, gap = Math.min(cw + 4, n > 1 ? room / (n - 1) : 0);
  C.hand.forEach((c, i) => {
    const e = cardEl(c, { u: casterFor(c) || UT.byId(C, active), live: UT.byId(C, active) || null }), q = i - (n - 1) / 2;
    e.dataset.uid = c.uid; e.style.setProperty('--x', q * gap + 'px'); e.style.setProperty('--y', Math.abs(q) ** 1.6 * (wide ? 2.6 : 1.6) + 'px'); e.style.setProperty('--r', q * (wide ? 1.9 : 1.2) + 'deg'); e.style.zIndex = i + 1;
    if (sel && sel.uid === c.uid) e.classList.add('sel');
    e.classList.toggle('off', !casterFor(c));
    e.addEventListener('pointerdown', ev => grab(ev, c));
    e.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.stopPropagation(); press(c); } });
    hand.append(e);
  });
  hand.className = sel ? 'aim' : '';
  if (deal) dealIn($$('#hand .card'), 90, true);
}
// Cards that don't care who plays them can be dropped anywhere.
const GLOB = new Set(['spyglass', 'eye', 'furnace', 'phoenix', 'rekindle', 'echo', 'rally', 'century', 'detonate', 'kelp', 'telegraph', 'prime', 'shovel', 'finale', 'riff', 'bravura', 'fan', 'flashover', 'fathom', 'salvo', 'effect', 'places', 'finalchord', 'fromthetop', 'overpressure']);
const isGlob = () => selBottle >= 0 ? curTg().k === 'self' : !!sel && ('PX'.includes(CARDS[sel.id].ty) || GLOB.has(sel.id));
const curTg = () => selBottle >= 0 ? BOTTLES[R.bottles[selBottle]].tg : UT.tgOf(sel);
// Who could play the selected thing, the chosen diver first.
// Cards are played by the selected diver only; bottles can go to any diver.
function casters() {
  if (selBottle >= 0) return UT.wardens(C).sort((a, b) => (b.id === active) - (a.id === active) || a.slot - b.slot);
  const u = UT.byId(C, active);
  return u && sel && UT.canPlay(C, sel, u) ? [u] : [];
}
function casterFor(c) {
  const tg = UT.tgOf(c), u = UT.byId(C, active); if (!tg || !u) return null;
  return UT.canPlay(C, c, u) && UT.targets(C, u, tg).length ? u : null;
}
function bestGlobal() { return casters()[0] || null; }
// Pressing a card picks it. Pressing it again plays it if there's nothing to aim, or puts it back if there is.
function press(c) {
  const u = !busy && sel && sel.uid === c.uid && curTg().k === 'self' && bestGlobal();
  if (u) commit({ u, t: { x: u.x, y: u.y } }); else select(c);
}
function select(c) {
  if (busy) return;
  if (sel && c && sel.uid === c.uid) c = null;
  selBottle = -1;
  if (c && !casterFor(c)) {
    snd('no');
    const u = UT.byId(C, active), d = CARDS[c.id];
    nudge(d.c < 0 ? `${d.n} can't be played` : !u ? 'Choose a diver first' : UT.costOf(C, c, u) > C.energy ? 'Not enough energy' : d.need && !d.need(C, u) ? d.no : UT.canPlay(C, c, u) ? 'No target in reach' : `${UT.W[u.type].n} can't play that ${UT.sunk(C, u) ? 'in the water' : 'here'}`);
    c = null;
  } else snd('pick');
  sel = c;
  pre = null; hov = null;
  for (const e of $$('#hand .card')) e.classList.toggle('sel', !!c && +e.dataset.uid === c.uid);
  hand.className = c ? 'aim' : '';
  update(); syncHover(); coach();
}
let nt = 0;
function nudge(s) { const e = $('#banner'); e.textContent = s; e.className = ''; e.style.fontSize = '34px'; void e.offsetWidth; e.className = 'go'; clearTimeout(nt); nt = setTimeout(() => { e.style.fontSize = ''; }, 1000); }

let drag = null;
function grab(ev, c) {
  if (ev.button) return;
  ev.preventDefault(); ev.stopPropagation(); SND.wake(); hideTip();
  if (busy) { B.rush(true); return; }
  drag = { c, x: ev.clientX, y: ev.clientY, was: sel && sel.uid === c.uid, key: ev.target.closest && ev.target.closest('[data-key]'), moved: false, id: ev.pointerId };
}
addEventListener('pointermove', ev => {
  if (!drag || ev.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 14) { drag.moved = true; if (!sel || sel.uid !== drag.c.uid) select(drag.c); if (!sel) { drag = null; return; } }
  if (drag && drag.moved) { lastHover = [ev.clientX, ev.clientY]; syncHover(); }
});
addEventListener('pointerup', ev => {
  if (!drag || ev.pointerId !== drag.id) return;
  const d = drag; drag = null;
  if (!d.moved) {
    const r = d.key && d.key.getBoundingClientRect(); press(d.c);
    // pressing a keyword picks the card as usual and says what the word means
    if (r && sel && sel.uid === d.c.uid && !busy) { const [t, x] = UKEY[d.key.dataset.key] || UT.KEY[d.key.dataset.key]; showTip(`<div><h4>${t}</h4>${x}</div>`, { left: r.left, width: r.width, top: Math.min(r.top, ...[...hand.children].filter(e => e.classList.contains('sel')).map(e => e.getBoundingClientRect().top - 8)), bottom: innerHeight }); }
    return;
  }
  const onHand = ev.clientY > innerHeight - (innerWidth >= 1000 ? 120 : 100);
  const t = onHand ? null : resolve(ev.clientX, ev.clientY);
  if (t) commit(t); else if (sel) { select(sel); }
});
addEventListener('pointercancel', () => { drag = null; });

// Turns a point on the board into (diver, target) for the selected card.
function resolve(mx, my) {
  if (!sel && selBottle < 0) return null;
  const p = B.pick(mx, my), tg = curTg(), cs = casters(), tries = [p.tile, p.body].filter(Boolean);
  if (isGlob()) { const u = bestGlobal(); return u && (p.tile || p.body) ? { u, t: { x: u.x, y: u.y } } : null; }
  for (const t of tries) for (const u of cs) { const q = UT.targets(C, u, tg).find(z => z.x === t[0] && z.y === t[1]); if (q) return { u, t: q }; }
  if (tg.k === 'dir' || tg.k === 'line' || tg.k === 'melee') for (const t of tries) for (const u of cs) {
    const dx = t[0] - u.x, dy = t[1] - u.y; if (!dx === !dy) continue;
    const q = UT.targets(C, u, tg).find(z => z.dx === Math.sign(dx) && z.dy === Math.sign(dy)); if (q && (tg.k !== 'melee' || Math.abs(dx + dy) < 2)) return { u, t: q };
  }
  return null;
}
function preview(r) {
  const D = UT.clone(C); D.log = [];
  const ok = selBottle >= 0 ? UT.useBottle(D, R.bottles[selBottle], r.u.id, r.t) : UT.play(D, sel.uid, r.u.id, r.t);
  if (!ok) return null;
  const dead = {}, zaps = D.log.filter(e => e.t === 'shock');
  for (const e of D.log) if (e.t === 'die' || e.t === 'swept') dead[e.id] = { x: e.x, y: e.y, how: e.t };
  D.log = null;
  return { D, F: D.over ? D : UT.forecast(D), dead, zaps: zaps.length ? zaps : null, user: r.u.id, t: r.t, lob: curTg().k === 'lob' };
}
const syncHover = () => { if (lastHover && !busy) hover(lastHover); };
function hover(pt) {
  const U = B.ui; U.walkTo = null; U.focus = null; U.hover = null; U.house = null; pre = null; hov = null;
  if (pt && C && !busy && R.scr.k === 'fight') {
    const p = B.pick(pt[0], pt[1]); U.house = p.house;
    if (C.placing) { U.hover = p.tile; inspectAt(p); return pushUI(); }
    if (sel || selBottle >= 0) {
      const r = resolve(pt[0], pt[1]);
      if (r) { hov = r; pre = preview(r); U.hover = isGlob() ? null : [r.t.x, r.t.y]; }
      if (innerWidth < 1000) inspect(null); else inspectAt(p);
    } else {
      const u = UT.byId(C, active), t = p.tile;
      const q = (t && UT.at(C, t[0], t[1])) || (p.body && !(t && U.moves && U.moves.has(ix(t[0], t[1]))) && UT.at(C, p.body[0], p.body[1]));
      if (q) { U.hover = [q.x, q.y]; if (q.side === 'e') U.focus = q.id; }
      else if (t) { U.hover = t; if (u && !u.moved && U.moves && U.moves.has(ix(t[0], t[1]))) { U.walkTo = t; const D = UT.clone(C); if (UT.moveWarden(D, u.id, t[0], t[1])) { pre = { D, F: D.over ? D : UT.forecast(D), dead: {}, t: { x: u.x, y: u.y } }; } } }
      inspectAt(p);
    }
  } else inspect(null);
  aimTip(pt); pushUI(); sidebar();
}
// Pointing at a purple attack (its line or a tile it covers) says what it is up to; the monster's own box says it too. Not while aiming a card.
let aiming = false;
function aimTip(pt) {
  const t = B.ui.hover, l = pt && t && !sel && selBottle < 0 && !C.placing && !busy && $('#foe').hidden ? UT.monsters(C).filter(u => illText(u) && UT.aimLine(C, u).some(([x, y]) => x === t[0] && y === t[1])) : [];
  if (!l.length) { if (aiming) { aiming = false; hideTip(); } return; }
  const b = cv.getBoundingClientRect(), [x, y] = B.screen(t[0], t[1]);
  aiming = true; showTip(l.map(u => `<div class="ill"><h4>${UT.nameOf(u)}</h4>${illText(u)}</div>`).join(''), { left: b.left + x - 30, width: 60, top: b.top + y - 74, bottom: b.top + y + 24 });
}
const cv = $('#cv');
cv.addEventListener('pointermove', ev => { if (drag || ev.pointerType === 'touch') return; lastHover = [ev.clientX, ev.clientY]; if (C && R && R.scr.k === 'fight') hover(lastHover); });
cv.addEventListener('pointerleave', ev => { if (!drag && ev.pointerType !== 'touch') { lastHover = null; if (C && R && R.scr.k === 'fight') hover(null); } });
let touchAt = '';
cv.addEventListener('pointerup', ev => {
  if (drag || !C || !R || R.scr.k !== 'fight') return;
  if (busy) { B.rush(true); return; }
  const pt = [ev.clientX, ev.clientY]; lastHover = ev.pointerType === 'touch' ? null : pt;
  if (ev.button === 2) return cancel();
  if (sel || selBottle >= 0) {
    const r = resolve(...pt);
    if (!r) { cancel(); return; }
    const key = r.u.id + ':' + r.t.x + ',' + r.t.y + (sel ? sel.uid : 'b');
    // fingers can't hover: the first tap shows what would happen, the second does it
    if (ev.pointerType === 'touch' && touchAt !== key) { touchAt = key; hover(pt); return; }
    touchAt = ''; commit(r); return;
  }
  const p = B.pick(...pt), u = UT.byId(C, active), t = p.tile;
  if (C.placing && t && dropAt(t)) return;
  const w = t && UT.at(C, t[0], t[1]);
  if (w && w.side === 'w') return pickWarden(w.id);
  if (t && u && !u.moved && UT.reach(C, u, UT.moveOf(C, u)).has(ix(t[0], t[1]))) return act(() => UT.moveWarden(C, u.id, t[0], t[1]), true);
  const b = p.body && UT.at(C, p.body[0], p.body[1]);
  if (b && b.side === 'w') return pickWarden(b.id);
  if (!b && !(w && w.side === 'e') && active !== null) return dropWarden();
  hover(pt);
  const foe = w && w.side === 'e' ? w : b && b.side === 'e' ? b : null;
  if (foe && foe.id !== foeWas) openFoe(foe);
});
cv.addEventListener('contextmenu', e => { e.preventDefault(); cancel(); });
function cancel() { if (sel) select(sel); else if (selBottle >= 0) { selBottle = -1; pre = null; snd('ui'); update(); syncHover(); } touchAt = ''; }

function commit(r) {
  if (selBottle >= 0) { const i = selBottle, id = R.bottles[i]; selBottle = -1; snd('cork'); return act(() => { if (!UT.useBottle(C, id, r.u.id, r.t)) return false; R.bottles.splice(i, 1); return true; }); }
  const c = sel; sel = null; active = r.u.id;
  act(() => UT.play(C, c.uid, r.u.id, r.t));
}
// Runs one player action: rules first, then the animation catches up.
// Only moves can be undone; a card or bottle clears the undo list (Rewind turn covers those).
async function act(f, move) {
  const before = pack(), rng = C.rng, rev = C.revealed, n = C.hand.length;
  C.log = []; const ok = f(), log = C.log; C.log = null;
  if (!ok) { snd('no'); update(); return; }
  if (!move || C.rng !== rng || C.revealed !== rev) undo = []; else undo.push(before);
  if (!UT.byId(C, active)) active = null;
  pre = null; hov = null; busy = true; touchAt = ''; closeFoe();
  const put = log.find(e => e.t === 'play' && e.uid), was = put && $(`#hand .card[data-uid="${put.uid}"]`), from = was && was.getBoundingClientRect();
  const spots = $$('#hand .card').map(e => [+e.dataset.uid, e.getBoundingClientRect()]);
  deals++; hand.className = ''; update(); drawHand();
  // a card on its way back stays out of the hand until it lands there
  for (const e of log) if (e.t === 'echo') { const q = $(`#hand .card[data-uid="${e.card.uid}"]`); if (q) q.classList.add('away'); }
  if (C.hand.length >= n && C.revealed !== rev) { dealIn($$('#hand .card:not(.away)').slice(-(C.revealed - rev)), 90, true); }
  if (from && !B.calm) sendOff(put.uid, from, log.some(e => e.t === 'echo' && e.card.uid === put.uid));
  // cards the played one threw away (Jettison) go too
  if (put && !B.calm) spots.filter(q => q[0] !== put.uid).forEach(([id, r], i) => { const c = C.discard.find(q => q.uid === id); if (c) flyCard(c, r, toPile($('#pDisc')), 430, 60 + i * 50); });
  B.ui.walkTo = null; B.ui.focus = null; B.ui.hover = null; B.ui.house = null;
  await B.play(log);
  // two or more monsters downed by one move, card or bottle: the crew cheers
  const bossWin = C?.over === 'win' && node?.k === 'boss';
  if (!bossWin && log.filter(e => (e.t === 'die' || e.t === 'swept') && e.side === 'e').length >= 2) snd('yarr');
  settle();
}
function settle() {
  if (held) { held.remove(); held = null; }
  busy = false; B.rush(false);
  if (C.over) return finish();
  save(); update(); syncHover(); coach();
}
// Ending the turn while a diver could still walk asks first, until the box is ticked (R.noNudge, so it lasts the run).
const canWalk = () => UT.wardens(C).filter(w => !w.moved && UT.reach(C, w, UT.moveOf(C, w)).size);
function nudge(l) {
  const n = l.map(w => UT.W[w.type].n), names = n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0];
  snd('ui'); hideTip();
  ask('End the turn?', `${names} can still move.${fc && fc.over === 'lose' ? ' Ending the turn now loses the run.' : ''}`, [['Go back'], ['End turn', () => { $('#bEnd').dataset.sure = 1; endTurn(); }, 'ghost']]);
  const b = el('upck small', '<input type="checkbox"><span>Don’t remind me again this run</span>', 'label'), i = b.firstChild;
  i.onchange = () => { snd('ui'); R.noNudge = i.checked ? 1 : 0; save(); }; over.querySelector('.row').before(b);
}
async function endTurn() {
  if (busy || !C || C.over || C.placing || R.scr.k !== 'fight') return;
  const idle = R.noNudge || $('#bEnd').dataset.sure ? [] : canWalk(); if (idle.length) return nudge(idle);
  if (fc && fc.over === 'lose' && !$('#bEnd').dataset.sure) { $('#bEnd').dataset.sure = 1; $('#bEnd').textContent = 'End the run?'; snd('no'); setTimeout(() => { delete $('#bEnd').dataset.sure; if (C && !busy) $('#bEnd').textContent = 'End turn'; }, 2600); return; }
  delete $('#bEnd').dataset.sure;
  sel = null; selBottle = -1; pre = null; undo = []; meta.seen.ended = 1;
  busy = true; snd('ui'); closeFoe(); hideTip();
  // whatever you didn't play follows into the discard pile
  if (!B.calm) $$('#hand .card').forEach((e, i) => { const c = C.hand.find(q => q.uid === +e.dataset.uid), b1 = $('#pDisc b'); if (c) flyCard(c, e.getBoundingClientRect(), toPile($('#pDisc')), 380, i * 50, false, () => { b1.textContent = +b1.textContent + 1; hop($('#pDisc'), 'got'); }); });
  deals++; hand.innerHTML = ''; hand.className = '';
  C.log = []; UT.endTurn(C); const log = C.log; C.log = null;
  // hold the old numbers until the animation has shown why they changed
  pushUI(); $('#bEnd').disabled = true; $('#bUndo').disabled = true; $('#bRewind').disabled = true; $('#coach').hidden = true;
  await B.play(log);
  if (C.over) { busy = false; B.rush(false); return finish(); }
  turnStart = pack(); undo = [];
  active = null; pin = null;
  settle(); drawHand(true);
}
function doUndo() { if (C && C.placing) return dropUndo(); if (busy || !undo.length) return; unpack(undo.pop()); afterJump(); }
const REWIND_MS = 2500;
let rewindArt = null, cancelRewind = null;
function doRewind() {
  if (busy || !C || C.over || C.placing || rewound || !turnStart) return;
  rewound = true; unpack(turnStart); undo = [];
  busy = B.ui.busy = true;
  afterJump();
  const combat = C, effect = el('rewind-hourglass' + (B.calm ? ' still' : ''));
  effect.setAttribute('role', 'status');
  effect.setAttribute('aria-label', 'Turn rewound');
  effect.style.setProperty('--rewind-time', REWIND_MS + 'ms');
  $('#fight').append(effect);
  const timer = setTimeout(() => {
    cancelRewind();
    if (C !== combat || R?.scr.k !== 'fight') return;
    busy = B.ui.busy = false;
    update(); syncHover(); coach();
  }, REWIND_MS);
  cancelRewind = () => {
    clearTimeout(timer);
    effect.remove();
    B.rush(false);
    cancelRewind = null;
  };
}
function afterJump() { snd('whoosh'); sel = null; selBottle = -1; pre = null; if (!UT.byId(C, active)) active = null; B.refresh(C); B.shown = C.beacon; update(); drawHand(); syncHover(); save(); }
$('#bEnd').onclick = endTurn; $('#bUndo').onclick = doUndo; $('#bRewind').onclick = doRewind;
$('#pDraw').onclick = () => showCards('Draw pile', C.draw.slice().sort((a, b) => CARDS[a.id].n.localeCompare(CARDS[b.id].n)));
$('#pDisc').onclick = () => showCards('Discard pile', C.discard.slice().reverse(), C.exhaust.length ? `${plural(C.exhaust.length, 'card')} spent or in play until the battle ends.` : '');

function clickBottle(i) {
  const id = R.bottles[i];
  if (R.scr.k !== 'fight') {
    const oil = id === 'oil', now = oil && R.beacon < R.maxBeacon;
    return ask(BOTTLES[id].n, bottleInfo(id) + (now ? '' : oil ? ' The Beacon is already full.' : ' Use it in a battle, or pour it away to make room.'), [...(now ? [['Use it', () => { UT.heal(R, 2); R.bottles.splice(i, 1); snd('heal'); topbar(); save(); }]] : []), ['Keep it', null, now ? 'ghost' : 'red'], ['Pour it away', () => { R.bottles.splice(i, 1); topbar(); save(); }, 'ghost']]);
  }
  if (busy || C.placing) return;
  sel = null; hand.className = ''; $$('#hand .card').forEach(e => e.classList.remove('sel'));
  if (selBottle === i && curTg().k === 'self') { const u = bestGlobal(); if (u) return commit({ u, t: { x: u.x, y: u.y } }); }   // nothing to aim: the second press uses it
  selBottle = selBottle === i ? -1 : i; snd('pick'); pre = null;
  update();
}

// ---------- the inspector
// pin: the diver whose info stays in the box whenever nothing else is being pointed at.
let pin = null, shown = '', passing = false;
function inspect(h) {
  passing = !!h;
  const u = !h && pin !== null && C && UT.byId(C, pin), small = innerWidth < 1000;
  // it makes way for the enemy card, and on a phone, where it sits over the board, for aiming and the enemies' turn
  if (u && !u.dead && foeId === null && !(small && (sel || selBottle >= 0 || busy))) h = unitInfo(u);
  h = h || ''; if (h !== shown) { shown = h; $('#inspect').innerHTML = h; }
}
// the abilities a diver has chosen so far, as [name, text]
const learned = t => { const p = UT.diver(R, t).picks, d = UT.W[t]; return [p[0] === 'skill' && [d.t, d.d], p[1] === 'skill' && [d.t2, d.d2]].filter(Boolean); };
// a Super Puffer's burst is bigger than its description says
const aboutFoe = (u, d) => u && u.sup && d.dsup ? d.dsup : u && u.sup && d.boom ? d.d.replace(`dealing ${d.boom}`, `dealing ${u.boom}`) : d.d;
// what a purple attack is up to
const illText = u => { const k = u.intent && !u.stun && UT.ill(C, u); return k === 'card' ? `intends to give ${u.intent.give[1] > 1 ? 'negative cards' : 'a negative card'}` : k ? 'intends to inflict a negative status' : ''; };
const inspectUnit = (u, d0) => inspect(unitInfo(u, d0));
function unitInfo(u, d0) {
  const d = d0 || UT.W[u.type] || UT.E[u.type] || UT.O[u.type], foe = u && u.side === 'e', st = [];
  if (u) { if (u.shield) st.push('Bubbled'); if (u.burn) st.push('Burning'); if (u.crack) st.push('Cracked ' + u.crack); if (u.stuck) st.push('Stuck ' + u.stuck); if (u.stun) st.push('Stunned'); if (u.heavy && foe) st.push('Heavy'); if (u.fly && foe) st.push('Floats'); if (UT.amph(u) && foe) st.push('Amphibious'); if (u.armor) st.push('Armoured'); }
  let h = `${u ? `<span class="hp${foe ? '' : ' w'}">${u.hp}/${u.max}</span>` : ''}<h3>${u ? UT.nameOf(u) : d.n}</h3>`;
  if (d.t) h += `${d.amph ? `<p>${kw('Amphibious')}.</p>` : ''}${learned(d.id).map(([n, x]) => `<p><em>${n}.</em> ${kw(x)}</p>`).join('')}${u && UT.sunk(C, u) ? '<p>Standing in water: no Attacks from here.</p>' : ''}`;
  else h += `<p>${kw(aboutFoe(u, d))}</p>`;
  if (foe && u.intent && !u.stun && u.intent.ult) h += `<p><em>${d.ult.n}</em> this turn. ${kw(d.ult.d)}</p>`;
  else if (foe && u.intent && !u.stun && u.intent.d) h += `<p><em>${u.intent.d} damage</em> this turn.</p>${illText(u) ? `<p class="ill">I${illText(u).slice(1)}.</p>` : ''}`;
  if (st.length) h += `<p>${st.map(kw).join(', ')}</p>`;
  return h;
}
// The enemy card: click or tap a monster and it stays open beside it until the next press.
let foeId = null, foeWas = null;
const tiles = n => `${n} tile${n === 1 ? '' : 's'}`;
const ATK = {
  melee: a => `${a.slam ? 'slams' : 'hits'} the tile in front of it`, tee: () => 'hits three tiles side by side in front of it',
  shot: () => 'shoots in a straight line and hits the first thing in the way', charge: () => 'charges in a straight line, even across water, then hits the first thing in the way and pushes it 1. It sinks if it stops in the sea',
  pull: () => 'hooks the first thing in a straight line and drags it in', beam: a => `hits everything in the next ${tiles(a.n)} in a line`,
  lob: a => `lobs over anything in the way${a.splash ? ' and hits the tiles around the target too' : ''}`,
  burst: () => 'hits all four tiles beside it', burst8: a => `hits all eight tiles around it${a.push ? ' and pushes' : ''}`,
  cross: a => `hits ${tiles(a.n)} out in all four directions`, marks: () => 'slams the marked tiles', egg: () => 'lays an egg',
  ward: a => `bubbles ${a.n} other monster${a.n === 1 ? '' : 's'}`, call: a => `calls ${a.n === 1 ? 'a' : a.n} ${a.n === 1 ? UT.E[a.type].n : (UT.E[a.type].n + 's').replace(/ys$/, 'ies')}`
};
function foeCard(u) {
  const d = UT.E[u.type], row = (l, t) => `<p><em>${l}:</em> ${t}</p>`, it = u.intent;
  let h = `<span class="hp">${u.hp}/${u.max}</span><h4>${UT.nameOf(u)}</h4><p>${kw(aboutFoe(u, d))}</p>`;
  if (u.stun) h += row('This turn', kw('stunned, so it won\'t attack.'));
  else if (it && it.ult) h += row('This turn', `<b>${d.ult.n}.</b> ${kw(d.ult.d)}`);
  else if (it && ATK[it.k]) {
    const dmg = it.d && it.k !== 'egg' ? `${it.d} damage` : '';
    // monsters with one attack already have it described above; the rest say which one is coming
    if (!d.atk) h += row('This turn', `${kw(ATK[it.k](it))}${dmg ? ` for ${dmg}` : ''}.`);
    else if (dmg) h += row('This turn', `${dmg}.`);
    if (illText(u)) h += `<p class="ill">I${illText(u).slice(1)}.</p>`;
  }
  if (u.rage) h += row('Enraged', `hits ${u.rage} harder.`);
  if (d.ult && !(it && it.ult)) { const n = UT.ultIn(C) || 4; h += row('Ultimate', `<b>${d.ult.n}</b>, in ${n} turn${n === 1 ? '' : 's'}. ${kw(d.ult.d)}`); }
  h += row('Moves', d.mv ? `${tiles(d.mv)}${d.leap ? ', over anything' : ''}.` : 'never on its own.');
  if (u.heavy) h += row('Heavy', kw(UT.KEY.heavy[1]));
  if (u.fly) h += row('Floats', 'can\'t be swept away by water.');
  if (UT.amph(u)) h += row('Amphibious', kw(UT.KEY.amphibious[1]));
  if (u.armor) h += row('Armour', kw(`attacks do ${u.armor} less. Collisions and fire get through.`));
  if (u.crack) h += row(`Cracked ${u.crack}`, `takes 1 more from every hit, ${u.crack > 1 ? `for ${u.crack} turns` : 'this turn'}.`);
  if (u.stuck) h += row(`Stuck ${u.stuck}`, 'can\'t move after its next attack.');
  for (const [k, l] of [['shield', 'Bubbled'], ['burn', 'Burning']]) if (u[k]) h += row(l, kw(UT.KEY[UT.KEYALIAS[l.toLowerCase()] || k][1]));
  return h;
}
function openFoe(u) {
  const f = $('#foe'), b = cv.getBoundingClientRect(), [x, y] = B.screen(u.x, u.y);
  foeId = u.id; inspect(null); f.innerHTML = foeCard(u); f.hidden = false; snd('ui');
  const w = f.offsetWidth, h = f.offsetHeight, X = b.left + x, Y = b.top + y, g = 46;
  // beside the monster if there's room, otherwise under or over it, so it stays in view
  let l = X + g, t = Y - h / 2 - 20;
  if (l + w > innerWidth - 8) l = X - g - w;
  if (l < 8) { l = X - w / 2; t = Y + 26; if (t + h > innerHeight - 8) t = Y - 84 - h; }
  f.style.left = Math.max(8, Math.min(innerWidth - w - 8, l)) + 'px'; f.style.top = Math.max(8, Math.min(innerHeight - h - 8, t)) + 'px';
}
function closeFoe() { foeId = null; $('#foe').hidden = true; }
// What ending the turn sets off, in the order the rules run it (resolve and endTurn in engine.js).
// Steps with nothing to do this turn stay in the list, greyed out.
function turnList() {
  const ms = UT.monsters(C).sort((a, b) => a.n - b.n), acts = ms.filter(m => m.intent && !m.stun), burn = C.units.filter(u => u.burn), eggs = ms.filter(m => m.type === 'egg').length;
  const e = C.env, last = !C.boss && C.turn >= C.limit, name = UT.nameOf, L = [];
  const step = (t, now, none) => L.push(`<li${now ? '' : ' class="none"'}><b>${t}</b>${now || none ? `<span>${now || none}</span>` : ''}</li>`);
  const bad = C.hand.filter(c => CARDS[c.id].fester).map(c => CARDS[c.id].n); if (bad.length) step('Omens in your hand', bad.join(', '));
  step('Fire', burn.map(name).join(', '));
  if (e) step(e.rise ? 'Rising tide' : UT.WEATHER[e.k][0], e.k === 'lightning' ? 'Strikes the marked tiles for 3.' : e.k === 'gale' ? kw('Wind pushes everything 1 tile.') : 'The marked tiles fall into the sea.');
  step('Enemies act', acts.length && acts.map((m, i) => `<i>${i + 1}</i> ${name(m)}${m.intent.ult ? `: ${UT.E[m.type].ult.n}` : ''}`).join('<br>'), 'No enemy has an action.');
  const b = UT.boatNext(C);
  if (b) step('The boat sails', b.foe ? `Into ${name(b.foe)}${b.b.shield ? '. Its Bubble will hold.' : ', and both go down.'}` : b.wait ? 'Something is in its way, so it waits.' : '1 tile.');
  if (!last) step('Enemies emerge', C.spawns.length ? `${C.spawns.length} burrow${C.spawns.length === 1 ? '' : 's'}` : '');
  if (C.under && C.under.length) step('Back from underground', `${C.under.map(name).join(', ')}: comes up where it can strike the most divers and houses.`);
  if (last) step('The battle ends', UT.eliteLeft(C) ? `If ${UT.nameOf(UT.eliteLeft(C))} is still alive, you get no rewards.` : 'You held out. The shore is safe.');
  else {
    if (eggs) step('Eggs hatch', `${eggs === 1 ? 'The egg becomes a Fry' : 'Eggs become Fry'}.`);
    L.push('<li><b>Enemies move</b></li>');
  }
  return `<h4>When you end your turn</h4><ol>${L.join('')}</ol>`;
}
function openTurn() {
  const f = $('#foe'), r = $('#turnbox').getBoundingClientRect();
  foeId = 'turn'; inspect(null); f.innerHTML = turnList(); f.hidden = false; snd('ui');
  f.style.left = Math.max(8, r.right - f.offsetWidth) + 'px'; f.style.top = Math.max(8, Math.min(innerHeight - f.offsetHeight - 8, r.bottom + 8)) + 'px';
}
$('#turnbox').addEventListener('click', () => { if (C && !busy && !C.placing && foeWas !== 'turn') openTurn(); });
$('#turnbox').addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; ev.stopPropagation(); if (foeId === 'turn') closeFoe(); else if (C && !busy && !C.placing) openTurn(); });
addEventListener('resize', () => closeFoe());

function inspectAt(p) {
  const t = p.tile, b = (t && UT.at(C, t[0], t[1])) || (p.body && UT.at(C, p.body[0], p.body[1]));
  if (b) return b.id === foeId ? inspect(null) : inspectUnit(b);
  if (!t || pin !== null) return inspect(null);   // tiles don't take the box from a chosen diver
  const i = ix(t[0], t[1]), T = C.T[i], s = C.spawns.find(q => q.x === t[0] && q.y === t[1]);
  if (s) return inspect(`<h3>Burrow</h3><p>A monster comes up when you end your turn. Stand something on it to stop it, for 1 damage.</p>`);
  if (T === UT.HOUSE) { const lm = C.bld && (C.bld.tiles || [C.bld.i]).includes(i) && UT.BLD[C.bld.id]; return inspect(`<span class="hp w">${C.H[i]}</span><h3>${lm ? lm.n : C.H[i] > 1 ? 'Boarding house' : 'Cottage'}</h3><p>Every point of damage dims the ${kw('Beacon')} by ${UT.bldPer(C, i)}.${lm ? ' Keep it standing for the bounty.' : ''}${C.SH[i] ? ` ${kw('Bubbled.')}` : ''}</p>`); }
  if (C.F[i]) return inspect(`<h3>Fire</h3><p>${kw('Anything that stops here starts to burn.')}</p>`);
  if (T === UT.WATER) return inspect('<h3>Deep water</h3><p>' + kw('Monsters pushed in are swept away. Divers can stand here but not attack. Amphibious units are safe here and can attack.') + '</p>');
  if (T === UT.ROCK) return inspect(`<span class="hp w">${C.H[i]}</span><h3>Rock</h3><p>Blocks the way. Good for running monsters into.</p>`);
  if (T === UT.REEDS) return inspect('<h3>Dry reeds</h3><p>Catch fire when anything here is hit.</p>');
  inspect(null);
}

// ---------- first-battle coaching
const STEPS = [
  ['look', () => 'Monsters show their attacks <b>before</b> they happen. Red tiles get hit when you end your turn, and purple ones also leave you a negative status or card. Your job is to keep the houses standing.', () => false, 'Got it'],
  ['move', () => 'Each diver walks once a turn. Pick one, then tap a pale tile.', () => UT.wardens(C).some(w => w.moved)],
  ['card', () => 'With a diver chosen, pick a card. <b>Any diver can play any card</b>, so where you stand decides what it can do.', () => !!sel || C.st.cards > 0],
  ['aim', () => 'Hold over a yellow tile to see exactly what will happen. Attacks move with the monster, so a ' + kwIn('push') + ' makes it miss. Or hit its friend.', () => C.st.cards > 0],
  ['cast', () => 'Red tiles and blinking health show how the turn will end. When it looks good, end the turn.', () => !!meta.seen.ended],
  ['clear', () => 'Last thing: monsters shoved into the <b>sea</b> are gone, however tough. More keep coming until the last turn, so <b>hold out</b>.', () => false, 'Right']
];
function coach() { const e = $('#coach'), was = e.offsetHeight; coachStep(e); if (innerWidth < 1000 && e.offsetHeight !== was) layout(); }
const bottleInfo = id => { const b = BOTTLES[id]; return kwIn(b.d) + keysIn(b.d).map(k => ` <small><b>${UT.KEY[k][0]}:</b> ${UT.KEY[k][1]}</small>`).join(''); };
// A picked bottle says what it does here, and is only used once you confirm or choose a target.
function brew(e) {
  const id = R.bottles[selBottle], glob = isGlob(), can = UT.wardens(C).some(u => UT.targets(C, u, curTg()).length);
  e.hidden = false; e.className = 'brew'; e.innerHTML = `<img src="${img('b', id)}" alt=""><p><strong>${BOTTLES[id].n}</strong>${bottleInfo(id)}${glob ? '' : `<em>${can ? 'Now choose a target.' : 'Nothing to use it on right now.'}</em>`}</p>`;
  const r = el('acts'), no = el('btn small ghost', 'Keep it', 'button'); no.onclick = cancel; r.append(no);
  if (glob) { const y = el('btn small red', 'Use it', 'button'); y.onclick = () => { const u = bestGlobal(); if (!busy && u) commit({ u, t: { x: u.x, y: u.y } }); }; r.append(y); }
  e.append(r);
}
function coachStep(e) {
  if (C && R && R.scr.k === 'fight' && selBottle >= 0 && !busy) return brew(e);
  e.className = '';
  if (!C || R.scr.k !== 'fight' || meta.seen.coach || R.dev || busy || C.placing || untold()) { e.hidden = true; return; }
  let s = STEPS.find(q => !meta.seen['c_' + q[0]]);
  while (s && s[2]()) { meta.seen['c_' + s[0]] = 1; s = STEPS.find(q => !meta.seen['c_' + q[0]]); }
  if (!s) { meta.seen.coach = 1; saveMeta(); e.hidden = true; return; }
  saveMeta();
  e.hidden = false; e.innerHTML = `<p>${s[1]()}</p>`;
  const b = el('', s[3] || 'Skip tips', 'button'); b.onclick = () => { if (s[3]) meta.seen['c_' + s[0]] = 1; else meta.seen.coach = 1; saveMeta(); coach(); }; e.append(b);
}

// ---------- end of a battle
const dapSheets = new Map(), DAP_W = 176, DAP_H = 96;
// The slap, clasp lift, release and finishing move land on the four bass attacks.
const DAP_FRAMES = [0, 115, 245, 452, 1020, 1795, 2240, 2570, 2760, 2950];
let cancelBossDap = null;
function primeBossDap(crew) {
  SND.preloadBossDap();
  if (dapSheets.has(crew)) return;
  const sheet = new Image();
  sheet.src = 'src/sprites/victory/' + crew + '.webp';
  dapSheets.set(crew, sheet);
}
function playBossDap(crew) {
  const cue = SND.bossDap();
  const sheet = dapSheets.get(crew);
  const still = B.calm || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let layer, ctx;
  return new Promise(resolve => {
    let request, watchdog, last = -1;
    const release = completed => {
      cancelAnimationFrame(request); clearTimeout(watchdog); cue.stop();
      if (layer) layer.remove();
      cancelBossDap = null;
      resolve(completed);
    };
    const tick = () => {
      const time = cue.elapsed();
      if (time >= cue.duration) return release(true);
      if (!layer && sheet?.complete && sheet.naturalWidth === DAP_W * DAP_FRAMES.length && sheet.naturalHeight === DAP_H) {
        layer = el('boss-dap');
        layer.setAttribute('aria-hidden', 'true');
        const canvas = document.createElement('canvas');
        canvas.width = DAP_W; canvas.height = DAP_H;
        ctx = canvas.getContext('2d');
        if (ctx) ctx.imageSmoothingEnabled = false;
        layer.append(canvas);
        $('#fight').append(layer);
      }
      if (ctx) {
        let pose = still ? 7 : 0;
        while (!still && pose + 1 < DAP_FRAMES.length && time >= DAP_FRAMES[pose + 1]) pose++;
        if (pose !== last) {
          ctx.clearRect(0, 0, DAP_W, DAP_H);
          ctx.drawImage(sheet, pose * DAP_W, 0, DAP_W, DAP_H, 0, 0, DAP_W, DAP_H);
          last = pose;
        }
        if (!still) layer.style.opacity = Math.max(0, Math.min(1, time / 90, (cue.duration - time) / 200));
      }
      request = requestAnimationFrame(tick);
    };
    cancelBossDap = () => release(false);
    watchdog = setTimeout(() => release(true), cue.duration + 320);
    tick();
  });
}
async function finish() {
  $('#coach').hidden = true; hideTip(); B.ui.targets = B.ui.moves = B.ui.pre = null; B.ui.fc = null; hand.innerHTML = ''; hand.className = '';
  B.ui.active = null; busy = true; B.ui.busy = true;
  const won = C.over === 'win';
  const bossWin = won && node.k === 'boss';
  if (!bossWin) snd(won ? 'win' : 'lose');
  const fled = won && UT.eliteLeft(C);
  B.banner(fled ? 'It got away' : won ? (C.boss ? 'It sinks' : 'Successful defense!') : 'Lights out', won && !fled ? 'good' : 'bad');
  const c = C, n = node, had = R.st.bounties, rw = UT.finishFight(R, c, n);
  if (won) {
    rw.pearlsOpen = rw.pearls > 0; rw.bottleOpen = !!rw.bottle; rw.relicOpen = !!rw.relic;
    R.scr = n.k === 'boss' && R.act === 2 ? { k: 'end', won: 1 } : { k: 'reward', rw };
  } else R.scr = { k: 'end', won: 0, why: c.beacon <= 0 ? 'The Beacon went out.' : 'All three divers are down.' };
  const pay = R.dev ? null : UT.metaBattle(meta, R, c, n, won, R.st.bounties > had); if (rw) rw.earn = pay;
  saveMeta(); save();
  const run = R;
  if (bossWin) {
    if (!await playBossDap(run.crew)) return;
  } else await new Promise(r => setTimeout(r, 1250));
  if (R !== run) return; // quit from the menu during the pause
  if (R.scr.k === 'end') return endRun();
  reward();
}

// ======================================================= screens
function openScreen(cls) {
  if (cancelBossDap) cancelBossDap();
  if (cancelRewind) cancelRewind();
  $('#fight').hidden = true; $('#coach').hidden = true; over.hidden = true; hideTip(); closeFoe(); busy = false;
  hud.hidden = !R; scr.hidden = false; scr.className = cls || 'dim'; scr.innerHTML = ''; scr.scrollTop = 0;
  B.ui.lamp = null; SND.mood = R ? 'calm' : 'title'; if (R) { SND.act = R.act; B.act = R.act; } topbar();
}
const ask = (title, text, btns) => {
  over.hidden = false; over.innerHTML = '';
  const s = el('sheet', `<h1>${title}</h1><p class="sub">${text}</p>`), r = el('row');
  btns.forEach(([l, f, cls], i) => { const b = el('btn ' + (cls || (i ? '' : 'red')), l, 'button'); b.onclick = () => { snd('ui'); over.hidden = true; if (f) f(); }; r.append(b); });
  s.append(r); over.append(s);
};
function showCards(title, list, sub, pick, relics) {
  over.hidden = false; over.innerHTML = ''; over.scrollTop = 0; hideTip();
  const s = el('sheet', `<h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}`), g = el('cards grid'), items = [];
  for (const c of list) {
    const e = cardEl(c), f = () => { snd('pick'); if (pick) pick(c); else viewCard(c, s); };
    e.onclick = f; e.onkeydown = ev => { if (ev.key === 'Enter') { ev.stopPropagation(); f(); } }; items.push(e);
  }
  if (!list.length) items.push(el('sub', 'Nothing here.'));
  const b = el('btn', pick ? 'Back' : 'Close', 'button'); b.onclick = () => { over.hidden = true; hideTip(); snd('ui'); };
  (relics || []).forEach((q, i) => { if (!i) { const h = brk(); h.dataset.page = 1; items.push(h); } items.push(el('loot', `<img src="${img('r', q)}" alt=""><div><b>${RELICS[q].n}</b><span>${kwIn(RELICS[q].d)}</span></div>`)); });
  const pg = pager(over, g, items); s.append(g, pg, b); over.append(s); pg.fit();
}
// One card up close, over the list it came from (from: that list's sheet), with a box to tick for its upgraded text.
function viewCard(c, from) {
  const pg = from.querySelector('.pager'), at = pg.at();
  hideTip(); from.style.display = 'none'; over.scrollTop = 0;
  const s = el('sheet cardview'), r = el('row cards big'), b = el('btn', 'Back', 'button');
  const draw = up => {
    const e = cardEl(Object.assign({}, c, { up })); r.replaceChildren(e);
  };
  draw(c.up ? 1 : 0); s.append(r);
  if (CARDS[c.id].ty !== 'X') {
    const l = el('upck', '<input type="checkbox"><span>Upgraded</span>', 'label'), i = l.firstChild; i.checked = !!c.up;
    i.onchange = () => { snd('ui'); hideTip(); draw(i.checked ? 1 : 0); }; s.append(l);
  }
  b.onclick = () => { snd('ui'); hideTip(); s.remove(); from.style.display = ''; pg.fit(at); };   // the window may have changed size meanwhile
  s.append(b); over.append(s);
}
const order = l => l.slice().sort((a, b) => 'ASPX'.indexOf(CARDS[a.id].ty) - 'ASPX'.indexOf(CARDS[b.id].ty) || CARDS[a.id].n.localeCompare(CARDS[b.id].n));
// Choose a card from the deck to upgrade, remove, copy or change.
function chooseCard(kind, done) {
  const T = { upgrade: ['Upgrade a card', 'See what it becomes before you decide.'], remove: ['Remove a card', 'A thinner deck draws its best cards more often.'], copy: ['Copy a card', ''], transform: ['Change a card', 'It becomes something random, usually better.'] }[kind];
  const l = order(kind === 'upgrade' ? R.deck.filter(UT.canUpgrade) : R.deck);
  showCards(T[0], l, T[1], c => {
    over.innerHTML = ''; over.scrollTop = 0; const s = el('sheet', `<h1>${T[0]}</h1>`), r = el('row cards big' + (kind === 'upgrade' ? ' pair' : ''));
    r.append(cardEl(c)); if (kind === 'upgrade') { r.append(el('arrowup', '→'), cardEl(Object.assign({}, c, { up: 1 }))); }
    const q = el('row'), y = el('btn red', { upgrade: 'Upgrade it', remove: 'Remove it', copy: 'Copy it', transform: 'Change it' }[kind], 'button'), n = el('btn', 'Back', 'button');
    n.onclick = () => chooseCard(kind, done);
    y.onclick = () => {
      let res = null;
      if (kind === 'upgrade') c.up = 1; if (kind === 'remove') UT.removeCard(R, c.cid); if (kind === 'copy') { const k = UT.addCard(R, c.id, c.up); if (c.grow) k.grow = c.grow; } if (kind === 'transform') res = UT.transform(R, c.cid);
      snd(kind === 'remove' ? 'fire' : 'power'); over.hidden = true; topbar(); done(res);
    };
    q.append(y, n); s.append(r, q); over.append(s);
  });
}

// ---------- title
function title() {
  R = null; C = null; openScreen('full'); hud.hidden = true; B.clear(); B.act = 0; B.lit = 1;
  Object.assign(B.ui, { busy: true, C: null, active: null, targets: null, moves: null, pre: null, fc: null, hover: null, house: null, focus: null, walkTo: null });
  const sv = store.get('run'), t = el('', '<div class="lock"><h1><img src="src/title.webp" width="1280" height="497" alt="Hydro Homies"></h1><div class="menu"></div></div>'); t.id = 'title';
  const m = t.querySelector('.menu'), add = (l, f, cls) => { const b = el('btn ' + (cls || ''), l, 'button'); b.onclick = () => { SND.wake(); snd('ui'); f(); }; m.append(b); };
  if (sv && sv.R && sv.R.v === 1) { add('Continue', () => resume(sv), 'red'); add('New run', () => ask('Start over?', 'Your run in progress will be lost.', [['Start a new run', crewSelect], ['Keep it', null, 'ghost']])); } else add('New run', crewSelect, 'red');
  add(`Objectives ${coinChip(meta.coins)}`, objectives, 'ghost'); add('How to play', how, 'ghost'); add('Settings', settings, 'ghost'); add('Dev mode', devMode, 'ghost');
  const f = el('foot', meta.runs ? `${plural(meta.runs, 'run')}, ${plural(meta.wins, 'win')}<br>Best score ${meta.best}` : ''); t.append(f); scr.append(t); layout();
}
// Dev mode: jump straight to any boss, elite or shop with the gear a run would have by then.
let devCrew = 'breakwater', devStorm = 0;
function devMode() {
  R = null; C = null; openScreen('dim'); B.clear();
  const s = el('sheet devsheet', '<h1>Dev mode</h1><p class="sub">Start with a deck and relics to suit that point of a run. Nothing here is saved.</p>');
  const crews = el('row devcrews'), st = el('storm'), dn = el('', '−', 'button'), tx = el(''), up = el('', '+', 'button');
  for (const c of UT.CREWS) { const b = el('btn small', c.n.replace('The ', ''), 'button'), on = () => { for (const q of crews.children) q.setAttribute('aria-pressed', q === b); }; b.onclick = () => { devCrew = c.id; snd('pick'); on(); }; crews.append(b); if (c.id === devCrew) on(); else b.setAttribute('aria-pressed', false); }
  const show = () => { tx.innerHTML = `<b>Storm level ${devStorm}</b>${UT.STORM[devStorm]}`; dn.disabled = !devStorm; up.disabled = devStorm > 4; };
  dn.setAttribute('aria-label', 'Easier'); up.setAttribute('aria-label', 'Harder'); dn.onclick = () => { devStorm--; snd('ui'); show(); }; up.onclick = () => { devStorm++; snd('ui'); show(); }; show(); st.append(dn, tx, up);
  const box = el('devacts'), items = [];
  UT.ACTS.forEach((a, act) => {
    const g = el('devgo'), go = (name, kind, what, foe) => {
      const b = el('loot', `<div><b>${name}</b><span>${kind}</span></div>`, 'button');
      b.prepend(foe ? A.portrait(foe, 64, 58, .5, 0) : Object.assign(new Image(), { src: img('m', 'shop'), alt: '' }));
      b.onclick = () => { const d = UT.devRun(devCrew, devStorm, act, what, what === 'elite' ? foe : null, (Math.random() * 2 ** 31) | 0); R = d.R; R.st.t0 = Date.now(); snd('ui'); enter(d.node); };
      g.append(b);
    };
    go(UT.E[a.boss].n, 'Boss', 'boss', a.boss);
    for (const id of UT.ELITES[act]) go(UT.E[id].n, 'Elite', 'elite', id);
    go('The Shop', 'Shop', 'shop'); go('Fishing Boat', 'Escort', 'boat', 'boat');
    const q = el('devact'); q.append(el('', `Coast ${act + 1}: ${a.n}`, 'h2'), g); items.push(q);
  });
  const bk = el('btn ghost', 'Back', 'button'); bk.onclick = () => { snd('ui'); title(); };
  const pg = pager(scr, box, items); s.append(crews, st, box, pg, bk); scr.append(s); pg.fit();
}
function resume(sv) {
  R = sv.R; node = R.row >= 0 ? UT.nodeAt(R, R.row, R.col) : null; rewound = !!sv.rewound;
  const k = R.scr.k;
  if (k === 'fight' && sv.C) { C = sv.C; turnStart = sv.turnStart || null; return openFight(false); }
  if (k === 'fight') return startFight();
  ({ map, reward, shop, rest, event, chest, end: endRun }[k] || map)();
}
function how() {
  over.hidden = false; over.scrollTop = 0;
  const I = [['m', 'fight', 'Read the red tiles', 'Monsters show exactly what they will hit, and blinking health shows who gets hurt. Purple tiles also leave you a negative status or card. It leaves out anything the wind or the boat will move. The number above each monster is the order they act in.'], ['m', 'beacon', 'Guard the houses', 'Each hit on a house dims the Beacon. It carries over between battles. At 0, the run is over.'], ['m', 'card', 'Any diver, any card', 'Play cards through whoever is best placed. Each diver also walks once a turn.'], ['m', 'tick', 'Level up', 'Divers earn 10 XP for a kill and 25 for an elite. If a monster gets itself killed, everyone earns 3. At levels 2 and 3, choose more health and movement or a special ability.'], ['m', 'push', 'Push beats punch', 'Attacks move with the monster. Push it and it misses, or bites its neighbour. Run it into something and both get hurt.'], ['m', 'swept', 'Use the sea', 'A monster pushed into deep water is gone, whatever its health. Floating ones don\'t care.'], ['m', 'map', 'Build a deck', 'Win cards, relics and bottles on the way along three coasts. Hold out until the turn limit. Each monster you clear means fewer to face next turn.'], ['m', 'coin', 'Earn coins', 'Finishing a run, completing bounties and ticking off objectives all pay coins. Coins are yours to keep, win or lose, and unlock new crews.'], ['m', 'lock', 'Nine crews', 'Three are ready now. The other six each bring their own divers, abilities, relic and starting deck.']];
  over.innerHTML = ''; const s = el('sheet', '<h1>How to play</h1>'), g = el('how'), items = I.map(i => el('', `<img src="${img(i[0], i[1])}" alt=""><span><b>${i[2]}</b>${kwIn(i[3])}</span>`));
  items.push(el('sub', `Keys: 1 to 9 pick a card, Q W E pick a diver, Space ends the turn, Z undoes, Esc lets go. You can also drag cards onto the shore.`, 'p'));
  const b = el('btn red', 'Close', 'button');
  b.onclick = () => { over.hidden = true; snd('ui'); }; const pg = pager(over, g, items); s.append(g, pg, b); over.append(s); pg.fit();
}
function settings() {
  over.hidden = false; over.innerHTML = '';
  const s = el('sheet', '<h1>Menu</h1>'), g = el('set'), S = meta.set;
  const tog = (l, k, f) => { const b = el('btn', '', 'button'), t = () => { b.textContent = `${l}: ${k === 'speed' ? (S.speed > 1 ? 'fast' : 'normal') : S[k] ? 'on' : 'off'}`; }; t(); b.onclick = () => { if (k === 'speed') S.speed = S.speed > 1 ? 1 : 1.8; else S[k] = !S[k]; f(); t(); snd('ui'); saveMeta(); }; g.append(b); };
  const vol = el('vol', '<span></span><input type="range" min="0" max="100" step="5">', 'label'), bar = vol.querySelector('input'), say = () => { vol.firstElementChild.textContent = `Volume: ${bar.value}%`; bar.style.setProperty('--v', bar.value + '%'); };
  bar.value = Math.round(S.vol * 100); say();
  bar.oninput = () => { S.vol = bar.value / 100; applySet(); say(); };
  bar.onchange = () => { snd('ui'); saveMeta(); };   // let go: hear it at the new level
  g.append(vol);
  tog('Sound', 'sound', applySet); tog('Music', 'music', applySet); tog('Animation speed', 'speed', applySet); tog('Fewer effects', 'calm', applySet);
  const add = (l, f, cls) => { const b = el('btn ' + (cls || 'ghost'), l, 'button'); b.onclick = () => { snd('ui'); f(); }; g.append(b); };
  add('How to play', how);
  if (R && R.dev) { add('Back to dev mode', () => { over.hidden = true; devMode(); }); add('Quit to title', () => { over.hidden = true; title(); }); }
  else if (R && R.scr.k !== 'end') { add('Save and quit to title', () => { save(); over.hidden = true; title(); }); add('Abandon run', () => ask('Abandon this run?', 'It ends here and counts as a loss.', [['Keep going'], ['Abandon', () => { R.scr = { k: 'end', won: 0, why: 'You let the lamp go out.' }; endRun(); }, 'ghost']])); }
  add('Close', () => { over.hidden = true; }, 'red');
  s.append(g); if (R) s.append(el('sub', `Seed ${R.seed >>> 0}, storm level ${R.storm}`));
  // CC-BY 4.0 asks for this credit wherever the sounds ship
  s.append(el('sub credits', 'Sound effects: “Pirate Pack Vol 1” by JC Sounds, <a href="https://opengameart.org/content/jc-sounds-pirate-pack-vol-1" target="_blank" rel="noopener">OpenGameArt</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>; converted to mono. '
    + 'Battle music from OpenGameArt: “Arex’s Beat” by Varon Kein, “Gang$tazz” by Alexandr Zhelanov, “New Hip Hop Beat” and “Lazy Saturday” by vandalorum (CC BY 4.0); “Trappist” by axtoncrolley, “Planet Man” by p0ss (CC BY 3.0); re-encoded and levelled. '
    + 'Shore sounds: waves by jasinski and gulls by Rango Mango (CC0). More effects by bart, rubberduck and faxcorp (CC0).'));
  over.append(s);
}
function applySet() { const S = meta.set; SND.setVol(S.vol); SND.setOn(S.sound); SND.setMusic(S.music); B.speed = S.speed; B.calm = S.calm; }
$('#bMenu').onclick = () => { snd('ui'); settings(); };
$('#bDeck').onclick = () => { snd('ui'); showCards('Your deck', order(R.deck), plural(R.deck.length, 'card'), null, R.relics); };
$('#bMap').onclick = () => { snd('ui'); if (R.scr.k === 'map') return; peekMap(); };

// ---------- crew
let crewPick = 'breakwater', stormPick = 0;
const coinChip = n => `<span class="coins"><img src="${img('m', 'coin')}" alt="Coins">${n}</span>`;
function crewSelect() {
  openScreen('dim'); store.set('run', null); B.clear();
  const s = el('sheet crewsheet', ''), top = el('crewtop', '<h1>Who answers the bell?</h1>'), purse = el('', '', 'button'), flow = el('crewflow'), g = el('crews'), about = el('crewbox about'), ws = el('crewbox ws'), pg = pager(scr, flow, [g, about, ws]), act = el('crewact');
  purse.className = 'purse'; purse.title = 'Objectives'; purse.onclick = () => { snd('ui'); objectives(); }; top.append(purse);
  const st = el('storm'), dn = el('', '−', 'button'), up = el('', '+', 'button'), tx = el('');
  const show = () => { tx.innerHTML = `<b>Storm level ${stormPick}</b>${UT.STORM[stormPick]}`; dn.disabled = !stormPick; up.disabled = stormPick >= Math.min(5, meta.storm); };
  dn.setAttribute('aria-label', 'Easier'); up.setAttribute('aria-label', 'Harder');
  dn.onclick = () => { stormPick--; snd('ui'); show(); }; up.onclick = () => { stormPick++; snd('ui'); show(); }; stormPick = Math.min(stormPick, meta.storm); show(); st.append(dn, tx, up);
  const go = el('btn red', '', 'button'), bk = el('btn ghost', 'Back', 'button'), dk = el('btn ghost', 'Deck', 'button');
  bk.onclick = () => { snd('ui'); title(); };
  dk.onclick = () => { const c = UT.CREWS.find(q => q.id === crewPick); snd('ui'); showCards(`${c.n}: starting deck`, order(c.deck.map(id => ({ id, up: 0 }))), 'The 8 cards this crew sets out with.'); };
  go.onclick = () => {
    if (UT.hasCrew(meta, crewPick)) { snd('horn'); R = UT.newRun(crewPick, stormPick, (Math.random() * 2 ** 31) | 0); R.st.t0 = Date.now(); meta.runs++; meta.crew = crewPick; saveMeta(); save(); map(); return; }
    if (!UT.buyCrew(meta, crewPick)) { snd('no'); return; }
    saveMeta(); snd('power'); B.banner(`${UT.CREWS.find(c => c.id === crewPick).n.replace('The ', '')} joins up`, 'good'); draw();
  };
  // Every squad's text is laid out at once, one on top of the other with only the picked one showing, so each line keeps
  // the room the longest one needs and nothing on the screen moves from squad to squad.
  const slot = (box, row, c, e) => { e.dataset.crew = c.id; e.style.gridArea = `${row} / 1`; box.append(e); };
  for (const c of UT.CREWS) {
    const n = {};
    for (const id of c.deck) n[id] = (n[id] || 0) + 1;
    [`<h2>${c.n}</h2>`, `<p>${c.d} <b>${c.lv}.</b></p>`, `<div class="rl"><img src="${img('r', c.relic)}" alt=""><span><b>${RELICS[c.relic].n}.</b> ${kwIn(RELICS[c.relic].d)}</span></div>`,
      `<div class="dk">Starts with ${Object.keys(n).map(id => `${n[id]} ${CARDS[id].n}`).join(', ')}.</div>`].forEach((h, i) => slot(about, i + 1, c, el('', h)));
    c.w.forEach((w, i) => {
      const W = UT.W[w], r = el('wr', `<span><b>${W.n}</b><i>${W.hp} health, moves ${W.mv}${W.amph ? `, ${kwIn('amphibious')}` : ''}</i><b class="l">Level 2: ${W.t}.</b> ${kwIn(W.d)}<br><b class="l">Level 3: ${W.t2}.</b> ${kwIn(W.d2)} ${UT.LV3COST}</span>`);
      r.prepend(A.portrait(w, 70, 76, .68, -1)); slot(ws, i + 1, c, r);
    });
  }
  const flag = c => `--crew-primary:${A.FLAG[c.fam[0]][0]};--crew-secondary:${A.FLAG[c.fam[1]][0]}`;
  function draw() {
    purse.innerHTML = `${coinChip(meta.coins)}<span>Objectives</span>`;
    g.innerHTML = '';
    for (const c of UT.CREWS) {
      const own = UT.hasCrew(meta, c.id), e = el('crewc' + (c.id === crewPick ? ' sel' : '') + (own ? '' : ' shut'), `<div class="pic" style="${flag(c)}"></div><h2>${c.n.replace('The ', '')}</h2>${own ? '' : `<span class="tag${meta.coins < c.price ? '' : ' can'}"><img src="${img('m', 'lock')}" alt="Locked">${c.price}<img src="${img('m', 'coin')}" alt="coins"></span>`}`, 'button');
      e.setAttribute('aria-pressed', c.id === crewPick);
      for (const w of c.w) e.querySelector('.pic').append(A.portrait(w, 80, 92, .78, -1));
      e.onclick = () => { if (crewPick === c.id) { if (!pg.hidden) { snd('ui'); pg.go(1); } return; } crewPick = c.id; snd('pick'); draw(); };
      g.append(e);
    }
    // the button keeps the width of its longest label too
    const c = UT.CREWS.find(q => q.id === crewPick), own = UT.hasCrew(meta, c.id), more = q => UT.hasCrew(meta, q.id) ? 0 : q.price - meta.coins;
    const label = q => UT.hasCrew(meta, q.id) ? 'Set out' : more(q) > 0 ? plural(more(q), 'more coin') : `Unlock for ${q.price} coins`;
    go.innerHTML = UT.CREWS.map(q => `<span data-crew="${q.id}">${label(q)}</span>`).join(''); go.disabled = more(c) > 0; go.className = 'btn go ' + (own ? 'red' : 'gold');
    for (const e of [about, ws, go].flatMap(b => [...b.children])) e.classList.toggle('off', e.dataset.crew !== crewPick);
  }
  draw(); act.append(bk); if (meta.storm) act.append(st); act.append(dk, go); s.append(top, flow, pg, act); scr.append(s); pg.fit();
}

// ---------- pages
// Splits items over as many pages as it takes for host (the screen they are on) not to scroll. Returns the
// row of page buttons to add to the sheet; call .fit(at) on it once everything is on screen (at: the item to
// open on, from .at()). Swiping turns pages too. An item with data-page starts a new page when there are pages.
let pages = [];
const brk = () => el('brk');   // ends a line in a wrapping box
function pager(host, box, items) {
  box.classList.add('paged');
  const r = el('pager'), bk = el('btn small', '‹', 'button'), tx = el(''), nx = el('btn small', '›', 'button');
  let starts = [0], p = 0, x0 = null;
  bk.setAttribute('aria-label', 'Previous page'); nx.setAttribute('aria-label', 'Next page');
  const show = () => { box.replaceChildren(...items.slice(starts[p], starts[p + 1])); tx.textContent = `Page ${p + 1} of ${starts.length}`; bk.disabled = !p; nx.disabled = p === starts.length - 1; };
  const turn = d => { if (!starts[p + d] && p + d !== 0) return; p += d; snd('ui'); hideTip(); show(); };
  bk.onclick = () => turn(-1); nx.onclick = () => turn(1); r.append(bk, tx, nx);
  box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', e => { const d = x0 === null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 50) turn(d > 0 ? -1 : 1); });
  const over = () => host.scrollHeight > host.clientHeight + 1;
  r.at = () => starts[p];
  r.go = i => { p = starts.findLastIndex(s => s <= i); show(); };
  r.fit = at => {
    const keep = at === undefined ? starts[p] : at; let tall = 0;
    box.style.minHeight = ''; box.replaceChildren(...items); r.hidden = true; starts = [0];
    if (over()) {
      r.hidden = false; const cols = box.matches('.objs,.how') ? getComputedStyle(box).gridTemplateColumns.split(' ').length : 1;
      for (let i = 0; i < items.length;) {
        box.replaceChildren(); let j = i;
        while (j < items.length && !(j > i && items[j].dataset.page)) { box.append(...items.slice(j, j + cols)); if (over() && j > i) { items.slice(j, j + cols).forEach(q => q.remove()); break; } j += cols; }
        tall = Math.max(tall, box.offsetHeight); i = j; if (i < items.length) starts.push(i);
      }
      box.style.minHeight = tall + 'px';   // the buttons stay put on a short last page
    }
    r.go(keep);
  };
  pages = pages.filter(q => q.isConnected); pages.push(r); return r;
}

// ---------- objectives
function objectives() {
  over.hidden = false; over.innerHTML = ''; over.scrollTop = 0; hideTip();
  const n = UT.OBJ.filter(o => meta.done[o.id]).length, s = el('sheet', `<h1>Objectives</h1><div class="earnrow">${coinChip(meta.coins)}<span>${n} of ${UT.OBJ.length} done. Finishing a run pays ${UT.COIN.win} coins, plus ${UT.COIN.storm} for each storm level. Every bounty pays ${UT.COIN.bounty}.</span></div>`), g = el('objs'), items = [];
  for (const o of UT.OBJ.slice().sort((a, b) => (meta.done[a.id] || 0) - (meta.done[b.id] || 0))) {
    const [a, z] = o.f(meta.ct), dn = meta.done[o.id];
    items.push(el('obj' + (dn ? ' done' : ''), `<div><b>${o.n}</b><span>${kwIn(o.d)}</span>${!dn && z > 1 ? `<div class="bar"><i style="width:${a / z * 100}%"></i></div>` : ''}</div><div class="pay">${dn ? `<img src="${img('m', 'tick')}" alt="Done">` : `${coinChip(o.coins)}${z > 1 ? `<small>${a} / ${z}</small>` : ''}`}</div>`));
  }
  const b = el('btn red', 'Close', 'button'); b.onclick = () => { over.hidden = true; snd('ui'); }; const pg = pager(over, g, items); s.append(g, pg, b); over.append(s); pg.fit();
}
const doneList = ids => ids.map(id => `<div class="obj new"><div><b>${UT.OBJBY[id].n}</b><span>${kwIn(UT.OBJBY[id].d)}</span></div><div class="pay">${coinChip('+' + UT.OBJBY[id].coins)}</div></div>`).join('');

// ---------- the chart
const KN = { fight: 'Landing', elite: 'Something big', event: 'Unmarked', shop: 'Shop', rest: 'Drydock', chest: 'Salvage', boss: '' };
const KD = { fight: 'Monsters coming ashore. Win pearls and a card.', elite: 'A hard fight. Kill it to win a relic too. If it outlasts the battle, you get nothing.', event: 'Could be anything.', shop: 'Cards, relics, bottles, and someone to take cards away.', rest: 'Mend the Beacon or upgrade a card.', chest: 'A relic, just sitting there.', boss: 'The end of this coast. It has to be killed; there is no waiting it out.' };
function map(peek) {
  if (!peek) { R.scr = { k: 'map' }; C = null; save(); openScreen('full'); B.clear(); }
  const root = peek || scr; root.querySelectorAll('#chart').forEach(q => q.remove());
  const ch = el('', ''); ch.id = 'chart';
  if (peek) ch.style.top = '0';
  root.append(ch);
  // the title and the panel keep still; the coast between them scrolls, up on a phone and sideways on a wide screen
  ch.innerHTML = `<div class="hd"><h1>${UT.ACTS[R.act].n}</h1><p>${UT.ACTS[R.act].d}</p><div class="act">Act ${R.act + 1}</div></div>`;
  const box = el('sail'), land = el('land'), info = el(''); info.id = 'nodeinfo'; box.append(land); ch.append(box, info);
  info.innerHTML = peek ? '<h3>The way so far</h3>' : R.row < 0 ? '<h3>Choose a landing</h3><div>Crabs mark battles. Follow the inked routes.</div>' : '<h3>Where next?</h3><div>Choose a marked stop on your route.</div>';
  const W = ch.clientWidth, w = box.clientWidth, h = box.clientHeight, tall = W < 1000, rows = UT.rows(R);
  const cols = R.map.nodes[0].length, middle = (cols - 1) / 2;
  const lane = tall ? Math.min(w * .92 / cols, 88) : Math.min(h * .975 / cols, 112);
  const stamp = Math.min(W <= 620 ? 52 : 64, Math.floor(lane * .82));
  ch.style.setProperty('--map-stamp', stamp + 'px');
  ch.style.setProperty('--map-elite', Math.min(stamp + 8, Math.floor(lane * .88)) + 'px');
  // room between one row of stops and the next: comfortable first, wider if the whole coast would still fit
  const step = tall ? Math.max(W <= 620 ? 74 : 92, (h - 160) / rows) : Math.max(106, (w - 210) / rows);
  const long = Math.round(tall ? 144 + rows * step : 210 + rows * step), rowGap = step;
  land.style.width = (tall ? w : long) + 'px'; land.style.height = (tall ? long : h) + 'px';
  // The ink has its own seed so opening or resizing the map cannot change what the run rolls.
  const ink = { rng: R.seed ^ Math.imul(R.act + 1, 0x9e3779b9) };
  const jitter = n => (UT.rnd(ink) * 2 - 1) * n;
  const bendScale = Math.min(lane * .61, tall ? 30 : 58);
  const bends = Array.from({ length: rows }, () => (UT.rnd(ink) < .5 ? -1 : 1) * bendScale * (.61 + .39 * UT.rnd(ink)));
  const points = Array.from({ length: rows }, (_, r) => {
    const stagger = jitter(tall ? Math.min(3.5, rowGap * .08) : 8), slant = jitter(lane * (tall ? .13 : .19));
    return Array.from({ length: cols }, (_, col) => {
      const aside = (col - middle) * lane + slant + jitter(lane * .13);
      const along = stagger + jitter(tall ? Math.min(1.6, rowGap * .036) : 4);
      return tall ? [w / 2 + aside, long - 44 - r * step + along] : [74 + r * step + along, h / 2 + aside];
    });
  });
  const bossPoint = tall ? [w / 2, 62] : [long - 92, h / 2];
  const P = (r, col) => r < rows ? points[r][col] : bossPoint;
  const compass = `<g class="chart-compass" transform="translate(${tall ? w - 38 : long - 62} ${tall ? 44 : 60}) scale(${tall ? .62 : 1})">
    <circle r="27"/><circle r="22"/>
    <path d="M0-36 5-7 19-20 8-3 35 0 8 4 20 20 4 8 0 35-5 8-20 20-8 4-35 0-8-4-19-20-5-7Z"/>
    <path class="needle" d="M0-36 0 0-5-7ZM35 0 0 0 8-3ZM0 35 0 0 4 8ZM-35 0 0 0-8 4Z"/><circle r="3"/>
  </g>`;
  const routes = [[], [], [], []];
  const been = [...R.path], nx = UT.nextNodes(R), isN = n => nx.includes(n);
  const seg = (a, b, n1, n2) => {
    const [x1, y1] = a, [x2, y2] = b, i = been.findIndex(p => p[0] === n1.r && p[1] === n1.c), walked = i >= 0 && been[i + 1] && been[i + 1][0] === n2.r && (been[i + 1][1] === n2.c || n2.k === 'boss'), open = n1.r === R.row && n1.c === R.col && isN(n2);
    // Share the main bend across a row, with smaller deviations on each edge so forks fan out.
    const first = bends[n1.r], second = .58 * first, wobble = jitter(Math.min(6, lane * .065));
    const dx = x2 - x1, dy = y2 - y1, f = first + wobble, g = second + wobble;
    const ax = x1 + dx * .28 + (tall ? f : 0), ay = y1 + dy * .28 + (tall ? 0 : f);
    const bx = x1 + dx * .73 + (tall ? g : 0), by = y1 + dy * .73 + (tall ? 0 : g);
    const d = `d="M${x1} ${y1} C${ax} ${ay} ${bx} ${by} ${x2} ${y2}"`;
    if (walked) routes[2].push(`<path class="route wake" ${d}/>`);   // a dark edge under the red line
    routes[walked ? 3 : open ? 1 : 0].push(`<path class="route${walked ? ' walked' : open ? ' reachable' : ''}" ${d}/>`);
  };
  for (const row of R.map.nodes) for (const n of row) if (n) { if (n.r === rows - 1) seg(P(n.r, n.c), P(rows, 2), n, R.map.boss); else for (const t of n.to) seg(P(n.r, n.c), P(n.r + 1, t), n, R.map.nodes[n.r + 1][t]); }
  land.innerHTML = `<svg aria-hidden="true">${compass}${routes.flat().join('')}</svg>`;
  const tell = n => {
    const b = n.bounty && UT.BOUNTY[n.bounty];
    info.innerHTML = `<h3>${n.k === 'boss' ? UT.E[UT.ACTS[R.act].boss].n : n.k === 'elite' ? UT.E[n.enc.start[0]].n : KN[n.k]}</h3><div>${kwIn(KD[n.k])}</div>${b ? `<div class="li"><img src="${prizeIcon(n.prize)}" alt=""><span><b>Bounty:</b> ${kwIn(b.d.toLowerCase())} for ${kwIn(UT.prizeText(n))}.</span></div>` : ''}${n.enc && n.enc.weather ? `<div class="li"><img src="${img('m', n.enc.weather)}" alt=""><span><b>${UT.WEATHER[n.enc.weather][0]}.</b> ${kwIn(UT.WEATHER[n.enc.weather][1])}</span></div>` : ''}`;
  };
  let picked = null;
  const put = n => {
    const [x, y] = P(n.r, n.c), e = el(`node k-${n.k}`, `<img src="src/sprites/map/${n.k === 'boss' ? UT.ACTS[R.act].boss : n.k}.webp" alt="">`, 'button'); e.style.left = x + 'px'; e.style.top = y + 'px'; e.setAttribute('aria-label', KN[n.k] || UT.E[UT.ACTS[R.act].boss].n);
    if (been.some(p => p[0] === n.r && p[1] === n.c)) e.classList.add(n.r === R.row ? 'here' : 'done');
    const can = !peek && isN(n); if (can) e.classList.add('open');
    e.onpointerenter = () => tell(n);
    e.onclick = ev => {
      tell(n); snd('ui'); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!can) return;
      if (ev.pointerType !== 'touch' || picked === n) return enter(n);
      picked = n; $$('.node').forEach(q => q.classList.toggle('sel', q === e)); const b = el('btn red small', 'Go here', 'button'); b.onclick = () => enter(n); info.append(b);
    };
    land.append(e);
  };
  for (const row of R.map.nodes) for (const n of row) if (n) put(n); put(R.map.boss);
  // open where the crew is, with the way ahead in view
  const [hx, hy] = P(Math.max(0, R.row), 0);
  if (tall) box.scrollTop = hy - h * .74; else box.scrollLeft = hx - w * .2;
  // a mouse can scroll it sideways with the wheel, or drag it
  if (!tall) box.addEventListener('wheel', e => { if (!e.deltaX && !e.ctrlKey) { box.scrollLeft += e.deltaY * (e.deltaMode ? 30 : 1); e.preventDefault(); } }, { passive: false });
  let from = null, moved = false;
  box.onpointerdown = e => { moved = false; if (e.pointerType === 'mouse' && e.button === 0) from = [e.clientX, e.clientY, box.scrollLeft, box.scrollTop]; };
  box.onpointermove = e => {
    if (!from) return; if (!e.buttons) { from = null; return; }
    const dx = e.clientX - from[0], dy = e.clientY - from[1];
    if (!moved && Math.hypot(dx, dy) > 6) { moved = true; box.setPointerCapture(e.pointerId); }
    if (moved) { box.scrollLeft = from[2] - dx; box.scrollTop = from[3] - dy; }
  };
  box.onpointerup = box.onpointercancel = () => { from = null; };
  box.addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  // peeking: a Back button pinned to the corner, so tapping markers (which rewrites the panel) can't hide it
  if (peek) { const b = el('btn red mapback', 'Back', 'button'); b.onclick = () => { over.hidden = true; over.className = ''; snd('ui'); }; peek.append(b); }
}
function peekMap() { over.hidden = false; over.innerHTML = ''; over.className = 'peekmap'; map(over); }
function enter(n) {
  hideTip(); node = n; R.row = n.r; R.col = n.c; R.path.push([n.r, n.c]);
  if (n.enc) { snd('horn'); return startFight(); }
  if (n.k === 'shop') R.scr = { k: 'shop', s: UT.makeShop(R) };
  if (n.k === 'rest') R.scr = { k: 'rest' };
  if (n.k === 'chest') R.scr = { k: 'chest', id: UT.giveRelic(R, R) };
  if (n.k === 'event') R.scr = { k: 'event', id: UT.rollEvent(R) };
  save(); ({ shop, rest, chest, event })[n.k]();
}

// ---------- spoils
// One row for each thing you won. Tapping a row takes it, and it stays in the list with a tick. A relic
// choice and the card reward open their own screens over the list; Back there leaves them for later.
function reward(at) {
  const rw = R.scr.rw, boss = rw.kind === 'boss'; openScreen('dim'); C = null; B.clear();
  const s = el('sheet', `<h1>${rw.fled ? 'It got away' : boss ? 'The coast is quiet' : 'Salvage'}</h1><ul class="notes">${rw.fled ? `<li>${rw.fledN || UT.E[rw.fled].n} was still alive when the battle ended, so there are no rewards.</li>` : ''}${rw.notes.map(n => `<li>${n}</li>`).join('')}${rw.missed ? `<li>Bounty missed: ${rw.missed}.</li>` : ''}${rw.earn && rw.earn.coins ? `<li><b>+${rw.earn.coins} coins</b> for the bounty.</li>` : ''}</ul>`), items = [];
  const list = el('spoils'), tick = `<img class="tick" src="${img('m', 'tick')}" alt="Taken">`;
  // f takes it; without f it has already been taken
  const row = (icon, name, text, f) => { const b = el('loot' + (f ? '' : ' got'), `<img src="${icon}" alt=""><div><b>${name}</b>${text ? `<span>${text}</span>` : ''}</div>${f ? '' : tick}`, f ? 'button' : 'div'); if (f) b.onclick = f; items.push(b); };
  const took = fx => { over.hidden = true; hideTip(); snd(fx); save(); reward(pg.at()); };
  const takeRelic = () => { rw.relicOpen = false; UT.addRelic(R, rw.relic); };
  if (!rw.fled) row(img('m', 'pearl'), `${rw.pearls} pearls`, '', rw.pearlsOpen && (() => { rw.pearlsOpen = false; R.pearls += rw.pearls; took('pearl'); }));
  if (rw.relic) row(img('r', rw.relic), RELICS[rw.relic].n, kwIn(RELICS[rw.relic].d), rw.relicOpen && (() => { takeRelic(); took('power'); }));
  if (rw.choose) {
    if (rw.chosen) row(img('r', rw.chosen), RELICS[rw.chosen].n, kwIn(RELICS[rw.chosen].d));
    else row(img('m', 'chest'), 'Relic', `Choose 1 of ${rw.choose.length}.`, () => {
      const g = el('row');
      for (const id of rw.choose) { const b = el('loot', `<img src="${img('r', id)}" alt=""><div><b>${RELICS[id].n}</b><span>${kwIn(RELICS[id].d)}</span></div>`, 'button'); b.onclick = () => { rw.chosen = id; UT.addRelic(R, id); took('power'); }; g.append(b); }
      pickOver('Choose a relic', 'Take one of these with you.', g);
    });
  }
  if (rw.bottle) {
    const full = rw.bottleOpen && R.bottles.length >= R.slots;
    row(img('b', rw.bottle), BOTTLES[rw.bottle].n, full ? 'Your rack is full. Pour one away to take it.' : kwIn(BOTTLES[rw.bottle].d), rw.bottleOpen && (() => { if (!UT.giveBottle(R, R, rw.bottle)) { snd('no'); return; } rw.bottleOpen = false; took('pick'); }));
  }
  if (rw.cardDone) { if (rw.got) row(img('m', 'card'), CARDS[rw.got.id].n + (rw.got.up ? '+' : ''), 'Added to your deck.'); }
  else row(img('m', 'card'), 'Card reward', `Choose 1 of ${rw.cards.length} cards.`, () => {
    const g = el('cards big');
    for (const c of rw.cards) { const q = el('ware'); q.append(...peekable(c, () => { rw.got = UT.addCard(R, c.id, c.up); rw.cardDone = 1; took('card'); })); g.append(q); }
    pickOver('Card reward', 'Add one to your deck.', g);
  });
  // a new level: more health and movement, or the ability that goes with it
  const ups = rw.ups || [], up = ups.some(o => !o.got);
  for (const o of ups) {
    const W = UT.W[o.w], [t, d] = o.lv === 2 ? [W.t, W.d] : [W.t2, `${W.d2} ${UT.LV3COST}`], body = ['Toughen up', '+1 health and +1 move.'];
    row('', `${W.n} is level ${o.lv}`, o.got ? (o.got === 'body' ? body[1] : `<b>${t}.</b> ${kwIn(d)}`) : 'Choose what they learn.', !o.got && (() => {
      const g = el('row');
      for (const [p, n, x] of [['body', ...body], ['skill', t, d]]) { const b = el('loot', `<div><b>${n}</b><span>${kwIn(x)}</span></div>`, 'button'); b.prepend(p === 'body' ? A.portrait(o.w, 52, 52, .5, 1) : el('', `<img src="${img('m', 'energy')}" alt="">`).firstChild); b.onclick = () => { UT.levelUp(R, o.w, o.lv, p); o.got = p; took('power'); }; g.append(b); }
      pickOver(`${W.n} is level ${o.lv}`, 'Choose one.', g);
    }));
    items[items.length - 1].querySelector('img').replaceWith(A.portrait(o.w, 52, 52, .5, 1));
  }
  // a fallen diver's Dented Hull can't be refused: look at it, then take it
  const hulls = rw.hulls || [], hull = hulls.some(h => !h.got);
  for (const h of hulls) {
    const d = CARDS.dent;
    row(img('m', 'card'), d.n, h.got ? 'Added to your deck.' : `${UT.W[h.w].n} went down. You must take this.`, !h.got && (() => {
      const g = el('cards big'), e = cardEl({ id: 'dent', up: 0 }), take = () => { UT.takeHull(R, h); took('card'); };
      e.onclick = take; g.append(e);
      pickOver(d.n, `${UT.W[h.w].n} went down. This joins your deck.`, g, ['Add to deck', take]);
    }));
    items[items.length - 1].classList.add('omen');
  }
  // a relic is never left behind by accident, and a boss's relic has to be chosen
  const left = !rw.cardDone || rw.pearlsOpen || (rw.bottle && rw.bottleOpen), must = (rw.choose && !rw.chosen) || hull || up;
  const next = el('btn ' + (left || must ? 'ghost' : 'red'), must ? (hull ? `Take the ${CARDS.dent.n} first` : up ? 'Level up first' : 'Choose a relic first') : left ? 'Skip the rest' : boss ? 'Sail on' : 'Back to the chart', 'button'); next.disabled = !!must;
  next.onclick = () => { snd('ui'); if (rw.relicOpen) takeRelic(); if (boss) { UT.nextAct(R); B.act = R.act; } map(); if (boss) B.banner(UT.ACTS[R.act].n, 'good'); };
  if (rw.earn) items.push(...el('', doneList(rw.earn.done)).children);
  const pg = pager(scr, list, items); s.append(list, pg, next); scr.append(s); pg.fit(at);
}
// A choice laid over the current screen, with a way back.
// act: [label, what it does] for a button beside Back
function pickOver(title, sub, body, act) {
  snd('ui'); hideTip(); over.hidden = false; over.innerHTML = ''; over.scrollTop = 0;
  const s = el('sheet', `<h1>${title}</h1><p class="sub">${sub}</p>`), b = el('btn ghost', 'Back', 'button'); b.onclick = () => { over.hidden = true; hideTip(); snd('ui'); };
  let q = b; if (act) { q = el('row'); const y = el('btn red', act[0], 'button'); y.onclick = act[1]; q.append(y, b); }
  const pg = pager(over, body, [...body.children]); s.append(body, pg, q); over.append(s); pg.fit();
}

// A card to take or buy, and the strip under it. The blue box there shows what an upgrade would make of the card; what you get stays the same.
function peekable(c, get, under) {
  let e = cardEl(c); e.onclick = get;
  const foot = el('foot', under || '');
  if (UT.canUpgrade(c)) {
    const b = el('peek', '+', 'button'); let on = false; b.title = 'Preview the upgrade'; b.setAttribute('aria-label', `Preview ${CARDS[c.id].n} upgraded`); b.setAttribute('aria-pressed', 'false');
    b.onclick = () => {
      on = !on; snd('ui'); hideTip();
      const n = cardEl(on ? { id: c.id, up: 1 } : c);
      n.onclick = get;
      if (on) { n.classList.add('peeking'); n.append(el('preview-label', 'Upgrade preview', 'span')); }
      e.replaceWith(n); e = n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    };
    foot.append(b);
  }
  return [e, foot];
}

// ---------- shop
function shop(at) {
  const s = R.scr.s; openScreen('dim'); B.clear();
  const sh = el('sheet shop', '<h1>The Shop</h1><p class="sub">“No refunds, no credit, and don\'t lean on the eel.”</p>');
  const buy = (w, f) => { if (R.pearls < w.p) { snd('no'); return; } if (f() === false) { snd('no'); return; } R.pearls -= w.p; w.gone = 1; snd('coin'); save(); shop(pg.at()); };
  const tag = w => `<div class="price${R.pearls < w.p ? ' no' : w.sale ? ' sale' : ''}"><img src="${img('m', 'pearl')}" alt="">${w.p}${w.sale ? ' Sale!' : ''}</div>`;
  const g = el('cards'), items = []; for (const w of s.cards) { const q = el('ware' + (w.gone ? ' gone' : '')); const get = () => buy(w, () => { UT.addCard(R, w.id, w.up); });
    q.append(...peekable(w, get, tag(w))); items.push(q); }
  items.push(brk());
  const item = (w, kind, d, f) => { const e = el('loot', `<img src="${img(kind, w.id)}" alt=""><div><b>${d.n}</b><span>${kwIn(d.d)}</span></div>${tag(w)}`, 'button'); e.disabled = !!w.gone; if (w.gone) e.style.visibility = 'hidden'; e.onclick = () => buy(w, f); return e; };
  for (const w of s.relics) items.push(item(w, 'r', RELICS[w.id], () => { UT.addRelic(R, w.id); }));
  items.push(brk());
  for (const w of s.bottles) items.push(item(w, 'b', BOTTLES[w.id], () => UT.giveBottle(R, R, w.id) ? true : (nudge('Your rack is full'), false)));
  const p = UT.removePrice(R), x = el('row'), rm = el('btn', s.removed ? 'Card removed' : `Remove a card: ${p} pearls`, 'button'); rm.disabled = !!s.removed || R.pearls < p;
  rm.onclick = () => chooseCard('remove', () => { R.pearls -= p; R.removals++; s.removed = 1; save(); shop(pg.at()); });
  const fx = el('btn', s.fixed ? 'Lamp mended' : `Mend 2 Beacon: ${s.repair} pearls`, 'button'); fx.disabled = !!s.fixed || R.pearls < s.repair || R.beacon >= R.maxBeacon; fx.onclick = () => { R.pearls -= s.repair; UT.heal(R, 2); s.fixed = 1; snd('heal'); save(); shop(pg.at()); };
  const go = el('btn red', 'Leave', 'button'); go.onclick = () => { snd('ui'); map(); }; x.append(rm, fx, go);
  const pg = pager(scr, g, items); sh.append(g, pg, x); scr.append(sh); pg.fit(at);
}

// ---------- drydock, salvage, events
// Omens named in a choice can be pointed at (or tapped) like keywords, to see what they do before you agree to one.
for (const id of UT.OMENS) UKEY['x-' + id] = [`${CARDS[id].n} (${CARDS[id].c} energy)`, CARDS[id].d().replace(/[{}]/g, '')];
const hint = h => UT.OMENS.reduce((s, id) => s.replace(CARDS[id].n, `<u class="kw" data-key="x-${id}">${CARDS[id].n}</u>`), kwIn(h));
function scene(title, text, sprites, opts) {
  openScreen('dim'); B.clear();
  const s = el('scene', `<div class="pic"></div><div class="bd"><h1>${title}</h1><p>${text}</p><div class="opts"></div></div>`), o = s.querySelector('.opts'), p = s.querySelector('.pic');
  for (const t of sprites) p.append(typeof t === 'string' ? A.portrait(t, 150, 178, 1.3, -14) : t);
  for (const [l, h, f, off] of opts) { const b = el('opt', `<b>${l}</b>${h ? `<span>${hint(h)}</span>` : ''}`, 'button'); b.disabled = !!off; b.onclick = () => { snd('ui'); f(); }; o.append(b); }
  scr.append(s); fitScene();
}
// The picture gives up its height, as far as it takes, so that a scene fits the screen.
function fitScene() {
  const p = scr.querySelector('.scene .pic'); if (!p) return;
  p.style.height = ''; p.hidden = false;
  const more = scr.scrollHeight - scr.clientHeight, h = p.offsetHeight - more - 1;   // the 1 is for heights that round up
  if (more > 0) { p.style.height = h + 'px'; p.hidden = h < 56; }
}
const pic = (kind, id) => { const i = new Image(); i.src = img(kind, id); i.style.cssText = 'width:132px;height:132px;margin-bottom:14px'; i.alt = ''; return i; };
function rest() {
  const n = UT.restAmount(R), junk = R.deck.filter(c => CARDS[c.id].ty === 'X').length, idol = R.relics.includes('idol');
  scene('Drydock', 'Hot water, dry socks, and a workbench. There is time for one thing before the tide turns.', UT.crewOf(R).w, [
    ['Rekindle', idol ? 'The Salt Idol won\'t let you rekindle.' : `Restore ${Math.min(n, R.maxBeacon - R.beacon)} Beacon.`, () => { UT.heal(R, n); snd('heal'); map(); }, idol || R.beacon >= R.maxBeacon],
    ['Blacksmith', 'Upgrade a card.', () => chooseCard('upgrade', () => { map(); }), !R.deck.some(UT.canUpgrade)],
    ...(junk && R.relics.includes('shears') ? [['Trim', junk === 1 ? 'Remove your omen.' : `Remove all ${junk} of your omens.`, () => { R.deck = R.deck.filter(c => CARDS[c.id].ty !== 'X'); snd('bump'); map(); }]] : []),
    ['Push on', 'Do nothing.', () => map()]
  ]);
}
function chest() {
  const r = RELICS[R.scr.id];
  scene(r.n, `Wedged in the rocks, half full of sand. ${kwIn(r.d)}`, [pic('m', 'chest'), pic('r', R.scr.id)], [['Take it', '', () => { snd('power'); map(); }]]); snd('chest');
}
const EPIC = { cutlass: ['barrel'], diver: ['lineman'], tollgirl: ['fry', 'buoy'], wreck: ['barrel', 'buoy', 'barrel'], bellbuoy: ['buoy'], kiln: ['stoker'], gulls: [], twin: ['keeper', 'keeper'], widow: ['harpooner'], bargain: ['conch'], smugglers: ['barrel', 'barrel', 'barrel'], strongroom: ['barrel', 'barrel'], auction: ['jelly', 'angler', 'conch'], albatross: ['buoy'], net: ['fry', 'fry', 'fry'], pier: ['jelly'], chumboat: ['boat'], collector: ['hermit'] };
// Cards before and after, side by side.
function swaps(l) {
  return l.map(([a, b]) => { const r = el('swap cards'); r.append(cardEl(a), el('arrowup', '→'), cardEl(b)); return r; });
}
function event() {
  const S = R.scr, e = UT.EVENTS[S.id], sp = EPIC[S.id].length ? EPIC[S.id] : [pic('b', 'rum'), pic('m', 'gale')];
  if (S.res) {
    scene(e.n, S.res, sp, [['Continue', '', () => map()]]);
    const put = (g, l) => { const pg = pager(scr, g, l), o = scr.querySelector('.opts'); o.before(g, pg); fitScene(); pg.fit(); };
    const sw = S.swap || [], got = (S.got || []).map(c => cardEl(c));
    // both at once share one set of pages, new cards first, so a phone never has to scroll
    if (sw.length) { const l = swaps(sw); if (got.length) { const g = el('swap cards'); g.append(...got); l.unshift(g); } put(el('swaps'), l); }
    else if (got.length) put(el('cards gained'), got);
    return;
  }
  scene(e.n, e.t, sp, e.o.map(o => {
    const off = (o.need && !o.need(R)) || (o.pickCard === 'upgrade' && !R.deck.some(UT.canUpgrade));
    return [o.l, o.h, () => {
      const was = R.deck.map(c => ({ cid: c.cid, id: c.id, up: c.up }));
      const done = x => {
        S.res = o.run(R, R);
        // every card this changed, as [before, after]: upgrades keep their cid, a changed card is a new one
        S.swap = was.map(a => [a, R.deck.find(c => c.cid === a.cid) || (o.pickCard === 'transform' && x)]).filter(([a, b]) => b && (a.id !== b.id || a.up !== b.up)).map(q => q.map(c => ({ id: c.id, up: c.up, grow: c.grow })));
        // and every card it added, shown only now that the choice is made
        S.got = R.deck.filter(c => !was.some(a => a.cid === c.cid) && !(o.pickCard === 'transform' && c === x)).map(c => ({ id: c.id, up: c.up }));
        topbar(); snd('turn'); save(); event(); };
      if (o.pickCard) chooseCard(o.pickCard, done); else done();
    }, off];
  }));
}

// ---------- the end
function endRun() {
  const won = R.scr.won, sc = UT.score(R, won); openScreen('dim endscr'); hud.hidden = true; B.clear(); B.lit = won ? 1 : 0;
  if (!R.dev && !R.scr.counted) { R.scr.counted = 1; meta.best = Math.max(meta.best, sc); if (won) { meta.wins++; if (R.storm >= meta.storm && meta.storm < 5) { meta.storm++; R.scr.unlocked = meta.storm; } UT.metaRun(meta, R); } saveMeta(); }
  if (!R.dev) store.set('run', null);
  const mins = Math.max(1, Math.round((Date.now() - R.st.t0) / 60000));
  const s = el('sheet', `<h1>${won ? 'The lamp stays lit' : 'The coast goes dark'}</h1><p class="sub">${won ? 'Old Mother Low slides back over the edge of the shelf, and the whole sea seems to breathe out. By morning there are fishing boats.' : `${R.scr.why} You made it to ${UT.ACTS[R.act].n.replace('The', 'the')}. Somewhere up the beach, someone is already drying out the matches.`}</p>`);
  s.append(el('stats', [['Score', sc], ['Battles', R.st.fights], ['Monsters', R.st.kills], ['Swept away', R.st.swept], ['Houses hit', R.st.houses], ['Bounties', R.st.bounties], ['Minutes', mins]].map(([l, v]) => `<div><b>${v}</b>${l}</div>`).join('')));
  const E = R.earn || { win: 0, bounty: 0, done: [] }, ob = E.done.reduce((a, id) => a + UT.OBJBY[id].coins, 0), all = E.win + E.bounty + ob;
  if (R.dev) s.append(el('sub', 'Dev mode: nothing from this run is saved.'));
  else s.append(el('earnrow', `${coinChip('+' + all)}<span>${all ? [E.win && `${E.win} for finishing`, E.bounty && `${E.bounty} from bounties`, ob && `${ob} from objectives`].filter(Boolean).join(', ') + '.' : 'No coins this time. Bounties and objectives pay even when a run goes under.'} You have ${meta.coins}.</span>`));
  const ob2 = el('objs'), pg = pager(scr, ob2, [...el('', doneList(E.done)).children]); if (E.done.length) s.append(ob2, pg);
  const buy = UT.CREWS.find(q => !UT.hasCrew(meta, q.id) && q.price <= meta.coins);
  if (buy && !R.dev) s.append(el('sub', `You can afford a new crew: ${buy.n}.`));
  if (R.scr.unlocked) s.append(el('sub', `Storm level ${R.scr.unlocked} unlocked: ${UT.STORM[R.scr.unlocked].toLowerCase()}.`));
  const rl = el('row', R.relics.map(r => `<img src="${img('r', r)}" width="44" height="44" alt="${RELICS[r].n}" data-relic="${r}">`).join('')); rl.style.gap = '4px'; rl.className = 'row got';
  const r = el('row'), a = el('btn red', R.dev ? 'Dev mode' : 'New run', 'button'), d = el('btn', 'See the deck', 'button'), t = el('btn ghost', 'Title', 'button'), keep = R;
  a.onclick = () => { snd('ui'); R = null; if (keep.dev) devMode(); else crewSelect(); }; d.onclick = () => showCards('Final deck', order(keep.deck), plural(keep.deck.length, 'card')); t.onclick = () => { snd('ui'); title(); };
  r.append(a, d, t); s.append(rl, r); scr.append(s); if (E.done.length) pg.fit();
}

// ---------- keys
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (!over.hidden) { if (k === 'escape' || k === 'm' && over.querySelector('.mapback')) { over.hidden = true; hideTip(); } return; }
  if (!R) return;
  if (foeId != null) { closeFoe(); if (k === 'escape') return; }
  if (k === 'd') return $('#bDeck').click(); if (k === 'm') return $('#bMap').click();
  if (R.scr.k !== 'fight' || !C) { if (k === 'escape') settings(); return; }
  if (busy) { B.rush(true); return; }
  if (C.placing && ('qwe'.includes(k) || k === 'tab')) { e.preventDefault(); return dropPick(k === 'tab' ? (dropFor + 1) % C.placing.length : 'qwe'.indexOf(k)); }
  if (k >= '1' && k <= '9' || k === '0') { const c = C.hand[k === '0' ? 9 : +k - 1]; if (c) press(c); }
  else if ('qwe'.includes(k) && k) { const t = UT.crewOf(R).w['qwe'.indexOf(k)], u = C.units.find(q => q.type === t); if (u) pickWarden(u.id); }
  else if (k === 'tab') { e.preventDefault(); const l = UT.wardens(C); pickWarden(l[(l.findIndex(u => u.id === active) + 1) % l.length].id); }
  else if (k === ' ') { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); endTurn(); }
  else if (k === 'z') doUndo();
  else if (k === 'escape') { if (sel || selBottle >= 0) cancel(); else if (active !== null) dropWarden(); else settings(); }
});

// The phone's Back button. Returns false when there is nowhere left to go back to.
UT.back = () => {
  if (!over.hidden) { over.hidden = true; hideTip(); return true; }
  if (!R) { if (scr.querySelector('.crewsheet, .devsheet')) { title(); return true; } return false; }
  if (R.scr.k === 'fight' && C && (sel || selBottle >= 0)) { cancel(); return true; }
  if (R.scr.k === 'fight' && C && !busy && active !== null) { dropWarden(); return true; }
  if (R.scr.k === 'end') { title(); return true; }
  if (!busy) settings();
  return true;
};

// ---------- go
Object.assign(meta, store.get('meta') || {}); meta.set = Object.assign({ sound: true, music: true, vol: .5, speed: 1, calm: false }, meta.set); meta.seen = meta.seen || {};
UT.metaInit(meta); if (meta.crew && UT.hasCrew(meta, meta.crew)) crewPick = meta.crew;
if (!store.get('meta') && matchMedia('(prefers-reduced-motion: reduce)').matches) meta.set.calm = true;
applySet();
B.init(cv);
title();
// The studio logo: about two seconds, or until a tap or a key.
(() => {
  const s = $('#splash'), pic = s.querySelector('img'); let t = 0, gone = false;
  const end = e => {
    if (gone) return; gone = true; clearTimeout(t); if (e) { e.preventDefault(); e.stopPropagation(); }
    s.className = 'on off'; setTimeout(() => s.remove(), 500); removeEventListener('keydown', end, true);
    if (G.Shell) setTimeout(() => G.Shell.splashDone(), 260);
  };
  const start = () => { if (gone || s.className) return; s.className = 'on'; clearTimeout(t); t = setTimeout(end, 2300);
    // Very slightly see-through once it has landed, so the browser draws the title underneath now instead of stalling on it later.
    setTimeout(() => { if (!gone) s.className = 'on warm'; }, 620); };
  s.onclick = end; addEventListener('keydown', end, true);
  t = setTimeout(end, 4000); // never stuck if the picture fails
  pic.onerror = () => end(); pic.decode().then(start, () => end());
})();
UT.dbg = { get meta() { return meta; }, saveMeta, title, crewSelect, objectives, get R() { return R; }, get C() { return C; }, get busy() { return busy; }, set(r, c, n) { if (r) R = r; if (n) node = n; if (c) { C = c; turnStart = null; R.scr = { k: 'fight' }; openFight(true); } }, map, reward, shop, rest, event, chest, endRun, act, endTurn, play: f => act(() => f(C)), drop: dropAt, go: n => enter(n) };
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!R) layout(); });
})(typeof globalThis !== 'undefined' ? globalThis : window);
