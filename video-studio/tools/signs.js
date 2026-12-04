// "Which sign goes on your door? 1, 2 or 3" - poll format, hard cuts, punch-ins.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 13.0;
const SIGNS = [
  { n: 1, src: 'sign3.jpg', name: 'עצור, כאן חופרים', pos: '50% 50%' },
  { n: 2, src: 'sign4.jpg', name: 'בית חם, קפה חזק', pos: '50% 50%' },
  { n: 3, src: 'sign_dog.jpg', name: 'הכלב שלכם על השלט', pos: '50% 50%', fit: 'contain' },
];
const SEGS = [
  { a: 0, b: 1.7, type: 'hook' },
  { a: 1.7, b: 4.0, type: 'one', i: 0 },
  { a: 4.0, b: 6.3, type: 'one', i: 1 },
  { a: 6.3, b: 8.6, type: 'one', i: 2 },
  { a: 8.6, b: 10.9, type: 'grid' },
  { a: 10.9, b: DUR, type: 'end' },
];
const IM = {}; for (const s of SIGNS) IM[s.src] = img(s.src); IM.group = img('sign5.jpg');
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:#0b0f0c;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0}
#hook{background:#0b0f0c}
#hook .bg{position:absolute;inset:-60px;background-size:cover;background-position:center;filter:blur(26px) brightness(.45)}
#hook .t{position:absolute;left:40px;right:40px;top:640px;text-align:center;font-weight:900;font-size:128px;line-height:1.1;text-shadow:0 6px 30px rgba(0,0,0,.6)}
#hook .s{position:absolute;left:0;right:0;top:1060px;text-align:center;font-size:62px;font-weight:700;color:#3ddc84}
#one{background:#ece6dc}
#one img{position:absolute;left:0;top:300px;width:1080px;height:1080px;object-fit:cover;transform-origin:50% 50%}
#one .num{position:absolute;top:110px;right:60px;width:190px;height:190px;border-radius:50%;background:#089a47;color:#fff;font-weight:900;font-size:140px;line-height:178px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.35);direction:ltr}
#one .nm{position:absolute;top:150px;left:60px;right:290px;font-size:72px;font-weight:900;color:#14201a;line-height:1.1}
#one .x{position:absolute;left:0;right:0;top:1440px;text-align:center;font-size:58px;font-weight:800;color:#14201a}
#one .x b{background:#ffd23f;padding:0 16px;border-radius:10px}
#grid{background:#0d2a1a}
#grid .t{position:absolute;left:0;right:0;top:170px;text-align:center;font-size:96px;font-weight:900;line-height:1.15}
#grid .t b{color:#3ddc84}
#tiles{position:absolute;left:40px;right:40px;top:520px;display:grid;grid-template-columns:1fr 1fr;gap:26px}
.tile{position:relative;aspect-ratio:1;border-radius:28px;overflow:hidden;background:#ece6dc;transform-origin:50% 50%}
.tile img{width:100%;height:100%;object-fit:cover}
.tile span{position:absolute;top:16px;right:16px;width:104px;height:104px;border-radius:50%;background:#089a47;font-weight:900;font-size:76px;line-height:98px;text-align:center;direction:ltr;box-shadow:0 6px 18px rgba(0,0,0,.35)}
#t3{grid-column:1 / span 2;justify-self:center;width:50%}
#end{background:radial-gradient(circle at 50% 42%,#0f3d25,#04120a 72%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center}
#end .t{font-size:94px;font-weight:900;line-height:1.15}
#end .t b{color:#3ddc84}
#end .s{font-size:52px;color:#bfe3cc}
#end .u{font-size:62px;font-weight:800;color:#3ddc84;direction:ltr;border:4px solid #3ddc84;border-radius:60px;padding:10px 46px 16px}
#flash{background:#fff}
</style></head><body>
<div class="abs" id="hook"><div class="bg" style="background-image:url(${IM.group})"></div><div class="t">איזה שלט<br>שמים על הדלת?</div><div class="s">1, 2 או 3</div></div>
<div class="abs" id="one"><div class="num" id="num"></div><div class="nm" id="nm"></div><img id="oi"><div class="x">במקום ה-XXXX: <b>השם שלכם</b></div></div>
<div class="abs" id="grid"><div class="t">כתבו בתגובות:<br><b>1, 2 או 3?</b></div><div id="tiles">
${SIGNS.map((s, i) => `<div class="tile" id="t${i + 1}"><img src="${IM[s.src]}" style="object-fit:${s.fit||'cover'}"><span>${s.n}</span></div>`).join('')}</div></div>
<div class="abs" id="end">${logoSvg(400)}<div class="t">שלט לדלת<br><b>עם השם שלכם.</b></div><div class="s">מודפס בתלת־מימד, בצבעים שתבחרו</div><div class="u">unit-3d.com</div></div>
<div class="abs" id="flash"></div>
<script>
${HELPERS}
const SEGS=${JSON.stringify(SEGS)}, SIGNS=${JSON.stringify(SIGNS)}, IM=${JSON.stringify(IM)};
let cur='';
window.draw=t=>{
  const s=seg(SEGS,t)||SEGS[SEGS.length-1], lt=t-s.a;
  for(const id of ['hook','one','grid','end']) $(id).style.display=(id===s.type)?'block':'none';
  if(s.type==='end') $('end').style.display='flex';
  const punch=1.18-0.18*eo(lt/0.2)+0.03*lt;
  if(s.type==='hook'){ $('hook').querySelector('.t').style.transform='scale('+(1.3-0.3*eback(lt/0.25))+')'; }
  if(s.type==='one'){ const g=SIGNS[s.i]; if(cur!==g.src){$('oi').src=IM[g.src];cur=g.src;}
    $('oi').style.objectFit=g.fit||'cover'; $('oi').style.transform='scale('+punch+')'; $('num').textContent=g.n; $('num').style.transform='scale('+eback(lt/0.22)+')'; $('nm').textContent=g.name; }
  if(s.type==='grid'){ [1,2,3].forEach(i=>{const k=eback(clamp((lt-(i-1)*0.12)/0.22)); $('t'+i).style.transform='scale('+k+')';}); }
  $('flash').style.display=(lt<0.067&&s.type!=='hook')?'block':'none'; $('flash').style.opacity=lt<0.034?0.9:0.4;
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
