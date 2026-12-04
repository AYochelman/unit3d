import { THREE, box, grp, tex, plane, M } from './engine.mjs';
export const D = 1.9; // door spacing
function icon(g, kind, x, y, s, c) { g.fillStyle = c; g.strokeStyle = c; g.lineWidth = s * 0.12; g.lineJoin = 'round';
  if (kind === 'house') { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x, y - s); g.lineTo(x + s, y); g.closePath(); g.fill(); g.fillRect(x - s * .7, y, s * 1.4, s * .9); }
  if (kind === 'heart') { g.beginPath(); g.moveTo(x, y + s * .8); g.bezierCurveTo(x - s * 1.6, y - s * .3, x - s * .6, y - s * 1.3, x, y - s * .4); g.bezierCurveTo(x + s * .6, y - s * 1.3, x + s * 1.6, y - s * .3, x, y + s * .8); g.fill(); }
  if (kind === 'paw') { g.beginPath(); g.ellipse(x, y + s * .35, s * .6, s * .5, 0, 0, 7); g.fill(); for (const [dx, dy] of [[-.7, -.2], [-.25, -.7], [.25, -.7], [.7, -.2]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * .24, 0, 7); g.fill(); } }
  if (kind === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }
  if (kind === 'cup') { g.fillRect(x - s * .7, y - s * .5, s * 1.2, s * 1.2); g.beginPath(); g.arc(x + s * .6, y + s * .1, s * .4, -1.5, 1.5); g.stroke(); }
  if (kind === 'shield') { g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * .2); g.quadraticCurveTo(x, y + s * 1.3, x, y + s * 1.3); g.quadraticCurveTo(x - s, y + s * .2, x - s, y + s * .2); g.closePath(); g.fill(); }
}
export { icon };
export function signTex(top, name, o = {}) {
  return tex(528, 320, (g, w, h) => { g.fillStyle = o.border || '#089a47'; g.beginPath(); g.roundRect(0, 0, w, h, 44); g.fill();
    g.fillStyle = o.bg || '#fff'; g.beginPath(); g.roundRect(18, 18, w - 36, h - 36, 30); g.fill();
    icon(g, o.icon || 'house', 104, 164, 52, o.border || '#089a47');
    g.fillStyle = o.ink || '#16201a'; g.textAlign = 'center'; g.direction = 'rtl';
    g.font = '700 54px Heebo'; g.fillText(top, 330, 118); g.font = '900 108px Heebo'; g.fillText(name, 330, 232); });
}
export function corridor(n, o = {}) {
  const g = grp(null), doors = [];
  const fl = box(60, 0.1, 9, 0xddd3c2, 10, -0.05, 2.6, g); fl.castShadow = false;
  for (let i = -8; i < 30; i++) { const s = box(0.04, 0.012, 9, 0xc9bda8, i * 0.95, 0.004, 2.6, g); s.castShadow = false; }
  box(60, 12, 0.2, o.wall || 0xf4ead7, 10, 6, -0.1, g); box(60, 0.16, 0.06, 0xb9a98f, 10, 0.08, 0.03, g);
  for (let i = 0; i < n; i++) { const x = i * D;
    box(1.2, 2.24, 0.08, 0x4f2f1a, x, 1.12, 0.02, g); box(1.0, 2.1, 0.02, o.inside || 0xffd98a, x, 1.05, 0.065, g);
    const pv = grp(g, x - 0.5, 0, 0.09), dc = o.door || 0x8a5a36;
    box(1.0, 2.1, 0.07, dc, 0.5, 1.05, 0, pv); box(0.7, 0.75, 0.02, 0x7a4c2c, 0.5, 1.5, 0.04, pv); box(0.7, 0.75, 0.02, 0x7a4c2c, 0.5, 0.55, 0.04, pv); box(0.09, 0.09, 0.08, 0xe6b84a, 0.88, 1.02, 0.06, pv);
    box(0.84, 0.03, 0.46, 0x7d8f63, x, 0.015, 0.5, g);
    if (i < n - 1) { box(0.16, 0.26, 0.12, 0xfff1b8, x + D / 2, 2.35, 0.06, g).castShadow = false; }
    doors.push({ x, pv, sign: null });
  }
  const addSign = (i, t, dx = 0) => { const s = grp(g, doors[i].x + dx, 1.62, dx ? 0.03 : 0.16); box(0.7, 0.425, 0.05, 0xffffff, 0, 0, 0, s); plane(0.7, 0.425, t, 0, 0, 0.027, s); doors[i].sign = s; return s; };
  return { g, doors, addSign };
}
export function pizzaBox(parent) { const p = grp(parent, 0, 0.26, 0.52); box(0.62, 0.08, 0.62, 0xf5efe2, 0, 0, 0, p); box(0.63, 0.02, 0.2, 0xd8342b, 0, 0.045, 0, p); return p; }
export function parcel(parent) { const p = grp(parent); box(0.72, 0.5, 0.6, 0xc99a5b, 0, 0.25, 0, p); box(0.74, 0.51, 0.12, 0x089a47, 0, 0.25, 0, p); box(0.14, 0.51, 0.62, 0x089a47, 0, 0.25, 0, p); return p; }

export function yard() { const g = grp(null);
  const fl = box(80, 0.1, 14, 0xe2c88e, 10, -0.05, 3, g); fl.castShadow = false;
  box(80, 3.3, 0.4, 0xcfc49a, 10, 1.65, -1.2, g); box(80, 0.35, 0.7, 0x7a8456, 10, 3.45, -1.1, g);
  for (let i = -6; i < 22; i++) { box(0.9, 0.8, 0.05, 0x3f5568, i * 2.4, 2.0, -0.98, g); box(1.0, 0.9, 0.03, 0x8c8462, i * 2.4, 2.0, -0.995, g); }
  box(80, 0.3, 0.08, 0x9a9070, 10, 0.15, -0.97, g); return { g, bg: 0xbfe3f5 }; }
export function kitbag(parent, x, z, ry = 0) { const k = grp(parent, x, 0, z); k.rotation.y = ry; box(0.46, 0.86, 0.46, 0x66753f, 0, 0.43, 0, k); box(0.5, 0.08, 0.5, 0x4d5a2e, 0, 0.84, 0, k); box(0.1, 0.6, 0.05, 0x3f4a26, 0, 0.45, 0.24, k); return k; }
export function tagTex(name, c = '#089a47') { return tex(256, 320, (g, w, h) => { g.fillStyle = c; g.beginPath(); g.roundRect(0, 0, w, h, 40); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 36, 18, 0, 7); g.fill();
  icon(g, 'shield', 128, 128, 56, '#fff'); icon(g, 'star', 128, 136, 30, c); g.fillStyle = '#fff'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '900 78px Heebo'; g.fillText(name, 128, 292); }); }
export function keys(parent, tag) { const k = grp(parent); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 8, 20), M(0xaab2b8)); ring.castShadow = true; k.add(ring);
  for (const [r, dx] of [[-0.35, -0.05], [0.3, 0.05]]) { const kk = grp(k, dx, -0.09, 0); kk.rotation.z = r; box(0.05, 0.2, 0.012, 0xc9ced2, 0, -0.1, 0, kk); box(0.09, 0.07, 0.014, 0xc9ced2, 0, 0.0, 0, kk); }
  if (tag) { const t = grp(k, 0, -0.1, 0.03); box(0.2, 0.25, 0.03, 0x089a47, 0, -0.13, 0, t); plane(0.2, 0.25, tag, 0, -0.13, 0.017, t); k.tag = t; } return k; }
