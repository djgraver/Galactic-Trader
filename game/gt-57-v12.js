/* Galactic Trader 12. Part 57: phones, saving, the back button and the offline app.
   1. Phone detection: a touch screen whose short side is at most 600 CSS px gets the phone layout (portrait or landscape).
   2. Autosave: the whole game is kept in localStorage after every action and restored on load.
   3. Hash routing (#/market, #/market/planets): every screen and every dialog is a history entry, Back steps through them.
   4. The service worker (offline app only) with a "tap to update" prompt. */
var V12 = { KEY: 'galactic-trader-save', booted: false };

/* ---------- 1. phones ---------- */
V12.phone = function () {
  var q = /[?&]phone=(1|0)\b/.exec(location.search || ''); if (q) return q[1] === '1';
  var coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  var short = Math.min(screen.width || 9999, screen.height || 9999, Math.max(innerWidth, innerHeight));
  return coarse && short <= 600;
};
fitFrame = function () {
  var f = $('frame'); if (!f) return;
  var w = window.innerWidth, h = window.innerHeight, ph = V12.phone(), land = ph && w > h;
  var fluid = ph || w < 860 || h < 520 || w / h < 1.05, was = f.className;
  f.classList.toggle('fluid', fluid); f.classList.toggle('phone', ph); f.classList.toggle('land', land); f.classList.toggle('port', ph && !land);
  document.documentElement.classList.toggle('phone', ph);
  f.style.setProperty('--k', fluid ? 1 : (Math.min(w / 1440, h / 810)).toFixed(4));
  f.style.setProperty('--vh', h + 'px');
  /* turning the phone changes the layout: redraw the page so scenes are sized for it */
  if (was && was !== f.className && S && G && $('flight').hidden && $('mg').hidden) { clearTimeout(V12.rt); V12.rt = setTimeout(function () { render(); }, 120); }
};
window.addEventListener('orientationchange', function () { setTimeout(fitFrame, 60); });
if (window.visualViewport) visualViewport.addEventListener('resize', function () { fitFrame(); });

/* ---------- 2. saving ---------- */
V12.canStore = (function () { try { var k = '__gt'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })();
V12.save = function () {
  clearTimeout(V12.st); V12.st = null;
  if (!V12.canStore || !G || !S || !$('flight').hidden) return false;
  try {
    var d = { v: 12, at: Date.now(), g: GSAVE.packGame(G), ui: { page: ui.page, dest: ui.dest, seat: S.seat }, mg: MG.sabSeen || null };
    localStorage.setItem(V12.KEY, JSON.stringify(d)); V12.saved = d.at; return true;
  } catch (e) { V12.saveErr = String(e && e.message || e); return false; }
};
V12.later = function () { if (!V12.st) V12.st = setTimeout(V12.save, 350); };
V12.clear = function () { clearTimeout(V12.st); V12.st = null; try { localStorage.removeItem(V12.KEY); } catch (e) {} };
V12.load = function () {
  if (!V12.canStore) return null;
  try { var t = localStorage.getItem(V12.KEY); if (!t) return null; var d = JSON.parse(t); return d && d.v === 12 && d.g ? d : null; } catch (e) { return null; }
};
V12.restore = function (d, route) {
  G = GSAVE.unpackGame(d.g, GT);
  S = GT.active(G) || G.players[d.ui.seat] || G.players[0];
  resetTurnUI(); ui.endShown = false; ui.afterNotice = null;
  var pg = route && route.page && PAGES[route.page] ? route.page : d.ui.page;
  ui.page = PAGES[pg] ? pg : 'hub'; ui.dest = d.ui.dest == null ? null : d.ui.dest;
  if (d.mg) MG.sabSeen = d.mg;
  try { MUSIC.stop(); } catch (e) {}
  $('start').hidden = true; closeModal(); $('pass').hidden = true; $('flight').hidden = true;
  if (G.multi && !G.over) passScreen();
  render();
  if ($('pass').hidden && route && route.modal && NAV.REOPEN[route.modal] && !G.over) NAV.REOPEN[route.modal]();
  settle();
};
/* the first start-screen draw at boot is where a saved voyage comes back */
var v12Start = renderStart;
renderStart = function () {
  if (!V12.booted) {
    V12.booted = true;
    var d = V12.load();
    if (d) {
      try { V12.restore(d, NAV.parse(location.hash)); NAV.init(); return; }
      catch (e) { if (window.console) console.warn('Saved voyage could not be loaded', e); V12.clear(); G = null; S = null; closeModal(); }
    }
    v12Start(); NAV.init(); return;
  }
  v12Start();
};
var v12StartGame = startGame;
startGame = function () { v12StartGame(); if (G) { G.id = G.id || Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); V12.save(); } };
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') V12.save(); });
window.addEventListener('pagehide', function () { V12.save(); });

/* ---------- 3. screens, dialogs and the back button ---------- */
var NAV = { on: !!(window.history && history.replaceState), pending: 0, applying: 0, cur: null, nextKind: null, quitAt: 0, mgAt: 0 };
NAV.ROOTS = { start: 1, hub: 1 };
NAV.parse = function (h) {
  var m = /^#\/?([a-z]*)(?:\/([a-z]+))?/.exec(h || ''); if (!m) return { page: null, modal: null };
  return { page: m[1] || null, modal: m[2] || null };
};
NAV.visit = function () { return G && S ? [G.id || 'g', S.seat, S.turn, G.round].join('.') : 'start'; };
NAV.root = function () { return G && S ? 'hub' : 'start'; };
NAV.kindOf = function () { var m = $('modal'); return m.dataset.kind || 'dialog'; };
/* where the player is right now, as a route; null while a jump is in flight (nothing to go back to mid-warp) */
NAV.route = function () {
  if (!$('flight').hidden) return null;
  if (!G || !S || !$('start').hidden) return 'start';
  var pg = PAGES[ui.page] ? ui.page : 'hub';
  if (!$('pass').hidden) return pg + '/pass';
  if (!$('mg').hidden) return pg + '/game';
  if (!$('modal').hidden) return pg + '/' + NAV.kindOf();
  return pg;
};
NAV.url = function (r) { return '#/' + (r === 'start' ? '' : r); };
NAV.state = function () { var s = null; try { s = history.state; } catch (e) {} return s && s.gt === 12 ? s : null; };
NAV.write = function (how, r, p, d) {
  var st = { gt: 12, r: r, p: p || null, v: NAV.visit(), d: d || 0 };
  try { history[how + 'State'](st, '', NAV.url(r)); NAV.cur = st; } catch (e) { NAV.on = false; }
};
NAV.goBack = function () {
  NAV.pending = 1; clearTimeout(NAV.pt);
  NAV.pt = setTimeout(function () { if (NAV.pending) { NAV.pending = 0; NAV.cur = NAV.state(); NAV.sync(); } }, 700);
  history.back();
};
/* bring the history in line with the screen: push a new screen, pop a closed dialog, never stack a duplicate */
NAV.sync = function () {
  NAV.btn();
  if (!NAV.on || NAV.pending || NAV.applying) return;
  var want = NAV.route(); if (!want) return;
  var cur = NAV.state(), root = NAV.root();
  if (!cur) { NAV.write('replace', want, null, 1); return; }
  if (cur.guard) {
    var gp = want.split('/')[0], chain = [root]; if (gp !== root && PAGES[gp]) chain.push(gp); if (want !== chain[chain.length - 1]) chain.push(want);
    chain.forEach(function (r, k) { NAV.write('push', r, k ? chain[k - 1] : null, k + 1); });
    return;
  }
  if (cur.v !== NAV.visit()) { NAV.write('replace', want, null, cur.d); return; }   /* a new visit: older screens stay behind */
  if (cur.r === want) return;
  var cp = cur.r.split('/')[0], cm = cur.r.split('/')[1], wp = want.split('/')[0], wm = want.split('/')[1];
  if (cur.p && cur.p === want) { NAV.goBack(); return; }                               /* back where we came from: pop, don't push */
  if (cm && wm && cp === wp) { NAV.write('replace', want, cur.p, cur.d); return; }     /* one dialog gave way to another */
  if (cm && cur.p === cp) { NAV.goBack(); return; }                                     /* the dialog closed: pop it, then look again */
  if (cm) { NAV.write('replace', want, cur.p, cur.d); return; }
  /* a dialog always sits on its own page's entry, so Back from it lands on that page */
  if (wm && cp !== wp) { NAV.write('push', wp, cur.r, cur.d + 1); NAV.write('push', want, wp, cur.d + 2); return; }
  NAV.write('push', want, cur.r, cur.d + 1);
};
NAV.schedule = function () { if (!NAV.sch) NAV.sch = setTimeout(function () { NAV.sch = null; NAV.sync(); if (G) V12.later(); }, 0); };
/* dialogs that can be reopened by name (forward, or after a reload) */
NAV.REOPEN = {
  ship: function () { act('ship', {}); }, planets: function () { act('planets', {}); }, quests: function () { act('quests', {}); },
  log: function () { act('log', {}); }, help: function () { act('info', {}); }
};
var NAV_KIND = { ship: 'ship', 'go-ship': 'ship', planets: 'planets', quests: 'quests', log: 'log', info: 'help' };
var v12Open = openModal;
openModal = function (html, wide) {
  var m = $('modal'), wasOpen = !m.hidden, k = NAV.nextKind || (wasOpen ? m.dataset.kind : null) || 'dialog';
  NAV.nextKind = null; v12Open(html, wide); m.dataset.kind = k;
};
var v12Close = closeModal;
closeModal = function () { delete $('modal').dataset.kind; v12Close(); };
var v12End = endModal;
endModal = function (seat) { NAV.nextKind = 'report'; v12End(seat); $('modal').dataset.kind = 'report'; };

/* what Back does to the dialog or game on top. Returns false when it has to stay (a choice must be made, the device is being passed). */
NAV.dismiss = function () {
  if (!$('pass').hidden || !$('flight').hidden) return false;
  if (!$('mg').hidden) {
    if (Date.now() - NAV.mgAt < 2600) { NAV.mgAt = 0; MG.quit(); return true; }
    NAV.mgAt = Date.now(); NAV.say('Press back again to quit the game.'); return false;
  }
  var m = $('modal'); if (m.hidden) return true;
  if (NAV.kindOf() === 'report') { if (G && G.over && G.over.abandoned) { act('unabandon', {}); return true; } NAV.say('Choose Play on, Look around or Play again.'); return false; }
  if (S && S.pending && m.querySelector('[data-act^="comp-"]')) { NAV.say('Choose what to do first.'); return false; }
  var b = m.querySelector('[data-act="notice-ok"]') || m.querySelector('[data-act="close"]') || m.querySelector('[data-act="pwa-later"]');
  if (b) { act(b.dataset.act, b); return true; }
  closeModal(); return true;
};
NAV.say = function (t) { toast(t); var el = $('toast'); if (el) el.classList.add('navtoast'); };
/* the Back key / gesture / button */
window.addEventListener('popstate', function (e) {
  var t = e.state && e.state.gt === 12 ? e.state : null, was = NAV.cur;
  if (NAV.pending) { NAV.pending = 0; clearTimeout(NAV.pt); NAV.cur = t; NAV.sync(); return; }
  NAV.cur = t;
  if (!NAV.on) return;
  var u = NAV.route();
  if (!t) {                                           /* a hand-typed #/route */
    var r = NAV.parse(location.hash);
    if (r.page && G && S && PAGES[r.page] && $('modal').hidden && $('pass').hidden && $('mg').hidden && u) { go(r.page); NAV.write('replace', r.page, was && !was.guard ? was.r : null, was ? was.d + 1 : 1); }
    else NAV.write('replace', u || NAV.root(), null, 1);
    return;
  }
  if (t.guard) { NAV.atGuard(); return; }
  if (u === null) { NAV.block(was); return; }          /* mid-jump */
  if (t.v !== NAV.visit()) { try { history.go(-t.d); } catch (x) {} return; }   /* screens from an earlier visit: skip down to the start of the stack */
  if (t.r === u) return;
  var tp = t.r.split('/')[0], tm = t.r.split('/')[1], um = u.split('/')[1];
  NAV.applying = 1;
  try {
    if (um && !NAV.dismiss()) { NAV.applying = 0; NAV.block(was); return; }
    if ($('modal').hidden && $('mg').hidden && $('pass').hidden) {
      if (tp === 'start' || !PAGES[tp]) { if (ui.page !== 'hub' && G) go('hub'); }
      else if (G && S && tp !== ui.page) go(tp);
      if (tm && NAV.REOPEN[tm] && G && !G.over) NAV.REOPEN[tm]();
    }
  } finally { NAV.applying = 0; }
  /* whatever we could not reach (a one-off dialog that is gone), rewrite the entry to what is on screen */
  var now = NAV.route(); if (now && now !== t.r) { var c = NAV.state(); NAV.write('replace', now, c ? c.p : null, c ? c.d : 1); }
  NAV.btn(); V12.later();
});
/* stay where we are: put back the entry Back just took away */
NAV.block = function (was) { if (was && !was.guard) try { history.pushState(was, '', NAV.url(was.r)); NAV.cur = was; } catch (e) {} };
/* the bottom of the stack: at the street (or the title screen) Back asks once before leaving the app */
NAV.atGuard = function () {
  var u = NAV.route(), root = NAV.root();
  if (u === null || !$('pass').hidden) { NAV.write('push', u || root, null, 1); return; }
  if (u !== root) {
    NAV.applying = 1;
    try { if (!$('mg').hidden || !$('modal').hidden) NAV.dismiss(); if ($('modal').hidden && $('mg').hidden && G && ui.page !== 'hub') go('hub'); } finally { NAV.applying = 0; }
    NAV.write('push', NAV.route() || root, null, 1); NAV.btn(); return;
  }
  NAV.say(G ? 'You are on the street. Press back again to leave Galactic Trader.' : 'Press back again to leave Galactic Trader.');
  NAV.btn();
};
NAV.init = function () {
  var obs = new MutationObserver(NAV.schedule);
  ['modal', 'mg', 'pass', 'start', 'flight'].forEach(function (id) { var el = $(id); if (el) obs.observe(el, { attributes: true, attributeFilter: ['hidden'], childList: id === 'modal' }); });
  obs.observe($('stage'), { childList: true });
  if (!NAV.on) { NAV.btn(); return; }
  var cur = NAV.state(), u = NAV.route() || NAV.root();
  if (cur && !cur.guard) { NAV.write('replace', u, cur.p && cur.p !== u ? cur.p : null, cur.d || 1); }   /* a reload: keep the stack, fix the top */
  else {
    try { history.replaceState({ gt: 12, guard: 1, d: 0 }, '', NAV.url('start')); } catch (e) { NAV.on = false; NAV.btn(); return; }
    NAV.cur = NAV.state(); NAV.sync();
  }
  NAV.btn();
};
/* the on-screen Back button (an iPad home-screen app has no browser Back) */
NAV.canBack = function () { var u = NAV.route(); return !!u && !NAV.ROOTS[u] && $('pass').hidden; };
NAV.btn = function () { var b = $('bBack'); if (b) b.disabled = !NAV.canBack(); };
NAV.back = function () {
  if (!NAV.canBack()) return;
  if (NAV.on && NAV.state() && !NAV.state().guard) { history.back(); return; }
  /* no history API (a sandboxed frame): step back by hand */
  if (!NAV.dismiss()) return;
  if ($('modal').hidden && G && ui.page !== 'hub') go('hub');
};

/* Escape on a notice runs its follow-up, as the OK button does */
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || $('modal').hidden || !$('mg').hidden) return;
  var b = $('modal').querySelector('[data-act="notice-ok"]');
  if (b && !(S && S.pending)) { e.preventDefault(); e.stopImmediatePropagation(); act('notice-ok', b); }
}, true);

/* ---------- 4. the offline app ---------- */
V12.offerUpdate = function (w) { V12.waiting = w; var u = $('upd'); if (u) u.hidden = false; };
V12.pwa = function () {
  if (!window.GT_PWA || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  var sw = navigator.serviceWorker;
  sw.addEventListener('controllerchange', function () { if (!V12.wantReload || V12.reloading) return; V12.reloading = true; location.reload(); });
  sw.register('sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
    V12.reg = reg;
    if (reg.waiting && sw.controller) V12.offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing; if (!w) return;
      w.addEventListener('statechange', function () { if (w.state === 'installed' && sw.controller) V12.offerUpdate(w); });
    });
    /* look for a new version now and then, never in the way of play: the browser fetches sw.js in the background */
    var check = function () { if (navigator.onLine !== false) reg.update().catch(function () {}); };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(function (e) { V12.swErr = String(e && e.message || e); });
};
window.addEventListener('load', function () { setTimeout(V12.pwa, 0); });

/* on a touch screen the game cards also say where the buttons are */
var v12Run = MG.run;
MG.run = function (id, done, opts) {
  var r = v12Run.apply(this, arguments);
  var mg = $('mg'), pads = $('mg-pads'), card = $('mg-card');
  if (mg && !mg.classList.contains('kbonly') && pads && pads.children.length && card) {
    var p = card.querySelector('p'); if (p && !p.querySelector('.touchnote')) p.insertAdjacentHTML('beforeend', ' <b class="touchnote">On a touch screen, use the gold buttons' + ($('frame').classList.contains('land') ? ' either side of the game.' : ' under the game.') + '</b>');
  }
  return r;
};

/* ---------- actions ---------- */
var v12Act = act;
act = function (a, el) {
  if (a === 'navback') { NAV.back(); return; }
  if (a === 'pwa-update') { V12.save(); V12.wantReload = true; $('upd').hidden = true; if (V12.waiting) V12.waiting.postMessage({ type: 'SKIP_WAITING' }); else location.reload(); return; }
  if (a === 'pwa-later') { $('upd').hidden = true; return; }
  if (NAV_KIND[a]) NAV.nextKind = NAV_KIND[a];
  var r = v12Act(a, el);
  NAV.nextKind = null;
  if (a === 'new' && !G) V12.clear();          /* quit to the title screen: the voyage is over */
  NAV.schedule();
  return r;
};

/* ---------- How to play: the v12 notes ---------- */
var v12Info = infoHTML;
infoHTML = function () {
  var x = '<h4>New in version 12</h4><p><b>Your voyage saves itself</b> after every move, on this device, and comes back where you left it when you return. <b>BACK</b> (top left, or your browser\'s or phone\'s Back) closes the window on top or steps back to the previous screen. On a phone the game has its own layout for holding it upright or sideways. ' +
    (window.GT_PWA ? 'This copy is an <b>offline app</b>: once loaded it needs no connection, and you can add it to your home screen. When a new version is out you will be asked before it updates.' : 'The offline app lives at djgraver.github.io/Galactic-Trader and can be installed or added to a home screen.') + '</p>';
  return v12Info().replace('SND turns the beeps on or off.', 'SOUND turns the beeps on or off.').replace(/(<div class="row" style="justify-content:flex-end"><button class="btn" data-act="close">Got it<\/button><\/div>)$/, x + '$1');
};
