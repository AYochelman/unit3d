const { chromium } = require('playwright');
const path = require('path');
const out = process.argv[2];
const F = 'file://' + path.join(__dirname, 'node_modules/@fontsource/heebo/files/');
const EMB = 'data:image/jpeg;base64,' + require('fs').readFileSync(process.argv[3]).toString('base64');
const faces = [400,500,700,900].map(w => `@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-hebrew-${w}-normal.woff2) format('woff2');unicode-range:U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F}@font-face{font-family:Heebo;font-weight:${w};src:url(${F}heebo-latin-${w}-normal.woff2) format('woff2')}`).join('');
const css = `${faces}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;background:transparent;font-family:Heebo,sans-serif;direction:rtl;color:#fff;overflow:hidden}
.chat{position:absolute;inset:0;background:#0b141a;background-image:radial-gradient(circle at 20% 30%,#10202a 0,transparent 45%),radial-gradient(circle at 80% 75%,#0e2a1c 0,transparent 45%)}
.hdr{position:absolute;top:0;left:0;right:0;height:300px;background:#1f2c34;display:flex;align-items:flex-end;gap:28px;padding:0 48px 36px}
.av{width:104px;height:104px;border-radius:50%;background:#3b4a54;display:flex;align-items:center;justify-content:center}
.av svg{width:64px;height:64px;fill:#8696a0}
.nm{font-size:50px;font-weight:700}.st{font-size:32px;color:#8696a0;font-weight:400}
.msgs{position:absolute;top:340px;left:40px;right:40px;display:flex;flex-direction:column;gap:22px}
.b{max-width:840px;padding:28px 36px;border-radius:30px;font-size:54px;line-height:1.35;font-weight:500;box-shadow:0 3px 6px #0006}
.in{align-self:flex-start;background:#202c33;border-start-start-radius:6px}
.me{align-self:flex-end;background:#075e46;border-start-end-radius:6px}
.b img{display:block;width:440px;border-radius:18px;margin-bottom:16px;background:#fff}
.new{outline:0}
.cap{position:absolute;left:0;right:0;text-align:center;padding:0 60px}
.cap .t{display:inline-block;background:#000c;padding:18px 40px;border-radius:26px;font-size:66px;font-weight:900;line-height:1.25}
.cap .s{display:inline-block;margin-top:16px;background:#089a47;padding:10px 32px;border-radius:20px;font-size:48px;font-weight:700}
.g{color:#3ddc84}
bdi{unicode-bidi:isolate}
`;
const person = `<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c0-4.7 3.8-7.5 8.5-7.5s8.5 2.8 8.5 7.5z"/></svg>`;
const chat = (msgs, cap) => `<div class="chat"><div class="hdr"><div class="av">${person}</div><div><div class="nm">חייל מהנחל</div><div class="st">מחובר</div></div></div><div class="msgs" style="top:${cap ? 500 : 340}px">${msgs.map(m => `<div class="b ${m[0]}">${m[1]}</div>`).join('')}</div>${cap ? `<div class="cap" style="top:335px"><span class="t" style="background:#089a47;font-size:60px">${cap}</span></div>` : ''}</div>`;
const cap = (t, s, y = 250) => `<div class="cap" style="top:${y}px"><span class="t">${t}</span>${s ? `<br><span class="s">${s}</span>` : ''}</div>`;
const A1 = ['in', 'ראיתי את האתר שלך, וואלה נראה אש. אפשר להעלות תמונה ולעצב משהו איתה?'];
const A2 = ['me', 'ברור אחי'];
const A3 = ['in', `<img src="${EMB}">אפשרי לשים תמונה כזאת על מצית?`];
const B1 = ['me', 'כמובן. איזה צבעים מעניין אותך?'];
const B2 = ['in', 'יחידות בין <bdi>30</bdi> ל-<bdi>100</bdi>, אראה אם יש זרימה בפלוגה'];
const B3 = ['me', 'מחר על הבוקר תקבל מודל'];
const E1 = ['in', 'מה אומר על לפנק אותנו גם באיזה מאפרה פלוגתית?'];
const E2 = ['me', 'כי אתם חיילים כמוני אחי, זורם איתכם'];
const E3 = ['me', 'מאפרה קיבלת אחי. זה כלול'];
const hook = 'חייל מהנחל שלח לנו הודעה';
const pages = {
  a1: chat([A1], hook), a2: chat([A1, A2], hook), a3: chat([A1, A2, A3], hook),
  b1: chat([A3, B1]), b2: chat([A3, B1, B2]), b3: chat([A3, B1, B2, B3]),
  e1: chat([E1]), e2: chat([E1, E2]), e3: chat([E1, E2, E3], 'בונוס עלינו'),
  c1: cap('למחרת בבוקר', 'המודל כבר מוכן'),
  c2: cap('הם בחרו אפור־שחור', 'ויצאנו להדפסה'),
  d1: cap('<bdi>40</bdi> קייסים', 'יום ושעה וחצי של הדפסה'),
  d2: cap('<bdi>40</bdi> קייסים', 'מוכנים'),
  e4: cap('מאפרה פלוגתית', 'בונוס, עלינו'),
  f1: cap('נארז ביד', 'אחד אחד'),
  g1: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,#12301f,#070b09 70%)"></div>` + cap('והם שלחו תודה', null, 210),
  gmask: `<svg width="1080" height="1920" style="position:absolute;inset:0"><rect x="146" y="396" width="788" height="1375" rx="80" fill="none" stroke="#0a1610" stroke-width="48"/><rect x="166" y="416" width="748" height="1335" rx="60" fill="none" stroke="#e9efea" stroke-width="10"/></svg>`,
  h1: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,#12301f,#070b09 70%)"></div>
   <div style="position:absolute;top:270px;left:70px;right:70px;text-align:center">
   <div style="font-size:92px;font-weight:900;line-height:1.15">הנחה <span class="g">לחיילים</span></div>
   <div style="margin-top:70px;background:#141a16;border:2px solid #243029;border-radius:36px;padding:48px 52px;text-align:right;font-size:52px;font-weight:500">
     <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:36px;border-bottom:2px solid #243029"><span><bdi>40</bdi> קייסים עם הסמל</span><span><s style="color:#8696a0"><bdi>₪400</bdi></s> <b class="g"><bdi>₪360</bdi></b></span></div>
     <div style="display:flex;justify-content:space-between;align-items:center;padding-top:36px"><span>מאפרה פלוגתית</span><span><s style="color:#8696a0"><bdi>₪40</bdi></s> <b class="g">מתנה</b></span></div>
   </div>
   <div style="margin-top:64px;display:inline-block;background:#089a47;border-radius:36px;padding:26px 64px;font-size:84px;font-weight:900">חסכו <bdi>₪80</bdi></div>
   <div style="margin-top:44px;font-size:46px;font-weight:500;color:#9fb0a5">הנחות לחיילים יש אצלנו תמיד</div></div>`,
  i1: `<div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 40%,#0c5a2e,#07120c 75%)"></div>
   <div style="position:absolute;top:520px;left:0;right:0;text-align:center">
   <svg viewBox="34 19 452 249" width="560" style="direction:ltr"><g transform="translate(260 25)"><rect x="-38" y="0" width="76" height="40" rx="6" fill="#F5F5F7"/><rect x="-26" y="10" width="52" height="6" rx="2" fill="#0A0A0B"/><rect x="-26" y="22" width="52" height="6" rx="2" fill="#0A0A0B"/><path d="M-28 40 L28 40 L12 64 L-12 64 Z" fill="#F5F5F7"/></g><path d="M260 89 C260 112 260 137 274 137" fill="none" stroke="#3FB872" stroke-width="14" stroke-linecap="round"/><path d="M57 120 V209 A36 36 0 0 0 93 245 H140 A19 19 0 0 0 159 226 V120" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/><path d="M200 137 H276 A27 27 0 0 1 276 191 H248 H276 A27 27 0 0 1 276 245 H204" fill="none" stroke="#3ddc84" stroke-width="34" stroke-linejoin="round"/><path d="M361 137 V245 H409 A54 54 0 0 0 409 137 Z" fill="none" stroke="#F5F5F7" stroke-width="34" stroke-linejoin="round"/></svg>
   <div style="margin-top:80px;font-size:84px;font-weight:900;line-height:1.2">יש לכם רעיון?<br>שלחו לנו הודעה</div>
   <div style="margin-top:56px;display:inline-block;background:#fff;color:#07120c;border-radius:30px;padding:20px 56px;font-size:64px;font-weight:900;direction:ltr">unit-3d.com</div></div>`,
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const [k, html] of Object.entries(pages)) {
    await p.setContent(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}/${k}.png`, omitBackground: true });
  }
  await b.close();
})();
