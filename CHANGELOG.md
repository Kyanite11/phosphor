# Changelog

What changed in Phosphor FX Lab and why, newest first. Add an entry at the top every round.
Versions before 1.45 are described in `git log`.

## v1.50 · 2026-12-13 · Claude Opus 5.5

Stefan's feedback on v1.49: too many things were nearly aligned, and Export scrolled.

**Alignment**
- Both panels have one edge (`--edge`, 16px) and cards have one inset (`--pad`, 16px). Tabs, text, buttons, search, chips
  and cards start and end on the same pixels. *Why:* there were three left edges (8, 12 and 24px).
- The canvas, the library tabs and the effect stack start on one line, with more space between them and the top bar.
- The effect stack is a card, and so is the header of the selected effect. All icons and titles share two columns.
- The eye in a stack row always sits at the right edge. Remove appears to the left of it.
- Picking another effect shows its settings from the top. The panel used to keep the old scroll position.

**The image you are not using**
- The small photo that spilled out of the source row is gone. The card of the generator shows the photo, its name, "not in
  use right now" and two buttons: Use instead, and Blend both. The right-click menu on the row has both options too.

**Export**
- Same layout as before (formats left, picture right, settings under it) but 1240 by 800 instead of 960 by 760. Settings
  are in two columns. Nothing scrolls on a desktop, and every format keeps everything on the same pixels.
- A first try in this round put the picture above the formats. Stefan rejected it: a warning on still pictures pushed the
  formats down and brought in a scrollbar. It had only been tested with an animated picture.
- Web embed: "How to use it" and "Preview in a new tab" are in the bottom bar.
- The preview is drawn at the size it is shown. Shrinking a finished dither left a false grid in it.

**Also**
- Help: 4px between the items on the left, so hover and selected no longer touch.
- New tests: `alignment` measures every edge in every tab and state, `export-window` clicks every format on seven kinds
  of picture and fails if anything moves, scrolls or is cut off.

## v1.49 · 2026-12-13 · Claude Opus 5.5

- Clicking the tab you are already in takes its list back to the top. *Why:* the lists are long and there was no quick
  way back up. It takes about 0.4 seconds from anywhere: a long list first skips to three screens away, then eases in.
  Scrolling or touching the list stops it. With reduced motion on, it goes there at once.
- While you hover that tab and the list is scrolled down, its icon turns into an up arrow and the tooltip says "Back to top".
- On phones, tapping the current tab goes to the top first. The next tap closes the panel, as one tap did before.
- Thumbnails wait until the glide is over (`glideTop.on` in `Thumbs.pump`), because drawing them caused slow frames.

## v1.48 · 2026-12-13 · Claude Opus 5.5

**Search**
- The search box in the top bar is now a field you type in. Results drop down under it, grouped into actions, effects,
  templates, looks and generators, with the best match first. Empty, it suggests quick actions and popular templates.
  *Why:* it looked like a field but opened a separate window, which Stefan found confusing.
- Its left edge is exactly the canvas edge at every window size. It was 8px off because of the bar's own spacing.
- It is shorter (200px) and no longer shows Ctrl+K. The shortcut still works and is in the tooltip and in Help.
- `A` searches effects only, as before. On phones the same field slides over the top bar.
- Opening search in focus mode now leaves focus mode, because the field is in the bar that focus mode hides. Search no
  longer opens on top of Help or Export.
- Code: `cmdk()` in `src/js/75-ui-panels.js` is rewritten, `#btnPalette` is now `#search` with `#searchInput`, and the
  `.cmdk` styles became `.find`.

**Tour**
- The rest of the screen is darker (82%, was 66%). The highlighted part has a ring in the theme's accent color, is
  slightly lighter, and gives one soft ripple when a step begins.
- The effect stack step now includes the panel's title. A step can span two elements with `to` in `TOUR`.

**Project**
- Added `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `HANDOFF.md` and this file. Corrected the old effect counts in `README.md`.

## v1.47 · 2026-12-13 · Claude Opus 5.5

- Every category in both side panels is a tinted card with an icon, a bigger title and a header that stays visible while
  its card scrolls (`groupCard()`). *Why:* with spacing alone, groups got lost while scrolling.
- The Looks tab is grouped the same way. It was one long list.
- One line separates the effect stack from the settings under it. "More settings" has a background.
- Top bar order is search, Randomize, Mutate. Undo and redo are back on the canvas, top center.
- Slider tracks run unbroken under the handle. "Show all" in Blend layers can be closed again.

## v1.46 · 2026-12-13 · Claude Opus 5.5

- Interface redesign: one design system in `src/css/app.css`, described in `DESIGN.md`. No features removed.
- New welcome screen on the first visit, and a tour whose buttons never move.
- The app opens straight on the right picture, with no donut flash or "restored" message.
- Undo, redo and Simple/Pro moved. Small gray text was too faint in all ten themes and is now readable.

## v1.45 · 2026-12-08 · Claude

- Fast on Windows: no more freezes while shaders compile. See `../GRAPHICS-PERFORMANCE-STANDARDS.md`.
