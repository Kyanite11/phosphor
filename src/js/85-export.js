const exportUI = { webRefresh: null };
// ============================================================
// Export: PNG/JPG/WebP, SVG, GIF, MP4/WebM, PNG sequence, TXT/HTML
// All encoders are written from scratch and run locally.
// ============================================================

const FRAG_NEAREST_UP = frag(`uniform float uK; void main(){ outColor = texelFetch(uSrc, ivec2(floor(gl_FragCoord.xy / uK)), 0); }`);
const yieldUI = () => new Promise((r) => setTimeout(r, 0));

// ---------- frame rendering ----------
function exportSize(o) {
  const [w, h] = App.docSize();
  let W = Math.round(w * o.scale), H = Math.round(h * o.scale);
  const max = App.engine.G.maxTex;
  if (W > max || H > max) { const k = max / Math.max(W, H); W = Math.floor(W * k); H = Math.floor(H * k); }
  if (o.even) { W -= W & 1; H -= H & 1; }
  return [Math.max(2, W), Math.max(2, H)];
}
function renderExportFrame(o, phase, time) {
  const E = App.engine; E.ns = o.ns || 'export';
  const [dw, dh] = App.docSize();
  const [W, H] = exportSize(o);
  let t;
  if (o.crisp && o.scale > 1) {
    const base = E.render(App.doc, { w: dw, h: dh, scale: 1, phase, time, transparent: o.transparent });
    t = E.G.acquire(W, H, 'nearest');
    E.G.draw(E.G.program('__nearestUp', FRAG_NEAREST_UP), { uSrc: base, uK: W / dw }, t);
    E.G.release(base);
  } else t = E.render(App.doc, { w: W, h: H, scale: W / dw, phase, time, transparent: o.transparent });
  const px = flipRows(E.G.read(t), W, H);
  E.G.release(t);
  return { px, w: W, h: H };
}
const pxToCanvas = (px, w, h) => { const c = h_canvas(w, h); c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); return c; };
const canvasBlob = (c, type, q) => new Promise((res) => c.toBlob(res, type, q));
async function seekMedia(t) {
  const m = App.media;
  if (!m || App.doc.source.kind !== 'media') return;
  if (m.kind === 'video') {
    const v = m.el; const target = t % (v.duration || 1);
    if (Math.abs(v.currentTime - target) > 0.001) { await new Promise((res) => { const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = target; setTimeout(done, 1500); }); }
    App.engine.G.uploadSource(App.engine.srcTex, v);
  } else if (m.kind === 'frames') {
    const tt = t % m.total; let f = m.frames[0]; for (const fr of m.frames) if (fr.t <= tt) f = fr;
    App.engine.G.uploadSource(App.engine.srcTex, f.bmp); m.cur = f;
  }
}
// mark the media texture as externally driven during exports
const withMediaHold = async (fn) => { const m = App.media, k = m?.kind; const wasPaused = m?.el?.paused; if (k === 'video') m.el.pause(); if (k === 'video' || k === 'frames') m.kind = 'image'; try { return await fn(); } finally { if (m) { m.kind = k; if (k === 'video' && !wasPaused) m.el.play().catch(() => {}); } App.dirty = true; } };

// ---------- GIF ----------
function medianCut(hist, n) {
  // hist: array of [r,g,b,count]
  let boxes = [hist];
  const range = (b, c) => { let lo = 255, hi = 0; for (const p of b) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } return hi - lo; };
  while (boxes.length < n) {
    let bi = -1, best = -1, bc = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { const r = range(b, c) * Math.log2(b.length + 1); if (r > best) { best = r; bi = i; bc = c; } } });
    if (bi < 0) break;
    const b = boxes[bi].sort((x, y) => x[bc] - y[bc]);
    let total = 0; for (const p of b) total += p[3];
    let acc = 0, cut = 1; for (let i = 0; i < b.length; i++) { acc += b[i][3]; if (acc >= total / 2) { cut = Math.max(1, Math.min(b.length - 1, i)); break; } }
    boxes.splice(bi, 1, b.slice(0, cut), b.slice(cut));
  }
  return boxes.map((b) => { let r = 0, g = 0, bl = 0, t = 0; for (const p of b) { r += p[0] * p[3]; g += p[1] * p[3]; bl += p[2] * p[3]; t += p[3]; } return [Math.round(r / t), Math.round(g / t), Math.round(bl / t)]; });
}
function buildGifPalette(frames, maxColors) {
  const counts = new Map();
  for (const f of frames) { const px = f.px, step = Math.max(1, Math.floor(px.length / 4 / 160000)); for (let i = 0; i < px.length; i += 4 * step) { const k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2]; counts.set(k, (counts.get(k) || 0) + 1); } }
  if (counts.size <= maxColors) return { pal: [...counts.keys()].map((k) => [(k >> 16) & 255, (k >> 8) & 255, k & 255]), exact: true };
  const bins = new Map();
  for (const [k, c] of counts) { const b = (((k >> 19) & 31) << 10) | (((k >> 11) & 31) << 5) | ((k >> 3) & 31); const e = bins.get(b); if (e) { e[0] += ((k >> 16) & 255) * c; e[1] += ((k >> 8) & 255) * c; e[2] += (k & 255) * c; e[3] += c; } else bins.set(b, [((k >> 16) & 255) * c, ((k >> 8) & 255) * c, (k & 255) * c, c]); }
  const hist = [...bins.values()].map((e) => [e[0] / e[3], e[1] / e[3], e[2] / e[3], e[3]]);
  return { pal: medianCut(hist, maxColors), exact: false };
}
function makeIndexer(pal, exact) {
  if (exact) { const m = new Map(pal.map((c, i) => [(c[0] << 16) | (c[1] << 8) | c[2], i])); return (r, g, b) => m.get((r << 16) | (g << 8) | b) ?? 0; }
  const lut = new Int16Array(1 << 18).fill(-1);
  return (r, g, b) => {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    let v = lut[k];
    if (v < 0) { let bd = 1e9; for (let i = 0; i < pal.length; i++) { const p = pal[i], d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; v = i; } } lut[k] = v; }
    return v;
  };
}
class ByteOut { constructor() { this.a = new Uint8Array(1 << 20); this.n = 0; } push(b) { if (this.n >= this.a.length) { const z = new Uint8Array(this.a.length * 2); z.set(this.a); this.a = z; } this.a[this.n++] = b; } u16(v) { this.push(v & 255); this.push((v >> 8) & 255); } bytes(arr) { for (const b of arr) this.push(b); } str(s) { for (const c of s) this.push(c.charCodeAt(0)); } out() { return this.a.subarray(0, this.n); } }
const _lzwCodes = new Int32Array(1 << 20), _lzwGen = new Int32Array(1 << 20); let _lzwG = 1;
function lzwEncode(idx, minSize, out) {
  const clear = 1 << minSize, eoi = clear + 1;
  let nBits = minSize + 1, maxcode = (1 << nBits) - 1, freeEnt = clear + 2, clearFlg = false;
  let cur = 0, curBits = 0;
  const block = []; const flushBlock = () => { if (!block.length) return; out.push(block.length); out.bytes(block); block.length = 0; };
  const byte = (b) => { block.push(b); if (block.length === 255) flushBlock(); };
  const emit = (code) => {
    cur |= code << curBits; curBits += nBits;
    while (curBits >= 8) { byte(cur & 255); cur >>>= 8; curBits -= 8; }
    if (freeEnt > maxcode || clearFlg) {
      if (clearFlg) { nBits = minSize + 1; maxcode = (1 << nBits) - 1; clearFlg = false; }
      else { nBits++; maxcode = nBits === 12 ? 4096 : (1 << nBits) - 1; }
    }
  };
  _lzwG++;
  out.push(minSize);
  emit(clear);
  let prefix = idx[0];
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = (prefix << 8) | k;
    if (_lzwGen[key] === _lzwG) { prefix = _lzwCodes[key]; continue; }
    emit(prefix);
    if (freeEnt < 4096) { _lzwCodes[key] = freeEnt++; _lzwGen[key] = _lzwG; }
    else { _lzwG++; freeEnt = clear + 2; clearFlg = true; emit(clear); }
    prefix = k;
  }
  emit(prefix); emit(eoi);
  if (curBits > 0) byte(cur & 255);
  flushBlock(); out.push(0);
}
async function encodeGif(frames, w, h, o, progress) {
  const maxC = o.delta ? Math.min(255, o.colors) : o.colors;
  const { pal, exact } = buildGifPalette(frames.length > 24 ? frames.filter((_, i) => i % Math.ceil(frames.length / 24) === 0) : frames, maxC);
  const indexer = makeIndexer(pal, exact && frames.length <= 24);
  const bits = Math.max(1, Math.ceil(Math.log2(Math.max(2, pal.length + (o.delta ? 1 : 0)))));
  const size = 1 << bits;
  const trans = o.delta ? pal.length : -1;
  const out = new ByteOut();
  out.str('GIF89a'); out.u16(w); out.u16(h); out.push(0x80 | (7 << 4) | (bits - 1)); out.push(0); out.push(0);
  for (let i = 0; i < size; i++) { const c = pal[i] || [0, 0, 0]; out.push(c[0]); out.push(c[1]); out.push(c[2]); }
  out.push(0x21); out.push(0xff); out.push(11); out.str('NETSCAPE2.0'); out.push(3); out.push(1); out.u16(0); out.push(0);
  let prev = null;
  const delay = Math.max(2, Math.round(100 / o.fps));
  for (let f = 0; f < frames.length; f++) {
    const px = frames[f].px;
    const idx = new Uint8Array(w * h);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0, p = 0; i < idx.length; i++, p += 4) {
      const v = indexer(px[p], px[p + 1], px[p + 2]);
      idx[i] = v;
    }
    let sub = idx, fx = 0, fy = 0, fw = w, fh = h, useT = false;
    if (prev && o.delta) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (idx[i] !== prev[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = 0; y1 = 0; }
      fx = x0; fy = y0; fw = x1 - x0 + 1; fh = y1 - y0 + 1;
      sub = new Uint8Array(fw * fh);
      for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) { const i = (y + fy) * w + x + fx; sub[y * fw + x] = idx[i] === prev[i] ? trans : idx[i]; }
      useT = true;
    }
    out.push(0x21); out.push(0xf9); out.push(4); out.push((1 << 2) | (useT ? 1 : 0)); out.u16(delay); out.push(useT ? trans : 0); out.push(0);
    out.push(0x2c); out.u16(fx); out.u16(fy); out.u16(fw); out.u16(fh); out.push(0);
    lzwEncode(sub, Math.max(2, bits), out);
    prev = idx;
    progress && progress(0.5 + (0.5 * (f + 1)) / frames.length, `Encoding frame ${f + 1}/${frames.length}`);
    if (f % 2 === 0) await yieldUI();
    if (Export.cancelled) throw new Error('cancelled');
  }
  out.push(0x3b);
  return { blob: new Blob([out.out()], { type: 'image/gif' }), colors: pal.length, exact };
}

// ---------- MP4 (WebCodecs H.264 + tiny muxer) ----------
function mp4Mux({ w, h, fps, samples, avcC }) {
  const T = 1000 * fps, delta = 1000;
  const parts = [];
  const u32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
  const u16 = (v) => [(v >> 8) & 255, v & 255];
  const str = (s) => [...s].map((c) => c.charCodeAt(0));
  const box = (type, ...data) => { const body = data.flat(Infinity); return [...u32(body.length + 8), ...str(type), ...body]; };
  const full = (type, ver, flags, ...data) => box(type, ver, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255, ...data);
  const matrix = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)];
  const n = samples.length, durMs = Math.round((n / fps) * 1000);
  const ftyp = box('ftyp', str('isom'), u32(0x200), str('isom'), str('iso2'), str('avc1'), str('mp41'));
  let dataLen = 0; for (const s of samples) dataLen += s.data.byteLength;
  const mdatHead = [...u32(dataLen + 8), ...str('mdat')];
  let off = ftyp.length + 8; const offsets = samples.map((s) => { const o = off; off += s.data.byteLength; return o; });
  const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
  const avc1 = box('avc1', new Array(6).fill(0), u16(1), u16(0), u16(0), new Array(12).fill(0), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Array(32).fill(0), u16(0x18), u16(0xffff), box('avcC', [...avcC]));
  const stbl = box('stbl', full('stsd', 0, 0, u32(1), avc1), full('stts', 0, 0, u32(1), u32(n), u32(delta)), full('stss', 0, 0, u32(keys.length), keys.map(u32)),
    full('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)), full('stsz', 0, 0, u32(0), u32(n), samples.map((s) => u32(s.data.byteLength))), full('stco', 0, 0, u32(n), offsets.map(u32)));
  const minf = box('minf', full('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))), stbl);
  const mdia = box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(T), u32(n * delta), u16(0x55c4), u16(0)), full('hdlr', 0, 0, u32(0), str('vide'), u32(0), u32(0), u32(0), str('Phosphor\0')), minf);
  const trak = box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(durMs), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), matrix, u32(w << 16), u32(h << 16)), mdia);
  const moov = box('moov', full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(durMs), u32(0x10000), u16(0x100), u16(0), u32(0), u32(0), matrix, new Array(24).fill(0), u32(2)), trak);
  parts.push(new Uint8Array(ftyp), new Uint8Array(mdatHead), ...samples.map((s) => s.data), new Uint8Array(moov));
  return new Blob(parts, { type: 'video/mp4' });
}
async function pickAvc(w, h, fps, bitrate) {
  if (!('VideoEncoder' in window)) return null;
  const cands = ['avc1.640033', 'avc1.640034', 'avc1.4d0033', 'avc1.42e033', 'avc1.640028', 'avc1.42e01f'];
  for (const codec of cands) {
    const cfg = { codec, width: w, height: h, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' };
    try { const s = await VideoEncoder.isConfigSupported(cfg); if (s.supported) return cfg; } catch {}
  }
  return null;
}

// ---------- SVG ----------
function svgFromPixels(px, w, h, o) {
  // collect colors
  const keyAt = (i) => (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
  const counts = new Map();
  for (let i = 0; i < px.length; i += 4) { const k = keyAt(i); counts.set(k, (counts.get(k) || 0) + 1); }
  let map = null, pal;
  if (counts.size > o.maxColors) {
    const { pal: q } = buildGifPalette([{ px }], o.maxColors);
    const ix = makeIndexer(q, false); pal = q.map((c) => (c[0] << 16) | (c[1] << 8) | c[2]);
    map = (i) => pal[ix(px[i], px[i + 1], px[i + 2])];
  }
  const colorOf = map || keyAt;
  // background = most common
  let bg = 0, bc = -1; const cnt2 = map ? new Map() : counts;
  if (map) for (let i = 0; i < px.length; i += 4) { const k = colorOf(i); cnt2.set(k, (cnt2.get(k) || 0) + 1); }
  for (const [k, c] of cnt2) if (c > bc) { bc = c; bg = k; }
  const paths = new Map(); // color -> array of strings
  const open = new Map(); // "x0,x1,color" -> rect {x,y,w,h}
  const flush = (r, c) => { let a = paths.get(c); if (!a) paths.set(c, (a = [])); a.push(`M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}z`); };
  for (let y = 0; y < h; y++) {
    const seen = new Set();
    let x = 0;
    while (x < w) {
      const c = colorOf((y * w + x) * 4); let x2 = x + 1;
      while (x2 < w && colorOf((y * w + x2) * 4) === c) x2++;
      if (c !== bg) {
        const key = x + ',' + x2 + ',' + c; const r = open.get(key);
        if (r && r.y + r.h === y) { r.h++; seen.add(key); } else { if (r) flush(r, c); open.set(key, { x, y, w: x2 - x, h: 1 }); seen.add(key); }
      }
      x = x2;
    }
    for (const [k, r] of open) if (!seen.has(k)) { flush(r, +k.split(',')[2]); open.delete(k); }
  }
  for (const [k, r] of open) flush(r, +k.split(',')[2]);
  const hex = (k) => '#' + k.toString(16).padStart(6, '0');
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * o.unit}" height="${h * o.unit}" shape-rendering="crispEdges">\n<rect width="${w}" height="${h}" fill="${hex(bg)}"/>\n`;
  for (const [c, a] of paths) s += `<path fill="${hex(c)}" d="${a.join('')}"/>\n`;
  return { svg: s + '</svg>\n', colors: cnt2.size, rects: [...paths.values()].reduce((n, a) => n + a.length, 0) };
}
// detect the effective pixel grid of the top pixel-grid layer (for compact SVGs)
function detectCell() {
  const top = [...App.doc.layers].reverse().find((l) => l.on);
  if (!top) return 1;
  if ((top.type === 'ordered' || top.type === 'diffusion') && top.p.pixel > 1) return top.p.pixel;
  if (top.type === 'pixelate' && top.p.shape === 'square' && !top.p.gap && !top.p.bevel && !top.p.round) return top.p.size;
  return 1;
}

// ---------- ASCII / Braille text ----------
function textGrid() {
  const layers = App.doc.layers;
  let i = layers.length - 1; while (i >= 0 && !(layers[i].on && (layers[i].type === 'ascii' || layers[i].type === 'braille'))) i--;
  const E = App.engine; E.ns = 'export';
  const [w, h] = App.docSize();
  const phase = App.time / App.doc.anim.loop;
  if (i < 0) { // generic: standard ramp on the final image
    const p = { ...paramDefaults(EFFECTS.ascii), cell: Math.max(6, Math.round(w / 120)) };
    return asciiFromInput(E.render(App.doc, { w, h, phase, time: App.time }), p, w, h, true);
  }
  const L = layers[i];
  const input = E.render(App.doc, { w, h, phase, time: App.time, upto: i });
  if (L.type === 'braille') return brailleFromInput(input, evalParams(EFFECTS.braille, L, phase), w, h);
  return asciiFromInput(input, evalParams(EFFECTS.ascii, L, phase), w, h);
}
function asciiFromInput(input, p, w, h, generic) {
  const E = App.engine;
  const cw = p.cell, ch = p.cell * p.aspect;
  const cols = Math.ceil(w / cw), rows = Math.ceil(h / ch);
  const small = E.G.acquire(cols, rows, 'linear');
  E.G.draw(E.G.program('__cellavg', FRAG_CELLAVG), { uSrc: input, uBig: [w, h], uCell: [cw, ch] }, small);
  E.G.release(input);
  const px = flipRows(E.G.read(small), cols, rows); E.G.release(small);
  const ramp = generic ? CHARSETS.standard : rampFor(p);
  const N = ramp.length, lines = [], colors = [];
  for (let y = 0; y < rows; y++) {
    let s = ''; const cr = [];
    for (let x = 0; x < cols; x++) {
      const k = (y * cols + x) * 4, r = px[k], g = px[k + 1], b = px[k + 2];
      let l = Math.pow(clamp((luma(r, g, b) / 255) * p.boost), p.gamma); if (p.invert) l = 1 - l;
      s += ramp[Math.round(l * (N - 1))];
      const boost = p.color === 'source' ? p.boost : 1;
      const col = p.color === 'mono' || p.color === 'matrix' ? p.fg : p.color === 'palette' ? rampColor(p.pal, l) : rgbToHex(r * boost, g * boost, b * boost);
      cr.push(col);
    }
    lines.push(s); colors.push(cr);
  }
  return { lines, colors, bg: p.bg, cols, rows, kind: 'ascii', cellAspect: p.aspect };
}
function rampColor(pal, t) { const x = clamp(t) * (pal.length - 1), i = Math.floor(x), f = x - i; const a = hexToRgb(pal[i]), b = hexToRgb(pal[Math.min(i + 1, pal.length - 1)]); return rgbToHex(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)); }
function brailleFromInput(input, p, w, h) {
  const E = App.engine;
  const d = p.cell / 2, cols = Math.ceil(w / p.cell), rows = Math.ceil(h / (d * 4));
  const sw = cols * 2, sh = rows * 4;
  const small = E.G.acquire(sw, sh, 'linear');
  E.G.draw(E.G.program('__cellavg', FRAG_CELLAVG), { uSrc: input, uBig: [w, h], uCell: [d, d] }, small);
  E.G.release(input);
  const px = flipRows(E.G.read(small), sw, sh); E.G.release(small);
  const bits = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
  const lines = [], colors = [];
  for (let y = 0; y < rows; y++) {
    let s = ''; const cr = [];
    for (let x = 0; x < cols; x++) {
      let m = 0, rr = 0, gg = 0, bb = 0;
      for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 2; dx++) {
        const sx = x * 2 + dx, sy = y * 4 + dy, k = (sy * sw + sx) * 4;
        let l = luma(px[k], px[k + 1], px[k + 2]) / 255; if (p.invert) l = 1 - l;
        const t = p.threshold + (bayer4(sx, sy) - 0.5) * p.dither;
        if (l >= t) m |= bits[dy][dx];
        rr += px[k]; gg += px[k + 1]; bb += px[k + 2];
      }
      s += String.fromCharCode(0x2800 + m);
      cr.push(p.color === 'source' ? rgbToHex(rr / 8, gg / 8, bb / 8) : p.fg);
    }
    lines.push(s); colors.push(cr);
  }
  return { lines, colors, bg: p.bg, cols, rows, kind: 'braille', cellAspect: 2 };
}
const FRAG_CELLAVG = frag(`uniform vec2 uBig, uCell;
void main(){ vec2 q=floor(vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)); vec4 a=vec4(0.); float n=0.;
  for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 s=(q+(vec2(x,y)+0.5)/4.)*uCell; if(s.x>=uBig.x||s.y>=uBig.y) continue; a+=texture(uSrc, vec2(s.x/uBig.x, 1.-s.y/uBig.y)); n++; }
  outColor=a/max(n,1.); }`);
function gridToHTML(g, o) {
  const esc = (c) => (c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c);
  let body = '';
  for (let y = 0; y < g.rows; y++) {
    let run = '', rc = null;
    const flush = () => { if (run) body += o.color ? `<span style="color:${rc}">${run}</span>` : run; run = ''; };
    for (let x = 0; x < g.cols; x++) { const c = g.colors[y][x]; if (o.color && c !== rc) { flush(); rc = c; } run += esc(g.lines[y][x]); }
    flush(); body += '\n';
  }
  const lh = g.kind === 'braille' ? 1 : (g.cellAspect || 1.6) / 1.65;
  return `<!doctype html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${App.doc.name} · Phosphor</title>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono&display=swap" rel="stylesheet">
<style>html,body{margin:0;background:${g.bg};}pre{margin:0;padding:24px;font:${o.size}px/${(lh * 1.65).toFixed(3)} "JetBrains Mono",ui-monospace,Menlo,monospace;color:${g.colors[0]?.[0] || '#fff'};white-space:pre;letter-spacing:0;}</style></head>
<body><pre>${body}</pre><!-- made with Phosphor FX Lab --></body></html>\n`;
}
function gridToSVG(g, o) {
  const fs = o.size, cw = fs * 0.6, lh = g.kind === 'braille' ? fs * 1.2 : cw * (g.cellAspect || 1.6);
  const W = Math.ceil(g.cols * cw), H = Math.ceil(g.rows * lh);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n<rect width="${W}" height="${H}" fill="${g.bg}"/>\n<g font-family="JetBrains Mono, ui-monospace, Menlo, monospace" font-size="${fs}" xml:space="preserve">\n`;
  const esc = (c) => (c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c);
  for (let y = 0; y < g.rows; y++) {
    let x = 0;
    while (x < g.cols) {
      const c = g.colors[y][x]; let x2 = x; let t = '';
      while (x2 < g.cols && (g.colors[y][x2] === c || !o.color)) { t += esc(g.lines[y][x2]); x2++; }
      if (t.trim()) s += `<text x="${(x * cw).toFixed(1)}" y="${((y + 0.8) * lh).toFixed(1)}" fill="${o.color ? c : g.colors[0][0]}" textLength="${((x2 - x) * cw).toFixed(1)}">${t}</text>\n`;
      x = x2;
    }
  }
  return s + '</g>\n</svg>\n';
}

// ---------- ZIP (store) for PNG sequences ----------
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zipStore(files) {
  const parts = [], central = []; let off = 0;
  const le = (v, n) => { const a = []; for (let i = 0; i < n; i++) a.push((v >>> (8 * i)) & 255); return a; };
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const head = [0x50, 0x4b, 3, 4, ...le(20, 2), 0, 0, 0, 0, 0, 0, 0, 0x21, ...le(crc, 4), ...le(sz, 4), ...le(sz, 4), ...le(name.length, 2), 0, 0];
    parts.push(new Uint8Array(head), name, f.data);
    central.push([0x50, 0x4b, 1, 2, ...le(20, 2), ...le(20, 2), 0, 0, 0, 0, 0, 0, 0, 0x21, ...le(crc, 4), ...le(sz, 4), ...le(sz, 4), ...le(name.length, 2), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...le(off, 4)], name);
    off += head.length + name.length + sz;
  }
  let cl = 0; const cParts = central.map((c) => { const u = c instanceof Uint8Array ? c : new Uint8Array(c); cl += u.length; return u; });
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...le(files.length, 2), ...le(files.length, 2), ...le(cl, 4), ...le(off, 4), 0, 0]);
  return new Blob([...parts, ...cParts, end], { type: 'application/zip' });
}

// ---------- Export UI ----------
const FORMATS = [
  { id: 'png', n: 'PNG', e: '.png', kind: 'image', d: 'Lossless still. Best for dithering.' },
  { id: 'jpg', n: 'JPEG', e: '.jpg', kind: 'image', d: 'Small still image.' },
  { id: 'webp', n: 'WebP', e: '.webp', kind: 'image', d: 'Modern compressed still.' },
  { id: 'svg', n: 'SVG', e: '.svg', kind: 'vector', d: 'True vectors: merged rectangles per color, or real text for ASCII.' },
  { id: 'gif', n: 'GIF', e: '.gif', kind: 'anim', d: 'Seamless loop. Exact palette for dithered looks.' },
  { id: 'mp4', n: 'MP4', e: '.mp4', kind: 'video', d: 'H.264, rendered frame by frame. No dropped frames.' },
  { id: 'webm', n: 'WebM', e: '.webm', kind: 'video', d: 'Real-time recording (fallback).' },
  { id: 'pngseq', n: 'PNG seq', e: '.zip', kind: 'anim', d: 'Every frame as PNG, zipped, for video editors.' },
  { id: 'txt', n: 'Text', e: '.txt', kind: 'text', d: 'Plain characters from your ASCII or Braille layer.' },
  { id: 'html', n: 'HTML', e: '.html', kind: 'text', d: 'Colored characters in a standalone page.' },
  { id: 'web', n: 'Web embed', e: '.js · .html', kind: 'web', d: 'A live version for websites. It pauses itself off-screen.' },
  { id: 'json', n: 'Project', e: '.json', kind: 'data', d: 'Your full stack and settings, to reopen later.' },
];
const Export = {
  opts: { transparent: false, fmt: 'png', scale: 1, crisp: false, quality: 0.92, fps: 30, gifFps: 25, reps: 1, colors: 256, delta: true, vq: 'high', textSize: 10, textColor: true, svgMax: 64, webPkg: 'js', webFps: 60, webDpr: 2, webPointer: true, webMotion: true },
  open() {
    Pop.closeAll();
    Object.assign(this.opts, store.get('exportOpts', {}));
    const o = this.opts;
    const fmtBox = h('div.ex-formats');
    const optBox = h('div.ex-opts');
    const prevBox = h('div.ex-preview');
    const info = h('div.ex-info');
    const bar = h('i', { style: { width: '0%' } });
    const ptxt = h('span.progress-t'), track = h('div.progress.idle', null, bar);
    const go = h('button.btn-primary', null, svgIcon('download'), h('span', { text: 'Export' }));
    const cancel = h('button.btn.ghost', { text: 'Cancel', hidden: true, onclick: () => (this.cancelled = true) });
    const fmtBtns = FORMATS.map((f) => h('button.ex-fmt', { class: f.id === o.fmt ? 'on' : '', onclick: () => { o.fmt = f.id; fmtBtns.forEach((b, i) => b.classList.toggle('on', FORMATS[i].id === f.id)); drawOpts(); } }, h('div.n', { text: f.n }), h('div.e', { text: f.e }), f.kind === 'anim' || f.kind === 'video' ? h('span.tag', { text: 'Loop' }) : f.kind === 'web' ? h('span.tag.live', { text: 'Live' }) : null));
    fmtBox.append(...fmtBtns);
    const row = (label, ctl) => h('div.row', null, h('div.row-l', { text: label }), h('div.row-c', null, ctl));
    const drawOpts = () => {
      const f = FORMATS.find((x) => x.id === o.fmt);
      if (this._copyBtn) this._copyBtn.hidden = !['png', 'jpg', 'webp', 'svg', 'txt', 'html', 'json', 'web'].includes(o.fmt);
      const guide = o.fmt === 'web' && o.webPkg === 'js' && this._webGuide;
      optBox.classList.toggle('guide', !!guide);
      optBox.replaceChildren(nameRow);      // the name keeps its place, the format's own settings follow, notes come last
      if (o.fmt !== 'web') optBox.append(h('div.hint', { text: f.d }));
      howBtn.hidden = !(o.fmt === 'web' && o.webPkg === 'js'); tryBtn.hidden = o.fmt !== 'web';
      howBtn.lastChild.textContent = guide ? 'Back to settings' : 'How to use it';
      if (['image', 'anim', 'video'].includes(f.kind)) {
        optBox.append(row('Scale', segCtl({ opts: [0.5, 1, 2, 3, 4].map((s) => ({ v: s, l: s + '×' })) }, o.scale, (v) => { o.scale = v; drawInfo(); })));
        optBox.append(row('Upscale', segCtl({ opts: [{ v: false, l: 'Re-render' }, { v: true, l: 'Crisp pixels' }] }, o.crisp, (v) => { o.crisp = v; })));
      }
      if (o.fmt === 'png' || o.fmt === 'webp' || o.fmt === 'pngseq') {
        const see = App.doc.layers.some((l) => l.on && l.p.bgAlpha != null && l.p.bgAlpha < 1);
        optBox.append(row('Transparent BG', toggleCtl(o.transparent, (v) => { o.transparent = v; })));
        optBox.append(h('div.hint', { html: see ? 'The background of your see-through effect will be exported as transparent.' : 'For a transparent background, lower <b>Background opacity</b> on a dots, halftone or glyph effect (try 0).' }));
      }
      if (o.fmt === 'jpg' || o.fmt === 'webp') optBox.append(paramRow({ k: 'q', l: 'Quality', t: 'range', min: 0.3, max: 1, step: 0.01, def: 0.92 }, o.quality, (v) => (o.quality = v)));
      if (o.fmt === 'gif') {
        optBox.append(row('Frame rate', segCtl({ opts: [10, 15, 20, 25, 33, 50].map((v) => ({ v, l: v + '' })) }, o.gifFps, (v) => { o.gifFps = v; drawInfo(); })));
        optBox.append(row('Colors', segCtl({ opts: [16, 32, 64, 128, 256].map((v) => ({ v, l: v + '' })) }, o.colors, (v) => (o.colors = v))));
        optBox.append(row('Only changed pixels', toggleCtl(o.delta, (v) => (o.delta = v))));
      }
      if (o.fmt === 'mp4' || o.fmt === 'webm' || o.fmt === 'pngseq') {
        optBox.append(row('Frame rate', segCtl({ opts: [24, 25, 30, 50, 60].map((v) => ({ v, l: v + '' })) }, o.fps, (v) => { o.fps = v; drawInfo(); })));
        if (o.fmt !== 'pngseq') optBox.append(row('Quality', segCtl({ opts: [{ v: 'std', l: 'Standard' }, { v: 'high', l: 'High' }, { v: 'max', l: 'Max' }] }, o.vq, (v) => (o.vq = v))));
      }
      if (f.kind === 'anim' || f.kind === 'video') optBox.append(row('Loops', segCtl({ opts: [1, 2, 3, 4, 6, 8].map((v) => ({ v, l: v + '×' })) }, o.reps, (v) => { o.reps = v; drawInfo(); })));
      if (o.fmt === 'svg') {
        const vl = [...App.doc.layers].reverse().find((l) => l.on && VECTOR_FX[l.type]);
        const hasText = App.doc.layers.some((l) => l.on && (l.type === 'ascii' || l.type === 'braille'));
        optBox.append(h('div.hint.svg-mode', { html: hasText ? '<b>Text mode:</b> characters become real, editable SVG text.' : vl ? `<b>True vectors:</b> ${EFFECTS[vl.type].name} becomes real circles and shapes you can edit in Figma or Illustrator.${App.doc.layers.slice(App.doc.layers.indexOf(vl) + 1).some((l) => l.on) ? ' Effects above it are left out.' : ''}` : '<b>Traced pixels:</b> the image is converted into merged rectangles per color. For true circles, use a Halftone, Dot Grid, Dot Field, Edge Marks, Stipple or Braille effect.' }));
        optBox.append(row('Max colors', segCtl({ opts: [8, 16, 32, 64, 128].map((v) => ({ v, l: v + '' })) }, o.svgMax, (v) => (o.svgMax = v))));
      }
      if (o.fmt === 'html' || o.fmt === 'svg') {
        const hasText = App.doc.layers.some((l) => l.on && (l.type === 'ascii' || l.type === 'braille'));
        if (hasText || o.fmt === 'html') {
          optBox.append(paramRow({ k: 'fs', l: 'Font size', t: 'range', min: 4, max: 24, step: 1, def: 10, unit: 'px' }, o.textSize, (v) => (o.textSize = v)));
          optBox.append(row('Colored', toggleCtl(o.textColor, (v) => (o.textColor = v))));
        }
        if (o.fmt === 'svg' && hasText) optBox.append(h('div.hint', { text: 'Your ASCII/Braille layer exports as real, editable SVG text.' }));
      }
      if (o.fmt === 'web') {
        const r = Web.report();
        if (!guide) {
        optBox.append(row('Package', segCtl({ opts: [{ v: 'js', l: 'Embed script' }, { v: 'html', l: 'Standalone page' }] }, o.webPkg, (v) => { o.webPkg = v; drawOpts(); })));
        optBox.append(h('div.ex-half', null, h('p', { text: f.d }), h('p', { html: o.webPkg === 'js' ? 'One <b>.js</b> file to upload, and a short code to paste where the effect should appear. Works in Webflow, Framer, WordPress, Squarespace and plain HTML.' : 'One <b>.html</b> page that fills the window. Host it anywhere, or drop it into an <b>&lt;iframe&gt;</b>.' })));
        optBox.append(row('Frame rate cap', segCtl({ opts: [{ v: 30, l: '30' }, { v: 60, l: '60' }] }, o.webFps, (v) => (o.webFps = v))));
        optBox.append(row('Sharpness', segCtl({ opts: [{ v: 1, l: 'Standard' }, { v: 1.5, l: 'High' }, { v: 2, l: 'Retina' }] }, o.webDpr, (v) => (o.webDpr = v))));
        if (r.ix || r.follow) optBox.append(row('Cursor & touch', toggleCtl(o.webPointer, (v) => (o.webPointer = v))));
        optBox.append(row('Reduced motion', toggleCtl(o.webMotion, (v) => (o.webMotion = v))));
        const notes = [];
        notes.push(r.ix || r.follow ? '<b>Interactive:</b> settings follow the cursor, clicks and scroll, just like in the editor.' : '<b>Not interactive yet.</b> In Pro, use the <b>∿</b> beside a slider and pick <b>React to…</b>, or turn on <b>Reveal windows</b>.');
        if (!r.animated && !r.ix && !r.follow) notes.push('Nothing moves, so it renders only once.');
        if (r.cpu.length) notes.push(`<span style="color:var(--danger)">${r.cpu.join(' and ')} run${r.cpu.length > 1 ? '' : 's'} on the CPU and can stutter. Ordered Dither is smoother.</span>`);
        if (r.media === 'video') notes.push('Your video is inside the file, so keep it short.');
        if (r.media === 'frames') notes.push('Only the first frame of your GIF is embedded.');
        if (r.media === 'webcam') notes.push('<span style="color:var(--danger)">Webcam sources cannot be embedded.</span>');
        optBox.append(h('div.ex-half', null, notes.map((n) => h('p', { html: n }))));
        }
        if (guide) {
          // how to use it: three steps that always show this export's real file name and code
          const id = slugify(App.doc.name);
          const copyBtn = (get, msg) => h('button.btn.sm.ghost', { onclick: () => { navigator.clipboard?.writeText(get()).then(() => toast(msg)); } }, svgIcon('clipboard'), 'Copy');
          const fileEl = h('code.ex-attr', { text: id + '.js' }), code = h('pre.ex-code', { text: Web.snippet(id, App.docSize()) }), attr = h('code.ex-attr', { text: `data-phosphor="${id}"` });
          optBox.append(h('div.ex-steps', null,
            h('div.ex-step', null, h('span.ex-num', { text: '1' }), h('p', null, 'Click ', h('b', { text: 'Export' }), ' to download ', fileEl, '. Upload it next to your page (or to your site builder’s assets).')),
            h('div.ex-step', null, h('span.ex-num', { text: '2' }), h('div', null,
              h('div.ex-code-h', null, h('span', null, h('b', { text: 'Paste this' }), ' where the effect should appear'), copyBtn(() => code.textContent, 'Embed code copied')), code)),
            h('div.ex-step', null, h('span.ex-num', { text: '3' }), h('div', null,
              h('p', null, h('b', { text: 'Or use it as a background' }), ' of a card, button or section that already has a size: add this to that element, and include the script tag once.'),
              h('div.ex-attr-row', null, attr, copyBtn(() => attr.textContent, 'Attribute copied')),
              h('p.ex-note', { text: 'It fills the element at its real size and sits behind the content, which stays clickable. A canvas with roughly the same shape composes best.' })))));
          // the steps follow the file name as you type it
          exportUI.webRefresh = () => { const n = slugify(App.doc.name); fileEl.textContent = n + '.js'; attr.textContent = `data-phosphor="${n}"`; code.textContent = Web.snippet(n, App.docSize()); };
        } else exportUI.webRefresh = null;
      }
      if (f.kind === 'text' && !App.doc.layers.some((l) => l.on && (l.type === 'ascii' || l.type === 'braille'))) optBox.append(h('div.hint', { html: 'No ASCII layer in the stack, so the final image will be converted with the standard character ramp. Add <b>ASCII</b> or <b>Braille</b> for full control.' }));
      if (o.fmt === 'mp4' && !('VideoEncoder' in window)) optBox.append(h('div.hint', { style: { color: 'var(--danger)' }, text: 'This browser has no WebCodecs encoder. Use WebM or a PNG sequence instead.' }));
      if (App.media?.kind === 'webcam' && (f.kind === 'anim' || f.kind === 'video') && o.fmt !== 'webm') optBox.append(h('div.hint', { text: 'Webcam input records in real time; WebM is the most reliable choice.' }));
      drawInfo();
    };
    const drawInfo = () => {
      const f = FORMATS.find((x) => x.id === o.fmt);
      const [W, H] = exportSize({ ...o, even: f.kind === 'video' });
      info.innerHTML = '';
      const add = (k, v) => info.append(h('span', null, k + ' ', h('b', { text: v })));
      if (['image', 'anim', 'video', 'vector'].includes(f.kind)) add('Size', `${W}×${H}`);
      if (f.kind === 'web') { add('Size', 'Responsive'); try { add('Player', `${Math.round(playerRuntime().length / 1024)} KB`); } catch {} add('Base', `${W}×${H}`); }
      if (f.kind === 'anim' || f.kind === 'video') { const fps = o.fmt === 'gif' ? o.gifFps : o.fps; const dur = this.duration() * o.reps; add('Length', dur.toFixed(2) + 's'); add('Frames', Math.round(dur * fps)); if (!App.animated()) info.append(h('span.ex-warn', { text: 'Nothing moves yet. Add motion with the ∿ beside a slider.' })); }
    };
    const nameIn = h('input.txt', { value: App.doc.name || 'Untitled', onkeydown: (e) => e.stopPropagation(), oninput: (e) => { App.doc.name = e.target.value; App.doc.nameAuto = false; App.change(); exportUI.webRefresh?.(); } });
    const nameRow = row('File name', nameIn);
    const body = h('div.ex-grid', null, fmtBox, h('div.ex-main', null, prevBox, info, optBox));
    const howBtn = h('button.btn.ghost', { onclick: () => { this._webGuide = !this._webGuide; drawOpts(); } }, svgIcon('help'), h('span', { text: 'How to use it' }));
    const tryBtn = h('button.btn.ghost', { onclick: async () => { tryBtn.disabled = true; try { await Web.preview(o); } catch (err) { toast(err.message, 'err', 4000); } tryBtn.disabled = false; } }, svgIcon('globe'), 'Preview in a new tab');
    const copyBtn = h('button.btn', { 'data-tip': 'Copy instead of saving a file. SVG pastes straight into Figma or Illustrator.', onclick: async () => {
      copyBtn.disabled = true; SaveTarget.copy = true; SaveTarget.pending = null; this.cancelled = false;
      const progress = (p, t) => { track.classList.remove('idle'); bar.style.width = Math.round(p * 100) + '%'; ptxt.textContent = t || ''; };
      try { await this.run(o.fmt, progress); await SaveTarget.pending; progress(1, 'Copied'); } catch (e) { progress(0, 'Failed: ' + e.message); } finally { SaveTarget.copy = false; copyBtn.disabled = false; }
    } }, svgIcon('clipboard'), h('span', { text: 'Copy' }));
    this._copyBtn = copyBtn;
    const foot = [track, ptxt, h('div.tb-flex'), cancel, howBtn, tryBtn, copyBtn, go];
    const m = modal({ title: 'Export', body, foot, width: 1240, cls: 'ex', onClose: () => { this.cancelled = true; store.set('exportOpts', this.opts); } });
    // preview: drawn at the exact size it is shown, because shrinking a finished dither leaves a false grid in it
    const [dw, dh] = App.docSize(), dpr = Math.min(2, devicePixelRatio || 1), pk = Math.min(1, prevBox.clientWidth * dpr / dw, prevBox.clientHeight * dpr / dh);
    const pv = h_canvas(Math.max(1, Math.round(dw * pk)), Math.max(1, Math.round(dh * pk)));
    App.engine.ns = 'export';
    try { const px = App.engine.renderPixels(App.doc, { w: pv.width, h: pv.height, scale: pk, phase: App.time / App.doc.anim.loop, time: App.time }); pv.getContext('2d').putImageData(new ImageData(px, pv.width, pv.height), 0, 0); } catch {}
    Object.assign(pv.style, { width: pv.width / dpr + 'px', height: pv.height / dpr + 'px' });
    prevBox.append(pv);
    drawOpts();
    go.onclick = async () => {
      if (!(await this.ask(o.fmt))) return;
      go.disabled = true; cancel.hidden = false; this.cancelled = false;
      const progress = (p, t) => { track.classList.remove('idle'); bar.style.width = Math.round(p * 100) + '%'; ptxt.textContent = t || ''; };
      try { SaveTarget.pending = null; await this.run(o.fmt, progress); await SaveTarget.pending; progress(1, SaveTarget.last ? `Saved as ${SaveTarget.last}` : `Saved to Downloads${SaveTarget.downloaded ? ' · ' + SaveTarget.downloaded : ''}`); store.set('exportOpts', this.opts); setTimeout(() => m.close(), 400); }
      catch (e) { if (SaveTarget.writable) { try { SaveTarget.writable.abort(); } catch {} SaveTarget.writable = null; } if (e.message === 'cancelled') progress(0, 'Cancelled'); else { console.error(e); progress(0, 'Failed: ' + e.message); toast('Export failed: ' + e.message, 'err', 5000); } }
      go.disabled = false; cancel.hidden = true;
    };
  },
  // real seconds for one loop: the timeline Speed stretches it, so slow motion still loops perfectly
  duration() { return App.media?.kind === 'video' && App.doc.source.kind === 'media' ? Math.min(App.media.el.duration || App.doc.anim.loop, 60) : App.doc.anim.loop / (App.doc.anim.tempo || 1); },
  fname(ext) { const n = (App.doc.name || 'phosphor').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').toLowerCase() || 'phosphor'; return `${n}-${stamp()}.${ext}`; },
  async run(fmt, progress = () => {}) {
    // free the export's full-resolution persistent buffers (trails, fluid, feedback) when done
    try { return await this.runInner(fmt, progress); } finally { App.engine.clearPersist('export'); App.engine.ns = 'main'; }
  },
  async runInner(fmt, progress = () => {}) {
    const o = this.opts;
    App.engine.clearPersist('export');
    const phase = App.time / App.doc.anim.loop;
    if (fmt === 'json') return this.saveProject();
    if (fmt === 'web') {
      const r = await Web.build(o, progress);
      downloadBlob(r.blob, r.name);
      if (o.webPkg === 'js') navigator.clipboard?.writeText(Web.snippet(r.id, r.size)).catch(() => {});
      return toast(`Saved ${r.name} · ${(r.blob.size / 1024).toFixed(0)} KB${o.webPkg === 'js' ? ' · embed code copied' : ''}`, undefined, 4200);
    }
    if (['png', 'jpg', 'webp'].includes(fmt)) {
      progress(0.2, 'Rendering');
      await yieldUI();
      const { px, w, h } = renderExportFrame(o, phase, App.time);
      const blob = await canvasBlob(pxToCanvas(px, w, h), fmt === 'png' ? 'image/png' : fmt === 'jpg' ? 'image/jpeg' : 'image/webp', o.quality);
      downloadBlob(blob, this.fname(fmt));
      return toast(`Saved ${w}×${h} ${fmt.toUpperCase()} · ${(blob.size / 1024).toFixed(0)} KB`);
    }
    if (fmt === 'svg') {
      const hasText = App.doc.layers.some((l) => l.on && (l.type === 'ascii' || l.type === 'braille'));
      if (hasText) { const g = textGrid(); downloadBlob(new Blob([gridToSVG(g, { size: o.textSize, color: o.textColor })], { type: 'image/svg+xml' }), this.fname('svg')); return toast(`Saved SVG text · ${g.cols}×${g.rows} characters`); }
      progress(0.2, 'Building vectors'); await yieldUI();
      const vec = vectorSVG();
      if (vec) {
        const blob = new Blob([vec.svg], { type: 'image/svg+xml' });
        downloadBlob(blob, this.fname('svg'));
        return toast(`Saved true-vector SVG · ${vec.count.toLocaleString()} ${vec.name} shapes · ${(blob.size / 1024).toFixed(0)} KB${vec.skipped.length ? ` · left out: ${vec.skipped.join(', ')}` : ''}`, 'ok', 5000);
      }
      progress(0.2, 'Tracing pixels'); await yieldUI();
      const cell = detectCell();
      const [dw, dh] = App.docSize();
      const E = App.engine; E.ns = 'export';
      const t = E.render(App.doc, { w: dw, h: dh, phase, time: App.time });
      let px, w = dw, hh = dh;
      if (cell > 1) {
        w = Math.ceil(dw / cell); hh = Math.ceil(dh / cell);
        const s = E.G.acquire(w, hh, 'nearest');
        E.G.draw(E.G.program('__cellpick', FRAG_CELLPICK), { uSrc: t, uBig: [dw, dh], uCell: cell }, s);
        px = flipRows(E.G.read(s), w, hh); E.G.release(s);
      } else px = flipRows(E.G.read(t), dw, dh);
      E.G.release(t);
      if (w * hh > 4e6) throw new Error('Canvas too large for SVG tracing; reduce the size or raise the pixel size');
      const r = svgFromPixels(px, w, hh, { maxColors: o.svgMax, unit: cell });
      const blob = new Blob([r.svg], { type: 'image/svg+xml' });
      downloadBlob(blob, this.fname('svg'));
      return toast(`Saved SVG · ${r.colors} colors · ${r.rects.toLocaleString()} shapes · ${(blob.size / 1024).toFixed(0)} KB`);
    }
    if (fmt === 'txt' || fmt === 'html') {
      const g = textGrid();
      const blob = fmt === 'txt' ? new Blob([g.lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' }) : new Blob([gridToHTML(g, { size: o.textSize, color: o.textColor })], { type: 'text/html;charset=utf-8' });
      downloadBlob(blob, this.fname(fmt));
      return toast(`Saved ${g.cols}×${g.rows} characters`);
    }
    // ---- animated ----
    const dur = this.duration() * o.reps;
    if (fmt === 'webm' || (App.media?.kind === 'webcam' && fmt !== 'pngseq')) return this.recordRealtime(dur, progress);
    const fps = fmt === 'gif' ? o.gifFps : o.fps;
    const n = Math.max(1, Math.round(dur * fps));
    const loop = App.doc.anim.loop;
    const frameAt = async (i) => {
      const t = i / fps, at = (t * (App.doc.anim.tempo || 1)) % loop;
      await seekMedia(t);
      return renderExportFrame({ ...o, even: fmt === 'mp4' }, at / loop, at);
    };
    return withMediaHold(async () => {
      if (fmt === 'gif') {
        const frames = [];
        for (let i = 0; i < n; i++) { frames.push(await frameAt(i)); progress((0.5 * (i + 1)) / n, `Rendering frame ${i + 1}/${n}`); if (i % 3 === 0) await yieldUI(); if (this.cancelled) throw new Error('cancelled'); }
        const { w, h } = frames[0];
        const r = await encodeGif(frames, w, h, { fps, colors: o.colors, delta: o.delta }, progress);
        downloadBlob(r.blob, this.fname('gif'));
        return toast(`Saved GIF · ${n} frames · ${r.colors} colors${r.exact ? ' (exact)' : ''} · ${(r.blob.size / 1048576).toFixed(1)} MB`);
      }
      if (fmt === 'pngseq') {
        const files = [];
        for (let i = 0; i < n; i++) {
          const { px, w, h } = await frameAt(i);
          const b = await canvasBlob(pxToCanvas(px, w, h), 'image/png');
          files.push({ name: `frame_${String(i).padStart(5, '0')}.png`, data: new Uint8Array(await b.arrayBuffer()) });
          progress((i + 1) / n, `Frame ${i + 1}/${n}`);
          if (this.cancelled) throw new Error('cancelled');
        }
        const z = zipStore(files);
        downloadBlob(z, this.fname('zip'));
        return toast(`Saved ${n} PNG frames · ${(z.size / 1048576).toFixed(1)} MB`);
      }
      // mp4
      const [W, H] = exportSize({ ...o, even: true });
      const bpp = { std: 0.08, high: 0.18, max: 0.4 }[o.vq] || 0.18;
      const cfg = await pickAvc(W, H, fps, Math.round(Math.min(80e6, Math.max(2e6, W * H * fps * bpp))));
      if (!cfg) { toast('H.264 encoding is not available here, recording WebM instead', 'info', 4000); return this.recordRealtime(dur, progress); }
      const samples = []; let avcC = null, err = null;
      const enc = new VideoEncoder({ output: (chunk, meta) => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); samples.push({ data: d, key: chunk.type === 'key' }); if (meta?.decoderConfig?.description && !avcC) avcC = new Uint8Array(meta.decoderConfig.description); }, error: (e) => (err = e) });
      enc.configure(cfg);
      const cv = h_canvas(W, H), cx = cv.getContext('2d');
      for (let i = 0; i < n; i++) {
        const { px, w, h } = await frameAt(i);
        cx.putImageData(new ImageData(px, w, h), 0, 0);
        const vf = new VideoFrame(cv, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
        enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
        while (enc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 2));
        progress((0.95 * (i + 1)) / n, `Encoding frame ${i + 1}/${n}`);
        if (err) throw err;
        if (this.cancelled) { enc.close(); throw new Error('cancelled'); }
        if (i % 2 === 0) await yieldUI();
      }
      await enc.flush(); enc.close();
      if (!avcC) throw new Error('Encoder did not return codec data');
      const blob = mp4Mux({ w: W, h: H, fps, samples, avcC });
      downloadBlob(blob, this.fname('mp4'));
      toast(`Saved MP4 · ${W}×${H} · ${n} frames · ${(blob.size / 1048576).toFixed(1)} MB`);
    });
  },
  async recordRealtime(dur, progress) {
    const o = this.opts;
    const [W, H] = exportSize({ ...o, even: true });
    const cv = h_canvas(W, H), cx = cv.getContext('2d');
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    const type = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    if (!type) throw new Error('Video recording is not supported in this browser');
    const stream = cv.captureStream(0), track = stream.getVideoTracks()[0];
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.round(Math.min(40e6, W * H * o.fps * 0.15)) });
    const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start();
    const n = Math.round(dur * o.fps), t0 = performance.now(), loop = App.doc.anim.loop;
    for (let i = 0; i < n; i++) {
      const t = i / o.fps;
      if (App.media?.kind === 'video' || App.media?.kind === 'webcam') App.engine.G.uploadSource(App.engine.srcTex, App.media.el);
      const at = (t * (App.doc.anim.tempo || 1)) % loop;
      const { px, w, h } = renderExportFrame(o, at / loop, at);
      cx.putImageData(new ImageData(px, w, h), 0, 0);
      track.requestFrame?.();
      progress((i + 1) / n, `Recording ${t.toFixed(1)}s / ${dur.toFixed(1)}s`);
      const wait = t0 + ((i + 1) * 1000) / o.fps - performance.now();
      await new Promise((r) => setTimeout(r, Math.max(0, wait)));
      if (this.cancelled) { rec.stop(); throw new Error('cancelled'); }
    }
    rec.stop(); await done;
    const blob = new Blob(chunks, { type });
    downloadBlob(blob, this.fname(type.includes('mp4') ? 'mp4' : 'webm'));
    toast(`Saved video · ${(blob.size / 1048576).toFixed(1)} MB`);
  },
  async quick(fmt) { try { if (!(await this.ask(fmt))) return; await this.run(fmt); } catch (e) { toast('Export failed: ' + e.message, 'err'); } },
  // Ask where to save (Chrome, Edge, Arc, Brave). Must run straight from the click, before any rendering.
  // Returns false if the person cancelled; true otherwise (including browsers without a Save dialog).
  async ask(fmt) {
    SaveTarget.writable = null; SaveTarget.name = null;
    // embedded browsers (like the Claude app panel) block writing; skip the dialog and use the fallback there
    if (!window.showSaveFilePicker || IN_APP_BROWSER) return true;
    const o = this.opts;
    const ext = { jpg: 'jpg', webp: 'webp', svg: 'svg', gif: 'gif', mp4: 'mp4', webm: 'webm', pngseq: 'zip', txt: 'txt', html: 'html', json: 'phosphor.json', web: o.webPkg === 'html' ? 'html' : 'js' }[fmt] || 'png';
    const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', zip: 'application/zip', txt: 'text/plain', html: 'text/html', 'phosphor.json': 'application/json', js: 'text/javascript' }[ext];
    const name = fmt === 'web' ? slugify(App.doc.name) + '.' + ext : this.fname(ext);
    let fh;
    try { fh = await showSaveFilePicker({ suggestedName: name, id: 'phosphor-export', types: [{ description: ext.toUpperCase(), accept: { [mime]: ['.' + ext.split('.').pop()] } }] }); }
    catch (e) { return e.name !== 'AbortError'; } // cancelled: stop. Anything else: fall back to a normal download
    // open the file for writing right away, while the click still counts as permission
    try { SaveTarget.writable = await fh.createWritable(); SaveTarget.name = fh.name; }
    catch (e) { console.warn('Save As not allowed here', e); SaveTarget.writable = null; }
    return true;
  },
  async copyImage() {
    try {
      const { px, w, h } = renderExportFrame({ scale: 1 }, App.time / App.doc.anim.loop, App.time);
      const blob = await canvasBlob(pxToCanvas(px, w, h), 'image/png');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast('Image copied to clipboard');
    } catch { toast('Clipboard images are not supported here', 'err'); }
  },
  saveProject() {
    App.commit();
    const data = { app: 'phosphor', v: 1, doc: App.doc, ...(App.doc.source.gen === 'model' && MODEL.custom ? { model: packModel() } : null) };
    downloadBlob(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), this.fname('phosphor.json'));
    toast('Project saved' + (App.doc.source.kind === 'media' ? ' (your image is not embedded)' : ''));
  },
};
const FRAG_CELLPICK = frag(`uniform vec2 uBig; uniform float uCell; void main(){ vec2 q=floor(vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)); vec2 s=q*uCell+floor(uCell*0.5)+0.5; outColor=texture(uSrc, vec2(s.x/uBig.x, 1.-s.y/uBig.y)); }`);
