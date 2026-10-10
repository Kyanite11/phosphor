const P = window.__phosphor, A = P.App, E = A.engine; const out = {};
const PAL = ['#ff0000', '#00ff00', '#0000ff'];
for (const def of Object.values(P.EFFECTS)) {
  const pp = def.params.find((p) => p.t === 'palette'); if (!pp) continue;
  // find whatever setting switches this effect to palette coloring
  const extra = {};
  for (const p of def.params) if ((p.t === 'select' || p.t === 'seg') && p.opts.some((o) => /pal/i.test(o.v))) extra[p.k] = p.opts.find((o) => /pal/i.test(o.v)).v;
  if (def.id === 'dotfield' || def.id === 'dots') extra.drive = extra.drive;
  const d = JSON.parse(JSON.stringify(A.doc)); d.source.kind = 'media';
  d.layers = [P.makeLayer(def.id, { [pp.k]: PAL, ...extra })];
  E.ns = 'export'; E.clearPersist('export'); let px;
  try { px = E.renderPixels(d, { w: 240, h: 150, scale: 0.2, phase: 0.3, time: 1.8 }); } catch (e) { out[def.id] = 'ERR ' + e.message; continue; }
  E.ns = 'main';
  let hit = 0; const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) { const [r, g, b] = [px[i], px[i + 1], px[i + 2]]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx > 90 && mx - mn > 70) hit++; }
  out[def.id] = { setting: JSON.stringify(extra), saturatedPct: +(100 * hit / n).toFixed(1) };
}
return out;
