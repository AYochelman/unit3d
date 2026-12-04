// Shared renderer for overlay-frame videos: fonts, images as data URIs, logo, frame loop.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const FONT_DIR = path.join(__dirname, 'node_modules/@fontsource/heebo/files/');
const FD = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(FONT_DIR, n)).toString('base64');
const WEIGHTS = [400, 500, 700, 800, 900];
const faces = WEIGHTS.map(w =>
  `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}` +
  `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+2000-206F,U+2212}`
).join('\n');

const IMG_DIR = path.join(__dirname, '../fx/img');
const img = f => {
  const p = path.join(IMG_DIR, f);
  const mime = f.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,` + fs.readFileSync(p).toString('base64');
};

const src = fs.readFileSync(path.join(__dirname, 'chipsad.js'), 'utf8');
const logoSvg = (width, extra = '') => src.match(/const logo = `([\s\S]*?)`;/)[1].replace('width="300"', `width="${width}" ${extra}`);

async function render({ html, dur, fps = 30, out, from, to }) {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async (ws) => {
    for (const w of ws) await document.fonts.load(w + ' 40px Heebo', 'אב0123');
    await document.fonts.ready;
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  }, WEIGHTS);
  const N = Math.round(dur * fps);
  const a = +from || 0, z = Math.min(+to || N, N);
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  for (let i = a; i < z; i++) {
    if (only && !only.includes(i)) continue;
    await p.evaluate(t => window.draw(t), i / fps);
    await p.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.png`, omitBackground: true });
  }
  await b.close();
}

// Common JS helpers injected into each page.
const HELPERS = `
const $=id=>document.getElementById(id);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>{x=clamp(x);return 1-Math.pow(1-x,3)};
const eback=x=>{x=clamp(x);const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const seg=(list,t)=>{for(const s of list){if(t>=s.a&&t<s.b)return s}return null};
`;

module.exports = { faces, img, logoSvg, render, HELPERS };
