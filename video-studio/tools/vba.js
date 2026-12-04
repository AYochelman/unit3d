// "From request to product": 5 real jobs as before/after cards, list-and-timer format.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [out, imgDir, fromArg, toArg] = process.argv.slice(2);
const FD = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'node_modules/@fontsource/heebo/files/', n)).toString('base64');
const img = n => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(imgDir, n + '.jpg')).toString('base64');
const FPS = 30, DUR = 17.4;
const T0 = 1.3, STEP = 2.7;
// [list label, black tag, request text, request image or null, result image]
const JOBS = [
  ['סמל מווטסאפ', 'שלחו סמל בווטסאפ ← 40 קייסים', 'אפשר לשים את זה על מצית?', 'emb', 'cases'],
  ['מאפרה פלוגתית', 'ביקשו מאפרה ← קיבלו במתנה', 'מה אומר על מאפרה פלוגתית?', null, 'ashtray_box'],
  ['שלט לדלת', 'שם, מספר וכלב ← שלט לדלת', 'שלט לדלת עם השם, מספר הדירה והכלב', null, 'door'],
  ['כרטיס ביקור', 'כרטיס ביקור שמחזיקים ביד', 'כרטיס ביקור שלא זורקים לפח', null, 'biz'],
  ['מחזיק עם שם', 'שם אחד ← מחזיק בתלת־מימד', 'מחזיק מפתחות עם השם Olivia', null, 'key'],
];
const END = T0 + STEP * JOBS.length;
const faces = [400, 500, 700, 900].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+2190-2193,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-' + w + '-normal.woff2')}) format('woff2')}`).join('');
const logo = `<svg viewBox="34 19 452 249" width="480" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.head{position:absolute;top:190px;left:0;right:0;text-align:center}
.h1{font-size:100px;font-weight:900;line-height:1.05;text-shadow:0 6px 18px #000c}
.h1 b{color:#3ddc84}
.h2{font-size:50px;font-weight:500;margin-top:6px;text-shadow:0 4px 12px #000c}
.list{position:absolute;top:420px;left:0;right:0;display:flex;justify-content:center;flex-wrap:wrap;gap:12px 14px;padding:0 50px}
.li{font-size:40px;font-weight:700;padding:4px 22px 8px;border-radius:40px;background:#0008;color:#ffffff66;border:3px solid transparent}
.li.done{color:#fff;background:#089a47}
.li.on{color:#fff;border-color:#3ddc84;background:#000b}
.timer{position:absolute;top:620px;left:50%;transform:translateX(-50%);direction:ltr;font-weight:900;font-size:62px;background:#000c;color:#ff4d4d;padding:0 28px 6px;border-radius:16px;letter-spacing:2px;font-variant-numeric:tabular-nums}
.tag{position:absolute;top:760px;left:0;right:0;text-align:center;z-index:5}
.tag span{display:inline-block;background:#000;color:#fff;font-size:50px;font-weight:900;padding:8px 32px 12px;border-radius:14px;box-shadow:0 8px 0 #089a47}
.card{position:absolute;top:860px;left:40px;right:40px;height:820px;background:#fff;border-radius:40px;box-shadow:0 24px 60px #000a;padding:26px;display:grid;grid-template-columns:1fr 1fr;gap:22px;color:#14201a;overflow:hidden}
.pane{position:relative;border-radius:26px;overflow:hidden;background:#eef2ef}
.lab{position:absolute;top:14px;right:16px;z-index:3;font-size:36px;font-weight:900;background:#fff;color:#14201a;padding:2px 18px 6px;border-radius:14px;box-shadow:0 3px 8px #0003}
.pane.after .lab{background:#089a47;color:#fff}
.req{position:absolute;inset:90px 22px 22px;display:flex;flex-direction:column;justify-content:center;gap:18px}
.bub{align-self:flex-start;background:#fff;border-radius:28px;border-end-start-radius:8px;padding:22px 26px;font-size:44px;font-weight:700;line-height:1.3;box-shadow:0 4px 10px #0002}
.bub img{display:block;width:100%;border-radius:16px;margin-bottom:12px}
.after img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.after img.bgb{object-fit:cover;filter:blur(18px) brightness(.7);transform:scale(1.15)}
.arrow{position:absolute;top:50%;left:50%;width:96px;height:96px;margin:-48px 0 0 -48px;border-radius:50%;background:#089a47;color:#fff;font-size:64px;font-weight:900;display:flex;align-items:center;justify-content:center;z-index:6;box-shadow:0 6px 16px #0006}
.end{background:radial-gradient(circle at 50% 40%,#0c5a2e,#07120c 75%)}
.flash{background:#fff;opacity:0}
.bar{position:absolute;top:0;right:0;height:10px;background:#3ddc84;width:0}
bdi{unicode-bidi:isolate}
</style></head><body>
<div class="head" id="head"><div class="h1">מבקשה <b>למוצר</b></div><div class="h2">(<bdi>5</bdi> הזמנות ב-<bdi>15</bdi> שניות)</div></div>
<div class="list" id="list">${JOBS.map((j, i) => `<div class="li" id="li${i}">${j[0]}</div>`).join('')}</div>
<div class="timer" id="timer">00:00</div>
<div class="tag" id="tag"><span id="tagT"></span></div>
<div class="card" id="card">
  <div class="pane before" id="pb"><div class="lab">הבקשה</div><div class="req"><div class="bub" id="bub"></div></div></div>
  <div class="pane after" id="pa"><img class="bgb" id="bimg"><div class="lab">מה יצא</div><img id="aimg"></div>
  <div class="arrow" id="arrow">←</div>
</div>
<div class="abs end" id="end"><div style="position:absolute;top:500px;left:0;right:0;text-align:center">
  <div id="endLogo" style="display:inline-block">${logo}</div>
  <div id="endT" style="margin-top:70px;font-size:88px;font-weight:900;line-height:1.2">מה הבקשה<br>שלכם?</div>
  <div id="endS" style="margin-top:40px;display:inline-block;background:#089a47;border-radius:28px;padding:14px 46px 20px;font-size:60px;font-weight:900">שלחו לנו הודעה</div><br>
  <div id="endU" style="margin-top:44px;display:inline-block;background:#fff;color:#07120c;border-radius:30px;padding:18px 56px;font-size:66px;font-weight:900;direction:ltr">unit-3d.com</div>
</div></div>
<div class="abs flash" id="flash"></div>
<div class="bar" id="bar"></div>
<script>
const JOBS=${JSON.stringify(JOBS.map(j => [j[0], j[1], j[2], j[3] ? img(j[3]) : null, img(j[4])]))};
const T0=${T0},STEP=${STEP},END=${END},DUR=${DUR};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-clamp(x),3);
const back=x=>{x=clamp(x);const c=2.0;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const $=id=>document.getElementById(id);
let last=-1;
window.draw=function(t){
  $('bar').style.width=(100*t/DUR)+'%';
  const k=t<T0?-1:Math.min(JOBS.length-1,Math.floor((t-T0)/STEP));
  const inEnd=t>=END;
  $('head').style.transform='scale('+back(t/0.3)+')';
  $('list').style.opacity=clamp((t-0.35)/0.3);
  for(let i=0;i<JOBS.length;i++){ const el=$('li'+i); el.className='li'+(i<k||inEnd?' done':'')+(i===k&&!inEnd?' on':''); }
  const el=Math.max(0,Math.min(t,END)-T0); const s=Math.floor(el), cs=Math.floor((el-s)*100);
  $('timer').textContent=String(s).padStart(2,'0')+':'+String(cs).padStart(2,'0');
  $('timer').style.opacity=clamp((t-0.6)/0.3);
  const show=k>=0&&!inEnd;
  $('card').style.display=show?'grid':'none'; $('tag').style.display=show?'block':'none';
  if(show){
    if(k!==last){ const j=JOBS[k]; $('bub').innerHTML=(j[3]?'<img src="'+j[3]+'">':'')+j[2]; $('aimg').src=j[4]; $('bimg').src=j[4]; $('tagT').textContent=j[1]; last=k; }
    const u=t-T0-k*STEP;
    $('card').style.transform='scale('+back(u/0.25)+')';
    $('pb').style.opacity=1;
    $('bub').style.transform='scale('+back((u-0.1)/0.22)+')'; $('bub').style.transformOrigin='100% 100%';
    // result slides in after the request has been read
    const ra=0.95; $('pa').style.transform='translateX('+(-110*(1-eo((u-ra)/0.3)))+'%)'; $('pa').style.opacity=u<ra?0:1;
    $('aimg').style.transform='scale('+(1.0+0.05*clamp((u-ra)/1.7))+')';
    $('arrow').style.transform='scale('+(u<ra+0.15?0:back((u-ra-0.15)/0.2))+')';
    $('tag').style.transform='scale('+back((u-0.05)/0.22)+')';
  }
  $('end').style.display=inEnd?'block':'none';
  if(inEnd){ const u=t-END; $('end').style.transform='translateY('+(1-eo(u/0.3))*100+'%)';
    $('endLogo').style.transform='scale('+back((u-0.2)/0.3)+')'; $('endT').style.opacity=clamp((u-0.45)/0.2);
    $('endS').style.transform='scale('+(u<0.75?0:back((u-0.75)/0.25))+') rotate(-2deg)'; $('endU').style.transform='scale('+(u<1.05?0:back((u-1.05)/0.25))+')'; }
  let fl=0; for(let i=0;i<JOBS.length;i++){ for(const o of [0,0.95]){ const v=(t-(T0+i*STEP+o))/0.12; if(v>=0&&v<1) fl=Math.max(fl,(o?0.4:0.55)*(1-v)); } }
  $('flash').style.opacity=fl;
};
</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => { for (const w of [400, 500, 700, 900]) await document.fonts.load(w + ' 40px Heebo', 'אב0123←'); await document.fonts.ready; });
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
