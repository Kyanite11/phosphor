// ============================================================
// Extra effects: reaction-diffusion, flow lines, text overlay
// ============================================================

// ---- Gray-Scott reaction-diffusion, fed by the image ----
const RD_PRESETS = { coral: [0.0545, 0.062], mitosis: [0.0367, 0.0649], worms: [0.078, 0.061], spots: [0.035, 0.065], maze: [0.029, 0.057], waves: [0.014, 0.045], fingerprints: [0.037, 0.06] };
const FRAG_RD_STEP = frag(`
uniform sampler2D uState; uniform vec2 uSim; uniform float uF0, uK0, uF1, uK1, uInfl; uniform int uInit; uniform float uSeedDensity;
void main(){
  vec2 px = 1./uSim; vec2 uv = gl_FragCoord.xy/uSim;
  float lum = luma(texture(uSrc, uv).rgb);
  if(uInit==1){
    float s = step(1.-uSeedDensity, hash12(floor(gl_FragCoord.xy/3.)+uSeed*13.)) + step(0.55, lum)*step(0.985, hash12(gl_FragCoord.xy+7.));
    outColor = vec4(1., clamp(s,0.,1.), 0., 1.); return;
  }
  vec2 c = texture(uState, uv).rg;
  vec2 lap = -c
    + 0.2*(texture(uState, uv+vec2(px.x,0)).rg + texture(uState, uv-vec2(px.x,0)).rg + texture(uState, uv+vec2(0,px.y)).rg + texture(uState, uv-vec2(0,px.y)).rg)
    + 0.05*(texture(uState, uv+px).rg + texture(uState, uv-px).rg + texture(uState, uv+vec2(px.x,-px.y)).rg + texture(uState, uv+vec2(-px.x,px.y)).rg);
  float t = clamp(lum*uInfl + 0.5*(1.-uInfl), 0., 1.);
  float f = mix(uF0, uF1, t), k = mix(uK0, uK1, t);
  float a = c.r, b = c.g, abb = a*b*b;
  a += (1.0*lap.r - abb + f*(1.-a));
  b += (0.5*lap.g + abb - (k+f)*b);
  outColor = vec4(clamp(a,0.,1.), clamp(b,0.,1.), 0., 1.);
}`);
const FRAG_RD_SHOW = frag(`
uniform sampler2D uState; uniform float uSharp; uniform int uMixSrc;
void main(){ vec2 c=texture(uState, vUv).rg; float v=clamp((c.r-c.g), 0., 1.); v=smoothstep(0.5-uSharp*0.5, 0.5+uSharp*0.5, v);
  vec3 col=palRamp(1.-v); if(uMixSrc==1) col*=texture(uSrc,vUv).rgb*1.6; outColor=vec4(col,1.); }`);
defEffect({
  id: 'reaction', name: 'Reaction-Diffusion', cat: 'Stylize', icon: 'cells', desc: 'Living Turing patterns that grow out of your image: coral, worms, mazes, fingerprints.',
  params: [
    { k: 'preset', l: 'Pattern', t: 'select', def: 'coral', opts: Object.keys(RD_PRESETS) },
    { k: 'preset2', l: 'Bright areas', t: 'select', def: 'mitosis', opts: Object.keys(RD_PRESETS), tip: 'The image blends between two pattern types by brightness.' },
    { k: 'influence', l: 'Image influence', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8 },
    { k: 'scale', l: 'Pattern scale', t: 'range', min: 1, max: 6, step: 0.5, def: 2, tip: 'Simulation runs at lower resolution for bigger cells.' },
    { k: 'steps', l: 'Growth speed', t: 'range', min: 1, max: 40, step: 1, def: 12 },
    { k: 'sharp', l: 'Softness', t: 'range', min: 0.02, max: 1, step: 0.01, def: 0.25 },
    { k: 'density', l: 'Seed density', t: 'range', min: 0.001, max: 0.2, step: 0.001, def: 0.03 },
    { k: 'colorize', l: 'Tint with image', t: 'bool', def: false },
    PALETTE_DEF(['#05070b', '#1b2333', '#d38f1d', '#ffcf6b']),
  ],
  animated: () => true,
  run(ctx, p, input, L) {
    if (!ctx.G.floatOK) { bus.emit('fx-error', L, new Error('needs float textures, which this GPU does not support')); return input; }
    const sc = Math.max(1, p.scale), sw = Math.max(8, Math.round(ctx.w / sc)), sh = Math.max(8, Math.round(ctx.h / sc));
    const key = 'rd:' + (L?.id || 'x');
    let A = ctx.persistent(key + ':a', sw, sh, true), B = ctx.persistent(key + ':b', sw, sh, true);
    const sig = [p.density, L?.seed, sw, sh].join();
    const prog = ctx.G.program('fx:rd-step', FRAG_RD_STEP);
    const [f0, k0] = RD_PRESETS[p.preset] || RD_PRESETS.coral, [f1, k1] = RD_PRESETS[p.preset2] || RD_PRESETS.mitosis;
    const U = { ...ctx.common, uSrc: input, uSim: [sw, sh], uF0: f0, uK0: k0, uF1: f1, uK1: k1, uInfl: p.influence, uSeedDensity: p.density };
    let n = Math.round(p.steps);
    if (A.fresh || A.sig !== sig) { ctx.G.draw(prog, { ...U, uInit: 1, uState: B }, A); A.fresh = false; A.sig = sig; n = 600; } // warm up so the pattern is grown on first sight
    for (let i = 0; i < n; i++) { ctx.G.draw(prog, { ...U, uInit: 0, uState: A }, B); const t = A; A = B; B = t; }
    // keep the newest state under the ":a" key
    if (n % 2 === 1) { ctx.E.persist.set(ctx.E.ns + ':' + key + ':a', A); ctx.E.persist.set(ctx.E.ns + ':' + key + ':b', B); A.sig = sig; }
    return ctx.pass('fx:rd-show', FRAG_RD_SHOW, { uState: A, uSharp: p.sharp, uMixSrc: p.colorize ? 1 : 0, ...paletteUniforms(sortByLuma(p.pal)) }, input);
  },
});

// ---- Flow lines (line integral convolution) ----
defEffect({
  id: 'flow', name: 'Flow Lines', cat: 'Line', icon: 'lines', desc: 'Brush-stroke streaks that follow the image contours, Van Gogh style. Animates as flowing paint.',
  params: [
    { k: 'field', l: 'Direction', t: 'seg', def: 'edges', opts: [['edges', 'Contours'], ['noise', 'Turbulence'], ['swirl', 'Swirl']] },
    { k: 'length', l: 'Stroke length', t: 'range', min: 4, max: 60, step: 1, def: 22 },
    { k: 'step', l: 'Step size', t: 'range', min: 0.5, max: 4, step: 0.1, def: 1.5, unit: 'px' },
    { k: 'grain', l: 'Bristle size', t: 'range', min: 0.5, max: 6, step: 0.1, def: 1.4, unit: 'px' },
    { k: 'nscale', l: 'Turbulence scale', t: 'range', min: 0.2, max: 8, step: 0.05, def: 1.8, show: (p) => p.field !== 'edges' },
    { k: 'contrast', l: 'Stroke contrast', t: 'range', min: 0, max: 3, step: 0.01, def: 1.4 },
    { k: 'color', l: 'Color', t: 'seg', def: 'source', opts: [['source', 'Source'], ['palette', 'Palette']] },
    { ...PALETTE_DEF(['#0b1d3a', '#2a6fb3', '#e9c46a', '#fff6d6']), show: (p) => p.color === 'palette' },
    { k: 'speed', l: 'Flow', ...SPIN, def: 1 },
  ],
  run(ctx, p, input) {
    const U = paramUniforms(EFFECTS.flow, p);
    const d0 = ctx.pass('fx:flow-dir', FRAG_FLOW_DIR, U, input);
    const d1 = ctx.blur(d0, 3 * ctx.scale); ctx.release(d0);
    const out = ctx.pass('fx:flow-lic', FRAG_FLOW_LIC, { ...U, uDir: d1 }, input);
    ctx.release(d1);
    return out;
  },
});
const FRAG_FLOW_DIR = frag(`
uniform int u_field; uniform float u_nscale;
float L(vec2 p){ return luma(srcTop(p).rgb); }
void main(){
  vec2 p=pxTop(); vec2 d;
  if(u_field==0){ float e=2.*max(uScale,0.5); vec2 g=vec2(L(p+vec2(e,0))-L(p-vec2(e,0)), L(p+vec2(0,e))-L(p-vec2(0,e))); d = length(g)<1e-4 ? vec2(0.94,0.34) : normalize(vec2(-g.y,g.x)); d *= sign(d.x+1e-4); }
  else { vec2 q=p/min(uRes.x,uRes.y)*u_nscale; if(u_field==1){ float a=gnoise(vec3(q,uSeed))*TAU*1.5; d=vec2(cos(a),sin(a)); } else { vec2 c=p-uRes*0.5; d=normalize(vec2(-c.y,c.x)+0.4*vec2(gnoise(vec3(q,1.)),gnoise(vec3(q,7.)))); } }
  outColor=vec4(d*0.5+0.5,0.,1.);
}`);
const FRAG_FLOW_LIC = frag(`
uniform sampler2D uDir; uniform int u_color; uniform float u_length, u_step, u_grain, u_contrast, u_speed;
vec2 dirAt(vec2 p){ vec2 d=texture(uDir, uvFromTop(p)).rg*2.-1.; return length(d)>1e-3 ? normalize(d) : vec2(1.,0.); }
float tex(vec2 p){ return hash12(floor(p/S(u_grain))+uSeed); }
void main(){
  vec2 p0=pxTop(); float acc=0., wsum=0.; float st=Sf(u_step); float sh=fract(uPhase*u_speed)*st;
  for(int s=-1;s<=1;s+=2){ vec2 p=p0; vec2 d=dirAt(p0)*float(s);
    for(int i=0;i<60;i++){ if(float(i)>=u_length) break; float w=1.-float(i)/u_length;
      acc+=tex(p - d*sh)*w; wsum+=w; vec2 nd=dirAt(p); if(dot(nd,d)<0.) nd=-nd; d=nd; p+=d*st; }
  }
  float v=acc/max(wsum,1e-4); v=clamp((v-0.5)*u_contrast*3.+0.5,0.,1.);
  vec3 base=srcTop(p0).rgb;
  vec3 col = u_color==0 ? base*(0.55+0.9*v) : palRamp(clamp(luma(base)*0.85+v*0.3-0.1,0.,1.));
  outColor=vec4(clamp(col,0.,1.),1.);
}`);

// ---- Text overlay (captions, HUD labels, typewriter) ----
defEffect({
  id: 'caption', name: 'Text Overlay', cat: 'Finish', icon: 'type', desc: 'Captions, titles and HUD labels on top of everything, with a typewriter reveal.',
  params: [
    { k: 'text', l: 'Text', t: 'text', def: 'SIGNAL ACQUIRED', multiline: true },
    { k: 'font', l: 'Font', t: 'select', def: 'Chakra Petch', opts: ['Chakra Petch', 'JetBrains Mono', 'Helvetica Neue', 'Georgia', 'Impact', 'Courier New', 'system-ui'] },
    { k: 'weight', l: 'Weight', t: 'select', def: '700', opts: [['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']] },
    { k: 'size', l: 'Size', t: 'range', min: 0.01, max: 0.4, step: 0.001, def: 0.06 },
    { k: 'track', l: 'Tracking', t: 'range', min: -0.05, max: 0.8, step: 0.005, def: 0.18 },
    { k: 'x', l: 'Position X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.06 },
    { k: 'y', l: 'Position Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.9 },
    { k: 'align', l: 'Align', t: 'seg', def: 'left', opts: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']] },
    { k: 'color', l: 'Color', t: 'color', def: '#ffcf6b' },
    { k: 'box', l: 'Backing box', t: 'bool', def: false },
    { k: 'boxColor', l: 'Box color', t: 'color', def: '#05070b', show: (p) => p.box },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'type', l: 'Typewriter', t: 'bool', def: false, tip: 'Reveal the text letter by letter over the loop.' },
    { k: 'cursor', l: 'Blinking cursor', t: 'bool', def: false },
  ],
  animated: (p) => p.type || p.cursor,
  run(ctx, p, input) {
    const { w, h } = ctx;
    const full = String(p.text || '');
    const shown = p.type ? full.slice(0, Math.floor(clamp(ctx.phase * 1.25) * (full.length + 0.999))) : full;
    const blink = p.cursor && Math.floor(ctx.phase * 8) % 2 === 0 ? '▌' : '';
    const key = ['cap', shown, blink, p.font, p.weight, p.size, p.track, p.x, p.y, p.align, p.color, p.box, p.boxColor, p.glow, w, h].join('|');
    const tex = ctx.E.canvasTexture(key, w, h, (c) => {
      c.clearRect(0, 0, w, h);
      const fs = Math.max(4, p.size * Math.min(w, h) * 1.6);
      c.font = `${p.weight} ${fs}px "${p.font}", system-ui, sans-serif`;
      try { c.letterSpacing = `${p.track * fs}px`; } catch {}
      c.textAlign = p.align; c.textBaseline = 'alphabetic';
      const lines = (shown + blink).split('\n');
      const lh = fs * 1.2;
      const x = p.x * w, y0 = p.y * h - (lines.length - 1) * lh;
      if (p.box) {
        const wmax = Math.max(...lines.map((l) => c.measureText(l).width));
        const bx = p.align === 'left' ? x : p.align === 'right' ? x - wmax : x - wmax / 2;
        c.fillStyle = p.boxColor; c.fillRect(bx - fs * 0.4, y0 - fs * 1.05, wmax + fs * 0.8, lines.length * lh + fs * 0.35);
      }
      if (p.glow > 0) { c.shadowColor = p.color; c.shadowBlur = fs * p.glow * 0.8; }
      c.fillStyle = p.color;
      lines.forEach((ln, i) => c.fillText(ln, x, y0 + i * lh));
    });
    return ctx.pass('fx:caption', FRAG_OVER, { uOver: tex }, input);
  },
});
const FRAG_OVER = frag(`uniform sampler2D uOver; void main(){ vec4 b=texture(uSrc,vUv), o=texture(uOver,vUv); outColor=vec4(mix(b.rgb,o.rgb,o.a), b.a); }`);
