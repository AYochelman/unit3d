const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const [imgDir,bg,out]=process.argv.slice(2);
const FD=n=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'node_modules/@fontsource/heebo/files/',n)).toString('base64');
const d=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64');
const im=n=>d(path.join(imgDir,n+'.jpg'));
const faces=[700,900].map(w=>`@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-'+w+'-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-'+w+'-normal.woff2')}) format('woff2')}`).join('');
const tiles=['lighter-emblem','ashtray-emblem','soldiers-432','phonecase-emblem'];
const html=`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:1080px;height:1920px;overflow:hidden;font-family:Heebo;direction:rtl;color:#fff;background:#000}
.bg{position:absolute;inset:0;background:url(${d(bg)}) center/cover;filter:blur(14px) brightness(.45)}
.h{position:absolute;top:250px;left:0;right:0;text-align:center;font-weight:900}
.h .a{font-size:190px;line-height:1;-webkit-text-stroke:18px #000;paint-order:stroke fill}
.h .b{font-size:150px;line-height:1.05;color:#3ddc84;-webkit-text-stroke:18px #000;paint-order:stroke fill}
.h .c{display:inline-block;margin-top:24px;background:#ff3b3b;font-size:70px;padding:6px 40px 14px;border-radius:24px;box-shadow:0 10px 0 #000a;transform:rotate(-3deg)}
.g{position:absolute;top:850px;left:70px;right:70px;display:grid;grid-template-columns:1fr 1fr;gap:22px}
.g div{height:340px;border-radius:30px;background:#fff center/cover;box-shadow:0 14px 30px #000a}
.p{position:absolute;bottom:230px;left:0;right:0;text-align:center}
.p span{display:inline-block;background:#089a47;font-size:62px;font-weight:900;padding:12px 44px 18px;border-radius:26px;box-shadow:0 10px 0 #000a}
bdi{unicode-bidi:isolate}</style></head><body><div class="bg"></div>
<div class="h"><div class="a"><bdi>10</bdi> מתנות</div><div class="b">לחיילים</div><div class="c">ב-<bdi>20</bdi> שניות</div></div>
<div class="g">${tiles.map(t=>`<div style="background-image:url(${im(t)})"></div>`).join('')}</div>
<div class="p"><span>עם הסמל של הפלוגה שלכם</span></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});await p.setContent(html,{waitUntil:'load'});await p.evaluate(async()=>{for(const w of [700,900]){await document.fonts.load(w+' 40px Heebo','אב10');}await document.fonts.ready;});await p.waitForTimeout(200);await p.screenshot({path:out,type:'jpeg',quality:93});await b.close();})();
