// ============================================================
// Web embed export: a live, interactive copy of the scene for any website.
// The player is assembled from this file's own engine modules (no second
// copy is stored), plus the scene, the media and a poster frame.
// ============================================================
const PLAYER_MODULES = /^(00-util|10-gl|15-palettes|16-fonts|20-glsl|30-engine|40-generators|41-model|5[0-8]-[\w-]+|96-player)\.js$/;
let _runtime = null;
function playerRuntime() {
  if (_runtime) return _runtime;
  const src = document.getElementById('ph-main')?.textContent;
  if (!src) throw new Error('Player code is not available in this build');
  const parts = src.split(/\/\* ---- ([\w.-]+) ---- \*\/\n/);
  let out = '';
  for (let i = 1; i < parts.length; i += 2) if (PLAYER_MODULES.test(parts[i])) out += parts[i + 1] + '\n';
  // drop indentation and whole-line comments; newlines stay (GLSL needs them)
  out = out.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join('\n');
  return (_runtime = out);
}
const slugify = (s) => (s || 'phosphor').trim().toLowerCase().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 48) || 'phosphor';
// '<' is escaped so scene text can never close the surrounding script tag
const jsonSafe = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const escapeHTML = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const blobToDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

const Web = {
  // what an embed can and cannot do with the current scene
  report() {
    const d = App.doc, m = App.media && d.source.kind === 'media' ? App.media : null;
    const on = d.layers.filter((L) => L.on);
    return {
      ix: docUsesCursor(d),
      follow: on.some((L) => L.spots?.on && L.spots.follow),
      animated: App.animated(),
      cpu: on.filter((L) => EFFECTS[L.type].cpu).map((L) => EFFECTS[L.type].name),
      media: m ? m.kind : null,
    };
  },
  async scene(o, progress) {
    const [w, h] = App.docSize();
    const doc = clone(App.doc);
    const m = App.media && doc.source.kind === 'media' ? App.media : null;
    let media = null;
    if (m) {
      progress(0.15, 'Packing media');
      if (m.kind === 'video' && m.url) {
        const blob = await (await fetch(m.url)).blob();
        if (blob.size > 40e6) throw new Error('This video is over 40 MB. Trim it first, or export MP4 instead.');
        media = { kind: 'video', src: await blobToDataURL(blob) };
      } else if (m.kind === 'webcam') throw new Error('A webcam cannot be embedded. Use an image, a video or a generator.');
      else {
        const el = m.kind === 'frames' ? m.frames[0].bmp : m.el;
        const sw = m.w || el.width, sh = m.h || el.height, k = Math.min(1, 1600 / Math.max(sw, sh));
        const c = h_canvas(Math.round(sw * k), Math.round(sh * k)); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        const png = /\.(png|webp|gif)$/i.test(m.name || '') && doc.source.transform?.transparent;
        media = { kind: 'image', src: c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.86) };
      }
    }
    progress(0.4, 'Rendering poster');
    await yieldUI();
    const pk = Math.min(1, 800 / Math.max(w, h)), pw = Math.round(w * pk), ph = Math.round(h * pk);
    App.engine.ns = 'export'; App.engine.clearPersist('export');
    const px = App.engine.renderPixels(App.doc, { w: pw, h: ph, scale: pk, phase: App.time / App.doc.anim.loop, time: App.time });
    App.engine.ns = 'main';
    const poster = pxToCanvas(px, pw, ph).toDataURL('image/jpeg', 0.72);
    const model = doc.source.kind === 'gen' && doc.source.gen === 'model' && MODEL.custom ? packModel() : null;
    return {
      v: 1, size: [w, h], doc, media, poster, model, time: App.time, bg: doc.source.transform?.bg || '#000000', alt: o.alt || doc.name || 'Animated artwork',
      opts: { fps: o.webFps, dpr: o.webDpr, pointer: o.webPointer, scroll: true, motion: o.webMotion ? 'respect' : 'always' },
    };
  },
  snippet(id, size) {
    return `<div data-phosphor="${id}" style="aspect-ratio: ${size[0]} / ${size[1]}; width: 100%;"></div>\n<script src="${id}.js" defer><\/script>`;
  },
  async build(o, progress = () => {}) {
    const id = slugify(App.doc.name);
    const runtime = playerRuntime();
    const scene = await this.scene(o, progress);
    progress(0.8, 'Writing files');
    const head = `/* ${App.doc.name || 'Phosphor'} · live web effect made with Phosphor by Stefan Tilke */`;
    if (o.webPkg === 'html') {
      const html = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${escapeHTML(App.doc.name || 'Phosphor')}</title>\n<style>html,body{margin:0;height:100%;background:${scene.bg}}#ph{position:fixed;inset:0}</style></head>\n<body><div id="ph"></div>\n<script>${head}\n(() => {\n'use strict';\n${runtime}\nphosphorMount(document.getElementById('ph'), ${jsonSafe(scene)});\n})();\n<\/script></body></html>\n`;
      return { name: id + '.html', blob: new Blob([html], { type: 'text/html' }), id, size: scene.size };
    }
    const js = `${head}\n(() => {\n'use strict';\n${runtime}\nconst S = ${jsonSafe(scene)};\nconst cs = document.currentScript;\nconst go = () => { let els = [...document.querySelectorAll('[data-phosphor="${id}"]')].filter((el) => !el.dataset.phosphorOn);\nif (!els.length && cs && cs.parentNode && cs.parentNode !== document.head) { const d = document.createElement('div'); d.style.cssText = 'width:100%;aspect-ratio:${scene.size[0]}/${scene.size[1]}'; cs.parentNode.insertBefore(d, cs); els = [d]; }\nels.forEach((el) => { el.dataset.phosphorOn = '1'; phosphorMount(el, S); }); };\ndocument.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', go) : go();\n})();\n`;
    return { name: id + '.js', blob: new Blob([js], { type: 'text/javascript' }), id, size: scene.size };
  },
  // try it right here: opens the standalone page in a new tab
  async preview(o) {
    const r = await this.build({ ...o, webPkg: 'html' });
    const url = URL.createObjectURL(r.blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
};
