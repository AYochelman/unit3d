const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
  await p.goto('http://localhost:3123/configurator?product=name_keychain', { waitUntil: 'networkidle', timeout: 120000 });
  await p.getByRole('button', { name: 'דחייה' }).click().catch(() => {});
  const tabs = await p.evaluate(() => [...document.querySelectorAll('button')].slice(0,12).map(b => `[${b.innerText.replace(/\s+/g,' ').trim()}] dis=${b.disabled}`));
  console.log(tabs.join('\n'));
  if(!process.env.NOCLOCK) await p.clock.install();
  await p.getByRole("button", { name: "04 · טקסט ועיצוב" }).click();
  console.log('inputs after tab', await p.locator('input[type=text]').count());
  await p.clock.runFor(600);
  console.log('inputs after run', await p.locator('input[type=text]').count());
  await b.close();
})();
