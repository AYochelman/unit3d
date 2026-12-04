const { faces, img, logoSvg } = require('./fxlib');
const { chromium } = require('playwright');
const RH = img('rhino.png'), W28 = img('w28.jpg');
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;font-family:Heebo;direction:rtl;overflow:hidden;background:#0b0f0c}
.top{position:absolute;inset:0 0 960px 0;background:#fff;display:flex;align-items:center;justify-content:center}
.top img{max-width:900px;max-height:760px}
.bot{position:absolute;top:960px;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 50%,#12301e,#060a08 70%)}
.bot img{width:720px;height:720px}
.bar{position:absolute;top:900px;left:0;right:0;height:120px;background:#089a47;display:flex;align-items:center;justify-content:center;gap:30px;color:#fff;font-weight:900;font-size:76px;box-shadow:0 10px 40px rgba(0,0,0,.4)}
.bar span{font-weight:400}
.q{position:absolute;top:70px;right:50px;left:50px;display:flex}
.b{background:#d9fdd3;color:#111b21;font-size:58px;font-weight:700;line-height:1.25;padding:22px 34px;border-radius:30px;border-start-start-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
.tag{position:absolute;bottom:80px;left:0;right:0;text-align:center;color:#fff;font-weight:800;font-size:60px;text-shadow:0 3px 14px rgba(0,0,0,.7)}
</style></head><body>
<div class="top"><img src="${W28}"></div>
<div class="q"><div class="b">אפשר במקום הגדוד,<br>הקרנף של הפלוגה?</div></div>
<div class="bot"><img src="${RH}"></div>
<div class="bar">הבקשה <span>←</span> מה שיצא</div>
<div class="tag">ז׳יטון עם הסמל של הפלוגה</div>
</body></html>`;
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(async () => { for (const w of [400,700,800,900]) await document.fonts.load(w + ' 40px Heebo', 'אב'); });
  await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 90 }); await b.close(); })();
