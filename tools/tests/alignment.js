// Every card, title, icon and button in both panels sits on the shared edges (--edge, --pad), in every tab and state.
// Also: canvas, tabs and stack start on one line, and no label is cut. Run it at several sizes: W=1100 H=700 sh tools/tests/run.sh alignment
window.__m = (label) => {
  const r = (e) => e.getBoundingClientRect(), vis = (e) => { const b = r(e); return b.width > 2 && b.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
  const bad = [], near = (a, b) => Math.abs(a - b) < 0.6, q = (s) => [...document.querySelectorAll(s)].filter(vis);
  const edge = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--edge')), pad = 16;
  const name = (e) => (e.id ? '#' + e.id : '.' + String(e.className).split(' ').join('.')) + ' "' + e.textContent.trim().slice(0, 18) + '"';
  const chk = (what, e, got, want) => { if (!near(got, want)) bad.push(`${label} ${what} ${name(e)}: ${got.toFixed(1)} want ${want.toFixed(1)}`); };
  // panels: every direct child spans edge to edge
  for (const p of q('.panel')) { const b = r(p), L = b.left + edge, R = b.right - edge;
    for (const e of q('#' + p.id + ' .tabs, #' + p.id + ' .stack-card, #' + p.id + ' .insp-line, #' + p.id + ' .inspector > *')) { if (getComputedStyle(e).display === 'none') continue; chk('L', e, r(e).left, L); chk('R', e, r(e).right, R); }
    for (const e of [...p.querySelectorAll('.tab-body')].filter(vis).flatMap((t) => [...t.children]).filter(vis)) { chk('L', e, r(e).left, L); chk('R', e, r(e).right, R); }
    for (const g of [...p.querySelectorAll('.grp')].filter(vis)) { const gb = r(g);
      for (const i of [...g.querySelectorAll('.grp-i, .insp-h .l-ico')].filter(vis)) chk('icon', i, r(i).left, L + pad);
      for (const e of [...g.children].filter(vis)) { if (e.matches('.grp-h, .fx-list')) continue; chk('inL', e, r(e).left, gb.left + pad); chk('inR', e, r(e).right, gb.right - pad); }
      for (const i of [...g.querySelectorAll('.fx-item .t')].filter(vis)) chk('fx', i, r(i).left, gb.left + pad);
    }
    for (const t of [...p.querySelectorAll('.grp-t, .ph-title, .insp-title, .l-name, .insp-title')].filter(vis)) chk('title', t, r(t).left, L + pad + 38);
    for (const i of [...p.querySelectorAll('.layer .l-ico')].filter(vis)) chk('icon', i, r(i).left, L + pad);
    for (const i of [...p.querySelectorAll('.layer .l-eye .ico, .insp-actions .ib:last-child .ico, #btnAddFx')].filter(vis)) if (Math.abs(r(i).right - (R - pad)) > 7) bad.push(`${label} right ${name(i)} ${r(i).right} vs ${R - pad}`);
  }
  if (innerWidth > 900) {
    const v = r(document.querySelector('.viewport')), top = (s) => { const e = document.querySelector(s); chk('top', e, r(e).top, v.top); };
    top('.tabs'); top('.stack-card');
    const s = document.querySelector('#search'); chk('searchL', s, r(s).left, v.left);
    const x = document.querySelector('#btnExport'), c = document.querySelector('.stack-card'); chk('exportR', x, r(x).right, r(c).right);
    const t = document.querySelector('.timeline'); chk('tlL', t, r(t.firstElementChild).left, v.left); chk('tlR', t, r([...t.children].filter(vis).pop()).right, v.right);
    const bm = document.querySelector('.brand-mark'); chk('brand', bm, r(bm).left + 3, edge);
  }
  // anything sticking out of its parent card, or cut off
  for (const e of q('.stack-head > *, .topbar > *, .timeline > *')) { const pb = r(e.parentElement); if (r(e).right > pb.right + .6 || r(e).left < pb.left - .6) bad.push(`${label} spills ${name(e)}`); }
  for (const e of q('.btn, .chip-btn, .seg button, .ph-count, .grp-t, .row-l span, .tb-btn, .bm-t span, .bm-t b, .selbox')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${label} cut ${name(e)} ${e.scrollWidth}>${e.clientWidth}`);
  if (document.documentElement.scrollWidth > innerWidth) bad.push(label + ' page overflow');
  return bad;
};
const A = __phosphor.App, U = __phosphor.UI, W = (t) => new Promise((r) => setTimeout(r, t)), out = [], phone = innerWidth <= 900;
const go = async (l) => { await W(350); out.push(...__m(l)); };
const L = (t) => { if (phone) U.mobile && U.mobile(t); else U.tab(t); };
for (const t of ['templates', 'looks', 'effects', 'sources']) { L(t); await go(t); }
if (phone) U.mobile('stack');
await go('fx'); A.select('src'); await go('src media'); A.select('adj'); await go('adj');
const T = __phosphor.TEMPLATES.find((t) => t.n === 'Hyperspace Hero'); A.applyTemplate(T); await W(1200); if (phone) U.mobile('stack');
A.select('src'); await go('src gen'); const ls = A.doc.layers; if (ls[0]) { A.select(ls[0].id); await go('fx2'); }
for (const b of document.querySelectorAll('.inspector .more, .inspector .adv-btn, .inspector button')) if (/More settings/.test(b.textContent)) b.click();
await go('more');
document.querySelector('#modeSeg [data-mode=simple]').click(); await go('simple');
document.querySelector('#modeSeg [data-mode=pro]').click();
[...A.doc.layers].forEach((l) => A.removeLayer(l.id)); await go('empty');
return { w: innerWidth + 'x' + innerHeight, problems: [...new Set(out)] };
