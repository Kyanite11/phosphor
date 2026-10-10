// node shot.mjs <url> <out-prefix> <jobs.json>
// jobs: [{ name, js, wait, clip:[x,y,w,h] }]  -> <out-prefix>-<name>.png at 2x
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
const [,, url, prefix, jobsFile] = process.argv;
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
const port = 9400 + Math.floor(Math.random() * 400);
const prof = mkdtempSync('/private/tmp/claude-501/shotprof-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, '--no-first-run', '--disable-extensions', '--window-size=1512,900', '--force-device-scale-factor=2', '--use-angle=metal', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const call = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) { await sleep(300); try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = l.find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
  const VW = +(process.env.W || 1512), VH = +(process.env.H || 900), MOB = VW < 900;
  await call('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 2, mobile: MOB });
  if (MOB) await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // optional: PRE=<file.js> runs before any page script (for instrumenting)
  if (process.env.PRE) { await call('Page.enable'); await call('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(process.env.PRE, 'utf8') }); }
  await call('Page.navigate', { url }); await sleep(3500);
  for (const j of jobs) {
    if (j.js) { const r = await call('Runtime.evaluate', { expression: `(async()=>{${j.js}})()`, awaitPromise: true, returnByValue: true }); if (r?.exceptionDetails) console.log(j.name, 'ERR', JSON.stringify(r.exceptionDetails).slice(0, 300)); else if (r?.result?.value !== undefined) console.log(j.name, JSON.stringify(r.result.value).slice(0, 8000)); }
    if (j.hover) { await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: j.hover[0] - 20, y: j.hover[1] }); await sleep(60); await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: j.hover[0], y: j.hover[1] }); }
    await sleep(j.wait ?? 700);
    const [x, y, w, h] = j.clip || [0, 0, VW, VH];
    const s = await call('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 1 } });
    writeFileSync(`${prefix}-${j.name}.png`, Buffer.from(s.data, 'base64'));
  }
} catch (e) { console.log('ERR', e.message); }
chrome.kill('SIGKILL'); process.exit(0);
