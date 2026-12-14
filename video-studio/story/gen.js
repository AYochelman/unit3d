// Builds the story page: fonts, DOM overlays (labels, caption, phone, end card) + story module.
const fs = require('fs'), path = require('path');
const { faces, img, logoSvg } = require('../tools/fxlib');
const [name, endImg, endQ, endSub] = process.argv.slice(2);
const TAG = `<div style="position:relative;width:200px;height:270px;margin-top:40px"><div style="position:absolute;left:62px;top:-64px;width:76px;height:76px;border:12px solid #9aa3a0;border-radius:50%"></div><div style="position:absolute;inset:0;background:#089a47;border-radius:26px;box-shadow:0 12px 0 #056b31,0 24px 30px rgba(0,0,0,.35);text-align:center;color:#fff;font-weight:900;font-size:58px;line-height:1"><div style="width:26px;height:26px;border-radius:50%;background:#e9efe6;margin:14px auto 6px"></div><svg width="96" height="104" viewBox="0 0 96 104"><path d="M6 6h84v48c0 26-42 46-42 46S6 80 6 54z" fill="#fff"/><path d="M48 22l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#089a47"/></svg><div style="margin-top:6px">עומר</div></div></div>`;
// End-card door sign drawn in HTML, so no customer photo or real family name is needed.
const SIGN = `<div style="width:290px;height:176px;border-radius:26px;background:#089a47;padding:11px;box-shadow:0 10px 0 #056b31,0 22px 30px rgba(0,0,0,.35)"><div style="width:100%;height:100%;border-radius:17px;background:#fff;display:flex;align-items:center;justify-content:center;gap:16px;color:#16201a"><div style="text-align:center;line-height:1.05"><div style="font-size:29px;font-weight:700">משפחת</div><div style="font-size:60px;font-weight:900">כהן</div></div><svg width="62" height="62" viewBox="0 0 60 60"><path d="M30 4 4 30h10v24h32V30h10z" fill="#089a47"/></svg></div></div>`;
const DRAWN = { tag: TAG, sign: SIGN };
const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:540px;height:960px;overflow:hidden;background:#000;font-family:Heebo,sans-serif;direction:rtl}
#gl{position:absolute;left:0;top:0;width:540px;height:960px}
#labels,.ov{position:absolute;inset:0;overflow:hidden}
.pill{position:absolute;white-space:nowrap;background:#fff;color:#14201a;font-weight:800;font-size:27px;line-height:1.25;padding:5px 18px 7px;border-radius:26px;box-shadow:0 5px 0 rgba(0,0,0,.28),0 10px 22px rgba(0,0,0,.25);transform-origin:50% 100%}
.pill.big{font-size:40px;font-weight:900;padding:6px 24px 9px}
.pill.price{font-size:64px;font-weight:900;background:#ffd23f;padding:4px 30px 10px;border-radius:40px;direction:rtl}
.pill.tag{background:#14201a;color:#fff;font-size:23px}
.pill.green{background:#089a47;color:#fff}
#cap{position:absolute;left:50%;top:592px;white-space:nowrap;font-weight:900;font-size:70px;line-height:1;color:#fff;transform-origin:50% 50%;
 text-shadow:-4px -4px 0 #000,4px -4px 0 #000,-4px 4px 0 #000,4px 4px 0 #000,0 -5px 0 #000,0 5px 0 #000,-5px 0 0 #000,5px 0 0 #000,0 9px 0 rgba(0,0,0,.55)}
#phone{background:radial-gradient(circle at 50% 40%,#17573a,#07160e 75%)}
#ph{position:absolute;left:105px;top:110px;width:330px;height:730px;background:#111;border-radius:48px;padding:14px;box-shadow:0 30px 60px rgba(0,0,0,.55);transform-origin:50% 60%}
#scr{width:100%;height:100%;background:#f6f8f6;border-radius:36px;overflow:hidden;position:relative;color:#14201a}
#scr .bar{height:74px;background:#0b0f0c;color:#3ddc84;font-weight:900;font-size:25px;line-height:74px;text-align:center;direction:ltr}
#scr .h{font-size:25px;font-weight:900;margin:22px 22px 4px}#scr .l{font-size:17px;font-weight:700;color:#56675c;margin:14px 22px 6px}
#scr .f{margin:0 22px;height:58px;border:3px solid #089a47;border-radius:14px;font-size:27px;font-weight:800;line-height:52px;padding:0 14px;background:#fff}
#scr .f i{display:inline-block;width:3px;height:30px;background:#089a47;vertical-align:middle;margin:0 2px}
#scr .pv{margin:16px 22px 0;height:150px;border-radius:16px;background:#e3f5ea;display:flex;align-items:center;justify-content:center;font-size:18px;color:#56675c;font-weight:700;overflow:hidden}
#scr .btn{position:absolute;left:22px;right:22px;bottom:34px;height:74px;border-radius:20px;background:#089a47;color:#fff;font-weight:900;font-size:30px;line-height:72px;text-align:center;box-shadow:0 7px 0 #056b31}
#thumb{position:absolute;width:120px;height:330px;border-radius:60px 60px 30px 30px;background:#f2c9a0;box-shadow:inset -14px 0 0 rgba(0,0,0,.08),0 14px 30px rgba(0,0,0,.4)}
#thumb:after{content:"";position:absolute;left:26px;top:14px;width:68px;height:58px;border-radius:30px 30px 18px 18px;background:#f9dfc6}
#endc{background:radial-gradient(circle at 50% 38%,#0f3d25,#04120a 72%);color:#fff;text-align:center}
#endc .q{position:absolute;left:20px;right:20px;top:86px;font-size:56px;font-weight:900;line-height:1.15}
#endc .q b{color:#3ddc84}
#endc .im{position:absolute;left:95px;top:268px;width:350px;height:350px;border-radius:30px;overflow:hidden;box-shadow:0 26px 50px rgba(0,0,0,.6);border:4px solid rgba(255,255,255,.16)}
#endc .im img{width:100%;height:100%;object-fit:cover}
#endc .s{position:absolute;left:0;right:0;top:650px;font-size:27px;color:#bfe3cc;font-weight:500}
#endc .lg{position:absolute;left:0;right:0;top:716px}
#endc .u{position:absolute;left:50%;top:826px;transform:translateX(-50%);font-size:33px;font-weight:800;color:#3ddc84;direction:ltr;border:3px solid #3ddc84;border-radius:40px;padding:4px 30px 8px}
</style></head><body>
<canvas id="gl" width="1080" height="1920"></canvas>
<div class="ov" id="phone" style="display:none"><div id="ph"><div id="scr"><div class="bar">unit-3d.com</div><div class="h" id="phH"></div><div class="l" id="phL"></div><div class="f"><span id="phName"></span><i id="phCur"></i></div><div class="pv" id="phPv"></div><div class="btn" id="phBtn">הזמנה</div></div></div><div id="thumb"></div></div>
<div class="ov" id="endc" style="display:none"><div class="q" id="endQ">${endQ}</div><div class="im" id="endIm" style="${DRAWN[endImg]?`background:${endImg==='sign'?'#8a5a36':'#e9efe6'};display:flex;align-items:center;justify-content:center`:''}">${DRAWN[endImg]||`<img src="${img(endImg)}">`}</div><div class="s">${endSub}</div><div class="lg">${logoSvg(190)}</div><div class="u">unit-3d.com</div></div>
<div id="labels"></div><div id="cap"></div>
<script>window.DOMIDS=['phone','endc'];</script>
<script type="module" src="./${name}.mjs"></script></body></html>`;
fs.writeFileSync(path.join(__dirname, name + '.html'), html);
