// Door-sign poll, v2: real depth - 3D tilt, shadows, light sweep, parallax background, floating dust.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 13.0;
const SIGNS = [
  { n: 1, src: 'sign3.jpg', name: 'עצור, כאן חופרים', h: 900 },
  { n: 2, src: 'sign4.jpg', name: 'בית חם, קפה חזק', h: 900 },
  { n: 3, src: 'sign_dog.jpg', name: 'הכלב שלכם על השלט', h: 529 },
];
const SEGS = [
  { a: 0, b: 1.7, type: 'hook' },
  { a: 1.7, b: 4.0, type: 'one', i: 0 },
  { a: 4.0, b: 6.3, type: 'one', i: 1 },
  { a: 6.3, b: 8.6, type: 'one', i: 2 },
  { a: 8.6, b: 10.9, type: 'grid' },
  { a: 10.9, b: DUR, type: 'end' },
];
const IM = {}; for (const s of SIGNS) IM[s.src] = img(s.src);
const card = (s, id, w) => `<div class="card" id="${id}" style="width:${w}px;height:${Math.round(w * s.h / 900)}px"><img src="${IM[s.src]}"><i class="sheen"></i><b class="num">${s.n}</b></div>`;
const dust = Array.from({ length: 26 }, (_, i) => `<u id="d${i}"></u>`).join('');
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:#07100b;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.abs{position:absolute;inset:0;overflow:hidden}
.bg{position:absolute;inset:-160px;background-size:cover;background-position:center;filter:blur(38px) brightness(.5) saturate(1.2)}
.vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 48%,rgba(0,0,0,0) 35%,rgba(0,0,0,.72) 100%)}
.floor{position:absolute;left:0;right:0;bottom:0;height:560px;background:linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.55))}
.stage{position:absolute;inset:0;perspective:1500px;perspective-origin:50% 46%}
.card{position:absolute;border-radius:44px;transform-style:preserve-3d;box-shadow:0 70px 110px rgba(0,0,0,.6),0 18px 30px rgba(0,0,0,.45)}
.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:44px;border:6px solid rgba(255,255,255,.14)}
.card .sheen{position:absolute;inset:0;border-radius:44px;background:linear-gradient(105deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.38) 50%,rgba(255,255,255,0) 62%);background-size:300% 100%;mix-blend-mode:screen}
.card .num{position:absolute;top:-70px;right:-40px;width:210px;height:210px;border-radius:50%;background:#089a47;color:#fff;font-weight:900;font-size:150px;line-height:198px;text-align:center;direction:ltr;box-shadow:0 26px 40px rgba(0,0,0,.5);border:6px solid #3ddc84}
.shadow{position:absolute;left:190px;width:700px;height:90px;border-radius:50%;background:rgba(0,0,0,.6);filter:blur(34px)}
u{position:absolute;border-radius:50%;background:#fff;text-decoration:none}
.ttl{position:absolute;left:40px;right:40px;text-align:center;font-weight:900;text-shadow:0 8px 36px rgba(0,0,0,.75),0 2px 0 rgba(0,0,0,.4)}
#hook .ttl{top:210px;font-size:124px;line-height:1.08}
#hook .s{position:absolute;left:0;right:0;top:1560px;text-align:center;font-size:84px;font-weight:900;color:#3ddc84;text-shadow:0 6px 24px rgba(0,0,0,.7);direction:rtl}
#one .ttl{top:170px;font-size:92px;line-height:1.1}
#one .x{position:absolute;left:0;right:0;top:1560px;text-align:center;font-size:60px;font-weight:800;text-shadow:0 4px 18px rgba(0,0,0,.7)}
#one .x b{background:#ffd23f;color:#14201a;padding:0 18px;border-radius:12px;text-shadow:none}
#grid .ttl{top:150px;font-size:100px;line-height:1.12}
#grid .ttl b,#end .t b{color:#3ddc84}
#end{background:radial-gradient(circle at 50% 42%,#0f3d25,#04120a 72%);flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center}
#end .t{font-size:94px;font-weight:900;line-height:1.15}
#end .s{font-size:52px;color:#bfe3cc}
#end .u{font-size:62px;font-weight:800;color:#3ddc84;direction:ltr;border:4px solid #3ddc84;border-radius:60px;padding:10px 46px 16px}
#flash{background:#fff}
</style></head><body>
<div class="abs" id="hook"><div class="bg" id="hbg" style="background-image:url(${IM['sign4.jpg']})"></div><div class="vig"></div><div class="floor"></div>
  <div class="stage">${SIGNS.map((s, i) => card(s, 'h' + i, 620)).join('')}</div>
  <div class="ttl">איזה שלט<br>שמים על הדלת?</div><div class="s">1, 2 או 3?</div></div>
<div class="abs" id="one"><div class="bg" id="obg"></div><div class="vig"></div><div class="floor"></div><div class="shadow" id="osh"></div>
  <div class="stage">${SIGNS.map((s, i) => card(s, 'o' + i, 880)).join('')}</div>
  <div class="ttl" id="nm"></div><div class="x">במקום ה-XXXX: <b>השם שלכם</b></div></div>
<div class="abs" id="grid"><div class="bg" style="background-image:url(${IM['sign3.jpg']})"></div><div class="vig"></div><div class="floor"></div>
  <div class="stage">${SIGNS.map((s, i) => card(s, 'g' + i, 520)).join('')}</div>
  <div class="ttl">כתבו בתגובות:<br><b>1, 2 או 3?</b></div></div>
<div class="abs" id="end">${logoSvg(400)}<div class="t">שלט לדלת<br><b>עם השם שלכם.</b></div><div class="s">מודפס בתלת־מימד, בצבעים שתבחרו</div><div class="u">unit-3d.com</div></div>
<div class="abs" id="dust" style="pointer-events:none">${dust}</div>
<div class="abs" id="flash"></div>
<script>
${HELPERS}
const SEGS=${JSON.stringify(SEGS)}, SIGNS=${JSON.stringify(SIGNS)}, IM=${JSON.stringify(IM)};
const rnd=i=>{const x=Math.sin(i*127.1+3.3)*43758.5453;return x-Math.floor(x)};
const place=(el,x,y,z,ry,rx,rz,sc)=>{el.style.left=(540-el.offsetWidth/2)+'px';el.style.top=(y-el.offsetHeight/2)+'px';
  el.style.transform='translate3d('+x+'px,0,'+z+'px) rotateY('+ry+'deg) rotateX('+rx+'deg) rotateZ('+rz+'deg) scale('+sc+')';};
const sheen=(el,p)=>{el.querySelector('.sheen').style.backgroundPosition=(130-160*p)+'% 0';};
window.draw=t=>{
  const s=seg(SEGS,t)||SEGS[SEGS.length-1], lt=t-s.a, L=s.b-s.a;
  for(const id of ['hook','one','grid','end']) $(id).style.display=(id===s.type)?(id==='end'?'flex':'block'):'none';
  $('dust').style.display=s.type==='end'?'none':'block';
  for(let i=0;i<26;i++){const d=$('d'+i),z=0.35+rnd(i)*1.4,sz=4+z*9;
    d.style.width=d.style.height=sz+'px'; d.style.opacity=0.10+0.22*rnd(i+50);
    d.style.filter='blur('+(z>1.2?3:1)+'px)';
    d.style.left=((rnd(i+9)*1200+t*26*z)%1200-60)+'px'; d.style.top=((rnd(i+20)*2000-t*38*z+4000)%2000-40)+'px';}
  if(s.type==='hook'){
    const ang=-34+lt*30; // carousel swing
    $('hbg').style.transform='translateX('+(ang*2.4)+'px) scale(1.15)';
    SIGNS.forEach((g,i)=>{const a=(ang+(i-1)*58)*Math.PI/180, R=560, k=eback(clamp((lt-i*0.08)/0.3));
      const el=$('h'+i); place(el,Math.sin(a)*R,1020+Math.sin(t*2+i)*14,Math.cos(a)*R-560,(ang+(i-1)*58)*0.75,5,0,k);
      el.style.zIndex=Math.round(Math.cos(a)*100); el.querySelector('.num').style.display='none'; sheen(el,clamp(lt/L));});
    $('hook').querySelector('.ttl').style.transform='scale('+(1.3-0.3*eback(lt/0.25))+')';
  }
  if(s.type==='one'){ const g=SIGNS[s.i]; $('obg').style.backgroundImage='url('+IM[g.src]+')';
    const p=lt/L, ry=22-38*eo(p*0.9)-4*p, rx=9-6*eo(p), sc=0.86+0.2*eo(lt/0.35)+0.05*p, bob=Math.sin(t*2.2)*10;
    $('obg').style.transform='translateX('+(-ry*5)+'px) scale('+(1.2+0.06*p)+')';
    SIGNS.forEach((q,i)=>{const el=$('o'+i); el.style.display=i===s.i?'block':'none';});
    const el=$('o'+s.i); place(el,ry*2.2,960+bob,0,ry,rx,-ry*0.08,sc); sheen(el,clamp((lt-0.25)/1.3));
    const n=el.querySelector('.num'); n.style.transform='translateZ(170px) scale('+eback(clamp((lt-0.12)/0.25))+')';
    $('osh').style.top=(960+el.offsetHeight/2*sc+70)+'px'; $('osh').style.transform='translateX('+(-ry*4)+'px) scaleX('+(0.9+0.1*sc)+')';
    $('nm').textContent=g.name; $('nm').style.transform='translateX('+(-ry*1.3)+'px)';
  }
  if(s.type==='grid'){ const P=[[-250,860,-10,-14,-4],[250,860,10,14,4],[0,1400,0,0,0]];
    SIGNS.forEach((g,i)=>{const k=eback(clamp((lt-i*0.12)/0.28)), w=Math.sin(t*1.9+i*2.1);
      const el=$('g'+i); place(el,P[i][0],P[i][1]+w*12,k*60-60,P[i][3]*(1-0.5*eo(lt/L))+w*3,7,P[i][4],k*(i===2?1.15:0.92)); sheen(el,clamp((lt-0.3-i*0.2)/1.1));
      el.querySelector('.num').style.transform='translateZ(120px) scale(.62)';});
  }
  $('flash').style.display=(lt<0.067&&s.type!=='hook')?'block':'none'; $('flash').style.opacity=lt<0.034?0.85:0.35;
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
