const P = window.__phosphor, A = P.App, E = A.engine; let flat = 0, total = 60, t0 = performance.now();
for (let i = 0; i < total; i++) { A.randomize(i % 2 ? 'all' : 'effects'); if (A.looksFlat()) flat++; }
const avgMs = +((performance.now() - t0) / total).toFixed(1);
// every random value must stay inside its slider's range
let outOfRange = 0;
for (let i = 0; i < 200; i++) { A.randomizeOnce(i % 3 ? 'all' : 'dice'); for (const L of A.doc.layers) { const defs = [[P.EFFECTS[L.type], L.p]]; if (L.type === 'genlayer') defs.push([P.GENS[L.p.gen], L.p.gp]); for (const [def, vals] of defs) for (const q of def.params) if (q.t === 'range' && (vals[q.k] < q.min - 1e-9 || vals[q.k] > q.max + 1e-9)) outOfRange++; } }
return { flat, total, avgMs, outOfRange };
