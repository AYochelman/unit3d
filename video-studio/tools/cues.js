// Reads sound-effect cue times off the story page itself: a pop when a label appears, cash on the price, chime on the end card.
// node cues.js <url>  ->  {"dur":..,"pops":[ms..],"cash":ms,"chime":ms}
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 } }); await p.goto(process.argv[2], { waitUntil: 'load' }); await p.waitForFunction(() => window.READY, null, { timeout: 60000 });
  const r = await p.evaluate(() => { const o = { dur: window.DUR, pops: [], cash: null, chime: null }; let prev = 0, last = -1;
    for (let i = 0; i < Math.round(window.DUR * 30); i++) { const t = i / 30; window.draw(t); const ms = Math.round(t * 1000);
      const pills = [...document.querySelectorAll('#labels .pill')].filter(d => d.style.display !== 'none');
      if (pills.length > prev && t - last > 0.3) { o.pops.push(ms); last = t; } prev = pills.length;
      if (o.cash == null && pills.some(d => /₪|לוקח/.test(d.textContent))) o.cash = ms;
      if (o.chime == null && document.getElementById('endc').style.display === 'block') o.chime = ms; }
    return o; });
  console.log(JSON.stringify(r)); await b.close(); })();
