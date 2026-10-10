// ============================================================
// Web & UI pieces: real 3D ribbons, light streaks projected onto a
// sphere, a horizon glow, the sphere projection itself, and two
// purpose-built brushes (glass smear, watercolor) that don't use the
// fluid solver.
// ============================================================

// ---------- 3D Ribbons: a real triangle-mesh ribbon, lit and shaded on the GPU ----------
const RIB_SA = 360, RIB_SV = 14;                      // segments along / across each ribbon
const VERT_RIBBON = `#version 300 es
precision highp float;
uniform float uT, uCount, uWidth, uTwist, uWave, uDepth, uCurl, uSeedR, uRoll; uniform vec2 uF; uniform mat3 uR; uniform vec3 uM;
out vec3 vN, vP; out vec2 vUV; flat out float vId;
vec3 centre(float x, float id){
  float ph = id * 2.13 + uSeedR, t = uT;
  float y = uWave * (0.42 * sin(x * 0.85 + t + ph) + 0.16 * sin(x * 1.7 - 2. * t + ph * 1.7));
  y += (id - (uCount - 1.) * 0.5) * 0.32 - 0.12;
  float z = uDepth * (0.75 * cos(x * 0.6 - t + ph * 0.5) + 0.25 * sin(x * 1.3 + 2. * t));
  float g = exp(-pow((x - uM.x) * 1.1, 2.)) * uM.z;            // the cursor draws the ribbon toward it
  y += (uM.y - y) * g * 0.55; z += g * 0.5;
  return vec3(x, y, z);
}
vec3 surf(float u, float v, float id){
  float x = (u * 2. - 1.) * 2.9;
  vec3 C = centre(x, id), T = normalize(centre(x + 0.01, id) - C);
  vec3 B0 = normalize(cross(T, vec3(0., 0., 1.))), N0 = cross(B0, T);
  float th = uTwist * x * 0.8 + uT + id * 1.7 + uSeedR;           // the twist rolls along the ribbon as it flows
  vec3 W = cos(th) * B0 + sin(th) * N0, Nn = cross(T, W);
  float hw = uWidth * 0.5 * (0.85 + 0.15 * sin(x * 1.3 + uT + id));
  return C + W * v * hw + Nn * v * v * hw * uCurl;              // a slight cup across the width
}
void main(){
  int per = ${RIB_SA} * ${RIB_SV} * 6, vid = gl_VertexID;
  float id = float(vid / per); int q = (vid % per) / 6, k = vid % 6;
  int i = q % ${RIB_SA}, j = q / ${RIB_SA};
  vec2 cc = k == 0 ? vec2(0., 0.) : k == 1 ? vec2(1., 0.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(1., 0.) : k == 4 ? vec2(1., 1.) : vec2(0., 1.);
  float u = (float(i) + cc.x) / ${RIB_SA}., v = (float(j) + cc.y) / ${RIB_SV}. * 2. - 1.;
  vec3 P = surf(u, v, id);
  vec3 du = surf(u + 0.002, v, id) - P, dv = surf(u, v + 0.02, id) - P;
  vec3 N = normalize(cross(du, dv));
  float cr = cos(uRoll), sr = sin(uRoll); mat3 Rz = mat3(cr, sr, 0., -sr, cr, 0., 0., 0., 1.);
  P = uR * (Rz * P); N = uR * (Rz * N);
  vP = P; vN = N; vUV = vec2(u, v); vId = id;
  vec3 e = P - vec3(0., 0., 3.2);
  gl_Position = vec4(e.x * uF.x, e.y * uF.y, (-e.z) * 0.2 - 0.6, -e.z);
}`;
const FRAG_RIBBON = `#version 300 es
precision highp float;
in vec3 vN, vP; in vec2 vUV; flat in float vId; out vec4 outColor;
uniform int uLook; uniform float uShine, uOpac, uSoft, uLines, uPhase, uHue; uniform vec3 uPal[32]; uniform int uPalN;
vec3 palAt(int i){ return uPal[clamp(i, 0, uPalN - 1)]; }
vec3 palRamp(float t){ float x = clamp(t, 0., 1.) * float(uPalN - 1); int i = int(floor(x)); return mix(palAt(i), palAt(i + 1), fract(x)); }
void main(){
  vec3 rd = normalize(vP - vec3(0., 0., 3.2)), n = normalize(vN);
  if (dot(n, rd) > 0.) n = -n;                                     // double-sided
  float ndv = clamp(dot(n, -rd), 0., 1.), fr = pow(1. - ndv, 3.);
  vec3 L = normalize(vec3(-0.45, 0.6, 0.65)), H = normalize(L - rd);
  float wrap = clamp((dot(n, L) + 0.45) / 1.45, 0., 1.), spec = pow(max(dot(n, H), 0.), 28.) + 0.6 * pow(max(dot(n, H), 0.), 200.);
  float depth = 0.5 + 0.5 * smoothstep(-1.4, 1.2, vP.z);           // far parts recede into the dark
  vec3 Rf = reflect(rd, n);                                         // a soft studio: two long light strips to reflect
  float env = exp(-pow((Rf.y - 0.42) * 5., 2.)) + 0.55 * exp(-pow((Rf.x + 0.55) * 4., 2.)) * smoothstep(-0.2, 0.4, Rf.y);
  float sheen = pow(max(dot(n, normalize(vec3(0.5, -0.2, 0.85))), 0.), 6.) * 0.35;   // soft second light
  // thin-film color: the palette shifts with the viewing angle and along the ribbon (ping-pong, so it never jumps)
  float f = fract(ndv * 0.85 + vUV.x * uHue + vId * 0.23 + uPhase);
  vec3 iri = palRamp(1. - abs(1. - 2. * f));
  float edge = smoothstep(1., 1. - max(uSoft, 0.03), abs(vUV.y));
  vec3 col; float a;
  if (uLook == 0) {                                                 // glossy silk
    col = iri * (0.04 + 1.05 * pow(wrap, 1.4)) * depth + iri * fr * 0.45 + mix(vec3(1.), iri, 0.3) * (spec * uShine * 0.6 + sheen * uShine + env * uShine * 0.75);
    a = edge;
  } else if (uLook == 1) {                                          // glass: see-through, bright at grazing angles
    col = (iri * (0.35 + 0.9 * fr) + vec3(1.) * (spec * 1.2 + env * 0.6) * uShine) * depth;
    a = edge * uOpac * (0.12 + 0.88 * fr);
  } else if (uLook == 2) {                                          // glow: soft emissive light
    col = iri * (0.55 + 0.9 * fr) * (0.6 + 0.4 * (1. - abs(vUV.y)));
    a = edge * uOpac * (0.3 + 0.7 * pow(1. - abs(vUV.y), 1.5));
  } else {                                                          // threads: the ribbon drawn as fine lines
    float g = vUV.y * uLines * 0.5, l = abs(fract(g) - 0.5), w = fwidth(g);
    float line = 1. - smoothstep(0.08, 0.08 + w * 1.5, l);
    line = mix(line, 0.2, smoothstep(0.12, 0.4, w));
    col = iri * (0.45 + 0.8 * wrap + fr * 0.6) + vec3(1.) * spec * uShine * 0.6;
    a = edge * line * uOpac;
  }
  outColor = vec4(col * a, a);
}`;
const RIBBON_FBO = new WeakMap();
function ribbonTarget(G, w, h) {
  const gl = G.gl; let t = RIBBON_FBO.get(G);
  if (t && t.w === w && t.h === h) return t;
  if (t) { G.destroy(t); gl.deleteRenderbuffer(t.depth); }
  t = G.target(w, h, {}); t.depth = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  RIBBON_FBO.set(G, t); return t;
}
const FRAG_RIB_DOWN = frag(`uniform sampler2D uBig; void main(){ outColor = vec4(texture(uBig, vUv).rgb, 1.); }`);
const FRAG_RIB_BG = frag(GEN_CENTER + `uniform vec3 u_bg, u_bg2; void main(){ float g = length(P()); outColor = vec4(mix(u_bg2, u_bg, smoothstep(0., 0.85, g)), 1.); }`);
defGen({
  id: 'ribbons', name: 'Ribbons', icon: 'wave', desc: 'Real 3D ribbons that twist and flow in a seamless loop: glossy silk, see-through glass, soft glowing light or fine threads. They bend toward the cursor. Try a glyph or dither effect on top.',
  params: [
    { k: 'look', l: 'Look', t: 'seg', def: 'silk', opts: [['silk', 'Silk'], ['glass', 'Glass'], ['glow', 'Glow'], ['lines', 'Threads']] },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#0d0221', '#ff003c', '#00f0ff', '#fcee0a'] },
    { k: 'count', l: 'Ribbons', t: 'range', min: 1, max: 5, step: 1, def: 1 },
    { k: 'width', l: 'Width', t: 'range', min: 0.05, max: 1.6, step: 0.01, def: 0.85 },
    { k: 'twist', l: 'Twist', t: 'range', min: 0, max: 3, step: 0.01, def: 0.9, tip: 'How often the ribbon rolls over as it crosses the frame.' },
    { k: 'wave', l: 'Waviness', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.5 },
    { k: 'depth', l: 'Depth', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.7, tip: 'How far it swings toward and away from you.' },
    { k: 'curl', l: 'Cup', t: 'range', min: -1, max: 1, step: 0.01, def: 0.25, tip: 'Curves the ribbon across its width, like real fabric.' },
    { k: 'speed', l: 'Flow', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'roll', l: 'Angle', t: 'range', min: -90, max: 90, step: 1, def: -7, unit: '°' },
    { k: 'tilt', l: 'Tilt', t: 'range', min: -60, max: 60, step: 1, def: 8, unit: '°' },
    { k: 'hue', l: 'Color travel', t: 'range', min: 0, max: 2, step: 0.01, def: 0.6, tip: 'How much the colors shift along the ribbon.' },
    { k: 'shine', l: 'Shine', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.8 },
    { k: 'opacity', l: 'Opacity', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.8, show: (p) => p.look !== 'silk' },
    { k: 'lines', l: 'Threads', t: 'range', min: 6, max: 160, step: 1, def: 56, show: (p) => p.look === 'lines' },
    { k: 'soft', l: 'Edge softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.18 },
    { k: 'cursor', l: 'Cursor pull', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'The ribbon reaches toward the cursor, in the editor and in web embeds.' },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
    { k: 'bg2', l: 'Glow', t: 'color', def: '#000000', tip: 'A soft glow behind the ribbon. Set it to the background color for a flat backdrop.' },
  ],
  run(ctx, p) {
    const G = ctx.G, gl = G.gl, { w, h } = ctx;
    const ss = w * h <= 2.6e6 ? 2 : 1;                          // supersample for silky edges
    const W = w * ss, H = h * ss, t = ribbonTarget(G, W, H);
    G.draw(G.program('rib:bg', FRAG_RIB_BG), { ...ctx.common, u_bg: hex01(p.bg), u_bg2: hex01(p.bg2) }, t);
    const live = ctx.ns === 'main', m = Math.min(w, h);
    const mx = live ? IX.mouseX * (w / m) * 1.25 : 0, my = live ? -IX.mouseY * (h / m) * 1.25 : 0;
    const look = ({ silk: 0, glass: 1, glow: 2, lines: 3 })[p.look] ?? 0;
    const prog = G.program('rib:draw', FRAG_RIBBON, VERT_RIBBON);
    G._ribVao ||= gl.createVertexArray();
    G.bind(prog, {
      uT: ctx.phase * TAU * p.speed, uCount: p.count, uWidth: p.width, uTwist: p.twist, uWave: p.wave, uDepth: p.depth, uCurl: p.curl, uSeedR: (ctx.common.uSeed || 0) * 1.3,
      uRoll: radians(p.roll), uR: rotM3(radians(p.tilt), 0), uF: [2.2 * m / w, 2.2 * m / h], uM: [mx, my, live ? IX.hover * p.cursor : 0],
      uLook: look, uShine: p.shine, uOpac: p.opacity, uSoft: p.soft, uLines: p.lines, uPhase: ctx.phase, uHue: p.hue, ...paletteUniforms(p.pal && p.pal.length ? p.pal : ['#000000', '#ffffff']),
    }, t, G._ribVao);
    gl.enable(gl.BLEND);
    if (look === 0) { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    else if (look === 1) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, Math.round(p.count) * RIB_SA * RIB_SV * 6);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(G.vao);
    return ctx.pass('rib:down', FRAG_RIB_DOWN, { uBig: t }, null);
  },
});

// ---------- the sphere projection, shared: a wide-angle camera inside a sphere wrapped with a flat picture ----------
const GLSL_SPHERE = `
vec2 sphereUV(vec2 p, float fov, float pitch, vec2 look, float zoom){
  float tf = tan(fov * 0.5);
  vec3 rd = normalize(vec3(p.x * tf, p.y * tf, -1.));
  float rx = pitch + look.y, ry = look.x;
  rd = vec3(rd.x, rd.y * cos(rx) - rd.z * sin(rx), rd.y * sin(rx) + rd.z * cos(rx));
  rd = vec3(rd.x * cos(ry) + rd.z * sin(ry), rd.y, -rd.x * sin(ry) + rd.z * cos(ry));
  vec2 uv = vec2(atan(rd.z, rd.x) / TAU + 0.75, acos(clamp(rd.y, -1., 1.)) / PI);
  return (uv - 0.5) * zoom / tf + 0.5;
}`;

// ---------- Light Streaks: a field of stretched light points, seen from inside a sphere (hyperspace-style hero) ----------
defGen({
  id: 'streaks', name: 'Light Streaks', icon: 'stars', desc: 'Thousands of fine streaks of colored light sweeping past in a wide-angle arc, as if you were flying through them. A luminous hero background that turns gently with the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#7b61ff', '#ff4fd8', '#ffffff', '#38d9ff', '#5dff9e', '#ff9b4a'] },
    { k: 'density', l: 'Density', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.38 },
    { k: 'length', l: 'Length', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.8 },
    { k: 'thick', l: 'Thickness', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.45 },
    { k: 'speed', l: 'Speed', t: 'range', min: 0, max: 4, step: 1, def: 1, unit: '×', tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'fov', l: 'Lens width', t: 'range', min: 40, max: 150, step: 1, def: 105, unit: '°', tip: 'Wider lenses bend the streaks into stronger arcs.' },
    { k: 'zoom', l: 'Zoom', t: 'range', min: 0.5, max: 6, step: 0.01, def: 3.2 },
    { k: 'pitch', l: 'Look up/down', t: 'range', min: -60, max: 60, step: 1, def: -6, unit: '°' },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0, max: 4, step: 0.01, def: 2 },
    { k: 'shimmer', l: 'Shimmer', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8 },
    { k: 'core', l: 'Dark center', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7, tip: 'A calm, darker middle for a headline.' },
    { k: 'follow', l: 'Cursor look', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'bg', l: 'Background', t: 'color', def: '#040308' },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow * 0.35, IX.mouseY * p.follow * 0.2] : [0, 0] }; },
  frag: frag(GEN_CENTER + GLSL_SPHERE + `
uniform float u_density,u_length,u_thick,u_speed,u_fov,u_zoom,u_pitch,u_chroma,u_bright,u_shimmer,u_core; uniform vec3 u_bg; uniform vec2 uM;
vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
vec3 field(vec2 uv, float K, float sd, float ca){
  // cells are long strips along x; each holds at most one streak. The color fringe offsets r and b across the streak.
  vec2 st = vec2(uv.x * K * 0.06, uv.y * K), ip = floor(st);
  vec3 acc = vec3(0.);
  float L = 0.04 + u_length * 0.42, T = 0.05 + u_thick * 0.3, co = ca * K;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = ip + vec2(float(x), float(y));
    vec2 h = h22(id + sd), h2 = h22(id + sd + 17.3);
    if (h2.x > u_density) continue;
    float spd = (1. + floor(h.x * 2.)) * u_speed;
    float px = fract(h.y * 7.3 + uPhase * spd);
    vec2 d = id + vec2(px, 0.25 + 0.5 * h2.y) - st;
    float Ti = T * (0.6 + 0.9 * h.x);
    float qx = d.x / (L * (0.6 + 0.8 * h2.y)); vec3 qy = (vec3(d.y) + vec3(co, 0., -co)) / Ti;
    vec3 r2 = qx * qx + qy * qy;
    float tw = mix(1., 0.4 + 0.6 * (0.5 + 0.5 * sin(uPhase * TAU * (1. + floor(h2.y * 3.)) + h.x * 40.)), u_shimmer);
    float life = sin(3.14159 * px);                     // fade in and out across the strip: the loop is seamless
    vec3 b = (exp(-r2 * 2.5) + 0.3 * exp(-sqrt(r2) * 1.1)) * life * tw * (0.2 + 1.8 * pow(h2.y, 3.));               // mostly faint, a few hot ones
    acc += palRamp(fract(h.x * 3.7 + h2.y * 1.3)) * b;
  }
  return acc;
}
vec3 streaks(vec2 uv, float ca){ return field(uv, 44., 0., ca) + 0.45 * field(uv + vec2(0.37, 0.11), 80., 9., ca); }
void main(){
  vec2 p = P() * 2.;
  float fov = radians(u_fov);
  vec2 uv = sphereUV(p, fov, radians(u_pitch), uM, u_zoom);
  vec3 col = streaks(uv, u_chroma * 0.0025);
  col *= u_bright;
  float k = 1. - u_core * 0.9 * exp(-dot(p * vec2(0.55, 1.4), p * vec2(0.55, 1.4)) * 1.4);
  col = u_bg + col * k;
  col = 1. - exp(-col * 1.25);
  col += (texture(uBlue, gl_FragCoord.xy / 64.).r - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// eased cursor values for pieces that want extra-silky motion (per key; follows real time)
const SMOOTH_IX = new Map();
function smoothIX(key, target, rate = 4) {
  const now = performance.now(); let s = SMOOTH_IX.get(key);
  if (!s) { s = { v: target, t: now }; SMOOTH_IX.set(key, s); }
  const dt = Math.min(0.1, (now - s.t) / 1000); s.t = now; s.v += (target - s.v) * (1 - Math.exp(-dt * rate));
  return s.v;
}
// ---------- Horizon Glow: light bursting over the edge of a planet ----------
defGen({
  id: 'horizon', name: 'Horizon Glow', icon: 'sun', desc: 'Light bursting over the edge of a dark planet: a hot core, a thin line of light racing along the rim, haze and slow nebula wisps rising. The light slides toward the cursor and swells on hover. A launch-page backdrop.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000208', '#001640', '#0638c8', '#2f7bff', '#a9d4ff', '#ffffff'] },
    { k: 'level', l: 'Horizon height', t: 'range', min: -0.5, max: 0.3, step: 0.01, def: -0.2 },
    { k: 'curve', l: 'Curvature', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0, max: 2.5, step: 0.01, def: 1 },
    { k: 'coreSize', l: 'Core', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'spread', l: 'Spread', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'How far the glow reaches along the horizon.' },
    { k: 'line', l: 'Rim line', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'nebula', l: 'Nebula', t: 'range', min: 0, max: 2, step: 0.01, def: 1.4 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'stars', l: 'Stars', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'rise', l: 'Sunrise', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'How far the light has risen over the horizon when the cursor is away.' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8, tip: 'Move the cursor down to lift the light over the horizon, sideways to slide it along the rim.' },
  ],
  uniforms(p, ctx) {
    const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main', hv = live ? IX.hover * p.follow : 0;
    // moving the cursor down lifts the light over the horizon; sideways slides it along the rim
    const rise = live ? smoothIX('hz-rise', (1 - hv) * p.rise + hv * clamp(IX.mouseY * 0.5 + 0.5), 2.5) : p.rise;
    const x = live ? smoothIX('hz-x', hv * IX.mouseX * ctx.w / 2 / m, 3) : 0;
    return { uM: [x, rise, hv] };
  },
  frag: frag(GEN_CENTER + `
uniform float u_level,u_curve,u_bright,u_coreSize,u_spread,u_line,u_nebula,u_speed,u_stars; uniform vec3 uM;
float aur(vec2 q, float t){
  // flowing plasma: warped by itself and drifting upward, so it moves like an aurora instead of a rotating texture
  vec2 w = vec2(fbm(vec3(q * 1.4, t * 0.5), 3, 2., 0.5), fbm(vec3(q * 1.4 + 5.3, -t * 0.45), 3, 2., 0.5));
  vec2 qq = q + w * 1.3 + vec2(0., -t * 0.35);
  float curtains = fbm(vec3(qq.x * 3.2, qq.y * 0.7, t * 0.3), 4, 2., 0.5);       // tall, soft curtains
  float puffs = fbm(vec3(qq * 2.4, t * 0.6 + 3.), 4, 2., 0.5);
  return mix(curtains, puffs, 0.45);
}
void main(){
  vec2 p = P();
  float R = mix(40., 1.4, u_curve);
  float dP = length(p - vec2(0., u_level - R)) - R;            // height above the planet surface
  float ax = p.x - uM.x * 0.85;                               // distance along the horizon from the light
  float t = uPhase * TAU * u_speed; vec3 lp = vec3(cos(t), sin(t), 0.) * 0.45;
  float B = u_bright * (0.3 + uM.y * 1.0);
  vec3 col = palRamp(0.) * 0.7;
  if (dP > 0.) {
    float h = dP, sp = 0.25 + u_spread * 1.6;
    float lat = exp(-ax * ax / sp);
    float atm = exp(-h * 22.) * (0.12 + lat * 1.1);              // atmosphere hugging the rim
    float haze = exp(-h * 4.) * lat * 0.22 * (0.5 + u_spread);
    float cs = mix(7., 2.4, u_coreSize);
    vec2 q = vec2(ax, (h - (uM.y - 0.45) * 0.14) * 1.6);           // the core sits below the rim and lifts over it as the light rises
    float core = exp(-dot(q, q) * cs * cs * 0.6);
    float hot = exp(-dot(q, q) * cs * cs * 4.5);
    float T = 3. * max(abs(u_speed), 0.001), tau = uPhase * T, kk = uPhase;      // evolving, cross-faded: seamless
    vec2 aq = vec2(ax * 1.5, h * 1.2);
    float n = mix(aur(aq, tau), aur(aq, tau - T), kk) / sqrt((1. - kk) * (1. - kk) + kk * kk) * 0.5 + 0.5;
    float plume = exp(-pow(ax / (0.1 + h * 0.8), 2.)) * exp(-h * mix(3.4, 1.6, uM.y));
    float wisp = pow(smoothstep(0.3, 0.85, n), 1.3) * plume * u_nebula * (1. - core);
    float aurora = pow(smoothstep(0.35, 0.95, n), 1.6) * exp(-h * mix(2.6, 1.2, uM.y)) * exp(-ax * ax / (0.25 + u_spread * 0.9)) * u_nebula;
    float line = exp(-h * 320.) * (0.25 + 1.6 * exp(-ax * ax * 0.9)) * u_line;
    float Lt = atm + haze + core * 0.8 + hot * 1.3 + wisp * 0.9;
    col += palRamp(clamp(0.2 + Lt * 0.32, 0., 1.)) * Lt * B + palRamp(0.85) * line * B;
    col += mix(palRamp(0.5), palRamp(0.7), n) * aurora * B * 0.9;          // a colored aurora, never a white lump
    // stars, fading out near the light
    vec2 sg = floor(pxTop() / S(2.5)); float hs = hash12(sg + uSeed);
    col += vec3(step(1. - u_stars * 0.006, hs)) * smoothstep(0.02, 0.2, h) * (1. - clamp(Lt * 2., 0., 1.)) * (0.5 + 0.5 * sin(uPhase * TAU * 2. + hs * 50.));
  } else {
    float h = -dP;
    float limb = exp(-h * 60.) * (0.15 + exp(-ax * ax * 1.2)) * 0.45;
    col = palRamp(0.) * 0.5 + palRamp(0.45) * limb * B + palRamp(0.2) * exp(-h * 6.) * exp(-ax * ax) * 0.12 * B;
  }
  col = 1. - exp(-col * 1.15);
  col += (texture(uBlue, gl_FragCoord.xy / 64.).r - 0.5) / 255. * 1.5;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Sphere Wrap: any picture, seen from inside a sphere through a wide lens ----------
defEffect({
  id: 'sphere', name: 'Sphere Wrap', cat: 'Distort', icon: 'globe', first: true,
  desc: 'Wraps your picture around the inside of a sphere and looks at it through a wide lens, so straight lines sweep into arcs. Turns stripes, noise or light streaks into an immersive, curved space.',
  params: [
    { k: 'fov', l: 'Lens width', t: 'range', min: 30, max: 150, step: 1, def: 105, unit: '°' },
    { k: 'zoom', l: 'Zoom', t: 'range', min: 0.3, max: 6, step: 0.01, def: 2.4 },
    { k: 'pitch', l: 'Look up/down', t: 'range', min: -80, max: 80, step: 1, def: 0, unit: '°' },
    { k: 'yaw', l: 'Turn', t: 'range', min: -180, max: 180, step: 1, def: 0, unit: '°' },
    { k: 'spin', l: 'Spin', ...SPIN, def: 0, tip: 'Scrolls the picture around the sphere. Integers loop perfectly.' },
    { k: 'tile', l: 'Edges', t: 'seg', def: 'mirror', opts: [['mirror', 'Mirror'], ['repeat', 'Repeat']], tip: 'Mirror hides the seams where the picture wraps.' },
    { k: 'follow', l: 'Cursor look', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
  ],
  animated: (p) => p.spin !== 0,
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow * 0.5, IX.mouseY * p.follow * 0.3] : [0, 0] }; },
  frag: frag(GLSL_SPHERE + `
uniform float u_fov,u_zoom,u_pitch,u_yaw,u_spin; uniform int u_tile; uniform vec2 uM;
vec2 mir(vec2 x){ return 1. - abs(1. - 2. * fract(x * 0.5)); }
void main(){
  vec2 p = (gl_FragCoord.xy - uRes * 0.5) / min(uRes.x, uRes.y) * 2.;
  vec2 uv = sphereUV(p, radians(u_fov), radians(u_pitch), uM + vec2(radians(u_yaw), 0.), u_zoom);
  uv.x += uPhase * u_spin * (u_tile == 0 ? 2. : 1.);
  uv = u_tile == 0 ? mir(uv) : fract(uv);
  outColor = texture(uSrc, uv);
}`),
});
CURSOR_FX.add('sphere');

// ---------- shared brush plumbing: a cursor (or a hidden auto-brush) drawing into float buffers ----------
const BRUSH_STATE = new WeakMap();
function brushSim(ctx, p, L, key, div, steps) {
  const bw = ctx.ns === 'thumb' ? ctx.w : ctx.w / Math.max(ctx.scale, 0.05), bh = ctx.ns === 'thumb' ? ctx.h : ctx.h / Math.max(ctx.scale, 0.05);
  const sw = clamp(Math.round(bw / div), 16, 1024), sh = clamp(Math.round(bh / div), 16, 1024);
  const states = BRUSH_STATE.get(ctx.E) || new Map(); BRUSH_STATE.set(ctx.E, states);
  const sk = ctx.ns + key, st = states.get(sk) || {};
  let dt = st.t == null ? 0 : ctx.time - st.t;
  if (dt < 0 || dt > 0.1) dt = 1 / 60;
  if (dt === 0 && ctx.ns === 'main' && IX.hover > 0.4) dt = 1 / 60;
  st.t = ctx.time;
  const live = ctx.ns === 'main';
  // one frame: where the brush was and where it is now (in buffer uv, bottom-up)
  const frame = (dt, t) => {
    const strokes = [];
    const hov = live && IX.hover > 0.4, cx = (IX.mouseX + 1) / 2, cy = 1 - (IX.mouseY + 1) / 2;
    if (hov && st.cx != null) strokes.push({ a: [st.cx, st.cy], b: [cx, cy], v: Math.hypot(cx - st.cx, cy - st.cy) / dt, user: true, t });
    st.cx = hov ? cx : null; st.cy = hov ? cy : null;
    if (p.auto > 0 && !hov) {
      const s = t * 0.8 + (L?.seed || 0) * 1.7;
      const x = 0.5 + 0.36 * Math.sin(s * 1.3) * Math.cos(s * 0.41), y = 0.5 + 0.3 * Math.sin(s * 0.93 + 1.1);
      if (st.ax != null) strokes.push({ a: [st.ax, st.ay], b: [x, y], v: Math.hypot(x - st.ax, y - st.ay) / dt, user: false, t, s });
      st.ax = x; st.ay = y;
    } else st.ax = null;
    steps(dt, t, strokes, [sw, sh]);
  };
  return { sw, sh, st, dt, frame, done: () => { states.set(sk, st); if (states.size > 24) states.delete(states.keys().next().value); } };
}
const GLSL_SEG = `float segd(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0., 1.); return length(pa - ba * h); }`;

// ---------- Glass Smear: quick, glassy smudges that follow the cursor and heal within a second ----------
const FRAG_SM_STEP = frag(FL_VERT + GLSL_SEG + `
uniform sampler2D uT; uniform vec2 uA, uB, uDir; uniform float uR, uDecay, uAmt, uAspect;
void main(){
  vec2 uv = fuv(), e = tx();
  vec4 c = texture(uT, uv);
  vec4 nb = (texture(uT, uv + vec2(e.x, 0.)) + texture(uT, uv - vec2(e.x, 0.)) + texture(uT, uv + vec2(0., e.y)) + texture(uT, uv - vec2(0., e.y))) * 0.25;
  c = mix(c, nb, 0.3) * uDecay;
  vec2 p = uv * vec2(uAspect, 1.);
  float d = segd(p, uA * vec2(uAspect, 1.), uB * vec2(uAspect, 1.));
  float w = exp(-d * d / (uR * uR)) * uAmt;
  c.xy = mix(c.xy, uDir, clamp(w * 0.9, 0., 1.));
  c.z = min(c.z + w * 0.9, 1.4);
  outColor = c;
}`);
const FRAG_SM_SHOW = frag(`
uniform sampler2D uT, uBlur; uniform float u_amount, u_chaos, u_chroma, u_blur;
vec3 tap(vec2 uv, float s){ uv = clamp(uv, 0.001, 0.999); return mix(texture(uSrc, uv).rgb, texture(uBlur, uv).rgb, clamp(u_blur * s * 1.3, 0., 1.)); }
void main(){
  vec4 t = texture(uT, vUv); float s = smoothstep(0., 1.1, t.z); s = s * s * (3. - 2. * s);
  // a churning ripple while the smudge is fresh: the picture is pushed along the stroke and jostled by noise
  vec2 q = vUv * uRes / min(uRes.x, uRes.y) * 5.;
  vec2 nz = vec2(fbm(vec3(q, uTime * 1.7), 3, 2., 0.5), fbm(vec3(q + 5.2, uTime * 1.7 + 3.), 3, 2., 0.5));
  vec2 off = (-t.xy * u_amount * 0.035 + nz * u_chaos * 0.035) * s;
  float c = u_chroma * 0.7;
  vec3 col = vec3(tap(vUv + off * (1. + c), s).r, tap(vUv + off, s).g, tap(vUv + off * (1. - c), s).b);
  outColor = vec4(col, texture(uSrc, vUv).a);
}`);
defEffect({
  id: 'smear', name: 'Glass Smear', cat: 'Interactive', icon: 'lens', first: true,
  desc: 'Drag the cursor to send a ripple of blur and color fringe through the picture, like smudging wet glass. It heals within a moment. Reacts live in web embeds.',
  params: [
    { k: 'radius', l: 'Brush size', t: 'range', min: 0.01, max: 0.3, step: 0.001, def: 0.09 },
    { k: 'amount', l: 'Smear', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8, tip: 'How far the picture is pushed along the stroke.' },
    { k: 'chaos', l: 'Distortion', t: 'range', min: 0, max: 2, step: 0.01, def: 0.6, tip: 'Chaotic, churning ripples inside the smudge.' },
    { k: 'chroma', l: 'Color fringe', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'blur', l: 'Blur', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'heal', l: 'Heal time', t: 'range', min: 0.15, max: 3, step: 0.01, def: 0.9, unit: 's', tip: 'How long a smudge lasts.' },
    { k: 'auto', l: 'Self-draw', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25, tip: 'A hidden brush that keeps smearing with no cursor, and in GIF or video exports.' },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, key = 'sm:' + (L?.id || 'x');
    let T, T2;
    const sim = brushSim(ctx, p, L, key, 4, (dt, t, strokes, size) => {
      const prog = G.program('sm:step', FRAG_SM_STEP), decay = Math.exp(-dt * 4.6 / p.heal);
      const list = strokes.length ? strokes : [null];
      list.forEach((s, i) => {
        const amt = s ? clamp(s.v * 4, 0, 1) * (s.user ? 1 : clamp(p.auto * 2.5, 0, 1)) : 0;
        const d = s ? [s.b[0] - s.a[0], s.b[1] - s.a[1]] : [0, 0], dl = Math.hypot(d[0], d[1]) || 1;
        G.draw(prog, { uSim: size, uT: T, uA: s ? s.a : [0, 0], uB: s ? s.b : [0, 0], uDir: [d[0] / dl, d[1] / dl], uR: p.radius, uDecay: i === 0 ? decay : 1, uAmt: amt, uAspect: size[0] / size[1] }, T2);
        [T, T2] = [T2, T];
      });
    });
    T = ctx.persistent(key + ':a', sim.sw, sim.sh, true); T2 = ctx.persistent(key + ':b', sim.sw, sim.sh, true);
    const fresh = T.fresh; T.fresh = T2.fresh = false;
    if (fresh) { sim.st.cx = sim.st.ax = null; for (let i = 0; i < 40; i++) sim.frame(1 / 60, ctx.time - (40 - i) / 60); }
    else if (sim.dt > 0) sim.frame(Math.min(sim.dt, 1 / 30), ctx.time);
    sim.done();
    ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', T); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', T2);
    const b = p.blur > 0.01 ? ctx.blur(input, 16 * ctx.scale) : ctx.copy(input);
    const out = ctx.pass('fx:smear', FRAG_SM_SHOW, { ...paramUniforms(EFFECTS.smear, p), uT: T, uBlur: b }, input);
    ctx.release(b);
    return out;
  },
});
CURSOR_FX.add('smear');

// ---------- Watercolor Brush: pigment that blooms into wet paper, pools at the edges and dries ----------
// A: rgb = pigment still floating in the water (as absorbance), a = water.  B: rgb = pigment settled into the paper.
const FRAG_WC_STAMP = frag(FL_VERT + GLSL_SEG + `
uniform sampler2D uA; uniform vec2 uPa, uPb; uniform float uR, uLoad, uWet, uAspect; uniform vec3 uAbs;
void main(){
  vec2 uv = fuv(); vec4 a = texture(uA, uv);
  vec2 p = uv * vec2(uAspect, 1.);
  float n = fbm(vec3(p * 22., uSeed), 3, 2., 0.5);
  float d = segd(p, uPa * vec2(uAspect, 1.), uPb * vec2(uAspect, 1.)) + n * uR * 0.35;
  float w = smoothstep(uR, uR * 0.45, d);
  a.a = min(a.a + w * uWet, 1.);
  a.rgb = max(a.rgb, uAbs * uLoad * w) + uAbs * uLoad * w * 0.02;      // the brush tops the wash up to its own strength
  outColor = a;
}`);
const FRAG_WC_FLOW = frag(FL_VERT + `
uniform sampler2D uA; uniform float uSpread, uEdge, uEvap, uDt;
void main(){
  vec2 uv = fuv(), e = tx();
  vec4 c = texture(uA, uv), l = texture(uA, uv - vec2(e.x, 0.)), r = texture(uA, uv + vec2(e.x, 0.)), d = texture(uA, uv - vec2(0., e.y)), u = texture(uA, uv + vec2(0., e.y));
  float paper = (fbm(vec3(uv * uSim * 0.09, 3.), 3, 2., 0.5) * 0.35 + fbm(vec3(uv * uSim * 0.025, 7.), 3, 2., 0.5) * 0.65) * 0.5 + 0.5;  // paper soaks unevenly: blooms get irregular edges
  vec4 avg = (l + r + d + u) * 0.25;
  float wet = smoothstep(0.01, 0.12, c.a), k = uSpread * (0.45 + 0.9 * paper);
  c.a += (avg.a - c.a) * k * smoothstep(0.0, 0.08, max(c.a, avg.a));
  c.rgb += (avg.rgb - c.rgb) * k * 0.85 * wet * smoothstep(0.01, 0.1, avg.a);
  // pigment drifts outward toward the drying rim, where it pools into a darker edge
  vec2 gw = vec2(r.a - l.a, u.a - d.a);
  vec3 up = texture(uA, uv + gw * e * 18. * uEdge).rgb;
  c.rgb = mix(c.rgb, up, clamp(uEdge * 0.5, 0., 0.5) * wet);
  c.a = max(c.a - uEvap * uDt * (1.15 - paper * 0.4), 0.);
  outColor = c;
}`);
const FRAG_WC_DEP = frag(FL_VERT + `
uniform sampler2D uA, uB; uniform float uRate, uDt, uFade, uEdge; uniform int uWrite;
void main(){
  vec2 uv = fuv(), e = tx();
  vec4 a = texture(uA, uv); vec3 b = texture(uB, uv).rgb;
  float gw = length(vec2(texture(uA, uv + vec2(e.x, 0.)).a - texture(uA, uv - vec2(e.x, 0.)).a, texture(uA, uv + vec2(0., e.y)).a - texture(uA, uv - vec2(0., e.y)).a));
  float rate = clamp(uRate * uDt * (0.3 + gw * 160. * uEdge), 0., 1.);
  rate = max(rate, 1. - smoothstep(0.0, 0.025, a.a));              // dry paper: everything settles
  vec3 dep = a.rgb * rate;
  float f = exp(-uFade * uDt);
  if (uWrite == 0) outColor = vec4(b * f + dep, 1.);
  else outColor = vec4((a.rgb - dep) * f, a.a * mix(1., f, 0.5));
}`);
const FRAG_WC_SHOW = frag(`
uniform sampler2D uA, uB; uniform vec3 u_paper; uniform float u_paperMix, u_grain, u_strength, u_edge;
void main(){
  vec4 a = texture(uA, vUv); vec3 b = texture(uB, vUv).rgb;
  vec2 px = gl_FragCoord.xy / max(uScale, 0.05);
  // dried edges: a crisp, wavy boundary, with the pigment pooled darkest just inside it
  float tot = dot(b, vec3(0.33));
  float wob = fbm(vec3(px * 0.012, 4.), 3, 2., 0.5) * 0.5 + 0.5;
  float thr = 0.035 + (wob - 0.5) * 0.03;
  float fw = fwidth(tot) * 1.2 + 0.004;
  float body = smoothstep(thr - fw, thr + fw, tot);
  float pool = 1. - smoothstep(thr, thr + 0.18, tot);
  b *= body * (1. + pool * 1.6 * u_edge);
  // wet paint stops sharply at the edge of the wet patch
  float wthr = 0.05 + (wob - 0.5) * 0.04, wfw = fwidth(a.a) * 1.2 + 0.003;
  float wetBody = smoothstep(wthr - wfw, wthr + wfw, a.a);
  float wetPool = 1. - smoothstep(wthr, wthr + 0.25, a.a);
  a.rgb *= wetBody * (1. + wetPool * 1.2 * u_edge);
  float gran = fbm(vec3(px * 0.18, 5.), 3, 2., 0.5) * 0.5 + 0.5;                 // pigment granulates in the paper's tooth
  float tooth = fbm(vec3(px * 0.6, 9.), 2, 2., 0.5) * 0.5 + 0.5;
  vec3 absb = (b * mix(1., 0.55 + 0.9 * gran, u_grain) + a.rgb * 0.8) * u_strength;
  vec3 base = mix(texture(uSrc, vUv).rgb, u_paper, u_paperMix) * (1. - 0.05 * u_grain * (1. - tooth));
  vec3 col = base * exp(-absb);
  col *= 1. - a.a * 0.035;                                                        // a faint sheen where it's still wet
  outColor = vec4(col, 1.);
}`);
defEffect({
  id: 'watercolor', name: 'Watercolor Brush', cat: 'Interactive', icon: 'drop', first: true,
  desc: 'Paint with the cursor like a loaded watercolor brush: the pigment blooms into wet paper, pools into darker edges, granulates and dries. On plain paper or over your picture.',
  params: [
    { k: 'pal', l: 'Paints', t: 'palette', def: ['#d7263d', '#1b5fae', '#f2a900'] },
    { k: 'radius', l: 'Brush size', t: 'range', min: 0.01, max: 0.2, step: 0.001, def: 0.06 },
    { k: 'load', l: 'Pigment', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'water', l: 'Water', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, tip: 'More water blooms further and softer.' },
    { k: 'bloom', l: 'Bloom', t: 'range', min: 0, max: 1, step: 0.01, def: 0.75, tip: 'How quickly the wet paint spreads.' },
    { k: 'edge', l: 'Edge darkening', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'grain', l: 'Granulation', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'fade', l: 'Fade', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'How quickly old paint fades away. 0 keeps it; 1 fades within a second.' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f6f1e7' },
    { k: 'paperMix', l: 'Paper vs. image', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: '1 paints on plain paper, 0 paints over your picture.' },
    { k: 'auto', l: 'Self-paint', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'A hidden brush that keeps painting with no cursor, and in GIF or video exports.' },
  ],
  animated: () => true,
  noLoop: true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const G = ctx.G, key = 'wc:' + (L?.id || 'x');
    const pal = p.pal && p.pal.length ? p.pal : ['#d7263d'];
    const absOf = (hex) => hexToRgb(hex).map((v) => -Math.log(Math.max(v / 255, 0.03)) * 0.5);
    let A, A2, B, B2;
    const sim = brushSim(ctx, p, L, key, 2, (dt, t, strokes, size) => {
      const pS = G.program('wc:stamp', FRAG_WC_STAMP), pF = G.program('wc:flow', FRAG_WC_FLOW), pD = G.program('wc:dep', FRAG_WC_DEP);
      for (const s of strokes) {
        // a new paint for each stroke: the user's strokes cycle when they pause, the auto-brush per loop of its path
        const idx = s.user ? (sim.st.uc ?? 0) : Math.floor((s.s || 0) / 2.4 + 0.5);
        const paused = s.user ? false : Math.cos((s.s || 0) * 2.62) > 0.6;   // the auto-brush lifts off between strokes
        if (paused || s.v < 0.005) continue;
        const k = s.user ? 1 : p.auto * 1.3;
        G.draw(pS, { uSim: size, uA: A, uPa: s.a, uPb: s.b, uR: p.radius, uLoad: p.load * 0.55 * Math.min(k, 1), uWet: (0.1 + p.water * 0.45) * k, uAspect: size[0] / size[1], uAbs: absOf(pal[((idx % pal.length) + pal.length) % pal.length]) }, A2);
        [A, A2] = [A2, A];
      }
      if (!strokes.some((s) => s.user) && sim.st.wasUser) sim.st.uc = (sim.st.uc ?? 0) + 1;
      sim.st.wasUser = strokes.some((s) => s.user);
      for (let i = 0; i < 4; i++) { G.draw(pF, { uSim: size, uA: A, uSpread: 0.2 + p.bloom * 0.75, uEdge: p.edge, uEvap: 0.04 + (1 - p.water) * 0.12, uDt: dt / 4 }, A2); [A, A2] = [A2, A]; }
      const U = { uSim: size, uA: A, uB: B, uRate: 0.35, uDt: dt, uFade: p.fade * p.fade * 5, uEdge: p.edge };
      G.draw(pD, { ...U, uWrite: 0 }, B2);
      G.draw(pD, { ...U, uWrite: 1 }, A2);
      [A, A2] = [A2, A]; [B, B2] = [B2, B];
    });
    A = ctx.persistent(key + ':a', sim.sw, sim.sh, true); A2 = ctx.persistent(key + ':a2', sim.sw, sim.sh, true);
    B = ctx.persistent(key + ':b', sim.sw, sim.sh, true); B2 = ctx.persistent(key + ':b2', sim.sw, sim.sh, true);
    const fresh = A.fresh; A.fresh = A2.fresh = B.fresh = B2.fresh = false;
    if (fresh) { sim.st.cx = sim.st.ax = null; for (let i = 0; i < 150; i++) sim.frame(1 / 60, ctx.time - (150 - i) / 60); }
    else if (sim.dt > 0) sim.frame(Math.min(sim.dt, 1 / 30), ctx.time);
    sim.done();
    const keep = { a: A, a2: A2, b: B, b2: B2 };
    for (const n in keep) ctx.E.persist.set(ctx.E.ns + ':' + key + ':' + n, keep[n]);
    return ctx.pass('fx:watercolor', FRAG_WC_SHOW, { ...paramUniforms(EFFECTS.watercolor, p), uA: A, uB: B, u_strength: 1 }, input);
  },
});
CURSOR_FX.add('watercolor');
