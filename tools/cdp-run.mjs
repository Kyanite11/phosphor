// Launch headless Chrome on a page, wait for #result, print it.
import { spawn } from 'node:child_process';
const [,, url, timeoutS = '120', extra = ''] = process.argv;
const port = 9333 + Math.floor(Math.random() * 500);
const prof = process.env.PROF;
const args = ['--headless=new', `--user-data-dir=${prof}`, `--remote-debugging-port=${port}`, '--no-first-run', '--disable-extensions', '--autoplay-policy=no-user-gesture-required', ...extra.split(' ').filter(Boolean), url];
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args, { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws; let id = 0; const pending = new Map();
const call = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
try {
  let target;
  for (let i = 0; i < 50 && !target; i++) { await sleep(300); try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = l.find((t) => t.type === 'page'); } catch {} }
  if (!target) throw new Error('no page target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d.result); pending.delete(d.id); } };
  const t0 = Date.now(); let out = null;
  while (Date.now() - t0 < +timeoutS * 1000) {
    await sleep(1000);
    const r = await call('Runtime.evaluate', { expression: "document.getElementById('result')?.textContent || ''", returnByValue: true });
    if (r?.result?.value) { out = r.result.value; break; }
  }
  console.log(out || 'TIMEOUT');
} catch (e) { console.log('ERR', e.message); }
chrome.kill('SIGKILL');
process.exit(0);
