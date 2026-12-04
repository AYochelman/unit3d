// Tiny blocky-toy story engine: characters, sets, shots, labels, word captions. Deterministic draw(t).
import * as THREE from './three.module.min.js';
export { THREE };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const eo = x => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
export const eio = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const eback = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const ramp = (t, a, d) => clamp((t - a) / d);
const $ = id => document.getElementById(id);

export const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(2); renderer.setSize(540, 960, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(40, 540 / 960, 0.1, 200);
const hemi = new THREE.HemisphereLight(0xffffff, 0xb9a98f, 1.25); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xfff2dd, 2.1); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
scene.add(sun, sun.target);
export function cam(p, l, fov = 40) { camera.position.set(...p); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...l);
  sun.position.set(l[0] + 4, 9, 7); sun.target.position.set(l[0], 0, 0); sun.target.updateMatrixWorld(); }

const mats = {};
export const M = c => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
// Rounded box: every prop and body part gets soft edges. Set pieces (anything longer than 2.6) stay sharp so walls and floors keep clean seams.
const geos = {};
function rgeo(w, h, d, r) {
  const key = [w, h, d, r].join('_'); if (geos[key]) return geos[key];
  const seg = 7, g = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg).toNonIndexed(), P = g.attributes.position.array, N = g.attributes.normal.array;
  const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, hs = 0.5 / seg, n = new THREE.Vector3();
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2];
    n.set(x - Math.sign(x) * hs, y - Math.sign(y) * hs, z - Math.sign(z) * hs).normalize();
    P[i] = bx * Math.sign(x) + n.x * r; P[i + 1] = by * Math.sign(y) + n.y * r; P[i + 2] = bz * Math.sign(z) + n.z * r;
    N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z; }
  return geos[key] = g;
}
export const ROUND = { k: 0.3, max: 0.1 };
export function box(w, h, d, c, x = 0, y = 0, z = 0, parent, r) {
  const mn = Math.min(w, h, d), mx = Math.max(w, h, d);
  if (r == null) r = mx > 2.6 || mn < 0.016 ? 0 : Math.min(mn * ROUND.k, ROUND.max);
  r = Math.min(r, mn / 2);
  const m = new THREE.Mesh(r > 0.004 ? rgeo(w, h, d, +r.toFixed(4)) : new THREE.BoxGeometry(w, h, d), typeof c === 'object' ? c : M(c));
  m.userData.size = [w, h, d, r];
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; if (parent) parent.add(m); return m;
}
export function grp(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }
export function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
export function plane(w, h, t, x, y, z, parent, lit = false) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new (lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial)({ map: t, transparent: true }));
  m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------- faces ----------
const faceCache = {};
function faceTex(expr, o = {}) {
  const key = expr + JSON.stringify(o); if (faceCache[key]) return faceCache[key];
  return faceCache[key] = tex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128); g.fillStyle = '#1b1b1b'; g.strokeStyle = '#1b1b1b'; g.lineCap = 'round';
    const ey = 52, eh = { shock: 26, sus: 8, happy: 16, sleepy: 6 }[expr] || 18;
    for (const x of [38, 90]) { if (expr === 'happy') { g.lineWidth = 7; g.beginPath(); g.arc(x, ey + 6, 10, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else { rr(g, x - 8, ey - eh / 2, 16, eh, 6); g.fill(); if (expr === 'shock') { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 2, ey - 5, 3.5, 0, 7); g.fill(); g.fillStyle = '#1b1b1b'; } } }
    g.lineWidth = 6;
    const brow = (x, dy1, dy2) => { g.beginPath(); g.moveTo(x - 13, ey - 22 + dy1); g.lineTo(x + 13, ey - 22 + dy2); g.stroke(); };
    if (expr === 'angry') { brow(38, -4, 6); brow(90, 6, -4); }
    if (expr === 'sus') { brow(38, 2, 2); brow(90, -8, -2); }
    if (expr === 'shock') { brow(38, -10, -12); brow(90, -12, -10); }
    if (expr === 'sad') { brow(38, 4, -4); brow(90, -4, 4); }
    g.lineWidth = 6;
    if (expr === 'happy') { g.beginPath(); g.arc(64, 82, 20, 0.12 * Math.PI, 0.88 * Math.PI); g.lineTo(46, 86); g.fill(); }
    else if (expr === 'shock') { g.beginPath(); g.ellipse(64, 94, 10, 13, 0, 0, 7); g.fill(); }
    else if (expr === 'angry') { g.beginPath(); g.moveTo(44, 98); g.quadraticCurveTo(64, 82, 84, 98); g.stroke(); rr(g, 50, 88, 28, 10, 3); g.fillStyle = '#fff'; g.fill(); g.stroke(); }
    else if (expr === 'sad') { g.beginPath(); g.arc(64, 106, 16, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); }
    else if (expr === 'sus') { g.beginPath(); g.moveTo(48, 94); g.lineTo(80, 90); g.stroke(); }
    else if (expr === 'talk') { g.beginPath(); g.ellipse(64, 92, 13, 8, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.arc(64, 84, 16, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    g.fillStyle = '#1b1b1b';
    if (o.stache) { g.fillStyle = o.stache; rr(g, 40, 72, 48, 12, 6); g.fill(); }
    if (o.glasses) { g.strokeStyle = o.glasses; g.lineWidth = 5; for (const x of [38, 90]) { g.beginPath(); g.arc(x, ey, 17, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(55, ey); g.lineTo(73, ey); g.stroke(); }
    if (o.shades) { g.fillStyle = '#111'; rr(g, 16, ey - 13, 44, 26, 8); g.fill(); rr(g, 68, ey - 13, 44, 26, 8); g.fill(); g.fillRect(56, ey - 5, 16, 6); }
    if (o.blush) { g.fillStyle = 'rgba(255,90,110,.45)'; for (const x of [22, 106]) { g.beginPath(); g.arc(x, 78, 10, 0, 7); g.fill(); } }
  });
}
// ---------- characters ----------
let charN = 0;
export function makeChar(o = {}) {
  const skin = o.skin || 0xf2c9a0, shirt = o.shirt || 0x089a47, pants = o.pants || 0x2b3a67, s = o.scale || 1;
  const c = grp(null); c.o = o; c.userData.char = ++charN; const b = c.body = grp(c); b.scale.setScalar(s);
  c.legL = grp(b, -0.16, 0.55, 0); c.legR = grp(b, 0.16, 0.55, 0);
  for (const l of [c.legL, c.legR]) { box(0.27, 0.47, 0.27, pants, 0, -0.215, 0, l, 0.07); box(0.29, 0.14, 0.36, o.shoes || 0x2a2a2a, 0, -0.48, 0.035, l, 0.06); }
  c.torso = grp(b, 0, 0.55, 0); box(0.64, 0.66, 0.38, shirt, 0, 0.32, 0, c.torso, 0.13);
  if (o.dress) box(0.74, 0.5, 0.46, shirt, 0, -0.1, 0, c.torso, 0.12);
  if (o.tie) box(0.1, 0.34, 0.03, o.tie, 0, 0.4, 0.19, c.torso, 0.012);
  if (o.coat) { box(0.7, 0.34, 0.44, shirt, 0, -0.08, 0, c.torso, 0.1); box(0.68, 0.08, 0.42, 0x4a3520, 0, 0.13, 0, c.torso, 0.03); }
  if (o.pocket) box(0.16, 0.14, 0.03, o.pocket, -0.16, 0.42, 0.185, c.torso, 0.012);
  c.armL = grp(c.torso, -0.44, 0.58, 0); c.armR = grp(c.torso, 0.44, 0.58, 0);
  for (const a of [c.armL, c.armR]) { box(0.21, 0.44, 0.21, shirt, 0, -0.16, 0, a, 0.09); box(0.19, 0.22, 0.19, skin, 0, -0.47, 0, a, 0.085); }
  c.head = grp(c.torso, 0, 0.66, 0); box(0.54, 0.5, 0.5, skin, 0, 0.25, 0, c.head, 0.15);
  c.face = plane(0.52, 0.5, faceTex('neutral', o.faceOpt), 0, 0.25, 0.256, c.head);
  const hair = o.hair, h = o.hat;
  if (hair != null) { if (!h) box(0.6, 0.2, 0.56, hair, 0, 0.5, -0.01, c.head, 0.1); box(0.6, 0.36, 0.16, hair, 0, 0.36, -0.21, c.head, 0.075);
    if (o.long) { box(0.12, 0.52, 0.42, hair, -0.26, 0.24, -0.06, c.head, 0.055); box(0.12, 0.52, 0.42, hair, 0.26, 0.24, -0.06, c.head, 0.055); box(0.6, 0.58, 0.14, hair, 0, 0.2, -0.24, c.head, 0.065); }
    if (o.bun) box(0.26, 0.26, 0.26, hair, 0, 0.64, -0.2, c.head, 0.12); }
  if (h === 'cap') { box(0.62, 0.24, 0.58, o.hatColor, 0, 0.5, -0.005, c.head, 0.11); box(0.5, 0.05, 0.3, o.hatColor, 0, 0.44, 0.36, c.head, 0.024); }
  if (h === 'fedora') { box(0.88, 0.05, 0.86, o.hatColor, 0, 0.47, 0, c.head, 0.024); box(0.6, 0.3, 0.56, o.hatColor, 0, 0.58, 0, c.head, 0.11); box(0.62, 0.07, 0.58, 0x2a1c10, 0, 0.525, 0, c.head, 0.03); }
  if (h === 'chef') { box(0.56, 0.2, 0.54, 0xffffff, 0, 0.52, 0, c.head, 0.07); box(0.68, 0.34, 0.64, 0xffffff, 0, 0.78, 0, c.head, 0.16); }
  if (h === 'beret') { const bb = box(0.7, 0.16, 0.64, o.hatColor, 0.04, 0.5, -0.01, c.head, 0.078); bb.rotation.z = -0.14; }
  if (h === 'helmet') { box(0.64, 0.32, 0.62, o.hatColor, 0, 0.5, 0, c.head, 0.15); }
  for (const [n, g] of [['legL', c.legL], ['legR', c.legR], ['armL', c.armL], ['armR', c.armR], ['head', c.head], ['torso', c.torso]]) g.children.forEach((m, i) => { if (m.isMesh) m.userData.part = n[0] === 'a' && i === 1 ? 'hand' + n[3] : n; });
  c.expr = 'neutral'; return c;
}
export function face(c, expr) { if (c.expr === expr) return; c.expr = expr; c.face.material.map = faceTex(expr, c.o.faceOpt); c.face.material.needsUpdate = true; }
export function pose(c, p = {}) {
  const w = p.walk || 0, ph = p.phase || 0, sw = Math.sin(ph) * w;
  c.legL.rotation.x = sw + (p.sit ? -1.5 : 0); c.legR.rotation.x = -sw + (p.sit ? -1.5 : 0);
  c.armL.rotation.set(p.armL != null ? p.armL : -sw * 0.8, 0, p.armLz || 0);
  c.armR.rotation.set(p.armR != null ? p.armR : sw * 0.8, 0, p.armRz || 0);
  c.head.rotation.set(p.headX || 0, p.headY || 0, p.headZ || 0);
  c.torso.rotation.set(p.lean || 0, p.twist || 0, p.tilt || 0);
  c.body.position.y = (p.bounce || 0) + Math.abs(Math.sin(ph)) * w * 0.07 - (p.sit ? 0.12 : 0);
}
export function at(c, x, z, ry = 0, y = 0) { c.position.set(x, y, z); c.rotation.y = ry; }
// ---------- shots ----------
const shots = []; let words = [], hi = new Set(), DUR = 0, end = null;
export function shot(a, b, setup, update) { shots.push({ a, b, setup, update, st: null }); }
export function config(o) { words = o.words; hi = new Set(o.hi || []); DUR = o.dur; end = o.end; }
const labs = []; let labN = 0;
const v3 = new THREE.Vector3();
export function label(text, p, o = {}) {   // p: [x,y,z] world; o.k pop 0..1; o.cls
  let d = labs[labN]; if (!d) { d = labs[labN] = document.createElement('div'); $('labels').appendChild(d); } labN++;
  v3.set(...p).project(camera); const x = (v3.x * .5 + .5) * 540, y = (-v3.y * .5 + .5) * 960, k = o.k == null ? 1 : o.k;
  d.className = 'pill ' + (o.cls || ''); d.textContent = text; d.style.display = k > 0.01 ? 'block' : 'none';
  const hw = d.offsetWidth / 2 + 10; d.style.left = clamp(x, Math.min(hw, 270), Math.max(540 - hw, 270)) + 'px'; d.style.top = Math.max(y, 78) + 'px'; d.style.transform = 'translate(-50%,-100%) scale(' + eback(k) + ') rotate(' + (o.rot || 0) + 'deg)';
}
export const dom = (id, on) => { $(id).style.display = on ? 'block' : 'none'; return $(id); };
export function start() {
  // ?speed=1.5 plays the story faster; the end card keeps its real length.
  const SP = +new URLSearchParams(location.search).get('speed') || 1, E = end == null ? DUR : end;
  window.DUR = E / SP + (DUR - E); window.SHOTS = shots; window.SCENE = scene;
  window.draw = tv => { const t = tv * SP < E ? tv * SP : E + (tv - E / SP);
    labN = 0; for (const id of window.DOMIDS || []) $(id).style.display = 'none';
    const s = shots.find(s => t >= s.a && t < s.b) || shots[shots.length - 1];
    for (const o of shots) if (o.st && o.st.g) o.st.g.visible = (o === s);
    if (!s.st) { s.st = s.setup() || {}; if (s.st.g) scene.add(s.st.g); }
    scene.background = new THREE.Color(s.st.bg != null ? s.st.bg : 0xbfe3f5);
    s.update(s.st, t - s.a, t, s.b - s.a);
    for (let i = labN; i < labs.length; i++) labs[i].style.display = 'none';
    renderer.render(scene, camera);
    // caption: one word at a time
    let wi = -1; for (let i = 0; i < words.length; i++) if (words[i][1] <= t) wi = i;
    const cap = $('cap'); const show = wi >= 0 && t < (wi + 1 < words.length ? words[wi + 1][1] : words[wi][1] + 0.75) && !(end && t >= end);
    cap.style.display = show ? 'block' : 'none';
    if (show) { cap.textContent = words[wi][0].replace(/[.,:]/g, ''); cap.style.color = hi.has(wi) ? '#ffd23f' : '#fff';
      cap.style.transform = 'translateX(-50%) scale(' + (0.8 + 0.2 * eback((t - words[wi][1]) / 0.1)) + ')'; }
  };
  window.READY = true;
}
