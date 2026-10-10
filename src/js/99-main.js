// ============================================================
// Boot
// ============================================================
let _fxErrShown = false;
bus.on('fonts', () => { App.dirty = true; Thumbs.invalidate(); });
bus.on('asset', () => { App.dirty = true; Thumbs.invalidate(); });
bus.on('fx-error', (L, e) => { if (!_fxErrShown) { _fxErrShown = true; toast(`${EFFECTS[L.type]?.name || L.type} failed: ${e.message}`, 'err', 6000); } });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => App.init());
else App.init();
// debugging handle (harmless; lets the console poke at the app)
window.__phosphor = { App, Web, IX, FLUID_STATE, EFFECTS, GENS, LOOKS, TEMPLATES, templateDoc, Export, UI, Thumbs, errorDiffuse, pixelSort };
