// Every list must offer everything that exists, and every template must use real options within range.
const P = window.__phosphor, out = [];
const gl = P.EFFECTS.genlayer.params.find((p) => p.k === 'gen').opts.map((o) => o.v);
for (const g of Object.keys(P.GENS)) if (!gl.includes(g) && !['solid', 'model'].includes(g)) out.push('generator dropdown missing ' + g);
for (const def of [...Object.values(P.EFFECTS), ...Object.values(P.GENS)]) for (const p of def.params) {
  if (p.t !== 'select' && p.t !== 'seg') continue;
  const vs = (p.opts || []).map((o) => o.v);
  if (!vs.length) out.push(`${def.id}.${p.k} has no options`);
  if (p.def != null && !vs.includes(p.def)) out.push(`${def.id}.${p.k} default not an option`);
  if (new Set(vs).size !== vs.length) out.push(`${def.id}.${p.k} duplicate options`);
}
const chk = (where, def, vals) => { if (!def || !vals) return; for (const [k, v] of Object.entries(vals)) { const p = def.params.find((q) => q.k === k); if (!p) { if (k !== 'gp') out.push(`${where}: unknown setting ${def.id}.${k}`); continue; } if ((p.t === 'select' || p.t === 'seg') && !p.opts.some((o) => o.v === v)) out.push(`${where}: ${def.id}.${k}=${v} not an option`); if (p.t === 'range' && typeof v === 'number' && (v < p.min - 1e-9 || v > p.max + 1e-9)) out.push(`${where}: ${def.id}.${k}=${v} out of range`); } };
for (const t of P.TEMPLATES) { const d = P.templateDoc(t); if (d.source?.gen) chk(t.n, P.GENS[d.source.gen], d.source.genP); for (const L of d.layers) { if (!P.EFFECTS[L.type]) out.push(t.n + ': unknown effect ' + L.type); chk(t.n, P.EFFECTS[L.type], L.p); if (L.type === 'genlayer') chk(t.n, P.GENS[L.p.gen], L.p.gp); } }
for (const l of P.LOOKS) for (const L of l.layers) { if (!P.EFFECTS[L.type]) out.push('look ' + l.n + ': unknown effect ' + L.type); chk('look ' + l.n, P.EFFECTS[L.type], L.p); }
// the ⌘K search reaches every template, effect, look and source
P.UI.cmdk(); const inp = document.querySelector('.cmdk input'), miss = [];
for (const n of [...P.TEMPLATES.map((t) => t.n), ...Object.values(P.EFFECTS).map((e) => e.name), ...Object.values(P.GENS).map((g) => g.name)]) { inp.value = n; inp.dispatchEvent(new Event('input')); if (![...document.querySelectorAll('.cmdk-list .nm')].some((e) => e.textContent === n)) miss.push(n); }
document.querySelector('.scrim')?.click();
if (miss.length) out.push('search misses ' + miss.join(', '));
// a generator's own cursor setting reaches the web embed whether it is the Base or a Generator Layer
const CUR = { orb: { follow: 1 }, model: { follow: 1 }, clouds: { cursor: 1 }, neontunnel: { follow: 1 }, orbitrings: { cursor: 1 }, mesh: { cursor: 1 }, gloworb: { follow: 1 }, ribbons: { cursor: 1 }, streaks: { follow: 1 }, horizon: { follow: 1 }, nebula: { follow: 1 }, glowcard: { cursor: 1 }, converge: { follow: 1 }, dotgrid: {} };
const A = P.App, saved = JSON.parse(JSON.stringify(A.doc));
for (const [g, set] of Object.entries(CUR)) {
  A.doc = JSON.parse(JSON.stringify(saved)); A.doc.source.kind = 'gen'; A.doc.source.gen = g; A.doc.source.genP = { ...A.doc.source.genP, ...set }; A.doc.layers = [];
  if (!P.Web.report().ix) out.push('embed ignores cursor of base ' + g);
  A.doc.source.gen = 'gradient'; A.doc.source.genP = {}; const L = P.makeLayer('genlayer', { gen: g }); L.p.gp = { ...set }; A.doc.layers = [L];
  if (!P.Web.report().ix) out.push('embed ignores cursor of layer ' + g);
}
A.doc = JSON.parse(JSON.stringify(saved)); A.doc.source.kind = 'gen'; A.doc.source.gen = 'orb'; A.doc.source.genP = { follow: 0, lamp: true }; A.doc.layers = [];
if (!P.Web.report().ix) out.push('embed ignores 3D cursor light');
A.doc = saved;
return { problems: out.length, out: out.slice(0, 40) };
