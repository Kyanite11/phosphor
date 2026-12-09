// ============================================================
// Shared GLSL: header, color math, hashing/noise, palettes
// ============================================================

const GLSL_HEAD = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 outColor;
uniform vec2 uRes;      // render target size in px
uniform float uTime;    // seconds within the loop
uniform float uPhase;   // 0..1 loop phase (everything loops seamlessly)
uniform float uScale;   // render size / document size (thumbnails < 1)
uniform float uSeed;
uniform sampler2D uSrc; // input of this pass
uniform sampler2D uBlue;// 64x64 blue noise (R channel)
#define TAU 6.28318530718
#define PI 3.14159265359
`;

const GLSL_LIB = `
// ---- coordinates (top-down pixels, like an image) ----
vec2 pxTop(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y); }
vec2 uvFromTop(vec2 p){ return vec2(p.x/uRes.x, 1.0 - p.y/uRes.y); }
vec4 srcTop(vec2 p){ return texture(uSrc, uvFromTop(p)); }
float S(float px){ return max(px*uScale, 1.0); }     // scale a document-px length
float Sf(float px){ return px*uScale; }

// ---- color ----
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// an anti-aliased step: the edge is softened across exactly one pixel, so patterns never look jagged
float aastep(float e, float x){ float w = max(fwidth(x) * 0.7, 1e-5); return smoothstep(e - w, e + w, x); }
vec3 s2l(vec3 c){ return mix(c/12.92, pow((c+0.055)/1.055, vec3(2.4)), step(0.04045, c)); }
vec3 l2s(vec3 c){ c=max(c,0.); return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4))-0.055, step(0.0031308, c)); }
vec3 rgb2hsv(vec3 c){
  vec4 K = vec4(0., -1./3., 2./3., -1.);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y)/(6.*d + 1e-10)), d/(q.x + 1e-10), q.x);
}
vec3 hsv2rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.))*6. - 3.); return c.z*mix(vec3(1.), clamp(p-1., 0., 1.), c.y); }
vec3 toOklab(vec3 c){
  c = s2l(clamp(c,0.,1.));
  vec3 lms = mat3(0.4122214708, 0.2119034982, 0.0883024619,
                  0.5363325363, 0.6806995451, 0.2817188376,
                  0.0514459929, 0.1073969566, 0.6299787005) * c;
  lms = pow(max(lms, 0.), vec3(1./3.));
  return mat3(0.2104542553, 1.9779984951, 0.0259040371,
              0.7936177850,-2.4285922050, 0.7827717662,
             -0.0040720468, 0.4505937099,-0.8086757660) * lms;
}
vec3 contrastSat(vec3 c, float con, float sat){ c = (c-0.5)*con+0.5; float l=luma(c); return mix(vec3(l), c, sat); }

// ---- hashing / noise (hash-without-sine style) ----
float hash12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2  hash22(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float hash13(vec3 p3){ p3=fract(p3*.1031); p3+=dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3  hash33(vec3 p3){ p3=fract(p3*vec3(.1031,.1030,.0973)); p3+=dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
#ifdef PH_FXC
float gnoise(vec3 p){
  vec3 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.);
  float s=0.;
  for(int c=0;c<8+uZero_;c++){ vec3 o=vec3(float(c&1),float((c>>1)&1),float((c>>2)&1)); vec3 w=mix(1.-u,u,o); s+=w.x*w.y*w.z*dot(hash33(i+o)*2.-1.,f-o); }
  return s*1.6;
}
#else
float gnoise(vec3 p){
  vec3 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(hash33(i+o)*2.-1., f-o)
  return mix(mix(mix(G(vec3(0,0,0)),G(vec3(1,0,0)),u.x), mix(G(vec3(0,1,0)),G(vec3(1,1,0)),u.x),u.y),
             mix(mix(G(vec3(0,0,1)),G(vec3(1,0,1)),u.x), mix(G(vec3(0,1,1)),G(vec3(1,1,1)),u.x),u.y),u.z)*1.6;
  #undef G
}
#endif
float fbm(vec3 p, int oct, float lac, float gain){
  float a=0.5, s=0., n=0.;
  for(int i=0;i<8;i++){ if(i>=oct) break; s+=a*gnoise(p); n+=a; p=p*lac+vec3(17.1,9.7,3.3); a*=gain; }
  return s/n;
}
// A point travelling on a circle through noise space: loops perfectly with uPhase.
vec3 loopOff(float r){ float a=uPhase*TAU; return vec3(0., cos(a)*r, sin(a)*r); }
float wave(float t){ return 0.5-0.5*cos(t*TAU); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }

// ---- ordered-dither threshold maps ----
float bayer(ivec2 p, int k){
  int v = 0, w = 1;
  for(int i=k-1;i>=0;i--){ int bx=(p.x>>i)&1, by=(p.y>>i)&1; v += (((bx^by)<<1)|by) * w; w*=4; }
  return (float(v)+0.5)/float(w);
}
float blueN(vec2 p){ return texture(uBlue, (p+0.5)/64.).r; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }

// ---- see-through backgrounds (effects with a Background opacity setting) ----
uniform float u_bgAlpha;
vec4 overBg(vec3 bg, vec3 fg, float cov){ cov=clamp(cov,0.,1.); float a=cov+(1.-cov)*u_bgAlpha; return vec4((fg*cov+bg*(1.-cov)*u_bgAlpha)/max(a,1e-4), a); }

// ---- palette ----
uniform vec3 uPal[32];
uniform vec3 uPalLab[32];
uniform int uPalN;
vec3 palAt(int i){ return uPal[clamp(i,0,uPalN-1)]; }
vec3 palRamp(float t){ float x=clamp(t,0.,1.)*float(uPalN-1); int i=int(floor(x)); return mix(palAt(i), palAt(i+1), fract(x)); }
vec3 palStep(float t){ return palAt(int(floor(clamp(t,0.,.99999)*float(uPalN)))); }
int palNearest(vec3 c){
  vec3 l=toOklab(c); int bi=0; float bd=1e9;
  for(int i=0;i<32;i++){ if(i>=uPalN) break; vec3 d=l-uPalLab[i]; float dd=dot(d,d); if(dd<bd){bd=dd;bi=i;} }
  return bi;
}
// nearest two palette colors + mix ratio, for ordered dithering against arbitrary palettes
void palNearest2(vec3 c, out vec3 a, out vec3 b, out float t){
  vec3 l=toOklab(c); int i0=0,i1=0; float d0=1e9,d1=1e9;
  for(int i=0;i<32;i++){ if(i>=uPalN) break; vec3 d=l-uPalLab[i]; float dd=dot(d,d);
    if(dd<d0){ d1=d0; i1=i0; d0=dd; i0=i; } else if(dd<d1){ d1=dd; i1=i; } }
  a=uPal[i0]; b=uPal[i1];
  vec3 la=uPalLab[i0], lb=uPalLab[i1], ab=lb-la;
  t = clamp(dot(l-la, ab)/max(dot(ab,ab),1e-6), 0., 1.);
}
`;

// Intermediate passes are stored in 16-bit float (no banding in glows). Each pass still clamps its output to 0..1,
// exactly like the old 8-bit targets did, so every effect looks the same. Simulation steps that store signed or
// unbounded values mark themselves '// @raw' and skip the clamp.
const frag = (body) => body.includes('@raw') ? GLSL_HEAD + GLSL_LIB + body
  : GLSL_HEAD + GLSL_LIB + '#define main userMain_\n' + body + '\n#undef main\nvoid main(){ userMain_(); outColor = clamp(outColor, 0., 1.); }\n';

// Plain copy, and the layer mixer (opacity + blend mode) ----------------
const FRAG_COPY = frag(`void main(){ outColor = texture(uSrc, vUv); }`);
// the very last step to 8 bits (screen or readback). Values sitting on an exact 8-bit level (palettes, pixel art,
// flat fills) snap to it, so they come out exactly; values between levels (smooth glows) get a little dither instead of bands.
const FRAG_OUT = frag(`void main(){
  vec2 q = gl_FragCoord.xy;
  float n = (fract(52.9829189 * fract(dot(q, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.9;
  vec4 c = texture(uSrc, vUv);
  vec3 v = c.rgb * 255., lv = floor(v + 0.5), off = v - lv;
  vec3 o = mix(v + n, lv, step(abs(off), vec3(0.15)));
  outColor = vec4(o / 255., c.a);
}`);
const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'add', 'subtract', 'difference', 'lighten', 'darken', 'soft light', 'hard light', 'color dodge', 'color burn', 'hue', 'color', 'luminosity'];
const FRAG_MIX = frag(`
uniform sampler2D uBase; uniform float uOpacity; uniform int uMode; uniform int uUseMask; uniform vec3 uMaskP; uniform int uMaskInv; uniform vec4 uSpots[49]; uniform int uSpotN; uniform vec2 uSpotP; uniform vec4 uArea; uniform vec3 uAreaP;
vec3 setLum(vec3 c, float l){ c += l - luma(c); float L=luma(c), n=min(min(c.r,c.g),c.b), x=max(max(c.r,c.g),c.b);
  if(n<0.) c = L + (c-L)*L/(L-n+1e-6); if(x>1.) c = L + (c-L)*(1.-L)/(x-L+1e-6); return c; }
vec3 blend(vec3 b, vec3 s, int m){
  if(m==1) return b*s;
  if(m==2) return 1.-(1.-b)*(1.-s);
  if(m==3) return mix(2.*b*s, 1.-2.*(1.-b)*(1.-s), step(.5,b));
  if(m==4) return min(b+s,1.);
  if(m==5) return max(b-s,0.);
  if(m==6) return abs(b-s);
  if(m==7) return max(b,s);
  if(m==8) return min(b,s);
  if(m==9) return mix(b-(1.-2.*s)*b*(1.-b), b+(2.*s-1.)*(sqrt(b)-b), step(.5,s));
  if(m==10) return mix(2.*b*s, 1.-2.*(1.-b)*(1.-s), step(.5,s));
  if(m==11) return min(b/max(1.-s,1e-3),1.);
  if(m==12) return 1.-min((1.-b)/max(s,1e-3),1.);
  if(m==13){ vec3 hs=rgb2hsv(s), hb=rgb2hsv(b); return setLum(hsv2rgb(vec3(hs.x,hb.y,hb.z)), luma(b)); }
  if(m==14){ vec3 hs=rgb2hsv(s); return setLum(hsv2rgb(vec3(hs.x,hs.y,1.)), luma(b)); }
  if(m==15) return setLum(b, luma(s));
  return s;
}
void main(){
  vec4 b = texture(uBase, vUv), s = texture(uSrc, vUv);
  float o = uOpacity;
  if(uUseMask==1){ float l=luma(b.rgb), f=max(uMaskP.z,0.001); float m=smoothstep(uMaskP.x-f, uMaskP.x+f, l)*(1.-smoothstep(uMaskP.y-f, uMaskP.y+f, l)); if(uMaskInv==1) m=1.-m; o*=m; }
  if(uSpotN>0){ vec2 q=vec2(vUv.x, 1.-vUv.y)*uRes; float mn=min(uRes.x,uRes.y), m=0.;
    for(int i=0;i<49;i++){ if(i>=uSpotN) break; vec4 sp=uSpots[i]; float r=sp.z*mn*sp.w; float d=length(q-sp.xy*uRes); m+=smoothstep(r, r*(1.-uSpotP.x)-0.5, d); }
    m=clamp(m,0.,1.); if(uSpotP.y>0.5) m=1.-m; o*=m; }
  if(uAreaP.z>0.5){ vec2 q=vec2(vUv.x, 1.-vUv.y); vec2 a0=uArea.xy, a1=uArea.zw; float f=max(uAreaP.x,0.0005);
    vec2 inside=smoothstep(a0-f, a0+f, q)*(1.-smoothstep(a1-f, a1+f, q)); float m=inside.x*inside.y; if(uAreaP.y>0.5) m=1.-m; o*=m; }
  vec3 c = blend(b.rgb, s.rgb, uMode);
  float sa = o*s.a, oa = sa + b.a*(1.-sa);
  outColor = vec4((c*sa + b.rgb*b.a*(1.-sa))/max(oa,1e-4), oa);
}`);
