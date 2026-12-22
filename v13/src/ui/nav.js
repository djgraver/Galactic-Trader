/* Every screen and every dialog is one address and one step of browser history.
   Routes look like  title, new, port, port/market, chart, crossing  and a dialog sits on top as  port/market?ship.
   Redrawing a screen never adds a step, and closing something takes its step away again. */
const KEY = 'gt13-nav';
const here = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'title';
const url = (r) => '#/' + (r === 'title' ? '' : r);
/* Inside another page's frame the address bar and its history belong to that page, so the steps are kept here instead. */
const soft = (() => { try { return window.parent !== window; } catch (e) { return true; } })();
export const nav = { i: 0, stack: [], cb: null, pend: null, hold: null, busy: 0 };
/* a double tap on Back is one step, not two: the second waits until the first has landed */
const step = () => { if (Date.now() - nav.busy < 600) return; nav.busy = Date.now(); if (soft) setTimeout(() => { nav.busy = 0; nav.i--; nav.cb('pop'); }, 0); else history.back(); };
const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(nav.stack)); } catch (e) { /* private window */ } };
const put = (r, how) => { if (!soft) history[how]({ gt13: 1, i: nav.i }, '', url(r)); nav.stack[nav.i] = r; if (how === 'pushState') nav.stack.length = nav.i + 1; keep(); };
export const cur = () => nav.stack[nav.i] || 'title';
export const page = (r = cur()) => r.split('?')[0];
export const modal = (r = cur()) => r.split('?')[1] || '';
export const parent = (r = cur()) => (r.includes('?') ? page(r) : r.includes('/') ? r.slice(0, r.lastIndexOf('/')) : r === 'title' ? null : r === 'port' || r === 'new' ? 'title' : 'port');

export function start(cb) {
  nav.cb = cb; if (soft) { nav.i = 0; nav.stack = ['title']; return; } const st = history.state, r = here(); try { nav.stack = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { nav.stack = []; }
  if (st && st.gt13 && nav.stack[st.i] !== undefined) { nav.i = st.i; nav.stack[nav.i] = r; }
  else { /* arrived cold on a deep address: lay the parents underneath, so Back has somewhere to go */
    const chain = [r]; let p = parent(r); while (p) { chain.unshift(p); p = parent(p); } nav.i = 0; nav.stack = []; put(chain[0], 'replaceState'); for (let k = 1; k < chain.length; k++) { nav.i++; put(chain[k], 'pushState'); }
  }
  keep();
  addEventListener('popstate', (e) => {
    const s = e.state, from = cur(); nav.busy = 0;
    if (s && s.gt13) nav.i = s.i; else { nav.i++; nav.stack.length = nav.i; const t = here(); nav.stack[nav.i] = t; history.replaceState({ gt13: 1, i: nav.i }, '', url(t)); }
    if (nav.pend) { const f = nav.pend; nav.pend = null; f(); return; }
    if (nav.hold) { nav.i++; put(from, 'pushState'); nav.hold(); return; }
    nav.stack[nav.i] = here(); keep(); nav.cb('pop');
  });
}
export function go(r) { if (nav.pend) return; if (r === cur()) return nav.cb('same'); if (nav.i > 0 && nav.stack[nav.i - 1] === r) return back(); nav.i++; put(r, 'pushState'); nav.cb('push'); }
export function swap(r) { if (nav.i > 0 && nav.stack[nav.i - 1] === r) return back(); if (r === cur()) return nav.cb('same'); put(r, 'replaceState'); nav.cb('swap'); }
export function back() { if (nav.pend) return; if (nav.hold) return nav.hold(); if (nav.i > 0) step(); else { const p = parent(); if (p) { put(p, 'replaceState'); nav.cb('swap'); } } }
/* Forget the steps of this visit: after a jump, Back must not walk into the last world. */
export function base(r, depth = 1) {
  const land = () => { if (nav.i < depth) { nav.i++; put(r, 'pushState'); } else put(r, 'replaceState'); nav.cb('base'); };
  if (soft && nav.i > depth) { nav.pend = land; setTimeout(() => { nav.i = depth; nav.pend = null; land(); }, 0); }
  else if (nav.i > depth) { nav.pend = land; const t = nav.i; history.go(depth - nav.i); setTimeout(() => { if (nav.pend === land && nav.i === t) { nav.pend = null; land(); } }, 1500); } else land();
}
export const open = (m) => { const r = page() + '?' + m; if (modal()) { if (modal() === m) return shut(); put(r, 'replaceState'); nav.cb('swap'); } else go(r); };
export const shut = () => { if (modal()) { const p = page(); if (nav.i > 0 && nav.stack[nav.i - 1] === p) back(); else { put(p, 'replaceState'); nav.cb('swap'); } } };
