// v12: hash routes, Back through screens and dialogs, autosave and restore, the on-screen Back button.
const L = require('./gtd-lib.js');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const t = await L.open({ width: 1440, height: 900, file: process.env.FILE });
  const p = t.p, hash = () => p.evaluate(() => location.hash), st = () => p.evaluate(() => [location.hash, ui && ui.page, !$('modal').hidden && $('modal').dataset.kind, history.length].join(' '));
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  ok(await hash() === '#/', 'title screen is #/');
  ok(await p.evaluate(() => $('start').hidden === false), 'title screen shows');
  await t.boot('Mabel', 'wayfarer', 1); await p.waitForTimeout(300);
  ok(await hash() === '#/hub', 'a new game starts on #/hub (' + await hash() + ')');
  ok(await p.evaluate(() => $('bBack').disabled), 'on-screen Back is off at the street');
  // street -> market -> bank (via the street)
  await p.evaluate(() => go('market')); await p.waitForTimeout(100);
  ok(await hash() === '#/market', 'market is #/market');
  ok(await p.evaluate(() => !$('bBack').disabled), 'on-screen Back is on in a shop');
  await p.evaluate(() => act('planets', {})); await p.waitForTimeout(100);
  ok(await hash() === '#/market/planets', 'PLANETS pop-up is #/market/planets');
  await p.evaluate(() => V11.ppPick(3)); await p.evaluate(() => V11.ppPick(4)); await p.waitForTimeout(100);
  const len1 = await p.evaluate(() => history.length);
  await p.evaluate(() => V11.ppPick(5)); await p.waitForTimeout(100);
  ok(await p.evaluate(() => history.length) === len1 && await hash() === '#/market/planets', 'redrawing a dialog adds no history');
  await p.goBack(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => $('modal').hidden && ui.page === 'market') && await hash() === '#/market', 'Back closes the pop-up and stays in the market: ' + await st());
  await p.goForward(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !$('modal').hidden && $('modal').dataset.kind === 'planets'), 'Forward reopens it');
  await p.click('#modal [data-act="close"]'); await p.waitForTimeout(200);
  ok(await hash() === '#/market' && await p.evaluate(() => $('modal').hidden), 'Close pops the dialog entry: ' + await st());
  await p.goBack(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => ui.page) === 'hub' && await hash() === '#/hub', 'Back from the market goes to the street: ' + await st());
  // leave via the shop's own button: no duplicate street entries
  await p.evaluate(() => go('bank')); await p.waitForTimeout(100);
  const lenB = await p.evaluate(() => history.length);
  await p.evaluate(() => act('leave', {})); await p.waitForTimeout(250);
  ok(await hash() === '#/hub', '"Back to the street" returns to #/hub');
  await p.evaluate(() => go('yard')); await p.waitForTimeout(150);
  ok(await p.evaluate(() => history.length) <= lenB, 'and pops rather than piling up entries (' + lenB + ' -> ' + await p.evaluate(() => history.length) + ')');
  // dialogs: help, log, quests, ship; each closes with Back
  for (const [a, k] of [['info', 'help'], ['log', 'log'], ['quests', 'quests'], ['ship', 'ship']]) {
    await p.evaluate(a => act(a, {}), a); await p.waitForTimeout(150);
    const h = await hash();
    await p.goBack(); await p.waitForTimeout(200);
    ok(h === '#/yard/' + k && await p.evaluate(() => $('modal').hidden && ui.page === 'yard'), k + ': ' + h + ', Back closes it');
  }
  // the on-screen button
  await p.click('#bBack'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => ui.page) === 'hub', 'on-screen Back steps back to the street');
  // a choice that must be made is not dismissed by Back
  await p.evaluate(() => { S.pending = { kind: 'comp', ci: 0 }; settle(); }); await p.waitForTimeout(150);
  const hc = await hash(); await p.goBack(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !$('modal').hidden) && await hash() === hc, 'Back does not dismiss a rival encounter that needs an answer (' + hc + ')');
  await p.evaluate(() => act('comp-ignore', {})); await p.waitForTimeout(200); await p.evaluate(() => { S.pending = null; });
  await p.evaluate(() => { closeModal(); }); await p.waitForTimeout(150);
  // a mini-game: first Back warns, second quits
  await p.evaluate(() => { go('jobs'); }); await p.waitForTimeout(100);
  await p.evaluate(() => MG.run('debris', r => { window.__mg = r; })); await p.waitForTimeout(250);
  ok(await hash() === '#/jobs/game', 'a mini-game is #/jobs/game');
  await p.goBack(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !$('mg').hidden) && await hash() === '#/jobs/game', 'first Back in a game only warns');
  await p.goBack(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => $('mg').hidden && !!window.__mg), 'second Back quits the game: ' + await st());
  await p.evaluate(() => { closeModal(); go('hub'); }); await p.waitForTimeout(250);
  // the bottom of the stack
  await p.evaluate(() => { while (false); }); 
  const before = await p.evaluate(() => history.length);
  await p.goBack(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => ui.page === 'hub' && /leave/.test($('toast').textContent)), 'Back at the street asks before leaving: ' + await st());
  // autosave and restore on a deep screen
  await p.evaluate(() => { S.credits = 12345; go('market'); act('planets', {}); V11.ppPick(2); }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => !!localStorage.getItem('galactic-trader-save')), 'the game is saved');
  await p.reload(); await p.waitForTimeout(700);
  const back = async () => { await p.evaluate(() => history.back()); await p.waitForTimeout(250); };
  ok(await p.evaluate(() => G && S && S.credits === 12345 && ui.page === 'market' && !$('modal').hidden && $('modal').dataset.kind === 'planets') && await hash() === '#/market/planets', 'reloading on #/market/planets brings the voyage and the pop-up back: ' + await st());
  await back();
  ok(await p.evaluate(() => $('modal').hidden && ui.page === 'market'), 'and Back still works after the reload: ' + await st());
  await back();
  ok(await p.evaluate(() => ui.page === 'hub'), 'all the way to the street: ' + await st());
  // a jump: the old planet's screens are not stepped back into
  await p.evaluate(() => { go('pad'); }); await p.waitForTimeout(100);
  await p.evaluate(() => { const to = (S.loc + 1) % 7; S.ship.fuel = S.ship.fuelMax; ui.dest = to; act('jump', {}); });
  for (let k = 0; k < 60 && !(await p.evaluate(() => $('flight').hidden)); k++) { await p.waitForTimeout(500); await p.evaluate(() => { const b = $('flight').querySelector('button'); if (b) b.click(); }); }
  await p.evaluate(() => { for (let k = 0; k < 6 && !$('modal').hidden; k++) { const b = $('modal').querySelector('[data-act="notice-ok"],[data-act="close"]'); if (b) act(b.dataset.act, b); else closeModal(); } }); await p.waitForTimeout(400);
  const after = await st();
  ok(/#\/hub/.test(after) && await p.evaluate(() => $('flight').hidden), 'after the jump: ' + after);
  await back(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => ui.page === 'hub'), 'Back after a jump stays on the new world: ' + await st());
  // quitting clears the save
  await p.evaluate(() => { act('new', { dataset: { sure: 1 } }); act('new', { dataset: { sure: 1 } }); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !G && !localStorage.getItem('galactic-trader-save')) && await hash() === '#/', 'NEW/QUIT to the title clears the save: ' + await st());
  console.log(t.errs.join('\n') || 'no page errors'); if (t.errs.length) fails++;
  console.log(fails ? fails + ' FAILED' : 'all v12 navigation checks pass');
  await t.close(); process.exit(fails ? 1 : 0);
})();
