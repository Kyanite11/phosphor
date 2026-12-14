// ============================================================
// App: document state, history, render loop, viewport, media
// ============================================================

const FRAG_SPLIT = frag(`uniform sampler2D uA; uniform float uSplit; void main(){ outColor = vUv.x < uSplit ? texture(uA, vUv) : texture(uSrc, vUv); }`);

function defaultDoc() {
  return {
    v: 1, name: 'Untitled',
    source: { kind: 'gen', gen: 'orb', genP: paramDefaults(GENS.orb), mods: {}, seed: 0, transform: paramDefaults(TRANSFORM_DEF) },
    adjust: paramDefaults(ADJUST_DEF),
    layers: [
      makeLayer('ordered', { matrix: 'bayer8', pixel: 3, pal: P('Gold Circuit') }),
      makeLayer('bloom', { threshold: 0.45, radius: 22, intensity: 0.9, tint: '#ffcf6b' }),
      makeLayer('hud', { color: '#f0b03f', opacity: 0.6 }),
    ],
    canvas: { preset: 'auto', w: 1280, h: 800 },
    anim: { loop: 6, tempo: 1 },
  };
}
// Bring any stored/shared document up to the current shape.
function sanitizeDoc(d) {
  const base = defaultDoc();
  if (!d || typeof d !== 'object') return base;
  const out = { ...base, ...d };
  out.source = { ...base.source, ...(d.source || {}) };
  if (!GENS[out.source.gen]) out.source.gen = 'orb';
  out.source.genP = { ...paramDefaults(GENS[out.source.gen]), ...(out.source.genP || {}) };
  out.source.transform = { ...paramDefaults(TRANSFORM_DEF), ...(out.source.transform || {}) };
  out.source.mods ||= {}; out.source.ix ||= {};
  out.adjust = { ...paramDefaults(ADJUST_DEF), ...(d.adjust || {}) };
  out.canvas = { ...base.canvas, ...(d.canvas || {}) };
  out.anim = { ...base.anim, ...(d.anim || {}) }; if (!out.anim.tempo) out.anim.tempo = 1;
  out.layers = (Array.isArray(d.layers) ? d.layers : base.layers).filter((l) => l && EFFECTS[l.type]).map((l) => ({
    id: l.id || uid(), type: l.type, on: l.on !== false, opacity: l.opacity ?? 1, blend: BLEND_MODES.includes(l.blend) ? l.blend : 'normal',
    p: { ...paramDefaults(EFFECTS[l.type]), ...(l.p || {}) }, mods: l.mods || {}, seed: l.seed ?? 0, name: l.name, mask: l.mask, spots: l.spots, ix: l.ix, locked: !!l.locked,
  }));
  return out;
}

// Build the document a template produces (also used for its live thumbnail).
function templateDoc(t, base = App.doc) {
  const useImg = t.src === 'image' && App.media;
  const g = t.src === 'image' ? t.fallback || G('orb', {}) : t.src;
  return {
    ...base,
    // a template starts clean: it keeps your picture and its framing, but not the previous scene's source animation or cursor wiring
    source: useImg ? { ...base.source, kind: 'media', mods: {}, ix: {} } : { ...base.source, kind: 'gen', gen: g.gen, genP: { ...paramDefaults(GENS[g.gen]), ...g.p }, mods: {}, ix: {}, seed: g.seed || 0 },
    adjust: { ...paramDefaults(ADJUST_DEF), ...(t.adjust || {}) },
    layers: t.layers.map((l) => makeLayer(l.type, clone(l.p), { opacity: l.opacity ?? 1, blend: l.blend || 'normal', mods: clone(l.mods || {}), ...(l.spots ? { spots: clone(l.spots) } : null), ...(l.mask ? { mask: clone(l.mask) } : null), ...(l.ix ? { ix: clone(l.ix) } : null), ...(l.area ? { area: { on: true, x: 0.25, y: 0.25, w: 0.5, h: 0.5, feather: 0, invert: false, ...l.area } } : null), ...(l.gp ? { p: { ...clone(l.p), gp: clone(l.gp) } } : null) })),
  };
}
const CAT_DESC = {
  Blend: 'Blend a generator (gradient, plasma, clouds, 3D, patterns…) over your image, using any blend mode.',
  Interactive: 'Live effects you play with the cursor: fluid, light and particles. They react the same way in web embeds.',
  Dither: 'Reduce an image to a few colors with patterns of dots. The classic retro look.',
  Halftone: 'Print-style dots and screens, from newspaper to CMYK comics.',
  Glyph: 'Type on top, or rebuild the image from characters: text overlays, ASCII, Braille, digital rain.',
  Line: 'Turn images into drawings: edges, inks, hatching, contours and engraving.',
  Stylize: 'Painterly and mosaic treatments, blur, bloom and living patterns.',
  Color: 'Recolor with palettes, gradient maps, grading and posterizing.',
  Glitch: 'Digital damage: pixel sorting, JPEG crush, VHS, datamosh and RGB split.',
  Display: 'Screens and monitors: CRT, scanlines, LCD grids, trails and holograms.',
  Distort: 'Bend and fold the image: ripples, twirls, kaleidoscopes and warps.',
  Finish: 'Final touches: grain, vignette, light leaks, rain, HUD frames and bars.',
};

const App = {
  randScope: store.get('randScope', 'all'), sheetTop: null,
  doc: null, sel: 'src', engine: null, mode: store.get('modeV2', null) ? store.get('mode', 'pro') : (store.set('modeV2', 1), store.set('mode', 'pro'), 'pro'),   // everyone starts in Pro once; their choice sticks after that
  time: 0, playing: true, dirty: true, renderedOnce: false,
  media: null,
  view: { fit: true, s: 1, x: 0, y: 0 },
  compare: { on: false, split: 0.5 },
  hist: { past: [], future: [], last: null },
  perf: { fps: 0, frames: 0, t0: performance.now(), ms: 0 },

  init() {
    const canvas = $('#canvas');
    try { this.engine = new Engine(canvas); }
    catch (e) { document.body.innerHTML = `<div style="padding:40px;font-family:sans-serif;color:#ddd;background:#04070d;height:100vh">Phosphor needs WebGL2, which this browser or device does not provide.<br><br><small>${e.message}</small></div>`; return; }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('Graphics context lost — reload the page', 'err', 8000); });
    const theme = store.get('theme', 'midnight');
    document.documentElement.dataset.theme = theme;
    this.boot();
    UI.init();
    this.bindViewport();
    this.bindKeys();
    this.bindDrop();
    addEventListener('resize', () => this.fitIfNeeded());
    // the interface appears in one go once its typeface is there
    Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 400))]).then(() => {
      document.documentElement.classList.add('booted');
      if (!store.get('welcomed', false) && !this.fromLink && !/[?&]stub\b/.test(location.search)) Welcome.open();
    });
    document.fonts?.ready.then(() => { this.engine.atlases.clear(); this.dirty = true; Thumbs.invalidate(); });
    document.addEventListener('visibilitychange', () => { this.hidden = document.hidden; });
    requestAnimationFrame((t) => this.loop(t));
  },

  // Opening: work out the whole document first (share link, or last session and its image, or the first-visit
  // scene) and only then draw. Nothing is shown that is about to be replaced.
  async boot() {
    this.fromLink = /#look=/.test(location.hash);
    this.booting = true;
    const saved = store.get('doc', null), shared = await this.fromHash(), first = !shared && !saved;
    const doc = this.doc = sanitizeDoc(shared || saved || defaultDoc());
    const within = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]).catch(() => null);
    const model = idbGet('model').then((f) => f && this.loadModel(f, true)).catch(() => {});
    if (doc.source.kind === 'gen' && doc.source.gen === 'model') await within(model, 4000);
    await within(this.restoreMedia(), 4000);
    // a look made for a picture gets a picture: the sample photo stands in when there is none
    if (!this.media && (first || doc.source.kind === 'media')) await within(this.loadSample(), 4000);
    if (first && this.media) doc.source.kind = 'media';
    this.booting = false;
    this.setDoc(doc, { silent: true });
    this.hist.last = JSON.stringify(this.doc);
    if (first) { const t = TEMPLATES.find((x) => x.pop === 1); if (t) this.applyTemplate(t); this.commit(); this.hist.past = []; }
    UI.sources(); UI.updateHistory();
    document.documentElement.classList.add('doc-ready');
    if (shared) toast('Loaded shared look');
  },

  // ---------- document ----------
  setDoc(doc, o = {}) {
    this.doc = doc;
    if (!o.keepSel || (this.sel !== 'src' && this.sel !== 'adj' && !doc.layers.find((l) => l.id === this.sel))) this.sel = doc.layers.length ? doc.layers[doc.layers.length - 1].id : 'src';
    if (doc.source.kind === 'media' && !this.media) doc.source.kind = 'gen';
    $('#tlLoop').value = doc.anim.loop;
    this.dirty = true;
    this.fitIfNeeded(true);
    if (!o.silent || UI.ready) { UI.stack(); UI.inspector(); }
    Thumbs.invalidate();
    UI.updateTimeline();
  },
  change(o = {}) {
    this.dirty = true;
    if (o.stack) UI.stack();
    if (o.inspector) UI.inspector();
    if (o.source) Thumbs.invalidate();
    if (o.size) this.fitIfNeeded(true);
    clearTimeout(this._commitT);
    this._pending = true;
    this._commitT = setTimeout(() => this.commit(), o.now ? 0 : 350);
    UI.updateTimeline();
  },
  commit() {
    clearTimeout(this._commitT); this._pending = false;
    const s = JSON.stringify(this.doc);
    if (s === this.hist.last) return;
    if (this.hist.last) this.hist.past.push(this.hist.last);
    if (this.hist.past.length > 120) this.hist.past.shift();
    this.hist.future = [];
    this.hist.last = s;
    store.set('doc', this.doc);
    const ids = this.doc.layers.map((l) => l.id);
    for (const [k, t] of this.engine.persist) if (k.startsWith('main:') && !ids.some((id) => k.includes(id))) { this.engine.G.destroy(t); this.engine.persist.delete(k); }
    UI.updateHistory();
    updateFavicon();
  },
  undo() {
    // only save an edit that is still waiting to be committed. Committing unconditionally would also catch
    // harmless bookkeeping the UI adds while drawing (e.g. empty ix/mask objects) and wipe the redo stack.
    if (this._pending) this.commit();
    if (!this.hist.past.length) return toast('Nothing to undo', 'info', 1200);
    this.hist.future.push(this.hist.last);
    this.hist.last = this.hist.past.pop();
    this.setDoc(sanitizeDoc(JSON.parse(this.hist.last)), { keepSel: true });
    store.set('doc', this.doc); UI.updateHistory();
  },
  redo() {
    if (this._pending) this.commit();
    if (!this.hist.future.length) return toast('Nothing to redo', 'info', 1200);
    this.hist.past.push(this.hist.last);
    this.hist.last = this.hist.future.pop();
    this.setDoc(sanitizeDoc(JSON.parse(this.hist.last)), { keepSel: true });
    store.set('doc', this.doc); UI.updateHistory();
  },

  layer(id) { return this.doc.layers.find((l) => l.id === id); },
  selected() { return this.layer(this.sel); },
  select(id) { this.sel = id; UI.stack(); UI.inspector(); this.updateHover(this.pointer); if (innerWidth <= 900) UI.mobile('stack'); },
  addLayer(type, p = {}, o = {}) {
    // one of each effect keeps stacks readable: re-adding just selects the existing one
    const ex = this.doc.layers.find((l) => l.type === type);
    if (ex) { this.select(ex.id); toast(`${EFFECTS[type].name} is already in your stack. Selected it.`, 'info', 1800); return ex; }
    const L = makeLayer(type, p);
    const cur = this.doc.layers.findIndex((l) => l.id === this.sel);
    const at = o.index ?? (cur >= 0 ? cur + 1 : this.doc.layers.length);
    this.doc.layers.splice(at, 0, L);
    this.sel = L.id; this.justAdded = L.id;
    this.change({ stack: true, inspector: true, now: true });
    return L;
  },
  removeLayer(id) {
    const i = this.doc.layers.findIndex((l) => l.id === id);
    if (i < 0) return;
    const [L] = this.doc.layers.splice(i, 1);
    this.engine.persist.forEach((t, k) => { if (k.includes(L.id)) { this.engine.G.destroy(t); this.engine.persist.delete(k); } });
    const n = this.doc.layers[Math.min(i, this.doc.layers.length - 1)];
    this.sel = n ? n.id : 'src';
    this.change({ stack: true, inspector: true, now: true });
    toast(`Removed ${EFFECTS[L.type].name} · ⌘Z to undo`, 'info');
  },
  duplicateLayer(id) {
    const i = this.doc.layers.findIndex((l) => l.id === id);
    if (i < 0) return;
    const c = clone(this.doc.layers[i]); c.id = uid();
    this.doc.layers.splice(i + 1, 0, c); this.sel = c.id;
    this.change({ stack: true, inspector: true, now: true });
  },
  moveLayer(id, to) {
    const i = this.doc.layers.findIndex((l) => l.id === id);
    if (i < 0) return;
    to = clamp(to, 0, this.doc.layers.length - 1);
    if (to === i) return;
    const [L] = this.doc.layers.splice(i, 1);
    this.doc.layers.splice(to, 0, L);
    this.change({ stack: true, now: true });
  },
  setMode(m) {
    this.mode = m === 'pro' ? 'pro' : 'simple'; store.set('mode', this.mode);
    UI.syncMode(); UI.inspector(); UI.stack(); UI.effects();
    toast(this.mode === 'pro' ? 'Pro mode: stack several different effects, with blend modes, masks and animation' : 'Simple mode: a single effect (picking another swaps it), essential settings only', 'info', 2600);
  },
  replaceLayer(id, type) {
    const i = this.doc.layers.findIndex((l) => l.id === id); if (i < 0) return;
    const old = this.doc.layers[i], L = makeLayer(type);
    L.opacity = old.opacity; L.blend = old.blend;
    this.doc.layers.splice(i, 1, L); this.sel = L.id; this.justAdded = L.id;
    this.change({ stack: true, inspector: true, now: true });
  },
  // add a recipe's layers on top, skipping effects already in the stack (one of each)
  mergeLayers(layers) {
    const have = new Set(this.doc.layers.map((l) => l.type));
    const add = layers.filter((l) => !have.has(l.type)).map((l) => ({ ...clone(l), id: uid() }));
    if (!add.length) return toast('Those effects are already in your stack', 'info', 1800);
    this.doc.layers.push(...add); this.sel = add[add.length - 1].id; this.justAdded = this.sel;
    if (this.mode !== 'pro' && this.doc.layers.length > 1) this.setMode('pro');
    this.change({ stack: true, inspector: true, now: true });
    toast(`Added ${add.map((l) => EFFECTS[l.type].name).join(', ')}`, 'info', 2000);
  },
  // Effects-tab click: Pro adds on top of the stack, Simple swaps the selected effect.
  pickEffect(type) {
    const ex = this.doc.layers.find((l) => l.type === type);
    if (ex) { this.select(ex.id); return; }
    if (this.mode === 'pro' || !this.doc.layers.length) { this.addLayer(type); toast(`Added ${EFFECTS[type].name}`, 'info', 1400); return; }
    const i = Math.max(0, this.doc.layers.findIndex((l) => l.id === this.sel));
    const idx = this.doc.layers[i] ? i : this.doc.layers.length - 1;
    const old = this.doc.layers[idx];
    const L = makeLayer(type);
    this.doc.layers.splice(idx, 1, L); this.sel = L.id;
    this.change({ stack: true, inspector: true, now: true });
    toast(`Swapped ${EFFECTS[old.type].name} for ${EFFECTS[type].name}`, 'info', 1600);
  },
  applyTemplate(t) {
    const d = templateDoc(t);
    Object.assign(this.doc, { source: d.source, adjust: d.adjust, layers: d.layers });
    this.doc.canvas = { ...this.doc.canvas, preset: t.canvas || (t.src === 'image' && this.media ? 'auto' : this.doc.canvas.preset === 'custom' ? 'auto' : this.doc.canvas.preset) };
    this.doc.anim.loop = t.loop || 6; $('#tlLoop').value = this.doc.anim.loop;
    this.time = 0; // every template starts from the top of its loop (so intros like assembling particles play in full)
    // open the template on its signature effect (not a finishing layer like Bloom or Grain); if it only has finishing touches, open its source
    const sig = d.layers.find((l) => EFFECTS[l.type] && EFFECTS[l.type].cat !== 'Finish' && l.type !== 'genlayer');
    this.sel = sig ? sig.id : 'src';
    // the file name follows the template, unless the user has typed their own
    if (!this.doc.name || this.doc.nameAuto || /^untitled$/i.test(this.doc.name)) { this.doc.name = t.n; this.doc.nameAuto = true; }
    this.currentTemplate = t.id; this.currentLook = null;
    if (t.anim) this.setPlaying(true);
    this.change({ stack: true, inspector: true, source: true, size: true, now: true });
    UI.markTemplate(t.id); UI.markLook(null); UI.sources();
    if (t.src === 'image' && !this.media) toast('Showing a stand-in. Drop your own image to use it with this template.', 'info', 3600);
  },
  applyLook(look) {
    this.doc.layers = look.layers.map((l) => makeLayer(l.type, clone(l.p), { opacity: l.opacity ?? 1, blend: l.blend || 'normal', mods: clone(l.mods || {}), ...(l.mask ? { mask: clone(l.mask) } : null), ...(l.spots ? { spots: clone(l.spots) } : null), ...(l.ix ? { ix: clone(l.ix) } : null) }));
    if (look.adjust) this.doc.adjust = { ...paramDefaults(ADJUST_DEF), ...look.adjust };
    this.sel = this.doc.layers.length ? this.doc.layers[this.doc.layers.length - 1].id : 'src';
    this.currentLook = look.id;
    this.change({ stack: true, inspector: true, now: true });
    UI.markLook(look.id);
  },
  // Randomize never lands on a blank, single-color result: it checks a tiny preview and re-rolls (up to 6 tries).
  randomize(kind = 'all') {
    const before = JSON.stringify(this.doc), sel = this.sel;
    for (let attempt = 0; attempt < 6; attempt++) {
      if (attempt) { this.doc = sanitizeDoc(JSON.parse(before)); this.sel = sel; }
      this.randomizeOnce(kind);
      if (!this.looksFlat()) break;
    }
    this.currentLook = null; this.currentTemplate = null; UI.markLook(null); UI.markTemplate(null);
    this.change({ stack: true, inspector: true, source: true, size: true, now: true });
    if (this.view.fit) requestAnimationFrame(() => this.fit());
  },
  looksFlat() {
    const E = this.engine, ns = E.ns;
    try {
      E.ns = 'thumb';
      const px = E.renderPixels(this.doc, { w: 64, h: 40, scale: 0.05, phase: 0.3, time: this.time });
      let sd = 0;
      for (let c = 0; c < 3; c++) { let s1 = 0, s2 = 0; for (let i = c; i < px.length; i += 4) { s1 += px[i]; s2 += px[i] * px[i]; } const n = px.length / 4, m = s1 / n; sd += Math.sqrt(Math.max(0, s2 / n - m * m)); }
      return sd < 6;
    } catch { return false; } finally { E.clearPersist('thumb'); E.ns = ns; }
  },
  // swapping a photo for a generator: keep the canvas the photo had (a generator in auto size is 1280×800, which changes the shape and looks like a shrink)
  keepCanvasForGen() {
    if (this.doc.source.kind === 'media' && this.doc.canvas.preset === 'auto') { const [w, h] = this.docSize(); this.doc.canvas = { ...this.doc.canvas, preset: 'custom', w, h }; }
  },
  randomizeOnce(kind) {
    const r = rng((Math.random() * 1e9) | 0);
    const free = (L) => !L.locked;
    // Everything keeps your photo; Roll the dice swaps in a random generator as well (your photo stays loaded: Source → Use image brings it back)
    if (kind === 'dice' || (kind === 'all' && !(this.media && this.doc.source.kind === 'media'))) {
      this.keepCanvasForGen();
      const gid = r.pick(Object.keys(GENS).filter((g) => g !== 'solid' && g !== 'text'));
      this.doc.source.kind = 'gen'; this.doc.source.gen = gid; this.doc.source.genP = randomLayerParams(GENS[gid], paramDefaults(GENS[gid]), r, 'full'); this.doc.source.seed = r.int(0, 999); this.doc.source.mods = {};
      if (r() < 0.5) { this.doc.adjust = paramDefaults(ADJUST_DEF); this.doc.adjust.contrast = r.range(0, 0.35); }
      this.change({ source: true });
    }
    if (kind === 'all' || kind === 'dice' || kind === 'effects') {
      const keep = this.doc.layers.map((l, i) => [l, i]).filter(([l]) => l.locked);
      const fresh = randomStack(r);
      keep.forEach(([l, i]) => fresh.splice(Math.min(i, fresh.length), 0, l));
      this.doc.layers = fresh; this.sel = fresh[fresh.length - 1].id;
      if (keep.length) toast(`Kept ${keep.length} locked layer${keep.length > 1 ? 's' : ''}`, 'info', 1600);
    }
    else if (kind === 'colors') {
      for (const L of this.doc.layers.filter(free)) for (const p of EFFECTS[L.type].params) {
        if (p.t === 'palette') L.p[p.k] = randomPalette(clamp((L.p[p.k] || p.def).length, 2, 8), r);
        if (p.t === 'color') L.p[p.k] = randomColorLike(L.p[p.k] || p.def, r);
      }
    } else if (kind === 'params') {
      for (const L of this.doc.layers.filter(free)) { const def = EFFECTS[L.type]; const keep = Object.fromEntries(def.params.filter((p) => p.t === 'palette' || p.t === 'color').map((p) => [p.k, L.p[p.k]])); L.p = { ...randomLayerParams(def, L.p, r, 'full'), ...keep }; }
    } else if (kind === 'layer') {
      const L = this.selected();
      if (L) L.p = randomLayerParams(EFFECTS[L.type], L.p, r, 'full');
      else if (this.sel === 'src' && this.doc.source.kind === 'gen') { const def = GENS[this.doc.source.gen]; this.doc.source.genP = randomLayerParams(def, this.doc.source.genP, r, 'full'); this.change({ source: true }); }
    } else if (kind === 'source') {
      this.keepCanvasForGen();
      const gid = r.pick(Object.keys(GENS).filter((g) => g !== 'solid' && g !== 'text'));
      this.doc.source.kind = 'gen'; this.doc.source.gen = gid; this.doc.source.genP = randomLayerParams(GENS[gid], paramDefaults(GENS[gid]), r, 'full'); this.doc.source.seed = r.int(0, 999);
      this.change({ source: true });
    }
  },
  mutate() {
    const r = rng((Math.random() * 1e9) | 0);
    for (const L of this.doc.layers) if (!L.locked) L.p = randomLayerParams(EFFECTS[L.type], L.p, r, 'mutate');
    if (this.doc.source.kind === 'gen') { this.doc.source.genP = randomLayerParams(GENS[this.doc.source.gen], this.doc.source.genP, r, 'mutate'); Thumbs.invalidate(); }
    this.change({ inspector: true, now: true });
  },
  setGen(id) {
    const s = this.doc.source;
    this._genMemo ||= {};
    if (s.kind === 'gen') this._genMemo[s.gen] = s.genP;
    s.kind = 'gen'; s.gen = id; s.genP = this._genMemo[id] || paramDefaults(GENS[id]); s.mods = {};
    this.sel = 'src';
    this.change({ stack: true, inspector: true, source: true, size: true, now: true });
  },

  // ---------- size & animation ----------
  docSize() {
    const c = this.doc.canvas;
    if (c.preset === 'custom') return [clamp(Math.round(c.w), 16, 8192), clamp(Math.round(c.h), 16, 8192)];
    if (CANVAS_SIZES[c.preset]) return CANVAS_SIZES[c.preset];
    if (this.media && this.doc.source.kind === 'media') {
      const { w, h } = this.media, m = 2048, k = Math.min(1, m / Math.max(w, h));
      return [Math.max(16, Math.round(w * k)), Math.max(16, Math.round(h * k))];
    }
    return [1280, 800];
  },
  animated() {
    const d = this.doc;
    if (this.media && d.source.kind === 'media' && this.media.kind !== 'image') return true;
    if (d.source.kind !== 'media' && (GEN_ANIMATED(d.source.gen, d.source.genP) || layerHasMods({ mods: d.source.mods }) || layerHasIx(d.source))) return true;
    return d.layers.some((L) => L.on && (layerHasMods(L) || layerHasIx(L) || layerHasMods({ mods: L.gmods }) || layerHasIx({ ix: L.gix }) || (EFFECTS[L.type].animated && EFFECTS[L.type].animated(L.p))));
  },
  setInteracting(v) { this.interacting = v; if (!v && this.draft) this.dirty = true; },
  setPlaying(v) { this.playing = v; UI.updateTimeline(); this.dirty = true; if (this.media?.el?.play && this.media.kind === 'video') v ? this.media.el.play() : this.media.el.pause(); },

  // ---------- render loop ----------
  loop(ts) {
    requestAnimationFrame((t) => this.loop(t));
    if (!this.doc || this.booting || this.hidden) { this.lastTs = ts; return; }
    const dt = Math.min(0.1, ((ts - (this.lastTs || ts)) / 1000));
    this.lastTs = ts;
    const loopLen = this.doc.anim.loop;
    const anim = this.animated();
    if (this.time >= loopLen) this.time %= loopLen;
    this.tickHover(); this.tickIX(dt);
    // cursor-driven scenes redraw while the pointer is over them (or still settling)
    if (docUsesCursor(this.doc) && (IX.hover > 0.002 || IX.click > 0.01 || IX.speed > 0.01)) this.dirty = true;
    if (anim && this.playing && !this.scrubbing) { this.time = (this.time + dt * (this.doc.anim.tempo || 1)) % loopLen; this.dirty = true; }
    if (this.media && this.doc.source.kind === 'media' && this.media.kind !== 'image') this.dirty = true;
    // shaders for the live view are still compiling in the background: keep the last picture, try again next frame
    if (this.mainWait && !this.engine.G.allDone(this.mainWait)) { this.dirty = true; }
    else if (this.dirty) {
      this.dirty = false;
      this.renderMain();
      if (!this.mainWait) { this.perf.frames++; Thumbs.pump(this.perf.ms > 12 ? 2 : 5); }
    } else Thumbs.pump(12);
    if (ts - this.perf.t0 > 500) { this.perf.fps = (this.perf.frames * 1000) / (ts - this.perf.t0); this.perf.frames = 0; this.perf.t0 = ts; UI.updatePerf(anim); }
    UI.updateTimeline(true);
  },
  renderMain() {
    let [w, h] = this.docSize();
    const E = this.engine; E.ns = 'main';
    // While a slider is held on a heavy stack, render a lighter preview so dragging stays fluid.
    let k = 1;
    if (this.interacting && (this.fullMs || 0) > 40) k = clamp(Math.sqrt(40 / this.fullMs), 0.35, 0.85);
    const o = { w: Math.max(8, Math.round(w * k)), h: Math.max(8, Math.round(h * k)), scale: k, phase: this.time / this.doc.anim.loop, time: this.time };
    this.draft = k < 1;
    if (this.media?.kind === 'frames') this.updateFrames();
    // async: a shader that is still compiling doesn't stall the page; the frame is skipped and retried (see loop)
    let wait = null;
    try {
      E.G.async = true;
      if (this.compare.on) {
        const before = E.render(this.doc, { ...o, upto: 0 }), w1 = E.discarded ? E.lastWait : [];
        const after = E.render(this.doc, o), w2 = E.discarded ? E.lastWait : [];
        const sp = E.G.program('__split', FRAG_SPLIT);
        if (w1.length || w2.length || !sp.prog) wait = [...w1, ...w2, ...(sp.prog ? [] : [E.G.programs.get('__split')])];
        else {
          const c = E.G.canvas; if (c.width !== o.w || c.height !== o.h) { c.width = o.w; c.height = o.h; }
          E.G.draw(sp, { uA: before, uSrc: after, uSplit: this.compare.split }, null);
        }
        E.G.release(before); E.G.release(after);
      } else { E.render(this.doc, { ...o, toCanvas: true }); if (E.discarded) wait = E.lastWait; }
    } catch (e) { console.error(e); }
    finally { E.G.async = false; }
    this.mainWait = wait && wait.length ? wait : null;
    if (this.mainWait) this.dirty = true;
    else {
      this.perf.ms = E.lastStats.ms;
      if (!this.draft) this.fullMs = this.perf.ms;
      if (!this.shown) { this.shown = true; document.documentElement.classList.add('ready'); }   // first finished picture: fade it in
    }
    if (!this.renderedOnce) { this.renderedOnce = true; this.fitIfNeeded(true); }
    const st = $('#stage'); if (st._w !== w || st._h !== h) { st._w = w; st._h = h; this.applyView(); $('#chipSize').textContent = `${w} × ${h}`; }
  },

  // ---------- viewport ----------
  fitIfNeeded(force) { if (this.view.fit || force) { this.view.fit = true; this.fit(); } },
  fit() {
    const vp = $('#viewport').getBoundingClientRect();
    const [w, h] = this.docSize();
    const pad = innerWidth <= 900 ? 16 : 56;
    // on phones an open sheet covers the lower part of the viewport: fit into what's left above it
    let vh = vp.height;
    const sheet = innerWidth <= 900 && this.sheetTop != null;
    if (sheet) vh = clamp(this.sheetTop - vp.top, 90, vp.height);   // follows the sheet every frame while it moves
    const top = sheet ? 44 : 0;                                       // clear of the canvas chips at the top
    const s = Math.min((vp.width - pad * 2) / w, (vh - top - pad * 2 - (sheet ? 0 : 30)) / h, 4);
    this.view = { fit: true, s, x: (vp.width - w * s) / 2, y: top + (vh - top - h * s) / 2 };
    this.applyView();
  },
  zoomAt(s, cx, cy) {
    const v = this.view; s = clamp(s, 0.05, 32);
    v.x = cx - ((cx - v.x) * s) / v.s; v.y = cy - ((cy - v.y) * s) / v.s; v.s = s; v.fit = false;
    this.applyView();
  },
  zoomStep(dir) { const vp = $('#viewport').getBoundingClientRect(); const steps = [0.05, 0.1, 0.125, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32]; const s = this.view.s; const n = dir > 0 ? steps.find((x) => x > s * 1.01) || 32 : [...steps].reverse().find((x) => x < s * 0.99) || 0.05; this.zoomAt(n, vp.width / 2, vp.height / 2); },
  zoom100() { const vp = $('#viewport').getBoundingClientRect(); const [w, h] = this.docSize(); this.view = { fit: false, s: 1, x: Math.round((vp.width - w) / 2), y: Math.round((vp.height - h) / 2) }; this.applyView(); },
  applyView() {
    const [w, h] = this.docSize(), v = this.view, st = $('#stage');
    // never let the picture slide out of sight: keep at least 120px (or half of it, if smaller) inside the viewport
    const vr = $('#viewport').getBoundingClientRect();
    if (vr.width > 0) {
      const iw = w * v.s, ih = h * v.s, mx = Math.min(120, iw / 2), my = Math.min(120, ih / 2);
      v.x = clamp(v.x, mx - iw, vr.width - mx); v.y = clamp(v.y, my - ih, vr.height - my);
    }
    st.style.width = w + 'px'; st.style.height = h + 'px';
    st.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.s})`;
    st.classList.toggle('pixelated', v.s >= 1);
    $$('.hud-corner', st).forEach((c) => (c.style.transform = `scale(${1 / v.s})`));
    $$('.area-box', st).forEach((b) => { b.style.borderWidth = 1.5 / v.s + 'px'; const t = b.firstChild; if (t) { t.style.transformOrigin = '0 100%'; t.style.transform = `translateY(-100%) scale(${1 / v.s})`; } });
    UI._placeHandle && $('#stage .pt-handle') && UI._placeHandle();
    $('#zoomVal').textContent = Math.round(v.s * 100) + '%';
    const cl = $('#compareLine'); cl.style.left = this.compare.split * 100 + '%'; cl.style.transform = `scaleX(${1 / v.s})`;
    // the line is already counter-scaled sideways; its labels and knob only need the vertical counter-scale (or they stretch)
    $$('span, .compare-knob', cl).forEach((e) => (e.style.transform = `scale(1, ${1 / v.s})`));
  },
  bindViewport() {
    const vp = $('#viewport');
    vp.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) this.zoomAt(this.view.s * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else { this.view.x -= e.deltaX; this.view.y -= e.deltaY; this.view.fit = false; this.applyView(); }
    }, { passive: false });
    let pan = null; const ptrs = new Map();
    vp.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.vp-chips, .vp-zoom, .compare-line, .toast')) return;
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pan = { pinch: Math.hypot(a.x - b.x, a.y - b.y), s: this.view.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; return; }
      // left-drag on the picture: paints reveal windows (brush) or stirs live effects instead of moving the canvas.
      // Space-drag, middle-drag, two fingers, or dragging outside the picture still pans.
      const u = this.docPoint(e), forcePan = e.button === 1 || this.spaceDown;
      if (!forcePan && e.button === 0 && u.inside && this.spotLayer()) {
        const S = this.spotLayer().spots, [w, h] = this.docSize(), mn = Math.min(w, h);
        const erase = (S.list || []).some((sp) => Math.hypot((sp.x - u.x) * w, (sp.y - u.y) * h) < sp.r * mn);
        pan = { brush: true, erase, last: null, moved: false };
        capturePointer(vp, e); this.spotBrush(u, pan); return;
      }
      const AL = this.selected();
      if (!forcePan && e.button === 0 && u.inside && AL?.area?.on && !AL.spots?.on) { pan = { area: true, x0: u.x, y0: u.y, moved: false }; capturePointer(vp, e); return; }
      if (!forcePan && e.button === 0 && u.inside && docUsesCursor(this.doc)) { pan = { stir: true, moved: false }; capturePointer(vp, e); return; }
      if (forcePan || e.pointerType === 'touch' || e.button === 0) {
        pan = { x: e.clientX, y: e.clientY, vx: this.view.x, vy: this.view.y, moved: false };
        capturePointer(vp, e); vp.classList.add('panning');
      }
    });
    vp.addEventListener('pointermove', (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!pan) return;
      if (pan.brush) { pan.moved = true; this.spotBrush(this.docPoint(e), pan); return; }
      if (pan.stir) { pan.moved = true; return; }
      if (pan.area) {
        const u = this.docPoint(e), A = this.selected()?.area; if (!A) return;
        const x = clamp(u.x), y = clamp(u.y);
        if (Math.abs(x - pan.x0) + Math.abs(y - pan.y0) > 0.01) pan.moved = true;
        if (pan.moved) { A.x = Math.min(x, pan.x0); A.y = Math.min(y, pan.y0); A.w = Math.max(0.01, Math.abs(x - pan.x0)); A.h = Math.max(0.01, Math.abs(y - pan.y0)); this.dirty = true; UI.handles(); }
        return;
      }
      if (pan.pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const r = vp.getBoundingClientRect(); this.zoomAt(pan.s * Math.hypot(a.x - b.x, a.y - b.y) / pan.pinch, pan.cx - r.left, pan.cy - r.top); return; }
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) pan.moved = true;
      if (pan.moved) { this.view.x = pan.vx + dx; this.view.y = pan.vy + dy; this.view.fit = false; this.applyView(); }
    });
    const end = (e) => {
      // a click without dragging places/removes a reveal window on the selected layer
      if (pan && !pan.moved && !pan.pinch && e.button === 0 && !this.spaceDown && e.type === 'pointerup') { const u = this.docPoint(e); if (u.inside) { IX.click = 1; IX.clicks = (IX.clicks || 0) + 1; this.dirty = true; if (!pan.brush) this.canvasClick(u); } }
      if (pan?.brush || (pan?.area && pan.moved)) this.change({ inspector: true });
      ptrs.delete(e.pointerId); if (ptrs.size < 2 && pan?.pinch) pan = null; if (ptrs.size === 0) { pan = null; vp.classList.remove('panning'); }
    };
    vp.addEventListener('pointermove', (e) => { const u = this.docPoint(e); this.pointer = u; this.updateHover(u); });
    vp.addEventListener('pointerleave', () => { this.pointer = null; this.updateHover(null); });
    vp.addEventListener('contextmenu', (e) => { if (e.target.closest('.vp-chips, .vp-zoom, .toast')) return; e.preventDefault(); UI.canvasMenu(e, this.docPoint(e)); });
    vp.addEventListener('pointerup', end); vp.addEventListener('pointercancel', end);
    vp.addEventListener('dblclick', (e) => { if (e.target.closest('.vp-chips, .vp-zoom')) return; if (this.view.fit) { const r = vp.getBoundingClientRect(); this.zoomAt(1, e.clientX - r.left, e.clientY - r.top); } else this.fit(); });
    // compare divider
    const cl = $('#compareLine');
    cl.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); capturePointer(cl, e);
      cl.onpointermove = (ev) => { const r = $('#stage').getBoundingClientRect(); this.compare.split = clamp((ev.clientX - r.left) / r.width, 0, 1); this.applyView(); this.dirty = true; };
      cl.onpointerup = () => (cl.onpointermove = null);
    });
    new ResizeObserver(() => this.fitIfNeeded()).observe(vp);
  },
  // pointer → document coordinates (0..1, top-down)
  docPoint(e) {
    const r = $('#stage').getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1, cx: e.clientX, cy: e.clientY };
  },
  spotLayer() { const L = this.selected(); return L && L.spots && L.spots.on ? L : null; },
  // editor drives the interaction sources from the pointer over the canvas
  feedIX(u) {
    const now = performance.now();
    if (u && u.inside) {
      const tx = u.x * 2 - 1, ty = u.y * 2 - 1;
      if (this._ixLast) { const dt = Math.max(8, now - this._ixLast.t); this._ixSpeedT = clamp(Math.hypot(tx - this._ixLast.x, ty - this._ixLast.y) / dt * 60, 0, 1); }
      this._ixLast = { x: tx, y: ty, t: now };
      this._ixT = { mouseX: tx, mouseY: ty, hover: 1, proximity: clamp(1 - Math.hypot(tx, ty) / 1.2) };
    } else this._ixT = { ...(this._ixT || {}), hover: 0 };
  },
  tickIX(dt) {
    const T = this._ixT; if (!T) return;
    const k = 1 - Math.exp(-dt * 14);
    for (const key of ['mouseX', 'mouseY', 'proximity']) if (T[key] != null) IX[key] += (T[key] - IX[key]) * k;
    IX.hover += ((T.hover || 0) - IX.hover) * (1 - Math.exp(-dt * 6));
    IX.speed = Math.max((this._ixSpeedT || 0), IX.speed * Math.exp(-dt * 3)); this._ixSpeedT = 0;
    IX.click *= Math.exp(-dt * 4);
  },
  updateHover(u) {
    this.feedIX(u);
    const L = this.spotLayer();
    $('#viewport').classList.toggle('spot-mode', !!L);
    // follow lenses work like in a web embed: on every layer that has one, not just the selected
    const anyFollow = this.doc.layers.some((x) => x.on && x.spots?.on && x.spots.follow);
    if (!anyFollow) { if (this.engine.hoverSpot) { this.engine.hoverSpot = null; this.dirty = true; } return; }
    const hv = (this.engine.hoverSpot ||= { id: '*', x: u?.x ?? 0.5, y: u?.y ?? 0.5, s: 0, tx: 0.5, ty: 0.5, ts: 0 });
    hv.id = '*';
    if (u && u.inside) { hv.tx = u.x; hv.ty = u.y; hv.ts = 1; } else hv.ts = 0;
    this.dirty = true;
  },
  tickHover() {
    const hv = this.engine.hoverSpot; if (!hv) return;
    const k = 0.18, dx = hv.tx - hv.x, dy = hv.ty - hv.y, ds = hv.ts - hv.s;
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(ds) < 0.0005) return;
    hv.x += dx * k; hv.y += dy * k; hv.s += ds * 0.2; this.dirty = true;
  },
  canvasClick(u) {
    const L = this.spotLayer(); if (!L) return;
    const S = L.spots, list = (S.list ||= []);
    const [w, h] = this.docSize(), mn = Math.min(w, h);
    const hit = list.findIndex((s) => Math.hypot((s.x - u.x) * w, (s.y - u.y) * h) < s.r * mn);
    if (hit >= 0) list.splice(hit, 1);
    else if (list.length >= 48) return toast('Up to 48 windows per effect', 'info');
    else list.push({ x: +u.x.toFixed(4), y: +u.y.toFixed(4), r: S.radius });
    this.change({ inspector: true });
  },
  // brush: a drag lays reveal windows along the path (or erases them when the stroke starts on one)
  spotBrush(u, st) {
    const L = this.spotLayer(); if (!L || !u) return;
    const S = L.spots, list = (S.list ||= []), [w, h] = this.docSize(), mn = Math.min(w, h);
    const px = (a, b) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h);
    if (st.erase) {
      const n = list.length; S.list = list.filter((sp) => px(sp, u) >= sp.r * mn); if (S.list.length !== n) this.dirty = true;
      return;
    }
    const gap = S.radius * mn * 0.75;
    if (st.last && px(st.last, u) < gap) return;
    if (list.length >= 48) { if (!st.warned) { st.warned = true; toast('That’s the 48-window limit for one effect', 'info', 1800); } return; }
    list.push({ x: +clamp(u.x).toFixed(4), y: +clamp(u.y).toFixed(4), r: S.radius });
    st.last = u; this.dirty = true;
  },
  toggleCompare() { this.compare.on = !this.compare.on; $('#compareLine').hidden = !this.compare.on; $('#btnCompare').classList.toggle('on', this.compare.on); this.applyView(); this.dirty = true; },
  toggleFocus() { $('#app').classList.toggle('focus'); setTimeout(() => this.fitIfNeeded(true), 30); $('#btnFull').classList.toggle('on', $('#app').classList.contains('focus')); },

  // ---------- media ----------
  bindDrop() {
    let depth = 0;
    const ov = $('#dropOverlay');
    addEventListener('dragenter', (e) => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; depth++; ov.classList.add('on'); e.preventDefault(); });
    addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
    addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) ov.classList.remove('on'); });
    addEventListener('drop', (e) => { e.preventDefault(); depth = 0; ov.classList.remove('on'); const f = e.dataTransfer?.files?.[0]; if (f) this.loadFile(f); });
    addEventListener('paste', (e) => {
      if (e.target.closest?.('input, textarea')) return;
      const f = [...(e.clipboardData?.files || [])].find((x) => /^image|^video/.test(x.type));
      if (f) { e.preventDefault(); this.loadFile(f); }
    });
    $('#fileInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.loadFile(f); e.target.value = ''; });
    $('#modelInput').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.loadModel(f); e.target.value = ''; });
    $('#jsonInput').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(await f.text()); if (d.layers || d.doc) { if (d.model) { unpackModel(d.model); Thumbs.invalidate(); } this.setDoc(sanitizeDoc(d.doc || d)); this.change({ now: true }); toast('Project loaded'); } } catch { toast('That file is not a Phosphor project', 'err'); } });
  },
  async loadFile(file) {
    if (/\.(glb|obj|stl)$/i.test(file.name || '')) return this.loadModel(file);
    if (/^video\//.test(file.type)) return this.loadVideo(URL.createObjectURL(file), file.name);
    if (!/^image\//.test(file.type)) return toast('Drop an image or a video', 'err');
    if (file.type === 'image/gif' && 'ImageDecoder' in window) { const ok = await this.loadGif(file); if (ok) return; }
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      this.setMedia({ kind: 'image', el: bmp, name: file.name, w: bmp.width, h: bmp.height, size: file.size });
      if (!this._restoring) idbPut('media', file).catch(() => {});
    } catch { toast('Could not read that image', 'err'); }
  },
  // 3D models become the source through the 3D Model generator (and are remembered like images)
  async loadModel(file, silent) {
    try {
      const m = await parseModelFile(file);
      setModel(m, file.name, true);
      if (!silent) {
        idbPut('model', file).catch(() => {});
        const s = this.doc.source; if (s.kind !== 'gen' || s.gen !== 'model') this.setGen('model');
        this.change({ source: true, inspector: true, stack: true, now: true });
        toast(`Loaded ${file.name} · ${(m.idx.length / 3).toLocaleString()} triangles`);
      } else this.dirty = true;
      Thumbs.invalidate();
    } catch (e) { if (!silent) toast(e.message || 'Could not read that model', 'err', 5000); }
  },
  async loadGif(file) {
    try {
      const dec = new ImageDecoder({ data: await file.arrayBuffer(), type: 'image/gif' });
      await dec.tracks.ready;
      const n = dec.tracks.selectedTrack.frameCount;
      if (n <= 1) return false;
      const frames = []; let total = 0;
      for (let i = 0; i < Math.min(n, 400); i++) { const { image } = await dec.decode({ frameIndex: i }); const d = (image.duration || 100000) / 1e6; frames.push({ bmp: await createImageBitmap(image), t: total, d }); total += d; image.close(); }
      this.setMedia({ kind: 'frames', el: frames[0].bmp, frames, total, name: file.name, w: frames[0].bmp.width, h: frames[0].bmp.height, size: file.size });
      if (!this._restoring) toast(`Animated GIF · ${frames.length} frames`);
      return true;
    } catch (e) { console.warn(e); return false; }
  },
  updateFrames() {
    const m = this.media; const t = (performance.now() / 1000) % m.total;
    let f = m.frames[0]; for (const fr of m.frames) if (fr.t <= t) f = fr;
    if (f !== m.cur) { m.cur = f; this.engine.G.uploadSource(this.engine.srcTex, f.bmp); }
  },
  loadVideo(url, name, stream) {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.crossOrigin = 'anonymous';
    if (stream) v.srcObject = stream; else v.src = url;
    v.addEventListener('loadeddata', () => {
      this.setMedia({ kind: stream ? 'webcam' : 'video', el: v, name, w: v.videoWidth, h: v.videoHeight, stream, url });
      v.play().catch(() => {});
    }, { once: true });
    v.addEventListener('error', () => toast('Could not play that video', 'err'), { once: true });
    v.load?.();
  },
  async startWebcam() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      this.loadVideo(null, 'Webcam', s);
    } catch (e) { toast(e.name === 'NotAllowedError' ? 'Camera permission was denied' : 'No camera available', 'err'); }
  },
  setMedia(m) {
    this.clearMedia(true);
    this.media = m;
    this.engine.setMedia(m.el, m.kind === 'frames' ? 'image' : m.kind);
    if (this.booting) return;   // opening: the saved document already knows how to use it (framing, canvas size)
    this.doc.source.kind = 'media';
    this.doc.source.transform = { ...this.doc.source.transform, zoom: 1, x: 0, y: 0, rot: 0 };
    if (this.doc.canvas.preset === 'custom') this.doc.canvas.preset = 'auto';
    this.view.fit = true;
    this.change({ stack: true, inspector: true, source: true, size: true, now: true });
    UI.sources();
  },
  clearMedia(silent) {
    const m = this.media;
    if (!m) return;
    if (m.stream) m.stream.getTracks().forEach((t) => t.stop());
    if (m.url) URL.revokeObjectURL(m.url);
    if (m.el?.pause) m.el.pause();
    this.media = null;
    this.engine.setMedia(null);
    if (!silent) { this.doc.source.kind = 'gen'; idbDel('media').catch(() => {}); this.change({ stack: true, inspector: true, source: true, size: true, now: true }); UI.sources(); }
  },
  async restoreMedia() {
    if (store.get('docHadMedia', false) === false) return false;
    this._restoring = true;
    try { const f = await idbGet('media'); if (f) await this.loadFile(f); } catch {} finally { this._restoring = false; }
    return !!this.media;
  },
  // no id: the first sample on first run, then each click of "Sample" moves on to the next one
  async loadSample(id) {
    const cur = SAMPLE_IMAGES.findIndex((s) => this.media?.name?.startsWith(s.name + ' (sample)'));
    const smp = SAMPLE_IMAGES.find((s) => s.id === id) || SAMPLE_IMAGES[cur >= 0 ? (cur + 1) % SAMPLE_IMAGES.length : 0];
    const blob = await (await fetch(smp.src)).blob();
    await this.loadFile(new File([blob], smp.name + ' (sample).webp', { type: blob.type || 'image/webp' }));
  },
  sourcePixels() {
    const E = this.engine; E.ns = 'probe';
    const [w, h] = this.docSize(), k = 200 / Math.max(w, h);
    return E.renderPixels({ ...this.doc, layers: [] }, { w: Math.max(8, Math.round(w * k)), h: Math.max(8, Math.round(h * k)), scale: k, phase: this.time / this.doc.anim.loop });
  },
  currentPaletteHint() {
    const L = this.selected();
    if (L) { const pp = EFFECTS[L.type].params.find((p) => p.t === 'palette'); if (pp) return L.p[pp.k]; }
    return P('Gold Circuit');
  },

  // ---------- sharing ----------
  async shareLink() {
    this.commit();
    const d = clone(this.doc);
    if (d.source.kind === 'media') toast('Links carry the look, not your image', 'info', 3200);
    const s = await deflateStr(JSON.stringify(d));
    const url = location.href.split('#')[0] + '#look=' + s;
    try { await navigator.clipboard.writeText(url); toast('Share link copied'); } catch { prompt('Copy this link', url); }
  },
  async fromHash() {
    const m = location.hash.match(/#look=([\w-]+)/);
    if (!m) return null;
    try { const d = JSON.parse(await inflateStr(m[1])); history.replaceState(null, '', location.pathname + location.search); return d; }
    catch { toast('That share link is damaged', 'err'); return null; }
  },

  // ---------- keyboard ----------
  bindKeys() {
    addEventListener('keydown', (e) => {
      const tgt = e.target;
      const typing = tgt.closest?.('input, textarea, [contenteditable]');
      const mod = e.metaKey || e.ctrlKey;
      const top = Pop.top();
      if (top && top.keys && top.keys(e)) return;
      if (e.key === 'Escape') { if (Pop.stack.length) return Pop.closeAll(); if ($('#app').classList.contains('focus')) return this.toggleFocus(); return; }
      if (typing && !(mod && /^[kes]$/i.test(e.key))) return;
      if (document.querySelector('.modal:not(.closing)')) { if (mod && e.key.toLowerCase() === 'k') e.preventDefault(); return; }
      const k = e.key.toLowerCase();
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); this.redo(); return; }
      if (mod && k === 'k') { e.preventDefault(); UI.cmdk(); return; }
      if (mod && k === 'e') { e.preventDefault(); Export.open(); return; }
      if (mod && k === 's') { e.preventDefault(); Export.quick('png'); return; }
      if (mod && e.shiftKey && k === 'c') { e.preventDefault(); Export.copyImage(); return; }
      if (mod || e.altKey && !/arrow/.test(k)) return;
      switch (e.key) {
        case ' ': e.preventDefault(); if (!this.spaceDown) { this.spaceDown = true; $('#viewport').classList.add('space'); this._spaceT = performance.now(); } break;
        case 'r': this.randomize(this.randScope); break;
        case 'R': this.randomize('layer'); break;
        case 'm': this.mutate(); break;
        case 'c': this.toggleCompare(); break;
        case 'f': this.toggleFocus(); break;
        case '0': this.fit(); break;
        case '1': this.zoom100(); break;
        case '=': case '+': this.zoomStep(1); break;
        case '-': case '_': this.zoomStep(-1); break;
        case 'a': UI.cmdk('fx'); e.preventDefault(); break;
        case '/': UI.cmdk(); e.preventDefault(); break;
        case '?': UI.help(); break;
        case 'h': { const L = this.selected(); if (L) { L.on = !L.on; this.change({ stack: true }); } break; }
        case 'Delete': case 'Backspace': if (this.selected()) this.removeLayer(this.sel); break;
        case '[': case ']': { const ids = ['src', ...this.doc.layers.map((l) => l.id)]; const i = ids.indexOf(this.sel); this.select(ids[clamp(i + (e.key === ']' ? 1 : -1), 0, ids.length - 1)]); break; }
        case 'ArrowUp': case 'ArrowDown': if (e.altKey && this.selected()) { e.preventDefault(); const i = this.doc.layers.findIndex((l) => l.id === this.sel); this.moveLayer(this.sel, i + (e.key === 'ArrowUp' ? 1 : -1)); } break;
        case 'ArrowLeft': case 'ArrowRight': if (!this.playing) { this.time = (this.time + (e.key === 'ArrowRight' ? 1 : -1) / 30 + this.doc.anim.loop) % this.doc.anim.loop; this.dirty = true; } break;
      }
    });
    addEventListener('keyup', (e) => {
      if (e.key === ' ' && this.spaceDown) {
        this.spaceDown = false; $('#viewport').classList.remove('space');
        if (performance.now() - this._spaceT < 250 && !e.target.closest?.('input, textarea')) this.setPlaying(!this.playing);
      }
    });
  },
};

// ---------- tiny IndexedDB key/value store for the last image ----------
function idb() {
  return new Promise((res, rej) => { const r = indexedDB.open('phosphor', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function idbPut(k, v) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => { store.set('docHadMedia', true); res(); }; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readonly').objectStore('kv').get(k); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); }); }
async function idbDel(k) { store.set('docHadMedia', false); const db = await idb(); return new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; }); }

// ---------- favicon follows the current palette ----------
const updateFavicon = debounce(() => {
  const L = [...App.doc.layers].reverse().find((l) => EFFECTS[l.type].params.some((p) => p.t === 'palette'));
  const pal = L ? L.p[EFFECTS[L.type].params.find((p) => p.t === 'palette').k] : P('Gold Circuit');
  const s = sortByLuma(pal), n = s.length;
  let rects = '';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = (x + y) / 6; const t = bayer4(x, y); const i = clamp(Math.floor(v * (n - 1) + t), 0, n - 1); rects += `<rect x='${x * 8}' y='${y * 8}' width='8' height='8' fill='${s[i]}'/>`; }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><clipPath id='c'><rect width='32' height='32' rx='7'/></clipPath><g clip-path='url(%23c)' shape-rendering='crispEdges'>${rects.replace(/#/g, '%23')}</g></svg>`;
  $('#favicon').href = 'data:image/svg+xml,' + svg;
}, 300);
const bayer4 = (x, y) => [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]][y & 3][x & 3] / 16;
