# Dev tools

- `shot.mjs` — headless Chrome screenshots at 2× for UI review.
  `node tools/shot.mjs http://localhost:5178/test.html /tmp/out jobs.json`
  where jobs.json is `[{ "name": "left", "js": "window.__phosphor.UI.tab('looks')", "clip": [0,0,380,900] }]`.
- `cdp-run.mjs` — opens a page in headless Chrome and prints the text of `#result` (used for MP4/WebCodecs tests).
  Needs `PROF=<temp profile dir>`.

Serve the folder first (any static server on port 5178), then test on `test.html`, which uses its own isolated storage so it never touches a real saved session.
- `tests/run.sh` — runs every regression test (render all effects/templates/looks with GPU-error tracing, undo/redo + restore, every export format, halftone color modes, web embeds, randomize).

## Releasing

`tools/release.sh "summary" "- notes"` publishes the version in `VERSION` to GitHub, with the app attached as `Phosphor-FX-Lab-v<version>.html`.
