// ============================================================
// Adjust/framing disclosure + plain-language tooltips
// ============================================================
ADJUST_DEF.params.forEach((p) => { if (['shadows', 'highlights', 'black', 'white', 'vibrance', 'hue', 'tint', 'sharpen'].includes(p.k)) p.adv = true; });
TRANSFORM_DEF.params.forEach((p) => { if (['x', 'y', 'rot', 'flipX', 'flipY', 'mirror', 'bg'].includes(p.k)) p.adv = true; });

// Plain-language tooltips for common settings (an effect's own tip always wins).
const TIPS = {
  pixel: 'Size of each output pixel. Bigger is chunkier and more retro.',
  cell: 'Size of each cell, dot or character, in pixels.',
  matrix: 'The threshold pattern that decides which pixels light up. Each has its own texture.',
  psize: 'How big each repeat of the pattern is.',
  spread: 'How strongly the pattern dithers. 0 gives a hard posterize.',
  bias: 'Shifts the cut-off point, making the result brighter or darker overall.',
  pal: 'The colors used. Click a swatch to edit it, drag to reorder, or open the library.',
  kernel: 'How the rounding error spreads to neighboring pixels. Each algorithm has its own texture.',
  strength: 'How much of the error is passed on. Lower gives cleaner, flatter areas.',
  angle: 'Rotation of the pattern.',
  speed: 'How many times it cycles per loop (whole numbers loop seamlessly). For slower motion overall, use SPEED in the timeline.',
  spin: 'Full turns per loop. Whole numbers loop seamlessly.',
  threshold: 'The brightness level where the effect kicks in.',
  amount: 'Overall strength.', intensity: 'Overall strength.',
  radius: 'Size of the affected area, in pixels.',
  levels: 'Number of brightness steps.',
  invert: 'Swap light and dark.',
  charset: 'Which characters build the image, ordered from sparse to dense.',
  gain: 'Scales the dots up or down.',
  soft: 'Edge softness.',
  contrast: 'Pushes darks darker and lights lighter.',
  gamma: 'Brightens or darkens the midtones.',
  exposure: 'Overall brightness, in photographic stops.',
  blur: 'Softens the image first, which smooths dithering noise.',
  sharpen: 'Crisper detail before any effect.',
  saturation: 'Color intensity.',
  temp: 'Warmer (orange) or cooler (blue).',
  fit: 'How the image fills the canvas. Fill crops to fit, Fit shows it all.',
  zoom: 'Scale the image inside the canvas.',
  shape: 'The shape of each dot or object.',
  glow: 'Soft light around bright marks.',
  bg: 'Background color.', paper: 'Paper (background) color.', ink: 'Ink (foreground) color.', fg: 'Foreground color.',
  mode: 'How colors are chosen.',
  color: 'Color mode or color.',
};
for (const def of [...Object.values(EFFECTS), ...Object.values(GENS), ADJUST_DEF, TRANSFORM_DEF]) def.params.forEach((p) => { if (!p.tip && TIPS[p.k]) p.tip = TIPS[p.k]; });
