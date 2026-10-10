// ============================================================
// Line family: edges, ink, crosshatch, contours, engraving
// ============================================================

const GLSL_SOBEL = `
float L(vec2 p){ return luma(srcTop(p).rgb); }
vec2 sobel(vec2 p, float r){
  float tl=L(p+vec2(-r,-r)), t=L(p+vec2(0,-r)), tr=L(p+vec2(r,-r)), l=L(p+vec2(-r,0)), rr=L(p+vec2(r,0)), bl=L(p+vec2(-r,r)), b=L(p+vec2(0,r)), br=L(p+vec2(r,r));
  return vec2(tr+2.*rr+br-tl-2.*l-bl, bl+2.*b+br-tl-2.*t-tr);
}`;

defEffect({
  id: 'edges', name: 'Edge Detect', cat: 'Line', icon: 'edges', desc: 'Sobel, Laplacian and neon outlines.',
  params: [
    { k: 'algo', l: 'Operator', t: 'seg', def: 'sobel', opts: [['sobel', 'Sobel'], ['laplace', 'Laplacian'], ['neon', 'Neon']] },
    { k: 'radius', l: 'Radius', t: 'range', min: 0.5, max: 6, step: 0.1, def: 1, unit: 'px' },
    { k: 'strength', l: 'Strength', t: 'range', min: 0.2, max: 8, step: 0.01, def: 2 },
    { k: 'threshold', l: 'Threshold', t: 'range', min: 0, max: 1, step: 0.005, def: 0.12 },
    { k: 'mix', l: 'Keep image', t: 'range', min: 0, max: 1, step: 0.01, def: 0 },
    { k: 'line', l: 'Lines', t: 'color', def: '#ffffff' },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
    { k: 'invert', l: 'Invert', t: 'bool', def: false },
  ],
  frag: frag(GLSL_SOBEL + `
uniform int u_algo,u_invert; uniform float u_radius,u_strength,u_threshold,u_mix; uniform vec3 u_line,u_bg;
void main(){
  vec2 p=pxTop(); float r=max(u_radius*uScale,0.5); float e; vec3 src=srcTop(p).rgb; vec3 lc=u_line;
  if(u_algo==1){ e=abs(4.*L(p)-L(p+vec2(r,0))-L(p-vec2(r,0))-L(p+vec2(0,r))-L(p-vec2(0,r))); }
  else { vec2 g=sobel(p,r); e=length(g)*0.25; if(u_algo==2){ float a=atan(g.y,g.x); lc=hsv2rgb(vec3(fract(a/TAU+uPhase),0.85,1.)); } }
  e=smoothstep(u_threshold, u_threshold+0.1, e*u_strength);
  if(u_invert==1) e=1.-e;
  vec3 base=mix(u_bg, src, u_mix);
  outColor=overBg(base, lc, e);
}`),
});

defEffect({
  id: 'ink', name: 'Ink Sketch', cat: 'Line', icon: 'pen', desc: 'XDoG line art: graphic-novel inks from any photo.',
  params: [
    { k: 'sigma', l: 'Line scale', t: 'range', min: 0.4, max: 6, step: 0.05, def: 1.4, unit: 'px' },
    { k: 'p', l: 'Sharpness', t: 'range', min: 1, max: 60, step: 0.5, def: 22 },
    { k: 'eps', l: 'Threshold', t: 'range', min: -0.2, max: 0.6, step: 0.005, def: 0.12 },
    { k: 'phi', l: 'Softness', t: 'range', min: 1, max: 200, step: 1, def: 60 },
    { k: 'shade', l: 'Shading', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 },
    { k: 'ink', l: 'Ink', t: 'color', def: '#10131a' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f2ede1' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  run(ctx, p, input) {
    const s = p.sigma * ctx.scale;
    const a = ctx.blur(input, s * 2), b = ctx.blur(input, s * 3.2);
    const out = ctx.pass('fx:ink', FRAG_INK, { ...paramUniforms(EFFECTS.ink, p), uA: a, uB: b }, input);
    ctx.release(a); ctx.release(b);
    return out;
  },
});
const FRAG_INK = frag(`
uniform sampler2D uA, uB; uniform float u_p,u_eps,u_phi,u_shade; uniform vec3 u_ink,u_paper;
void main(){
  float a=luma(texture(uA,vUv).rgb), b=luma(texture(uB,vUv).rgb);
  float D=(1.+u_p)*a - u_p*b;
  float e = D>=u_eps ? 1. : 1.+tanh(u_phi*(D-u_eps));
  float tone=mix(1., floor(luma(texture(uSrc,vUv).rgb)*3.+0.5)/3., u_shade);
  outColor=overBg(u_paper, u_ink, 1.-clamp(e*tone,0.,1.));
}`);

defEffect({
  id: 'crosshatch', name: 'Crosshatch', cat: 'Line', icon: 'hatch', desc: 'Pen hatching that layers up in the shadows.',
  params: [
    { k: 'spacing', l: 'Spacing', t: 'range', min: 2, max: 40, step: 0.5, def: 7, unit: 'px' },
    { k: 'width', l: 'Line weight', t: 'range', min: 0.05, max: 0.9, step: 0.01, def: 0.28 },
    { k: 'layers', l: 'Layers', t: 'range', min: 1, max: 4, step: 1, def: 4 },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 180, step: 1, def: 45, unit: '°' },
    { k: 'wobble', l: 'Hand wobble', t: 'range', min: 0, max: 1, step: 0.01, def: 0.25 },
    { k: 'source', l: 'Colored ink', t: 'bool', def: false },
    { k: 'ink', l: 'Ink', t: 'color', def: '#10131a' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f2ede1' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  frag: frag(`
uniform float u_spacing,u_width,u_layers,u_angle,u_wobble; uniform vec3 u_ink,u_paper; uniform int u_source;
float hatch(vec2 p, float a, float w){ vec2 q=rot(a)*p; float s=S(u_spacing); float wob=gnoise(vec3(q*0.02/uScale,uSeed))*u_wobble*s*0.6;
  float d=abs(fract((q.y+wob)/s)-0.5)*s; float lw=w*s*0.5; return smoothstep(lw+0.75, lw-0.75, d); }
void main(){
  vec2 p=pxTop(); vec3 src=srcTop(p).rgb; float l=luma(src); float a=radians(u_angle); float ink=0.;
  float th[4]; th[0]=0.85; th[1]=0.62; th[2]=0.4; th[3]=0.2;
  float ang[4]; ang[0]=0.; ang[1]=PI*0.5; ang[2]=PI*0.25; ang[3]=-PI*0.25;
  for(int i=0;i<4;i++){ if(float(i)>=u_layers) break; float k=smoothstep(th[i], th[i]-0.12, l); ink=max(ink, hatch(p, a+ang[i], u_width*k)*step(0.02,k)); }
  vec3 ic=u_source==1? src*0.6 : u_ink;
  outColor=overBg(u_paper, ic, ink);
}`),
});

defEffect({
  id: 'contour', name: 'Contours', cat: 'Line', icon: 'topo', desc: 'Topographic iso-lines traced from brightness.',
  params: [
    { k: 'levels', l: 'Levels', t: 'range', min: 2, max: 60, step: 1, def: 14 },
    { k: 'width', l: 'Line width', t: 'range', min: 0.3, max: 6, step: 0.05, def: 1.2, unit: 'px' },
    { k: 'smooth', l: 'Smoothing', t: 'range', min: 0, max: 12, step: 0.1, def: 2, unit: 'px' },
    { k: 'index', l: 'Index every', t: 'range', min: 0, max: 10, step: 1, def: 4 },
    { k: 'fill', l: 'Fill', t: 'seg', def: 'none', opts: [['none', 'Lines'], ['bands', 'Bands'], ['source', 'Image']] },
    { k: 'flow', l: 'Flow', ...SPIN, def: 0, tip: 'Lines march uphill.' },
    { k: 'line', l: 'Lines', t: 'color', def: '#ffcf6b' },
    PALETTE_DEF(['#05070b', '#0c1e3d', '#1f5ea8', '#e39b2d']),
  ],
  run(ctx, p, input) {
    const b = ctx.blur(input, p.smooth * ctx.scale);
    const out = ctx.pass('fx:contour', FRAG_CONTOUR, { ...paramUniforms(EFFECTS.contour, p), uB: b }, input);
    ctx.release(b);
    return out;
  },
});
const FRAG_CONTOUR = frag(`
uniform sampler2D uB; uniform float u_levels,u_width,u_index,u_flow; uniform int u_fill; uniform vec3 u_line;
void main(){
  float h=luma(texture(uB,vUv).rgb);
  float f=h*u_levels - uPhase*u_flow; float fw=max(fwidth(f),1e-4);
  float li=floor(f+0.5); float isI=(u_index>0.&&mod(li,u_index)<0.5)?1.:0.;
  float w=u_width*uScale*(1.+isI);
  float d=abs(fract(f+0.5)-0.5)/fw;
  float line=1.-smoothstep(w*0.5-0.5,w*0.5+0.5,d);
  vec3 base = u_fill==0 ? palAt(0) : u_fill==1 ? palStep(clamp(floor(h*u_levels)/u_levels,0.,.999)) : texture(uSrc,vUv).rgb;
  outColor=vec4(mix(base,u_line,line),1.);
}`);

defEffect({
  id: 'engrave', name: 'Engrave', cat: 'Line', icon: 'lines', desc: 'Banknote-style line engraving. Lines swell in the shadows.',
  params: [
    { k: 'spacing', l: 'Line spacing', t: 'range', min: 2, max: 40, step: 0.5, def: 6, unit: 'px' },
    { k: 'angle', l: 'Angle', t: 'range', min: 0, max: 180, step: 1, def: 0, unit: '°' },
    { k: 'wave', l: 'Wave', t: 'range', min: 0, max: 30, step: 0.1, def: 4, unit: 'px' },
    { k: 'freq', l: 'Wave frequency', t: 'range', min: 0, max: 0.2, step: 0.001, def: 0.02 },
    { k: 'warp', l: 'Follow image', t: 'range', min: 0, max: 30, step: 0.1, def: 8, unit: 'px', tip: 'Bends lines with brightness, like relief.' },
    { k: 'gain', l: 'Line weight', t: 'range', min: 0.2, max: 1.5, step: 0.01, def: 0.95 },
    { k: 'speed', l: 'Animate', ...SPIN, def: 0 },
    { k: 'color', l: 'Colored lines', t: 'bool', def: false },
    { k: 'ink', l: 'Ink', t: 'color', def: '#10131a' },
    { k: 'paper', l: 'Paper', t: 'color', def: '#f2ede1' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  frag: frag(`
uniform float u_spacing,u_angle,u_wave,u_freq,u_warp,u_gain,u_speed; uniform int u_color; uniform vec3 u_ink,u_paper;
void main(){
  vec2 p=pxTop(); vec3 src=srcTop(p).rgb; float l=luma(src);
  vec2 q=rot(radians(u_angle))*(p-uRes*0.5);
  float s=S(u_spacing);
  float y=q.y + Sf(u_wave)*sin(q.x*u_freq/uScale + uPhase*TAU*u_speed) - Sf(u_warp)*l;
  float d=abs(fract(y/s)-0.5)*2.;
  float w=clamp((1.-l)*u_gain,0.,1.);
  float aa=1.5/s;
  float m=smoothstep(w+aa,w-aa,d);
  outColor=overBg(u_paper, u_color==1?src*0.85:u_ink, m);
}`),
});
