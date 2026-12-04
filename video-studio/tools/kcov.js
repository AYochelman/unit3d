// Overlay for "your name in 3D": typed field, style pills, captions, end card. The 3D viewer itself is a real recording from the site.
const { faces, logoSvg, render, HELPERS } = require('./fxlib');
const fs = require('fs');
const [tlFile, out, from, to] = process.argv.slice(2);
const TL = JSON.parse(fs.readFileSync(tlFile, 'utf8'));
const REC = 12.8, DUR = 15.6;
const VIEW = { x: 50, y: 640, w: 980, h: 982 };
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
#ttl{position:absolute;top:110px;left:0;right:0;text-align:center;font-weight:900;font-size:92px;line-height:1.12}
#ttl b{color:#3ddc84}
#fld{position:absolute;top:410px;left:${VIEW.x}px;width:${VIEW.w}px}
#fld .l{font-size:38px;font-weight:700;color:#cfe5d8;margin-bottom:12px}
#fld .f{height:150px;border:3px solid #2f4a3b;border-radius:26px;background:#0a1912;display:flex;align-items:center;padding:0 44px;font-size:84px;font-weight:800}
#fld .f.act{border-color:#3ddc84;box-shadow:0 0 0 6px rgba(61,220,132,.18)}
#fld .ph{color:#4d6457;font-weight:500}
.cur{display:inline-block;width:6px;height:84px;background:#3ddc84;margin-inline-start:6px;vertical-align:-14px}
#pills{position:absolute;top:${VIEW.y + VIEW.h + 40}px;left:0;right:0;display:flex;justify-content:center;gap:22px;direction:rtl}
#pills div{width:150px;height:96px;border-radius:48px;border:3px solid #2f4a3b;background:#0a1912;font-size:40px;font-weight:800;display:flex;align-items:center;justify-content:center;color:#9fb0a5}
#pills div.on{border-color:#3ddc84;background:#089a47;color:#fff;transform:scale(1.08)}
#cap{position:absolute;top:1790px;left:0;right:0;text-align:center;font-size:62px;font-weight:900}
#end{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#0f3d25,#04120a 72%);display:none;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center}
#end .t{font-size:96px;font-weight:900;line-height:1.15}
#end .t b{color:#3ddc84}
#end .s{font-size:50px;color:#bfe3cc;line-height:1.4}
#end .u{font-size:62px;font-weight:800;color:#3ddc84;direction:ltr;border:4px solid #3ddc84;border-radius:60px;padding:10px 46px 16px}
</style></head><body>
<div id="ttl">כתבו שם.<br><b>קבלו אותו בתלת־מימד.</b></div>
<div id="fld"><div class="l">שם</div><div class="f" id="f"></div></div>
<div id="pills">${[1, 2, 3, 4, 5].map(n => `<div id="p${n}">סטייל ${n}</div>`).join('')}</div>
<div id="cap"></div>
<div id="end">${logoSvg(400)}<div class="t">נסו עם<br><b>השם שלכם.</b></div><div class="s">מעצב אישי ← מחזיק עם שם<br>רואים אותו מסתובב לפני שמזמינים</div><div class="u">unit-3d.com</div></div>
<script>
${HELPERS}
const TL=${JSON.stringify(TL)}, REC=${REC};
window.draw=t=>{
  const end=t>=REC; $('end').style.display=end?'flex':'none';
  for(const id of ['ttl','fld','pills','cap']) $(id).style.display=end?'none':'';
  if(end) return;
  let name='',style=2,lastName=0; for(const e of TL){ if(e.t>t+1e-6) break; if(e.name!==undefined){name=e.name;lastName=e.t;} if(e.style) style=e.style; }
  const typing=t<2.4; const blink=Math.floor(t*2.5)%2===0;
  $('f').className='f'+(typing?' act':'');
  $('f').innerHTML=(name?name:'<span class="ph">השם שלכם</span>')+(typing&&blink?'<span class="cur"></span>':'');
  for(let n=1;n<=5;n++) $('p'+n).className=n===style?'on':'';
  $('cap').textContent=t<4?'כותבים שם':(t<8?'בוחרים סטייל':'כל שם. כל סטייל.');
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
