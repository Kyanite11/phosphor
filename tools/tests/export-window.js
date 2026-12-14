// Opens Export on a still, text, animated, heavy, video, GIF and webcam picture and clicks every format:
// nothing may move by a pixel, scroll or be cut off. For desktop sizes (phones scroll by design).
document.querySelectorAll('body > a, body > div').forEach(e=>{if(/TEST COPY/.test(e.textContent)&&!e.id)e.hidden=true;});
const A=__phosphor.App,W=t=>new Promise(r=>setTimeout(r,t)),out=[],max={};
const box=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.width,b.height].map(v=>v.toFixed(1)).join()};
const tpl=n=>A.applyTemplate(__phosphor.TEMPLATES.find(t=>t.n===n));
const run=async(label)=>{
  document.querySelector('#btnExport').click();await W(450);
  const snap=()=>({modal:box(document.querySelector('.modal')),preview:box(document.querySelector('.ex-preview')),tiles:[...document.querySelectorAll('.ex-fmt')].map(box).join('|'),name:box(document.querySelector('.ex-opts .row')),go:box(document.querySelector('.modal-f .btn-primary')),close:box(document.querySelector('.modal-h .ib'))});
  const base=snap();
  const test=(n)=>{const s=snap();for(const k in s)if(s[k]!==base[k])out.push(`${label}/${n}: ${k} moved ${base[k].slice(0,40)} > ${s[k].slice(0,40)}`);
    for(const q of ['.modal-b','.ex-opts','.ex-formats','.ex-main','.ex-grid','.modal-f']){const e=document.querySelector(q);if(e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1)out.push(`${label}/${n}: ${q} overflow ${e.scrollHeight}>${e.clientHeight} ${e.scrollWidth}>${e.clientWidth}`);}
    const o=document.querySelector('.ex-opts'),h=Math.max(...[...o.querySelectorAll('.row,.hint,.ex-half,.ex-step')].map(c=>c.getBoundingClientRect().bottom))-o.getBoundingClientRect().top;max[n]=Math.max(max[n]||0,Math.round(h));
    for(const b of document.querySelectorAll('.ex-opts .seg button,.ex-opts .btn,.ex-opts .row-l span,.ex-warn,.ex-fmt .n'))if(b.scrollWidth>b.clientWidth+1)out.push(`${label}/${n}: cut "${b.textContent}"`);};
  for(const b of [...document.querySelectorAll('.ex-fmt')]){b.click();await W(60);const n=b.querySelector('.n').textContent;test(n);
    if(n==='Web embed'){[...document.querySelectorAll('.modal-f .btn')].find(x=>/How to/.test(x.textContent)).click();await W(60);test('guide');[...document.querySelectorAll('.modal-f .btn')].find(x=>/Back to/.test(x.textContent)).click();await W(60);
      [...document.querySelectorAll('.ex-opts .seg button')].find(x=>/Standalone/.test(x.textContent)).click();await W(60);test('standalone');[...document.querySelectorAll('.ex-opts .seg button')].find(x=>/Embed script/.test(x.textContent)).click();}}
  document.querySelector('.modal-h .ib').click();await W(300);
};
await run('still');tpl('Classic ASCII');await W(900);await run('ascii');tpl('Hyperspace Hero');await W(900);await run('anim');
A.addLayer('diffusion');A.addLayer('halftone');A.addLayer('bloom');await W(900);await run('cpu');
tpl('Bayer Duotone');await W(900);A.addLayer('diffusion');await W(500);const k=A.media.kind;for(const m of ['video','frames','webcam']){A.media.kind=m;await run(m);A.media.kind=k;}
return {w:innerWidth+'x'+innerHeight,problems:[...new Set(out)],tallest:max};
