// node tools/reel.mjs <out.mp4> <w> <h> [fps] — renders the showreel via headless Chrome (serve the folder on :5178 first)
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
const [,, outFile, w = '1920', h = '1080', fps = '30'] = process.argv;
const port = 9800 + Math.floor(Math.random() * 100), prof = mkdtempSync('/private/tmp/claude-501/reelprof-');
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, '--no-first-run', '--use-angle=metal', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const call = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }))?.result?.value;
try {
  let target; for (let i = 0; i < 50 && !target; i++) { await sleep(300); try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch {} }
  ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
  await call('Emulation.setDeviceMetricsOverride', { width: 1512, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: 'http://localhost:5178/test.html?stub' }); await sleep(4000);
  await ev(`window.__reelOpts = { w: ${+w}, h: ${+h}, fps: ${+fps} }; 1`);
  await ev(readFileSync(new URL('./reel.js', import.meta.url), 'utf8'));
  const t0 = Date.now(); let title = '';
  while (Date.now() - t0 < 900000) { await sleep(2000); title = await ev('document.title'); if (title.startsWith('REEL')) break; }
  if (title !== 'REEL DONE') throw new Error(await ev('window.__reelErr') || 'timed out');
  const len = await ev('window.__reelB64.length'); let b64 = '';
  for (let i = 0; i < len; i += 4e6) b64 += await ev(`window.__reelB64.slice(${i}, ${i + 4e6})`);
  writeFileSync(outFile, Buffer.from(b64, 'base64'));
  const th = await ev('window.__thumbs'); (th || []).forEach((d, i) => writeFileSync(outFile.replace(/\.mp4$/, `-scene${i + 1}.jpg`), Buffer.from(d.split(',')[1], 'base64')));
  console.log(JSON.stringify(await ev('window.__reelInfo')), 'seconds to render:', Math.round((Date.now() - t0) / 1000));
} catch (e) { console.log('ERR', e.message); }
chrome.kill('SIGKILL'); process.exit(0);
