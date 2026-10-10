// ============================================================
// True vector SVG for dot & mark effects: real <circle>s and paths
// computed with the same math as the shaders (not traced pixels).
// ============================================================

const VECTOR_FX = { dots: 'dots', halftone: 'halftone', dotfield: 'dot field', marks: 'marks', braille: 'braille', stipple: 'stipple' };

// float32-ish hash replicas of the GLSL helpers (jittered layouts match closely)
const f32 = Math.fround, frc = (x) => f32(x - Math.floor(x));
function jhash12(x, y) {
  let a = frc(f32(x * 0.1031)), b = frc(f32(y * 0.1031)), c = frc(f32(x * 0.1031));
  const d = f32(a * f32(b + 33.33) + b * f32(c + 33.33) + c * f32(a + 33.33));
  a = f32(a + d); b = f32(b + d); c = f32(c + d);
  return frc(f32(f32(a + b) * c));
}
function jhash22(x, y) {
  let a = frc(f32(x * 0.1031)), b = frc(f32(y * 0.103)), c = frc(f32(x * 0.0973));
  const d = f32(a * f32(b + 33.33) + b * f32(c + 33.33) + c * f32(a + 33.33));
  a = f32(a + d); b = f32(b + d); c = f32(c + d);
  return [frc(f32(f32(a + b) * c)), frc(f32(f32(a + c) * b))];
}
function jhash13(x, y, z) {
  let a = frc(f32(x * 0.1031)), b = frc(f32(y * 0.1031)), c = frc(f32(z * 0.1031));
  const d = f32(a * f32(c + 31.32) + b * f32(b + 31.32) + c * f32(a + 31.32));
  a = f32(a + d); b = f32(b + d); c = f32(c + d);
  return frc(f32(f32(a + b) * c));
}
const bayer16 = (x, y) => (bayer4(x, y) * 16 + 0.5) / 16;

function makeSampler(px, w, h) {
  const at = (x, y) => { const xi = clamp(Math.floor(x), 0, w - 1), yi = clamp(Math.floor(y), 0, h - 1); return (yi * w + xi) * 4; };
  return {
    rgb: (x, y) => { const i = at(x, y); return [px[i], px[i + 1], px[i + 2]]; },
    luma: (x, y) => { const i = at(x, y); return luma(px[i], px[i + 1], px[i + 2]) / 255; },
    hex: (x, y, k = 1) => { const i = at(x, y); return rgbToHex(px[i] * k, px[i + 1] * k, px[i + 2] * k); },
  };
}
const n2 = (v) => +v.toFixed(2);
const palRampHex = (pal, t) => rampColor(pal, clamp(t));
// same as the shader's palStep: the palette sorted dark→light, picked in equal tone bands
const palStepHex = (pal, t) => { const q = sortByLuma(pal); return q[Math.min(q.length - 1, Math.floor(clamp(t) * q.length))]; };

// spot radius (f-units, cell half-size = 1) for halftone shapes
function spotR(shape, v, gain) {
  v = clamp(v * gain);
  return { round: 1.1284 * Math.sqrt(v), euclid: 1.1284 * Math.sqrt(v), ellipse: 1.4273 * Math.sqrt(v), square: Math.sqrt(v), diamond: 1.4142 * Math.sqrt(v), line: v, cross: 1 - Math.sqrt(1 - v), ring: v * 0.45 }[shape] ?? 1.1284 * Math.sqrt(v);
}

let VK = () => true; // reveal-window filter for the layer being exported
function vectorShapes(type, p, S, w, h, phase, seed) {
  const out = []; // {fill, el} strings
  const push = (fill, el) => out.push([fill, el]);
  if (type === 'dots') {
    const cs = p.cell, centers = [];
    if (p.grid === 'hex') { for (let k = -1; k * 0.866 * cs < h + cs; k++) for (let i = -1; i * cs < w + cs; i++) centers.push([(i + (k & 1 ? 0.5 : 0)) * cs, k * 0.866 * cs]); }
    else for (let y = 0; y < h / cs; y++) for (let x = 0; x < w / cs; x++) centers.push([(x + 0.5) * cs, (y + 0.5) * cs]);
    for (const [cx, cy] of centers) {
      if (cx < -cs || cy < -cs || cx > w + cs || cy > h + cs || !VK(cx, cy)) continue;
      let l = S.luma(cx, cy); if (p.invert) l = 1 - l;
      if (p.levels > 0) l = Math.floor(l * p.levels + 0.5) / p.levels;
      const r = (p.sizing === 'bright' ? lerp(p.minsize, p.size, l) : p.size) * 0.5 * cs;
      if (r < 0.15) continue;
      const lit = p.sizing === 'bright' ? 1 : l;
      const fill = p.color === 'source' ? S.hex(cx, cy, lit) : p.color === 'mono' ? rgbToHex(...hexToRgb(p.fg).map((c) => c * lit)) : palRampHex(p.pal, l);
      if (p.shape === 'circle') push(fill, `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}"/>`);
      else if (p.shape === 'square' || p.shape === 'rounded') push(fill, `<rect x="${n2(cx - r)}" y="${n2(cy - r)}" width="${n2(2 * r)}" height="${n2(2 * r)}"${p.shape === 'rounded' ? ` rx="${n2(r * 0.45)}"` : ''}/>`);
      else if (p.shape === 'diamond') { const d = r * 1.4142; push(fill, `<polygon points="${n2(cx)},${n2(cy - d)} ${n2(cx + d)},${n2(cy)} ${n2(cx)},${n2(cy + d)} ${n2(cx - d)},${n2(cy)}"/>`); }
      else { const a = r, t = r / 2.2; push(fill, `<path d="M${n2(cx - a)} ${n2(cy - t)}h${n2(2 * a)}v${n2(2 * t)}h${n2(-2 * a)}zM${n2(cx - t)} ${n2(cy - a)}h${n2(2 * t)}v${n2(2 * a)}h${n2(-2 * t)}z"/>`); }
    }
    return { shapes: out, bg: p.bg };
  }
  if (type === 'halftone') {
    const cs = p.cell, chans = p.mode === 'cmyk' ? [[15, 0, [p.misreg, 0], '#00aeef'], [75, 1, [-p.misreg * 0.5, p.misreg * 0.7], '#ec008c'], [0, 2, [0, -p.misreg * 0.6], '#fff200'], [45, 3, [0, 0], '#1a1a1a']]
      : p.mode === 'rgb' ? [[15 + p.angle, 0, [p.misreg, 0], '#ff0000'], [75 + p.angle, 1, [-p.misreg * 0.5, p.misreg * 0.7], '#00ff00'], [p.angle, 2, [0, -p.misreg * 0.6], '#0000ff']] : [[p.angle, 0, [0, 0], null]];
    const groups = [];
    for (const [ang, ch, off, ink] of chans) {
      const a = (ang * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => [(c * (x + off[0]) + s * (y + off[1])) / cs, (-s * (x + off[0]) + c * (y + off[1])) / cs]);
      const qx0 = Math.floor(Math.min(...corners.map((q) => q[0]))) - 1, qx1 = Math.ceil(Math.max(...corners.map((q) => q[0]))) + 1;
      const qy0 = Math.floor(Math.min(...corners.map((q) => q[1]))) - 1, qy1 = Math.ceil(Math.max(...corners.map((q) => q[1]))) + 1;
      const shapes = [];
      for (let j = qy0; j <= qy1; j++) for (let i = qx0; i <= qx1; i++) {
        const qx = (i + 0.5) * cs, qy = (j + 0.5) * cs;
        const wx = c * qx - s * qy - off[0], wy = s * qx + c * qy - off[1];
        if (wx < -cs || wy < -cs || wx > w + cs || wy > h + cs || !VK(wx, wy)) continue;
        const [R0, G0, B0] = S.rgb(wx, wy).map((v) => v / 255);
        let v;
        if (p.mode === 'cmyk') { const k = 1 - Math.max(R0, G0, B0); const cmy = [R0, G0, B0].map((x) => (1 - x - k) / Math.max(1 - k, 1e-3)); const mixd = [R0, G0, B0].map((x, q) => lerp(1 - x, cmy[q], p.gcr)); v = ch === 3 ? k * p.gcr : mixd[ch]; }
        else if (p.mode === 'rgb') v = [R0, G0, B0][ch];
        else { const l = luma(R0, G0, B0); v = p.invert ? l : 1 - l; }
        const r = (spotR(p.shape, v, p.gain) * cs) / 2;
        if (r < 0.15) continue;
        let fill = p.mode === 'color' ? rgbToHex(R0 * 255, G0 * 255, B0 * 255) : null;
        if (p.mode === 'palette') { let t = luma(R0, G0, B0); if (p.invert) t = 1 - t; fill = p.palMode === 'ramp' ? palRampHex(sortByLuma(p.pal), t) : palStepHex(p.pal, t); }
        const t = `transform="rotate(${n2(ang)} ${n2(wx)} ${n2(wy)})"`;
        let el;
        if (p.shape === 'round' || p.shape === 'euclid') el = `<circle cx="${n2(wx)}" cy="${n2(wy)}" r="${n2(r)}"${fill ? ` fill="${fill}"` : ''}/>`;
        else if (p.shape === 'ellipse') el = `<ellipse cx="${n2(wx)}" cy="${n2(wy)}" rx="${n2(r)}" ry="${n2(r / 1.6)}" ${t}${fill ? ` fill="${fill}"` : ''}/>`;
        else if (p.shape === 'square') el = `<rect x="${n2(wx - r)}" y="${n2(wy - r)}" width="${n2(2 * r)}" height="${n2(2 * r)}" ${t}${fill ? ` fill="${fill}"` : ''}/>`;
        else if (p.shape === 'diamond') el = `<rect x="${n2(wx - r * 0.7071)}" y="${n2(wy - r * 0.7071)}" width="${n2(r * 1.4142)}" height="${n2(r * 1.4142)}" transform="rotate(${n2(ang + 45)} ${n2(wx)} ${n2(wy)})"${fill ? ` fill="${fill}"` : ''}/>`;
        else if (p.shape === 'line') el = `<rect x="${n2(wx - cs / 2)}" y="${n2(wy - r)}" width="${n2(cs)}" height="${n2(2 * r)}" ${t}${fill ? ` fill="${fill}"` : ''}/>`;
        else if (p.shape === 'cross') el = `<path d="M${n2(wx - cs / 2)} ${n2(wy - r)}h${n2(cs)}v${n2(2 * r)}h${n2(-cs)}zM${n2(wx - r)} ${n2(wy - cs / 2)}h${n2(2 * r)}v${n2(cs)}h${n2(-2 * r)}z" ${t}${fill ? ` fill="${fill}"` : ''}/>`;
        else el = `<circle cx="${n2(wx)}" cy="${n2(wy)}" r="${n2(cs * 0.31)}" fill="none" stroke="${fill || 'currentColor'}" stroke-width="${n2(2 * r)}"/>`;
        shapes.push(el);
      }
      groups.push({ ink: ink || (p.mode === 'mono' ? p.ink : null), shapes, blend: p.mode === 'cmyk' ? 'multiply' : p.mode === 'rgb' ? 'screen' : null });
    }
    return { groups, bg: p.mode === 'rgb' ? '#000000' : p.paper };
  }
  if (type === 'dotfield') {
    const sp = p.spacing, C = [p.cx * w, p.cy * h], Rr = Math.hypot(w, h) / 2, pts = [];
    if (p.layout === 'grid' || p.layout === 'jitter') for (let y = -1; y < h / sp + 1; y++) for (let x = -1; x < w / sp + 1; x++) { const o = p.layout === 'jitter' ? jhash22(x + seed, y + seed).map((v) => (v - 0.5) * 0.8) : [0, 0]; pts.push([(x + 0.5 + o[0]) * sp, (y + 0.5 + o[1]) * sp]); }
    else if (p.layout === 'hex') { for (let k = -1; k * 0.866 * sp < h + sp; k++) for (let i = -1; i * sp < w + sp; i++) pts.push([(i + (k & 1 ? 0.5 : 0)) * sp, k * 0.866 * sp]); }
    else { const K = Math.ceil(Math.hypot(Math.max(C[0], w - C[0]), Math.max(C[1], h - C[1])) / sp) + 1; for (let k = 0; k <= K; k++) { const m = Math.max(1, Math.floor(TAU * k + 0.5)), off = p.layout === 'spiral' ? fract(k * 0.618034) * TAU : 0; for (let j = 0; j < m; j++) { const a = (j / m) * TAU + off; pts.push([C[0] + Math.cos(a) * k * sp, C[1] + Math.sin(a) * k * sp]); } } }
    const t = phase * p.speed, mot = p.motion;
    const energy = (cx, cy, hsh) => {
      const dx = (cx - C[0]) / Rr, dy = (cy - C[1]) / Rr, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (mot === 'ripple') return 0.5 + 0.5 * Math.sin(r * 14 - t * TAU);
      if (mot === 'pulse') { let e = 0; for (let i = 0; i < 3; i++) { const f = fract(t + i / 3) * 1.5; e = Math.max(e, Math.exp(-(((r - f) * 9) ** 2))); } return e; }
      if (mot === 'sweep') return Math.pow(1 - fract(a / TAU + 0.5 - t), 5);
      if (mot === 'orbit') return 0.5 + 0.5 * Math.cos(fract(a / TAU + 0.5 - t) * TAU);
      if (mot === 'iris') { const f = fract(t) * 1.6; return smoothstep(f, f - 0.25, r); }
      if (mot === 'wipe') { const x = cx / w, f = fract(t) * 1.4 - 0.2; return smoothstep(f + 0.12, f, x) * 0.6 + Math.exp(-(((x - f) * 18) ** 2)); }
      if (mot === 'twinkle') return Math.pow(0.5 + 0.5 * Math.sin(t * TAU * 2 + hsh * TAU), 6);
      if (mot === 'breathe') return 0.5 + 0.5 * Math.sin(t * TAU);
      return 0;
    };
    for (let [cx, cy] of pts) {
      if (cx < -sp || cy < -sp || cx > w + sp || cy > h + sp || !VK(cx, cy)) continue;
      const hsh = jhash12(Math.floor(cx * 7.13) + seed, Math.floor(cy * 7.13) + seed);
      cx += (jhash12(cx + 1.3, cy + 1.3) - 0.5) * sp * 0.6 * p.organic + p.organic * sp * 0.15 * Math.sin(phase * TAU + hsh * TAU);
      cy += (jhash12(cx + 7.1, cy + 7.1) - 0.5) * sp * 0.6 * p.organic + p.organic * sp * 0.15 * Math.cos(phase * TAU + hsh * 9);
      const [r0, g0, b0] = S.rgb(cx, cy), l = luma(r0, g0, b0) / 255;
      if (p.drive === 'mask' && l < 0.12) continue;
      const e = mot === 'none' ? 0 : energy(cx, cy, hsh) * p.energy;
      const base = p.drive === 'size' ? Math.sqrt(clamp(l)) : 1;
      const vig = 1 - p.vignette * smoothstep(0.3, 1, (Math.hypot(cx - C[0], cy - C[1]) / Rr) * 1.15);
      const rad = sp * 0.5 * p.size * clamp(base * (0.55 + 0.45 * vig) * (1 - 0.35 * p.energy + e * 0.9), 0, 1.6) * lerp(1, 0.7 + 0.6 * hsh, p.organic);
      if (rad < 0.15) continue;
      const lit = clamp((0.35 + 0.65 * base) * vig * (0.45 + e * 0.9 + (mot === 'none' ? 0.55 : 0)), 0, 1.3);
      const fill = p.color === 'palette' ? palRampHex(p.pal, lit * 0.85) : p.color === 'source' ? rgbToHex(r0 * (0.6 + e * 0.8), g0 * (0.6 + e * 0.8), b0 * (0.6 + e * 0.8)) : rgbToHex(...hexToRgb(p.color === 'spark' && hsh > 0.9 ? p.spark : p.fg).map((c) => c * lit));
      push(fill, `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(rad)}"/>`);
    }
    return { shapes: out, bg: p.bg };
  }
  if (type === 'marks') {
    const sp = p.spacing, L = (x, y) => clamp((S.luma(x, y) - 0.5) * (1 + p.contrast) + 0.5), fr = Math.floor(phase * Math.abs(p.twinkle) * 8);
    const segs = [], fills = [];
    for (let j = 0; j < h / sp; j++) for (let i = 0; i < w / sp; i++) {
      const cx = (i + 0.5) * sp, cy = (j + 0.5) * sp; let on = true, sz = p.size;
      if (!VK(cx, cy)) continue;
      if (p.mode === 'edges') {
        const tl = L(cx - sp, cy - sp), t = L(cx, cy - sp), tr = L(cx + sp, cy - sp), l = L(cx - sp, cy), r = L(cx + sp, cy), bl = L(cx - sp, cy + sp), b = L(cx, cy + sp), br = L(cx + sp, cy + sp);
        const e = Math.hypot(tr + 2 * r + br - tl - 2 * l - bl, bl + 2 * b + br - tl - 2 * t - tr) * 0.25 * p.gain;
        on = e >= 0.34; sz *= clamp(0.45 + e * 0.8, 0, 1.2);
      } else if (p.mode === 'tone') sz *= Math.sqrt(1 - L(cx, cy));
      else on = jhash13(i, j, fr + seed) <= (1 - L(cx, cy)) * p.gain * 0.6;
      if (p.twinkle && p.mode !== 'scatter') sz *= 0.75 + 0.25 * Math.sin(phase * TAU * p.twinkle + jhash12(i, j) * TAU);
      if (!on || sz <= 0.02) continue;
      const a = (sz * sp) / 2;
      if (p.mark === 'plus') segs.push(`M${n2(cx - a)} ${n2(cy)}H${n2(cx + a)}M${n2(cx)} ${n2(cy - a)}V${n2(cy + a)}`);
      else if (p.mark === 'x') { const d = a * 0.7071; segs.push(`M${n2(cx - d)} ${n2(cy - d)}L${n2(cx + d)} ${n2(cy + d)}M${n2(cx - d)} ${n2(cy + d)}L${n2(cx + d)} ${n2(cy - d)}`); }
      else if (p.mark === 'dash') segs.push(`M${n2(cx - a)} ${n2(cy)}H${n2(cx + a)}`);
      else if (p.mark === 'ring') fills.push(`<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(sz * sp * 0.4)}" fill="none" stroke="${p.color}" stroke-width="${n2(p.weight)}"/>`);
      else if (p.mark === 'dot') fills.push(`<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(a)}"/>`);
      else if (p.mark === 'square') fills.push(`<rect x="${n2(cx - a)}" y="${n2(cy - a)}" width="${n2(2 * a)}" height="${n2(2 * a)}"/>`);
      else { const d = a / 0.7071; fills.push(`<polygon points="${n2(cx)},${n2(cy - d)} ${n2(cx + d)},${n2(cy)} ${n2(cx)},${n2(cy + d)} ${n2(cx - d)},${n2(cy)}"/>`); }
    }
    const groups = [];
    if (segs.length) groups.push({ raw: `<path d="${segs.join('')}" fill="none" stroke="${p.color}" stroke-width="${n2(Math.max(p.weight, 0.6))}" stroke-linecap="butt"/>` });
    if (fills.length) groups.push({ ink: p.color, shapes: fills });
    return { groups, bg: p.bg, keep: p.keep };
  }
  if (type === 'braille') {
    const d = p.cell / 2, r = (p.dot * d) / 2;
    for (let j = 0; j < h / d; j++) for (let i = 0; i < w / d; i++) {
      const cx = (i + 0.5) * d, cy = (j + 0.5) * d;
      if (!VK(cx, cy)) continue;
      let l = S.luma(cx, cy); if (p.invert) l = 1 - l;
      if (l < p.threshold + (bayer16(i, j) - 0.5) * p.dither) continue;
      push(p.color === 'source' ? S.hex(cx, cy) : p.fg, `<circle cx="${n2(cx)}" cy="${n2(cy)}" r="${n2(r)}"/>`);
    }
    return { shapes: out, bg: p.bg };
  }
  if (type === 'stipple') {
    const cs = p.cell;
    for (let j = -1; j < h / cs + 1; j++) for (let i = -1; i < w / cs + 1; i++) {
      const [hx, hy] = jhash22(i + seed * 7, j + seed * 7);
      const px = i + 0.5 + (hx - 0.5) * p.jitter, py = j + 0.5 + (hy - 0.5) * p.jitter;
      const dark = Math.pow(clamp(1 - S.luma(px * cs, py * cs)), p.gamma);
      if (!VK(px * cs, py * cs) || jhash12(i * 1.7 + seed, j * 1.7 + seed) > smoothstep(0.03, 0.6, dark)) continue;
      const r = p.size * lerp(0.18, 0.62, Math.sqrt(dark)) * lerp(0.75, 1.1, jhash12(i + 9.1, j + 9.1)) * cs;
      push(p.colors === 'palette' ? palStepHex(p.pal, 1 - dark) : p.ink, `<circle cx="${n2(px * cs)}" cy="${n2(py * cs)}" r="${n2(r)}"/>`);
    }
    return { shapes: out, bg: p.paper };
  }
  return null;
}

// Build the SVG. Returns null if the top effect is not a vector-capable one.
function vectorSVG() {
  const layers = App.doc.layers;
  // the top-most dot/mark effect becomes vectors; finishing effects above it can't be vectors and are left out
  let i = layers.length - 1; while (i >= 0 && !(layers[i].on && VECTOR_FX[layers[i].type])) i--;
  if (i < 0) return null;
  const L = layers[i], def = EFFECTS[L.type], phase = App.time / App.doc.anim.loop;
  const p = evalParams(def, L, phase);
  const [w, h] = App.docSize();
  const E = App.engine; E.ns = 'export';
  const t = E.render(App.doc, { w, h, phase, time: App.time, upto: i });
  const px = flipRows(E.G.read(t), w, h); E.G.release(t);
  const S = makeSampler(px, w, h);
  const sp = L.spots && L.spots.on ? L.spots : null, mn = Math.min(w, h);
  VK = sp ? (x, y) => { const inside = (sp.list || []).some((s) => Math.hypot(x - s.x * w, y - s.y * h) < s.r * mn * (1 - sp.feather * 0.5)); return sp.invert ? !inside : inside; } : () => true;
  const res = vectorShapes(L.type, p, S, w, h, phase, L.seed || 0);
  VK = () => true;
  let body = '', count = 0;
  const bgA = p.bgAlpha ?? 1;
  // see-through backgrounds keep the picture underneath as an embedded image
  const needImg = bgA < 1 || (res.keep != null && res.keep > 0);
  if (needImg) { const c = pxToCanvas(px, w, h); body += `<image href="${c.toDataURL('image/jpeg', 0.9)}" x="0" y="0" width="${w}" height="${h}"/>\n`; }
  const bgOp = res.keep != null ? 1 - res.keep : bgA;
  if (res.bg && bgOp > 0.001) body += `<rect width="${w}" height="${h}" fill="${res.bg}"${bgOp < 1 ? ` fill-opacity="${n2(bgOp)}"` : ''}/>\n`;
  if (res.shapes) {
    const by = new Map(); for (const [f, el] of res.shapes) { (by.get(f) || by.set(f, []).get(f)).push(el); count++; }
    for (const [f, els] of by) body += `<g fill="${f}">${els.join('')}</g>\n`;
  }
  if (res.groups) for (const g of res.groups) {
    if (g.raw) { body += g.raw + '\n'; count++; continue; }
    count += g.shapes.length;
    body += `<g${g.ink ? ` fill="${g.ink}" color="${g.ink}"` : ''}${g.blend ? ` style="mix-blend-mode:${g.blend}"` : ''}>${g.shapes.join('')}</g>\n`;
  }
  const above = layers.slice(i + 1).filter((l) => l.on).map((l) => EFFECTS[l.type].name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n<!-- ${def.name} as true vectors · made with Phosphor -->\n${body}</svg>\n`;
  return { svg, count, name: def.name, skipped: above };
}
