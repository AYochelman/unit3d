// Chips ad v2: real chat (rebuilt, no personal details), captions on the script's timing, end card.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [out, waDir, fromArg, toArg] = process.argv.slice(2);
const FD = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'node_modules/@fontsource/heebo/files/', n)).toString('base64');
const im = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(waDir, fs.readdirSync(waDir).find(x => x.startsWith(f)))).toString('base64');
const FPS = 30, DUR = 40.5;
const CHAT_A = 4.2, CHAT_B = 21.2; // the chat is on screen between these
const MSGS = [ // [time, side, html, clock]
  [4.6, 'in', '<b>הזמנה חדשה</b><br>גדוד 932 - גרניט · ז׳יטון פוקר · Ø39mm<br>כמות: 1 · <bdi>₪9</bdi>', '12:14'],
  [6.3, 'me', 'שלום אח, תודה רבה על ההזמנה', '12:17'],
  [8.5, 'in', 'אפשר לעשות לו תמונה אחרת בצד השני?', '12:19'],
  [9.5, 'in', '@17כזה דבר נגיד', '12:22'],
  [10.6, 'me', 'כן, זה אפשרי', '12:22'],
  [11.4, 'in', 'במקום הגדוד אתה יכול לשים סמל של הפלוגה?', '12:28'],
  [12.3, 'in', '@28', '12:30'],
  [13.5, 'me', 'אנסה. בגלל הגודל של הז׳יטון זה יצטרך להיות מופשט', '12:30'],
  [14.8, 'me', '@32סקיצה ראשונית', '12:53'],
  [16.0, 'me', '@39עם הסמל של הגדוד, רק שתראה', '12:57'],
  [17.0, 'me', '@40הנה עם הטקסט', '12:58'],
  [18.4, 'in', 'שמע, חזק רצח', '12:59'],
  [19.2, 'me', 'איזה אחד הכי מדבר אליך?', '12:59'],
  [20.0, 'in', 'האחרון', '13:00'],
];
const IMGS = { '17': im('00000017'), '28': im('00000028'), '32': im('00000032'), '39': im('00000039'), '40': im('00000040') };
const CAPS = [
  [0.3, 3.9, 'בואו איתי, ככה נולדו הז׳יטונים של המסייעת מהנחל.'],
  [4.3, 7.9, 'חייל ראה אותנו באינסטגרם, והזמין באתר ז׳יטון אחד, עם הסמל של הגדוד.'],
  [8.3, 12.9, 'ואז הוא שאל: אפשר בצד השני סמל אחר? ואולי במקום הגדוד, הקרנף של הפלוגה?'],
  [13.3, 17.9, 'על ז׳יטון של ארבעה סנטימטר הקרנף היה מפורט מדי, אז ציירתי אותו מחדש ושלחתי שלוש אפשרויות.'],
  [18.3, 20.9, 'הוא בחר את האחרונה, עם המילה ״מסייעת״ מתחת.'],
  [21.4, 24.9, 'ומז׳יטון אחד, זה הפך לאחד עשר.'],
  [25.4, 28.9, 'שחור וירוק. שלושה ימים אחרי ההודעה הראשונה, הם היו מוכנים.'],
  [29.4, 35.8, 'ארזתי, הדבקתי מדבקה עם שם הפלוגה, וסגרתי.'],
  [36.3, 38.9, 'יש לכם סמל? שלחו לי. ולחיילים, תמיד יש הנחה.'],
];
const END_AT = 37.2;
const faces = [400, 500, 700].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-' + w + '-normal.woff2')}) format('woff2')}`).join('');
const logo = `<svg viewBox="34 19 452 249" width="300" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.chat{background:#0b141a;background-image:radial-gradient(circle at 15% 30%,#12242e 0,transparent 45%),radial-gradient(circle at 85% 70%,#0e2a1c 0,transparent 45%)}
.hdr{position:absolute;top:0;left:0;right:0;height:300px;background:#1f2c34;display:flex;align-items:flex-end;gap:26px;padding:0 48px 32px}
.av{width:104px;height:104px;border-radius:50%;background:#089a47;display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:700}
.nm{font-size:50px;font-weight:700;line-height:1.2}.st{font-size:32px;color:#8696a0}
.msgs{position:absolute;top:320px;bottom:560px;left:36px;right:36px;display:flex;flex-direction:column;justify-content:flex-end;gap:18px;overflow:hidden}
.b{max-width:820px;padding:22px 30px;border-radius:30px;font-size:46px;line-height:1.32;font-weight:400;box-shadow:0 3px 8px #0006}
.b b{font-weight:700}
.in{align-self:flex-start;background:#202c33;border-end-start-radius:8px}
.me{align-self:flex-end;background:#075e46;border-end-end-radius:8px}
.b img{display:block;max-width:600px;max-height:300px;border-radius:16px;margin-bottom:10px;background:#fff}
.b .tm{display:block;font-size:24px;color:#ffffff80;text-align:left;margin-top:4px;direction:ltr}
.pick{outline:6px solid #3ddc84;outline-offset:4px}
.cap{position:absolute;left:0;right:0;bottom:0;height:560px;display:flex;align-items:flex-end;justify-content:center;padding:0 80px 330px;background:linear-gradient(180deg,rgba(0,0,0,0) 0,rgba(0,0,0,.38) 55%,rgba(0,0,0,.5) 100%)}
.cap span{text-align:center;font-size:54px;font-weight:500;line-height:1.32;text-shadow:0 2px 16px rgba(0,0,0,.8),0 1px 3px rgba(0,0,0,.6)}
.end{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center;background:rgba(5,10,8,.62)}
.end .t{font-size:60px;font-weight:500;line-height:1.3;text-shadow:0 2px 16px rgba(0,0,0,.7)}.end .s{font-size:40px;color:#d6e6dc}.end .u{margin-top:6px;font-size:48px;font-weight:700;direction:ltr;border-bottom:3px solid #3ddc84;padding-bottom:4px}
bdi{unicode-bidi:isolate}
</style></head><body>
<div class="abs chat" id="chat"><div class="hdr"><div class="av">מ</div><div><div class="nm">חייל מהמסייעת, נחל</div><div class="st">מחובר</div></div></div><div class="msgs" id="msgs"></div></div>
<div class="abs end" id="end">${logo}<div class="t">ז׳יטונים עם הסמל<br>של היחידה שלכם</div><div class="s">מודפס ונארז ביד, בגבעתיים</div><div class="u">unit-3d.com</div></div>
<div class="cap" id="cap"><span id="capT"></span></div>
<script>
const MSGS=${JSON.stringify(MSGS)}, IMGS=${JSON.stringify(IMGS)}, CAPS=${JSON.stringify(CAPS)};
const A=${CHAT_A},B=${CHAT_B},END=${END_AT};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eo=x=>1-Math.pow(1-clamp(x),3);
const $=id=>document.getElementById(id);
function body(h){ return h.replace(/^@(\\d\\d)/,(m,k)=>'<img src="'+IMGS[k]+'">'); }
window.draw=function(t){
  const c=$('chat');
  if(t<A||t>B+0.4){c.style.display='none'} else {
    c.style.display='block'; c.style.opacity=Math.min(clamp((t-A)/0.4),1-clamp((t-B)/0.4));
    let s='';
    for(const m of MSGS){ if(t>=m[0]){ const u=eo((t-m[0])/0.35); const pick=(m[2].startsWith('@40')&&t>=20.0)?' pick':'';
      s+='<div class="b '+m[1]+pick+'" style="opacity:'+u+';transform:translateY('+(1-u)*24+'px)">'+body(m[2])+'<span class="tm">'+m[3]+(m[1]=='me'?' ✓✓':'')+'</span></div>'; } }
    $('msgs').innerHTML=s;
  }
  const e=$('end'); if(t<END){e.style.display='none'} else {e.style.display='flex'; e.style.opacity=clamp((t-END)/0.8);}
  let cc=null; for(const x of CAPS){ if(t>=x[0]&&t<x[1]) cc=x; }
  const cp=$('cap');
  if(!cc || t>=END){cp.style.display='none'} else { cp.style.display='flex'; $('capT').textContent=cc[2];
    $('capT').style.opacity=Math.min(clamp((t-cc[0])/0.35),1-clamp((t-(cc[1]-0.35))/0.35)); }
};
</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => { for (const w of [400, 500, 700]) await document.fonts.load(w + ' 40px Heebo', 'אב0123'); await document.fonts.ready; });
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
