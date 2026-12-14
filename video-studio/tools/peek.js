const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 1 });
  p.on('console', m => { if (m.type()==='error') console.log('ERR', m.text().slice(0,150)); });
  await p.goto(process.argv[2], { waitUntil: 'networkidle', timeout: 120000 });
  await p.waitForTimeout(4000);
  await p.screenshot({ path: process.argv[3], fullPage: true });
  console.log(await p.evaluate(() => [...document.querySelectorAll('button')].map(b => b.innerText.trim().replace(/\s+/g,' ')).filter(Boolean).slice(0,60).join(' | ')));
  await b.close();
})();
