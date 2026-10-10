// ============================================================
// Progressive disclosure: these settings live under "More settings"
// so each effect opens with only the controls that matter most.
// ============================================================
const ADVANCED = {
  ordered: ['bias', 'animate', 'sort', 'psize'],
  diffusion: ['bias', 'jitter', 'serpentine', 'linear', 'sort'],
  threshold: ['noise'],
  halftone: ['soft', 'misreg', 'gcr', 'gain'],
  dots: ['minsize', 'levels', 'off', 'invert', 'sizing'],
  stipple: ['jitter', 'boil'],
  ascii: ['aspect', 'scale', 'gamma', 'invert', 'scramble', 'sort'],
  braille: ['dot', 'invert'],
  matrix: ['drops', 'flicker', 'mirror', 'useSource', 'head', 'under', 'glow', 'minspeed', 'maxspeed'],
  edges: ['radius', 'invert', 'mix'],
  ink: ['phi', 'p'],
  crosshatch: ['wobble', 'source'],
  contour: ['smooth', 'index', 'flow'],
  engrave: ['freq', 'speed', 'color'],
  pixelate: ['bevel', 'round'],
  mosaic: ['shade', 'speed'],
  bloom: ['mode', 'tint'],
  gradientmap: ['offset', 'mirror', 'cycle'],
  grade: ['curve', 'hue'],
  pixelsort: ['reverse', 'pixel', 'random'],
  rgbsplit: ['samples', 'speed'],
  glitch: ['rate', 'tint', 'blocks'],
  vhs: ['head', 'fade', 'scan'],
  jpeg: ['passes'],
  datamosh: ['swirl', 'refresh', 'block'],
  crt: ['maskSize', 'chroma', 'corner', 'flicker', 'roll', 'noise', 'bezel', 'bright'],
  lcd: ['ghost'],
  trails: ['drift', 'zoom', 'tintAmt'],
  hologram: ['glitch', 'edge'],
  hud: ['ticks', 'margin', 'weight', 'grid'],
  reaction: ['sharp', 'density', 'colorize'],
  flow: ['step', 'grain', 'nscale'],
  caption: ['track', 'glow', 'boxColor', 'cursor'],
};
const GEN_ADVANCED = {
  orb: ['ambient', 'gloss', 'rim', 'height', 'bg2'],
  noise: ['lac', 'gain'],
  liquid: ['detail', 'gloss'],
  text: ['lead', 'italic', 'outline', 'tile'],
};
for (const [id, keys] of Object.entries(ADVANCED)) EFFECTS[id]?.params.forEach((p) => { if (keys.includes(p.k)) p.adv = true; });
for (const [id, keys] of Object.entries(GEN_ADVANCED)) GENS[id]?.params.forEach((p) => { if (keys.includes(p.k)) p.adv = true; });


// effects with a draggable on-canvas center (params normalized top-down)
for (const [id, pt] of [['ripple', ['cx', 'cy']], ['twirl', ['cx', 'cy']], ['caption', ['x', 'y']], ['dotfield', ['cx', 'cy']]]) if (EFFECTS[id]) EFFECTS[id].point = pt;
