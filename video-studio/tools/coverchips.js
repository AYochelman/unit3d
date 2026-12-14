const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const [img,out]=process.argv.slice(2);
const FD=n=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'node_modules/@fontsource/heebo/files/',n)).toString('base64');
const faces=[400,700].map(w=>`@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-'+w+'-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-'+w+'-normal.woff2')}) format('woff2')}`).join('');
const d='data:image/jpeg;base64,'+fs.readFileSync(img).toString('base64');
const html=`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;overflow:hidden;font-family:Heebo;direction:rtl;color:#fff;background:#000}
.bg{position:absolute;inset:0;background:url(${d}) center 55%/cover;filter:saturate(.92) contrast(1.03)}
.sh{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0,rgba(0,0,0,0) 32%,rgba(0,0,0,0) 70%,rgba(0,0,0,.5) 100%)}
.t{position:absolute;top:250px;left:70px;right:70px;text-align:center;text-shadow:0 2px 20px rgba(0,0,0,.7)}
.t .a{font-size:96px;font-weight:700;line-height:1.1}.t .b{margin-top:18px;font-size:52px;font-weight:400;color:#e4efe8}</style></head><body>
<div class="bg"></div><div class="sh"></div><div class="t"><div class="a">ז׳יטונים</div><div class="b">עם הסמל של היחידה שלכם</div></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});await p.setContent(html);await p.evaluate(async()=>{for(const w of [400,700])await document.fonts.load(w+' 40px Heebo','אב');await document.fonts.ready;});await p.waitForTimeout(150);await p.screenshot({path:out,type:'jpeg',quality:93});await b.close();})();
