const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:3123/configurator?product=name_keychain', { waitUntil: 'networkidle', timeout: 120000 });
  await p.getByRole('button', { name: 'דחייה' }).click().catch(()=>console.log('no cookie btn'));
  await p.getByRole('button', { name: /סטייל 2/ }).click();
  await p.getByRole('button', { name: 'המשך' }).click();
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'המשך' }).click();
  await p.waitForTimeout(800);
  const inputs = await p.evaluate(() => [...document.querySelectorAll('input,textarea')].map(i => `${i.tagName} type=${i.type} ph=${i.placeholder} val=${i.value}`));
  console.log(inputs.join('\n'));
  await p.screenshot({ path: OUT + '/step.png' });
  const viewer = p.locator('div.aspect-square:has(canvas)').first();
  console.log('viewers', await p.locator('div.aspect-square:has(canvas)').count());
  await viewer.scrollIntoViewIfNeeded();
  const t0 = Date.now(); await viewer.screenshot({ path: OUT + '/v0.png' }); console.log('shot ms', Date.now() - t0);
  await p.clock.install();
  for (let i = 0; i < 3; i++) { await p.clock.runFor(300); await viewer.screenshot({ path: OUT + `/v${i+1}.png` }); }
  await b.close();
})();
