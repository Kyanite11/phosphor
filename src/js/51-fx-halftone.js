// ============================================================
// Halftone family
// ============================================================

const SPOTS = [['round', 'Round'], ['ellipse', 'Ellipse'], ['square', 'Square'], ['diamond', 'Diamond'], ['line', 'Line'], ['cross', 'Cross'], ['ring', 'Ring'], ['euclid', 'Euclidean']];
const GLSL_SPOT = `
uniform int u_shape; uniform float u_gain;
// distance-like spot value d, and the radius r that gives ink coverage v
float spotD(vec2 f){
  if(u_shape==0) return length(f);
  if(u_shape==1) return length(f*vec2(1.,1.6));
  if(u_shape==2) return max(abs(f.x),abs(f.y));
  if(u_shape==3) return abs(f.x)+abs(f.y);
  if(u_shape==4) return abs(f.y);
  if(u_shape==5) return min(abs(f.x),abs(f.y));
  if(u_shape==6) return abs(length(f)-0.62)+0.0;
  return length(f);
}
float spotR(float v){
  v=clamp(v*u_gain,0.,1.);
  if(u_shape==0) return 1.1284*sqrt(v);
  if(u_shape==1) return 1.4273*sqrt(v);
  if(u_shape==2) return sqrt(v);
  if(u_shape==3) return 1.4142*sqrt(v);
  if(u_shape==4) return v;
  if(u_shape==5) return 1.-sqrt(1.-v);
  if(u_shape==6) return v*0.45;
  return 1.1284*sqrt(v);
}
float spotCov(vec2 f, float v, float aa){
  if(u_shape==7){ // euclidean: dots that invert past 50%
    float d = v<0.5 ? length(f) : 2.-length(1.-abs(f));
    float r = v<0.5 ? 1.1284*sqrt(clamp(v*u_gain,0.,1.)) : 2.-1.1284*sqrt(clamp(1.-v*u_gain,0.,1.));
    return smoothstep(r+aa, r-aa, d);
  }
  float r=spotR(v); if(r<=0.001) return 0.;
  return smoothstep(r+aa, r-aa, spotD(f));
}`;

defEffect({
  id: 'halftone', name: 'Halftone', cat: 'Halftone', icon: 'halftone', desc: 'AM print screens: mono, a palette of inks, true CMYK rosettes, RGB or source-colored dots.',
  params: [
    { k: 'mode', l: 'Color mode', t: 'select', def: 'palette', opts: [['palette', 'Palette'], ['mono', 'Mono (one ink)'], ['cmyk', 'CMYK'], ['rgb', 'RGB (additive)'], ['color', 'Source color']] },
    { k: 'shape', l: 'Dot shape', t: 'select', def: 'round', opts: SPOTS },
    { k: 'cell', l: 'Screen size', t: 'range', min: 3, max: 80, step: 0.5, def: 10, unit: 'px' },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 90, step: 1, def: 45, unit: '°', show: (p) => p.mode !== 'cmyk' },
    { k: 'gain', l: 'Dot gain', t: 'range', min: 0.3, max: 2, step: 0.01, def: 1 },
    { k: 'soft', l: 'Softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15 },
    { k: 'misreg', l: 'Misregistration', t: 'range', min: 0, max: 12, step: 0.1, def: 1.5, unit: 'px', show: (p) => p.mode === 'cmyk' || p.mode === 'rgb' },
    { k: 'gcr', l: 'Black (GCR)', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8, show: (p) => p.mode === 'cmyk' },
    { k: 'invert', l: 'Invert', t: 'bool', def: false, show: (p) => p.mode === 'mono' || p.mode === 'color' || p.mode === 'palette' },
    { ...PALETTE_DEF(['#1b1f3b', '#c2185b', '#f39c34', '#ffe3a3']), show: (p) => p.mode === 'palette', tip: 'Each dot takes the palette color that matches its tone, darkest colors in the shadows. Add as many inks as you like.' },
    { k: 'palMode', l: 'Color steps', t: 'seg', def: 'step', opts: [['step', 'Distinct inks'], ['ramp', 'Smooth ramp']], show: (p) => p.mode === 'palette' },
    { k: 'ink', l: 'Ink', t: 'color', def: '#10131a', show: (p) => p.mode === 'mono' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f2ede1', show: (p) => p.mode !== 'rgb' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  // shader mode numbers are fixed here, so the menu can be reordered freely
  uniforms: (p) => ({ ...paletteUniforms(sortByLuma(p.pal && p.pal.length ? p.pal : ['#000000', '#ffffff'])), u_mode: { mono: 0, cmyk: 1, rgb: 2, color: 3, palette: 4 }[p.mode] ?? 4 }),
  frag: frag(GLSL_SPOT + `
uniform int u_mode, u_invert, u_palMode; uniform float u_cell,u_angle,u_soft,u_misreg,u_gcr; uniform vec3 u_ink,u_paper;
vec4 cmyk(vec3 c){ float k=1.-max(max(c.r,c.g),c.b); vec3 cmy=(1.-c-k)/max(1.-k,1e-3); k*=u_gcr; cmy=mix(1.-c, cmy, u_gcr); return vec4(cmy,k); }
float ink(vec2 p, int ch){
  vec3 c=srcTop(p).rgb;
  if(u_mode==1){ vec4 q=cmyk(c); return ch==0?q.x:ch==1?q.y:ch==2?q.z:q.w; }
  if(u_mode==2) return ch==0?c.r:ch==1?c.g:c.b;
  float l=luma(c); return u_invert==1 ? l : 1.-l;
}
float screen(vec2 p, float ang, int ch, vec2 off, out vec3 dotCol){
  float cs=S(u_cell); mat2 R=rot(ang); vec2 q=R*(p+off)/cs; vec2 id=floor(q);
  float aa=max(u_soft*0.5, 1.2/cs); float cov=0.; dotCol=vec3(0.);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 cid=id+vec2(x,y); vec2 cw=transpose(R)*((cid+0.5)*cs)-off;
    float v=ink(cw,ch);
    vec2 f=(q-(cid+0.5))*2.;
    float c=spotCov(f,v,aa);
    if(c>cov){ cov=c; dotCol=srcTop(cw).rgb; }
  }
  return cov;
}
void main(){
  vec2 p=pxTop(); vec3 dc; float a=radians(u_angle); float mr=Sf(u_misreg);
  if(u_mode==0){ float c=screen(p,a,0,vec2(0),dc); outColor=overBg(u_paper,u_ink,c); return; }
  if(u_mode==3){ float c=screen(p,a,0,vec2(0),dc); outColor=overBg(u_paper,dc,c); return; }
  if(u_mode==4){ float c=screen(p,a,0,vec2(0),dc); float t=luma(dc); if(u_invert==1) t=1.-t;
    vec3 inkc = u_palMode==0 ? palStep(t) : palRamp(t); outColor=overBg(u_paper,inkc,c); return; }
  if(u_mode==1){
    float C=screen(p,radians(15.),0,vec2(mr,0.),dc), M=screen(p,radians(75.),1,vec2(-mr*0.5,mr*0.7),dc), Y=screen(p,0.,2,vec2(0.,-mr*0.6),dc), K=screen(p,radians(45.),3,vec2(0),dc);
    vec3 col=u_paper;
    col*=mix(vec3(1.),vec3(0.0,0.68,0.94),C); col*=mix(vec3(1.),vec3(0.93,0.0,0.55),M); col*=mix(vec3(1.),vec3(1.0,0.95,0.0),Y); col*=mix(vec3(1.),vec3(0.1),K);
    outColor=vec4(col, max(u_bgAlpha, max(max(C,M),max(Y,K)))); return;
  }
  float r=screen(p,radians(15.)+a,0,vec2(mr,0.),dc), g=screen(p,radians(75.)+a,1,vec2(-mr*.5,mr*.7),dc), b=screen(p,a,2,vec2(0.,-mr*.6),dc);
  outColor=vec4(r,g,b,1.);
}`),
});

defEffect({
  id: 'dots', name: 'Dot Grid', cat: 'Halftone', icon: 'dots', desc: 'Dots on a square or hex grid, sized or lit by brightness. LED walls, pegboards.',
  params: [
    { k: 'grid', l: 'Grid', t: 'seg', def: 'square', opts: [['square', 'Square'], ['hex', 'Hex']] },
    { k: 'shape', l: 'Shape', t: 'select', def: 'circle', opts: ['circle', 'square', 'diamond', 'rounded', 'plus'] },
    { k: 'cell', l: 'Cell size', t: 'range', min: 3, max: 80, step: 0.5, def: 12, unit: 'px' },
    { k: 'sizing', l: 'Dot size by', t: 'seg', def: 'bright', opts: [['bright', 'Brightness'], ['fixed', 'Fixed']] },
    { k: 'size', l: 'Max size', t: 'range', min: 0.1, max: 1.2, step: 0.01, def: 0.9 },
    { k: 'minsize', l: 'Min size', t: 'range', min: 0, max: 1, step: 0.01, def: 0.0 },
    { k: 'levels', l: 'Brightness steps', t: 'range', min: 0, max: 16, step: 1, def: 0, tip: '0 = continuous' },
    { k: 'color', l: 'Color', t: 'select', def: 'source', opts: [['source', 'Source'], ['mono', 'Single color'], ['palette', 'Palette ramp']] },
    { k: 'fg', l: 'Dot color', t: 'color', def: '#ffcf6b', show: (p) => p.color === 'mono' },
    { ...PALETTE_DEF(['#1b2333', '#d38f1d', '#ffcf6b']), show: (p) => p.color === 'palette' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
    { k: 'off', l: 'Unlit dots', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0.06 },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
    { k: 'invert', l: 'Invert', t: 'bool', def: false },
  ],
  frag: frag(`
uniform int u_grid,u_shape,u_sizing,u_color,u_invert; uniform float u_cell,u_size,u_minsize,u_levels,u_off,u_glow; uniform vec3 u_fg,u_bg;
float sd(vec2 f){ if(u_shape==0) return length(f); if(u_shape==1) return max(abs(f.x),abs(f.y)); if(u_shape==2) return (abs(f.x)+abs(f.y))*0.7071;
  if(u_shape==3){ vec2 q=abs(f)-0.35; return length(max(q,0.))+min(max(q.x,q.y),0.)+0.35-0.35*0.; } vec2 q=abs(f); return min(max(q.x*2.2,q.y),max(q.y*2.2,q.x)); }
void main(){
  float cs=S(u_cell); vec2 p=pxTop()/cs; vec2 f;
  if(u_grid==0){ f=fract(p)-0.5; }
  else { vec2 r=vec2(1.,1.732), h=r*0.5; vec2 a=mod(p,r)-h, b=mod(p-h,r)-h; f = dot(a,a)<dot(b,b) ? a : b; }
  vec2 c=(p-f)*cs; // cell center in px
  vec3 s=srcTop(c).rgb; float l=luma(s); if(u_invert==1) l=1.-l;
  if(u_levels>0.) l=floor(l*u_levels+0.5)/u_levels;
  float r = u_sizing==0 ? mix(u_minsize,u_size,l)*0.5 : u_size*0.5;
  float d=sd(f); float aa=1.2/cs;
  float m=smoothstep(r+aa, r-aa, d);
  float base=smoothstep(u_size*0.5+aa,u_size*0.5-aa,d);
  vec3 col = u_color==0 ? s : u_color==1 ? u_fg : palRamp(l);
  float lit = u_sizing==0 ? 1. : l;
  vec3 bgc = u_bg + base*u_off*(col*0.5+0.1);
  float cov = m*(u_sizing==0?1.:max(lit,0.));
  vec4 o = overBg(bgc, col*lit, cov);
  float gl = exp(-max(d-r,0.)*6.)*u_glow*0.6;
  o.rgb += col*lit*gl; o.a = max(o.a, clamp(gl*lit,0.,1.));
  outColor=vec4(clamp(o.rgb,0.,1.), o.a);
}`),
});

defEffect({
  id: 'stipple', name: 'Stipple', cat: 'Halftone', icon: 'stipple', desc: 'Jittered ink dots like pen stippling. Dense in shadows, sparse in light.',
  params: [
    { k: 'cell', l: 'Density', t: 'range', min: 2, max: 30, step: 0.1, def: 6, unit: 'px' },
    { k: 'size', l: 'Dot size', t: 'range', min: 0.2, max: 1.6, step: 0.01, def: 1 },
    { k: 'jitter', l: 'Jitter', t: 'range', min: 0, max: 1, step: 0.01, def: 0.9 },
    { k: 'gamma', l: 'Contrast', t: 'range', min: 0.3, max: 3, step: 0.01, def: 1.4 },
    { k: 'colors', l: 'Ink colors', t: 'seg', def: 'ink', opts: [['ink', 'Single ink'], ['palette', 'Palette']] },
    { k: 'ink', l: 'Ink', t: 'color', def: '#10131a', show: (p) => p.colors !== 'palette' },
    { ...PALETTE_DEF(['#1b1f3b', '#c2185b', '#f39c34']), show: (p) => p.colors === 'palette', tip: 'Darker dots take the darker palette colors.' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f2ede1' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
    { k: 'boil', l: 'Boil', t: 'bool', def: false, tip: 'Re-scatter dots every frame, like hand-drawn animation.' },
  ],
  animated: (p) => p.boil,
  uniforms: (p) => paletteUniforms(sortByLuma(p.pal && p.pal.length ? p.pal : ['#000000', '#ffffff'])),
  frag: frag(`
uniform float u_cell,u_size,u_jitter,u_gamma; uniform vec3 u_ink,u_paper; uniform int u_boil, u_colors;
void main(){
  float cs=S(u_cell); vec2 p=pxTop()/cs; vec2 id=floor(p); float cov=0.; vec3 inkc=u_ink;
  float fr=u_boil==1? floor(uPhase*24.) : 0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 c=id+vec2(x,y); vec2 h=hash22(c+uSeed*7.+fr*3.1);
    vec2 pos=c+0.5+(h-0.5)*u_jitter;
    float dark=pow(clamp(1.-luma(srcTop(pos*cs).rgb),0.,1.), u_gamma);
    float keep=step(hash12(c*1.7+fr+uSeed), smoothstep(0.03,0.6,dark));
    float r=u_size*mix(0.18,0.62,sqrt(dark))*mix(0.75,1.1,hash12(c+9.1));
    float d=length(p-pos);
    float cv=keep*smoothstep(r+1./cs, r-1./cs, d);
    if(cv>cov){ cov=cv; if(u_colors==1) inkc=palStep(1.-dark); }
  }
  outColor=overBg(u_paper,inkc,cov);
}`),
});
