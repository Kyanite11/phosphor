window.__blobs=[]; (()=>{ const oc=URL.createObjectURL; URL.createObjectURL=(b)=>{ window.__blobs.push(b); return oc.call(URL,b); }; })();
// downloads are faked only when an automated test asks for it (?stub in the URL); otherwise they are real
if (/[?&]stub\b/.test(location.search)) { const oclick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ window.__lastDl=this.download; }; }
else { const oclick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click=function(){ window.__lastDl=this.download; return oclick.call(this); }; }
// a loud banner so the test copy is never mistaken for the real app
addEventListener('DOMContentLoaded', () => { const b = document.createElement('a'); b.href = location.origin + '/'; b.textContent = 'TEST COPY · separate saved work · open the real app →'; b.style.cssText = 'position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:9999;padding:5px 12px;border-radius:12px;background:#ff2a6d;color:#fff;font:700 11px/1 system-ui,sans-serif;letter-spacing:.06em;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.4)'; document.body.append(b); });
window.__loadTest = async (i=0)=>{ const b=await (await fetch(window.__testImgs[i])).blob(); await window.__phosphor.App.loadFile(new File([b],'cyberpunk.jpg',{type:'image/jpeg'})); };
window.__show = (list, cols=2, w=800, h=450) => { const {App,EFFECTS}=window.__phosphor; const E=App.engine; E.ns='sheet';
 let ov=document.getElementById('sheet'); if(ov) ov.remove(); ov=document.createElement('div'); ov.id='sheet';
 ov.style.cssText=`position:fixed;inset:0;z-index:999;background:#111;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px;font:12px monospace;color:#fff;overflow:auto`; document.body.append(ov);
 for (const [type,p] of list){ const d={...App.doc, layers:(Array.isArray(type)?type:[[type,p]]).map(([t,pp],i)=>({id:'q'+i+t,type:t,on:true,opacity:1,blend:'normal',p:{...EFFECTS[t].params.reduce((o,x)=>(o[x.k]=x.def,o),{}),...(pp||{})},mods:{},seed:3}))};
  const c=document.createElement('canvas'); c.width=w;c.height=h; c.style.width='100%'; c.style.imageRendering='pixelated';
  c.getContext('2d').putImageData(new ImageData(E.renderPixels(d,{w,h,scale:1,phase:.25,time:1}),w,h),0,0);
  const d2=document.createElement('div'); d2.append(c, Object.assign(document.createElement('div'),{textContent:JSON.stringify(type).slice(0,70)})); ov.append(d2); } return 'ok'; };
