// Showreel renderer: runs inside test.html (headless Chrome via tools/reel.mjs).
// Renders a sequence of scenes frame by frame with a simulated cursor, then encodes H.264 MP4.
// window.__reelOpts = { w, h, fps }
(async () => {
  const P = window.__phosphor, A = P.App, E = A.engine, IX = P.IX;
  const { w: W, h: H, fps } = window.__reelOpts;
  A.hidden = true; // stop the editor loop: we drive every frame ourselves
  const TPL = (n) => P.TEMPLATES.find((t) => t.n === n);
  const lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
  // cursor paths: functions of t (0..1 within the scene) -> {x, y, hover, click}
  const sweep = (y0 = 0.5, amp = 0.18, x0 = 0.18, x1 = 0.82) => (t) => ({ x: lerp(x0, x1, ease(t)), y: y0 + amp * Math.sin(t * Math.PI * 2.2), hover: t > 0.05 && t < 0.97 ? 1 : 0 });
  const orbit = (r = 0.22) => (t) => ({ x: 0.5 + r * Math.cos(t * Math.PI * 2 - 1), y: 0.5 + r * 0.7 * Math.sin(t * Math.PI * 2 - 1), hover: 1 });
  const scenes = [
    { label: 'Particle logo', tpl: 'Particle Logo', secs: 4.2, path: (t) => (t < 0.45 ? { x: 0.85, y: 0.85, hover: 0 } : sweep(0.5, 0.12, 0.2, 0.8)((t - 0.45) / 0.55)), cursorFrom: 0.45 },
    { label: 'Particles', tpl: 'Particle Portrait', secs: 3.4, path: sweep(0.45, 0.15), clicks: [0.7] },
    { label: '3D type · follows the cursor', tpl: 'Hash Sculpture', secs: 3.2, path: orbit(0.3) },
    { label: 'Fluid · heat trail', tpl: 'Heat Vision', secs: 3.2, path: sweep(0.42, 0.22) },
    { label: 'Blob tracking', tpl: 'Signal Tracker', secs: 2.6, path: null },
    { label: 'Water', tpl: 'Touch the Water', secs: 3.0, path: sweep(0.5, 0.2, 0.25, 0.75) },
    { label: 'Hover reveal', tpl: 'Hover Reveal', secs: 2.8, path: orbit(0.2) },
    { label: 'Digital rain', tpl: 'Digital Rain', secs: 2.4, path: null },
    { label: 'Editorial · marquee', tpl: 'Artist of the Month', secs: 2.8, path: null },
    { label: '', tpl: 'Particle Logo', secs: 3.6, end: true, path: (t) => ({ x: 0.5, y: 0.82, hover: 0 }) },
  ];
  // warm-up: apply every scene once so its fonts and shaders load before frame 1 (fonts arriving mid-scene re-trigger effects)
  for (const sc of scenes) { A.applyTemplate(TPL(sc.tpl)); E.ns = 'main'; E.render(A.doc, { w: 320, h: 180, scale: 0.2, phase: 0, time: 0, toCanvas: true }); }
  for (const f of ['Unbounded', 'Space Mono', 'Instrument Serif']) { P.Fonts.ensure(f); }
  await document.fonts.ready; await new Promise((r) => setTimeout(r, 2500)); await document.fonts.ready;
  const out = document.createElement('canvas'); out.width = W; out.height = H; const cx = out.getContext('2d');
  const cfg = await P.pickAvc(W, H, fps, Math.round(W * H * fps * 0.09));
  if (!cfg) throw new Error('no H.264 encoder');
  const samples = []; let avcC = null, err = null;
  const enc = new VideoEncoder({ output: (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); samples.push({ data: d, key: c.type === 'key' }); if (m?.decoderConfig?.description && !avcC) avcC = new Uint8Array(m.decoderConfig.description); }, error: (e) => (err = e) });
  enc.configure(cfg);
  const drawCursor = (x, y, alpha, pressed) => {
    if (alpha <= 0.01) return;
    const s = H / 1080 * 1.6; cx.save(); cx.globalAlpha = alpha; cx.translate(x, y); cx.scale(s * (pressed ? 0.88 : 1), s * (pressed ? 0.88 : 1));
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(0, 17); cx.lineTo(4.2, 13); cx.lineTo(7.2, 19.5); cx.lineTo(9.8, 18.3); cx.lineTo(6.9, 12); cx.lineTo(12.4, 12); cx.closePath();
    cx.fillStyle = '#ffffff'; cx.strokeStyle = 'rgba(0,0,0,.85)'; cx.lineWidth = 1.3; cx.lineJoin = 'round'; cx.fill(); cx.stroke(); cx.restore();
  };
  const label = (text, a) => {
    if (!text || a <= 0) return;
    const m = Math.round(Math.min(W, H) * 0.05), fs = Math.round(Math.min(W, H) * 0.03);
    cx.save(); cx.globalAlpha = a; cx.font = `600 ${fs}px "JetBrains Mono", monospace`; cx.textBaseline = 'alphabetic';
    const tw = cx.measureText(text.toUpperCase()).width, pad = fs * 0.7;
    cx.fillStyle = 'rgba(4,7,13,.72)'; cx.fillRect(m, H - m - fs - pad * 2 + pad * 0.3, tw + pad * 2 + fs * 0.9, fs + pad * 1.4);
    cx.fillStyle = '#f39c34'; cx.fillRect(m + pad, H - m - fs * 1.05 - pad * 0.15, fs * 0.42, fs * 0.42);
    cx.fillStyle = '#e4eaf4'; cx.fillText(text.toUpperCase(), m + pad + fs * 0.75, H - m - pad * 0.7);
    cx.restore();
  };
  let frame = 0, prev = null; const XF = Math.round(fps * 0.35);
  for (let si = 0; si < scenes.length; si++) {
    const sc = scenes[si];
    A.applyTemplate(TPL(sc.tpl));
    A.doc.canvas.preset = 'custom'; A.doc.canvas.w = W; A.doc.canvas.h = H;
    if (sc.end) { const L = A.doc.layers.find((l) => l.type === 'logoparticles'); Object.assign(L.p, { text: 'PHOSPHOR', scale: 0.62, assemble: 'once' }); A.doc.layers.push(P.makeLayer('caption', { text: 'IMAGE FX LAB  ·  BY STEFAN TILKE', font: 'JetBrains Mono', weight: '400', size: 0.022, track: 0.35, x: 0.5, y: 0.7, align: 'center', color: '#9aa8bf', glow: 0 })); }
    E.clearPersist('main'); E.hoverSpot = null; IX.hover = 0; IX.click = 0;
    const n = Math.round(sc.secs * fps); let cur = { x: 0.5, y: 0.5, hover: 0 }, last = null, clicked = new Set();
    for (let i = 0; i < n; i++) {
      const t = i / n, time = i / fps, loop = A.doc.anim.loop || 6;
      const target = sc.path ? sc.path(t) : { x: 0.86, y: 0.86, hover: 0 };
      cur = { x: lerp(cur.x, target.x, i ? 0.35 : 1), y: lerp(cur.y, target.y, i ? 0.35 : 1), hover: target.hover };
      // drive the same interaction state the editor and embeds use
      const tx = cur.x * 2 - 1, ty = cur.y * 2 - 1;
      IX.mouseX = tx; IX.mouseY = ty; IX.hover = lerp(IX.hover, cur.hover, 0.25); IX.proximity = Math.max(0, 1 - Math.hypot(tx, ty) / 1.2);
      IX.speed = last ? Math.min(1, Math.hypot(tx - last.x, ty - last.y) * 30) : 0; last = { x: tx, y: ty };
      IX.click *= 0.88; let pressed = false;
      for (const c of sc.clicks || []) if (!clicked.has(c) && t >= c) { clicked.add(c); IX.click = 1; IX.clicks = (IX.clicks || 0) + 1; pressed = true; }
      E.hoverSpot = { id: '*', x: cur.x, y: cur.y, s: IX.hover, tx: cur.x, ty: cur.y, ts: IX.hover };
      E.ns = 'main';
      E.render(A.doc, { w: W, h: H, scale: 1, phase: (time % loop) / loop, time, toCanvas: true });
      cx.globalAlpha = 1; cx.drawImage(E.G.canvas, 0, 0, W, H);
      if (prev && i < XF) { cx.globalAlpha = 1 - ease(i / XF); cx.drawImage(prev, 0, 0); cx.globalAlpha = 1; }
      const showCursor = sc.path && (sc.cursorFrom == null || t >= sc.cursorFrom);
      drawCursor(cur.x * W, cur.y * H, showCursor ? Math.min(1, (t - (sc.cursorFrom || 0)) * 12) * (t > 0.97 ? 0 : 1) : 0, pressed || IX.click > 0.6);
      label(sc.label, Math.min(1, i / (fps * 0.3)) * Math.min(1, (n - i) / (fps * 0.25)));
      const vf = new VideoFrame(out, { timestamp: Math.round((frame * 1e6) / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: frame % (fps * 2) === 0 }); vf.close(); frame++;
      while (enc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2));
      if (err) throw err;
      if (i === n - 1) prev = await createImageBitmap(out);
      if (i === Math.round(n * 0.62)) { const tc = document.createElement('canvas'); tc.width = 480; tc.height = Math.round(480 * H / W); tc.getContext('2d').drawImage(out, 0, 0, tc.width, tc.height); (window.__thumbs ||= []).push(tc.toDataURL('image/jpeg', 0.8)); }
    }
  }
  await enc.flush(); enc.close();
  const blob = P.mp4Mux({ w: W, h: H, fps, samples, avcC });
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  window.__reelB64 = btoa(s); window.__reelInfo = { frames: frame, seconds: frame / fps, mb: +(blob.size / 1048576).toFixed(1) };
  document.title = 'REEL DONE';
})().catch((e) => { window.__reelErr = String(e && e.stack || e); document.title = 'REEL ERR'; });
