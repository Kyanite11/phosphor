const P = window.__phosphor, A = P.App, E = A.engine;
const errs = []; const oe = console.error; console.error = (...a) => { errs.push(String(a[0]?.message || a[0]).slice(0, 160)); oe(...a); };
window.addEventListener('error', (e) => errs.push('window: ' + e.message));
const fxErr = []; const origEmit = null;
const gl = E.G.gl;
const stat = (px) => { let s = 0, s2 = 0, n = 0, nan = 0; for (let i = 0; i < px.length; i += 16) { const l = (px[i] + px[i + 1] + px[i + 2]) / 3; s += l; s2 += l * l; n++; } const m = s / n; return { mean: +m.toFixed(1), sd: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(1) }; };
const render = (doc, label, ns = 'export') => {
  E.ns = ns; E.clearPersist(ns); const before = errs.length; while (gl.getError()) {}
  let px; try { px = E.renderPixels(doc, { w: 200, h: 125, scale: 0.15, phase: 0.3, time: 1.8 }); } catch (e) { return { label, err: 'throw: ' + e.message }; }
  const ge = gl.getError(); E.ns = 'main';
  const st = stat(px); const r = { label, ...st };
  if (ge) r.glErr = ge; if (errs.length > before) r.err = errs.slice(before).join(' | ');
  return r;
};
const base = () => JSON.parse(JSON.stringify(A.doc));
const g0 = []; let e0; while ((e0 = gl.getError())) g0.push(e0);
const out = { startupGlErrors: g0,  effects: [], gens: [], templates: [], looks: [], random: [], flagged: [] };
// effects on the sample image
for (const id of Object.keys(P.EFFECTS)) { const d = base(); d.source.kind = 'media'; d.layers = [{ id: 'x' + id, type: id, on: true, p: {}, opacity: 1, blend: 'normal', mods: {} }]; out.effects.push(render(d, 'fx:' + id)); }
for (const id of Object.keys(P.GENS)) { const d = base(); d.source = { ...d.source, kind: 'gen', gen: id, genP: {}, mods: {} }; d.layers = []; out.gens.push(render(d, 'gen:' + id)); }
for (const t of P.TEMPLATES) out.templates.push(render(P.templateDoc(t), 'tpl:' + t.n));
for (const l of P.LOOKS) { const d = base(); d.source.kind = 'media'; d.layers = l.layers.map((x, i) => ({ id: 'l' + i, type: x.type, on: true, p: x.p, opacity: x.opacity ?? 1, blend: x.blend || 'normal', mods: x.mods || {} })); out.looks.push(render(d, 'look:' + l.n)); }
for (let i = 0; i < 25; i++) { try { A.randomize(i % 3 ? 'all' : 'effects'); } catch (e) { out.random.push({ label: 'rand' + i, err: 'throw ' + e.message }); continue; } out.random.push(render(base(), 'rand' + i + ':' + A.doc.layers.map((l) => l.type).join('+') + '/' + A.doc.source.gen)); }
for (const k of ['effects', 'gens', 'templates', 'looks', 'random']) for (const r of out[k]) if (r.err || r.glErr || r.sd < 0.6) out.flagged.push(r);
return { startupJsErrors: (window.__jsErrs || []).slice(0, 10), panelOk: document.querySelectorAll('#tabStart .card').length > 50, startupGlErrors: g0, counts: Object.fromEntries(['effects', 'gens', 'templates', 'looks', 'random'].map((k) => [k, out[k].length])), flagged: out.flagged, allErrs: [...new Set(errs)].slice(0, 20) };
