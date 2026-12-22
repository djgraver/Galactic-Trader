/* What happens between one screen and the next: turns ending, captains changing, ships lost. */
import { app, nav, snd, G, save, toast } from './app.js';

/* r comes from the engine: {pass} or {over} */
export function afterTurn(r) {
  app.enc = null; app.story = null; app.dest = null; app.stale = true; const g = app.g;
  if (r.over || g.over) { save(); snd.sfx(g.over && g.over.won ? 'medal' : 'sad'); return nav.base('end'); }
  g.hand = !!r.pass && g.caps.length > 1; save(); nav.base(g.hand ? 'pass' : 'port');
}
export function startTurn() {
  const g = app.g, c = G.cap(g), n = G.beginTurn(g); if (!n) return false; c.visit.notes = n; app.landed = true;
  if (n.some((x) => x.k === 'bad')) snd.sfx('alert'); else if (n.some((x) => x.k === 'good')) snd.sfx('coin'); if (g.over) return true; save(); return true;
}
export function endTurn() { const g = app.g, c = G.cap(g), t = g.turn; snd.sfx('dawn'); const r = G.wait(g); G.log(g, c, 'A day in port.', 'info'); if (!r.over && !r.pass) toast(`A day passes. Turn ${t + 1}.`, 'info', 2200); afterTurn(r); }
export function sail(to, route, opts) { const g = app.g, v = G.depart(g, to, route, opts); if (!v) { toast('The ship is not going anywhere.', 'bad'); return; } app.enc = null; save(); snd.sfx('launch'); nav.base('crossing'); }
/* contracts are checked after buying, since the cargo may be wanted right here */
export function contracts() { const g = app.g, c = G.cap(g); G.checkContracts(g, c).forEach((x) => { toast(x.t, x.k, 5200); snd.sfx(x.k === 'good' ? 'good' : 'sad'); }); }
