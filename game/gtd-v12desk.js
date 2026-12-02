const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [nm, o] of [['desk', { viewport: { width: 1920, height: 1080 } }], ['ipadL', devices['iPad Pro 11 landscape']], ['ipadP', devices['iPad Pro 11']]]) {
    const ctx = await b.newContext(o); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8765/galactic-trader-12.html'); await p.waitForTimeout(500);
    await p.evaluate(() => { localStorage.clear(); ui.setup.n = 1; ui.setup.p[0].name = 'Mabel'; startGame(); G.players[0].quests.main.state = 'done'; go('market'); });
    await p.waitForTimeout(800);
    console.log(nm, await p.evaluate(() => [innerWidth, innerHeight, $('frame').className].join(' ')), errs);
    await p.screenshot({ path: 'shots/v12-' + nm + '-market.png' });
    await ctx.close();
  }
  await b.close();
})();
