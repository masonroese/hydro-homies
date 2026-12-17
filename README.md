# Hydro Homies

A deckbuilder fought on an 8×8 shore: Slay the Spire's run, Into the Breach's battles.
Plain HTML, CSS and JavaScript. No build step and no downloads except two web fonts (it has fallbacks).

It was called Undertow at first. The folder, the saved-game keys, the Android package id (`com.undertow.game`) and the signing key keep that name, so saves and app updates carry on working.

**Play:** open `index.html` in a browser.

## Files

| File | What it holds |
| --- | --- |
| `src/engine.js` | Battle rules. Deterministic; runs in node too |
| `src/cards.js` | Every card |
| `src/data.js` | Wardens, crews, monsters, relics, bottles, bounties, events, storm levels |
| `src/run.js` | The map, rewards, shop, deck and scoring |
| `src/meta.js` | Coins, objectives and unlocked crews |
| `src/art.js`, `src/cardart.js` | All drawing code for sprites, cards and icons |
| `src/audio.js` | Synthesised sound and music |
| `src/board.js` | The animated board |
| `src/ui.js`, `src/style.css` | Screens, input, saving |
| `src/logo.webp` | The studio logo shown when the game opens |

## Android app

```
bash android/build.sh          # writes android/HydroHomies.apk
```

`android/` holds a one-file Java wrapper that shows the game full screen. The build needs a JDK 17 and the Android SDK in `~/android-dev` (or set `ANDROID_DEV`), and no Gradle. The app carries its own copies of both fonts (`android/fonts`, under the Open Font License) and asks for no permissions. The build copies the current game files in, so run it again after changing the game, and raise `versionCode` in `android/AndroidManifest.xml` for each release.

The signing key is made on the first build at `~/android-dev/undertow-key.jks`, with its password beside it. Back both up: a phone only accepts an update signed with the same key.

## Checking changes

```
node tools/fuzz.js 3000        # random battles, looks for broken rules
node tools/sim.js 40 all 0     # a bot plays 40 runs per crew and reports win rates
```

`CAREER=1 node tools/sim.js 10 x x .6 1` plays ten runs on one save and shows how fast coins come in.

`tools/auto.js`, loaded in the page, makes the bot play the real interface.
`tools/pose.js` adds `POSE('shop')`, `POSE('fight', 'boss', 2, 'furnace')` and so on, to jump to a screen. It replaces the saved run.

## Credits

Sound effects in `src/sfx` are from [Pirate Pack Vol 1](https://opengameart.org/content/jc-sounds-pirate-pack-vol-1) by JC Sounds, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were converted to mono (the storm loop also to 22 kHz).
