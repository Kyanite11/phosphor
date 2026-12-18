# Phosphor FX Lab

A real-time WebGL2 visual effects studio that runs from a single HTML file. Stack dithering, halftone, ASCII, glitch, glass, fluid, volumetric light, and 3D effects in any order on photos, videos, 3D models, or generated scenes, wire any setting to animation or cursor input, and export as an image, video, vector, or live web embed.

**[Try it live at stefantilke.com/lab/phosphor](https://stefantilke.com/lab/phosphor/)**

![Phosphor FX Lab interface showing Bayer duotone dithering and the effect stack](docs/preview.jpg)

## Run locally

No install, no build server, and nothing gets uploaded.

- Open `index.html` directly in a modern browser (Chrome, Edge, Safari 17+, Firefox).
- Source files live in `src/` (`index.html` shell, `css/`, and numbered `js/` modules). Run `python3 build.py` after editing `src/` to rebuild `index.html` and the standalone share copy in `_SHARE — Phosphor FX Lab/`.

## What's inside

- **WebGL2 render engine:** source -> adjustments -> reorderable effect stack (opacity, per-layer brightness masks, 16 blend modes, lockable layers) -> output.
- **78 GPU effects** across Dither, Halftone, Glyph, Line, Stylize, Color, Glitch, Display, Distort, and Finish — including 13 error-diffusion kernels plus Riemersma, blue-noise/Bayer/pattern ordered dither, CMYK halftone, edge-aware ASCII, Braille, digital rain, pixel sort, 8x8 DCT JPEG crush, CRT, VHS, datamosh, reaction-diffusion, flow-line painting, Edge Marks, and animated Dot Fields.
- **31 generators** (3D ray-marched objects, liquid chrome, noise, plasma, cells, topography, type, shapes) so you don't need an input image to start.
- **54 web and UI templates (106 total):** Volumetric Nebula, First Light, Glow Card with border beam, Converge, Neon Type, cursor-reactive Dot Grid, 3D Ribbons (silk, glass, glow, threads), Light Streaks, Horizon Glow, Mesh Gradient, Glow Orb loaders, Neon Tunnel, Orbit Rings, Fluted Glass, Text Scramble, Tilt Card, Scroll Reveal, Focus Blur, frosted and zoom-blur Glass panels, Sphere Wrap, Text Ring, Cast Shadows, Glass Smear, and Watercolor Brush.
- **Interactive and animated:** animate any numeric setting with an LFO that loops seamlessly inside your loop length, or drive settings from cursor position, hover, velocity, clicks, or scroll. Includes GPU particles, water ripples, GPU fluid simulation, 3D model import (GLB/OBJ/STL), extruded 3D text, and draggable area bounds.
- **Inputs:** images, animated GIFs, video, webcam, clipboard paste, or built-in generators.
- **Exports:** PNG, JPEG, WebP, SVG (merged vector rects or live text for ASCII), GIF (custom encoder with exact palettes), MP4 (WebCodecs, frame-exact), WebM, PNG sequence zip, TXT/HTML for ASCII and Braille, project JSON, and **Web embed** (a lightweight `.js` or `.html` player that runs live on any website).
- **Studio UX:** Simple and Pro modes, 69 looks, ~60 palettes, randomize/mutate, undo/redo, autosave, share links, `Cmd/Ctrl+K` search, guided tour, and 10 UI themes.

## Docs

- [DESIGN.md](DESIGN.md) — design system and UI architecture
- [OVERVIEW.md](OVERVIEW.md) — full feature inventory
- [CHANGELOG.md](CHANGELOG.md) — version history
- [HANDOFF.md](HANDOFF.md) — current architecture and session notes

## License

MIT License. See [LICENSE](LICENSE).

Designed and directed by [Stefan Tilke](https://stefantilke.com), built with Claude Code.
