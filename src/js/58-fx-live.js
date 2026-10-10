// ============================================================
// Live, cursor-driven effects (the "interactive web graphics" family).
// Fluid: a real GPU fluid simulation (semi-Lagrangian advection,
// vorticity confinement, Jacobi pressure solve). The cursor stirs it;
// an optional wandering stirrer keeps it alive for exports and embeds.
// ============================================================

const FL_VERT = `
uniform vec2 uSim;
vec2 fuv(){ return gl_FragCoord.xy / uSim; }
vec2 tx(){ return 1. / uSim; }
`;
const FRAG_FL_SPLAT = frag(FL_VERT + `
uniform sampler2D uTarget; uniform vec2 uPoint; uniform vec3 uValue; uniform float uRadius, uAspect;
void main(){
  vec2 p = fuv() - uPoint; p.x *= uAspect;
  vec3 base = texture(uTarget, fuv()).xyz;
  outColor = vec4(base + uValue * exp(-dot(p, p) / uRadius), 1.);
}`);
const FRAG_FL_ADVECT = frag(FL_VERT + `
uniform sampler2D uVel, uField; uniform float uDt, uDiss;
void main(){
  vec2 uv = fuv(), c = uv - uDt * texture(uVel, uv).xy * tx();
  outColor = vec4(texture(uField, c).xyz / (1. + uDiss * uDt), 1.);
}`);
const FRAG_FL_CURL = frag(FL_VERT + `
uniform sampler2D uVel;
void main(){
  vec2 uv = fuv(), t = tx();
  float L = texture(uVel, uv - vec2(t.x, 0.)).y, R = texture(uVel, uv + vec2(t.x, 0.)).y;
  float B = texture(uVel, uv - vec2(0., t.y)).x, T = texture(uVel, uv + vec2(0., t.y)).x;
  outColor = vec4(0.5 * (R - L - T + B), 0., 0., 1.);
}`);
const FRAG_FL_VORT = frag(FL_VERT + `
uniform sampler2D uVel, uCurl; uniform float uCurlAmt, uDt;
void main(){
  vec2 uv = fuv(), t = tx();
  float L = texture(uCurl, uv - vec2(t.x, 0.)).x, R = texture(uCurl, uv + vec2(t.x, 0.)).x;
  float B = texture(uCurl, uv - vec2(0., t.y)).x, T = texture(uCurl, uv + vec2(0., t.y)).x, C = texture(uCurl, uv).x;
  vec2 f = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f = f / (length(f) + 1e-4) * uCurlAmt * C; f.y *= -1.;
  vec2 v = texture(uVel, uv).xy + f * uDt;
  outColor = vec4(clamp(v, -2000., 2000.), 0., 1.);
}`);
const FRAG_FL_DIV = frag(FL_VERT + `
uniform sampler2D uVel;
void main(){
  vec2 uv = fuv(), t = tx(); vec2 C = texture(uVel, uv).xy;
  float L = texture(uVel, uv - vec2(t.x, 0.)).x, R = texture(uVel, uv + vec2(t.x, 0.)).x;
  float B = texture(uVel, uv - vec2(0., t.y)).y, T = texture(uVel, uv + vec2(0., t.y)).y;
  // solid walls: mirror the velocity at the border
  if (uv.x - t.x < 0.) L = -C.x; if (uv.x + t.x > 1.) R = -C.x;
  if (uv.y - t.y < 0.) B = -C.y; if (uv.y + t.y > 1.) T = -C.y;
  outColor = vec4(0.5 * (R - L + T - B), 0., 0., 1.);
}`);
const FRAG_FL_PRESS = frag(FL_VERT + `
uniform sampler2D uP, uDiv;
void main(){
  vec2 uv = fuv(), t = tx();
  float L = texture(uP, uv - vec2(t.x, 0.)).x, R = texture(uP, uv + vec2(t.x, 0.)).x;
  float B = texture(uP, uv - vec2(0., t.y)).x, T = texture(uP, uv + vec2(0., t.y)).x;
  outColor = vec4((L + R + B + T - texture(uDiv, uv).x) * 0.25, 0., 0., 1.);
}`);
const FRAG_FL_GRAD = frag(FL_VERT + `
uniform sampler2D uP, uVel;
void main(){
  vec2 uv = fuv(), t = tx();
  float L = texture(uP, uv - vec2(t.x, 0.)).x, R = texture(uP, uv + vec2(t.x, 0.)).x;
  float B = texture(uP, uv - vec2(0., t.y)).x, T = texture(uP, uv + vec2(0., t.y)).x;
  outColor = vec4(texture(uVel, uv).xy - vec2(R - L, T - B), 0., 1.);
}`);
const FRAG_FL_SCALE = frag(FL_VERT + `uniform sampler2D uP; uniform float uK; void main(){ outColor = vec4(texture(uP, fuv()).x * uK, 0., 0., 1.); }`);
const FRAG_FL_SHOW = frag(`
uniform sampler2D uVel, uDye; uniform vec2 uSim; uniform float u_distort, u_glow, uMode, u_shine, u_paperMix, u_chroma; uniform vec3 u_paper;
void main(){
  vec2 v = texture(uVel, vUv).xy / uSim;            // uv per second
  vec3 dye = texture(uDye, vUv).rgb;
  float d = clamp(max(dye.r, max(dye.g, dye.b)), 0., 4.);
  vec2 off = v * u_distort * 0.035;
  vec4 img = texture(uSrc, clamp(vUv - off, 0., 1.));
  vec3 c = img.rgb;
  if (uMode < 0.5) {                                 // liquid: warp, plus a glassy sheen on fast flow
    float sp = length(v);
    c += vec3(smoothstep(0.2, 2.5, sp)) * u_shine * 0.25;
  } else if (uMode < 1.5) {                          // ink: glowing dye over the image
    vec3 ink = 1. - exp(-dye * 1.5);                       // soft-saturating ink
    c = c + ink * u_glow;
    c = mix(c, c / (1. + c * 0.35), 0.5);
  } else if (uMode > 3.5) {                          // glass: the trail is a thick lens that refracts with a chromatic edge
    vec2 t = 1. / uSim;
    float hL = max(max(texture(uDye, vUv - vec2(t.x, 0.)).r, texture(uDye, vUv - vec2(t.x, 0.)).g), texture(uDye, vUv - vec2(t.x, 0.)).b);
    float hR = max(max(texture(uDye, vUv + vec2(t.x, 0.)).r, texture(uDye, vUv + vec2(t.x, 0.)).g), texture(uDye, vUv + vec2(t.x, 0.)).b);
    float hB = max(max(texture(uDye, vUv - vec2(0., t.y)).r, texture(uDye, vUv - vec2(0., t.y)).g), texture(uDye, vUv - vec2(0., t.y)).b);
    float hT = max(max(texture(uDye, vUv + vec2(0., t.y)).r, texture(uDye, vUv + vec2(0., t.y)).g), texture(uDye, vUv + vec2(0., t.y)).b);
    float th = 1. - exp(-d * 2.);                                 // lens thickness 0..1
    vec2 g = vec2(hR - hL, hT - hB) * 1.6;                       // surface slope
    vec2 o = (g * 0.06 + v * u_distort * 0.01) * th;
    float ch = u_chroma * 0.012 * th;
    vec2 cdir = normalize(g + 1e-5);
    c = vec3(texture(uSrc, clamp(vUv - o - cdir * ch, 0., 1.)).r, texture(uSrc, clamp(vUv - o, 0., 1.)).g, texture(uSrc, clamp(vUv - o + cdir * ch, 0., 1.)).b);
    float edge = smoothstep(0.02, 0.4, length(g)) * th;
    c += vec3(0.85, 0.9, 1.) * edge * u_shine * 0.35;                // glassy rim highlight
    c = mix(img.rgb, c, smoothstep(0.0, 0.08, th));
  } else if (uMode > 2.5) {                          // watercolor: pigment soaks into paper, darkens at the edges
    vec2 t = 1. / uSim;
    float dL = max(max(texture(uDye, vUv - vec2(t.x, 0.)).r, texture(uDye, vUv - vec2(t.x, 0.)).g), texture(uDye, vUv - vec2(t.x, 0.)).b);
    float dR = max(max(texture(uDye, vUv + vec2(t.x, 0.)).r, texture(uDye, vUv + vec2(t.x, 0.)).g), texture(uDye, vUv + vec2(t.x, 0.)).b);
    float dB = max(max(texture(uDye, vUv - vec2(0., t.y)).r, texture(uDye, vUv - vec2(0., t.y)).g), texture(uDye, vUv - vec2(0., t.y)).b);
    float dT = max(max(texture(uDye, vUv + vec2(0., t.y)).r, texture(uDye, vUv + vec2(0., t.y)).g), texture(uDye, vUv + vec2(0., t.y)).b);
    vec3 paper = mix(img.rgb, u_paper, u_paperMix);
    paper *= 0.96 + 0.06 * hash12(floor(gl_FragCoord.xy * 0.7));    // paper grain
    vec3 tint = dye / (d + 1e-4);                                    // the ink's hue
    float dens = 1. - exp(-d * 1.4);
    float edge = clamp(length(vec2(dR - dL, dT - dB)) * 2.5, 0., 1.);
    vec3 pig = mix(vec3(1.), tint, clamp(dens * (1. + edge * 0.8) * u_glow, 0., 1.));
    c = paper * pig;
  } else {                                           // thermal: the dye repaints the image with the palette
    float l = luma(c), e = 1. - exp(-d * 1.6);          // e: 0..1 heat from the dye
    vec3 heat = palRamp(clamp(l * 0.7 + e * 0.45, 0., 1.));
    c = mix(c, heat, smoothstep(0.0, 0.5, e));
    c += heat * e * e * u_glow * 0.35;
  }
  outColor = vec4(c, img.a);
}`);

const FLUID_STATE = new WeakMap();
defEffect({
  id: 'fluid', name: 'Fluid', cat: 'Interactive', icon: 'drop', first: true,
  desc: 'A real fluid simulation you stir with the cursor: liquid warps, glowing ink or a heat-map trail. Reacts live in web embeds.',
  params: [
    { k: 'mode', l: 'Look', t: 'select', def: 'liquid', opts: [['liquid', 'Liquid'], ['ink', 'Glowing ink'], ['thermal', 'Thermal'], ['watercolor', 'Watercolor on paper'], ['glass', 'Liquid glass']] },
    { k: 'radius', l: 'Brush size', t: 'range', min: 0.005, max: 0.2, step: 0.001, def: 0.045, tip: 'How wide the cursor stirs.' },
    { k: 'force', l: 'Force', t: 'range', min: 0, max: 3, step: 0.01, def: 1 },
    { k: 'distort', l: 'Distortion', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'fade', l: 'Fade', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'How quickly the swirls settle. Low values leave long trails.' },
    { k: 'swirl', l: 'Swirl', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'Vorticity: curls the flow into eddies.' },
    { k: 'glow', l: 'Ink strength', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.7, show: (p) => p.mode !== 'liquid' && p.mode !== 'glass' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f6f1e8', show: (p) => p.mode === 'watercolor' },
    { k: 'paperMix', l: 'Paper vs. image', t: 'range', min: 0, max: 1, step: 0.01, def: 1, show: (p) => p.mode === 'watercolor', tip: '1 paints on plain paper, 0 paints over your image.' },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8, show: (p) => p.mode === 'glass' },
    { k: 'shine', l: 'Sheen', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3, show: (p) => p.mode === 'liquid' || p.mode === 'glass' },
    { k: 'auto', l: 'Self-stir', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25, tip: 'A hidden stirrer that keeps it moving with no cursor, and in GIF or video exports.' },
    { ...PALETTE_DEF(['#ff2a6d', '#ffb000', '#3dff7a', '#2ec5ff']), show: (p) => p.mode !== 'liquid' && p.mode !== 'glass', tip: 'Ink colors cycle through these. In Thermal mode they map from cold to hot.' },
    { k: 'quality', l: 'Resolution', t: 'seg', def: 'med', opts: [['low', 'Fast'], ['med', 'Balanced'], ['high', 'Fine']] },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, div = { low: 8, med: 5, high: 3 }[p.quality] || 5;
    // size the sim from the document, not the render: draft previews and window resizes then don't reset it
    const bw = ctx.ns === 'thumb' ? ctx.w : ctx.w / Math.max(ctx.scale, 0.05), bh = ctx.ns === 'thumb' ? ctx.h : ctx.h / Math.max(ctx.scale, 0.05);
    const sw = clamp(Math.round(bw / div), 16, 1024), sh = clamp(Math.round(bh / div), 16, 1024);
    const key = 'fl:' + (L?.id || 'x');
    const tgt = (n, w = sw, h = sh) => ctx.persistent(key + ':' + n, w, h, true);
    let V = tgt('v'), V2 = tgt('v2'), D = tgt('d'), D2 = tgt('d2'), P = tgt('p'), P2 = tgt('p2'), C = tgt('c'), DV = tgt('dv');
    const states = FLUID_STATE.get(ctx.E) || new Map(); FLUID_STATE.set(ctx.E, states);   // per engine: embeds never share a sim
    const sk = ctx.ns + key, st = states.get(sk) || {};
    const fresh = V.fresh; for (const t of [V, V2, D, D2, P, P2, C, DV]) t.fresh = false;
    const sim = [sw, sh], aspect = sw / sh;
    const prog = (k, f) => G.program('fl:' + k, f);
    const pSplat = prog('splat', FRAG_FL_SPLAT), pAdv = prog('adv', FRAG_FL_ADVECT), pCurl = prog('curl', FRAG_FL_CURL), pVort = prog('vort', FRAG_FL_VORT),
      pDiv = prog('div', FRAG_FL_DIV), pPress = prog('press', FRAG_FL_PRESS), pGrad = prog('grad', FRAG_FL_GRAD), pScale = prog('scale', FRAG_FL_SCALE);
    const swap = (a, b) => [b, a];
    const pal = p.pal && p.pal.length ? p.pal : ['#ffffff'];
    const inkAt = (t) => { if (p.mode === 'glass') return [1, 1, 1]; const x = ((t % 1) + 1) % 1 * pal.length, i = Math.floor(x) % pal.length, j = (i + 1) % pal.length, f = x - Math.floor(x); const a = hexToRgb(pal[i]), b = hexToRgb(pal[j]); return [0, 1, 2].map((k) => (a[k] + (b[k] - a[k]) * f) / 255); };
    const r = Math.pow(p.radius, 2) * 0.6;
    const splat = (x, y, vx, vy, ink) => {
      G.draw(pSplat, { uSim: sim, uTarget: V, uPoint: [x, y], uValue: [vx, vy, 0], uRadius: r, uAspect: aspect }, V2); [V, V2] = swap(V, V2);
      if (ink) { G.draw(pSplat, { uSim: sim, uTarget: D, uPoint: [x, y], uValue: ink, uRadius: r * 0.9, uAspect: aspect }, D2); [D, D2] = swap(D, D2); }
    };
    const step = (dt, t) => {
      // cursor (editor or web embed): IX is top-down -1..1
      const live = ctx.ns === 'main', hov = live && IX.hover > 0.4, cx = (IX.mouseX + 1) / 2, cy = 1 - (IX.mouseY + 1) / 2;
      if (hov && st.cx != null) {
        const dx = (cx - st.cx) / dt, dy = (cy - st.cy) / dt, sp = Math.hypot(dx, dy);
        if (sp > 0.02) { const ink = inkAt(t * 0.6).map((v) => v * clamp(sp * 0.9, 0.12, 0.55)); splat(cx, cy, dx * sw * p.force * 2, dy * sh * p.force * 2, p.mode === 'liquid' ? null : ink); }
      }
      st.cx = hov ? cx : null; st.cy = hov ? cy : null;
      if (live && (IX.clicks || 0) !== (st.clicks ?? (IX.clicks || 0))) { const ink = inkAt(t * 0.15 + 0.5).map((v) => v * 2); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; splat(cx, cy, Math.cos(a) * 300 * p.force, Math.sin(a) * 300 * p.force, p.mode === 'liquid' ? null : ink); } }
      st.clicks = IX.clicks || 0;
      // self-stir: a smooth wandering point, so it moves on its own
      if (p.auto > 0) {
        const a = t * 0.35 + (L?.seed || 0) * 1.7, x = 0.5 + 0.34 * Math.sin(a * 1.3) * Math.cos(a * 0.47), y = 0.5 + 0.3 * Math.sin(a * 0.9 + 1.1);
        if (st.ax != null) { const k = p.force * p.auto * 3; splat(x, y, (x - st.ax) / dt * sw * k, (y - st.ay) / dt * sh * k, p.mode === 'liquid' ? null : inkAt(t * 0.1).map((v) => v * p.auto * 0.6)); }
        st.ax = x; st.ay = y;
      }
      const U = { uSim: sim, uDt: dt };
      if (p.swirl > 0) { G.draw(pCurl, { ...U, uVel: V }, C); G.draw(pVort, { ...U, uVel: V, uCurl: C, uCurlAmt: p.swirl * 40 }, V2); [V, V2] = swap(V, V2); }
      G.draw(pDiv, { ...U, uVel: V }, DV);
      G.draw(pScale, { ...U, uP: P, uK: 0.8 }, P2); [P, P2] = swap(P, P2);
      for (let i = 0; i < 18; i++) { G.draw(pPress, { ...U, uP: P, uDiv: DV }, P2); [P, P2] = swap(P, P2); }
      G.draw(pGrad, { ...U, uP: P, uVel: V }, V2); [V, V2] = swap(V, V2);
      const fade = 0.08 + p.fade * 2.4;
      G.draw(pAdv, { ...U, uVel: V, uField: V, uDiss: fade * 0.4 }, V2); [V, V2] = swap(V, V2);
      G.draw(pAdv, { ...U, uVel: V, uField: D, uDiss: fade }, D2); [D, D2] = swap(D, D2);
    };
    // time step from the timeline (frame-exact in exports; zero while paused)
    let dt = st.t == null ? 0 : ctx.time - st.t;
    if (dt < 0 || dt > 0.1) dt = 1 / 60;
    // paused timeline (or a still embed): the cursor can still stir it
    if (dt === 0 && ctx.ns === 'main' && (IX.hover > 0.4 || (IX.clicks || 0) !== (st.clicks || 0))) dt = 1 / 60;
    st.t = ctx.time;
    if (fresh) { st.cx = null; st.ax = null; for (let i = 0; i < 90; i++) step(1 / 60, ctx.time - (90 - i) / 60); } // warm start: already swirling on first sight
    else if (dt > 0) step(Math.min(dt, 1 / 30), ctx.time);
    states.set(sk, st); if (states.size > 24) states.delete(states.keys().next().value);
    // keep the newest buffers under their names (swaps moved them around)
    const keep = { v: V, v2: V2, d: D, d2: D2, p: P, p2: P2 };
    for (const n in keep) ctx.E.persist.set(ctx.E.ns + ':' + key + ':' + n, keep[n]);
    return ctx.pass('fx:fluid-show', FRAG_FL_SHOW, { uVel: V, uDye: D, uSim: sim, u_distort: p.distort, u_glow: p.glow, u_shine: p.shine, u_paper: hex01(p.paper || '#f6f1e8'), u_paperMix: p.paperMix ?? 1, u_chroma: p.chroma ?? 0.8, uMode: ['liquid', 'ink', 'thermal', 'watercolor', 'glass'].indexOf(p.mode), ...paletteUniforms(p.pal && p.pal.length ? p.pal : ['#000000', '#ffffff']) }, input);
  },
});

// ============================================================
// Blob Track: the "computer vision" overlay. Finds bright, dark, edgy or moving regions on a coarse grid
// (connected components), then draws tracking boxes, labels and connecting lines over the picture.
// ============================================================
const FRAG_BLOB = frag(`
uniform sampler2D uOver, uMask; uniform float uFill; uniform vec3 uTint;
void main(){
  vec4 b = texture(uSrc, vUv); float m = texture(uMask, vUv).r; vec3 c = b.rgb;
  if (uFill > 0.5 && uFill < 1.5) c = mix(c, 1. - c, m);                           // invert inside boxes
  else if (uFill > 1.5 && uFill < 2.5) c = mix(c, uTint * (0.35 + 0.9 * luma(c)), m * 0.85);  // tint
  else if (uFill > 2.5) { float l = step(0.5, luma(c)); c = mix(c, vec3(l), m); }  // threshold
  vec4 o = texture(uOver, vUv);
  outColor = vec4(mix(c, o.rgb, o.a), b.a);
}`);
const BLOB_PREV = new WeakMap();
defEffect({
  id: 'blobtrack', name: 'Blob Track', cat: 'Display', icon: 'focus',
  desc: 'Computer-vision overlay: tracking boxes, labels and lines lock onto bright, dark, sharp or moving areas.',
  params: [
    { k: 'mode', l: 'Track', t: 'seg', def: 'bright', opts: [['bright', 'Bright'], ['dark', 'Dark'], ['edges', 'Edges'], ['motion', 'Motion']], tip: 'Motion tracks what changes between frames (best on video).' },
    { k: 'threshold', l: 'Threshold', t: 'range', min: 0, max: 1, step: 0.01, def: 0.62 },
    { k: 'count', l: 'Max blobs', t: 'range', min: 1, max: 40, step: 1, def: 12 },
    { k: 'minsize', l: 'Min size', t: 'range', min: 1, max: 60, step: 1, def: 3, tip: 'Ignore tiny specks (in grid cells).' },
    { k: 'detail', l: 'Detail', t: 'range', min: 24, max: 200, step: 1, def: 96, tip: 'Analysis grid width. Higher finds smaller blobs.' },
    { k: 'style', l: 'Boxes', t: 'seg', def: 'brackets', opts: [['box', 'Box'], ['brackets', 'Corners'], ['cross', 'Cross']] },
    { k: 'labels', l: 'Labels', t: 'seg', def: 'data', opts: [['none', 'None'], ['id', 'IDs'], ['data', 'Data']] },
    { k: 'lines', l: 'Connect', t: 'bool', def: true, tip: 'Thin lines join neighbouring blobs.' },
    { k: 'fill', l: 'Inside boxes', t: 'seg', def: 'none', opts: [['none', 'Clear'], ['invert', 'Invert'], ['tint', 'Tint'], ['mono', '1-bit']] },
    { k: 'color', l: 'Color', t: 'color', def: '#f3feab' },
    { k: 'weight', l: 'Line weight', t: 'range', min: 0.5, max: 4, step: 0.1, def: 1.5, unit: 'px' },
    { k: 'size', l: 'Label size', t: 'range', min: 6, max: 28, step: 0.5, def: 14, unit: 'px' },
    { k: 'pad', l: 'Box padding', t: 'range', min: 0, max: 40, step: 0.5, def: 6, unit: 'px' },
    { k: 'flicker', l: 'Live readout', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'Numbers tick and boxes breathe, like a tracker running live.' },
    { k: 'smooth', l: 'Steadiness', t: 'range', min: 0, max: 0.95, step: 0.01, def: 0.7, tip: 'Boxes glide to new positions instead of jumping. Higher is calmer.' },
  ],
  animated: (p) => p.flicker > 0 || p.mode === 'motion',
  run(ctx, p, input, L) {
    const { w, h } = ctx, gw = Math.round(clamp(p.detail, 24, 200)), gh = Math.max(8, Math.round(gw * h / w));
    const small = ctx.copy(input, { w: gw, h: gh });
    const { data } = ctx.readTop(small); ctx.release(small);
    const N = gw * gh, v = new Float32Array(N);
    for (let i = 0; i < N; i++) v[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
    let score = v;
    if (p.mode === 'dark') score = v.map((x) => 1 - x);
    else if (p.mode === 'edges') { score = new Float32Array(N); for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x; score[i] = Math.min(1, Math.hypot(v[i + 1] - v[i - 1], v[i + gw] - v[i - gw]) * 3); } }
    else if (p.mode === 'motion') {
      const st = BLOB_PREV.get(ctx.E) || new Map(); BLOB_PREV.set(ctx.E, st);
      const k = ctx.ns + (L?.id || ''), prev = st.get(k); score = new Float32Array(N);
      if (prev && prev.length === N) for (let i = 0; i < N; i++) score[i] = Math.min(1, Math.abs(v[i] - prev[i]) * 6);
      st.set(k, v);
    }
    // connected components above threshold
    const lab = new Int32Array(N).fill(-1), blobs = [], stack = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      if (lab[i] >= 0 || score[i] < p.threshold) continue;
      let sp = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0, sx = 0, sy = 0, sv = 0; const id = blobs.length;
      stack[sp++] = i; lab[i] = id;
      while (sp) {
        const j = stack[--sp], x = j % gw, y = (j / gw) | 0; n++; sx += x; sy += y; sv += score[j];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const nb = [x > 0 ? j - 1 : -1, x < gw - 1 ? j + 1 : -1, y > 0 ? j - gw : -1, y < gh - 1 ? j + gw : -1];
        for (const q of nb) if (q >= 0 && lab[q] < 0 && score[q] >= p.threshold) { lab[q] = id; stack[sp++] = q; }
      }
      blobs.push({ x0, y0, x1, y1, n, cx: sx / n, cy: sy / n, v: sv / n });
    }
    const keep = blobs.filter((b) => b.n >= p.minsize).sort((a, b) => b.n - a.n).slice(0, Math.round(p.count));
    // order left-to-right so connector lines read like a scan
    keep.sort((a, b) => a.cx - b.cx);
    const fx = w / gw, fy = h / gh, S = (px) => px * ctx.scale;
    const tick = Math.floor(ctx.phase * 24 * (0.5 + p.flicker * 2)); // readouts update in steps
    const boxes = keep.map((b, i) => {
      const br = p.flicker * 0.04 * Math.sin(ctx.phase * TAU * 3 + i * 1.7);
      const pad = S(p.pad), bw = (b.x1 - b.x0 + 1) * fx, bh = (b.y1 - b.y0 + 1) * fy;
      return { x: b.x0 * fx - pad - bw * br, y: b.y0 * fy - pad - bh * br, w: bw + pad * 2 + bw * br * 2, h: bh + pad * 2 + bh * br * 2, cx: (b.cx + 0.5) * fx, cy: (b.cy + 0.5) * fy, v: b.v, n: b.n, i };
    });
    // steadiness: each box eases toward its nearest match from the last frame (editor and embeds; exports stay exact)
    if (p.smooth > 0 && ctx.ns === 'main') {
      const st = BLOB_PREV.get(ctx.E) || new Map(); BLOB_PREV.set(ctx.E, st);
      const k = 'boxes:' + ctx.ns + (L?.id || ''), prev = st.get(k) || [], used = new Set(), a = 1 - p.smooth;
      for (const b of boxes) {
        let best = -1, bd = Infinity;
        prev.forEach((q, j) => { if (used.has(j)) return; const d = Math.hypot(q.cx - b.cx, q.cy - b.cy); if (d < bd) { bd = d; best = j; } });
        if (best >= 0 && bd < Math.max(w, h) * 0.25) { const q = prev[best]; used.add(best); for (const f of ['x', 'y', 'w', 'h', 'cx', 'cy']) b[f] = q[f] + (b[f] - q[f]) * a; }
      }
      st.set(k, boxes.map((b) => ({ ...b })));
    }
    const sig = boxes.map((b) => [b.x | 0, b.y | 0, b.w | 0, b.h | 0].join(',')).join(';');
    const col = p.color, lw = Math.max(0.6, S(p.weight)), fs = Math.max(5, S(p.size));
    const over = ctx.E.canvasTexture(['blob', sig, tick, p.style, p.labels, p.lines, col, lw, fs, w, h, Fonts.epoch].join('|'), w, h, (c) => {
      c.clearRect(0, 0, w, h); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = lw;
      c.font = `500 ${fs}px "JetBrains Mono", ui-monospace, monospace`; c.textBaseline = 'bottom';
      if (p.lines && boxes.length > 1) { c.globalAlpha = 0.55; c.beginPath(); for (let i = 1; i < boxes.length; i++) { c.moveTo(boxes[i - 1].cx, boxes[i - 1].cy); c.lineTo(boxes[i].cx, boxes[i].cy); } c.stroke(); c.globalAlpha = 1; }
      for (const b of boxes) {
        if (p.style === 'box') c.strokeRect(b.x, b.y, b.w, b.h);
        else if (p.style === 'brackets') { const k = Math.min(b.w, b.h) * 0.28; c.beginPath();
          for (const [x, y, dx, dy] of [[b.x, b.y, 1, 1], [b.x + b.w, b.y, -1, 1], [b.x, b.y + b.h, 1, -1], [b.x + b.w, b.y + b.h, -1, -1]]) { c.moveTo(x + dx * k, y); c.lineTo(x, y); c.lineTo(x, y + dy * k); }
          c.stroke(); }
        else { const k = Math.max(4, Math.min(b.w, b.h) * 0.25); c.beginPath(); c.moveTo(b.cx - k, b.cy); c.lineTo(b.cx + k, b.cy); c.moveTo(b.cx, b.cy - k); c.lineTo(b.cx, b.cy + k); c.stroke(); }
        if (p.labels !== 'none') {
          const r = rng(b.i * 97 + tick * 13 + 1);
          const txt = p.labels === 'id' ? `ID ${String(b.i + 1).padStart(2, '0')}` : `${String(b.i + 1).padStart(2, '0')}  ${(b.cx / w).toFixed(3)} ${(b.cy / h).toFixed(3)}  ${(b.v * (0.97 + r() * 0.06)).toFixed(2)}`;
          c.fillText(txt, b.x, b.y - lw * 2);
        }
      }
    });
    const mask = p.fill === 'none' ? null : ctx.E.canvasTexture(['blobm', sig, w, h].join('|'), w, h, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (const b of boxes) c.fillRect(b.x, b.y, b.w, b.h); });
    return ctx.pass('fx:blobtrack', FRAG_BLOB, { uOver: over, uMask: mask || over, uFill: mask ? ['none', 'invert', 'tint', 'mono'].indexOf(p.fill) : 0, uTint: hex01(col) }, input);
  },
});

// ============================================================
// Particles: the picture rebuilt from tens of thousands of particles (GPU state, spring physics).
// The cursor pushes them away, clicks blast them out, and they spring home.
// ============================================================
const FRAG_PT_STEP = frag(`
uniform sampler2D uState; uniform vec2 uGrid; uniform vec3 uMouse; uniform float uDt, uK, uDamp, uRadius, uForce, uBurst, uFlow, uAspect, uInit, uMode;
uniform float uAge, uIntro, uStagger, uSwirl, uExit; uniform int uFrom;
// order in which particles take off (0 first, 1 last) for each entrance
float order(vec2 h, vec2 id){
  vec2 c = h - 0.5; float r = clamp(length(c) * 1.4, 0., 1.), j = hash12(id * 1.3 + uSeed) * 0.15;
  if (uFrom == 2) return h.x * 0.85 + j;                    // from left
  if (uFrom == 3) return (1. - h.x) * 0.85 + j;             // from right
  if (uFrom == 4) return (1. - h.y) * 0.85 + j;             // from top
  if (uFrom == 5) return h.y * 0.85 + j;                    // from bottom
  if (uFrom == 1 || uFrom == 6) return r * 0.85 + j;        // burst / vortex: centre out
  if (uFrom == 7) return (1. - r) * 0.85 + j;               // implode: edges first
  return hash12(id + uSeed);                                // dust / shatter: random
}
vec2 startPos(vec2 h, vec2 id){
  float a = hash12(id + uSeed), b = hash12(id.yx + 7.3 + uSeed); vec2 c = h - 0.5;
  if (uFrom == 1) return 0.5 + (vec2(a, b) - 0.5) * 0.03;                                      // burst from the centre
  if (uFrom == 2) return vec2(-0.08 - a * 0.5, h.y + (b - 0.5) * 0.25);
  if (uFrom == 3) return vec2(1.08 + a * 0.5, h.y + (b - 0.5) * 0.25);
  if (uFrom == 4) return vec2(h.x + (a - 0.5) * 0.25, 1.08 + b * 0.5);
  if (uFrom == 5) return vec2(h.x + (a - 0.5) * 0.25, -0.08 - b * 0.5);
  if (uFrom == 6) { float ang = atan(c.y, c.x) - 2.4 - a * 1.2, rr = 0.75 + b * 0.35; return 0.5 + vec2(cos(ang), sin(ang)) * rr * vec2(1. / uAspect, 1.) * max(uAspect, 1.); }
  if (uFrom == 7) { float ang = a * 6.2831853, rr = 0.9 + b * 0.25; return 0.5 + vec2(cos(ang), sin(ang)) * rr * vec2(1. / uAspect, 1.) * max(uAspect, 1.); }
  if (uFrom == 8) return h + normalize(c + 1e-4) * (0.35 + a * 0.9);                          // shatter outward
  return vec2(a, b) * 1.4 - 0.2;                                                                // dust
}
void main(){
  vec2 id = floor(gl_FragCoord.xy), home = (id + 0.5) / uGrid;
  vec4 s = texture(uState, home);
  vec2 pos = s.xy, vel = s.zw;
  if (uInit > 1.5) { pos = startPos(home, id); vel = vec2(0.); }
  else if (uInit > 0.5) { pos = home; vel = vec2(0.); }
  // entrance: each particle switches its spring on at its own moment (stagger), then eases in
  float delay = order(home, id) * uStagger * uIntro * 0.7;
  float on = smoothstep(delay, delay + uIntro * 0.45 + 0.05, uAge) * (1. - uExit);
  vec2 d = pos - uMouse.xy; d.x *= uAspect; float r = length(d);
  vec2 dir = r > 1e-5 ? d / r : vec2(0., 1.); dir.x /= uAspect;
  vec2 f = (home - pos) * uK * on;                                    // spring home
  float fall = exp(-r * r / (uRadius * uRadius));
  f += dir * fall * uForce * uMouse.z * (uMode > 0.5 ? -0.6 : 1.);     // repel (or attract)
  f += dir * exp(-r * r / (uRadius * uRadius * 6.)) * uBurst;          // click shockwave
  float t = uTime * 0.6;
  if (uFlow > 0.) f += vec2(sin(home.y * 17. + t + sin(home.x * 9.)), cos(home.x * 15. - t + sin(home.y * 7.))) * uFlow * 0.25;
  // swirl while travelling: a smooth curl field, strongest far from home (and when leaving)
  float away = smoothstep(0.0, 0.25, length(home - pos));
  float sw = uSwirl * (away * (1. - on * 0.6) + uExit * 1.5);
  if (sw > 0.) { vec2 q = pos * 5.; f += vec2(sin(q.y + t * 1.7 + cos(q.x * 0.7)), -sin(q.x + t * 1.3 + cos(q.y * 0.8))) * sw * 1.6; }
  if (uFrom == 6) { vec2 c = pos - 0.5; f += vec2(-c.y, c.x) * 3.5 * (1. - on) * uSwirl; }    // vortex spin
  if (uExit > 0.) { vec2 c = pos - 0.5; f += normalize(c + 1e-4) * uExit * 0.9; }               // drift away at the end of the loop
  vel = vel * exp(-uDamp * (0.35 + 0.65 * on) * uDt) + f * uDt;
  pos += vel * uDt;
  outColor = vec4(pos, vel);
}`);
const FRAG_PT_BG = frag(`uniform vec3 uBg; uniform float uShow; void main(){ vec4 c = texture(uSrc, vUv); outColor = vec4(mix(uBg, c.rgb, uShow), 1.); }`);
const VERT_PT = `#version 300 es
precision highp float;
uniform sampler2D uState, uImg; uniform vec2 uGrid; uniform float uSize, uSizeLum, uLumCut;
out vec3 vCol; out float vSpeed;
void main(){
  int i = gl_VertexID; ivec2 c = ivec2(i % int(uGrid.x), i / int(uGrid.x));
  vec4 s = texelFetch(uState, c, 0);
  vec2 home = (vec2(c) + 0.5) / uGrid;
  vec3 col = texture(uImg, home).rgb; float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vCol = col; vSpeed = length(s.zw);
  float sz = uSize * mix(1., 0.15 + 1.1 * l, uSizeLum);
  gl_Position = l < uLumCut ? vec4(2., 2., 2., 1.) : vec4(s.xy * 2. - 1., 0., 1.); gl_PointSize = max(sz, 1.);
}`;
const FRAG_PT_DRAW = `#version 300 es
precision highp float;
in vec3 vCol; in float vSpeed; uniform float uRound, uGlow, uMono; uniform vec3 uInk; out vec4 outColor;
void main(){
  vec2 q = gl_PointCoord * 2. - 1.; float r = length(q);
  float a = uRound > 0.5 ? smoothstep(1., 0.72, r) : 1.;
  if (a <= 0.) discard;
  vec3 c = uMono > 0.5 ? uInk : vCol;
  c += c * min(vSpeed * 1.5, 2.) * uGlow;                                 // fast particles glow
  outColor = vec4(c * a, a);
}`;

// entrance settings shared by Particles, Dot Swarm and Particle Logo
const INTRO_FROM = [['dust', 'Dust cloud'], ['burst', 'Burst from centre'], ['left', 'Sweep from left'], ['right', 'Sweep from right'], ['top', 'Rain down'], ['bottom', 'Rise up'], ['vortex', 'Vortex'], ['implode', 'Implode from edges'], ['shatter', 'Shatter in']];
const INTRO_PARAMS = (defAssemble) => [
  { k: 'assemble', l: 'Fly in', t: 'seg', def: defAssemble, opts: [['off', 'Off'], ['once', 'Once'], ['loop', 'Loop']], tip: 'The picture forms out of a swarm of particles at the start (Once) or at the start of every loop (Loop).' },
  { k: 'start', l: 'Entrance', t: 'select', def: 'dust', opts: INTRO_FROM, show: (p) => p.assemble !== 'off' },
  { k: 'introT', l: 'Fly-in time', t: 'range', min: 0.4, max: 6, step: 0.1, def: 2.2, unit: 's', show: (p) => p.assemble !== 'off' },
  { k: 'stagger', l: 'Stagger', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, show: (p) => p.assemble !== 'off', tip: 'Particles set off one after another, in the order of the entrance.' },
  { k: 'swirl', l: 'Swirl', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45, show: (p) => p.assemble !== 'off', tip: 'A fluid current the particles ride on the way in.' },
  { k: 'exit', l: 'Fly out', t: 'seg', def: 'none', opts: [['none', 'Hold'], ['out', 'Fly out']], show: (p) => p.assemble === 'loop', tip: 'Scatter away at the end of each loop, then fly back in.' },
];
function introUniforms(p, st, ctx, fly) {
  if (fly) st.start = ctx.time;
  const age = p.assemble === 'off' || st.start == null ? 99 : Math.max(0, ctx.time - st.start);
  const exit = p.assemble === 'loop' && p.exit === 'out' ? smoothstep(0.8, 0.97, ctx.phase) : 0;
  return { uAge: age, uIntro: p.introT ?? 2.2, uStagger: p.stagger ?? 0.6, uSwirl: p.swirl ?? 0.45, uExit: exit, uFrom: Math.max(0, INTRO_FROM.findIndex((o) => o[0] === p.start)) };
}
const PT_STATE = new WeakMap();
defEffect({
  id: 'particles', name: 'Particles', cat: 'Interactive', icon: 'stars',
  desc: 'Your picture rebuilt from thousands of particles. The cursor scatters them, clicks blast them out, and they spring back home.',
  params: [
    { k: 'spacing', l: 'Particle spacing', t: 'range', min: 2, max: 24, step: 0.5, def: 5, unit: 'px', tip: 'Smaller = more particles (up to about 250,000).' },
    { k: 'size', l: 'Particle size', t: 'range', min: 0.2, max: 2, step: 0.01, def: 0.85 },
    { k: 'lumsize', l: 'Size by brightness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'cut', l: 'Hide dark', t: 'range', min: 0, max: 0.6, step: 0.01, def: 0.04, tip: 'Skip particles darker than this.' },
    { k: 'shape', l: 'Shape', t: 'seg', def: 'round', opts: [['round', 'Round'], ['square', 'Square']] },
    ...INTRO_PARAMS('off'),
    { k: 'push', l: 'Cursor', t: 'seg', def: 'repel', opts: [['repel', 'Repel'], ['attract', 'Attract']] },
    { k: 'radius', l: 'Cursor radius', t: 'range', min: 0.02, max: 0.6, step: 0.005, def: 0.11 },
    { k: 'force', l: 'Cursor force', t: 'range', min: 0, max: 30, step: 0.1, def: 7 },
    { k: 'spring', l: 'Spring', t: 'range', min: 0.2, max: 60, step: 0.1, def: 14, tip: 'How hard particles pull back home.' },
    { k: 'damping', l: 'Damping', t: 'range', min: 0.5, max: 20, step: 0.1, def: 5 },
    { k: 'flow', l: 'Drift', t: 'range', min: 0, max: 1, step: 0.01, def: 0.05, tip: 'A gentle current that keeps them alive.' },
    { k: 'glow', l: 'Speed glow', t: 'range', min: 0, max: 2, step: 0.01, def: 0.6 },
    { k: 'mono', l: 'Single color', t: 'bool', def: false },
    { k: 'ink', l: 'Particle color', t: 'color', def: '#ffcf6b', show: (p) => p.mono },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'show', l: 'Show image behind', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, dw = ctx.ns === 'thumb' ? ctx.w : ctx.w / Math.max(ctx.scale, 0.05), dh = ctx.ns === 'thumb' ? ctx.h : ctx.h / Math.max(ctx.scale, 0.05);
    const sp = Math.max(ctx.ns === 'thumb' ? 3 : 1, p.spacing);
    let gx = Math.round(dw / sp), gy = Math.round(dh / sp);
    const k = Math.min(1, Math.sqrt(250000 / (gx * gy))); gx = Math.max(8, Math.round(gx * k)); gy = Math.max(8, Math.round(gy * k));
    const key = 'pt:' + (L?.id || 'x');
    let A = ctx.persistent(key + ':a', gx, gy, 32), B = ctx.persistent(key + ':b', gx, gy, 32); // positions need full float precision
    const fresh = A.fresh || B.fresh; A.fresh = B.fresh = false;
    const states = PT_STATE.get(ctx.E) || new Map(); PT_STATE.set(ctx.E, states);
    const sk = ctx.ns + key, st = states.get(sk) || {};
    let dt = st.t == null ? 0 : ctx.time - st.t; if (dt < 0 || dt > 0.1) dt = 1 / 60;
    const live = ctx.ns === 'main', clicks = IX.clicks || 0;
    if (dt === 0 && live && (IX.hover > 0.05 || clicks !== (st.clicks ?? clicks))) dt = 1 / 60;
    const wrapped = st.phase != null && ctx.phase < st.phase - 0.5;
    st.t = ctx.time; st.phase = ctx.phase;
    // stills, thumbnails and posters (a fresh sim that isn't starting at the loop's top) show the finished picture
    const settled = fresh && ctx.ns !== 'main' && ctx.time > 0.05;
    const fly = !settled && p.assemble !== 'off' && (fresh || (p.assemble === 'loop' && wrapped));
    const burst = live && st.clicks != null && clicks !== st.clicks ? 60 : 0; st.clicks = clicks;
    states.set(sk, st); if (states.size > 24) states.delete(states.keys().next().value);
    const mouse = live ? [(IX.mouseX + 1) / 2, 1 - (IX.mouseY + 1) / 2, clamp(IX.hover)] : [0.5, 0.5, 0];
    const step = G.program('pt:step', FRAG_PT_STEP);
    const U = { ...ctx.common, ...introUniforms(p, st, ctx, fly), uSeed: (L?.seed || 0) + (st.n = (st.n || 0) + (fly ? 1 : 0)), uGrid: [gx, gy], uMouse: mouse, uK: p.spring * 4, uDamp: p.damping, uRadius: p.radius, uForce: p.force * 3, uFlow: p.flow, uAspect: dw / dh, uMode: p.push === 'attract' ? 1 : 0 };
    if (fresh || fly) { G.draw(step, { ...U, uInit: fly ? 2 : 1, uDt: 0, uBurst: 0, uState: B }, A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B); }
    if (dt > 0 && !(fresh && !fly)) {
      // two half-steps for stability with stiff springs
      for (let i = 0; i < 2; i++) { G.draw(step, { ...U, uInit: 0, uDt: dt / 2, uBurst: i === 0 ? burst : 0, uState: A }, B); const t = A; A = B; B = t; }
      ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B);
    }
    const out = ctx.pass('fx:pt-bg', FRAG_PT_BG, { uBg: hex01(p.bg), uShow: p.show }, input);
    const draw = G.program('pt:draw', FRAG_PT_DRAW, VERT_PT);
    const px = Math.max(1, (ctx.w / gx) * p.size);
    G.points(draw, { uState: A, uImg: input, uGrid: [gx, gy], uSize: px, uSizeLum: p.lumsize, uLumCut: p.cut, uRound: p.shape === 'round' ? 1 : 0, uGlow: p.glow, uMono: p.mono ? 1 : 0, uInk: hex01(p.ink) }, out, gx * gy);
    return out;
  },
});
CURSOR_FX.add('particles');

// ============================================================
// Water ripples: a height-field wave simulation. The cursor drops rings into it; the picture refracts.
// ============================================================
const FRAG_WV_STEP = frag(`
uniform sampler2D uState; uniform vec2 uSim; uniform vec4 uDrop; uniform float uDamp, uInit;
void main(){
  vec2 uv = gl_FragCoord.xy / uSim, t = 1. / uSim;
  if (uInit > 0.5) { outColor = vec4(0.); return; }
  vec4 s = texture(uState, uv);                                       // r = height, g = previous height
  float avg = (texture(uState, uv + vec2(t.x, 0.)).r + texture(uState, uv - vec2(t.x, 0.)).r + texture(uState, uv + vec2(0., t.y)).r + texture(uState, uv - vec2(0., t.y)).r) * 0.5;
  float h = (avg - s.g) * uDamp;
  vec2 d = (uv - uDrop.xy) * vec2(uSim.x / uSim.y, 1.); float r = length(d);
  h += uDrop.w * smoothstep(uDrop.z, 0., r);
  outColor = vec4(h, s.r, 0., 1.);
}`);
const FRAG_WV_SHOW = frag(`
uniform sampler2D uState; uniform vec2 uSim; uniform float u_refract, u_shine, u_tint; uniform vec3 u_water;
void main(){
  vec2 t = 1. / uSim;
  float hx = texture(uState, vUv + vec2(t.x, 0.)).r - texture(uState, vUv - vec2(t.x, 0.)).r;
  float hy = texture(uState, vUv + vec2(0., t.y)).r - texture(uState, vUv - vec2(0., t.y)).r;
  vec3 n = normalize(vec3(-hx, -hy, 0.08));
  vec4 c = texture(uSrc, clamp(vUv + n.xy * u_refract * 0.06, 0., 1.));
  float spec = pow(max(dot(reflect(vec3(0., 0., -1.), n), normalize(vec3(-0.4, 0.5, 0.75))), 0.), 40.) * u_shine;
  vec3 col = mix(c.rgb, c.rgb * u_water * 1.2, u_tint * (1. - n.z) * 6.);
  outColor = vec4(col + spec, c.a);
}`);
const WV_STATE = new WeakMap();
defEffect({
  id: 'ripples', name: 'Water Ripples', cat: 'Interactive', icon: 'ripple',
  desc: 'A real water surface: the cursor drops rings that spread, bounce and refract the picture. Rain mode drips on its own.',
  params: [
    { k: 'size', l: 'Drop size', t: 'range', min: 0.005, max: 0.1, step: 0.001, def: 0.02 },
    { k: 'strength', l: 'Strength', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8 },
    { k: 'refract', l: 'Refraction', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'damping', l: 'Calm', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'Higher settles the water faster.' },
    { k: 'shine', l: 'Highlights', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8 },
    { k: 'tint', l: 'Water tint', t: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
    { k: 'water', l: 'Water color', t: 'color', def: '#7fc8ff' },
    { k: 'rain', l: 'Rain drops', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15, tip: 'Random drops so it moves on its own, and in exports.' },
    { k: 'quality', l: 'Resolution', t: 'seg', def: 'med', opts: [['low', 'Fast'], ['med', 'Balanced'], ['high', 'Fine']] },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, div = { low: 4, med: 2.5, high: 1.6 }[p.quality] || 2.5;
    const dw = ctx.ns === 'thumb' ? ctx.w : ctx.w / Math.max(ctx.scale, 0.05), dh = ctx.ns === 'thumb' ? ctx.h : ctx.h / Math.max(ctx.scale, 0.05);
    const sw = clamp(Math.round(dw / div), 16, 1400), sh = clamp(Math.round(dh / div), 16, 1400);
    const key = 'wv:' + (L?.id || 'x');
    let A = ctx.persistent(key + ':a', sw, sh, true), B = ctx.persistent(key + ':b', sw, sh, true);
    const fresh = A.fresh || B.fresh; A.fresh = B.fresh = false;
    const states = WV_STATE.get(ctx.E) || new Map(); WV_STATE.set(ctx.E, states);
    const sk = ctx.ns + key, st = states.get(sk) || {};
    let dt = st.t == null ? 0 : ctx.time - st.t; if (dt < 0 || dt > 0.1) dt = 1 / 60;
    const live = ctx.ns === 'main';
    if (dt === 0 && live && IX.hover > 0.05) dt = 1 / 60;
    st.t = ctx.time; states.set(sk, st); if (states.size > 24) states.delete(states.keys().next().value);
    const prog = G.program('wv:step', FRAG_WV_STEP), U = { uSim: [sw, sh], uDamp: 0.999 - p.damping * 0.03 };
    if (fresh) { G.draw(prog, { ...U, uInit: 1, uState: B, uDrop: [0, 0, 0, 0] }, A); G.draw(prog, { ...U, uInit: 1, uState: A, uDrop: [0, 0, 0, 0] }, B); }
    const steps = dt > 0 ? Math.max(1, Math.round(dt * 120)) : 0;
    const r = rng(((ctx.time * 997) | 0) + 1);
    for (let i = 0; i < steps; i++) {
      let drop = [0, 0, 0, 0];
      if (i === 0 && live && IX.hover > 0.3) { const cx = (IX.mouseX + 1) / 2, cy = 1 - (IX.mouseY + 1) / 2; if (st.cx == null || Math.hypot(cx - st.cx, cy - st.cy) > 0.004) drop = [cx, cy, p.size, -p.strength * 0.5]; st.cx = cx; st.cy = cy; }
      else if (i === 0 && p.rain > 0 && r() < p.rain * 0.5) drop = [r(), r(), p.size * (0.5 + r()), -p.strength * 0.6];
      if (!live) st.cx = null;
      G.draw(prog, { ...U, uInit: 0, uState: A, uDrop: drop }, B); const t = A; A = B; B = t;
    }
    if (steps % 2 === 1) { ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B); }
    return ctx.pass('fx:wv-show', FRAG_WV_SHOW, { uState: A, uSim: [sw, sh], u_refract: p.refract, u_shine: p.shine, u_tint: p.tint, u_water: hex01(p.water) }, input);
  },
});
CURSOR_FX.add('ripples');

// ---- Pinch / bulge: a lens that can follow the cursor ----
defEffect({
  id: 'bulge', name: 'Pinch / Bulge', cat: 'Interactive', icon: 'lens',
  desc: 'Magnify or pinch the picture inside a soft circle. With Follow cursor, it becomes a lens that tracks the pointer.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: -1, max: 1, step: 0.01, def: 0.5, tip: 'Positive bulges (magnifies), negative pinches.' },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.05, max: 1, step: 0.005, def: 0.28 },
    { k: 'follow', l: 'Follow cursor', t: 'bool', def: true },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, show: (p) => !p.follow },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, show: (p) => !p.follow },
    { k: 'edge', l: 'Lens edge', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25, tip: 'A thin glassy rim around the lens.' },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
  ],
  uniforms(p, ctx) {
    const live = p.follow && ctx.ns === 'main';
    return { uC: live ? [(IX.mouseX + 1) / 2, (IX.mouseY + 1) / 2] : [p.cx, p.cy], uOn: live ? clamp(IX.hover) : 1 };
  },
  frag: frag(`
uniform float u_amount, u_radius, u_edge, u_chroma; uniform vec2 uC; uniform float uOn;
void main(){
  vec2 p = pxTop(), c = uC * uRes; float mn = min(uRes.x, uRes.y), R = u_radius * mn * 0.5;
  vec2 d = p - c; float r = length(d) / R;
  float k = r < 1. ? pow(r, 1. + u_amount * uOn * 1.4) / max(r, 1e-4) : 1.;   // radial remap inside the lens
  vec2 q = c + d * k;
  float ca = u_chroma * uOn * 2.5 * smoothstep(0.4, 1., r) * step(r, 1.);
  vec2 dir = normalize(d + 1e-4);
  vec3 col = vec3(srcTop(q + dir * ca).r, srcTop(q).g, srcTop(q - dir * ca).b);
  float rim = smoothstep(0.92, 1., r) * smoothstep(1.06, 1., r) * u_edge * uOn;
  outColor = vec4(col + rim * 0.6, srcTop(q).a);
}`),
});
CURSOR_FX.add('bulge');


// ============================================================
// Particle Logo: a word or your logo (SVG/PNG) built from particles. It assembles, scatters from the
// cursor, and re-forms. Each grid cell is one particle; cells outside the shape are simply not drawn.
// ============================================================
const VERT_LOGO = `#version 300 es
precision highp float;
uniform sampler2D uState, uMask; uniform vec2 uGrid; uniform float uSize, uColMode; uniform vec3 uInk, uInk2;
out vec3 vCol; out float vSpeed;
void main(){
  int i = gl_VertexID; ivec2 c = ivec2(i % int(uGrid.x), i / int(uGrid.x));
  vec4 s = texelFetch(uState, c, 0), m = texelFetch(uMask, c, 0);
  vec2 home = (vec2(c) + 0.5) / uGrid;
  vCol = uColMode < 0.5 ? uInk : uColMode < 1.5 ? mix(uInk, uInk2, clamp(home.x * 0.8 + (1. - home.y) * 0.4 - 0.1, 0., 1.)) : m.rgb / max(m.a, 1e-3);
  vSpeed = length(s.zw);
  // hidden particles go off-screen: a zero point size is still drawn as one pixel
  gl_Position = m.a > 0.5 ? vec4(s.xy * 2. - 1., 0., 1.) : vec4(2., 2., 2., 1.); gl_PointSize = uSize;
}`;
const ASSETS = new Map();
// decode an image data URL once; emits 'asset' when it's ready so the scene redraws
function assetImage(url) {
  if (!url) return null;
  let a = ASSETS.get(url);
  if (!a) { a = { img: new Image(), ok: false }; a.img.onload = () => { a.ok = true; bus.emit('asset'); }; a.img.src = url; ASSETS.set(url, a); if (ASSETS.size > 12) ASSETS.delete(ASSETS.keys().next().value); }
  return a.ok ? a.img : null;
}
const strHash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i += Math.max(1, (s.length / 4096) | 0)) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length; };
defEffect({
  id: 'logoparticles', name: 'Particle Logo', cat: 'Interactive', icon: 'type', first: true,
  desc: 'Your word or logo (SVG/PNG) built from particles. It assembles, scatters from the cursor and clicks, then springs back into shape.',
  params: [
    { k: 'from', l: 'Shape', t: 'seg', def: 'text', opts: [['text', 'Text'], ['image', 'Logo file']] },
    { k: 'text', l: 'Text', t: 'text', def: 'PHOSPHOR', show: (p) => p.from === 'text' },
    { k: 'font', l: 'Font', t: 'select', def: 'Unbounded', opts: FONT_OPTS, font: true, show: (p) => p.from === 'text' },
    { k: 'logo', l: 'Logo', t: 'image', def: '', show: (p) => p.from === 'image', tip: 'SVG or PNG with a transparent background works best.' },
    { k: 'scale', l: 'Logo size', t: 'range', min: 0.2, max: 1, step: 0.01, def: 0.78 },
    { k: 'spacing', l: 'Particle spacing', t: 'range', min: 2, max: 16, step: 0.5, def: 4, unit: 'px' },
    { k: 'size', l: 'Particle size', t: 'range', min: 0.2, max: 2, step: 0.01, def: 1.1 },
    { k: 'colors', l: 'Color', t: 'seg', def: 'gradient', opts: [['ink', 'Solid'], ['gradient', 'Gradient'], ['logo', 'Original']] },
    { k: 'ink', l: 'Color', t: 'color', def: '#f39c34' },
    { k: 'ink2', l: 'Second color', t: 'color', def: '#ffe3a3', show: (p) => p.colors === 'gradient' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'show', l: 'Show image behind', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    ...INTRO_PARAMS('once'),
    { k: 'push', l: 'Cursor', t: 'seg', def: 'repel', opts: [['repel', 'Repel'], ['attract', 'Attract']] },
    { k: 'radius', l: 'Cursor radius', t: 'range', min: 0.02, max: 0.6, step: 0.005, def: 0.1 },
    { k: 'force', l: 'Cursor force', t: 'range', min: 0, max: 30, step: 0.1, def: 8 },
    { k: 'spring', l: 'Spring', t: 'range', min: 0.2, max: 60, step: 0.1, def: 9 },
    { k: 'damping', l: 'Damping', t: 'range', min: 0.5, max: 20, step: 0.1, def: 4.5 },
    { k: 'flow', l: 'Drift', t: 'range', min: 0, max: 1, step: 0.01, def: 0.04 },
    { k: 'glow', l: 'Speed glow', t: 'range', min: 0, max: 2, step: 0.01, def: 0.9 },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, thumb = ctx.ns === 'thumb', dw = thumb ? ctx.w : ctx.w / Math.max(ctx.scale, 0.05), dh = thumb ? ctx.h : ctx.h / Math.max(ctx.scale, 0.05);
    const sp = Math.max(thumb ? 2.5 : 1, p.spacing);
    let gx = Math.round(dw / sp), gy = Math.round(dh / sp);
    const k = Math.min(1, Math.sqrt(250000 / (gx * gy))); gx = Math.max(8, Math.round(gx * k)); gy = Math.max(8, Math.round(gy * k));
    // the shape mask, drawn at one pixel per particle
    const img = p.from === 'image' ? assetImage(p.logo) : null;
    if (p.from === 'text') Fonts.ensure(p.font);
    const msig = [p.from, p.from === 'text' ? p.text + '|' + p.font + '|' + Fonts.epoch : strHash(p.logo || '') + (img ? 1 : 0), p.scale, gx, gy].join('|');
    const mask = ctx.E.canvasTexture('lgm|' + msig, gx, gy, (c) => {
      c.clearRect(0, 0, gx, gy);
      if (p.from === 'text') {
        const lines = String(p.text || ' ').split('\n'); c.font = `700 100px "${p.font}", system-ui, sans-serif`;
        const tw = Math.max(1, ...lines.map((l) => c.measureText(l).width)), th = 100 * 1.05 * lines.length;
        const fs = 100 * Math.min((gx * p.scale) / tw, (gy * p.scale) / th);
        c.font = `700 ${fs}px "${p.font}", system-ui, sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        lines.forEach((l, i) => c.fillText(l, gx / 2, gy / 2 + (i - (lines.length - 1) / 2) * fs * 1.05));
      } else if (img) {
        const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1, f = Math.min((gx * p.scale) / iw, (gy * p.scale) / ih);
        c.drawImage(img, (gx - iw * f) / 2, (gy - ih * f) / 2, iw * f, ih * f);
        // opaque logos (no transparency): keep the darker-than-background parts as the shape
        const d = c.getImageData(0, 0, gx, gy), px = d.data; let opaque = true;
        for (let i = 3; i < px.length; i += 4 * 7) if (px[i] < 250 && px[i] > 0) { opaque = false; break; }
        if (opaque) { const bl = (px[0] + px[1] + px[2]) / 3; for (let i = 0; i < px.length; i += 4) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; px[i + 3] = px[i + 3] && Math.abs(l - bl) > 40 ? 255 : 0; } c.putImageData(d, 0, 0); }
      }
    });
    const key = 'lg:' + (L?.id || 'x');
    let A = ctx.persistent(key + ':a', gx, gy, 32), B = ctx.persistent(key + ':b', gx, gy, 32); // positions need full float precision
    const fresh = A.fresh || B.fresh; A.fresh = B.fresh = false;
    const states = PT_STATE.get(ctx.E) || new Map(); PT_STATE.set(ctx.E, states);
    const sk = ctx.ns + key, st = states.get(sk) || {};
    let dt = st.t == null ? 0 : ctx.time - st.t; if (dt < 0 || dt > 0.1) dt = 1 / 60;
    const live = ctx.ns === 'main', clicks = IX.clicks || 0;
    if (dt === 0 && live && (IX.hover > 0.05 || clicks !== (st.clicks ?? clicks))) dt = 1 / 60;
    const wrapped = st.phase != null && ctx.phase < st.phase - 0.5;
    const reshape = st.msig != null && st.msig !== msig;
    st.t = ctx.time; st.phase = ctx.phase; st.msig = msig;
    const burst = live && st.clicks != null && clicks !== st.clicks ? 60 : 0; st.clicks = clicks;
    states.set(sk, st); if (states.size > 24) states.delete(states.keys().next().value);
    const settled = fresh && ctx.ns !== 'main' && ctx.time > 0.05;
    const fly = !settled && p.assemble !== 'off' && (fresh || reshape || (p.assemble === 'loop' && wrapped));
    const init = fly ? 2 : fresh ? 1 : 0;
    const mouse = live ? [(IX.mouseX + 1) / 2, 1 - (IX.mouseY + 1) / 2, clamp(IX.hover)] : [0.5, 0.5, 0];
    const step = G.program('pt:step', FRAG_PT_STEP);
    const U = { ...ctx.common, ...introUniforms(p, st, ctx, fly), uSeed: (L?.seed || 0) + (st.n = (st.n || 0) + (fly ? 1 : 0)), uGrid: [gx, gy], uMouse: mouse, uK: p.spring * 4, uDamp: p.damping, uRadius: p.radius, uForce: p.force * 3, uFlow: p.flow, uAspect: dw / dh, uMode: p.push === 'attract' ? 1 : 0 };
    if (init) { G.draw(step, { ...U, uInit: init, uDt: 0, uBurst: 0, uState: B }, A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B); }
    if (dt > 0 && !(init && !fly)) {
      for (let i = 0; i < 2; i++) { G.draw(step, { ...U, uInit: 0, uDt: dt / 2, uBurst: i === 0 ? burst : 0, uState: A }, B); const t = A; A = B; B = t; }
      ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B);
    }
    const out = ctx.pass('fx:pt-bg', FRAG_PT_BG, { uBg: hex01(p.bg), uShow: p.show }, input);
    const draw = G.program('lg:draw', FRAG_PT_DRAW, VERT_LOGO);
    G.points(draw, { uState: A, uMask: mask, uGrid: [gx, gy], uSize: Math.max(1, (ctx.w / gx) * p.size), uColMode: ['ink', 'gradient', 'logo'].indexOf(p.colors), uInk: hex01(p.ink), uInk2: hex01(p.ink2), uRound: 1, uGlow: p.glow, uMono: 0 }, out, gx * gy);
    return out;
  },
});
CURSOR_FX.add('logoparticles');


// ============================================================
// Generator layer: any generator (gradient, plasma, halftone waves, clouds…) as an effect over your image.
// Mixing is done by the layer's own Opacity and Blend, so every blend mode works.
// ============================================================
// starting looks for each generator when blended over an image: colorful settings and a blend mode that suits it
const BLEND_PRESETS = {
  orb: { blend: 'screen', opacity: 0.9, gp: { obj: '#f39c34', bg: '#000000', bg2: '#000000', mat: 'metal' } },
  gradient: { blend: 'overlay', opacity: 0.9, gp: { angle: 120, pal: ['#2a0b4a', '#ff2a6d', '#ffb000'] } },
  noise: { blend: 'soft light', opacity: 1, gp: { contrast: 1.8, pal: ['#04060d', '#1f5ea8', '#ff7a1a', '#ffe3a3'] } },
  liquid: { blend: 'overlay', opacity: 0.85 },
  plasma: { blend: 'soft light', opacity: 0.95 },
  voronoi: { blend: 'screen', opacity: 0.8, gp: { pal: ['#000000', '#000000', '#ffcf6b'] } },
  rings: { blend: 'overlay', opacity: 0.75, gp: { pal: ['#000000', '#ff2a6d'] } },
  lines: { blend: 'screen', opacity: 0.8, gp: { pal: ['#000000', '#2ec5ff'] } },
  lissajous: { blend: 'screen', opacity: 1 },
  tunnel: { blend: 'overlay', opacity: 0.8 },
  stars: { blend: 'screen', opacity: 1 },
  topo: { blend: 'screen', opacity: 0.85, gp: { pal: ['#000000', '#f39c34'] } },
  blocks: { blend: 'multiply', opacity: 0.8 },
  pattern: { blend: 'overlay', opacity: 0.6 },
  shape: { blend: 'screen', opacity: 0.9 },
  text: { blend: 'difference', opacity: 1 },
  clouds: { blend: 'screen', opacity: 0.9 },
  streaks: { blend: 'screen', opacity: 1 },
  gloworb: { blend: 'screen', opacity: 1 },
};
const LAYER_GENS = () => Object.values(GENS).filter((g) => !['solid', 'model'].includes(g.id));
defEffect({
  id: 'genlayer', name: 'Generator Layer', cat: 'Blend', icon: 'layers', first: true,
  desc: 'Put any generator on top of your image (gradient, plasma, halftone waves, glow clouds, 3D object…) and mix them with Opacity and Blend.',
  blend: 'overlay', opacity: 0.85,
  params: [
    { k: 'gen', l: 'Generator', t: 'select', def: 'gradient', opts: Object.keys(GENS).filter((g) => !['solid', 'model'].includes(g)).map((g) => [g, GENS[g].name]), tip: 'Its own settings appear below. Try Blend: Overlay, Screen or Soft light.' },
  ],
  animated: (p) => GEN_ANIMATED(p.gen, { ...paramDefaults(GENS[p.gen] || GENS.gradient), ...(p.gp || {}) }),
  run(ctx, p, input, L) {
    const def = GENS[p.gen] || GENS.gradient;
    const vals = evalParams(def, { p: { ...(p.gp || {}) }, mods: L?.gmods, ix: L?.gix }, ctx.phase);
    if (def.run) return def.run(ctx, vals);
    const u = { ...paramUniforms(def, vals), ...(def.uniforms ? def.uniforms(vals, ctx) : null) };
    return ctx.pass('gen:' + def.id, def.frag, u, null);
  },
});


// ============================================================
// Shadow Play: soft cast shadows (blinds, window panes, foliage) falling across the picture.
// The light source follows the cursor, so shadows slide and stretch like real light.
// ============================================================
defEffect({
  id: 'shadows', name: 'Cast Shadows', cat: 'Interactive', icon: 'sun',
  desc: 'Soft, realistic shadows of leaves, blinds or a window frame falling across your picture. They sway gently and shift as the cursor moves the light.',
  params: [
    { k: 'pattern', l: 'Shadow of', t: 'seg', def: 'leaves', opts: [['leaves', 'Leaves'], ['palms', 'Palms'], ['blinds', 'Blinds'], ['window', 'Window']] },
    { k: 'scale', l: 'Scale', t: 'range', min: 0.3, max: 4, step: 0.01, def: 1.2 },
    { k: 'angle', l: 'Light angle', t: 'range', min: -90, max: 90, step: 1, def: -28, unit: '°' },
    { k: 'strength', l: 'Darkness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.62 },
    { k: 'soft', l: 'Softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45, tip: 'Blur of the shadow edges, like light from a big window.' },
    { k: 'open', l: 'Openness', t: 'range', min: 0.05, max: 0.95, step: 0.01, def: 0.5, tip: 'How much light gets through.' },
    { k: 'sway', l: 'Sway', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'Leaves drift in a breeze. Loops seamlessly.' },
    { k: 'follow', l: 'Cursor moves light', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'shadow', l: 'Shadow tint', t: 'color', def: '#3a2a52' },
    { k: 'light', l: 'Light tint', t: 'color', def: '#ffe8cf' },
    { k: 'warmth', l: 'Light warmth', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
  ],
  animated: (p) => p.sway > 0,
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow, -IX.mouseY * p.follow] : [0, 0] }; },
  frag: frag(`
uniform int u_pattern; uniform float u_scale,u_angle,u_strength,u_soft,u_open,u_sway,u_warmth; uniform vec3 u_shadow,u_light; uniform vec2 uM;
float palm(vec2 q, float seed){
  // a few fronds: curved spines with leaflets fanning off them
  float m = 0.;
  for (int i = 0; i < 4; i++) {
    float fi = float(i); vec2 c = vec2(hash12(vec2(fi, seed)) * 2.4 - 1.2, hash12(vec2(fi + 7.1, seed)) * 1.6 - 0.8);
    float ang = hash12(vec2(fi + 3.3, seed)) * 6.283; vec2 d = q - c; d = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
    float bend = d.x * d.x * 0.35; float y = d.y - bend;
    float along = d.x;
    if (along < 0. || along > 1.6) continue;
    float width = 0.42 * (1. - along / 1.7);
    float leaflet = abs(fract(along * 9.) - 0.5) * 2.;                  // stripes of leaflets
    float lw = width * (0.55 + 0.45 * (1. - leaflet));
    float tilt = abs(y) - lw * smoothstep(0., 0.12, abs(y)) ;
    m = max(m, smoothstep(0.02, -0.02, abs(y) - lw) * smoothstep(0.01, 0.06, abs(y) + 0.02 - leaflet * 0.04));
  }
  return clamp(m, 0., 1.);
}
void main(){
  vec4 src = texture(uSrc, vUv);
  vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.);
  float a = radians(u_angle); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  float t = uPhase * 6.2831853;
  q += uM * 0.35;                                             // light follows the cursor: shadows slide
  q.x += q.y * uM.x * 0.25;                                   // and stretch a little
  float sw = u_sway * 0.06;
  float S = 0.;
  float soft = 0.02 + u_soft * 0.25;
  if (u_pattern == 2) {                                       // venetian blinds
    float y = fract(q.y * 6. * u_scale + sin(t + q.x) * sw * 3.);
    S = smoothstep(u_open - soft, u_open + soft, y) * (1. - smoothstep(1. - soft * 0.5, 1., y));
  } else if (u_pattern == 3) {                                // window panes and mullions
    vec2 g = q * 2.2 * u_scale + vec2(sin(t), cos(t)) * sw;
    vec2 f = abs(fract(g) - 0.5);
    float bar = 0.5 - (1. - u_open) * 0.18;
    S = smoothstep(bar - soft, bar + soft, max(f.x, f.y));
    vec2 w = abs(q * vec2(0.8, 1.1)); S = max(S, smoothstep(0.62 - soft, 0.62 + soft, max(w.x, w.y)));   // outside the window
  } else if (u_pattern == 1) {                                // palm fronds
    // fronds fan out from a crown just off the top-right; each is a drooping spine with blade-like leaflets
    vec2 pq = q / u_scale; vec2 crown = vec2(0.95, 0.72);
    float m = 0.;
    for (int i = 0; i < 5; i++) {
      float fi = float(i), h = hash12(vec2(fi, uSeed + 1.7));
      float ang = 2.45 + fi * 0.46 + (h - 0.5) * 0.25 + sin(t + fi * 1.3) * sw * 0.6;
      vec2 dir = vec2(cos(ang), sin(ang)), nrm = vec2(-dir.y, dir.x);
      vec2 d = pq - crown; float s = dot(d, dir), y = dot(d, nrm);
      float len = 1.1 + h * 0.6;
      y += s * s * 0.22;                                          // the frond droops under its weight
      if (s < 0. || s > len) continue;
      float w = 0.3 * pow(sin(3.1416 * s / len), 0.6) + 0.01;
      float ac = abs(y) / w;
      float stripe = fract(s * 10. - abs(y) * 5. + h * 3.);       // leaflets sweep toward the frond tip
      float dist = abs(stripe - 0.5);                              // 0 = middle of a leaflet, 0.5 = the gap
      float bw = (1. - u_open) * 0.42 * (1. - ac * 0.75);          // leaflets taper to points at the frond edge
      float blade = 1. - smoothstep(bw - soft * 0.4, bw + soft * 0.4, dist);
      float leaf = blade * (1. - smoothstep(0.85, 1., ac));
      float spine = smoothstep(0.012 + soft * 0.05, 0., abs(y)) * smoothstep(len, len * 0.6, s);
      m = max(m, max(leaf, spine));
    }
    S = m;
  } else {                                                    // dappled leaves
    vec3 r = vec3(q * 3.2 * u_scale, 0.) + vec3(cos(t), sin(t), 0.) * sw * 2.;
    vec2 w = vec2(fbm(r + 1.3, 3, 2., 0.5), fbm(r + 5.1, 3, 2., 0.5));
    float n = fbm(r + vec3(w * 1.4, 0.), 5, 2.1, 0.55);
    S = smoothstep(u_open - 0.5 - soft, u_open - 0.5 + soft, n);
  }
  S = clamp(S, 0., 1.) * u_strength;
  vec3 lit = mix(vec3(1.), u_light, u_warmth) * (1. + u_warmth * 0.12);
  vec3 col = src.rgb * mix(lit, u_shadow * 1.4, S);
  outColor = vec4(col, src.a);
}`),
});
CURSOR_FX.add('shadows');

// ============================================================
// Liquid Melt: the picture (great on bold type) drips and melts, most of all under the cursor.
// 'Goo' turns it into thick liquid with a chromatic edge, like poster type melting.
// ============================================================
defEffect({
  id: 'melt', name: 'Liquid Melt', cat: 'Interactive', icon: 'drop',
  desc: 'Drips and melts the picture downward, strongest where the cursor is. Turn up Goo for thick, glossy liquid type with a colored edge.',
  params: [
    { k: 'amount', l: 'Melt everywhere', t: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
    { k: 'cursor', l: 'Melt at cursor', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'radius', l: 'Cursor size', t: 'range', min: 0.05, max: 0.8, step: 0.01, def: 0.25 },
    { k: 'scale', l: 'Drip width', t: 'range', min: 0.2, max: 4, step: 0.01, def: 1.2 },
    { k: 'speed', l: 'Flow', t: 'range', min: 0, max: 4, step: 1, def: 1, unit: '×' },
    { k: 'goo', l: 'Goo', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, tip: 'Thickens bright shapes into liquid with crisp edges. Best on light type over a dark background.' },
    { k: 'fringe', l: 'Color edge', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, show: (p) => p.goo > 0 },
    { k: 'fg', l: 'Liquid color', t: 'color', def: '#ececec', show: (p) => p.goo > 0 },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000', show: (p) => p.goo > 0 },
  ],
  animated: (p) => p.speed > 0,
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM3: live ? [(IX.mouseX + 1) / 2, 1 - (IX.mouseY + 1) / 2, clamp(IX.hover)] : [0.5, 0.5, 0] }; },
  frag: frag(`
uniform float u_amount,u_cursor,u_radius,u_scale,u_speed,u_goo,u_fringe; uniform vec3 u_fg,u_bg; uniform vec3 uM3;
float dripAt(vec2 uv){
  float t = uPhase * 6.2831853 * u_speed;
  float asp = uRes.x / uRes.y;
  vec2 dm = (uv - uM3.xy) * vec2(asp, 1.); dm.y = max(dm.y, 0.) * 0.6 + min(dm.y, 0.) * 1.4;  // reach further below the cursor
  float near = uM3.z * exp(-dot(dm, dm) / (u_radius * u_radius));
  float n = fbm(vec3(uv.x * u_scale * 9. * asp, uv.y * 1.5, 0.) + vec3(0., cos(t), sin(t)) * 0.35, 3, 2., 0.5) * 0.5 + 0.5;
  float col = pow(n, 3.);
  return n * n * (u_amount * 0.3 + near * u_cursor * 0.22) + pow(n, 3.) * near * u_cursor * 0.1;
}
float shape(vec2 uv){ return luma(texture(uSrc, clamp(uv, 0., 1.)).rgb); }
void main(){
  vec2 uv = vUv;
  float d = dripAt(uv);
  vec2 suv = uv + vec2(0., d);                 // sample from above: content drips down
  vec4 c = texture(uSrc, clamp(suv, 0., 1.));
  if (u_goo > 0.001) {
    vec2 px = 1.5 / uRes;
    float acc = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) acc += shape(suv + vec2(x, y) * px * (1. + u_goo * 2.));
    acc /= 9.;
    float k = smoothstep(0.5 - 0.08, 0.5 + 0.08, acc);
    float f = u_fringe * 3.;
    float kr = smoothstep(0.42, 0.58, shape(suv + vec2(0., f) * px * 2.));
    float kb = smoothstep(0.42, 0.58, shape(suv - vec2(f, 0.) * px * 2.));
    vec3 goo = mix(u_bg, u_fg, k);
    goo += (vec3(0.25, 0.9, 1.) * (kb - k) + vec3(1., 0.95, 0.3) * (kr - k)) * u_fringe;  // cyan / yellow rims
    c.rgb = mix(c.rgb, clamp(goo, 0., 1.), u_goo);
  }
  outColor = c;
}`),
});
CURSOR_FX.add('melt');

// ============================================================
// Glass: a frosted or clear glass shape over the picture: blur (soft or zoom), refraction at the
// edges, a chromatic fringe, tint, grain and a bright rim. Can drift, or follow the cursor.
// ============================================================
const FRAG_GLASS = frag(`
uniform sampler2D uBlur; uniform int u_shape, u_blurType; uniform vec2 uC;
uniform float u_size,u_thick,u_round,u_refract,u_chroma,u_zoom,u_tintAmt,u_frost,u_grain,u_edge,u_glow; uniform vec3 u_tint;
float mn(){ return min(uRes.x, uRes.y); }
float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdf(vec2 q){
  float R = u_size * mn() * 0.5;
  if (u_shape == 1) return abs(length(q) - R * 0.72) - R * 0.28 * (0.3 + u_thick * 1.4);
  if (u_shape == 2) return sdBox(q, vec2(R * 1.45, R), u_round * R);
  if (u_shape == 3) return sdBox(q, vec2(R * 1.7, R * 0.5), R * 0.5);
  return length(q) - R;
}
void main(){
  vec2 q = pxTop() - uC * uRes; float R = u_size * mn() * 0.5;
  float d = sdf(q);
  vec2 e = vec2(1., 0.); vec2 n = normalize(vec2(sdf(q + e.xy) - sdf(q - e.xy), sdf(q + e.yx) - sdf(q - e.yx)) + 1e-5);
  vec4 src = srcTop(pxTop());
  float edgeW = R * 0.22;
  float bend = smoothstep(-edgeW, 0., d);                         // strongest at the rim, like a thick lens
  vec2 uv = uvFromTop(pxTop());
  vec2 cuv = uvFromTop(uC * uRes);
  vec2 off = n * vec2(1., -1.) * bend * bend * u_refract * 0.06;
  float ch = u_chroma * 0.006 * (0.25 + bend);
  vec3 g;
  if (u_blurType == 1) {                                          // zoom blur toward the centre
    vec3 acc = vec3(0.);
    for (int i = 0; i < 14; i++) { float t = float(i) / 13.; vec2 su = mix(uv - off, cuv, t * u_zoom * 0.35);
      acc += vec3(texture(uBlur, su + n * ch * vec2(1., -1.)).r, texture(uBlur, su).g, texture(uBlur, su - n * ch * vec2(1., -1.)).b); }
    g = acc / 14.;
  } else {
    g = vec3(texture(uBlur, uv - off + n * ch * vec2(1., -1.)).r, texture(uBlur, uv - off).g, texture(uBlur, uv - off - n * ch * vec2(1., -1.)).b);
  }
  g = mix(g, u_tint, u_tintAmt);
  g = g + u_frost * 0.12 * (1. - g);                              // milky frost lifts the darks
  g += (hash12(floor(gl_FragCoord.xy)) - 0.5) * u_grain * 0.08;
  float rim = smoothstep(2.5, 0., abs(d)) ;
  float spec = max(dot(n, normalize(vec2(-0.6, -0.8))), 0.);
  g += vec3(1.) * rim * (0.35 + 0.65 * spec) * u_edge * 0.6;
  g += vec3(1.) * smoothstep(-edgeW * 0.5, 0., d) * spec * u_edge * 0.12;
  float m = smoothstep(1., -1., d);
  vec3 col = mix(src.rgb, g, m);
  col += u_tint * exp(-max(d, 0.) / (R * 0.18)) * (1. - m) * u_glow * 0.55;   // soft colored glow around it
  outColor = vec4(col, src.a);
}`);
defEffect({
  id: 'glass', name: 'Glass', cat: 'Interactive', icon: 'lens', first: true,
  desc: 'A frosted or clear glass shape over your picture: soft or zoom blur inside, refraction and a color fringe at the edges, a bright rim and an optional glow. Drifts on its own or follows the cursor.',
  params: [
    { k: 'shape', l: 'Shape', t: 'seg', def: 'rect', opts: [['circle', 'Circle'], ['ring', 'Ring'], ['rect', 'Panel'], ['pill', 'Pill']] },
    { k: 'size', l: 'Size', t: 'range', min: 0.05, max: 1.4, step: 0.005, def: 0.42 },
    { k: 'thick', l: 'Ring width', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, show: (p) => p.shape === 'ring' },
    { k: 'round', l: 'Corner radius', t: 'range', min: 0, max: 1, step: 0.01, def: 0.18, show: (p) => p.shape === 'rect' },
    { k: 'blurType', l: 'Blur', t: 'seg', def: 'frost', opts: [['frost', 'Frosted'], ['zoom', 'Zoom']] },
    { k: 'blur', l: 'Blur amount', t: 'range', min: 0, max: 80, step: 0.5, def: 22, unit: 'px' },
    { k: 'zoom', l: 'Zoom strength', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, show: (p) => p.blurType === 'zoom' },
    { k: 'refract', l: 'Refraction', t: 'range', min: 0, max: 2, step: 0.01, def: 0.6 },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 2, step: 0.01, def: 0.5 },
    { k: 'tint', l: 'Tint', t: 'color', def: '#bcd6ff' },
    { k: 'tintAmt', l: 'Tint amount', t: 'range', min: 0, max: 1, step: 0.01, def: 0.12 },
    { k: 'frost', l: 'Frost', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'grain', l: 'Grain', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'edge', l: 'Rim light', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8 },
    { k: 'glow', l: 'Outer glow', t: 'range', min: 0, max: 2, step: 0.01, def: 0 },
    { k: 'move', l: 'Position', t: 'seg', def: 'follow', opts: [['fixed', 'Fixed'], ['drift', 'Drift'], ['follow', 'Follow cursor']] },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, show: (p) => p.move !== 'follow' },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, show: (p) => p.move !== 'follow' },
    { k: 'driftR', l: 'Drift distance', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.12, show: (p) => p.move === 'drift' },
  ],
  animated: (p) => p.move === 'drift',
  run(ctx, p, input) {
    let cx = p.cx, cy = p.cy;
    if (p.move === 'drift') { const t = ctx.phase * TAU; cx += Math.cos(t) * p.driftR * (ctx.h / ctx.w); cy += Math.sin(t * 2) * p.driftR * 0.5; }
    if (p.move === 'follow') {
      // follow the cursor in the editor and embeds; elsewhere (exports, thumbnails) rest at the centre
      if (ctx.ns === 'main' && IX.hover > 0.01) { cx = 0.5 + (IX.mouseX * 0.5) * clamp(IX.hover * 1.5) ; cy = 0.5 + (IX.mouseY * 0.5) * clamp(IX.hover * 1.5); } else { cx = 0.5; cy = 0.5; }
    }
    const b = p.blur > 0.4 ? ctx.blur(input, p.blur * ctx.scale) : ctx.copy(input);
    const out = ctx.pass('fx:glass', FRAG_GLASS, { ...paramUniforms(EFFECTS.glass, p), uBlur: b, uC: [cx, cy] }, input);
    ctx.release(b);
    return out;
  },
});
CURSOR_FX.add('glass');


// ============================================================
// Fluted Glass: the picture seen through reeded glass. Each flute
// re-focuses its own slice of the image, with a bright edge line.
// ============================================================
defEffect({
  id: 'fluted', name: 'Fluted Glass', cat: 'Distort', icon: 'lines', first: true,
  desc: 'Your picture seen through reeded glass: each flute bends its own slice of the image, with a bright edge and a little color fringe. Gorgeous over soft gradients.',
  params: [
    { k: 'dir', l: 'Flutes', t: 'seg', def: 'h', opts: [['v', 'Vertical'], ['h', 'Horizontal']] },
    { k: 'count', l: 'Count', t: 'range', min: 3, max: 80, step: 1, def: 20 },
    { k: 'refract', l: 'Refraction', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55, tip: 'How strongly each flute bends what is behind it.' },
    { k: 'smear', l: 'Smear', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'Stretches the picture along the flutes.' },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'edge', l: 'Edge light', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'edgeC', l: 'Edge color', t: 'color', def: '#ffffff', show: (p) => p.edge > 0 },
    { k: 'shade', l: 'Shading', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'move', l: 'Shimmer', ...SPIN, min: 0, def: 1, tip: 'The view behind the glass slides gently. Integers loop perfectly.' },
    { k: 'follow', l: 'Cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'Moving the cursor shifts the view through the glass.' },
  ],
  animated: (p) => p.move !== 0,
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow, IX.mouseY * p.follow] : [0, 0] }; },
  run(ctx, p, input) {
    const b = p.smear > 0.01 ? ctx.blur(input, p.smear * 30 * ctx.scale) : ctx.copy(input);
    const out = ctx.pass('fx:fluted', FRAG_FLUTED, { ...paramUniforms(EFFECTS.fluted, p), ...EFFECTS.fluted.uniforms(p, ctx), uBlur: b }, input);
    ctx.release(b);
    return out;
  },
});
CURSOR_FX.add('fluted');
const FRAG_FLUTED = frag(`
uniform sampler2D uBlur; uniform int u_dir; uniform float u_count,u_refract,u_smear,u_chroma,u_edge,u_shade,u_move; uniform vec3 u_edgeC; uniform vec2 uM;
vec3 tap(vec2 uv){ uv = clamp(uv, 0.001, 0.999); return mix(texture(uSrc, uv).rgb, texture(uBlur, uv).rgb, clamp(u_smear * 1.4, 0., 1.)); }
void main(){
  vec2 uv = vUv;
  bool hz = u_dir == 1;
  float a = hz ? uv.y : uv.x;                                     // across the flutes
  float f = a * u_count, id = floor(f), u = fract(f) - 0.5;
  float sh = 0.03 * sin(uPhase * TAU * u_move + id * 0.7) + (hz ? uM.y : uM.x) * 0.06;
  // each flute is a little cylinder lens: it magnifies and flips its slice, then shifts with the shimmer
  float k = 1. - u_refract * 2.4;
  float across = (id + 0.5 + u * k) / u_count + sh * u_refract;
  float ch = u_chroma * 0.012 * u;
  vec2 base = hz ? vec2(uv.x + (hz ? uM.x : 0.) * 0.02, across) : vec2(across, uv.y);
  vec2 dc = hz ? vec2(0., ch) : vec2(ch, 0.);
  vec3 col = vec3(tap(base + dc).r, tap(base).g, tap(base - dc).b);
  col *= 1. - u_shade * 0.45 * (u + 0.5);                        // each flute darkens toward one side
  float px = u_count / (hz ? uRes.y : uRes.x);
  float e = exp(-pow((u + 0.5) / max(px * 1.5, 1e-4), 2.));       // a crisp light line at each flute's edge
  col += u_edgeC * e * u_edge * (0.4 + 0.6 * dot(col, vec3(0.33)));
  outColor = vec4(col, 1.);
}`);

// ============================================================
// Text Ring: words set around a circle, slowly turning, a classic
// web badge. Can hide behind the subject (wherever the picture is
// not the background color), so a ribbon or object passes in front.
// ============================================================
defEffect({
  id: 'textring', name: 'Text Ring', cat: 'Display', icon: 'type', first: true,
  desc: 'Words set around a circle that slowly turns, like a web badge. It can tuck behind your subject so a ribbon or 3D object passes in front of it.',
  params: [
    { k: 'text', l: 'Text', t: 'text', def: 'MADE WITH LIGHT · MADE WITH LIGHT · ' },
    { k: 'font', l: 'Font', t: 'select', def: 'Playfair Display', opts: FONT_OPTS, font: true },
    { k: 'weight', l: 'Weight', t: 'select', def: '700', opts: [['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']] },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.1, max: 0.5, step: 0.005, def: 0.36 },
    { k: 'tsize', l: 'Letter size', t: 'range', min: 0.02, max: 0.15, step: 0.001, def: 0.07 },
    { k: 'speed', l: 'Spin', ...SPIN, def: -1, tip: 'Turns per loop. Integers loop perfectly.' },
    { k: 'x', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, adv: true },
    { k: 'y', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, adv: true },
    { k: 'color', l: 'Color', t: 'color', def: '#5a6fd1' },
    { k: 'opac', l: 'Opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 0.85 },
    { k: 'behind', l: 'Tuck behind subject', t: 'bool', def: true, tip: 'Hides the letters wherever the picture differs from the background color below.' },
    { k: 'key', l: 'Background color', t: 'color', def: '#e2f2f8', show: (p) => p.behind },
  ],
  animated: (p) => p.speed !== 0,
  run(ctx, p, input) {
    const S = 1024; Fonts.ensure(p.font);
    const key = ['ring', Fonts.epoch, p.text, p.font, p.weight, p.radius, p.tsize].join('|');
    const tex = ctx.E.canvasTexture(key, S, S, (c) => {
      c.clearRect(0, 0, S, S);
      const R = p.radius * S, fs = p.tsize * S;
      c.font = `${p.weight} ${fs}px "${p.font}", Georgia, serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const chars = [...String(p.text || ' ')], ws = chars.map((ch) => c.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) || 1;
      // spread the letters evenly around the whole circle
      const k = (TAU * R) / tot; let ang = -Math.PI / 2;
      chars.forEach((ch, i) => { const da = (ws[i] * k) / R; ang += da / 2; c.save(); c.translate(S / 2 + Math.cos(ang) * R, S / 2 + Math.sin(ang) * R); c.rotate(ang + Math.PI / 2); c.fillText(ch, 0, 0); c.restore(); ang += da / 2; });
    });
    return ctx.pass('fx:textring', FRAG_TEXTRING, { ...paramUniforms(EFFECTS.textring, p), uRing: tex, uRot: ctx.phase * TAU * p.speed }, input);
  },
});
const FRAG_TEXTRING = frag(`
uniform sampler2D uRing; uniform float u_x,u_y,u_opac,uRot; uniform int u_behind; uniform vec3 u_color,u_key;
void main(){
  vec3 src = texture(uSrc, vUv).rgb;
  float m = min(uRes.x, uRes.y);
  vec2 q = (vec2(vUv.x, 1. - vUv.y) - vec2(u_x, u_y)) * uRes / m;      // square space around the badge center
  float c = cos(uRot), s = sin(uRot); q = mat2(c, -s, s, c) * q;
  vec2 tuv = q + 0.5;
  float a = (tuv.x < 0. || tuv.y < 0. || tuv.x > 1. || tuv.y > 1.) ? 0. : texture(uRing, vec2(tuv.x, 1. - tuv.y)).a;
  if (u_behind == 1) a *= 1. - smoothstep(0.04, 0.12, distance(src, u_key));
  outColor = vec4(mix(src, u_color, a * u_opac), 1.);
}`);
