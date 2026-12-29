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
| `src/data.js` | Divers, crews, monsters, relics, bottles, bounties, events, storm levels |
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

Many of the sound effects in `src/sfx` are from [Pirate Pack Vol 1](https://opengameart.org/content/jc-sounds-pirate-pack-vol-1) by JC Sounds, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were converted to mono (the storm loop also to 22 kHz).

`src/sfx/foghorn.wav`, the warning for a boss's ultimate, is cut from [Cruise ship Albatros ship horn](https://commons.wikimedia.org/wiki/File:Cruise_ship_Albatros_ship_horn.ogg) by Tvabutzku1234 (CC0).

The other effects are CC0 recordings from OpenGameArt, trimmed, levelled and in places layered: the "Yarr" is [Arr!](https://opengameart.org/content/arr) by bart; the rest are from [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) and [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) by rubberduck and the [Electricity Game Sound Pack](https://opengameart.org/node/150369) by faxcorp. `strike.wav` and `gale.wav` also use the Pirate Pack's storm.

Battle music in `src/music` (all from OpenGameArt, re-encoded to MP3 and levelled; licences [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)):

- [Arex's Beat](https://opengameart.org/content/arexs-beat) by Varon Kein, CC BY 4.0
- [Gang$tazz](https://opengameart.org/content/gangtazz) by Alexandr Zhelanov, CC BY 4.0
- New Hip Hop Beat and Lazy Saturday, from [Hiphop / Old School / Chill Themes](https://opengameart.org/content/hiphop-old-school-chill-themes) by vandalorum, CC BY 4.0
- [Trappist](https://opengameart.org/content/trappist) by axtoncrolley, CC BY 3.0
- [Planet Man](https://opengameart.org/content/planet-man-music-futuristic-hip-hop) by p0ss, CC BY 3.0

The title-screen shore loop (`src/music/sea.mp3`), and the wave that brings a burrow (`src/sfx/wave.wav`, cut from it), are mixed from [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) by jasinski and [Solo Seagull Sound Effects](https://opengameart.org/content/solo-seagull-sound-effects) by Rango Mango, both CC0.
