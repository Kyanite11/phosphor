// ============================================================
// Mark & dot systems: Edge Marks and Dot Field
// ============================================================

const GLSL_MARK = `
// signed-ish coverage of a mark centered in a cell; f in [-0.5,0.5], s = size (0..1 of cell), w = stroke (cells)
float markCov(int kind, vec2 f, float s, float w, float aa){
  float d;
  if(kind==0){ vec2 q=abs(f); d=min(max(q.x-w*0.5, q.y-s*0.5), max(q.y-w*0.5, q.x-s*0.5)); }             // plus
  else if(kind==1){ vec2 q=abs(rot(0.785398)*f); d=min(max(q.x-w*0.5, q.y-s*0.5), max(q.y-w*0.5, q.x-s*0.5)); } // x
  else if(kind==2){ d=length(f)-s*0.5; }                                                               // dot
  else if(kind==3){ vec2 q=abs(f); d=max(q.x-s*0.5, q.y-w*0.5); }                                      // dash
  else if(kind==4){ d=abs(length(f)-s*0.4)-w*0.5; }                                                    // ring
  else if(kind==5){ vec2 q=abs(f)-s*0.5; d=max(q.x,q.y); }                                             // square
  else { vec2 q=abs(f); d=(q.x+q.y)*0.7071-s*0.5; }                                                    // diamond
  return smoothstep(aa, -aa, d);
}`;

defEffect({
  id: 'marks', name: 'Edge Marks', cat: 'Halftone', icon: 'plus', desc: 'A grid of crosses, dots or dashes that traces the edges in your image, or fills by tone. Lovely over photos.',
  params: [
    { k: 'mode', l: 'Marks follow', t: 'seg', def: 'edges', opts: [['edges', 'Edges'], ['tone', 'Tone'], ['scatter', 'Scatter']], tip: 'Edges: marks trace outlines. Tone: mark size follows brightness. Scatter: random dither of the brightness.' },
    { k: 'mark', l: 'Mark', t: 'select', def: 'plus', opts: [['plus', '+ Plus'], ['x', '× Cross'], ['dot', '• Dot'], ['dash', '– Dash'], ['ring', '○ Ring'], ['square', '■ Square'], ['diamond', '◆ Diamond']] },
    { k: 'spacing', l: 'Spacing', t: 'range', min: 4, max: 60, step: 0.5, def: 11, unit: 'px' },
    { k: 'size', l: 'Mark size', t: 'range', min: 0.1, max: 1.4, step: 0.01, def: 0.75 },
    { k: 'weight', l: 'Stroke', t: 'range', min: 0.3, max: 6, step: 0.05, def: 1.1, unit: 'px' },
    { k: 'gain', l: 'Sensitivity', t: 'range', min: 0.2, max: 4, step: 0.01, def: 1.4, tip: 'How readily marks appear. Higher = more marks.' },
    { k: 'contrast', l: 'Contrast', t: 'range', min: 0, max: 3, step: 0.01, def: 0.8 },
    { k: 'keep', l: 'Show image', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'How much of the original picture shows under the marks.' },
    { k: 'color', l: 'Mark color', t: 'color', def: '#f3feab' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b', show: (p) => p.keep < 1 },
    { k: 'twinkle', l: 'Twinkle', ...SPIN, def: 0, tip: 'Re-rolls scattered marks over time (Scatter mode) or pulses them (others).' },
  ],
  frag: frag(GLSL_MARK + `
uniform int u_mode, u_mark; uniform float u_spacing, u_size, u_weight, u_gain, u_contrast, u_keep, u_twinkle; uniform vec3 u_color, u_bg;
float L(vec2 p){ float l=luma(srcTop(p).rgb); return clamp((l-0.5)*(1.+u_contrast)+0.5,0.,1.); }
void main(){
  vec2 p=pxTop(); float sp=S(u_spacing); vec2 id=floor(p/sp), f=fract(p/sp)-0.5; vec2 c=(id+0.5)*sp;
  float v, sz=u_size;
  if(u_mode==0){
    float tl=L(c+vec2(-sp,-sp)), t=L(c+vec2(0,-sp)), tr=L(c+vec2(sp,-sp)), l=L(c-vec2(sp,0)), r=L(c+vec2(sp,0)), bl=L(c+vec2(-sp,sp)), b=L(c+vec2(0,sp)), br=L(c+vec2(sp,sp));
    float gx=tr+2.*r+br-tl-2.*l-bl, gy=bl+2.*b+br-tl-2.*t-tr; float e=length(vec2(gx,gy))*0.25*u_gain;
    v = step(0.34, e); sz *= clamp(0.45+e*0.8, 0., 1.2);
  } else if(u_mode==1){ v=1.; sz*=sqrt(1.-L(c)); }
  else { float fr=floor(uPhase*abs(u_twinkle)*8.); v=step(hash13(vec3(id,fr+uSeed)), (1.-L(c))*u_gain*0.6); }
  if(u_twinkle!=0. && u_mode!=2) sz*=0.75+0.25*sin(uPhase*TAU*u_twinkle+hash12(id)*TAU);
  float aa=0.9/sp;
  float m=v*markCov(u_mark, f, sz, max(Sf(u_weight),0.6)/sp, aa);
  vec3 base=mix(u_bg, srcTop(p).rgb, u_keep);
  outColor=vec4(mix(base, u_color, m),1.);
}`),
});

defEffect({
  id: 'dotfield', name: 'Dot Field', cat: 'Halftone', icon: 'dots', desc: 'Brand-style dot systems: grids, hex, radial and spiral layouts that pulse, ripple, sweep and reveal.',
  params: [
    { k: 'layout', l: 'Layout', t: 'select', def: 'radial', opts: [['grid', 'Square grid'], ['hex', 'Hex grid'], ['radial', 'Radial rings'], ['spiral', 'Spiral'], ['jitter', 'Scatter']] },
    { k: 'drive', l: 'Image drives', t: 'seg', def: 'size', opts: [['size', 'Dot size'], ['mask', 'Which dots'], ['none', 'Nothing']], tip: 'Dot size: brightness sets each dot\'s size (halftone). Which dots: dots only appear on the subject. Nothing: an even field.' },
    { k: 'spacing', l: 'Spacing', t: 'range', min: 4, max: 60, step: 0.5, def: 13, unit: 'px' },
    { k: 'size', l: 'Dot size', t: 'range', min: 0.1, max: 1.3, step: 0.01, def: 0.62 },
    { k: 'motion', l: 'Motion', t: 'select', def: 'ripple', opts: [['none', 'Still'], ['ripple', 'Ripple'], ['pulse', 'Pulse rings'], ['sweep', 'Radar sweep'], ['orbit', 'Orbit'], ['iris', 'Iris reveal'], ['wipe', 'Wipe'], ['twinkle', 'Twinkle'], ['breathe', 'Breathe']] },
    { k: 'speed', l: 'Speed', t: 'range', min: 1, max: 6, step: 1, def: 1, unit: '×', show: (p) => p.motion !== 'none' },
    { k: 'energy', l: 'Motion strength', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7, show: (p) => p.motion !== 'none' },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, adv: true },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5, adv: true },
    { k: 'organic', l: 'Organic', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15, tip: 'From machine-precise to hand-made: jitter and wobble per dot.' },
    { k: 'color', l: 'Color', t: 'select', def: 'palette', opts: [['palette', 'Palette by energy'], ['source', 'Image colors'], ['mono', 'Single color'], ['spark', 'Mono + sparks']] },
    { k: 'fg', l: 'Dot color', t: 'color', def: '#3dd68c', show: (p) => p.color === 'mono' || p.color === 'spark' },
    { k: 'spark', l: 'Spark color', t: 'color', def: '#ffcf6b', show: (p) => p.color === 'spark' },
    { ...PALETTE_DEF(['#0b3d2e', '#1f8a5b', '#3dd68c', '#d9ffe9']), show: (p) => p.color === 'palette' },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'vignette', l: 'Edge fade', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'bg', l: 'Background', t: 'color', def: '#06100c' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  animated: (p) => p.motion !== 'none',
  frag: frag(`
uniform int u_layout, u_drive, u_motion, u_color; uniform float u_cx, u_cy, u_spacing, u_size, u_speed, u_energy, u_organic, u_glow, u_vignette; uniform vec3 u_fg, u_spark, u_bg;
vec2 C; float R;
// candidate dot centers for the pixel (in px); returns count written to arr
void cands(vec2 p, float sp, out vec2 arr[9], out int n){
  n=0;
  if(u_layout==0||u_layout==4){ vec2 id=floor(p/sp); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=id+vec2(x,y); vec2 o=u_layout==4? (hash22(c+uSeed)-0.5)*0.8 : vec2(0); arr[n++]=(c+0.5+o)*sp; } return; }
  if(u_layout==1){ vec2 r=vec2(1.,1.732)*sp; vec2 h=r*0.5; vec2 a=mod(p,r)-h, b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 c0=p-g;
    arr[n++]=c0; arr[n++]=c0+vec2(sp,0.); arr[n++]=c0-vec2(sp,0.); arr[n++]=c0+vec2(sp*0.5,sp*0.866); arr[n++]=c0-vec2(sp*0.5,sp*0.866); arr[n++]=c0+vec2(-sp*0.5,sp*0.866); arr[n++]=c0+vec2(sp*0.5,-sp*0.866); return; }
  // radial rings / spiral: ring k has round(2πk) dots
  vec2 d=p-C; float r=length(d), a=atan(d.y,d.x); float k0=floor(r/sp+0.5);
  for(int dk=-1;dk<=1;dk++){ float k=max(k0+float(dk),0.); float m=max(1.,floor(TAU*k+0.5)); float off = u_layout==3 ? fract(k*0.618034)*TAU : 0.;
    float j=floor((a-off)/TAU*m+0.5); for(int dj=-1;dj<=1;dj++){ float aa=(j+float(dj))/m*TAU+off; arr[n++]=C+vec2(cos(aa),sin(aa))*k*sp; } }
}
float energy(vec2 c, float hsh){
  vec2 d=(c-C)/R; float r=length(d), a=atan(d.y,d.x); float t=uPhase*u_speed;
  if(u_motion==1) return 0.5+0.5*sin(r*14.-t*TAU);
  if(u_motion==2){ float e=0.; for(int i=0;i<3;i++){ float front=fract(t+float(i)/3.)*1.5; e=max(e, exp(-pow((r-front)*9.,2.))); } return e; }
  if(u_motion==3){ float s=fract((a/TAU+0.5)-t); return pow(1.-s, 5.); }
  if(u_motion==4){ float s=fract((a/TAU+0.5)-t); return 0.5+0.5*cos(s*TAU); }
  if(u_motion==5){ float front=fract(t)*1.6; return smoothstep(front, front-0.25, r); }
  if(u_motion==6){ float x=c.x/uRes.x; float front=fract(t)*1.4-0.2; return smoothstep(front+0.12, front, x)*0.6 + exp(-pow((x-front)*18.,2.)); }
  if(u_motion==7) return pow(0.5+0.5*sin(t*TAU*2.+hsh*TAU), 6.);
  if(u_motion==8) return 0.5+0.5*sin(t*TAU);
  return 0.;
}
void main(){
  vec2 p=pxTop(); float sp=S(u_spacing); C=vec2(u_cx,u_cy)*uRes; R=length(uRes)*0.5;
  vec2 arr[9]; int n; cands(p,sp,arr,n);
  float best=0.; vec3 col=u_bg; float glowAcc=0.; vec3 glowCol=vec3(0);
  for(int i=0;i<9;i++){ if(i>=n) break; vec2 c=arr[i]; float hsh=hash12(floor(c*7.13)+uSeed);
    c += (vec2(hash12(c+1.3),hash12(c+7.1))-0.5)*sp*0.6*u_organic + u_organic*sp*0.15*vec2(sin(uPhase*TAU+hsh*TAU), cos(uPhase*TAU+hsh*9.));
    vec3 s=srcTop(c).rgb; float l=luma(s);
    if(u_drive==1 && l<0.12) continue;
    float e = u_motion==0 ? 0. : energy(c,hsh)*u_energy;
    float base = u_drive==0 ? sqrt(clamp(l,0.,1.)) : 1.;
    float vig = 1.-u_vignette*smoothstep(0.3,1.,length((c-C)/R)*1.15);
    float rad = sp*0.5*u_size*clamp(base*(0.55+0.45*vig)*(1.-0.35*u_energy+e*0.9),0.,1.6)*mix(1.,0.7+0.6*hsh,u_organic);
    float d=length(p-c);
    float m=smoothstep(rad+0.8, rad-0.8, d);
    float lit = clamp((0.35+0.65*base)*vig*(0.45+e*0.9+(u_motion==0?0.55:0.)), 0., 1.3);
    vec3 dc;
    if(u_color==0) dc=palRamp(clamp(lit*0.85,0.,1.));
    else if(u_color==1) dc=s*(0.6+e*0.8);
    else if(u_color==2) dc=u_fg*lit;
    else dc = (hsh>0.9 ? u_spark : u_fg)*lit;
    if(m>best){ best=m; col=dc; }
    float g=exp(-max(d-rad,0.)/(sp*0.35))*u_glow*(0.3+e); glowAcc+=g; glowCol+=dc*g;
  }
  vec4 r = overBg(u_bg, clamp(col,0.,1.), best);
  r.rgb += glowCol*0.35; r.a = max(r.a, clamp(glowAcc*0.25,0.,1.));
  outColor=vec4(clamp(r.rgb,0.,1.), r.a);
}`),
});
