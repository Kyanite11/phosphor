// ============================================================
// Web player: the runtime inside exported web embeds.
// The same engine, driven by time, pointer and scroll on any page.
// Only this file and the engine modules are bundled into an embed;
// in the editor it is just a definition and never runs.
// ============================================================
function phosphorMount(host, scene) {
  const o = { fps: 60, dpr: 2, maxPx: 2.4e6, pointer: true, scroll: true, motion: 'respect', ...(scene.opts || {}) };
  const doc = scene.doc, [DW, DH] = scene.size;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  if (host.clientHeight < 2 && !host.style.aspectRatio) host.style.aspectRatio = `${DW} / ${DH}`;
  host.style.overflow = 'hidden';
  if (!host.style.background) host.style.background = scene.bg || '#000';
  const fill = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' };
  // the poster shows instantly and stays as a fallback where WebGL2 is unavailable
  let poster = null;
  if (scene.poster) { poster = document.createElement('img'); poster.alt = scene.alt || ''; poster.src = scene.poster; Object.assign(poster.style, fill, { objectFit: 'cover', transition: 'opacity .4s' }); host.append(poster); }
  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', scene.alt || 'Animated artwork');
  Object.assign(cv.style, fill, { opacity: '0', transition: 'opacity .4s' });
  host.append(cv);

  let E;
  try { E = new Engine(cv); } catch (e) { console.warn('Phosphor: WebGL2 unavailable, showing the still image.', e); cv.remove(); return null; }

  // fonts: glyph effects draw with JetBrains Mono; text layers with their chosen face
  Fonts.embed = true;
  if (doc.layers.some((L) => L.on && (L.type === 'ascii' || L.type === 'matrix'))) Fonts.ensure('JetBrains Mono');
  for (const L of doc.layers) if (L.on && L.p.font) Fonts.ensure(L.p.font);
  if (doc.source.kind === 'gen' && doc.source.genP?.font) Fonts.ensure(doc.source.genP.font);
  const reduced = o.motion === 'respect' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = o.motion === 'still' || reduced;
  const ready = loadMedia(scene.media).then((m) => { if (m) E.setMedia(m.el, m.kind); });
  bus.on('fonts', () => { for (const a of E.atlases.values()) E.G.gl.deleteTexture(a.tex); E.atlases.clear(); dirty = true; });

  const hasIx = doc.layers.some((L) => L.on && layerHasIx(L)) || layerHasIx(doc.source);
  const follow = doc.layers.some((L) => L.on && L.spots?.on && L.spots.follow);
  const animated = (scene.media && scene.media.kind === 'video') ||
    (doc.source.kind !== 'media' && (GEN_ANIMATED(doc.source.gen, doc.source.genP) || layerHasMods({ mods: doc.source.mods }))) ||
    doc.layers.some((L) => L.on && (layerHasMods(L) || (EFFECTS[L.type]?.animated && EFFECTS[L.type].animated(L.p))));
  if (follow) E.hoverSpot = { id: '*', x: 0.5, y: 0.5, s: 0, tx: 0.5, ty: 0.5, ts: 0 };

  // ---- interaction ----
  let target = { mouseX: 0, mouseY: 0, hover: 0, proximity: 0 }, last = null, speedT = 0, lastInput = -1e9;
  const point = (e) => { const r = cv.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 }; };
  const onMove = (e) => {
    const u = point(e), now = performance.now(); lastInput = now;
    if (u.inside) {
      const tx = u.x * 2 - 1, ty = u.y * 2 - 1;
      if (last) speedT = clamp(Math.hypot(tx - last.x, ty - last.y) / Math.max(8, now - last.t) * 60);
      last = { x: tx, y: ty, t: now };
      target = { mouseX: tx, mouseY: ty, hover: 1, proximity: clamp(1 - Math.hypot(tx, ty) / 1.2) };
      if (E.hoverSpot) Object.assign(E.hoverSpot, { tx: u.x, ty: u.y, ts: 1 });
    } else { target.hover = 0; last = null; if (E.hoverSpot) E.hoverSpot.ts = 0; }
  };
  const onLeave = () => { target.hover = 0; last = null; if (E.hoverSpot) E.hoverSpot.ts = 0; lastInput = performance.now(); };
  if (o.pointer && (hasIx || follow)) {
    addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', (e) => { onMove(e); IX.click = 1; });
  }
  const readScroll = () => { const r = host.getBoundingClientRect(), vh = innerHeight || 1; IX.scroll = clamp((vh - r.top) / (vh + r.height)); };
  if (o.scroll && hasIx) { addEventListener('scroll', () => { readScroll(); lastInput = performance.now(); }, { passive: true }); readScroll(); }
  const tickIX = (dt) => {
    const k = 1 - Math.exp(-dt * 14);
    for (const key of ['mouseX', 'mouseY', 'proximity']) IX[key] += (target[key] - IX[key]) * k;
    IX.hover += (target.hover - IX.hover) * (1 - Math.exp(-dt * 6));
    IX.speed = Math.max(speedT, IX.speed * Math.exp(-dt * 3)); speedT = 0;
    IX.click *= Math.exp(-dt * 4);
    const hv = E.hoverSpot;
    if (hv) { hv.x += (hv.tx - hv.x) * 0.18; hv.y += (hv.ty - hv.y) * 0.18; hv.s += (hv.ts - hv.s) * 0.2; }
  };

  // ---- size: render at the element's real pixel size, capped for speed ----
  let W = 0, H = 0, scale = 1, dirty = true;
  const resize = () => {
    const r = host.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return;
    const d = Math.min(devicePixelRatio || 1, o.dpr);
    let w = r.width * d, h = r.height * d; const k = Math.min(1, Math.sqrt(o.maxPx / (w * h)));
    w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
    if (w !== W || h !== H) { W = w; H = h; scale = Math.min(W, H) / Math.min(DW, DH); dirty = true; }
  };
  new ResizeObserver(resize).observe(host); resize();

  // ---- visibility: never burn battery off-screen ----
  let visible = true;
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; }, { rootMargin: '120px' }).observe(host);

  // ---- loop ----
  const loopLen = doc.anim.loop || 6, tempo = doc.anim.tempo || 1;
  let time = still ? (scene.time || 0) : 0, lastTs = 0, lastDraw = 0, shown = false;
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  const frame = (ts) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (ts - (lastTs || ts)) / 1000); lastTs = ts;
    if (!visible || document.hidden || !W) return;
    if (ts - lastDraw < 1000 / o.fps - 2) return;
    const live = (hasIx || follow) && ts - lastInput < 2500;
    if (live) tickIX(dt);
    if (animated && !still) { time = (time + dt * tempo) % loopLen; dirty = true; }
    if (scene.media?.kind === 'video') dirty = true;
    if (!dirty && !live && IX.click < 0.01) return;
    dirty = false; lastDraw = ts;
    try { E.render(doc, { w: W, h: H, scale, phase: time / loopLen, time, toCanvas: true }); } catch (e) { console.error(e); }
    if (!shown) { shown = true; cv.style.opacity = '1'; if (poster) setTimeout(() => poster.remove(), 450); }
  };
  ready.then(() => requestAnimationFrame(frame), (e) => console.warn('Phosphor: could not load media', e));
  return { canvas: cv, engine: E };

  function loadMedia(m) {
    if (!m) return Promise.resolve(null);
    if (m.kind === 'video') return new Promise((res, rej) => {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.src = m.src;
      v.addEventListener('loadeddata', () => { if (!still) v.play().catch(() => {}); res({ el: v, kind: 'video' }); }, { once: true });
      v.addEventListener('error', rej, { once: true });
    });
    return new Promise((res, rej) => { const img = new Image(); img.onload = () => res({ el: img, kind: 'image' }); img.onerror = rej; img.src = m.src; });
  }
}
