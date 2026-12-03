// v12 offline app checks, against a real HTTP server (service workers need http(s) or localhost).
// Usage: node gtd-pwa.js  (serves ../play on a random port from a temp copy, so the update test can change files)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// The site is copied into a temp folder laid out like GitHub Pages (/Galactic-Trader/...), so the update test can change files.
// KEY=root (default) tests the app at the site root; KEY=play tests the /play/ copy.
const KEY = process.env.KEY || 'root', REPO = path.join(__dirname, '..');
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'gtpwa-')), SITE = path.join(ROOT, 'Galactic-Trader');
fs.mkdirSync(path.join(SITE, 'game'), { recursive: true });
for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'icons', 'play', 'README.md']) fs.cpSync(path.join(REPO, f), path.join(SITE, f), { recursive: true });
fs.copyFileSync(path.join(REPO, 'game', 'galactic-trader-11.html'), path.join(SITE, 'game', 'galactic-trader-11.html'));
const APP = KEY === 'root' ? SITE : path.join(SITE, 'play');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.json': 'application/json' };
let hits = [];
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split('?')[0]); hits.push(u);
  let f = path.join(ROOT, u); if (u.endsWith('/')) f = path.join(f, 'index.html');
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end('not found'); return; }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(res => srv.listen(0, res));
  const SITEURL = 'http://localhost:' + srv.address().port + '/Galactic-Trader/', BASE = KEY === 'root' ? SITEURL : SITEURL + 'play/';
  console.log('testing the app at ' + BASE.replace(/localhost:\d+/, 'host'));
  const pre = JSON.parse(/var PRECACHE = (\[[^\]]*\]);/.exec(fs.readFileSync(path.join(APP, 'sw.js'), 'utf8'))[1]);
  const man = JSON.parse(fs.readFileSync(path.join(APP, 'manifest.webmanifest'), 'utf8'));
  ok(man.start_url === './' && man.scope === './' && man.icons.every(i => !/^\/|:\/\//.test(i.src)), 'manifest: start_url and scope are "./", icon paths are relative');
  ok(pre.includes('./') && pre.includes('index.html') && pre.includes('manifest.webmanifest') && man.icons.every(i => pre.includes(i.src)), 'precache list has the start_url, index.html, the manifest and every icon (' + pre.length + ' files)');
  ok(pre.every(p => p === './' || fs.existsSync(path.join(APP, p))), 'every precached file exists (a 404 would fail the install)');
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  const ext = (html.match(/(?:src|href)=["']https?:\/\/[^"']+/g) || []).concat(html.match(/url\(["']?https?:\/\/[^)]+/g) || []).concat(html.match(/@import[^;]+/g) || []);
  ok(ext.length === 0, 'index.html loads nothing from other sites (fonts and art are embedded): ' + (ext.slice(0, 3).join(' ') || 'none'));

  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  hits = [];
  await p.goto(BASE); await p.waitForTimeout(300);
  const reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let k = 0; k < 50 && !navigator.serviceWorker.controller; k++) await new Promise(s => setTimeout(s, 100)); return { state: r.active && r.active.state, scope: r.scope, ctl: !!navigator.serviceWorker.controller }; });
  ok(reg.state === 'activated' && reg.ctl, 'service worker activated and controlling the first load (clients.claim): ' + JSON.stringify(reg));
  const cache = await p.evaluate(async () => { const ks = await caches.keys(); const out = {}; for (const k of ks) out[k] = (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname); return out; });
  const names = Object.keys(cache);
  ok(names.length === 1 && new RegExp('^galactic-trader-' + KEY + '-v12-[0-9a-f]{10}$').test(names[0]), 'one versioned cache: ' + names.join(', '));
  const want = pre.map(x => new URL(x, BASE).pathname);
  ok(want.every(w => cache[names[0]].includes(w)), 'Cache Storage holds every file: ' + cache[names[0]].join(' '));
  ok(await p.evaluate(() => !$('start').hidden), 'title screen shows');

  // play a little: street, market, the PLANETS pop-up
  await p.evaluate(() => { ui.setup.n = 1; ui.setup.p[0].name = 'Mabel'; startGame(); G.players[0].quests.main.state = 'done'; S.credits = 31337; }); await p.waitForTimeout(200);
  await p.click('[data-act="go-market"], .hs[data-k="market"]').catch(() => p.evaluate(() => go('market'))); await p.waitForTimeout(200);
  await p.evaluate(() => { if (ui.page !== 'market') go('market'); }); await p.waitForTimeout(150);
  await p.click('#bar [data-act="planets"]'); await p.waitForTimeout(300);
  ok((await p.evaluate(() => location.hash)) === '#/market/planets', 'deep screen: ' + await p.evaluate(() => location.hash));
  await p.waitForTimeout(500);

  // offline: reload on the deep screen
  await ctx.setOffline(true); hits = [];
  await p.reload(); await p.waitForTimeout(800);
  const deep = await p.evaluate(() => ({ g: !!G, c: S && S.credits, page: ui.page, modal: !$('modal').hidden && $('modal').dataset.kind, hash: location.hash, online: navigator.onLine }));
  ok(deep.g && deep.c === 31337 && deep.page === 'market' && deep.modal === 'planets' && deep.hash === '#/market/planets', 'offline reload on #/market/planets: the app, the voyage and the pop-up all come back ' + JSON.stringify(deep));
  ok(hits.length === 0, 'and nothing at all was asked of the server (' + hits.length + ' requests)');
  await p.evaluate(() => history.back()); await p.waitForTimeout(250);
  ok(await p.evaluate(() => $('modal').hidden && ui.page === 'market' && location.hash === '#/market'), 'Back works offline: ' + await p.evaluate(() => location.hash));
  // a fresh tab, offline, straight to a deep link, and a link to a path that never existed
  const p2 = await ctx.newPage(); await p2.goto(BASE + '#/bank'); await p2.waitForTimeout(800);
  ok(await p2.evaluate(() => !!G && ui.page === 'bank'), 'a new tab offline at #/bank opens the voyage on the bank');
  const p3 = await ctx.newPage(); const r3 = await p3.goto(BASE + 'no/such/page'); await p3.waitForTimeout(600);
  ok(r3 && r3.status() === 200 && await p3.evaluate(() => typeof GT === 'object'), 'any navigation inside the app gets the cached shell, even offline');
  await p2.close(); await p3.close();
  if (KEY === 'root') {
    // the other ways in, offline: /play without its slash, an old frozen build's address, the README
    for (const u of ['play', 'game/galactic-trader-11.html', 'game/galactic-trader-12.html', 'README.md']) {
      const q = await ctx.newPage(); let res;
      try { await q.goto(SITEURL + u); await q.waitForTimeout(500); res = await q.evaluate(() => typeof GT === 'object' && typeof V12 === 'object' && !!G); } catch (e) { res = false; }
      ok(res, 'offline, ' + u + ' opens the cached game with the saved voyage'); await q.close();
    }
  }
  // hard reload: the browser deliberately skips the service worker, so offline this cannot load (true of every site)
  const cdp = await ctx.newCDPSession(p);
  let hard = 'loaded'; try { await cdp.send('Page.reload', { ignoreCache: true }); await p.waitForTimeout(800); hard = await p.evaluate(() => typeof GT === 'object' ? 'loaded' : 'error page'); } catch (e) { hard = 'error: ' + e.message; }
  console.log('note hard reload (Ctrl+Shift+R) while offline: ' + hard);
  await ctx.setOffline(false); await p.goto(BASE + '#/market'); await p.waitForTimeout(600);

  // Slow 3G: the shell comes from the cache, so the first screen should not wait on the network
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 2000, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 });
  const t0 = Date.now(); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.GT && document.getElementById('stage') && (G ? document.getElementById('stage').children.length > 0 : !document.getElementById('start').hidden));
  const warm = Date.now() - t0;
  ok(warm < 2500, 'Slow 3G (2 s latency, 50 KB/s), installed app: first screen in ' + warm + ' ms');
  const ctx2 = await b.newContext(); const q = await ctx2.newPage(); const cdp2 = await ctx2.newCDPSession(q);
  await cdp2.send('Network.enable'); await cdp2.send('Network.emulateNetworkConditions', { offline: false, latency: 2000, downloadThroughput: 50 * 1024, uploadThroughput: 50 * 1024 });
  const t1 = Date.now(); await q.goto(BASE, { timeout: 120000 }); const cold = Date.now() - t1;
  console.log('note the very first visit on Slow 3G (nothing cached yet) takes ' + Math.round(cold / 1000) + ' s for the ' + Math.round(fs.statSync(path.join(APP, 'index.html')).size / 1024) + ' KB app');
  await ctx2.close();
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  // a new version: the page offers "tap to update", the game survives the swap
  const v0 = names[0];
  fs.writeFileSync(path.join(APP, 'sw.js'), fs.readFileSync(path.join(APP, 'sw.js'), 'utf8').replace(/var VERSION = '[^']+'/, "var VERSION = 'v12-testupdate0'"));
  await p.evaluate(() => { S.credits = 42424; V12.save(); });
  await p.evaluate(() => V12.reg.update());
  await p.waitForFunction(() => !$('upd').hidden, null, { timeout: 15000 }).catch(() => {});
  ok(await p.evaluate(() => !$('upd').hidden), 'a new version shows the "Tap to update" prompt (and waits for the player)');
  ok(await p.evaluate(() => S.credits === 42424 && !!G), 'nothing reloads by itself');
  await Promise.all([p.waitForEvent('load', { timeout: 15000 }).catch(() => {}), p.click('#upd [data-act="pwa-update"]')]); await p.waitForTimeout(1200);
  const after = await p.evaluate(async () => ({ ks: await caches.keys(), c: S && S.credits, page: ui.page }));
  ok(after.ks.length === 1 && after.ks[0] === 'galactic-trader-' + KEY + '-v12-testupdate0' && after.c === 42424, 'tap to update: new version running, old cache deleted, voyage kept ' + JSON.stringify(after));
  if (KEY === 'root') {
    // both copies on one site: visiting /play/ installs its own worker, and neither clears the other's cache
    await p.goto(SITEURL + 'play/'); await p.waitForTimeout(300);
    await p.evaluate(async () => { await navigator.serviceWorker.ready; for (let k = 0; k < 50 && !navigator.serviceWorker.controller; k++) await new Promise(s => setTimeout(s, 100)); });
    await p.goto(SITEURL); await p.waitForTimeout(500);
    const ks = await p.evaluate(() => caches.keys());
    ok(ks.length === 2 && ks.some(k => /^galactic-trader-root-/.test(k)) && ks.some(k => /^galactic-trader-play-/.test(k)), 'the root app and the /play/ copy keep separate caches: ' + ks.join(', '));
    // a cache left by the first v12 release (no app key) is tidied by the /play/ worker only
    await p.evaluate(() => caches.open('galactic-trader-v12-0000000000'));
    fs.writeFileSync(path.join(SITE, 'play', 'sw.js'), fs.readFileSync(path.join(SITE, 'play', 'sw.js'), 'utf8').replace(/var VERSION = '[^']+'/, "var VERSION = 'v12-playupdate0'"));
    await p.goto(SITEURL + 'play/'); await p.waitForTimeout(300);
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); for (let k = 0; k < 50 && !r.waiting; k++) await new Promise(s => setTimeout(s, 100)); for (let k = 0; k < 50 && r.installing; k++) await new Promise(s => setTimeout(s, 100)); if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' }); for (let k = 0; k < 60 && (await caches.keys()).includes('galactic-trader-v12-0000000000'); k++) await new Promise(s => setTimeout(s, 100)); });
    const ks2 = await p.evaluate(() => caches.keys());
    ok(!ks2.includes('galactic-trader-v12-0000000000') && ks2.some(k => /^galactic-trader-root-/.test(k)), 'an old unkeyed cache is cleared, the root cache is untouched: ' + ks2.join(', '));
  }
  console.log(errs.join('\n') || 'no page errors'); if (errs.length) fails++;
  await b.close(); srv.close(); fs.rmSync(ROOT, { recursive: true, force: true });
  console.log(fails ? fails + ' FAILED' : 'all offline-app checks pass'); process.exit(fails ? 1 : 0);
})();
