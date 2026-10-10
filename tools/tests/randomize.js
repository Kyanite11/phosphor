const P = window.__phosphor, A = P.App, E = A.engine; let flat = 0, total = 60, t0 = performance.now();
for (let i = 0; i < total; i++) { A.randomize(i % 2 ? 'all' : 'effects'); if (A.looksFlat()) flat++; }
return { flat, total, avgMs: +((performance.now() - t0) / total).toFixed(1) };
