#!/usr/bin/env bash
# Builds HydroHomies.apk from the game files and the small wrapper in this folder.
# Needs a JDK 17 and the Android SDK (platform 35, build-tools 35.0.0). No Gradle.
# The signing key is made on the first build and kept outside the repository.
# Keep it: a phone only accepts an update signed with the same key.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; GAME="$(dirname "$HERE")"
DEV="${ANDROID_DEV:-$HOME/android-dev}"; SDK="$DEV/sdk"; BT="$SDK/build-tools/35.0.0"; JAR="$SDK/platforms/android-35/android.jar"
JDK="$(ls -d "$DEV"/jdk/*/ | head -1)"; JDK="${JDK%/}"
w() { cygpath -m "$1" 2>/dev/null || echo "$1"; }
export JAVA_HOME="$(w "$JDK")"; export PATH="$JDK/bin:$PATH"
bat() { local f="$1"; shift; if [ -f "$f.bat" ]; then "$f.bat" "$@"; else "$f" "$@"; fi; }
OUT="$HERE/build"; rm -rf "$OUT"; mkdir -p "$OUT/assets/src" "$OUT/classes" "$OUT/dex"

cp "$GAME/index.html" "$OUT/assets/"; cp "$GAME"/src/*.js "$GAME"/src/*.css "$GAME"/src/*.webp "$OUT/assets/src/"; cp -r "$GAME/src/sprites" "$OUT/assets/src/"; cp -r "$GAME/src/music" "$GAME/src/sfx" "$OUT/assets/src/"
# The app's page may not fetch files, so the sound effects travel inside a script (see loadRec in src/audio.js).
{ echo 'UT.SFX = {'; for f in "$GAME"/src/sfx/*.wav; do printf '"%s":"%s",\n' "$(basename "$f" .wav)" "$(base64 < "$f" | tr -d '\r\n')"; done; echo '};'; } > "$OUT/assets/src/sfx/pack.js"
rm "$OUT"/assets/src/sfx/*.wav
# The app carries its own fonts, so it never needs the internet.
cp -r "$HERE/fonts" "$OUT/assets/fonts"
sed -i -e '/fonts\.gstatic\.com/d' -e '/rel="preconnect"/d' -e 's#https://fonts\.googleapis\.com/css2[^"]*#fonts/fonts.css#' "$OUT/assets/index.html"
grep -q 'href="fonts/fonts.css"' "$OUT/assets/index.html"; ! grep -q 'https://' "$OUT/assets/index.html"

"$BT/aapt2" compile --dir "$(w "$HERE/res")" -o "$(w "$OUT/res.zip")"
"$BT/aapt2" link -o "$(w "$OUT/raw.apk")" -I "$(w "$JAR")" --manifest "$(w "$HERE/AndroidManifest.xml")" "$(w "$OUT/res.zip")"
javac -Xlint:-options -source 8 -target 8 -bootclasspath "$(w "$JAR")" -classpath "$(w "$BT/core-lambda-stubs.jar")" -d "$(w "$OUT/classes")" "$(w "$HERE/java/com/undertow/game/MainActivity.java")"
bat "$BT/d8" --release --min-api 24 --lib "$(w "$JAR")" --output "$(w "$OUT/dex")" $(cd "$OUT/classes" && find . -name '*.class' | while read -r f; do w "$OUT/classes/${f#./}"; done)
(cd "$OUT/dex" && jar uf "$(w "$OUT/raw.apk")" classes.dex)
# aapt2 on Windows stores folders with backslashes, which Android cannot open, so jar adds the game files.
(cd "$OUT" && jar uf "$(w "$OUT/raw.apk")" assets)
jar tf "$(w "$OUT/raw.apk")" | grep -qx 'assets/src/ui.js'
jar tf "$(w "$OUT/raw.apk")" | grep -qx 'assets/src/sprites/roster-1.png'
jar tf "$(w "$OUT/raw.apk")" | grep -qx 'assets/src/sprites/cards/shove.webp'
jar tf "$(w "$OUT/raw.apk")" | grep -qx 'assets/src/music/battle.m4a'
jar tf "$(w "$OUT/raw.apk")" | grep -qx 'assets/src/sfx/pack.js'
"$BT/zipalign" -f 4 "$(w "$OUT/raw.apk")" "$(w "$OUT/aligned.apk")"

KEY="$DEV/undertow-key.jks"; PASS="$DEV/undertow-key.pass"
if [ ! -f "$KEY" ]; then
  head -c 18 /dev/urandom | base64 | tr -d '/+=\n' > "$PASS"
  keytool -genkeypair -keystore "$(w "$KEY")" -storepass:file "$(w "$PASS")" -alias undertow -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Hydro Homies" 
fi
bat "$BT/apksigner" sign --ks "$(w "$KEY")" --ks-pass "file:$(w "$PASS")" --out "$(w "$HERE/HydroHomies.apk")" "$(w "$OUT/aligned.apk")"
bat "$BT/apksigner" verify "$(w "$HERE/HydroHomies.apk")"
rm -rf "$OUT" "$HERE/HydroHomies.apk.idsig"
ls -l "$HERE/HydroHomies.apk"
