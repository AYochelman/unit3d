const { chromium } = require('playwright'); const path=require('path'), fs=require('fs');
const out=process.argv[2];
const FD=n=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'node_modules/@fontsource/heebo/files/',n)).toString('base64');
const faces=[400,500,700].map(w=>`@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-'+w+'-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-'+w+'-normal.woff2')}) format('woff2')}`).join('');
const logo=`<svg viewBox="34 19 452 249" width="300" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const CAPS={
 c1:'הסמל של הפלוגה,<br>על השולחן.',
 c2:'שכבה אחרי שכבה.',
 c3:'שחור וירוק,<br>בדיוק כמו שביקשו.',
 c4:'כל אחד, עם הסמל.',
 c5:'נארז בעדינות.',
 c6:'מדבקה עם שם הפלוגה,',
 c7:'ויוצא לדרך.',
};
const css=`${faces}*{margin:0;padding:0;box-sizing:border-box}html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo;direction:rtl;color:#fff;overflow:hidden}
.c{position:absolute;left:80px;right:80px;bottom:420px;text-align:center;font-size:62px;font-weight:500;line-height:1.3;text-shadow:0 2px 18px rgba(0,0,0,.75),0 1px 3px rgba(0,0,0,.6);letter-spacing:.3px}
.end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;text-align:center;text-shadow:0 2px 18px rgba(0,0,0,.7)}
.end .t{font-size:60px;font-weight:500;line-height:1.3}.end .s{font-size:40px;font-weight:400;color:#d6e6dc}.end .u{margin-top:10px;font-size:46px;font-weight:700;direction:ltr;color:#fff;border-bottom:3px solid #3ddc84;padding-bottom:4px}`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
 const pages=Object.fromEntries(Object.entries(CAPS).map(([k,v])=>[k,`<div class="c">${v}</div>`]));
 pages.end=`<div class="end">${logo}<div class="t">ז׳יטונים עם הסמל<br>של היחידה שלכם</div><div class="s">מודפס ונארז ביד, בגבעתיים</div><div class="u">unit-3d.com</div></div>`;
 for(const [k,h] of Object.entries(pages)){await p.setContent(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head><body>${h}</body></html>`);await p.evaluate(async()=>{for(const w of [400,500,700])await document.fonts.load(w+' 40px Heebo','אב');await document.fonts.ready;});await p.screenshot({path:`${out}/${k}.png`,omitBackground:true});}
 await b.close();})();
