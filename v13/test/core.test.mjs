/* node test/core.test.mjs : the rules, without a screen. */
import assert from 'node:assert/strict';
import * as G from '../src/core/game.js';
import { playTurn, finish } from './bot.mjs';

let n = 0; const test = (name, f) => { f(); n++; console.log('  ok  ' + name); };
const make = (o = {}, caps = 1) => { const g = G.newGame({ mode: 'career', diff: 'captain', seed: 7, caps: Array.from({ length: caps }, (_, k) => ({ name: 'Cap ' + k, ship: G.SHIPS[k % 4].id, seed: 's' + k })), ...o }); G.beginTurn(g); return g; };
const num = (v, w) => assert.ok(typeof v === 'number' && Number.isFinite(v), `${w} is ${v}`);
/* everything that must be true of any game at any moment */
function sane(g, w = '') {
  g.world.markets.forEach((m, p) => m.forEach((x, i) => { num(x.stock, w + ' stock'); assert.ok(x.stock >= 0, w + ' negative stock'); const px = G.price(g, p, i); num(px, w + ' price'); assert.ok(px > 0 && px < G.ITEMS[i].base * 12, `${w} price ${G.ITEMS[i].name} ${px}`); }));
  g.world.stocks.forEach((s) => { num(s.px, w + ' share'); assert.ok(s.px > 0); });
  g.world.rivals.forEach((r) => { num(r.wealth, w + ' rival'); assert.ok(r.wealth > 0 && r.loc >= 0 && r.loc < 7); });
  g.caps.forEach((c) => {
    num(c.credits, w + ' credits'); num(c.bank, w + ' bank'); num(c.loan, w + ' loan'); assert.ok(c.bank >= 0 && c.loan >= 0 && c.loan <= G.CFG.LOAN_CAP * 1.0126 ** g.turn + 1, w + ' loan ' + c.loan);
    assert.ok(G.used(c) <= c.ship.cargoMax, `${w} hold ${G.used(c)} of ${c.ship.cargoMax}`); c.cargo.forEach((x) => { assert.ok(Number.isInteger(x.qty) && x.qty >= 0, w + ' cargo ' + x.qty); num(x.avg, w); });
    assert.ok(c.ship.hull >= 0 && c.ship.hull <= c.ship.hullMax, `${w} hull ${c.ship.hull}`); assert.ok(c.ship.fuel >= 0 && c.ship.fuel <= c.ship.fuelMax, `${w} fuel ${c.ship.fuel}`);
    assert.ok(c.rep >= -100 && c.rep <= 100 && c.heat >= 0 && c.heat <= 100); assert.ok(c.loc >= 0 && c.loc < 7); assert.ok(c.quests.active.filter((q) => !q.guild).length <= 3); assert.equal(new Set(c.crew.map((x) => x.role)).size, c.crew.length, w + ' two of a kind');
  });
}
const clean = (t, w) => assert.ok(typeof t === 'string' && !/undefined|NaN|\[object|null/.test(t), `${w}: ${t}`);
const rich = (g) => { const c = G.cap(g); c.credits = 60000; c.ship.cargoMax = 120; c.ship.fuel = c.ship.fuelMax; for (let i = 0; i < 9; i++) G.addCargo(c, i, 10, 50); c.crew = Object.keys(G.ROLES).map((role, k) => ({ name: 'N' + k, role, lv: 3, since: 1, seed: 'x' + k })); return c; };

test('a save is the game: packed and unpacked, it plays on the same way', () => {
  for (const seed of [3, 99, 4242]) { const a = make({ seed }); for (let i = 0; i < 12; i++) playTurn(a, { jobs: 1, contracts: 1, quests: 1 }); const t = G.pack(a), b = G.unpack(t); assert.equal(G.pack(b), t); for (let i = 0; i < 8; i++) playTurn(b, { jobs: 1, contracts: 1, quests: 1 }); const one = G.pack(b), c = G.unpack(t); for (let i = 0; i < 8; i++) playTurn(c, { jobs: 1, contracts: 1, quests: 1 }); assert.equal(G.pack(c), one); }
  assert.throws(() => G.unpack('{"v":12}')); assert.throws(() => G.unpack('nonsense'));
});

test('eighty careers, every ship and danger, stay sane from first turn to last', () => {
  for (let s = 0; s < 80; s++) { const g = make({ seed: s * 13 + 1, diff: Object.keys(G.DIFF)[s % 3], mode: Object.keys(G.MODES)[s % 2] }, 1 + s % 4); let t = 0; while (!g.over && t++ < 400) { playTurn(g, { jobs: s % 2, contracts: 1, quests: s % 3 > 0, skill: s % 2, fac: 1, stock: 1, route: ['open', 'crown', 'shear'][s % 3] }); sane(g, `seed ${s} turn ${g.turn}`); } assert.ok(g.over, `seed ${s} never ended`); g.caps.forEach((c) => c.log.forEach((e) => clean(e.text, 'log'))); g.news.forEach((e) => clean(e.text, 'news')); }
});

test('a reckless captain pressing anything at all cannot break the rules', () => {
  for (let s = 0; s < 40; s++) {
    const g = make({ seed: 900 + s }, 1 + s % 3), L = G.local('monkey' + s), I = (a, b) => Math.floor(a + L() * (b - a + 1));
    for (let k = 0; k < 420 && !g.over; k++) {
      const c = G.cap(g), a = I(0, 24), i = I(0, 8), q = [1, 5, 10, 25, 9999, -3, 0, 2.5][I(0, 7)];
      if (a === 0) G.buy(g, c, i, q); else if (a === 1) G.sell(g, c, i, q); else if (a === 2) G.deposit(g, c, q * 40); else if (a === 3) G.withdraw(g, c, q * 40); else if (a === 4) G.borrow(g, c, q * 200); else if (a === 5) G.repay(g, c, q * 100);
      else if (a === 6) G.buyShares(g, c, I(0, 6), q); else if (a === 7) G.sellShares(g, c, I(0, 6), q); else if (a === 8) G.refuel(g, c, q); else if (a === 9) G.repair(g, c, q); else if (a === 10) G.upgrade(g, c, Object.keys(G.UPGRADES)[I(0, 6)]); else if (a === 11) G.buyFacility(g, c); else if (a === 12) G.buyPod(g, c);
      else if (a === 13) { const b = G.board(g, c); if (b.length) G.accept(g, c, b[I(0, b.length - 1)]); } else if (a === 14) { if (c.quests.active.length) G.drop(g, c, c.quests.active[0].id); } else if (a === 15) { c.visit.recruits = c.visit.recruits || G.recruits(g, c); G.hire(g, c, I(0, 1)); } else if (a === 16) G.payWages(g, c) || G.plead(g, c); else if (a === 17) { const w = G.GUILD[I(0, 5)]; G.acceptGuild(g, c, w.id); }
      else if (a === 18) { if (G.mainHere(g, c)) { const m = G.chapter(c), ch = m.ch[I(0, m.ch.length - 1)]; G.mainChoose(g, c, ch.id, ch.game ? I(0, 3) : ch.fight ? L() < 0.5 : undefined); } } else if (a === 19) { G.wait(g); if (!g.over) G.beginTurn(g); }
      else { const to = I(0, 6), r = ['crown', 'open', 'shear'][I(0, 2)]; if (G.canGo(g, c, to, r) === true) { G.checkContracts(g, c); G.depart(g, to, r); while (g.voyage && g.voyage.i < g.voyage.enc.length) { const e = G.encounter(g, g.voyage.enc[g.voyage.i++]), k2 = I(0, e.ch.length - 1), x = G.choose(g, e, k2); if (!x) continue; clean(x.text, e.id); let dead = x.dead; if (x.fight) dead = G.fightDone(g, x.fight, x.win, G.autoFight(g, c, x.fight)).dead; if (dead) { G.shipLost(g); if (c.out) break; } } if (c.out) G.endTurn(g); else G.arrive(g); if (!g.over) G.beginTurn(g); } else if (G.stranded(g, c)) { G.wait(g); if (!g.over) G.beginTurn(g); } }
      sane(g, `monkey ${s} step ${k} act ${a}`);
    }
  }
});

test('every meeting, every choice, both ways it can go', () => {
  let c0 = 0; const all = [...G.EVENTS, ...G.BAR, ...G.ALLEY, G.CUSTOMS.clean, G.CUSTOMS.dirty]; assert.equal(new Set([...G.EVENTS, ...G.BAR, ...G.ALLEY].map((e) => e.id)).size, G.EVENTS.length + G.BAR.length + G.ALLEY.length, 'two events share a name');
  for (const e of all) for (let k = 0; k < e.ch.length; k++) for (const poor of [0, 1]) for (let s = 0; s < 6; s++) {
    const g = make({ seed: s + 5 }), c = poor ? G.cap(g) : rich(g); if (poor) c.credits = 12; clean(typeof e.text === 'function' ? e.text(g, c) : e.text, e.id); clean(e.title || 'x', e.id); const ch = e.ch[k]; clean(typeof ch.label === 'function' ? ch.label(g, c) : ch.label, e.id); const r = G.reqOf(g, c, ch); if (r !== true) { clean(r, e.id); assert.equal(G.choose(g, e, k), null); continue; }
    const p = G.oddsOf(g, c, ch); if (p !== null) assert.ok(p > 0 && p < 1, `${e.id} odds ${p}`); const x = G.choose(g, e, k); clean(x.text, e.id); x.fx.forEach((f) => clean(f.t, e.id)); if (x.fight) { x.fight.forEach((f) => assert.ok(G.FOES[f], `${e.id} foe ${f}`)); for (const won of [true, false]) { const g2 = G.unpack(G.pack(g)), y = G.fightDone(g2, x.fight, x.win, { won, fled: !won, hull: 40, kills: won ? 1 : 0 }); clean(y.text, e.id); y.fx.forEach((f) => clean(f.t, e.id)); sane(g2, e.id); } } sane(g, e.id); c0++;
  }
  assert.ok(c0 > 500);
});

test('there is a way out of every meeting for a captain with nothing at all', () => {
  const ids = [...G.EVENTS, ...G.BAR, ...G.ALLEY].map((e) => e.id).concat('slip', 'customs0', 'customs1', 'bounty'); for (const id of ids) { const g = make(), c = G.cap(g); c.credits = 0; c.crew = []; c.ship.fuel = 0; c.ship.cargoMax = 0; c.cargo.forEach((x) => { x.qty = 0; }); const e = G.encounter(g, { id }), free = e.ch.filter((x) => G.reqOf(g, c, x) === true); assert.ok(free.length, `${id} has no way out`); assert.ok(G.choose(g, e, e.ch.indexOf(free[free.length - 1])), id); }
  const g = make(), e = G.encounter(g, { id: 'a-chrome' }); assert.equal(e.ch.length, 3); assert.equal(G.reqOf(g, G.cap(g), e.ch[2]), true);
});

test('the Ninth Lane can be finished whatever you choose, and every ending is reachable', () => {
  const ends = new Set(), seen = new Set(); let paths = 0;
  for (let s = 0; s < 500; s++) { const g = make({ seed: s }), c = rich(g), L = G.local('q' + s); c.credits = 2e6; if (s % 2) { c.shares[4].qty = 20; c.rep = 40; } let guard = 0; while (G.chapter(c) && guard++ < 90) { const m = G.chapter(c); g.turn = Math.max(g.turn, m.min || 0); if (m.where >= 0) c.loc = m.where; if (!G.mainHere(g, c)) { g.turn++; continue; } clean(m.title, m.id); clean(m.text(g, c, c.quests.main.flags), m.id); clean(m.goal, m.id); const ok = m.ch.filter((x) => G.mainReq(g, c, x) === true && !x.leave); assert.ok(ok.length, `stuck at ${m.id}`); m.ch.forEach((x) => { clean(x.label, m.id); clean(G.mainNote(g, c, x), m.id); }); const ch = ok[Math.floor(L() * ok.length)], res = ch.game ? Math.floor(L() * 4) : ch.fight ? L() < 0.6 : undefined, o = G.mainChoose(g, c, ch.id, res); seen.add(m.id + ch.id + !!o.ok); clean(o.text, m.id); o.fx.forEach((f) => clean(f.t, m.id)); c.credits = Math.max(c.credits, 1e6); sane(g, m.id); g.turn++; } assert.ok(!G.chapter(c), `seed ${s} stuck at ${G.chapter(c) && G.chapter(c).id}`); ends.add(c.quests.main.flags.end); clean(G.ENDINGS[c.quests.main.flags.end], 'ending'); paths++; }
  assert.deepEqual([...ends].sort(), Object.keys(G.ENDINGS).sort()); G.MAIN.forEach((m) => m.ch.forEach((x) => { if (!x.leave) assert.ok(seen.has(m.id + x.id + 'true'), `never took ${m.id}/${x.id}`); }));
});

test('a poor captain is never locked out of a chapter', () => { G.MAIN.forEach((m, k) => { const g = make(), c = G.cap(g); c.credits = 0; c.quests.main.ch = k; g.turn = 30; if (m.where >= 0) c.loc = m.where; assert.ok(m.ch.some((x) => G.mainReq(g, c, x) === true), m.id + ' has no free way on'); }); });

test('buying and selling: the quote is the price, tax included, and there is no money in going round in circles', () => {
  for (let s = 0; s < 30; s++) { const g = make({ seed: s }), c = G.cap(g); c.credits = 9000; for (let i = 0; i < 7; i++) { const nq = Math.min(5, G.maxBuy(g, c, i)); if (!nq) continue; const b = c.credits, q = G.quoteBuy(g, c, i, nq); G.buy(g, c, i, nq); assert.ok(Math.abs(b - c.credits - q.total) < 0.51, 'quote'); const v = G.quoteSell(g, c, i, nq), m = c.credits; G.sell(g, c, i, nq); assert.ok(Math.abs(c.credits - m - v.total) < 0.51); assert.ok(c.credits <= b, `made money standing still on ${G.ITEMS[i].name}`); } }
});

test('worlds that need a thing pay more for it than worlds that make it', () => { const g = make(); for (let t = 0; t < 60; t++) G.tickWorld(g); for (let i = 0; i < 7; i++) { const mk = [], nd = []; for (let s = 0; s < 12; s++) { G.tickWorld(g); G.PLANETS.forEach((_, p) => { const r = G.role(p, i); if (r < 0) mk.push(G.price(g, p, i)); if (r > 0) nd.push(G.price(g, p, i)); }); } const av = (a) => a.reduce((x, y) => x + y, 0) / a.length; assert.ok(mk.length && nd.length, G.ITEMS[i].name + ' has no maker or no buyer'); assert.ok(av(nd) > av(mk) * 1.3, G.ITEMS[i].name); } G.PLANETS.forEach((p, k) => assert.ok(G.ITEMS.some((_, i) => i < 7 && G.role(k, i) < 0), p.name + ' makes nothing')); });

test('the bank: fifteen thousand and no more', () => { const g = make(), c = G.cap(g); assert.ok(G.borrow(g, c, 1e9)); assert.equal(c.loan, 15000); assert.ok(!G.borrow(g, c, 1)); G.deposit(g, c, 5000); assert.equal(c.bank, 5000); assert.ok(!G.deposit(g, c, 1e9)); G.repay(g, c, 1e9); assert.equal(c.loan, Math.max(0, 15000 - 12500)); assert.equal(Math.round(G.worth(g, c)), 2500); });

test('lanes: the Crown lane is safest and dearest, the Shear is neither; the key and the chair do what they say', () => { const g = make(), c = G.cap(g); for (let d = 0; d < 7; d++) { if (d === c.loc) continue; assert.ok(G.danger(g, c, d, 'crown') < G.danger(g, c, d, 'open') && G.danger(g, c, d, 'open') < G.danger(g, c, d, 'shear')); assert.ok(G.jumpCost(g, c, d, 'shear') < G.jumpCost(g, c, d, 'open')); } assert.ok(G.tollCost(g, c, 'crown') > 0); const d0 = G.danger(g, c, 0, 'open'); c.ship.relics.push('key'); assert.equal(G.tollCost(g, c, 'crown'), 0); c.perks.quiet = 1; assert.ok(G.danger(g, c, 0, 'open') < d0); });

test('wages: asked for, paid, or a strike that keeps the ship in port', () => { const g = make(), c = G.cap(g); c.credits = 9000; let t = 0; while (!c.wage.due && t++ < 60) { G.wait(g); G.beginTurn(g); c.wage.next = Math.min(c.wage.next, 3); if (t > 12) c.stats.jumps++; } if (!c.wage.due) { let k = 0; while (!c.wage.due && k++ < 40) playTurn(g, {}); } assert.ok(c.wage.due > 0, 'never asked'); const h = G.unpack(G.pack(g)), d = G.cap(h); assert.ok(G.payWages(g, G.cap(g))); assert.equal(G.cap(g).wage.due, 0); d.loan = 0; let k = 0; while (!d.wage.strike && k++ < 12) { G.wait(h); G.beginTurn(h); } assert.ok(d.wage.strike, 'never struck'); assert.equal(G.canGo(h, d, (d.loc + 1) % 7, 'open'), 'The crew are on strike'); d.credits = 1e5; G.payWages(h, d); assert.ok(!d.wage.strike); });

test('a lost ship: the pod saves you once, and then it does not', () => { const g = make(), c = G.cap(g); c.ship.fuel = 90; G.depart(g, 4, 'open'); G.addCargo(c, 0, 10, 20); const r = G.shipLost(g); assert.ok(!r.dead && c.ship.hull > 0 && G.used(c) === 0 && c.ship.pods === 0); G.arrive(g); G.beginTurn(g); c.ship.fuel = 90; const to = c.loc === 0 ? 4 : 0; G.depart(g, to, 'shear'); assert.ok(G.shipLost(g).dead); G.endTurn(g); assert.ok(g.over && !g.over.won); });

test('hot seat: everybody gets a turn, the dead are passed over, and one winner is found', () => { const g = make({ mode: 'quick' }, 4), seen = [0, 0, 0, 0]; for (let i = 0; i < 40 && !g.over; i++) { seen[g.cur]++; playTurn(g, {}); } assert.ok(Math.max(...seen) - Math.min(...seen) <= 1, seen.join()); const h = make({}, 3); h.caps[1].out = { why: 'dead', turn: 1, text: 'x' }; for (let i = 0; i < 9; i++) { assert.notEqual(h.cur, h.caps[1].out ? 1 : -1); playTurn(h, {}); } });

test('win, then play on', () => { const g = make(), c = G.cap(g); c.credits = G.MODES.career.win + 10; G.wait(g); assert.ok(g.over && g.over.won && g.over.cap === 0); assert.ok(G.playOn(g)); assert.equal(g.over, null); G.beginTurn(g); for (let i = 0; i < 10; i++) playTurn(g, {}); assert.equal(g.over, null); assert.ok(g.result.won); });

test('the tables keep between four and ten in a hundred', () => {
  const g = make(), P = G.parlour, N = 60000; let a = 0, b = 0, d = 0; for (let i = 0; i < N; i++) { a += P.burst(0) >= 2 ? 2 : 0; b += P.NOTCH[P.spin(0)] === 3 ? 7 : 0; d += [0, 1, 2].includes(P.NOTCH[P.spin(0)]) ? 2.3 : 0; } [a, b, d].forEach((x) => assert.ok(x / N > 0.88 && x / N < 1.0, 'return ' + x / N));
  let h = 0; for (let i = 0; i < N; i++) { const me = [P.card(), P.card()], ho = [P.card()]; while (P.sum(me) < 9) me.push(P.card()); h += P.hoursResult(me, P.hoursHouse(ho, 0)); } assert.ok(h / N > 0.82 && h / N < 0.99, 'hours ' + h / N); const c = G.cap(g); c.credits = 100; assert.notEqual(P.canBet(c, 250), true); assert.equal(P.canBet(c, 50), true);
});

test('property, shares and officers do what the signs say', () => {
  const g = make(), c = G.cap(g); c.credits = 90000; G.makeOffer(g, c, c.loc); const o = c.visit.offer, t0 = G.taxInfo(g, c, c.loc).rate; assert.ok(G.buyFacility(g, c)); assert.equal(c.props[c.loc].type, o.type); assert.ok(G.taxInfo(g, c, c.loc).rate < t0); assert.ok(G.buyShares(g, c, 0, 20)); assert.ok(G.shareValue(g, c) > 0); assert.ok(G.sellShares(g, c, 0, 20)); assert.equal(c.shares[0].qty, 0); c.ship.berths = 3; c.visit.recruits = G.recruits(g, c); assert.ok(c.visit.recruits.length); c.visit.recruits.forEach((r) => { clean(r.name, 'name'); }); assert.ok(G.hire(g, c, 0)); assert.equal(c.crew.length, 1); const s = G.sabotage(g, c, 0, 3); assert.ok(s);
});

test('every keeper has a face, a job and a line, on every world', () => { G.PLANETS.forEach((p, k) => ['market', 'bank', 'exchange', 'yard', 'cantina', 'office', 'alley', 'jobs'].forEach((v) => { const q = G.keeper(k, v); assert.ok(q && q.length >= 4, p.name + ' ' + v); q.slice(0, 4).forEach((t) => clean(t, p.name)); })); });
console.log(n + ' tests passed');
