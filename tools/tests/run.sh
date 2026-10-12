#!/bin/sh
# Runs every test against http://localhost:5178/test.html?stub (serve the project folder on port 5178 first).
cd "$(dirname "$0")/../.." || exit 1
OUT=${TMPDIR:-/tmp}/phosphor-tests; mkdir -p "$OUT"
for t in render-everything behavior exports halftone-modes palettes embeds randomize catalog; do
  python3 -c "import json,sys; print(json.dumps([{'name':'$t','js':open('tools/tests/$t.js').read(),'wait':50,'clip':[0,0,10,10]}]))" > "$OUT/$t.json"
  PRE=tools/tests/pre-gl-errors.js node tools/shot.mjs http://localhost:5178/test.html?stub "$OUT/$t" "$OUT/$t.json"
done
