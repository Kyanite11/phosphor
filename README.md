# Phosphor — Image FX Lab

A real-time dithering, halftone, ASCII, glitch and generative image-effects studio that runs from a single HTML file.

- Open `index.html` in a modern browser (Chrome, Edge, Safari 17+, Firefox). No install, no server, nothing uploaded.
- Source lives in `src/` (`index.html` shell, `css/`, numbered `js/` parts). Run `python3 build.py` to bundle into `index.html`.

## What's inside
- **WebGL2 render engine**: source → adjustments → reorderable effect stack (opacity + 16 blend modes) → output.
- **52 effects** across Dither, Halftone, Glyph, Line, Stylize, Color, Glitch, Display, Distort, Finish.
- **17 generators** (3D ray-marched objects, liquid chrome, noise, plasma, cells, topography, type, shapes…). No image needed.
- **Any numeric setting can be animated** with an LFO. Every animation loops seamlessly inside the loop length.
- **Exports**: PNG, JPEG, WebP, SVG (merged vector rects, or real text for ASCII), GIF (own encoder, exact palettes), MP4 (WebCodecs, frame-exact), WebM, PNG sequence (zip), TXT/HTML for ASCII and Braille, project JSON.
- Looks library, palette library (incl. the Ditherizer v2 presets), randomize/mutate, undo/redo, share links, ⌘K command palette, 5 UI themes.

## Credits
Personal lab project by Stefan Tilke, built with Claude. Inspired by [Grainrad](https://grainrad.com) and Josh Pigford's open-source [Studio](https://studio.neato.fun) / Dither tools. No code from those projects is used.
