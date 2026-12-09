// ============================================================
// Web player: the runtime inside exported web embeds.
// The same engine, driven by time, pointer and scroll on any page.
// Only this file and the engine modules are bundled into an embed;
// in the editor it is just a definition and never runs.
// ============================================================
function phosphorMount(host, scene) {
  const o = { fps: 60, dpr: 2, maxPx: 2.4e6, pointer: true, scroll: true, motion: 'respect', ...(scene.opts || {}) };
  const doc = scene.doc, [DW, DH] = scene.size;
  if (scene.model) unpackModel(scene.model);
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  if (host.clientHeight < 2 && !host.style.aspectRatio) host.style.aspectRatio = `${DW} / ${DH}`;
  host.style.overflow = 'hidden';
  host.style.isolation = 'isolate';   // the artwork becomes the container's background: anything inside stays on top
  if (!host.style.background) host.style.background = scene.bg || '#000';
  const fill = { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', zIndex: '-1', pointerEvents: 'none' };
  // the poster shows instantly and stays as a fallback where WebGL2 is unavailable
  let poster = null;
  if (scene.poster) { poster = document.createElement('img'); poster.alt = scene.alt || ''; poster.src = scene.poster; Object.assign(poster.style, fill, { objectFit: 'cover', transition: 'opacity .4s' }); host.append(poster); }
  const cv = document.createElement('canvas');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', scene.alt || 'Animated artwork');
  Object.assign(cv.style, fill, { opacity: '0', transition: 'opacity .4s' });
  host.append(cv);

  let E;
  try { E = new Engine(cv, { preserve: false }); } catch (e) { console.warn('Phosphor: WebGL2 unavailable, showing the still image.', e); cv.remove(); return null; }

  // fonts: glyph effects draw with JetBrains Mono; text layers with their chosen face
  Fonts.embed = true;
  if (doc.layers.some((L) => L.on && (L.type === 'ascii' || L.type === 'matrix'))) Fonts.ensure('JetBrains Mono');
  for (const L of doc.layers) if (L.on && L.p.font) Fonts.ensure(L.p.font);
  if (doc.source.kind === 'gen' && doc.source.genP?.font) Fonts.ensure(doc.source.genP.font);
  const reduced = o.motion === 'respect' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const still = o.motion === 'still' || reduced;
  const ready = loadMedia(scene.media).then((m) => { if (m) E.setMedia(m.el, m.kind); });
  const offs = [];   // everything destroy() has to undo
  offs.push(bus.on('asset', () => { dirty = true; }));
  offs.push(bus.on('fonts', () => { for (const a of E.atlases.values()) E.G.gl.deleteTexture(a.tex); E.atlases.clear(); dirty = true; }));

  const hasIx = docUsesCursor(doc);
  const follow = doc.layers.some((L) => L.on && L.spots?.on && L.spots.follow);
  const animated = (scene.media && scene.media.kind === 'video') ||
    (doc.source.kind !== 'media' && (GEN_ANIMATED(doc.source.gen, doc.source.genP) || layerHasMods({ mods: doc.source.mods }))) ||
    doc.layers.some((L) => L.on && (layerHasMods(L) || layerHasMods({ mods: L.gmods }) || (EFFECTS[L.type]?.animated && EFFECTS[L.type].animated(L.p))));
  if (follow) E.hoverSpot = { id: '*', x: 0.5, y: 0.5, s: 0, tx: 0.5, ty: 0.5, ts: 0 };

  // ---- interaction ----
  // each mount keeps its own copy of the interaction state and swaps it into the shared IX only while it
  // renders, so several embeds on one page never feel each other's cursor, clicks or scroll
  const ix = { mouseX: 0, mouseY: 0, hover: 0, proximity: 0, speed: 0, scroll: 0, click: 0, clicks: 0 };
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
  const onDown = (e) => { onMove(e); ix.click = 1; ix.clicks++; };
  if (o.pointer && (hasIx || follow)) {
    addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerleave', onLeave);
    host.addEventListener('pointerdown', onDown);
    offs.push(() => { removeEventListener('pointermove', onMove); host.removeEventListener('pointerleave', onLeave); host.removeEventListener('pointerdown', onDown); });
  }
  const readScroll = () => { const r = host.getBoundingClientRect(), vh = innerHeight || 1; ix.scroll = clamp((vh - r.top) / (vh + r.height)); };
  // capture: also hears pages that scroll inside a container rather than the window
  const onScroll = () => { readScroll(); lastInput = performance.now(); };
  if (o.scroll && hasIx) { addEventListener('scroll', onScroll, { passive: true, capture: true }); offs.push(() => removeEventListener('scroll', onScroll, { capture: true })); readScroll(); }
  const tickIX = (dt) => {
    const k = 1 - Math.exp(-dt * 14);
    for (const key of ['mouseX', 'mouseY', 'proximity']) ix[key] += (target[key] - ix[key]) * k;
    ix.hover += (target.hover - ix.hover) * (1 - Math.exp(-dt * 6));
    ix.speed = Math.max(speedT, ix.speed * Math.exp(-dt * 3)); speedT = 0;
    ix.click *= Math.exp(-dt * 4);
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
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  // ---- visibility: never burn battery off-screen ----
  let visible = true;
  const io = new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; }, { rootMargin: '120px' }); io.observe(host);

  // ---- loop ----
  const loopLen = doc.anim.loop || 6, tempo = doc.anim.tempo || 1;
  let time = still ? (scene.time || 0) : 0, lastDraw = 0, shown = false, lost = false, alive = true, raf = 0, wait = null;
  // if the GPU drops the context (sleep, too many tabs), fall back to the poster instead of erroring
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; if (poster) poster.style.opacity = '1'; cv.style.opacity = '0'; });
  const frame = (ts) => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    if (lost || !visible || document.hidden || !W) { lastDraw = 0; return; }
    // shaders still compiling in the background: the poster stays up, the page never waits for the compiler
    if (wait && !E.G.allDone(wait)) return;
    if (lastDraw && ts - lastDraw < 1000 / o.fps - 2) return;
    // time since the last frame we drew (not the last screen refresh), so a 60 fps cap on a 120 Hz screen keeps real speed
    const dt = lastDraw ? Math.min(0.1, (ts - lastDraw) / 1000) : 1 / o.fps;
    const live = (hasIx || follow) && ts - lastInput < 2500;
    if (live) tickIX(dt);
    if (animated && !still) { time = (time + dt * tempo) % loopLen; dirty = true; }
    if (scene.media?.kind === 'video') dirty = true;
    if (!dirty && !live && ix.click < 0.01) { return; }
    dirty = false; lastDraw = ts;
    Object.assign(IX, ix);
    E.G.async = true;
    try { E.render(doc, { w: W, h: H, scale, phase: time / loopLen, time, toCanvas: true }); } catch (e) { console.error(e); }
    finally { E.G.async = false; }
    wait = E.discarded ? E.lastWait : null;
    if (wait) { dirty = true; lastDraw = 0; if (!still) time = 0; return; }
    if (!shown) { shown = true; cv.style.opacity = '1'; if (poster) setTimeout(() => { poster.style.opacity = '0'; }, 450); }
  };
  ready.then(() => { if (alive) raf = requestAnimationFrame(frame); }, (e) => console.warn('Phosphor: could not load media', e));
  // Give everything back: the loop, the listeners, the media and the WebGL context (browsers allow only a few).
  const destroy = () => {
    if (!alive) return;
    alive = false; cancelAnimationFrame(raf);
    ro.disconnect(); io.disconnect(); offs.forEach((f) => f());
    if (E.media && E.media.el && E.media.el.pause) { try { E.media.el.pause(); E.media.el.removeAttribute('src'); E.media.el.load(); } catch {} }
    cv.remove(); if (poster) poster.remove();
    cv.width = cv.height = 1;
    delete host.dataset.phosphorOn;
    // losing the context while Windows is still compiling a shader makes the page wait for it: let compiles finish first
    const release = (tries = 0) => {
      const busy = E.G.par && [...E.G.programs.values()].some((p) => !p.ready && !p.err && !E.G.done(p));
      if (busy && tries < 60) { setTimeout(() => release(tries + 1), 150); return; }
      try { E.G.gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
    };
    release();
  };
  return { canvas: cv, engine: E, destroy };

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
