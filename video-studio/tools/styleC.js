// Style C: "under 15 seconds" - the list-and-stopwatch format: numbered steps fill in, red stopwatch runs,
// one card in the middle shows each step with a short label above it. Hard cuts, no transitions.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 15.4;
const CARD = { x: 110, y: 980, w: 860, h: 700 };
const T0 = 0.6, STEP = 1.6, STOP = T0 + 8 * STEP; // 13.4

const STEPS = [
  { name: 'הזמנה', label: 'הזמנה מהאתר: ז׳יטון אחד', kind: 'order' },
  { name: 'צד שני', label: 'ביקש תמונה אחרת בצד השני', kind: 'img', src: 'w17.jpg', fit: 'contain', bg: '#fff' },
  { name: 'סמל הפלוגה', label: 'ובמקום הגדוד, הקרנף של הפלוגה', kind: 'img', src: 'w28.jpg', fit: 'contain', bg: '#fff' },
  { name: '3 סקיצות', label: 'שלוש גרסאות, אחת אחרי השנייה', kind: 'cycle', srcs: ['w32.jpg', 'w39.jpg', 'w40.jpg'] },
  { name: 'הבחירה', label: 'הוא בחר את האחרונה', kind: 'img', src: 'rhino.png', fit: 'contain', bg: '#0b0f0c', pad: 70 },
  { name: 'הדפסה', label: '11 ז׳יטונים במדפסת', kind: 'vid' },
  { name: 'אריזה', label: 'נארז ביד, עם מדבקה', kind: 'vid' },
  { name: 'מוכן', label: '3 ימים מההודעה הראשונה', kind: 'img', src: 'p4.jpg', fit: 'cover', pos: '50% 62%', bg: '#111' },
];
const IM = { bg: img('p3.jpg'), first: img('p1.jpg') };
for (const s of STEPS) { if (s.src) IM[s.src] = img(s.src); for (const f of (s.srcs || [])) IM[f] = img(f); }

const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
#bgc{position:absolute;inset:0}
.ttl{position:absolute;top:120px;left:0;right:0;text-align:center;text-shadow:0 3px 18px rgba(0,0,0,.55)}
.ttl .a{font-size:78px;font-weight:800;line-height:1.15}
.ttl .b{font-size:46px;font-weight:500;margin-top:6px;opacity:.95}
#list{position:absolute;top:318px;right:110px;width:560px;font-size:52px;font-weight:700;line-height:1.3;text-shadow:0 2px 12px rgba(0,0,0,.6)}
#list div{white-space:nowrap}
#list .n{display:inline-block;width:76px;direction:ltr;text-align:right}
#list .on{color:#ff8a3d}
#timer{position:absolute;left:60px;top:470px;background:#120606;border-radius:10px;padding:6px 22px 10px;font-family:"DejaVu Sans Mono",monospace;font-weight:700;font-size:96px;color:#ff2a1f;direction:ltr;letter-spacing:4px;text-shadow:0 0 14px rgba(255,40,30,.7);box-shadow:0 6px 24px rgba(0,0,0,.5)}
#lab{position:absolute;top:${CARD.y - 74}px;right:${CARD.x}px;background:#000;color:#fff;font-size:42px;font-weight:700;padding:6px 22px 10px;border-radius:6px}
#frame{position:absolute;left:${CARD.x - 8}px;top:${CARD.y - 8}px;width:${CARD.w + 16}px;height:${CARD.h + 16}px;border:8px solid #fff;border-radius:8px;box-shadow:0 26px 60px rgba(0,0,0,.55)}
#cv{position:absolute;left:${CARD.x}px;top:${CARD.y}px}
#order{position:absolute;left:${CARD.x}px;top:${CARD.y}px;width:${CARD.w}px;height:${CARD.h}px;background:#f4f6f5;color:#111;display:flex;flex-direction:column;justify-content:center;padding:70px}
#order .k{align-self:flex-start;background:#089a47;color:#fff;font-weight:800;font-size:44px;padding:8px 26px;border-radius:14px;margin-bottom:36px}
#order .r{font-size:64px;font-weight:800;line-height:1.3}
#order .m{font-size:46px;color:#444;margin-top:20px}
#end{position:absolute;left:0;right:0;top:960px;display:none;flex-direction:column;align-items:center;gap:40px;text-align:center;text-shadow:0 3px 18px rgba(0,0,0,.6)}
#end .t{font-size:86px;font-weight:800;line-height:1.2}
#end .u{font-size:56px;font-weight:700;color:#3ddc84;direction:ltr}
bdi{unicode-bidi:isolate}
</style></head><body>
<canvas id="bgc" width="1080" height="1920"></canvas>
<div class="ttl"><div class="a">מז׳יטון אחד ל־<bdi>11</bdi></div><div class="b">(בפחות מ-15 שניות)</div></div>
<div id="list"></div>
<div id="timer">00.00</div>
<div id="frame"></div><canvas id="cv" width="${CARD.w}" height="${CARD.h}"></canvas>
<div id="order"><div class="k">הזמנה חדשה</div><div class="r">ז׳יטון פוקר<br>גדוד 932</div><div class="m">כמות: 1 · <bdi>₪9</bdi></div></div>
<div id="lab"></div>
<div id="end">${logoSvg(380)}<div class="t">יש לכם סמל?<br>שלחו לנו.</div><div class="u">unit-3d.com</div></div>
<script>
${HELPERS}
const STEPS=${JSON.stringify(STEPS)}, IM=${JSON.stringify(IM)}, CARD=${JSON.stringify(CARD)}, T0=${T0}, STEP=${STEP}, STOP=${STOP};
const IMGS={}; for(const k in IM){const i=document.createElement('img'); i.src=IM[k]; i.style.display='none'; document.body.appendChild(i); IMGS[k]=i;}
const bg=$('bgc'), bx=bg.getContext('2d'), cv=$('cv'), cx=cv.getContext('2d');
let bgReady=null;
function paintBg(){ if(bgReady) return; const im=IMGS.bg; const s=Math.max(1080/im.width,1920/im.height);
  bgReady=document.createElement('canvas'); bgReady.width=1080; bgReady.height=1920; const g=bgReady.getContext('2d');
  g.filter='blur(34px) brightness(0.42) saturate(1.1)'; g.drawImage(im,(1080-im.width*s)/2-60,(1920-im.height*s)/2-60,im.width*s+120,im.height*s+120); }
function card(src,fit,bgc,pos,pad,zoom){ const W=CARD.w,H=CARD.h, im=IMGS[src]; cx.fillStyle=bgc; cx.fillRect(0,0,W,H); pad=pad||24; let s;
  if(fit==='cover') s=Math.max(W/im.width,H/im.height); else s=Math.min((W-pad*2)/im.width,(H-pad*2)/im.height);
  s*=zoom||1; const w=im.width*s,h=im.height*s; const [px,py]=(pos||'50% 50%').split(' ').map(v=>parseFloat(v)/100);
  cx.drawImage(im,(W-w)*px,(H-h)*py,w,h); }
window.draw=t=>{
  paintBg(); bx.clearRect(0,0,1080,1920); bx.drawImage(bgReady,0,0);
  const i=t<T0?-1:Math.min(7,Math.floor((t-T0)/STEP)); const done=t>=STOP; const lt=i>=0?t-(T0+i*STEP):t;
  // list: numbers always shown, names appear as they are reached, current one orange
  let h=''; for(let k=0;k<8;k++){ const shown=done||k<=i; h+='<div class="'+(!done&&k===i?'on':'')+'"><span class="n">'+(k+1)+'.</span> '+(shown?STEPS[k].name:'')+'</div>'; }
  $('list').innerHTML=h;
  const tv=Math.min(t,STOP); const blink=done&&Math.floor((t-STOP)*3)%2===1;
  $('timer').textContent=(tv<10?'0':'')+tv.toFixed(2); $('timer').style.opacity=blink?0.25:1;
  const end=done; $('end').style.display=end?'flex':'none';
  for(const id of ['frame','cv','order','lab']) $(id).style.display=end?'none':'block';
  if(end) return;
  const s=i<0?{label:'',kind:'img',src:'first',fit:'cover',pos:'42% 50%',bg:'#111'}:STEPS[i];
  $('lab').textContent=s.label; $('lab').style.display=s.label?'block':'none';
  $('order').style.display=s.kind==='order'?'flex':'none';
  const zoom=1+0.04*lt;
  if(s.kind==='vid'){ cv.style.display='none'; bx.clearRect(CARD.x,CARD.y,CARD.w,CARD.h); return; }
  if(s.kind==='order'){ cv.style.display='none'; return; }
  cv.style.display='block';
  if(s.kind==='cycle'){ const j=Math.min(2,Math.floor(lt/(STEP/3))); card(s.srcs[j],'contain','#141414','50% 50%',20,1); return; }
  card(s.src,s.fit,s.bg,s.pos,s.pad,zoom);
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
