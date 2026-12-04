const { chromium } = require('playwright'); const fs = require('fs');
const [url, out, from, to] = process.argv.slice(2);
(async () => { fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
  const dur = await p.evaluate(() => window.DUR), N = Math.round(dur * 30);
  const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
  const a = +from || 0, z = Math.min(+to || N, N);
  for (let i = a; i < z; i++) { if (only && !only.includes(i)) continue;
    await p.evaluate(t => window.draw(t), i / 30);
    await p.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 94 }); }
  console.log('done', a, z); await b.close(); })();
