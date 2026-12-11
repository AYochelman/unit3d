// "10 gifts for soldiers in 20 seconds": list + timer + product card, rendered as transparent PNG frames.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [out, imgDir, fromArg, toArg] = process.argv.slice(2);
const FD = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'node_modules/@fontsource/heebo/files/', n)).toString('base64');
const img = n => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(imgDir, n + '.jpg')).toString('base64');
const FPS = 30, DUR = 23.0;
const T0 = 1.3, STEP = 1.85; // first item starts at T0, one item every STEP seconds
const ITEMS = [
  ['קייס לקליפר עם הסמל', 'הסמל שלכם על כל מצית', 'lighter-emblem'],
  ['מאפרה פלוגתית', 'אחת לכל הפלוגה', 'ashtray-emblem'],
  ['קופסה לסיגריות', 'קשיחה, הסמל על המכסה', 'cigcase-emblem'],
  ['גריינדר עם הסמל', 'עם שם הגדוד מלמעלה', 'grinder-emblem'],
  ['כיסוי לטלפון', 'הסמל בגב הטלפון', 'phonecase-emblem'],
  ['סמל היחידה לקיר', 'לחדר או למועדון', 'wall-emblem'],
  ['סט גדודי מלא', 'הכול באותו עיצוב', 'soldiers-432'],
  ['מחזיק עם שם', 'מחזיק מפתחות, השם שלך בכתב יד', 'name-keychain-3d'],
  ['שלט לדלת', 'עם שם ומספר', 'door-sign-custom-1'],
  ['סמל של כל יחידה', '200 יחידות לבחירה, או שלחו תמונה', 'emblems'],
];
const END = T0 + STEP * ITEMS.length; // 19.8
const faces = [400, 500, 700, 900].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-' + w + '-normal.woff2')}) format('woff2')}`).join('');
const logo = `<svg viewBox="34 19 452 249" width="480" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.head{position:absolute;top:190px;left:0;right:0;text-align:center}
.h1{font-size:96px;font-weight:900;line-height:1.05;text-shadow:0 6px 18px #000c}
.h1 b{color:#3ddc84}
.h2{font-size:52px;font-weight:500;margin-top:6px;text-shadow:0 4px 12px #000c}
.list{position:absolute;top:420px;left:60px;right:60px;display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:column;grid-template-rows:repeat(5,auto);column-gap:24px;row-gap:6px}
.li{font-size:40px;font-weight:700;line-height:1.3;white-space:nowrap;text-shadow:0 3px 10px #000e;color:#ffffff55}
.li .n{display:inline-block;width:1.7em}
.li.done{color:#fff}
.li.on{color:#3ddc84}
.timer{position:absolute;top:806px;left:50%;transform:translateX(-50%);direction:ltr;font-family:Heebo;font-weight:900;font-size:66px;background:#000c;color:#ff4d4d;padding:2px 30px 6px;border-radius:16px;letter-spacing:2px;font-variant-numeric:tabular-nums}
.card{position:absolute;top:930px;left:56px;right:56px;height:760px;background:#fff;border-radius:40px;box-shadow:0 24px 60px #000a;overflow:hidden;transform-origin:50% 60%}
.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tag{position:absolute;top:900px;left:0;right:0;text-align:center;z-index:5}
.tag span{display:inline-block;background:#000;color:#fff;font-size:50px;font-weight:900;padding:8px 34px 12px;border-radius:14px;box-shadow:0 8px 0 #089a47}
.num{position:absolute;top:960px;right:86px;z-index:6;width:120px;height:120px;border-radius:50%;background:#089a47;display:flex;align-items:center;justify-content:center;font-size:66px;font-weight:900;box-shadow:0 8px 20px #0009}
.end{background:radial-gradient(circle at 50% 40%,#0c5a2e,#07120c 75%)}
.flash{background:#fff;opacity:0}
.bar{position:absolute;top:0;right:0;height:10px;background:#3ddc84;width:0}
bdi{unicode-bidi:isolate}
</style></head><body>
<div class="head" id="head"><div class="h1"><bdi>10</bdi> מתנות <b>לחיילים</b></div><div class="h2">(ב-<bdi>20</bdi> שניות)</div></div>
<div class="list" id="list">${ITEMS.map((it, i) => `<div class="li" id="li${i}"><span class="n">${i + 1}.</span>${it[0]}</div>`).join('')}</div>
<div class="timer" id="timer">00:00</div>
<div class="card" id="card"><img id="cimg"></div>
<div class="tag" id="tag"><span id="tagT"></span></div>
<div class="num" id="num"></div>
<div class="abs end" id="end"><div style="position:absolute;top:470px;left:0;right:0;text-align:center">
  <div id="endLogo" style="display:inline-block">${logo}</div>
  <div id="endT" style="margin-top:70px;font-size:88px;font-weight:900;line-height:1.2">איזה מהם<br>לפלוגה שלכם?</div>
  <div id="endS" style="margin-top:40px;display:inline-block;background:#089a47;border-radius:28px;padding:14px 46px 20px;font-size:60px;font-weight:900">הנחה לחיילים, תמיד</div><br>
  <div id="endU" style="margin-top:44px;display:inline-block;background:#fff;color:#07120c;border-radius:30px;padding:18px 56px;font-size:66px;font-weight:900;direction:ltr">unit-3d.com</div>
</div></div>
<div class="abs flash" id="flash"></div>
<div class="bar" id="bar"></div>
<script>
const ITEMS=${JSON.stringify(ITEMS.map(i => [i[0], i[1]]))};
const IMGS=${JSON.stringify(ITEMS.map(i => img(i[2])))};
const T0=${T0},STEP=${STEP},END=${END},DUR=${DUR};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-clamp(x),3);
const back=x=>{x=clamp(x);const c=2.0;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const $=id=>document.getElementById(id);
let last=-1;
window.draw=function(t){
  $('bar').style.width=(100*t/DUR)+'%';
  const k=t<T0?-1:Math.min(ITEMS.length-1,Math.floor((t-T0)/STEP));
  const inEnd=t>=END;
  // header + list
  $('head').style.transform='scale('+back(t/0.3)+')';
  $('list').style.opacity=clamp((t-0.35)/0.3);
  for(let i=0;i<ITEMS.length;i++){ const el=$('li'+i); el.className='li'+(i<k||inEnd?' done':'')+(i===k&&!inEnd?' on':''); el.style.transform=(i===k&&!inEnd)?'scale('+(1+0.08*(1-eo((t-T0-i*STEP)/0.25)))+')':'none'; el.style.transformOrigin='100% 50%'; }
  // timer
  const el=Math.max(0,Math.min(t,END)-T0); const s=Math.floor(el), cs=Math.floor((el-s)*100);
  $('timer').textContent=String(s).padStart(2,'0')+':'+String(cs).padStart(2,'0');
  $('timer').style.opacity=clamp((t-0.6)/0.3);
  // card
  const showCard=k>=0&&!inEnd;
  for(const id of ['card','tag','num']) $(id).style.display=showCard?'block':'none';
  $('num').style.display=showCard?'flex':'none';
  if(showCard){
    if(k!==last){ $('cimg').src=IMGS[k]; last=k; }
    const u=(t-T0-k*STEP);
    $('card').style.transform='scale('+back(u/0.28)+') rotate('+((k%2?1:-1)*1.2*(1-eo(u/0.4)))+'deg)';
    $('cimg').style.transform='scale('+(1.0+0.05*u/STEP)+')';
    $('tagT').textContent=ITEMS[k][1]; $('tag').style.transform='scale('+back((u-0.12)/0.22)+')'; $('tag').style.opacity=u<0.12?0:1;
    $('num').textContent=k+1; $('num').style.transform='scale('+back((u-0.05)/0.2)+')';
  }
  // end card
  $('end').style.display=inEnd?'block':'none';
  if(inEnd){ const u=t-END; $('end').style.transform='translateY('+(1-eo(u/0.3))*100+'%)';
    $('endLogo').style.transform='scale('+back((u-0.2)/0.3)+')'; $('endT').style.opacity=clamp((u-0.45)/0.2);
    $('endS').style.transform='scale('+(u<0.75?0:back((u-0.75)/0.25))+') rotate(-2deg)'; $('endU').style.transform='scale('+(u<1.05?0:back((u-1.05)/0.25))+')'; }
  // flash on each item change
  let fl=0; for(let i=0;i<ITEMS.length;i++){ const u=(t-(T0+i*STEP))/0.12; if(u>=0&&u<1) fl=Math.max(fl,0.55*(1-u)); }
  $('flash').style.opacity=fl;
};
</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => { for (const w of [400, 500, 700, 900]) await document.fonts.load(w + ' 40px Heebo', 'אב0123'); await document.fonts.ready; });
  const N = Math.round(DUR * FPS);
  const from = +fromArg || 0, to = Math.min(+toArg || N, N);
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  for (let i = from; i < to; i++) {
    if (only && !only.includes(i)) continue;
    await p.evaluate(t => window.draw(t), i / FPS);
    await p.waitForTimeout(only ? 60 : 0);
    await p.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.png`, omitBackground: true });
  }
  await b.close();
})();
