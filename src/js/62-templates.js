// ============================================================
// Starter templates: complete, tuned scenes (source + adjust +
// effects + canvas + loop). The friendly front door of the app.
//   src: 'image' → use the user's image (fallback generator shown
//        until they add one), or a generator { gen, p, seed }.
// ============================================================

const G = (gen, p = {}, seed = 0) => ({ gen, p, seed });
const TEMPLATES = [
  // ---------- the classics people reach for first ----------
  { n: 'Bayer Duotone', g: 'Pixel & retro', d: 'The classic ordered-dither look everyone loves: two colors, a crisp Bayer pattern.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.3, gamma: 1.05 }, layers: [L('ordered', { matrix: 'bayer4', pixel: 2, pal: ['#0d1a8c', '#f2efe6'] })] },
  { n: 'Classic ASCII', g: 'Sci-fi & cyber', d: 'Your image typed out in characters, in its own colors.', src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { contrast: 0.25, gamma: 1.25 }, layers: [L('ascii', { charset: 'standard', cell: 8, color: 'source', boost: 1.35 })] },
  { n: 'Ghost Ship 1-bit', g: 'Pixel & retro', d: 'Moody two-tone blue-noise dither, like a 1-bit adventure game.', src: 'image', fallback: G('orb', { shape: 'knot' }),
    adjust: { contrast: 0.35 }, layers: [L('ordered', { matrix: 'blue', pixel: 1, pal: ['#1a1b16', '#e3e6d2'] }), L('grain', { amount: 0.08, animate: false })] },
  // ---------- Print & poster (work-friendly) ----------
  { n: 'Newspaper Halftone', g: 'Print & poster', d: 'Classic black-ink dots on newsprint. Great for editorial and posters.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.25, gamma: 1.1 }, layers: [L('halftone', { cell: 7, angle: 45, ink: '#141414', paper: '#efe9dc' }), L('grain', { amount: 0.12, animate: false })] },
  { n: 'Pop-Art Dots', g: 'Print & poster', d: 'Bold comic-book color dots on warm paper.', src: 'image', fallback: G('shape', { shape: 'heart', size: 0.5, fg: '#ff2a6d', bg: '#ffd23f' }),
    adjust: { contrast: 0.2, saturation: 0.35 }, layers: [L('posterize', { levels: 5 }), L('halftone', { mode: 'color', cell: 12, paper: '#fff4e0', gain: 1.1 })] },
  { n: 'CMYK Print', g: 'Print & poster', d: 'True four-color rosettes with a touch of misregistration.', src: 'image', fallback: G('liquid', { pal: ['#1b2a6b', '#e2325e', '#ffd23f', '#f3ead8'] }),
    adjust: { contrast: 0.15 }, layers: [L('halftone', { mode: 'cmyk', cell: 8, misreg: 1.2 })] },
  { n: 'Risograph Duotone', g: 'Print & poster', d: 'Two-ink riso look: blue and fluoro pink with grain.', src: 'image', fallback: G('noise', { type: 'warp', scale: 2 }),
    adjust: { contrast: 0.2 }, layers: [L('ordered', { matrix: 'blue', pixel: 2, mode: 'nearest', pal: P('Riso Blue/Pink') }), L('grain', { amount: 0.2, animate: false })] },
  { n: 'Engraved Portrait', g: 'Print & poster', d: 'Banknote-style line engraving that swells in the shadows.', src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { contrast: 0.3 }, layers: [L('engrave', { spacing: 5, wave: 2.5, warp: 10, ink: '#1d2430', paper: '#efe9dc' })] },
  { n: 'Ink Illustration', g: 'Print & poster', d: 'Graphic-novel inks with flat tone shading.', src: 'image', fallback: G('orb', { shape: 'knot' }),
    layers: [L('ink', { sigma: 1.3, shade: 0.4 }), L('grain', { amount: 0.08, animate: false })] },
  { n: 'Stipple Drawing', g: 'Print & poster', d: 'Pen-and-ink stippling, dense in the shadows.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.25 }, layers: [L('stipple', { cell: 5, size: 1 })] },
  { n: 'Blueprint', g: 'Print & poster', d: 'White linework on blueprint blue with a technical grid.', src: 'image', fallback: G('orb', { shape: 'cube' }),
    layers: [L('ink', { ink: '#e8f1ff', paper: '#0b3a73', shade: 0.15 }), L('hud', { color: '#9cc3ff', opacity: 0.35, brackets: false, cross: false, ticks: true, grid: 0.35, sweep: 0 })] },

  // ---------- Dots & marks ----------
  { n: 'Edge Crosses', g: 'Dots & marks', d: 'Fine crosses trace the outlines of your photo inside soft reveal windows. Hover and click the canvas to add more.', src: 'image', fallback: G('orb', { shape: 'knot' }),
    layers: [L('marks', { mode: 'edges', mark: 'plus', spacing: 9, gain: 2.6, contrast: 1.3, color: '#f3feab', keep: 1 }, { spots: { on: true, list: [{ x: 0.5, y: 0.42, r: 0.2 }, { x: 0.74, y: 0.62, r: 0.13 }], radius: 0.16, feather: 0.35, follow: true, invert: false } })] },
  { n: 'Dot Ripple', g: 'Dots & marks', d: 'Your image as rings of dots with a ripple rolling through.', anim: true, src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.2 }, layers: [L('dotfield', { layout: 'radial', drive: 'size', motion: 'ripple', spacing: 10, color: 'source', bg: '#05070b' })] },
  { n: 'Spiral Bloom', g: 'Dots & marks', d: 'A sunflower spiral of dots pulsing outward in rings.', anim: true, src: G('solid', { color: '#ffffff' }),
    layers: [L('dotfield', { layout: 'spiral', drive: 'none', motion: 'pulse', spacing: 11, size: 0.55, vignette: 0.7 })] },
  { n: 'Radar Sweep', g: 'Dots & marks', d: 'A radar beam sweeps a field of dots, with a few warm sparks.', anim: true, src: G('solid', { color: '#ffffff' }),
    layers: [L('dotfield', { layout: 'radial', drive: 'none', motion: 'sweep', color: 'spark', spacing: 12, vignette: 0.6 })] },
  { n: 'Dot Type', g: 'Dots & marks', d: 'Your words built from dots, revealed by a wipe.', anim: true, src: G('text', { text: 'DOTS', size: 0.5 }),
    layers: [L('dotfield', { layout: 'hex', drive: 'mask', motion: 'wipe', spacing: 9, size: 0.8, color: 'palette', vignette: 0, pal: ['#1b2333', '#d38f1d', '#ffcf6b', '#ffffff'], bg: '#05070b' })] },
  { n: 'Iris Reveal', g: 'Dots & marks', d: 'A halftone portrait opening like a camera iris.', anim: true, src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { contrast: 0.25 }, layers: [L('dotfield', { layout: 'grid', drive: 'size', motion: 'iris', spacing: 9, color: 'mono', fg: '#f2ede1', bg: '#0d0d0f', glow: 0.2 })] },
  { n: 'Cross Clouds', g: 'Dots & marks', d: 'Drifting clouds rendered as a field of tiny crosses.', anim: true, src: G('noise', { type: 'fbm', scale: 1.4, speed: 0.6, contrast: 1.5 }),
    layers: [L('marks', { mode: 'scatter', mark: 'plus', spacing: 9, size: 0.7, keep: 0, color: '#e9ecef', bg: '#08090a', gain: 1.6, twinkle: 0 })] },

  // ---------- Pixel & retro ----------
  { n: '1-bit Macintosh', g: 'Pixel & retro', d: 'Pure black and white Atkinson dithering, like 1984.', src: 'image', fallback: G('orb', { shape: 'sphere', ambient: 0.15 }),
    adjust: { contrast: 0.25 }, layers: [L('diffusion', { kernel: 'atkinson', pixel: 2, pal: P('Mac 1-bit') })] },
  { n: 'Game Boy Camera', g: 'Pixel & retro', d: 'Four shades of green on a visible LCD grid.', src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { contrast: 0.35 }, canvas: 'auto', layers: [L('ordered', { matrix: 'bayer4', pixel: 4, pal: P('Game Boy DMG') }), L('lcd', { size: 4, gap: 0.12, sub: 0, ghost: 0.02, bg: '#0f380f' })] },
  { n: 'PICO-8 Pixel Art', g: 'Pixel & retro', d: 'Chunky pixels in the PICO-8 fantasy console palette.', src: 'image', fallback: G('blocks', {}),
    adjust: { saturation: 0.25 }, layers: [L('diffusion', { kernel: 'floyd-steinberg', pixel: 5, mode: 'nearest', pal: P('PICO-8') })] },
  { n: 'Arcade CRT', g: 'Pixel & retro', d: 'CGA colors on a curved, glowing arcade monitor.', src: 'image', fallback: G('tunnel', { speed: 2 }),
    layers: [L('ordered', { matrix: 'bayer4', pixel: 3, mode: 'nearest', pal: P('CGA Mode 4 (1)') }), L('crt', { curve: 0.1, lines: 3, mask: 'aperture', maskAmt: 0.3 })] },
  { n: 'Amber Terminal', g: 'Pixel & retro', d: 'Glowing amber characters on an old CRT terminal.', src: 'image', fallback: G('orb', { shape: 'gyroid' }),
    adjust: { contrast: 0.2 }, layers: [L('ascii', { cell: 9, color: 'matrix', fg: '#ffb000', bg: '#0a0600' }), L('crt', { curve: 0.1, mask: 'none', glow: 0.6, scan: 0.45 }), L('bloom', { threshold: 0.35, intensity: 0.7, tint: '#ffb000' })] },

  // ---------- Animated backgrounds ----------
  { n: 'Halftone Waves', g: 'Animated backgrounds', d: 'Rolling noise rendered as a breathing halftone dot field.', anim: true, src: G('noise', { type: 'fbm', scale: 1.6, speed: 0.8, contrast: 1.6 }),
    layers: [L('halftone', { cell: 14, angle: 45, ink: '#f2b33d', paper: '#05070b', invert: true })] },
  { n: 'Dot Field Pulse', g: 'Animated backgrounds', d: 'A grid of dots pulsing outward in rings.', anim: true, src: G('rings', { count: 6, width: 0.6, soft: 0.6, speed: 1 }),
    layers: [L('dots', { cell: 16, color: 'palette', pal: P('Deep Signal'), bg: '#020611', off: 0.08, glow: 0.4 })] },
  { n: 'Dithered Gradient', g: 'Animated backgrounds', d: 'A slowly turning gradient, ordered-dithered in brand-friendly tones.', anim: true, src: G('gradient', { type: 'conic', spin: 1, pal: ['#000000', '#ffffff'] }),
    layers: [L('ordered', { matrix: 'bayer8', pixel: 4, pal: P('Night City') })] },
  { n: 'Liquid Gold', g: 'Animated backgrounds', d: 'Flowing molten chrome with a warm glow.', anim: true, src: G('liquid', { speed: 0.6 }),
    layers: [L('bloom', { threshold: 0.55, intensity: 0.8, tint: '#ffcf6b' }), L('grain', { amount: 0.08 })] },
  { n: 'Topographic Drift', g: 'Animated backgrounds', d: 'Contour lines of an ever-shifting terrain.', anim: true, src: G('topo', { speed: 0.4, levels: 26, pal: ['#05070b', '#e39b2d'] }), layers: [] },
  { n: 'Truchet Lines', g: 'Animated backgrounds', d: 'Flipping quarter-circle tiles in a quiet loop.', anim: true, src: G('pattern', { kind: 'maze', size: 40, width: 0.18, speed: 2, pal: ['#0d1422', '#5aa9ff'] }), layers: [L('bloom', { threshold: 0.4, intensity: 0.6 })] },
  { n: 'Bauhaus Blocks', g: 'Animated backgrounds', d: 'Mondrian blocks, printed in halftone.', src: G('blocks', { depth: 6 }, 7),
    layers: [L('halftone', { mode: 'color', cell: 6, paper: '#efe9dc', gain: 1.05 }), L('grain', { amount: 0.1, animate: false })] },

  // ---------- Sci-fi & cyber ----------
  { n: 'Augmented Gold', g: 'Sci-fi & cyber', d: 'A rotating artifact in amber dither, framed by a HUD.', anim: true, src: G('orb', { shape: 'knot', spinY: 1 }),
    layers: [L('ordered', { matrix: 'bayer8', pixel: 3, pal: P('Augment') }), L('bloom', { threshold: 0.45, radius: 22, intensity: 0.9, tint: '#ffcf6b' }), L('hud', { color: '#f0b03f', opacity: 0.6 }), L('caption', { text: 'SARIF INDUSTRIES // PROTOTYPE', size: 0.035, type: true })] },
  { n: 'Matrix Code', g: 'Sci-fi & cyber', d: 'Falling green glyphs revealing your image.', anim: true, src: 'image', fallback: G('orb', { shape: 'sphere', obj: '#9cffb0' }),
    adjust: { contrast: 0.3 }, layers: [L('matrix', { image: 0.85, under: 0.06 }), L('bloom', { threshold: 0.3, intensity: 1, tint: '#7dff9a', radius: 16 })] },
  { n: 'Neon Outline', g: 'Sci-fi & cyber', d: 'Rainbow neon edges glowing on black.', src: 'image', fallback: G('orb', { shape: 'twisted', spinY: 1 }), anim: true,
    layers: [L('edges', { algo: 'neon', strength: 3, threshold: 0.1 }), L('bloom', { threshold: 0.2, intensity: 1.3 })] },
  { n: 'Hologram', g: 'Sci-fi & cyber', d: 'A flickering projected bust of light.', anim: true, src: 'image', fallback: G('orb', { shape: 'gyroid', spinY: 1 }),
    layers: [L('hologram', {}), L('bloom', { threshold: 0.25, intensity: 1.2, tint: '#8ef3ff' })] },
  { n: 'Hyperspace', g: 'Sci-fi & cyber', d: 'Stars streaking past at light speed.', anim: true, src: G('stars', { density: 8, speed: 2, streak: 0.7 }),
    layers: [L('rgbsplit', { amount: 4 }), L('bloom', { threshold: 0.3, intensity: 1.1, tint: '#9adcff' })] },
  { n: 'Oscilloscope', g: 'Sci-fi & cyber', d: 'Lissajous curves tracing on a green phosphor screen.', anim: true, src: G('lissajous', {}),
    layers: [L('crt', { curve: 0.14, mask: 'none', glow: 0.6, scan: 0.4 }), L('bloom', { threshold: 0.3, intensity: 1, tint: '#33ff66' })] },
  { n: 'Boot Sequence', g: 'Sci-fi & cyber', d: 'A terminal title that types itself out.', anim: true, src: G('text', { text: 'SYSTEM\nONLINE', size: 0.3 }),
    layers: [L('ascii', { cell: 8, color: 'matrix', fg: '#3dff7a', bg: '#000a00', scramble: 0.15 }), L('crt', { curve: 0.12, mask: 'none', glow: 0.6 }), L('caption', { text: '> boot --phosphor', font: 'JetBrains Mono', size: 0.03, color: '#3dff7a', type: true, cursor: true, track: 0.05 })] },

  // ---------- Glitch & motion ----------
  { n: 'Gentle Rain', g: 'Glitch & motion', d: 'Soft rain falling over your image, like a lo-fi stream.', anim: true, src: 'image', fallback: G('liquid', {}), loop: 6,
    layers: [L('grade', { shadows: '#0b1a2e', mids: '#7f8a99', highs: '#d9e6f5', amount: 0.25 }), L('rain', {}), L('vignette', { amount: 0.4 })] },
  { n: 'Rainy Window', g: 'Glitch & motion', d: 'Looking out through wet, fogged glass. Drops slide and refract the scene.', anim: true, src: 'image', fallback: G('orb', { shape: 'sphere' }), loop: 8,
    layers: [L('glassrain', {}), L('rain', { amount: 0.25, bright: 0.3, layers: 2, mist: 0 }), L('grain', { amount: 0.08 })] },
  { n: 'VHS Memory', g: 'Glitch & motion', d: 'A warm, worn home-video tape.', anim: true, src: 'image', fallback: G('plasma', {}),
    layers: [L('grade', { shadows: '#1b0f2a', highs: '#ffd9a0', amount: 0.4 }), L('vhs', {}), L('grain', { amount: 0.15 })] },
  { n: 'Glitch Title', g: 'Glitch & motion', d: 'Your words, torn up by a broken signal.', anim: true, src: G('text', { text: 'GLITCH', size: 0.42, fg: '#ffffff', bg: '#05070b' }),
    layers: [L('glitch', { amount: 0.55 }), L('rgbsplit', { mode: 'wobble', amount: 6 }), L('scanlines', { pitch: 3, amount: 0.3 })] },
  { n: 'Pixel Waterfall', g: 'Glitch & motion', d: 'Brightness-sorted streaks that melt and breathe.', anim: true, src: 'image', fallback: G('liquid', {}),
    layers: [L('pixelsort', { dir: 'down', lo: 0.3, hi: 0.9 }, { mods: { hi: { on: true, wave: 'sine', rate: 1, depth: 0.25, offset: 0 } } })] },
  { n: 'Painted Flow', g: 'Glitch & motion', d: 'Brush strokes that flow along the image, Van Gogh style.', anim: true, src: 'image', fallback: G('orb', { shape: 'torus', spinY: 0 }),
    layers: [L('flow', { length: 26, contrast: 1.5, speed: 1 }), L('grade', { shadows: '#0b1d3a', highs: '#ffe08a', amount: 0.3 })] },
  { n: 'Coral Growth', g: 'Glitch & motion', d: 'Living Turing patterns grow out of the picture.', anim: true, src: 'image', fallback: G('noise', { scale: 1.5 }),
    layers: [L('reaction', { preset: 'coral', preset2: 'mitosis', pal: P('Deep Ocean') })] },
  { n: 'Kaleido Trip', g: 'Glitch & motion', d: 'A spinning eight-way mirror of color.', anim: true, src: 'image', fallback: G('plasma', {}),
    layers: [L('kaleido', { segments: 8, spin: 1 }), L('grade', { hue: 1, amount: 0.2 }), L('bloom', { intensity: 0.7 })] },
  // ---------- Interactive: made for the web embed (they react to the cursor, clicks and scroll) ----------
  { n: 'Heat Vision', g: 'Interactive', d: 'A neon heat-map portrait. Drag the cursor through it and the fluid trail glows hot.', anim: true, src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.25 }, layers: [L('gradientmap', { pal: ['#c48a9a', '#c9a0a8', '#9be04a', '#7dff3a'], contrast: 1.2 }), L('fluid', { mode: 'thermal', pal: ['#2a0b3d', '#ff2a6d', '#ffb000', '#f7ff9a'], radius: 0.05, swirl: 0.55, auto: 0.15 })] },
  { n: 'Liquid Glass', g: 'Interactive', d: 'The photo turns to liquid under the cursor: drag to swirl it, click for a splash.', anim: true, src: 'image', fallback: G('liquid', {}),
    layers: [L('fluid', { mode: 'liquid', distort: 0.7, swirl: 0.6, fade: 0.25, auto: 0.2, shine: 0.4 })] },
  { n: 'Neon Ink', g: 'Interactive', d: 'Paint glowing ink into the night with the cursor. It swirls and fades on its own.', anim: true, src: 'image', fallback: G('clouds', {}),
    adjust: { exposure: -0.35, saturation: -0.3 }, layers: [L('fluid', { mode: 'ink', glow: 1, swirl: 0.6, auto: 0.3, pal: ['#ff2a6d', '#7b2cff', '#2ec5ff', '#3dff7a'] }), L('bloom', { threshold: 0.5, radius: 30, intensity: 0.8 })] },
  { n: '3D Title', g: 'Interactive', d: 'Your words as a gold 3D object that turns to follow the cursor, with a dithered glow.', src: G('orb', { shape: 'text', text: 'PHOSPHOR', font: 'Unbounded', spinY: 0, tilt: 8, follow: 0.85, depth: 0.4, size: 1.05, obj: '#f0b03f', gloss: 0.7, rim: 0.5, bg: '#05070b', bg2: '#1b2333' }),
    layers: [L('ordered', { matrix: 'bayer8', pixel: 2, pal: P('Hengsha Gold') }, { opacity: 0.45, blend: 'overlay' }), L('bloom', { threshold: 0.55, radius: 28, intensity: 0.9, tint: '#ffcf6b' })] },
  { n: 'Watching Torus', g: 'Interactive', d: 'A 1-bit dithered torus that keeps its eye on the cursor.', src: G('orb', { shape: 'torus', spinY: 0, tilt: 20, follow: 1, obj: '#ffffff', gloss: 0.8 }),
    layers: [L('ordered', { matrix: 'bayer4', pixel: 3, pal: ['#0b0d12', '#e9e3d0'] })] },
  { n: 'Nebula Lamp', g: 'Interactive', d: 'Glowing clouds of light drift by; the cursor carries a lamp through them.', anim: true, src: G('clouds', {}),
    layers: [L('bloom', { threshold: 0.6, radius: 40, intensity: 0.7 }), L('grain', { amount: 0.06, animate: true })] },
  { n: 'Hover Reveal', g: 'Interactive', d: 'A two-tone dither with a soft lens that reveals the real photo under the cursor.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    adjust: { contrast: 0.3 }, layers: [L('ordered', { matrix: 'bayer4', pixel: 2, pal: ['#0d1a8c', '#f2efe6'] }, { spots: { on: true, list: [], radius: 0.2, feather: 0.45, follow: true, invert: true } })] },
  { n: 'X-Ray ASCII', g: 'Interactive', d: 'The photo stays clean until the cursor passes over it, then turns to glowing type.', src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { gamma: 1.2 }, layers: [L('ascii', { cell: 8, color: 'matrix', boost: 1.5 }, { spots: { on: true, list: [], radius: 0.2, feather: 0.4, follow: true, invert: false } })] },
  { n: 'Ripple Touch', g: 'Interactive', d: 'Water rings that follow the cursor and swell when it settles over the image.', anim: true, src: 'image', fallback: G('liquid', {}),
    layers: [L('ripple', { amp: 3, wl: 90, decay: 0.5, speed: 2 }, { ix: { cx: { on: true, src: 'mouseX', amount: 1, smooth: 0.7 }, cy: { on: true, src: 'mouseY', amount: 1, smooth: 0.7 }, amp: { on: true, src: 'hover', amount: 0.1, smooth: 0.6 } } })] },
  { n: 'Living Halftone', g: 'Interactive', d: 'Print dots that rotate with the cursor and grow as it nears the center.', src: 'image', fallback: G('orb', { shape: 'knot' }),
    adjust: { contrast: 0.2 }, layers: [L('halftone', { cell: 9, ink: '#141414', paper: '#efe9dc' }, { ix: { angle: { on: true, src: 'mouseX', amount: 0.6, smooth: 0.75 }, cell: { on: true, src: 'proximity', amount: 0.14, smooth: 0.8 } } })] },
  { n: 'Glitch on Move', g: 'Interactive', d: 'Calm until the cursor moves fast, then the signal tears apart and settles again.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    layers: [L('glitch', { amount: 0.02, rate: 18 }, { ix: { amount: { on: true, src: 'speed', amount: 0.85, smooth: 0.3 } } }), L('rgbsplit', { amount: 1 }, { ix: { amount: { on: true, src: 'speed', amount: 0.4, smooth: 0.4 } } })] },
  { n: 'Twirl Touch', g: 'Interactive', d: 'The image twists around the cursor while it hovers, and unwinds when it leaves.', src: 'image', fallback: G('plasma', {}),
    layers: [L('twirl', { angle: 0, radius: 0.35 }, { ix: { angle: { on: true, src: 'hover', amount: 0.2, smooth: 0.85 }, cx: { on: true, src: 'mouseX', amount: 1, smooth: 0.6 }, cy: { on: true, src: 'mouseY', amount: 1, smooth: 0.6 } } })] },
  { n: 'Scroll Resolve', g: 'Interactive', d: 'Big pixels that sharpen into the photo as visitors scroll your page. Drag the SCROLL slider on the canvas to preview it.', src: 'image', fallback: G('orb', { shape: 'sphere' }),
    layers: [L('pixelate', { size: 64 }, { ix: { size: { on: true, src: 'scroll', amount: -0.8, smooth: 0.5 } } })] },
  { n: 'Click Pulse', g: 'Interactive', d: 'Bloom and chromatic shock on every click or tap.', src: 'image', fallback: G('orb', { shape: 'torus' }),
    adjust: { contrast: 0.15 }, layers: [L('bloom', { threshold: 0.6, intensity: 0.6 }, { ix: { intensity: { on: true, src: 'click', amount: 0.6, smooth: 0.2 } } }), L('rgbsplit', { amount: 0 }, { ix: { amount: { on: true, src: 'click', amount: 0.5, smooth: 0.2 } } })] },
];
TEMPLATES.forEach((t, i) => (t.id = 'tpl' + i));
// The most loved recipes, shown first (rough order of popularity in today's dither tools + house favorites)
const POPULAR = ['Bayer Duotone', 'Classic ASCII', 'Edge Crosses', 'Matrix Code', 'VHS Memory', 'Pixel Waterfall', 'Amber Terminal', 'CMYK Print', '1-bit Macintosh', 'Newspaper Halftone', 'Game Boy Camera', 'Halftone Waves'];
POPULAR.forEach((n, i) => { const t = TEMPLATES.find((x) => x.n === n); if (t) t.pop = i + 1; });
// display order: the live, moving work first (Stefan's pick), quieter print/dot looks after
const TEMPLATE_GROUPS = ['Interactive', 'Pixel & retro', 'Glitch & motion', 'Sci-fi & cyber', 'Print & poster', 'Dots & marks', 'Animated backgrounds'];
for (const g of new Set(TEMPLATES.map((t) => t.g))) if (!TEMPLATE_GROUPS.includes(g)) TEMPLATE_GROUPS.push(g);
