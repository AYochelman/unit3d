// Finds shapes that pass through each other. Samples the story, tests oriented boxes against each other and prints the worst overlaps per shot.
// node clipcheck.js http://localhost:8177/A.html [fps=6] [minDepth=0.035]
const { chromium } = require('playwright');
const [url, fps = 6, minDepth = 0.035] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(url, { waitUntil: 'load' }); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
  const res = await p.evaluate(([fps, minDepth]) => {
    const out = {}, shots = window.SHOTS;
    const obb = m => { m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements, [w, h, d, r] = m.userData.size;
      const ax = [0, 4, 8].map(i => { const v = [e[i], e[i + 1], e[i + 2]], l = Math.hypot(...v); return { v: v.map(x => x / l), l }; });
      return { c: [e[12], e[13], e[14]], a: ax.map(x => x.v), h: [w, h, d].map((s, i) => Math.max(0.001, s / 2 * ax[i].l - 0.4 * r * ax[i].l)) }; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const depth = (A, B) => { const T = [B.c[0] - A.c[0], B.c[1] - A.c[1], B.c[2] - A.c[2]]; let best = 1e9; const axes = [...A.a, ...B.a];
      for (const x of A.a) for (const y of B.a) { const c = cross(x, y), l = Math.hypot(...c); if (l > 1e-4) axes.push(c.map(v => v / l)); }
      for (const L of axes) { const ra = A.h.reduce((s, h, i) => s + h * Math.abs(dot(A.a[i], L)), 0), rb = B.h.reduce((s, h, i) => s + h * Math.abs(dot(B.a[i], L)), 0), o = ra + rb - Math.abs(dot(T, L)); if (o <= 0) return 0; if (o < best) best = o; }
      return best; };
    shots.forEach((s, si) => { for (let t = s.a + 0.02; t < s.b; t += 1 / fps) { window.draw_raw ? window.draw_raw(t) : window.draw(t); if (!s.st || !s.st.g) continue;
      const ms = []; s.st.g.traverse(m => { if (!m.isMesh || !m.userData.size) return; let v = true, ch = 0, held = null, q = m;
        while (q) { if (q.visible === false) v = false; if (q.userData.char) ch = q.userData.char; q = q.parent; } if (!v) return;
        let part = m.userData.part; if (ch && !part) { q = m.parent; while (q && !q.userData.char) { const pp = q.children.find(c => c.userData.part); if (pp) { part = 'held-' + pp.userData.part; break; } q = q.parent; } part = part || 'held'; }
        const sz = m.userData.size, o = obb(m); if (!ch && (Math.max(sz[0], sz[1], sz[2]) > 2.6 || o.c[1] + o.h[1] < 0.06)) return;
        ms.push({ ch, part: part || ('prop' + sz.slice(0, 3).join('x')), o }); });
      for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) { const A = ms[i], B = ms[j]; if (!A.ch && !B.ch) continue;
        if (A.ch === B.ch) { const [x, y] = [A.part, B.part].sort(), lim = /^(arm|hand)/, side = z => z.replace('held-', '').slice(-1), body = /^(torso|leg|head)/;
          const ok = (lim.test(x) && y === 'head') || (lim.test(x) && lim.test(y) && side(x) !== side(y)) || (/^hand/.test(x) && body.test(y)) || (/^hand/.test(y) && body.test(x)) || (/^held/.test(x) && body.test(y)) || (/^held/.test(y) && body.test(x));
          if (!ok) continue; }
        const d = depth(A.o, B.o); if (d < minDepth) continue;
        const key = si + ' | ' + [(A.ch ? 'c' + A.ch + '.' : '') + A.part, (B.ch ? 'c' + B.ch + '.' : '') + B.part].join(' ~ ');
        if (!out[key] || out[key].d < d) out[key] = { d: +d.toFixed(3), t: +(t - s.a).toFixed(2), n: (out[key] ? out[key].n : 0) + 1 }; else out[key].n++; } } });
    return out; }, [+fps, +minDepth]);
  const rows = Object.entries(res).sort((a, b) => parseInt(a[0]) - parseInt(b[0]) || b[1].d - a[1].d);
  for (const [k, v] of rows) console.log(k.padEnd(60), 'depth', v.d, 'at lt', v.t, 'x' + v.n);
  console.log('pairs:', rows.length); await b.close(); })();
