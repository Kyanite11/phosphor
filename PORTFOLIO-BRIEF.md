# Phosphor FX Lab: briefing for the portfolio case study

Hand this file to the Claude Code session that's working on the portfolio site. It explains what Phosphor is, where everything lives, and what's worth showing. For the full feature list, see `OVERVIEW.md` in the same folder.

## In one breath

**Phosphor FX Lab is a browser-based studio for real-time visual effects.** You load a photo or video, or start from a generated scene, then stack GPU effects: dithering, halftone, ASCII, glitch, glass, glow, 3D ribbons, volumetric light. You can animate any setting, make it react to the cursor or scroll, and export the result as an image, a video, a vector file, or a live, interactive embed for any website.

It is a single self-contained HTML file (about 1.4 MB) that runs entirely on the GPU in the browser. There's no install, no account and no server, and nothing gets uploaded.

**Designed and built by Stefan Tilke.**

## Who it's for

- **Designers and art directors:** they get retro, print and glitch treatments (dither, halftone, ASCII, CRT/VHS) without plugins or a 3D pipeline.
- **Web and product designers:** they get the interactive visuals found on high-end product sites, such as hero backgrounds, glass, ribbons, glows and cursor effects. These drop onto any site as a lightweight live embed, including Webflow, Framer, WordPress and plain HTML.
- **Content and social:** seamless loops export as GIF, MP4 or WebM.

## Why it's impressive (the case-study angles)

1. **Breadth with polish.**
   - 78 GPU effects, 31 generators, 106 tuned templates and 69 one-click looks.
   - All of it sits in one cohesive, designed interface.
2. **Made for web.**
   - 54 templates are built specifically for websites.
   - Any of them exports as a live embed that renders at the element's real size, sits behind its content as a background, reacts to the cursor and scroll, respects reduced motion, and pauses when off-screen.
3. **Real rendering craft.**
   - 3D ribbons are an actual lit mesh, not a fake.
   - Nebula and light rays are ray-marched volumes.
   - The render pipeline is high precision: glows never band, yet exact palette colors stay pixel-perfect.
   - Antialiasing is pixel-exact, so no edge is jagged.
4. **Interaction as a first-class idea.**
   - Any slider can be driven by mouse position, hover, cursor speed, clicks or scroll.
   - Many pieces respond on their own:
     - ribbons reach toward the cursor
     - light rises over a horizon as you move down
     - a dot grid swells
     - a card tilts in 3D
     - fluted glass slides its light
5. **Designer-grade UX.** These are good to show in close-ups:
   - an 8-pt spacing system and a deliberate shape language (chamfers for brand moments, small radii elsewhere)
   - Simple and Pro modes
   - banded template sections with sticky headers
   - honest Interactive/Animated badges, worked out from what each scene actually does
   - a ⌘K command palette that searches everything
   - right-click menus, guided recipes, undo/redo and autosave
   - a step-by-step "How to use it" guide for web embeds
6. **Engineering discipline.**
   - About 11,000 lines of plain JavaScript and GLSL, bundled into one file by a small build step.
   - An automated test suite that renders every effect, template and look, and checks every export format and the web embed.
   - Versioned on GitHub with a release per iteration (v1.0 to v1.24).

## Standout pieces to feature

Strongest visually; good for hero images and clips:
- **Silk Ribbon, Glass Ribbons, Iridescent Badge:** real 3D ribbons.
- **Hyperspace Hero:** light streaks seen through a wide lens.
- **Nebula Hero and First Light:** volumetric light, with the sunrise following the cursor.
- **Ember Blinds and Fluted Light:** light caught in glass slats.
- **Glow Card and Border Beam:** UI components, shown live behind real card content.
- **Neon Type, Text Scramble, Glitch Title:** type effects.
- **Bayer Duotone, Classic ASCII, Digital Rain, VHS Memory, Pop Tiles, Halftone Bloom:** the classic photo treatments.
- **Heat Vision, Liquid Glass, Watercolor Ink, Tilt Card, Depth of Field:** cursor-driven.

## Where everything is

Project folder: `~/AI Coding Experiments/ST/Phosphor/`

| What | Where |
|---|---|
| **The app: the one file to open or share** | `_SHARE — Phosphor FX Lab/Phosphor FX Lab v<version>.html` |
| The same app (build output, used by tests and releases) | `index.html` |
| A sandbox copy for experiments (separate saved work) | `test.html` |
| Full feature overview | `OVERVIEW.md` |
| Design notes | `DESIGN.md` |
| Showreel videos (16:9 and 4:5, about 31 s) | `showreel/` |
| Showreel tooling (renders clips with a simulated cursor) | `tools/reel.mjs`, `tools/reel.js` |
| Source (JS/GLSL modules, CSS) | `src/` |
| Sample photos (original artwork by Stefan, made in Midjourney) | `assets/` |
| GitHub (private) with every release | `github.com/Kyanite11/phosphor` |

**Note:** the showreel was rendered on Oct 9, before the Web & UI collection existed, so it doesn't show the ribbons, glass, nebula and other web pieces. For the case study, render fresh clips of the standout pieces, ideally with the cursor moving so the interaction shows. The reel tooling in `tools/` can do this, or export MP4/WebM loops straight from the app.

## Facts to keep straight

- Every effect is written from scratch. Some web pieces were inspired by current interactive web design, but no code was copied. Names are original (no trademarked or pop-culture names).
- The sample images are Stefan's own work.
- The live embed is real and tested: it renders, resizes with its container, reacts to the cursor, and keeps content clickable.

## One-liners

- *A browser studio for real-time image effects and interactive web visuals, in one HTML file.*
- *Dither, glitch, glass, glow and 3D ribbons: design it, animate it, make it react to the cursor, and drop it on any website.*
