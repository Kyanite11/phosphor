const P = window.__phosphor, A = P.App, out = {};
const run = async (label) => {
  const r = await P.Web.build({ webPkg: 'html', webFps: 60, webDpr: 1, webPointer: true, webMotion: true }); const html = await r.blob.text();
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:400px;z-index:9999;border:0'; document.body.append(f);
  const errs = []; f.contentWindow.onerror = (m) => errs.push(m); f.contentWindow.console.error = (...a) => errs.push(String(a[0]).slice(0, 140));
  f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close(); await new Promise((res) => setTimeout(res, 2500));
  const cv = f.contentDocument.querySelector('canvas'); out[label] = { kb: Math.round(r.blob.size / 1024), shown: cv?.style.opacity, errs }; f.remove();
};
for (const n of ['Particle Portrait', 'Signal Tracker', 'Touch the Water', 'Magnifier', 'Featured Artist', 'First Light', 'Iridescent Badge', 'Fluted Light', 'Lo-fi Clouds Card', 'Silk Ribbon', 'Hyperspace Hero', 'Watercolor Ink', 'Glass Smear', 'Nebula Hero', 'Glow Card', 'Converge', 'Ember Blinds', 'Tilt Card', 'Scroll Reveal', 'Text Scramble']) { A.applyTemplate(P.TEMPLATES.find((t) => t.n === n)); await new Promise((r) => setTimeout(r, 400)); await run(n); }
const resp = await fetch('test-assets/house.obj'); await A.loadModel(new File([await resp.blob()], 'house.obj')); await new Promise((r) => setTimeout(r, 500)); await run('customModel');
return out;
