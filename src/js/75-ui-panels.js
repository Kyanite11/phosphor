// ============================================================
// Panels: library tabs, stack, inspector, command palette, help
// ============================================================

// ---------- live thumbnails ----------
const Thumbs = {
  queue: [], version: 0,
  io: null,
  add(c, make) {
    c.classList.add('thumb'); c._make = make; c._ver = -1;
    (this.io ||= new IntersectionObserver((es) => es.forEach((en) => { const t = en.target; t._vis = en.isIntersecting; if (t._vis && t._ver !== this.version) this.enqueue(t); }), { rootMargin: '120px' })).observe(c);
  },
  enqueue(c) { if (!this.queue.includes(c)) this.queue.push(c); },
  invalidate() { this.version++; $$('canvas.thumb').forEach((c) => { if (c._vis) this.enqueue(c); }); },
  pump(budget) {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < budget) {
      const c = this.queue.shift();
      if (!c.isConnected || !c._vis || c._ver === this.version) continue;
      try { this.draw(c); } catch (e) { console.warn('thumb', e); c._ver = this.version; }
    }
  },
  draw(c) {
    const doc = c._make();
    const E = App.engine; E.ns = 'thumb';
    const [dw] = App.docSize();
    const scale = clamp((c.width / dw) * 2.4, 0.22, 1);
    const px = E.renderPixels(doc, { w: c.width, h: c.height, scale, phase: 0.12, time: 0.12 * App.doc.anim.loop });
    E.clearPersist('thumb');
    c.getContext('2d').putImageData(new ImageData(px, c.width, c.height), 0, 0);
    c._ver = this.version;
    c.parentNode?.classList.remove('loading');
  },
};
const thumbCanvas = (w, h, make) => { const c = h_canvas(w, h); Thumbs.add(c, make); return c; };
function h_canvas(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }
const docWith = (layers, src) => ({ ...App.doc, source: src || App.doc.source, layers });

const UI = {
  ready: false,
  init() {
    const set = (id, icon) => { const b = $(id); if (b) b.prepend(svgIcon(icon)); };
    set('#btnUndo', 'undo'); set('#btnRedo', 'redo'); $('#btnRandom .i').append(svgIcon('dice')); set('#btnRandomMenu', 'chevdown'); $('#btnMutate .i').append(svgIcon('mutate'));
    $('#btnPalette .i').append(svgIcon('search')); set('#btnTheme', 'theme'); set('#btnHelp', 'help'); set('#btnShare', 'link'); $('#btnExport .i').append(svgIcon('download'));
    set('#btnCompare', 'compare'); set('#btnFull', 'focus'); set('#btnZoomOut', 'zoomout'); set('#btnZoomIn', 'zoomin'); set('#btnZoom1', 'zoom1');
    set('#btnStackRandom', 'dice'); set('#btnAddFx', 'plus'); $('.drop-ico').append(svgIcon('upload'));
    $('#btnUndo').onclick = () => App.undo(); $('#btnRedo').onclick = () => App.redo();
    $('#btnRandom').onclick = () => App.randomize('all');
    $('#btnMutate').onclick = () => App.mutate();
    $('#btnRandomMenu').onclick = (e) => menu(e.currentTarget, [
      { h: 'Randomize' },
      { l: 'Surprise me', icon: 'dice', k: 'R', do: () => App.randomize('all') },
      { l: 'Colors only', icon: 'palette', do: () => App.randomize('colors') },
      { l: 'Settings, keep colors', icon: 'sliders', do: () => App.randomize('params') },
      { l: 'Selected layer', icon: 'layers', k: '⇧R', do: () => App.randomize('layer') },
      { l: 'New generated source', icon: 'cube', do: () => App.randomize('source') },
      '-', { l: 'Mutate a little', icon: 'mutate', k: 'M', do: () => App.mutate() },
    ]);
    $('#btnPalette').onclick = () => this.cmdk();
    $('#btnTheme').onclick = (e) => this.themeMenu(e.currentTarget);
    $('#btnHelp').onclick = () => this.help();
    $('#btnShare').onclick = () => App.shareLink();
    $('#btnExport').onclick = () => Export.open();
    $('#btnCompare').onclick = () => App.toggleCompare();
    $('#btnFull').onclick = () => App.toggleFocus();
    $('#btnZoomIn').onclick = () => App.zoomStep(1); $('#btnZoomOut').onclick = () => App.zoomStep(-1);
    $('#zoomVal').onclick = () => App.fit(); $('#btnZoom1').onclick = () => App.zoom100();
    $('#btnAddFx').onclick = () => this.cmdk('fx');
    $('#btnStackRandom').onclick = () => App.randomize('layer');
    $('#chipSize').onclick = (e) => this.canvasMenu(e.currentTarget);
    $$('.tabs .tab').forEach((t) => (t.onclick = () => this.tab(t.dataset.tab)));
    $$('#mobileNav button').forEach((b) => (b.onclick = () => this.mobile(b.dataset.m)));
    // timeline
    $('#btnPlay').onclick = () => App.setPlaying(!App.playing);
    $('#tlLoop').addEventListener('change', (e) => { App.doc.anim.loop = clamp(+e.target.value || 4, 0.5, 60); e.target.value = App.doc.anim.loop; App.time %= App.doc.anim.loop; App.change(); });
    $('#tlLoop').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
    const tr = $('#tlTrack');
    tr.addEventListener('pointerdown', (e) => {
      tr.setPointerCapture(e.pointerId); App.scrubbing = true;
      const mv = (ev) => { const r = tr.getBoundingClientRect(); App.time = clamp((ev.clientX - r.left) / r.width, 0, 0.9999) * App.doc.anim.loop; App.dirty = true; };
      mv(e); tr.onpointermove = mv;
      tr.onpointerup = () => { tr.onpointermove = null; App.scrubbing = false; };
    });
    this.looks(); this.effects(); this.sources();
    // accessible names for icon-only buttons
    $$('button[data-tip]').forEach((b) => { if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.dataset.tip); });
    if (!store.get('seenHint', false)) this.hint();
    this.ready = true;
    this.updateHistory();
  },
  hint() {
    const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); store.set('seenHint', true); };
    const el = h('div.onboard', null,
      h('div.ob-title', null, svgIcon('sparkle'), 'Welcome to Phosphor'),
      h('div.ob-body', { html: '<b>Drop an image</b> anywhere, or start from a <b>Look</b> on the left. Stack effects on the right, and click <b>∿</b> beside any slider to animate it.' }),
      h('div.ob-keys', null, h('span', null, h('kbd', { text: 'R' }), ' surprise me'), h('span', null, h('kbd', { text: '⌘K' }), ' search'), h('span', null, h('kbd', { text: 'C' }), ' before/after'), h('span', null, h('kbd', { text: '?' }), ' all shortcuts')),
      h('button.ib.sm.ob-x', { 'aria-label': 'Dismiss', onclick: close }, svgIcon('close')));
    $('#viewport').append(el);
    this._hintClose = close;
    bus.on('first-action', () => { if (el.isConnected) close(); });
  },
  tab(name) {
    $$('.tabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $('#tabLooks').hidden = name !== 'looks'; $('#tabEffects').hidden = name !== 'effects'; $('#tabSources').hidden = name !== 'sources';
    Thumbs.invalidate();
  },
  mobile(m) {
    const L = $('#panelLeft'), Rt = $('#panelRight');
    if (m === 'export') return Export.open();
    const was = this._m === m && (L.classList.contains('m-open') || Rt.classList.contains('m-open'));
    L.classList.remove('m-open'); Rt.classList.remove('m-open');
    $$('#mobileNav button').forEach((b) => b.classList.remove('on'));
    if (was) { this._m = null; return; }
    this._m = m;
    if (m === 'stack') Rt.classList.add('m-open'); else { L.classList.add('m-open'); this.tab(m); }
    $(`#mobileNav [data-m="${m}"]`)?.classList.add('on');
  },

  // ---------- LOOKS ----------
  looks() {
    const root = $('#tabLooks'); root.innerHTML = '';
    let group = this._lookGroup || 'All', q = '';
    const mine = () => store.get('myLooks', []);
    const search = h('input', { placeholder: 'Search looks…', oninput: (e) => { q = e.target.value.toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() });
    const chips = h('div.chips');
    const grid = h('div.cards');
    const groups = ['All', ...(mine().length ? ['Mine'] : []), ...LOOK_GROUPS];
    chips.append(...groups.map((g) => h('button.chip-btn', { text: g, class: g === group ? 'on' : '', onclick: (e) => { group = g; this._lookGroup = g; $$('.chip-btn', chips).forEach((c) => c.classList.toggle('on', c === e.currentTarget)); draw(); } })));
    const draw = () => {
      grid.innerHTML = '';
      const all = [...mine(), ...LOOKS];
      const list = all.filter((l) => (group === 'All' || l.g === group) && (!q || (l.n + ' ' + l.g + ' ' + l.layers.map((x) => EFFECTS[x.type]?.name).join(' ')).toLowerCase().includes(q)));
      for (const look of list) {
        const th = h('div.card-thumb.loading', null, thumbCanvas(192, 120, () => docWith(look.layers.map((l) => makeLayer(l.type, l.p, { opacity: l.opacity ?? 1, blend: l.blend || 'normal', mods: l.mods || {} })))));
        const card = h('button.card', { class: App.currentLook === look.id ? 'on' : '', 'data-look': look.id, onclick: () => App.applyLook(look) }, th,
          h('div.card-meta', null, h('span.card-name', { text: look.n }), h('span.card-sub', { text: look.layers.map((l) => EFFECTS[l.type]?.name).join(' + ') })));
        if (look.g === 'Mine') card.append(h('span.card-x', { 'data-tip': 'Delete look', onclick: (e) => { e.stopPropagation(); store.set('myLooks', mine().filter((m) => m.id !== look.id)); this.looks(); } }, svgIcon('close', 12)));
        grid.append(card);
      }
      if (!list.length) grid.append(h('div.hint', { text: 'No looks match.', style: { gridColumn: '1/-1', padding: '20px 0', textAlign: 'center' } }));
      Thumbs.invalidate();
    };
    root.append(
      h('div.search', null, svgIcon('search'), search),
      chips,
      h('div.btn-row', { style: { marginBottom: '10px' } },
        h('button.btn.sm', { onclick: (e) => this.saveLook(e.currentTarget) }, svgIcon('save'), 'Save current'),
        h('button.btn.sm', { onclick: () => App.randomize('all') }, svgIcon('dice'), 'Surprise me')),
      grid);
    draw();
  },
  markLook(id) { $$('#tabLooks .card').forEach((c) => c.classList.toggle('on', c.dataset.look === id)); },
  saveLook(anchor) {
    const inp = h('input.txt', { placeholder: 'Name this look', value: `My look ${store.get('myLooks', []).length + 1}`, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); } });
    const save = () => {
      const looks = store.get('myLooks', []);
      looks.unshift({ id: 'my' + uid(), n: inp.value.trim() || 'Untitled look', g: 'Mine', layers: App.doc.layers.map((l) => ({ type: l.type, p: clone(l.p), opacity: l.opacity, blend: l.blend, mods: clone(l.mods) })) });
      if (!store.set('myLooks', looks.slice(0, 60))) toast('Browser storage is unavailable', 'err');
      Pop.closeAll(); this._lookGroup = 'Mine'; this.looks(); toast('Look saved');
    };
    Pop.open(anchor, h('div', { style: { padding: '10px', width: '240px', display: 'flex', gap: '6px' } }, inp, h('button.btn.acc.sm', { onclick: save, text: 'Save' })));
    inp.select();
  },

  // ---------- EFFECTS ----------
  effects() {
    const root = $('#tabEffects'); root.innerHTML = '';
    let q = '';
    const list = h('div');
    const draw = () => {
      list.innerHTML = '';
      for (const cat of CATEGORIES) {
        const fx = Object.values(EFFECTS).filter((e) => e.cat === cat && (!q || (e.name + ' ' + e.desc + ' ' + cat).toLowerCase().includes(q)));
        if (!fx.length) continue;
        list.append(h('div.fx-cat', null, cat, h('span.n', { text: fx.length })));
        const box = h('div.fx-list');
        for (const e of fx) {
          box.append(h('button.fx-item', { onclick: () => App.addLayer(e.id), 'data-tip': e.cpu ? 'CPU effect: heavier on big canvases' : null },
            h('div.t', null, thumbCanvas(108, 72, () => docWith([makeLayer(e.id)]))),
            h('div', null, h('div.n', { text: e.name }), h('div.d', { text: e.desc })),
            h('span.add', null, svgIcon('plus', 14))));
        }
        list.append(box);
      }
      Thumbs.invalidate();
    };
    root.append(h('div.search', null, svgIcon('search'), h('input', { placeholder: `Search ${Object.keys(EFFECTS).length} effects…`, oninput: (e) => { q = e.target.value.toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() })),
      h('div.hint', { style: { margin: '-2px 2px 8px' }, html: 'Click to add on top of the selected layer. Effects stack <b>bottom → top</b>.' }), list);
    draw();
  },

  // ---------- SOURCES ----------
  sources() {
    const root = $('#tabSources'); root.innerHTML = '';
    const m = App.media;
    const sec1 = h('div.sec', null, h('div.sec-h', null, 'Your media', h('span.grow')));
    if (m && App.doc?.source.kind === 'media') sec1.append(this.mediaCard());
    else if (m) sec1.append(h('button.media-card', { style: { width: '100%' }, onclick: () => { App.doc.source.kind = 'media'; App.change({ stack: true, inspector: true, source: true, size: true }); this.sources(); } }, h('div.th', { style: { backgroundImage: `url(${mediaThumb(m)})` } }), h('div.info', null, h('div.nm', { text: m.name }), h('div.mt', { text: 'Click to use again' }))));
    sec1.append(h('div.dropzone', { style: { marginTop: m ? '8px' : '0' }, onclick: () => $('#fileInput').click() }, svgIcon('upload'), h('div.t1', { text: 'Drop, paste or browse' }), h('div.t2', { text: 'PNG · JPG · WebP · GIF · MP4 · WebM · MOV' })));
    sec1.append(h('div.btn-row', { style: { marginTop: '8px' } },
      h('button.btn.sm', { onclick: () => App.startWebcam() }, svgIcon('camera'), 'Webcam'),
      h('button.btn.sm', { onclick: async () => { try { const items = await navigator.clipboard.read(); for (const it of items) { const t = it.types.find((x) => x.startsWith('image/')); if (t) { App.loadFile(new File([await it.getType(t)], 'Pasted image', { type: t })); return; } } toast('No image on the clipboard', 'info'); } catch { toast('Press ⌘V to paste an image', 'info'); } } }, svgIcon('clipboard'), 'Paste')));
    const grid = h('div.gen-grid');
    for (const g of Object.values(GENS)) {
      const on = App.doc?.source.kind === 'gen' && App.doc.source.gen === g.id;
      grid.append(h('button.card', { class: on ? 'on' : '', 'data-tip': g.desc, onclick: () => { App.setGen(g.id); this.sources(); } },
        h('div.card-thumb.loading', null, thumbCanvas(120, 120, () => ({ ...App.doc, source: { kind: 'gen', gen: g.id, genP: paramDefaults(g), mods: {}, seed: 0, transform: App.doc.source.transform }, adjust: paramDefaults(ADJUST_DEF), layers: [] }))),
        h('div.card-meta', null, h('span.card-name', { text: g.name }))));
    }
    root.append(sec1, h('div.sec', null, h('div.sec-h', null, 'Generators', h('span.grow')), h('div.hint', { style: { marginBottom: '8px' }, text: 'No image needed. Every generator animates in a seamless loop.' }), grid));
    Thumbs.invalidate();
  },
  mediaCard() {
    const m = App.media;
    const kind = { image: 'Image', frames: `GIF · ${m.frames?.length} frames`, video: 'Video', webcam: 'Live camera' }[m.kind];
    return h('div.media-card', null, h('div.th', { style: { backgroundImage: `url(${mediaThumb(m)})` } }),
      h('div.info', null, h('div.nm', { text: m.name }), h('div.mt', { text: `${kind} · ${m.w}×${m.h}` })),
      h('button.ib.sm', { 'data-tip': 'Replace', onclick: () => $('#fileInput').click() }, svgIcon('upload')),
      h('button.ib.sm', { 'data-tip': 'Remove', onclick: () => App.clearMedia() }, svgIcon('trash')));
  },

  // ---------- STACK ----------
  stack() {
    const root = $('#stack'); if (!root || !App.doc) return;
    root.innerHTML = '';
    const d = App.doc;
    $('#stackCount').textContent = d.layers.length ? `${d.layers.filter((l) => l.on).length}/${d.layers.length}` : '';
    if (!d.layers.length) root.append(h('div.stack-empty', { onclick: () => this.cmdk('fx'), text: '+ Add your first effect' }));
    const rows = [...d.layers].reverse();
    rows.forEach((L) => {
      const def = EFFECTS[L.type];
      const meta = [];
      if (L.opacity < 1) meta.push(Math.round(L.opacity * 100) + '%');
      if (L.blend !== 'normal') meta.push(L.blend);
      const modded = layerHasMods(L);
      const row = h('div.layer', { class: (L.id === App.sel ? 'sel ' : '') + (L.on ? '' : 'off'), 'data-id': L.id, onclick: () => App.select(L.id) },
        h('span.grip', { 'data-tip': 'Drag to reorder' }, svgIcon('grip')),
        h('span.l-ico', null, svgIcon(ICONS[def.icon] ? def.icon : CAT_ICON[def.cat])),
        h('span.l-name', { ondblclick: (e) => { e.stopPropagation(); this.rename(e.currentTarget, L); } }, L.name || def.name, def.cpu ? h('small', { text: 'CPU' }) : null),
        h('span.l-meta', { class: modded ? 'mod' : '' }, L.locked ? svgIcon('lock', 11) : null, modded ? '∿ ' + meta.join(' ') : meta.join(' ')),
        h('button.l-eye', { 'data-tip': L.on ? 'Hide' : 'Show', 'data-kbd': 'H', onclick: (e) => { e.stopPropagation(); L.on = !L.on; App.change({ stack: true }); } }, svgIcon(L.on ? 'eye' : 'eyeoff')));
      row.addEventListener('contextmenu', (e) => { e.preventDefault(); this.layerMenu(row, L); });
      this.dragRow(row, L);
      root.append(row);
    });
    root.append(h('div.stack-sep'));
    const adjN = ADJUST_DEF.params.filter((p) => d.adjust[p.k] !== p.def).length;
    root.append(h('div.layer.fixed', { class: App.sel === 'adj' ? 'sel' : '', onclick: () => App.select('adj') }, h('span.grip'), h('span.l-ico', null, svgIcon('adjust')), h('span.l-name', { text: 'Adjust' }), h('span.l-meta', { text: adjN ? `${adjN} active` : '' }), h('span')));
    const s = d.source, sname = s.kind === 'media' && App.media ? App.media.name : GENS[s.gen].name;
    root.append(h('div.layer.fixed', { class: App.sel === 'src' ? 'sel' : '', onclick: () => App.select('src') }, h('span.grip'), h('span.l-ico', null, svgIcon(s.kind === 'media' ? 'image' : GENS[s.gen].icon || 'cube')), h('span.l-name', null, sname, h('small', { text: s.kind === 'media' ? App.media?.kind.toUpperCase() : 'GEN' })), h('span.l-meta'), h('span')));
  },
  dragRow(row, L) {
    const grip = $('.grip', row);
    grip.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); e.preventDefault();
      const rows = $$('#stack .layer:not(.fixed)');
      row.classList.add('drag');
      let target = null;
      const mv = (ev) => {
        rows.forEach((r) => r.classList.remove('drop-above', 'drop-below'));
        const over = rows.find((r) => { const b = r.getBoundingClientRect(); return ev.clientY >= b.top && ev.clientY <= b.bottom; });
        if (!over || over === row) { target = null; return; }
        const b = over.getBoundingClientRect(); const above = ev.clientY < b.top + b.height / 2;
        over.classList.add(above ? 'drop-above' : 'drop-below');
        target = { id: over.dataset.id, above };
      };
      const up = () => {
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
        row.classList.remove('drag'); rows.forEach((r) => r.classList.remove('drop-above', 'drop-below'));
        if (!target) return;
        const layers = App.doc.layers;
        const from = layers.findIndex((l) => l.id === L.id);
        let to = layers.findIndex((l) => l.id === target.id);
        // list is displayed reversed: "above" in the list means later in the array
        if (target.above) to = to + (from < to ? 0 : 1); else to = to - (from > to ? 0 : 1);
        App.moveLayer(L.id, to);
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  },
  rename(el, L) {
    const inp = h('input.txt', { value: L.name || EFFECTS[L.type].name, style: { height: '24px', fontFamily: 'var(--f-ui)' } });
    const done = (save) => { if (save) { const v = inp.value.trim(); L.name = v && v !== EFFECTS[L.type].name ? v : undefined; App.change(); } this.stack(); this.inspector(); };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    inp.addEventListener('blur', () => done(true));
    inp.addEventListener('click', (e) => e.stopPropagation());
    el.replaceWith(inp); inp.focus(); inp.select();
  },
  layerMenu(anchor, L) {
    const i = App.doc.layers.indexOf(L);
    menu(anchor, [
      { l: 'Rename', icon: 'type', do: () => { const n = $(`.layer[data-id="${L.id}"] .l-name`); if (n) this.rename(n, L); } },
      { l: L.locked ? 'Unlock' : 'Lock from randomize', icon: 'lock', on: !!L.locked, do: () => { L.locked = !L.locked; App.change({ stack: true }); } },
      { l: L.on ? 'Hide' : 'Show', icon: L.on ? 'eyeoff' : 'eye', k: 'H', do: () => { L.on = !L.on; App.change({ stack: true }); } },
      { l: 'Duplicate', icon: 'duplicate', k: '⌘D', do: () => App.duplicateLayer(L.id) },
      { l: 'Randomize', icon: 'dice', k: '⇧R', do: () => { App.sel = L.id; App.randomize('layer'); } },
      { l: 'Reset settings', icon: 'reset', do: () => { L.p = paramDefaults(EFFECTS[L.type]); L.mods = {}; App.change({ inspector: true, stack: true }); } },
      '-',
      { l: 'Move up', icon: 'chevdown', k: '⌥↑', do: () => App.moveLayer(L.id, i + 1) },
      { l: 'Move down', icon: 'chevdown', k: '⌥↓', do: () => App.moveLayer(L.id, i - 1) },
      '-',
      { l: 'Delete', icon: 'trash', k: '⌫', do: () => App.removeLayer(L.id) },
    ], { align: 'right' });
  },

  // ---------- INSPECTOR ----------
  inspector() {
    const root = $('#inspector'); if (!root || !App.doc) return;
    const scroll = root.scrollTop;
    root.innerHTML = '';
    this.modRows = [];
    if (App.sel === 'src') this.inspectSource(root);
    else if (App.sel === 'adj') this.inspectAdjust(root);
    else { const L = App.selected(); if (L) this.inspectLayer(root, L); else this.inspectSource(root); }
    root.scrollTop = scroll;
  },
  head(root, icon, title, cat, actions, desc) {
    root.append(h('div.insp-h', null, h('span.l-ico', null, svgIcon(icon)), h('div', null, h('div.insp-title', { text: title }), h('div.insp-cat', { text: cat })), h('div.insp-actions', null, actions)));
    if (desc) root.append(h('div.insp-desc', { text: desc }));
  },
  params(root, def, vals, mods, onSet, o = {}) {
    const box = h('div'), more = h('div.more-b');
    const rebuild = def.params.some((p) => p.show);
    let nAdv = 0, advActive = false;
    for (const p of def.params) {
      if (p.show && !p.show(vals)) continue;
      const target = p.adv && !o.flat ? more : box;
      if (target === more) { nAdv++; if (JSON.stringify(vals[p.k]) !== JSON.stringify(p.def) || mods?.[p.k]?.on) advActive = true; }
      const row = paramRow(p, vals[p.k] ?? p.def, (v) => {
        vals[p.k] = v; onSet(p, v);
        if (rebuild && (p.t === 'select' || p.t === 'seg' || p.t === 'bool')) this.inspector();
      }, { onReset: () => { vals[p.k] = clone(p.def); onSet(p, vals[p.k]); this.inspector(); } });
      target.append(row);
      if (p.t === 'range' && mods && !o.noMods) {
        const m = mods[p.k];
        const btn = h('button.lfo-btn', { class: m?.on ? 'on' : '', 'data-tip': m?.on ? 'Modulation on: click to turn off' : 'Animate this setting (LFO)', 'aria-label': 'Animate ' + p.l }, svgIcon('lfo'));
        btn.onclick = () => { if (m?.on) m.on = false; else mods[p.k] = { wave: 'sine', rate: 1, depth: 0.3, offset: 0, ...(m || {}), on: true }; App.change({ stack: true }); this.inspector(); };
        row.append(btn);
        if (m?.on) {
          row.classList.add('modded');
          row.ctl.setMod?.(m);
          this.modRows.push({ row, p, def, vals, mods });
          target.append(lfoPanel(p, m, () => { row.ctl.setMod?.(m); App.change(); }));
        }
      }
    }
    root.append(box);
    if (nAdv) {
      this._moreOpen ||= {};
      const open = this._moreOpen[def.id] ?? advActive;
      const wrap = h('div.more', { class: open ? 'open' : '' });
      const btn = h('button.more-h', { onclick: () => { const v = !wrap.classList.contains('open'); wrap.classList.toggle('open', v); this._moreOpen[def.id] = v; } },
        svgIcon('chevright', 12), h('span', { text: 'More settings' }), h('span.more-n', { text: nAdv + (advActive ? ' · edited' : '') }));
      wrap.append(btn, more);
      root.append(wrap);
    }
  },
  tickMods() {
    if (!this.modRows?.length) return;
    const ph = App.time / App.doc.anim.loop;
    for (const r of this.modRows) { const v = evalParams(r.def, { p: r.vals, mods: r.mods }, ph)[r.p.k]; r.row.ctl.showModValue?.(v); }
  },
  inspectLayer(root, L) {
    const def = EFFECTS[L.type];
    this.head(root, ICONS[def.icon] ? def.icon : CAT_ICON[def.cat], L.name || def.name, def.cat + (def.cpu ? ' · CPU' : ' · GPU'), [
      h('button.ib.sm', { 'data-tip': 'Randomize', 'data-kbd': '⇧R', onclick: () => App.randomize('layer') }, svgIcon('dice')),
      h('button.ib.sm', { 'data-tip': 'Reset', onclick: () => { L.p = paramDefaults(def); L.mods = {}; App.change({ inspector: true, stack: true, now: true }); } }, svgIcon('reset')),
      h('button.ib.sm', { 'data-tip': 'More', onclick: (e) => this.layerMenu(e.currentTarget, L) }, svgIcon('more')),
    ], def.desc);
    const sec = h('div.sec', null, h('div.sec-h', null, 'Settings', h('span.grow')));
    root.append(sec);
    this.params(sec, def, L.p, L.mods, () => App.change());
    const lay = h('div.sec', null, h('div.sec-h', null, 'Layer', h('span.grow')));
    lay.append(paramRow({ k: 'opacity', l: 'Opacity', t: 'range', min: 0, max: 1, step: 0.01, def: 1 }, L.opacity, (v) => { L.opacity = v; App.change(); }, { onEnd: () => this.stack() }));
    lay.append(paramRow({ k: 'blend', l: 'Blend', t: 'select', opts: BLEND_MODES.map((b) => ({ v: b, l: b.replace(/\b\w/g, (c) => c.toUpperCase()) })) }, L.blend, (v) => { L.blend = v; App.change({ stack: true }); }));
    const seedRow = paramRow({ k: 'seed', l: 'Seed', t: 'range', min: 0, max: 999, step: 1, def: 0, tip: 'Changes the random pattern without changing the settings.' }, L.seed, (v) => { L.seed = v; App.change(); });
    lay.append(seedRow);
    const mk = (L.mask ||= { on: false, lo: 0, hi: 0.5, feather: 0.08, invert: false });
    lay.append(paramRow({ k: 'mask', l: 'Brightness mask', t: 'bool', tip: 'Apply this layer only to a range of brightness, e.g. just the shadows.' }, mk.on, (v) => { mk.on = v; App.change({ inspector: true }); }));
    if (mk.on) {
      lay.append(paramRow({ k: 'lo', l: 'From', t: 'range', min: 0, max: 1, step: 0.005, def: 0 }, mk.lo, (v) => { mk.lo = v; App.change(); }));
      lay.append(paramRow({ k: 'hi', l: 'To', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 }, mk.hi, (v) => { mk.hi = v; App.change(); }));
      lay.append(paramRow({ k: 'feather', l: 'Feather', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.08 }, mk.feather, (v) => { mk.feather = v; App.change(); }));
      lay.append(paramRow({ k: 'inv', l: 'Invert mask', t: 'bool' }, mk.invert, (v) => { mk.invert = v; App.change(); }));
    }
    root.append(lay);
    if (L.type === 'ascii' || L.type === 'braille') root.append(h('div.hint', { style: { marginTop: '12px' }, html: 'Tip: export as <b>Text</b> or <b>HTML</b> to get the actual characters.' }));
  },
  inspectAdjust(root) {
    const a = App.doc.adjust;
    this.head(root, 'adjust', 'Adjust', 'Before effects', [h('button.ib.sm', { 'data-tip': 'Reset all', onclick: () => { App.doc.adjust = paramDefaults(ADJUST_DEF); App.change({ inspector: true, stack: true, now: true }); } }, svgIcon('reset'))],
      'Tune the source before any effect sees it. Contrast and gamma make a big difference to dithering.');
    const sec = h('div.sec');
    this.params(sec, ADJUST_DEF, a, null, () => { App.change(); this._adjT = clearTimeout(this._adjT) || setTimeout(() => this.stack(), 300); }, { noMods: true });
    root.append(sec);
  },
  inspectSource(root) {
    const s = App.doc.source;
    const isMedia = s.kind === 'media' && App.media;
    const g = GENS[s.gen];
    this.head(root, isMedia ? 'image' : g.icon || 'cube', isMedia ? 'Source' : g.name, isMedia ? 'Media' : 'Generator', isMedia ? [] : [
      h('button.ib.sm', { 'data-tip': 'Randomize generator', onclick: () => { App.sel = 'src'; App.randomize('layer'); } }, svgIcon('dice')),
      h('button.ib.sm', { 'data-tip': 'Reset generator', onclick: () => { s.genP = paramDefaults(g); s.mods = {}; App.change({ inspector: true, source: true, now: true }); } }, svgIcon('reset')),
    ], isMedia ? null : g.desc);
    if (isMedia) {
      root.append(h('div.sec', null, this.mediaCard()));
      if (App.media.kind === 'video') root.append(h('div.btn-row', { style: { marginTop: '8px' } }, h('button.btn.sm', { onclick: () => { const v = App.media.el; v.paused ? v.play() : v.pause(); } }, svgIcon('play'), 'Play / pause video'), h('button.btn.sm', { onclick: () => { App.media.el.currentTime = 0; } }, svgIcon('reset'), 'Restart')));
      const sec = h('div.sec', null, h('div.sec-h', null, 'Framing', h('span.grow')));
      this.params(sec, TRANSFORM_DEF, s.transform, null, () => App.change(), { noMods: true });
      root.append(sec);
    } else {
      const sec = h('div.sec', null, h('div.sec-h', null, 'Generator', h('span.grow')));
      sec.append(paramRow({ k: 'gen', l: 'Type', t: 'select', opts: Object.values(GENS).map((x) => ({ v: x.id, l: x.name })) }, s.gen, (v) => { App.setGen(v); this.sources(); }));
      this.params(sec, g, s.genP, s.mods, () => App.change({ source: !App.animated() }));
      sec.append(paramRow({ k: 'seed', l: 'Seed', t: 'range', min: 0, max: 999, step: 1, def: 0 }, s.seed || 0, (v) => { s.seed = v; App.change(); }));
      root.append(sec);
      if (App.media) root.append(h('div.btn-row', { style: { marginTop: '10px' } }, h('button.btn.sm', { onclick: () => { s.kind = 'media'; App.change({ stack: true, inspector: true, source: true, size: true }); this.sources(); } }, svgIcon('image'), 'Back to ' + App.media.name)));
    }
    // canvas
    const c = App.doc.canvas;
    const cs = h('div.sec', null, h('div.sec-h', null, 'Canvas', h('span.grow')));
    cs.append(paramRow({ k: 'preset', l: 'Size', t: 'select', opts: CANVAS_PRESETS.map(([v, l]) => ({ v, l })) }, c.preset, (v) => { if (v === 'custom') { const [w, hh] = App.docSize(); c.w = w; c.h = hh; } c.preset = v; App.change({ size: true, inspector: true }); }));
    if (c.preset === 'custom') {
      const wIn = h('input.txt', { value: c.w, inputmode: 'numeric', style: { width: '70px', flex: 'none' } }), hIn = h('input.txt', { value: c.h, inputmode: 'numeric', style: { width: '70px', flex: 'none' } });
      const apply = () => { c.w = clamp(+wIn.value || 1600, 16, 8192); c.h = clamp(+hIn.value || 1000, 16, 8192); App.change({ size: true }); };
      [wIn, hIn].forEach((i) => { i.addEventListener('change', apply); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); });
      cs.append(h('div.row', null, h('div.row-l', { text: 'W × H' }), h('div.row-c', null, wIn, h('span', { text: '×', style: { color: 'var(--tx3)' } }), hIn, h('button.ib.sm', { 'data-tip': 'Swap', onclick: () => { [c.w, c.h] = [c.h, c.w]; App.change({ size: true, inspector: true }); } }, svgIcon('swap')))));
    }
    const [w, hh] = App.docSize();
    cs.append(h('div.hint', { style: { marginTop: '6px' }, text: `Working at ${w} × ${hh}px. Exports can render up to 4× larger.` }));
    root.append(cs);
  },
  canvasMenu(anchor) {
    menu(anchor, CANVAS_PRESETS.filter(([v]) => v !== 'custom').map(([v, l]) => ({ l, on: App.doc.canvas.preset === v, do: () => { App.doc.canvas.preset = v; App.change({ size: true, inspector: true }); } })).concat(['-', { l: 'Custom size…', icon: 'sliders', do: () => { App.select('src'); const [w, hh] = App.docSize(); Object.assign(App.doc.canvas, { preset: 'custom', w, h: hh }); App.change({ inspector: true }); } }]));
  },

  // ---------- small status updates ----------
  updateHistory() { $('#btnUndo').disabled = !App.hist.past.length && JSON.stringify(App.doc) === App.hist.last; $('#btnRedo').disabled = !App.hist.future.length; },
  updatePerf(anim) {
    const chip = $('#chipLive'); chip.classList.toggle('on', anim && App.playing);
    $('#chipLiveText').textContent = anim ? (App.playing ? 'LIVE' : 'PAUSED') : 'STILL';
    $('#chipPerf').textContent = `${App.perf.ms.toFixed(1)}ms${anim && App.playing ? ` · ${Math.round(App.perf.fps)} fps` : ''}`;
  },
  updateTimeline(fast) {
    if (!App.doc) return;
    const len = App.doc.anim.loop, t = App.time, f = (t / len) * 100;
    $('#tlFill').style.width = f + '%'; $('#tlHead').style.left = f + '%';
    $('#tlNow').textContent = t.toFixed(2);
    if (fast) { this.tickMods(); return; }
    $('#tlLen').textContent = len.toFixed(2) + 's';
    const anim = App.animated();
    $('#btnPlay').innerHTML = ''; $('#btnPlay').append(svgIcon(App.playing ? 'pause' : 'play'));
    $('#btnPlay').classList.toggle('on', App.playing);
    const b = $('#tlBadge'); b.textContent = anim ? 'SEAMLESS LOOP' : 'STATIC'; b.classList.toggle('anim', anim);
    const ticks = $('#tlTicks');
    if (ticks._n !== len) { ticks._n = len; ticks.innerHTML = ''; const n = Math.min(60, Math.round(len * 2)); for (let i = 1; i < n; i++) ticks.append(h('i', { style: { left: (i / n) * 100 + '%' } })); }
  },

  // ---------- theme ----------
  themeMenu(anchor) {
    const cur = document.documentElement.dataset.theme;
    const themes = [['midnight', 'Midnight', '#f2b33d'], ['sarif', 'Sarif Gold', '#f0b03f'], ['signal', 'Signal Blue', '#4fc3ff'], ['terminal', 'Terminal', '#3dff7a'], ['paper', 'Paper (light)', '#b86f00']];
    menu(anchor, [{ h: 'Interface theme' }, ...themes.map(([id, l, sw]) => ({ l, sw, on: cur === id, do: () => { document.documentElement.dataset.theme = id; store.set('theme', id); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg0').trim(); } }))], { align: 'right' });
  },

  // ---------- command palette ----------
  cmdk(filter) {
    Pop.closeAll();
    if ($('.cmdk')) return;
    const scrim = h('div.scrim');
    const input = h('input', { placeholder: filter === 'fx' ? 'Add an effect…' : 'Search effects, looks, sources and actions…', spellcheck: false });
    const list = h('div.cmdk-list');
    const box = h('div.cmdk', null, svgIcon('search'), input, list);
    const close = () => { scrim.remove(); box.remove(); };
    scrim.onclick = close;
    const items = [
      ...Object.values(EFFECTS).map((e) => ({ kind: 'Add effect', n: e.name, d: e.desc, icon: ICONS[e.icon] ? e.icon : CAT_ICON[e.cat], k: e.cat, run: () => App.addLayer(e.id), fx: true })),
      ...(filter === 'fx' ? [] : [
        ...[...store.get('myLooks', []), ...LOOKS].map((l) => ({ n: l.n, d: l.layers.map((x) => EFFECTS[x.type]?.name).join(' + '), icon: 'sparkle', k: 'Look · ' + l.g, run: () => App.applyLook(l) })),
        ...Object.values(GENS).map((g) => ({ n: g.name, d: g.desc, icon: g.icon || 'cube', k: 'Source', run: () => { App.setGen(g.id); this.sources(); } })),
        { n: 'Export…', icon: 'download', k: '⌘E', run: () => Export.open() },
        { n: 'Save PNG now', icon: 'image', k: '⌘S', run: () => Export.quick('png') },
        { n: 'Copy image to clipboard', icon: 'clipboard', k: '⇧⌘C', run: () => Export.copyImage() },
        { n: 'Surprise me', d: 'Random look', icon: 'dice', k: 'R', run: () => App.randomize('all') },
        { n: 'Randomize colors', icon: 'palette', k: 'Action', run: () => App.randomize('colors') },
        { n: 'Mutate', d: 'Nudge every setting', icon: 'mutate', k: 'M', run: () => App.mutate() },
        { n: 'Upload image or video', icon: 'upload', k: 'Action', run: () => $('#fileInput').click() },
        { n: 'Start webcam', icon: 'camera', k: 'Action', run: () => App.startWebcam() },
        { n: 'Before / after', icon: 'compare', k: 'C', run: () => App.toggleCompare() },
        { n: 'Focus mode', icon: 'focus', k: 'F', run: () => App.toggleFocus() },
        { n: 'Copy share link', icon: 'link', k: 'Action', run: () => App.shareLink() },
        { n: 'Save project file', icon: 'save', k: 'Action', run: () => Export.saveProject() },
        { n: 'Open project file', icon: 'folder', k: 'Action', run: () => $('#jsonInput').click() },
        { n: 'Clear all effects', icon: 'trash', k: 'Action', run: () => { App.doc.layers = []; App.sel = 'src'; App.change({ stack: true, inspector: true, now: true }); } },
        { n: 'Start over', d: 'Reset to the default scene', icon: 'reset', k: 'Action', run: () => { App.clearMedia(true); App.setDoc(defaultDoc()); App.change({ now: true }); this.sources(); } },
        { n: 'Keyboard shortcuts', icon: 'help', k: '?', run: () => this.help() },
        ...['midnight', 'sarif', 'signal', 'terminal', 'paper'].map((t) => ({ n: 'Theme: ' + t[0].toUpperCase() + t.slice(1), icon: 'theme', k: 'Theme', run: () => { document.documentElement.dataset.theme = t; store.set('theme', t); } })),
      ]),
    ];
    let hl = 0, shown = [];
    const draw = () => {
      const q = input.value.toLowerCase().trim();
      const words = q.split(/\s+/).filter(Boolean);
      shown = items.filter((it) => { const s = (it.n + ' ' + (it.d || '') + ' ' + it.k).toLowerCase(); return words.every((w) => s.includes(w)); })
        .sort((a, b) => (b.n.toLowerCase().startsWith(q) ? 1 : 0) - (a.n.toLowerCase().startsWith(q) ? 1 : 0)).slice(0, 60);
      hl = Math.min(hl, Math.max(0, shown.length - 1));
      list.innerHTML = '';
      if (!shown.length) list.append(h('div.cmdk-empty', { text: 'Nothing found' }));
      shown.forEach((it, i) => list.append(h('button.cmdk-item', { class: i === hl ? 'hl' : '', onmousemove: () => { if (hl !== i) { hl = i; [...list.children].forEach((c, j) => c.classList.toggle('hl', j === i)); } }, onclick: () => { close(); it.run(); } },
        h('span.l-ico', null, svgIcon(it.icon)), h('div', { style: { minWidth: 0 } }, h('div.nm', { text: it.n }), it.d ? h('div.ds', { text: it.d }) : null), h('span.kd', { text: it.k }))));
    };
    input.addEventListener('input', () => { hl = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hl = clamp(hl + (e.key === 'ArrowDown' ? 1 : -1), 0, shown.length - 1); [...list.children].forEach((c, j) => c.classList.toggle('hl', j === hl)); list.children[hl]?.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { const it = shown[hl]; if (it) { close(); it.run(); } }
    });
    document.body.append(scrim, box);
    draw(); input.focus();
  },

  help() {
    const keys = [['Play / pause', 'Space'], ['Undo / redo', '⌘Z / ⇧⌘Z'], ['Surprise me', 'R'], ['Randomize layer', '⇧R'], ['Mutate', 'M'], ['Search everything', '⌘K'], ['Add effect', 'A'],
      ['Export', '⌘E'], ['Quick PNG', '⌘S'], ['Copy image', '⇧⌘C'], ['Before / after', 'C'], ['Focus mode', 'F'], ['Fit / 100%', '0 / 1'], ['Zoom', '+ / − or ⌘ scroll'],
      ['Pan', 'Drag · Space-drag · scroll'], ['Hide layer', 'H'], ['Duplicate layer', '⌘D'], ['Delete layer', '⌫'], ['Select layer', '[ / ]'], ['Move layer', '⌥↑ / ⌥↓'], ['Step frame (paused)', '← / →'], ['Paste image', '⌘V']];
    modal({ title: 'Shortcuts', sub: 'Phosphor FX Lab', width: 720, body: h('div', null,
      h('div.keys', null, keys.map(([a, b]) => h('div.key-row', null, h('span', { text: a }), h('kbd', { text: b })))),
      h('div.about', { html: `<b>Slider tricks:</b> drag the number to scrub, click it to type, double-click a label to reset, hold <kbd>⇧</kbd> for fine control. The <b>∿</b> button next to any setting animates it, and every animation loops seamlessly within the loop length.<br><br>
      <b>Phosphor</b> is a personal lab project by Stefan Tilke, built with Claude. It is inspired by <a href="https://grainrad.com" target="_blank" rel="noopener">Grainrad</a> and by Josh Pigford's open-source <a href="https://studio.neato.fun" target="_blank" rel="noopener">Studio</a> and Dither tools. Everything runs locally in your browser: images never leave your machine.` })) });
  },
};

function mediaThumb(m) {
  if (m._thumb) return m._thumb;
  try {
    const c = h_canvas(128, Math.max(1, Math.round((128 * m.h) / m.w)));
    c.getContext('2d').drawImage(m.kind === 'frames' ? m.frames[0].bmp : m.el, 0, 0, c.width, c.height);
    if (m.kind !== 'webcam' && m.kind !== 'video') m._thumb = c.toDataURL('image/jpeg', 0.7);
    return c.toDataURL('image/jpeg', 0.7);
  } catch { return ''; }
}
