# Phosphor — Image FX Lab

**A browser-based studio for real-time image effects, generative backgrounds and interactive web visuals.** Load a photo or video, or start from a generator, stack GPU effects, animate any setting, make it react to the cursor or scroll, and export it as an image, a video, a vector file or a live embed for any website.

It is one self-contained HTML file (about 1.4 MB) that runs entirely in the browser on the GPU (WebGL2). There is no install, no account and no server, and nothing is uploaded.

Designed and built by Stefan Tilke, with Claude Code as the engineering partner.

---

## What it's for

- **Designers and art directors** who want dithered, halftoned, glitched, glowing or retro treatments without a plugin pipeline.
- **Web designers** who want the kind of interactive hero backgrounds, glass effects, ribbons and cursor-reactive visuals found on high-end product sites, exported as a lightweight embed they can drop into Webflow, Framer, WordPress or plain HTML.
- **Anyone making social or portfolio content**, who can export seamless loops as GIF, MP4 or WebM.

## What it can do

**In numbers:**
- 78 GPU effects
- 32 generators
- 106 tuned templates
- 69 one-click looks

**Effects, in 12 families:**
- dither, halftone, glyph/ASCII, line, stylize, glitch, display (CRT, VHS, neon), distort, color, finish (bloom, grain, vignette), blend, and interactive
- Highlights:
  - Bayer and blue-noise dithering
  - four-ink halftone that exports as true vector SVG
  - ASCII and Braille
  - Pop Tiles
  - Fluted Glass and glowing blinds at any angle
  - Glass panels with frosted and zoom blur
  - Focus Blur (depth of field)
  - a real fluid simulation
  - Glass Smear and a blooming Watercolor Brush
  - Neon Outline
  - Tilt Card (3D, with glare)
  - Scroll Reveal
  - Sphere Wrap

**Generators** (no image needed):
- real 3D Ribbons (silk, glass, glow, threads)
- a volumetric Nebula
- Light Streaks seen through a wide lens
- Horizon Glow
- Mesh Gradient
- Glow Orb loaders
- ray-marched 3D objects and 3D type
- custom 3D model import (GLB/OBJ/STL)
- Glow Card with a border beam
- Converge
- Dot Grid
- Text Scramble
- starfields, plasma, topography and more

**Templates:**
- complete, tuned scenes grouped into Web & UI (54 pieces made for websites), Pixel & retro, Glitch & motion, Sci-fi & cyber, Print & poster, Dots & marks, and Animated backgrounds
- shown as live thumbnails, with a Popular highlights row and an honest Interactive or Animated badge on every card

**Interaction:**
- Any slider can react to the mouse position, hover, cursor speed, clicks or scroll.
- Effects can live inside "reveal windows" that follow the cursor, or inside a dragged-out rectangular area.
- Many pieces are cursor-aware on their own: ribbons reach toward you, light rises over the horizon, the dot grid swells, the card tilts.

**Animation:**
- Everything loops seamlessly.
- Any setting can be animated with a waveform.
- A timeline controls tempo and loop length.

**Export:**
- Still images: PNG, JPG, WebP.
- Vector SVG.
- Animated GIF and PNG sequences.
- MP4 and WebM video.
- ASCII as text or HTML.
- A project file (JSON).
- A **live web embed**: one small script that renders the scene at the element's real size and sits behind its content as a background, with a poster fallback, reduced-motion support, and pause when off-screen.

## Craft details worth calling out

- **No banding:** a high-precision render pipeline with a final dither that never disturbs exact palette colors, so pixel art stays pixel-perfect and glows stay smooth.
- **Pixel-exact antialiasing** on shapes and patterns, so nothing looks jagged.
- **True 3D where it matters:** ribbons are a real lit mesh, and the nebula and light rays are ray-marched volumes.
- **Every web effect is written from scratch.** Inspired by today's best interactive sites, but no copied code.
- **A designed interface:**
  - an 8-pt spacing system and a consistent shape language
  - Simple and Pro modes
  - banded template sections with sticky headers
  - guided recipes
  - right-click menus
  - undo/redo
  - autosave
  - a command palette (⌘K) that searches everything
- **Tested:** an automated suite renders every effect, generator, template and look; checks exports, palettes and embeds; and runs on every release.

## The build

- Plain JavaScript and GLSL in about 11,000 lines across modular source files.
- A small Python build step bundles everything into one HTML file.
- Every iteration is versioned on GitHub, with a release per round (v1.0 → v1.24).
- Two showreel cuts (16:9 and 4:5) are in `showreel/`.

## One-line versions

- *A browser studio for real-time image effects and interactive web visuals, in one HTML file.*
- *Dither, glitch, glass, glow and 3D ribbons: design it, animate it, make it react to the cursor, and drop it on any website.*
