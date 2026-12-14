// Style A: "boom" - hard cuts on the beat, giant slammed words, punch-in zooms, white flash frames. No transitions.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 14.0;

// type: img (full-bleed photo), vid (base video shows through), order, rep, end
const SEGS = [
  { a: 0.0, b: 1.0, type: 'img', src: 'p1.jpg', pos: '42% 50%', words: [['ז׳יטון', 0.05], ['אחד.', 0.45]] },
  { a: 1.0, b: 2.0, type: 'order', words: [['ואז', 1.4], ['הוא שאל:', 1.6]] },
  { a: 2.0, b: 2.6, type: 'img', src: 'w17.jpg', fit: 'contain', bg: '#fff', words: [['בצד השני?', 2.05]] },
  { a: 2.6, b: 3.2, type: 'img', src: 'w28.jpg', fit: 'contain', bg: '#fff', words: [['הקרנף', 2.65], ['של הפלוגה?', 2.85]] },
  { a: 3.2, b: 3.65, type: 'img', src: 'w32.jpg', fit: 'contain', words: [['גרסה 1', 3.22]] },
  { a: 3.65, b: 4.1, type: 'img', src: 'w39.jpg', fit: 'contain', words: [['גרסה 2', 3.67]] },
  { a: 4.1, b: 5.0, type: 'img', src: 'w40.jpg', fit: 'contain', words: [['גרסה 3.', 4.12]], ok: 4.5 },
  { a: 5.0, b: 6.6, type: 'vid', words: [['מדפיסים.', 5.1]], flash: true },
  { a: 6.6, b: 8.0, type: 'rep', words: [], flash: true },
  { a: 8.0, b: 8.7, type: 'img', src: 'p4.jpg', pos: '50% 62%', words: [['שחור.', 8.05], ['ירוק.', 8.3]] },
  { a: 8.7, b: 9.5, type: 'vid', words: [['מדבקה.', 8.75]] },
  { a: 9.5, b: 12.0, type: 'vid', words: [['נארז.', 9.55], ['נשלח.', 11.0]] },
  { a: 12.0, b: 14.0, type: 'end', words: [], flash: true },
];
const IM = {};
for (const s of SEGS) if (s.src) IM[s.src] = img(s.src);
const RHINO = img('rhino.png');

const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
#ph{background:#111}
#ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 50%}
#order{background:#0d2a1a;display:flex;align-items:center;justify-content:center}
.card{width:880px;background:#fff;color:#111;border-radius:34px;padding:54px 56px;box-shadow:0 30px 80px rgba(0,0,0,.5);transform-origin:50% 50%}
.card .k{display:inline-block;background:#089a47;color:#fff;font-weight:800;font-size:40px;padding:8px 24px;border-radius:14px;margin-bottom:28px}
.card .r{font-size:54px;font-weight:700;line-height:1.35}
.card .m{font-size:40px;color:#555;margin-top:16px}
#rep{background:#060a08}
#rep img{position:absolute;width:300px;height:300px}
#cnt{position:absolute;left:0;right:0;top:250px;text-align:center;font-weight:900;font-size:260px;line-height:1;color:#3ddc84;direction:ltr;text-shadow:0 8px 40px rgba(0,0,0,.6)}
#end{background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:46px;text-align:center}
#end .t{font-weight:900;font-size:92px;line-height:1.15}
#end .u{font-weight:800;font-size:56px;color:#3ddc84;direction:ltr}
#words{position:absolute;left:40px;right:40px;bottom:470px;display:flex;flex-direction:column;align-items:center;gap:0}
.w{font-weight:900;font-size:168px;line-height:1.02;color:#fff;-webkit-text-stroke:14px #000;paint-order:stroke fill;text-align:center;transform-origin:50% 60%;white-space:nowrap}
.w.g{color:#3ddc84}
#ok{position:absolute;left:50%;top:520px;transform:translateX(-50%);background:#3ddc84;color:#04140a;font-weight:900;font-size:110px;padding:6px 60px 14px;border-radius:30px;box-shadow:0 12px 40px rgba(0,0,0,.45)}
#flash{background:#fff}
bdi{unicode-bidi:isolate}
</style></head><body>
<div class="abs" id="ph"><img id="phi"></div>
<div class="abs" id="order"><div class="card" id="card"><div class="k">הזמנה חדשה</div><div class="r">ז׳יטון פוקר, גדוד 932</div><div class="m">כמות: 1 · <bdi>₪9</bdi></div></div></div>
<div class="abs" id="rep"><div id="cnt"></div><div id="chips"></div></div>
<div class="abs" id="end">${logoSvg(420)}<div class="t">יש לכם סמל?<br>שלחו לנו.</div><div class="u">unit-3d.com</div></div>
<div id="ok">✓ זאת</div>
<div id="words"></div>
<div class="abs" id="flash"></div>
<script>
${HELPERS}
const SEGS=${JSON.stringify(SEGS)}, IM=${JSON.stringify(IM)}, RHINO=${JSON.stringify(RHINO)};
// 11 chip slots: 1 center then a ring of 10
const SLOTS=[[390,820]]; for(let i=0;i<10;i++){const a=i/10*Math.PI*2-Math.PI/2; SLOTS.push([390+Math.cos(a)*390, 820+Math.sin(a)*390]);}
$('chips').innerHTML=SLOTS.map((s,i)=>'<img id="c'+i+'" src="'+RHINO+'">').join('');
let cur=null;
const rnd=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x)};
window.draw=t=>{
  const s=seg(SEGS,t)||SEGS[SEGS.length-1]; const lt=t-s.a;
  for(const id of ['ph','order','rep','end']) $(id).style.display='none';
  // punch-in + tiny shake at the cut
  const punch=1.2-0.2*eo(lt/0.18)+0.035*lt;
  const sh=lt<0.14?[(rnd(t*30)-.5)*26,(rnd(t*30+7)-.5)*26]:[0,0];
  if(s.type==='img'){ $('ph').style.display='block'; const im=$('phi');
    if(cur!==s.src){im.src=IM[s.src];cur=s.src;}
    im.style.objectFit=s.fit||'cover'; im.style.objectPosition=s.pos||'50% 50%';
    $('ph').style.background=s.bg||(s.fit==='contain'?'#141414':'#111');
    im.style.transform='translate('+sh[0]+'px,'+sh[1]+'px) scale('+punch+')'; }
  if(s.type==='order'){ $('order').style.display='flex'; $('card').style.transform='translate('+sh[0]+'px,'+sh[1]+'px) scale('+(punch*0.98)+') rotate(-2deg)'; }
  if(s.type==='rep'){ $('rep').style.display='block';
    const n=lt<0.25?1:Math.min(11,1+Math.floor((lt-0.25)/0.07));
    SLOTS.forEach((p,i)=>{const e=$('c'+i); if(i<n){const k=i===n-1?eback((lt-0.25-(i-1)*0.07)/0.12):1; e.style.display='block'; e.style.left=p[0]+'px'; e.style.top=p[1]+'px'; e.style.transform='scale('+(i===0?0.95+0.05*eo(lt/0.2):k*0.72)+')';} else e.style.display='none';});
    $('cnt').textContent='x'+n; }
  if(s.type==='end'){ $('end').style.display='flex'; }
  // badge
  const ok=$('ok'); if(s.ok&&t>=s.ok){ok.style.display='block'; ok.style.transform='translateX(-50%) scale('+eback((t-s.ok)/0.18)+') rotate(-4deg)';} else ok.style.display='none';
  // words: each slams in and stays
  let h=''; for(const [w,at] of s.words){ if(t>=at){ const k=clamp((t-at)/0.11); const sc=1.75-0.75*eo(k); h+='<div class="w" style="transform:scale('+sc+') rotate(-3deg)">'+w+'</div>'; } }
  $('words').innerHTML=h;
  // flash: 2 frames of white on the cut
  $('flash').style.display=(s.flash&&lt<0.067)?'block':'none'; $('flash').style.opacity=lt<0.034?1:0.55;
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
