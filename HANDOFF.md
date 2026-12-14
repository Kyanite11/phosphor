# Handoff: Phosphor FX Lab

Read this first, whoever you are (Claude, Gemini, Codex or a person). `CHANGELOG.md` has the history, `DESIGN.md` the
interface rules, `OVERVIEW.md` what the app does.

## Current state

- Version **1.50** (2026-12-13), pushed to GitHub `main`.
- Live at https://stefantilke.com/lab/phosphor/. That is a plain copy of this repo's `index.html`.
- Everything Stefan has asked for is done. There is no unfinished work.
- Not tested yet: a real Mac, iPhone or Safari.

## Latest session

2026-12-13 · Claude Opus 5.5 · v1.50, after Stefan's feedback that the alignment was sloppy:
- One shared edge for everything in both panels, and one start line for canvas, tabs and stack. Stack and selected effect are cards.
- Export is the old layout, bigger. Nothing scrolls or moves between formats.
- The unused image has a proper place in the generator's card, not a thumbnail in the stack row.
- Two new tests guard this: `alignment` and `export-window`.

Previous session (2026-12-13 · Claude Opus 5.5) · v1.49:
- Clicking the library tab you are already in (Templates, Looks, Effects, Source) glides its list back to the top.
  Code: `glideTop()` in `70-ui-controls.js`, used by the tabs and the phone bar in `75-ui-panels.js`.

Previous session (2026-12-13 · Claude Opus 5.5) · v1.48, after Stefan's feedback on v1.47:
- Search is a real field. You type in it and the results drop down under it. It used to be a button that opened a
  window in the middle of the screen. Its left edge is exactly the canvas edge.
- The tour dims the rest of the screen more and puts a ring around the part it is talking about.
- Added `AGENTS.md`, `HANDOFF.md` and `CHANGELOG.md`, which this repo didn't have before.

## What Stefan likes and doesn't

- Likes: the welcome screen, the calm look without boxes and lines, the tinted group cards, Simple/Pro above the stack.
- Doesn't like: anything that jumps or moves on its own, controls that don't do what they look like (a search box you
  can't type in), things that are nearly aligned, shortcut badges that take up space, groups that are hard to tell apart.
- Doesn't like: a window that rearranges when you pick another option, or scrolls on a desktop. When he asks for something
  bigger, make that same thing bigger. Don't redesign it.
- Test a window with a still picture too, not only an animated one. Warnings and notes add lines.
- When he says "line it up with X", measure it: both edges should be the same number of pixels.

## Where things are

| What | File |
|---|---|
| Page structure, top bar | `src/index.html` |
| All styling, one system in numbered sections | `src/css/app.css` |
| Shared controls: sliders, menus, dialogs, tooltips | `src/js/70-ui-controls.js` |
| Both side panels, search (`cmdk`), group cards (`groupCard`) | `src/js/75-ui-panels.js` |
| Help, welcome screen, recipes, tour (`TOUR`) | `src/js/78-ui-help.js` |
| Export window | `src/js/85-export.js` |
| Startup, canvas, keyboard shortcuts | `src/js/90-app.js` |
| Engine, effects, generators, looks, templates | the lower numbered files in `src/js/` |

## Build and test

1. `python3 build.py` (on Stefan's Windows PC use the full path to Python; the plain name opens the Microsoft Store).
   It writes `index.html`, the shareable copy in `_SHARE — Phosphor FX Lab/`, and `test.html`, which keeps its saved work separate.
2. Serve the folder, then `URL="http://localhost:<port>/test.html?stub" PY=<python> sh tools/tests/run.sh`. In the results
   `gen:solid` is flagged as flat, and that's expected: it is a plain color.
   After any layout change also run `W=1100 H=660 sh tools/tests/run.sh alignment export-window`, and again at 910 by 800.
   `alignment` works at 390 by 844 too. `problems` must be empty.
3. Look at it at 1440, 1250, 1100, 910 and 390 wide, and in a light theme. `tools/shot.mjs` takes the screenshots.
   Its browser has no real keyboard focus, so try anything that depends on focus in a normal browser too.

## Refresh the copy on the portfolio

1. Copy `index.html` over `../stefantilke-site/site/public/lab/phosphor/index.html`. Change nothing else there.
2. Follow that repo's `AGENTS.md`: update its `CHANGELOG.md` and `HANDOFF.md`, build, commit, push.
3. It goes live about two minutes later. Compare the live file with the local one once.

## Backups

Git tags: `backup-before-ui-polish-2026-12-13` (v1.45, the old interface), `backup-v1.46-2026-12-13`,
`backup-v1.47-2026-12-13`, `backup-v1.48-2026-12-13`, `backup-v1.49-2026-12-13`. `git checkout <tag>` shows that version.
