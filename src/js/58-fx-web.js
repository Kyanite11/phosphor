// ============================================================
// Web & UI pieces: real 3D ribbons, light streaks projected onto a
// sphere, a horizon glow, the sphere projection itself, and two
// purpose-built brushes (glass smear, watercolor) that don't use the
// fluid solver.
// ============================================================

// ---------- 3D Ribbons: a real triangle-mesh ribbon, lit and shaded on the GPU ----------
const RIB_SA = 520, RIB_SV = 14;                      // segments along / across each ribbon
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
  // far longer than any view (±12 world units), with segments packed into the visible middle: the ends are never on screen
  float s = u * 2. - 1.;
  float x = 3.4 * s + 8.6 * s * s * s * s * s;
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
    { k: 'look', l: 'Look', t: 'seg', def: 'silk', opts: [['silk', 'Silk'], ['glass', 'Glass'], ['glow', 'Glow'], ['lines', 'Lines']] },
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
      uT: ctx.phase * TAU * p.speed, uCount: p.count, uWidth: p.width, uTwist: p.twist, uWave: p.wave, uDepth: p.depth, uCurl: p.curl, uSeedR: ((ctx.common.uSeed || 0) * 2.39996) % 12.566,   // wrapped: large seeds would lose GPU precision and streak the shading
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
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#2fd6ff', '#4f7bff', '#ffffff', '#5effc9', '#9be7ff', '#ffb15c'] },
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
    float win = (1. - smoothstep(0.55, 0.98, abs(d.x))) * (1. - smoothstep(0.55, 0.98, abs(d.y)));   // fade out inside the searched cells: no seams
    vec3 b = (exp(-r2 * 2.5) + 0.3 * exp(-sqrt(r2) * 1.1)) * life * tw * win * (0.2 + 1.8 * pow(h2.y, 3.));               // mostly faint, a few hot ones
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
// ---------- shared light: soft glows, a volumetric nebula and anti-aliased shapes ----------
// Glows fall off as radius / distance (a hot core with a long soft tail), squashed into ellipses for an anamorphic look,
// then roll off with tanh so they never clip. The nebula is a short ray-march through a cheap trig-noise volume.
const GLSL_LIGHT = `
vec3 tanhTone(vec3 x){ x = clamp(x, -20., 20.); vec3 e = exp(2. * x); return (e - 1.) / (e + 1.); }
float glowPt(vec2 p, vec2 c, vec2 squash, float r, float sharp){
  float d = length((p - c) * squash);
  float g = r / max(d, 1e-4);
  return mix(g, g * g, sharp);
}
// smooth pseudo-noise from rotated sines: cheap enough to march through
const mat3 NROT = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.00, 0.48, 0.64, 0.60);
float trigN(vec3 p){ return dot(sin(NROT * p * 1.17), cos(p.yzx * 0.93 + 1.3)) * 0.5; }
float nebDensity(vec3 q, float amp){
  float d = 0., f = 0., a = amp;
  for (int i = 0; i < 4; i++) {
    float n = trigN(q) - 0.12;
    d += a * n;
    float v = max(d * 0.5 + 0.5, 0.);
    f += v * v * a;
    q = NROT * q * 2.07 + vec3(1.31, 0.73, 0.41);
    a *= 0.55 + 0.25 * abs(n);
  }
  return f;
}
// march a soft ball of nebula: emission glows from the thinning edges of the smoke (wispy), cores stay deep
uniform vec4 uNb;   // perspective start, depth range, absorption, softness
// signed fractal trig noise, roughly -1..1: sparse when thresholded, so the nebula is filaments with space between
float trigFbm(vec3 q){ float n = 0., a = 0.55; for (int i = 0; i < 4; i++) { n += a * trigN(q); q = NROT * q * 2.03 + vec3(1.31, 0.73, 0.41); a *= 0.5; } return n; }
vec3 nebula(vec2 p, vec2 c, vec2 radius, float scale, vec3 drift, vec3 colA, vec3 colB, float rimHue, float gain, float jitter, float thr){
  vec2 rel = (p - c) / radius; float m = smoothstep(1., 0.1, length(rel));
  if (m <= 0.) return vec3(0.);
  vec3 col = vec3(0.); float T = 1.;
  const int N = 28;
  for (int i = 0; i < N; i++) {
    float z = (float(i) + jitter) / float(N);
    vec3 q = vec3(rel * scale * vec2(0.7, 1.3) * (uNb.x + z * 1.9), z * uNb.y) + drift;   // perspective: wisps fan out from the source as rays
    float n = trigFbm(q);
    float d = smoothstep(thr, thr + uNb.w, n) * (1. - z * z);
    if (d < 0.002) continue;
    float edge = d * (1. - d) * 4.;                                   // brightest where a filament thins out
    vec3 lc = mix(colA, colB, d);
    lc += (0.5 + 0.5 * cos(6.2831 * (n * 1.5 + z * 0.5 + vec3(0., 0.33, 0.67)))) * edge * rimHue * 0.5;   // iridescent rims
    col += lc * (edge + d * 0.25) * T * gain * (3. / float(N));
    T *= 1. - clamp(d * uNb.z, 0., 1.);
    if (T < 0.02) break;
  }
  return col * m;
}
float aaFill(float sd){ float w = max(fwidth(sd), 1e-5); return 1. - smoothstep(-w, w, sd); }   // pixel-exact soft edge
`;

// ---------- Horizon Glow: dawn breaking over the edge of a planet ----------
defGen({
  id: 'horizon', name: 'Horizon Glow', icon: 'sun', desc: 'Dawn breaking over the smooth edge of a dark planet: a glowing nebula rising, a hot core and a fine line of light along the rim. Move the cursor down to lift the light over the horizon.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#04080a', '#062d33', '#0e8f9c', '#8ff3ea', '#ffffff'] },
    { k: 'level', l: 'Horizon height', t: 'range', min: -0.5, max: 0.3, step: 0.01, def: -0.18 },
    { k: 'curve', l: 'Curvature', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0, max: 2.5, step: 0.01, def: 1 },
    { k: 'glow', l: 'Glow size', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'nebula', l: 'Nebula', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'line', l: 'Rim line', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'rise', l: 'Sunrise', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45, tip: 'How far the light has risen when the cursor is away.' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8, tip: 'Move the cursor down to lift the light over the horizon, sideways to slide it along the rim.' },
  ],
  uniforms(p, ctx) {
    const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main', hv = live ? IX.hover * p.follow : 0;
    const rise = live ? smoothIX('hz-rise', (1 - hv) * p.rise + hv * clamp(IX.mouseY * 0.5 + 0.5), 2.2) : p.rise;
    const x = live ? smoothIX('hz-x', hv * IX.mouseX * ctx.w / 2 / m * 0.6, 2.5) : 0;
    return { uM: [x, rise, 0], uNb: [0.02, 0.12, 0.1, 0.22] };
  },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_level,u_curve,u_bright,u_glow,u_nebula,u_line,u_speed; uniform vec3 uM;
void main(){
  vec2 p = P();
  float asp = uRes.x / min(uRes.x, uRes.y);
  float rise = uM.y, B = u_bright * (0.45 + rise * 0.9);
  // the planet: a wide ellipse whose top sits on the horizon line
  vec2 ab = vec2(asp * mix(3.5, 0.75, u_curve), mix(1.2, 0.35, u_curve));
  vec2 pc = vec2(0., u_level - ab.y);
  float sd = (length((p - pc) / ab) - 1.) * min(ab.x, ab.y);
  vec2 lc = vec2(uM.x, u_level + (rise - 0.5) * 0.12);                 // the light: rises with the cursor
  vec3 col = palRamp(0.);
  // a wide soft glow and a hot core, both squashed sideways
  col += palRamp(0.5) * glowPt(p, lc, vec2(0.55, 1.5) / (0.6 + u_glow), 0.05, 0.3) * B * 0.55;
  col += palRamp(0.85) * glowPt(p, lc, vec2(1.1, 2.4), 0.022, 0.75) * B;
  // the nebula, rising from the light
  float t = uPhase * TAU * u_speed;
  vec3 drift = vec3(sin(t) * 0.5, 0.9 * (1. - cos(t)) * 0.5 - uPhase * 0., cos(t) * 0.9);
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  col += nebula(p, lc - vec2(0., 0.04), vec2(0.8, 0.62) * (0.65 + rise * 0.5), 4.5, drift, palRamp(0.3), palRamp(0.75), 0.6, 0.8 * u_nebula * B, jit, 0.15);
  col = tanhTone(col);
  // the planet covers everything below the rim, with a pixel-perfect edge
  float planet = aaFill(sd);
  vec3 body = palRamp(0.) * 0.8 + palRamp(0.35) * exp(sd * 30.) * 0.12 * B * exp(-pow((p.x - lc.x) * 1.2, 2.));
  col = mix(col, body, planet);
  // a fine line of light along the rim, brightest under the light, fading toward the sides
  float rimL = 0.0012 / max(abs(sd), 1e-4) * (exp(-pow((p.x - lc.x) / (0.35 + u_glow * 0.9), 2.)) + 0.25 * exp(-pow((p.x - lc.x) / (0.9 + u_glow * 1.6), 2.))) * u_line * B;
  col = 1. - (1. - col) * (1. - tanhTone(palRamp(0.75) * rimL));
  // vignette
  col *= 1. - 0.6 * smoothstep(0.55, 1.25, length((p - vec2(0., u_level)) * vec2(0.55 / asp * 1.6, 1.)));
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17., vec2(0.06711056, 0.00583715)))) - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Nebula: a luminous volumetric nebula, the hero-background workhorse ----------
defGen({
  id: 'nebula', name: 'Nebula', icon: 'sparkle', desc: 'A luminous, slowly churning nebula of light with iridescent wisps and twinkling star flares. Place it low for a glowing hero, or center it as an ambient backdrop. The view shifts gently with the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#04343d', '#0fa3b1', '#7ff0e0', '#eafffb'] },
    { k: 'x', l: 'Position X', t: 'range', min: -1, max: 1, step: 0.01, def: 0.05 },
    { k: 'y', l: 'Position Y', t: 'range', min: -1.5, max: 1, step: 0.01, def: -1.1, tip: 'Below -1 the source sits under the frame and the light fans upward.' },
    { k: 'size', l: 'Size', t: 'range', min: 0.2, max: 3, step: 0.01, def: 1.8 },
    { k: 'scale', l: 'Detail', t: 'range', min: 0.5, max: 8, step: 0.01, def: 5 },
    { k: 'stretch', l: 'Stretch', t: 'range', min: 0.3, max: 3, step: 0.01, def: 1.6, tip: 'Pulls the wisps sideways into long streams.' },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0, max: 3, step: 0.01, def: 1 },
    { k: 'density', l: 'Density', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'Lower for thin wisps, higher for thick clouds.' },
    { k: 'iri', l: 'Iridescence', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.6 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'sparkles', l: 'Star flares', t: 'range', min: 0, max: 12, step: 1, def: 5 },
    { k: 'follow', l: 'Cursor look', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
  ],
  uniforms(p, ctx) {
    const live = ctx.ns === 'main';
    return { uNb: [0.015, 0.08, 0.1, 0.2], uM: live ? [smoothIX('nb-x', IX.mouseX * p.follow * IX.hover, 2), smoothIX('nb-y', -IX.mouseY * p.follow * IX.hover, 2)] : [0, 0] };
  },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_x,u_y,u_size,u_scale,u_stretch,u_bright,u_density,u_iri,u_speed,u_sparkles; uniform vec2 uM;
float flare(vec2 p, vec2 c, float s){
  vec2 d = abs(p - c);
  float core = s * 0.006 / max(length(p - c), 1e-4);
  float arms = s * 0.0016 * (1. / max(d.x * 0.6 + d.y * 14., 1e-4) + 1. / max(d.y * 0.6 + d.x * 14., 1e-4)) * exp(-length(p - c) * 9.);
  return core * core * 3. + arms;
}
void main(){
  vec2 p = P();
  float asp = uRes.x / min(uRes.x, uRes.y);
  vec2 c = vec2(u_x * asp * 0.5, u_y * 0.5) + uM * vec2(0.05, 0.03);
  float t = uPhase * TAU * u_speed;
  vec3 drift = vec3(sin(t) * 0.6 + uM.x * 0.6, (1. - cos(t)) * 0.4 + uM.y * 0.4, cos(t) * 0.8);
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec2 pp = vec2((p.x - c.x) / u_stretch + c.x, p.y);
  vec3 col = palRamp(0.);
  col += nebula(pp, c, vec2(u_size * 0.75, u_size * 0.55), u_scale, drift, palRamp(0.3), palRamp(0.8), u_iri, 0.85 * u_bright, jit, mix(0.45, -0.15, u_density));
  col += palRamp(0.5) * glowPt(p, c, vec2(0.5, 1.2) / u_size, 0.03, 0.2) * 0.25 * u_bright;     // soft light under the smoke
  for (int i = 0; i < 12; i++) {
    if (float(i) >= u_sparkles) break;
    float fi = float(i);
    vec2 sp = vec2((hash12(vec2(fi, uSeed + 1.)) - 0.5) * asp * 0.85, -0.47 + hash12(vec2(fi + 7., uSeed)) * 0.42) + uM * vec2(0.03, 0.02);   // flares scattered through the lower frame
    float tw = pow(0.5 + 0.5 * sin(uPhase * TAU * (1. + floor(hash12(vec2(fi, 3.)) * 3.)) + fi * 2.1), 3.);
    col += mix(vec3(1.), palRamp(0.9), 0.4) * flare(p, sp, 0.4 + hash12(vec2(fi, 9.)) * 0.9) * tw * u_bright;
  }
  col = tanhTone(col * 1.1);
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + 17., vec2(0.06711056, 0.00583715)))) - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Glow Card: a card whose edges are lit and whose inside holds slow drifting fog ----------
defGen({
  id: 'glowcard', name: 'Glow Card', icon: 'square', desc: 'A dark card with softly lit edges and slow, glowing fog drifting inside. The light gathers where the cursor is. Made for pricing cards, feature panels and buttons.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#05090a', '#0b1f22', '#2c7c84', '#8ff0e6'] },
    { k: 'cw', l: 'Card width', t: 'range', min: 0.2, max: 1, step: 0.005, def: 0.86 },
    { k: 'ch', l: 'Card height', t: 'range', min: 0.2, max: 1, step: 0.005, def: 0.86 },
    { k: 'radius', l: 'Corner radius', t: 'range', min: 0, max: 0.2, step: 0.001, def: 0.025 },
    { k: 'edge', l: 'Edge light', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'beam', l: 'Border beam', t: 'range', min: 0, max: 2, step: 0.01, def: 0, tip: 'A bright light that travels around the edge, like an AI button.' },
    { k: 'rainbow', l: 'Rainbow beam', t: 'bool', def: false, show: (p) => p.beam > 0 },
    { k: 'fog', l: 'Fog', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'fogScale', l: 'Fog scale', t: 'range', min: 0.5, max: 4, step: 0.01, def: 1.6 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'cursor', l: 'Cursor light', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.8, tip: 'The edges and fog brighten near the cursor, in the editor and in web embeds.' },
    { k: 'bg', l: 'Outside', t: 'color', def: '#05080a' },
  ],
  uniforms(p, ctx) {
    const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main';
    return { uM: live ? [smoothIX('gc-x', IX.mouseX * ctx.w / 2 / m, 6), smoothIX('gc-y', -IX.mouseY * ctx.h / 2 / m, 6), smoothIX('gc-h', IX.hover * p.cursor, 4)] : [0, 0, 0] };
  },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_cw,u_ch,u_radius,u_edge,u_beam,u_fog,u_fogScale,u_speed; uniform int u_rainbow; uniform vec3 u_bg; uniform vec3 uM;
float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 p = P();
  vec2 half_ = vec2(u_cw * uRes.x / min(uRes.x, uRes.y), u_ch * uRes.y / min(uRes.x, uRes.y)) * 0.5;
  float sd = sdRound(p, half_, u_radius);
  float inside = aaFill(sd);
  float t = uPhase * TAU * u_speed;
  // drifting fog: a smooth trig-noise field sliding on a loop
  vec3 q = vec3(p * u_fogScale * 2.2, 0.) + vec3(sin(t) * 0.7, cos(t) * 0.5, sin(t * 2.) * 0.2 + cos(t) * 0.6);
  float f = nebDensity(q, 1.);
  f = smoothstep(0.15, 1.1, f);
  float cur = uM.z * exp(-length(p - uM.xy) * 3.2);                     // light gathered around the cursor
  float centre = exp(-dot(p / half_, p / half_) * 0.9);
  vec3 fill = palRamp(0.15) * 0.6 + palRamp(0.55) * f * u_fog * (0.25 + 0.75 * (1. - centre * 0.6)) * (0.6 + cur * 1.5);
  // the lit edge: a hairline plus a soft inner glow, both brighter near the top and near the cursor
  float edgeD = abs(sd);
  float topLight = 0.55 + 0.45 * smoothstep(-half_.y, half_.y, p.y);
  float hair = 0.0011 / max(edgeD, 1e-4);
  float inner = exp(min(sd, 0.) / 0.06) * aaFill(sd) * 0.6;
  float edgeAmt = (hair * hair * 0.6 + hair * 0.25 + inner * 0.5) * u_edge * topLight * (0.7 + cur * 2.2);
  vec3 col = mix(u_bg, fill, inside);
  col += tanhTone(palRamp(0.85) * edgeAmt);
  if (u_beam > 0.) {
    // a light travelling around the border: position along the outline from the angle, two beams half a turn apart
    float a = atan(p.y * half_.x, p.x * half_.y) / TAU + 0.5;
    float ph = fract(a - uPhase * max(abs(u_speed), 1.) * sign(u_speed + 1e-4));
    float bm = exp(-pow(min(ph, 1. - ph) * 9., 2.)) + 0.6 * exp(-pow((ph - 0.5) * 11., 2.));
    vec3 bc = u_rainbow == 1 ? 0.55 + 0.45 * cos(6.2831 * (a + uPhase + vec3(0., 0.33, 0.67))) : palRamp(0.95);
    float line = 0.0016 / max(edgeD, 1e-4);
    col += tanhTone(bc * (line * line * 0.5 + line * 0.4 + exp(-edgeD / 0.03) * 0.6) * bm * u_beam);
  }
  col += palRamp(0.6) * exp(-max(sd, 0.) * 14.) * (1. - inside) * 0.08 * u_edge * (1. + cur * 2.);   // a faint halo outside
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Converge: glowing strands sweeping in from both sides into a pulsing node ----------
defGen({
  id: 'converge', name: 'Converge', icon: 'lines', desc: 'Glowing strands sweep in from both edges and meet at a pulsing node, with pulses of light racing inward along them. A data-flow or AI visual. The node follows the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#030608', '#0b4a5a', '#7fe9ff', '#ffffff'] },
    { k: 'count', l: 'Strands per side', t: 'range', min: 2, max: 16, step: 1, def: 9 },
    { k: 'spread', l: 'Spread', t: 'range', min: 0.1, max: 1.5, step: 0.01, def: 0.85 },
    { k: 'ease', l: 'Curve', t: 'range', min: 1, max: 5, step: 0.01, def: 1.6, tip: 'How sharply the strands bend in toward the center.' },
    { k: 'thick', l: 'Glow', t: 'range', min: 0.2, max: 3, step: 0.01, def: 1 },
    { k: 'pulses', l: 'Pulses', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'node', l: 'Node', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'ring', l: 'Orbit ring', t: 'bool', def: true },
    { k: 'speed', l: 'Flow', t: 'range', min: 0, max: 4, step: 1, def: 1, unit: '×', tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
  ],
  uniforms(p, ctx) {
    const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main';
    return { uM: live ? [smoothIX('cv-x', IX.mouseX * ctx.w / 2 / m * p.follow * IX.hover, 3), smoothIX('cv-y', -IX.mouseY * ctx.h / 2 / m * p.follow * IX.hover, 3)] : [0, 0], u_ring: p.ring ? 1 : 0 };
  },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_count,u_spread,u_ease,u_thick,u_pulses,u_node,u_speed; uniform int u_ring; uniform vec2 uM;
void main(){
  vec2 p = P();
  float asp = uRes.x / min(uRes.x, uRes.y), W = asp * 0.5;
  vec2 c = uM;
  vec3 col = palRamp(0.);
  float acc = 0.;
  for (int sd_ = 0; sd_ < 2; sd_++) {
  float side = sd_ == 0 ? -1. : 1.;
  float sideW = step(0., (p.x - c.x) * side);                         // each side draws only its own half...
  if (sideW <= 0.) continue;
  float span = side < 0. ? c.x + W : W - c.x;
  float u = clamp(abs(p.x - c.x) / max(span, 1e-3), 0., 1.);       // 0 at the node, 1 at the edge
  float shape = pow(u, u_ease), dshape = u_ease * pow(max(u, 1e-3), u_ease - 1.) / max(span, 1e-3);
  for (int i = 0; i < 16; i++) {
    if (float(i) >= u_count) break;
    float fi = float(i), h = hash12(vec2(fi, side + uSeed));
    float y0 = ((fi + 0.5) / u_count - 0.5) * 2. * u_spread * 0.5 + (h - 0.5) * 0.06;
    float y = c.y + y0 * shape;
    float dist = abs(p.y - y) / sqrt(1. + pow(y0 * dshape, 2.));        // distance to the curve, corrected for its slope
    float w = (0.0009 + 0.0011 * h) * u_thick * (0.4 + 0.6 * u);
    float strand = w / max(dist, 1e-4);
    strand = mix(strand, strand * strand, 0.45) * smoothstep(1., 0.82, u) * smoothstep(0.0, 0.22, u);   // ...and fades out before the node, so the halves never meet in a fold
    // pulses racing inward along each strand
    float ph = fract(h * 7.1 - uPhase * u_speed * (1. + floor(h * 2.)));
    float pulse = exp(-pow((u - ph) * 18., 2.)) * u_pulses * 2.5;
    acc += strand * (0.35 + pulse) * (0.5 + 0.5 * h) * sideW;
  }
  }
  col += palRamp(0.7) * acc;
  // the node: a pulsing hot core
  float beat = 0.8 + 0.2 * sin(uPhase * TAU * 2. * max(u_speed, 1.));
  col += palRamp(0.9) * glowPt(p, c, vec2(1.6, 2.2), 0.016 * beat, 0.6) * u_node;
  col += palRamp(0.5) * glowPt(p, c, vec2(0.9, 1.1), 0.03, 0.2) * u_node * 0.4;
  col += palRamp(0.75) * glowPt(p, c, vec2(0.35, 2.6), 0.012, 0.5) * u_node * 0.8;   // a horizontal flare that carries the strands into the core
  if (u_ring == 1) {                                                   // a dashed orbit with a travelling dot
    float r = length(p - c), a = atan(p.y - c.y, p.x - c.x);
    float R = 0.22;
    float g = a / TAU * 90., fw = fwidth(g) + 1e-4;
    float dash = smoothstep(0.5 - fw, 0.5 + fw, fract(g)) * (1. - smoothstep(1. - fw, 1., fract(g)));   // anti-aliased dashes
    float rd = abs(r - R);
    col += palRamp(0.6) * (aaFill(rd - 0.0012) * dash * 0.6 + 0.00025 / max(rd, 1e-4) * 0.35);           // crisp dashes over a continuous soft glow
    vec2 dp = c + R * vec2(cos(uPhase * TAU), sin(uPhase * TAU) );
    col += vec3(1.) * aaFill(length(p - dp) - 0.008) * 0.9;
  }
  col = tanhTone(col);
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Sphere Wrap: any picture, seen from inside a sphere through a wide lens ----------
defEffect({
  id: 'sphere', name: 'Sphere Wrap', cat: 'Distort', icon: 'globe', first: true,
  desc: 'Wraps your picture around the inside of a sphere and looks at it through a wide lens, so straight lines sweep into arcs. Turns stripes, noise or light streaks into an immersive, curved space.',
  cursor: (p) => p.follow > 0,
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

// ---------- Neon Outline: shapes and type redrawn as glowing outlines, with light traces sliding inside ----------
defEffect({
  id: 'neonoutline', name: 'Neon Outline', cat: 'Display', icon: 'type', first: true,
  desc: 'Redraws the bright shapes in your picture (great on big type) as glowing outlines, with little circuit-like traces of light sliding along inside them. Add Bloom on top for the full neon glow.',
  params: [
    { k: 'thr', l: 'Shape threshold', t: 'range', min: 0.05, max: 0.95, step: 0.01, def: 0.5, tip: 'Which brightness counts as inside the shape.' },
    { k: 'width', l: 'Outline width', t: 'range', min: 0.5, max: 8, step: 0.1, def: 2, unit: 'px' },
    { k: 'line', l: 'Outline', t: 'color', def: '#e8fbff' },
    { k: 'tint', l: 'Glow tint', t: 'color', def: '#5fd8ff' },
    { k: 'traces', l: 'Traces', t: 'range', min: 0, max: 1.5, step: 0.01, def: 1 },
    { k: 'density', l: 'Trace density', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'rows', l: 'Trace size', t: 'range', min: 2, max: 16, step: 0.5, def: 5, unit: 'px' },
    { k: 'speed', l: 'Trace speed', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'fill', l: 'Inner fill', t: 'range', min: 0, max: 1, step: 0.01, def: 0.12 },
    { k: 'bgk', l: 'Background', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: '0 is black; 1 keeps your picture behind the outlines.' },
  ],
  animated: (p) => p.speed !== 0 && p.traces > 0,
  frag: frag(`
uniform float u_thr,u_width,u_traces,u_density,u_rows,u_speed,u_fill,u_bgk; uniform vec3 u_line,u_tint;
float inside(vec2 uv){ return smoothstep(u_thr - 0.04, u_thr + 0.04, luma(texture(uSrc, clamp(uv, 0., 1.)).rgb)); }
void main(){
  vec2 px = vec2(Sf(u_width)) / uRes;
  float c = inside(vUv), mx = c, mn = c;
  for (int i = 0; i < 12; i++) { float a = float(i) * TAU / 12.; float v = inside(vUv + vec2(cos(a), sin(a)) * px); mx = max(mx, v); mn = min(mn, v); }
  float edge = mx - mn;                                                     // a clean outline around every shape
  // traces: rows of short dashes sliding sideways inside the shapes, like signals on a circuit board
  vec2 g = pxTop() / S(u_rows);
  float row = floor(g.y), h = hash12(vec2(row, uSeed + 3.));
  float P = 12.;                                                            // the pattern repeats every 12 cells, so the loop is seamless
  float dir = h > 0.5 ? 1. : -1., k = 1. + floor(h * 2.99);
  float x = g.x / (3. + h * 5.) + uPhase * P * k * dir * sign(u_speed) * min(abs(u_speed), 3.) / 3.;
  float cell = mod(floor(x), P);
  float on = step(1. - u_density, hash12(vec2(cell, row + uSeed)));
  float f = fract(x), ln = 1. - smoothstep(0.18, 0.32, abs(fract(g.y) - 0.5));
  float dash = on * smoothstep(0., 0.08, f) * (1. - smoothstep(0.55, 0.9, f)) * ln;
  float head = on * exp(-pow((f - 0.62) * 12., 2.)) * ln;                  // a bright head on each signal
  float zone = smoothstep(0.42, 0.62, fbm(vec3(pxTop() / S(170.), uSeed + 2.), 3, 2., 0.5) * 0.5 + 0.5);   // traces cluster in some areas, leaving others clean
  dash *= zone; head *= zone;
  vec3 src = texture(uSrc, vUv).rgb;
  vec3 col = src * u_bgk * (1. - c);
  col += u_tint * c * u_fill;
  col += mix(u_tint, u_line, 0.6) * (dash * 0.55 + head * 0.9) * c * u_traces;
  col = mix(col, u_line, clamp(edge * 1.2, 0., 1.));
  col += u_tint * edge * 0.25;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Dot Grid: a calm field of dots that swells, lights up and parts around the cursor ----------
defGen({
  id: 'dotgrid', name: 'Dot Grid', icon: 'grid', desc: 'A calm grid of dots (or crosses, or squares) that swells, lights up and parts around the cursor, with a slow ripple when idle. A classic backdrop for product and AI sites.',
  params: [
    { k: 'shape', l: 'Shape', t: 'seg', def: 'dot', opts: [['dot', 'Dots'], ['plus', 'Crosses'], ['square', 'Squares']] },
    { k: 'spacing', l: 'Spacing', t: 'range', min: 8, max: 80, step: 1, def: 26, unit: 'px' },
    { k: 'size', l: 'Size', t: 'range', min: 0.5, max: 10, step: 0.1, def: 2, unit: 'px' },
    { k: 'radius', l: 'Cursor reach', t: 'range', min: 0.05, max: 0.8, step: 0.01, def: 0.22 },
    { k: 'lift', l: 'Swell', t: 'range', min: 0, max: 4, step: 0.01, def: 1.6 },
    { k: 'push', l: 'Part', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'Dots slide away from the cursor.' },
    { k: 'wave', l: 'Idle ripple', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'speed', l: 'Ripple speed', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'fg', l: 'Dots', t: 'color', def: '#24343a' },
    { k: 'accent', l: 'Lit', t: 'color', def: '#7ff0e0' },
    { k: 'bg', l: 'Background', t: 'color', def: '#07090b' },
  ],
  uniforms(p, ctx) {
    const live = ctx.ns === 'main';
    const mx = live ? smoothIX('dg-x', (IX.mouseX + 1) / 2, 9) : 0.5, my = live ? smoothIX('dg-y', (IX.mouseY + 1) / 2, 9) : 0.5;
    return { uM: [mx, my, live ? smoothIX('dg-h', IX.hover, 5) : 0], u_shape: ({ dot: 0, plus: 1, square: 2 })[p.shape] ?? 0 };
  },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_spacing,u_size,u_radius,u_lift,u_push,u_wave,u_speed; uniform int u_shape; uniform vec3 u_fg,u_accent,u_bg; uniform vec3 uM;
float shapeD(vec2 d, float r){
  if (u_shape == 1) { vec2 a = abs(d); return min(max(a.x - r * 1.6, a.y - r * 0.35), max(a.y - r * 1.6, a.x - r * 0.35)); }
  if (u_shape == 2) { vec2 a = abs(d) - r; return max(a.x, a.y); }
  return length(d) - r;
}
void main(){
  vec2 p = pxTop(), m = uM.xy * uRes;
  float sp = S(u_spacing), R = u_radius * min(uRes.x, uRes.y);
  vec2 cell = floor(p / sp);
  vec3 col = u_bg;
  float t = uPhase * TAU * u_speed;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 id = cell + vec2(float(x), float(y));
    vec2 c = (id + 0.5) * sp;
    vec2 dm = c - m; float dist = length(dm);
    float infl = uM.z * exp(-dist * dist / (R * R));
    float idle = u_wave * (0.5 + 0.5 * sin(length(c - uRes * 0.5) / sp * 0.55 - t)) * (1. - infl);
    c += (dist > 1e-3 ? dm / dist : vec2(0.)) * infl * u_push * sp * 0.6;     // part around the cursor
    float r = Sf(u_size) * (1. + u_lift * infl + idle * 0.6);
    float a = aaFill(shapeD(p - c, r));
    vec3 dc = mix(u_fg, u_accent, clamp(infl * 1.2 + idle * 0.35, 0., 1.));
    col = mix(col, dc, a);
    col += u_accent * infl * 0.06 * exp(-length(p - c) / (r * 3. + 1.));      // a faint glow under lit dots
  }
  outColor = vec4(col, 1.);
}`),
});

// ---------- Pop Tiles: a chunky tile dither where every tone gets its own pattern and color ----------
defEffect({
  id: 'poptiles', name: 'Pop Tiles', cat: 'Dither', icon: 'grid', first: true,
  desc: 'Rebuilds the picture from chunky tiles: each tone gets its own pattern (solid, circle, checker, stripes, dots, inset square) in your palette colors, like pop-art pixel mosaics. Tiles shift and light up around the cursor.',
  cursor: (p) => p.cursor > 0,
  params: [
    { k: 'cell', l: 'Tile size', t: 'range', min: 4, max: 64, step: 1, def: 18, unit: 'px' },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#0a0607', '#4a0b14', '#0f3a3a', '#d23a2a', '#3fb4ff', '#b06cff', '#f2a900', '#ffe36b', '#fff6dc'] },
    { k: 'variety', l: 'Patterns', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: '0 uses only solid tiles; 1 mixes in circles, checks, stripes and dots.' },
    { k: 'contrast', l: 'Contrast', t: 'range', min: 0.5, max: 2, step: 0.01, def: 1.15 },
    { k: 'gap', l: 'Grout', t: 'range', min: 0, max: 0.3, step: 0.01, def: 0.04 },
    { k: 'cursor', l: 'Cursor highlight', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7 },
    { k: 'reach', l: 'Cursor reach', t: 'range', min: 0.05, max: 0.6, step: 0.01, def: 0.18 },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [smoothIX('pt-x', (IX.mouseX + 1) / 2, 8), smoothIX('pt-y', (IX.mouseY + 1) / 2, 8), smoothIX('pt-h', IX.hover * p.cursor, 5)] : [0, 0, 0] }; },
  frag: frag(GLSL_LIGHT + `
uniform float u_cell,u_variety,u_contrast,u_gap,u_reach; uniform vec3 uM;
void main(){
  vec2 p = pxTop(), cs = vec2(S(u_cell));
  vec2 id = floor(p / cs), f = fract(p / cs);
  vec2 c = (id + 0.5) * cs;
  vec3 s = (srcTop(c + cs * vec2(-0.25, -0.25)).rgb + srcTop(c + cs * vec2(0.25, -0.25)).rgb + srcTop(c + cs * vec2(-0.25, 0.25)).rgb + srcTop(c + cs * vec2(0.25, 0.25)).rgb) * 0.25;
  float l = clamp((luma(s) - 0.5) * u_contrast + 0.5, 0., 1.);
  float near = uM.z * exp(-pow(length((c - uM.xy * uRes) / min(uRes.x, uRes.y)) / u_reach, 2.));
  l = clamp(l + near * 0.35, 0., 1.);                                       // the cursor lifts tiles a step or two
  float N = float(uPalN), x = l * (N - 0.001), lv = floor(x);
  int i = int(lv);
  vec3 A = palAt(i), B = palAt(max(i - 1, 0));
  float pick = hash12(id + 3.1);
  int pat = pick < u_variety ? int(mod(lv + floor(near * 3.), 6.)) : 0;
  vec2 q = f - 0.5; float w = fwidth(f.x) * 1.2;
  float m = 1.;
  if (pat == 1) m = 1. - smoothstep(0.36 - w, 0.36 + w, length(q));                                  // circle
  else if (pat == 2) { vec2 g = vec2(aastep(0.5, f.x), aastep(0.5, f.y)); m = abs(g.x - g.y); }       // checker
  else if (pat == 3) m = aastep(0.5, fract(f.y * 2.));                                                 // stripes
  else if (pat == 4) m = 1. - smoothstep(0.13 - w, 0.13 + w, length(fract(f * 3.) - 0.5) / 3. * 3.); // dots
  else if (pat == 5) { vec2 a = abs(q); m = 1. - smoothstep(0.3 - w, 0.3 + w, max(a.x, a.y)); }    // inset square
  vec3 col = mix(B, A, m);
  col = mix(col, mix(col, palAt(uPalN - 1), 0.5), near * 0.5);
  float grout = smoothstep(0.5 - u_gap * 0.5 - w, 0.5 - u_gap * 0.5, max(abs(q.x), abs(q.y)));
  col = mix(col, palAt(0), grout * step(0.001, u_gap));
  outColor = vec4(col, 1.);
}`),
});
CURSOR_FX.add('poptiles');

// ---------- Golden Arc: an arch of glittering metallic tiles, sharp at the crown and softly out of focus at the ends ----------
defGen({
  id: 'glitterarc', name: 'Glitter Arc', icon: 'rings', desc: 'An arch of glittering metallic tiles that shimmer as light sweeps across them, sharp at the top and softly out of focus toward the ends, like a depth-of-field photo. The highlight follows the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#0b0b0c', '#3a2a12', '#9a7434', '#e8c47a', '#fff4d6'] },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.2, max: 1.2, step: 0.01, def: 0.62 },
    { k: 'thick', l: 'Band width', t: 'range', min: 0.05, max: 0.6, step: 0.01, def: 0.17 },
    { k: 'y', l: 'Height', t: 'range', min: -1, max: 0.5, step: 0.01, def: -0.62 },
    { k: 'rings', l: 'Rows', t: 'range', min: 2, max: 24, step: 1, def: 11 },
    { k: 'tiles', l: 'Tiles per row', t: 'range', min: 20, max: 320, step: 1, def: 160 },
    { k: 'focus', l: 'Depth of field', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7, tip: 'How much the arch blurs away from the sharp crown.' },
    { k: 'shimmer', l: 'Shimmer', t: 'range', min: 0, max: 1.5, step: 0.01, def: 1 },
    { k: 'speed', l: 'Light sweep', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'follow', l: 'Cursor light', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'bg', l: 'Background', t: 'color', def: '#0b0b0c' },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [smoothIX('ga-x', IX.mouseX * p.follow * IX.hover, 3), smoothIX('ga-h', IX.hover * p.follow, 3)] : [0, 0] }; },
  frag: frag(GEN_CENTER + GLSL_LIGHT + `
uniform float u_radius,u_thick,u_y,u_rings,u_tiles,u_focus,u_shimmer,u_speed; uniform vec3 u_bg; uniform vec2 uM;
void main(){
  vec2 p = P();
  vec2 c = vec2(0., u_y * 0.5);
  vec2 d = p - c; float r = length(d), a = atan(d.x, d.y);              // a = 0 at the crown
  float band = (r - u_radius) / u_thick + 0.5;                           // 0..1 across the band
  // depth of field: sharp at the crown, softer toward the ends; softness widens every edge (circle of confusion)
  float coc = u_focus * smoothstep(0.15, 1.3, abs(a));
  float soft = 0.015 + coc * 0.6;
  float inBand = smoothstep(-soft, soft, band) * smoothstep(1. + soft, 1. - soft, band) * smoothstep(1.75, 1.35, abs(a));
  vec3 col = u_bg;
  if (inBand > 0.001) {
    float row = band * u_rings, ri = floor(row), rf = fract(row);
    float ang = (a / 3.14159 + 1.) * 0.5 * u_tiles + hash12(vec2(ri, 3.)) * 7.;
    float ti = floor(ang), tf = fract(ang);
    float h = hash12(vec2(ti, ri + uSeed)), h2 = hash12(vec2(ri, ti + 9.));
    // each tile is a small rounded rectangle; out-of-focus tiles melt into soft blobs
    vec2 q = vec2(tf - 0.5, rf - 0.5);
    float tile = 1. - smoothstep(0.4 - soft * 3., 0.4 + soft * 3., max(abs(q.x) * 1.0, abs(q.y) * 1.2));
    // light: a highlight sweeps along the arch (and toward the cursor); each tile catches it at its own angle
    float sweep = mix(sin(uPhase * TAU * u_speed) * 1.1, uM.x * 1.4, clamp(uM.y, 0., 1.));
    float facet = 0.5 + 0.5 * sin(h * 40. + uPhase * TAU * (1. + floor(h2 * 3.)));
    float glint = pow(facet, 6.) * u_shimmer;
    float lightA = exp(-pow((a - sweep) * 1.4, 2.));
    float v = (0.18 + 0.55 * h2 + glint * 0.9) * (0.45 + 0.75 * lightA) * mix(1., 0.55, coc);
    vec3 metal = palRamp(clamp(v, 0., 1.)) + palRamp(1.) * pow(glint * lightA, 2.) * 0.8;
    col = mix(u_bg, metal * mix(1., 0.75, coc), inBand * mix(tile, 0.5, coc));
  }
  col += palRamp(0.6) * glowPt(p, c + vec2(0., u_radius), vec2(0.6, 1.8), 0.012, 0.2) * 0.25;
  col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.;
  outColor = vec4(col, 1.);
}`),
});

// ---------- Text Scramble: a headline that decodes letter by letter out of random glyphs, holds, and scrambles away ----------
const SCRAMBLE_SETS = { symbols: '!<>-_\\/[]{}—=+*^?#%&@$', binary: '01', letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', katakana: 'アイウエオカキクケコサシスセソタチツテトナニヌネノ' };
defGen({
  id: 'scramble', name: 'Text Scramble', icon: 'type', desc: 'A headline that decodes letter by letter out of flickering random characters, holds, then scrambles away, on a seamless loop. The classic tech-site intro.',
  params: [
    { k: 'text', l: 'Text', t: 'text', def: 'DECODING THE SIGNAL', multiline: true },
    { k: 'font', l: 'Font', t: 'select', def: 'JetBrains Mono', opts: FONT_OPTS, font: true },
    { k: 'weight', l: 'Weight', t: 'select', def: '600', opts: [['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']] },
    { k: 'size', l: 'Size', t: 'range', min: 0.03, max: 0.5, step: 0.005, def: 0.1 },
    { k: 'chars', l: 'Scramble with', t: 'select', def: 'symbols', opts: [['symbols', 'Symbols'], ['letters', 'Letters'], ['binary', 'Binary'], ['katakana', 'Kana']] },
    { k: 'hold', l: 'Hold', t: 'range', min: 0.1, max: 0.8, step: 0.01, def: 0.45, tip: 'How much of the loop the finished text stays readable.' },
    { k: 'speed', l: 'Loops', t: 'range', min: 1, max: 4, step: 1, def: 1, unit: '×' },
    { k: 'fg', l: 'Text', t: 'color', def: '#e9fbf6' },
    { k: 'accent', l: 'Scrambling', t: 'color', def: '#3dffc2' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05080a' },
  ],
  run(ctx, p) {
    const { w, h } = ctx; Fonts.ensure(p.font);
    const set = SCRAMBLE_SETS[p.chars] || SCRAMBLE_SETS.symbols;
    const ph = (ctx.phase * p.speed) % 1, inT = (1 - p.hold) * 0.6, outT = (1 - p.hold) * 0.4;
    // 0..1: how far the decode has progressed (in, hold, then a quick scramble back out)
    const prog = ph < inT ? ph / inT : ph < inT + p.hold ? 1 : 1 - (ph - inT - p.hold) / outT;
    const tick = Math.floor(ctx.time * 18);
    const key = ['scr', Fonts.epoch, p.text, p.font, p.weight, p.size, p.chars, p.fg, p.accent, p.bg, w, h, tick, Math.round(prog * 400)].join('|');
    const tex = ctx.E.canvasTexture(key, w, h, (c) => {
      c.fillStyle = p.bg; c.fillRect(0, 0, w, h);
      const lines = String(p.text || '').split('\n'), fs = Math.max(6, p.size * Math.min(w, h) * 1.4);
      c.font = `${p.weight} ${fs}px "${p.font}", ui-monospace, monospace`; c.textBaseline = 'middle';
      const total = lines.reduce((n, l) => n + l.length, 0) || 1; let idx = 0;
      lines.forEach((ln, li) => {
        const widths = [...ln].map((ch) => c.measureText(ch).width), lw = widths.reduce((a, b) => a + b, 0);
        let x = (w - lw) / 2; const y = h / 2 + (li - (lines.length - 1) / 2) * fs * 1.15;
        [...ln].forEach((ch, i) => {
          const at = (idx + 0.5) / total, done = prog * 1.25 - 0.25 > at, near = prog * 1.25 > at;   // a decoding wave runs left to right
          let g = ch, col = p.fg;
          if (ch !== ' ' && !done) { const r = Math.abs(Math.sin((idx + 1) * 12.9898 + tick * 78.233) * 43758.5453) % 1; g = near ? set[Math.floor(r * set.length)] : ''; col = p.accent; }
          if (g) { c.fillStyle = col; c.fillText(g, x + (widths[i] - c.measureText(g).width) / 2, y); }
          x += widths[i]; idx++;
        });
      });
    });
    return ctx.pass('gen:text', FRAG_TEXT, { uText: tex, uOff: [0, 0], uTile: 0, uBgc: hex01(p.bg) }, null);
  },
});

// ---------- Reveal: the picture builds up out of a pattern (dither, pixels, noise, lines, dots); drive it with scroll ----------
defEffect({
  id: 'reveal', name: 'Reveal', cat: 'Display', icon: 'eye', first: true,
  desc: 'The picture builds up out of a pattern: dithered dots, big pixels sharpening, noise, sliding lines or growing circles. Set Amount to react to scroll (∿ → React to scroll) and it reveals as visitors scroll down your page.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 1, step: 0.001, def: 0.55, tip: '0 hides the picture, 1 shows it fully.' },
    { k: 'pattern', l: 'Pattern', t: 'select', def: 'dither', opts: [['dither', 'Dither'], ['pixels', 'Pixels'], ['noise', 'Noise'], ['lines', 'Lines'], ['dots', 'Dots']] },
    { k: 'cell', l: 'Cell size', t: 'range', min: 2, max: 60, step: 1, def: 8, unit: 'px' },
    { k: 'soft', l: 'Softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15 },
    { k: 'angle', l: 'Direction', t: 'range', min: -180, max: 180, step: 1, def: 90, unit: '°', tip: 'Which way the reveal sweeps.' },
    { k: 'sweep', l: 'Sweep', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: '0 reveals everywhere at once; 1 sweeps across the frame.' },
    { k: 'bg', l: 'Hidden color', t: 'color', def: '#05070b' },
  ],
  uniforms(p) { return { u_pat: ({ dither: 0, pixels: 1, noise: 2, lines: 3, dots: 4 })[p.pattern] ?? 0 }; },
  frag: frag(`
uniform float u_amount,u_cell,u_soft,u_angle,u_sweep; uniform vec3 u_bg; uniform int u_pat;
float bayer8(vec2 c){ vec2 a = mod(c, 8.); float v = 0.; float s = 1.; for (int i = 0; i < 3; i++) { vec2 b = floor(mod(a / s, 2.)); v += (2. * b.x + 3. * b.y - 4. * b.x * b.y) * pow(4., 2. - float(i)); s *= 2.; } return (v + 0.5) / 64.; }
void main(){
  vec2 p = pxTop(), cs = vec2(S(u_cell));
  float a = radians(u_angle); vec2 d = vec2(cos(a), sin(a));
  vec2 q = vUv - 0.5; q.y = -q.y;
  float pos = clamp(dot(q, d) * 0.9 + 0.5, 0., 1.);                       // where this pixel sits along the sweep
  float local = clamp((u_amount * (1. + u_sweep) - pos * u_sweep), 0., 1.);  // per-pixel progress
  vec3 src = texture(uSrc, vUv).rgb, col = src;
  float w = 0.02 + u_soft * 0.3, m = 0.;
  if (u_pat == 1) {                                                          // pixels: big blocks that sharpen as they appear
    float bs = mix(S(u_cell) * 8., 1., local * local);
    vec2 bc = (floor(p / bs) + 0.5) * bs;
    col = srcTop(bc).rgb; m = smoothstep(0., 0.2 + w, local);
  } else if (u_pat == 2) {
    float n = fbm(vec3(p / cs * 0.25, 1.), 4, 2., 0.5) * 0.5 + 0.5;
    m = smoothstep(n - w, n + w, local * (1. + w * 2.) - w);
  } else if (u_pat == 3) {
    float l = fract(dot(p, vec2(-d.y, d.x)) / (cs.x * 2.));
    m = smoothstep(l - w, l + w, local * (1. + 2. * w) - w);
  } else if (u_pat == 4) {
    vec2 f = fract(p / cs) - 0.5; float r = length(f) * 1.42;
    m = 1. - smoothstep(local * 1.05 - w * 0.5, local * 1.05 + w * 0.5, r);
  } else {
    float th = bayer8(floor(p / cs * 2.));
    m = smoothstep(th - w, th + w, local);
  }
  outColor = vec4(mix(u_bg, col, m), 1.);
}`),
});

// ---------- Tilt Card: the picture as a card that tilts toward the cursor in 3D, with a sweeping glare and soft shadow ----------
defEffect({
  id: 'tiltcard', name: 'Tilt Card', cat: 'Interactive', icon: 'square', first: true,
  desc: 'Turns the picture into a card that tilts toward the cursor in real 3D, with a glare that sweeps across its surface and a soft shadow underneath. Sways gently on its own when nobody is pointing at it.',
  params: [
    { k: 'tilt', l: 'Tilt', t: 'range', min: 0, max: 40, step: 0.5, def: 16, unit: '°' },
    { k: 'size', l: 'Card size', t: 'range', min: 0.3, max: 1, step: 0.01, def: 0.78 },
    { k: 'radius', l: 'Corner radius', t: 'range', min: 0, max: 0.2, step: 0.001, def: 0.035 },
    { k: 'glare', l: 'Glare', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.7 },
    { k: 'shadow', l: 'Shadow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'sway', l: 'Idle sway', ...SPIN, min: 0, def: 1, tip: 'A gentle motion when the cursor is away. Integers loop perfectly.' },
    { k: 'bg', l: 'Background', t: 'color', def: '#0b0d10' },
  ],
  animated: (p) => p.sway !== 0,
  uniforms(p, ctx) {
    const live = ctx.ns === 'main', hv = live ? smoothIX('tc-h', IX.hover, 4) : 0;
    return { uM: [live ? smoothIX('tc-x', IX.mouseX, 7) : 0, live ? smoothIX('tc-y', IX.mouseY, 7) : 0, hv] };
  },
  frag: frag(GLSL_LIGHT + `
uniform float u_tilt,u_size,u_radius,u_glare,u_shadow,u_sway; uniform vec3 u_bg; uniform vec3 uM;
float sdR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  float asp = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(asp, 1.);
  float t = uPhase * TAU * u_sway, T = radians(u_tilt);
  vec2 rot = mix(vec2(sin(t) * 0.35, cos(t) * 0.45), vec2(-uM.y, uM.x), clamp(uM.z, 0., 1.)) * T;   // (around x, around y)
  float cx = cos(rot.x), sx = sin(rot.x), cy = cos(rot.y), sy = sin(rot.y);
  mat3 R = mat3(cy, 0., -sy, 0., 1., 0., sy, 0., cy) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  vec3 n = R * vec3(0., 0., 1.), C = vec3(0., 0., 2.6), dir = vec3(p, -2.6);
  float tt = -dot(n, C) / dot(n, dir);
  vec3 X = C + dir * tt, q = transpose(R) * X;                            // the hit point in the card's own plane
  vec2 half_ = vec2(asp, 1.) * u_size * 0.5;
  float sd = sdR(q.xy, half_, u_radius);
  // soft shadow on the "floor" below, shifted opposite to the tilt
  vec2 so = vec2(-rot.y, rot.x) * 0.12 + vec2(0., -0.035);
  float sh = exp(-max(sdR(p - so, half_ * 0.98, u_radius), 0.) * 18.) * u_shadow * 0.75;
  vec3 col = u_bg * (1. - sh);
  if (sd < 0.02) {
    vec2 uv = q.xy / (half_ * 2.) + 0.5; uv.y = uv.y;
    vec3 c = texture(uSrc, clamp(uv, 0., 1.)).rgb;
    float lit = 0.9 + 0.25 * dot(n, normalize(vec3(-0.3, 0.5, 0.8)));
    // glare: a soft band that sweeps across as the card turns, plus a hot spot
    float band = dot(q.xy / half_, normalize(vec2(1., -1.))) * 0.5 - (rot.y - rot.x) / max(T, 1e-3) * 0.6;
    float g = exp(-band * band * 5.) * 0.35 + exp(-length(q.xy / half_ - vec2(rot.y, -rot.x) / max(T, 1e-3) * 0.8) * 2.2) * 0.25;
    c = c * lit + vec3(1.) * g * u_glare;
    col = mix(col, c, aaFill(sd));
    col += vec3(1.) * exp(-abs(sd) / 0.002) * 0.08 * aaFill(sd - 0.004);    // a faint lit edge
  }
  outColor = vec4(col, 1.);
}`),
});
CURSOR_FX.add('tiltcard');

// ---------- Focus Blur: depth of field for any picture; a sharp area (or band) with everything else softly out of focus ----------
const FRAG_FOCUS = frag(`
uniform sampler2D uB1, uB2; uniform float u_cx,u_cy,u_radius,u_falloff,u_angle; uniform int u_mode; uniform vec3 uM;
void main(){
  float asp = uRes.x / uRes.y;
  vec2 c = mix(vec2(u_cx, 1. - u_cy), vec2(uM.x, 1. - uM.y), clamp(uM.z, 0., 1.));
  vec2 d = (vUv - c) * vec2(asp, 1.);
  float dist = u_mode == 1 ? abs(dot(d, vec2(-sin(radians(u_angle)), cos(radians(u_angle))))) : length(d);
  float coc = smoothstep(u_radius, u_radius + 0.05 + u_falloff, dist);     // 0 in focus, 1 fully blurred
  vec3 a = texture(uSrc, vUv).rgb, b1 = texture(uB1, vUv).rgb, b2 = texture(uB2, vUv).rgb;
  vec3 col = coc < 0.5 ? mix(a, b1, coc * 2.) : mix(b1, b2, coc * 2. - 1.);
  outColor = vec4(col, 1.);
}`);
defEffect({
  id: 'focusblur', name: 'Focus Blur', cat: 'Stylize', icon: 'focus', first: true,
  desc: 'Depth of field for any picture: a sharp area or band, with everything else melting smoothly out of focus. The focus can follow the cursor.',
  cursor: (p) => !!p.follow,
  params: [
    { k: 'mode', l: 'Focus', t: 'seg', def: 'spot', opts: [['spot', 'Spot'], ['band', 'Band']] },
    { k: 'amount', l: 'Blur', t: 'range', min: 0, max: 60, step: 0.5, def: 24, unit: 'px' },
    { k: 'radius', l: 'Sharp area', t: 'range', min: 0, max: 0.8, step: 0.01, def: 0.18 },
    { k: 'falloff', l: 'Falloff', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 },
    { k: 'angle', l: 'Band angle', t: 'range', min: -90, max: 90, step: 1, def: 0, unit: '°', show: (p) => p.mode === 'band' },
    { k: 'follow', l: 'Follow cursor', t: 'bool', def: false },
  ],
  uniforms(p, ctx) {
    const live = ctx.ns === 'main' && p.follow;
    return { u_mode: p.mode === 'band' ? 1 : 0, uM: live ? [smoothIX('fb-x', (IX.mouseX + 1) / 2, 5), smoothIX('fb-y', (IX.mouseY + 1) / 2, 5), smoothIX('fb-h', IX.hover, 4)] : [0, 0, 0] };
  },
  run(ctx, p, input) {
    if (p.amount < 0.5) return ctx.copy(input);
    const b1 = ctx.blur(input, p.amount * 0.4 * ctx.scale), b2 = ctx.blur(input, p.amount * ctx.scale);
    const out = ctx.pass('fx:focus', FRAG_FOCUS, { ...paramUniforms(EFFECTS.focusblur, p), ...EFFECTS.focusblur.uniforms(p, ctx), uB1: b1, uB2: b2 }, input);
    ctx.release(b1); ctx.release(b2);
    return out;
  },
});
CURSOR_FX.add('focusblur');
