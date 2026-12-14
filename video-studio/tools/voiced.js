// "How does it print?" - voiced explainer. Real chamber footage in a card, motion graphics between, karaoke captions.
const { faces, img, logoSvg, render, HELPERS } = require('./fxlib');
const [out, from, to] = process.argv.slice(2);
const DUR = 24.2, OFF = 0.25;
const W = (s) => s; // word list helper
const LINES = [
  [['רגע...',0.16,1.12],['איך',1.16,1.28],['בכלל',1.36,1.6],['מדפיסים',1.72,2.16],['דבר',2.24,2.48],['כזה?',2.56,2.88]],
  [['זה',3.36,3.44],['מתחיל',3.48,3.76],['מגליל',3.84,4.16],['של',4.24,4.4],['חוט',4.44,4.56],['פלסטיק.',4.64,5.32]],
  [['המדפסת',5.44,6],['מחממת',6.12,6.48],['אותו',6.56,6.8],['עד',6.88,6.96],['שהוא',7,7.12],['נמס,',7.2,7.76]],
  [['ומניחה',7.88,8.24],['אותו',8.32,8.48],['שכבה',8.56,9.04],['אחרי',9.12,9.44],['שכבה.',9.52,9.92]],
  [['כל',10.24,10.48],['שכבה?',10.56,11.08],['שתי',11.28,11.52],['עשיריות',11.68,12],['מילימטר.',12.08,12.88]],
  [['מאות',12.92,13.28],['שכבות,',13.32,14.16],['כמה',14.28,14.4],['שעות...',14.48,15.44]],
  [['וזה',15.52,15.71],['יוצא.',15.73,16.24]],
  [['רוצים',16.48,16.72],['כמה',16.84,16.96],['צבעים?',17.08,17.48]],
  [['היא',17.6,17.72],['מחליפה',17.76,18.16],['חוט',18.2,18.32],['לבד.',18.4,18.96]],
  [['ואת',19.12,19.28],['הרעיון?',19.36,19.96],['אתם',20.08,20.32],['שולחים.',20.4,20.88]],
];
const SEGS = [
  { a: 0, b: 3.55, type: 'vid', label: 'מה זה בכלל?' },
  { a: 3.55, b: 5.65, type: 'spool' },
  { a: 5.65, b: 10.4, type: 'vid', label: 'שכבה אחרי שכבה' },
  { a: 10.4, b: 13.1, type: 'layers' },
  { a: 13.1, b: 16.5, type: 'vid', label: 'כמה שעות, בזמן מואץ', timer: true },
  { a: 16.5, b: 19.3, type: 'ams' },
  { a: 19.3, b: DUR, type: 'end' },
];
const CARD = { x: 40, y: 560, w: 1000, h: 563 };
const P4 = img('p4.jpg');
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
#g{position:absolute;inset:0}
#frame{position:absolute;left:${CARD.x - 6}px;top:${CARD.y - 6}px;width:${CARD.w + 12}px;height:${CARD.h + 12}px;border:6px solid rgba(255,255,255,.92);border-radius:10px;box-shadow:0 30px 70px rgba(0,0,0,.55)}
#lab{position:absolute;left:0;right:0;top:${CARD.y - 150}px;text-align:center;font-size:76px;font-weight:900;text-shadow:0 4px 22px rgba(0,0,0,.6)}
#cap{position:absolute;left:50px;right:50px;top:1300px;text-align:center;font-size:74px;font-weight:800;line-height:1.25;text-shadow:0 4px 18px rgba(0,0,0,.75);-webkit-text-stroke:2px rgba(0,0,0,.35)}
#cap span{display:inline-block;margin:0 10px;transition:none}
#cap .on{color:#3ddc84;transform:scale(1.08)}
#cap .fut{opacity:.35}
#bar{position:absolute;left:${CARD.x}px;top:${CARD.y + CARD.h + 26}px;width:${CARD.w}px;height:16px;border-radius:8px;background:rgba(255,255,255,.18);overflow:hidden;display:none}
#bar i{display:block;height:100%;background:#3ddc84}
#end{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#0f3d25,#04120a 72%);display:none;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center}
#end .t{font-size:96px;font-weight:900;line-height:1.15}
#end .t b{color:#3ddc84}
#end .u{font-size:62px;font-weight:800;color:#3ddc84;direction:ltr;border:4px solid #3ddc84;border-radius:60px;padding:10px 46px 16px}
</style></head><body>
<canvas id="g" width="1080" height="1920"></canvas>
<div id="frame"></div><div id="lab"></div><div id="bar"><i></i></div>
<div id="end">${logoSvg(420)}<div class="t">אתם שולחים רעיון.<br><b>אנחנו מדפיסים.</b></div><div class="u">unit-3d.com</div></div>
<div id="cap"></div>
<img id="p4" src="${P4}" style="display:none">
<script>
${HELPERS}
const LINES=${JSON.stringify(LINES)}, SEGS=${JSON.stringify(SEGS)}, CARD=${JSON.stringify(CARD)}, OFF=${OFF};
const g=$('g').getContext('2d');
const BG='#06150e';
function bgGrad(){const r=g.createRadialGradient(540,800,60,540,900,1150);r.addColorStop(0,'#0f3d25');r.addColorStop(1,'#04120a');g.fillStyle=r;g.fillRect(0,0,1080,1920);}
function rr(x,y,w,h,r){g.beginPath();g.roundRect(x,y,w,h,r);}
function heTxt(t,x,y,size,color,weight){g.font=(weight||800)+' '+size+'px Heebo';g.fillStyle=color||'#fff';g.textAlign='center';g.direction='rtl';g.fillText(t,x,y);}
function spool(cx,cy,R,col,ang,fill){ // side view of a spool
  g.save();g.translate(cx,cy);
  g.fillStyle='#1b2420';g.beginPath();g.arc(0,0,R,0,7);g.fill();
  g.fillStyle=col;g.beginPath();g.arc(0,0,R*(0.55+0.4*fill),0,7);g.fill();
  g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=3;for(let r=R*0.58;r<R*(0.55+0.4*fill);r+=9){g.beginPath();g.arc(0,0,r,0,7);g.stroke();}
  g.rotate(ang);g.fillStyle='#2a3631';g.beginPath();g.arc(0,0,R*0.5,0,7);g.fill();
  g.fillStyle='#0b100e';for(let k=0;k<6;k++){g.save();g.rotate(k*Math.PI/3);g.beginPath();g.ellipse(R*0.3,0,R*0.1,R*0.06,0,0,7);g.fill();g.restore();}
  g.fillStyle='#0b100e';g.beginPath();g.arc(0,0,R*0.12,0,7);g.fill();
  g.restore();
}
function drawSpool(lt){
  bgGrad();
  const k=eo(lt/0.35);
  const ang=lt*2.2;
  spool(360,820,260*(0.85+0.15*k),'#25c66a',ang,0.9);
  // filament strand to nozzle
  const nx=790,ny=1180;
  g.strokeStyle='#25c66a';g.lineWidth=12;g.lineCap='round';g.beginPath();g.moveTo(360+250,820-60);g.bezierCurveTo(800,700,820,950,nx,ny-120);g.stroke();
  // moving dashes along strand
  g.setLineDash([18,26]);g.lineDashOffset=-lt*160;g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=4;g.beginPath();g.moveTo(360+250,820-60);g.bezierCurveTo(800,700,820,950,nx,ny-120);g.stroke();g.setLineDash([]);
  // nozzle block with heat
  const heat=0.6+0.4*Math.sin(lt*9);
  const rg=g.createRadialGradient(nx,ny+40,10,nx,ny+40,170);rg.addColorStop(0,'rgba(255,120,40,'+(0.55*heat)+')');rg.addColorStop(1,'rgba(255,120,40,0)');g.fillStyle=rg;g.fillRect(nx-200,ny-140,400,360);
  g.fillStyle='#d9dfdc';rr(nx-90,ny-120,180,120,16);g.fill();
  g.fillStyle='#b8c1bc';g.beginPath();g.moveTo(nx-40,ny);g.lineTo(nx+40,ny);g.lineTo(nx+10,ny+60);g.lineTo(nx-10,ny+60);g.closePath();g.fill();
  g.fillStyle='#ff8a3d';g.beginPath();g.arc(nx,ny+70,9+3*heat,0,7);g.fill();
  heTxt('גליל של חוט פלסטיק',540,430,74,'#fff',900);
  g.font='700 54px Heebo';g.fillStyle='#ffb27a';g.textAlign='center';g.fillText('🔥 נמס בחום',nx,ny+190);
}
function drawLayers(lt){
  bgGrad();
  heTxt('כל שכבה',540,420,80,'#fff',900);
  const n=Math.min(15,Math.floor(lt/0.09)+1);
  const x0=170,w=740,h=34,base=1240;
  const cols=['#25c66a','#1fa859'];
  for(let i=0;i<n;i++){const y=base-i*(h+4);g.fillStyle=cols[i%2];rr(x0,y,w,h,14);g.fill();g.fillStyle='rgba(255,255,255,.18)';rr(x0+10,y+5,w-20,7,4);g.fill();}
  // nozzle riding on top layer
  const ty=base-(n-1)*(h+4);const nx=x0+((lt*900)%w);
  g.fillStyle='#d9dfdc';rr(nx-50,ty-120,100,70,10);g.fill();g.fillStyle='#b8c1bc';g.beginPath();g.moveTo(nx-22,ty-50);g.lineTo(nx+22,ty-50);g.lineTo(nx+6,ty-6);g.lineTo(nx-6,ty-6);g.closePath();g.fill();
  // bracket + label on the top layer
  const k=eback(clamp((lt-0.9)/0.3));
  if(lt>0.9){g.save();g.globalAlpha=clamp((lt-0.9)/0.15);
    g.strokeStyle='#ffd23f';g.lineWidth=6;g.beginPath();g.moveTo(x0+w+24,ty);g.lineTo(x0+w+44,ty);g.lineTo(x0+w+44,ty+h);g.lineTo(x0+w+24,ty+h);g.stroke();
    g.translate(540,1420);g.scale(k,k);
    g.fillStyle='#ffd23f';rr(-250,-80,500,130,65);g.fill();
    g.font='900 92px Heebo';g.fillStyle='#04120a';g.textAlign='center';g.direction='ltr';g.fillText('0.2 mm',0,25);g.restore();}
}
const SP=[['#25c66a','ירוק'],['#f1f1ee','לבן'],['#1d1f1e','שחור'],['#ff8a3d','כתום']];
function drawAms(lt){
  bgGrad();
  heTxt('4 צבעים, לבד',540,400,80,'#fff',900);
  const act=Math.floor(lt/0.55)%4;
  const nx=540,ny=1080;
  for(let i=0;i<4;i++){const cx=180+i*240,cy=640;
    g.save();if(i!==act)g.globalAlpha=0.45;spool(cx,cy,95,SP[i][0],lt*(i===act?3:0.3),0.85);g.restore();
    if(i===act){g.strokeStyle='#3ddc84';g.lineWidth=7;g.beginPath();g.arc(cx,cy,110,0,7);g.stroke();
      g.strokeStyle=SP[i][0]==='#1d1f1e'?'#5a6661':SP[i][0];g.lineWidth=12;g.lineCap='round';g.beginPath();g.moveTo(cx,cy+100);g.bezierCurveTo(cx,cy+260,nx,ny-260,nx,ny-80);g.stroke();}
  }
  g.fillStyle='#d9dfdc';rr(nx-90,ny-90,180,110,16);g.fill();g.fillStyle='#b8c1bc';g.beginPath();g.moveTo(nx-40,ny+20);g.lineTo(nx+40,ny+20);g.lineTo(nx+10,ny+75);g.lineTo(nx-10,ny+75);g.closePath();g.fill();
  heTxt(SP[act][1],540,880,58,'#3ddc84',800);
  // printed result, two colours
  const im=$('p4');if(lt>0.9){const k=eback(clamp((lt-0.9)/0.25));const s=Math.min(560/im.width,420/im.height)*k;const w=im.width*s,h=im.height*s;g.save();rr(540-w/2,1190,w,h,24);g.clip();g.drawImage(im,540-w/2,1190,w,h);g.restore();}
}
window.draw=t=>{
  const s=seg(SEGS,t)||SEGS[SEGS.length-1]; const lt=t-s.a;
  g.clearRect(0,0,1080,1920);
  const vid=s.type==='vid';
  $('frame').style.display=vid?'block':'none';
  $('lab').style.display=vid?'block':'none'; if(vid)$('lab').textContent=s.label;
  $('bar').style.display=s.timer?'block':'none'; if(s.timer)$('bar').firstChild.style.width=Math.round(clamp(lt/(s.b-s.a))*100)+'%';
  $('end').style.display=s.type==='end'?'flex':'none';
  if(s.type==='spool')drawSpool(lt); if(s.type==='layers')drawLayers(lt); if(s.type==='ams')drawAms(lt);
  // captions
  const tv=t-OFF; let line=null;
  for(const L of LINES){ if(tv>=L[0][1]-0.12 && tv<L[L.length-1][2]+0.25){line=L;} }
  const cap=$('cap'); cap.style.top=(s.type==='end'?1560:(vid?1290:1590))+'px';
  if(!line||s.type==='end'){cap.innerHTML='';return;}
  cap.innerHTML=line.map(([w,a,b])=>'<span class="'+(tv>=a&&tv<b+0.05?'on':(tv<a?'fut':''))+'">'+w+'</span>').join(' ');
};
</script></body></html>`;
render({ html, dur: DUR, out, from, to });
