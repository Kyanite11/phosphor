// ============================================================
// Render engine: source → adjust → layer stack → output
// ============================================================

const EFFECTS = {};
const GENS = {};
const CATEGORIES = ['Blend', 'Interactive', 'Dither', 'Halftone', 'Glyph', 'Line', 'Stylize', 'Color', 'Glitch', 'Display', 'Distort', 'Finish'];
const CAT_LABEL = { Glyph: 'Text & Glyph', Blend: 'Blend layers' };

function normParams(def) {
  def.params = (def.params || []).map((p) => {
    p = Object.defineProperties({}, Object.getOwnPropertyDescriptors(p)); // keeps live option getters
    if (p.opts && !Object.getOwnPropertyDescriptor(p, 'opts').get) p.opts = p.opts.map((o) => (Array.isArray(o) ? { v: o[0], l: o[1] } : typeof o === 'object' ? o : { v: o, l: String(o).replace(/^\w/, (c) => c.toUpperCase()) }));
    if (p.t === 'range' && p.step == null) p.step = (p.max - p.min) / 100;
    return p;
  });
  def.paramMap = Object.fromEntries(def.params.map((p) => [p.k, p]));
  return def;
}
function defEffect(def) { EFFECTS[def.id] = normParams(def); }
function defGen(def) { GENS[def.id] = normParams(def); }
function paramDefaults(def) { const o = {}; for (const p of def.params) if (p.t !== 'heading') o[p.k] = clone(p.def); return o; }
const optIndex = (p, v) => Math.max(0, p.opts.findIndex((o) => o.v === v));

function paramUniforms(def, vals) {
  const u = {};
  for (const p of def.params) {
    const v = vals[p.k];
    switch (p.t) {
      case 'range': u['u_' + p.k] = +v; break;
      case 'select': case 'seg': u['u_' + p.k] = optIndex(p, v); break;
      case 'bool': u['u_' + p.k] = v ? 1 : 0; break;
      case 'color': u['u_' + p.k] = hex01(v); break;
      case 'palette': Object.assign(u, paletteUniforms(v && v.length ? v : ['#000000', '#ffffff'])); break;
      case 'xy': u['u_' + p.k] = v; break;
    }
  }
  return u;
}

// ---- modulation (LFOs on any numeric parameter) ----
const WAVES = ['sine', 'triangle', 'saw', 'square', 'random', 'smooth random'];
function waveAt(kind, x, seed = 0) {
  const f = fract(x);
  switch (kind) {
    case 'triangle': return 1 - 4 * Math.abs(f - 0.5);
    case 'saw': return f * 2 - 1;
    case 'square': return f < 0.5 ? 1 : -1;
    case 'random': return fract(Math.sin((Math.floor(x) + seed * 13.1) * 127.1) * 43758.5453) * 2 - 1;
    case 'smooth random': {
      const i = Math.floor(x), a = fract(Math.sin((i + seed * 13.1) * 127.1) * 43758.5453), b = fract(Math.sin((i + 1 + seed * 13.1) * 127.1) * 43758.5453);
      const t = f * f * (3 - 2 * f); return lerp(a, b, t) * 2 - 1;
    }
    default: return Math.sin(x * TAU);
  }
}
function evalParams(def, layer, phase) {
  const vals = { ...paramDefaults(def), ...layer.p };
  const mods = layer.mods;
  if (mods) for (const k in mods) {
    const m = mods[k], p = def.paramMap[k];
    if (!m || !m.on || !p || p.t !== 'range') continue;
    const w = waveAt(m.wave, phase * m.rate + (m.offset || 0), k.length);
    let v = vals[k] + w * m.depth * (p.max - p.min) * 0.5;
    vals[k] = clamp(v, p.min, p.max);
  }
  // interaction sources (mouse, hover, scroll…) layer on top of the LFO
  const ix = layer.ix;
  if (ix) for (const k in ix) {
    const m = ix[k], p = def.paramMap[k];
    if (!m || !m.on || !p || p.t !== 'range') continue;
    const src = IX_SOURCES[m.src]; if (!src) continue;
    let target = IX[m.src] || 0;
    // per-setting smoothing (frame-rate independent enough for 60fps)
    const st = IX_SMOOTH.get(m) ?? target; const sm = clamp(m.smooth ?? 0.5, 0, 0.98);
    const cur = st + (target - st) * (1 - sm); IX_SMOOTH.set(m, cur);
    vals[k] = clamp(vals[k] + cur * m.amount * (p.max - p.min) * (src.bi ? 0.5 : 1), p.min, p.max);
  }
  return vals;
}
const layerHasMods = (l) => l.mods && Object.values(l.mods).some((m) => m && m.on && m.depth > 0 && m.rate !== 0);
const layerHasIx = (l) => l.ix && Object.values(l.ix).some((m) => m && m.on && m.amount);
// does anything in this document read the cursor? (interaction sources, follow lenses, live effects, cursor-aware generators)
const CURSOR_FX = new Set(['fluid']);
// a generator's own cursor setting, whether it is the Base or a Generator Layer
function genUsesCursor(id, p) {
  const g = { ...paramDefaults(GENS[id] || { params: [] }), ...(p || {}) };
  return ((id === 'orb' || id === 'model') && (g.follow > 0 || g.lamp)) || (id === 'clouds' && g.cursor > 0) || (['streaks', 'gloworb', 'horizon', 'neontunnel', 'nebula', 'converge'].includes(id) && g.follow > 0) || (id === 'glowcard' && g.cursor > 0) || id === 'dotgrid' || (['ribbons', 'orbitrings', 'mesh'].includes(id) && g.cursor > 0);
}
function docUsesCursor(d) {
  const s = d.source;
  if (layerHasIx(s) || (s.kind !== 'media' && genUsesCursor(s.gen, s.genP))) return true;
  return d.layers.some((L) => L.on && (layerHasIx(L) || layerHasIx({ ix: L.gix }) || fxReadsCursor(L) || (L.type === 'genlayer' && genUsesCursor(L.p.gen || 'gradient', L.p.gp)) || (L.spots?.on && L.spots.follow)));
}
// an effect in CURSOR_FX may only use the cursor in some modes (glass that drifts, a focus that doesn't follow…)
function fxReadsCursor(L) {
  if (!CURSOR_FX.has(L.type)) return false;
  const def = EFFECTS[L.type];
  return def.cursor ? !!def.cursor({ ...paramDefaults(def), ...L.p }) : true;
}
// does anything in this document move on its own?
function docAnimated(d) {
  if (d.source.kind !== 'media' && (GEN_ANIMATED(d.source.gen, { ...paramDefaults(GENS[d.source.gen] || {}), ...d.source.genP }) || layerHasMods({ mods: d.source.mods }))) return true;
  return d.layers.some((L) => L.on && (layerHasMods(L) || layerHasMods({ mods: L.gmods }) || (EFFECTS[L.type]?.animated && EFFECTS[L.type].animated({ ...paramDefaults(EFFECTS[L.type]), ...L.p }))));
}

// Live interaction state. Updated by the editor (pointer over the canvas) or by the web player.
const IX = { mouseX: 0, mouseY: 0, hover: 0, proximity: 0, speed: 0, scroll: 0, click: 0, clicks: 0 };
const IX_SMOOTH = new WeakMap();
const IX_SOURCES = {
  mouseX: { l: 'Mouse left ↔ right', bi: true, d: 'Follows the cursor horizontally' },
  mouseY: { l: 'Mouse up ↕ down', bi: true, d: 'Follows the cursor vertically' },
  proximity: { l: 'Cursor near center', d: 'Stronger as the cursor nears the middle' },
  hover: { l: 'Hover', d: 'Eases in while the cursor is over it' },
  speed: { l: 'Cursor speed', d: 'Reacts to fast mouse movement, then settles' },
  click: { l: 'Click pulse', d: 'A burst on every click or tap' },
  scroll: { l: 'Scroll progress', d: 'Follows how far it has scrolled through the page (web embeds)' },
};

// ---- blue noise via void-and-cluster (64×64), generated once ----
function makeBlueNoise(N = 64) {
  const n = N * N, sigma = 1.9, R = 6;
  const kernel = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) kernel.push([dx, dy, Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))]);
  const bits = new Uint8Array(n), energy = new Float32Array(n), rank = new Int32Array(n);
  const splat = (i, s) => { const x = i % N, y = (i / N) | 0; for (const [dx, dy, w] of kernel) energy[((y + dy + N) % N) * N + ((x + dx + N) % N)] += s * w; };
  const r = rng(1337);
  const ones = Math.floor(n * 0.1);
  for (let k = 0; k < ones;) { const i = Math.floor(r() * n); if (!bits[i]) { bits[i] = 1; splat(i, 1); k++; } }
  const tightest = () => { let b = -1, bi = 0; for (let i = 0; i < n; i++) if (bits[i] && energy[i] > b) { b = energy[i]; bi = i; } return bi; };
  const voidest = () => { let b = 1e9, bi = 0; for (let i = 0; i < n; i++) if (!bits[i] && energy[i] < b) { b = energy[i]; bi = i; } return bi; };
  // relax initial pattern
  for (let it = 0; it < n; it++) { const t = tightest(); bits[t] = 0; splat(t, -1); const v = voidest(); if (v === t) { bits[t] = 1; splat(t, 1); break; } bits[v] = 1; splat(v, 1); }
  const proto = bits.slice(), protoE = energy.slice();
  let c = ones;
  for (let k = ones - 1; k >= 0; k--) { const t = tightest(); bits[t] = 0; splat(t, -1); rank[t] = k; }
  bits.set(proto); energy.set(protoE);
  for (let k = ones; k < n; k++) { const v = voidest(); bits[v] = 1; splat(v, 1); rank[v] = k; c++; }
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const v = Math.floor((rank[i] / n) * 256); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v; out[i * 4 + 3] = 255; }
  return out;
}

// ---- glyph atlas (ASCII, matrix rain, braille...) ----
function buildGlyphAtlas(chars, font, cell = 64) {
  const list = [...chars];
  const cols = 16, rows = Math.max(1, Math.ceil(list.length / cols));
  const cv = document.createElement('canvas');
  cv.width = cols * cell; cv.height = rows * cell;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `${Math.round(cell * 0.82)}px ${font}`;
  list.forEach((ch, i) => c.fillText(ch, (i % cols) * cell + cell / 2, Math.floor(i / cols) * cell + cell * 0.54));
  // measured ink coverage per glyph (for density sorting)
  const img = c.getImageData(0, 0, cv.width, cv.height).data;
  const cover = list.map((_, i) => {
    let s = 0; const x0 = (i % cols) * cell, y0 = Math.floor(i / cols) * cell;
    for (let y = 0; y < cell; y += 2) for (let x = 0; x < cell; x += 2) s += img[((y0 + y) * cv.width + x0 + x) * 4];
    return s / ((cell / 2) * (cell / 2) * 255);
  });
  return { canvas: cv, cols, rows, count: list.length, cover, chars: list };
}

class Engine {
  constructor(canvas, o) {
    this.G = new GLContext(canvas, o);
    const gl = this.G.gl;
    this.blue = this.G.texture(64, 64, { filter: 'nearest', wrap: 'repeat', data: makeBlueNoise() });
    this.srcTex = this.G.texture(2, 2, {});
    this.media = null; // {el, kind, w, h}
    this.persist = new Map();
    this.atlases = new Map();
    this.textures = new Map();
    this.lastStats = { ms: 0 };
    this.ns = 'main';
  }

  setMedia(el, kind) {
    this.media = el ? { el, kind, w: el.videoWidth || el.naturalWidth || el.width, h: el.videoHeight || el.naturalHeight || el.height } : null;
    if (this.media && kind === 'image') this.G.uploadSource(this.srcTex, el);
    this.mediaVersion = (this.mediaVersion || 0) + 1;
  }
  clearTarget(w, h) {
    const t = (this._clear && this._clear.w === w && this._clear.h === h) ? this._clear : (this._clear && this.G.destroy(this._clear), (this._clear = this.G.target(w, h, {})));
    const gl = this.G.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return t;
  }
  clearPersist(ns) { for (const [k, t] of this.persist) if (k.startsWith(ns + ':')) { this.G.destroy(t); this.persist.delete(k); } }
  get mediaAnimated() { return this.media && (this.media.kind === 'video' || this.media.kind === 'webcam'); }

  glyphAtlas(chars, font = '"JetBrains Mono", ui-monospace, Menlo, monospace', sort = false) {
    const key = chars + '|' + font + '|' + sort;
    let a = this.atlases.get(key);
    if (a) return a;
    let list = [...chars];
    if (!list.length) list = [' '];
    let atlas = buildGlyphAtlas(list.join(''), font);
    if (sort) {
      const order = atlas.chars.map((c, i) => [c, atlas.cover[i]]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
      atlas = buildGlyphAtlas(order.join(''), font);
    }
    const gl = this.G.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    a = { ...atlas, tex };
    if (this.atlases.size > 24) { for (const v of this.atlases.values()) gl.deleteTexture(v.tex); this.atlases.clear(); }
    this.atlases.set(key, a);
    return a;
  }

  // Cached canvas-drawn texture (text generator etc.)
  canvasTexture(key, w, h, draw) {
    let t = this.textures.get(key);
    if (t && t.w === w && t.h === h) return t;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    if (!t) t = this.G.texture(w, h, {});
    this.G.uploadSource(t, cv);
    t.w = w; t.h = h;
    if (this.textures.size > 32) { for (const [k, v] of this.textures) if (k !== key) { this.G.gl.deleteTexture(v); this.textures.delete(k); break; } }
    this.textures.set(key, t);
    return t;
  }

  // ---------------------------------------------------------------
  makeCtx(w, h, scale, phase, time, seed) {
    const E = this, G = this.G, owned = [];
    const ctx = {
      w, h, scale, phase, time, G, E, ns: this.ns,
      common: { uTime: time, uPhase: phase, uScale: scale, uBlue: this.blue, uSeed: seed || 0 },
      // Run a shader pass. Returns a pooled target the caller must release (or return).
      pass(key, src, uniforms, input, o = {}) {
        const t = G.acquire(o.w || w, o.h || h, o.filter || 'linear');
        const p = G.program(key, src);
        G.draw(p, { ...ctx.common, ...(o.seed != null ? { uSeed: o.seed } : null), uSrc: input, ...uniforms }, t);
        return t;
      },
      release(t) { G.release(t); },
      readTop(t) { return { data: flipRows(G.read(t), t.w, t.h), w: t.w, h: t.h }; },
      uploadTop(data, tw, th, filter = 'nearest') {
        const t = G.acquire(tw, th, filter);
        G.uploadBytes(t.tex, tw, th, flipRows(data, tw, th));
        return t;
      },
      persistent(key, tw = w, th = h, float = false) {
        const k = E.ns + ':' + key;
        let t = E.persist.get(k);
        if (!t || t.w !== tw || t.h !== th) { if (t) G.destroy(t); t = G.target(tw, th, { float }); t.fresh = true; E.persist.set(k, t); E._made?.add(t); }
        return t;
      },
      copy(input, o) { return ctx.pass('__copy', FRAG_COPY, {}, input, o); },
      blur(input, radius, o = {}) {
        if (radius <= 0.01) return ctx.copy(input);
        const a = ctx.pass('__blur', FRAG_BLUR, { uDir: [1, 0], uRadius: radius }, input, o);
        const b = ctx.pass('__blur', FRAG_BLUR, { uDir: [0, 1], uRadius: radius }, a, o);
        G.release(a);
        return b;
      },
    };
    return ctx;
  }

  renderSource(doc, ctx) {
    const s = doc.source;
    if (s.kind === 'gen' || !this.media) {
      const def = GENS[s.gen] || GENS.orb;
      const vals = evalParams(def, { p: s.genP || {}, mods: s.mods, ix: s.ix }, ctx.phase);
      const u = { ...paramUniforms(def, vals), ...(def.uniforms ? def.uniforms(vals, ctx) : null) };
      if (def.run) return def.run(ctx, vals);
      return ctx.pass('gen:' + def.id, def.frag, u, null, { seed: s.seed || 0 });
    }
    if (this.mediaAnimated) {
      const el = this.media.el;
      if (el.readyState >= 2) { this.G.uploadSource(this.srcTex, el); this.media.w = el.videoWidth; this.media.h = el.videoHeight; }
    }
    const t = s.transform || {};
    return ctx.pass('__source', FRAG_SOURCE, {
      uMedia: this.srcTex, uMediaSize: [this.media.w || 1, this.media.h || 1],
      uFit: ['cover', 'contain', 'stretch'].indexOf(t.fit || 'cover'),
      uZoom: t.zoom || 1, uOffset: [t.x || 0, t.y || 0], uRot: ((t.rot || 0) * Math.PI) / 180,
      uFlip: [t.flipX ? 1 : 0, t.flipY ? 1 : 0], uBg: hex01(t.bg || '#000000'), uBgA: t.transparent ? 0 : 1,
      uMirror: t.mirror ? 1 : 0,
    }, null);
  }

  applyAdjust(a, cur, ctx) {
    if (!a) return cur;
    let out = cur;
    if (a.blur > 0) { const b = ctx.blur(out, a.blur * ctx.scale); ctx.release(out); out = b; }
    const needs = a.exposure || a.brightness || a.contrast || a.gamma !== 1 || a.saturation || a.vibrance || a.hue || a.temp || a.tint || a.black || a.white !== 1 || a.invert || a.sharpen || a.shadows || a.highlights || a.mono;
    if (!needs) return out;
    const t = ctx.pass('__adjust', FRAG_ADJUST, {
      uExposure: a.exposure || 0, uBrightness: a.brightness || 0, uContrast: a.contrast || 0, uGamma: a.gamma ?? 1,
      uSaturation: a.saturation || 0, uVibrance: a.vibrance || 0, uHue: a.hue || 0, uTemp: a.temp || 0, uTint: a.tint || 0,
      uBlack: a.black || 0, uWhite: a.white ?? 1, uInvert: a.invert ? 1 : 0, uSharpen: a.sharpen || 0,
      uShadows: a.shadows || 0, uHighlights: a.highlights || 0, uMono: a.mono ? 1 : 0,
    }, out);
    ctx.release(out);
    return t;
  }

  // Render a full document. Returns a pooled target (caller releases) unless toCanvas.
  render(doc, o = {}) {
    const { w, h, scale = 1, phase = 0, time = 0, toCanvas = false, upto = Infinity } = o;
    let transUsed = false;
    const t0 = performance.now();
    // shaders still compiling in the background (G.async) are noted here; see the end of render
    this.G.pending = false; this.G.waiting = []; this._made = new Set();
    const ctx = this.makeCtx(w, h, scale, phase, time, 0);
    let cur = this.renderSource(doc, ctx);
    cur = this.applyAdjust(doc.adjust, cur, ctx);
    const layers = doc.layers || [];
    for (let i = 0; i < layers.length && i < upto; i++) {
      const L = layers[i];
      if (!L.on) continue;
      const def = EFFECTS[L.type];
      if (!def) continue;
      const vals = evalParams(def, L, phase);
      ctx.common.uSeed = L.seed || 0;
      ctx.layer = L;
      let out;
      try {
        out = def.run ? def.run(ctx, vals, cur, L) : ctx.pass('fx:' + def.id, def.frag, { ...paramUniforms(def, vals), ...(def.uniforms ? def.uniforms(vals, ctx) : null) }, cur);
      } catch (e) { console.error(e); bus.emit('fx-error', L, e); continue; }
      if (out === cur) continue;
      const op = L.opacity ?? 1, mode = BLEND_MODES.indexOf(L.blend || 'normal');
      const mk = L.mask && L.mask.on;
      const sp = L.spots && L.spots.on ? this.spotUniforms(L) : null;
      const see = vals.bgAlpha != null && vals.bgAlpha < 0.999;
      const ar = L.area && L.area.on ? L.area : null;
      if (op < 0.999 || mode > 0 || mk || sp || see || ar) {
        // transparent export: the first see-through layer sits on nothing instead of the image
        let base = cur;
        if (see && o.transparent && !transUsed) { transUsed = true; base = this.clearTarget(w, h); }
        const m = ctx.pass('__mix', FRAG_MIX, { uBase: base, uOpacity: op, uMode: mode, uUseMask: mk ? 1 : 0, uMaskP: mk ? [L.mask.lo, L.mask.hi, L.mask.feather] : [0, 1, 0], uMaskInv: mk && L.mask.invert ? 1 : 0, ...(sp || { uSpotN: 0 }), uArea: ar ? [ar.x, ar.y, ar.x + ar.w, ar.y + ar.h] : [0, 0, 1, 1], uAreaP: ar ? [ar.feather * 0.25, ar.invert ? 1 : 0, 1] : [0, 0, 0] }, out);
        ctx.release(out); out = m;
      }
      ctx.release(cur);
      cur = out;
    }
    ctx.common.uSeed = 0;
    const outP = toCanvas ? this.G.program('__out', FRAG_OUT) : null;
    const made = this._made; this._made = null;
    this.lastWait = this.G.waiting; this.G.waiting = [];
    this.discarded = this.G.pending;
    if (this.discarded) {
      // Some shader was still compiling, so this frame is incomplete: throw it away (the canvas keeps its last
      // picture) and return null. Simulation buffers first created in this frame go too, so a fluid or particle
      // field still gets its proper warm start once every shader is ready. lastWait lists what to wait for.
      for (const [k, t] of this.persist) if (made.has(t)) { this.G.destroy(t); this.persist.delete(k); }
      this.G.release(cur);
      return null;
    }
    if (toCanvas) {
      const c = this.G.canvas;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      this.G.draw(outP, { uSrc: cur }, null);
      this.G.release(cur);
      cur = null;
    }
    this.lastStats = { ms: performance.now() - t0, w, h };
    return cur;
  }

  // Reveal windows: pinned circles plus (in the live view) a lens that follows the cursor.
  spotUniforms(L) {
    const S = L.spots, arr = new Float32Array(49 * 4); let n = 0;
    for (const s of (S.list || []).slice(0, 48)) { arr.set([s.x, s.y, s.r, 1], n * 4); n++; }
    const hv = this.hoverSpot;
    if (this.ns === 'main' && S.follow && hv && (hv.id === L.id || hv.id === '*') && hv.s > 0.01) { arr.set([hv.x, hv.y, S.radius, hv.s], n * 4); n++; }
    // no windows yet: nothing revealed (or everything, when inverted)
    if (!n) return S.invert ? { uSpotN: 0 } : { uSpots: arr, uSpotN: 1, uSpotP: [S.feather, 0] };
    return { uSpots: arr, uSpotN: n, uSpotP: [S.feather, S.invert ? 1 : 0] };
  }

  // Render and read back top-down RGBA bytes.
  renderPixels(doc, o) {
    const t = this.render(doc, o);
    const px = flipRows(this.G.read(t), t.w, t.h);
    this.G.release(t);
    return px;
  }
}

// ---- core shaders used by the engine ----
const FRAG_SOURCE = frag(`
uniform sampler2D uMedia; uniform vec2 uMediaSize; uniform int uFit; uniform float uZoom; uniform vec2 uOffset;
uniform float uRot; uniform vec2 uFlip; uniform vec3 uBg; uniform float uBgA; uniform int uMirror;
void main(){
  vec2 p = pxTop() - uRes*0.5 - uOffset*uRes;
  p = rot(uRot) * p;
  vec2 s = uRes/uMediaSize;
  vec2 k = uFit==0 ? vec2(max(s.x,s.y)) : uFit==1 ? vec2(min(s.x,s.y)) : s;
  vec2 q = p/(k*uZoom) + uMediaSize*0.5;
  vec2 uv = q/uMediaSize;
  if(uMirror==1){ uv = abs(mod(uv+1.,2.)-1.); }
  if(uFlip.x>0.5) uv.x = 1.-uv.x;
  if(uFlip.y>0.5) uv.y = 1.-uv.y;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.){ outColor = vec4(uBg, uBgA); return; }
  vec4 c = texture(uMedia, vec2(uv.x, 1.-uv.y));
  outColor = vec4(mix(uBg, c.rgb, c.a), max(c.a, uBgA));
}`);

const FRAG_BLUR = frag(`
uniform vec2 uDir; uniform float uRadius;
void main(){
  vec2 px = uDir/uRes; float r = max(uRadius, 0.5); float sig = r*0.5;
  vec4 acc = vec4(0.); float ws = 0.;
  float stepN = max(1., r/12.);
  for(float i=-24.; i<=24.; i++){ float x = i*stepN; if(abs(x)>r) continue; float w = exp(-x*x/(2.*sig*sig)); acc += texture(uSrc, vUv + px*x)*w; ws += w; }
  outColor = acc/ws;
}`);

const FRAG_ADJUST = frag(`
uniform float uExposure, uBrightness, uContrast, uGamma, uSaturation, uVibrance, uHue, uTemp, uTint, uBlack, uWhite, uSharpen, uShadows, uHighlights;
uniform int uInvert, uMono;
void main(){
  vec4 s = texture(uSrc, vUv); vec3 c = s.rgb;
  if(uSharpen>0.){ vec2 e=1./uRes; vec3 n = texture(uSrc,vUv+vec2(e.x,0)).rgb+texture(uSrc,vUv-vec2(e.x,0)).rgb+texture(uSrc,vUv+vec2(0,e.y)).rgb+texture(uSrc,vUv-vec2(0,e.y)).rgb; c += (c*4.-n)*uSharpen; }
  c *= exp2(uExposure);
  c = (c - uBlack)/max(uWhite - uBlack, 1e-3);
  float l = luma(clamp(c,0.,1.));
  c += uShadows*(1.-smoothstep(0.,.5,l))*.5 + uHighlights*smoothstep(.5,1.,l)*.5;
  c += uBrightness;
  c = (c-0.5)*(1.+uContrast)+0.5;
  c = pow(max(c,0.), vec3(1./uGamma));
  c += vec3(uTemp*0.1, uTint*0.06, -uTemp*0.1);
  if(uHue!=0.){ vec3 h = rgb2hsv(clamp(c,0.,1.)); h.x = fract(h.x + uHue/360.); c = hsv2rgb(h); }
  l = luma(c);
  float sat = 1.+uSaturation;
  float mx = max(max(c.r,c.g),c.b), mn=min(min(c.r,c.g),c.b);
  sat += uVibrance*(1.-(mx-mn));
  c = mix(vec3(l), c, sat);
  if(uMono==1) c = vec3(luma(c));
  if(uInvert==1) c = 1.-c;
  outColor = vec4(clamp(c,0.,1.), s.a);
}`);
