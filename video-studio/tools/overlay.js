// Renders the animated overlay track (chat, captions, wipes, cards) as transparent PNG frames.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [out, embPath, fromArg, toArg] = process.argv.slice(2);
const F = 'file://' + path.join(__dirname, 'node_modules/@fontsource/heebo/files/');
const EMB = 'data:image/jpeg;base64,' + fs.readFileSync(embPath).toString('base64');
const FPS = 30, DUR = 42.9;
const faces = [400, 500, 700, 900].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-hebrew-${w}-normal.woff2) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-latin-${w}-normal.woff2) format('woff2')}`).join('');
const person = `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z"/></svg>`;
const logo = `<svg viewBox="34 19 452 249" width="520" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.chat{position:absolute;inset:0;background:#0b141a;background-image:radial-gradient(circle at 15% 30%,#12242e 0,transparent 45%),radial-gradient(circle at 85% 70%,#0e2a1c 0,transparent 45%)}
.hdr{position:absolute;top:0;left:0;right:0;height:330px;background:#1f2c34;display:flex;align-items:flex-end;gap:28px;padding:0 48px 34px;box-shadow:0 4px 14px #0008}
.av{width:112px;height:112px;border-radius:50%;background:#3b4a54;display:flex;align-items:center;justify-content:center}
.av svg{width:68px;height:68px;fill:#8696a0}
.nm{font-size:54px;font-weight:700;line-height:1.2}.st{font-size:34px;color:#3ddc84;font-weight:500}
.msgs{position:absolute;top:350px;bottom:430px;left:36px;right:36px;display:flex;flex-direction:column;justify-content:flex-end;gap:22px;overflow:hidden}
.b{max-width:850px;padding:28px 36px;border-radius:32px;font-size:56px;line-height:1.32;font-weight:500;box-shadow:0 4px 8px #0007;transform-origin:50% 100%}
.in{align-self:flex-start;background:#202c33;border-end-start-radius:8px}
.me{align-self:flex-end;background:#075e46;border-end-end-radius:8px}
.b img{display:block;width:470px;border-radius:20px;margin-bottom:16px;background:#fff}
.b .tm{display:block;font-size:28px;color:#ffffff88;text-align:left;margin-top:6px;direction:ltr}
.typing{display:flex;gap:14px;padding:34px 40px}
.typing i{width:20px;height:20px;border-radius:50%;background:#8696a0;display:block}
.inp{position:absolute;left:36px;right:36px;bottom:300px;height:104px;border-radius:52px;background:#1f2c34;display:flex;align-items:center;padding:0 44px;font-size:42px;color:#8696a0}
.cap{position:absolute;left:0;right:0;text-align:center;padding:0 50px;top:300px}
.cap .t{display:inline-block;font-size:92px;font-weight:900;line-height:1.15;color:#fff;-webkit-text-stroke:14px #000;paint-order:stroke fill;text-shadow:0 8px 0 #0008}
.cap .s{display:inline-block;margin-top:18px;background:#089a47;padding:10px 36px 12px;border-radius:22px;font-size:60px;font-weight:900;box-shadow:0 8px 0 #0006;transform-origin:50% 50%}
.hook{position:absolute;left:0;right:0;top:560px;text-align:center}
.hook div{display:inline-block;font-weight:900;line-height:1.1}
.hook .a{font-size:112px;-webkit-text-stroke:16px #000;paint-order:stroke fill}
.hook .bq{margin-top:26px;font-size:90px;background:#089a47;padding:8px 44px 14px;border-radius:30px;box-shadow:0 10px 0 #0007;transform:rotate(-3deg)}
.wipe{position:absolute;inset:0;background:#089a47;display:none}
.flash{background:#fff;opacity:0}
.bar{position:absolute;top:0;right:0;height:10px;background:#3ddc84;width:0}
.bezel{position:absolute;left:166px;top:416px;width:748px;height:1335px;border-radius:60px;border:10px solid #e9efea;box-shadow:0 0 0 40px transparent}
.dark{background:radial-gradient(circle at 50% 35%,#12301f,#070b09 70%)}
.price{position:absolute;top:290px;left:60px;right:60px;text-align:center}
.box{margin-top:60px;background:#141a16;border:2px solid #243029;border-radius:38px;padding:44px 48px;text-align:right;font-size:54px;font-weight:500}
.row{display:flex;justify-content:space-between;align-items:center}
.g{color:#3ddc84}
bdi{unicode-bidi:isolate}
</style></head><body>
<div id="hook" class="hook"><div class="a">מהודעה בווטסאפ</div><br><div class="bq">ל-<bdi>40</bdi> קייסים לפלוגה</div></div>
<div id="cap" class="cap"><span class="t" id="capT"></span><br><span class="s" id="capS"></span></div>
<div id="bezel" class="bezel"></div>
<div id="sub" style="position:absolute;left:90px;right:90px;top:1450px;text-align:center;display:none"><span style="display:inline-block;font-size:62px;font-weight:900;line-height:1.2;color:#ffe45c;-webkit-text-stroke:12px #000;paint-order:stroke fill"></span></div>
<div id="price" class="abs dark"><div class="price">
  <div style="font-size:100px;font-weight:900;line-height:1.15">הנחה <span class="g">לחיילים</span></div>
  <div class="box">
    <div class="row" id="r1" style="padding-bottom:36px;border-bottom:2px solid #243029"><span><bdi>40</bdi> קייסים עם הסמל</span><span><span id="old1" style="color:#8696a0;position:relative"><bdi>₪400</bdi><i id="st1" style="position:absolute;right:0;top:52%;height:6px;background:#ff5a5a;width:0"></i></span> <b class="g" id="new1"><bdi>₪360</bdi></b></span></div>
    <div class="row" id="r2" style="padding-top:36px"><span>מאפרה פלוגתית</span><span><span style="color:#8696a0;position:relative"><bdi>₪40</bdi><i id="st2" style="position:absolute;right:0;top:52%;height:6px;background:#ff5a5a;width:0"></i></span> <b class="g" id="new2">מתנה</b></span></div>
  </div>
  <div id="saved" style="margin-top:64px;display:inline-block;background:#089a47;border-radius:38px;padding:24px 70px 30px;font-size:96px;font-weight:900;box-shadow:0 12px 0 #0007">חסכו <bdi>₪<span id="savedN">80</span></bdi></div>
  <div id="always" style="margin-top:50px;font-size:50px;font-weight:700;color:#cfe3d6">הנחות לחיילים יש אצלנו תמיד</div>
</div></div>
<div id="end" class="abs" style="background:radial-gradient(circle at 50% 40%,#0c5a2e,#07120c 75%)"><div style="position:absolute;top:500px;left:0;right:0;text-align:center">
  <div id="endLogo" style="display:inline-block">${logo}</div>
  <div id="endT" style="margin-top:80px;font-size:92px;font-weight:900;line-height:1.2">יש לכם רעיון?<br>שלחו לנו הודעה</div>
  <div id="endU" style="margin-top:56px;display:inline-block;background:#fff;color:#07120c;border-radius:32px;padding:20px 60px;font-size:70px;font-weight:900;direction:ltr">unit-3d.com</div>
</div></div>
<div id="chat" class="chat"><div class="hdr"><div class="av" style="background:#089a47;font-size:66px;font-weight:700;line-height:1">מ</div><div><div class="nm">מ. חייל גדוד בזלת נחל</div><div class="st">מקליד/ה...</div></div></div><div class="msgs" id="msgs"></div><div class="inp">הודעה</div></div>
<div id="flash" class="abs flash"></div>
<div id="wipe" class="wipe"></div>
<div id="bar" class="bar"></div>
<script>
const EMB=${JSON.stringify(EMB)};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-clamp(x),3);            // ease out
const ei=x=>Math.pow(clamp(x),3);                 // ease in
const back=x=>{x=clamp(x);const c=2.2;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const $=id=>document.getElementById(id);
// chat panels: [in, out, messages]; message = [time, side, html] ; typing = [t0,t1,side]
const P=[
 {a:1.3,b:7.9,m:[[1.9,'in','ראיתי את האתר שלך, נראה אש. אפשר לעצב משהו עם תמונה?','22:13'],[2.8,'in','<img src="'+EMB+'">אפשרי לשים את זה על מצית?','22:17'],[4.3,'me','ברור אחי. כמה יחידות?','22:18'],[5.3,'in','בין <bdi>30</bdi> ל-<bdi>100</bdi>, לכל הפלוגה','22:22'],[6.4,'me','מחר על הבוקר תקבל מודל','22:23']],ty:[[3.75,4.3,'me'],[5.95,6.4,'me']]},
 {a:15.3,b:18.2,m:[[15.75,'in','מה אומר על לפנק אותנו גם באיזה מאפרה פלוגתית?','21:36'],[16.9,'me','כי אתם חיילים כמוני אחי, זורם איתכם','21:37']],ty:[[16.4,16.9,'me']]}
];
const CAPS=[[7.95,9.4,'למחרת בבוקר','המודל כבר אצלו'],[9.4,10.95,'בחרו אפור־שחור','ויוצאים להדפסה'],[11.05,14.4,'מדפיסים','@count'],[14.4,15.4,'<bdi>40</bdi> קייסים','מוכנים'],[18.25,20.0,'וגם מאפרה פלוגתית',''],[20.0,21.55,'מאפרה פלוגתית','בונוס, עלינו'],[21.7,26.15,'נארז ביד','אחד אחד'],[26.25,37.3,'והם שלחו תודה','']];
const WIPES=[11.0,21.6,34.4];
const FLASH=[1.6,9.4,14.4,20.0,22.5,23.4,24.3,25.2,26.2];
window.draw=function(t){
  $('bar').style.width=(100*t/${DUR})+'%';
  // hook
  const h=$('hook'); const hv=t<1.5;
  h.style.display=hv?'block':'none';
  if(hv){h.children[0].style.transform='scale('+back(t/0.22)+')';h.children[2].style.transform='rotate(-3deg) scale('+back((t-0.35)/0.25)+')';h.children[2].style.opacity=t<0.35?0:1;h.style.opacity=1-ei((t-1.3)/0.2)}
  // chat
  const c=$('chat'); let on=null;
  for(const p of P){ if(t>=p.a && t<p.b+0.3) on=p; }
  if(!on){c.style.display='none'} else {
    c.style.display='block';
    const y = t<on.a+0.3 ? (1-eo((t-on.a)/0.3))*100 : (t>on.b ? ei((t-on.b)/0.3)*100 : 0);
    c.style.transform='translateY('+y+'%)';
    let s='';
    for(const m of on.m){ if(t>=m[0]){ const k=back((t-m[0])/0.22); s+='<div class="b '+m[1]+'" style="transform:scale('+k+');transform-origin:'+(m[1]=='in'?'100% 100%':'0 100%')+'">'+m[2]+'<span class="tm">'+m[3]+(m[1]=='me'?' ✓✓':'')+'</span></div>'; } }
    for(const y2 of on.ty){ if(t>=y2[0]&&t<y2[1]){ const ph=(t-y2[0])*7; s+='<div class="b '+y2[2]+' typing">'+[0,1,2].map(i=>'<i style="transform:translateY('+(-10*Math.max(0,Math.sin(ph-i*0.9)))+'px)"></i>').join('')+'</div>'; } }
    $('msgs').innerHTML=s;
    c.querySelector('.st').textContent = on.ty.some(y2=>t>=y2[0]&&t<y2[1]) ? 'מחובר' : 'מחובר';
  }
  // captions
  const cp=$('cap'); let cc=null; for(const x of CAPS){ if(t>=x[0]&&t<x[1]) cc=x; }
  if(!cc){cp.style.display='none'} else {
    cp.style.display='block';
    $('capT').innerHTML=cc[2]; $('capT').style.transform='scale('+back((t-cc[0])/0.2)+')';
    let sub=cc[3]; if(sub=='@count'){ const n=Math.round(40*clamp((t-11.2)/3.0)); sub='<bdi>'+n+'</bdi> מתוך <bdi>40</bdi>'; }
    $('capS').style.display=sub?'inline-block':'none'; $('capS').innerHTML=sub;
    $('capS').style.transform='scale('+back((t-cc[0]-0.15)/0.2)+')'; $('capS').style.opacity=(t-cc[0])<0.15?0:1;
    cp.style.opacity=1-ei((t-(cc[1]-0.12))/0.12);
  }
  // bezel (thank-you)
  $('bezel').style.display=(t>=26.2&&t<37.5)?'block':'none';
  // subtitles for the thank-you clip (clip starts at 26.2; times below are clip-local)
  const SUBS=[[0.15,2.2,'תודה רבה ל-<bdi>Unit3D</bdi>']];
  const sb=$('sub'); let ss=null; for(const x of SUBS){ if(t-26.2>=x[0]&&t-26.2<x[1]) ss=x; }
  if(!ss){sb.style.display='none'} else {sb.style.display='block'; sb.firstChild.innerHTML=ss[2]; sb.firstChild.style.transform='scale('+back((t-26.2-ss[0])/0.15)+')';}
  const T = t>=37.3 ? t-6.3 : Math.min(t,30.9);
  // price card
  const pr=$('price');
  if(T<31.0||T>=34.4){pr.style.display='none'} else {
    pr.style.display='block'; pr.style.transform='translateY('+(1-eo((T-31.0)/0.3))*100+'%)';
    $('r1').style.opacity=clamp((T-31.45)/0.15); $('st1').style.width=(100*eo((T-31.8)/0.25))+'%'; $('new1').style.transform='scale('+(T<32.0?0:back((T-32.0)/0.2))+')'; $('new1').style.display='inline-block';
    $('r2').style.opacity=clamp((T-32.2)/0.15); $('st2').style.width=(100*eo((T-32.45)/0.25))+'%'; $('new2').style.transform='scale('+(T<32.6?0:back((T-32.6)/0.2))+')'; $('new2').style.display='inline-block';
    $('saved').style.transform='scale('+(T<32.95?0:back((T-32.95)/0.25))+') rotate(-2deg)';
    $('savedN').textContent=Math.round(80*clamp((T-32.95)/0.5));
    $('always').style.opacity=clamp((T-33.5)/0.2);
  }
  // end card
  const en=$('end');
  if(T<34.4){en.style.display='none'} else { en.style.display='block';
    $('endLogo').style.transform='scale('+back((T-34.5)/0.3)+')'; $('endT').style.opacity=clamp((T-34.8)/0.2); $('endT').style.transform='translateY('+(1-eo((T-34.8)/0.3))*60+'px)';
    $('endU').style.transform='scale('+(T<35.2?0:back((T-35.2)/0.25))+')'; }
  // wipe
  const w=$('wipe'); let u=-1; for(const x of WIPES){ const v=(T-(x-0.22))/0.44; if(v>0&&v<1) u=v; }
  if(u<0){w.style.display='none'} else { w.style.display='block';
    const W=1080,H=1920,band=1700,sk=400; const c=W+band/2+sk-(W+band+2*sk)*u; // centre x of the band, moving right to left
    const x0=c-band/2,x1=c+band/2;
    w.style.clipPath='polygon('+(x0+sk)+'px 0px,'+(x1+sk)+'px 0px,'+x1+'px '+H+'px,'+x0+'px '+H+'px)';
    w.style.background='linear-gradient(90deg,#3ddc84,#089a47 30%,#089a47 70%,#065f2d)'; }
  // flash
  let fl=0; for(const x of FLASH){ const u=(t-x)/0.14; if(u>=0&&u<1) fl=Math.max(fl,0.75*(1-u)); }
  $('flash').style.opacity=fl;
};
</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const N = Math.round(DUR * FPS);
  const from = +fromArg || 0, to = Math.min(+toArg || N, N);
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  for (let i = from; i < to; i++) {
    if (only && !only.includes(i)) continue;
    await p.evaluate(t => window.draw(t), i / FPS);
    await p.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.png`, omitBackground: true });
  }
  await b.close();
})();
