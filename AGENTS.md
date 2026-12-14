# Agent instructions (Claude, Gemini, Codex, any AI)

Phosphor FX Lab is Stefan's image effects app. It is hosted on his portfolio, so people who might hire him use it.

1. **Start, and again after any context compaction:** `git fetch` (pull if behind and clean), then read `HANDOFF.md`
   and the top of `CHANGELOG.md`. Read `DESIGN.md` before touching the interface.
2. **Before a bigger change**, make a backup: `git tag backup-v<version>-<date>` and push the tag.
3. **Edit `src/`, never `index.html` in the repo root.** That file is built by `build.py`.
4. **Finish every round, unasked:** bump `VERSION`, build, run the tests, look at the real page, add an entry to
   `CHANGELOG.md`, update `HANDOFF.md`, commit, push, then refresh the portfolio copy (steps in `HANDOFF.md`).
5. Never remove a feature unless Stefan asks for it.
6. Anything with WebGL, shaders or animation follows `../GRAPHICS-PERFORMANCE-STANDARDS.md`. It has to run smoothly on Windows.
7. Never let two AI tools edit this folder at the same time.
