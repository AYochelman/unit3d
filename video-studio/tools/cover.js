const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const [bg, emb, out] = process.argv.slice(2);
const F = 'file://' + path.join(__dirname, 'node_modules/@fontsource/heebo/files/');
const d = f => 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
const faces = [500, 700, 900].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-hebrew-${w}-normal.woff2) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-latin-${w}-normal.woff2) format('woff2')}`).join('');
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;font-family:Heebo,sans-serif;direction:rtl;color:#fff;background:#000}
.bg{position:absolute;inset:0;background:url(${d(bg)}) center/cover;filter:saturate(1.15) contrast(1.08)}
.sh{position:absolute;inset:0;background:linear-gradient(180deg,#000c 0,#0006 26%,#0000 44%,#0000 60%,#000b 82%,#000e 100%)}
.top{position:absolute;top:300px;left:40px;right:40px;text-align:center}
.bub{display:inline-flex;align-items:center;gap:22px;background:#202c33;border-radius:36px;border-end-start-radius:8px;padding:22px 34px;font-size:52px;font-weight:700;box-shadow:0 10px 0 #0008;transform:rotate(2deg)}
.bub img{width:104px;height:104px;border-radius:16px;background:#fff}
.h1{margin-top:44px;font-size:150px;font-weight:900;line-height:1.02;-webkit-text-stroke:20px #000;paint-order:stroke fill;text-shadow:0 12px 0 #000a}
.h1 b{color:#3ddc84}
.bot{position:absolute;bottom:330px;left:40px;right:40px;text-align:center}
.pill{display:inline-block;background:#089a47;border-radius:34px;padding:16px 50px 22px;font-size:84px;font-weight:900;box-shadow:0 12px 0 #000a;transform:rotate(-3deg)}
.sub{margin-top:40px;font-size:60px;font-weight:900;-webkit-text-stroke:12px #000;paint-order:stroke fill}
bdi{unicode-bidi:isolate}
</style></head><body><div class="bg"></div><div class="sh"></div>
<div class="top"><div class="bub"><img src="${d(emb)}"><span>אפשר על מצית?</span></div>
<div class="h1">חייל ביקש.<br><b><bdi>40</bdi> קייסים</b><br>לפלוגה</div></div>
<div class="bot"><div class="pill">מהודעה למציאות</div><div class="sub">+ מאפרה פלוגתית במתנה</div></div>
</body></html>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
  await p.screenshot({ path: out, type: 'jpeg', quality: 93 }); await b.close(); })();
