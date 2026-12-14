import { THREE, clamp, lerp, eo, eio, eback, ramp, cam, box, grp, makeChar, face, pose, at, shot, config, label, dom, start } from './engine.mjs';
import { D, corridor, signTex, pizzaBox, parcel } from './sets.mjs';
const words = (await (await fetch('./wA.txt')).text()).trim().split('|').map(s => { const i = s.lastIndexOf(' '); return [s.slice(0, i), +s.slice(i + 1)]; });
for (const w of [500, 700, 800, 900]) await document.fonts.load(w + ' 40px Heebo', 'אב0');
const $ = id => document.getElementById(id), PI = Math.PI, H = PI / 2;
const hero = () => makeChar({ shirt: 0x089a47, pants: 0x2b3a67, hair: 0x5a3a22 });
const pizza = () => { const c = makeChar({ shirt: 0xd8342b, pants: 0x222222, hat: 'cap', hatColor: 0xd8342b, hair: 0x1c1c1c }); pizzaBox(c.torso); return c; };
const granny = () => makeChar({ shirt: 0x8e5bb5, pants: 0x8e5bb5, dress: true, hair: 0xd9d9d9, bun: true, faceOpt: { glasses: '#444', blush: 1 }, scale: 0.9 });
const lady = () => makeChar({ shirt: 0xf2b632, pants: 0x3c3c5a, hair: 0x23160f, long: true });
const n1 = () => makeChar({ shirt: 0x3b7dd8, pants: 0x4a4a4a, skin: 0xe0ac7e, faceOpt: { stache: '#3a2a1c' } });
const n2 = () => makeChar({ shirt: 0xf07f2e, pants: 0x35506b, hair: 0xb5521c, long: true, faceOpt: { blush: 1 } });
const chair = () => makeChar({ shirt: 0x5d6470, pants: 0x3d434d, tie: 0xc0392b, hair: 0x9a9a9a, faceOpt: { stache: '#8a8a8a', glasses: '#222' } });
const det = () => makeChar({ shirt: 0xc9a66b, pants: 0x4a3a2a, coat: true, hat: 'fedora', hatColor: 0x6b4a2b, faceOpt: { shades: 1 } });
const SIGN = { cohen: () => signTex('משפחת', 'כהן', { border: '#089a47', icon: 'house' }), levi: () => signTex('משפחת', 'לוי', { border: '#d8342b', icon: 'heart' }),
  miz: () => signTex('משפחת', 'מזרחי', { border: '#3b7dd8', icon: 'paw' }), peretz: () => signTex('משפחת', 'פרץ', { border: '#f07f2e', icon: 'star' }),
  biton: () => signTex('משפחת', 'ביטון', { border: '#8e5bb5', icon: 'cup' }), savta: () => signTex('הבית של', 'סבתא', { border: '#8e5bb5', icon: 'heart' }), dahan: () => signTex('משפחת', 'דהן', { border: '#16201a', icon: 'star', bg: '#ffd23f' }) };
const ALL = ['levi', 'miz', 'cohen', 'peretz', 'biton', 'dahan'];
const set = (n, o) => { const c = corridor(n, o); return c; };
const add = (st, c, x, z, ry) => { st.g.add(c); at(c, x, z, ry); return c; };
const head = (c, dy = 2.0) => [c.position.x, c.position.y + dy * (c.o.scale || 1), c.position.z];

// 0 — all doors the same
shot(0, 2.75, () => set(7), (s, lt, t, L) => { const k = eio(lt / L); cam([lerp(-1.2, 3.4, k), 1.55, 5.2], [lerp(2.6, 7.2, k), 1.15, 0], 46); });
// 1 — brown, no name
shot(2.75, 4.52, () => set(3), (s, lt, t, L) => { const k = eo(lt / 0.35); cam([D, 1.35, lerp(7.2, 5.4, k) - lt * 0.15], [D, 0.75, 0], 50);
  label('מי גר פה?', [D, 2.5, 0.2], { k: ramp(lt, 0.9, 0.18), cls: 'big' }); });
// 2 — that's the problem
shot(4.52, 5.84, () => { const s = set(3); s.h = add(s, hero(), D, 1.3, 0); return s; }, (s, lt) => { const k = eback(lt / 0.3);
  cam([D, 1.5, 5.0 - lt * 0.2], [D, 0.95, 0], 50); face(s.h, 'sad'); pose(s.h, { armLz: -1.0 * k, armRz: 1.0 * k, armL: -0.2, armR: -0.2, headZ: 0.12 * Math.sin(lt * 5), bounce: 0.05 * k }); });
// 3 — pizza guy knocks at the wrong door
shot(5.84, 8.4, () => { const s = set(3); s.p = add(s, pizza(), D - 2.2, 0.85, H); s.l = add(s, lady(), D + 0.16, 0.48, 0); s.l.visible = false; return s; }, (s, lt) => {
  const w = ramp(lt, 0, 0.9), x = lerp(D - 2.3, D - 0.95, w); at(s.p, x, 0.95, 1.0);
  const knock = lt > 0.9 && lt < 1.55 ? -1.5 + 0.35 * Math.sin((lt - 0.9) * 28) : (lt >= 1.55 ? 0.2 : null);
  pose(s.p, { walk: w < 1 ? 0.6 : 0, phase: lt * 11, armL: -1.25, armR: knock == null ? -1.25 : knock, headY: lt > 1.7 ? -0.2 : 0 });
  const o = eo(ramp(lt, 1.5, 0.3)); s.doors[1].pv.rotation.y = 1.9 * o; s.l.visible = o > 0.2; face(s.l, 'angry'); pose(s.l, { armLz: -0.22, armRz: 0.5, armL: 0, armR: 0, bounce: 0.04 * Math.abs(Math.sin(lt * 9)) });
  face(s.p, lt > 1.7 ? 'shock' : 'happy');
  cam([D - 0.3, 1.45, 5.6 - 0.25 * lt], [D - 0.3, 0.8, 0], 50);
  label('לא הזמנתי פיצה!', [D + 0.16, 2.32, 0.5], { k: ramp(lt, 1.72, 0.18), cls: 'big' }); });
// 4 — grandma walks into flat 4
shot(8.4, 10.5, () => { const s = set(3); s.gr = add(s, granny(), 0, 1.0, H); return s; }, (s, lt) => {
  const a = ramp(lt, 0, 1.15), b = eio(ramp(lt, 1.15, 0.85)); at(s.gr, lerp(D - 2.1, D, a), lerp(1.0, 0.42, b), lerp(1.0, PI, eo(ramp(lt, 1.0, 0.3))));
  pose(s.gr, { walk: 0.45, phase: lt * 12 }); face(s.gr, 'happy'); s.doors[1].pv.rotation.y = 1.9 * eo(ramp(lt, 0.6, 0.35));
  cam([D - 0.2, 1.4, 5.5], [D - 0.2, 0.8, 0], 50);
  label('דירה 4', [D, 2.5, 0.2], { k: ramp(lt, 1.45, 0.18), cls: 'tag' }); label('הגעתי הביתה!', head(s.gr, 2.05), { k: ramp(lt, 0.25, 0.18) * (1 - ramp(lt, 1.3, 0.1)) }); });
// 5 — and stays for dinner
shot(10.5, 12.2, () => { const g = grp(null); box(14, 0.1, 8, 0xc9925e, 0, -0.05, 1, g); box(14, 4, 0.2, 0xf6dcae, 0, 2, -1.6, g); box(1.5, 1.0, 0.06, 0x8ecae6, -1.2, 2.0, -1.47, g); box(1.6, 1.1, 0.04, 0x6b4a2b, -1.2, 2.0, -1.49, g);
  box(2.3, 0.1, 1.0, 0x8a5a36, 0, 0.82, 0.3, g); for (const [x, z] of [[-1, -0.1], [1, -0.1], [-1, 0.7], [1, 0.7]]) box(0.12, 0.8, 0.12, 0x6b4a2b, x, 0.4, z, g);
  for (const x of [-0.7, 0, 0.7]) { box(0.36, 0.03, 0.36, 0xffffff, x, 0.89, 0.42, g); box(0.2, 0.08, 0.2, 0xe07a3f, x, 0.93, 0.42, g); }
  const s = { g, bg: 0xf6dcae }; s.gr = add(s, granny(), 0, -0.5, 0); s.a = add(s, n1(), -0.98, -0.58, 0.5); s.b = add(s, lady(), 0.98, -0.58, -0.5); return s; }, (s, lt) => {
  face(s.gr, 'happy'); pose(s.gr, { armR: -1.9 + 0.25 * Math.sin(lt * 10), armL: 0, headZ: 0.08 * Math.sin(lt * 4) });
  for (const c of [s.a, s.b]) { face(c, 'shock'); pose(c, { headY: c === s.a ? 0.35 : -0.35, armL: 0, armR: 0, bounce: 0.03 * Math.abs(Math.sin(lt * 8)) }); }
  cam([0, 1.75, 4.9 - lt * 0.2], [0, 1.0, 0], 50); label('מי זאת?!', [-0.98, 2.1, -0.58], { k: ramp(lt, 0.35, 0.18), cls: 'big' }); label('יש עוד מרק?', [0.25, 2.0, -0.3], { k: ramp(lt, 0.95, 0.18) }); });
// 6 — only at mine nobody gets confused
shot(12.2, 14.56, () => { const s = set(3); s.sg = s.addSign(1, SIGN.cohen()); s.h = add(s, hero(), D + 0.98, 0.95, -0.25); return s; }, (s, lt) => {
  s.sg.scale.setScalar(eback(ramp(lt, 0.15, 0.3)) || 0.001); face(s.h, 'happy'); pose(s.h, { armLz: -0.45, armRz: 0.45, armL: 0.1, armR: 0.1, bounce: 0.05 * Math.abs(Math.sin(lt * 6)) });
  cam([D + 0.25, 1.5, lerp(6.4, 4.5, eo(lt / 0.5)) - lt * 0.12], [D + 0.25, 0.95, 0], 50); label('ברור מי גר פה', [D, 2.52, 0.2], { k: ramp(lt, 1.3, 0.18), cls: 'green' }); });
// 7 — everybody started asking
shot(14.56, 15.96, () => { const s = set(3); s.c = [add(s, n1(), D - 0.88, 1.4, 0.5), add(s, lady(), D, 0.58, 0), add(s, n2(), D + 0.88, 1.4, -0.5)]; return s; }, (s, lt) => {
  s.c.forEach((c, i) => { face(c, i === 1 ? 'shock' : 'sus'); pose(c, { headY: 0.6 * Math.sin(lt * 7 + i * 2.1), armL: 0, armR: i === 0 ? -2.3 : 0, bounce: 0.03 * Math.abs(Math.sin(lt * 9 + i)) }); });
  cam([D, 1.5, 6.3], [D, 1.0, 0], 50); label('מאיפה יש לו?!', [D, 2.3, 0.8], { k: ramp(lt, 0.35, 0.18), cls: 'big' }); });
// 8 — did he hire a carpenter?
shot(15.96, 17.2, () => { const s = set(3); s.c = add(s, n1(), D, 1.2, 0.15); return s; }, (s, lt) => { face(s.c, 'sus'); pose(s.c, { armR: -2.35, armRz: -0.3, armL: 0, headZ: 0.1, headY: 0.15 * Math.sin(lt * 3) });
  cam([D, 1.55, 4.3 - lt * 0.15], [D, 1.2, 0], 50); label('הוא הזמין נגר?', [D, 2.12, 1.2], { k: ramp(lt, 0.2, 0.18), cls: 'big' }); });
// 9 — an uncle at city hall?
shot(17.2, 18.96, () => { const s = set(3); s.c = add(s, n2(), D, 1.2, -0.15); return s; }, (s, lt) => { face(s.c, 'shock'); pose(s.c, { armLz: -0.9, armRz: 0.9, armL: -0.4, armR: -0.4, bounce: 0.04 * Math.abs(Math.sin(lt * 8)) });
  cam([D, 1.55, 4.3 - lt * 0.15], [D, 1.2, 0], 50); label('יש לו דוד בעירייה?', [D, 2.16, 1.2], { k: ramp(lt, 0.3, 0.18), cls: 'big' }); });
// 10 — the house committee sends the neighbour from floor 3
shot(18.96, 22.48, () => { const s = set(3); s.ch = add(s, chair(), D - 0.75, 1.0, 0.9); s.d = add(s, det(), D + 0.75, 1.0, -0.9); return s; }, (s, lt) => {
  face(s.ch, 'angry'); pose(s.ch, { armR: -1.5 + 0.12 * Math.sin(lt * 12), armL: 0, bounce: 0.02 * Math.abs(Math.sin(lt * 10)) });
  const go = ramp(lt, 2.35, 1.2); at(s.d, D + 0.75 + go * 2.3, 1.0, lerp(-0.9, 1.1, eo(ramp(lt, 2.2, 0.3))));
  face(s.d, 'neutral'); pose(s.d, { armR: lt > 1.05 && lt < 2.1 ? -2.6 : null, armRz: lt > 1.05 && lt < 2.1 ? -0.05 : 0, walk: go > 0 && go < 1 ? 0.6 : 0, phase: lt * 13 });
  cam([D + 0.1, 1.5, 6.0], [D + 0.1, 1.0, 0], 50); label('ועד הבית', head(s.ch, 2.02), { k: ramp(lt, 0.15, 0.18), cls: 'tag' }); label('השכן מקומה 3', head(s.d, 2.12), { k: ramp(lt, 1.1, 0.18) * (1 - ramp(lt, 2.4, 0.1)) }); });
// 11 — a whole day he followed
shot(22.48, 24.12, () => { const s = set(6); s.addSign(4, SIGN.cohen()); s.h = add(s, hero(), 0, 1.3, H); s.d = add(s, det(), 0, 0.8, H); return s; }, (s, lt) => {
  const x = 3.0 + lt * 1.1; at(s.h, x + 1.45, 1.3, 1.05); pose(s.h, { walk: 0.55, phase: lt * 11 }); face(s.h, 'happy');
  at(s.d, x, 0.8, 1.05); face(s.d, 'sus'); pose(s.d, { walk: 0.3, phase: lt * 16, lean: 0.35, armL: -0.9, armR: -0.9, headX: -0.25 });
  cam([x + 0.75, 1.5, 6.2], [x + 0.75, 1.0, 0], 50); label('ששש...', head(s.d, 1.98), { k: ramp(lt, 0.3, 0.18) }); });
// 12 — saw me open the phone
shot(24.12, 25.8, () => { const s = set(3); s.h = add(s, hero(), D - 0.35, 1.5, 0.25); box(0.17, 0.3, 0.03, 0x111111, 0, -0.56, 0.12, s.h.armR); box(0.14, 0.25, 0.01, 0x7fe0a8, 0, -0.56, 0.137, s.h.armR);
  box(0.7, 3.4, 0.4, 0xeadfc8, D + 1.25, 1.7, 1.3, s.g, 0); s.d = add(s, det(), D + 1.9, 0.62, 0); return s; }, (s, lt) => {
  face(s.h, 'happy'); pose(s.h, { armR: -1.25, armRz: -0.3, armL: 0, headX: 0.3, headY: -0.15 });
  const pk = eo(ramp(lt, 0.25, 0.35)); at(s.d, D + 1.95 - 0.55 * pk, 0.62, 0); face(s.d, 'sus'); pose(s.d, { tilt: 0.3 * pk, headZ: 0.2 * pk, armL: 0, armR: 0 });
  cam([D + 0.55, 1.5, 5.8 - lt * 0.15], [D + 0.55, 1.0, 0], 50); label('מה הוא עושה שם?', [D + 1.4, 2.35, 0.6], { k: ramp(lt, 0.7, 0.18) }); });
// 13 — phone: type the family name, press one button
shot(25.8, 28.68, () => ({ bg: 0x07160e }), (s, lt) => { dom('phone', true); cam([0, 1, 5], [0, 1, 0]);
  $('phH').textContent = 'שלט לדלת בעיצוב אישי'; $('phL').textContent = 'שם משפחה'; const nm = 'משפחת כהן', n = Math.round(clamp((lt - 0.2) / 1.0) * nm.length);
  $('phName').textContent = nm.slice(0, n); $('phCur').style.opacity = Math.floor(lt * 4) % 2 ? 1 : 0.15; $('phPv').textContent = n >= nm.length ? 'כך זה ייראה על הדלת ✓' : '';
  const pr = ramp(lt, 1.35, 0.22), up = ramp(lt, 1.75, 0.3), down = pr * (1 - up), sent = lt > 1.62;
  $('phBtn').style.transform = 'translateY(' + (6 * down) + 'px)'; $('phBtn').style.boxShadow = '0 ' + (7 - 6 * down) + 'px 0 #056b31'; $('phBtn').textContent = sent ? 'הוזמן ✓' : 'הזמנה'; $('phBtn').style.background = sent ? '#0b6b35' : '#089a47';
  const th = $('thumb'); th.style.left = (300 - 70 * eo(pr) + 40 * up) + 'px'; th.style.top = (960 - 330 * eo(pr) + 120 * up) + 'px'; th.style.transform = 'rotate(-18deg)';
  $('ph').style.transform = 'scale(' + (0.9 + 0.1 * eo(lt / 0.3) + 0.01 * lt) + ') rotate(' + (-2 + 0.6 * lt) + 'deg)'; });
// 14 — next day a parcel arrived
shot(28.68, 30.3, () => { const s = set(3); s.h = add(s, hero(), D + 0.75, 1.1, -0.3); s.b = parcel(s.g); return s; }, (s, lt) => {
  const f = ramp(lt, 0.05, 0.3), y = 3.2 * (1 - f * f) + (lt > 0.35 ? 0.16 * Math.abs(Math.sin((lt - 0.35) * 14)) * Math.max(0, 1 - (lt - 0.35) * 2.5) : 0);
  s.b.position.set(D - 0.25, y, 1.15); s.b.rotation.y = 0.3; face(s.h, lt > 0.3 ? 'happy' : 'neutral'); const j = lt > 0.4 ? 1 : 0;
  pose(s.h, { armLz: -2.6 * j, armRz: 2.6 * j, armL: 0, armR: 0, bounce: j * 0.18 * Math.abs(Math.sin((lt - 0.4) * 9)) });
  cam([D + 0.2, 1.45, 5.8], [D + 0.2, 0.95, 0], 50); label('הגיע!', [D - 0.25, 1.05, 1.15], { k: ramp(lt, 0.55, 0.18), cls: 'green' }); });
// 15 — he asked quietly: how much?
shot(30.3, 32.1, () => { const s = set(3); s.sg = s.addSign(1, SIGN.cohen()); s.h = add(s, hero(), D - 0.55, 1.2, 0.5); s.d = add(s, det(), D + 0.6, 1.2, -0.8); return s; }, (s, lt) => {
  const k = eo(ramp(lt, 0.2, 0.4)); face(s.h, 'happy'); pose(s.h, { armL: 0, armR: 0 }); face(s.d, 'sus'); pose(s.d, { tilt: 0.28 * k, headZ: 0.15 * k, armR: -2.3 * k, armRz: -0.35 * k, armL: 0 });
  cam([D, 1.5, 5.3 - lt * 0.2], [D, 1.05, 0], 50); label('כמה?', head(s.d, 2.15), { k: ramp(lt, 1.15, 0.16), cls: 'big' }); });
// 16 — I whispered: thirty shekels
shot(32.1, 34.4, () => { const s = set(3); s.addSign(1, SIGN.cohen()); s.h = add(s, hero(), D - 0.5, 1.3, 0.75); s.d = add(s, det(), D + 0.5, 1.3, -0.75); return s; }, (s, lt) => {
  const sh = lt > 1.05; face(s.h, 'talk'); pose(s.h, { armR: -2.3, armRz: -0.3, armL: 0, tilt: -0.12 });
  face(s.d, sh ? 'shock' : 'sus'); pose(s.d, { armLz: sh ? -1.4 : 0, armRz: sh ? 1.4 : 0, armL: 0, armR: 0, bounce: sh ? 0.2 * Math.abs(Math.sin((lt - 1.05) * 8)) * Math.max(0, 1 - (lt - 1.05)) : 0 });
  cam([D, 1.55, 5.0 - 0.3 * eo(ramp(lt, 1.0, 0.2))], [D, 1.15, 0], 50); label('30 ₪', [D, 2.42, 1.3], { k: ramp(lt, 1.02, 0.16), cls: 'price', rot: -4 }); label('זה הכול?!', head(s.d, 1.2), { k: ramp(lt, 1.6, 0.16) }); });
// 17 — a week later every door had a sign
shot(34.4, 37.72, () => { const s = set(7); s.sg = ALL.map((n, i) => s.addSign(i, SIGN[n]())); return s; }, (s, lt, t, L) => { const k = eio(lt / L);
  s.sg.forEach((g, i) => g.scale.setScalar(eback(ramp(lt, 0.75 + i * 0.36, 0.25)) || 0.001));
  cam([lerp(-1.0, 4.6, k), 1.55, 5.0], [lerp(2.4, 8.0, k), 1.2, 0], 46); });
// 18 — the pizza arrives hot
shot(37.72, 39.35, () => { const s = set(3); s.addSign(1, SIGN.levi(), 0.98); s.p = add(s, pizza(), D - 0.8, 0.85, 1.0); s.l = add(s, lady(), D + 0.42, 0.5, 0.3); s.st = [0, 1, 2].map(i => box(0.07, 0.16, 0.07, 0xffffff, 0, 0, 0, s.g)); return s; }, (s, lt) => {
  s.doors[1].pv.rotation.y = 1.9; face(s.p, 'happy'); pose(s.p, { armL: -1.25, armR: -1.25 }); face(s.l, 'happy'); pose(s.l, { armLz: -2.5, armRz: 2.5, armL: 0, armR: 0, bounce: 0.1 * Math.abs(Math.sin(lt * 9)) });
  s.st.forEach((m, i) => { const p = (lt * 1.2 + i / 3) % 1; m.position.set(D - 0.36 + (i - 1) * 0.16 + 0.04 * Math.sin(lt * 6 + i), 1.0 + p * 0.5, 1.13); m.scale.setScalar(1 - p); });
  cam([D - 0.3, 1.45, 5.3 - lt * 0.15], [D - 0.3, 0.85, 0], 50); label('חמה!', [D - 0.36, 1.8, 1.13], { k: ramp(lt, 0.5, 0.16), cls: 'green' }); });
// 19 — grandma finds home
shot(39.35, 41.02, () => { const s = set(3); s.addSign(1, SIGN.savta()); s.gr = add(s, granny(), D + 0.85, 1.0, -0.2); return s; }, (s, lt) => { face(s.gr, 'happy');
  pose(s.gr, { armR: 0, armRz: 2.4 + 0.4 * Math.sin(lt * 11), armL: 0, bounce: 0.05 * Math.abs(Math.sin(lt * 7)) }); cam([D + 0.2, 1.4, lerp(5.8, 4.7, eo(lt / 0.4))], [D + 0.2, 0.9, 0], 50);
  label('הביתה!', head(s.gr, 2.1), { k: ramp(lt, 0.4, 0.16), cls: 'green' }); });
// 20 — except the pizza guy, who now reads every sign
shot(41.02, 44.45, () => { const s = set(7); ALL.forEach((n, i) => s.addSign(i, SIGN[n]())); s.p = add(s, pizza(), 0, 0.95, H); return s; }, (s, lt) => {
  const step = lt / 1.05, i = Math.floor(step), f = step - i, x = (i + eio(clamp(f / 0.45))) * D - D; at(s.p, x, 0.95, 0.95);
  const stop = f > 0.45; face(s.p, stop ? 'sus' : 'neutral'); pose(s.p, { walk: stop ? 0 : 0.5, phase: lt * 12, armL: -1.25, armR: -1.25, headY: stop ? 0.75 : 0.1, tilt: 0 });
  cam([x + 0.4, 1.5, 5.4], [x + 0.4, 0.95, 0], 50);
  const names = ['משפחת לוי...', 'משפחת מזרחי...', 'משפחת כהן...', 'משפחת פרץ...']; label(names[Math.min(i, 3)], head(s.p, 2.12), { k: stop ? ramp(f, 0.5, 0.15) : 0 });
  label('הפיצה מתקררת', [x + 0.35, 0.72, 1.4], { k: ramp(lt, 2.2, 0.18), cls: 'tag' }); });
// 21 — end card
shot(44.45, 47.6, () => ({ bg: 0x04120a }), (s, lt) => { dom('endc', true); cam([0, 1, 5], [0, 1, 0]);
  $('endQ').style.transform = 'scale(' + (0.7 + 0.3 * eback(lt / 0.3)) + ')'; $('endIm').style.transform = 'scale(' + eback(ramp(lt, 0.25, 0.3)) + ') rotate(' + (-3 + lt) + 'deg)'; });
config({ words, dur: 47.6, end: 44.45, hi: [6, 10, 30, 36, 40, 77, 80, 81, 89, 100, 110] });
start();
