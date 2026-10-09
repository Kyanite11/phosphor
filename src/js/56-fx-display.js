// ============================================================
// Display, Distort and Finish families
// ============================================================

defEffect({
  id: 'crt', name: 'CRT Monitor', cat: 'Display', icon: 'crt', desc: 'Curved glass, scanlines, phosphor masks, glow and flicker.',
  params: [
    { k: 'curve', l: 'Curvature', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.12 },
    { k: 'scan', l: 'Scanlines', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'lines', l: 'Line pitch', t: 'range', min: 1.5, max: 16, step: 0.1, def: 3, unit: 'px' },
    { k: 'mask', l: 'Mask', t: 'select', def: 'aperture', opts: [['none', 'None'], ['aperture', 'Aperture grille'], ['shadow', 'Shadow mask'], ['slot', 'Slot mask']] },
    { k: 'maskAmt', l: 'Mask strength', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, show: (p) => p.mask !== 'none' },
    { k: 'maskSize', l: 'Mask size', t: 'range', min: 1, max: 8, step: 0.1, def: 1.5, unit: 'px', show: (p) => p.mask !== 'none' },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'chroma', l: 'Convergence', t: 'range', min: 0, max: 6, step: 0.05, def: 0.8, unit: 'px' },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0.5, max: 2, step: 0.01, def: 1.25 },
    { k: 'vignette', l: 'Vignette', t: 'range', min: 0, max: 1, step: 0.01, def: 0.45 },
    { k: 'corner', l: 'Corner radius', t: 'range', min: 0, max: 0.2, step: 0.005, def: 0.04 },
    { k: 'flicker', l: 'Flicker', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15 },
    { k: 'roll', l: 'Rolling bar', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'noise', l: 'Static', t: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { k: 'bezel', l: 'Bezel', t: 'color', def: '#000000' },
  ],
  animated: (p) => p.flicker > 0 || p.roll > 0 || p.noise > 0,
  frag: frag(`uniform float u_curve,u_scan,u_lines,u_maskAmt,u_maskSize,u_glow,u_chroma,u_bright,u_vignette,u_corner,u_flicker,u_roll,u_noise; uniform int u_mask; uniform vec3 u_bezel;
vec3 tap(vec2 uv){ vec2 ca=(uv-0.5)*u_chroma*uScale/uRes*2.; return vec3(texture(uSrc,uv+ca).r, texture(uSrc,uv).g, texture(uSrc,uv-ca).b); }
void main(){
  vec2 c=vUv*2.-1.; c*=1.+u_curve*vec2(c.y*c.y,c.x*c.x); vec2 uv=c*0.5+0.5;
  vec2 q=abs(c)-1.+u_corner*2.; float outside=length(max(q,0.))-u_corner*2.;
  if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.||outside>0.){ outColor=vec4(u_bezel,1.); return; }
  vec3 col=tap(uv);
  if(u_glow>0.){ vec3 g=vec3(0); vec2 e=3.5*uScale/uRes; for(int i=0;i<8;i++){ float a=float(i)*0.785; g+=texture(uSrc,uv+vec2(cos(a),sin(a))*e*2.5).rgb + texture(uSrc,uv+vec2(cos(a+0.4),sin(a+0.4))*e*6.).rgb; } col+=g/16.*u_glow; }
  float py=uv.y*uRes.y/S(u_lines);
  float l=luma(col);
  float beam=0.5+0.5*cos(fract(py)*TAU);
  col*=mix(1., mix(beam, 1., l*0.6)*1.35, u_scan);
  if(u_mask>0){ float ms=S(u_maskSize); vec2 mp=gl_FragCoord.xy/ms; vec3 m=vec3(1.);
    if(u_mask==1){ int k=int(mod(mp.x,3.)); m=vec3(k==0?1.:0.25, k==1?1.:0.25, k==2?1.:0.25); }
    else if(u_mask==2){ float o=mod(floor(mp.y),2.)*1.5; int k=int(mod(mp.x+o,3.)); m=vec3(k==0?1.:0.25, k==1?1.:0.25, k==2?1.:0.25); }
    else { int k=int(mod(mp.x,3.)); float row=step(0.5,fract((mp.y+ (mod(floor(mp.x/3.),2.)*1.5))/3.)); m=vec3(k==0?1.:0.25, k==1?1.:0.25, k==2?1.:0.25)*mix(0.55,1.,row); }
    col*=mix(vec3(1.), m*1.4, u_maskAmt); }
  float f=floor(uPhase*60.);
  col*=1.-u_flicker*0.12*hash12(vec2(f,2.));
  float rb=fract(uv.y*0.7-uPhase*2.); col*=1.+u_roll*0.12*smoothstep(0.85,1.,rb);
  col+= (hash12(gl_FragCoord.xy+f*13.)-0.5)*u_noise*0.3;
  float v=1.-u_vignette*dot(c*0.7,c*0.7); col*=v*u_bright;
  outColor=vec4(clamp(col,0.,1.),1.);
}`),
});

defEffect({
  id: 'scanlines', name: 'Scanlines', cat: 'Display', icon: 'scan', desc: 'Horizontal or vertical lines, optionally scrolling.',
  params: [
    { k: 'pitch', l: 'Pitch', t: 'range', min: 1, max: 40, step: 0.1, def: 4, unit: 'px' },
    { k: 'amount', l: 'Darkness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'sharp', l: 'Hardness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'vertical', l: 'Vertical', t: 'bool', def: false },
    { k: 'speed', l: 'Scroll', ...SPIN, def: 0 },
  ],
  frag: frag(`uniform float u_pitch,u_amount,u_sharp,u_speed; uniform int u_vertical;
void main(){ vec4 s=texture(uSrc,vUv); float x=(u_vertical==1?gl_FragCoord.x:gl_FragCoord.y)/S(u_pitch) + uPhase*u_speed;
  float w=0.5+0.5*cos(fract(x)*TAU); w=mix(w, step(0.5,w), u_sharp);
  outColor=vec4(s.rgb*(1.-u_amount*(1.-w)), s.a); }`),
});

defEffect({
  id: 'lcd', name: 'LCD Grid', cat: 'Display', icon: 'grid', desc: 'Visible pixel grid with RGB subpixels. Handheld screens, jumbotrons.',
  params: [
    { k: 'size', l: 'Pixel size', t: 'range', min: 3, max: 48, step: 0.5, def: 8, unit: 'px' },
    { k: 'gap', l: 'Grid gap', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0.14 },
    { k: 'sub', l: 'Subpixels', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7 },
    { k: 'ghost', l: 'Backlight', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0.05 },
    { k: 'bg', l: 'Grid color', t: 'color', def: '#05070b' },
  ],
  frag: frag(`uniform float u_size,u_gap,u_sub,u_ghost; uniform vec3 u_bg;
void main(){ float cs=S(u_size); vec2 p=pxTop()/cs; vec2 f=fract(p); vec3 c=srcTop((floor(p)+0.5)*cs).rgb;
  float k=floor(f.x*3.); vec3 sp=vec3(k==0.?1.:0., k==1.?1.:0., k==2.?1.:0.); vec3 o=mix(c, c*sp*3., u_sub*0.85);
  float g=step(u_gap*0.5,f.x)*step(f.x,1.-u_gap*0.5)*step(u_gap*0.5,f.y)*step(f.y,1.-u_gap*0.5);
  outColor=vec4(mix(u_bg + c*u_ghost, o, g),1.); }`),
});

defEffect({
  id: 'trails', name: 'Phosphor Trails', cat: 'Display', icon: 'trail', desc: 'Light persists and decays: echoes, ghosting, light painting.',
  params: [
    { k: 'decay', l: 'Persistence', t: 'range', min: 0, max: 0.99, step: 0.005, def: 0.86 },
    { k: 'mode', l: 'Mode', t: 'seg', def: 'max', opts: [['max', 'Lighten'], ['mix', 'Blend']] },
    { k: 'tint', l: 'Trail tint', t: 'color', def: '#ffcf6b' },
    { k: 'tintAmt', l: 'Tint amount', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'drift', l: 'Drift', t: 'range', min: -4, max: 4, step: 0.05, def: 0, unit: 'px' },
    { k: 'zoom', l: 'Zoom feedback', t: 'range', min: -0.02, max: 0.02, step: 0.0005, def: 0 },
  ],
  animated: () => true,
  run(ctx, p, input) {
    const prev = ctx.persistent('trail:' + (ctx.layer?.id || 'x'));
    const out = ctx.pass('fx:trails', FRAG_TRAILS, { uPrev: prev, uFresh: prev.fresh ? 1 : 0, ...paramUniforms(EFFECTS.trails, p) }, input);
    ctx.G.draw(ctx.G.program('__copy', FRAG_COPY), { uSrc: out }, prev);
    prev.fresh = false;
    return out;
  },
});
const FRAG_TRAILS = frag(`uniform sampler2D uPrev; uniform int uFresh, u_mode; uniform float u_decay,u_tintAmt,u_drift,u_zoom; uniform vec3 u_tint;
void main(){ vec4 c=texture(uSrc,vUv); vec2 uv=(vUv-0.5)*(1.-u_zoom)+0.5 - vec2(0., u_drift*uScale/uRes.y);
  vec3 pv=texture(uPrev,uv).rgb*u_decay; pv=mix(pv, pv*u_tint*1.6, u_tintAmt*0.15);
  vec3 o = uFresh==1 ? c.rgb : (u_mode==0 ? max(c.rgb, pv) : mix(c.rgb, pv, u_decay));
  outColor=vec4(o,c.a); }`);

defEffect({
  id: 'hologram', name: 'Hologram', cat: 'Display', icon: 'holo', desc: 'Flickering projected light with sweeping scan bands.',
  params: [
    { k: 'color', l: 'Light', t: 'color', def: '#6ff3ff' },
    { k: 'lines', l: 'Line density', t: 'range', min: 40, max: 800, step: 1, def: 260 },
    { k: 'band', l: 'Scan band', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'flicker', l: 'Flicker', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'glitch', l: 'Glitch', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'edge', l: 'Edge glow', t: 'range', min: 0, max: 2, step: 0.01, def: 0.8 },
  ],
  animated: () => true,
  frag: frag(`uniform vec3 u_color; uniform float u_lines,u_band,u_flicker,u_glitch,u_edge;
void main(){ vec2 uv=vUv; float f=floor(uPhase*48.); float y=1.-uv.y;
  float g=step(1.-u_glitch*0.15, hash12(vec2(floor(y*40.),f))); uv.x+=g*(hash12(vec2(y,f))-0.5)*0.05;
  vec3 s=texture(uSrc,uv).rgb; float l=luma(s);
  vec2 e=1.5/uRes; float ed=abs(l-luma(texture(uSrc,uv+vec2(e.x,0)).rgb))+abs(l-luma(texture(uSrc,uv+vec2(0,e.y)).rgb));
  float sl=0.65+0.35*sin(y*u_lines*PI*2.-uPhase*TAU*4.);
  float band=smoothstep(0.08,0.,abs(fract(y-uPhase*2.)-0.5)-0.4)*u_band;
  float fl=1.-u_flicker*0.4*hash12(vec2(f,3.));
  vec3 c=u_color*(l*1.2*sl+band*0.4+ed*u_edge*4.)*fl;
  c=vec3(texture(uSrc,uv+vec2(0.002,0)).r*0.2, 0.,0.)+c;
  outColor=vec4(clamp(c,0.,1.),1.); }`),
});

// ---- Distort ----
const DISTORT = (body, extra = '') => frag(extra + `
vec2 distort(vec2 p);
void main(){ vec2 p=pxTop(); vec2 q=distort(p); vec2 uv=uvFromTop(q);
  if(u_edge==0){ uv=clamp(uv,0.,1.); } else if(u_edge==1){ uv=fract(uv); } else { uv=1.-abs(mod(uv,2.)-1.); }
  outColor=texture(uSrc,uv); }
` + body);
const EDGE_PARAM = { k: 'edge', l: 'Edges', t: 'seg', def: 'mirror', opts: [['clamp', 'Clamp'], ['repeat', 'Repeat'], ['mirror', 'Mirror']] };

defEffect({
  id: 'ripple', name: 'Ripple', cat: 'Distort', icon: 'ripple', desc: 'Water ripples spreading from a point.',
  params: [
    { k: 'amp', l: 'Amplitude', t: 'range', min: 0, max: 60, step: 0.1, def: 10, unit: 'px' },
    { k: 'wl', l: 'Wavelength', t: 'range', min: 4, max: 400, step: 1, def: 60, unit: 'px' },
    { k: 'decay', l: 'Falloff', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'speed', l: 'Speed', ...SPIN, def: 2 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 c=vec2(u_cx,u_cy)*uRes; vec2 d=p-c; float r=length(d); float w=S(u_wl);
  float a=sin(r/w*TAU - uPhase*TAU*u_speed)*Sf(u_amp)*exp(-u_decay*r/max(uRes.x,uRes.y)*4.); return p + (r>0.?d/r:vec2(0))*a; }`, 'uniform float u_amp,u_wl,u_decay,u_cx,u_cy,u_speed; uniform int u_edge;'),
});

defEffect({
  id: 'twirl', name: 'Twirl', cat: 'Distort', icon: 'twirl', desc: 'Swirl the image around its center.',
  params: [
    { k: 'angle', l: 'Angle', t: 'range', min: -720, max: 720, step: 1, def: 180, unit: '°' },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.05, max: 1.5, step: 0.01, def: 0.6 },
    { k: 'cx', l: 'Center X', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'cy', l: 'Center Y', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'spin', l: 'Animate', ...SPIN, def: 0 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 c=vec2(u_cx,u_cy)*uRes; vec2 d=p-c; float R=u_radius*min(uRes.x,uRes.y); float r=length(d);
  float t=clamp(1.-r/R,0.,1.); float a=radians(u_angle)*t*t*(u_spin!=0.?sin(uPhase*TAU*u_spin):1.); return c+rot(a)*d; }`, 'uniform float u_angle,u_radius,u_cx,u_cy,u_spin; uniform int u_edge;'),
});

defEffect({
  id: 'kaleido', name: 'Kaleidoscope', cat: 'Distort', icon: 'kaleido', desc: 'Mirror segments around the center.',
  params: [
    { k: 'segments', l: 'Segments', t: 'range', min: 2, max: 24, step: 1, def: 6 },
    { k: 'zoom', l: 'Zoom', t: 'range', min: 0.2, max: 4, step: 0.01, def: 1 },
    { k: 'angle', l: 'Rotation', t: 'range', min: 0, max: 360, step: 1, def: 0, unit: '°' },
    { k: 'spin', l: 'Spin', ...SPIN, def: 0 },
    { k: 'ox', l: 'Sample X', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    { k: 'oy', l: 'Sample Y', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 c=uRes*0.5; vec2 d=(p-c)/u_zoom; float r=length(d); float a=atan(d.y,d.x)+radians(u_angle)+uPhase*TAU*u_spin;
  float seg=TAU/u_segments; a=mod(a,seg); a=abs(a-seg*0.5); return c+vec2(cos(a),sin(a))*r+vec2(u_ox,u_oy)*uRes; }`, 'uniform float u_segments,u_zoom,u_angle,u_spin,u_ox,u_oy; uniform int u_edge;'),
});

defEffect({
  id: 'mirror', name: 'Mirror', cat: 'Distort', icon: 'mirror', desc: 'Symmetry: left/right, top/bottom or quad.',
  params: [
    { k: 'mode', l: 'Mode', t: 'select', def: 'horizontal', opts: [['horizontal', 'Left → right'], ['horizontal-r', 'Right → left'], ['vertical', 'Top → bottom'], ['vertical-r', 'Bottom → top'], ['quad', 'Quad']] },
    { k: 'offset', l: 'Axis', t: 'range', min: 0.1, max: 0.9, step: 0.01, def: 0.5 },
  ],
  frag: frag(`uniform int u_mode; uniform float u_offset;
void main(){ vec2 uv=vUv; float o=u_offset; float x=uv.x, y=1.-uv.y;
  if(u_mode==0||u_mode==4){ if(x>o) x=o-(x-o); }
  if(u_mode==1){ if(x<o) x=o+(o-x); }
  if(u_mode==2||u_mode==4){ if(y>o) y=o-(y-o); }
  if(u_mode==3){ if(y<o) y=o+(o-y); }
  outColor=texture(uSrc, clamp(vec2(x,1.-y),0.,1.)); }`),
});

defEffect({
  id: 'lens', name: 'Lens', cat: 'Distort', icon: 'lens', desc: 'Barrel, pincushion and fisheye distortion.',
  params: [
    { k: 'amount', l: 'Distortion', t: 'range', min: -1, max: 1, step: 0.01, def: 0.35 },
    { k: 'zoom', l: 'Zoom', t: 'range', min: 0.5, max: 2, step: 0.01, def: 1 },
    { k: 'pulse', l: 'Pulse', ...SPIN, def: 0 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 c=uRes*0.5; vec2 d=(p-c)/(0.5*min(uRes.x,uRes.y)); float k=u_amount*(u_pulse!=0.?0.5+0.5*sin(uPhase*TAU*u_pulse):1.);
  d*= (1.+k*dot(d,d)*0.35)/u_zoom; return c+d*0.5*min(uRes.x,uRes.y); }`, 'uniform float u_amount,u_zoom,u_pulse; uniform int u_edge;'),
});

defEffect({
  id: 'polar', name: 'Polar Warp', cat: 'Distort', icon: 'polar', desc: 'Wrap the image into a circle, or unwrap it into a strip.',
  params: [
    { k: 'mode', l: 'Mode', t: 'seg', def: 'to', opts: [['to', 'Rect → polar'], ['from', 'Polar → rect']] },
    { k: 'spin', l: 'Spin', ...SPIN, def: 0 },
    { k: 'zoom', l: 'Zoom', t: 'range', min: 0.2, max: 3, step: 0.01, def: 1 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 c=uRes*0.5; if(u_mode==0){ vec2 d=(p-c)/(0.5*min(uRes.x,uRes.y)); float a=fract(atan(d.y,d.x)/TAU+0.5+uPhase*u_spin); float r=length(d)/u_zoom; return vec2(a, r)*uRes; }
  vec2 u=p/uRes; float a=(u.x-uPhase*u_spin)*TAU; float r=u.y*u_zoom*0.5*min(uRes.x,uRes.y); return c+vec2(cos(a),sin(a))*r; }`, 'uniform int u_mode; uniform float u_spin,u_zoom; uniform int u_edge;'),
});

defEffect({
  id: 'tile', name: 'Tile', cat: 'Distort', icon: 'tile', desc: 'Repeat the image in a grid, with offsets and mirroring.',
  params: [
    { k: 'count', l: 'Tiles', t: 'range', min: 1, max: 16, step: 1, def: 3 },
    { k: 'mirror', l: 'Mirror tiles', t: 'bool', def: true },
    { k: 'offset', l: 'Row offset', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'scrollX', l: 'Scroll X', ...SPIN, def: 0 },
    { k: 'scrollY', l: 'Scroll Y', ...SPIN, def: 0 },
  ],
  frag: frag(`uniform float u_count,u_offset,u_scrollX,u_scrollY; uniform int u_mirror;
void main(){ vec2 uv=vec2(vUv.x, 1.-vUv.y)*u_count + vec2(uPhase*u_scrollX, uPhase*u_scrollY)*u_count; uv.x+=floor(uv.y)*u_offset;
  vec2 f = u_mirror==1 ? 1.-abs(mod(uv,2.)-1.) : fract(uv); outColor=texture(uSrc, vec2(f.x, 1.-f.y)); }`),
});

defEffect({
  id: 'warp', name: 'Noise Warp', cat: 'Distort', icon: 'noise', desc: 'Liquid displacement driven by fractal noise.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 200, step: 0.5, def: 30, unit: 'px' },
    { k: 'scale', l: 'Scale', t: 'range', min: 0.2, max: 12, step: 0.01, def: 2.5 },
    { k: 'detail', l: 'Detail', t: 'range', min: 1, max: 6, step: 1, def: 3 },
    { k: 'speed', l: 'Flow', t: 'range', min: 0, max: 3, step: 0.01, def: 0.6 },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 u=p/min(uRes.x,uRes.y)*u_scale; vec3 q=vec3(u,uSeed)+loopOff(u_speed); int o=int(u_detail);
  return p+vec2(fbm(q,o,2.,.5), fbm(q+vec3(5.2,1.3,7.),o,2.,.5))*Sf(u_amount); }`, 'uniform float u_amount,u_scale,u_detail,u_speed; uniform int u_edge;'),
});

defEffect({
  id: 'wave', name: 'Wave', cat: 'Distort', icon: 'wave', desc: 'Sine-wave displacement along X, Y or both.',
  params: [
    { k: 'ampX', l: 'Amplitude X', t: 'range', min: 0, max: 100, step: 0.5, def: 12, unit: 'px' },
    { k: 'ampY', l: 'Amplitude Y', t: 'range', min: 0, max: 100, step: 0.5, def: 0, unit: 'px' },
    { k: 'freq', l: 'Frequency', t: 'range', min: 0.1, max: 40, step: 0.1, def: 6 },
    { k: 'speed', l: 'Speed', ...SPIN, def: 1 },
    { k: 'scan', l: 'Scanline wobble', t: 'bool', def: false, tip: 'Displace each row independently, like bad reception.' },
    EDGE_PARAM,
  ],
  frag: DISTORT(`vec2 distort(vec2 p){ vec2 u=p/uRes; float t=uPhase*TAU*u_speed; float ry=u_scan==1? floor(p.y/S(2.)) : 0.;
  float wx=u_scan==1 ? sin(ry*0.37+t)*0.6+sin(ry*1.31-t*2.)*0.4 : sin(u.y*u_freq*TAU*0.25+t);
  return p+vec2(Sf(u_ampX)*wx, Sf(u_ampY)*sin(u.x*u_freq*TAU*0.25+t)); }`, 'uniform float u_ampX,u_ampY,u_freq,u_speed; uniform int u_scan; uniform int u_edge;'),
});

defEffect({
  id: 'shake', name: 'Camera Shake', cat: 'Distort', icon: 'shake', desc: 'Handheld jitter, zoom punches and rotation shake.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 60, step: 0.5, def: 10, unit: 'px' },
    { k: 'rotate', l: 'Rotation', t: 'range', min: 0, max: 10, step: 0.1, def: 1, unit: '°' },
    { k: 'zoom', l: 'Zoom punch', t: 'range', min: 0, max: 0.3, step: 0.005, def: 0.04 },
    { k: 'rate', l: 'Shakes per loop', t: 'range', min: 1, max: 60, step: 1, def: 16 },
    { k: 'smooth', l: 'Smoothness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    EDGE_PARAM,
  ],
  animated: () => true,
  frag: DISTORT(`vec2 sh(float t){ float i=floor(t), f=fract(t); f=mix(step(0.5,f), f*f*(3.-2.*f), u_smooth); return mix(hash22(vec2(i,uSeed)), hash22(vec2(i+1.,uSeed)), f)-0.5; }
vec2 distort(vec2 p){ float t=uPhase*u_rate; float n=mod(u_rate,1e9); vec2 o=sh(mod(t,u_rate))*2.*Sf(u_amount); float r=radians(u_rotate)*sh(mod(t+7.3,u_rate)).x*2.;
  float z=1.-u_zoom*max(sh(mod(t+3.1,u_rate)).y*2.,0.); vec2 c=uRes*0.5; return c+rot(r)*(p-c)*z+o; }`, 'uniform float u_amount,u_rotate,u_zoom,u_rate,u_smooth; uniform int u_edge;'),
});

// ---- Finish ----
defEffect({
  id: 'grain', name: 'Film Grain', cat: 'Finish', icon: 'grain', desc: 'Organic luminance grain, animated or frozen.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'size', l: 'Grain size', t: 'range', min: 0.5, max: 6, step: 0.05, def: 1.4, unit: 'px' },
    { k: 'color', l: 'Color grain', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15 },
    { k: 'shadows', l: 'Shadow bias', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'animate', l: 'Animate', t: 'bool', def: true },
  ],
  animated: (p) => p.animate,
  frag: frag(`uniform float u_amount,u_size,u_color,u_shadows; uniform int u_animate;
void main(){ vec4 s=texture(uSrc,vUv); vec2 p=gl_FragCoord.xy/S(u_size); float f=u_animate==1?floor(uPhase*48.):0.;
  vec3 n=vec3(gnoise(vec3(p,f*7.1+uSeed)), gnoise(vec3(p+11.,f*7.1)), gnoise(vec3(p+23.,f*7.1)));
  float g=n.x; vec3 gc=mix(vec3(g), n, u_color);
  float l=luma(s.rgb); float w=mix(1., 1.4-l, u_shadows);
  outColor=vec4(clamp(s.rgb+gc*u_amount*0.35*w,0.,1.),s.a); }`),
});

defEffect({
  id: 'vignette', name: 'Vignette', cat: 'Finish', icon: 'vignette', desc: 'Darken or tint the edges of the frame.',
  params: [
    { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'size', l: 'Size', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.65 },
    { k: 'soft', l: 'Softness', t: 'range', min: 0.01, max: 1, step: 0.01, def: 0.5 },
    { k: 'round', l: 'Roundness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'color', l: 'Color', t: 'color', def: '#000000' },
  ],
  frag: frag(`uniform float u_amount,u_size,u_soft,u_round; uniform vec3 u_color;
void main(){ vec4 s=texture(uSrc,vUv); vec2 d=(vUv-0.5)*2.; d.x*=mix(1., uRes.x/uRes.y, u_round); float r=length(d)/mix(1.,max(uRes.x/uRes.y,1.),u_round);
  float v=smoothstep(u_size, u_size+u_soft, r); outColor=vec4(mix(s.rgb,u_color,v*u_amount),s.a); }`),
});

defEffect({
  id: 'leak', name: 'Light Leak', cat: 'Finish', icon: 'leak', desc: 'Warm film-burn glows drifting across the frame.',
  params: [
    { k: 'color1', l: 'Color A', t: 'color', def: '#ff9f43' },
    { k: 'color2', l: 'Color B', t: 'color', def: '#ff2a6d' },
    { k: 'amount', l: 'Intensity', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.6 },
    { k: 'size', l: 'Size', t: 'range', min: 0.1, max: 1.5, step: 0.01, def: 0.6 },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1 },
  ],
  frag: frag(`uniform vec3 u_color1,u_color2; uniform float u_amount,u_size,u_speed;
void main(){ vec4 s=texture(uSrc,vUv); vec2 p=vUv; float t=uPhase*TAU*u_speed;
  vec2 a=vec2(0.9+0.15*sin(t), 0.8+0.2*cos(t*1.)), b=vec2(0.1+0.2*cos(t+1.), 0.2+0.15*sin(t*2.));
  float ga=exp(-pow(length(p-a)/u_size,2.)*2.5), gb=exp(-pow(length(p-b)/u_size,2.)*3.);
  vec3 l=(u_color1*ga+u_color2*gb)*u_amount; outColor=vec4(1.-(1.-s.rgb)*(1.-clamp(l,0.,1.)), s.a); }`),
});

defEffect({
  id: 'hud', name: 'HUD Overlay', cat: 'Finish', icon: 'hud', desc: 'Augmented-reality frame: brackets, crosshair, ticks and scan sweep.',
  params: [
    { k: 'color', l: 'Color', t: 'color', def: '#f0b03f' },
    { k: 'opacity', l: 'Opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 0.85 },
    { k: 'margin', l: 'Margin', t: 'range', min: 0, max: 0.2, step: 0.005, def: 0.05 },
    { k: 'brackets', l: 'Corner brackets', t: 'bool', def: true },
    { k: 'cross', l: 'Crosshair', t: 'bool', def: true },
    { k: 'ticks', l: 'Edge ticks', t: 'bool', def: true },
    { k: 'grid', l: 'Grid', t: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { k: 'sweep', l: 'Scan sweep', ...SPIN, def: 1 },
    { k: 'weight', l: 'Line weight', t: 'range', min: 0.5, max: 6, step: 0.1, def: 1.5, unit: 'px' },
  ],
  frag: frag(`uniform vec3 u_color; uniform float u_opacity,u_margin,u_grid,u_sweep,u_weight; uniform int u_brackets,u_cross,u_ticks;
float ln(float d, float w){ return 1.-smoothstep(w*0.5-0.5, w*0.5+0.5, d); }
void main(){ vec4 s=texture(uSrc,vUv); vec2 p=pxTop(); vec2 R=uRes; float m=u_margin*min(R.x,R.y); float w=u_weight*uScale; float a=0.;
  vec2 lo=vec2(m), hi=R-m; vec2 d=min(p-lo, hi-p); float L=min(R.x,R.y)*0.08;
  if(u_brackets==1){ vec2 q=abs(p-R*0.5)-(R*0.5-m); vec2 c=R*0.5-m; vec2 ap=abs(p-R*0.5);
    bool nearCorner = ap.x>c.x-L && ap.y>c.y-L; if(nearCorner){ a=max(a, ln(abs(ap.x-c.x),w)*step(ap.y,c.y)); a=max(a, ln(abs(ap.y-c.y),w)*step(ap.x,c.x)); } }
  if(u_cross==1){ vec2 q=abs(p-R*0.5); float cl=L*0.5; a=max(a, ln(q.y,w)*step(q.x,cl)*step(cl*0.3,q.x)); a=max(a, ln(q.x,w)*step(q.y,cl)*step(cl*0.3,q.y)); a=max(a, ln(abs(length(p-R*0.5)-cl*0.18),w)); }
  if(u_ticks==1){ float sp=min(R.x,R.y)*0.025; float tx=ln(abs(mod(p.x-R.x*0.5+sp*0.5,sp)-sp*0.5),w)*step(abs(p.y-lo.y+ m*0.0),L*0.12)*step(lo.x+L,p.x)*step(p.x,hi.x-L);
    float ty=ln(abs(mod(p.y-R.y*0.5+sp*0.5,sp)-sp*0.5),w)*step(abs(p.x-lo.x),L*0.12)*step(lo.y+L,p.y)*step(p.y,hi.y-L); a=max(a,max(tx,ty)); }
  if(u_grid>0.){ float gs=min(R.x,R.y)/12.; vec2 g=abs(mod(p-R*0.5+gs*0.5,gs)-gs*0.5); a=max(a, ln(min(g.x,g.y),w*0.7)*u_grid*step(lo.x,p.x)*step(p.x,hi.x)*step(lo.y,p.y)*step(p.y,hi.y)); }
  if(u_sweep!=0.){ float y=lo.y+fract(uPhase*u_sweep)*(hi.y-lo.y); float sw=exp(-max(y-p.y,0.)/(R.y*0.03))*step(p.y,y)*step(lo.x,p.x)*step(p.x,hi.x)*step(lo.y,p.y); a=max(a, sw*0.25); a=max(a, ln(abs(p.y-y),w)*step(lo.x,p.x)*step(p.x,hi.x)*0.8); }
  outColor=vec4(mix(s.rgb, u_color, clamp(a*u_opacity,0.,1.)), s.a); }`),
});

defEffect({
  id: 'letterbox', name: 'Letterbox', cat: 'Finish', icon: 'letterbox', desc: 'Cinematic bars to any aspect ratio.',
  params: [
    { k: 'aspect', l: 'Aspect', t: 'select', def: '2.39', opts: [['2.39', '2.39:1 Scope'], ['2', '2:1'], ['1.85', '1.85:1'], ['1.78', '16:9'], ['1.33', '4:3'], ['1', '1:1']] },
    { k: 'color', l: 'Bar color', t: 'color', def: '#000000' },
  ],
  uniforms: (p) => ({ uAspect: parseFloat(p.aspect) }),
  frag: frag(`uniform float uAspect; uniform vec3 u_color;
void main(){ vec4 s=texture(uSrc,vUv); float a=uRes.x/uRes.y; float m=0.;
  if(a<uAspect){ float h=a/uAspect; m=step(h*0.5, abs(vUv.y-0.5)); } else { float w=uAspect/a; m=step(w*0.5, abs(vUv.x-0.5)); }
  outColor=vec4(mix(s.rgb,u_color,m),s.a); }`),
});

defEffect({
  id: 'invert', name: 'Invert', cat: 'Color', icon: 'contrast', desc: 'Negative image, optionally only the brightness.',
  params: [{ k: 'mode', l: 'Mode', t: 'seg', def: 'rgb', opts: [['rgb', 'Color'], ['luma', 'Brightness']] }, { k: 'amount', l: 'Amount', t: 'range', min: 0, max: 1, step: 0.01, def: 1 }],
  frag: frag(`uniform int u_mode; uniform float u_amount;
void main(){ vec4 s=texture(uSrc,vUv); vec3 o = u_mode==0 ? 1.-s.rgb : s.rgb + (1.-2.*luma(s.rgb)); outColor=vec4(mix(s.rgb, clamp(o,0.,1.), u_amount), s.a); }`),
});
