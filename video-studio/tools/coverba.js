const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const [imgDir,bg,out]=process.argv.slice(2);
const FD=n=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'node_modules/@fontsource/heebo/files/',n)).toString('base64');
const d=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
const im=n=>d(path.join(imgDir,n+'.jpg'));
const faces=[700,900].map(w=>`@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-'+w+'-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+2190-2193,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-'+w+'-normal.woff2')}) format('woff2')}`).join('');
const html=`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;font-family:Heebo;direction:rtl;color:#fff;background:#000}
.bg{position:absolute;inset:0;background:url(${d(bg)}) center/cover;filter:blur(14px) brightness(.45)}
.h{position:absolute;top:250px;left:0;right:0;text-align:center;font-weight:900}
.h .a{font-size:170px;line-height:1;-webkit-text-stroke:18px #000;paint-order:stroke fill}
.h .b{font-size:170px;line-height:1.05;color:#3ddc84;-webkit-text-stroke:18px #000;paint-order:stroke fill}
.split{position:absolute;top:760px;left:60px;right:60px;height:820px;display:grid;grid-template-columns:1fr 1fr;gap:20px}
.s{position:relative;border-radius:34px;overflow:hidden;background:#fff center/cover;box-shadow:0 14px 30px #000a}
.s span{position:absolute;top:18px;right:18px;font-size:48px;font-weight:900;background:#fff;color:#111;padding:2px 22px 8px;border-radius:16px}
.s.a span{background:#089a47;color:#fff}
.ar{position:absolute;top:1120px;left:50%;width:130px;height:130px;margin-left:-65px;border-radius:50%;background:#089a47;font-size:90px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px #000a}
.p{position:absolute;bottom:230px;left:0;right:0;text-align:center}
.p span{display:inline-block;background:#ff3b3b;font-size:64px;font-weight:900;padding:10px 44px 16px;border-radius:26px;box-shadow:0 10px 0 #000a;transform:rotate(-2deg)}
bdi{unicode-bidi:isolate}</style></head><body><div class="bg"></div>
<div class="h"><div class="a">מבקשה</div><div class="b">למוצר</div></div>
<div class="split"><div class="s" style="background-image:url(${im('emb')});background-size:contain;background-repeat:no-repeat"><span>הבקשה</span></div><div class="s a" style="background-image:url(${im('cases')})"><span>מה יצא</span></div></div>
<div class="ar">←</div>
<div class="p"><span><bdi>5</bdi> הזמנות ב-<bdi>15</bdi> שניות</span></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});await p.setContent(html,{waitUntil:'load'});await p.evaluate(async()=>{for(const w of [700,900]){await document.fonts.load(w+' 40px Heebo','אב10←');}await document.fonts.ready;});await p.waitForTimeout(200);await p.screenshot({path:out,type:'jpeg',quality:93});await b.close();})();
