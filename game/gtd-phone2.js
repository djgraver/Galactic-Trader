// Phone screenshots of the overlays: title screen (scrolled), warp, a mini-game with touch pads, the pass screen, the end report.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const file = process.argv[2] || 'http://localhost:8765/galactic-trader-12.html', tag = process.argv[3] || 'v12';
  for (const [nm, dev] of [['iph', 'iPhone 13'], ['iphL', 'iPhone 13 landscape']]) {
    const ctx = await b.newContext({ ...devices[dev] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(file); await p.waitForTimeout(500); await p.evaluate(() => localStorage.clear());
    await p.evaluate(() => { const s = $('start'); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(200);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-startend.png` });
    console.log(nm, 'start scroll', await p.evaluate(() => [$('start').scrollHeight, $('start').clientHeight, !!document.querySelector('#start [data-act="start"]') && document.querySelector('#start [data-act="start"]').getBoundingClientRect().bottom <= innerHeight]));
    await p.evaluate(() => { ui.setup.n = 1; startGame(); G.players[0].quests.main.state = 'done'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { S.ship.fuel = S.ship.fuelMax; ui.dest = (S.loc + 2) % 7; act('jump', {}); }); await p.waitForTimeout(1800);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-flight.png` });
    for (let k = 0; k < 40 && !(await p.evaluate(() => $('flight').hidden)); k++) { await p.waitForTimeout(400); await p.evaluate(() => { const b = $('flight').querySelector('button'); if (b) b.click(); }); }
    await p.evaluate(() => { closeModal(); MG.run('traffic', () => {}); }); await p.waitForTimeout(500);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-mgintro.png` });
    await p.evaluate(() => { MG.begin(); }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-mgplay.png` });
    await p.evaluate(() => MG.quit()); await p.waitForTimeout(300);
    await p.evaluate(() => { closeModal(); G.over = { won: true, winner: 0, round: 3 }; S.over = { won: true, turn: 3, why: 'Test.' }; ui.endShown = false; settle(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-end.png` });
    await p.evaluate(() => { closeModal(); G = null; S = null; ui.setup.n = 2; startGame(); }); await p.waitForTimeout(400);
    await p.screenshot({ path: `shots/${tag}-${nm}-o-pass.png` });
    if (errs.length) console.log(errs);
    await ctx.close();
  }
  await b.close();
})();
