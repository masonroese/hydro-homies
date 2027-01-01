// Hydro Homies: recorded sounds (src/sfx; JC Sounds' Pirate Pack Vol 1, CC-BY 4.0, and CC0 sets, credited in the README),
// with synthesised effects until the recordings load and for the win and lose tunes; map music is synthesised, battles play the recorded tracks in src/music.
(function (G) {
'use strict';
const UT = G.UT, S = UT.SND = { on: true, music: true, vol: .4 };   // vol: see setVol
let ac = null, out = null, mus = null, noise = null, started = false, localDap = null;
const ok = () => ac && S.on;
S.wake = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  const AC = G.AudioContext || G.webkitAudioContext;
  if (!AC) return;
  try { ac = new AC(); } catch (e) { return; }
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; lim.connect(ac.destination);
  out = ac.createGain(); out.gain.value = S.on ? S.vol : 0; out.connect(lim);
  mus = ac.createGain(); mus.gain.value = S.music ? .35 : 0; mus.connect(out);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (!started) { started = true; sea(); setInterval(songTick, 250); loadRec(); }
};
if (G.document) document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
S.setOn = v => {
  S.on = v;
  if (out) out.gain.setTargetAtTime(v ? S.vol : 0, ac.currentTime, .05);
  if (localDap) localDap.muted = !v;
};
// The player's volume, 0 to 1. Full is .8 on the master, which leaves the limiter some room.
S.setVol = v => {
  S.vol = .8 * Math.max(0, Math.min(1, v));
  if (out && S.on) out.gain.setTargetAtTime(S.vol, ac.currentTime, .05);
  if (localDap) localDap.volume = S.vol;
  if (song) song.volume = Math.min(1, S.vol * songGain * .7);
  if (shore) shore.volume = Math.min(1, S.vol * .7);
};
S.setMusic = v => { S.music = v; if (mus) mus.gain.setTargetAtTime(v ? .35 : 0, ac.currentTime, .3); };

function tone(f, dur, o) {
  o = o || {};
  const t = ac.currentTime + (o.at || 0), g = ac.createGain(), s = ac.createOscillator();
  s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t);
  if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .2, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(g);
  if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); f2.connect(o.to2 || out); } else g.connect(o.to2 || out);
  s.start(t); s.stop(t + dur + .05);
}
function hiss(dur, o) {
  o = o || {};
  const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f || 1000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .2, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + .05);
}
// A gravelly pirate "Yarr!": a buzzy voice through three formant filters gliding ya -> aa -> rr,
// with a 26 Hz flutter on the end for the rolled r.
function yarr() {
  const t = ac.currentTime + .02, dur = .85, g = ac.createGain(), mix = ac.createGain();
  const v1 = ac.createOscillator(), v2 = ac.createOscillator();
  v1.type = v2.type = 'sawtooth'; v2.detune.value = 14;
  for (const v of [v1, v2]) { v.frequency.setValueAtTime(92, t); v.frequency.linearRampToValueAtTime(128, t + .22); v.frequency.linearRampToValueAtTime(104, t + .5); v.frequency.linearRampToValueAtTime(78, t + dur); v.connect(mix); }
  // formants: [start, at the open 'a', in the 'rr', gain]
  for (const [f0, fa, fr, gv] of [[320, 760, 520, 1], [2150, 1220, 1350, .5], [2900, 2600, 1750, .22]]) {
    const f = ac.createBiquadFilter(), fg = ac.createGain(); f.type = 'bandpass'; f.Q.value = 7;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(fa, t + .16); f.frequency.setValueAtTime(fa, t + .36); f.frequency.exponentialRampToValueAtTime(fr, t + .52);
    fg.gain.value = gv; mix.connect(f); f.connect(fg); fg.connect(g);
  }
  const trill = ac.createOscillator(), tg = ac.createGain(), am = ac.createGain();
  trill.frequency.value = 26; tg.gain.setValueAtTime(0, t); tg.gain.setValueAtTime(0, t + .45); tg.gain.linearRampToValueAtTime(.45, t + .55);
  am.gain.value = .55; trill.connect(tg); tg.connect(am.gain); g.connect(am);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400; am.connect(lp); lp.connect(out);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.6, t + .05); g.gain.setValueAtTime(1.6, t + .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  for (const o of [v1, v2, trill]) { o.start(t); o.stop(t + dur + .05); }
  hiss(.09, { f: 2600, q: 2, v: .05, at: .02 });   // breath on the y
}
// A ship's horn somewhere out in the fog: a long, low, slightly sour chord that swells, holds, sags and rattles away.
// It warns of a boss's ultimate, until the recorded one (src/sfx/foghorn.wav) has loaded.
function foghorn() {
  const t = ac.currentTime + .02, hold = 2.3, end = 3.3, g = ac.createGain(), lp = ac.createBiquadFilter(), am = ac.createGain();
  lp.type = 'lowpass'; lp.Q.value = 1.2; lp.frequency.setValueAtTime(160, t); lp.frequency.linearRampToValueAtTime(900, t + .7); lp.frequency.setValueAtTime(900, t + hold); lp.frequency.exponentialRampToValueAtTime(180, t + end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .35); g.gain.setValueAtTime(.3, t + hold); g.gain.exponentialRampToValueAtTime(.0008, t + end);
  const os = [];
  for (const [f, v, d] of [[58.3, 1, 0], [58.3, .8, 13], [87.4, .65, -6], [116.5, .6, 7], [123.5, .28, 0], [174.8, .3, -9]]) {
    const o = ac.createOscillator(), q = ac.createGain(); o.type = 'sawtooth'; o.detune.value = d; q.gain.value = v * .5;
    o.frequency.setValueAtTime(f * .9, t); o.frequency.exponentialRampToValueAtTime(f, t + .3); o.frequency.setValueAtTime(f, t + hold - .3); o.frequency.exponentialRampToValueAtTime(f * .84, t + end);
    o.connect(q); q.connect(lp); os.push(o);
  }
  const flut = ac.createOscillator(), fg = ac.createGain(); flut.frequency.value = 17; fg.gain.setValueAtTime(.06, t); fg.gain.linearRampToValueAtTime(.3, t + hold);
  am.gain.value = .85; flut.connect(fg); fg.connect(am.gain); lp.connect(am); am.connect(g); g.connect(out); os.push(flut);
  const echo = ac.createDelay(1), eg = ac.createGain(); echo.delayTime.value = .42; eg.gain.value = .25; g.connect(echo); echo.connect(eg); eg.connect(out);
  for (const o of os) { o.start(t); o.stop(t + end + .05); }
  hiss(2.6, { type: 'lowpass', f: 420, to: 160, v: .12, a: .4 });
}
const FX = {
  yarr, foghorn,
  chest: () => FX.pearl(), coin: () => FX.pearl(), cork: () => FX.pick(),
  ui: () => tone(520, .05, { type: 'triangle', v: .08 }),
  pick: () => { hiss(.05, { f: 3200, v: .09 }); tone(330, .06, { type: 'triangle', v: .06 }); },
  no: () => { tone(150, .12, { type: 'square', v: .05, lp: 700 }); tone(120, .14, { type: 'square', v: .05, at: .07, lp: 700 }); },
  card: () => hiss(.11, { f: 1700, to: 4200, v: .12, q: .8 }),
  deal: () => hiss(.06, { f: 2600, to: 4600, v: .07 }),
  step: () => { hiss(.05, { f: 420, v: .13 }); tone(96, .06, { v: .13 }); },
  whoosh: () => hiss(.18, { f: 500, to: 2400, v: .16, a: .04 }),
  slide: () => hiss(.12, { f: 700, to: 380, v: .13 }),
  hit: () => { tone(190, .13, { type: 'triangle', to: 60, v: .4 }); hiss(.09, { f: 1500, v: .25 }); },
  bump: () => { tone(120, .2, { type: 'triangle', to: 42, v: .55 }); hiss(.12, { f: 600, v: .34 }); },
  tink: () => { tone(2100, .16, { type: 'triangle', v: .09 }); tone(3150, .12, { v: .05 }); },
  splash: () => { hiss(.5, { f: 900, to: 260, v: .4, q: .5, a: .01 }); hiss(.4, { f: 3600, to: 1200, v: .14, at: .07 }); tone(240, .28, { to: 60, v: .25 }); for (let i = 0; i < 4; i++) tone(380 + i * 130, .07, { to: 800 + i * 130, v: .05, at: .22 + i * .06 }); },
  shock: () => { for (let i = 0; i < 5; i++) { tone(900 + Math.random() * 1600, .05, { type: 'sawtooth', to: 200, v: .08, at: i * .032 }); hiss(.04, { f: 4800, v: .16, at: i * .032 }); } },
  boom: () => { tone(110, .6, { to: 26, v: .75 }); hiss(.5, { type: 'lowpass', f: 1800, to: 110, v: .6 }); },
  strike: () => { hiss(.09, { f: 5200, v: .4 }); tone(85, .6, { to: 26, v: .6, at: .03 }); hiss(.55, { type: 'lowpass', f: 2400, to: 120, v: .4, at: .04 }); },
  fire: () => { hiss(.35, { f: 600, to: 2000, v: .15, a: .05 }); for (let i = 0; i < 4; i++) hiss(.02, { f: 3000 + Math.random() * 2000, v: .12, at: .05 + Math.random() * .22 }); },
  shield: () => { tone(523, .35, { type: 'sine', v: .12 }); tone(784, .4, { v: .1, at: .05 }); tone(1046, .4, { v: .06, at: .1 }); },
  unshield: () => { for (let i = 0; i < 5; i++) tone(1500 + Math.random() * 1800, .16, { type: 'triangle', v: .07, at: i * .018 }); hiss(.12, { f: 4200, v: .16 }); },
  stun: () => { tone(700, .25, { to: 1100, v: .1 }); tone(1050, .25, { to: 700, v: .08, at: .08 }); },
  crack: () => { hiss(.04, { f: 2200, v: .4 }); hiss(.06, { f: 1200, v: .3, at: .05 }); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, .25, { type: 'triangle', v: .12, at: i * .06 })),
  power: () => [196, 294, 392, 587].forEach((f, i) => tone(f, .5, { type: 'triangle', v: .11, at: i * .05 })),
  shoot: () => { hiss(.1, { f: 900, to: 300, v: .22 }); tone(300, .1, { to: 110, v: .18 }); },
  spawn: () => { tone(70, .35, { to: 150, type: 'triangle', v: .3 }); hiss(.3, { f: 300, to: 700, v: .2, a: .06 }); },
  die: () => { tone(420, .22, { type: 'square', to: 70, v: .1, lp: 1200 }); hiss(.2, { f: 1000, to: 240, v: .24 }); },
  house: () => { hiss(.6, { type: 'lowpass', f: 1500, to: 160, v: .5 }); tone(92, .5, { to: 38, v: .5 }); tone(233, 1.5, { v: .16, at: .05 }); tone(277, 1.5, { v: .1, at: .05 }); },
  dive: () => { tone(330, .7, { type: 'triangle', to: 65, v: .25 }); hiss(.5, { f: 600, to: 150, v: .3 }); },
  horn: () => { for (const f of [87.3, 130.8, 174.6]) tone(f, 1.1, { type: 'sawtooth', v: .07, a: .12, lp: 520 }); },
  turn: () => { tone(392, .4, { type: 'triangle', v: .12 }); tone(587, .5, { type: 'triangle', v: .1, at: .09 }); },
  wave: () => { hiss(1.6, { type: 'lowpass', f: 700, to: 2600, v: .3, a: .3 }); hiss(1.2, { f: 2400, to: 700, v: .16, a: .1, at: .3 }); },
  gale: () => hiss(.8, { f: 400, to: 1300, v: .3, a: .25, q: .7 }),
  pearl: () => [1318, 1760, 2093].forEach((f, i) => tone(f, .16, { v: .07, at: i * .05 })),
  win: () => [[392, 0], [494, .12], [587, .24], [784, .38]].forEach(([f, t]) => { tone(f, .8, { type: 'triangle', v: .16, at: t }); tone(f / 2, .8, { v: .12, at: t }); }),
  lose: () => [[294, 0], [277, .3], [233, .6], [147, .95]].forEach(([f, t]) => { tone(f, 1.2, { type: 'triangle', v: .16, at: t }); tone(f / 2, 1.2, { v: .14, at: t }); }),
  bell: () => { for (const [m, v] of [[1, .2], [2.01, .11], [2.98, .07], [4.2, .04]]) tone(220 * m, 2.2 / m ** .4, { v }); }
};
const last = {};
// The second section of the combined boss cue is the game's existing Yarr recording.
const DAP_YARR_AT = 96549 / 32000, DAP_LENGTH = 135182 / 32000;
S.preloadBossDap = () => {
  if (G.location?.protocol === 'file:' && !G.Shell && !localDap && typeof Audio !== 'undefined') {
    localDap = new Audio('src/sfx/boss-dap.wav');
    localDap.preload = 'auto';
  }
};
S.bossDap = () => {
  S.mood = 'calm'; songTick();
  const clip = buf['boss-dap'], wall = performance.now();
  const cue = { duration: (clip?.duration || DAP_LENGTH) * 1000, elapsed: () => performance.now() - wall, stop() {} };
  if (!S.on) return cue;
  if (clip && ac.state === 'running') {
    const lead = .025, start = ac.currentTime + lead;
    const bass = ac.createBufferSource(), voice = ac.createBufferSource(), gain = ac.createGain();
    bass.buffer = voice.buffer = clip;
    gain.gain.value = 1.7;
    bass.connect(gain); gain.connect(mus);
    voice.connect(out);
    bass.start(start, 0, DAP_YARR_AT);
    voice.start(start + DAP_YARR_AT, DAP_YARR_AT);
    cue.elapsed = () => ac.state === 'running' ? (ac.currentTime - start) * 1000 : performance.now() - wall - lead * 1000;
    cue.stop = () => { bass.stop(); voice.stop(); };
  } else if (localDap) {
    const offset = S.music ? 0 : DAP_YARR_AT;
    let timer;
    const start = () => {
      localDap.currentTime = offset;
      localDap.volume = S.vol;
      localDap.muted = !S.on;
      localDap.play().catch(() => {});
    };
    if (offset) timer = setTimeout(start, offset * 1000); else start();
    cue.elapsed = () => localDap.paused ? performance.now() - wall : localDap.currentTime * 1000;
    cue.stop = () => { clearTimeout(timer); localDap.pause(); };
  }
  return cue;
};
S.fx = n => {
  if (!ok() || !FX[n]) return;
  const t = ac.currentTime; if (last[n] && t - last[n] < .03) return;
  last[n] = t; if (!rec(n)) FX[n]();
};
// surf: slow swells of filtered noise
function sea() {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
  s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = .055; l.frequency.value = .11; lg.gain.value = .032;
  l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(out); s.start(); l.start();
  surf = g;
}
let surf = null, stormG = null;
// Recorded sounds: game effect -> [files (one picked at random), volume]. Anything not listed stays synthesised.
const REC = {
  ui: [['click1', 'click2', 'click3', 'click4'], .9], pick: [['click3', 'click4'], 1],
  step: [['step1', 'step2', 'step3', 'step4', 'step5'], 2.2], whoosh: [['swing1', 'swing2', 'swing3'], .55],
  card: [['draw'], .4], splash: [['splash1', 'splash2'], .8], boom: [['cannon1', 'cannon2', 'cannon3'], .55],
  shoot: [['pistol1', 'pistol2', 'pistol3'], .45], pearl: [['coins'], .9], coin: [['coin'], .6], chest: [['chest'], 1], cork: [['cork'], 2], foghorn: [['foghorn'], .5],
  // these are all levelled alike, so the volumes compare
  yarr: [['yarr'], 1.1], hit: [['hit1', 'hit2', 'hit3'], .6], bump: [['bump1', 'bump2', 'bump3'], .7], tink: [['tink1', 'tink2'], .4], slide: [['slide'], .35],
  shock: [['shock1', 'shock2'], .6], strike: [['strike'], 1], fire: [['fire1', 'fire2', 'fire3'], .4], shield: [['bubble'], .5], unshield: [['pop'], .7],
  stun: [['stun'], .45], crack: [['crack1', 'crack2'], .5], heal: [['heal'], .35], power: [['power'], .45], spawn: [['rise1', 'rise2', 'rise3'], .6],
  die: [['die1', 'die2', 'die3'], .6], house: [['house'], .95], dive: [['down'], .7], horn: [['gong'], .5], turn: [['turn'], .3], gale: [['gale'], .6], wave: [['wave'], .7],
  bell: [['bell'], .8], no: [['locked'], .35], deal: [['deal1', 'deal2'], .2]
};
const buf = {};
function loadRec() {
  const names = new Set(['storm', 'boss-dap']); for (const k in REC) REC[k][0].forEach(n => names.add(n));
  // The Android app opens the game from file://, where fetch is refused, so its build packs the
  // recordings as base64 into src/sfx/pack.js and they come in through a script tag instead.
  const pack = G.location && G.location.protocol === 'file:' && new Promise((yes, no) => { const t = document.createElement('script'); t.src = 'src/sfx/pack.js'; t.onload = yes; t.onerror = no; document.head.append(t); });
  const load = n => pack ? pack.then(() => { const a = Uint8Array.from(atob(UT.SFX[n]), c => c.charCodeAt(0)).buffer; delete UT.SFX[n]; return a; })
    : fetch('src/sfx/' + n + '.wav').then(r => r.ok ? r.arrayBuffer() : Promise.reject());
  for (const n of names) load(n).then(a => ac.decodeAudioData(a)).then(b => { buf[n] = b; if (n === 'storm') storm(); }).catch(() => {});
}
// the recorded storm loops in place of the synthesised surf
function storm() {
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf.storm; s.loop = true;
  g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(S.mood === 'title' ? 0 : .55, ac.currentTime + 2); s.connect(g); g.connect(out); s.start(); stormG = g;
  if (surf) surf.gain.setTargetAtTime(0, ac.currentTime, .6);
}
function rec(n) {
  const r = REC[n], l = r && r[0].filter(f => buf[f]); if (!l || !l.length) return false;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[l[Math.floor(Math.random() * l.length)]];
  s.playbackRate.value = .94 + Math.random() * .12; g.gain.value = r[1]; s.connect(g); g.connect(out); s.start();
  return true;
}
// Music only plays in battles: a shuffled playlist of recorded tracks, a new one each battle and
// the next when one ends. The title and crew screens play waves and gulls instead (the storm
// ambience fades out under them); the map and shops have no music. Gains even out loudness.
// opener.mp3 stays out of the shuffle: S.cue says when it plays (UT.songCue).
// Everything but battle.m4a and opener.mp3 is CC BY / CC0, credited in the README and the menu.
S.mood = 'title'; S.act = 0; S.cue = ''; S.run = null;
const LIST = [['battle.m4a', .55], ['arex.mp3', .8], ['gangstazz.mp3', .8], ['newbeat.mp3', .8], ['lazy.mp3', .8], ['trappist.mp3', 1], ['planetman.mp3', .8]];
const OPENER = ['opener.mp3', .85];
let order = [], early = null, song = null, songGain = 1, inFight = false, shore = null;
function nextSong(first) {
  // early: the run that has already heard the opener as the second song of its first battle
  const open = S.cue === 'final' || (S.cue === (first ? 'now' : 'next') && early !== S.run);
  if (open && S.cue === 'next') early = S.run;
  if (!open && !order.length) { order = LIST.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } }
  const [f, g] = open ? OPENER : LIST[order.pop()];
  if (!song) { song = new Audio(); song.addEventListener('ended', () => { nextSong(); songTick(); }); }
  song.src = 'src/music/' + f; songGain = g;
}
function songTick() {
  const on = S.on && S.music && !(G.document && document.hidden), fight = S.mood === 'fight' || S.mood === 'boss';
  if (fight && !inFight) nextSong(true);   // every battle starts a fresh track
  inFight = fight;
  if (on && fight) { song.volume = Math.min(1, S.vol * songGain * .7); if (song.paused) song.play().catch(() => {}); }
  else if (song && !song.paused) song.pause();
  const menu = on && S.mood === 'title';
  if (menu) {
    if (!shore) { shore = new Audio('src/music/sea.mp3'); shore.loop = true; }
    shore.volume = Math.min(1, S.vol * .7); if (shore.paused) shore.play().catch(() => {});
  } else if (shore && !shore.paused) shore.pause();
  if (stormG && ac) stormG.gain.setTargetAtTime(S.mood === 'title' ? 0 : .55, ac.currentTime, .5);
}
S.songTick = () => songTick();
})(typeof globalThis !== 'undefined' ? globalThis : window);
