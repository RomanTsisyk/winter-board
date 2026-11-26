import { mkdirSync, rmSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, attach, sleep, waitFor } from '../tools/cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = join(ROOT, 'extension');
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : def; };
const OUT = resolve(arg('--out', join(ROOT, 'tests', 'out')));
const FONT_SRC = arg('--font', null);
const HEADFUL = argv.includes('--headful');
const PROFILE = join(ROOT, '.tmp-e2e-profile');
const HOST = 'https://wb-test.atlassian.net';
const BOARD = HOST + '/jira/software/c/projects/DEMO/boards/1';
const FAKE = readFileSync(join(ROOT, 'dev', 'fake-board.html'), 'utf8');
const SNIPPET = readFileSync(join(ROOT, 'dev', 'recon-snippet.js'), 'utf8');
const TEST_FONT = '_e2e-test-font.ttf';
mkdirSync(OUT, { recursive: true });
rmSync(PROFILE, { recursive: true, force: true });

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const requests = [], exceptions = [], logs = [];
let fontCopied = false;

const browser = await launch({ userDataDir: PROFILE, headless: !HEADFUL });
try {
  if (FONT_SRC && existsSync(FONT_SRC)) { copyFileSync(FONT_SRC, join(EXT, 'fonts', TEST_FONT)); fontCopied = true; }
  const { id: extId } = await browser.send('Extensions.loadUnpacked', { path: EXT });
  check('extension loads (Extensions.loadUnpacked)', !!extId, extId);

  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const page = await attach(browser, targetId);
  browser.on(msg => {
    if (msg.sessionId !== page.sessionId) return;
    if (msg.method === 'Fetch.requestPaused') {
      const u = new URL(msg.params.request.url);
      const isPage = msg.params.resourceType === 'Document';
      const body = isPage ? (u.pathname.includes('/boards/') ? FAKE : '<!doctype html><title>Your work</title><h1>Your work</h1><p>Not a board.</p>') : '';
      page.send('Fetch.fulfillRequest', { requestId: msg.params.requestId, responseCode: isPage ? 200 : 404,
        responseHeaders: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }], body: Buffer.from(body).toString('base64') }).catch(() => {});
    }
    if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
    if (msg.method === 'Runtime.exceptionThrown') exceptions.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === 'Runtime.consoleAPICalled') logs.push(msg.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error' && !/favicon\.ico/.test(msg.params.entry.url || '')) exceptions.push('log: ' + msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
  });
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*://*.atlassian.net/*', requestStage: 'Request' }] });
  for (const d of ['Network.enable', 'Runtime.enable', 'Page.enable', 'Log.enable']) await page.send(d);
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });

  const { targetId: popId } = await browser.send('Target.createTarget', { url: `chrome-extension://${extId}/popup/popup.html` });
  const pop = await attach(browser, popId);
  await pop.send('Runtime.enable');
  await waitFor(() => pop.eval(`!!document.querySelector('#enabled')`).catch(() => false));
  await waitFor(() => pop.eval(`chrome.storage.local.get('wb').then(r=>!!r.wb)`).catch(() => false));
  const front = () => page.send('Page.bringToFront');
  await front();
  const setStore = obj => pop.eval(`chrome.storage.local.set(${JSON.stringify(obj)}).then(()=>true)`);
  const html = () => page.eval(`Object.fromEntries([...document.documentElement.attributes].filter(a=>a.name.startsWith('data-wb')).map(a=>[a.name,a.value]))`);
  const shot = async name => { const { data } = await page.send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, name), Buffer.from(data, 'base64')); return data; };
  const raw = async () => (await page.send('Page.captureScreenshot', { format: 'png' })).data;
  const go = async url => { await page.send('Page.navigate', { url }); await sleep(300); await waitFor(() => page.eval('document.readyState==="complete"').catch(() => false)); await sleep(600); };
  const diff = (a, b) => pop.eval(`(async()=>{const L=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src='data:image/png;base64,'+s});
    const [A,B]=await Promise.all([L(${JSON.stringify(a)}),L(${JSON.stringify(b)})]);if(A.width!==B.width||A.height!==B.height)return -1;
    const c=document.createElement('canvas');c.width=A.width;c.height=A.height;const x=c.getContext('2d');x.drawImage(A,0,0);const da=x.getImageData(0,0,c.width,c.height).data;
    x.clearRect(0,0,c.width,c.height);x.drawImage(B,0,0);const db=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<da.length;i+=4)if(da[i]!==db[i]||da[i+1]!==db[i+1]||da[i+2]!==db[i+2])n++;return n;})()`);
  const togglePopup = sel => pop.eval(`(()=>{const i=document.querySelector(${JSON.stringify(sel)});i.click();return i.checked})()`);
  const isOn = async () => (await html())['data-wb'] === 'on';

  await setStore({ wb: { enabled: false }, wbDev: { debug: true } });
  await go(BOARD);
  check('master off: board untouched', !(await isOn()));
  const baseLight = await shot('ext-baseline-light.png');
  await page.eval(`fake.setTheme('dark')`); await sleep(400);
  const baseDark = await raw();
  await page.eval(`fake.setTheme('light')`); await sleep(300);

  await pop.send('Page.reload'); await sleep(500); await front();
  await togglePopup('#enabled');
  const on = await waitFor(isOn, { timeout: 8000 });
  check('master on: extension activates on the board URL', on);
  await sleep(700);
  const A = await html();
  for (const f of ['village', 'hem', 'ice', 'title', 'snowman', 'tree', 'garland']) check(`feature on: ${f}`, A['data-wb-f-' + f] === 'on');
  check('theme light detected', A['data-wb-theme'] === 'light');
  check('slots: top/bottom on the card surface', A['data-wb-top'] === 's-before' && A['data-wb-bottom'] === 's-after', `${A['data-wb-top']} / ${A['data-wb-bottom']}`);
  const info = await page.eval(`(()=>{const q=s=>[...document.querySelectorAll(s)];
    const tiers={};q('[data-wb-surface]').forEach(s=>{const k=s.querySelector('.fk-key');tiers[k?k.textContent:'?']=s.getAttribute('data-wb-tier')});
    const cols=q('[data-wb-col]');const last=cols[cols.length-1];
    const surf=document.querySelector('[data-wb-surface][data-wb-tier="3"]');
    const nav=document.querySelector('[data-wb-nav]');const title=document.querySelector('[data-wb-title]');
    return {cards:q('[data-wb-card]').length,fakeCards:fake.cardCount(),tiers,cols:cols.length,empty:q('[data-wb-col][data-wb-empty]').length,
      lastDone:last&&last.getAttribute('data-wb-done'),tall:q('[data-wb-col][data-wb-tall]').length,clear:q('[data-wb-clear]').length,
      htmlBg:getComputedStyle(document.documentElement).backgroundImage,
      hem:surf&&getComputedStyle(surf,'::after').backgroundImage,cap:surf&&getComputedStyle(surf,'::before').backgroundImage,
      navAnim:nav&&getComputedStyle(nav,'::after').animationName,heading:title&&title.textContent.trim(),titleText:title&&title.getAttribute('data-wb-text'),
      titleBefore:title&&getComputedStyle(title,'::before').content,titleFont:title&&getComputedStyle(title).fontFamily,
      emptyAfter:(q('[data-wb-col][data-wb-empty]')[0]&&getComputedStyle(q('[data-wb-col][data-wb-empty]')[0],'::after').backgroundImage)||'',
      treeAfter:last?getComputedStyle(last,'::after').backgroundImage:''}})()`);
  check('all fake cards tagged', info.cards === info.fakeCards && info.cards === 10, `${info.cards}/${info.fakeCards}`);
  const want = { 'DEMO-7': '3', 'DEMO-9': '2', 'DEMO-12': '0', 'DEMO-14': '1', 'DEMO-18': '0', 'DEMO-21': '2', 'DEMO-24': '0', 'DEMO-31': '0', 'DEMO-33': '0', 'DEMO-28': '1' };
  check('tiers by age (5/10/20 days)', Object.entries(want).every(([k, v]) => info.tiers[k] === v), JSON.stringify(info.tiers));
  check('6 columns found by structure (@siblingsOfCard)', info.cols === 6, String(info.cols));
  check('empty column detected', info.empty === 1);
  check('last column count -> tree', info.lastDone === '2' && /tree-2\.svg/.test(info.treeAfter));
  check('snowman in the empty column', /snowman\.svg/.test(info.emptyAfter));
  check('background layers cleared for the village', info.clear >= 2, String(info.clear));
  check('village light on <html>', /village-light\.svg/.test(info.htmlBg));
  check('hem + icicles on a tier-3 card', /hem-\d\.svg/.test(info.hem) && /icicles-3\.svg/.test(info.hem));
  check('snow cap + frost on a tier-3 card', /cap-3\.svg/.test(info.cap) && /frost\.svg/.test(info.cap));
  check('title: text copied, snow pseudo, font stack', !!info.heading && info.titleText === info.heading && info.titleBefore.includes(info.heading) && /WB Title/.test(info.titleFont));
  check('garland twinkles (motion on)', info.navAnim === 'wb-twinkle', info.navAnim);
  await shot('ext-light.png');
  const zoom = async (name, clip) => { const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 2 } }); writeFileSync(join(OUT, name), Buffer.from(data, 'base64')); };
  await zoom('ext-zoom-light-cards.png', { x: 20, y: 240, width: 480, height: 380 });
  await zoom('ext-zoom-light-title.png', { x: 0, y: 70, width: 520, height: 80 });

  await page.eval(`fake.setTheme('dark')`); await sleep(500);
  const D = await html();
  check('theme dark detected', D['data-wb-theme'] === 'dark');
  check('village dark on <html>', /village-dark\.svg/.test(await page.eval(`getComputedStyle(document.documentElement).backgroundImage`)));
  await shot('ext-dark.png');
  await zoom('ext-zoom-dark-cards.png', { x: 20, y: 240, width: 480, height: 380 });

  for (const f of ['village', 'hem', 'ice', 'title', 'snowman', 'tree', 'garland']) {
    await togglePopup(`[data-f="${f}"]`); await sleep(350);
    const off = (await html())['data-wb-f-' + f] !== 'on';
    await togglePopup(`[data-f="${f}"]`); await sleep(350);
    const back = (await html())['data-wb-f-' + f] === 'on';
    check(`popup switch: ${f} off/on`, off && back);
  }
  await togglePopup('[data-f="motion"]'); await sleep(350);
  const motionOff = (await html())['data-wb-motion'] === 'off' && await page.eval(`getComputedStyle(document.querySelector('[data-wb-nav]'),'::after').animationName`) === 'none';
  await togglePopup('[data-f="motion"]'); await sleep(350);
  check('popup switch: motion off/on', motionOff && (await html())['data-wb-motion'] === 'on');

  await togglePopup('#enabled'); await sleep(600);
  const offDark = await raw();
  const dpx = await diff(baseDark, offDark);
  check('master off: no data-wb attributes on <html>', Object.keys(await html()).length === 0, JSON.stringify(await html()));
  check('master off: screenshot equals untouched board (dark)', dpx === 0, `${dpx} px differ`);
  await togglePopup('#enabled'); await waitFor(isOn, { timeout: 5000 }); await sleep(500);

  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(250);
  const rm = await page.eval(`getComputedStyle(document.querySelector('[data-wb-nav]'),'::after').animationName`);
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] }); await sleep(250);
  check('prefers-reduced-motion: reduce stops the garland', rm === 'none', rm);

  await page.eval(`fake.setTheme('light')`);
  await page.eval(`fake.rerender()`); await sleep(500);
  check('re-render: new card nodes tagged again', await page.eval(`document.querySelectorAll('[data-wb-card]').length===fake.cardCount()`));
  await page.eval(`fake.filter(true)`); await sleep(500);
  check('quick filter: remaining cards tagged, counts updated', await page.eval(`document.querySelectorAll('[data-wb-card]').length===fake.cardCount() && document.querySelectorAll('[data-wb-col][data-wb-empty]').length===5`));
  await page.eval(`fake.filter(false)`); await sleep(400);
  await page.eval(`fake.openModal()`); await sleep(200);
  await shot('ext-modal-light.png');
  await page.eval(`fake.closeModal()`);
  await page.eval(`fake.addCards(200)`); await sleep(1200);
  const stats = (await html())['data-wb-stats'] || '';
  const max = +((/max=([\d.]+)/.exec(stats) || [])[1] || 999), avg = +((/avg=([\d.]+)/.exec(stats) || [])[1] || 999);
  check('210 cards tagged', await page.eval(`document.querySelectorAll('[data-wb-card]').length===fake.cardCount()`), String(await page.eval('fake.cardCount()')));
  check('scan time within budget (avg ≤ 2 ms, max ≤ 8 ms)', avg <= 2 && max <= 8, stats);

  await setStore({ wb: { enabled: true, thresholds: [3, 8, 15] }, wbDev: { debug: true } }); await sleep(600);
  check('thresholds 3/8/15: DEMO-12 (3d) becomes tier 1', await page.eval(`[...document.querySelectorAll('[data-wb-surface]')].find(s=>s.querySelector('.fk-key').textContent==='DEMO-12').getAttribute('data-wb-tier')==='1'`));
  await setStore({ wb: { enabled: true }, wbDev: { debug: true } }); await sleep(400);

  await go(BOARD + '?break=age'); await sleep(800);
  const BA = await html();
  check('break=age: ice off, hem still on', BA['data-wb-f-ice'] !== 'on' && BA['data-wb-f-hem'] === 'on');
  await go(BOARD + '?break=pseudo'); await sleep(800);
  const BP = await html();
  const pseudoHem = await page.eval(`getComputedStyle(document.querySelector('[data-wb-card]'),'::after').backgroundImage`);
  check('break=pseudo (Jira uses ::after): decorations move to the card wrapper', BP['data-wb-bottom'] === 'c-after' && /hem-\d\.svg/.test(pseudoHem), BP['data-wb-bottom']);
  await go(BOARD + '?break=all'); await sleep(1500);
  const BAll = await html();
  check('break=all: nothing activates', BAll['data-wb'] !== 'on', JSON.stringify(BAll));
  const brokenOn = await raw();
  await setStore({ wb: { enabled: false }, wbDev: { debug: true } }); await sleep(500);
  const brokenOff = await raw();
  check('break=all: page identical with and without the extension', (await diff(brokenOn, brokenOff)) === 0);
  await setStore({ wb: { enabled: true }, wbDev: { debug: true } }); await sleep(300);

  await go(HOST + '/jira/your-work'); await sleep(1500);
  check('non-board page: no activation', (await html())['data-wb'] !== 'on');

  if (fontCopied) {
    await setStore({ wb: { enabled: true }, wbDev: { debug: true, fontFile: TEST_FONT } });
    await go(BOARD);
    const fontState = await waitFor(async () => { const f = (await html())['data-wb-font']; return f === 'loaded' || f === 'error' ? f : null; }, { timeout: 6000 });
    const visible = await page.eval(`document.fonts.check('16px "WB Title"')`);
    check('font slot: local font loads via FontFace from the content script', fontState === 'loaded', `state=${fontState}, main-world fonts.check=${visible}`);
    await setStore({ wb: { enabled: true }, wbDev: { debug: true } });
  } else check('font slot (skipped: no --font given)', true, 'skipped');

  await setStore({ wb: { enabled: false }, wbDev: {} });
  await go(BOARD); await sleep(500);
  const recon = await page.eval(`(()=>{let o;const L=console.log;console.log=s=>{o=s};try{${SNIPPET}}finally{console.log=L}return o})()`);
  const heading = await page.eval(`document.getElementById('title').textContent.trim()`);
  const forbidden = ['Reading list', 'Photo grid', 'Night colours', heading, 'DEMO-', 'wb-test', 'atlassian', 'ACME', '"JN"', '"PQ"', 'Projects'];
  const leaks = forbidden.filter(s => recon.includes(s));
  let parsed = null; try { parsed = JSON.parse(recon); } catch {}
  check('recon snippet: valid JSON, finds cards and columns', parsed && parsed.draggable === 10 && parsed.card && parsed.columns && parsed.columns.length >= 2, parsed ? `draggable=${parsed.draggable}, columns=${parsed.columns && parsed.columns.length}` : 'no JSON');
  check('recon snippet: no ticket text, names, keys or host in output', leaks.length === 0, leaks.join(', '));
  writeFileSync(join(OUT, 'recon-on-fake-board.json'), recon);

  await setStore({ wb: { enabled: true }, wbDev: {} });
  await pop.send('Emulation.setDeviceMetricsOverride', { width: 340, height: 540, deviceScaleFactor: 2, mobile: false });
  for (const mode of ['light', 'dark']) {
    await pop.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: mode }] });
    await pop.send('Page.reload'); await sleep(600);
    const { data } = await pop.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `ext-popup-${mode}.png`), Buffer.from(data, 'base64'));
  }

  const foreign = requests.filter(u => !u.startsWith(HOST) && !u.startsWith('chrome-extension://') && !u.startsWith('data:'));
  check('network: only the intercepted fake host and own extension files', foreign.length === 0, foreign.slice(0, 5).join(' '));
  check('no exceptions in page or content script', exceptions.length === 0, exceptions.slice(0, 5).join(' | '));
} catch (e) {
  check('test run finished without a crash', false, e.stack || String(e));
} finally {
  await browser.close();
  rmSync(PROFILE, { recursive: true, force: true });
  if (fontCopied) rmSync(join(EXT, 'fonts', TEST_FONT), { force: true });
  const failed = results.filter(r => !r.ok);
  const report = { when: new Date().toISOString(), passed: results.length - failed.length, failed: failed.length, results, extensionLogs: logs.filter(l => l.includes('[winter-board]')) };
  writeFileSync(join(OUT, 'e2e-report.json'), JSON.stringify(report, null, 2));
  console.log(`\n${report.passed} passed, ${report.failed} failed. Screenshots and report: ${OUT}`);
  process.exitCode = failed.length ? 1 : 0;
}
