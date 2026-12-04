import { THREE, clamp, lerp, eo, eio, eback, ramp, cam, box, grp, makeChar, face, pose, at, shot, config, label, dom, start } from './engine.mjs';
import { yard, kitbag, tagTex, keys, parcel } from './sets.mjs';
const words = (await (await fetch('./wB.txt')).text()).trim().split('|').map(s => { const i = s.lastIndexOf(' '); return [s.slice(0, i), +s.slice(i + 1)]; });
for (const w of [500, 700, 800, 900]) await document.fonts.load(w + ' 40px Heebo', 'אב0');
const $ = id => document.getElementById(id), PI = Math.PI, H = PI / 2;
const U = { shirt: 0x6b7a45, pants: 0x5d6b3c, pocket: 0x5d6b3c, shoes: 0x1c1c1c };
const SK = [0xf2c9a0, 0xe0ac7e, 0xc98f62, 0xf2c9a0, 0x9c6b46], HR = [0x1c1c1c, 0x5a3a22, 0x23160f, 0xb5521c, 0x1c1c1c];
const sol = (i = 0, x = {}) => makeChar({ ...U, skin: SK[i % 5], hair: HR[i % 5], hat: 'cap', hatColor: 0x55632f, long: i % 3 === 2, ...x });
const hero = () => makeChar({ ...U, hair: 0x5a3a22, faceOpt: { blush: 1 } });
const cmd = () => makeChar({ ...U, skin: 0xe0ac7e, hat: 'beret', hatColor: 0x8e2b2b, hair: 0x2a2a2a, faceOpt: { stache: '#2a2a2a' }, scale: 1.08 });
const cook = () => makeChar({ shirt: 0xffffff, pants: 0x5d6b3c, hat: 'chef', skin: 0xf2c9a0, faceOpt: { blush: 1 } });
const guard = () => makeChar({ ...U, hat: 'helmet', hatColor: 0x4d5a2e, faceOpt: { shades: 1 } });
const add = (st, c, x, z, ry) => { st.g.add(c); at(c, x, z, ry); return c; };
const head = (c, dy = 2.0) => [c.position.x, c.position.y + dy * (c.o.scale || 1), c.position.z];
const give = (c, tag, sc = 2.2) => { const k = keys(c.armR, tag); k.position.set(0, -0.66, 0.2); k.scale.setScalar(sc); return k; };
const TAGS = [['דני', '#d8342b'], ['נועה', '#8e5bb5'], ['יוסי', '#3b7dd8'], ['מאיה', '#f07f2e'], ['עומר', '#089a47']];
const idle = (c, lt, i = 0) => pose(c, { armL: 0, armR: 0, bounce: 0.02 * Math.abs(Math.sin(lt * 6 + i)) });

// 0 — everyone has the same kitbag
shot(0, 2.82, () => { const s = yard(); s.c = [0, 1, 2, 3, 4, 5].map(i => { kitbag(s.g, i * 1.5 + 0.55, 0.9, 0.2); return add(s, sol(i), i * 1.5, 0.7, 0); }); return s; }, (s, lt, t, L) => { const k = eio(lt / L);
  s.c.forEach((c, i) => { idle(c, lt, i); face(c, 'neutral'); }); cam([lerp(0.2, 4.6, k), 1.6, 6.2], [lerp(1.6, 6.0, k), 1.0, 0], 50); });
// 1 — same colour
shot(2.82, 3.8, () => { const s = yard(); for (let i = 0; i < 5; i++) kitbag(s.g, i * 0.62 - 1.24, 1.0, 0); return s; }, (s, lt) => { cam([0, 1.1, lerp(5.2, 4.3, eo(lt / 0.3))], [0, 0.55, 0], 50);
  label('ירוק. ירוק. ירוק.', [0, 1.35, 1.0], { k: ramp(lt, 0.25, 0.16), cls: 'big' }); });
// 2 — same bunch of keys
shot(3.8, 5.42, () => { const s = yard(); box(2.6, 0.9, 0.08, 0x8a5a36, 0, 1.75, 0.5, s.g); s.k = [-0.9, -0.3, 0.3, 0.9].map(x => { box(0.05, 0.05, 0.14, 0x3a2a1c, x, 1.98, 0.6, s.g); const k = keys(s.g); k.position.set(x, 1.86, 0.67); k.scale.setScalar(1.7); return k; }); return s; }, (s, lt) => {
  s.k.forEach((k, i) => k.rotation.z = 0.12 * Math.sin(lt * 5 + i * 1.3)); cam([0, 1.6, lerp(5.6, 4.8, eo(lt / 0.3))], [0, 1.35, 0], 50); label('של מי?', [0, 2.42, 0.6], { k: ramp(lt, 0.6, 0.16), cls: 'big' }); });
// 3 — and that's the problem
shot(5.42, 6.52, () => { const s = yard(); s.h = add(s, hero(), 0, 1.3, 0); return s; }, (s, lt) => { const k = eback(lt / 0.3); cam([0, 1.5, 5.0 - lt * 0.2], [0, 0.95, 0], 50); face(s.h, 'sad');
  pose(s.h, { armLz: -1.0 * k, armRz: 1.0 * k, armL: -0.2, armR: -0.2, headZ: 0.12 * Math.sin(lt * 5), bounce: 0.05 * k }); });
// 4 — thirty soldiers over one pile
shot(6.52, 10.62, () => { const s = yard(); for (let i = 0; i < 14; i++) { const r = i < 7 ? 0 : (i < 12 ? 1 : 2), n = [7, 5, 2][r], j = i - [0, 7, 12][r]; const k = kitbag(s.g, (j - (n - 1) / 2) * 0.5, 1.6 + (j % 2) * 0.35, j * 0.9); k.position.y = r * 0.5; k.rotation.z = r ? 0.5 * (j % 2 ? 1 : -1) : 0; }
  s.c = [[-2.3, 1.2, 0.9], [-1.5, 0.3, 0.5], [0, -0.1, 0], [1.5, 0.3, -0.5], [2.3, 1.2, -0.9], [-2.0, 2.6, 1.3], [2.0, 2.6, -1.3]].map((p, i) => add(s, sol(i), p[0], p[1], p[2])); return s; }, (s, lt, t, L) => {
  s.c.forEach((c, i) => { face(c, i % 2 ? 'sus' : 'shock'); pose(c, { armR: i % 3 === 0 ? -2.6 : 0, armRz: i % 3 === 0 ? -0.4 : 0, armL: 0, headX: 0.25, headY: 0.25 * Math.sin(lt * 3 + i), bounce: 0.03 * Math.abs(Math.sin(lt * 7 + i)) }); });
  const k = eio(lt / L); cam([lerp(-1.6, 1.6, k), 2.6, 8.2 - k], [0, 0.9, 1], 50); label('30 חיילים', [0, 2.75, 0], { k: ramp(lt, 0.95, 0.16), cls: 'tag' }); label('ערימה אחת', [0, 1.75, 1.7], { k: ramp(lt, 2.45, 0.16), cls: 'big' }); });
// 5 — whose is this?
shot(10.62, 11.72, () => { const s = yard(); s.c = add(s, sol(3), 0, 1.2, 0); s.b = kitbag(s.g, 0.75, 1.3, 0.3); return s; }, (s, lt) => { face(s.c, 'shock'); pose(s.c, { armLz: -0.9, armRz: 0.9, armL: -0.4, armR: -0.4, bounce: 0.05 * Math.abs(Math.sin(lt * 9)) });
  cam([0.2, 1.55, 4.6 - lt * 0.15], [0.2, 1.1, 0], 50); label('של מי זה?!', [0, 2.2, 1.2], { k: ramp(lt, 0.1, 0.16), cls: 'big' }); });
// 6 — the commander shouts
shot(11.72, 12.92, () => { const s = yard(); s.c = add(s, cmd(), 0, 1.2, 0); return s; }, (s, lt) => { face(s.c, 'angry'); pose(s.c, { armLz: -2.3 + 0.2 * Math.sin(lt * 30), armRz: 2.3 + 0.2 * Math.sin(lt * 30 + 1), armL: 0, armR: 0, bounce: 0.1 * Math.abs(Math.sin(lt * 12)), headZ: 0.06 * Math.sin(lt * 40) });
  cam([0.04 * Math.sin(lt * 50), 1.6, 4.9 - lt * 0.2], [0, 1.15, 0], 50); label('סדר פה!!!', [0, 2.55, 1.2], { k: ramp(lt, 0.15, 0.16), cls: 'price', rot: -5 }); });
// 7 — the cook took the company commander's keys
shot(12.92, 16.05, () => { const s = yard(); box(0.8, 0.6, 0.8, 0x9aa3a8, -1.55, 0.3, 1.0, s.g); box(0.9, 0.08, 0.9, 0x7d868b, -1.55, 0.62, 1.0, s.g); s.k = add(s, cook(), -0.55, 1.1, 0.35); s.ky = give(s.k); s.c = add(s, cmd(), 3.2, 1.0, -0.9); return s; }, (s, lt) => {
  face(s.k, lt > 1.9 ? 'shock' : 'happy'); pose(s.k, { armR: -1.9, armRz: -0.25, armL: 0, headY: lt > 1.9 ? -0.5 : 0.1, headX: lt > 1.9 ? 0 : 0.2 }); s.ky.rotation.z = 0.2 * Math.sin(lt * 6);
  const w = eo(ramp(lt, 1.5, 0.6)); at(s.c, lerp(3.2, 0.85, w), 1.0, -0.9); face(s.c, 'angry'); pose(s.c, { walk: w < 1 ? 0.6 : 0, phase: lt * 13, armR: w >= 1 ? -1.5 + 0.1 * Math.sin(lt * 20) : null, armL: w >= 1 ? 0 : null, bounce: w >= 1 ? 0.05 * Math.abs(Math.sin(lt * 11)) : 0 });
  cam([0.1, 1.55, 6.8], [0.1, 1.05, 0], 50); label('הטבח', head(s.k, 2.35), { k: ramp(lt, 0.1, 0.16) * (1 - ramp(lt, 1.9, 0.1)), cls: 'tag' }); label('אופס', head(s.k, 2.35), { k: ramp(lt, 2.2, 0.16) }); label('המפתחות שלי!!', head(s.c, 2.1), { k: ramp(lt, 2.1, 0.16), cls: 'big' }); });
// 8 — only I find mine in a second
shot(16.05, 18.35, () => { const s = yard(); s.h = add(s, hero(), 0, 1.2, 0); s.ky = give(s.h, tagTex('עומר'), 2.6); return s; }, (s, lt) => { const k = eback(ramp(lt, 0.1, 0.3)); face(s.h, 'happy');
  pose(s.h, { armR: 0, armRz: 2.75 * k, armL: 0, armLz: -0.45, bounce: 0.06 * Math.abs(Math.sin(lt * 6)) }); s.ky.rotation.set(0, 0, -2.75 * k + 0.12 * Math.sin(lt * 7));
  cam([0.25, 1.75, lerp(5.6, 4.6, eo(lt / 0.5))], [0.25, 1.4, 0], 50); label('שלי ✓', [0.2, 2.6, 1.2], { k: ramp(lt, 1.2, 0.16), cls: 'green big' }); });
// 9 — everybody started asking
shot(18.35, 19.72, () => { const s = yard(); s.c = [add(s, sol(0), -0.85, 1.1, 0.5), add(s, sol(2), 0, 0.8, 0), add(s, sol(3), 0.85, 1.1, -0.5)]; return s; }, (s, lt) => {
  s.c.forEach((c, i) => { face(c, i === 1 ? 'shock' : 'sus'); pose(c, { headY: 0.6 * Math.sin(lt * 7 + i * 2.1), armL: 0, armR: i === 0 ? -2.3 : 0, bounce: 0.03 * Math.abs(Math.sin(lt * 9 + i)) }); });
  cam([0, 1.5, 5.5], [0, 1.0, 0], 50); label('מאיפה יש לו?!', [0, 2.25, 0.8], { k: ramp(lt, 0.35, 0.16), cls: 'big' }); });
// 10 — connections at HQ?
shot(19.72, 21.15, () => { const s = yard(); s.c = add(s, sol(1), 0, 1.2, 0.15); return s; }, (s, lt) => { face(s.c, 'sus'); pose(s.c, { armR: -2.5, armRz: -0.35, armL: 0, headZ: 0.1, headY: 0.15 * Math.sin(lt * 3) });
  cam([0, 1.55, 4.3 - lt * 0.15], [0, 1.2, 0], 50); label('יש לו קשרים בקריה?', [0, 2.18, 1.2], { k: ramp(lt, 0.2, 0.16), cls: 'big' }); });
// 11 — bought it abroad?
shot(21.15, 22.65, () => { const s = yard(); s.c = add(s, sol(2), 0, 1.2, -0.15); return s; }, (s, lt) => { face(s.c, 'shock'); pose(s.c, { armLz: -0.9, armRz: 0.9, armL: -0.4, armR: -0.4, bounce: 0.04 * Math.abs(Math.sin(lt * 8)) });
  cam([0, 1.55, 4.3 - lt * 0.15], [0, 1.2, 0], 50); label('הוא קנה בחו"ל?', [0, 2.18, 1.2], { k: ramp(lt, 0.3, 0.16), cls: 'big' }); });
// 12 — the commander sends the gate guard
shot(22.65, 25.72, () => { const s = yard(); s.ch = add(s, cmd(), -0.75, 1.0, 0.9); s.d = add(s, guard(), 0.75, 1.0, -0.9); return s; }, (s, lt) => {
  face(s.ch, 'angry'); pose(s.ch, { armR: -1.5 + 0.12 * Math.sin(lt * 12), armL: 0, bounce: 0.02 * Math.abs(Math.sin(lt * 10)) });
  const go = ramp(lt, 2.0, 1.1); at(s.d, 0.75 + go * 2.3, 1.0, lerp(-0.9, 1.1, eo(ramp(lt, 1.85, 0.3)))); const sal = lt > 0.9 && lt < 1.8;
  pose(s.d, { armR: sal ? -2.75 : null, armRz: sal ? -0.5 : 0, walk: go > 0 && go < 1 ? 0.6 : 0, phase: lt * 13 });
  cam([0.1, 1.5, 6.0], [0.1, 1.05, 0], 50); label('המפקד', head(s.ch, 2.1), { k: ramp(lt, 0.15, 0.16), cls: 'tag' }); label('השומר מהשער', head(s.d, 2.12), { k: ramp(lt, 0.95, 0.16) * (1 - ramp(lt, 2.05, 0.1)) }); });
// 13 — a whole day he followed
shot(25.72, 27.25, () => { const s = yard(); s.h = add(s, hero(), 0, 1.3, 1.05); s.d = add(s, guard(), 0, 0.8, 1.05); return s; }, (s, lt) => { const x = lt * 1.1;
  at(s.h, x + 1.45, 1.3, 1.05); pose(s.h, { walk: 0.55, phase: lt * 11 }); face(s.h, 'happy'); at(s.d, x, 0.8, 1.05); face(s.d, 'sus'); pose(s.d, { walk: 0.3, phase: lt * 16, lean: 0.35, armL: -0.9, armR: -0.9, headX: -0.25 });
  cam([x + 0.75, 1.5, 6.2], [x + 0.75, 1.0, 0], 50); label('ששש...', head(s.d, 1.98), { k: ramp(lt, 0.3, 0.16) }); });
// 14 — saw me open the phone
shot(27.25, 29.08, () => { const s = yard(); s.h = add(s, hero(), -0.35, 1.5, 0.25); box(0.17, 0.3, 0.03, 0x111111, 0, -0.56, 0.12, s.h.armR); box(0.14, 0.25, 0.01, 0x7fe0a8, 0, -0.56, 0.137, s.h.armR);
  for (const [x, y] of [[1.1, 0], [1.6, 0], [1.35, 0.86]]) { const k = kitbag(s.g, x, 0.9, 0.2); k.position.y = y; } s.d = add(s, guard(), 2.5, 0.4, -0.5); return s; }, (s, lt) => {
  face(s.h, 'happy'); pose(s.h, { armR: -1.25, armRz: -0.3, armL: 0, headX: 0.3, headY: -0.15 });
  const pk = eo(ramp(lt, 0.25, 0.35)); at(s.d, 2.4 - 0.5 * pk, 0.4, -0.5); face(s.d, 'sus'); pose(s.d, { tilt: 0.3 * pk, headZ: 0.2 * pk, armL: 0, armR: 0 });
  cam([0.55, 1.5, 5.8 - lt * 0.15], [0.55, 1.0, 0], 50); label('מה הוא עושה שם?', [1.5, 2.45, 0.6], { k: ramp(lt, 0.7, 0.16) }); });
// 15 — phone: pick the unit emblem, type a name, one button
const SH = c => `<svg width="62" height="68" viewBox="0 0 96 104"><path d="M6 6h84v48c0 26-42 46-42 46S6 80 6 54z" fill="${c}"/><path d="M48 22l7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" fill="#fff"/></svg>`;
shot(29.08, 32.94, () => ({ bg: 0x07160e }), (s, lt) => { dom('phone', true); cam([0, 1, 5], [0, 1, 0]);
  $('phH').textContent = 'מחזיק מפתחות עם סמל ושם'; $('phL').textContent = 'שם'; const pick = lt > 0.75;
  $('phPv').style.background = '#fff'; $('phPv').style.gap = '12px'; $('phPv').innerHTML = ['#3b7dd8', '#089a47', '#d8342b'].map((c, i) => `<div style="padding:8px;border-radius:14px;border:4px solid ${pick && i === 1 ? '#089a47' : 'transparent'};background:${pick && i === 1 ? '#e3f5ea' : 'transparent'};transform:scale(${pick && i === 1 ? 1.12 : 1})">${SH(c)}</div>`).join('');
  const nm = 'עומר', n = Math.round(clamp((lt - 1.5) / 0.6) * nm.length); $('phName').textContent = nm.slice(0, n); $('phCur').style.opacity = Math.floor(lt * 4) % 2 ? 1 : 0.15;
  const pr = ramp(lt, 2.45, 0.22), up = ramp(lt, 2.9, 0.3), down = pr * (1 - up), sent = lt > 2.72, tp = ramp(lt, 0.45, 0.2) * (1 - ramp(lt, 0.95, 0.25));
  $('phBtn').style.transform = 'translateY(' + (6 * down) + 'px)'; $('phBtn').style.boxShadow = '0 ' + (7 - 6 * down) + 'px 0 #056b31'; $('phBtn').textContent = sent ? 'הוזמן ✓' : 'הזמנה'; $('phBtn').style.background = sent ? '#0b6b35' : '#089a47';
  const th = $('thumb'); th.style.left = (300 - 70 * eo(pr) + 40 * up - 80 * tp) + 'px'; th.style.top = (960 - 330 * eo(pr) + 120 * up - 520 * eo(tp)) + 'px'; th.style.transform = 'rotate(-18deg)';
  $('ph').style.transform = 'scale(' + (0.9 + 0.1 * eo(lt / 0.3) + 0.008 * lt) + ') rotate(' + (-2 + 0.5 * lt) + 'deg)'; });
// 16 — next day a parcel arrived
shot(32.94, 34.72, () => { const s = yard(); s.h = add(s, hero(), 0.75, 1.1, -0.3); s.b = parcel(s.g); return s; }, (s, lt) => {
  const f = ramp(lt, 0.05, 0.3), y = 3.2 * (1 - f * f) + (lt > 0.35 ? 0.16 * Math.abs(Math.sin((lt - 0.35) * 14)) * Math.max(0, 1 - (lt - 0.35) * 2.5) : 0);
  s.b.position.set(-0.25, y, 1.15); s.b.rotation.y = 0.3; face(s.h, lt > 0.3 ? 'happy' : 'neutral'); const j = lt > 0.4 ? 1 : 0;
  pose(s.h, { armLz: -2.6 * j, armRz: 2.6 * j, armL: 0, armR: 0, bounce: j * 0.18 * Math.abs(Math.sin((lt - 0.4) * 9)) });
  cam([0.2, 1.45, 5.8], [0.2, 0.95, 0], 50); label('הגיע!', [-0.25, 1.05, 1.15], { k: ramp(lt, 0.55, 0.16), cls: 'green' }); });
// 17 — the guard asked quietly: how much?
shot(34.72, 36.86, () => { const s = yard(); s.h = add(s, hero(), -0.55, 1.2, 0.5); give(s.h, tagTex('עומר'), 2.6); s.d = add(s, guard(), 0.6, 1.2, -0.8); return s; }, (s, lt) => {
  const k = eo(ramp(lt, 0.2, 0.4)); face(s.h, 'happy'); pose(s.h, { armL: 0, armR: -0.5 }); face(s.d, 'sus'); pose(s.d, { tilt: 0.28 * k, headZ: 0.15 * k, armR: -2.3 * k, armRz: -0.6 * k, armL: 0 });
  cam([0, 1.5, 5.3 - lt * 0.2], [0, 1.05, 0], 50); label('כמה?', head(s.d, 2.15), { k: ramp(lt, 1.6, 0.16), cls: 'big' }); });
// 18 — I whispered. He ordered three.
shot(36.86, 39.1, () => { const s = yard(); s.h = add(s, hero(), -0.5, 1.3, 0.75); s.d = add(s, guard(), 0.5, 1.3, -0.75); return s; }, (s, lt) => {
  const sh = lt > 0.95; face(s.h, 'talk'); pose(s.h, { armR: -2.45, armRz: -0.45, armL: 0, tilt: -0.12 });
  face(s.d, sh ? 'shock' : 'sus'); pose(s.d, { armLz: sh ? -1.4 : 0, armRz: sh ? 1.4 : 0, armL: 0, armR: 0, bounce: sh ? 0.2 * Math.abs(Math.sin((lt - 0.95) * 8)) * Math.max(0, 1 - (lt - 0.95)) : 0 });
  cam([0, 1.55, 5.0 - 0.3 * eo(ramp(lt, 0.9, 0.2))], [0, 1.15, 0], 50); label('זה הכול?!', head(s.d, 2.2), { k: ramp(lt, 0.95, 0.16) * (1 - ramp(lt, 1.5, 0.1)), cls: 'big' }); label('אני לוקח 3!', [0, 2.38, 1.3], { k: ramp(lt, 1.55, 0.16), cls: 'price', rot: -4 }); });
// 19 — a week later the whole company had one
shot(39.1, 42.95, () => { const s = yard(); s.c = TAGS.map((tg, i) => { const c = add(s, i === 4 ? hero() : sol(i), i * 1.35, 0.9, 0); c.ky = give(c, tagTex(tg[0], tg[1]), 2.3); return c; }); return s; }, (s, lt, t, L) => { const k = eio(lt / L);
  s.c.forEach((c, i) => { const u = eback(ramp(lt, 0.7 + i * 0.4, 0.3)); face(c, u > 0.5 ? 'happy' : 'neutral'); pose(c, { armR: 0, armRz: 2.75 * u, armL: 0, bounce: 0.05 * u * Math.abs(Math.sin(lt * 6 + i)) }); c.ky.rotation.z = -2.75 * u; });
  cam([lerp(0.4, 4.9, k), 1.8, 5.8], [lerp(0.6, 5.0, k), 1.45, 0], 50); });
// 20 — nobody gets confused
shot(42.95, 44.38, () => { const s = yard(); s.c = [0, 1, 2].map(i => { kitbag(s.g, (i - 1) * 1.5 + 0.55, 1.0, 0.2); const c = add(s, sol(i + 1), (i - 1) * 1.5 - 0.1, 0.8, 0); c.ky = give(c, tagTex(TAGS[i][0], TAGS[i][1]), 2.6); return c; }); return s; }, (s, lt) => {
  s.c.forEach((c, i) => { face(c, 'happy'); pose(c, { armR: -0.6, armL: 0, armLz: -2.6, bounce: 0.1 * Math.abs(Math.sin(lt * 8 + i)) }); }); cam([0, 1.5, 6.2 - lt * 0.2], [0, 1.0, 0], 50);
  label('שלי!', head(s.c[0], 2.1), { k: ramp(lt, 0.15, 0.16), cls: 'green' }); label('שלי!', head(s.c[1], 2.1), { k: ramp(lt, 0.4, 0.16), cls: 'green' }); label('שלי!', head(s.c[2], 2.1), { k: ramp(lt, 0.65, 0.16), cls: 'green' }); });
// 21 — except the commander: nobody left to shout at
shot(44.38, 47.3, () => { const s = yard(); s.c = add(s, cmd(), 0, 1.2, 0); s.tw = box(0.3, 0.3, 0.3, 0xb89b5e, 0, 0.2, 2.2, s.g); return s; }, (s, lt) => { face(s.c, 'sad');
  pose(s.c, { armL: 0, armR: 0, headX: 0.25, headY: 0.5 * Math.sin(lt * 1.6), lean: 0.08 }); s.tw.position.x = -3 + lt * 2.2; s.tw.rotation.z = -lt * 6; s.tw.position.y = 0.2 + 0.12 * Math.abs(Math.sin(lt * 7));
  cam([0, 1.55, lerp(5.0, 6.4, eo(lt / 2.5))], [0, 1.05, 0], 50); label('...', head(s.c, 2.15), { k: ramp(lt, 0.4, 0.16) * (1 - ramp(lt, 1.5, 0.1)), cls: 'big' }); label('אין על מי לצעוק', head(s.c, 2.15), { k: ramp(lt, 1.6, 0.16) }); });
// 22 — end card
shot(47.3, 50.4, () => ({ bg: 0x04120a }), (s, lt) => { dom('endc', true); cam([0, 1, 5], [0, 1, 0]);
  $('endQ').style.transform = 'scale(' + (0.7 + 0.3 * eback(lt / 0.3)) + ')'; $('endIm').style.transform = 'scale(' + eback(ramp(lt, 0.25, 0.3)) + ') rotate(' + (-3 + lt) + 'deg)'; });
config({ words, dur: 50.4, end: 47.3, hi: [5, 7, 10, 12, 24, 26, 40, 47, 51, 93, 97, 106, 110] });
start();
