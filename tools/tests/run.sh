#!/bin/sh
# Runs every test against the test build. Serve the project folder first, then:
#   (add W=1100 H=700 for another window size)
#   URL=http://localhost:5178/test.html?stub PY=python3 sh tools/tests/run.sh [test names]
# Works on Mac and in Git Bash on Windows (there, point PY at the real Python and OUT at a C:/ path).
cd "$(dirname "$0")/../.." || exit 1
OUT=${OUT:-${TMPDIR:-/tmp}/phosphor-tests}; mkdir -p "$OUT"
URL=${URL:-http://localhost:5178/test.html?stub}; PY=${PY:-python3}
[ $# -eq 0 ] && set -- render-everything behavior exports halftone-modes palettes embeds randomize catalog alignment export-window
for t in "$@"; do
  "$PY" -c "import json,sys; print(json.dumps([{'name':'$t','js':open('tools/tests/$t.js',encoding='utf-8').read(),'wait':50,'clip':[0,0,10,10]}]))" > "$OUT/$t.json"
  PRE=tools/tests/pre-gl-errors.js node tools/shot.mjs "$URL" "$OUT/$t" "$OUT/$t.json"
done
