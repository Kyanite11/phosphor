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
uniform sampler2D uVel, uDye; uniform vec2 uSim; uniform float u_distort, u_glow, uMode, u_shine;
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
    { k: 'mode', l: 'Look', t: 'seg', def: 'liquid', opts: [['liquid', 'Liquid'], ['ink', 'Ink'], ['thermal', 'Thermal']] },
    { k: 'radius', l: 'Brush size', t: 'range', min: 0.005, max: 0.2, step: 0.001, def: 0.045, tip: 'How wide the cursor stirs.' },
    { k: 'force', l: 'Force', t: 'range', min: 0, max: 3, step: 0.01, def: 1 },
    { k: 'distort', l: 'Distortion', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'fade', l: 'Fade', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'How quickly the swirls settle. Low values leave long trails.' },
    { k: 'swirl', l: 'Swirl', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'Vorticity: curls the flow into eddies.' },
    { k: 'glow', l: 'Ink glow', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.7, show: (p) => p.mode !== 'liquid' },
    { k: 'shine', l: 'Sheen', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3, show: (p) => p.mode === 'liquid' },
    { k: 'auto', l: 'Self-stir', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25, tip: 'A hidden stirrer that keeps it moving with no cursor, and in GIF or video exports.' },
    { ...PALETTE_DEF(['#ff2a6d', '#ffb000', '#3dff7a', '#2ec5ff']), show: (p) => p.mode !== 'liquid', tip: 'Ink colors cycle through these. In Thermal mode they map from cold to hot.' },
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
    const inkAt = (t) => { const x = ((t % 1) + 1) % 1 * pal.length, i = Math.floor(x) % pal.length, j = (i + 1) % pal.length, f = x - Math.floor(x); const a = hexToRgb(pal[i]), b = hexToRgb(pal[j]); return [0, 1, 2].map((k) => (a[k] + (b[k] - a[k]) * f) / 255); };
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
    return ctx.pass('fx:fluid-show', FRAG_FL_SHOW, { uVel: V, uDye: D, uSim: sim, u_distort: p.distort, u_glow: p.glow, u_shine: p.shine, uMode: ['liquid', 'ink', 'thermal'].indexOf(p.mode), ...paletteUniforms(p.pal && p.pal.length ? p.pal : ['#000000', '#ffffff']) }, input);
  },
});
