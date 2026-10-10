// ============================================================
// Utilities: math, random, color, DOM, storage, events
// ============================================================

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const fract = (x) => x - Math.floor(x);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const roundTo = (v, step) => { if (!step) return v; const p = Math.max(0, -Math.floor(Math.log10(step) + 1e-9)); return +(Math.round(v / step) * step).toFixed(p); };
const uid = () => Math.random().toString(36).slice(2, 9);
const clone = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
const isTouch = () => matchMedia('(pointer: coarse)').matches;

// Seeded RNG (mulberry32)
function rng(seed = 1) {
  let a = seed >>> 0 || 1;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  return r;
}
const R = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);

// ---------- color ----------
function hexToRgb(hex) {
  let h = String(hex).replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const hex01 = (hex) => hexToRgb(hex).map((v) => v / 255);
const normHex = (hex) => rgbToHex(...hexToRgb(hex));
const isHex = (s) => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(s).trim());

function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, mx ? d / mx : 0, mx];
}
function hsvToRgb(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
function rgbToOklab(r, g, b) {
  r = s2l(r / 255); g = s2l(g / 255); b = s2l(b / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function oklabToRgb(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    l2s(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    l2s(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    l2s(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ].map((v) => clamp(v) * 255);
}
const oklchToHex = (L, C, H) => rgbToHex(...oklabToRgb(L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hexLuma = (hex) => luma(...hexToRgb(hex)) / 255;
const sortByLuma = (pal) => pal.slice().sort((a, b) => hexLuma(a) - hexLuma(b));

// ---------- DOM ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.');
  const el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'value' && (t === 'textarea' || t === 'select')) el.value = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const svgIcon = (name, size = 16) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('class', 'ico'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = ICONS[name] || ''; s.setAttribute('aria-hidden', 'true'); return s; };

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// ---------- storage (never trusted to exist) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('phosphor:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('phosphor:' + k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem('phosphor:' + k); } catch {} },
};

// ---------- files ----------
// Saving files. Three routes, in order:
//  1. a "Save As" file chosen at click time (SaveTarget.writable, opened immediately so the browser allows it)
//  2. a normal browser download
//  3. where neither works (embedded browsers such as the Claude app panel), a dialog to copy the file or open in Chrome
const SaveTarget = { writable: null, name: null, pending: null, last: null };
const IN_APP_BROWSER = /\bClaude\//.test(navigator.userAgent) || /\bElectron\//.test(navigator.userAgent);
function downloadBlob(blob, name) {
  const w = SaveTarget.writable, fname = SaveTarget.name; SaveTarget.writable = null; SaveTarget.name = null;
  if (w) {
    return (SaveTarget.pending = (async () => { await w.write(blob); await w.close(); SaveTarget.last = fname; return fname; })()
      .catch((e) => { console.warn('save failed', e); try { w.abort(); } catch {} return fallbackSave(blob, name); }));
  }
  return fallbackSave(blob, name);
}
function fallbackSave(blob, name) {
  SaveTarget.last = null;
  if (IN_APP_BROWSER) { SaveTarget.helpAt = performance.now(); saveHelp(blob, name); return null; }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return null;
}
function saveHelp(blob, name) {
  const isText = /^(image\/svg|text\/|application\/json)/.test(blob.type), isImg = /^image\/(png|jpeg|webp)/.test(blob.type);
  const url = location.href.replace(/test\.html.*$/, '').replace(/#.*$/, '');
  const btns = h('div.save-help-a');
  if (isText) btns.append(h('button.btn.acc', { onclick: async () => { try { await navigator.clipboard.writeText(await blob.text()); toast(blob.type.includes('svg') ? 'SVG copied. Paste it straight into Figma or Illustrator (⌘V)' : 'Copied to clipboard'); m.close(); } catch { toast('Clipboard is not available', 'err'); } } }, svgIcon('clipboard'), blob.type.includes('svg') ? 'Copy SVG (paste into Figma)' : 'Copy to clipboard'));
  if (isImg) btns.append(h('button.btn.acc', { onclick: async () => { try { const png = blob.type === 'image/png' ? blob : await canvasBlob(await (async () => { const bm = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); return c; })(), 'image/png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]); toast('Image copied. Paste it anywhere (⌘V)'); m.close(); } catch { toast('Clipboard images are not supported here', 'err'); } } }, svgIcon('clipboard'), 'Copy image'));
  btns.append(h('button.btn', { onclick: () => { navigator.clipboard?.writeText(url).then(() => toast('Link copied: paste it into Chrome')); } }, svgIcon('link'), 'Copy link to open in Chrome'));
  const m = modal({ title: 'Your file is ready', sub: name, width: 520, body: h('div.save-help', null,
    h('p', { html: 'This built-in browser panel <b>can\'t save files to your computer</b>. Open Phosphor in Chrome, Edge or Arc to save normally (your work is kept per browser, so export a <b>Project</b> file if you want to bring it along).' }),
    isText || isImg ? h('p', { text: 'Or copy it right now:' }) : null, btns) });
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };

// ---------- events ----------
const bus = {
  m: {},
  on(e, f) { (this.m[e] ||= []).push(f); return () => (this.m[e] = this.m[e].filter((x) => x !== f)); },
  emit(e, ...a) { (this.m[e] || []).forEach((f) => f(...a)); },
};

// base64url helpers + deflate for share links
const b64u = {
  enc(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(str) { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; },
};
async function deflateStr(str) {
  if (!('CompressionStream' in window)) return 'r' + b64u.enc(new TextEncoder().encode(str));
  const cs = new Blob([str]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return 'z' + b64u.enc(new Uint8Array(await new Response(cs).arrayBuffer()));
}
async function inflateStr(s) {
  const bytes = b64u.dec(s.slice(1));
  if (s[0] === 'r') return new TextDecoder().decode(bytes);
  const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(ds).text();
}
