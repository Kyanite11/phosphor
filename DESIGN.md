# Phosphor design system

The picture is the hero. The interface is one calm surface around it, quiet until you touch it. The look comes from neo-noir sci-fi displays: deep navy, one amber signal light, an angular typeface and four small corner marks around the canvas.

Everything below is in `src/css/app.css`, which is one system in one layer. Change the rule, don't add an override at the end of the file.

## Principles
1. **Every group is one card.** A soft tint (`--card`) shows where a category starts and ends, and an icon with a 16px title gives the eye something to land on. Space alone was tried in v1.46 and groups got lost while scrolling. Inside a card there are no more boxes or lines, only spacing.
   There is exactly one line in the interface: between the effect stack and the settings of the selected effect.
   **There is one edge.** Everything in a panel starts and ends `--edge` (16px) from its side, everything in a card `--pad`
   (16px) from the card's side. Canvas, library tabs and effect stack start on the same line. `tools/tests/alignment.js` checks it.
2. **Tone makes areas.** Top bar, panels and timeline share one surface (`--bg1`). The canvas is a darker well set into it.
3. **One amber thing per area.** Amber means: the main action (Export), the value on a slider, a switch that is on, the card in use, or something that is moving. Selected tabs and rows are a lighter neutral fill, not amber.
4. **Nothing moves unless you moved it.** Dialogs keep one size while their content changes. Back and Next stay on the same pixels. Text that changes has room reserved for it.
5. **Sentence case.** No uppercase labels, no tracked-out text. The wordmark is the only exception.
6. **Simple surface, deep tools.** The key settings show first, the rest are under *More settings*, which opens by itself when one of them was changed.

## Tokens
| Group | Values | Use |
|---|---|---|
| Surfaces | `--bg1` chrome, `--vp` canvas, `--bg2` floating, `--bg3` toasts | set per theme |
| Group card | `--card` 9% of `--tx2` over `--bg1` | one category in either panel |
| Fills | `--fill` 10%, `--fill2` 17%, `--fill3` 25% of `--tx2` | control at rest, hover or selected, the thumb of a segmented control |
| Text | `--tx1` primary, `--tx2` body, `--tx3` secondary | all of them pass 4.5:1 on `--bg1` and on `--card`, in all ten themes |
| Space | 4, 8, 12, 16, 24, 32, 48 (`--s1` to `--s7`) | 16 is the panel edge and the card inset, 32 separates sections |
| Corners | 4 marks, 6 controls, 8 to 10 cards and menus, 16 dialogs | round only for things that are physically round |
| Motion | `--t1` .12s, `--t2` .18s, `--t3` .28s with `--out` | see below |

## Type
- **Chakra Petch** for everything you read. Sizes: 18 dialog title, 16 the selected effect and group titles, 13 body and controls, 12.5 and 12 secondary.
- **JetBrains Mono** only for numbers you can edit, code and keys in Help.

## Sizes
Control rows are 40px. Buttons are 36 (32 small, 44 large). Icon buttons are 36 (32 in panels). On phones the rows you tap grow to 44.

## Components
- **Button**: filled (default), amber (one per view), ghost. No outlines.
- **Segmented control**: a track with one thumb that slides. Simple/Pro and every option switch are this same component. The library tabs use the same sliding idea with icons.
- **Card**: the picture is the card. Name and description sit under it. A ring marks hover (neutral) and in use (amber).
- **Group** (`groupCard()`): tinted card, icon tile, title, count. Its header stays on screen while the card scrolls by. Use it for every category in both panels.
- **Setting row**: one label column, one control column. Every slider ends at the same x, and the rail runs unbroken under the thumb.
- **Show all / Show fewer**: anything that opens also closes, and the button stays under the pointer.
- **More settings**: a filled row with a chevron.
- **Top bar**: search, Randomize, Mutate, starting exactly at the canvas edge. Undo and redo sit on the canvas, top center.
- **Search**: a real field. You type in it and the results drop down from it, grouped, best match first. A control does what it looks like it does.
- **Library tabs**: the one you are in also takes you back to the top of its list. Its icon becomes an up arrow on hover when there is somewhere to go.
- **Tour**: everything else dims to 82%, the part being explained gets a 2px accent ring and one soft ripple.
- **Dialogs**: Export and Help keep a fixed size. In Export the settings area is as tall as the longest format needs, so no format moves anything or scrolls. In a low window only the preview gets smaller.

## Motion
Following Emil Kowalski's rules for interface animation:
- Strong ease-out, always under 300 ms, and leaving is quicker than arriving (dialogs 220 in, 140 out).
- Menus grow from the control that opened them. Dialogs come from the center.
- Search results (⌘K) open instantly, because people open it from the keyboard all day.
- Once one tooltip has shown, its neighbours appear without the delay.
- Only opacity and transform animate. With reduced motion set, things simply appear.

## Opening the app
- The interface shows once, when its typeface is ready. The saved image and settings are read before anything is drawn, so a refresh never shows a different picture first. The canvas fades in with its first finished frame.
- First visit: a welcome screen, once (`welcomed` in storage). The logo opens it again. It is skipped for shared links and for `?stub` test runs.

## Tour and recipes
One card in one place. All the step texts share the same grid cell, so the card is always as tall as the longest one, and Back, the dots and Next never move. On phones the tour lights up the bottom navigation, because the panels are sheets there.

## Shortcuts
Write them the Mac way in the source (`⌘K`). `keyText()` shows them as `Ctrl+K` on Windows.
