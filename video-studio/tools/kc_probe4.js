const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:3123/configurator?product=name_keychain', { waitUntil: 'networkidle', timeout: 120000 });
  await p.getByRole('button', { name: 'דחייה' }).click().catch(() => {});
  await p.getByRole('button', { name: /^סטייל 3/ }).click();
  await p.getByRole('button', { name: '03 · צבע', exact: true }).click();
  await p.waitForTimeout(500);
  console.log(await p.evaluate(() => [...document.querySelectorAll('.grid.grid-cols-4 button')].map(b => b.innerText.replace(/\s+/g,' ').trim() + (b.className.includes('border-flame') ? ' <SEL>' : '')).join(' | ')));
  const pink = p.locator('.grid.grid-cols-4 button', { hasText: 'ורוד' }).first();
  console.log('pink buttons', await pink.count());
  if (await pink.count()) await pink.click();
  await p.getByRole('button', { name: '04 · טקסט ועיצוב', exact: true }).click();
  await p.locator('input').first().fill('Noa');
  await p.waitForTimeout(2500);
  await p.locator('div.aspect-square:has(canvas)').first().screenshot({ path: process.argv[2] });
  await b.close();
})();
