import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'extension', 'assets');
mkdirSync(OUT, { recursive: true });
const f = n => (Math.round(n * 10) / 10).toString();
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const quad = (p0, p1, p2) => t => [(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]];
const svg = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${extra}>${body}</svg>\n`;
const save = (name, text) => { writeFileSync(join(OUT, name), text); console.log('wrote', name, text.length, 'bytes'); };

const GRAD = `<defs>
<radialGradient id="bb" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#8CC0FF"/><stop offset=".45" stop-color="#0B63D1"/><stop offset="1" stop-color="#002F6C"/></radialGradient>
<radialGradient id="by" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#FFF7C4"/><stop offset=".45" stop-color="#FFD500"/><stop offset="1" stop-color="#B98A00"/></radialGradient>
<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".4" stop-color="#D2E7FF"/><stop offset="1" stop-color="#6FA9EA"/></linearGradient>
<linearGradient id="fadeG" x1="0" x2="1"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#fff"/></linearGradient>
<mask id="fadeL" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fadeG)"/></mask>
</defs>`;
const PINE = `<style>.pn1{stroke:#2C7A57;stroke-width:1.15;stroke-linecap:round;fill:none}.pn2{stroke:#4E9B6E;stroke-width:1.1;stroke-linecap:round;fill:none}</style>`;
function branch(pt, n, len, seed) {
  const r = rng(seed); let a = '', b = '', rope = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = pt(t), [x2, y2] = pt(Math.min(1, t + 0.01)), [x0, y0] = pt(Math.max(0, t - 0.01));
    const ang0 = Math.atan2(y2 - y0, x2 - x0);
    rope += (i ? 'L' : 'M') + f(x) + ' ' + f(y);
    for (const s of [1, -1]) {
      const ang = ang0 + s * (2.35 + (r() - 0.5) * 0.3), L = len * (0.75 + r() * 0.45);
      const seg = `M${f(x)} ${f(y)}l${f(Math.cos(ang) * L)} ${f(Math.sin(ang) * L)}`;
      if ((i + (s > 0 ? 0 : 1)) % 2) a += seg; else b += seg;
    }
  }
  return `<path class="pn1" d="${rope}" stroke-width="1.3"/><path class="pn1" d="${a}"/><path class="pn2" d="${b}"/>`;
}
function bauble(cx, cy, r, grad) {
  return `<rect x="${f(cx - r * 0.38)}" y="${f(cy - r - 2.2)}" width="${f(r * 0.76)}" height="2.6" rx=".8" fill="#B9C2CF"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${grad})"/>` +
    `<ellipse cx="${f(cx - r * 0.33)}" cy="${f(cy - r * 0.36)}" rx="${f(r * 0.28)}" ry="${f(r * 0.17)}" fill="#fff" opacity=".8" transform="rotate(-30 ${f(cx - r * 0.33)} ${f(cy - r * 0.36)})"/>`;
}
const thread = d => `<path d="${d}" stroke="#9AA6B8" stroke-width=".8" fill="none"/>`;
const bow = (x, y) => `<path fill="#D9A300" d="M${x} ${y}l-4.6-2.8v5.6zM${x} ${y}l4.6-2.8v5.6z"/><circle fill="#D9A300" cx="${x}" cy="${y}" r="1.3"/>`;
const spark = (x, y, k = 1) => `<path fill="#F2C200" d="M${x} ${y - 4 * k}l${f(k)} ${f(2.2 * k)} ${f(2.2 * k)} ${f(k)}-${f(2.2 * k)} ${f(k)}-${f(k)} ${f(2.2 * k)}-${f(k)}-${f(2.2 * k)}-${f(2.2 * k)}-${f(k)} ${f(2.2 * k)}-${f(k)}z"/>`;
const sprig = seed => branch(t => [63 - t * 36, 2.6 + t * 1.6 + Math.sin(t * 5) * 0.5], 20, 4.6, seed);
const CLUSTERS = [
  () => sprig(21) + thread('M40 4V9.6M52.5 4V13.8') + bauble(40, 16.4, 6.3, 'bb') + bauble(52.5, 19.4, 4.9, 'by') + bow(46.5, 3.6),
  () => sprig(22) + thread('M38 4V12.6M50 4V8.8M58 4V14.4') + bauble(38, 18.6, 4.6, 'by') + bauble(50, 15.2, 5.8, 'bb') + bauble(58, 19.2, 3.6, 'by') + bow(44, 3.4),
  () => sprig(23) + thread('M42 4V10.8M53 4V9.4') + bauble(42, 17.6, 5.6, 'by') + bauble(53, 15.6, 5.2, 'bb') + spark(33, 13) + bow(47.5, 3.6)
];

CLUSTERS.forEach((cl, i) => {
  const garland = `<g mask="url(#fadeL)">${branch(quad([30, 2.6], [92, 11.5], [156, 3]), 62, 4.2, 11 + i)}</g>`;
  save(`hem-${i}.svg`, svg(200, 30, GRAD + PINE + garland + `<g transform="translate(127.6 0) scale(1.12)">${cl()}</g>`));
});

const SNOW = `<style>.s{fill:#FFFFFF;stroke:rgba(70,110,170,.4);stroke-width:.7}.sh{fill:rgba(40,80,140,.18)}</style>`;
save('cap-2.svg', svg(214, 15, SNOW + `<path class="sh" d="M2 11.5C14 9 24 12 36 10.5s24 1.6 36 .2 22 1.4 34 .4 26 1.2 38 0 22 1.3 34 .2 22 .9 32 .6V13H2z"/><path class="s" d="M3 10C3 7.5 6 6.4 9 6.8c2-3 7-3.2 9.4-.6 2.4-1.8 6.6-1.4 8.2 1 3.6-2.2 9-1.4 10.4 1.6 2.8-1.6 7-1 8.4 1.2 3-2.6 8.6-2.2 10.4.8 2.6-1.2 6.2-.6 7.4 1.4 3.4-2 8.4-1.6 10 .9 2.4-1.4 6.2-1 7.8 1 3.2-2.4 8.4-2 10 .8 2.6-1.6 6.8-1 8 1.2 3-1.4 7-1.2 8.6.6 2.8-2 7.6-1.8 9.4.6 2.4-1.2 5.8-.8 7.2 1 3.4-2.2 8.6-1.8 10.2 1 2.6-1.4 6.4-1 7.6 1.2 2.8-1.4 6.6-1 8 .8 3-1.6 7.2-1.2 8.4 1.2 2.2-.6 4.4.4 4.4 2.2v1.6H3z"/>`, ' preserveAspectRatio="none"'));
save('cap-3.svg', svg(214, 15, SNOW + `<path class="sh" d="M1 12.5C14 10 24 13 36 11.5s24 1.6 36 .2 22 1.4 34 .4 26 1.2 38 0 22 1.3 34 .2 22 .9 34 .6V14H1z"/><path class="s" d="M1 11.5C.6 6 4 2.4 9 3c2.4-3 8.4-3.4 11.2-.4 3-2 8.6-1.8 10.4 1.4 4-2.2 10.4-1.6 12 2 3.4-1.4 8.2-.6 9.6 2 3.4-2.4 9.6-2 11.6 1.2 3-1.2 7-.4 8.4 1.8 3.8-2 9.4-1.4 11 1.4 2.8-1.2 6.8-.8 8.4 1.2 3.6-2.2 9.4-1.8 11 1 3-1.6 7.4-1 8.8 1.4 3.4-1.4 7.8-1.2 9.6.8 3.2-2 8.4-1.8 10.4.8 2.8-1.2 6.4-.6 7.8 1.2 3.8-2 9.4-1.6 11.2 1.2 3-1.2 7-.8 8.4 1.2 3.2-1.2 7.4-.8 8.8 1.2 3.2-1.4 7.8-1 9 1.4 2.8-.4 5.4.8 5.2 3.2v1.4H1z"/>`, ' preserveAspectRatio="none"'));
function icicles(n, maxL, width, seed) {
  const r = rng(seed); let s = ''; const step = width / n;
  for (let i = 0; i < n; i++) {
    const w = 4.2 + r() * 3.4, x = i * step + r() * (step - w), L = maxL * (0.45 + r() * 0.55) * (i % 3 === 1 ? 0.7 : 1);
    s += `<path class="i" d="M${f(x)} 0L${f(x + w)} 0Q${f(x + w * 0.62)} ${f(L * 0.55)} ${f(x + w * 0.5)} ${f(L)}Q${f(x + w * 0.36)} ${f(L * 0.55)} ${f(x)} 0Z"/>`;
    s += `<path class="hl" d="M${f(x + w * 0.3)} 1.2Q${f(x + w * 0.4)} ${f(L * 0.4)} ${f(x + w * 0.47)} ${f(L * 0.78)}"/>`;
    if (r() < 0.35) s += `<circle class="i" cx="${f(x + w * 0.5)}" cy="${f(L + 2.6)}" r="1"/>`;
  }
  return s;
}
const ICE = `<style>.i{fill:url(#ice);stroke:rgba(70,120,190,.55);stroke-width:.6}.hl{stroke:#fff;stroke-width:.8;fill:none;opacity:.8;stroke-linecap:round}</style>`;
save('icicles-2.svg', svg(138, 16, GRAD + ICE + icicles(5, 13, 120, 52)));
save('icicles-3.svg', svg(138, 26, GRAD + ICE + icicles(9, 21, 138, 52)));
(function frost() {
  const r = rng(5); let d = '';
  const br = (x, y, ang, len, depth) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len; d += `M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}`;
    if (depth > 0) for (let k = 1; k <= 3; k++) { const t = k / 4, bx = x + (x2 - x) * t, by = y + (y2 - y) * t; br(bx, by, ang + 0.75, len * 0.32 * (1 - t * 0.3), depth - 1); br(bx, by, ang - 0.75, len * 0.32 * (1 - t * 0.3), depth - 1); }
  };
  for (let i = 0; i < 6; i++) br(58, 2, Math.PI * (0.5 + i * 0.1) + (r() - 0.5) * 0.1, 22 + r() * 22, 1);
  save('frost.svg', svg(60, 60, `<path d="${d}" fill="none" stroke="#6FA7E3" stroke-opacity=".6" stroke-width="1.2" stroke-linecap="round"/>`));
})();
save('snowflake.svg', svg(24, 24, `<g transform="translate(12 12)" stroke="#3D8BE0" stroke-width="2" stroke-linecap="round" fill="none"><path d="M0-10V10M-8.7-5 8.7 5M-8.7 5 8.7-5"/><path d="M-3-8 0-5 3-8M-3 8 0 5 3 8M-8.4-1.2-4.6-2.6-5.4-6.4M8.4 1.2 4.6 2.6 5.4 6.4M-8.4 1.2-4.6 2.6-5.4 6.4M8.4-1.2 4.6-2.6 5.4-6.4"/></g>`));
save('lanecap.svg', svg(224, 12, SNOW + `<path class="sh" opacity=".7" d="M4 9.6c20-1.6 40 .8 62-.2s38 1 60 0 36 .8 54-.2 22 .6 40 .4V11H4z"/><path class="s" d="M3 9C4 5.6 9 4.4 13 6c3.4-3 10-3 12.6 0 4-1.6 10-1 12 1.4 4.4-2.4 12-2 14.2 1 4-2 11-1.4 13 .8 5-2.8 14-2.4 16.4.8 3.4-1.4 8.6-.8 10 .8 4.6-2.6 12.6-2.2 15 .6 4.2-1.8 11-1.2 13 1 4-2.4 12-2 14 .8 3.6-1.4 9-.8 10.4 1 4.6-2.2 12.4-1.8 14.6.8 3.2-1.4 8.6-1 10 1 4-2 10.6-1.6 12.4.6 3.6-1.2 8.4-.6 9.8 1 2.6-.4 4.6.4 4.6 2v1H3z"/>`, ' preserveAspectRatio="none"'));

const ROBOT = `<path d="M15.4 26 10.2 16.6M32.6 26l5.2-9.4" stroke="#3DDC84" stroke-width="2.6" stroke-linecap="round"/>
<path d="M6 40a18 18 0 0 1 36 0z" fill="#3DDC84"/><circle cx="17" cy="32.4" r="2.2" fill="#0B1E3F"/><circle cx="31" cy="32.4" r="2.2" fill="#0B1E3F"/>
<path d="M16.2 20.6C16 11.6 21.4 6.2 28.4 6.6c3.4.2 6 1.6 7.6 4.2l-4.4 1.4c1.4 2.4 1.9 5.2 1.8 8.4z" fill="#0057B7"/>
<circle cx="37.4" cy="10.2" r="3.4" fill="#FFFFFF" stroke="#C9D6E6" stroke-width=".7"/><rect x="14.6" y="19" width="19" height="5.4" rx="2.7" fill="#FFD500"/>
<path d="M18 19.4v4.6M21.4 19.4v4.6M24.8 19.4v4.6M28.2 19.4v4.6M31.4 19.4v4.6" stroke="#E0B400" stroke-width=".8"/>`;
save('robot.svg', svg(48, 40, `<title>Winter robot (modified from the Android robot, CC BY 3.0)</title>` + ROBOT));
save('icon.svg', svg(128, 128, `<circle cx="64" cy="64" r="62" fill="#0B1E3F"/><circle cx="64" cy="64" r="58" fill="#163A73"/><g transform="translate(14 22) scale(2.08)">${ROBOT}</g>`));

const PAL = {
  light: { far: '#C6D7EA', tip: '#FFFFFF', ff: '#A3BCD5', hill: '#E4EEF8', hillsh: '#D3E1F0', w1: '#F0DFCA', w2: '#D9E4F0', w3: '#E8D0C0', roof: '#7C8EA8', snow: '#FFFFFF', win: '#FFD36B', mul: 'rgba(110,80,40,.35)', smoke: 'rgba(140,160,190,.55)', ice: '#CFE6FF', tree: '#2E7A5A', fir: '#3C7C66', trunk: '#7A5A44', ground: '#FBFDFF', groundsh: '#DFE9F5', post: '#5B6B82', lamp: '#FFD36B', star: '#F2B800', lb: '#2F7FE8', ly: '#F2C200', halo: '.55', glow: false },
  dark: { far: '#25385C', tip: '#7F93B5', ff: '#1A2A47', hill: '#2A3B5E', hillsh: '#22324F', w1: '#2B3756', w2: '#33405E', w3: '#283350', roof: '#10182A', snow: '#DCE6F4', win: '#FFC54A', mul: 'rgba(40,25,0,.5)', smoke: 'rgba(150,170,210,.22)', ice: '#BFD8F5', tree: '#1C5A43', fir: '#173F34', trunk: '#3A2C22', ground: '#CBD8EA', groundsh: '#A9BAD2', post: '#7F8DA6', lamp: '#FFD36B', star: '#FFD500', lb: '#6FB1FF', ly: '#FFD500', halo: '1', glow: true }
};
const vstyle = p => `<style>.far{fill:${p.far}}.tip{fill:${p.tip}}.ff{fill:${p.ff}}.hill{fill:${p.hill}}.hillsh{fill:${p.hillsh}}.w1{fill:${p.w1}}.w2{fill:${p.w2}}.w3{fill:${p.w3}}.roof{fill:${p.roof}}.snow{fill:${p.snow}}.win{fill:${p.win}}.mul{stroke:${p.mul};stroke-width:1;fill:none}.smoke{stroke:${p.smoke};stroke-width:3;fill:none;stroke-linecap:round}.ice{fill:${p.ice}}.tree{fill:${p.tree}}.fir{fill:${p.fir}}.trunk{fill:${p.trunk}}.ground{fill:${p.ground}}.groundsh{fill:${p.groundsh}}.post{stroke:${p.post};stroke-width:2.2}.lamp{fill:${p.lamp}}.star{fill:${p.star}}.lb{fill:${p.lb}}.ly{fill:${p.ly}}.halo{fill:url(#halo);opacity:${p.halo}}${p.glow ? '.win,.lamp,.lb,.ly,.star{filter:url(#glow)}' : ''}</style>
<defs><radialGradient id="halo"><stop offset="0" stop-color="#FFD36B" stop-opacity=".55"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
function fir(x, base, h, cls) {
  let s = `<rect class="trunk" x="${f(x - h * 0.045)}" y="${f(base - h * 0.13)}" width="${f(h * 0.09)}" height="${f(h * 0.13)}"/>`;
  for (let k = 0; k < 4; k++) {
    const top = base - h + k * h * 0.2, bot = top + h * 0.34, w = h * (0.13 + k * 0.075), hh = bot - top;
    s += `<path class="${cls}" d="M${f(x)} ${f(top)}L${f(x + w)} ${f(bot)}Q${f(x)} ${f(bot + 3)} ${f(x - w)} ${f(bot)}Z"/>`;
    s += `<path class="snow" d="M${f(x)} ${f(top)}L${f(x + w * 0.62)} ${f(top + hh * 0.62)}Q${f(x + w * 0.36)} ${f(top + hh * 0.5)} ${f(x + w * 0.12)} ${f(top + hh * 0.62)}Q${f(x - w * 0.15)} ${f(top + hh * 0.48)} ${f(x - w * 0.62)} ${f(top + hh * 0.62)}Z"/>`;
  }
  return s;
}
function house(x, base, w, h, cls, r) {
  const rh = w * 0.42, top = base - h, cx = x + w * 0.68; let s = '';
  s += `<rect class="roof" x="${f(cx)}" y="${f(top - rh * 0.6 - 9)}" width="7" height="${f(rh * 0.6 + 9)}"/><rect class="snow" x="${f(cx - 1.5)}" y="${f(top - rh * 0.6 - 11)}" width="10" height="4" rx="2"/>`;
  s += `<path class="smoke" d="M${f(cx + 3.5)} ${f(top - rh * 0.6 - 14)}c-6-8 8-12 2-22s6-14 4-22"/>`;
  s += `<rect class="${cls}" x="${x}" y="${f(top)}" width="${w}" height="${h + 20}"/>`;
  s += `<path class="roof" d="M${f(x - 5)} ${f(top + 1)}L${f(x + w / 2)} ${f(top - rh)}L${f(x + w + 5)} ${f(top + 1)}Z"/>`;
  s += `<path class="snow" d="M${f(x - 7)} ${f(top - 1)}L${f(x + w / 2)} ${f(top - rh - 3.5)}L${f(x + w + 7)} ${f(top - 1)}Q${f(x + w * 0.83)} ${f(top + 4)} ${f(x + w * 0.66)} ${f(top - 0.5)}Q${f(x + w * 0.5)} ${f(top + 4.5)} ${f(x + w * 0.33)} ${f(top - 0.5)}Q${f(x + w * 0.16)} ${f(top + 4)} ${f(x - 7)} ${f(top - 1)}Z"/>`;
  for (let k = 0; k < 4; k++) { const ix = x + w * (0.12 + k * 0.24) + r() * 3, il = 3 + r() * 5; s += `<path class="ice" d="M${f(ix)} ${f(top + 1)}h3l-1.5 ${f(il)}z"/>`; }
  const nw = w > 52 ? 3 : 2, ww = 8, wh = 10, gap = (w - nw * ww) / (nw + 1);
  for (let k = 0; k < nw; k++) { const wx = x + gap + k * (ww + gap), wy = top + h * 0.28; s += `<rect class="win" x="${f(wx)}" y="${f(wy)}" width="${ww}" height="${wh}" rx="1"/><path class="mul" d="M${f(wx + ww / 2)} ${f(wy)}v${wh}M${f(wx)} ${f(wy + wh / 2)}h${ww}"/><rect class="snow" x="${f(wx - 1.2)}" y="${f(wy + wh - 1)}" width="${ww + 2.4}" height="2.2" rx="1"/>`; }
  return s;
}
function village(seed, moon) {
  const r = rng(seed); let s = '';
  if (moon) s += `<path fill="#F4F1E6" d="M1236.65 46.23A24 24 0 1 0 1260.65 82.23A22 22 0 0 1 1236.65 46.23Z"/>`;
  const far = [[0, 238], [70, 198], [130, 224], [230, 152], [320, 210], [400, 178], [480, 226], [600, 160], [700, 216], [790, 180], [880, 228], [990, 150], [1090, 208], [1180, 174], [1280, 224], [1370, 184], [1440, 208]];
  s += `<path class="far" d="M${far.map(p => p.join(' ')).join('L')}L1440 400L0 400Z"/>`;
  for (let i = 1; i < far.length - 1; i++) {
    const [x, y] = far[i]; if (!(y < far[i - 1][1] && y < far[i + 1][1])) continue;
    const t = 0.3, [lx, ly] = far[i - 1], [rx, ry] = far[i + 1];
    const L = [x + (lx - x) * t, y + (ly - y) * t], R = [x + (rx - x) * t, y + (ry - y) * t];
    const P = k => [L[0] + (R[0] - L[0]) * k, L[1] + (R[1] - L[1]) * k], p1 = P(.25), p2 = P(.5), p3 = P(.75);
    s += `<path class="tip" d="M${x} ${y}L${f(L[0])} ${f(L[1])}L${f(p1[0])} ${f(p1[1] - 5)}L${f(p2[0])} ${f(p2[1] + 3)}L${f(p3[0])} ${f(p3[1] - 4)}L${f(R[0])} ${f(R[1])}Z"/>`;
  }
  for (let x = -10; x < 1450; x += 6 + r() * 9) { const h = 14 + r() * 22, w = h * 0.36, b = 270 + r() * 6; s += `<path class="ff" d="M${f(x)} ${f(b - h)}L${f(x + w)} ${f(b)}L${f(x - w)} ${f(b)}Z"/>`; }
  s += `<path class="hill" d="M0 288C180 258 360 296 540 282S900 254 1080 280 1340 262 1440 272V400H0Z"/>`;
  s += `<path class="hillsh" d="M0 300C200 282 380 312 560 300S900 278 1080 298 1340 286 1440 292V308C1300 302 1120 314 960 306S600 320 400 314 100 318 0 316Z"/>`;
  s += `<rect class="w2" x="712" y="226" width="34" height="120"/><path class="roof" d="M706 228L729 182L752 228Z"/><path class="snow" d="M705 226L729 178L753 226Q741 231 729 225Q717 231 705 226Z"/><circle class="win" cx="729" cy="250" r="8.5"/><path class="mul" d="M729 250V244.5M729 250l4 2.5"/><path class="star" d="M729 166l2.4 5 5.4.6-4 3.7 1.1 5.3-4.9-2.7-4.9 2.7 1.1-5.3-4-3.7 5.4-.6z"/><rect class="win" x="722" y="276" width="14" height="20" rx="7"/>`;
  [[34, 330, 56, 36, 'w1'], [112, 322, 42, 28, 'w2'], [300, 334, 64, 42, 'w3'], [384, 324, 44, 30, 'w1'], [618, 322, 52, 34, 'w2'], [804, 330, 60, 40, 'w1'], [884, 322, 42, 30, 'w3'], [1112, 328, 62, 38, 'w2'], [1194, 320, 46, 32, 'w1'], [1296, 332, 58, 38, 'w3'], [1372, 322, 42, 28, 'w2']].forEach(([x, b, w, h, c]) => { s += house(x, b, w, h, c, r); });
  s += fir(548, 346, 104, 'tree');
  [[541, 272], [556, 280], [532, 296], [550, 302], [566, 298], [526, 318], [542, 324], [560, 322], [574, 318]].forEach(([x, y], i) => { s += `<circle class="${i % 2 ? 'ly' : 'lb'}" cx="${x}" cy="${y}" r="2.7"/>`; });
  s += `<path class="star" d="M548 232l3 6.2 6.8.8-5 4.6 1.4 6.7-6.2-3.4-6.2 3.4 1.4-6.7-5-4.6 6.8-.8z"/>`;
  [[236, 356], [1018, 352], [1258, 358]].forEach(([x, y]) => { s += `<circle class="halo" cx="${x}" cy="${y - 40}" r="26"/><path class="post" d="M${x} ${y}V${y - 38}"/><circle class="lamp" cx="${x}" cy="${y - 41}" r="4"/><rect class="snow" x="${x - 5}" y="${y - 47.5}" width="10" height="3" rx="1.5"/>`; });
  s += `<path class="ground" d="M0 340C160 324 300 348 470 338S820 320 1000 336 1300 326 1440 334V400H0Z"/>`;
  s += `<path class="groundsh" d="M0 356C200 344 380 364 560 354S900 340 1100 354 1340 346 1440 352V360C1300 356 1120 366 900 360S520 372 300 366 80 370 0 368Z"/>`;
  [[22, 372, 118], [72, 380, 84], [452, 368, 62], [940, 366, 66], [1372, 376, 104], [1424, 384, 128]].forEach(([x, b, h]) => { s += fir(x, b, h, 'fir'); });
  return s;
}
save('village-light.svg', svg(1440, 400, vstyle(PAL.light) + village(7, false), ' preserveAspectRatio="xMidYMax slice"'));
save('village-dark.svg', svg(1440, 400, vstyle(PAL.dark) + village(7, true), ' preserveAspectRatio="xMidYMax slice"'));
function skyTile(mode, seed) {
  const r = rng(seed); let s = '';
  for (let i = 0; i < 26; i++) {
    const x = r() * 600, y = r() * 400, rr = mode === 'dark' ? 0.5 + r() * 1.3 : 0.9 + r() * 1.5;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="#fff" opacity="${f(mode === 'dark' ? 0.35 + r() * 0.6 : 0.6 + r() * 0.4)}"${mode === 'light' ? ' stroke="rgba(110,150,200,.45)" stroke-width=".7"' : ''}/>`;
  }
  if (mode === 'dark') for (let i = 0; i < 4; i++) { const x = r() * 600, y = r() * 400, k = 2.5 + r() * 3; s += `<path fill="#fff" opacity=".85" d="M${f(x)} ${f(y - k)}L${f(x + k * .25)} ${f(y - k * .25)}L${f(x + k)} ${f(y)}L${f(x + k * .25)} ${f(y + k * .25)}L${f(x)} ${f(y + k)}L${f(x - k * .25)} ${f(y + k * .25)}L${f(x - k)} ${f(y)}L${f(x - k * .25)} ${f(y - k * .25)}Z"/>`; }
  return svg(600, 400, s);
}
save('sky-light.svg', skyTile('light', 3));
save('sky-dark.svg', skyTile('dark', 3));

save('snowman.svg', svg(104, 140, `<ellipse cx="52" cy="134" rx="40" ry="5" fill="rgba(60,90,140,.18)"/>
<path d="M30 78 8 62M74 78l20-14" stroke="#7A5A44" stroke-width="2.6" stroke-linecap="round"/><path d="M12 64l-5-5M90 66l4-6" stroke="#7A5A44" stroke-width="2" stroke-linecap="round"/>
<g fill="#FFFFFF" stroke="#A9BFD8"><circle cx="52" cy="108" r="27"/></g><path d="M30 118a27 27 0 0 0 46 4 30 30 0 0 1-46-4z" fill="#DCE7F4"/>
<g fill="#FFFFFF" stroke="#A9BFD8"><circle cx="52" cy="70" r="19"/><circle cx="52" cy="40" r="14"/></g>
<path d="M36 54c10 5 22 5 32 0l1 6c-11 4-23 4-34 0z" fill="#FFD500"/><path d="M60 58l3 16 6-1-2-15z" fill="#0057B7"/><path d="M61.5 62l5-.6M62.3 67l5-.6" stroke="#FFD500" stroke-width="1.6"/>
<circle cx="47" cy="37" r="1.9" fill="#1B2638"/><circle cx="57" cy="37" r="1.9" fill="#1B2638"/><path d="M52 42l11 2.4-11 1.4z" fill="#F28C28"/>
<circle cx="52" cy="66" r="1.8" fill="#1B2638"/><circle cx="52" cy="74" r="1.8" fill="#1B2638"/><circle cx="52" cy="100" r="2" fill="#1B2638"/>
<path d="M38 30c2-12 22-14 28 0z" fill="#0057B7"/><rect x="36" y="27.5" width="32" height="5" rx="2.5" fill="#FFD500"/><circle cx="52" cy="16" r="4" fill="#fff" stroke="#C9D6E6" stroke-width=".8"/>`));
function tree(n, max = 8) {
  const slots = [[75, 52], [66, 70], [86, 76], [58, 96], [78, 100], [96, 94], [52, 122], [72, 128]].slice(0, max);
  let s = GRAD + `<ellipse cx="75" cy="192" rx="52" ry="6" fill="rgba(60,90,140,.2)"/><rect fill="#7A5A44" x="69" y="168" width="12" height="22"/>`;
  [[75, 28, 30, 72], [75, 52, 44, 112], [75, 82, 58, 150], [75, 112, 70, 176]].forEach(([x, top, w, bot]) => {
    const hh = bot - top;
    s += `<path fill="#2E7A5A" d="M${x} ${top}L${x + w} ${bot}Q${x} ${bot + 6} ${x - w} ${bot}Z"/>`;
    s += `<path fill="#FFFFFF" opacity=".95" d="M${x} ${top}L${f(x + w * 0.5)} ${f(top + hh * 0.5)}Q${f(x + w * 0.25)} ${f(top + hh * 0.4)} ${x} ${f(top + hh * 0.52)}Q${f(x - w * 0.25)} ${f(top + hh * 0.4)} ${f(x - w * 0.5)} ${f(top + hh * 0.5)}Z"/>`;
  });
  slots.forEach(([x, y], i) => {
    if (i < n) s += `<circle cx="${x}" cy="${y + 20}" r="6" fill="url(#${i % 2 ? 'by' : 'bb'})"/><ellipse cx="${x - 2}" cy="${y + 18}" rx="1.6" ry="1" fill="#fff" opacity=".8"/>`;
    else s += `<circle cx="${x}" cy="${y + 20}" r="5.5" fill="none" stroke="#9AA6B8" stroke-width="1" stroke-dasharray="2 2"/>`;
  });
  const star = 'M75 6l4 8.4 9.2 1-6.8 6.3 1.9 9-8.3-4.6-8.3 4.6 1.9-9-6.8-6.3 9.2-1z';
  s += n >= max ? `<path fill="#F2C200" stroke="#B98A00" stroke-width=".8" d="${star}"/>` : `<path fill="none" stroke="#9AA6B8" stroke-width="1.2" stroke-dasharray="2 2" d="${star}"/>`;
  return svg(150, 200, s);
}
for (let n = 0; n <= 8; n++) save(`tree-${n}.svg`, tree(n));
function garlandTile(phase) {
  const q = quad([0, 4], [60, 22], [120, 4]); const cols = ['#2F7FE8', '#FFD500', '#FFFFFF', '#FFD500'];
  let s = `<path d="M0 4Q60 22 120 4" stroke="#55627A" stroke-width="1.3" fill="none"/>`;
  [0.2, 0.4, 0.6, 0.8].forEach((t, k) => {
    const [x, y] = q(t), lit = (k + phase) % 2 === 0;
    s += `<rect x="${f(x - 1.8)}" y="${f(y - 0.5)}" width="3.6" height="3" rx=".8" fill="#55627A"/><ellipse cx="${f(x)}" cy="${f(y + 6.2)}" rx="3.1" ry="4.4" fill="${cols[k]}" opacity="${lit ? 1 : 0.55}" stroke="rgba(9,30,66,.35)" stroke-width=".6"/>`;
  });
  return svg(120, 30, s);
}
save('garland-a.svg', garlandTile(0));
save('garland-b.svg', garlandTile(1));
