// Chips ad v2: real chat (rebuilt, no personal details), captions on the script's timing, end card.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [out, waDir, fromArg, toArg] = process.argv.slice(2);
const FD = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, 'node_modules/@fontsource/heebo/files/', n)).toString('base64');
const im = f => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(waDir, fs.readdirSync(waDir).find(x => x.startsWith(f)))).toString('base64');
const FPS = 30, DUR = 57.4;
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
  [13.3, 17.9, 'הקרנף היה מפורט מדי, אז ציירתי אותו מחדש בשלוש גרסאות.'],
  [18.3, 20.9, 'הוא בחר את האחרונה, עם המילה ״מסייעת״ מתחת.'],
  [21.4, 24.9, 'ומז׳יטון אחד, זה הפך לאחד עשר.'],
  [25.4, 28.9, 'שחור וירוק. שלושה ימים אחרי ההודעה הראשונה, הם היו מוכנים.'],
  [29.4, 37.0, 'ארזתי, הדבקתי מדבקה עם שם הפלוגה, וסגרתי.'],
  [53.2, 55.8, 'יש לכם סמל? שלחו לי. ולחיילים, תמיד יש הנחה.'],
];
const END_AT = 54.1;
const faces = [400, 500, 700].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-hebrew-' + w + '-normal.woff2')}) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${FD('heebo-latin-' + w + '-normal.woff2')}) format('woff2')}`).join('');
const logo = `<svg viewBox="34 19 452 249" width="300" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.chat{background:#0b141a url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260' fill='none' stroke='%23ffffff' stroke-opacity='0.055' stroke-width='3'><circle cx='40' cy='40' r='16'/><path d='M120 30l8 16 18 3-13 12 3 18-16-9-16 9 3-18-13-12 18-3z'/><rect x='190' y='26' width='38' height='28' rx='6'/><path d='M30 140q20-30 40 0t40 0'/><path d='M170 130c0-12 18-12 18 0 0-12 18-12 18 0 0 14-18 24-18 24s-18-10-18-24z'/><path d='M40 210h40M60 190v40'/><circle cx='140' cy='210' r='10'/><path d='M200 200l30 20M230 200l-30 20'/><path d='M110 100l20 0 0 20'/></svg>") repeat;background-size:260px 260px}
.sb{position:absolute;top:0;left:0;right:0;height:96px;background:#202c33;display:flex;align-items:center;justify-content:space-between;padding:22px 56px 0;font-size:34px;font-weight:600;direction:ltr;color:#e9edef}
.sb .r{display:flex;gap:14px;align-items:center}
.hdr{position:absolute;top:96px;left:0;right:0;height:150px;background:#202c33;display:flex;align-items:center;gap:22px;padding:0 26px;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.hdr .back{width:44px;height:44px;flex:none}
.av{width:96px;height:96px;flex:none;border-radius:50%;background:#6a7f8a;display:flex;align-items:center;justify-content:center;font-size:52px;font-weight:500;color:#fff}
.who{flex:1;min-width:0}
.nm{font-size:42px;font-weight:500;line-height:1.2;color:#e9edef;white-space:nowrap}.st{font-size:28px;color:#8696a0}
.ic{display:flex;gap:46px;align-items:center;flex:none;padding-inline-start:10px}
.msgs{position:absolute;top:262px;bottom:790px;left:28px;right:28px;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;overflow:hidden}
.day{align-self:center;background:#182229;color:#8696a0;font-size:28px;padding:8px 22px;border-radius:14px;margin-bottom:10px}
.b{position:relative;max-width:800px;padding:14px 22px 12px;border-radius:20px;font-size:44px;line-height:1.3;font-weight:400;color:#e9edef;box-shadow:0 1px 1.5px rgba(11,20,26,.5)}
.b.first{margin-top:14px}
.b b{font-weight:600}
.in{align-self:flex-start;background:#202c33}
.me{align-self:flex-end;background:#005c4b}
.in.first{border-start-start-radius:0}.me.first{border-start-end-radius:0}
.in.first::before,.me.first::before{content:"";position:absolute;top:0;width:22px;height:26px}
.in.first::before{right:-20px;background:#202c33;clip-path:polygon(0 0,100% 0,0 100%)}
.me.first::before{left:-20px;background:#005c4b;clip-path:polygon(0 0,100% 0,100% 100%)}
.b.img{padding:8px 8px 12px}
.b img{display:block;max-width:620px;max-height:340px;border-radius:14px;margin-bottom:8px;background:#fff}
.b.img .tx{padding:0 14px}
.b .tm{float:left;margin:14px 0 -6px 18px;font-size:25px;color:rgba(233,237,239,.6);direction:ltr;line-height:1}
.b .tm .ck{color:#53bdeb;margin-left:6px}
.pick{outline:6px solid #3ddc84;outline-offset:3px}
.inp{position:absolute;left:20px;right:20px;bottom:470px;height:110px;display:flex;align-items:center;gap:16px}
.field{flex:1;height:100px;border-radius:50px;background:#2a3942;display:flex;align-items:center;gap:26px;padding:0 34px;font-size:40px;color:#8696a0}
.field .ph{flex:1}
.mic{width:100px;height:100px;border-radius:50%;background:#00a884;display:flex;align-items:center;justify-content:center;flex:none}
.cap{position:absolute;left:0;right:0;bottom:0;height:1000px;display:flex;align-items:flex-end;justify-content:center;padding:0 70px 330px;background:linear-gradient(180deg,rgba(0,0,0,0) 0,rgba(0,0,0,.38) 55%,rgba(0,0,0,.5) 100%)}
.cap span{text-align:center;font-size:54px;font-weight:500;line-height:1.32;text-shadow:0 2px 16px rgba(0,0,0,.8),0 1px 3px rgba(0,0,0,.6)}
.end{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center;background:rgba(5,10,8,.62)}
.end .t{font-size:60px;font-weight:500;line-height:1.3;text-shadow:0 2px 16px rgba(0,0,0,.7)}.end .s{font-size:40px;color:#d6e6dc}.end .u{margin-top:6px;font-size:48px;font-weight:700;direction:ltr;border-bottom:3px solid #3ddc84;padding-bottom:4px}
bdi{unicode-bidi:isolate}
</style></head><body>
<div class="abs chat" id="chat"><div class="sb"><span>12:14</span><span class="r"><svg width="46" height="28" viewBox="0 0 46 28" fill="#e9edef"><rect x="0" y="18" width="7" height="10" rx="2"/><rect x="11" y="12" width="7" height="16" rx="2"/><rect x="22" y="6" width="7" height="22" rx="2"/><rect x="33" y="0" width="7" height="28" rx="2"/></svg><svg width="64" height="30" viewBox="0 0 64 30"><rect x="1" y="1" width="54" height="28" rx="8" fill="none" stroke="#e9edef" stroke-opacity=".5" stroke-width="2"/><rect x="5" y="5" width="40" height="20" rx="5" fill="#e9edef"/><rect x="58" y="10" width="4" height="10" rx="2" fill="#e9edef" fill-opacity=".5"/></svg></span></div><div class="hdr"><svg class="back" viewBox="0 0 24 24" fill="none" stroke="#aebac1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg><div class="av">מ</div><div class="who"><div class="nm">מסייעת נחל</div><div class="st">מקוון/ת</div></div><div class="ic"><svg width="44" height="44" viewBox="0 0 24 24" fill="#aebac1"><path d="M3 7a2 2 0 012-2h9a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM17 10l4-3v10l-4-3z"/></svg><svg width="44" height="44" viewBox="0 0 24 24" fill="#aebac1"><path d="M6.6 10.8a15.1 15.1 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.57 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1z"/></svg><svg width="44" height="44" viewBox="0 0 24 24" fill="#aebac1"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></div></div><div class="msgs" id="msgs"></div><div class="inp"><div class="field"><svg width="48" height="48" viewBox="0 0 24 24" fill="#aebac1"><circle cx="12" cy="12" r="9" fill="none" stroke="#8696a0" stroke-width="2"/><circle cx="9" cy="10" r="1.3" fill="#8696a0"/><circle cx="15" cy="10" r="1.3" fill="#8696a0"/><path d="M8 14.5c2 2.4 6 2.4 8 0" fill="none" stroke="#8696a0" stroke-width="2" stroke-linecap="round"/></svg><span class="ph">הודעה</span><svg width="48" height="48" viewBox="0 0 24 24" fill="#aebac1"><path d="M16.5 6.5l-8 8a2.5 2.5 0 003.5 3.5l8.5-8.5a4.5 4.5 0 00-6.4-6.4L5.6 11.6a6.5 6.5 0 009.2 9.2L20 15.6" fill="none" stroke="#8696a0" stroke-width="2" stroke-linecap="round"/></svg><svg width="48" height="48" viewBox="0 0 24 24" fill="#aebac1"><path d="M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2z" fill="none" stroke="#8696a0" stroke-width="2"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="#8696a0" stroke-width="2"/></svg></div><div class="mic"><svg width="50" height="50" viewBox="0 0 24 24" fill="#fff"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg></div></div></div>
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
    let s='<div class="day">יום רביעי, 18 בנובמבר</div>'; let prev=null;
    for(const m of MSGS){ if(t>=m[0]){ const u=eo((t-m[0])/0.3); const pick=(m[2].startsWith('@40')&&t>=20.0)?' pick':'';
      const first=prev!==m[1]?' first':''; prev=m[1]; const isImg=m[2].startsWith('@');
      const tx=isImg?m[2].slice(3):m[2]; const img=isImg?'<img src="'+IMGS[m[2].slice(1,3)]+'">':'';
      const tm='<span class="tm">'+m[3]+(m[1]=='me'?'<span class="ck">✓✓</span>':'')+'</span>';
      s+='<div class="b '+m[1]+first+(isImg?' img':'')+pick+'" style="opacity:'+u+';transform:translateY('+(1-u)*18+'px)">'+img+(tx?'<div class="tx">'+tm+tx+'</div>':'<div class="tx">'+tm+'&nbsp;</div>')+'</div>'; } }
    $('msgs').innerHTML=s;
  }
  const e=$('end'); if(t<END){e.style.display='none'} else {e.style.display='flex'; e.style.opacity=clamp((t-END)/0.8);}
  let cc=null; for(const x of CAPS){ if(t>=x[0]&&t<x[1]) cc=x; }
  const cp=$('cap');
  if(!cc || t>=END){cp.style.display='none'} else { cp.style.display='flex'; const inChat=(t>=A&&t<=B); cp.style.paddingBottom=inChat?'610px':'330px'; cp.style.background=inChat?'none':''; $('capT').textContent=cc[2];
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
