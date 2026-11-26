import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(Boolean);
  return c.find(p => existsSync(p));
}

export async function launch({ userDataDir, headless = true, width = 1440, height = 900, args = [] }) {
  const chrome = findChrome();
  if (!chrome) throw new Error('Chrome not found. Set its path in the CHROME_PATH environment variable.');
  const flags = [
    headless ? '--headless=new' : null,
    `--user-data-dir=${userDataDir}`,
    '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
    '--disable-sync', '--disable-default-apps', '--disable-client-side-phishing-detection', '--disable-domain-reliability',
    '--metrics-recording-only', '--disable-features=MediaRouter,OptimizationHints,Translate,AutofillServerCommunication',
    '--host-resolver-rules=MAP * ~NOTFOUND',
    `--window-size=${width},${height}`, '--hide-scrollbars', ...args, 'about:blank'
  ].filter(Boolean);
  const proc = spawn(chrome, flags, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', d => { stderr = (stderr + d).slice(-200000); });
  const toChrome = proc.stdio[3], fromChrome = proc.stdio[4];
  let buf = Buffer.alloc(0), nextId = 0;
  const pending = new Map(), handlers = new Set();
  fromChrome.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    let i;
    while ((i = buf.indexOf(0)) >= 0) {
      const msg = JSON.parse(buf.subarray(0, i).toString('utf8'));
      buf = buf.subarray(i + 1);
      if (msg.id != null && pending.has(msg.id)) {
        const p = pending.get(msg.id); pending.delete(msg.id);
        if (msg.error) p.rej(new Error(`${p.method}: ${msg.error.message} ${msg.error.data || ''}`)); else p.res(msg.result);
      } else for (const h of handlers) { try { h(msg); } catch (e) { console.error(e); } }
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
    const id = ++nextId;
    pending.set(id, { res, rej, method });
    toChrome.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  const on = h => { handlers.add(h); return () => handlers.delete(h); };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), sleep(3000)]); } catch {   }
    await new Promise(r => { if (proc.exitCode != null) return r(); proc.once('exit', r); setTimeout(() => { try { proc.kill('SIGKILL'); } catch {} r(); }, 5000); });
  };
  return { proc, send, on, close, stderr: () => stderr };
}

export async function attach(browser, targetId) {
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, sessionId);
  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('evaluate: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
    return r.result.value;
  };
  return { sessionId, targetId, send, eval: evaluate };
}

export async function waitFor(fn, { timeout = 10000, step = 100 } = {}) {
  const t0 = Date.now();
  let last;
  while (Date.now() - t0 < timeout) {
    last = await fn();
    if (last) return last;
    await sleep(step);
  }
  return last;
}
