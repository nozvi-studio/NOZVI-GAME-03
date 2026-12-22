#!/usr/bin/env bash
# AUD-R15 rebuild the gameplay cues from the owner's raw takes. Run from the repo root: bash tools/audio/bakeGameplay.sh
set -euo pipefail
PY=${PYTHON:-python} RAW=docs/sound/sound-effects/gameplay OUT=public/audio/sfx
TMP=$(mktemp -d); trap 'rm -f "$TMP"/*.wav; rmdir "$TMP"' EXIT
prep() { "$PY" tools/audio/prepSfx.py "$RAW/$1" "$2" --start "$3" --end "$4" --fade "$5" --peak "$6"; }

# countdown: exactly one hit per number and one for GO (the takes hold two and three)
prep CountdownTick.wav "$OUT/tick.wav" 0 0.058 0.02 -4
prep Go.wav "$OUT/go.wav" 0.066 0.142 0.03 -3
prep Land.wav "$OUT/land.wav" 0.018 0.17 0.05 -8 # frequent: quieter
prep LevelUp.wav "$OUT/level-up.wav" 0.005 0.70 0.20 -4
prep BiomeChange.wav "$TMP/biome.wav" 0.022 0.75 0.20 -4
"$PY" tools/audio/stretchSfx.py "$TMP/biome.wav" "$OUT/biome.wav" 1.25
prep Checkpiont.wav "$TMP/checkpoint.wav" 0 1.45 0.40 -4
"$PY" tools/audio/layerSfx.py "$OUT/checkpoint.wav" "$TMP/checkpoint.wav@0.6@-4" # waits for the level / biome cue of the same moment
prep skillShield.wav "$OUT/skill-shield.wav" 0.33 1.10 0.35 -4
prep shieldBreak.wav "$OUT/shield-break.wav" 0.25 0.95 0.30 -5
prep skillSlowmo.wav "$OUT/skill-slowmo.wav" 0 0.95 0.25 -4
# death: the hit, then the run-lost jingle
prep Dead_v1.wav "$TMP/hit.wav" 0 0.40 0.12 -4
prep "RunLost/A_cute,_cheeky_carto_#4-1797050012670.wav" "$TMP/lost.wav" 0.085 1.825 0.30 -6
"$PY" tools/audio/layerSfx.py "$OUT/die.wav" "$TMP/hit.wav@0@-4" "$TMP/lost.wav@0.30@-6"
prep endgame/3.wav "$OUT/victory.wav" 0 1.95 0.40 -4
prep endgame/2.wav "$OUT/new-best.wav" 0 1.95 0.40 -4
