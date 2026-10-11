const P = window.__phosphor, X = P.Export, A = P.App; const res = {};
const check = async (b) => { if (!b) return 'no blob'; const t = b.type; const u8 = new Uint8Array(await b.slice(0, 16).arrayBuffer()); const sig = [...u8.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(''); return { kb: +(b.size / 1024).toFixed(1), type: t, sig }; };
const valid = async (fmt, b) => {
  try {
    if (['png', 'jpg', 'webp'].includes(fmt)) { const bm = await createImageBitmap(b); return bm.width + 'x' + bm.height; }
    if (fmt === 'svg') { const d = new DOMParser().parseFromString(await b.text(), 'image/svg+xml'); return d.querySelector('parsererror') ? 'PARSE ERROR' : d.documentElement.childElementCount + ' nodes'; }
    if (fmt === 'gif') { const t = new Uint8Array(await b.arrayBuffer()); return String.fromCharCode(...t.slice(0, 6)) + ' trailer=' + t[t.length - 1].toString(16); }
    if (fmt === 'json') { JSON.parse(await b.text()); return 'json ok'; }
    if (fmt === 'mp4') { const t = new Uint8Array(await b.slice(0, 12).arrayBuffer()); return String.fromCharCode(...t.slice(4, 8)); }
    if (fmt === 'webm') { const t = new Uint8Array(await b.slice(0, 4).arrayBuffer()); return t[0] === 0x1a && t[1] === 0x45 && t[2] === 0xdf && t[3] === 0xa3 ? 'ebml ok' : 'bad webm'; }
    if (fmt === 'pngseq') { const t = new Uint8Array(await b.slice(0, 4).arrayBuffer()); return t[0] === 0x50 && t[1] === 0x4b ? 'zip ok' : 'bad zip'; }
    if (fmt === 'txt' || fmt === 'html') { const s = await b.text(); return s.length + ' chars'; }
    if (fmt === 'web') { const s = await b.text(); return s.includes('phosphorMount') ? 'player ok' : 'missing player'; }
  } catch (e) { return 'INVALID: ' + e.message; }
};
P.App.applyTemplate(P.TEMPLATES.find((t) => t.n === 'Classic ASCII')); await new Promise((r) => setTimeout(r, 400));
Object.assign(X.opts, { scale: 0.5, reps: 1, gifFps: 10, fps: 24, webPkg: 'js' });
const fmts = ['png', 'jpg', 'webp', 'svg', 'gif', 'mp4', 'webm', 'pngseq', 'txt', 'html', 'json', 'web'];
for (const f of fmts) {
  const n0 = window.__blobs.length; const t0 = performance.now();
  try { await X.run(f, () => {}); } catch (e) { res[f] = 'THROW ' + e.message; continue; }
  const b = window.__blobs[window.__blobs.length - 1]; const got = window.__blobs.length > n0 ? b : null;
  res[f] = { ...(await check(got)), valid: got ? await valid(f, got) : '-', ms: Math.round(performance.now() - t0), file: window.__lastDl };
}
// vector SVG path for dot effects
P.App.applyTemplate(P.TEMPLATES.find((t) => t.n === 'Newspaper Halftone')); await new Promise((r) => setTimeout(r, 300));
{ const n0 = window.__blobs.length; await X.run('svg', () => {}); const b = window.__blobs[window.__blobs.length - 1]; res.svgVector = { ...(await check(b)), valid: await valid('svg', b) }; }
// transparent PNG
P.App.applyTemplate(P.TEMPLATES.find((t) => t.n === 'Classic ASCII')); A.doc.layers[0].p.bgAlpha = 0; X.opts.transparent = true;
{ await X.run('png', () => {}); const b = window.__blobs[window.__blobs.length - 1]; const bm = await createImageBitmap(b); const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext('2d'); x.drawImage(bm, 0, 0); const d = x.getImageData(0, 0, bm.width, bm.height).data; let tr = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 10) tr++; res.transparentPng = (100 * tr / (d.length / 4)).toFixed(1) + '% transparent'; }
return res;
