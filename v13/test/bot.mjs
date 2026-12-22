/* A competent, unimaginative captain: trades by the known price tables, repairs, pays the crew, works, takes sensible risks. */
import * as G from '../src/core/game.js';
export function playTurn(g, o = {}) {
  const c = G.cap(g), P = G.PLANETS, I = G.ITEMS; let safety = 0;
  if (c.wage.due) { if (!G.payWages(g, c)) { G.withdraw(g, c, c.wage.due); if (!G.payWages(g, c) && c.wage.strike) { sellAll(g, c, true); if (!G.payWages(g, c)) G.plead(g, c); } } }
  if (G.crisisAt(g, c.loc)) { /* sells into a crisis like everyone else */ }
  sellAll(g, c, true);
  if (o.fac && c.visit.offer && c.visit.offer.price < c.credits * 0.3) G.buyFacility(g, c);
  if (o.jobs && !c.visit.worked) { const r = G.rnd(), m = r < 0.15 ? 0 : r < 0.45 ? 1 : r < 0.8 ? 2 : 3; G.jobDone(g, c, m, 'Job'); }
  if (o.quests && G.mainHere(g, c)) { const m = G.chapter(c); for (const ch of m.ch) { if (['steal', 'sell', 'run', 'cut', 'later', 'sit', 'share'].includes(ch.id)) continue; if (G.mainReq(g, c, ch) !== true) continue; const res = ch.game ? (G.chance(0.75) ? G.RI(1, 3) : 0) : ch.fight ? G.chance(0.6) : undefined; G.mainChoose(g, c, ch.id, res); break; } }
  if (o.contracts) for (const q of [...G.board(g, c)]) { if (G.canAccept(g, c, q) !== true || (q.kind === 'bounty' && c.ship.guns < 4)) continue; if (q.kind === 'haul') { if (G.maxBuy(g, c, q.item) < q.qty) continue; G.accept(g, c, q); G.buy(g, c, q.item, q.qty); } else G.accept(g, c, q); }
  if (c.ship.hull < c.ship.hullMax * 0.75) G.repair(g, c, 999);
  if (!c.ship.pods && c.credits > G.podPrice(g, c) * 2) G.buyPod(g, c);
  if (c.stats.jumps > 4) for (const k of ['cargo', 'shield', 'hull', 'guns', 'speed', 'fuel']) while (G.upAvail(g, c, k) && c.credits > Math.max(7000, G.upCost(c, k) * 3)) if (!G.upgrade(g, c, k)) break;
  if (P[c.loc].fuelSold && c.credits > 400) G.refuel(g, c, 999);
  if (o.stock && c.stats.jumps > 3) { const k = g.turn % 7, n = Math.floor(c.credits * 0.1 / g.world.stocks[k].px); if (n > 0) G.buyShares(g, c, k, n); }
  /* pick a destination */
  let best = null; const rt = o.route || 'open';
  for (let d = 0; d < 7; d++) {
    if (d === c.loc || G.canGo(g, c, d, rt) !== true) continue;
    const tax = G.taxInfo(g, c, c.loc).rate, td = P[d].tax * 0.9, bi = I.map(() => 0); let sp = G.free(c), m = c.credits - 60, gain = 0;
    while (sp > 0) { let bm = 0, bk = -1, bc = 0; for (let i = 0; i < G.LEGAL; i++) { const mk = g.world.markets[c.loc][i]; if (bi[i] >= Math.floor(mk.stock)) continue; const bu = G.priceAt(g, c.loc, i, mk.stock - bi[i]) * (1 + tax), tg = g.world.markets[d][i].target, se = I[i].base * P[d].mult[i] * G.crisisMult(g, d, i) * Math.max(0.5, Math.pow((tg + bi[i]) / tg, -0.22)) * (1 - td) * 0.97; if (se - bu > bm && se - bu > 0.06 * bu && bu <= m) { bm = se - bu; bk = i; bc = bu; } } if (bk < 0) break; bi[bk]++; sp--; m -= bc; gain += bm; }
    let s = gain - G.jumpCost(g, c, d, rt) * 10; if (o.quests) { const x = G.chapter(c); if (x && x.where === d && g.turn > 8) s += 0.12 * G.scale(g, c) + 100; } c.quests.active.forEach((q) => { if (q.to === d) s += q.kind === 'haul' ? q.pay * 0.3 : q.pay; });
    if (!best || s > best.s) best = { d, s, bi };
  }
  if (!best) { if (G.stranded(g, c)) { G.depart(g, [2, 3, 4, 6].filter((p) => p !== c.loc).sort((a, b) => G.dist(c.loc, a) - G.dist(c.loc, b))[0], 'open', { tow: true }); return finish(g, o); } const alt = [0, 1, 2, 3, 4, 5, 6].find((d) => G.canGo(g, c, d, 'shear') === true); if (alt === undefined || c.wage.strike) { G.wait(g); G.beginTurn(g); return; } G.depart(g, alt, 'shear'); return finish(g, o); }
  best.bi.forEach((n, i) => { if (n) G.buy(g, c, i, Math.min(n, G.maxBuy(g, c, i))); });
  if (!G.depart(g, best.d, rt)) { G.wait(g); G.beginTurn(g); return; } finish(g, o);
}
export function finish(g, o) {
  const c = G.cap(g);
  while (g.voyage && g.voyage.i < g.voyage.enc.length) {
    const e = G.encounter(g, g.voyage.enc[g.voyage.i++]); if (!e) continue; let bk = 0, bs = -1e9;
    e.ch.forEach((ch, k) => { if (G.reqOf(g, c, ch) !== true) return; let s; const val = (x) => { const f = (x && x.fx) || {}, a = (y) => y ? (y[0] + y[1]) / 2 : 0; return a(f.cr) + a(f.hull) * 0.04 + a(f.fuel) * 0.01 - a(f.cargo) * 5 + (f.gain ? (f.gain[1] + f.gain[2]) / 2 : 0) + (f.rep || 0) * 0.05 - (f.crew || 0) * 0.3 - (f.seize ? 1 : 0); }; if (ch.fight) { const p = o.skill ? 0.85 : G.autoOdds(g, c, ch.fight); s = p > 0.7 ? 0.4 : -1.2; } else if (ch.p) { const p = ch.p(g, c); s = p * val(ch.win) + (1 - p) * val(ch.lose); } else s = val(ch); if (s > bs) { bs = s; bk = k; } });
    const r = G.choose(g, e, bk); let dead = r.dead;
    if (r.fight) { let f = G.autoFight(g, c, r.fight); if (o.skill) { const won = G.chance(0.88); f = { won, hull: Math.max(0, c.ship.hull - (won ? G.R(4, 26) : G.R(20, 50))), kills: r.fight.length }; } dead = G.fightDone(g, r.fight, r.win, f).dead; }
    if (dead) { G.shipLost(g); if (c.out) { const x = G.endTurn(g); if (!g.over) G.beginTurn(g); return; } }
  }
  G.arrive(g); if (!g.over) G.beginTurn(g);
}
export function sellAll(g, c, all) { for (let i = 0; i < G.ITEMS.length; i++) { const h = c.cargo[i]; if (!h.qty) continue; const hold = c.quests.active.filter((q) => q.kind === 'haul' && q.item === i).reduce((a, q) => a + q.qty, 0); const n = h.qty - hold; if (n <= 0) continue; if (G.price(g, c.loc, i) > h.avg * (all ? 0.85 : 1.1)) G.sell(g, c, i, n); } }
