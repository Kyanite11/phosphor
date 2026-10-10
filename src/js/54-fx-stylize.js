// ============================================================
// Stylize + Color families
// ============================================================

defEffect({
  id: 'pixelate', name: 'Pixelate', cat: 'Stylize', icon: 'pixel', desc: 'Square, hex, triangle, circle and brick mosaics.',
  params: [
    { k: 'shape', l: 'Shape', t: 'select', def: 'square', opts: ['square', 'hex', 'triangle', 'circle', 'diamond', 'brick'] },
    { k: 'size', l: 'Cell size', t: 'range', min: 2, max: 160, step: 1, def: 16, unit: 'px' },
    { k: 'gap', l: 'Gap', t: 'range', min: 0, max: 0.6, step: 0.01, def: 0 },
    { k: 'round', l: 'Rounding', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0, show: (p) => p.shape === 'square' || p.shape === 'brick' },
    { k: 'bevel', l: 'Bevel', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Lego / tile relief.' },
    { k: 'bg', l: 'Gap color', t: 'color', def: '#05070b' },
  ],
  frag: frag(`
uniform int u_shape; uniform float u_size,u_gap,u_round,u_bevel; uniform vec3 u_bg;
void main(){
  float cs=S(u_size); vec2 p=pxTop()/cs; vec2 c, f; float d;
  if(u_shape==1){ vec2 r=vec2(1.,1.732), h=r*0.5; vec2 a=mod(p,r)-h, b=mod(p-h,r)-h; f=dot(a,a)<dot(b,b)?a:b; c=p-f; vec2 q=abs(f); d=max(q.x*0.866+q.y*0.5,q.y)*2.*0.866*1.1547; }
  else if(u_shape==2){ vec2 q=vec2(p.x-p.y*0.57735, p.y*1.1547); vec2 i=floor(q), g=fract(q); bool up=g.x+g.y<1.;
    vec2 cq=i+(up?vec2(1./3.):vec2(2./3.)); c=vec2(cq.x+cq.y*0.5, cq.y*0.866); f=p-c;
    float b=up?min(min(g.x,g.y),1.-g.x-g.y):min(min(1.-g.x,1.-g.y),g.x+g.y-1.); d=1.-b*3.; }
  else if(u_shape==4){ vec2 q=rot(0.7853981)*p*1.4142; vec2 i=floor(q); vec2 g=fract(q)-0.5; c=transpose(rot(0.7853981))*((i+0.5)/1.4142); f=g; d=max(abs(g.x),abs(g.y))*2.; }
  else if(u_shape==5){ vec2 q=p*vec2(0.5,1.); q.x+=0.5*mod(floor(q.y),2.); vec2 i=floor(q); f=(fract(q)-0.5)*vec2(2.,1.); c=vec2((i.x+0.5-0.5*mod(i.y,2.))*2., i.y+0.5); vec2 g=abs(fract(q)-0.5)*2.; float r2=u_round*2.; vec2 qq=g-(1.-r2); d=1.+length(max(qq,0.))+min(max(qq.x,qq.y),0.)-r2; }
  else { c=floor(p)+0.5; f=p-c; vec2 g=abs(f)*2.; if(u_shape==3) d=length(f)*2.; else { float r2=u_round*2.; vec2 qq=g-(1.-r2); d=1.+length(max(qq,0.))+min(max(qq.x,qq.y),0.)-r2; } }
  vec3 col=srcTop(c*cs).rgb;
  float edge=1.-u_gap; float aa=2./cs;
  float m=smoothstep(edge+aa, edge-aa, d);
  // tiling shapes with no gap sit perfectly flush: no soft edge bleeding the gap color between cells
  if(u_gap<=0.001 && u_shape!=3 && u_round<=0.001) m=1.;
  if(u_bevel>0.){ vec2 n=f; col*=1.+u_bevel*(-n.x-n.y)*0.5*m; }
  outColor=vec4(mix(u_bg,col,m),1.);
}`),
});

defEffect({
  id: 'mosaic', name: 'Voronoi Mosaic', cat: 'Stylize', icon: 'cells', desc: 'Stained glass and crystal cells.',
  params: [
    { k: 'size', l: 'Cell size', t: 'range', min: 4, max: 200, step: 1, def: 28, unit: 'px' },
    { k: 'jitter', l: 'Irregularity', t: 'range', min: 0, max: 1, step: 0.01, def: 0.9 },
    { k: 'edge', l: 'Lead width', t: 'range', min: 0, max: 0.4, step: 0.005, def: 0.04 },
    { k: 'shade', l: 'Glass shading', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 0 },
    { k: 'lead', l: 'Lead color', t: 'color', def: '#05070b' },
  ],
  frag: frag(`
uniform float u_size,u_jitter,u_edge,u_shade,u_speed; uniform vec3 u_lead;
void main(){
  float cs=S(u_size); vec2 p=pxTop()/cs; vec2 i=floor(p), f=fract(p);
  float d1=9., d2=9.; vec2 best=vec2(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 h=hash22(i+o+uSeed);
    vec2 c=o+mix(vec2(.5),h,u_jitter)+0.2*u_jitter*vec2(sin(uPhase*TAU*u_speed+h.x*TAU), cos(uPhase*TAU*u_speed+h.y*TAU));
    float d=length(c-f); if(d<d1){ d2=d1; d1=d; best=i+c; } else if(d<d2) d2=d; }
  vec3 col=srcTop(best*cs).rgb;
  col*=1.-u_shade*d1*0.8;
  // a lead width of 0 means no lead at all, not a faint 0.03 line
  float e=u_edge<=0.0001 ? 1. : smoothstep(u_edge, u_edge+0.03, d2-d1);
  outColor=vec4(mix(u_lead,col,e),1.);
}`),
});

defEffect({
  id: 'kuwahara', name: 'Oil Paint', cat: 'Stylize', icon: 'brush', desc: 'Kuwahara filter: flat painterly strokes that keep edges.',
  params: [
    { k: 'radius', l: 'Brush size', t: 'range', min: 1, max: 10, step: 1, def: 5, unit: 'px' },
    { k: 'sharp', l: 'Sharpness', t: 'range', min: 1, max: 18, step: 0.5, def: 8 },
  ],
  frag: frag(`
uniform float u_radius,u_sharp;
void main(){
  vec2 p=pxTop(); int r=int(u_radius*max(uScale,0.25)); r=max(r,1);
  vec3 m[4]; vec3 s[4]; for(int k=0;k<4;k++){ m[k]=vec3(0); s[k]=vec3(0); }
  float n=float((r+1)*(r+1));
  for(int j=0;j<=10;j++){ if(j>r) break; for(int i=0;i<=10;i++){ if(i>r) break;
    vec3 a=srcTop(p+vec2(-i,-j)).rgb, b=srcTop(p+vec2(i,-j)).rgb, c=srcTop(p+vec2(-i,j)).rgb, d=srcTop(p+vec2(i,j)).rgb;
    m[0]+=a; s[0]+=a*a; m[1]+=b; s[1]+=b*b; m[2]+=c; s[2]+=c*c; m[3]+=d; s[3]+=d*d; } }
  vec3 acc=vec3(0); float ws=0.;
  for(int k=0;k<4;k++){ vec3 mu=m[k]/n; vec3 v=abs(s[k]/n-mu*mu); float sig=v.r+v.g+v.b; float w=1./(1.+pow(sig*255.,u_sharp*0.25)); acc+=mu*w; ws+=w; }
  outColor=vec4(acc/ws, 1.);
}`),
});

defEffect({
  id: 'bloom', name: 'Bloom', cat: 'Finish', icon: 'sun', desc: 'Soft light that bleeds from bright areas.',
  params: [
    { k: 'threshold', l: 'Threshold', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'radius', l: 'Radius', t: 'range', min: 1, max: 120, step: 0.5, def: 24, unit: 'px' },
    { k: 'intensity', l: 'Intensity', t: 'range', min: 0, max: 4, step: 0.01, def: 1.1 },
    { k: 'tint', l: 'Tint', t: 'color', def: '#ffffff' },
    { k: 'mode', l: 'Blend', t: 'seg', def: 'screen', opts: [['screen', 'Screen'], ['add', 'Add']] },
  ],
  run(ctx, p, input) {
    const hw = Math.max(1, Math.round(ctx.w / 2)), hh = Math.max(1, Math.round(ctx.h / 2));
    const bright = ctx.pass('fx:bloom-bright', FRAG_BRIGHT, { uThr: p.threshold }, input, { w: hw, h: hh });
    const r = p.radius * ctx.scale * 0.5;
    const b1 = ctx.blur(bright, r, { w: hw, h: hh }); ctx.release(bright);
    const b2 = ctx.blur(b1, r * 2.2, { w: hw, h: hh });
    const out = ctx.pass('fx:bloom-mix', FRAG_BLOOM_MIX, { uB1: b1, uB2: b2, uInt: p.intensity, uTint: hex01(p.tint), uMode: p.mode === 'add' ? 1 : 0 }, input);
    ctx.release(b1); ctx.release(b2);
    return out;
  },
});
const FRAG_BRIGHT = frag(`uniform float uThr; void main(){ vec4 c=texture(uSrc,vUv); float l=luma(c.rgb); outColor=vec4(c.rgb*smoothstep(uThr, uThr+0.25, l), 1.); }`);
const FRAG_BLOOM_MIX = frag(`uniform sampler2D uB1,uB2; uniform float uInt; uniform vec3 uTint; uniform int uMode;
void main(){ vec4 c=texture(uSrc,vUv); vec3 b=(texture(uB1,vUv).rgb*0.6+texture(uB2,vUv).rgb*0.8)*uInt*uTint;
  vec3 o = uMode==1 ? c.rgb+b : 1.-(1.-c.rgb)*(1.-clamp(b,0.,1.)); outColor=vec4(clamp(o,0.,1.),c.a); }`);

defEffect({
  id: 'blur', name: 'Blur', cat: 'Stylize', icon: 'blur', desc: 'Gaussian, zoom, spin, motion and tilt-shift.',
  params: [
    { k: 'type', l: 'Type', t: 'select', def: 'gaussian', opts: ['gaussian', 'zoom', 'spin', 'motion', 'tilt-shift'] },
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 80, step: 0.1, def: 8, unit: 'px' },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 180, step: 1, def: 0, unit: '°', show: (p) => p.type === 'motion' || p.type === 'tilt-shift' },
    { k: 'focus', l: 'Focus band', t: 'range', min: 0, max: 0.8, step: 0.01, def: 0.2, show: (p) => p.type === 'tilt-shift' },
  ],
  run(ctx, p, input) {
    if (p.type === 'gaussian') return ctx.blur(input, p.amount * ctx.scale);
    if (p.type === 'tilt-shift') {
      const b = ctx.blur(input, p.amount * ctx.scale);
      const out = ctx.pass('fx:tilt', FRAG_TILT, { uB: b, uAng: (p.angle * Math.PI) / 180, uFocus: p.focus }, input);
      ctx.release(b); return out;
    }
    return ctx.pass('fx:dirblur', FRAG_DIRBLUR, { uType: ['zoom', 'spin', 'motion'].indexOf(p.type), uAmt: p.amount * ctx.scale, uAng: (p.angle * Math.PI) / 180 }, input);
  },
});
const FRAG_TILT = frag(`uniform sampler2D uB; uniform float uAng,uFocus; void main(){ vec2 q=rot(uAng)*(vUv-0.5); float m=smoothstep(uFocus*0.5, uFocus*0.5+0.25, abs(q.y)); outColor=mix(texture(uSrc,vUv), texture(uB,vUv), m); }`);
const FRAG_DIRBLUR = frag(`uniform int uType; uniform float uAmt,uAng;
void main(){ vec2 p=gl_FragCoord.xy; vec2 c=uRes*0.5; vec4 acc=vec4(0); float n=0.;
  for(float i=-16.;i<=16.;i++){ float t=i/16.; vec2 q;
    if(uType==0) q=c+(p-c)*(1.+t*uAmt/max(uRes.x,uRes.y)*2.);
    else if(uType==1){ float a=t*uAmt*0.004; q=c+rot(a)*(p-c); }
    else q=p+vec2(cos(uAng),sin(uAng))*t*uAmt;
    acc+=texture(uSrc,q/uRes); n++; }
  outColor=acc/n; }`);

defEffect({
  id: 'emboss', name: 'Emboss', cat: 'Stylize', icon: 'emboss', desc: 'Relief lighting from brightness: metal, stone, paper.',
  params: [
    { k: 'angle', l: 'Light angle', t: 'range', min: 0, max: 360, step: 1, def: 135, unit: '°' },
    { k: 'depth', l: 'Depth', t: 'range', min: 0.2, max: 12, step: 0.1, def: 3 },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.5, max: 6, step: 0.1, def: 1.5, unit: 'px' },
    { k: 'color', l: 'Keep color', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
  ],
  frag: frag(`uniform float u_angle,u_depth,u_radius,u_color;
void main(){ vec2 p=pxTop(); vec2 d=vec2(cos(radians(u_angle)), sin(radians(u_angle)))*u_radius*uScale;
  float a=luma(srcTop(p-d).rgb), b=luma(srcTop(p+d).rgb); float e=0.5+(a-b)*u_depth;
  vec3 c=srcTop(p).rgb; outColor=vec4(clamp(mix(vec3(e), c*e*2., u_color),0.,1.),1.); }`),
});

// ---- Color ----
defEffect({
  id: 'gradientmap', name: 'Gradient Map', cat: 'Color', icon: 'gradient', desc: 'Map brightness onto a palette. Duotones, thermal, night vision.',
  params: [
    PALETTE_DEF(['#05070b', '#1b2333', '#6b4a12', '#d38f1d', '#ffcf6b']),
    { k: 'steps', l: 'Steps', t: 'range', min: 0, max: 16, step: 1, def: 0, tip: '0 = smooth' },
    { k: 'contrast', l: 'Contrast', t: 'range', min: 0.2, max: 3, step: 0.01, def: 1 },
    { k: 'offset', l: 'Offset', t: 'range', min: -1, max: 1, step: 0.01, def: 0 },
    { k: 'cycle', l: 'Cycle', ...SPIN, def: 0, tip: 'Rolls the gradient over time.' },
    { k: 'mirror', l: 'Mirror', t: 'bool', def: false },
  ],
  frag: frag(`uniform float u_steps,u_contrast,u_offset,u_cycle; uniform int u_mirror;
void main(){ vec4 s=texture(uSrc,vUv); float l=clamp((luma(s.rgb)-0.5)*u_contrast+0.5,0.,1.)+u_offset+uPhase*u_cycle;
  l = (u_cycle!=0.||u_offset!=0.) ? (u_mirror==1 ? 1.-abs(fract(l*0.5)*2.-1.) : fract(l)) : clamp(l,0.,1.);
  if(u_steps>0.) l=floor(l*u_steps)/max(u_steps-1.,1.);
  outColor=vec4(palRamp(clamp(l,0.,1.)), s.a); }`),
});

defEffect({
  id: 'palettemap', name: 'Palette Map', cat: 'Color', icon: 'palette', desc: 'Snap every pixel to the nearest palette color (OKLab), no dithering.',
  params: [PALETTE_DEF(PALETTES.find((p) => p.n === 'Fantasy Console 16').c), { k: 'mix', l: 'Strength', t: 'range', min: 0, max: 1, step: 0.01, def: 1 }],
  frag: frag(`uniform float u_mix; void main(){ vec4 s=texture(uSrc,vUv); outColor=vec4(mix(s.rgb, palAt(palNearest(s.rgb)), u_mix), s.a); }`),
});

defEffect({
  id: 'grade', name: 'Color Grade', cat: 'Color', icon: 'sliders', desc: 'Split-tone shadows and highlights, with a filmic curve.',
  params: [
    { k: 'shadows', l: 'Shadows', t: 'color', def: '#0c1e3d' },
    { k: 'mids', l: 'Midtones', t: 'color', def: '#808080' },
    { k: 'highs', l: 'Highlights', t: 'color', def: '#ffcf6b' },
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'curve', l: 'Filmic curve', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'sat', l: 'Saturation', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'hue', l: 'Hue cycle', ...SPIN, def: 0 },
  ],
  frag: frag(`uniform vec3 u_shadows,u_mids,u_highs; uniform float u_amount,u_curve,u_sat,u_hue;
void main(){ vec4 s=texture(uSrc,vUv); vec3 c=s.rgb; float l=luma(c);
  vec3 tone = l<0.5 ? mix(u_shadows, u_mids, l*2.) : mix(u_mids, u_highs, l*2.-1.);
  vec3 g = mix(c, mix(c*tone*2., 1.-2.*(1.-c)*(1.-tone), step(0.5,c)), u_amount);
  vec3 f = g*(2.51*g+0.03)/(g*(2.43*g+0.59)+0.14); g = mix(g, f, u_curve);
  g = mix(vec3(luma(g)), g, u_sat);
  if(u_hue!=0.){ vec3 h=rgb2hsv(clamp(g,0.,1.)); h.x=fract(h.x+uPhase*u_hue); g=hsv2rgb(h); }
  outColor=vec4(clamp(g,0.,1.),s.a); }`),
});

defEffect({
  id: 'channels', name: 'Channel Mixer', cat: 'Color', icon: 'rgb', desc: 'Swap, invert and isolate RGB channels.',
  params: [
    { k: 'order', l: 'Order', t: 'select', def: 'rgb', opts: ['rgb', 'rbg', 'grb', 'gbr', 'brg', 'bgr'] },
    { k: 'invR', l: 'Invert R', t: 'bool', def: false },
    { k: 'invG', l: 'Invert G', t: 'bool', def: false },
    { k: 'invB', l: 'Invert B', t: 'bool', def: false },
    { k: 'solar', l: 'Solarize', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
  ],
  frag: frag(`uniform int u_order,u_invR,u_invG,u_invB; uniform float u_solar;
void main(){ vec4 s=texture(uSrc,vUv); vec3 c=s.rgb; vec3 o=c;
  if(u_order==1) o=c.rbg; else if(u_order==2) o=c.grb; else if(u_order==3) o=c.gbr; else if(u_order==4) o=c.brg; else if(u_order==5) o=c.bgr;
  if(u_invR==1) o.r=1.-o.r; if(u_invG==1) o.g=1.-o.g; if(u_invB==1) o.b=1.-o.b;
  if(u_solar>0.){ vec3 so=mix(o,1.-o,step(1.-u_solar*0.5,o)); o=mix(o,so,u_solar); }
  outColor=vec4(o,s.a); }`),
});
