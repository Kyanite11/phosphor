// ============================================================
// Dither family
// ============================================================

const PALETTE_DEF = (def) => ({ k: 'pal', l: 'Palette', t: 'palette', def });
const SORTED = (p) => (p.sort === false ? p.pal : sortByLuma(p.pal));

// Cell down/up sampling shared by CPU effects ------------------------
const FRAG_DOWNCELL = frag(`
uniform vec2 uBig; uniform float uCell;
void main(){
  vec2 q=floor(vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y));
  vec4 acc=vec4(0.); float n=0.;
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){
    vec2 s=(q+(vec2(x,y)+0.5)/4.)*uCell; if(s.x>=uBig.x||s.y>=uBig.y) continue;
    acc+=texture(uSrc, vec2(s.x/uBig.x, 1.-s.y/uBig.y)); n++; }
  outColor=acc/max(n,1.);
}`);
const FRAG_UPCELL = frag(`
uniform vec2 uSmall; uniform float uCell;
void main(){ vec2 c=floor(pxTop()/uCell)+0.5; outColor=texture(uSrc, vec2(c.x/uSmall.x, 1.-c.y/uSmall.y)); }`);

function cellDown(ctx, input, cell) {
  const tw = Math.ceil(ctx.w / cell), th = Math.ceil(ctx.h / cell);
  if (cell <= 1) return { t: input, tw: ctx.w, th: ctx.h, own: false };
  return { t: ctx.pass('__down', FRAG_DOWNCELL, { uBig: [ctx.w, ctx.h], uCell: cell }, input, { w: tw, h: th }), tw, th, own: true };
}
function cellUp(ctx, small, tw, th, cell) {
  if (cell <= 1 && tw === ctx.w) return small;
  const t = ctx.pass('__up', FRAG_UPCELL, { uSmall: [tw, th], uCell: cell }, small);
  ctx.release(small);
  return t;
}

// ---- Ordered dithering (GPU) ----
const MATRICES = [['bayer2', 'Bayer 2×2'], ['bayer4', 'Bayer 4×4'], ['bayer8', 'Bayer 8×8'], ['bayer16', 'Bayer 16×16'], ['blue', 'Blue noise'], ['ign', 'Interleaved gradient'], ['white', 'White noise'],
  ['cluster', 'Clustered dot'], ['lines', 'Lines'], ['diagonal', 'Diagonal'], ['cross', 'Crosses'], ['grid', 'Grid'], ['diamond', 'Diamonds'], ['scales', 'Scales'], ['hex', 'Hex dots'], ['checker', 'Checker'], ['spiral', 'Spiral']];
const isPatternMatrix = (m) => !/^(bayer|blue|ign|white)/.test(m);
const COLOR_MODES = [['ramp', 'Tonal ramp'], ['nearest', 'Nearest color'], ['knoll', 'Pattern match'], ['rgb', 'RGB levels']];

const GLSL_THRESHOLD = `
uniform int u_matrix; uniform float u_psize; uniform int u_animate;
float thresholdAt(vec2 cell){
  if(u_animate==1){ float f=floor(uPhase*60.); cell += floor(hash22(vec2(f,f*1.3))*64.); }
  ivec2 c=ivec2(mod(cell, 4096.));
  if(u_matrix==0) return bayer(c,1);
  if(u_matrix==1) return bayer(c,2);
  if(u_matrix==2) return bayer(c,3);
  if(u_matrix==3) return bayer(c,4);
  if(u_matrix==4) return blueN(mod(cell,64.));
  if(u_matrix==5) return ign(cell);
  if(u_matrix==6) return hash12(cell+uSeed*17.);
  float P=max(u_psize,2.);
  vec2 q=cell/P; vec2 f=fract(q)*2.-1.;
  if(u_matrix==7){ vec2 r=rot(0.7853981)*cell/(P*0.7071); vec2 g=fract(r)*2.-1.; return clamp(dot(g,g)*0.5,0.,1.); }
  if(u_matrix==8) return abs(f.y);
  if(u_matrix==9){ float d=fract((cell.x+cell.y)/P)*2.-1.; return abs(d); }
  if(u_matrix==10) return clamp(min(abs(f.x),abs(f.y))*1.6,0.,1.);
  if(u_matrix==11) return 1.-max(abs(f.x),abs(f.y));
  if(u_matrix==12) return (abs(f.x)+abs(f.y))*0.5;
  if(u_matrix==13){ vec2 g=fract(q*vec2(1.,1.))*vec2(1.,1.); g.x=fract(g.x+0.5*step(0.5,fract(floor(q.y)*0.5))); vec2 d=g-vec2(0.5,0.); return clamp(length(d)*1.3,0.,1.); }
  if(u_matrix==14){ vec2 r=vec2(1.,1.732); vec2 hh=r*0.5; vec2 a=mod(q,r)-hh, b=mod(q-hh,r)-hh; vec2 g=dot(a,a)<dot(b,b)?a:b; return clamp(dot(g,g)*2.,0.,1.); }
  if(u_matrix==15) return mod(floor(cell.x)+floor(cell.y),2.)*0.5+0.25;
  vec2 d=f; float a=atan(d.y,d.x)/TAU+0.5; return fract(a+length(d)*0.7);
}
vec4 cellSample(vec2 cell, float ps){
  vec2 c=(cell+0.5)*ps;
  if(ps<1.5) return srcTop(c);
  float o=ps*0.25;
  return (srcTop(c+vec2(-o,-o))+srcTop(c+vec2(o,-o))+srcTop(c+vec2(-o,o))+srcTop(c+vec2(o,o)))*0.25;
}`;

defEffect({
  id: 'ordered', name: 'Ordered Dither', cat: 'Dither', icon: 'dither', desc: 'Bayer, blue-noise and pattern threshold maps. Fast enough for live video.',
  params: [
    { k: 'matrix', l: 'Pattern', t: 'select', def: 'bayer4', opts: MATRICES },
    { k: 'psize', l: 'Pattern size', t: 'range', min: 2, max: 48, step: 1, def: 6, show: (p) => isPatternMatrix(p.matrix) },
    { k: 'pixel', l: 'Pixel size', t: 'range', min: 1, max: 32, step: 1, def: 2, unit: 'px' },
    { k: 'mode', l: 'Color', t: 'select', def: 'ramp', opts: COLOR_MODES },
    { k: 'levels', l: 'Levels', t: 'range', min: 2, max: 16, step: 1, def: 2, show: (p) => p.mode === 'rgb' },
    { k: 'spread', l: 'Dither amount', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'bias', l: 'Threshold', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    { k: 'animate', l: 'Animate noise', t: 'bool', def: false, tip: 'Shifts the threshold map every frame: film-like shimmer.' },
    { ...PALETTE_DEF(['#05070b', '#f0b03f']), show: (p) => p.mode !== 'rgb' },
    { k: 'sort', l: 'Sort by brightness', t: 'bool', def: true, show: (p) => p.mode === 'ramp' },
  ],
  uniforms: (p) => paletteUniforms(SORTED(p)),
  animated: (p) => p.animate,
  frag: frag(GLSL_THRESHOLD + `
uniform int u_mode; uniform float u_pixel,u_levels,u_spread,u_bias;
void main(){
  float ps=S(u_pixel); vec2 cell=floor(pxTop()/ps);
  vec4 s=cellSample(cell,ps); vec3 c=s.rgb;
  float t=thresholdAt(cell);
  float th=(t-0.5)*u_spread;
  vec3 o;
  if(u_mode==0){ float n=float(uPalN-1); float v=luma(c)*n+0.5+th-u_bias*n; o=palAt(int(clamp(floor(v),0.,n))); }
  else if(u_mode==1){ vec3 a,b; float m; palNearest2(clamp(c-u_bias,0.,1.),a,b,m); o = (m > 0.5 - th*0.999) ? b : a; if(u_spread<=0.) o=a; }
  else if(u_mode==2){
    vec3 cand[8]; float lum[8]; vec3 e=vec3(0.); vec3 g=clamp(c-u_bias,0.,1.);
    for(int i=0;i<8;i++){ vec3 q=palAt(palNearest(clamp(g+e*0.85*u_spread,0.,1.))); cand[i]=q; lum[i]=luma(q); e+=g-q; }
    for(int i=0;i<8;i++) for(int j=0;j<7;j++){ if(lum[j]>lum[j+1]){ float tl=lum[j]; lum[j]=lum[j+1]; lum[j+1]=tl; vec3 tc=cand[j]; cand[j]=cand[j+1]; cand[j+1]=tc; } }
    int k=int(clamp(floor(t*8.),0.,7.)); o=cand[0]; for(int i=0;i<8;i++) if(i==k) o=cand[i];
  }
  else { float n=u_levels-1.; o=clamp(floor(c*n+0.5+th-u_bias*n)/n,0.,1.); }
  outColor=vec4(o, s.a);
}`),
});

// ---- Error diffusion (CPU) ----
const KERNELS = {
  'floyd-steinberg': { n: 'Floyd–Steinberg', d: 16, k: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]] },
  'false-fs': { n: 'False Floyd–Steinberg', d: 8, k: [[1, 0, 3], [0, 1, 3], [1, 1, 2]] },
  atkinson: { n: 'Atkinson', d: 8, k: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]] },
  jjn: { n: 'Jarvis–Judice–Ninke', d: 48, k: [[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]] },
  stucki: { n: 'Stucki', d: 42, k: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]] },
  burkes: { n: 'Burkes', d: 32, k: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2]] },
  sierra: { n: 'Sierra', d: 32, k: [[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]] },
  'sierra-2': { n: 'Two-row Sierra', d: 16, k: [[1, 0, 4], [2, 0, 3], [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1]] },
  'sierra-lite': { n: 'Sierra Lite', d: 4, k: [[1, 0, 2], [-1, 1, 1], [0, 1, 1]] },
  'stevenson-arce': { n: 'Stevenson–Arce', d: 200, k: [[2, 0, 32], [-3, 1, 12], [-1, 1, 26], [1, 1, 30], [3, 1, 16], [-2, 2, 12], [0, 2, 26], [2, 2, 12], [-3, 3, 5], [-1, 3, 12], [1, 3, 12], [3, 3, 5]] },
  fan: { n: 'Fan', d: 16, k: [[1, 0, 7], [-2, 1, 1], [-1, 1, 3], [0, 1, 5]] },
  'shiau-fan': { n: 'Shiau–Fan', d: 8, k: [[1, 0, 4], [-2, 1, 1], [-1, 1, 1], [0, 1, 2]] },
  'shiau-fan-2': { n: 'Shiau–Fan 2', d: 16, k: [[1, 0, 8], [-3, 1, 1], [-2, 1, 1], [-1, 1, 2], [0, 1, 4]] },
};

// nearest-palette LUT, 5 bits per channel, matched in OKLab
const _lutCache = new Map();
function paletteLUT(pal) {
  const key = pal.join(',');
  let lut = _lutCache.get(key);
  if (lut) return lut;
  const labs = pal.map((h) => rgbToOklab(...hexToRgb(h)));
  lut = new Uint8Array(32768);
  for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) {
    const L = rgbToOklab(r * 8.2258, g * 8.2258, b * 8.2258);
    let bi = 0, bd = 1e9;
    for (let i = 0; i < labs.length; i++) { const a = labs[i], d = (L[0] - a[0]) ** 2 + (L[1] - a[1]) ** 2 + (L[2] - a[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
    lut[(r << 10) | (g << 5) | b] = bi;
  }
  if (_lutCache.size > 16) _lutCache.clear();
  _lutCache.set(key, lut);
  return lut;
}

function errorDiffuse(src, w, h, o) {
  // Padded working buffer (3px each side, 3 rows below) so the inner loop needs no bounds checks.
  const K = KERNELS[o.kernel] || KERNELS['floyd-steinberg'];
  const P = 3, W2 = w + P * 2, H2 = h + P;
  const nt = K.k.length, offF = new Int32Array(nt), offR = new Int32Array(nt), wt = new Float32Array(nt);
  K.k.forEach(([dx, dy, v], t) => { offF[t] = dy * W2 + dx; offR[t] = dy * W2 - dx; wt[t] = (v / K.d) * o.strength; });
  const out = new Uint8ClampedArray(w * h * 4);
  const pal = o.pal.map(hexToRgb);
  const jitter = o.jitter || 0, rand = rng(o.seed || 1);
  const serp = !!o.serpentine;
  if (o.mode === 'ramp') {
    const buf = new Float32Array(W2 * H2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; buf[y * W2 + x + P] = (0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2]) / 255 - o.bias; }
    const N = pal.length - 1, pr = new Uint8Array(pal.length * 3);
    pal.forEach((c, i) => pr.set(c, i * 3));
    for (let y = 0; y < h; y++) {
      const rev = serp && (y & 1), off = rev ? offR : offF, row = y * W2 + P;
      for (let xi = 0; xi < w; xi++) {
        const x = rev ? w - 1 - xi : xi, bi = row + x, oi = (y * w + x) * 4;
        const v = jitter ? buf[bi] + (rand() - 0.5) * jitter : buf[bi];
        let k = Math.round(v * N); k = k < 0 ? 0 : k > N ? N : k;
        const err = v - k / N;
        out[oi] = pr[k * 3]; out[oi + 1] = pr[k * 3 + 1]; out[oi + 2] = pr[k * 3 + 2]; out[oi + 3] = src[oi + 3];
        for (let t = 0; t < nt; t++) buf[bi + off[t]] += err * wt[t];
      }
    }
    return out;
  }
  // color modes: vector error in sRGB or linear light
  const lin = !!o.linear;
  const toLin = new Float32Array(256); for (let i = 0; i < 256; i++) toLin[i] = lin ? s2l(i / 255) : i / 255;
  const buf = new Float32Array(W2 * H2 * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = (y * W2 + x + P) * 3; buf[j] = toLin[src[i]] - o.bias; buf[j + 1] = toLin[src[i + 1]] - o.bias; buf[j + 2] = toLin[src[i + 2]] - o.bias; }
  const lut = o.mode === 'nearest' ? paletteLUT(o.pal) : null;
  const palW = new Float32Array(pal.length * 3); pal.forEach((c, i) => { palW[i * 3] = toLin[c[0]]; palW[i * 3 + 1] = toLin[c[1]]; palW[i * 3 + 2] = toLin[c[2]]; });
  // fast linear→5-bit index for the LUT
  const enc = (v) => { v = v < 0 ? 0 : v > 1 ? 1 : v; return lin ? (l2s(v) * 31.999) | 0 : (v * 31.999) | 0; };
  const L = Math.max(1, o.levels - 1);
  for (let y = 0; y < h; y++) {
    const rev = serp && (y & 1), off = rev ? offR : offF, row = y * W2 + P;
    for (let xi = 0; xi < w; xi++) {
      const x = rev ? w - 1 - xi : xi, j = (row + x) * 3, oi = (y * w + x) * 4;
      const jt = jitter ? (rand() - 0.5) * jitter : 0;
      const r = buf[j] + jt, g = buf[j + 1] + jt, b = buf[j + 2] + jt;
      let qr, qg, qb;
      if (lut) {
        const k = lut[(enc(r) << 10) | (enc(g) << 5) | enc(b)];
        qr = palW[k * 3]; qg = palW[k * 3 + 1]; qb = palW[k * 3 + 2];
        const c = pal[k]; out[oi] = c[0]; out[oi + 1] = c[1]; out[oi + 2] = c[2];
      } else {
        qr = Math.round((r < 0 ? 0 : r > 1 ? 1 : r) * L) / L; qg = Math.round((g < 0 ? 0 : g > 1 ? 1 : g) * L) / L; qb = Math.round((b < 0 ? 0 : b > 1 ? 1 : b) * L) / L;
        out[oi] = (lin ? l2s(qr) : qr) * 255; out[oi + 1] = (lin ? l2s(qg) : qg) * 255; out[oi + 2] = (lin ? l2s(qb) : qb) * 255;
      }
      out[oi + 3] = src[oi + 3];
      const er = r - qr, eg = g - qg, eb = b - qb;
      for (let t = 0; t < nt; t++) { const q = j + off[t] * 3, ww = wt[t]; buf[q] += er * ww; buf[q + 1] += eg * ww; buf[q + 2] += eb * ww; }
    }
  }
  return out;
}

// Riemersma dithering along a Hilbert curve (ramp mode)
function hilbertOrder(w, h) {
  let n = 1; while (n < Math.max(w, h)) n <<= 1;
  const out = new Int32Array(w * h); let k = 0;
  for (let d = 0; d < n * n; d++) {
    let rx, ry, t = d, x = 0, y = 0;
    for (let s = 1; s < n; s <<= 1) {
      rx = 1 & (t >> 1); ry = 1 & (t ^ rx);
      if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const tmp = x; x = y; y = tmp; }
      x += s * rx; y += s * ry; t >>= 2;
    }
    if (x < w && y < h) out[k++] = y * w + x;
  }
  return out;
}
function riemersma(src, w, h, o) {
  const Q = 16, ratio = 1 / 16;
  const wts = Array.from({ length: Q }, (_, i) => Math.pow(ratio, i / (Q - 1)));
  const order = hilbertOrder(w, h), hist = new Float32Array(Q);
  const pal = o.pal.map(hexToRgb), N = pal.length - 1, out = new Uint8ClampedArray(w * h * 4);
  let head = 0;
  for (let k = 0; k < order.length; k++) {
    const i = order[k];
    // newest error weighs 1, oldest 1/16; the pushed error excludes the carried error (as in the original algorithm)
    let err = 0; for (let q = 0; q < Q; q++) err += hist[(head - 1 - q + Q * 2) % Q] * wts[q];
    const px = (0.2126 * src[i * 4] + 0.7152 * src[i * 4 + 1] + 0.0722 * src[i * 4 + 2]) / 255 - o.bias;
    const v = px + err * o.strength;
    const lvl = Math.max(0, Math.min(N, Math.round(v * N)));
    hist[head] = px - lvl / N; head = (head + 1) % Q;
    const c = pal[lvl]; out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = src[i * 4 + 3];
  }
  return out;
}

defEffect({
  id: 'diffusion', name: 'Error Diffusion', cat: 'Dither', icon: 'diffuse', desc: 'Floyd–Steinberg, Atkinson, Jarvis and 10 more classic kernels, plus Riemersma.',
  params: [
    { k: 'kernel', l: 'Algorithm', t: 'select', def: 'atkinson', opts: [...Object.entries(KERNELS).map(([k, v]) => [k, v.n]), ['riemersma', 'Riemersma (Hilbert)']] },
    { k: 'pixel', l: 'Pixel size', t: 'range', min: 1, max: 32, step: 1, def: 2, unit: 'px' },
    { k: 'mode', l: 'Color', t: 'select', def: 'ramp', opts: [['ramp', 'Tonal ramp'], ['nearest', 'Nearest color'], ['rgb', 'RGB levels']], show: (p) => p.kernel !== 'riemersma' },
    { k: 'levels', l: 'Levels', t: 'range', min: 2, max: 16, step: 1, def: 2, show: (p) => p.mode === 'rgb' },
    { k: 'strength', l: 'Diffusion', t: 'range', min: 0, max: 1.5, step: 0.01, def: 1 },
    { k: 'bias', l: 'Threshold', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    { k: 'jitter', l: 'Noise', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0, tip: 'Random threshold jitter. Breaks up worm artifacts.' },
    { k: 'serpentine', l: 'Serpentine scan', t: 'bool', def: true },
    { k: 'linear', l: 'Linear light', t: 'bool', def: false, show: (p) => p.mode !== 'ramp', tip: 'Diffuse error in linear light for physically accurate brightness.' },
    { ...PALETTE_DEF(['#05070b', '#f0b03f']), show: (p) => p.mode !== 'rgb' || p.kernel === 'riemersma' },
    { k: 'sort', l: 'Sort by brightness', t: 'bool', def: true, show: (p) => p.mode === 'ramp' || p.kernel === 'riemersma' },
  ],
  cpu: true,
  run(ctx, p, input) {
    const cell = Math.max(1, Math.round(p.pixel * ctx.scale));
    const d = cellDown(ctx, input, cell);
    const { data } = ctx.readTop(d.t);
    if (d.own) ctx.release(d.t);
    const pal = (p.mode === 'ramp' || p.kernel === 'riemersma') ? SORTED(p) : p.pal;
    const opts = { kernel: p.kernel, mode: p.kernel === 'riemersma' ? 'ramp' : p.mode, levels: p.levels, strength: p.strength, bias: p.bias, jitter: p.jitter, serpentine: p.serpentine, linear: p.linear, pal, seed: (ctx.layer?.seed || 1) + Math.floor(ctx.phase * 1000) * (p.jitter ? 1 : 0) };
    const out = p.kernel === 'riemersma' ? riemersma(data, d.tw, d.th, opts) : errorDiffuse(data, d.tw, d.th, opts);
    return cellUp(ctx, ctx.uploadTop(out, d.tw, d.th, 'nearest'), d.tw, d.th, cell);
  },
});

defEffect({
  id: 'threshold', name: 'Threshold', cat: 'Dither', icon: 'contrast', desc: 'Hard or soft cut into two or more tones.',
  params: [
    { k: 'level', l: 'Threshold', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 },
    { k: 'bands', l: 'Bands', t: 'range', min: 2, max: 8, step: 1, def: 2 },
    { k: 'soft', l: 'Softness', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0 },
    { k: 'noise', l: 'Grit', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0 },
    PALETTE_DEF(['#000000', '#ffffff']),
  ],
  uniforms: (p) => paletteUniforms(sortByLuma(p.pal)),
  frag: frag(`
uniform float u_level,u_bands,u_soft,u_noise;
void main(){
  vec4 s=texture(uSrc,vUv); float l=luma(s.rgb) + (hash12(gl_FragCoord.xy+uSeed+floor(uPhase*60.))-0.5)*u_noise;
  float x = l + (0.5-u_level);
  float n = u_bands-1.;
  float v = x*n; float f=fract(v); float i=floor(v);
  float t = u_soft>0. ? i + smoothstep(0.5-u_soft, 0.5+u_soft, f) : floor(v+0.5);
  t = clamp(t/n, 0., 1.);
  float k = t*float(uPalN-1);
  outColor=vec4(mix(palAt(int(floor(k))), palAt(int(ceil(k))), fract(k)), s.a);
}`),
});

defEffect({
  id: 'posterize', name: 'Posterize', cat: 'Color', icon: 'layers', desc: 'Reduce each channel to a few levels, with optional ordered dithering.',
  params: [
    { k: 'levels', l: 'Levels', t: 'range', min: 2, max: 32, step: 1, def: 5 },
    { k: 'dither', l: 'Dither', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'space', l: 'Space', t: 'seg', def: 'rgb', opts: [['rgb', 'RGB'], ['luma', 'Luma'], ['hsv', 'HSV']] },
  ],
  frag: frag(`
uniform float u_levels,u_dither; uniform int u_space;
void main(){
  vec4 s=texture(uSrc,vUv); float n=u_levels-1.; float t=(bayer(ivec2(gl_FragCoord.xy),3)-0.5)*u_dither;
  vec3 c=s.rgb;
  if(u_space==0) c=floor(c*n+0.5+t)/n;
  else if(u_space==1){ float l=luma(c); float q=floor(l*n+0.5+t)/n; c=c*(q/max(l,1e-3)); }
  else { vec3 h=rgb2hsv(c); h.z=floor(h.z*n+0.5+t)/n; h.y=floor(h.y*n+0.5+t)/n; c=hsv2rgb(h); }
  outColor=vec4(clamp(c,0.,1.),s.a);
}`),
});
