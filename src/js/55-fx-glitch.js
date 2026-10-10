// ============================================================
// Glitch family
// ============================================================

// ---- Pixel sort (CPU) ----
// Pixel sort, tuned for live use: each line is gathered into contiguous buffers (columns too), pixels move as
// whole 32-bit words, and spans are ordered by (12-bit key, position) exactly like before, just much faster.
function pixelSort(src, w, h, o) {
  const N = w * h, out = new Uint8ClampedArray(N * 4);
  const s32 = src.byteOffset % 4 === 0 ? new Uint32Array(src.buffer, src.byteOffset, N) : new Uint32Array(Uint8Array.from(src).buffer);
  const o32 = new Uint32Array(out.buffer);
  const vertical = o.dir === 'down' || o.dir === 'up';
  const reverse = (o.dir === 'left' || o.dir === 'up') !== !!o.reverse;
  const key = new Uint16Array(N);
  for (let i = 0, j = 0; i < N; i++, j += 4) {
    const r = src[j], g = src[j + 1], b = src[j + 2];
    let k;
    if (o.key === 'hue') k = rgbToHsv(r, g, b)[0] / 360;
    else if (o.key === 'saturation') k = rgbToHsv(r, g, b)[1];
    else if (o.key === 'red') k = r / 255; else if (o.key === 'blue') k = b / 255;
    else k = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    key[i] = Math.round(k * 4095);
  }
  const lo = Math.round(o.lo * 4095), hi = Math.round(o.hi * 4095), all = o.mode === 'all';
  const rand = rng(o.seed || 1);
  const lines = vertical ? w : h, len = vertical ? h : w, step = vertical ? w : 1, lstep = vertical ? 1 : w;
  const lk = new Uint16Array(len), lp = new Uint32Array(len), tmp = new Uint32Array(len), run = new Uint32Array(len);
  const inRange = (k) => all || (k >= lo && k <= hi);
  for (let line = 0; line < lines; line++) {
    const base = line * lstep;
    for (let t = 0, i = base; t < len; t++, i += step) { lk[t] = key[i]; lp[t] = s32[i]; }
    let t = 0;
    while (t < len) {
      while (t < len && !inRange(lk[t])) t++;
      const start = t;
      const maxL = Math.max(2, Math.round(o.maxlen * (1 - rand() * o.random)));
      while (t < len && t - start < maxL && inRange(lk[t])) t++;
      const n = t - start;
      if (n > 1) {
        // sort (key << 20 | offset): ascending key, ties keep their original order
        for (let j = 0; j < n; j++) run[j] = ((lk[start + j] << 20) | j) >>> 0;
        const sub = run.subarray(0, n); sub.sort();
        for (let j = 0; j < n; j++) tmp[j] = lp[start + j];
        for (let j = 0; j < n; j++) lp[start + j] = tmp[sub[reverse ? n - 1 - j : j] & 0xfffff];
      }
      if (n === 0) t++;
    }
    for (let t2 = 0, i = base; t2 < len; t2++, i += step) o32[i] = lp[t2];
  }
  return out;
}

defEffect({
  id: 'pixelsort', name: 'Pixel Sort', cat: 'Glitch', icon: 'sort', desc: 'Re-orders runs of pixels by brightness or hue, so the image melts into streaks. The classic glitch-art drip.',
  params: [
    { k: 'dir', l: 'Direction', t: 'seg', def: 'down', opts: [['down', '↓'], ['up', '↑'], ['right', '→'], ['left', '←']] },
    { k: 'key', l: 'Sort by', t: 'select', def: 'brightness', opts: ['brightness', 'hue', 'saturation', 'red', 'blue'] },
    { k: 'mode', l: 'Spans', t: 'seg', def: 'threshold', opts: [['threshold', 'Threshold'], ['all', 'Everything']] },
    { k: 'lo', l: 'Lower bound', t: 'range', min: 0, max: 1, step: 0.005, def: 0.25, show: (p) => p.mode === 'threshold' },
    { k: 'hi', l: 'Upper bound', t: 'range', min: 0, max: 1, step: 0.005, def: 0.9, show: (p) => p.mode === 'threshold' },
    { k: 'maxlen', l: 'Max streak', t: 'range', min: 4, max: 2000, step: 1, def: 400, unit: 'px' },
    { k: 'random', l: 'Randomness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'reverse', l: 'Reverse order', t: 'bool', def: false },
    { k: 'pixel', l: 'Resolution', t: 'range', min: 1, max: 8, step: 1, def: 1, unit: '÷', tip: 'Sort at lower resolution for chunky streaks and speed.' },
  ],
  cpu: true,
  run(ctx, p, input) {
    const cell = Math.max(1, Math.round(p.pixel * Math.max(ctx.scale, 0.25)));
    const d = cellDown(ctx, input, cell);
    const { data } = ctx.readTop(d.t);
    if (d.own) ctx.release(d.t);
    const out = pixelSort(data, d.tw, d.th, { ...p, maxlen: (p.maxlen * ctx.scale) / cell, seed: ctx.layer?.seed || 1 });
    return cellUp(ctx, ctx.uploadTop(out, d.tw, d.th, 'nearest'), d.tw, d.th, cell);
  },
});

defEffect({
  id: 'rgbsplit', name: 'RGB Split', cat: 'Glitch', icon: 'rgb', desc: 'Chromatic aberration: linear, radial lens or wobbling.',
  params: [
    { k: 'mode', l: 'Mode', t: 'seg', def: 'radial', opts: [['linear', 'Linear'], ['radial', 'Lens'], ['wobble', 'Wobble']] },
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 60, step: 0.1, def: 6, unit: 'px' },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 360, step: 1, def: 0, unit: '°', show: (p) => p.mode !== 'radial' },
    { k: 'samples', l: 'Spectral smear', t: 'range', min: 1, max: 12, step: 1, def: 1 },
    { k: 'speed', l: 'Wobble speed', ...SPIN, def: 2, show: (p) => p.mode === 'wobble' },
  ],
  animated: (p) => p.mode === 'wobble',
  frag: frag(`uniform int u_mode; uniform float u_amount,u_angle,u_samples,u_speed;
void main(){ vec2 uv=vUv; vec2 d;
  if(u_mode==1) d=(uv-0.5)*2.*u_amount*uScale/uRes;
  else { float a=radians(u_angle); if(u_mode==2) a+=sin(uPhase*TAU*u_speed)*1.3; float m=u_amount*uScale*(u_mode==2?(0.6+0.4*sin(uPhase*TAU*u_speed*2.+1.)):1.); d=vec2(cos(a),sin(a))*m/uRes; }
  vec3 acc=vec3(0); vec3 ws=vec3(0); float N=u_samples;
  for(float i=0.;i<12.;i++){ if(i>=N) break; float t=N<=1.?1.:i/(N-1.); vec3 w=N<=1.?vec3(1):vec3(1.-t, 1.-abs(t-0.5)*2., t);
    acc.r+=texture(uSrc,uv+d*t).r*w.r; acc.g+=texture(uSrc,uv).g*w.g; acc.b+=texture(uSrc,uv-d*t).b*w.b; ws+=w; }
  if(N<=1.) acc=vec3(texture(uSrc,uv+d).r, texture(uSrc,uv).g, texture(uSrc,uv-d).b); else acc/=max(ws,vec3(1e-3));
  outColor=vec4(acc, texture(uSrc,uv).a); }`),
});

defEffect({
  id: 'glitch', name: 'Glitch', cat: 'Glitch', icon: 'glitch', desc: 'Slice displacement, block corruption and color bursts.',
  params: [
    { k: 'amount', l: 'Intensity', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'slices', l: 'Slices', t: 'range', min: 2, max: 120, step: 1, def: 28 },
    { k: 'shift', l: 'Max shift', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.12 },
    { k: 'blocks', l: 'Block noise', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'split', l: 'Channel split', t: 'range', min: 0, max: 40, step: 0.5, def: 8, unit: 'px' },
    { k: 'rate', l: 'Changes per loop', t: 'range', min: 1, max: 60, step: 1, def: 12 },
    { k: 'tint', l: 'Burst color', t: 'color', def: '#ff2a6d' },
  ],
  animated: () => true,
  frag: frag(`uniform float u_amount,u_slices,u_shift,u_blocks,u_split,u_rate; uniform vec3 u_tint;
void main(){ vec2 uv=vUv; float f=floor(uPhase*u_rate)+uSeed;
  float on=step(1.-u_amount*0.9, hash12(vec2(f,1.7)));
  float row=floor(uv.y*u_slices*(0.5+hash12(vec2(f,3.3))));
  float h=hash12(vec2(row,f));
  float s=(h-0.5)*2.*u_shift*step(1.-u_amount, hash12(vec2(row*1.3,f+0.7)))*(0.3+on);
  uv.x+=s;
  vec2 b=floor(vUv*vec2(16.,9.)*(1.+floor(hash12(vec2(f,9.))*4.)));
  float bn=step(1.-u_blocks*u_amount*0.6, hash12(b+f));
  if(bn>0.5) uv=fract(uv+hash22(b+f)*0.2-0.1);
  float sp=u_split*uScale/uRes.x*(0.4+on);
  vec3 c=vec3(texture(uSrc,uv+vec2(sp,0)).r, texture(uSrc,uv).g, texture(uSrc,uv-vec2(sp,0)).b);
  if(bn>0.5 && hash12(b*2.+f)>0.6) c=mix(c, u_tint*(0.4+luma(c)), 0.7);
  if(bn>0.5 && hash12(b*3.+f)>0.8) c=1.-c;
  outColor=vec4(c,1.); }`),
});

defEffect({
  id: 'vhs', name: 'VHS', cat: 'Glitch', icon: 'tape', desc: 'Tape tracking, chroma bleed, head-switch noise and dropouts.',
  params: [
    { k: 'tracking', l: 'Tracking error', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'bleed', l: 'Chroma bleed', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'jitter', l: 'Line jitter', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'noise', l: 'Noise', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'scan', l: 'Scanlines', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'fade', l: 'Tape fade', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'head', l: 'Head-switch', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
  ],
  animated: () => true,
  frag: frag(`uniform float u_tracking,u_bleed,u_jitter,u_noise,u_scan,u_fade,u_head;
vec3 yiq(vec3 c){ return mat3(0.299,0.596,0.211, 0.587,-0.274,-0.523, 0.114,-0.322,0.312)*c; }
vec3 rgbq(vec3 c){ return mat3(1.,1.,1., 0.956,-0.272,-1.106, 0.621,-0.647,1.703)*c; }
void main(){ vec2 uv=vUv; float t=uPhase; float y=1.-uv.y;
  float fr=floor(uPhase*60.);
  float band=fract(t*2.)*1.3-0.15; float bd=smoothstep(0.12,0.,abs(y-band));
  uv.x += bd*u_tracking*0.05*(hash12(vec2(floor(y*240.),fr))-0.5)*4.;
  uv.x += (hash12(vec2(floor(y*uRes.y/(2.*uScale)),fr))-0.5)*u_jitter*0.004;
  float hs=smoothstep(0.94,1.,y)*u_head; uv.x += hs*0.06*sin(y*90.+fr);
  vec3 c=yiq(texture(uSrc,uv).rgb);
  float bw=u_bleed*14.*uScale/uRes.x; vec2 iq=vec2(0); float n=0.;
  for(float i=0.;i<8.;i++){ vec2 o=vec2(-i*bw*0.5 - bw*0.8, 0.); iq+=yiq(texture(uSrc,uv+o).rgb).yz*(1.-i/8.); n+=1.-i/8.; }
  c.yz=mix(c.yz, iq/n, u_bleed);
  c.yz*=1.-u_fade*0.45;
  vec3 col=rgbq(c);
  col=mix(col, col*0.85+vec3(0.06,0.04,0.08), u_fade*0.6);
  float nz=hash12(gl_FragCoord.xy+fr*17.); col+= (nz-0.5)*u_noise*0.25;
  float streak=step(0.997-u_noise*0.01, hash12(vec2(floor(y*uRes.y/2.),fr*1.1))); col=mix(col, vec3(0.9), streak*hash12(vec2(uv.x*40.,fr))*u_noise);
  col+=bd*u_tracking*0.08*nz;
  col*=1.-u_scan*0.35*(0.5+0.5*sin(gl_FragCoord.y*PI/max(uScale,0.5)));
  col=mix(col, vec3(nz*0.6), hs*0.5);
  outColor=vec4(clamp(col,0.,1.),1.); }`),
});

// ---- JPEG crush: real 8×8 DCT quantisation in two passes ----
const GLSL_JPEG_COMMON = `
float qY(int u,int v){ int i=v*8+u; float t[64]=float[64](16.,11.,10.,16.,24.,40.,51.,61.,12.,12.,14.,19.,26.,58.,60.,55.,14.,13.,16.,24.,40.,57.,69.,56.,14.,17.,22.,29.,51.,87.,80.,62.,18.,22.,37.,56.,68.,109.,103.,77.,24.,35.,55.,64.,81.,104.,113.,92.,49.,64.,78.,87.,103.,121.,120.,101.,72.,92.,95.,98.,112.,100.,103.,99.); return t[i]; }
float qC(int u,int v){ return (u+v)<2 ? 17.+float(u+v)*4. : 99.; }
vec3 toYCC(vec3 c){ return vec3(0.299*c.r+0.587*c.g+0.114*c.b, -0.168736*c.r-0.331264*c.g+0.5*c.b, 0.5*c.r-0.418688*c.g-0.081312*c.b); }
vec3 fromYCC(vec3 y){ return vec3(y.x+1.402*y.z, y.x-0.344136*y.y-0.714136*y.z, y.x+1.772*y.y); }
float Cn(int k){ return k==0 ? 0.70710678 : 1.; }
uniform float u_quality, u_corrupt; uniform float uQS;`;
const FRAG_DCT = frag(GLSL_JPEG_COMMON + `
void main(){
  vec2 px=pxTop(); vec2 B=floor(px/8.); ivec2 uv=ivec2(mod(px,8.));
  vec3 F=vec3(0.);
  for(int y=0;y<8;y++) for(int x=0;x<8;x++){
    vec3 s=toYCC(srcTop(B*8.+vec2(x,y)+0.5).rgb)*255.-vec3(128.,0.,0.);
    F+=s*cos((2.*float(x)+1.)*float(uv.x)*PI/16.)*cos((2.*float(y)+1.)*float(uv.y)*PI/16.);
  }
  F*=0.25*Cn(uv.x)*Cn(uv.y);
  vec3 Q=vec3(qY(uv.x,uv.y), qC(uv.x,uv.y), qC(uv.x,uv.y))*uQS;
  vec3 q=floor(F/Q+0.5);
  float h=hash12(B+uSeed+floor(uPhase*8.)); if(h<u_corrupt*0.3){ q*=vec3(-1.,1.3,0.)+hash12(B*3.)*2.; } if(h<u_corrupt*0.12 && uv.x+uv.y>0) q+=floor((hash22(B+vec2(uv))-0.5)*12.).xyx;
  outColor=vec4(clamp(q/254.+0.5,0.,1.),1.);
}`);
const FRAG_IDCT = frag(GLSL_JPEG_COMMON + `
void main(){
  vec2 px=pxTop(); vec2 B=floor(px/8.); ivec2 xy=ivec2(mod(px,8.));
  vec3 f=vec3(0.);
  for(int v=0;v<8;v++) for(int u=0;u<8;u++){
    vec3 q=(srcTop(B*8.+vec2(u,v)+0.5).rgb-0.5)*254.;
    vec3 Q=vec3(qY(u,v), qC(u,v), qC(u,v))*uQS;
    vec3 F=floor(q+0.5)*Q;
    float w=Cn(u)*Cn(v)*cos((2.*float(xy.x)+1.)*float(u)*PI/16.)*cos((2.*float(xy.y)+1.)*float(v)*PI/16.);
    f+=F*w;
  }
  f*=0.25; f.x+=128.;
  outColor=vec4(clamp(fromYCC(f/255.),0.,1.),1.);
}`);
defEffect({
  id: 'jpeg', name: 'JPEG Crush', cat: 'Glitch', icon: 'jpeg', desc: 'Genuine 8×8 DCT compression artifacts, with optional data corruption.',
  params: [
    { k: 'quality', l: 'Quality', t: 'range', min: 1, max: 60, step: 1, def: 6 },
    { k: 'corrupt', l: 'Corruption', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'passes', l: 'Generations', t: 'range', min: 1, max: 4, step: 1, def: 1, tip: 'Re-compress repeatedly, like a meme saved 100 times.' },
  ],
  animated: (p) => p.corrupt > 0,
  run(ctx, p, input) {
    const q = Math.max(1, p.quality), qs = q < 50 ? 50 / q : 2 - q / 50;
    let cur = input, own = false;
    for (let i = 0; i < p.passes; i++) {
      const a = ctx.pass('fx:dct', FRAG_DCT, { u_quality: p.quality, u_corrupt: p.corrupt, uQS: qs }, cur, { filter: 'nearest' });
      const b = ctx.pass('fx:idct', FRAG_IDCT, { uQS: qs }, a);
      ctx.release(a); if (own) ctx.release(cur); cur = b; own = true;
    }
    return cur;
  },
});

defEffect({
  id: 'datamosh', name: 'Datamosh', cat: 'Glitch', icon: 'smear', desc: 'Frames melt into each other along motion. Best on video or animation.',
  params: [
    { k: 'amount', l: 'Smear', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8 },
    { k: 'flow', l: 'Flow strength', t: 'range', min: 0, max: 30, step: 0.1, def: 6, unit: 'px' },
    { k: 'block', l: 'Block size', t: 'range', min: 1, max: 64, step: 1, def: 16, unit: 'px' },
    { k: 'refresh', l: 'Keyframe every', t: 'range', min: 0, max: 120, step: 1, def: 0, tip: 'Frames between clean keyframes. 0 = never.' },
    { k: 'swirl', l: 'Swirl', t: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
  ],
  animated: () => true,
  run(ctx, p, input) {
    const prev = ctx.persistent('mosh:' + (ctx.layer?.id || 'x'));
    const frame = Math.floor(ctx.phase * 1000 + ctx.time * 60);
    const key = prev.fresh || (p.refresh > 0 && frame % p.refresh === 0);
    const out = ctx.pass('fx:mosh', FRAG_MOSH, { uPrev: prev, uFresh: key ? 1 : 0, ...paramUniforms(EFFECTS.datamosh, p) }, input);
    ctx.G.draw(ctx.G.program('__copy', FRAG_COPY), { uSrc: out }, prev);
    prev.fresh = false;
    return out;
  },
});
const FRAG_MOSH = frag(`uniform sampler2D uPrev; uniform int uFresh; uniform float u_amount,u_flow,u_block,u_swirl,u_refresh;
void main(){ vec2 px=pxTop(); vec2 b=floor(px/S(u_block)); vec2 bc=(b+0.5)*S(u_block);
  vec3 cur=srcTop(bc).rgb; vec2 e=vec2(2.,0.);
  float gx=luma(srcTop(bc+e.xy).rgb)-luma(srcTop(bc-e.xy).rgb), gy=luma(srcTop(bc+e.yx).rgb)-luma(srcTop(bc-e.yx).rgb);
  vec2 mv=vec2(gx,gy)*Sf(u_flow)*4. + u_swirl*Sf(u_flow)*vec2(sin(b.y*0.7+uPhase*TAU),cos(b.x*0.7+uPhase*TAU));
  vec2 uv=uvFromTop(px - mv);
  vec3 smeared=texture(uPrev, uv).rgb;
  vec3 now=texture(uSrc,vUv).rgb;
  float diff=length(now-texture(uPrev,vUv).rgb);
  vec3 o = uFresh==1 ? now : mix(now, smeared, u_amount*smoothstep(0.02,0.3,diff+0.2*u_amount));
  outColor=vec4(o,1.); }`);
