// Dev-only preview helpers for test.html (never part of the build).
// In the console: const D = await import('/tools/dev-preview.js'); await D.grid(['Silk Ribbon', 'Nebula Hero']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function grid(names, o = {}) {
  const P = window.__phosphor, A = P.App, E = A.engine;
  A.setPlaying(false);
  const W = o.W || 960, H = o.H || 540, cols = o.cols || 2;
  const c = document.createElement('canvas'); c.width = W * cols; c.height = H * Math.ceil(names.length / cols);
  const x = c.getContext('2d'); x.font = '22px monospace';
  const errs = [];
  for (let i = 0; i < names.length; i++) {
    const tp = P.TEMPLATES.find((t) => t.n === names[i]);
    if (!tp) { errs.push('missing ' + names[i]); continue; }
    A.applyTemplate(tp); await sleep(300);
    const d = JSON.parse(JSON.stringify(A.doc));
    if (o.mut) o.mut(d, i);
    E.ns = 'export'; E.clearPersist('export');
    let px;
    try {
      const nf = /Watercolor|Smear/.test(names[i]) ? (o.frames || 90) : 1, t0 = (o.times ? o.times[i] : o.t) ?? 1.2;
      for (let f = 0; f < nf; f++) px = E.renderPixels(d, { w: W, h: H, scale: W / 1280, phase: ((t0 + f / 60) % d.anim.loop) / d.anim.loop, time: t0 + f / 60 });
    } catch (e) { errs.push(names[i] + ': ' + e.message.slice(0, 300)); E.ns = 'main'; continue; }
    E.ns = 'main';
    const tc = document.createElement('canvas'); tc.width = W; tc.height = H; tc.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0);
    const X = (i % cols) * W, Y = Math.floor(i / cols) * H;
    x.drawImage(tc, X, Y); x.fillStyle = '#000a'; x.fillRect(X, Y, 320, 32); x.fillStyle = '#ffcf6b'; x.fillText(o.labels ? o.labels[i] : names[i], X + 8, Y + 23);
  }
  show(c);
  return errs;
}
export function show(canvas) {
  let ov = document.getElementById('__ov');
  if (!ov) { ov = document.createElement('img'); ov.id = '__ov'; Object.assign(ov.style, { position: 'fixed', inset: '0', width: '100vw', height: '100vh', objectFit: 'contain', background: '#000', zIndex: 999999 }); document.body.append(ov); }
  ov.src = canvas.toDataURL('image/jpeg', 0.9);
}
export const hide = () => document.getElementById('__ov')?.remove();
