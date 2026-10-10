# Phosphor design system

Phosphor's interface borrows from the augmented-reality HUDs of neo-noir sci-fi games (navy-black glass, amber signal light) and from pro creative tools (dense but calm panels, everything one click away). The image is the hero. The chrome stays quiet until you touch it.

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

Themes swap only these tokens: **Midnight** (navy + amber), **Sovereign Gold** (black + gold), **Signal Blue** (navy + cyan), **Terminal** (phosphor green) and **Paper** (light: warm paper with a darker amber chosen for contrast).

## Type
- **Chakra Petch** for UI and labels. It is angular and technical but still readable at 11–13px. Section labels are 10.5px, uppercase, tracked at +0.18em.
- **JetBrains Mono** for every number, value, hex code and readout, so values line up and scan easily.
- Scale: 15 (inspector title), 12.5 (body), 12 (controls), 10.5 (labels), 9.5 (meta).

## Spacing (8-point grid)
The scale is **4 · 8 · 12 · 16 · 24 · 32 · 48 · 64** (`--s1`…`--s8`). Layout uses multiples of 8; 4 and 12 appear only inside components. The rules live in one block at the end of `app.css`, and it overrides earlier values on purpose.

1. **Panel gutters are 24px** (16px under 1280px wide).
2. **A divider line keeps at least 16px of air on both sides**, and 24px between major sections. A line never sits closer to text or a control than that.
3. **Control rows are 40px tall** and stack with no extra gap (32px controls plus 8px of air).
4. A section header sits **16px** above its first control; headings get 32px above them.
5. **Buttons are 40px** (small 32px), chips 32px. Icon-to-label gap is 8px.
6. Every slider track ends at the same x: rows without a motion button reserve its column.
7. Boxed groups (palette, LFO and interaction panels, media card) pad their content by 12–16px.

## Shape (corner rules)
Each corner shape has a job, so shape alone tells you what something is.
- **Chamfer (cut corner):** brand moments only. The Export button, the FX LAB tag, dialog corners, and the selected filter chip. Rare on purpose, so it stays special.
- **3px (`--r`):** anything you click or type into: buttons, inputs, selects, chips, cards, menus, stack rows.
- **4px (`--rl`):** large containers: panels, boxes, popovers, dialogs.
- **2px (`--rs`):** tiny marks: badges, tags, thumbnails inside cards.
- **Fully round:** only physically round things or switches: toggle tracks and knobs, color dots, the orb, slider rails.
- No pills for buttons or chips: pills read soft and app-like, which fights the angular HUD language.

## Shape and motion
- 3px radius on controls. 7–12px **chamfered corners** on the primary button, tags and modals (the sci-fi HUD signature).
- HUD corner brackets frame the canvas. Small amber triangles mark section headers.
- Motion is short and decelerating (`--out: cubic-bezier(.16,1,.3,1)`, 140–340 ms). Toggles spring with `--spring: cubic-bezier(.34,1.56,.64,1)`. Segmented controls and tabs slide an indicator to the chosen option; buttons press in to 96.5%; cards lift 2px on hover; revealed rows ease in; "More settings" animates its height. `prefers-reduced-motion` turns it off.
- Controls never rebuild under the pointer: the inspector waits for a toggle or segmented animation to finish before it re-renders.

## Components
- **Slider row**: label, track and a mono value. Drag the track, scrub or type the value, double-click the label to reset, hold ⇧ for fine control, and click **∿** to attach an LFO. While an LFO is on, the modulation range shows on the track.
- **Select / segmented / toggle**: custom-built. Use segmented for 2–4 short options and a select menu for longer lists.
- **Palette strip**: click a swatch to edit it in the themed picker, drag to reorder, plus library, generate (OKLCH harmony) and extract from image (k-means in OKLab).
- **Stack rows**: drag handle, icon, name (double-click to rename), meta (opacity, blend, ∿, lock) and visibility. Source and Adjust are fixed rows in blue.
- **Command palette (⌘K)**: one search box for every effect, look, generator and action.
