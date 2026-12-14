const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  for (const u of ['/configurator?product=keychain', '/products/home-door-sign-custom', '/catalog']) {
    await p.goto('http://localhost:3123' + u, { waitUntil: 'networkidle', timeout: 120000 });
    await p.waitForTimeout(1500);
    const t = await p.evaluate(() => [...new Set((document.body.innerText.match(/[^\n]{0,40}₪[^\n]{0,25}/g) || []))].slice(0, 12).join(' || '));
    console.log(u, '=>', t);
  }
  await b.close();
})();
