// Phone screenshots: every main screen, portrait and landscape, on an emulated iPhone 13 and Pixel 7.
const { chromium, devices } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const file = process.argv[2] || 'http://localhost:8765/galactic-trader-12.html', tag = process.argv[3] || 'v12', only = process.argv[4];
  const PAGES = ['hub', 'market', 'bank', 'yard', 'cantina', 'alley', 'jobs', 'pad', 'exchange', 'office'];
  for (const [nm, dev] of [['iph', 'iPhone 13'], ['iphL', 'iPhone 13 landscape'], ['pix', 'Pixel 7'], ['pixL', 'Pixel 7 landscape']]) {
    if (only && only !== nm) continue;
    const ctx = await b.newContext({ ...devices[dev] });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(file); await p.waitForTimeout(600);
    const info = await p.evaluate(() => ({ w: innerWidth, h: innerHeight, cls: document.getElementById('frame').className, sw: document.documentElement.scrollWidth }));
    console.log(nm, JSON.stringify(info));
    await p.screenshot({ path: 'shots/' + tag + '-' + nm + '-start.png' });
    await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} ui.setup.n = 1; ui.setup.p[0].name = 'Mabel'; startGame(); G.players.forEach(q => { q.quests.main.state = 'done'; }); S.credits = 40000; });
    for (const pg of PAGES) {
      await p.evaluate(pg => { closeModal(); $('toast').hidden = true; ui.page = pg; render(); }, pg); await p.waitForTimeout(pg === 'hub' ? 900 : 350);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (ov > 0) console.log('  overflow on', pg, ov);
      await p.screenshot({ path: 'shots/' + tag + '-' + nm + '-' + pg + '.png' });
    }
    for (const m of ['quests', 'planets', 'ship', 'log']) { await p.evaluate(m => { closeModal(); act(m, {}); }, m); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/' + tag + '-' + nm + '-m-' + m + '.png' }); }
    if (errs.length) console.log('  errors', errs);
    await ctx.close();
  }
  await b.close();
})();
