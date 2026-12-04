// Style B: "the request vs what came out" - split screen, light WhatsApp on top, the result below.
// Hard cuts between rows; images reveal from pixels to sharp; no transitions.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 16.6;
const TOP = 940, BOT_Y = 980, BOT_H = 940;

const ROWS = [
  { a: 0.0, b: 2.0, top: [['in', 'אפשר ז׳יטון עם הסמל של הגדוד?', 0.1]], bot: [{ at: 0.6, src: 'w04.jpg', fit: 'contain', bg: '#ffffff', pix: 0.45 }] },
  { a: 2.0, b: 3.7, top: [['in', 'ובצד השני, תמונה אחרת?', 2.05]], bot: [{ at: 2.5, src: 'w17.jpg', fit: 'contain', bg: '#ffffff', pix: 0.4 }] },
  { a: 3.7, b: 5.9, top: [['in', 'ובמקום הגדוד, הקרנף של הפלוגה?', 3.75]], bot: [{ at: 4.25, src: 'w28.jpg', fit: 'contain', bg: '#ffffff', pix: 0.4 }, { at: 5.1, src: 'rhino.png', fit: 'contain', bg: '#0b0f0c', pix: 0.5, pad: 90 }] },
  { a: 5.9, b: 8.9, top: [['me', 'שלחתי שלוש סקיצות', 5.95], ['in', 'שמע, חזק רצח', 7.1], ['in', 'האחרון', 7.75]], tiles: { at: [6.35, 6.6, 6.85], pick: 7.9 } },
  { a: 8.9, b: 10.6, pill: ['בהדפסה', '11 ז׳יטונים'], vid: true },
  { a: 10.6, b: 12.0, pill: ['מוכן', 'תוך 3 ימים'], bot: [{ at: 10.6, src: 'p4.jpg', fit: 'cover', pos: '50% 62%', bg: '#111', pix: 0 }] },
  { a: 12.0, b: 14.6, pill: ['נארז ביד', 'ונשלח'], vid: true },
  { a: 14.6, b: 16.6, end: true },
];
const IM = {};
for (const r of ROWS) for (const x of (r.bot || [])) IM[x.src] = img(x.src);
for (const f of ['w32.jpg', 'w39.jpg', 'w40.jpg']) IM[f] = img(f);

const doodle = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240' fill='none' stroke='%23000000' stroke-opacity='0.05' stroke-width='3'><circle cx='40' cy='40' r='16'/><path d='M150 30l20 20-20 20-20-20z'/><path d='M60 150c20-20 40 20 60 0'/><rect x='160' y='150' width='34' height='34' rx='8'/></svg>")`;
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;overflow:hidden}
#top{position:absolute;left:0;right:0;top:0;height:${TOP}px;background:#efeae2 ${doodle};overflow:hidden}
.hdr{position:absolute;top:0;left:0;right:0;height:200px;background:#f0f2f5;display:flex;align-items:flex-end;gap:24px;padding:0 40px 30px;border-bottom:1px solid #d9dbdf}
.av{width:100px;height:100px;border-radius:50%;background:#8aa0ab;color:#fff;font-size:54px;font-weight:500;display:flex;align-items:center;justify-content:center}
.nm{font-size:46px;font-weight:600;color:#111b21;line-height:1.15}.st{font-size:30px;color:#667781}
#msgs{position:absolute;top:240px;left:40px;right:40px;bottom:40px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.b{max-width:900px;padding:22px 34px 20px;border-radius:30px;font-size:60px;line-height:1.28;color:#111b21;box-shadow:0 2px 3px rgba(11,20,26,.13)}
.in{align-self:flex-start;background:#fff;border-start-start-radius:6px}
.me{align-self:flex-end;background:#d9fdd3;border-start-end-radius:6px}
.cur{display:inline-block;width:4px;height:58px;background:#111b21;vertical-align:-8px;margin-inline-start:4px}
#pill{position:absolute;top:240px;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px}
#pill .p{background:#fff;border-radius:60px;padding:22px 64px;font-size:72px;font-weight:800;color:#111b21;box-shadow:0 2px 6px rgba(0,0,0,.12)}
#pill .s{font-size:50px;color:#3b4a54;font-weight:500}
#pill .bar{width:640px;height:22px;border-radius:11px;background:rgba(0,0,0,.08);overflow:hidden}
#pill .bar i{display:block;height:100%;background:#25d366;border-radius:11px}
#div{position:absolute;left:0;right:0;top:${TOP}px;height:${BOT_Y - TOP}px;background:#089a47}
.tag{position:absolute;right:40px;padding:8px 26px;border-radius:14px;font-size:34px;font-weight:800;color:#fff;background:#089a47}
#t1{top:${TOP - 64}px}#t2{top:${BOT_Y}px;border-radius:0 0 14px 14px}
#bot{position:absolute;left:0;right:0;top:${BOT_Y}px;height:${BOT_H}px}
#cv{display:block}
#tiles{position:absolute;inset:0;background:#0b0f0c;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:16px 40px}
#tiles div{height:290px;border-radius:18px;background-size:cover;background-position:center;outline:0 solid #3ddc84;outline-offset:-2px}
#end{position:absolute;inset:0;background:#0d2a1a;display:none;flex-direction:column;align-items:center;justify-content:center;gap:40px;text-align:center;color:#fff}
#end .t{font-size:84px;font-weight:800;line-height:1.2}
#end .s{font-size:46px;color:#bfe3cc}
#end .u{font-size:54px;font-weight:700;color:#3ddc84;direction:ltr}
</style></head><body>
<div id="top"><div class="hdr"><div class="av">מ</div><div><div class="nm">מסייעת נחל</div><div class="st">מקוון/ת</div></div></div><div id="msgs"></div><div id="pill"></div></div>
<div id="div"></div>
<div id="bot"><canvas id="cv" width="1080" height="${BOT_H}"></canvas><div id="tiles"><div id="k0"></div><div id="k1"></div><div id="k2"></div></div></div>
<div class="tag" id="t1">הבקשה</div><div class="tag" id="t2">מה יצא</div>
<div id="end">${logoSvg(400)}<div class="t">מה הבקשה שלכם?</div><div class="s">שלחו לנו סמל, שם או רעיון</div><div class="u">unit-3d.com</div></div>
<script>
${HELPERS}
const ROWS=${JSON.stringify(ROWS)}, IM=${JSON.stringify(IM)};
const IMGS={}; for(const k in IM){const i=document.createElement('img'); i.src=IM[k]; i.style.display='none'; document.body.appendChild(i); IMGS[k]=i;}
['w32.jpg','w39.jpg','w40.jpg'].forEach((f,i)=>$('k'+i).style.backgroundImage='url('+IM[f]+')');
const cv=$('cv'), cx=cv.getContext('2d'), off=document.createElement('canvas'), ox=off.getContext('2d');
function drawImg(x,t){ const W=1080,H=${BOT_H}; cx.imageSmoothingEnabled=true; cx.fillStyle=x.bg; cx.fillRect(0,0,W,H);
  const im=IMGS[x.src], pad=x.pad||30; let w,h;
  if(x.fit==='cover'){const s=Math.max(W/im.width,H/im.height); w=im.width*s; h=im.height*s;} else {const s=Math.min((W-pad*2)/im.width,(H-pad*2)/im.height); w=im.width*s; h=im.height*s;}
  const [px,py]=(x.pos||'50% 50%').split(' ').map(v=>parseFloat(v)/100);
  const dx=(W-w)*px, dy=(H-h)*py;
  const k=x.pix?clamp((t-x.at)/x.pix):1;
  if(k>=1){ cx.drawImage(im,dx,dy,w,h); return; }
  // pixel blocks shrink from 72px to 1px
  const blk=Math.max(1,Math.round(72*Math.pow(1-k,2.2))); off.width=Math.ceil(W/blk); off.height=Math.ceil(H/blk);
  ox.imageSmoothingEnabled=true; ox.fillStyle=x.bg; ox.fillRect(0,0,off.width,off.height); ox.drawImage(im,dx/blk,dy/blk,w/blk,h/blk);
  cx.imageSmoothingEnabled=false; cx.drawImage(off,0,0,off.width,off.height,0,0,off.width*blk,off.height*blk);
}
window.draw=t=>{
  const r=seg(ROWS,t)||ROWS[ROWS.length-1];
  $('end').style.display=r.end?'flex':'none'; if(r.end) return;
  // top: bubbles type in, or a status pill
  let h=''; if(r.top){ for(const [side,tx,at] of r.top){ if(t<at) continue; const n=Math.min(tx.length,Math.floor((t-at)/0.32*tx.length)); const typing=n<tx.length;
      h+='<div class="b '+side+'">'+tx.slice(0,Math.max(1,n))+(typing?'<span class="cur"></span>':'')+'</div>'; } }
  $('msgs').innerHTML=h;
  const pl=$('pill'); if(r.pill){ const k=clamp((t-r.a)/(r.b-r.a)); pl.style.display='flex'; pl.innerHTML='<div class="p">'+r.pill[0]+'</div><div class="s">'+r.pill[1]+'</div>'+(r.vid?'<div class="bar"><i style="width:'+Math.round(eo(k)*100)+'%"></i></div>':''); } else pl.style.display='none';
  // bottom
  const tl=$('tiles'); tl.style.display=r.tiles?'flex':'none';
  if(r.tiles){ cv.style.display='none'; r.tiles.at.forEach((at,i)=>{const e=$('k'+i); const on=t>=at; e.style.visibility=on?'visible':'hidden';
      const picked=t>=r.tiles.pick; e.style.opacity=picked&&i<2?0.3:1; e.style.outlineWidth=(picked&&i===2)?'8px':'0'; e.style.transform=on?'scale('+(0.92+0.08*eback((t-at)/0.16))+')':'none';}); return; }
  if(r.vid){ cv.style.display='none'; return; }
  cv.style.display='block'; let cur=null; for(const x of (r.bot||[])) if(t>=x.at) cur=x;
  if(cur) drawImg(cur,t); else { cx.fillStyle='#0b0f0c'; cx.fillRect(0,0,1080,${BOT_H}); }
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
