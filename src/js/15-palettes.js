// ============================================================
// Palette library. Every palette runs dark → light.
// ============================================================

const PALETTES = [
  // --- Stefan's Ditherizer v2 originals ---
  { g: 'Classics', n: 'B/W', c: ['#000000', '#ffffff'] },
  { g: 'Classics', n: 'Pocket Green', c: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'] },
  { g: 'Classics', n: 'CGA', c: ['#000000', '#55ffff', '#ff55ff', '#ffffff'] },
  { g: 'Classics', n: 'Sepia', c: ['#2b1d0e', '#6b4226', '#c4956a', '#f5e6c8'] },
  { g: 'Classics', n: 'Digital Rain', c: ['#000000', '#003b00', '#008f11', '#00ff41'] },
  { g: 'Classics', n: 'Cyberpunk', c: ['#0d0221', '#ff003c', '#00f0ff', '#fcee0a'] },
  { g: 'Classics', n: 'Red Eye', c: ['#000000', '#4d0000', '#b30000', '#ff2a2a'] },
  { g: 'Classics', n: 'Vaporwave', c: ['#2e1a47', '#01cdfe', '#ff71ce', '#fffb96'] },
  { g: 'Classics', n: 'Amber', c: ['#1a0f00', '#6b3e00', '#c17d00', '#ffb000'] },
  { g: 'Classics', n: 'Ice', c: ['#01131a', '#04698a', '#38bdf8', '#e0f7ff'] },

  // --- Phosphor signature ---
  { g: 'Signature', n: 'Gold Circuit', c: ['#05070b', '#1b2333', '#6b4a12', '#d38f1d', '#ffcf6b'] },
  { g: 'Signature', n: 'Neon District', c: ['#04060d', '#0c1e3d', '#1f5ea8', '#e39b2d', '#ffe3a3'] },
  { g: 'Signature', n: 'Skyline Gold', c: ['#0a0703', '#3a2508', '#9a6512', '#f0b03f', '#fff0c9'] },
  { g: 'Signature', n: 'Deep Signal', c: ['#020611', '#062043', '#0f4c8a', '#3d9be9', '#bfe6ff'] },
  { g: 'Signature', n: 'Rain Neon', c: ['#05030c', '#2b0f4f', '#c4186f', '#25c4e8', '#f8f2ff'] },
  { g: 'Signature', n: 'Sodium Lamp', c: ['#0b0502', '#43200a', '#b5561a', '#ff9f43', '#ffe7b8'] },
  { g: 'Signature', n: 'Phosphor Green', c: ['#010a03', '#063a12', '#139a32', '#4dff7a', '#d4ffe0'] },
  { g: 'Signature', n: 'Hologram', c: ['#020812', '#0b3350', '#1aa3c9', '#8ef3ff', '#ffffff'] },
  { g: 'Signature', n: 'Smog Sunset', c: ['#070403', '#2a1209', '#87361a', '#f06a2b', '#ffd2a1'] },
  { g: 'Signature', n: 'Light Grid', c: ['#00060a', '#002b3a', '#00a2c7', '#6ff3ff'] },
  { g: 'Signature', n: 'Synthwave', c: ['#12002b', '#4b0f6b', '#d6246e', '#ff8a3d', '#ffe66d'] },
  { g: 'Signature', n: 'Thermal', c: ['#000004', '#320a5e', '#9c179e', '#ed6925', '#fcffa4'] },
  { g: 'Signature', n: 'Night Vision', c: ['#000500', '#0b2b07', '#2f7a1a', '#86e34b', '#e9ffd6'] },

  // --- Retro hardware ---
  { g: 'Hardware', n: 'Handheld Green', c: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'] },
  { g: 'Hardware', n: 'Handheld Gray', c: ['#000000', '#555555', '#aaaaaa', '#ffffff'] },
  { g: 'Hardware', n: 'Classic 1-bit', c: ['#000000', '#ffffff'] },
  { g: 'Hardware', n: 'CGA Mode 4 (1)', c: ['#000000', '#55ffff', '#ff55ff', '#ffffff'] },
  { g: 'Hardware', n: 'CGA Mode 4 (0)', c: ['#000000', '#55ff55', '#ff5555', '#ffff55'] },
  { g: 'Hardware', n: 'CGA 16', c: ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'] },
  { g: 'Hardware', n: 'Fantasy Console 16', c: ['#000000', '#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'] },
  { g: 'Hardware', n: '8-bit Home Computer', c: ['#000000', '#ffffff', '#68372b', '#70a4b2', '#6f3d86', '#588d43', '#352879', '#b8c76f', '#6f4f25', '#433900', '#9a6759', '#444444', '#6c6c6c', '#9ad284', '#6c5eb5', '#959595'] },
  { g: 'Hardware', n: 'British Micro', c: ['#000000', '#0000d7', '#d70000', '#d700d7', '#00d700', '#00d7d7', '#d7d700', '#d7d7d7', '#0000ff', '#ff0000', '#ff00ff', '#00ff00', '#00ffff', '#ffff00', '#ffffff'] },
  { g: 'Hardware', n: 'Early Micro', c: ['#000000', '#6c2940', '#403578', '#d93cf0', '#135740', '#808080', '#2697f0', '#bfb4f8', '#404b07', '#d9680f', '#eca8bf', '#26c30f', '#bfca87', '#93d6bf', '#ffffff'] },
  { g: 'Hardware', n: 'Teletext', c: ['#000000', '#ff0000', '#00ff00', '#ffff00', '#0000ff', '#ff00ff', '#00ffff', '#ffffff'] },
  { g: 'Hardware', n: 'Amber CRT', c: ['#0a0600', '#5c3200', '#ffb000'] },
  { g: 'Hardware', n: 'Green CRT', c: ['#000a00', '#0a4a0a', '#33ff33'] },
  { g: 'Hardware', n: 'Red Visor', c: ['#000000', '#550000', '#aa0000', '#ff0000'] },

  // --- Print ---
  { g: 'Print', n: 'Newsprint', c: ['#1a1a1a', '#f0ede4'] },
  { g: 'Print', n: 'Riso Blue/Pink', c: ['#1d2e6e', '#0078bf', '#ff48b0', '#f4efe6'] },
  { g: 'Print', n: 'Riso Red', c: ['#2b1513', '#e3313b', '#f6efe4'] },
  { g: 'Print', n: 'Blueprint', c: ['#00244d', '#2f6fb3', '#ffffff'] },
  { g: 'Print', n: 'Cream Ink', c: ['#2a2a2a', '#8b6e4e', '#f5f0e6'] },
  { g: 'Print', n: 'Bauhaus', c: ['#111111', '#1f4fa0', '#d7262e', '#f2b705', '#efe9dc'] },
  { g: 'Print', n: 'Ukiyo', c: ['#1d2430', '#3d5a80', '#c94b3c', '#e8c28d', '#f3ead8'] },

  // --- Moods ---
  { g: 'Mood', n: 'Sunset', c: ['#1a0808', '#7a1f3d', '#e2533b', '#ff9e44', '#ffe08a'] },
  { g: 'Mood', n: 'Deep Ocean', c: ['#000816', '#03294f', '#0077b6', '#00ccff', '#caf0f8'] },
  { g: 'Mood', n: 'Forest', c: ['#060a04', '#1d3a18', '#44aa44', '#a6d96a', '#eef7d2'] },
  { g: 'Mood', n: 'Lava', c: ['#0a0200', '#4a0b00', '#c42a00', '#ff7a00', '#ffd166'] },
  { g: 'Mood', n: 'Arctic', c: ['#000a0d', '#0b3a4a', '#2aa9c9', '#9be7ff', '#ffffff'] },
  { g: 'Mood', n: 'Rose Noir', c: ['#0d0507', '#3d0f1d', '#a3264b', '#f27198', '#ffe1ea'] },
  { g: 'Mood', n: 'Toxic', c: ['#001100', '#0a4d10', '#00ff66', '#eaff00'] },
  { g: 'Mood', n: 'Pastel', c: ['#3d3456', '#7b68ae', '#f2a2c0', '#a8e6cf', '#fdfbf7'] },
  { g: 'Mood', n: 'Pop Art', c: ['#101010', '#0066ff', '#ff0066', '#ffff00', '#ffffff'] },
  { g: 'Mood', n: 'Noir', c: ['#000000', '#3a3a3a', '#8c8c8c', '#e6e6e6'] },
  { g: 'Mood', n: 'Gold Foil', c: ['#0a0806', '#4a3a1c', '#d4a850', '#ffe9a8'] },
];

const paletteByName = (n) => PALETTES.find((p) => p.n === n);

// Generate a harmonious palette in OKLCH (dark → light).
function generatePalette(n = 5, r = R) {
  const h0 = r.range(0, 360);
  const scheme = r.pick(['mono', 'analog', 'comp', 'triad', 'split']);
  const hueAt = (i) => {
    const t = i / Math.max(1, n - 1);
    if (scheme === 'mono') return h0 + t * 20;
    if (scheme === 'analog') return h0 + t * 70;
    if (scheme === 'comp') return h0 + (t > 0.5 ? 180 : 0) + t * 20;
    if (scheme === 'triad') return h0 + Math.floor(t * 2.99) * 120;
    return h0 + (t < 0.34 ? 0 : t < 0.67 ? 150 : 210);
  };
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1);
    const L = lerp(r.range(0.06, 0.16), r.range(0.9, 0.98), Math.pow(t, r.range(0.8, 1.2)));
    const C = Math.sin(t * Math.PI) * r.range(0.08, 0.2) + 0.02;
    out.push(oklchToHex(L, C, hueAt(i) % 360));
  }
  return out;
}

// k-means palette extraction (OKLab), from top-down RGBA bytes.
function extractPalette(data, n = 6, maxSamples = 12000) {
  const step = Math.max(1, Math.floor(data.length / 4 / maxSamples));
  const pts = [];
  for (let i = 0; i < data.length; i += 4 * step) if (data[i + 3] > 8) pts.push(rgbToOklab(data[i], data[i + 1], data[i + 2]));
  if (!pts.length) return ['#000000', '#ffffff'];
  // k-means++ seeding
  const r = rng(7), cents = [pts[Math.floor(r() * pts.length)]];
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  while (cents.length < n) {
    let sum = 0; const ds = pts.map((p) => { const d = Math.min(...cents.map((c) => d2(p, c))); sum += d; return d; });
    let x = r() * sum, i = 0; while (i < ds.length - 1 && (x -= ds[i]) > 0) i++;
    cents.push(pts[i]);
  }
  for (let it = 0; it < 12; it++) {
    const acc = cents.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let bi = 0, bd = 1e9; cents.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
    acc.forEach((a, i) => { if (a[3]) cents[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
  }
  return cents.sort((a, b) => a[0] - b[0]).map((c) => rgbToHex(...oklabToRgb(...c)));
}

// Pack a palette into shader uniforms (cached per palette string).
const _palCache = new Map();
function paletteUniforms(pal) {
  const key = pal.join(',');
  let u = _palCache.get(key);
  if (u) return u;
  const n = Math.min(32, pal.length), P = new Float32Array(96), L = new Float32Array(96);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = hexToRgb(pal[i]);
    P.set([r / 255, g / 255, b / 255], i * 3);
    L.set(rgbToOklab(r, g, b), i * 3);
  }
  u = { uPal: P, uPalLab: L, uPalN: n };
  if (_palCache.size > 64) _palCache.clear();
  _palCache.set(key, u);
  return u;
}
