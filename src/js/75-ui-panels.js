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
  invalidate() { this.version++; this.queue = this.queue.filter((c) => c.isConnected); $$('canvas.thumb').forEach((c) => { if (c._vis) this.enqueue(c); }); },
  // Thumbnails whose shaders are still compiling (in the background) wait in the queue; at most 4 at a time.
  pump(budget) {
    if (glideTop.on) return;      // nothing draws while a list glides to its top, so the glide stays smooth
    const t0 = performance.now(), G = App.engine.G;
    let busy = 0;
    for (let i = 0; i < this.queue.length && busy < 4 && performance.now() - t0 < budget;) {
      const c = this.queue[i];
      if (!c.isConnected) { this.io?.unobserve(c); this.queue.splice(i, 1); continue; }
      if (!c._vis || c._ver === this.version) { this.queue.splice(i, 1); continue; }
      if (c._wait && !G.allDone(c._wait)) { busy++; i++; continue; }
      let ok = true;
      try { ok = this.draw(c); } catch (e) { console.warn('thumb', e); c._ver = this.version; }
      if (ok) this.queue.splice(i, 1); else { busy++; i++; }
    }
  },
  draw(c) {
    const doc = c._make();
    const E = App.engine; E.ns = 'thumb';
    const [dw] = App.docSize();
    const scale = clamp((c.width / dw) * 2.4, 0.22, 1);
    let t;
    try { E.G.async = true; t = E.render(doc, { w: c.width, h: c.height, scale, phase: 0.12, time: 0.12 * App.doc.anim.loop }); }
    finally { E.G.async = false; }
    if (E.discarded) { E.clearPersist('thumb'); c._wait = E.lastWait; return false; }
    c._wait = null;
    const px = flipRows(E.G.read(t), t.w, t.h);
    E.G.release(t);
    E.clearPersist('thumb');
    c.getContext('2d').putImageData(new ImageData(px, c.width, c.height), 0, 0);
    c._ver = this.version;
    c.parentNode?.classList.remove('loading');
    return true;
  },
};
// thumbnails render at the screen's pixel density (capped at 2×), so fine dither patterns stay crisp instead of being stretched
const thumbCanvas = (w, h, make) => { const d = Math.min(2, Math.max(1, devicePixelRatio || 1)); const c = h_canvas(Math.round(w * d), Math.round(h * d)); c._dpr = d; Thumbs.add(c, make); return c; };
function h_canvas(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }
const docWith = (layers, src) => ({ ...App.doc, source: src || App.doc.source, layers });

const THEMES = [['midnight', 'Midnight', '#f39c34'], ['sarif', 'Sovereign Gold', '#f0b03f'], ['graphite', 'Graphite', '#7cc1ea'], ['signal', 'Signal Blue', '#4fc3ff'], ['mono', 'Mono', '#ffffff'], ['ember', 'Ember', '#ff5a36'], ['vapor', 'Vapor', '#ff4fd8'], ['terminal', 'Terminal', '#3dff7a'], ['paper', 'Paper (light)', '#b86f00'], ['arctic', 'Arctic (light)', '#1f6fd1']];

// Every group in both panels is the same thing: a tinted card that starts with an icon and a title.
// The header stays on screen while its card scrolls by, so you always know which group you are in.
const GROUP_ICON = { Popular: 'star', 'Web & UI': 'globe', 'Pixel & retro': 'pixel', 'Glitch & motion': 'glitch', 'Sci-fi & cyber': 'hud', 'Print & poster': 'halftone', 'Dots & marks': 'dots', 'Animated backgrounds': 'wave', Mine: 'save', Signature: 'star', Retro: 'pixel', Screens: 'crt', Screen: 'crt', 'Sci-fi': 'hud', Print: 'halftone', Glitch: 'glitch', Type: 'ascii', Text: 'ascii', Art: 'brush', Pattern: 'pattern', Organic: 'cells', Motion: 'wave', Mood: 'sun', Color: 'palette' };
function groupCard(icon, title, o = {}, ...kids) {
  return h('section.grp', { class: o.cls || '' }, h('div.grp-h', { 'data-tip': o.tip || null }, h('span.grp-i', null, svgIcon(icon)), h('h3.grp-t', { text: title }), o.n != null ? h('span.grp-n', { text: String(o.n) }) : null, o.sub ? h('small.grp-s', { text: o.sub }) : null), ...kids);
}
const UI = {
  ready: false,
  init() {
    const set = (id, icon) => { const b = $(id); if (b) b.prepend(svgIcon(icon)); };
    set('#btnUndo', 'undo'); set('#btnRedo', 'redo'); $('#btnRandom .i').append(svgIcon('dice')); $('#btnRandomMenu .i').append(svgIcon('chevdown', 14)); this.setRandScope(App.randScope); $('#btnMutate .i').append(svgIcon('mutate'));
    $('#search .i').append(svgIcon('search')); $('#searchClear').append(svgIcon('close', 12)); set('#btnTheme', 'theme'); set('#btnHelp', 'help'); set('#btnShare', 'link'); $('#btnExport .i').append(svgIcon('download'));
    set('#btnCompare', 'compare'); set('#btnFull', 'focus'); set('#btnZoomOut', 'zoomout'); set('#btnZoomIn', 'zoomin'); set('#btnZoom1', 'zoom1');
    set('#btnAddFx', 'plus'); $('.drop-ico').append(svgIcon('upload'));
    $$('.tabs .tab').forEach((t) => { const up = svgIcon('chevup', 18); up.classList.add('up'); t.prepend(h('span.tab-i', null, svgIcon(t.dataset.icon, 18), up)); });
    set('#stackIcon', 'layers');
    $('#btnUndo').onclick = () => App.undo(); $('#btnRedo').onclick = () => App.redo();
    $('#btnRandom').onclick = () => App.randomize(App.randScope);
    $('#btnMutate').onclick = () => App.mutate();
    $('#btnRandomMenu').onclick = (e) => this.randomMenu(e.currentTarget);
    // clicking, tabbing or typing into the field all open its results
    const find = () => { if (!this._find) this.cmdk(); };
    $('#searchInput').addEventListener('focus', find); $('#searchInput').addEventListener('input', find); $('#search').addEventListener('click', find);
    $('#btnTheme').onclick = (e) => this.themeMenu(e.currentTarget);
    $('#btnHelp').onclick = () => Help.open();
    $('#btnBrand').onclick = () => Welcome.open();
    // right-click in the settings panel: actions for the selected effect. Elsewhere in the panels, no browser menu
    // (text fields keep theirs, so copy/paste still works there).
    const pt = (e) => ({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }) });
    $('#inspector').addEventListener('contextmenu', (e) => { if (e.defaultPrevented || e.target.closest('input, textarea')) return; const L = App.selected(); if (!L) return; e.preventDefault(); this.layerMenu(pt(e), L); });
    $$('.panel').forEach((el) => el.addEventListener('contextmenu', (e) => { if (!e.defaultPrevented && !e.target.closest('input, textarea')) e.preventDefault(); }));
    $('#btnShare').onclick = () => App.shareLink();
    $('#btnExport').onclick = () => Export.open();
    $('#btnCompare').onclick = () => App.toggleCompare();
    $('#btnFull').onclick = () => App.toggleFocus();
    $('#btnZoomIn').onclick = () => App.zoomStep(1); $('#btnZoomOut').onclick = () => App.zoomStep(-1);
    $('#zoomVal').onclick = () => App.fit(); $('#btnZoom1').onclick = () => App.zoom100();
    $('#btnAddFx').onclick = () => { this.tab('effects'); if (innerWidth <= 900) this.mobile('effects'); };
    $('#chipSize').onclick = (e) => this.canvasSizeMenu(e.currentTarget);
    // the tab you are already in takes you back to the top of its list, and says so when you hover it
    $$('.tabs .tab').forEach((t) => {
      const body = this.tabBody(t.dataset.tab), tip = t.dataset.tip;
      t.onclick = () => { if (t.classList.contains('active')) glideTop(body); else this.tab(t.dataset.tab); };
      const note = () => {
        const far = t.classList.contains('active') && body.scrollTop > 120;
        if (far === t.classList.contains('far')) return;
        t.classList.toggle('far', far); t.dataset.tip = far ? 'Back to top' : tip;
      };
      body.addEventListener('scroll', note, { passive: true }); t.addEventListener('pointerenter', note);
    });
    $$('#mobileNav button').forEach((b) => (b.onclick = () => this.mobile(b.dataset.m, true)));
    this.sheetGrips();
    if (innerWidth <= 900) setTimeout(() => this.mobile('start'), 350);   // phones open on Templates, with the picture fitted above
    $$('#modeSeg button').forEach((b) => (b.onclick = () => App.setMode(b.dataset.mode)));
    // timeline
    $('#tlSpeed').onclick = (e) => {
      const cur = App.doc.anim.tempo || 1;
      menu(e.currentTarget, [{ h: 'Motion speed' }, ...[0.05, 0.1, 0.2, 0.25, 0.33, 0.5, 0.75, 1, 1.5, 2, 3].map((v) => ({ l: v + '×', on: Math.abs(v - cur) < 1e-3, d: v < 0.2 ? 'Glacial' : v < 0.5 ? 'Very slow' : v < 1 ? 'Slow' : v === 1 ? 'Normal' : 'Fast', do: () => { App.doc.anim.tempo = v; App.change(); this.updateTimeline(); } }))]);
    };
    $('#btnPlay').onclick = () => App.setPlaying(!App.playing);
    $('#tlLoop').addEventListener('change', (e) => { App.doc.anim.loop = clamp(+e.target.value || 4, 0.5, 60); e.target.value = App.doc.anim.loop; App.time %= App.doc.anim.loop; App.change(); });
    $('#tlLoop').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
    const tr = $('#tlTrack');
    tr.addEventListener('pointerdown', (e) => {
      capturePointer(tr, e); App.scrubbing = true;
      const mv = (ev) => { const r = tr.getBoundingClientRect(); App.time = clamp((ev.clientX - r.left) / r.width, 0, 0.9999) * App.doc.anim.loop; App.dirty = true; };
      mv(e); tr.onpointermove = mv;
      tr.onpointerup = () => { tr.onpointermove = null; App.scrubbing = false; };
    });
    this.templates(); this.looks(); this.effects(); this.sources();
    this.tab(store.get('tab', 'start'));
    this.syncMode();
    // accessible names for icon-only buttons
    $$('button[data-tip]').forEach((b) => { if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.dataset.tip); });
    this.ready = true;
    this.updateHistory();
  },
  // the split button shows what Randomize will change; picking from the menu re-rolls that and makes it the button's choice
  setRandScope(sc) {
    const S = { all: ['All', 'Randomize everything: effects and colors (your image is kept)'], dice: ['Dice', 'Roll the dice: a new source, effects, colors and settings, all at once'], effects: ['Effects', 'Randomize the effect stack only'], colors: ['Colors', 'Randomize palettes and colors only'], params: ['Settings', 'Randomize settings only'], layer: ['Layer', 'Randomize the selected layer only'], source: ['Generator', 'Randomize the generated source only'] };
    const v = S[sc] ? sc : 'all'; App.randScope = v; store.set('randScope', v);
    $('#randScope').textContent = S[v][0]; $('#btnRandom').dataset.tip = S[v][1];
    $('#randSplit').classList.toggle('scoped', v !== 'all');
  },
  randomMenu(anchor) {
    const media = App.media && App.doc.source.kind === 'media';
    const K = (o) => ({ ...o, keep: true });
    const NAMES = { all: 'Everything', dice: 'Roll the dice', effects: 'Effects only', colors: 'Colors only', params: 'Settings only', layer: 'Selected layer', source: 'Generator only' };
    const pick = (sc) => () => { this.setRandScope(sc); App.randomize(sc); $$('.menu-item').forEach((b) => { const l = b.querySelector('.menu-l, b, span')?.textContent || b.textContent; if (Object.values(NAMES).some((x) => l.startsWith(x))) b.classList.toggle('on', l.startsWith(NAMES[sc])); }); };
    menu(anchor, [
      { h: 'What should Randomize change?' },
      K({ l: 'Everything', icon: 'dice', d: media ? 'New effects and colors. Your image stays.' : 'New generator, effects and colors', do: pick('all'), on: App.randScope === 'all' }),
      K({ l: 'Roll the dice', icon: 'dice', d: 'Absolutely everything: a new generated source too (your photo stays loaded)', do: pick('dice'), on: App.randScope === 'dice' }),
      K({ l: 'Effects only', icon: 'layers', d: 'A new effect stack. Same source and image.', do: pick('effects'), on: App.randScope === 'effects' }),
      K({ l: 'Colors only', icon: 'palette', d: 'New palettes and colors. Same effects.', do: pick('colors'), on: App.randScope === 'colors' }),
      K({ l: 'Settings only', icon: 'sliders', d: 'Same effects and colors, new settings', do: pick('params'), on: App.randScope === 'params' }),
      K({ l: 'Selected layer', icon: 'adjust', k: '⇧R', d: 'Only what is selected in the stack', do: pick('layer'), on: App.randScope === 'layer' }),
      K({ l: 'Generator only', icon: 'cube', d: 'Swap in a random generated source', do: pick('source'), on: App.randScope === 'source' }),
      '-',
      K({ l: 'Random template', icon: 'sparkle', d: 'A curated, finished scene', do: () => App.applyTemplate(R.pick(TEMPLATES)) }),
      K({ l: 'Random look', icon: 'star', d: 'A curated effect recipe', do: () => App.applyLook(R.pick(LOOKS)) }),
      K({ l: 'Mutate a little', icon: 'mutate', k: 'M', d: 'Nudge every setting slightly', do: () => App.mutate() }),
    ]);
  },
  syncMode() {
    const pro = App.mode === 'pro';
    document.documentElement.classList.toggle('mode-simple', !pro);
    const seg = $('#modeSeg'), ind = $('.seg-ind', seg);
    $$('button', seg).forEach((b) => { const on = b.dataset.mode === App.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    const place = (anim) => { const b = $('button.on', seg); if (!b?.offsetWidth) return; ind.classList.toggle('noanim', !anim); ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; ind.style.opacity = 1; };
    if (!this._segRO) (this._segRO = new ResizeObserver(() => place(false))).observe(seg); else place(true);
    this.effectsIntro?.();
  },
  tabBody(name) { const id = { start: '#tabStart', looks: '#tabLooks', effects: '#tabEffects', sources: '#tabSources' }[name]; return id ? $(id) : null; },
  tab(name) {
    if (!['start', 'looks', 'effects', 'sources'].includes(name)) name = 'start';
    $$('.tabs .tab').forEach((t) => { t.classList.toggle('active', t.dataset.tab === name); t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
    $('#tabStart').hidden = name !== 'start'; $('#tabLooks').hidden = name !== 'looks'; $('#tabEffects').hidden = name !== 'effects'; $('#tabSources').hidden = name !== 'sources';
    store.set('tab', name);
    const tabs = $('.tabs'), act = $(`.tabs .tab[data-tab="${name}"]`);
    let ind = $('.tab-ind', tabs); if (!ind) { ind = h('span.tab-ind'); tabs.append(ind); }
    this._placeTab = () => { const a = $('.tabs .tab.active') || act; ind.style.width = a.offsetWidth + 'px'; ind.style.transform = `translateX(${a.offsetLeft}px)`; };
    requestAnimationFrame(this._placeTab);
    if (!this._tabRO) { this._tabRO = new ResizeObserver(() => { ind.classList.add('noanim'); this._placeTab(); requestAnimationFrame(() => ind.classList.remove('noanim')); }); this._tabRO.observe(tabs); }
    Thumbs.invalidate();
  },
  // ---------- mobile bottom sheet ----------
  // One fixed-size sheet that slides as a single GPU layer (no re-layout while dragging). It rests at two heights
  // (Medium, Tall) or closed; a flick goes to the next one. The canvas refits to the space above it every frame.
  sheet: { y: 0, panel: null, anim: 0 },
  sheetMetrics() {
    const top = $('.topbar').getBoundingClientRect().bottom, nav = $('#mobileNav').getBoundingClientRect().height;
    const avail = innerHeight - top - nav;
    const tall = Math.max(200, Math.round(avail - 110));            // always leaves a strip of canvas and the grip on screen
    const medium = Math.round(clamp(avail * 0.52, 220, tall));
    return { nav, tall, medium, max: tall };
  },
  sheetSet(y, rest) {
    const S = this.sheet, P = S.panel; if (!P) return;
    const M = this.sheetMetrics();
    S.y = y;
    document.documentElement.style.setProperty('--sheet-max', M.max + 'px');
    P.style.transform = `translate3d(0, ${Math.max(0, M.max - y)}px, 0)`;
    if (rest) P.style.paddingBottom = Math.max(0, M.max - y) + 'px';     // at rest only: lets the content scroll to its true end
    App.sheetTop = y > 0 ? innerHeight - M.nav - Math.max(0, y) : null;
    if (App.view.fit) App.fit();
  },
  sheetTo(target, done) {
    const S = this.sheet; cancelAnimationFrame(S.anim);
    const P = S.panel; if (P) P.style.paddingBottom = '0px';
    let y = S.y, v = S.v || 0, last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      // a critically damped spring: fast, no overshoot, follows on from the finger's speed
      const k = 380, c = 2 * Math.sqrt(k); const a = -k * (y - target) - c * v; v += a * dt; y += v * dt;
      if (Math.abs(y - target) < 0.5 && Math.abs(v) < 20) { S.v = 0; this.sheetSet(target, true); done && done(); return; }
      this.sheetSet(y, false); S.anim = requestAnimationFrame(step);
    };
    S.anim = requestAnimationFrame(step);
  },
  sheetOpen(panel) {
    const S = this.sheet, M = this.sheetMetrics();
    if (S.panel && S.panel !== panel) { S.panel.classList.remove('m-open'); S.panel.style.transform = ''; S.panel.style.paddingBottom = ''; }
    const fresh = S.panel !== panel || S.y <= 0;
    S.panel = panel; panel.classList.add('m-open');
    if (fresh) { S.y = 0; S.v = 0; this.sheetSet(0, false); }
    const want = store.get('sheetDetent', 'medium') === 'tall' ? M.tall : M.medium;
    this.sheetTo(fresh ? want : S.y);
  },
  sheetClose(after) {
    const S = this.sheet; if (!S.panel) return after && after();
    const P = S.panel;
    this.sheetTo(0, () => { P.classList.remove('m-open'); P.style.transform = ''; P.style.paddingBottom = ''; S.panel = null; App.sheetTop = null; if (App.view.fit) App.fit(); after && after(); });
  },
  sheetGrips() {
    const isPhone = () => innerWidth <= 900;
    for (const panel of [$('#panelLeft'), $('#panelRight')]) {
      const grip = h('div.sheet-grip', { 'aria-label': 'Drag to resize, swipe down to close' }, h('span'));
      panel.prepend(grip);
      const head = [grip, panel.querySelector('.tabs, .stack-head')].filter(Boolean);
      let d = null;
      const down = (e) => { if (!isPhone() || this.sheet.panel !== panel) return; cancelAnimationFrame(this.sheet.anim); d = { y0: e.clientY, s0: this.sheet.y, moving: e.currentTarget === grip, samples: [[performance.now(), e.clientY]], id: e.pointerId, el: e.currentTarget }; if (d.moving) capturePointer(d.el, e); };
      const move = (e) => {
        if (!d) return;
        const dy = e.clientY - d.y0;
        if (!d.moving) { if (Math.abs(dy) < 8) return; d.moving = true; capturePointer(d.el, e); }
        e.preventDefault();
        const M = this.sheetMetrics(); let y = d.s0 - dy;
        if (y > M.max) y = M.max + (y - M.max) * 0.25;                     // a little resistance past the top
        this.sheetSet(Math.max(0, y), false);
        d.samples.push([performance.now(), e.clientY]); if (d.samples.length > 5) d.samples.shift();
      };
      const up = () => {
        if (!d) return; const was = d; d = null; if (!was.moving) return;
        const [t0, y0] = was.samples[0], [t1, y1] = was.samples[was.samples.length - 1];
        const vy = t1 > t0 ? (y1 - y0) / (t1 - t0) * 1000 : 0;          // px/s, positive = downward
        this.sheet.v = -vy;
        const M = this.sheetMetrics(), proj = this.sheet.y - vy * 0.18;  // where a flick would carry it
        const stops = [0, M.medium, M.tall];
        const to = stops.reduce((a, b) => (Math.abs(b - proj) < Math.abs(a - proj) ? b : a));
        if (to === 0) { this.closeMobile(); return; }
        store.set('sheetDetent', to === M.tall ? 'tall' : 'medium');
        this.sheetTo(to);
      };
      for (const el of head) {
        el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
        el.addEventListener('click', (e) => { if (el._dragged) { e.stopPropagation(); e.preventDefault(); el._dragged = false; } }, true);
        el.addEventListener('pointermove', () => { if (d && d.moving) el._dragged = true; });
      }
    }
    addEventListener('resize', () => { if (this.sheet.panel && isPhone()) { const M = this.sheetMetrics(); this.sheetSet(Math.min(this.sheet.y, M.max), true); } });
  },
  closeMobile() {
    $$('#mobileNav button').forEach((b) => b.classList.remove('on'));
    this._m = null; this.sheetClose();
  },
  refitSoon() { clearTimeout(this._rf); this._rf = setTimeout(() => { if (App.view.fit) App.fit(); }, 280); },
  // only the bottom bar toggles; everything else (picking a layer, adding an effect) just opens the right panel
  mobile(m, toggle = false) {
    const L = $('#panelLeft'), Rt = $('#panelRight');
    if (m === 'export') return Export.open();
    if (this._m === m && this.sheet.panel) {
      if (!toggle) return;
      const body = this.tabBody(m);      // like phone apps: the first tap goes back to the top, the next one closes
      if (body && body.scrollTop > 120) glideTop(body); else this.closeMobile();
      return;
    }
    this._m = m;
    $$('#mobileNav button').forEach((b) => b.classList.remove('on'));
    $(`#mobileNav [data-m="${m}"]`)?.classList.add('on');
    if (m === 'stack') this.sheetOpen(Rt); else { this.tab(m); this.sheetOpen(L); }
  },
  intro(html) { return h('div.tab-intro', { html }); },

  // filter chips fold to one row with a "N more" toggle at the end; the selected chip always stays in view
  foldChips(chips, key) {
    const more = h('button.chip-btn.chip-more', { onclick: () => { this[key] = !this[key]; fit(); } });
    chips.append(more);
    const fit = () => {
      const all = [...chips.children].filter((c) => c !== more);
      all.forEach((c) => (c.hidden = false)); more.hidden = false;
      if (this[key]) { more.replaceChildren(h('span', { text: 'Less' }), svgIcon('chevup', 12)); return; }
      more.hidden = true;
      if (!all.length || !chips.offsetWidth || all.every((c) => c.offsetTop === all[0].offsetTop)) return;
      more.hidden = false;
      const top = all[0].offsetTop, keep = (c) => c === all[0] || c.classList.contains('on');
      let hidden = 0;
      const label = () => more.replaceChildren(h('span', { text: `${hidden} more` }), svgIcon('chevdown', 12));
      for (let i = all.length - 1; i > 0; i--) {
        label();
        if (more.offsetTop === top && all.every((c) => c.hidden || c.offsetTop === top)) break;
        if (!keep(all[i])) { all[i].hidden = true; hidden++; }
      }
      label();
    };
    chips.fit = fit;
    new ResizeObserver(() => requestAnimationFrame(fit)).observe(chips);
    return chips;
  },
  // ---------- TEMPLATES ----------
  templates() {
    const root = $('#tabStart'); root.innerHTML = '';
    let group = this._tplGroup || 'All';
    const chips = h('div.chips');
    const list = h('div');
    // categories say what a template is; its badge says how it behaves (Interactive / Animated), so no separate filter is needed
    if (group === 'web' || group === 'Interactive') group = 'Web & UI';
    const groups = ['All', 'Popular', ...TEMPLATE_GROUPS];
    chips.append(...groups.map((g) => h('button.chip-btn', { text: g, class: g === group ? 'on' : '', onclick: (e) => { group = g; this._tplGroup = g; $$('.chip-btn', chips).forEach((c) => c.classList.toggle('on', c === e.currentTarget)); draw(); } })));
    this.foldChips(chips, '_tplChipsOpen');
    const card = (t, big) => {
      const usesImg = t.src === 'image', live = tplInteractive(t), moves = !live && tplAnimated(t);
      return h('button.card', { class: (App.currentTemplate === t.id ? 'on ' : '') + (big ? 'big' : ''), 'data-tpl': t.id, 'data-tip': t.d, onclick: () => App.applyTemplate(t), oncontextmenu: (e) => { e.preventDefault(); ptMenu(e, [{ h: t.n },
        { l: 'Apply template', icon: 'check', d: 'Source, effects and canvas', do: () => App.applyTemplate(t) },
        { l: 'Use its effects only', icon: 'layers', d: 'Keep your current source', do: () => App.applyLook({ id: null, layers: templateDoc(t).layers }) },
        { l: 'Add its effects on top', icon: 'plus', d: 'Merge into your stack', do: () => App.mergeLayers(templateDoc(t).layers) }]); } },
        h('div.card-thumb.loading', null, thumbCanvas(big ? 400 : 192, big ? 220 : 120, () => templateDoc(t)),
          h('span.badges', null,
            // one icon chip says where the picture comes from; one text badge says how it behaves
            h('span.badge.src', { 'data-tip': usesImg ? 'Uses your image (or the sample photo)' : 'Generated: no image needed' }, svgIcon(usesImg ? 'image' : 'sparkle', 12)),
            live ? h('span.badge.live', { text: 'Interactive', 'data-tip': 'Reacts to the cursor, clicks or scroll. Try it on the canvas, then export it as a Web embed.' }) : moves ? h('span.badge.anim', { text: 'Animated', 'data-tip': 'Moves on its own in a seamless loop.' }) : null),
          big ? h('span.badge.hot', { text: 'Most popular' }) : null),
        h('div.card-meta', null, h('span.card-name', { text: t.n }), h('span.card-desc', { text: t.d })));
    };
    // each group is its own band: a sticky header (so you always know where you are while scrolling) over its cards
    const section = (title, items, sub) => {
      if (!items.length) return;
      const g = h('div.cards'); items.forEach((t, i) => g.append(card(t, title === 'Popular' && i === 0)));
      list.append(groupCard(GROUP_ICON[title] || 'sparkle', title, { n: items.length, sub }, g));
    };
    const draw = () => {
      list.innerHTML = '';
      const pop = TEMPLATES.filter((t) => t.pop).sort((a, b) => a.pop - b.pop);
      if (group === 'All') { section('Popular', pop, 'The classics, tuned'); for (const g of TEMPLATE_GROUPS) section(g, TEMPLATES.filter((t) => t.g === g), null); }
      else if (group === 'Popular') section('Popular', pop, 'The classics, tuned');
      else section(group, TEMPLATES.filter((t) => t.g === group));
      Thumbs.invalidate();
    };
    root.append(
      this.intro('<b>Templates</b> are finished scenes. Pick one, then swap in your own image or change anything you like.'),
      h('div.tpl-tools', null,
        h('button.btn.sm', { 'data-tip': 'Open an image or video from your computer (or just drop one anywhere)', onclick: () => $('#fileInput').click() }, svgIcon('upload'), 'Upload'),
        h('button.btn.sm', { 'data-tip': 'Load a built-in sample photo. Click again for the next one.', onclick: () => App.loadSample() }, svgIcon('image'), 'Sample'),
        h('button.btn.sm', { 'data-tip': 'Apply a random template', onclick: () => App.applyTemplate(R.pick(TEMPLATES)) }, svgIcon('dice'), 'Shuffle')),
      this.liveBanner(() => { group = 'Web & UI'; this._tplGroup = group; $$('.chip-btn', chips).forEach((c) => c.classList.toggle('on', c.textContent === group)); chips.fit(); draw(); root.scrollTop = 0; }),
      chips, list);
    draw();
  },
  // the doorway to interactive web effects: a little live demo that follows the cursor
  liveBanner(go) {
    const n = TEMPLATES.filter((t) => t.g === 'Web & UI').length;
    const b = h('button.live-banner', { onclick: go, 'data-tip': `${n} interactive and animated templates for websites: hero backgrounds, glass, ribbons, glows and cursor effects. Most react to the cursor or scroll; export any of them as a live web embed.` },
      h('span.lb-orb'),
      h('span.lb-t', null, h('b', { text: 'Made for web' }), h('small', { text: 'Interactive embeds for any site' })),
      svgIcon('chevright'));
    b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%'); b.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%'); });
    return b;
  },
  markTemplate(id) { $$('#tabStart .card').forEach((c) => c.classList.toggle('on', c.dataset.tpl === id)); },

  // ---------- LOOKS ----------
  looks() {
    const root = $('#tabLooks'); root.innerHTML = '';
    let group = this._lookGroup || 'All', q = '';
    const mine = () => store.get('myLooks', []);
    const search = h('input', { placeholder: 'Search looks…', oninput: (e) => { q = e.target.value.toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() });
    const chips = h('div.chips');
    const box = h('div');
    const groups = ['All', ...(mine().length ? ['Mine'] : []), ...LOOK_GROUPS];
    chips.append(...groups.map((g) => h('button.chip-btn', { text: g, class: g === group ? 'on' : '', onclick: (e) => { group = g; this._lookGroup = g; $$('.chip-btn', chips).forEach((c) => c.classList.toggle('on', c === e.currentTarget)); draw(); } })));
    this.foldChips(chips, '_lookChipsOpen');
    const draw = () => {
      box.innerHTML = '';
      const all = [...mine(), ...LOOKS], grids = {};
      const list = all.filter((l) => (group === 'All' || l.g === group) && (!q || (l.n + ' ' + l.g + ' ' + l.layers.map((x) => EFFECTS[x.type]?.name).join(' ')).toLowerCase().includes(q)));
      for (const look of list) {
        const th = h('div.card-thumb.loading', null, thumbCanvas(192, 120, () => docWith(look.layers.map((l) => makeLayer(l.type, l.p, { opacity: l.opacity ?? 1, blend: l.blend || 'normal', mods: l.mods || {} })))));
        const card = h('button.card', { class: App.currentLook === look.id ? 'on' : '', 'data-look': look.id, onclick: () => App.applyLook(look), oncontextmenu: (e) => { e.preventDefault(); ptMenu(e, [{ h: look.n },
          { l: 'Apply look', icon: 'check', d: 'Replaces your effect stack', do: () => App.applyLook(look) },
          { l: 'Add on top of my stack', icon: 'plus', d: 'Keeps the effects you have', do: () => App.mergeLayers(look.layers.map((l) => makeLayer(l.type, clone(l.p), { opacity: l.opacity ?? 1, blend: l.blend || 'normal', mods: clone(l.mods || {}) }))) },
          ...(look.g === 'Mine' ? ['-', { l: 'Delete look', icon: 'trash', do: () => { store.set('myLooks', mine().filter((m) => m.id !== look.id)); this.looks(); } }] : [])]); } }, th,
          h('div.card-meta', null, h('span.card-name', { text: look.n }), h('span.card-sub', { text: (EFFECTS[look.layers[0]?.type]?.name || '') + (look.layers.length > 1 ? ` +${look.layers.length - 1}` : ''), 'data-tip': look.layers.map((l) => EFFECTS[l.type]?.name).join(' + ') })));
        if (look.g === 'Mine') card.append(h('span.card-x', { 'data-tip': 'Delete look', onclick: (e) => { e.stopPropagation(); store.set('myLooks', mine().filter((m) => m.id !== look.id)); this.looks(); } }, svgIcon('close', 12)));
        (grids[look.g] ||= []).push(card);
      }
      for (const g in grids) box.append(groupCard(GROUP_ICON[g] || 'star', g === 'Mine' ? 'My looks' : g, { n: grids[g].length }, h('div.cards', null, grids[g])));
      if (!list.length) box.append(h('div.hint.none', { text: 'No looks match.' }));
      Thumbs.invalidate();
    };
    root.append(
      this.intro('<b>Looks</b> are ready-made mixes of effects. Picking one <b>replaces your effects</b> and keeps your image.'),
      h('div.search', null, svgIcon('search'), search),
      chips,
      h('div.btn-row.lib-actions', null,
        h('button.btn.sm', { 'data-tip': 'Save your current effect stack as a reusable look', onclick: (e) => this.saveLook(e.currentTarget) }, svgIcon('save'), 'Save current'),
        h('button.btn.sm', { 'data-tip': 'Apply a random curated look', onclick: () => App.applyLook(R.pick(LOOKS)) }, svgIcon('dice'), 'Random look')),
      box);
    draw();
  },
  markLook(id) { $$('#tabLooks .card').forEach((c) => c.classList.toggle('on', c.dataset.look === id)); },
  saveLook(anchor) {
    const inp = h('input.txt', { placeholder: 'Name this look', value: `My look ${store.get('myLooks', []).length + 1}`, onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') save(); } });
    const save = () => {
      const looks = store.get('myLooks', []);
      looks.unshift({ id: 'my' + uid(), n: inp.value.trim() || 'Untitled look', g: 'Mine', layers: App.doc.layers.map((l) => ({ type: l.type, p: clone(l.p), opacity: l.opacity, blend: l.blend, mods: clone(l.mods), mask: clone(l.mask), spots: clone(l.spots) })) });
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
    const intro = h('div.tab-intro');
    this.effectsIntro = () => { intro.innerHTML = App.mode === 'pro'
      ? '<b>Effects</b> are the building blocks. Click one to <b>add it to your stack</b>.'
      : '<b>Effects</b> are the building blocks. In Simple mode, clicking one <b>swaps the effect you have</b>. Switch to <b>Pro</b> to stack several.'; };
    this.effectsIntro();
    const draw = () => {
      list.innerHTML = '';
      for (const cat of CATEGORIES) {
        const fx = Object.values(EFFECTS).filter((e) => e.cat === cat && (!q || (e.name + ' ' + e.desc + ' ' + cat + ' ' + (CAT_LABEL[cat] || '')).toLowerCase().includes(q))).sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0));
        if (!fx.length) continue;
        if (cat === 'Blend') { list.append(this.blendSection()); continue; }
        const box = h('div.fx-list');
        for (const e of fx) {
          box.append(h('button.fx-item', { 'data-fx': e.id, onclick: () => App.pickEffect(e.id), oncontextmenu: (ev) => { ev.preventDefault(); this.effectMenu(ev, e); }, 'data-tip': (e.cpu ? 'Runs on the CPU, so it is slower on big canvases. ' : '') + (App.mode === 'pro' ? 'Click to add to the stack' : 'Click to apply') },
            h('div.t', null, thumbCanvas(128, 84, () => docWith([makeLayer(e.id)]))),
            h('div', null, h('div.n', null, e.name, e.point ? h('span.tag.int', { text: 'Drag on canvas', 'data-tip': 'Has a handle you can drag directly on the canvas' }) : null, h('span.tag.on', { text: 'In stack' })), h('div.d', { text: e.desc })),
            h('span.add', null, svgIcon('plus', 14)),
            h('span.rm', { 'data-tip': 'Remove from stack', onclick: (ev) => { ev.stopPropagation(); const L = App.doc.layers.find((l) => l.type === e.id); if (L) App.removeLayer(L.id); } }, svgIcon('close', 13))));
        }
        list.append(groupCard(CAT_ICON[cat] || 'sparkle', CAT_LABEL[cat] || cat, { n: fx.length, tip: CAT_DESC[cat] }, box));
      }
      if (!list.children.length) list.append(h('div.hint.none', { text: 'No effects match.' }));
      Thumbs.invalidate();
      this.markEffects();
    };
    root.append(intro, h('div.search', null, svgIcon('search'), h('input', { placeholder: `Search ${Object.keys(EFFECTS).length} effects…`, oninput: (e) => { q = e.target.value.toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() })), list);
    draw();
  },

  // ---------- SOURCES ----------
  sources() {
    const root = $('#tabSources'); root.innerHTML = '';
    const m = App.media;
    const sec1 = groupCard('image', 'Your media');
    if (m && App.doc?.source.kind === 'media') sec1.append(this.mediaCard());
    else if (m) sec1.append(h('button.media-card', { style: { width: '100%' }, onclick: () => { App.doc.source.kind = 'media'; App.change({ stack: true, inspector: true, source: true, size: true }); this.sources(); } }, h('div.th', { style: { backgroundImage: `url(${mediaThumb(m)})` } }), h('div.info', null, h('div.nm', { text: mediaName(m.name) }), h('div.mt', { text: 'Click to use again' }))));
    sec1.append(h('div.dropzone', { style: { marginTop: m ? '8px' : '0' }, onclick: () => $('#fileInput').click() }, svgIcon('upload'), h('div.t1', { text: 'Drop, paste or browse' }), h('div.t2', { text: 'PNG · JPG · WebP · GIF · MP4 · WebM · MOV · GLB · OBJ · STL' })));
    sec1.append(h('div.btn-row', { style: { marginTop: '8px' } },
      h('button.btn.sm', { onclick: () => App.startWebcam() }, svgIcon('camera'), 'Webcam'),
      h('button.btn.sm', { 'data-tip': 'Load a .glb, .obj or .stl model (or drop one anywhere)', onclick: () => $('#modelInput').click() }, svgIcon('cube'), '3D model'),
      h('button.btn.sm', { onclick: async () => { try { const items = await navigator.clipboard.read(); for (const it of items) { const t = it.types.find((x) => x.startsWith('image/')); if (t) { App.loadFile(new File([await it.getType(t)], 'Pasted image', { type: t })); return; } } toast('No image on the clipboard', 'info'); } catch { toast('Press ⌘V to paste an image', 'info'); } } }, svgIcon('clipboard'), 'Paste')));
    const sampleSec = groupCard('folder', 'Sample images', { n: SAMPLE_IMAGES.length }, h('div.cards', null, SAMPLE_IMAGES.map((smp) => h('button.card', { 'data-tip': 'Use this sample photo', onclick: () => App.loadSample(smp.id) }, h('div.card-thumb', { style: { backgroundImage: `url(${smp.src})` } }), h('div.card-meta', null, h('span.card-name', { text: smp.name }), h('span.card-sub', { text: 'Sample photo' }))))));
    const grid = h('div.gen-grid');
    for (const g of Object.values(GENS)) {
      const on = App.doc?.source.kind === 'gen' && App.doc.source.gen === g.id;
      const onPhoto = App.media && App.doc?.source.kind === 'media', layerable = g.id !== 'solid' && g.id !== 'model' && (App.media || !on);
      grid.append(h('button.card', { class: on ? 'on' : '', 'data-tip': g.desc, onclick: () => { App.setGen(g.id); this.sources(); }, oncontextmenu: (e) => { e.preventDefault(); ptMenu(e, [{ h: g.name },
        { l: 'Use generator', icon: 'check', do: () => { App.setGen(g.id); this.sources(); } },
        { l: 'Use with random settings', icon: 'dice', do: () => { App.setGen(g.id); App.randomize('source'); this.sources(); } },
        ...(g.id !== 'solid' && g.id !== 'model' ? ['-', { l: 'Layer over my base', icon: 'layers', d: 'Keeps your current Base and blends this on top', do: () => this.layerGen(g.id) }] : [])]); } },
        h('div.card-thumb.loading', null, thumbCanvas(120, 120, () => ({ ...App.doc, source: { kind: 'gen', gen: g.id, genP: paramDefaults(g), mods: {}, seed: 0, transform: App.doc.source.transform }, adjust: paramDefaults(ADJUST_DEF), layers: [] })),
          // hover hints sit inside the image box so they cover it exactly
          layerable ? [h('span.card-hint.hint-layer', null, h('span', { text: 'Blend over' }), h('span', { text: onPhoto ? 'your photo' : 'your base' })), h('span.card-hint.hint-replace', { text: onPhoto ? 'Replaces image' : 'Replaces base' })] : null),
        h('div.card-meta', null, h('span.card-name', { text: g.name })),
        layerable ? [
          h('span.card-layer', { role: 'button', tabindex: 0, onclick: (e) => { e.stopPropagation(); this.layerGen(g.id); }, onkeydown: (e) => { if (e.key === 'Enter') { e.stopPropagation(); this.layerGen(g.id); } } }, svgIcon('plus', 12), h('span.cl-t', { text: 'Layer' })),
] : null));
    }
    root.append(this.intro('<b>Source</b> is what goes into the effects: an image, a video, your webcam, or a <b>generator</b> that makes art from nothing.'),
      sec1, sampleSec, groupCard('cube', 'Generators', { n: Object.keys(GENS).length }, h('div.hint.lead', { html: 'No image needed. Most generators animate in a seamless loop.' + (App.media ? ' <b>Have a photo?</b> Hover a generator and click <b>＋ Layer</b> to blend it over your photo instead of replacing it.' : '') }), grid));
    Thumbs.invalidate();
  },
  mediaCard() {
    const m = App.media;
    const kind = { image: 'Image', frames: `GIF · ${m.frames?.length} frames`, video: 'Video', webcam: 'Live camera' }[m.kind];
    return h('div.media-card', null, h('div.th', { style: { backgroundImage: `url(${mediaThumb(m)})` } }),
      h('div.info', null, h('div.nm', { text: mediaName(m.name) }), h('div.mt', { text: `${kind} · ${m.w}×${m.h}` })),
      h('button.ib.sm', { 'data-tip': 'Replace', onclick: () => $('#fileInput').click() }, svgIcon('upload')),
      h('button.ib.sm', { 'data-tip': 'Remove', onclick: () => App.clearMedia() }, svgIcon('trash')));
  },

  effectMenu(ev, e) {
    const L = App.doc.layers.find((l) => l.type === e.id), cur = App.selected();
    const items = [{ h: e.name }];
    if (L) items.push({ l: 'Select in stack', icon: 'focus', do: () => App.select(L.id) },
      { l: 'Move to top', icon: 'layers', d: 'Applied last, over everything', do: () => { App.moveLayer(L.id, App.doc.layers.length - 1); App.select(L.id); } },
      '-', { l: 'Remove from stack', icon: 'trash', do: () => App.removeLayer(L.id) });
    else {
      items.push({ l: 'Add on top of stack', icon: 'plus', do: () => App.addLayer(e.id, {}, { index: App.doc.layers.length }) });
      if (cur && cur.type) items.push({ l: `Replace ${EFFECTS[cur.type].name}`, icon: 'swap', d: 'Swap the selected effect for this one', do: () => App.replaceLayer(cur.id, e.id) });
      items.push({ l: 'Add with random settings', icon: 'dice', do: () => { const N = App.addLayer(e.id); N.p = randomLayerParams(e, N.p, rng((Math.random() * 1e9) | 0), 'full'); App.change({ inspector: true }); } });
    }
    ptMenu(ev, items);
  },
  // scroll preview: the editor has no page to scroll, so scroll-driven scenes get a slider on the canvas
  scrollSim() {
    const el = $('#vpScroll'); if (!el) return;
    const d = App.doc, uses = (o) => o?.ix && Object.values(o.ix).some((m) => m?.on && m.src === 'scroll');
    const on = uses(d.source) || d.layers.some((L) => L.on && (uses(L) || uses({ ix: L.gix })));
    el.hidden = !on;
    const tr = $('.vs-track', el), th = $('.vs-th', el), fl = $('.vs-fill', el), v = $('.vs-v', el);
    const show = () => { th.style.top = IX.scroll * 100 + '%'; fl.style.height = IX.scroll * 100 + '%'; v.textContent = Math.round(IX.scroll * 100) + '%'; };
    if (!el._wired) {
      el._wired = true;
      const set = (e) => { const r = tr.getBoundingClientRect(); IX.scroll = clamp((e.clientY - r.top) / r.height); show(); App.dirty = true; };
      el.addEventListener('pointerdown', (e) => { e.stopPropagation(); capturePointer(el, e); set(e); el.onpointermove = set; });
      el.addEventListener('pointerup', () => { el.onpointermove = null; });
      el.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); IX.scroll = clamp(IX.scroll + e.deltaY * 0.0015); show(); App.dirty = true; }, { passive: false });
    }
    show();
  },
  // Effects tab, first section: every generator, previewed live as a layer over the current source
  blendSection() {
    const ids = Object.keys(GENS).filter((g) => !['solid', 'model'].includes(g));
    const cur = App.doc?.layers.find((l) => l.type === 'genlayer');
    const sec = groupCard('layers', 'Blend layers', { n: ids.length, tip: CAT_DESC.Blend });
    sec.append(h('div.blend-intro', { html: '<b>Mix a generator into your image.</b> Your picture stays; the generator is laid on top with a blend mode you can change.' }));
    const grid = h('div.blend-grid'), FEW = 6;
    ids.forEach((id, i) => {
      const g = GENS[id];
      const pr = BLEND_PRESETS[id] || {}, mk = () => docWith([makeLayer('genlayer', { gen: id, gp: clone(pr.gp || {}) }, { blend: pr.blend || 'overlay', opacity: pr.opacity ?? 0.85 })]);
      grid.append(h('button.blend-card', { hidden: !this._blendAll && i >= FEW && cur?.p.gen !== id, class: cur?.p.gen === id ? 'on' : '', 'data-gen': id, 'data-tip': `${g.name} over your image · ${g.desc}`, onclick: () => this.layerGen(id) },
        h('div.t.card-thumb.loading', null, thumbCanvas(120, 76, mk)), h('span', { text: g.name })));
    });
    sec.append(grid);
    // two rows first, so the effects themselves are not buried under 29 generators
    const label = h('span'), btn = h('button.btn.sm.block.blend-more', { onclick: () => {
      const root = $('#tabEffects'), y = btn.getBoundingClientRect().top;
      this._blendAll = !this._blendAll;
      $$('.blend-card', grid).forEach((c, i) => (c.hidden = !this._blendAll && i >= FEW && !c.classList.contains('on')));
      show();
      // closing it keeps the button under the pointer instead of throwing you down the list
      if (!this._blendAll) root.scrollTop += btn.getBoundingClientRect().top - y;
    } }, label, svgIcon('chevdown', 14));
    const show = () => { label.textContent = this._blendAll ? 'Show fewer' : `Show all ${ids.length}`; btn.classList.toggle('open', !!this._blendAll); btn.setAttribute('aria-expanded', String(!!this._blendAll)); };
    show(); sec.append(btn);
    return sec;
  },
  // switch the Base back to the loaded image (or video/webcam)
  useMedia() {
    if (!App.media) return;
    App.doc.source.kind = 'media'; App.change({ stack: true, inspector: true, source: true, size: true, now: true }); this.sources();
    toast(`Back to ${mediaName(App.media.name)}`, 'info', 1600);
  },
  // add a Generator Layer over whatever the Base is, photo or generator (Pro mode, so it stacks rather than swaps)
  layerGen(id) {
    if (App.mode !== 'pro') App.setMode('pro');
    const ex = App.doc.layers.find((l) => l.type === 'genlayer');
    const L = ex || App.addLayer('genlayer', {}, { index: App.doc.layers.length });
    const pr = BLEND_PRESETS[id] || {};
    L.p.gen = id; L.p.gp = { ...paramDefaults(GENS[id]), ...clone(pr.gp || {}) }; L.gmods = {}; L.gix = {}; L.blend = pr.blend || 'overlay'; L.opacity = pr.opacity ?? 0.85;
    App.select(L.id); App.change({ stack: true, inspector: true, now: true });
    $$('#tabEffects .blend-card').forEach((c) => c.classList.toggle('on', c.dataset.gen === id));
    toast(`${GENS[id].name} blended over your ${App.doc.source.kind === 'media' ? 'photo' : 'source'}. Change the look with Blend on the right`, 'info', 3200);
    if (innerWidth <= 900) this.mobile('stack');
  },
  markEffects() {
    const have = new Set(App.doc?.layers.map((l) => l.type));
    $$('#tabEffects .fx-item').forEach((b) => { const on = have.has(b.dataset.fx); b.classList.toggle('in-stack', on); b.dataset.tip0 ??= b.dataset.tip; b.dataset.tip = on ? 'Already in your stack. Click to select it.' : b.dataset.tip0; });
  },
  // ---------- STACK ----------
  stack() {
    const root = $('#stack'); if (!root || !App.doc) return;
    this.markEffects(); this.scrollSim();
    root.innerHTML = '';
    const d = App.doc;
    $('#stackCount').textContent = d.layers.length ? `${d.layers.filter((l) => l.on).length}/${d.layers.length}` : ''; $('#stackCount').hidden = !d.layers.length;
    if (!d.layers.length) root.append(h('div.stack-empty', { onclick: () => this.tab('effects'), html: '<b>No effects yet.</b> Pick one in <b>Effects</b>, or start from a <b>Look</b> or <b>Template</b>.' }));
    const rows = [...d.layers].reverse();
    rows.forEach((L) => {
      const def = EFFECTS[L.type];
      const meta = [];
      if (L.opacity < 1) meta.push(Math.round(L.opacity * 100) + '%');
      if (L.blend !== 'normal') meta.push(L.blend.replace(/\b\w/g, (c) => c.toUpperCase()));
      const modded = layerHasMods(L), inter = layerHasIx(L);
      const tipBits = [def.desc];
      if (L.blend !== 'normal') tipBits.push(`Blend: ${L.blend}`);
      if (modded) tipBits.push('∿ Animated by an LFO');
      if (inter) tipBits.push('Reacts to the mouse or scroll');
      if (L.mask?.on) tipBits.push('Masked by brightness');
      const row = h('div.layer', { class: (L.id === App.sel ? 'sel ' : '') + (L.on ? '' : 'off ') + (L.id === App.justAdded ? 'enter' : ''), 'data-id': L.id, onclick: () => App.select(L.id) },
        h('span.grip', { 'data-tip': 'Drag to reorder' }, svgIcon('grip')),
        h('span.l-ico', null, svgIcon(ICONS[def.icon] ? def.icon : CAT_ICON[def.cat])),
        h('span.l-name', { 'data-tip': tipBits.join(' · '), ondblclick: (e) => { e.stopPropagation(); this.rename(e.currentTarget, L); } }, L.name || def.name, def.cpu ? h('small', { text: 'CPU' }) : null),
        h('span.l-meta', { class: modded || inter ? 'mod' : '' }, L.locked ? svgIcon('lock', 11) : null, L.mask?.on ? h('span.pill', { text: 'Mask' }) : null, inter ? svgIcon('cursor', 12) : null, modded ? '∿' : null, meta.length ? h('span.pill', { text: meta.join(' · ') }) : null),
        h('button.l-eye', { 'data-tip': L.on ? 'Hide this effect' : 'Show this effect', 'data-kbd': 'H', onclick: (e) => { e.stopPropagation(); L.on = !L.on; App.change({ stack: true }); } }, svgIcon(L.on ? 'eye' : 'eyeoff')),
        h('button.l-del', { 'data-tip': 'Remove this effect', 'data-kbd': '⌫', onclick: (e) => { e.stopPropagation(); App.removeLayer(L.id); } }, svgIcon('close')));
      row.addEventListener('contextmenu', (e) => { e.preventDefault(); this.layerMenu(row, L); });
      this.dragRow(row, L);
      root.append(row);
    });
    App.justAdded = null;
    root.append(h('div.stack-sep', { 'data-tip': 'Your source and its adjustments. They always come first, before any effect.' }, h('b', { text: 'Base' }), ', always applied first'));
    const adjN = ADJUST_DEF.params.filter((p) => d.adjust[p.k] !== p.def).length;
    root.append(h('div.layer.fixed', { class: App.sel === 'adj' ? 'sel' : '', onclick: () => App.select('adj'), 'data-tip': 'Adjust: brightness, contrast, color and blur of the source, applied before any effect' }, h('span.grip'), h('span.l-ico', null, svgIcon('adjust')), h('span.l-name', { text: 'Adjust' }), h('span.l-meta', null, adjN ? `${adjN} changed` : null), h('span'), h('span')));
    const s = d.source, sname = s.kind === 'media' && App.media ? App.media.name : GENS[s.gen].name;
    const genWithMedia = s.kind !== 'media' && App.media;
    const srcMenu = (e) => { e.preventDefault(); ptMenu(e, [{ h: 'Base source' },
      ...(genWithMedia ? [{ l: `Back to ${mediaName(App.media.name)}`, icon: 'image', do: () => this.useMedia() }, { l: `Keep ${GENS[s.gen].name}, layer it over the image`, icon: 'layers', do: () => { const g = s.gen; this.useMedia(); this.layerGen(g); } }, '-'] : []),
      { l: 'Open an image…', icon: 'upload', do: () => $('#fileInput').click() },
      { l: 'Choose a generator…', icon: 'sparkle', do: () => this.tab('sources') }]); };
    root.append(h('div.layer.fixed', { class: App.sel === 'src' ? 'sel' : '', onclick: () => App.select('src'), oncontextmenu: srcMenu, 'data-tip': 'Source: the image, video or generator everything starts from. Click to change it, its framing and the canvas size.' }, h('span.grip'), h('span.l-ico', null, svgIcon(s.kind === 'media' ? 'image' : GENS[s.gen].icon || 'cube')), h('span.l-name', { text: s.kind === 'media' ? mediaName(sname) : sname }), h('span.l-meta', { text: s.kind === 'media' ? ({ image: 'Image', frames: 'GIF', video: 'Video', webcam: 'Camera' })[App.media?.kind] || '' : 'Generator' }),
      genWithMedia ? h('button.l-eye.l-swap', { 'data-tip': `Switch back to ${mediaName(App.media.name)}`, onclick: (e) => { e.stopPropagation(); this.useMedia(); } }, h('span.sw-th', { style: { backgroundImage: `url(${mediaThumb(App.media)})` } })) : h('span'), h('span')));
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
      { l: 'Randomize', icon: 'dice', k: '⇧R', do: () => { App.sel = L.id; App.randomize('layer'); } },
      { l: 'Reset settings', icon: 'reset', do: () => { L.p = paramDefaults(EFFECTS[L.type]); L.mods = {}; App.change({ inspector: true, stack: true }); } },
      '-',
      { l: 'Move up', icon: 'chevup', k: '⌥↑', do: () => App.moveLayer(L.id, i + 1) },
      { l: 'Move down', icon: 'chevdown', k: '⌥↓', do: () => App.moveLayer(L.id, i - 1) },
      '-',
      { l: 'Delete', icon: 'trash', k: '⌫', do: () => App.removeLayer(L.id) },
    ], { align: 'right' });
  },

  // ---------- INSPECTOR ----------
  // let a toggle/segment finish its animation before the panel redraws
  settle() { this._settleUntil = performance.now() + 190; },
  inspector() {
    const wait = (this._settleUntil || 0) - performance.now();
    if (wait > 0) { clearTimeout(this._inspT); this._inspT = setTimeout(() => this.inspector(), wait); return; }
    const root = $('#inspector'); if (!root || !App.doc) return;
    const target = App.sel;
    if (this._inspFor !== target) { this._seen = new Set(); root.classList.remove('insp-in'); void root.offsetWidth; root.classList.add('insp-in'); }
    this._firstPass = this._inspFor !== target; this._inspFor = target;
    const scroll = root.scrollTop;
    root.innerHTML = '';
    this.modRows = [];
    if (App.sel === 'src') this.inspectSource(root);
    else if (App.sel === 'adj') this.inspectAdjust(root);
    else { const L = App.selected(); if (L) this.inspectLayer(root, L); else this.inspectSource(root); }
    root.scrollTop = scroll;
    this.handles();
    this._firstPass = false;
  },
  // rows that newly appear (because a toggle revealed them) ease in; everything else stays put
  rv(el, key) { const k = App.sel + ':' + key; if (!this._firstPass && !this._seen.has(k)) el.classList.add('reveal'); this._seen.add(k); return el; },
  head(root, icon, title, cat, actions, desc) {
    root.append(h('div.insp-h', { class: /^Base/.test(cat) ? 'base' : '' }, h('span.l-ico', null, svgIcon(icon, 20)), h('div', null, h('div.insp-title', { text: title }), h('div.insp-cat', { text: cat })), h('div.insp-actions', null, actions)));
    if (desc) root.append(h('div.insp-desc', { text: desc }));
  },
  params(root, def, vals, mods, onSet, o = {}) {
    const box = h('div'), moreWrap = h('div.more-b'), more = h('div.more-in'); moreWrap.append(more);
    const simple = App.mode !== 'pro';
    if (simple) o = { ...o, noMods: true };
    const rebuild = def.params.some((p) => p.show);
    // settings that only apply in some modes live in collapsible slots: changing a mode opens/closes
    // them smoothly in place instead of rebuilding the whole panel
    const conds = [];
    const refresh = () => { for (const c of conds) { const on = !!c.p.show(vals); if (on === c.on) continue; c.on = on; c.el.classList.toggle('off', !on); c.el.inert = !on; } };
    let nAdv = 0, advActive = false;
    for (const p of def.params) {
      if (simple && p.adv) continue;
      let target = p.adv && !o.flat ? more : box;
      if (p.show) { const on = !!p.show(vals), inner = h('div.cond-in'), el = h('div.cond', { class: on ? '' : 'off' }, inner); el.inert = !on; target.append(el); conds.push({ p, el, on }); target = inner; }
      if (target === more) { nAdv++; if (JSON.stringify(vals[p.k]) !== JSON.stringify(p.def) || mods?.[p.k]?.on) advActive = true; }
      const row = this.rv(paramRow(p, vals[p.k] ?? p.def, (v) => {
        vals[p.k] = v; onSet(p, v);
        if (rebuild && (p.t === 'select' || p.t === 'seg' || p.t === 'bool')) refresh();
      }, { get: () => vals[p.k], onReset: () => { vals[p.k] = clone(p.def); onSet(p, vals[p.k]); this.inspector(); }, preview: p.t === 'select' || p.t === 'palette' ? (v) => { vals[p.k] = v; App.dirty = true; } : null }), def.id + '.' + p.k);
      target.append(row);
      if (p.t === 'range' && mods && !o.noMods) {
        const ixs = o.ix || (o.ixOwner ? (o.ixOwner.ix ||= {}) : null);
        const m = mods[p.k], x = ixs?.[p.k];
        const lfoOn = !!m?.on, ixOn = !!x?.on;
        const btn = h('button.mo-btn', { class: (lfoOn ? 'lfo ' : '') + (ixOn ? 'ix' : ''), 'data-tip': lfoOn || ixOn ? 'Motion & interaction for this setting' : 'Animate this setting, or make it react to the mouse or scroll', 'aria-label': 'Motion for ' + p.l }, svgIcon(ixOn && !lfoOn ? 'cursor' : 'lfo'));
        const stopLfo = () => { m.on = false; App.change({ stack: true }); this.inspector(); };
        const stopIx = () => { x.on = false; App.change({ stack: true }); this.inspector(); };
        btn.onclick = (e) => {
          // two clear sections: each says whether it is on, and its "stop" sits right under its own header
          const items = [{ h: lfoOn ? 'Animation · on' : 'Animation' }];
          if (lfoOn) items.push({ l: 'Stop animating', icon: 'close', cls: 'stop', d: 'Removes the wave from this setting', do: stopLfo });
          else items.push({ l: 'Animate (LFO)', icon: 'lfo', d: 'Moves on its own in a seamless loop', do: () => { mods[p.k] = { wave: 'sine', rate: 1, depth: 0.3, offset: 0, ...(m || {}), on: true }; App.change({ stack: true }); this.inspector(); } });
          if (ixs) {
            items.push('-', { h: ixOn ? `Reacting to ${IX_SOURCES[x.src]?.l.toLowerCase() || 'input'}` : 'React to…' });
            if (ixOn) items.push({ l: 'Stop reacting', icon: 'close', cls: 'stop', d: 'Removes the interaction from this setting', do: stopIx });
            for (const [k2, sdef] of Object.entries(IX_SOURCES)) items.push({ l: sdef.l, icon: k2 === 'scroll' ? 'sort' : k2 === 'click' ? 'plus' : 'cursor', on: ixOn && x.src === k2, d: ixOn ? null : sdef.d, do: () => { ixs[p.k] = { amount: 0.5, smooth: 0.6, ...(x || {}), src: k2, on: true }; App.change({ stack: true }); this.inspector(); } });
          }
          menu(e.currentTarget, items, { align: 'right' });
        };
        (row.ctl.append ? row.ctl : row).append(btn);
        if (lfoOn) {
          row.classList.add('modded');
          row.ctl.setMod?.(m);
          this.modRows.push({ row, p, def, vals, mods });
          target.append(this.rv(lfoPanel(p, m, () => { row.ctl.setMod?.(m); App.change(); }, stopLfo), def.id + '.' + p.k + ':lfo'));
        }
        if (ixOn) { row.classList.add('modded'); target.append(this.rv(ixPanel(p, x, () => App.change(), stopIx), def.id + '.' + p.k + ':ix')); }
      }
    }
    root.append(box);
    if (nAdv) {
      this._moreOpen ||= {};
      const open = this._moreOpen[def.id] ?? advActive;
      const wrap = h('div.more', { class: open ? 'open' : '' });
      const btn = h('button.more-h', { 'aria-expanded': String(!!open), onclick: () => { const v = !wrap.classList.contains('open'); wrap.classList.toggle('open', v); btn.setAttribute('aria-expanded', String(v)); this._moreOpen[def.id] = v; } },
        h('span', { text: 'More settings' }), h('span.more-n', { text: nAdv + (advActive ? ', edited' : '') }), svgIcon('chevdown', 14));
      wrap.append(btn, moreWrap);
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
    this.head(root, ICONS[def.icon] ? def.icon : CAT_ICON[def.cat], L.name || def.name, (CAT_LABEL[def.cat] || def.cat) + (def.cpu ? ' · CPU' : ' · GPU'), [
      h('button.ib.sm', { 'data-tip': 'Randomize', 'data-kbd': '⇧R', onclick: () => App.randomize('layer') }, svgIcon('dice')),
      h('button.ib.sm', { 'data-tip': 'Reset', onclick: () => { L.p = paramDefaults(def); L.mods = {}; App.change({ inspector: true, stack: true, now: true }); } }, svgIcon('reset')),
      h('button.ib.sm', { 'data-tip': 'More', onclick: (e) => this.layerMenu(e.currentTarget, L) }, svgIcon('more')),
    ], def.desc);
    const sec = groupCard('sliders', 'Settings');
    root.append(sec);
    this.params(sec, def, L.p, L.mods, (pp) => { if (L.type === 'genlayer' && pp?.k === 'gen') { const pr = BLEND_PRESETS[L.p.gen] || {}; L.p.gp = { ...paramDefaults(GENS[L.p.gen] || GENS.gradient), ...clone(pr.gp || {}) }; L.gmods = {}; L.gix = {}; if (pr.blend) L.blend = pr.blend; if (pr.opacity != null) L.opacity = pr.opacity; App.change({ stack: true }); this.inspector(); return; } App.change(); }, { ixOwner: L });
    // Generator Layer: the chosen generator's own settings, animatable like any other
    if (L.type === 'genlayer') {
      const g = GENS[L.p.gen] || GENS.gradient, gsec = groupCard(g.icon || 'cube', g.name);
      root.append(gsec);
      L.p.gp = { ...paramDefaults(g), ...(L.p.gp || {}) };
      this.params(gsec, g, L.p.gp, (L.gmods ||= {}), () => App.change(), { ix: (L.gix ||= {}) });
    }
    const lay = groupCard('layers', App.mode === 'pro' ? 'Layer' : 'Mix');
    lay.append(paramRow({ k: 'opacity', l: App.mode === 'pro' ? 'Opacity' : 'Strength', t: 'range', min: 0, max: 1, step: 0.01, def: 1, tip: 'How strongly this effect shows over everything below it.' }, L.opacity, (v) => { L.opacity = v; App.change(); }, { onEnd: () => this.stack() }));
    if (App.mode !== 'pro') {
      root.append(lay);
      root.append(h('div.hint.pro-hint', { html: 'Want blend modes, masks, reveal windows or animation? Switch to <b>Pro</b> above the stack.' }));
      return;
    }
    lay.append(paramRow({ k: 'blend', l: 'Blend', t: 'select', tip: 'How this effect combines with what is below. Hover an option to preview it.', opts: BLEND_MODES.map((b) => ({ v: b, l: b.replace(/\b\w/g, (c) => c.toUpperCase()) })) }, L.blend, (v) => { L.blend = v; App.change({ stack: true }); }, { preview: (v) => { L.blend = v; App.dirty = true; } }));
    const seedRow = paramRow({ k: 'seed', l: 'Seed', t: 'range', min: 0, max: 999, step: 1, def: 0, tip: 'Re-rolls the random pattern (noise, jitter, glitches) without changing any settings.' }, L.seed, (v) => { L.seed = v; App.change(); });
    lay.append(seedRow);
    const mk = (L.mask ||= { on: false, lo: 0, hi: 0.5, feather: 0.08, invert: false });
    // collapsible slot that opens under its toggle without rebuilding the panel
    const slot = (on) => { const inner = h('div.cond-in'), el = h('div.cond', { class: on ? '' : 'off' }, inner); el.inert = !on; el.set = (v) => { el.classList.toggle('off', !v); el.inert = !v; }; lay.append(el); return [el, inner]; };
    let mgEl;
    lay.append(paramRow({ k: 'mask', l: 'Brightness mask', t: 'bool', tip: 'Apply this layer only to a range of brightness, e.g. just the shadows.' }, mk.on, (v) => { mk.on = v; mgEl.set(v); App.change({ stack: true }); }));
    {
      const [el, mg] = slot(mk.on); mgEl = el;
      mg.append(paramRow({ k: 'lo', l: 'From', t: 'range', min: 0, max: 1, step: 0.005, def: 0 }, mk.lo, (v) => { mk.lo = v; App.change(); }));
      mg.append(paramRow({ k: 'hi', l: 'To', t: 'range', min: 0, max: 1, step: 0.005, def: 0.5 }, mk.hi, (v) => { mk.hi = v; App.change(); }));
      mg.append(paramRow({ k: 'feather', l: 'Feather', t: 'range', min: 0, max: 0.5, step: 0.005, def: 0.08 }, mk.feather, (v) => { mk.feather = v; App.change(); }));
      mg.append(paramRow({ k: 'inv', l: 'Invert mask', t: 'bool' }, mk.invert, (v) => { mk.invert = v; App.change(); }));
    }
    let arEl;
    const ar = (L.area ||= { on: false, x: 0.25, y: 0.25, w: 0.5, h: 0.5, feather: 0.1, invert: false });
    lay.append(paramRow({ k: 'area', l: 'Area', t: 'bool', tip: 'Apply this effect only inside a rectangle. Drag on the canvas to draw it.' }, ar.on, (v) => { ar.on = v; arEl.set(v); App.change({ stack: true }); this.handles(); }));
    {
      const [el, ag] = slot(ar.on); arEl = el;
      ag.append(h('div.hint.spot-hint', { html: '<b>Drag on the canvas</b> to draw the area. The effect only shows inside it.' }));
      const set = (k) => (v) => { ar[k] = v; App.change(); this.handles(); };
      ag.append(paramRow({ k: 'ax', l: 'Left', t: 'range', min: 0, max: 1, step: 0.005, def: 0.25 }, ar.x, set('x')));
      ag.append(paramRow({ k: 'ay', l: 'Top', t: 'range', min: 0, max: 1, step: 0.005, def: 0.25 }, ar.y, set('y')));
      ag.append(paramRow({ k: 'aw', l: 'Width', t: 'range', min: 0.01, max: 1, step: 0.005, def: 0.5 }, ar.w, set('w')));
      ag.append(paramRow({ k: 'ah', l: 'Height', t: 'range', min: 0.01, max: 1, step: 0.005, def: 0.5 }, ar.h, set('h')));
      ag.append(paramRow({ k: 'af', l: 'Edge softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.1 }, ar.feather, set('feather')));
      ag.append(paramRow({ k: 'ainv', l: 'Invert (outside)', t: 'bool' }, ar.invert, (v) => { ar.invert = v; App.change(); }));
    }
    let sgEl;
    const sp = (L.spots ||= { on: false, list: [], radius: 0.16, feather: 0.35, follow: true, invert: false });
    lay.append(paramRow({ k: 'spots', l: 'Reveal windows', t: 'bool', tip: 'Show this effect only inside circles: a lens that follows the cursor, plus windows you paint on the canvas.' }, sp.on, (v) => { sp.on = v; sgEl.set(v); App.change({ stack: true }); App.updateHover(App.pointer); }));
    {
      const [el, sg] = slot(sp.on); sgEl = el;
      sg.append(h('div.hint.spot-hint', { html: `This effect now shows <b>only inside windows</b>${sp.follow ? ': move the cursor over the canvas to see the lens' : ''}. <b>Click or drag</b> on the canvas to paint windows that stay (${sp.list.length}/48); start a stroke on a window to erase.${sp.invert ? ' <b>Invert</b> is on, so windows cut holes instead.' : ''}` }));
      sg.append(paramRow({ k: 'radius', l: 'Window size', t: 'range', min: 0.03, max: 0.6, step: 0.005, def: 0.16, tip: 'Size of new windows and of the cursor lens.' }, sp.radius, (v) => { sp.radius = v; App.change(); }));
      sg.append(paramRow({ k: 'feather', l: 'Edge softness', t: 'range', min: 0, max: 1, step: 0.01, def: 0.35 }, sp.feather, (v) => { sp.feather = v; App.change(); }));
      sg.append(paramRow({ k: 'follow', l: 'Lens follows cursor', t: 'bool' }, sp.follow, (v) => { sp.follow = v; App.change(); App.updateHover(App.pointer); }));
      sg.append(paramRow({ k: 'sinv', l: 'Invert (cut holes)', t: 'bool' }, sp.invert, (v) => { sp.invert = v; App.change(); }));
      if (sp.list.length) sg.append(h('div.btn-row', { style: { marginTop: '8px' } }, h('button.btn.sm', { onclick: () => { sp.list = []; App.change({ inspector: true }); } }, svgIcon('trash'), `Clear ${sp.list.length} window${sp.list.length > 1 ? 's' : ''}`)));
    }
    root.append(lay);
    if (L.type === 'ascii' || L.type === 'braille') root.append(h('div.hint', { style: { marginTop: '16px' }, html: 'Tip: export as <b>Text</b> or <b>HTML</b> to get the actual characters.' }));
  },
  inspectAdjust(root) {
    const a = App.doc.adjust;
    this.head(root, 'adjust', 'Adjust', 'Base · before effects', [h('button.ib.sm', { 'data-tip': 'Reset all', onclick: () => { App.doc.adjust = paramDefaults(ADJUST_DEF); App.change({ inspector: true, stack: true, now: true }); } }, svgIcon('reset'))],
      'Tune the source before any effect sees it. Contrast and gamma make a big difference to dithering.');
    const sec = groupCard('sliders', 'Settings');
    this.params(sec, ADJUST_DEF, a, null, () => { App.change(); this._adjT = clearTimeout(this._adjT) || setTimeout(() => this.stack(), 300); }, { noMods: true });
    root.append(sec);
  },
  inspectSource(root) {
    const s = App.doc.source;
    const isMedia = s.kind === 'media' && App.media;
    const g = GENS[s.gen];
    this.head(root, isMedia ? 'image' : g.icon || 'cube', isMedia ? 'Source' : g.name, isMedia ? 'Base · media' : 'Base · generator', isMedia ? [] : [
      h('button.ib.sm', { 'data-tip': 'Randomize generator', onclick: () => { App.sel = 'src'; App.randomize('layer'); } }, svgIcon('dice')),
      h('button.ib.sm', { 'data-tip': 'Reset generator', onclick: () => { s.genP = paramDefaults(g); s.mods = {}; App.change({ inspector: true, source: true, now: true }); } }, svgIcon('reset')),
    ], isMedia ? null : g.desc);
    if (!isMedia && s.gen === 'model') root.append(h('div.sec', null, h('div.media-card', null, h('div.th', { style: { display: 'grid', placeItems: 'center', color: 'var(--acc)' } }, svgIcon('cube')),
      h('div.info', null, h('div.nm', { text: MODEL.name }), h('div.mt', { text: MODEL.pos ? `${(MODEL.idx.length / 3).toLocaleString()} triangles` : 'Built-in model' })),
      h('button.ib.sm', { 'data-tip': 'Load a different model (.glb, .obj, .stl)', onclick: () => $('#modelInput').click() }, svgIcon('upload')))));
    if (isMedia) {
      root.append(h('div.sec', null, this.mediaCard()));
      if (App.media.kind === 'video') root.append(h('div.btn-row', { style: { marginTop: '8px' } }, h('button.btn.sm', { onclick: () => { const v = App.media.el; v.paused ? v.play() : v.pause(); } }, svgIcon('play'), 'Play / pause video'), h('button.btn.sm', { onclick: () => { App.media.el.currentTime = 0; } }, svgIcon('reset'), 'Restart')));
      const sec = groupCard('focus', 'Framing');
      this.params(sec, TRANSFORM_DEF, s.transform, null, () => App.change(), { noMods: true });
      root.append(sec);
    } else {
      if (App.media) root.append(h('div.back-media', null,
        h('div.bm-th', { style: { backgroundImage: `url(${mediaThumb(App.media)})` } }),
        h('div.bm-t', null, h('b', { text: 'Your image is still loaded' }), h('span', { text: mediaName(App.media.name) })),
        h('div.bm-a', null,
          h('button.btn.sm.acc', { onclick: () => this.useMedia() }, svgIcon('image'), 'Use image'),
          h('button.btn.sm', { 'data-tip': `Keep ${g.name} and blend it over your image`, onclick: () => { const gid = s.gen; this.useMedia(); this.layerGen(gid); } }, svgIcon('layers'), 'Layer over it'))));
      const sec = groupCard('sliders', 'Generator');
      sec.append(paramRow({ k: 'gen', l: 'Type', t: 'select', opts: Object.values(GENS).map((x) => ({ v: x.id, l: x.name })) }, s.gen, (v) => { App.setGen(v); this.sources(); }));
      this.params(sec, g, s.genP, s.mods, () => App.change({ source: !App.animated() }), { ixOwner: s });
      sec.append(paramRow({ k: 'seed', l: 'Seed', t: 'range', min: 0, max: 999, step: 1, def: 0 }, s.seed || 0, (v) => { s.seed = v; App.change(); }));
      root.append(sec);
      // (the 'back to your image' controls live at the top of this panel)
    }
    // canvas
    const c = App.doc.canvas;
    const cs = groupCard('square', 'Canvas');
    cs.append(paramRow({ k: 'preset', l: 'Size', t: 'select', opts: CANVAS_PRESETS.map(([v, l]) => ({ v, l })) }, c.preset, (v) => { if (v === 'custom') { const [w, hh] = App.docSize(); c.w = w; c.h = hh; } c.preset = v; App.change({ size: true, inspector: true }); }));
    if (c.preset === 'custom') {
      const wIn = h('input.txt', { value: c.w, inputmode: 'numeric', style: { width: '70px', flex: 'none' } }), hIn = h('input.txt', { value: c.h, inputmode: 'numeric', style: { width: '70px', flex: 'none' } });
      const apply = () => { c.w = clamp(+wIn.value || 1600, 16, 8192); c.h = clamp(+hIn.value || 1000, 16, 8192); App.change({ size: true }); };
      [wIn, hIn].forEach((i) => { i.addEventListener('change', apply); i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); });
      cs.append(h('div.row', null, h('div.row-l', { text: 'W × H' }), h('div.row-c', null, wIn, h('span', { text: '×', style: { color: 'var(--tx3)' } }), hIn, h('button.ib.sm', { 'data-tip': 'Swap', onclick: () => { [c.w, c.h] = [c.h, c.w]; App.change({ size: true, inspector: true }); } }, svgIcon('swap')))));
    }
    const [w, hh] = App.docSize();
    cs.append(h('div.hint', { style: { marginTop: '8px' }, text: `Working at ${w} × ${hh}px. Exports can render up to 4× larger.` }));
    root.append(cs);
  },
  // Draggable on-canvas handle for effects with a center point (Ripple, Twirl, Text Overlay…)
  handles() {
    $$('#stage .pt-handle, #stage .area-box').forEach((e) => e.remove());
    const L = App.selected(); const def = L && EFFECTS[L.type];
    const A = L?.area;
    if (A?.on && L.on) {
      const box = h('div.area-box', null, h('span', { text: 'Area' }));
      Object.assign(box.style, { left: A.x * 100 + '%', top: A.y * 100 + '%', width: A.w * 100 + '%', height: A.h * 100 + '%', borderWidth: 1.5 / App.view.s + 'px' });
      $('#stage').append(box);
    }
    if (!def || !def.point || !L.on) return;
    const [kx, ky] = def.point, px = def.paramMap[kx], py = def.paramMap[ky];
    const toN = (v, p) => (v - p.min) / (p.max - p.min), fromN = (n, p) => roundTo(clamp(p.min + n * (p.max - p.min), p.min, p.max), p.step);
    const hd = h('div.pt-handle', { 'data-tip': `Drag to move the ${def.name} center` }, h('i'));
    const place = () => { hd.style.left = toN(L.p[kx], px) * 100 + '%'; hd.style.top = toN(L.p[ky], py) * 100 + '%'; hd.style.transform = `translate(-50%,-50%) scale(${1 / App.view.s})`; };
    hd.addEventListener('pointerdown', (e) => {
      e.stopPropagation(); capturePointer(hd, e); App.setInteracting(true);
      hd.onpointermove = (ev) => { const u = App.docPoint(ev); L.p[kx] = fromN(clamp(u.x), px); L.p[ky] = fromN(clamp(u.y), py); place(); App.change(); };
      hd.onpointerup = () => { hd.onpointermove = null; App.setInteracting(false); this.inspector(); };
    });
    $('#stage').append(hd); place();
    this._placeHandle = place;
  },
  canvasMenu(e, u) {
    const L = App.selected(), def = L && EFFECTS[L.type];
    const palP = def && def.params.find((p) => p.t === 'palette' && (!p.show || p.show(L.p)));
    const pick = () => {
      const c = App.engine.G.canvas, gl = App.engine.G.gl, px = new Uint8Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(Math.floor(u.x * c.width), Math.floor((1 - u.y) * c.height), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return rgbToHex(px[0], px[1], px[2]);
    };
    const items = [{ h: 'Canvas' }];
    if (u.inside) {
      items.push({ l: 'Copy color here', icon: 'dropper', d: 'Copies the hex code of the pixel under the cursor', do: () => { const hx = pick(); navigator.clipboard?.writeText(hx); pushRecent(hx); toast(`Copied ${hx.toUpperCase()}`); } });
      const cap = App.doc.layers.find((l) => l.type === 'caption');
      if (!cap || L !== cap) items.push({ l: cap ? 'Move text here' : 'Add text here', icon: 'type', d: cap ? null : 'A title or caption at this spot', do: () => {
        const T = cap || App.addLayer('caption', {}, { index: App.doc.layers.length });
        Object.assign(T.p, { x: roundTo(u.x, 0.005), y: roundTo(u.y, 0.005), align: u.x > 0.66 ? 'right' : u.x > 0.33 ? 'center' : 'left' });
        App.select(T.id); App.change({ inspector: true });
        setTimeout(() => $('#inspector textarea, #inspector input.txt')?.select(), 60);
      } });
      if (palP) items.push({ l: `Add color to ${def.name} palette`, icon: 'palette', do: () => { const hx = pick(); const pal = L.p[palP.k]; if (pal.length < 32) { pal.push(hx); App.change({ inspector: true }); toast(`Added ${hx.toUpperCase()} to the palette`); } } });
      if (def?.point) items.push({ l: `Move ${def.name} center here`, icon: 'focus', do: () => { const [kx, ky] = def.point, a = def.paramMap[kx], b = def.paramMap[ky]; L.p[kx] = roundTo(a.min + u.x * (a.max - a.min), a.step); L.p[ky] = roundTo(b.min + u.y * (b.max - b.min), b.step); App.change({ inspector: true }); } });
      if (App.mode === 'pro' && L) {
        const sp = L.spots;
        if (sp?.on) { items.push({ l: 'Place window here', icon: 'plus', do: () => App.canvasClick(u) }); if (sp.list.length) items.push({ l: 'Clear all windows', icon: 'trash', do: () => { sp.list = []; App.change({ inspector: true }); } }); }
        else items.push({ l: `Reveal ${def.name} in windows…`, icon: 'focus', d: 'Show this effect only inside circles you place', do: () => { (L.spots ||= { list: [], radius: 0.16, feather: 0.35, follow: true, invert: false }).on = true; L.spots.list.push({ x: u.x, y: u.y, r: L.spots.radius }); App.change({ inspector: true, stack: true }); App.updateHover(u); } });
      }
      items.push('-');
    }
    items.push(
      { l: 'Add an effect…', icon: 'plus', k: 'A', do: () => UI.cmdk('fx') },
      { l: 'Randomize everything', icon: 'dice', k: 'R', do: () => App.randomize('all') },
      { l: 'Before / after', icon: 'compare', k: 'C', on: App.compare.on, do: () => App.toggleCompare() },
      '-',
      { l: 'Copy image', icon: 'clipboard', k: '⇧⌘C', do: () => Export.copyImage() },
      { l: 'Save PNG', icon: 'image', k: '⌘S', do: () => Export.quick('png') },
      { l: 'Export…', icon: 'download', k: '⌘E', do: () => Export.open() },
      '-',
      { l: 'Fit to screen', icon: 'focus', k: '0', do: () => App.fit() },
      { l: 'Actual pixels', icon: 'zoom1', k: '1', do: () => App.zoom100() },
      { l: 'Open an image…', icon: 'upload', do: () => $('#fileInput').click() });
    menu({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY }) }, items);
  },
  canvasSizeMenu(anchor) {
    menu(anchor, CANVAS_PRESETS.filter(([v]) => v !== 'custom').map(([v, l]) => ({ l, on: App.doc.canvas.preset === v, do: () => { App.doc.canvas.preset = v; App.change({ size: true, inspector: true }); } })).concat(['-', { l: 'Custom size…', icon: 'sliders', do: () => { App.select('src'); const [w, hh] = App.docSize(); Object.assign(App.doc.canvas, { preset: 'custom', w, h: hh }); App.change({ inspector: true }); } }]));
  },

  // ---------- small status updates ----------
  updateHistory() { $('#btnUndo').disabled = !App.hist.past.length && JSON.stringify(App.doc) === App.hist.last; $('#btnRedo').disabled = !App.hist.future.length; },
  updatePerf(anim) {
    const chip = $('#chipLive'); chip.classList.toggle('on', anim && App.playing);
    $('#chipLiveText').textContent = anim ? (App.playing ? 'Playing' : 'Paused') : 'Still';
    $('#chipPerf').textContent = `${App.perf.ms.toFixed(1)} ms${anim && App.playing ? ` · ${Math.round(App.perf.fps)} fps` : ''}`;
  },
  updateTimeline(fast) {
    if (!App.doc) return;
    const len = App.doc.anim.loop, t = App.time, f = (t / len) * 100;
    $('#tlFill').style.width = f + '%'; $('#tlHead').style.left = f + '%';
    $('#tlNow').textContent = t.toFixed(2);
    if (fast) { this.tickMods(); return; }
    $('#tlLen').textContent = len.toFixed(2) + 's';
    const tp = App.doc.anim.tempo || 1; $('#tlSpeedVal').textContent = (+tp.toFixed(2)) + '×'; $('#tlSpeed').classList.toggle('on', tp !== 1);
    const anim = App.animated();
    $('#btnPlay').innerHTML = ''; $('#btnPlay').append(svgIcon(App.playing ? 'pause' : 'play', 20));
    $('#btnPlay').classList.toggle('on', App.playing);
    // live simulations (fluid) keep evolving, so they can't promise a perfect loop
    const sim = App.doc.layers.some((L) => L.on && EFFECTS[L.type]?.noLoop);
    const b = $('#tlBadge'); b.textContent = sim ? 'Live simulation' : anim ? 'Seamless loop' : 'Still'; b.classList.toggle('anim', anim);
    b.dataset.tip = sim ? 'Fluid keeps evolving, so GIF and video loops will not repeat perfectly. Web embeds run it live.' : anim ? 'Something is moving. Everything loops seamlessly within the loop length, so exports repeat perfectly.' : 'Nothing is moving yet. Pick an animated template, or in Pro mode click ∿ next to any setting to animate it.';
    const ticks = $('#tlTicks');
    if (ticks._n !== len) { ticks._n = len; ticks.innerHTML = ''; const n = Math.min(60, Math.round(len * 2)); for (let i = 1; i < n; i++) ticks.append(h('i', { style: { left: (i / n) * 100 + '%' } })); }
  },

  // ---------- theme ----------
  themeMenu(anchor) {
    const cur = document.documentElement.dataset.theme;
    const themes = THEMES;
    menu(anchor, [{ h: 'Interface theme' }, ...themes.map(([id, l, sw]) => ({ l, sw, on: cur === id, do: () => { document.documentElement.dataset.theme = id; store.set('theme', id); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg0').trim(); } }))], { align: 'right' });
  },

  // ---------- command palette ----------
  // ---------- search ----------
  // The field in the top bar is a real field: you type in it, and the results drop down from it.
  // ⌘K, / and A (effects only) just put the cursor there. On phones the same field slides over the top bar.
  cmdk(filter) {
    const field = $('#search'), input = $('#searchInput'), clear = $('#searchClear');
    if (this._find) {
      if (this._find.filter === filter || !filter) { input.focus(); input.select(); return; }
      this._find.close();
    }
    Pop.closeAll(); clearTimeout(Tip.t); Tip.hide();
    if ($('#app').classList.contains('focus')) App.toggleFocus();      // the field lives in the bar that focus mode hides
    const tip = field.dataset.tip; delete field.dataset.tip;
    const list = h('div.find', { id: 'findList', role: 'listbox', 'aria-label': 'Search results', onmousedown: (e) => { if (e.target !== list) e.preventDefault(); } });
    const place = () => {
      const r = field.getBoundingClientRect(), phone = innerWidth <= 900, x = phone ? 8 : r.left;
      Object.assign(list.style, { left: x + 'px', top: r.bottom + 6 + 'px', width: Math.min(phone ? 1e4 : 460, innerWidth - x - 8) + 'px', maxHeight: Math.min(580, innerHeight - r.bottom - 22) + 'px' });
    };
    const outside = (e) => { if (!list.contains(e.target) && !field.contains(e.target)) close(); };
    const close = () => {
      if (!this._find) return; this._find = null;
      leave(100, list); field.classList.remove('on'); field.dataset.tip = tip;
      input.value = ''; input.placeholder = 'Search everything'; clear.hidden = true;
      input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
      input.oninput = input.onkeydown = clear.onclick = null; input.blur();
      removeEventListener('pointerdown', outside, true); removeEventListener('resize', place);
    };
    this._find = { filter, close };
    const items = [
      ...Object.values(EFFECTS).map((e) => ({ g: 'Effects', n: e.name, d: e.desc, icon: ICONS[e.icon] ? e.icon : CAT_ICON[e.cat], k: CAT_LABEL[e.cat] || e.cat, run: () => App.addLayer(e.id) })),
      ...(filter === 'fx' ? [] : [
        ...TEMPLATES.map((t) => ({ g: 'Templates', pop: t.pop, n: t.n, d: t.d, icon: 'sparkle', k: t.g, run: () => App.applyTemplate(t) })),
        ...[...store.get('myLooks', []), ...LOOKS].map((l) => ({ g: 'Looks', n: l.n, d: l.layers.map((x) => EFFECTS[x.type]?.name).join(' + '), icon: 'star', k: l.g, run: () => App.applyLook(l) })),
        ...Object.values(GENS).map((g) => ({ g: 'Generators', n: g.name, d: g.desc, icon: g.icon || 'cube', k: '', run: () => { App.setGen(g.id); this.sources(); } })),
        { n: 'Export…', icon: 'download', k: '⌘E', run: () => Export.open() },
        { top: 5, n: 'Save PNG now', icon: 'image', k: '⌘S', run: () => Export.quick('png') },
        { n: 'Copy image to clipboard', icon: 'clipboard', k: '⇧⌘C', run: () => Export.copyImage() },
        { top: 2, n: 'Surprise me', d: 'Random look', icon: 'dice', k: 'R', run: () => App.randomize('all') },
        { n: 'Randomize colors', icon: 'palette', k: '', run: () => App.randomize('colors') },
        { n: 'Mutate', d: 'Nudge every setting', icon: 'mutate', k: 'M', run: () => App.mutate() },
        { top: 1, n: 'Upload image or video', icon: 'upload', k: '', run: () => $('#fileInput').click() },
        { n: 'Start webcam', icon: 'camera', k: '', run: () => App.startWebcam() },
        { top: 3, n: 'Before / after', icon: 'compare', k: 'C', run: () => App.toggleCompare() },
        { n: 'Focus mode', icon: 'focus', k: 'F', run: () => App.toggleFocus() },
        { top: 4, n: 'Copy share link', icon: 'link', k: '', run: () => App.shareLink() },
        { n: 'Save project file', icon: 'save', k: '', run: () => Export.saveProject() },
        { n: 'Open project file', icon: 'folder', k: '', run: () => $('#jsonInput').click() },
        { n: 'Clear all effects', icon: 'trash', k: '', run: () => { App.doc.layers = []; App.sel = 'src'; App.change({ stack: true, inspector: true, now: true }); } },
        { n: 'Start over', d: 'Reset to the default scene', icon: 'reset', k: '', run: () => { App.clearMedia(true); App.setDoc(defaultDoc()); App.change({ now: true }); this.sources(); } },
        { n: 'Keyboard shortcuts', icon: 'help', k: '?', run: () => this.help() },
        ...THEMES.map(([t, n]) => ({ n: 'Theme: ' + n, icon: 'theme', k: '', run: () => { document.documentElement.dataset.theme = t; store.set('theme', t); } })),
      ]),
    ];
    const ORDER = ['Actions', 'Effects', 'Templates', 'Looks', 'Generators'];
    let hl = 0, shown = [], rows = [];
    // best name matches first, and the group holding the best match comes first
    const rank = (it, q) => { const n = it.n.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(' ' + q) ? 2 : n.includes(q) ? 3 : 4; };
    const groups = (q) => {
      if (!q) {
        if (filter === 'fx') return [['Effects', items]];
        return [['Quick actions', items.filter((i) => i.top).sort((a, b) => a.top - b.top)], ['Popular templates', items.filter((i) => i.pop).sort((a, b) => a.pop - b.pop).slice(0, 5)], ['Effects', items.filter((i) => i.g === 'Effects').slice(0, 8)]];
      }
      const words = q.split(/\s+/), by = {};
      for (const it of items) {
        const g = it.g || 'Actions', s = (it.n + ' ' + (it.d || '') + ' ' + it.k + ' ' + g).toLowerCase();
        if (words.every((w) => s.includes(w))) (by[g] ||= []).push([rank(it, q), it]);
      }
      return ORDER.filter((g) => by[g]).map((g) => [g, by[g].sort((a, b) => a[0] - b[0])]).sort((a, b) => a[1][0][0] - b[1][0][0]).map(([g, l]) => [g, l.slice(0, 20).map((x) => x[1])]);
    };
    const mark = (i, scroll) => {
      rows[hl]?.classList.remove('hl'); rows[hl]?.setAttribute('aria-selected', 'false');
      hl = i; const r = rows[i]; if (!r) return input.removeAttribute('aria-activedescendant');
      r.classList.add('hl'); r.setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', r.id);
      if (scroll) i ? r.scrollIntoView({ block: 'nearest' }) : (list.scrollTop = 0);
    };
    const pick = (it) => { close(); it.run(); };
    const draw = () => {
      clear.hidden = !input.value;
      list.innerHTML = ''; list.scrollTop = 0; shown = []; rows = [];
      for (const [title, its] of groups(input.value.toLowerCase().trim())) {
        list.append(h('div.find-h', { role: 'presentation', text: title }));
        for (const it of its) {
          const i = shown.push(it) - 1;
          const row = h('button.find-item', { id: 'find' + i, role: 'option', 'aria-selected': 'false', tabindex: -1, onmousemove: () => { if (hl !== i) mark(i); }, onclick: () => pick(it) },
            svgIcon(it.icon), h('div.find-t', null, h('div.nm', { text: it.n }), it.d ? h('div.ds', { text: it.d }) : null), it.k ? h('span.kd', { text: keyText(it.k) }) : null);
          rows.push(row); list.append(row);
        }
      }
      if (!shown.length) list.append(h('div.find-empty', null, 'Nothing found for ', h('b', { text: input.value.trim() })));
      mark(0);
    };
    input.oninput = draw;
    clear.onclick = () => { input.value = ''; draw(); input.focus(); };
    input.onkeydown = (e) => {
      e.stopPropagation();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.select(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') close();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (shown.length) mark((hl + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length, true); }
      else if (e.key === 'Enter' && !e.isComposing && shown[hl]) { e.preventDefault(); pick(shown[hl]); }
    };
    addEventListener('pointerdown', outside, true); addEventListener('resize', place);
    field.classList.add('on'); input.setAttribute('aria-expanded', 'true');
    input.placeholder = filter === 'fx' ? 'Add an effect' : 'Search everything';
    document.body.append(list); place(); draw(); input.focus({ preventScroll: true });
  },

  help() { Help.open(); },
};

// a file name the way a person would say it: no extension, no "(sample)"
const mediaName = (n = '') => n.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/ \(sample\)$/, '');
function mediaThumb(m) {
  if (m._thumb) return m._thumb;
  try {
    const c = h_canvas(128, Math.max(1, Math.round((128 * m.h) / m.w)));
    // a plain memory canvas: reading one back from the graphics card waits for every shader still compiling (0.7 s at startup)
    c.getContext('2d', { willReadFrequently: true }).drawImage(m.kind === 'frames' ? m.frames[0].bmp : m.el, 0, 0, c.width, c.height);
    if (m.kind !== 'webcam' && m.kind !== 'video') m._thumb = c.toDataURL('image/jpeg', 0.7);
    return c.toDataURL('image/jpeg', 0.7);
  } catch { return ''; }
}
