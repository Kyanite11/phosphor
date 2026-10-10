// ============================================================
// Looks: curated effect stacks. Applying one replaces the stack,
// never the source.
// ============================================================

const P = (n) => (paletteByName(n) || PALETTES[0]).c.slice();
const L = (type, p = {}, extra = {}) => ({ type, p, ...extra });

const LOOKS = [
  // ---------- Signature ----------
  { n: 'Gold Circuit', g: 'Signature', layers: [L('ordered', { matrix: 'bayer8', pixel: 2, pal: P('Gold Circuit') }), L('bloom', { threshold: 0.5, radius: 18, intensity: 0.8, tint: '#ffcf6b' }), L('hud', { color: '#f0b03f', opacity: 0.7, grid: 0.04 })] },
  { n: 'Neon District', g: 'Signature', layers: [L('ordered', { matrix: 'blue', pixel: 2, mode: 'nearest', pal: P('Neon District') }), L('rgbsplit', { amount: 3 }), L('bloom', { threshold: 0.6, intensity: 0.7 }), L('grain', { amount: 0.18 })] },
  { n: 'Skyline Gold', g: 'Signature', layers: [L('gradientmap', { pal: P('Skyline Gold') }), L('halftone', { mode: 'color', cell: 7, paper: '#0a0703', shape: 'round' }), L('bloom', { threshold: 0.45, intensity: 0.9, tint: '#ffcf6b' }), L('vignette', { amount: 0.6 })] },
  { n: 'Deep Signal', g: 'Signature', layers: [L('ascii', { charset: 'detailed', cell: 8, color: 'palette', pal: P('Deep Signal'), bg: '#020611' }), L('crt', { curve: 0.06, scan: 0.35, mask: 'none', glow: 0.5 })] },
  { n: 'Sodium Rain', g: 'Signature', layers: [L('matrix', { fg: '#ff9f43', head: '#fff1d6', image: 0.85, under: 0.12, cell: 14 }), L('bloom', { threshold: 0.4, intensity: 1.1, tint: '#ffb35c' })] },

  // ---------- Retro hardware ----------
  { n: 'Handheld', g: 'Retro', layers: [L('ordered', { matrix: 'bayer4', pixel: 3, pal: P('Handheld Green') }), L('lcd', { size: 3, gap: 0.12, sub: 0, ghost: 0.02, bg: '#0f380f' })] },
  { n: 'Classic 1-bit', g: 'Retro', layers: [L('diffusion', { kernel: 'atkinson', pixel: 2, pal: P('Classic 1-bit') })] },
  { n: 'CGA Arcade', g: 'Retro', layers: [L('ordered', { matrix: 'bayer4', pixel: 3, mode: 'nearest', pal: P('CGA Mode 4 (1)') }), L('crt', { curve: 0.1, lines: 3, mask: 'aperture', maskAmt: 0.3 })] },
  { n: 'Fantasy Console 16', g: 'Retro', layers: [L('diffusion', { kernel: 'floyd-steinberg', pixel: 4, mode: 'nearest', pal: P('Fantasy Console 16') })] },
  { n: '8-bit Home Computer', g: 'Retro', layers: [L('ordered', { matrix: 'bayer8', pixel: 4, mode: 'nearest', pal: P('8-bit Home Computer') }), L('crt', { curve: 0.08, scan: 0.4, lines: 4, mask: 'shadow', maskAmt: 0.25, glow: 0.3 })] },
  { n: 'British Micro', g: 'Retro', layers: [L('ordered', { matrix: 'bayer2', pixel: 3, mode: 'nearest', pal: P('British Micro') })] },
  { n: 'Red Visor', g: 'Retro', layers: [L('ordered', { matrix: 'bayer4', pixel: 2, pal: P('Red Visor') }), L('scanlines', { pitch: 2, amount: 0.35 }), L('bloom', { threshold: 0.3, intensity: 0.6, tint: '#ff2020' })] },
  { n: 'Teletext', g: 'Retro', layers: [L('pixelate', { size: 14 }), L('palettemap', { pal: P('Teletext') }), L('scanlines', { pitch: 3, amount: 0.25 })] },
  { n: 'Amber Terminal', g: 'Retro', layers: [L('ascii', { cell: 9, color: 'matrix', fg: '#ffb000', bg: '#0a0600' }), L('crt', { curve: 0.1, mask: 'none', glow: 0.6, scan: 0.45 }), L('bloom', { threshold: 0.35, intensity: 0.7, tint: '#ffb000' })] },
  { n: 'Green Screen', g: 'Retro', layers: [L('ascii', { charset: 'detailed', cell: 8, color: 'matrix', fg: '#33ff66', bg: '#000a00' }), L('crt', { curve: 0.12, mask: 'none', glow: 0.55, scan: 0.5 })] },

  // ---------- Sci-fi ----------
  { n: 'Digital Rain', g: 'Sci-fi', layers: [L('matrix', {}), L('bloom', { threshold: 0.3, intensity: 1, tint: '#7dff9a', radius: 16 })] },
  { n: 'Red-Eye HUD', g: 'Sci-fi', layers: [L('gradientmap', { pal: P('Red Eye'), contrast: 1.4 }), L('scanlines', { pitch: 3, amount: 0.3 }), L('hud', { color: '#ff3b30', opacity: 0.85, grid: 0.05 }), L('grain', { amount: 0.2 })] },
  { n: 'Hologram', g: 'Sci-fi', layers: [L('hologram', {}), L('bloom', { threshold: 0.25, intensity: 1.2, tint: '#8ef3ff' })] },
  { n: 'Light Grid Lines', g: 'Sci-fi', layers: [L('edges', { line: '#6ff3ff', bg: '#00060a', mix: 0.12, strength: 3 }), L('bloom', { threshold: 0.3, intensity: 1.4, tint: '#6ff3ff' })] },
  { n: 'Neon Edges', g: 'Sci-fi', layers: [L('edges', { algo: 'neon', strength: 3, threshold: 0.1 }), L('bloom', { threshold: 0.2, intensity: 1.3 })] },
  { n: 'Thermal Scope', g: 'Sci-fi', layers: [L('blur', { amount: 3 }), L('gradientmap', { pal: P('Thermal') }), L('hud', { color: '#ffffff', opacity: 0.6, grid: 0 }), L('grain', { amount: 0.12 })] },
  { n: 'Night Vision', g: 'Sci-fi', layers: [L('gradientmap', { pal: P('Night Vision'), contrast: 1.3 }), L('grain', { amount: 0.6, size: 1.2, color: 0 }), L('scanlines', { pitch: 3, amount: 0.25 }), L('vignette', { amount: 0.85, size: 0.4, round: 1 })] },
  { n: 'Smog Sunset Haze', g: 'Sci-fi', layers: [L('grade', { shadows: '#0b2a3d', mids: '#7a6a5a', highs: '#ffb35c', amount: 0.7, curve: 0.5 }), L('leak', { color1: '#ff9f43', color2: '#ff2a6d', amount: 0.45 }), L('grain', { amount: 0.22 }), L('letterbox', {})] },
  { n: 'Synthwave', g: 'Sci-fi', layers: [L('gradientmap', { pal: P('Synthwave') }), L('scanlines', { pitch: 4, amount: 0.3 }), L('rgbsplit', { amount: 4 }), L('bloom', { intensity: 0.9 })] },

  // ---------- Print ----------
  { n: 'Newsprint', g: 'Print', layers: [L('halftone', { mode: 'mono', cell: 7, angle: 45 }), L('grain', { amount: 0.12, animate: false })] },
  { n: 'CMYK Comic', g: 'Print', layers: [L('posterize', { levels: 6 }), L('halftone', { mode: 'cmyk', cell: 9, misreg: 2 })] },
  { n: 'Risograph', g: 'Print', layers: [L('ordered', { matrix: 'blue', pixel: 2, mode: 'nearest', pal: P('Riso Blue/Pink') }), L('grain', { amount: 0.2, animate: false })] },
  { n: 'Banknote', g: 'Print', layers: [L('engrave', { spacing: 5, wave: 3, warp: 10, ink: '#1d3b2a', paper: '#e9e4cf' })] },
  { n: 'Ink Sketch', g: 'Print', layers: [L('ink', {})] },
  { n: 'Crosshatch', g: 'Print', layers: [L('crosshatch', {})] },
  { n: 'Stipple', g: 'Print', layers: [L('stipple', {})] },
  { n: 'Blueprint', g: 'Print', layers: [L('ink', { ink: '#e8f1ff', paper: '#0b3a73', shade: 0.15 }), L('hud', { color: '#9cc3ff', opacity: 0.35, brackets: false, cross: false, ticks: true, grid: 0.35, sweep: 0 })] },
  { n: 'Pop Dots', g: 'Print', layers: [L('posterize', { levels: 4 }), L('dots', { cell: 11, color: 'source', bg: '#fff8e7', off: 0, glow: 0, invert: true, size: 1.1 })] },
  { n: 'Topo Map', g: 'Print', layers: [L('contour', { levels: 18, fill: 'bands', pal: P('Ukiyo'), line: '#1d2430' })] },
  { n: 'Bauhaus Poster', g: 'Print', layers: [L('posterize', { levels: 3 }), L('palettemap', { pal: P('Bauhaus') }), L('grain', { amount: 0.15, animate: false })] },

  // ---------- Glitch ----------
  { n: 'VHS Tape', g: 'Glitch', layers: [L('vhs', {}), L('grain', { amount: 0.15 })] },
  { n: 'Datamosh', g: 'Glitch', layers: [L('datamosh', {}), L('rgbsplit', { amount: 2 })] },
  { n: 'Pixel Waterfall', g: 'Glitch', layers: [L('pixelsort', { dir: 'down', lo: 0.3, hi: 0.95 })] },
  { n: 'Deep Fried', g: 'Glitch', layers: [L('grade', { amount: 0.4, sat: 1.9, curve: 0.8, shadows: '#3d0f00', highs: '#fff07a' }), L('jpeg', { quality: 4, passes: 3 })] },
  { n: 'Corrupted', g: 'Glitch', layers: [L('jpeg', { quality: 10, corrupt: 0.5 }), L('glitch', { amount: 0.5 }), L('scanlines', { pitch: 3, amount: 0.2 })] },
  { n: 'Bad Reception', g: 'Glitch', layers: [L('wave', { ampX: 6, scan: true, speed: 2 }), L('vhs', { tracking: 0.7, noise: 0.5 }), L('rgbsplit', { mode: 'linear', amount: 5 })] },

  // ---------- Text ----------
  { n: 'ASCII Classic', g: 'Text', layers: [L('ascii', {})] },
  { n: 'ASCII Ink', g: 'Text', layers: [L('ascii', { charset: 'detailed', cell: 7, color: 'mono', fg: '#1b1f27', bg: '#f3ead8', invert: true })] },
  { n: 'Edge ASCII', g: 'Text', layers: [L('ascii', { edges: 0.6, cell: 9, color: 'mono', fg: '#e4eaf4' })] },
  { n: 'Braille', g: 'Text', layers: [L('braille', {})] },
  { n: 'Hex Dump', g: 'Text', layers: [L('ascii', { charset: 'hex', cell: 10, color: 'palette', pal: P('Light Grid') })] },
  { n: 'Block Mosaic', g: 'Text', layers: [L('ascii', { charset: 'blocks', cell: 12, aspect: 1, scale: 1.3, color: 'source' })] },
  { n: 'Hacker Scramble', g: 'Text', layers: [L('ascii', { charset: 'code', color: 'matrix', fg: '#3dff7a', scramble: 0.35 }), L('bloom', { threshold: 0.3, intensity: 0.8, tint: '#3dff7a' })] },

  // ---------- Art ----------
  { n: 'Stained Glass', g: 'Art', layers: [L('mosaic', {})] },
  { n: 'Oil Paint', g: 'Art', layers: [L('kuwahara', { radius: 6 }), L('grade', { amount: 0.25, curve: 0.3 })] },
  { n: 'Brick Toy', g: 'Art', layers: [L('pixelate', { shape: 'square', size: 16, gap: 0.08, round: 0.12, bevel: 0.7 })] },
  { n: 'Hex Tiles', g: 'Art', layers: [L('pixelate', { shape: 'hex', size: 22, gap: 0.08 })] },
  { n: 'Kaleidoscope', g: 'Art', layers: [L('kaleido', { segments: 8, spin: 1 }), L('grade', { hue: 1, amount: 0.2 }), L('bloom', { intensity: 0.7 })] },
  { n: 'LED Wall', g: 'Art', layers: [L('dots', { cell: 10, glow: 0.5, off: 0.1 }), L('bloom', { threshold: 0.4, intensity: 0.9 })] },
  { n: 'Jumbotron', g: 'Art', layers: [L('lcd', { size: 7 }), L('bloom', { threshold: 0.5, intensity: 0.6 })] },
  { n: 'Dreamy', g: 'Art', layers: [L('bloom', { threshold: 0.3, intensity: 1.5, radius: 40 }), L('leak', { amount: 0.5 }), L('grain', { amount: 0.18 })] },
  { n: 'Noir', g: 'Art', layers: [L('gradientmap', { pal: P('Noir'), contrast: 1.5 }), L('grain', { amount: 0.35, color: 0 }), L('vignette', { amount: 0.75 })] },
  { n: 'Gold Duotone', g: 'Art', layers: [L('gradientmap', { pal: ['#0c1e3d', '#f0b03f'] })] },
  { n: 'One Bit', g: 'Art', layers: [L('threshold', { level: 0.5, noise: 0.12 })] },

  { n: 'Coral Growth', g: 'Art', layers: [L('reaction', { preset: 'coral', preset2: 'mitosis', pal: P('Deep Ocean') })] },
  { n: 'Fingerprint', g: 'Art', layers: [L('reaction', { preset: 'fingerprints', preset2: 'maze', scale: 1.5, pal: ['#f3ead8', '#1d2430'] })] },
  { n: 'Starry Flow', g: 'Art', layers: [L('flow', { length: 28, contrast: 1.6 }), L('grade', { shadows: '#0b1d3a', highs: '#ffe08a', amount: 0.35 })] },
  { n: 'Turbulent Ink', g: 'Art', layers: [L('flow', { field: 'noise', color: 'palette', pal: ['#0d0d0d', '#3a3a3a', '#d9d4c8', '#ffffff'] })] },

  // ---------- Motion ----------
  { n: 'Signal Acquired', g: 'Motion', layers: [L('ordered', { matrix: 'bayer4', pixel: 2, pal: P('Skyline Gold') }), L('hud', { color: '#f0b03f', opacity: 0.75 }), L('caption', { type: true, cursor: true })] },
  { n: 'Ghost Trails', g: 'Motion', layers: [L('trails', { decay: 0.9 }), L('bloom', { intensity: 0.8 })] },
  { n: 'Shaky Cam', g: 'Motion', layers: [L('shake', {}), L('grain', { amount: 0.2 }), L('vignette', {})] },
  { n: 'Ripple Pool', g: 'Motion', layers: [L('ripple', { amp: 12, speed: 2 }), L('grade', { shadows: '#03294f', highs: '#caf0f8', amount: 0.4 })] },
  { n: 'Liquid Warp', g: 'Motion', layers: [L('warp', { amount: 40, speed: 0.8 }), L('ordered', { matrix: 'bayer8', pixel: 2, pal: P('Hologram') })] },
  { n: 'Hue Cycle Dither', g: 'Motion', layers: [L('ordered', { matrix: 'bayer4', pixel: 3, mode: 'rgb', levels: 2 }), L('grade', { hue: 1, amount: 0 })] },
];
LOOKS.forEach((l, i) => (l.id = 'look' + i));
const LOOK_GROUPS = [...new Set(LOOKS.map((l) => l.g))];

// Adjustments + source transform definitions (rendered with the same controls)
const ADJUST_DEF = normParams({ id: 'adjust', params: [
  { k: 'exposure', l: 'Exposure', t: 'range', min: -3, max: 3, step: 0.01, def: 0, unit: 'ev' },
  { k: 'brightness', l: 'Brightness', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'contrast', l: 'Contrast', t: 'range', min: -1, max: 2, step: 0.01, def: 0 },
  { k: 'gamma', l: 'Gamma', t: 'range', min: 0.2, max: 3, step: 0.01, def: 1 },
  { k: 'shadows', l: 'Shadows', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'highlights', l: 'Highlights', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'black', l: 'Black point', t: 'range', min: 0, max: 0.9, step: 0.005, def: 0 },
  { k: 'white', l: 'White point', t: 'range', min: 0.1, max: 1, step: 0.005, def: 1 },
  { k: 'saturation', l: 'Saturation', t: 'range', min: -1, max: 2, step: 0.01, def: 0 },
  { k: 'vibrance', l: 'Vibrance', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'hue', l: 'Hue', t: 'range', min: -180, max: 180, step: 1, def: 0, unit: '°' },
  { k: 'temp', l: 'Temperature', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'tint', l: 'Tint', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
  { k: 'sharpen', l: 'Sharpen', t: 'range', min: 0, max: 3, step: 0.01, def: 0 },
  { k: 'blur', l: 'Blur', t: 'range', min: 0, max: 40, step: 0.1, def: 0, unit: 'px' },
  { k: 'mono', l: 'Grayscale', t: 'bool', def: false },
  { k: 'invert', l: 'Invert', t: 'bool', def: false },
] });
const TRANSFORM_DEF = normParams({ id: 'transform', params: [
  { k: 'fit', l: 'Fit', t: 'seg', def: 'cover', opts: [['cover', 'Fill'], ['contain', 'Fit'], ['stretch', 'Stretch']] },
  { k: 'zoom', l: 'Zoom', t: 'range', min: 0.1, max: 8, step: 0.01, def: 1, unit: '×' },
  { k: 'x', l: 'Offset X', t: 'range', min: -1, max: 1, step: 0.005, def: 0 },
  { k: 'y', l: 'Offset Y', t: 'range', min: -1, max: 1, step: 0.005, def: 0 },
  { k: 'rot', l: 'Rotate', t: 'range', min: -180, max: 180, step: 0.5, def: 0, unit: '°' },
  { k: 'flipX', l: 'Flip horizontal', t: 'bool', def: false },
  { k: 'flipY', l: 'Flip vertical', t: 'bool', def: false },
  { k: 'mirror', l: 'Mirror-tile edges', t: 'bool', def: false },
  { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
] });
const CANVAS_PRESETS = [
  ['auto', 'Match source'], ['1080sq', 'Square · 1080'], ['2048sq', 'Square · 2048'], ['portrait', 'Portrait 4:5 · 1080×1350'], ['story', 'Story 9:16 · 1080×1920'],
  ['hd', 'HD 16:9 · 1920×1080'], ['qhd', 'QHD 16:9 · 2560×1440'], ['4k', '4K 16:9 · 3840×2160'], ['43', 'Classic 4:3 · 1600×1200'], ['32', 'Photo 3:2 · 1800×1200'],
  ['wide', 'Ultrawide 21:9 · 2560×1080'], ['banner', 'Banner 3:1 · 1500×500'], ['og', 'Social card · 1200×630'], ['gb', 'Handheld · 160×144'], ['custom', 'Custom…'],
];
const CANVAS_SIZES = { '1080sq': [1080, 1080], '2048sq': [2048, 2048], portrait: [1080, 1350], story: [1080, 1920], hd: [1920, 1080], qhd: [2560, 1440], '4k': [3840, 2160], 43: [1600, 1200], 32: [1800, 1200], wide: [2560, 1080], banner: [1500, 500], og: [1200, 630], gb: [160, 144] };
