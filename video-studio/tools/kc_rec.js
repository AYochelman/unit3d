// Records the real name-keychain 3D viewer from the site, frame by frame, with a frozen clock.
const { chromium } = require('playwright');
const fs = require('fs');
const [tlFile, out, durS] = process.argv.slice(2);
const TL = JSON.parse(fs.readFileSync(tlFile, 'utf8'));
const FPS = 30, N = Math.round(+durS * FPS);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await p.route('**/admin-settings.json', async r => {
    const res = await r.fetch(); const j = await res.json();
    if (j.stock) for (const k of Object.keys(j.stock)) if (k.endsWith(':pink')) delete j.stock[k];
    await r.fulfill({ response: res, json: j });
  });
  await p.goto('http://localhost:3123/configurator?product=name_keychain', { waitUntil: 'networkidle', timeout: 120000 });
  await p.getByRole('button', { name: 'דחייה' }).click().catch(() => {});
  await p.addStyleTag({ content: 'nextjs-portal,.fixed{display:none!important}' });
  // go to the text step once so the input exists
  await p.getByRole('button', { name: /^סטייל 1/ }).click();
  const tab = nm => p.getByRole('button', { name: nm, exact: true });
  const viewer = p.locator('div.aspect-square:has(canvas)').first();
  const hideLabels = () => p.evaluate(() => {
    const el = document.querySelector('div.aspect-square canvas').closest('div.aspect-square');
    el.querySelectorAll(':scope > div.pointer-events-none').forEach(d => d.style.visibility = 'hidden');
    let node = el;
    for (let up = 0; up < 4 && node.parentElement; up++) {
      const par = node.parentElement;
      for (const sib of par.children) if (sib !== node && !sib.contains(el)) sib.style.visibility = 'hidden';
      node = par;
    }
  });
  await p.waitForTimeout(1500);
  await p.clock.install();
  let k = 0;
  const AMP = +process.env.AMP || 50, PER = +process.env.PER || 4.2;
  let phase0 = 0, prevYaw = 0, mx = 0, my = 0, down = false;
  const press = async () => {
    await viewer.scrollIntoViewIfNeeded();
    const bb = await viewer.boundingBox(); mx = bb.x + bb.width / 2; my = bb.y + bb.height / 2;
    await p.mouse.move(mx, my); await p.mouse.down(); down = true;
  };
  const release = async () => { if (down) { await p.mouse.up(); down = false; } };
  for (let i = 0; i < N; i++) {
    const t = i / FPS;
    let changed = false;
    while (k < TL.length && TL[k].t <= t + 1e-6) {
      const e = TL[k++];
      await release();
      if (e.style) { await tab('02 · סטייל').click(); await p.getByRole('button', { name: new RegExp('^סטייל ' + e.style) }).click(); phase0 = t; prevYaw = 0; }
      if (e.name !== undefined) { await tab('04 · טקסט ועיצוב').click(); await p.locator('input').first().fill(e.name); }
      if (e.color) { await tab('03 · צבע').click(); await p.locator('.grid.grid-cols-4 button', { hasText: e.color }).first().click(); }
      changed = true;
    }
    if (changed) { await p.clock.runFor(20); await p.waitForTimeout(350); await p.clock.runFor(20); await hideLabels(); await press(); }
    const want = AMP * Math.sin(2 * Math.PI * (t - phase0) / PER);
    mx += want - prevYaw; prevYaw = want;
    await p.mouse.move(mx, my);
    await p.clock.runFor(33);
    await viewer.screenshot({ path: `${out}/${String(i).padStart(5, '0')}.png` });
    if (i % 30 === 0) console.log('frame', i);
  }
  await b.close();
})();
