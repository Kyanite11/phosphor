# Phosphor design system

Phosphor's interface borrows from the augmented-reality HUDs of *Deus Ex* (navy-black glass, amber signal light) and from pro creative tools (dense but calm panels, everything one click away). The image is the hero. The chrome stays quiet until you touch it.

## Principles
1. **Image first.** Panels are dark, low-contrast hairline surfaces, so the artwork carries the colour.
2. **One signal colour.** Amber is the only accent. It marks selection, active state, focus and the single primary action (Export). Everything else is grey-blue.
3. **Simple surface, deep tools.** Each effect shows its key settings. The rest sit under *More settings*, and the panel opens by itself when one of them has been changed.
4. **Everything is live.** Thumbnails of looks, effects and generators render your current image, so you can see a result before you click.
5. **Nothing is lost.** Undo/redo, autosave, re-editable stacks and share links. Randomizing is never destructive.
6. **Every popover is designed.** The colour picker, menus and dialogs are custom-built and themed. There are no native white pop-ups.

## Colour tokens (Midnight, the default)
| Token | Value | Use |
|---|---|---|
| `--bg0` | `#04070d` | app background, viewport |
| `--bg1` | `#080d17` | panels |
| `--bg2` | `#0d1422` | inputs, cards, popovers |
| `--bg3` / `--bg4` | `#131d30` / `#1a2740` | hover / pressed and selected |
| `--line` → `--line3` | `#141f35` → `#2d4268` | hairlines, from faint to strong |
| `--tx1` / `--tx2` / `--tx3` | `#e4eaf4` / `#9aa8bf` / `#64728c` | primary / secondary / tertiary text |
| `--acc` / `--acc2` | `#f2b33d` / `#ffd27a` | signal amber / hover |
| `--info` | `#5ab0ff` | fixed pipeline rows (Source, Adjust) |

Themes swap only these tokens: **Midnight** (navy + amber), **Sarif Gold** (black + gold), **Signal Blue** (navy + cyan), **Terminal** (phosphor green) and **Paper** (light: warm paper with a darker amber chosen for contrast).

## Type
- **Chakra Petch** for UI and labels. It is angular and technical but still readable at 11–13px. Section labels are 10.5px, uppercase, tracked at +0.18em.
- **JetBrains Mono** for every number, value, hex code and readout, so values line up and scan easily.
- Scale: 15 (inspector title), 12.5 (body), 12 (controls), 10.5 (labels), 9.5 (meta).

## Shape and motion
- 3px radius on controls. 7–12px **chamfered corners** on the primary button, tags and modals (the Deus Ex signature).
- HUD corner brackets frame the canvas. Small amber triangles mark section headers.
- Motion is short and decelerating (`cubic-bezier(.2,.8,.2,1)`, 140–250 ms). `prefers-reduced-motion` turns it off.

## Components
- **Slider row**: label, track and a mono value. Drag the track, scrub or type the value, double-click the label to reset, hold ⇧ for fine control, and click **∿** to attach an LFO. While an LFO is on, the modulation range shows on the track.
- **Select / segmented / toggle**: custom-built. Use segmented for 2–4 short options and a select menu for longer lists.
- **Palette strip**: click a swatch to edit it in the themed picker, drag to reorder, plus library, generate (OKLCH harmony) and extract from image (k-means in OKLab).
- **Stack rows**: drag handle, icon, name (double-click to rename), meta (opacity, blend, ∿, lock) and visibility. Source and Adjust are fixed rows in blue.
- **Command palette (⌘K)**: one search box for every effect, look, generator and action.
