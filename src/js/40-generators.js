// ============================================================
// Generators: procedural sources (no image required)
// All animation is phase-based, so every loop is seamless.
// ============================================================

// Text → signed distance field texture, for extruded 3D text. Exact EDT (Felzenszwalb), cached per text/font.
const _sdfMeta = new Map();
function edt1(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
}
function edt2(grid, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = grid[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) grid[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = grid[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]); }
}
function textSDFUniforms(ctx, text, font) {
  Fonts.ensure(font);
  const lines = String(text || ' ').split('\n');
  const key = ['sdf', Fonts.epoch, font, lines.join('\n')].join('|');
  let m = _sdfMeta.get(key);
  if (!m) {
    const fs = 120, pad = 28, R = 22, mc = document.createElement('canvas').getContext('2d');
    mc.font = `700 ${fs}px "${font}", system-ui, sans-serif`;
    const tw = Math.max(fs, ...lines.map((l) => mc.measureText(l).width)), lh = fs * 1.08;
    let W = Math.ceil(tw + pad * 2), H = Math.ceil(lh * lines.length + pad * 2);
    const k = Math.min(1, 900 / W); W = Math.round(W * k); H = Math.round(H * k);
    m = { W, H, A: H / W, R: R * k / W, key };
    m.draw = (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.save(); c.scale(k, k);
      c.font = `700 ${fs}px "${font}", system-ui, sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      lines.forEach((l, i) => c.fillText(l, (W / k) / 2, pad + lh * (i + 0.5)));
      c.restore();
      const img = c.getImageData(0, 0, W, H), px = img.data, N = W * H, inside = new Float64Array(N), outside = new Float64Array(N);
      for (let i = 0; i < N; i++) { const on = px[i * 4] > 127; inside[i] = on ? 1e20 : 0; outside[i] = on ? 0 : 1e20; }
      edt2(inside, W, H); edt2(outside, W, H);
      const r = R * k;
      for (let i = 0; i < N; i++) { const sd = outside[i] - inside[i]; const v = clamp(0.5 + sd / (2 * r), 0, 1) * 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
      c.putImageData(img, 0, 0);
    };
    if (_sdfMeta.size > 16) _sdfMeta.clear();
    _sdfMeta.set(key, m);
  }
  const tex = ctx.E.canvasTexture(key, m.W, m.H, m.draw);
  return { uTxt: tex, uTxtA: m.A, uTxtR: m.R };
}

const GEN_CENTER = `vec2 P(){ vec2 p=(pxTop()-uRes*0.5)/min(uRes.x,uRes.y); p.y=-p.y; return p; }`;
const SPIN = { t: 'range', min: -6, max: 6, step: 1, unit: '×' };

defGen({
  id: 'orb', name: '3D Object', icon: 'cube', desc: 'Ray-marched 3D shapes with studio lighting. The classic dither demo.',
  params: [
    { k: 'shape', l: 'Shape', t: 'select', def: 'torus', opts: ['sphere', 'torus', 'cube', 'octahedron', 'twisted', 'gyroid', 'metaballs', 'capsule', 'planet', 'knot', ['text', '3D text'], 'helix', ['cross', 'Plus'], ['rings', 'Linked rings'], ['blob', 'Blob']] },
    { k: 'mat', l: 'Material', t: 'select', def: 'studio', opts: [['studio', 'Studio'], ['metal', 'Metal'], ['chrome', 'Chrome'], ['liquid', 'Liquid metal'], ['glass', 'Glass'], ['jade', 'Jade'], ['iridescent', 'Iridescent'], ['clay', 'Clay']], tip: 'Metal and chrome reflect a soft studio. Liquid metal ripples. Glass refracts. Object color tints them.' },
    { k: 'text', l: 'Text', t: 'text', def: 'PHOSPHOR', show: (p) => p.shape === 'text' },
    { k: 'font', l: 'Font', t: 'select', def: 'Unbounded', opts: FONT_OPTS, font: true, show: (p) => p.shape === 'text' },
    { k: 'depth', l: 'Depth', t: 'range', min: 0.02, max: 1.2, step: 0.01, def: 0.3, show: (p) => p.shape === 'text' },
    { k: 'bevel', l: 'Roundness', t: 'range', min: 0, max: 0.08, step: 0.001, def: 0.02, show: (p) => p.shape === 'text' },
    { k: 'size', l: 'Size', t: 'range', min: 0.3, max: 1.6, step: 0.01, def: 1.05 },
    { k: 'spinY', l: 'Spin', ...SPIN, def: 1, tip: 'Full turns per loop. Integers loop perfectly.' },
    { k: 'spinX', l: 'Tumble', ...SPIN, def: 0 },
    { k: 'tilt', l: 'Tilt', t: 'range', min: -90, max: 90, step: 1, def: 24, unit: '°' },
    { k: 'light', l: 'Light angle', t: 'range', min: 0, max: 360, step: 1, def: 128, unit: '°' },
    { k: 'height', l: 'Light height', t: 'range', min: -60, max: 85, step: 1, def: 32, unit: '°' },
    { k: 'ambient', l: 'Ambient', t: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { k: 'gloss', l: 'Gloss', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'rim', l: 'Rim light', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.35 },
    { k: 'obj', l: 'Object', t: 'color', def: '#f2f2f2' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'bg2', l: 'Glow', t: 'color', def: '#1b2333' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Turns the object toward the cursor, in the editor and in web embeds.' },
    { k: 'lamp', l: 'Cursor light', t: 'bool', def: false, tip: 'The key light follows the cursor.' },
    { k: 'twist', l: 'Twist', t: 'range', min: -3, max: 3, step: 0.01, def: 0 },
    { k: 'wobble', l: 'Wobble', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Melts the surface with flowing noise. Loops seamlessly.' },
    { k: 'count', l: 'Array', t: 'seg', def: '1', opts: [['1', '1'], ['3', '3'], ['5', '5']], tip: 'Repeat the shape in a row.' },
  ],
  uniforms(p, ctx) {
    const live = ctx.ns === 'main' && p.follow > 0;
    const u = { uLook: live ? [IX.mouseX * p.follow, IX.mouseY * p.follow] : [0, 0], uLamp: p.lamp && ctx.ns === 'main' ? [IX.mouseX, IX.mouseY, IX.hover] : [0, 0, 0] };
    if (p.shape === 'text') Object.assign(u, textSDFUniforms(ctx, p.text, p.font));
    else u.uTxtA = 0.3;
    return u;
  },
  frag: frag(GEN_CENTER + `
uniform int u_shape; uniform float u_size,u_spinY,u_spinX,u_tilt,u_light,u_height,u_ambient,u_gloss,u_rim,u_depth,u_bevel; uniform vec3 u_obj,u_bg,u_bg2;
uniform vec2 uLook; uniform vec3 uLamp; uniform sampler2D uTxt; uniform float uTxtA, uTxtR;
uniform int u_mat, u_count, u_lamp; uniform float u_twist, u_wobble;
mat3 rx(float a){ float c=cos(a),s=sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 ry(float a){ float c=cos(a),s=sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
mat3 Rm;
float sdTorus(vec3 p, float R, float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
float shape(vec3 p);
float map(vec3 p){
  p = Rm*p;
  if (u_twist != 0.) { float a = p.y*u_twist; p.xz = mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; }
  // arrays shrink to fit the frame
  int nc = u_count == 0 ? 1 : (u_count == 1 ? 3 : 5);            // u_count is the option index (1 / 3 / 5)
  float f = nc == 1 ? 1. : (nc == 3 ? 2.1 : 3.3); p *= f;
  if (nc > 1) { float sp = u_size*2.3, k = float(nc-1)*0.5; p.x -= sp*clamp(floor(p.x/sp + 0.5), -k, k); }
  float d = shape(p) / f;
  if (u_wobble > 0.) { float a = uPhase*TAU; d += (fbm(vec3(p*2.2) + vec3(cos(a), sin(a), 0.)*0.6, 3, 2., 0.5))*u_wobble*0.22*u_size; d *= 0.75; }
  return d;
}
float shape(vec3 p){
  float s=u_size;
  if(u_shape==0) return length(p)-s;
  if(u_shape==1) return sdTorus(p, s*0.72, s*0.3);
  if(u_shape==2){ vec3 q=abs(p)-vec3(s*0.62); return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-s*0.08; }
  if(u_shape==3) return (abs(p.x)+abs(p.y)+abs(p.z)-s*1.15)*0.57735;
  if(u_shape==4){ float a=p.y*2.2; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz; vec3 q=abs(p)-vec3(s*0.42,s*0.95,s*0.42); return (length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-0.04)*0.6; }
  if(u_shape==5){ float k=6.0/s; float g=abs(dot(sin(p*k),cos(p.zxy*k)))/k-0.05; return max(length(p)-s, g*0.7); }
  if(u_shape==6){ float a=uPhase*TAU; float d=1e9;
    for(int i=0;i<4;i++){ float fi=float(i); vec3 c=vec3(sin(a*(fi==1.?2.:1.)+fi*1.7), cos(a*(fi==2.?-1.:1.)+fi*2.3)*0.7, sin(a+fi*3.1)*0.6)*s*0.55; d=smin(d, length(p-c)-s*0.38, 0.35*s); }
    return d; }
  if(u_shape==7){ vec3 q=p; q.y-=clamp(q.y,-s*0.55,s*0.55); return length(q)-s*0.4; }
  if(u_shape==10){ // extruded text from a 2D distance field
    float hx=s*1.25, hy=hx*uTxtA; vec2 q=p.xy;
    vec2 b=abs(q)-vec2(hx,hy); float box=length(max(b,0.));
    float sd=(texture(uTxt, clamp(q/vec2(2.*hx,2.*hy)+0.5, 0.001, 0.999)).r-0.5)*uTxtR*4.*hx + box;
    vec2 w=vec2(sd + u_bevel, abs(p.z)-u_depth*s*0.5 + u_bevel);
    return (min(max(w.x,w.y),0.)+length(max(w,0.)) - u_bevel)*0.85; }
  if(u_shape==11){ // helix: a tube wound around a vertical axis
    float a=atan(p.z,p.x), turns=2.5, hh=s*0.75; float y=clamp(p.y,-hh,hh);
    float k=(p.y/(2.*hh)*turns*TAU - a); float ph=a + floor(k/TAU+0.5)*TAU; float yy=ph/(turns*TAU)*2.*hh;
    vec3 c=vec3(cos(a)*s*0.6, clamp(yy,-hh,hh), sin(a)*s*0.6); return (length(p-c)-s*0.16)*0.6; }
  if(u_shape==12){ vec3 q=abs(p); float t=s*0.3; float a=max(q.x-s*0.95, max(q.y, q.z)-t), b=max(q.y-s*0.95, max(q.x, q.z)-t), c=max(q.z-s*0.95, max(q.x, q.y)-t);
    return min(a, min(b, c)) - s*0.06; }
  if(u_shape==13){ float r1=sdTorus(p-vec3(-s*0.36,0,0), s*0.55, s*0.13); vec3 q=p-vec3(s*0.36,0,0); q=q.xzy; return min(r1, sdTorus(q, s*0.55, s*0.13)); }
  if(u_shape==14){ float a=uPhase*TAU; float n=fbm(p*1.6+vec3(cos(a),sin(a),0.)*0.5, 4, 2., 0.5); return (length(p)-s*(0.85+0.35*n))*0.6; }
  if(u_shape==8){ float pl=length(p)-s*0.62; vec3 q=p; float ring=max(abs(q.y)-0.012, abs(length(q.xz)-s*1.05)-s*0.22); return min(pl, ring); }
  // trefoil-ish knot: torus swept along a wobbling path
  float a=atan(p.z,p.x); float R=s*0.62; vec3 c=vec3(cos(a)*R, sin(a*3.)*s*0.22, sin(a)*R)+vec3(cos(a),0,sin(a))*cos(a*3.)*s*0.18;
  return (length(p-c)-s*0.17)*0.6;
}
// a soft photo-studio environment for reflections: sky, floor, a big key softbox and a rim strip
vec3 studioEnv(vec3 r, vec3 l){
  // neutral photo studio (independent of the backdrop color, so metals never go black): dark floor,
  // a bright horizon sweep, a soft sky, one big key softbox and a thin rim strip
  vec3 c = mix(vec3(0.035), vec3(0.42), smoothstep(-0.55, 0.25, r.y));
  c += vec3(0.55) * exp(-pow((r.y - 0.05) * 5., 2.));                  // horizon sweep
  c = mix(c, vec3(0.62), smoothstep(0.3, 1., r.y));                    // sky
  c += vec3(1.25) * smoothstep(0.7, 0.92, dot(r, l));                  // key softbox
  c += vec3(0.9) * smoothstep(0.93, 0.995, dot(r, normalize(vec3(-l.x, 0.15, -l.z + 0.2))));  // rim strip
  return c * mix(vec3(1.), u_bg2 * 2.2 + 0.55, 0.18);
}
vec3 nrm(vec3 p){ vec2 e=vec2(1,-1)*0.0015; return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
void main(){
  vec2 uv=P();
  Rm = rx(radians(u_tilt) + uPhase*TAU*u_spinX - uLook.y*0.5) * ry(uPhase*TAU*u_spinY + (u_shape==10 ? 0. : 0.6) - uLook.x*0.7);
  vec3 ro=vec3(0,0,3.2), rd=normalize(vec3(uv,-1.25));
  float t=0., d=1.; bool hit=false;
  for(int i=0;i<110;i++){ d=map(ro+rd*t); if(d<0.0008){hit=true;break;} t+=d; if(t>8.) break; }
  float g=length(uv);
  vec3 col=mix(u_bg2,u_bg,smoothstep(0.,0.75,g));
  if(hit){
    vec3 p=ro+rd*t, n=nrm(p);
    float la=radians(u_light), lh=radians(u_height);
    vec3 l=normalize(vec3(cos(la)*cos(lh), sin(lh), sin(la)*cos(lh)));
    if (u_lamp==1 && uLamp.z > 0.01) l = normalize(mix(l, normalize(vec3(uLamp.x*1.6, -uLamp.y*1.6, 1.1)), clamp(uLamp.z, 0., 1.)));
    if (u_mat==3) { float a=uPhase*TAU; vec3 q=p*3.+vec3(cos(a),sin(a),0.)*0.5; // liquid metal: rippling normals
      vec2 e=vec2(0.02,0.); n=normalize(n + 0.55*vec3(fbm(q+e.xyy,3,2.,.5)-fbm(q-e.xyy,3,2.,.5), fbm(q+e.yxy,3,2.,.5)-fbm(q-e.yxy,3,2.,.5), fbm(q+e.yyx,3,2.,.5)-fbm(q-e.yyx,3,2.,.5))/0.04*0.06); }
    float dif=max(dot(n,l),0.), ndv=max(dot(n,-rd),0.), fr=pow(1.-ndv,5.);
    float ao=0.; for(int i=1;i<=5;i++){ float h=0.04*float(i); ao+=(h-map(p+n*h))*(1./float(i)); } ao=clamp(1.-ao*4.,0.,1.);
    float spec=pow(max(dot(reflect(-l,n),-rd),0.), 6.+u_gloss*90.)*u_gloss*1.4;
    float rim=pow(1.-ndv,3.)*u_rim;
    vec3 R=reflect(rd,n);
    if (u_mat==0) col = u_obj*(u_ambient + dif*(1.-u_ambient))*mix(.6,1.,ao) + vec3(spec) + u_obj*rim;
    else if (u_mat==1 || u_mat==3) col = studioEnv(R, l)*mix(u_obj, vec3(1.), fr)*mix(.55,1.,ao) + u_obj*dif*0.08 + vec3(spec)*0.6;
    else if (u_mat==2) col = studioEnv(R, l)*mix(vec3(0.9), vec3(1.), fr)*mix(.6,1.,ao)*mix(vec3(1.), u_obj, 0.25) + vec3(spec)*0.5;
    else if (u_mat==4) { vec3 T=refract(rd,n,0.68); float F=0.04+0.96*fr;
      col = mix(studioEnv(T, l)*u_obj*0.85, studioEnv(R, l), F) + vec3(spec)*1.2 + u_obj*rim*0.5; }
    else if (u_mat==5) { float wrap=clamp((dot(n,l)+0.6)/1.6,0.,1.); float v=fbm(p*3.5,4,2.,.5);
      vec3 base=mix(u_obj*0.55, u_obj*1.25, smoothstep(-0.3,0.5,v));
      col = base*(0.18+0.82*wrap)*mix(.7,1.,ao) + u_obj*u_obj*(1.-ndv)*0.45 + vec3(spec)*0.5; }
    else if (u_mat==6) { vec3 film=hsv2rgb(vec3(fract(ndv*1.4 + p.y*0.25 + uPhase), 0.65, 1.));
      col = studioEnv(R, l)*film*0.85 + film*dif*0.15 + vec3(spec)*0.7; }
    else { float wrap=clamp((dot(n,l)+0.35)/1.35,0.,1.); col = u_obj*(0.12 + 0.88*wrap)*mix(.45,1.,ao); }
  }
  outColor=vec4(clamp(col,0.,1.),1.);
}`),
});

defGen({
  id: 'gradient', name: 'Gradient', icon: 'gradient', desc: 'Linear, radial, conic, diamond and spiral ramps.',
  params: [
    { k: 'type', l: 'Type', t: 'select', def: 'linear', opts: ['linear', 'radial', 'conic', 'diamond', 'spiral', 'bilinear'] },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 360, step: 1, def: 35, unit: '°' },
    { k: 'repeat', l: 'Repeat', t: 'range', min: 1, max: 12, step: 1, def: 1 },
    { k: 'mirror', l: 'Mirror', t: 'bool', def: false },
    { k: 'spin', l: 'Animate', ...SPIN, def: 0 },
    { k: 'smooth', l: 'Ease', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'cx', l: 'Center X', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    { k: 'cy', l: 'Center Y', t: 'range', min: -0.5, max: 0.5, step: 0.01, def: 0 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_type, u_mirror; uniform float u_angle,u_repeat,u_spin,u_smooth,u_cx,u_cy;
void main(){
  vec2 p=P()-vec2(u_cx,-u_cy); float a=radians(u_angle);
  vec2 d=vec2(cos(a),sin(a)); float t;
  float ar=uRes.x/uRes.y, k=max(ar,1./ar);
  if(u_type==0) t=dot(p,d)/(0.5*(abs(d.x)*(uRes.x/min(uRes.x,uRes.y))+abs(d.y)*(uRes.y/min(uRes.x,uRes.y))))*0.5+0.5;
  else if(u_type==1) t=length(p)*1.6;
  else if(u_type==2) t=fract((atan(p.y,p.x)-a)/TAU);
  else if(u_type==3) t=(abs(dot(p,d))+abs(dot(p,vec2(-d.y,d.x))))*1.4;
  else if(u_type==4) t=fract((atan(p.y,p.x)-a)/TAU + length(p)*3.);
  else { vec2 q=rot(a)*p; t=(abs(q.x)+0.0)*(abs(q.y)+0.)*6.+0.0; t=clamp(t,0.,1.); }
  t = t*u_repeat + uPhase*u_spin;
  t = u_mirror==1 ? 1.-abs(fract(t*0.5)*2.-1.) : (u_repeat>1.||u_spin!=0.||u_type==2||u_type==4 ? fract(t) : clamp(t,0.,1.));
  t = mix(t, smoothstep(0.,1.,t), u_smooth);
  outColor=vec4(palRamp(t),1.);
}`),
});

defGen({
  id: 'noise', name: 'Noise Field', icon: 'noise', desc: 'Fractal noise: fbm, ridged, turbulence, cells and warp.',
  params: [
    { k: 'type', l: 'Type', t: 'select', def: 'fbm', opts: ['fbm', 'ridged', 'turbulence', 'warp', 'cells', 'terraced'] },
    { k: 'scale', l: 'Scale', t: 'range', min: 0.3, max: 12, step: 0.01, def: 2.4 },
    { k: 'oct', l: 'Octaves', t: 'range', min: 1, max: 8, step: 1, def: 5 },
    { k: 'lac', l: 'Lacunarity', t: 'range', min: 1.4, max: 3.2, step: 0.01, def: 2.0 },
    { k: 'gain', l: 'Roughness', t: 'range', min: 0.2, max: 0.8, step: 0.01, def: 0.5 },
    { k: 'contrast', l: 'Contrast', t: 'range', min: 0.2, max: 4, step: 0.01, def: 1.3 },
    { k: 'speed', l: 'Drift', t: 'range', min: 0, max: 3, step: 0.01, def: 0.6, tip: 'Radius of the loop through noise space.' },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_type; uniform float u_scale,u_oct,u_lac,u_gain,u_contrast,u_speed;
float worley(vec3 p){ vec3 i=floor(p),f=fract(p); float d=1.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 o=vec3(x,y,z); vec3 h=hash33(i+o+uSeed); d=min(d,length(o+h-f)); } return d; }
void main(){
  vec3 p=vec3(P()*u_scale, uSeed*7.1)+loopOff(u_speed);
  int o=int(u_oct); float v;
  if(u_type==0) v=fbm(p,o,u_lac,u_gain)*0.5+0.5;
  else if(u_type==1){ float a=0.5,s=0.,n=0.; vec3 q=p; for(int i=0;i<8;i++){ if(i>=o)break; float r=1.-abs(gnoise(q)); s+=a*r*r; n+=a; q=q*u_lac+3.1; a*=u_gain; } v=s/n; }
  else if(u_type==2){ float a=0.5,s=0.,n=0.; vec3 q=p; for(int i=0;i<8;i++){ if(i>=o)break; s+=a*abs(gnoise(q)); n+=a; q=q*u_lac+3.1; a*=u_gain; } v=s/n*1.6; }
  else if(u_type==3){ vec3 q=vec3(fbm(p,o,u_lac,u_gain), fbm(p+vec3(5.2,1.3,2.8),o,u_lac,u_gain),0.); v=fbm(p+q*2.2,o,u_lac,u_gain)*0.5+0.5; }
  else if(u_type==4) v=worley(p);
  else { v=fbm(p,o,u_lac,u_gain)*0.5+0.5; v=floor(v*8.)/8.; }
  v=clamp((v-0.5)*u_contrast+0.5,0.,1.);
  outColor=vec4(palRamp(v),1.);
}`),
});

defGen({
  id: 'liquid', name: 'Liquid Chrome', icon: 'drop', desc: 'Domain-warped fluid with glossy lighting. Marble, oil, chrome.',
  params: [
    { k: 'scale', l: 'Scale', t: 'range', min: 0.3, max: 6, step: 0.01, def: 1.5 },
    { k: 'warp', l: 'Warp', t: 'range', min: 0, max: 3, step: 0.01, def: 1.4 },
    { k: 'detail', l: 'Detail', t: 'range', min: 1, max: 7, step: 1, def: 4 },
    { k: 'bands', l: 'Bands', t: 'range', min: 0.5, max: 8, step: 0.01, def: 1.6 },
    { k: 'light', l: 'Lighting', t: 'range', min: 0, max: 1, step: 0.01, def: 0.65 },
    { k: 'gloss', l: 'Gloss', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'speed', l: 'Flow', t: 'range', min: 0, max: 2, step: 0.01, def: 0.5 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#05070b', '#1b2333', '#6b4a12', '#d38f1d', '#ffcf6b'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_scale,u_warp,u_detail,u_bands,u_light,u_gloss,u_speed;
float field(vec2 uv){
  int o=int(u_detail); vec3 p=vec3(uv*u_scale, uSeed)+loopOff(u_speed);
  vec3 q=vec3(fbm(p,o,2.,.5), fbm(p+vec3(5.2,1.3,0.),o,2.,.5), 0.);
  vec3 r=vec3(fbm(p+q*u_warp+vec3(1.7,9.2,0.),o,2.,.5), fbm(p+q*u_warp+vec3(8.3,2.8,0.),o,2.,.5), 0.);
  return fbm(p+r*u_warp,o,2.,.5);
}
void main(){
  vec2 uv=P(); float e=1.5/min(uRes.x,uRes.y);
  float h=field(uv), hx=field(uv+vec2(e,0)), hy=field(uv+vec2(0,e));
  vec3 n=normalize(vec3((h-hx)/e*0.02,(h-hy)/e*0.02,1.));
  vec3 l=normalize(vec3(-0.5,0.6,0.8));
  float dif=max(dot(n,l),0.), spec=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),20.)*u_gloss;
  float fres=pow(1.-n.z,2.5);
  float t=fract(h*u_bands+0.5);
  t = 1.-abs(t*2.-1.);
  vec3 col=palRamp(t);
  col = col*mix(1.,0.35+dif*0.9,u_light) + spec + fres*u_light*0.3;
  outColor=vec4(clamp(col,0.,1.),1.);
}`),
});

defGen({
  id: 'plasma', name: 'Plasma', icon: 'wave', desc: 'Demoscene plasma from interfering sine fields.',
  params: [
    { k: 'scale', l: 'Scale', t: 'range', min: 0.5, max: 12, step: 0.01, def: 4 },
    { k: 'complex', l: 'Complexity', t: 'range', min: 1, max: 6, step: 1, def: 4 },
    { k: 'speed', l: 'Speed', ...SPIN, def: 1 },
    { k: 'cycle', l: 'Color cycles', t: 'range', min: 0.25, max: 4, step: 0.01, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#12002b', '#4b0f6b', '#d6246e', '#ff8a3d', '#ffe66d'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_scale,u_complex,u_speed,u_cycle;
void main(){
  vec2 p=P()*u_scale; float t=uPhase*TAU*u_speed; float v=0.;
  v+=sin(p.x+t);
  if(u_complex>1.) v+=sin((p.y+t)*0.5+sin(t));
  if(u_complex>2.) v+=sin((p.x+p.y+t)*0.5);
  if(u_complex>3.){ vec2 c=p+0.5*vec2(sin(t/3.*3.),cos(t/2.*2.)); v+=sin(sqrt(dot(c,c)+1.)+t); }
  if(u_complex>4.) v+=sin(length(p-vec2(2.,1.))*1.3-t);
  if(u_complex>5.) v+=cos(p.x*0.7-p.y*1.3+t*2.);
  float x=fract(v/(u_complex)*u_cycle*0.5+0.5);
  outColor=vec4(palRamp(1.-abs(x*2.-1.)),1.);
}`),
});

defGen({
  id: 'voronoi', name: 'Cells', icon: 'cells', desc: 'Voronoi cells, edges, crackle and stone.',
  params: [
    { k: 'mode', l: 'Mode', t: 'select', def: 'edges', opts: ['flat', 'distance', 'edges', 'crackle', 'stone'] },
    { k: 'scale', l: 'Cells', t: 'range', min: 2, max: 60, step: 0.1, def: 9 },
    { k: 'jitter', l: 'Jitter', t: 'range', min: 0, max: 1, step: 0.01, def: 1 },
    { k: 'width', l: 'Edge width', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.06 },
    { k: 'speed', l: 'Orbit', ...SPIN, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#05070b', '#1b2333', '#6b4a12', '#d38f1d', '#ffcf6b'] },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_mode; uniform float u_scale,u_jitter,u_width,u_speed;
void main(){
  vec2 p=P()*u_scale; vec2 i=floor(p), f=fract(p);
  float d1=9., d2=9.; vec2 id=vec2(0);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 h=hash22(i+o+uSeed*3.1);
    vec2 c=o+0.5+u_jitter*0.5*sin(uPhase*TAU*u_speed+h*TAU)*vec2(1.,1.) ; c = o + mix(vec2(.5), h, u_jitter) + 0.25*u_jitter*vec2(sin(uPhase*TAU*u_speed+h.x*TAU), cos(uPhase*TAU*u_speed+h.y*TAU));
    float d=length(c-f); if(d<d1){ d2=d1; d1=d; id=i+o; } else if(d<d2) d2=d; }
  float v; vec3 col;
  float cellT=hash12(id+uSeed);
  if(u_mode==0) col=palStep(cellT);
  else if(u_mode==1) col=palRamp(clamp(d1*1.3,0.,1.));
  else if(u_mode==2){ float e=smoothstep(u_width, u_width+0.02, d2-d1); col=mix(palAt(0), palStep(cellT*0.999+0.0), e); col=mix(palAt(0), mix(palAt(1),palAt(uPalN-1),cellT), e); }
  else if(u_mode==3){ float e=smoothstep(0., u_width+0.15, d2-d1); col=palRamp(e); }
  else { float e=smoothstep(u_width, u_width+0.04, d2-d1); col=palRamp(e*(0.35+0.65*cellT)*(1.-d1*0.6)); }
  outColor=vec4(col,1.);
}`),
});

defGen({
  id: 'rings', name: 'Rings & Rays', icon: 'rings', desc: 'Concentric rings, spirals, sunbursts and moiré.',
  params: [
    { k: 'mode', l: 'Mode', t: 'select', def: 'rings', opts: ['rings', 'spiral', 'rays', 'moire', 'hypno'] },
    { k: 'count', l: 'Count', t: 'range', min: 1, max: 80, step: 1, def: 16 },
    { k: 'width', l: 'Thickness', t: 'range', min: 0.02, max: 0.98, step: 0.01, def: 0.5 },
    { k: 'twist', l: 'Twist', t: 'range', min: -10, max: 10, step: 0.1, def: 0 },
    { k: 'soft', l: 'Softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { k: 'speed', l: 'Speed', ...SPIN, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_mode; uniform float u_count,u_width,u_twist,u_soft,u_speed;
float band(float x){ float f=fract(x); float w=u_width; float s=max(u_soft*0.5,0.001); return smoothstep(w+s,w-s,abs(f-0.5)*2.) ; }
void main(){
  vec2 p=P(); float r=length(p), a=atan(p.y,p.x)/TAU; float t=uPhase*u_speed; float v;
  if(u_mode==0) v=band(r*u_count - t + a*u_twist);
  else if(u_mode==1) v=band(a*u_count*0.25 + r*u_count + u_twist*r - t);
  else if(u_mode==2) v=band(a*u_count + r*u_twist - t);
  else if(u_mode==3){ vec2 c=vec2(0.12*cos(uPhase*TAU*u_speed),0.12*sin(uPhase*TAU*u_speed)); v=abs(band(r*u_count)-band(length(p-c)*u_count)); }
  else v=band(r*u_count*(1.+0.4*sin(a*TAU*3.+uPhase*TAU*u_speed)) - t + a*u_twist);
  outColor=vec4(palRamp(v),1.);
}`),
});

defGen({
  id: 'lines', name: 'Wave Lines', icon: 'lines', desc: 'Parallel lines warped by sine and noise.',
  params: [
    { k: 'count', l: 'Lines', t: 'range', min: 4, max: 160, step: 1, def: 48 },
    { k: 'amp', l: 'Amplitude', t: 'range', min: 0, max: 0.4, step: 0.001, def: 0.06 },
    { k: 'freq', l: 'Frequency', t: 'range', min: 0.2, max: 20, step: 0.01, def: 3 },
    { k: 'noise', l: 'Noise', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'width', l: 'Thickness', t: 'range', min: 0.02, max: 0.95, step: 0.01, def: 0.28 },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 180, step: 1, def: 0, unit: '°' },
    { k: 'speed', l: 'Speed', ...SPIN, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_count,u_amp,u_freq,u_noise,u_width,u_angle,u_speed;
void main(){
  vec2 p=rot(radians(u_angle))*P();
  float ph=uPhase*TAU*u_speed;
  float y=p.y + u_amp*sin(p.x*u_freq*TAU*0.25+ph) + u_noise*0.08*gnoise(vec3(p*3.,0.)+loopOff(abs(u_speed)*0.4));
  float f=abs(fract(y*u_count)-0.5)*2.;
  float aa=fwidth(y*u_count)*1.5;
  float v=smoothstep(u_width+aa,u_width-aa,f);
  outColor=vec4(palRamp(v),1.);
}`),
});

defGen({
  id: 'lissajous', name: 'Lissajous', icon: 'infinity', desc: 'Oscilloscope curves with glow.',
  params: [
    { k: 'a', l: 'Freq A', t: 'range', min: 1, max: 12, step: 1, def: 3 },
    { k: 'b', l: 'Freq B', t: 'range', min: 1, max: 12, step: 1, def: 4 },
    { k: 'layers', l: 'Layers', t: 'range', min: 1, max: 8, step: 1, def: 3 },
    { k: 'spread', l: 'Spread', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'width', l: 'Thickness', t: 'range', min: 0.5, max: 12, step: 0.1, def: 2.2, unit: 'px' },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'speed', l: 'Phase speed', ...SPIN, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000a00', '#0a4a0a', '#33ff33'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_a,u_b,u_layers,u_spread,u_width,u_glow,u_speed;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
void main(){
  vec2 p=P(); float px=1./min(uRes.x,uRes.y); float best=1e9, acc=0.;
  for(int L=0;L<8;L++){ if(float(L)>=u_layers) break;
    float ph=uPhase*TAU*u_speed + float(L)*u_spread; float sc=0.42*(1.-float(L)*0.06*u_spread);
    vec2 prev=vec2(sin(ph), 0.)*sc; float d=1e9;
    for(int i=1;i<=220;i++){ float t=float(i)/220.*TAU; vec2 q=vec2(sin(u_a*t+ph), sin(u_b*t))*sc; d=min(d, sdSeg(p,prev,q)); prev=q; }
    best=min(best,d); acc+=exp(-d/(px*u_width*6.));
  }
  float core=smoothstep(px*u_width, 0., best);
  float v=clamp(core + acc*u_glow*0.35, 0., 1.);
  outColor=vec4(palRamp(v),1.);
}`),
});

defGen({
  id: 'tunnel', name: 'Tunnel', icon: 'tunnel', desc: 'Infinite demoscene tunnel.',
  params: [
    { k: 'pattern', l: 'Pattern', t: 'select', def: 'checker', opts: ['checker', 'rings', 'stripes', 'grid'] },
    { k: 'segments', l: 'Segments', t: 'range', min: 2, max: 32, step: 1, def: 12 },
    { k: 'depth', l: 'Ring density', t: 'range', min: 1, max: 16, step: 1, def: 6 },
    { k: 'twist', l: 'Twist', t: 'range', min: -4, max: 4, step: 1, def: 1 },
    { k: 'speed', l: 'Speed', ...SPIN, def: 2 },
    { k: 'fog', l: 'Fog', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'shape', l: 'Shape', t: 'select', def: 'round', opts: ['round', 'square', 'hex'] },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_pattern,u_shape; uniform float u_segments,u_depth,u_twist,u_speed,u_fog;
void main(){
  vec2 p=P(); float r;
  if(u_shape==0) r=length(p); else if(u_shape==1) r=max(abs(p.x),abs(p.y)); else { vec2 q=abs(p); r=max(q.x*0.866+q.y*0.5, q.y); }
  float a=atan(p.y,p.x)/TAU;
  float z=0.25/max(r,1e-3);
  float u=a*u_segments + u_twist*uPhase + z*0.0, v=z*u_depth*0.25 + uPhase*u_speed;
  float s;
  if(u_pattern==0) s=mod(floor(u)+floor(v*2.),2.);
  else if(u_pattern==1) s=step(0.5,fract(v*2.));
  else if(u_pattern==2) s=step(0.5,fract(u));
  else s=max(step(0.92,fract(u)), step(0.88,fract(v*2.)));
  float f=mix(1., smoothstep(0.,0.45,r), u_fog);
  outColor=vec4(palRamp(s*f),1.);
}`),
});

defGen({
  id: 'stars', name: 'Starfield', icon: 'stars', desc: 'Hyperspace warp and drifting stars.',
  params: [
    { k: 'density', l: 'Density', t: 'range', min: 1, max: 12, step: 1, def: 6 },
    { k: 'speed', l: 'Speed', t: 'range', min: 1, max: 6, step: 1, def: 1 },
    { k: 'streak', l: 'Streak', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'size', l: 'Star size', t: 'range', min: 0.3, max: 3, step: 0.01, def: 1 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#000000', '#ffffff'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_density,u_speed,u_streak,u_size;
void main(){
  vec2 p=P(); float acc=0.;
  float N=u_density*4.;
  for(float i=0.;i<48.;i++){ if(i>=N) break;
    float z=fract(i/N - uPhase*u_speed/ N * N * (1./N) * N );
    z = fract(i/N + uPhase*u_speed);
    float dep=mix(2.5,0.02,z);
    vec2 grid=p*dep*3.;
    vec2 id=floor(grid+i*17.13), f=fract(grid+i*17.13)-0.5;
    vec2 h=hash22(id+i)-0.5;
    vec2 d=f-h*0.7; vec2 dir=normalize(p+1e-4);
    float al=dot(d,dir), pe=length(d-dir*al);
    float len=u_streak*0.25*(1.-dep/2.5);
    float sd= pe + max(0., abs(al)-len)*1.;
    float b=smoothstep(0.03*u_size, 0., sd)*smoothstep(0.,0.15,z)*(1.-z*0.0)*step(0.6,hash12(id*1.3+i));
    acc+=b*z*1.4;
  }
  outColor=vec4(palRamp(clamp(acc,0.,1.)),1.);
}`),
});

defGen({
  id: 'topo', name: 'Topography', icon: 'topo', desc: 'Contour-line terrain maps with index lines.',
  params: [
    { k: 'scale', l: 'Terrain scale', t: 'range', min: 0.3, max: 8, step: 0.01, def: 1.8 },
    { k: 'levels', l: 'Levels', t: 'range', min: 4, max: 60, step: 1, def: 22 },
    { k: 'width', l: 'Line width', t: 'range', min: 0.3, max: 4, step: 0.05, def: 1.1, unit: 'px' },
    { k: 'index', l: 'Index every', t: 'range', min: 0, max: 10, step: 1, def: 5 },
    { k: 'fill', l: 'Elevation fill', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'speed', l: 'Drift', t: 'range', min: 0, max: 2, step: 0.01, def: 0.3 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#f3ead8', '#1d2430'] },
  ],
  frag: frag(GEN_CENTER + `
uniform float u_scale,u_levels,u_width,u_index,u_fill,u_speed;
void main(){
  vec3 p=vec3(P()*u_scale, uSeed*3.)+loopOff(u_speed);
  float h=fbm(p,5,2.,.5)*0.5+0.5; h=clamp((h-0.5)*1.6+0.5,0.,1.);
  float f=h*u_levels; float fw=fwidth(f);
  float li=floor(f+0.5);
  float isIdx = (u_index>0. && mod(li,u_index)<0.5) ? 1. : 0.;
  float w=u_width*(1.+isIdx*1.2)*uScale;
  float d=abs(fract(f+0.5)-0.5)/max(fw,1e-5);
  float line=1.-smoothstep(w*0.5-0.5, w*0.5+0.5, d);
  vec3 base=mix(palAt(0), mix(palAt(0),palAt(uPalN-1),floor(f)/u_levels), u_fill*0.6);
  outColor=vec4(mix(base, palAt(uPalN-1), line),1.);
}`),
});

defGen({
  id: 'blocks', name: 'Blocks', icon: 'grid', desc: 'Mondrian-style recursive subdivisions.',
  params: [
    { k: 'depth', l: 'Depth', t: 'range', min: 1, max: 9, step: 1, def: 5 },
    { k: 'split', l: 'Split chance', t: 'range', min: 0.2, max: 1, step: 0.01, def: 0.85 },
    { k: 'asym', l: 'Asymmetry', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6 },
    { k: 'line', l: 'Line width', t: 'range', min: 0, max: 24, step: 0.5, def: 8, unit: 'px' },
    { k: 'density', l: 'Color density', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#111111', '#1f4fa0', '#d7262e', '#f2b705', '#efe9dc'] },
  ],
  frag: frag(`
uniform float u_depth,u_split,u_asym,u_line,u_density;
void main(){
  vec2 p=pxTop(); vec2 lo=vec2(0), hi=uRes; float id=uSeed+1.;
  float lw=u_line*uScale*0.5;
  for(int i=0;i<9;i++){ if(float(i)>=u_depth) break;
    vec2 sz=hi-lo; if(min(sz.x,sz.y)<lw*6.+8.) break;
    float h=hash12(vec2(id, float(i)*7.3)); if(i>1 && h>u_split) break;
    float r=0.5+(hash12(vec2(id*1.7, float(i)))-0.5)*u_asym*0.7;
    bool vert = sz.x/sz.y>1.25 ? true : sz.y/sz.x>1.25 ? false : hash12(vec2(id,3.1))>0.5;
    if(vert){ float m=mix(lo.x,hi.x,r); if(p.x<m){ hi.x=m; id=id*2.; } else { lo.x=m; id=id*2.+1.; } }
    else { float m=mix(lo.y,hi.y,r); if(p.y<m){ hi.y=m; id=id*2.+0.5; } else { lo.y=m; id=id*2.+1.5; } }
  }
  float edge=min(min(p.x-lo.x, hi.x-p.x), min(p.y-lo.y, hi.y-p.y));
  float c=hash12(vec2(id, 9.9));
  int n=uPalN; vec3 col = c<u_density ? palAt(1+int(floor(hash12(vec2(id,4.4))*float(max(n-2,1))))) : palAt(n-1);
  if(edge<lw) col=palAt(0);
  outColor=vec4(col,1.);
}`),
});

defGen({
  id: 'pattern', name: 'Geometric', icon: 'pattern', desc: 'Checkers, stripes, dots, hexes, truchet and zigzags.',
  params: [
    { k: 'kind', l: 'Pattern', t: 'select', def: 'truchet', opts: ['checker', 'stripes', 'dots', 'grid', 'hex', 'triangles', 'zigzag', 'truchet', 'maze', 'waves'] },
    { k: 'size', l: 'Tile size', t: 'range', min: 4, max: 400, step: 1, def: 64, unit: 'px' },
    { k: 'width', l: 'Weight', t: 'range', min: 0.02, max: 0.98, step: 0.01, def: 0.3 },
    { k: 'angle', l: 'Rotation', t: 'range', min: 0, max: 180, step: 1, def: 0, unit: '°' },
    { k: 'speed', l: 'Animate', ...SPIN, def: 0 },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#05070b', '#f0b03f'] },
  ],
  frag: frag(`
uniform int u_kind; uniform float u_size,u_width,u_angle,u_speed;
float aa(float d){ float w=fwidth(d)*0.75; return smoothstep(w,-w,d); }
void main(){
  vec2 p=rot(radians(u_angle))*(pxTop()-uRes*0.5)/S(u_size);
  float t=uPhase*u_speed; float v=0.; float w=u_width;
  if(u_kind==0){ vec2 q=p+vec2(t,0.); v=mod(floor(q.x)+floor(q.y),2.); }
  else if(u_kind==1){ v=aa(abs(fract(p.x+t)-0.5)-w*0.5); }
  else if(u_kind==2){ vec2 q=fract(p+vec2(t,0.))-0.5; v=aa(length(q)-w*0.5); }
  else if(u_kind==3){ vec2 q=abs(fract(p+t)-0.5); v=aa(w*0.25-max(0.5-q.x,0.5-q.y)) ; v=1.-aa(min(0.5-q.x,0.5-q.y)-w*0.2); }
  else if(u_kind==4){ vec2 r=vec2(1.,1.732); vec2 h=r*0.5; vec2 a=mod(p,r)-h, b=mod(p-h,r)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; vec2 q=abs(g); float d=max(q.x*0.866+q.y*0.5, q.y); v=aa(abs(d-0.5*(1.-w*0.6)*0.9)-w*0.08) ; v=aa(d-0.5*(1.-w)); }
  else if(u_kind==5){ vec2 q=p; q.x+=q.y*0.57735; vec2 i=floor(q); vec2 f=fract(q); v=mod(i.x+i.y+step(f.y,f.x)+floor(t),2.); }
  else if(u_kind==6){ float y=p.y+abs(fract(p.x)-0.5); v=aa(abs(fract(y+t)-0.5)-w*0.5); }
  else if(u_kind==7||u_kind==8){ vec2 i=floor(p), f=fract(p)-0.5; float h=hash12(i+uSeed+floor(t*(u_kind==8?1.:0.))); if(h>0.5) f.x=-f.x;
    if(u_kind==7){ float d1=abs(length(f-0.5)-0.5), d2=abs(length(f+0.5)-0.5); v=aa(min(d1,d2)-w*0.25); }
    else { v=aa(abs(f.x+f.y)*0.7071-w*0.25); } }
  else { float y=p.y+sin(p.x*1.6+t*TAU)*0.25; v=aa(abs(fract(y)-0.5)-w*0.5); }
  outColor=vec4(palRamp(clamp(v,0.,1.)),1.);
}`),
});

defGen({
  id: 'shape', name: 'Shape', icon: 'shape', desc: 'Crisp 2D shapes: circles, stars, hearts, polygons. Repeatable.',
  params: [
    { k: 'shape', l: 'Shape', t: 'select', def: 'star', opts: ['circle', 'square', 'triangle', 'hexagon', 'star', 'heart', 'ring', 'cross', 'diamond', 'blob'] },
    { k: 'size', l: 'Size', t: 'range', min: 0.05, max: 1, step: 0.005, def: 0.36 },
    { k: 'points', l: 'Star points', t: 'range', min: 3, max: 16, step: 1, def: 5, show: (p) => p.shape === 'star' },
    { k: 'inner', l: 'Inner radius', t: 'range', min: 0.1, max: 0.95, step: 0.01, def: 0.45, show: (p) => p.shape === 'star' },
    { k: 'round', l: 'Roundness', t: 'range', min: 0, max: 0.3, step: 0.005, def: 0.02 },
    { k: 'soft', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'repeat', l: 'Repeat', t: 'range', min: 1, max: 16, step: 1, def: 1 },
    { k: 'spin', l: 'Spin', ...SPIN, def: 0 },
    { k: 'pulse', l: 'Pulse', t: 'range', min: 0, max: 0.5, step: 0.01, def: 0 },
    { k: 'fg', l: 'Shape', t: 'color', def: '#ffffff' },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
  ],
  frag: frag(GEN_CENTER + `
uniform int u_shape; uniform float u_size,u_points,u_inner,u_round,u_soft,u_repeat,u_spin,u_pulse; uniform vec3 u_fg,u_bg;
float sdPoly(vec2 p, float r, float n){ float a=atan(p.x,p.y)+PI, b=TAU/n; return cos(floor(.5+a/b)*b-a)*length(p)-r*cos(PI/n); }
float sdStar(vec2 p, float r, float n, float m){ float an=PI/n; float en=PI/(2.+ (n-2.)*m*0.0); float a=atan(p.x,p.y); float bn=mod(a,2.*an)-an; p=length(p)*vec2(cos(bn),abs(sin(bn)));
  vec2 A=vec2(r,0.), B=vec2(r*m*cos(an), r*m*sin(an)); vec2 pa=p-A, ba=B-A; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return -length(pa-ba*h)*sign(pa.y*ba.x-pa.x*ba.y); }
float sdHeart(vec2 p){ p.x=abs(p.x); p.y+=0.6; if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-sqrt(2.)/4.; return sqrt(min(dot(p-vec2(0,1),p-vec2(0,1)), dot(p-0.5*max(p.x+p.y,0.),p-0.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
void main(){
  vec2 p=P()*u_repeat; if(u_repeat>1.) p=fract(p+0.5)-0.5;
  p=rot(uPhase*TAU*u_spin)*p;
  float s=u_size*0.5*(1.+u_pulse*sin(uPhase*TAU)); float d;
  if(u_shape==0) d=length(p)-s;
  else if(u_shape==1){ vec2 q=abs(p)-vec2(s-u_round); d=length(max(q,0.))+min(max(q.x,q.y),0.)-u_round; }
  else if(u_shape==2) d=sdPoly(p,s*0.8,3.)-u_round;
  else if(u_shape==3) d=sdPoly(p,s,6.)-u_round;
  else if(u_shape==4) d=sdStar(p,s*1.1,u_points,u_inner)-u_round;
  else if(u_shape==5) d=sdHeart(p/(s*1.6))*s*1.6;
  else if(u_shape==6) d=abs(length(p)-s*0.8)-s*0.2;
  else if(u_shape==7){ vec2 q=abs(p); d=min(max(q.x-s*0.3,q.y-s),max(q.y-s*0.3,q.x-s))-u_round; }
  else if(u_shape==8) d=(abs(p.x)+abs(p.y)-s)*0.7071-u_round;
  else { float a=atan(p.y,p.x); d=length(p)-s*(1.+0.15*sin(a*3.+uPhase*TAU)+0.08*sin(a*5.-uPhase*TAU*2.)); }
  float px=fwidth(d);
  float fill=smoothstep(px,-px,d);
  float glow=exp(-max(d,0.)*(24./max(u_soft,0.02)))*u_soft;
  outColor=vec4(mix(u_bg,u_fg,clamp(fill+glow,0.,1.)),1.);
}`),
});

defGen({
  id: 'text', name: 'Type', icon: 'type', desc: 'Your words, set big. Scroll, tile and repeat.',
  params: [
    { k: 'text', l: 'Text', t: 'text', def: 'PHOSPHOR', multiline: true },
    { k: 'font', l: 'Font', t: 'select', def: 'Chakra Petch', opts: FONT_OPTS, font: true, tip: 'Over 30 typefaces. Web fonts download the first time you pick them.' },
    { k: 'weight', l: 'Weight', t: 'select', def: '700', opts: [['300', 'Light'], ['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']] },
    { k: 'size', l: 'Size', t: 'range', min: 0.05, max: 1.5, step: 0.005, def: 0.32 },
    { k: 'track', l: 'Tracking', t: 'range', min: -0.1, max: 0.6, step: 0.005, def: 0.04 },
    { k: 'lead', l: 'Line height', t: 'range', min: 0.7, max: 2, step: 0.01, def: 1 },
    { k: 'align', l: 'Align', t: 'seg', def: 'center', opts: [['left', 'Left'], ['center', 'Center'], ['right', 'Right']] },
    { k: 'vpos', l: 'Vertical position', t: 'range', min: -1, max: 1, step: 0.01, def: 0, tip: 'Move the text block up or down.' },
    { k: 'italic', l: 'Italic', t: 'bool', def: false },
    { k: 'outline', l: 'Outline', t: 'bool', def: false },
    { k: 'tile', l: 'Tile', t: 'bool', def: false },
    { k: 'scrollX', l: 'Scroll X', ...SPIN, def: 0 },
    { k: 'scrollY', l: 'Scroll Y', ...SPIN, def: 0 },
    { k: 'fg', l: 'Ink', t: 'color', def: '#ffffff' },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
  ],
  run(ctx, p) {
    const { w, h } = ctx;
    Fonts.ensure(p.font);
    const key = ['txt', Fonts.epoch, p.text, p.font, p.weight, p.size, p.track, p.lead, p.italic, p.outline, p.fg, p.bg, p.align, p.vpos, w, h].join('|');
    const tex = ctx.E.canvasTexture(key, w, h, (c) => {
      c.fillStyle = p.bg; c.fillRect(0, 0, w, h);
      let fs = Math.max(4, p.size * Math.min(w, h) * 1.4);
      const lines = String(p.text || '').split('\n');
      const setFont = () => { c.font = `${p.italic ? 'italic ' : ''}${p.weight} ${fs}px "${p.font}", system-ui, sans-serif`; try { c.letterSpacing = `${p.track * fs}px`; } catch {} };
      setFont();
      // shrink to fit the width (unless tiling, where overflow is the point)
      const widest = Math.max(...lines.map((l) => c.measureText(l).width));
      if (!p.tile && widest > w * 0.92) { fs *= (w * 0.92) / widest; setFont(); }
      const al = p.align || 'center', tx = al === 'left' ? w * 0.05 : al === 'right' ? w * 0.95 : w / 2;
      c.textAlign = al; c.textBaseline = 'middle';
      const lh = fs * p.lead, cy = h / 2 + (p.vpos || 0) * (h / 2 - lh * lines.length / 2);
      lines.forEach((ln, i) => {
        const y = cy + (i - (lines.length - 1) / 2) * lh;
        if (p.outline) { c.strokeStyle = p.fg; c.lineWidth = Math.max(1, fs * 0.025); c.strokeText(ln, tx, y); }
        else { c.fillStyle = p.fg; c.fillText(ln, tx, y); }
      });
    });
    return ctx.pass('gen:text', FRAG_TEXT, { uText: tex, uOff: [ctx.phase * p.scrollX, ctx.phase * p.scrollY], uTile: p.tile ? 1 : 0, uBgc: hex01(p.bg) }, null);
  },
});
const FRAG_TEXT = frag(`
uniform sampler2D uText; uniform vec2 uOff; uniform int uTile; uniform vec3 uBgc;
void main(){
  vec2 uv=vUv + vec2(-uOff.x, uOff.y);
  if(uTile==1){ uv=fract(uv*vec2(1.,1.)); }
  else if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){ uv=fract(uv); }
  outColor=vec4(texture(uText,uv).rgb,1.);
}`);

defGen({
  id: 'solid', name: 'Solid', icon: 'square', desc: 'A flat color. Useful under generative effects.',
  params: [{ k: 'color', l: 'Color', t: 'color', def: '#808080' }],
  frag: frag(`uniform vec3 u_color; void main(){ outColor=vec4(u_color,1.); }`),
});

// Generators whose output changes over time even with no LFOs
// ---- Glow clouds: luminous, flowing nebula; the cursor carries a light through it ----
defGen({
  id: 'clouds', name: 'Glow Clouds', icon: 'noise', desc: 'Soft, glowing clouds of colored light that drift in a seamless loop. The cursor shines a light through them.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#03020a', '#2a0f5c', '#7b2cff', '#ff4fd8', '#ffd0f5'] },
    { k: 'scale', l: 'Scale', t: 'range', min: 0.3, max: 4, step: 0.01, def: 1.2 },
    { k: 'flow', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'warp', l: 'Swirl', t: 'range', min: 0, max: 3, step: 0.01, def: 0.8 },
    { k: 'density', l: 'Density', t: 'range', min: 0, max: 1, step: 0.01, def: 0.55 },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'rays', l: 'Light rays', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'stars', l: 'Stars', t: 'range', min: 0, max: 1, step: 0.01, def: 0.12 },
    { k: 'cursor', l: 'Cursor light', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.8, tip: 'A light that follows the cursor in the editor and in web embeds.' },
  ],
  uniforms(p, ctx) {
    const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main';
    return { uM: [IX.mouseX * ctx.w / 2 / m, -IX.mouseY * ctx.h / 2 / m], uHov: live ? IX.hover * p.cursor : 0 };
  },
  frag: frag(GEN_CENTER + `
uniform float u_scale,u_flow,u_warp,u_density,u_glow,u_rays,u_stars,u_cursor; uniform vec2 uM; uniform float uHov;
float cl(vec2 p, vec2 lp){
  vec3 q = vec3(p, 0.);
  vec2 w = vec2(fbm(vec3(p*0.8 + lp, 1.7), 3, 2.0, 0.5), fbm(vec3(p*0.8 - lp.yx + 3.1, 4.2), 3, 2.0, 0.5));
  return fbm(vec3(p + w*u_warp + lp*0.6, 0.5 + lp.x*0.2), 5, 1.9, 0.48);
}
void main(){
  vec2 uv = P(); vec2 p = uv*u_scale*1.6;
  float a = uPhase*TAU*u_flow; vec2 lp = vec2(cos(a), sin(a))*0.55;      // circle through noise space: seamless loop
  float n = cl(p, lp);
  float d = smoothstep(0.4 - u_density*0.3, 1.0, n*0.5 + 0.5); d = d*d*(3.-2.*d);
  // light: a soft key from the upper left, plus the cursor lamp
  float lc = exp(-dot(uv - uM, uv - uM) * 4.5) * uHov;
  float key = 0.35 + 0.65*smoothstep(1.4, -0.4, length(uv - vec2(-0.6, 0.55)));
  float l = d * (key + lc*1.3);
  // rays streaming away from the cursor lamp (and from the key when no cursor)
  vec2 src = mix(vec2(-0.6, 0.55), uM, clamp(uHov, 0., 1.)); vec2 dir = uv - src; float acc = 0.;
  if (u_rays > 0.) for (int i = 0; i < 8; i++) { float t = float(i)/8.; vec2 sp = (src + dir*t)*u_scale*1.6; acc += smoothstep(0.3, 0.9, fbm(vec3(sp + lp*0.6, 0.5), 3, 2.0, 0.5)*0.5 + 0.5); }
  float rays = (1. - acc/8.) * exp(-length(dir)*1.6) * u_rays;
  vec3 col = palRamp(clamp(l*0.9, 0., 1.));
  col += palRamp(0.95) * (pow(l, 3.)*u_glow*0.5 + rays*0.7 + lc*(0.15 + d)*u_glow*0.35);
  col = 1. - exp(-col * 1.25);                      // soft highlight roll-off: light never clips harshly
  col *= 1. - 0.35*smoothstep(0.5, 1.3, length(uv));
  // stars behind the gas
  vec2 sg = floor(pxTop()/S(3.)); float h = hash12(sg + uSeed);
  float tw = 0.6 + 0.4*sin(uPhase*TAU*2. + h*40.);
  col += vec3(step(1. - u_stars*0.012, h)) * (1. - d) * tw;
  outColor = vec4(col, 1.);
}`),
});

// ---- Light Streaks: hyperspace light trails streaming toward the viewer (web hero backgrounds) ----
defGen({
  id: 'streaks', name: 'Light Streaks', icon: 'stars', desc: 'Streams of colored light rushing toward you, like a hyperspace jump. A calm, glowing hero background that leans gently toward the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#2b5bff', '#7b5cff', '#ff4fd8', '#ffb35c', '#5fe3ff'] },
    { k: 'count', l: 'Streaks', t: 'range', min: 20, max: 600, step: 1, def: 280 },
    { k: 'speed', l: 'Speed', t: 'range', min: 0, max: 6, step: 1, def: 1, unit: '×', tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'squash', l: 'Flatten', t: 'range', min: 1, max: 6, step: 0.01, def: 2.2, tip: 'Squeezes the streaks into a horizontal lens.' },
    { k: 'thick', l: 'Thickness', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.35 },
    { k: 'length', l: 'Length', t: 'range', min: 0.1, max: 1, step: 0.01, def: 0.55 },
    { k: 'density', l: 'Density', t: 'range', min: 0.05, max: 1, step: 0.01, def: 0.75 },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 3, step: 0.01, def: 1.5 },
    { k: 'core', l: 'Hole', t: 'range', min: 0, max: 0.6, step: 0.01, def: 0.18, tip: 'A calm, dark center for a headline.' },
    { k: 'follow', l: 'Cursor lean', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'bg', l: 'Background', t: 'color', def: '#05060a' },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow, -IX.mouseY * p.follow] : [0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform float u_count,u_speed,u_squash,u_thick,u_length,u_density,u_glow,u_core; uniform vec3 u_bg; uniform vec2 uM;
void main(){
  vec2 p = P() - uM*0.12; p.y -= p.x*uM.y*0.15;
  vec2 q = vec2(p.x, p.y*u_squash);
  float r = length(q), a = atan(q.y, q.x);
  vec3 col = u_bg;
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float x = (a/6.2831853 + 0.5)*u_count*(0.7 + fl*0.45) + fl*17.3;
    float id = floor(x), f = fract(x);
    float h = hash12(vec2(id, fl*7.1 + uSeed)), h2 = hash12(vec2(id*1.7 + 3.1, fl + uSeed));
    if (h2 > u_density) continue;
    float w = 0.05 + 0.45*u_thick*h;
    float line = smoothstep(w, 0., abs(f - 0.5));
    float z = log(r + 0.03)*(1.2 + h);
    float dash = fract(z - uPhase*u_speed*(1. + floor(h*2.)) - h*5.);
    float seg = smoothstep(0., 0.08, dash)*smoothstep(u_length, u_length*0.25, dash);
    float horiz = pow(1. - abs(sin(a)), 1.5);                         // gather toward the horizon, like a lens flare
    float fade = smoothstep(u_core, u_core + 0.35, r)*smoothstep(2.4, 0.5, r)*(0.35 + 0.65*horiz);
    vec3 c = palRamp(fract(h*1.7 + fl*0.23));
    col += c*line*seg*fade*u_glow*(0.55 + 0.45*h)*(1.0 - fl*0.25);
    col += vec3(1.)*pow(line, 6.)*seg*fade*u_glow*0.35;
    col += c*smoothstep(0.5, 0., abs(f - 0.5))*seg*fade*u_glow*0.15;
  }
  col += palRamp(0.35)*exp(-abs(p.y)*u_squash*5.)*0.06*u_glow*smoothstep(u_core*0.5, u_core + 0.6, abs(p.x));
  outColor = vec4(1. - exp(-col*1.2) + u_bg*0., 1.);
}`),
});

// ---- Ribbons: silky, twisting bands of color flowing across the frame ----
defGen({
  id: 'ribbons', name: 'Ribbons', icon: 'wave', desc: 'Silky ribbons of color that twist and flow across the frame in a seamless loop, and bulge toward the cursor. Try a glyph or dither effect on top.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#e2342f', '#f7b733', '#3ddc84', '#2ec5ff', '#3a2cff'] },
    { k: 'look', l: 'Look', t: 'seg', def: 'flat', opts: [['flat', 'Flat'], ['silk', 'Glossy 3D']], tip: 'Flat bands of color, or a lit, iridescent 3D ribbon.' },
    { k: 'count', l: 'Ribbons', t: 'range', min: 1, max: 6, step: 1, def: 1 },
    { k: 'width', l: 'Width', t: 'range', min: 0.03, max: 0.6, step: 0.005, def: 0.2 },
    { k: 'twist', l: 'Twist', t: 'range', min: 0, max: 6, step: 0.1, def: 2.5, tip: 'How often the ribbon turns over, narrowing to an edge.' },
    { k: 'waves', l: 'Waviness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'angle', l: 'Angle', t: 'range', min: -90, max: 90, step: 1, def: 28, unit: '°' },
    { k: 'speed', l: 'Flow', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'soft', l: 'Edge softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.2 },
    { k: 'shade', l: 'Fold shading', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'gloss', l: 'Gloss', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, show: (p) => p.look === 'silk' },
    { k: 'spread', l: 'Spacing', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, show: (p) => p.count > 1 },
    { k: 'cursor', l: 'Cursor pull', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35, tip: 'The ribbon swells toward the cursor, in the editor and in web embeds.' },
    { k: 'bg', l: 'Background', t: 'color', def: '#f4f4f2' },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * ctx.w / 2 / Math.min(ctx.w, ctx.h), -IX.mouseY * ctx.h / 2 / Math.min(ctx.w, ctx.h), IX.hover * p.cursor] : [0, 0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform float u_count,u_width,u_twist,u_waves,u_angle,u_speed,u_soft,u_shade,u_spread,u_gloss; uniform int u_look; uniform vec3 u_bg; uniform vec3 uM;
void main(){
  float a = radians(u_angle); mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  vec2 p = R * P(); vec2 m = R * uM.xy;
  float t = uPhase * TAU * u_speed;
  vec3 col = u_bg;
  for (int i = 0; i < 6; i++) {
    if (float(i) >= u_count) break;
    float fi = float(i), h = hash12(vec2(fi, uSeed + 3.));
    float off = (fi - (u_count - 1.) * 0.5) * u_spread * 0.4;
    float y = off + u_waves * (0.22 * sin(p.x * 2.1 + t + h * 6.) + 0.08 * sin(p.x * 4.3 - t * 2. + h * 3.));
    y += uM.z * 0.16 * exp(-pow((p.x - m.x) * 2.4, 2.)) * clamp((m.y - y) * 4., -1., 1.);   // swell toward the cursor
    float ph = p.x * u_twist + t + h * 4.;
    float tw = cos(ph);                                                    // twisting: narrows to an edge, then flips
    float w = u_width * (0.06 + 0.94 * abs(tw));
    float v = (p.y - y) / max(w, 1e-4);                                    // -1..1 across the ribbon
    float aa = fwidth(v) * 1.5 + u_soft * 0.5;
    float alpha = 1. - smoothstep(1. - aa, 1., abs(v));
    float side = tw < 0. ? 0.5 - v * 0.5 : v * 0.5 + 0.5;                   // the back face shows the gradient reversed
    vec3 c = palRamp(clamp(side, 0., 1.));
    c *= 1. - u_shade * 0.6 * (1. - abs(tw));                              // darker where it folds over
    c += vec3(1.) * pow(max(1. - abs(v), 0.), 8.) * 0.15 * abs(tw);        // a sheen down the middle
    if (u_look == 1) {
      // lit 3D ribbon: the surface normal turns with the twist and curls slightly across the width
      vec3 n = normalize(vec3(0., -sin(ph) + v * 0.35 * tw, tw)); if (n.z < 0.) n = -n;
      vec3 Ld = normalize(vec3(-0.35, 0.55, 0.75));
      float dif = max(dot(n, Ld), 0.), spec = pow(max(dot(reflect(-Ld, n), vec3(0., 0., 1.)), 0.), 18.);
      vec3 iri = palRamp(fract(0.15 + 0.85 * (0.5 + 0.5 * dot(n, vec3(0.2, 0.75, 0.3))) + side * 0.15));
      c = iri * (0.18 + 0.95 * dif) * (1. - u_shade * 0.5 * (1. - abs(tw))) + vec3(1.) * spec * u_gloss * 0.7;
    }
    col = mix(col, c, alpha);
  }
  outColor = vec4(col, 1.);
}`),
});

// ---- Horizon: a planet's edge with a burst of light rising over it; the light follows the cursor ----
defGen({
  id: 'horizon', name: 'Horizon Glow', icon: 'sun', desc: 'A dark planet edge with a nebula of light bursting over it. The light slides along the horizon toward the cursor and swells when you hover. A space or launch backdrop.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#00030a', '#002a6b', '#0a6cff', '#7cc4ff', '#f2f8ff'] },
    { k: 'level', l: 'Horizon height', t: 'range', min: -0.5, max: 0.4, step: 0.01, def: -0.28 },
    { k: 'curve', l: 'Curvature', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'bright', l: 'Brightness', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'flare', l: 'Line flare', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.8, tip: 'The thin light running along the horizon.' },
    { k: 'nebula', l: 'Nebula', t: 'range', min: 0, max: 1.5, step: 0.01, def: 0.8, tip: 'Wisps of light rising above the glow.' },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'follow', l: 'Follow cursor', t: 'range', min: 0, max: 1, step: 0.01, def: 0.6, tip: 'The light moves along the horizon toward the cursor and brightens on hover.' },
    { k: 'stars', l: 'Stars', t: 'range', min: 0, max: 1, step: 0.01, def: 0.15 },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * ctx.w / 2 / Math.min(ctx.w, ctx.h) * p.follow, IX.hover * p.follow] : [0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform float u_level,u_curve,u_bright,u_flare,u_nebula,u_speed,u_stars; uniform vec2 uM;
void main(){
  vec2 p = P();
  float lx = uM.x * 0.8;                                         // light position along the horizon
  float hy = u_level - u_curve * 0.35 * p.x * p.x;               // curved planet edge
  float d = p.y - hy;                                           // distance above the edge
  float a = uPhase * TAU * u_speed; vec2 lp = vec2(cos(a), sin(a)) * 0.4;
  float boost = u_bright * (1. + uM.y * 0.5);
  vec3 col = palRamp(0.) ;
  // stars in the sky
  vec2 sg = floor(pxTop() / S(2.5)); float h = hash12(sg + uSeed);
  col += vec3(step(1. - u_stars * 0.01, h)) * smoothstep(0., 0.3, d) * (0.5 + 0.5 * sin(uPhase * TAU * 2. + h * 50.));
  if (d > 0.) {
    vec2 q = vec2((p.x - lx) * 1.2, d);
    float core = exp(-dot(q * vec2(2.6, 6.), q * vec2(2.6, 6.)));            // hot spot on the edge
    float halo = exp(-length(q * vec2(1.1, 2.2)) * 2.2);                     // wide soft glow
    float line = exp(-d * 70.) * exp(-abs(p.x - lx) * 0.9);                  // thin light along the rim
    float n = fbm(vec3(q * vec2(2.2, 3.) + vec2(0., -uPhase * u_speed) + lp, 1.3 + lp.x), 5, 2., 0.5) * 0.5 + 0.5;
    float wisps = smoothstep(0.45, 0.95, n) * exp(-length(q * vec2(1.8, 1.4)) * 2.4) * u_nebula;
    float L = (core * 1.3 + halo * 0.55 + wisps * 1.2) * boost + line * u_flare * boost;
    col += palRamp(clamp(0.25 + L * 0.7, 0., 1.)) * L;
  } else {
    // the planet: dark, with a faint lit rim just below the edge
    col = palRamp(0.) * 0.6 + palRamp(0.45) * exp(d * 40.) * 0.25 * boost * exp(-abs(p.x - lx) * 1.2);
  }
  col = 1. - exp(-col * 1.3);
  outColor = vec4(col, 1.);
}`),
});

// ---- Tunnel: neon frames streaming toward the viewer, like flying slowly down a corridor ----
defGen({
  id: 'neontunnel', name: 'Neon Tunnel', icon: 'square', desc: 'Glowing neon frames rushing slowly toward you, as if flying down a corridor. Rectangles, rounded frames or rings, in a seamless loop. Leans with the cursor.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#0a2cff', '#1e7bff', '#28e0ff', '#c8fbff'] },
    { k: 'shape', l: 'Shape', t: 'seg', def: 'rect', opts: [['rect', 'Frames'], ['round', 'Rounded'], ['ring', 'Rings']] },
    { k: 'count', l: 'Frames', t: 'range', min: 3, max: 24, step: 1, def: 10 },
    { k: 'speed', l: 'Speed', t: 'range', min: 0, max: 4, step: 1, def: 1, unit: '×', tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'thick', l: 'Line width', t: 'range', min: 0.1, max: 1, step: 0.01, def: 0.35 },
    { k: 'aspect', l: 'Aspect', t: 'range', min: 0.5, max: 2.5, step: 0.01, def: 1.6 },
    { k: 'scan', l: 'LED dots', t: 'range', min: 0, max: 1, step: 0.01, def: 0.7, tip: 'Breaks the lines into tiny LED segments.' },
    { k: 'pulse', l: 'Flash', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'Frames flash in sequence as they pass.' },
    { k: 'bend', l: 'Lens bulge', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'follow', l: 'Cursor lean', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4 },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
  ],
  uniforms(p, ctx) { const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * ctx.w / 2 / m * p.follow, -IX.mouseY * ctx.h / 2 / m * p.follow] : [0, 0], uShape: ({ rect: 0, round: 1, ring: 2 })[p.shape] ?? 0 }; },
  frag: frag(GEN_CENTER + `
uniform float u_count,u_speed,u_thick,u_aspect,u_scan,u_pulse,u_bend; uniform float uShape; uniform vec3 u_bg; uniform vec2 uM;
float shapeD(vec2 q){
  q.x /= u_aspect;
  if (uShape > 1.5) return length(q);
  if (uShape > 0.5) { vec2 a = abs(q) - 0.7; return length(max(a, 0.)) + 0.3 + min(max(a.x, a.y), 0.); }
  return max(abs(q.x), abs(q.y));
}
void main(){
  vec2 p = P();
  p *= 1. + u_bend * 0.35 * dot(p, p);                          // barrel bulge
  vec3 col = u_bg;
  float N = u_count;
  for (int i = 0; i < 24; i++) {
    if (float(i) >= N) break;
    float z = fract(float(i) / N + uPhase * u_speed);                // 0 far .. 1 near; integer speeds loop
    float s = 0.04 + pow(z, 2.2) * 1.6;                             // perspective growth
    vec2 c = uM * (1. - z) * 0.5;                                    // far frames lean with the cursor
    float d = shapeD((p - c) / s) * s;
    float w = 0.002 + u_thick * 0.012 * (0.3 + z * 1.7);
    float line = exp(-pow(abs(d - s * 0.5) / w, 2.));
    float glow = exp(-abs(d - s * 0.5) / (w * 5.)) * 0.35;
    // LED segments along the line
    vec2 g = pxTop() / S(3.);
    float led = mix(1., 0.35 + 0.65 * step(0.45, fract(g.x)) * step(0.3, fract(g.y * 0.5)), u_scan);
    float fade = smoothstep(0., 0.25, z) * smoothstep(1., 0.82, z);
    float flash = mix(1., 0.4 + 1.2 * pow(0.5 + 0.5 * cos((z * 3. - uPhase * u_speed * 3.) * TAU), 6.), u_pulse);
    vec3 cc = palRamp(clamp(z * 0.9 + 0.1 * hash12(vec2(float(i), uSeed)), 0., 1.));
    col += cc * (line * led + glow) * fade * flash;
  }
  outColor = vec4(1. - exp(-col * 1.4), 1.);
}`),
});

// ---- Orbit Rings: thin rings drifting on orbits, melting together with soft nodes where they meet ----
defGen({
  id: 'orbitrings', name: 'Orbit Rings', icon: 'cells', desc: 'Thin rings drifting on slow orbits. Where they touch they melt together into soft glowing nodes, like liquid wire. Bold on a flat color.',
  params: [
    { k: 'count', l: 'Rings', t: 'range', min: 2, max: 10, step: 1, def: 6 },
    { k: 'size', l: 'Ring size', t: 'range', min: 0.1, max: 0.8, step: 0.01, def: 0.42 },
    { k: 'line', l: 'Line width', t: 'range', min: 0.001, max: 0.03, step: 0.0005, def: 0.004 },
    { k: 'merge', l: 'Melt', t: 'range', min: 0, max: 0.3, step: 0.005, def: 0.09, tip: 'How softly rings fuse where they meet.' },
    { k: 'speed', l: 'Orbit', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'wander', l: 'Orbit size', t: 'range', min: 0, max: 0.8, step: 0.01, def: 0.3 },
    { k: 'cursor', l: 'Cursor ring', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5, tip: 'An extra ring follows the cursor and melts into the others.' },
    { k: 'fg', l: 'Line', t: 'color', def: '#e3a8f5' },
    { k: 'bg', l: 'Background', t: 'color', def: '#bf2632' },
  ],
  uniforms(p, ctx) { const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * ctx.w / 2 / m, -IX.mouseY * ctx.h / 2 / m, IX.hover * p.cursor] : [0, 0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform float u_count,u_size,u_line,u_merge,u_speed,u_wander; uniform vec3 u_fg,u_bg; uniform vec3 uM;
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
void main(){
  vec2 p = P();
  float t = uPhase * TAU * u_speed;
  float d = 1e3, k = max(u_merge, 1e-4);
  for (int i = 0; i < 10; i++) {
    if (float(i) >= u_count) break;
    float fi = float(i), h = hash12(vec2(fi, uSeed + 1.)), h2 = hash12(vec2(fi + 9., uSeed));
    vec2 home = (vec2(h, h2) - 0.5) * vec2(1.5, 0.9);
    vec2 c = home + u_wander * 0.4 * vec2(cos(t + h * TAU), sin(t * (h2 > 0.5 ? 1. : -1.) + h2 * TAU));
    float r = u_size * (0.6 + 0.8 * hash12(vec2(fi + 4., uSeed + 2.)));
    d = smin(d, abs(length(p - c) - r), k);
  }
  if (uM.z > 0.001) d = smin(d, abs(length(p - uM.xy) - u_size * 0.5 * uM.z) + (1. - uM.z) * 0.2, k);
  float px = fwidth(d);
  float m = 1. - smoothstep(u_line - px, u_line + px, d);
  outColor = vec4(mix(u_bg, u_fg, m), 1.);
}`),
});

// ---- Mesh Gradient: soft blobs of color drifting into each other, the workhorse web backdrop ----
defGen({
  id: 'mesh', name: 'Mesh Gradient', icon: 'gradient', desc: 'Soft pools of color that drift and blend into each other in a seamless loop: the go-to modern web backdrop. Add grain, fluted glass or a blur on top.',
  params: [
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#1a2ea8', '#3a5cff', '#7a5cff', '#9fe3e6', '#d6f5e4'] },
    { k: 'spread', l: 'Blend', t: 'range', min: 0.5, max: 4, step: 0.01, def: 1.8, tip: 'Low: soft and hazy. High: distinct pools of color.' },
    { k: 'speed', l: 'Drift', ...SPIN, def: 1, tip: 'Loops per cycle. Integers loop perfectly.' },
    { k: 'roam', l: 'Movement', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'warp', l: 'Swirl', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'grain', l: 'Grain', t: 'range', min: 0, max: 0.3, step: 0.005, def: 0.04 },
    { k: 'cursor', l: 'Cursor color', t: 'range', min: 0, max: 1, step: 0.01, def: 0.4, tip: 'One pool of color follows the cursor, in the editor and in web embeds.' },
  ],
  uniforms(p, ctx) { const m = Math.min(ctx.w, ctx.h), live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * ctx.w / 2 / m, -IX.mouseY * ctx.h / 2 / m, IX.hover * p.cursor] : [0, 0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform float u_spread,u_speed,u_roam,u_warp,u_grain; uniform vec3 uM;
void main(){
  vec2 p = P();
  float t = uPhase * TAU * u_speed; vec2 lp = vec2(cos(t), sin(t)) * 0.5;
  p += u_warp * 0.35 * vec2(fbm(vec3(p * 1.2 + lp, 1.), 3, 2., 0.5), fbm(vec3(p * 1.2 - lp.yx, 4.), 3, 2., 0.5));
  vec3 acc = vec3(0.); float wsum = 0.;
  int N = max(uPalN, 2);
  for (int i = 0; i < 8; i++) {
    if (i >= N) break;
    float fi = float(i), h = hash12(vec2(fi, uSeed + 2.)), h2 = hash12(vec2(fi + 5., uSeed));
    vec2 c = (vec2(h, h2) - 0.5) * vec2(1.6, 1.0);
    c += u_roam * 0.35 * vec2(cos(t + h * TAU), sin(t * (h2 > 0.5 ? 1. : -1.) + h2 * TAU));
    if (i == 0 && uM.z > 0.001) c = mix(c, uM.xy, clamp(uM.z, 0., 1.));
    float w = 1. / pow(dot(p - c, p - c) + 0.02, u_spread);
    acc += palAt(i) * w; wsum += w;
  }
  vec3 col = acc / wsum;
  col += (hash12(pxTop() + fract(uPhase * 7.) * 100.) - 0.5) * u_grain;
  outColor = vec4(col, 1.);
}`),
});

// ---- Glow Orb: a luminous sphere with swirling nebula or light bands inside (AI loaders, hero objects) ----
defGen({
  id: 'gloworb', name: 'Glow Orb', icon: 'sparkle', desc: 'A glowing sphere with a swirling nebula or streaking light bands inside. Made for AI loaders, buttons and hero objects. Follows the cursor slightly.',
  params: [
    { k: 'style', l: 'Inside', t: 'seg', def: 'nebula', opts: [['nebula', 'Nebula'], ['bands', 'Light bands'], ['plasma', 'Plasma']] },
    { k: 'pal', l: 'Colors', t: 'palette', def: ['#14063a', '#4b1fd1', '#8a5cff', '#d2b8ff'] },
    { k: 'size', l: 'Size', t: 'range', min: 0.2, max: 1.6, step: 0.01, def: 0.8 },
    { k: 'speed', l: 'Swirl speed', t: 'range', min: -4, max: 4, step: 1, def: 1, unit: '×' },
    { k: 'swirl', l: 'Turbulence', t: 'range', min: 0, max: 3, step: 0.01, def: 1.3 },
    { k: 'detail', l: 'Detail', t: 'range', min: 0.5, max: 6, step: 0.01, def: 1.8 },
    { k: 'rim', l: 'Rim light', t: 'range', min: 0, max: 2, step: 0.01, def: 1 },
    { k: 'glow', l: 'Outer glow', t: 'range', min: 0, max: 2, step: 0.01, def: 0.9 },
    { k: 'follow', l: 'Cursor lean', t: 'range', min: 0, max: 1, step: 0.01, def: 0.3 },
    { k: 'bg', l: 'Background', t: 'color', def: '#09090c' },
  ],
  uniforms(p, ctx) { const live = ctx.ns === 'main'; return { uM: live ? [IX.mouseX * p.follow, -IX.mouseY * p.follow] : [0, 0] }; },
  frag: frag(GEN_CENTER + `
uniform int u_style; uniform float u_size,u_speed,u_swirl,u_detail,u_rim,u_glow; uniform vec3 u_bg; uniform vec2 uM;
void main(){
  vec2 p = P(); float R = u_size*0.42; vec2 c0 = uM*0.04;
  vec2 d = (p - c0)/R; float r = length(d);
  float px = 1.5/(min(uRes.x, uRes.y)*R);
  vec3 bgc = u_bg + palRamp(0.7)*exp(-max(r - 1., 0.)*3.)*0.45*u_glow*step(1., r + px);
  vec3 col = bgc;
  if (r < 1. + px) {
    float z = sqrt(max(1. - r*r, 0.)); vec3 n = vec3(d, z);
    float a = uPhase*6.2831853*u_speed, ca = cos(a), sa = sin(a);
    n.xz = mat2(ca, -sa, sa, ca)*n.xz;
    n.xy += uM*0.25*z;
    vec3 ins;
    if (u_style == 1) {
      float nz = fbm(n*2.4 + vec3(ca, sa, 0.)*0.3, 3, 2., 0.5);
      float b = sin((n.y + nz*0.22*u_swirl)*u_detail*9.);
      ins = palRamp(0.05)*0.5 + palRamp(0.95)*pow(max(b, 0.), 14.)*1.4*(0.3 + 0.7*z);
    } else {
      vec3 q = n*u_detail;
      vec3 w = vec3(fbm(q + 1.7, 3, 2., 0.5), fbm(q + 4.3, 3, 2., 0.5), fbm(q + 7.9, 3, 2., 0.5));
      float v = fbm(q + w*u_swirl, 5, 2., 0.5)*0.5 + 0.5;
      if (u_style == 2) v = 0.5 + 0.5*sin(v*9. + w.x*3.);
      ins = palRamp(clamp(v*1.1, 0., 1.))*(0.55 + 0.45*z);
    }
    float fres = pow(1. - z, 3.);
    ins += palRamp(1.)*fres*u_rim;
    ins += vec3(1.)*pow(max(dot(normalize(vec3(d, z)), normalize(vec3(-0.45, 0.55, 0.7))), 0.), 40.)*0.35;
    col = mix(bgc, ins, smoothstep(1. + px, 1. - px, r));
  }
  outColor = vec4(col, 1.);
}`),
});

const GEN_ANIMATED = (g, p) => {
  if (!g) return false;
  switch (g) {
    case 'orb': return p.spinY || p.spinX || p.shape === 'metaballs' || p.shape === 'blob' || p.wobble > 0 || p.mat === 'liquid' || p.mat === 'iridescent';
    case 'clouds': return p.flow !== 0;
    case 'streaks': return p.speed !== 0;
    case 'mesh': case 'ribbons': case 'horizon': case 'neontunnel': case 'orbitrings': return p.speed !== 0;
    case 'gloworb': return p.speed !== 0;
    case 'gradient': return !!p.spin;
    case 'noise': case 'liquid': case 'topo': return p.speed > 0;
    case 'text': return p.scrollX || p.scrollY;
    case 'shape': return p.spin || p.pulse > 0 || p.shape === 'blob';
    case 'blocks': case 'solid': return false;
    case 'stars': return true;
    default: return p.speed !== 0;
  }
};
