// ============================================================
// Glyph family: ASCII, Braille, digital rain
// ============================================================

const CHARSETS = {
  standard: ' .:-=+*#%@',
  detailed: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
  minimal: ' .:#',
  binary: ' 01',
  letters: ' .ilcoaexzmwXWM',
  digits: ' 1742359680',
  hex: ' 0123456789ABCDEF',
  symbols: ' ·•◦○◎◉●',
  box: ' ─│┌┐└┘├┤┬┴┼═║╬',
  code: ' .,:;=+-*/<>()[]{}!&|#',
  katakana: ' ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ',
  matrix: 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ012345789Z:.=*+-<>¦',
  stars: ' .·+*✦✧★',
};
const CHARSET_OPTS = [['standard', 'Standard'], ['detailed', 'Detailed (70)'], ['blocks', 'Blocks ░▒▓'], ['minimal', 'Minimal'], ['binary', 'Binary'], ['letters', 'Letters'], ['digits', 'Digits'], ['hex', 'Hex'], ['symbols', 'Symbols ·•●'], ['box', 'Box drawing'], ['code', 'Code'], ['katakana', 'Katakana'], ['stars', 'Stars'], ['custom', 'Custom…']];
const GLYPH_FONT = '"JetBrains Mono", "Hiragino Sans", "Noto Sans Mono", ui-monospace, Menlo, monospace';
const EDGE_CHARS = '|/-\\';

const _densityCache = new Map();
bus.on('fonts', () => _densityCache.clear());
document.fonts?.ready.then(() => _densityCache.clear());
function sortByDensity(chars, font = GLYPH_FONT) {
  const k = chars + font;
  if (_densityCache.has(k)) return _densityCache.get(k);
  const list = [...new Set([...chars])];
  const a = buildGlyphAtlas(list.join(''), font, 32);
  const out = list.map((c, i) => [c, a.cover[i]]).sort((x, y) => x[1] - y[1]).map((x) => x[0]).join('');
  _densityCache.set(k, out);
  return out;
}
function rampFor(p) {
  let chars = p.charset === 'custom' ? p.chars || ' .#' : CHARSETS[p.charset] || CHARSETS.standard;
  if (!chars.length) chars = ' #';
  return p.sort ? sortByDensity(chars) : [...new Set([...chars])].join('');
}

defEffect({
  id: 'ascii', name: 'ASCII', cat: 'Glyph', icon: 'ascii', desc: 'Images rebuilt from characters. Edge-aware, colored, exportable as text.',
  params: [
    { k: 'charset', l: 'Characters', t: 'select', def: 'standard', opts: CHARSET_OPTS },
    { k: 'chars', l: 'Custom set', t: 'text', def: ' .oO@', show: (p) => p.charset === 'custom' },
    { k: 'sort', l: 'Sort by density', t: 'bool', def: true, tip: 'Measures how much ink each glyph uses and orders the ramp from light to dense.' },
    { k: 'cell', l: 'Cell size', t: 'range', min: 4, max: 64, step: 1, def: 10, unit: 'px' },
    { k: 'aspect', l: 'Cell aspect', t: 'range', min: 1, max: 2.2, step: 0.01, def: 1.6, tip: 'Height ÷ width. Terminals are around 1.6–2.' },
    { k: 'scale', l: 'Glyph scale', t: 'range', min: 0.5, max: 1.6, step: 0.01, def: 1.05 },
    { k: 'color', l: 'Color', t: 'select', def: 'source', opts: [['source', 'Source'], ['mono', 'Mono'], ['palette', 'Palette ramp'], ['cells', 'Colored cells'], ['matrix', 'Phosphor']] },
    { k: 'fg', l: 'Text', t: 'color', def: '#ffcf6b', show: (p) => p.color === 'mono' || p.color === 'matrix' },
    { ...PALETTE_DEF(['#1b2333', '#5aa9ff', '#ffcf6b', '#ffffff']), show: (p) => p.color === 'palette' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
    { k: 'boost', l: 'Brightness', t: 'range', min: 0.3, max: 2.5, step: 0.01, def: 1.15 },
    { k: 'gamma', l: 'Gamma', t: 'range', min: 0.3, max: 3, step: 0.01, def: 1 },
    { k: 'invert', l: 'Invert', t: 'bool', def: false },
    { k: 'edges', l: 'Edge characters', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Draws / | \\ — along strong edges.' },
    { k: 'scramble', l: 'Scramble', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Randomly flips glyphs every frame. Hacker vibes.' },
  ],
  animated: (p) => p.scramble > 0,
  run(ctx, p, input) {
    const ramp = rampFor(p);
    const atlas = ctx.E.glyphAtlas(ramp + EDGE_CHARS, GLYPH_FONT);
    return ctx.pass('fx:ascii', FRAG_ASCII, {
      ...paramUniforms(EFFECTS.ascii, p), uAtlas: atlas.tex, uCols: atlas.cols, uRows: atlas.rows, uN: ramp.length,
    }, input);
  },
});
const FRAG_ASCII = frag(`
uniform sampler2D uAtlas; uniform float uCols, uRows, uN;
uniform float u_cell,u_aspect,u_scale,u_boost,u_gamma,u_edges,u_scramble; uniform int u_color,u_invert; uniform vec3 u_fg,u_bg;
float glyph(float idx, vec2 f){
  vec2 g=vec2(0.5+(f.x-0.5)/(u_aspect*u_scale), 0.5+(f.y-0.5)/u_scale);
  if(g.x<0.||g.x>1.||g.y<0.||g.y>1.) return 0.;
  vec2 a=vec2(mod(idx,uCols), floor(idx/uCols));
  return texture(uAtlas, (a+g)/vec2(uCols,uRows)).r;
}
vec3 cellCol(vec2 c, vec2 cs){ return (srcTop(c+cs*vec2(-.25,-.25)).rgb+srcTop(c+cs*vec2(.25,-.25)).rgb+srcTop(c+cs*vec2(-.25,.25)).rgb+srcTop(c+cs*vec2(.25,.25)).rgb)*0.25; }
void main(){
  vec2 cs=vec2(S(u_cell), S(u_cell)*u_aspect);
  vec2 p=pxTop(); vec2 id=floor(p/cs); vec2 f=fract(p/cs);
  vec2 c=(id+0.5)*cs;
  vec3 col=cellCol(c,cs);
  float l=pow(clamp(luma(col)*u_boost,0.,1.), u_gamma); if(u_invert==1) l=1.-l;
  float idx=floor(l*(uN-1.)+0.5);
  if(u_scramble>0.){ float fr=floor(uPhase*30.); if(hash13(vec3(id,fr+uSeed))<u_scramble*0.5) idx=floor(hash13(vec3(id*1.3,fr))*uN); }
  if(u_edges>0.){
    float lx=luma(srcTop(c+vec2(cs.x,0)).rgb)-luma(srcTop(c-vec2(cs.x,0)).rgb);
    float ly=luma(srcTop(c+vec2(0,cs.y)).rgb)-luma(srcTop(c-vec2(0,cs.y)).rgb);
    float gm=length(vec2(lx,ly));
    if(gm>(1.-u_edges)*0.6+0.05){ float a=atan(ly,lx); float k=mod(floor((a+PI/8.)/(PI/4.)),4.);
      idx = uN + (k==0.?0.:k==1.?3.:k==2.?2.:1.); }
  }
  float m=glyph(idx,f);
  vec3 o;
  vec3 fgc;
  if(u_color==0) fgc=col*u_boost; else if(u_color==1) fgc=u_fg; else if(u_color==2) fgc=palRamp(l); else fgc=mix(u_fg*0.25, u_fg, l)+vec3(pow(l,6.));
  if(u_color!=3){ vec4 r=overBg(u_bg, clamp(fgc,0.,1.), m); outColor=r; return; }
  if(u_color==0) o=mix(u_bg, col*u_boost, m);
  else if(u_color==1) o=mix(u_bg, u_fg, m);
  else if(u_color==2) o=mix(u_bg, palRamp(l), m);
  else if(u_color==3) o=mix(col*u_boost, u_bg, m);
  else o=mix(u_bg, mix(u_fg*0.25, u_fg, l)+vec3(pow(l,6.)), m);
  outColor=vec4(clamp(o,0.,1.),1.);
}`);

defEffect({
  id: 'braille', name: 'Braille', cat: 'Glyph', icon: 'braille', desc: 'Unicode braille dots: 8 sub-pixels per character. Exports as text.',
  params: [
    { k: 'cell', l: 'Character width', t: 'range', min: 3, max: 40, step: 0.5, def: 8, unit: 'px' },
    { k: 'threshold', l: 'Threshold', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 },
    { k: 'dither', l: 'Dither', t: 'range', min: 0, max: 1, step: 0.01, def: 0.8 },
    { k: 'dot', l: 'Dot size', t: 'range', min: 0.2, max: 1, step: 0.01, def: 0.62 },
    { k: 'invert', l: 'Invert', t: 'bool', def: false },
    { k: 'color', l: 'Color', t: 'seg', def: 'mono', opts: [['mono', 'Mono'], ['source', 'Source']] },
    { k: 'fg', l: 'Dots', t: 'color', def: '#e8eef8' },
    { k: 'bg', l: 'Background', t: 'color', def: '#05070b' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  frag: frag(`
uniform float u_cell,u_threshold,u_dither,u_dot; uniform int u_invert,u_color; uniform vec3 u_fg,u_bg;
void main(){
  float d=S(u_cell)*0.5; vec2 p=pxTop(); vec2 id=floor(p/d), f=fract(p/d)-0.5;
  vec3 s=srcTop((id+0.5)*d).rgb; float l=luma(s); if(u_invert==1) l=1.-l;
  float t=u_threshold+(bayer(ivec2(id),2)-0.5)*u_dither;
  float on=step(t,l);
  float m=on*smoothstep(u_dot*0.5+0.06, u_dot*0.5-0.06, length(f));
  outColor=overBg(u_bg, u_color==0?u_fg:s, m);
}`),
});

defEffect({
  id: 'matrix', name: 'Digital Rain', cat: 'Glyph', icon: 'rain', desc: 'Falling glyph streams. Reveal your image through the code.',
  params: [
    { k: 'charset', l: 'Characters', t: 'select', def: 'matrix', opts: [['matrix', 'Rain glyphs'], ...CHARSET_OPTS.filter((o) => o[0] !== 'custom'), ['custom', 'Custom…']] },
    { k: 'chars', l: 'Custom set', t: 'text', def: '01', show: (p) => p.charset === 'custom' },
    { k: 'cell', l: 'Cell size', t: 'range', min: 6, max: 64, step: 1, def: 16, unit: 'px' },
    { k: 'direction', l: 'Direction', t: 'seg', def: 'down', opts: [['down', '↓'], ['up', '↑'], ['left', '←'], ['right', '→']] },
    { k: 'minspeed', l: 'Min speed', t: 'range', min: 1, max: 8, step: 1, def: 1, unit: '×' },
    { k: 'maxspeed', l: 'Max speed', t: 'range', min: 1, max: 12, step: 1, def: 3, unit: '×' },
    { k: 'trail', l: 'Trail length', t: 'range', min: 3, max: 60, step: 1, def: 18 },
    { k: 'drops', l: 'Drops per column', t: 'range', min: 1, max: 4, step: 1, def: 2 },
    { k: 'flicker', l: 'Glyph change rate', t: 'range', min: 0, max: 60, step: 1, def: 20 },
    { k: 'image', l: 'Image reveal', t: 'range', min: 0, max: 1, step: 0.01, def: 0.75 },
    { k: 'under', l: 'Image underlay', t: 'range', min: 0, max: 1, step: 0.01, def: 0.08 },
    { k: 'glow', l: 'Glow', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 },
    { k: 'mirror', l: 'Mirror glyphs', t: 'bool', def: true },
    { k: 'useSource', l: 'Source colors', t: 'bool', def: false },
    { k: 'fg', l: 'Rain', t: 'color', def: '#00ff41' },
    { k: 'head', l: 'Head', t: 'color', def: '#d8ffe0' },
    { k: 'bg', l: 'Background', t: 'color', def: '#000000' },
    { k: 'bgAlpha', l: 'Background opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'Lower it to let the image below show through the background. At 0 you can export a transparent PNG.' },
  ],
  animated: () => true,
  run(ctx, p, input) {
    const chars = p.charset === 'custom' ? p.chars || '01' : CHARSETS[p.charset] || CHARSETS.matrix;
    const set = [...new Set([...chars.replace(/ /g, '')])].join('') || '0';
    const atlas = ctx.E.glyphAtlas(set, GLYPH_FONT);
    return ctx.pass('fx:matrix', FRAG_MATRIX, { ...paramUniforms(EFFECTS.matrix, p), uAtlas: atlas.tex, uCols: atlas.cols, uRows: atlas.rows, uN: set.length }, input);
  },
});
const FRAG_MATRIX = frag(`
uniform sampler2D uAtlas; uniform float uCols,uRows,uN;
uniform float u_cell,u_minspeed,u_maxspeed,u_trail,u_drops,u_flicker,u_image,u_under,u_glow; uniform int u_direction,u_mirror,u_useSource; uniform vec3 u_fg,u_head,u_bg;
float glyph(float idx, vec2 f){ if(u_mirror==1) f.x=1.-f.x; vec2 g=vec2(0.5+(f.x-0.5)*0.95, 0.5+(f.y-0.5)*0.95); vec2 a=vec2(mod(idx,uCols), floor(idx/uCols)); return texture(uAtlas,(a+g)/vec2(uCols,uRows)).r; }
void main(){
  float cs=S(u_cell); vec2 p=pxTop();
  vec2 q=p; vec2 R=uRes;
  if(u_direction==1){ q.y=R.y-q.y; } else if(u_direction==2){ q=vec2(p.y, R.x-p.x); R=R.yx; } else if(u_direction==3){ q=vec2(p.y, p.x); R=R.yx; }
  vec2 id=floor(q/cs), f=fract(q/cs);
  if(u_direction>=2) f=f.yx;
  float rows=ceil(R.y/cs);
  float inten=0., headM=0.;
  for(int k=0;k<4;k++){ if(float(k)>=u_drops) break;
    float h1=hash12(vec2(id.x, float(k)*13.1+uSeed)), h2=hash12(vec2(id.x*1.7, float(k)*7.7+uSeed));
    float sp=floor(mix(u_minspeed, max(u_minspeed,u_maxspeed)+0.999, h1));
    float span=rows+u_trail;
    float head=fract(uPhase*sp+h2)*span;
    float d=head-id.y;
    if(d>=0. && d<u_trail){ float i=pow(1.-d/u_trail,1.6); inten=max(inten,i); if(d<1.) headM=1.; }
  }
  float rate=floor(u_flicker*mix(0.5,1.5,hash12(id+3.3)));
  float gi=floor(hash13(vec3(id, floor(uPhase*rate + hash12(id)*rate)+uSeed))*uN);
  vec2 c=(floor(p/cs)+0.5)*cs;
  vec3 s=srcTop(c).rgb; float l=luma(s);
  float reveal=mix(1., smoothstep(0.02,0.9,l)*1.3, u_image);
  float g=glyph(gi,f);
  vec3 rain=u_useSource==1? s*1.4 : u_fg;
  vec3 add = rain*g*inten*reveal + rain*inten*reveal*u_glow*0.18;
  add = mix(add, u_head, headM*g*reveal);
  float cov = clamp(max(add.r,max(add.g,add.b))*1.2, 0., 1.);
  vec4 r = overBg(u_bg + srcTop(p).rgb*u_under, clamp(add/max(cov,1e-3),0.,1.), cov);
  outColor=r;
}`);
