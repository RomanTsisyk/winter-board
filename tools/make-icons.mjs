import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, attach, sleep } from './cdp.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXT = join(ROOT, 'extension');
const profile = join(ROOT, '.tmp-icons-profile');
mkdirSync(join(EXT, 'icons'), { recursive: true });
rmSync(profile, { recursive: true, force: true });
const svg = readFileSync(join(EXT, 'assets', 'icon.svg'), 'utf8');
const browser = await launch({ userDataDir: profile, width: 400, height: 400 });
try {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const page = await attach(browser, targetId);
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await page.send('Page.enable');
  await page.eval(`document.documentElement.style.background='transparent';document.body.style.margin='0';document.body.innerHTML=${JSON.stringify(svg)};document.querySelector('svg').setAttribute('width','128');document.querySelector('svg').setAttribute('height','128');true`);
  await sleep(200);
  for (const size of [16, 32, 48, 128]) {
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 128, height: 128, scale: size / 128 } });
    writeFileSync(join(EXT, 'icons', `icon${size}.png`), Buffer.from(data, 'base64'));
    console.log('wrote icon' + size + '.png');
  }
} finally {
  await browser.close();
  rmSync(profile, { recursive: true, force: true });
}
