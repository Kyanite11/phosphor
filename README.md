# Phosphor — Image FX Lab

A real-time dithering, halftone, ASCII, glitch and generative image-effects studio that runs from a single HTML file.

- Open `index.html` in a modern browser (Chrome, Edge, Safari 17+, Firefox). No install, no server, nothing uploaded.
- Source lives in `src/` (`index.html` shell, `css/`, numbered `js/` parts). Run `python3 build.py` to bundle into `index.html`.

**To use or share Phosphor:** open `_SHARE — Phosphor FX Lab/Phosphor FX Lab v<version>.html`. That single file is the whole app (no install, works offline except for some web fonts). `python3 build.py` refreshes it; the version number comes from the `VERSION` file.

## What's inside
- **WebGL2 render engine**: source → adjustments → reorderable effect stack (opacity + 16 blend modes) → output.
- **78 effects** across Dither, Halftone, Glyph, Line, Stylize, Color, Glitch, Display, Distort, Finish — including 13 error-diffusion kernels + Riemersma, blue-noise/Bayer/pattern ordered dither, CMYK halftone, edge-aware ASCII, Braille, digital rain, pixel sort, real 8×8 DCT JPEG crush, CRT, VHS, datamosh, reaction-diffusion, flow-line painting, Edge Marks and animated Dot Fields.
- **31 generators** (3D ray-marched objects, liquid chrome, noise, plasma, cells, topography, type, shapes…). No image needed.
- **Any numeric setting can be animated** with an LFO. Every animation loops seamlessly inside the loop length.
- **Per-layer brightness masks**, 16 blend modes, rename and lock layers, *More settings* progressive disclosure.
- **106 templates**, Simple/Pro modes, a welcome screen, a help center and a guided tour, reveal windows (click the canvas to place them), right-click canvas menu, draggable center handles.
- Input: images, animated GIFs, video, webcam, paste. Your last image is restored on reload.
- **Exports**: PNG, JPEG, WebP, SVG (merged vector rects, or real text for ASCII), GIF (own encoder, exact palettes), MP4 (WebCodecs, frame-exact), WebM, PNG sequence (zip), TXT/HTML for ASCII and Braille, project JSON, and **Web embed** (a live, interactive `.js` or `.html` player that reacts to cursor, clicks and scroll).
- **Web & UI**: 33 ready-made website pieces. Volumetric Nebula and First Light, Glow Card with border beam, Converge, Neon Type, a cursor-reactive Dot Grid, Real 3D Ribbons (glossy silk, see-through glass, soft glow or fine threads), Light Streaks seen through a wide lens, Horizon Glow, Mesh Gradient, Glow Orb loaders, Neon Tunnel, Orbit Rings, Fluted Glass and glowing blinds at any angle, Text Scramble, Tilt Card, Scroll Reveal, Focus Blur (depth of field), frosted and zoom-blur Glass panels, Sphere Wrap (wrap any picture around the inside of a sphere), a turning Text Ring badge, Cast Shadows, and two cursor brushes: Glass Smear and a blooming Watercolor Brush. Most react to the cursor and export as live web embeds. Any layer can also be limited to a rectangle with **Area** (drag it on the canvas).
- **Interactive**: GPU particles, water ripples, pinch/bulge lens, Blob Track overlays, 3D model import (GLB/OBJ/STL) with studio materials, a GPU fluid simulation (liquid, ink, thermal), extruded 3D text, cursor-following 3D objects, Glow Clouds, follow-cursor reveal lenses, and any setting can react to mouse, hover, speed, clicks or scroll.
- 69 looks, ~60 palettes (incl. the Ditherizer v2 presets), randomize/mutate, undo/redo, autosave, share links, ⌘K search, 10 UI themes (two light).

See [HANDOFF.md](HANDOFF.md) for where things stand, [CHANGELOG.md](CHANGELOG.md) for the history and [DESIGN.md](DESIGN.md) for the design system.

## Made by
Stefan Tilke, built with Claude Code.
