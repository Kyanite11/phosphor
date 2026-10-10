const P = window.__phosphor, A = P.App, r = {}; const wait = (ms) => new Promise((x) => setTimeout(x, ms));
const key = (k, o = {}) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...o }));
const sig = () => JSON.stringify(A.doc.layers.map((l) => l.type)) + '|' + A.doc.source.kind + ':' + A.doc.source.gen;
A.setMode('pro'); await wait(100);
const s0 = sig();
A.addLayer('halftone'); await wait(700); A.addLayer('crt'); await wait(700);
const s1 = sig();
A.undo(); await wait(100); const afterUndo = sig(); A.undo(); await wait(100); const afterUndo2 = sig();
A.redo(); A.redo(); await wait(100); const afterRedo = sig();
r.undoRedo = { s0, s1, afterUndo, afterUndo2, afterRedo, ok: afterUndo2 === s0 && afterRedo === s1 };
// one-of-each rule
const n = A.doc.layers.length; A.addLayer('crt'); r.oneOfEach = A.doc.layers.length === n;
// keyboard: R randomize, ⌘Z undo
const k0 = sig(); key('r'); await wait(700); const k1 = sig(); key('z', { metaKey: true }); await wait(200); const k2 = sig();
r.keys = { randomized: k0 !== k1, undone: k2 === k0 };
// hide / duplicate / delete via shortcuts on selected layer
A.select(A.doc.layers[A.doc.layers.length - 1].id); key('h'); await wait(100); r.hide = A.selected().on === false; key('h');
key('Backspace'); await wait(700); r.deleteKey = A.doc.layers.length;
// templates and undo
const t0 = sig(); A.applyTemplate(P.TEMPLATES.find((t) => t.n === 'Digital Rain')); await wait(700); const t1 = sig(); A.undo(); await wait(200); r.templateUndo = { changed: t0 !== t1, restored: sig() === t0 };
// mode switching keeps layers
const m0 = A.doc.layers.length; A.setMode('simple'); A.setMode('pro'); r.modeKeeps = A.doc.layers.length === m0;
// mark for reload check
A.applyTemplate(P.TEMPLATES.find((t) => t.n === 'VHS Memory')); await wait(1500);
window.name = sig();
r.beforeReload = window.name;
return r;
