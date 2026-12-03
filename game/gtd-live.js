const { chromium, devices } = require('playwright');
(async () => {
  const px = process.env.HTTPS_PROXY || process.env.https_proxy;
  const b = await chromium.launch({ proxy: px ? { server: px } : undefined, args: ['--ignore-certificate-errors'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], ignoreHTTPSErrors: true }); const p = await ctx.newPage();
  const B = 'https://djgraver.github.io/Galactic-Trader/';
  await p.goto(B + 'play/', { timeout: 60000 });
  console.log('online', JSON.stringify(await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let k = 0; k < 80 && !navigator.serviceWorker.controller; k++) await new Promise(s => setTimeout(s, 100)); const ks = await caches.keys(); return { st: r.active.state, ctl: !!navigator.serviceWorker.controller, ks }; })));
  await ctx.setOffline(true);
  for (const u of ['play/', 'play/#/hub', 'play/index.html', 'play', 'game/galactic-trader-12.html', '']) {
    const q = await ctx.newPage(); let res = 'loaded';
    try { await q.goto(B + u, { timeout: 15000 }); await q.waitForTimeout(500); res = await q.evaluate(() => typeof GT === 'object' ? 'GAME LOADS' : 'other page'); } catch (e) { res = 'FAILS (' + e.message.split('\n')[0].slice(0, 60) + ')'; }
    console.log('offline /Galactic-Trader/' + u + ' -> ' + res); await q.close();
  }
  await b.close();
})().catch(e => console.log('could not test live:', e.message.split('\n')[0]));
