// ============================================================
// Randomizer: curated chaos. Surprise, mutate, remix colors.
// ============================================================

const RAND_BASE = [['ordered', 3], ['diffusion', 2.2], ['halftone', 2], ['ascii', 2], ['dots', 1.4], ['matrix', 0.9], ['ink', 1], ['engrave', 1], ['crosshatch', 0.9],
  ['pixelate', 1], ['mosaic', 0.8], ['gradientmap', 1.6], ['contour', 0.9], ['edges', 0.8], ['kuwahara', 0.5], ['braille', 0.7], ['stipple', 0.9], ['pixelsort', 0.9], ['jpeg', 0.5], ['posterize', 0.8], ['threshold', 0.5], ['reaction', 0.5], ['flow', 0.8]];
const RAND_PRE = [['gradientmap', 0.6], ['grade', 0.6], ['posterize', 0.4], ['kaleido', 0.25], ['warp', 0.3], ['twirl', 0.15], ['mirror', 0.2], ['blur', 0.2]];
const RAND_POST = [['crt', 1], ['scanlines', 1], ['bloom', 1.6], ['grain', 1.4], ['vignette', 1], ['rgbsplit', 0.9], ['vhs', 0.5], ['glitch', 0.4], ['hud', 0.5], ['leak', 0.5], ['grade', 0.8], ['lcd', 0.3], ['trails', 0.25]];
// cursor effects that suit almost any picture, and the settings that make them actually follow the cursor
const RAND_IX = [['ripples', 1], ['bulge', 0.8], ['glass', 1], ['fluted', 0.6], ['smear', 0.8], ['focusblur', 0.7], ['fluid', 0.6], ['shadows', 0.5], ['tiltcard', 0.4]];
const RAND_IX_SET = { glass: { move: 'follow' }, focusblur: { follow: true }, fluted: { follow: 0.6 }, shadows: { follow: 0.6 }, fluid: { mode: 'liquid' } };
const weighted = (list, r) => { const t = list.reduce((s, x) => s + x[1], 0); let v = r() * t; for (const [k, w] of list) if ((v -= w) <= 0) return k; return list[0][0]; };

function randomColorLike(hex, r) {
  const L = rgbToOklab(...hexToRgb(hex))[0];
  return oklchToHex(clamp(L + (r() - 0.5) * 0.12, 0.02, 0.99), L < 0.2 || L > 0.92 ? r() * 0.04 : r.range(0.05, 0.2), r() * 360);
}
function randomPalette(n, r) {
  if (r() < 0.6) {
    const pool = PALETTES.filter((p) => p.c.length >= Math.min(n, 2) && p.c.length <= Math.max(n, 6));
    return r.pick(pool.length ? pool : PALETTES).c.slice();
  }
  return generatePalette(n, r);
}
function randomParam(p, cur, r, mode = 'full') {
  if (p.norand) return cur;
  switch (p.t) {
    case 'range': {
      if (mode === 'mutate') return clamp(roundTo(cur + (r() + r() - 1) * (p.max - p.min) * 0.07, p.step), p.min, p.max);
      const [lo, hi] = p.rand || [p.min, p.max];
      const spread = p.rand ? 1 : 0.38;
      const v = p.rand ? r.range(lo, hi) : p.def + (r() * 2 - 1) * (hi - lo) * spread;
      return clamp(roundTo(v, p.step), p.min, p.max);
    }
    case 'select': case 'seg': return mode === 'mutate' ? cur : r() < 0.7 ? r.pick(p.opts).v : cur;
    case 'bool': return mode === 'mutate' ? cur : r() < 0.25 ? !cur : cur;
    case 'color': return mode === 'mutate' ? cur : randomColorLike(cur || p.def, r);
    case 'palette': return mode === 'mutate' ? cur : randomPalette(clamp((cur || p.def).length + r.int(-1, 2), 2, 8), r);
    default: return cur;
  }
}
// keep known-expensive or nonsense combinations in check
const RAND_LIMITS = { pixel: [1, 6], cell: [4, 24], psize: [3, 16], size: [4, 40], spacing: [3, 14], maxlen: [40, 900], quality: [2, 25], radius: [1, 40], amount: null };
function randomLayerParams(def, cur, r, mode) {
  const out = { ...cur };
  for (const p of def.params) {
    if (p.t === 'text' || p.t === 'image') continue;
    let v = randomParam(p, cur[p.k] ?? p.def, r, mode);
    const lim = RAND_LIMITS[p.k];
    if (lim && p.t === 'range' && mode !== 'mutate') {
      // these limits are tuned for pixel-sized settings; only use one when it actually fits this slider's range
      const lo = Math.max(p.min, lim[0]), hi = Math.min(p.max, lim[1]);
      if (lo < hi) v = clamp(v, lo, hi);
    }
    if (p.t === 'range') v = clamp(v, p.min, p.max);                 // a random value can never leave its slider
    out[p.k] = v;
  }
  return out;
}
function makeLayer(type, p = {}, extra = {}) {
  const def = EFFECTS[type];
  return { id: uid(), type, on: true, opacity: def.opacity ?? 1, blend: def.blend || 'normal', p: { ...paramDefaults(def), ...clone(p) }, mods: {}, seed: Math.floor(Math.random() * 1000), ...extra };
}
function randomLayer(type, r) {
  const def = EFFECTS[type];
  const L = makeLayer(type);
  L.p = randomLayerParams(def, L.p, r, 'full');
  return L;
}
function randomStack(r = rng((Math.random() * 1e9) | 0)) {
  const layers = [];
  if (r() < 0.35) layers.push(randomLayer(weighted(RAND_PRE, r), r));
  let base = weighted(RAND_BASE, r); while (layers.some((l) => l.type === base)) base = weighted(RAND_BASE, r);
  layers.push(randomLayer(base, r));
  const nPost = r() < 0.25 ? 0 : r() < 0.65 ? 1 : 2;
  const used = new Set(layers.map((l) => l.type));
  for (let i = 0; i < nPost; i++) { const t = weighted(RAND_POST, r); if (used.has(t)) continue; used.add(t); const l = randomLayer(t, r); if (t === 'bloom') l.p.intensity = Math.min(l.p.intensity, 1.4); layers.push(l); }
  // a generated layer blended over the picture now and then (the same curated pairings as the Blend layers panel)
  if (r() < 0.3) {
    const gid = r.pick(Object.keys(BLEND_PRESETS).filter((g) => GENS[g] && g !== 'text' && g !== 'model'));
    const pr = BLEND_PRESETS[gid];
    const L = makeLayer('genlayer', { gen: gid }, { blend: pr.blend || 'overlay', opacity: pr.opacity ?? 0.85 });
    L.p.gp = randomLayerParams(GENS[gid], { ...paramDefaults(GENS[gid]), ...clone(pr.gp || {}) }, r, 'mutate');
    if (r() < 0.5) for (const q of GENS[gid].params) if (q.t === 'palette') L.p.gp[q.k] = randomPalette((L.p.gp[q.k] || q.def).length, r);
    layers.splice(Math.max(1, layers.length - nPost), 0, L);
  }
  // and something that plays with the cursor (set to follow it)
  if (r() < 0.35) {
    const t = weighted(RAND_IX, r);
    if (!layers.some((l) => l.type === t)) { const L = randomLayer(t, r); Object.assign(L.p, RAND_IX_SET[t] || {}); layers.push(L); }
  }
  // a touch of motion now and then
  if (r() < 0.2) { const L = layers[layers.length - 1]; const rp = EFFECTS[L.type].params.filter((p) => p.t === 'range'); if (rp.length) { const p = r.pick(rp); L.mods[p.k] = { on: true, wave: r.pick(['sine', 'triangle', 'smooth random']), rate: r.pick([1, 1, 2]), depth: r.range(0.1, 0.35), offset: 0 }; } }
  return layers;
}
