// ============================================================
// UI primitives: popovers, tooltips, toasts, controls
// ============================================================

// Shortcuts are written the Mac way in the source (⌘K) and shown the way the visitor's keyboard says it (Ctrl+K)
const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
const keyText = (s) => (IS_MAC ? s : s.replace(/⇧⌘/g, 'Ctrl+Shift+').replace(/⌘(?=[A-Z0-9])/g, 'Ctrl+').replace(/⌘/g, 'Ctrl').replace(/⇧(?=[A-Z])/g, 'Shift+').replace(/⇧/g, 'Shift').replace(/⌥(?=[↑↓])/g, 'Alt+').replace(/⌫/g, 'Backspace'));
// anything that floats leaves with a short fade instead of vanishing
const leave = (ms, ...els) => { els.forEach((e) => e.classList.add('closing')); setTimeout(() => els.forEach((e) => e.remove()), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms); };

// Glide a scroller to its top: quick, easing out, and it lets go the moment you scroll or touch it yourself.
// A long list skips to three screens away first, so the trip is short and smooth from anywhere.
function glideTop(el) {
  el._glide?.();
  if (el.scrollTop < 1) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.scrollTop = 0; return; }
  const far = el.clientHeight * 3, from = Math.min(el.scrollTop, far), ms = 260 + 180 * (from / far);
  const stops = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  let t0 = 0, raf = 0;
  const stop = () => { cancelAnimationFrame(raf); stops.forEach((n) => el.removeEventListener(n, stop)); el._glide = null; glideTop.on = false; };
  const step = (now) => {
    t0 ||= now;
    const k = Math.min(1, (now - t0) / ms);
    el.scrollTop = from * (1 - k) ** 4;
    if (k < 1) raf = requestAnimationFrame(step); else stop();
  };
  stops.forEach((n) => el.addEventListener(n, stop, { passive: true }));
  el._glide = stop; glideTop.on = true; raf = requestAnimationFrame(step);
}

// ---------- popovers ----------
const Pop = {
  stack: [],
  open(anchor, content, o = {}) {
    if (!o.keep) this.closeAll();
    const el = h('div.pop', { class: o.cls || '' }, content);
    document.body.append(el);
    const place = () => {
      const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor;
      el.style.maxHeight = ''; el.style.overflowY = '';
      const pw = el.offsetWidth, vw = innerWidth, vh = innerHeight; let ph = el.offsetHeight;
      let x = o.align === 'right' ? r.right - pw : r.left, y = r.bottom + 6;
      if (o.side === 'left') { x = r.left - pw - 8; y = r.top; if (y + ph > vh - 8) y = Math.max(8, vh - ph - 8); }
      else if (y + ph > vh - 8) {
        // never cover the control that opened it: use the roomier side and scroll if it still doesn't fit
        const below = vh - 8 - (r.bottom + 6), above = r.top - 6 - 8;
        if (above >= ph) y = r.top - ph - 6;
        else if (below >= above) { el.style.maxHeight = below + 'px'; el.style.overflowY = 'auto'; }
        else { el.style.maxHeight = above + 'px'; el.style.overflowY = 'auto'; ph = above; y = r.top - 6 - ph; }
      }
      x = clamp(x, 8, vw - pw - 8);
      el.style.left = x + 'px'; el.style.top = y + 'px';
      // it grows out of the control that opened it
      el.style.transformOrigin = `${clamp(r.left + r.width / 2 - x, 0, pw) || 0}px ${clamp(r.top + r.height / 2 - y, 0, ph) || 0}px`;
    };
    place();
    const item = { el, anchor, onClose: o.onClose, place };
    this.stack.push(item);
    anchor.classList?.add('open');
    return item;
  },
  close(item) {
    const i = this.stack.indexOf(item);
    if (i < 0) return;
    this.stack.splice(i).reverse().forEach((it) => { leave(100, it.el); it.anchor.classList?.remove('open'); it.onClose && it.onClose(); });
  },
  closeAll() { while (this.stack.length) this.close(this.stack[0]); },
  top() { return this.stack[this.stack.length - 1]; },
};
addEventListener('pointerdown', (e) => {
  if (!Pop.stack.length) return;
  for (let i = Pop.stack.length - 1; i >= 0; i--) {
    const it = Pop.stack[i];
    if (it.el.contains(e.target) || (it.anchor.contains && it.anchor.contains(e.target))) { if (i < Pop.stack.length - 1) Pop.close(Pop.stack[i + 1]); return; }
  }
  Pop.closeAll();
  Pop.swallowUntil = performance.now() + 500; // a click that closes a popover should not also press what is underneath
}, true);
addEventListener('click', (e) => { if (performance.now() < (Pop.swallowUntil || 0)) { e.stopPropagation(); e.preventDefault(); Pop.swallowUntil = 0; } }, true);

// menu at the mouse position (right-click menus)
function ptMenu(e, items, o) { return menu({ getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }) }, items, o); }
function menu(anchor, items, o = {}) {
  let hl = -1;
  const btns = [];
  const body = h('div.menu', null, items.map((it) => {
    if (it === '-') return h('div.menu-sep');
    if (it.h) return h('div.menu-h', { text: it.h });
    const b = h('button.menu-item', { class: (it.on ? 'on ' : '') + (it.d ? 'has-d ' : '') + (it.cls || ''), onclick: () => { it.picked = true; if (!it.keep) Pop.close(p); it.do && it.do(); if (it.keep) { b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 180); } }, onmouseenter: () => it.hover && it.hover() },
      it.sw ? h('i.sw-dot', { style: { background: it.sw } }) : it.icon ? svgIcon(it.icon) : null,
      it.d ? h('span.mi-t', null, h('span', { text: it.l }), h('span.mi-d', { text: it.d })) : h('span', { text: it.l, style: it.font ? { fontFamily: `"${it.font} Preview", "${it.font}", var(--f-ui), sans-serif`, fontSize: '14px', letterSpacing: '0', textTransform: 'none' } : null }), it.k ? h('span.k', { text: keyText(it.k) }) : null);
    btns.push(b);
    return b;
  }));
  const p = Pop.open(anchor, body, o);
  p.keys = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length; btns.forEach((b, i) => b.classList.toggle('hl', i === hl)); btns[hl].scrollIntoView({ block: 'nearest' }); e.preventDefault(); return true; }
    if (e.key === 'Enter' && hl >= 0) { btns[hl].click(); e.preventDefault(); return true; }
  };
  const cur = btns.find((b) => b.classList.contains('on'));
  if (cur) { hl = btns.indexOf(cur); requestAnimationFrame(() => cur.scrollIntoView({ block: 'nearest' })); }
  return p;
}

// ---------- tooltips ----------
const Tip = {
  el: null, t: 0, target: null,
  show(target) {
    const text = target.dataset.tip; if (!text) return;
    this.hide();
    const k = target.dataset.kbd;
    this.el = h('div.tip', { class: this.warm() ? 'now' : '' }, text, k ? h('kbd', { text: keyText(k) }) : null);
    document.body.append(this.el);
    const r = target.getBoundingClientRect(), w = this.el.offsetWidth, hh = this.el.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.bottom + 8;
    if (y + hh > innerHeight - 6) y = r.top - hh - 8;
    this.el.style.left = clamp(x, 6, innerWidth - w - 6) + 'px'; this.el.style.top = y + 'px';
  },
  hide() { if (this.el) this.last = performance.now(); this.el?.remove(); this.el = null; },
  // once one tip has shown, its neighbours answer at once
  warm() { return performance.now() - (this.last || -1e9) < 320; },
};
document.addEventListener('pointerover', (e) => {
  const t = e.target.closest?.('[data-tip]');
  if (t === Tip.target) return;
  Tip.target = t; clearTimeout(Tip.t); Tip.hide();
  if (t && e.pointerType === 'mouse') Tip.t = setTimeout(() => Tip.show(t), Tip.warm() ? 0 : 420);
});
document.addEventListener('pointerdown', () => { clearTimeout(Tip.t); Tip.hide(); }, true);

// ---------- toasts ----------
function toast(msg, kind = 'ok', ms = 2600) {
  // nothing was written to disk in the in-app browser: don't claim it was
  // say where a download went
  if (/^Saved /.test(msg) && performance.now() - (SaveTarget.copiedAt || -1e9) < 3000) return; // the copy toast says it
  if (/^Saved /.test(msg) && performance.now() - (SaveTarget.downloadedAt || -1e9) < 3000) { msg = msg + ' · in your Downloads folder'; ms = Math.max(ms, 4200); }
  const wrap = $('#toasts');
  const t = h('div.toast', { class: kind === 'err' ? 'err' : '' }, svgIcon(kind === 'err' ? 'warn' : kind === 'info' ? 'info' : 'check'), h('span', { text: keyText(msg) }));
  wrap.append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 160); }, ms);
}

// ---------- modal ----------
// keep Tab inside whatever is open on top
function trapTab(root, e) {
  if (e.key !== 'Tab') return;
  const all = [...root.querySelectorAll('button, a[href], input, textarea, [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!all.length) return;
  const first = all[0], last = all[all.length - 1], a = document.activeElement;
  if (!root.contains(a)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && (a === first || a === root)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
}
function modal({ title, sub, body, foot, width, cls, onClose }) {
  const scrim = h('div.scrim'), back = document.activeElement;
  let open = true;
  const close = () => {
    if (!open) return; open = false;
    leave(140, scrim, m); document.removeEventListener('keydown', esc, true); onClose && onClose();
    back?.focus?.({ preventScroll: true });
  };
  const esc = (e) => { if (e.key === 'Escape' && !Pop.stack.length) { e.stopPropagation(); close(); } else if (!Pop.stack.length) trapTab(m, e); };
  const m = h('div.modal', { class: cls || '', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1', style: width ? { width: `min(${width}px, calc(100vw - 32px))` } : null },
    h('div.modal-h', null, h('h2', { text: title }), sub ? h('span.sub', { text: sub }) : null, h('button.ib', { onclick: () => close(), 'data-tip': 'Close', 'aria-label': 'Close', 'data-kbd': 'Esc' }, svgIcon('close', 18))),
    h('div.modal-b', null, body), foot ? h('div.modal-f', null, foot) : null);
  scrim.addEventListener('click', close);
  document.body.append(scrim, m);
  m.focus({ preventScroll: true });
  document.addEventListener('keydown', esc, true);
  return { el: m, close };
}

// ---------- number formatting ----------
const decimalsFor = (step) => (step >= 1 ? 0 : Math.min(4, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9))));
const fmtNum = (v, step) => { const d = decimalsFor(step); return (+v).toFixed(d); };

// ---------- slider ----------
function slider(p, value, onInput, o = {}) {
  const { min, max } = p, step = p.step || 0.01;
  const wrap = h('div.row-c');
  const tr = h('div.tr'), fl = h('div.fl'), th = h('div.th');
  const sl = h('div.slider', null, tr, fl, th);
  const bip = min < 0 && max > 0;
  if (bip) sl.append(h('div.zero', { style: { left: ((0 - min) / (max - min)) * 100 + '%' } }));
  if (p.def != null && p.def > min && p.def < max && !(bip && p.def === 0)) sl.append(h('div.deftick', { style: { left: ((p.def - min) / (max - min)) * 100 + '%' }, 'data-tip': 'Default: ' + fmtNum(p.def, step) }));
  const modr = h('div.modr'), modth = h('div.modth');
  const num = h('input.num', { value: fmtNum(value, step), spellcheck: false, inputmode: 'decimal' });
  // the unit slot is always there (empty if unitless) so every slider track ends at the same x
  const unit = h('span.num-u', { text: p.unit || '' });
  let v = value;
  const pct = (x) => ((x - min) / (max - min)) * 100;
  const render = () => {
    const a = pct(v);
    th.style.left = a + '%';
    if (bip) { const z = pct(0); fl.style.left = Math.min(a, z) + '%'; fl.style.width = Math.abs(a - z) + '%'; }
    else { fl.style.left = '-7px'; fl.style.width = `calc(${a}% + 7px)`; }   // the rail starts half a thumb early, so the fill does too
    if (document.activeElement !== num) num.value = fmtNum(v, step);
  };
  const set = (nv, fire = true) => {
    nv = clamp(roundTo(nv, step), min, max);
    if (nv === v) return;
    v = nv; render(); if (fire) onInput(v);
  };
  // drag
  let drag = null;
  sl.addEventListener('pointerdown', (e) => {
    capturePointer(sl, e); sl.classList.add('drag');
    const r = sl.getBoundingClientRect();
    drag = { x: e.clientX, v, r, abs: !e.shiftKey };
    if (!e.shiftKey) set(min + ((e.clientX - r.left) / r.width) * (max - min));
    App.setInteracting(true);
    o.onStart && o.onStart();
  });
  sl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    // a release that happened somewhere we didn't hear about (outside the window, lost capture): stop dragging
    if (e.pointerType === 'mouse' && e.buttons === 0) return end();
    if (e.shiftKey) { if (drag.abs) { drag.abs = false; drag.x = e.clientX; drag.v = v; } set(drag.v + ((e.clientX - drag.x) / drag.r.width) * (max - min) * 0.1); }
    else { if (!drag.abs) drag.abs = true; let nv = min + ((e.clientX - drag.r.left) / drag.r.width) * (max - min); if (p.def != null && Math.abs(nv - p.def) < (max - min) * 0.018) nv = p.def; set(nv); }
  });
  const end = () => { if (!drag) return; drag = null; sl.classList.remove('drag'); App.setInteracting(false); o.onEnd && o.onEnd(); };
  sl.addEventListener('pointerup', end); sl.addEventListener('pointercancel', end); sl.addEventListener('lostpointercapture', end);
  sl.addEventListener('dblclick', () => { sl.classList.add('glide'); set(p.def); setTimeout(() => sl.classList.remove('glide'), 260); });
  sl.addEventListener('keydown', (e) => {
    const k = e.key, m = e.shiftKey ? 10 : 1;
    if (k === 'ArrowRight' || k === 'ArrowUp') { set(v + step * m); e.preventDefault(); }
    if (k === 'ArrowLeft' || k === 'ArrowDown') { set(v - step * m); e.preventDefault(); }
  });
  sl.tabIndex = 0;
  // numeric field: scrub when dragged, type when clicked
  let scrub = null;
  num.addEventListener('pointerdown', (e) => {
    if (document.activeElement === num) return;
    e.preventDefault();
    scrub = { x: e.clientX, v, moved: false };
    capturePointer(num, e);
    App.setInteracting(true);
  });
  num.addEventListener('lostpointercapture', () => { if (scrub) { App.setInteracting(false); scrub = null; } });
  num.addEventListener('pointermove', (e) => {
    if (scrub && e.pointerType === 'mouse' && e.buttons === 0) { App.setInteracting(false); scrub = null; return; }
    if (!scrub) return;
    const dx = e.clientX - scrub.x;
    if (Math.abs(dx) > 3) scrub.moved = true;
    if (scrub.moved) set(scrub.v + dx * ((max - min) / 240) * (e.shiftKey ? 0.1 : 1));
  });
  num.addEventListener('pointerup', () => { App.setInteracting(false); if (scrub && !scrub.moved) { num.focus(); num.select(); } else if (scrub) o.onEnd && o.onEnd(); scrub = null; });
  const commitNum = () => { const n = parseFloat(num.value); if (isFinite(n)) set(n); num.value = fmtNum(v, step); };
  num.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { commitNum(); num.blur(); }
    else if (e.key === 'Escape') { num.value = fmtNum(v, step); num.blur(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); set(v + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1)); num.value = fmtNum(v, step); num.select(); }
    e.stopPropagation();
  });
  num.addEventListener('blur', commitNum);
  wrap.append(sl, num);
  if (unit) wrap.append(unit);
  render();
  wrap.set = (nv) => { v = nv; render(); };
  wrap.setMod = (m) => {
    if (!m || !m.on) { modr.remove(); modth.remove(); return; }
    if (!modr.parentNode) sl.append(modr, modth);
    const half = m.depth * 0.5 * 100;
    const a = pct(v);
    modr.style.left = Math.max(0, a - half) + '%'; modr.style.width = Math.min(100, a + half) - Math.max(0, a - half) + '%';
  };
  wrap.showModValue = (mv) => { if (modth.parentNode) modth.style.left = pct(mv) + '%'; };
  return wrap;
}

// ---------- select ----------
function selectCtl(p, value, onInput, o = {}) {
  const cur = () => p.opts.find((o) => o.v === value) || p.opts[0];
  const lbl = h('span', { text: cur().l });
  const face = () => { if (p.font) Object.assign(lbl.style, { fontFamily: `"${value} Preview", "${value}", var(--f-ui), sans-serif`, textTransform: 'none', letterSpacing: '0' }); };
  face();
  const btn = h('button.selbox', null, lbl, svgIcon('chevdown'));
  btn.addEventListener('click', () => {
    if (btn.classList.contains('open')) return Pop.closeAll();
    const orig = value; let picked = false;
    if (p.font) Fonts.preview();
    const items = []; let grp;
    for (const op of p.opts) {
      if (op.g && op.g !== grp) items.push({ h: (grp = op.g) });
      items.push({ l: op.l, font: p.font ? op.v : null, on: op.v === value, hover: o.preview ? () => { if (p.font) Fonts.ensure(op.v); o.preview(op.v); } : null, do: () => { picked = true; value = op.v; lbl.textContent = op.l; face(); onInput(op.v); } });
    }
    menu(btn, items,
      { cls: 'sel-pop', onClose: () => { if (!picked && o.preview) o.preview(orig); } }).el.style.minWidth = btn.offsetWidth + 'px';
  });
  btn.set = (v) => { value = v; lbl.textContent = cur().l; face(); };
  return btn;
}
function segCtl(p, value, onInput) {
  const wrap = h('div.seg'), ind = h('span.seg-ind');
  const place = (anim) => { const i = p.opts.findIndex((o) => o.v === value), b = btns[i]; if (!b || !b.offsetWidth) return; ind.classList.toggle('noanim', !anim); ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; ind.style.opacity = 1; };
  const btns = p.opts.map((o) => h('button', { text: o.l, class: o.v === value ? 'on' : '', onclick: () => { value = o.v; btns.forEach((b, i) => b.classList.toggle('on', p.opts[i].v === value)); place(true); UI.settle(); onInput(o.v); } }));
  wrap.append(ind, ...btns);
  // a label that doesn't fit shows in full on hover
  const tipCut = () => btns.forEach((b) => { if (b.scrollWidth > b.clientWidth + 1) b.dataset.tip = b.textContent; else if (b.dataset.tip === b.textContent) delete b.dataset.tip; });
  requestAnimationFrame(() => { place(false); tipCut(); });
  new ResizeObserver(() => { place(false); tipCut(); }).observe(wrap);
  wrap.set = (v) => { value = v; btns.forEach((b, i) => b.classList.toggle('on', p.opts[i].v === v)); place(true); };
  return wrap;
}
function toggleCtl(value, onInput) {
  const t = h('button.tog', { class: value ? 'on' : '', role: 'switch', 'aria-checked': String(!!value) });
  t.addEventListener('click', () => { value = !value; t.classList.toggle('on', value); t.setAttribute('aria-checked', String(value)); UI.settle(); onInput(value); });
  t.set = (v) => { value = v; t.classList.toggle('on', !!v); };
  return t;
}
function textCtl(p, value, onInput) {
  const t = h(p.multiline ? 'textarea.txt' : 'input.txt', { value: value ?? '', spellcheck: false });
  t.addEventListener('input', () => onInput(t.value));
  t.addEventListener('keydown', (e) => e.stopPropagation());
  return t;
}

// ---------- image (a small file stored in the project as a data URL) ----------
function imageCtl(p, value, onInput) {
  const wrap = h('div.img-ctl');
  const draw = () => {
    wrap.innerHTML = '';
    if (value) wrap.append(h('div.img-th', { style: { backgroundImage: `url("${value}")` } }));
    wrap.append(h('button.btn.sm', { onclick: pick }, svgIcon('upload'), value ? 'Replace…' : 'Choose SVG or PNG…'));
    if (value) wrap.append(h('button.ib.sm', { 'data-tip': 'Remove', onclick: () => { value = ''; onInput(''); draw(); } }, svgIcon('close')));
  };
  const pick = () => {
    const inp = h('input', { type: 'file', accept: 'image/svg+xml,image/png,image/webp,image/jpeg,.svg' });
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        let url;
        if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) url = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(await f.text())));
        else {
          // raster logos are downscaled so projects and embeds stay small
          const bmp = await createImageBitmap(f), k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
          const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
          c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); url = c.toDataURL('image/png');
        }
        value = url; onInput(url); draw();
      } catch { toast('Could not read that image', 'err'); }
    };
    inp.click();
  };
  draw();
  return wrap;
}

// ---------- color picker ----------
const RECENT_KEY = 'recentColors';
function pushRecent(hex) { const r = store.get(RECENT_KEY, []).filter((c) => c !== hex); r.unshift(hex); store.set(RECENT_KEY, r.slice(0, 10)); }
function colorPicker(anchor, hex, onChange, o = {}) {
  let [hh, ss, vv] = rgbToHsv(...hexToRgb(hex));
  const sv = h('div.cp-sv'), svk = h('div.k'); sv.append(svk);
  const hue = h('div.cp-hue'), huek = h('div.k'); hue.append(huek);
  const prev = h('div.cp-prev');
  const inp = h('input.txt', { value: normHex(hex), spellcheck: false, maxlength: 7 });
  const emit = (fromInput) => {
    const c = rgbToHex(...hsvToRgb(hh, ss, vv));
    sv.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hh}, 100%, 50%))`;
    svk.style.left = ss * 100 + '%'; svk.style.top = (1 - vv) * 100 + '%';
    huek.style.left = (hh / 360) * 100 + '%';
    prev.style.background = c;
    if (!fromInput) inp.value = c.toUpperCase();
    onChange(c);
  };
  const drag = (el, fn) => {
    const mv = (e) => { const r = el.getBoundingClientRect(); fn(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)); emit(); };
    el.addEventListener('pointerdown', (e) => { capturePointer(el, e); mv(e); el.onpointermove = mv; });
    el.addEventListener('pointerup', () => { el.onpointermove = null; pushRecent(rgbToHex(...hsvToRgb(hh, ss, vv))); });
  };
  drag(sv, (x, y) => { ss = x; vv = 1 - y; });
  drag(hue, (x) => { hh = x * 359.9; });
  inp.addEventListener('input', () => { if (isHex(inp.value)) { [hh, ss, vv] = rgbToHsv(...hexToRgb(inp.value)); emit(true); } });
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') Pop.close(pop); });
  const setHex = (c) => { [hh, ss, vv] = rgbToHsv(...hexToRgb(c)); emit(); pushRecent(normHex(c)); };
  const swatchRow = (list) => h('div.cp-sws', null, list.slice(0, 20).map((c) => h('button', { style: { background: c }, 'data-tip': c.toUpperCase(), onclick: () => setHex(c) })));
  const row = h('div.cp-row', null, prev, inp);
  if (window.EyeDropper) row.append(h('button.ib', { 'data-tip': 'Pick from screen', onclick: async () => { try { const r = await new EyeDropper().open(); setHex(r.sRGBHex); } catch {} } }, svgIcon('dropper')));
  const body = h('div.cp', null, sv, hue, row);
  if (o.swatches && o.swatches.length) body.append(h('div.cp-lbl', { text: o.swatchLabel || 'Palette' }), swatchRow(o.swatches));
  const rec = store.get(RECENT_KEY, []);
  if (rec.length) body.append(h('div.cp-lbl', { text: 'Recent' }), swatchRow(rec));
  if (o.actions) body.append(h('div.cp-foot', null, o.actions.map((a) => h('button.btn.sm', { class: a.danger ? 'danger' : '', onclick: () => { Pop.close(pop); a.do(); } }, a.icon ? svgIcon(a.icon) : null, a.l))));
  const pop = Pop.open(anchor, body, { side: o.side, keep: o.keep, onClose: o.onClose });
  emit();
  inp.select();
  return pop;
}
function colorCtl(p, value, onInput) {
  const wrap = h('div.row-c');
  const sw = h('button.sw', { style: { background: value } });
  const hx = h('input.hex', { value: String(value).toUpperCase(), spellcheck: false, maxlength: 7 });
  const set = (c) => { value = c; sw.style.background = c; hx.value = c.toUpperCase(); };
  sw.addEventListener('click', () => colorPicker(sw, value, (c) => { set(c); onInput(c); }, { swatches: App.currentPaletteHint() }));
  hx.addEventListener('change', () => { if (isHex(hx.value)) { const c = normHex(hx.value); set(c); onInput(c); } else hx.value = value.toUpperCase(); });
  hx.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') hx.blur(); });
  wrap.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    ptMenu(e, [{ h: p.l || 'Color' },
      { l: 'Edit color…', icon: 'dropper', do: () => sw.click() },
      { l: 'Copy hex', icon: 'clipboard', k: value.toUpperCase(), do: () => copyText(value.toUpperCase(), `Copied ${value.toUpperCase()}`) },
      { l: 'Paste hex', icon: 'clipboard', do: async () => { const m = await readHexes(); if (m?.length) { set(m[0]); onInput(m[0]); } else if (m) toast('No hex color on the clipboard', 'info'); } },
      ...(p.def && p.def !== value ? ['-', { l: 'Reset to default', icon: 'reset', do: () => { set(p.def); onInput(p.def); } }] : [])]);
  });
  wrap.append(sw, hx);
  wrap.set = set;
  return wrap;
}

// clipboard helpers shared by colour menus
const copyText = (t, msg) => navigator.clipboard?.writeText(t).then(() => toast(msg || 'Copied'), () => toast('Clipboard is not available', 'err'));
async function readHexes() { try { const m = (await navigator.clipboard.readText()).match(/(?:#|\b)[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)?.filter((x) => x.startsWith('#') || /\d/.test(x)); return m ? m.map((x) => normHex(x)) : []; } catch { toast('Clipboard is not available', 'err'); return null; } }

// ---------- palette editor ----------
function paletteName(pal) {
  const k = pal.map((c) => c.toLowerCase()).join(',');
  const f = PALETTES.find((p) => p.c.join(',').toLowerCase() === k);
  return f ? f.n : 'Custom';
}
function paletteLibrary(anchor, onPick, o = {}) {
  const groups = [...new Set(PALETTES.map((p) => p.g))];
  const user = store.get('userPalettes', []);
  const curKey = (o.current || []).join();
  let picked = false, q = '';
  const list = h('div.pl-list');
  const item = (p) => h('button.pl-item', { class: p.c.join() === curKey ? 'on' : '', onclick: () => { picked = true; Pop.close(pop); onPick(p.c.slice()); }, onmouseenter: () => o.preview && o.preview(p.c.slice()) },
    h('span.strip', null, p.c.map((c) => h('i', { style: { background: c } }))), h('span.nm', { text: p.n }), h('span.ct', { text: p.c.length }));
  const draw = () => {
    list.innerHTML = '';
    const all = [...user.map((p) => ({ ...p, g: 'Saved' })), ...PALETTES].filter((p) => !q || (p.n + ' ' + p.g).toLowerCase().includes(q));
    for (const g of ['Saved', ...groups]) { const ps = all.filter((p) => p.g === g); if (ps.length) list.append(h('div.pl-g', { text: g }), ...ps.map(item)); }
    if (!list.children.length) list.append(h('div.hint', { text: 'No palettes match.', style: { padding: '18px', textAlign: 'center' } }));
  };
  const search = h('input', { placeholder: `Search ${PALETTES.length + user.length} palettes…`, oninput: (e) => { q = e.target.value.toLowerCase(); draw(); }, onkeydown: (e) => e.stopPropagation() });
  const body = h('div.pl', null, h('div.pl-top', null, h('div.search', null, svgIcon('search'), search), o.preview ? h('div.pl-tip', { text: 'Hover to preview on the canvas' }) : null), list);
  draw();
  const pop = Pop.open(anchor, body, { ...o, cls: 'pl-pop', onClose: () => { if (!picked && o.preview) o.preview(null); } });
  setTimeout(() => { search.focus(); list.querySelector('.pl-item.on')?.scrollIntoView({ block: 'center' }); });
  return pop;
}
const QUICK_PALETTES = ['B/W', 'Pocket Green', 'Cyberpunk', 'Vaporwave', 'Amber', 'Synthwave', 'Newsprint', 'Thermal'];
function paletteCtl(p, value, onInput, o = {}) {
  let pal = (value || []).slice();
  const wrap = h('div.pal');
  const strip = h('div.pal-strip');
  const name = h('span.pal-name'), count = h('span.pal-count');
  const emit = () => { draw(); onInput(pal.slice()); };
  const draw = () => {
    strip.innerHTML = '';
    pal.forEach((c, i) => {
      const cell = h('div.c', { style: { background: c }, 'data-tip': c.toUpperCase() });
      cell.addEventListener('pointerdown', (e) => { if (e.button === 0) startDrag(e, i, cell); });
      cell.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); swatchMenu(e, i); });
      // quick remove: a small × on hover (palettes keep at least two colors)
      if (pal.length > 2) cell.append(h('button.c-x', { 'aria-label': 'Remove color', 'data-tip': 'Remove color', onpointerdown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); pal.splice(i, 1); emit(); } }, svgIcon('close', 10)));
      strip.append(cell);
    });
    name.textContent = paletteName(pal); count.textContent = `${pal.length} colors`;
    $$('.pal-q', quick).forEach((b) => b.classList.toggle('on', b.dataset.c === pal.join()));
  };
  // hover previews on the canvas without committing; leaving restores
  const preview = (c) => { if (o.preview) o.preview(c || pal.slice()); };
  const quick = h('div.pal-quick', null, QUICK_PALETTES.map(paletteByName).filter(Boolean).map((qp) => h('button.pal-q', { 'data-c': qp.c.join(), 'data-tip': qp.n, onclick: () => { pal = qp.c.slice(); emit(); }, onmouseenter: () => preview(qp.c.slice()), onmouseleave: () => preview(null) }, qp.c.map((c) => h('i', { style: { background: c } })))));
  let dragging = null;
  const startDrag = (e, i, cell) => {
    const r = strip.getBoundingClientRect();
    dragging = { i, x: e.clientX, moved: false };
    capturePointer(cell, e);
    cell.onpointermove = (ev) => {
      if (Math.abs(ev.clientX - dragging.x) > 5) dragging.moved = true;
      if (!dragging.moved) return;
      cell.classList.add('dragging');
      const j = clamp(Math.floor(((ev.clientX - r.left) / r.width) * pal.length), 0, pal.length - 1);
      if (j !== dragging.i) {
        // move the node itself: redrawing the strip would destroy the cell holding the pointer capture
        const [c] = pal.splice(dragging.i, 1); pal.splice(j, 0, c);
        strip.insertBefore(cell, j > dragging.i ? strip.children[j].nextSibling : strip.children[j]);
        dragging.i = j; onInput(pal.slice()); name.textContent = paletteName(pal);
      }
    };
    cell.onpointerup = () => {
      cell.onpointermove = null; cell.classList.remove('dragging');
      const moved = dragging.moved; const idx = dragging.i; dragging = null;
      if (moved) draw(); else editAt(idx);
    };
  };
  const move = (i, j) => { if (j < 0 || j >= pal.length) return; const [c] = pal.splice(i, 1); pal.splice(j, 0, c); emit(); };
  const swatchMenu = (e, i) => {
    const c = pal[i].toUpperCase();
    ptMenu(e, [{ h: `Color ${i + 1} · ${c}` },
      { l: 'Edit color…', icon: 'dropper', do: () => editAt(i) },
      { l: 'Copy hex', icon: 'clipboard', k: c, do: () => copyText(c, `Copied ${c}`) },
      { l: 'Paste over this color', icon: 'clipboard', do: async () => { const m = await readHexes(); if (m?.length) { pal[i] = m[0]; emit(); } else if (m) toast('No hex color on the clipboard', 'info'); } },
      '-',
      { l: 'Duplicate', icon: 'duplicate', do: () => { if (pal.length < 32) { pal.splice(i + 1, 0, pal[i]); emit(); } } },
      { l: 'Insert color after', icon: 'plus', do: () => { if (pal.length < 32) { const a = hexToRgb(pal[i]), b = hexToRgb(pal[Math.min(i + 1, pal.length - 1)]); pal.splice(i + 1, 0, rgbToHex(...a.map((v, k) => Math.round((v + b[k]) / 2 + (i === pal.length - 1 ? 30 : 0))).map((v) => Math.min(255, v)))); emit(); } } },
      { l: 'Move left', icon: 'chevright', do: () => move(i, i - 1) },
      { l: 'Move right', icon: 'chevright', do: () => move(i, i + 1) },
      '-',
      { l: 'Remove color', icon: 'trash', do: () => { if (pal.length > 2) { pal.splice(i, 1); emit(); } else toast('A palette needs at least 2 colors', 'info'); } }]);
  };
  const paletteMenu = (e) => {
    e.preventDefault();
    ptMenu(e, [{ h: 'Palette' },
      { l: 'Add color', icon: 'plus', do: () => tools.firstChild.click() },
      { l: 'Browse library…', icon: 'palette', do: () => head.querySelector('.pal-lib').click() },
      { l: 'Generate harmony', icon: 'dice', do: () => { pal = generatePalette(Math.max(2, pal.length)); emit(); } },
      { l: 'Extract from image', icon: 'wand', do: () => { const px = App.sourcePixels(); if (px) { pal = extractPalette(px, Math.max(2, pal.length)); emit(); } } },
      '-',
      { l: 'Reverse order', icon: 'reverse', do: () => { pal.reverse(); emit(); } },
      { l: 'Sort dark → light', icon: 'sort', do: () => { pal = sortByLuma(pal); emit(); } },
      '-',
      { l: 'Copy hex codes', icon: 'clipboard', do: () => copyText(pal.join(' ').toUpperCase(), 'Palette copied') },
      { l: 'Paste hex codes', icon: 'clipboard', do: async () => { const m = await readHexes(); if (m && m.length >= 2) { pal = m.slice(0, 32); emit(); toast(`Pasted ${pal.length} colors`); } else if (m) toast('Copy at least 2 hex colors first', 'info'); } },
      ...(o.def ? [] : []),
    ]);
  };
  const editAt = (i) => {
    const cell = strip.children[i]; if (!cell) return;
    cell.classList.add('sel');
    colorPicker(cell, pal[i], (c) => { pal[i] = c; cell.style.background = c; onInput(pal.slice()); name.textContent = paletteName(pal); }, {
      swatches: pal, onClose: () => draw(),
      actions: [
        { l: 'Duplicate', icon: 'duplicate', do: () => { if (pal.length < 32) { pal.splice(i + 1, 0, pal[i]); emit(); } } },
        { l: 'Remove', icon: 'trash', danger: true, do: () => { if (pal.length > 2) { pal.splice(i, 1); emit(); } else toast('A palette needs at least 2 colors', 'info'); } },
      ],
    });
  };
  const head = h('div.pal-head', null, h('div.pal-id', null, name, count),
    h('button.btn.sm.pal-lib', { 'data-tip': 'Browse 60+ palettes. Hover to preview.', onclick: (e) => paletteLibrary(e.currentTarget, (c) => { pal = c; emit(); }, { align: 'right', current: pal, preview: o.preview ? (c) => preview(c) : null }) }, svgIcon('palette'), 'Library', svgIcon('chevdown')),
    h('button.ib.sm', { 'data-tip': 'More palette tools', onclick: (e) => menu(e.currentTarget, [
      { l: 'Reverse order', icon: 'reverse', do: () => { pal.reverse(); emit(); } },
      { l: 'Sort dark → light', icon: 'sort', do: () => { pal = sortByLuma(pal); emit(); } },
      '-',
      { l: 'Copy hex codes', icon: 'clipboard', do: () => { navigator.clipboard?.writeText(pal.join(' ')).then(() => toast('Palette copied')); } },
      { l: 'Paste hex codes', icon: 'clipboard', do: async () => { try { const t = await navigator.clipboard.readText(); const m = t.match(/#?[0-9a-f]{6}\b/gi); if (m && m.length >= 2) { pal = m.slice(0, 32).map((x) => normHex(x)); emit(); toast(`Pasted ${pal.length} colors`); } else toast('No hex colors found on clipboard', 'err'); } catch { toast('Clipboard is not available', 'err'); } } },
      { l: 'Save to my palettes', icon: 'save', do: () => { const u = store.get('userPalettes', []); u.unshift({ g: 'Saved', n: `My palette ${u.length + 1}`, c: pal.slice() }); store.set('userPalettes', u.slice(0, 40)); toast('Palette saved'); } },
    ], { align: 'right' }) }, svgIcon('more')));
  const tools = h('div.pal-tools', null,
    h('button.btn.sm.ghost.pal-add', { 'data-tip': 'Add a color', onclick: () => { if (pal.length >= 32) return; const a = hexToRgb(pal[pal.length - 1] || '#ffffff'); pal.push(rgbToHex(...a.map((v) => Math.min(255, v + 40)))); emit(); } }, svgIcon('plus')),
    h('button.btn.sm.ghost', { 'data-tip': 'Generate a harmonious palette', onclick: () => { pal = generatePalette(Math.max(2, pal.length)); emit(); } }, svgIcon('dice'), 'Harmony'),
    h('button.btn.sm.ghost', { 'data-tip': 'Pull the main colors out of your image', onclick: () => { const px = App.sourcePixels(); if (px) { pal = extractPalette(px, Math.max(2, pal.length)); emit(); toast('Palette extracted from source'); } } }, svgIcon('wand'), 'From image'));
  wrap.addEventListener('contextmenu', (e) => { if (!e.target.closest('.pal-strip .c')) paletteMenu(e); });
  wrap.append(head, strip, quick, tools);
  draw();
  wrap.set = (v) => { pal = v.slice(); draw(); };
  return wrap;
}

// ---------- generic param control + LFO ----------
function paramRow(p, value, onInput, o = {}) {
  let ctl;
  switch (p.t) {
    case 'range': ctl = slider(p, value, onInput, o); break;
    case 'select': ctl = selectCtl(p, value, onInput, o); break;
    case 'seg': ctl = segCtl(p, value, onInput); break;
    case 'bool': ctl = h('div.row-c', null, toggleCtl(value, onInput)); break;
    case 'color': ctl = colorCtl(p, value, onInput); break;
    case 'palette': ctl = paletteCtl(p, value, onInput, o); break;
    case 'text': ctl = textCtl(p, value, onInput); break;
    case 'image': ctl = imageCtl(p, value, onInput); break;
    default: ctl = h('div', { text: String(value) });
  }
  const full = p.t === 'palette' || (p.t === 'text' && p.multiline);
  const lab = h('div.row-l', null, h('span', { text: p.l }));
  if (p.tip) lab.dataset.tip = p.tip;
  lab.addEventListener('dblclick', () => { if (o.onReset) o.onReset(); });
  // right-click any setting (except colors and palettes, which have their own menus)
  if (p.t !== 'color' && p.t !== 'palette') lab.addEventListener('contextmenu', (e) => { e.preventDefault(); rowMenu(e); });
  const rowMenu = (e) => ptMenu(e, [{ h: p.l },
    ...(o.onReset ? [{ l: 'Reset to default', icon: 'reset', d: p.def != null && typeof p.def !== 'object' ? `Default: ${p.opts ? (p.opts.find((x) => x.v === p.def)?.l ?? p.def) : p.def}${p.unit || ''}` : null, do: () => o.onReset() }] : []),
    ...(p.t === 'range' || p.t === 'text' ? [{ l: 'Copy value', icon: 'clipboard', do: () => copyText(String(o.get ? o.get() : value)) }] : [])]);
  if (p.t === 'range' || p.t === 'select' || p.t === 'seg' || p.t === 'bool') ctl.addEventListener('contextmenu', (e) => { e.preventDefault(); rowMenu(e); });
  const row = h('div.row', { class: full ? 'full' : '' }, lab, ctl);
  if (full) row.style.gridTemplateColumns = 'minmax(0, 1fr)';
  row.ctl = ctl;
  return row;
}

// header for the motion sub-panels: what it is, and an × to remove it (right-click works too)
function motionHead(icon, title, onRemove, tip) {
  return h('div.mp-head', null, svgIcon(icon), h('span', { text: title }), h('span.grow'),
    onRemove ? h('button.ib.sm.mp-x', { 'data-tip': tip, onclick: onRemove }, svgIcon('close')) : null);
}
function motionMenu(el, label, onRemove) {
  if (onRemove) el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); ptMenu(e, [{ h: label }, { l: `Remove ${label.toLowerCase()}`, icon: 'close', do: onRemove }]); });
  return el;
}
function ixPanel(p, x, onChange, onRemove) {
  const set = (k, v) => { x[k] = v; onChange(x); };
  return motionMenu(h('div.lfo-panel.ix-panel', null, motionHead('cursor', 'Interaction', onRemove, 'Stop reacting'),
    paramRow({ k: 'src', l: 'Reacts to', t: 'select', opts: Object.entries(IX_SOURCES).map(([v, d]) => ({ v, l: d.l })) }, x.src, (v) => set('src', v)),
    paramRow({ k: 'amount', l: 'Amount', t: 'range', min: -1, max: 1, step: 0.01, def: 0.5, tip: 'How far it pushes the setting. Negative reverses the direction.' }, x.amount, (v) => set('amount', v)),
    paramRow({ k: 'smooth', l: 'Smoothing', t: 'range', min: 0, max: 0.98, step: 0.01, def: 0.6, tip: 'Higher feels heavier and more fluid.' }, x.smooth ?? 0.6, (v) => set('smooth', v)),
    x.src === 'scroll' ? paramRow({ k: 'sp', l: 'Preview scroll', t: 'range', min: 0, max: 1, step: 0.01, def: 0, tip: 'Simulates page scroll here. In a web embed it follows the real scroll position.' }, IX.scroll, (v) => { IX.scroll = v; App.dirty = true; }) : null), 'Interaction', onRemove);
}
function lfoPanel(p, mod, onChange, onRemove) {
  const m = mod;
  const set = (k, v) => { m[k] = v; onChange(m); };
  return motionMenu(h('div.lfo-panel', null, motionHead('lfo', 'Animation', onRemove, 'Stop animating'),
    paramRow({ k: 'wave', l: 'Wave', t: 'select', opts: WAVES.map((w) => ({ v: w, l: w[0].toUpperCase() + w.slice(1) })) }, m.wave, (v) => set('wave', v)),
    paramRow({ k: 'rate', l: 'Cycles', t: 'range', min: -8, max: 8, step: 1, def: 1, unit: '×', tip: 'Cycles per loop. Whole numbers keep the loop seamless.' }, m.rate, (v) => set('rate', v)),
    paramRow({ k: 'depth', l: 'Depth', t: 'range', min: 0, max: 1, step: 0.01, def: 0.5 }, m.depth, (v) => set('depth', v)),
    paramRow({ k: 'offset', l: 'Phase', t: 'range', min: 0, max: 1, step: 0.01, def: 0 }, m.offset || 0, (v) => set('offset', v))), 'Animation', onRemove);
}
