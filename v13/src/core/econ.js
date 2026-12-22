/* State, markets, tax, trading, bank, shares, property and fuel. No DOM, no Three. g is the game, c is a captain. */
import { rnd, R, RI, pick, chance, gauss, clamp, fmt, bindRng, weighted } from './rng.js';
import { CFG, MODES, DIFF, ITEMS, LEGAL, PLANETS, SHIPS, sOf, UPGRADES, FACILITIES, facDef, STOCKS, RIVALS, CRISES, role } from './data.js';

export const VERSION = 13;

/* ---------- state ---------- */
export function newCaptain(name, shipId, seed) {
  const sh = sOf(shipId);
  return {
    name: (name || 'Nameless').trim().slice(0, 20) || 'Nameless', seed: seed || name || 'nameless',
    ship: { id: sh.id, name: sh.name, cargoMax: sh.cargo, speed: sh.speed, fuelMax: sh.fuel, fuel: Math.round(sh.fuel * 0.8), hullMax: sh.hull, hull: sh.hull, guns: sh.guns, shield: 0, berths: sh.berths, handling: sh.handling, secret: sh.secret, pods: 1, lv: { cargo: 0, speed: 0, fuel: 0, hull: 0, guns: 0, shield: 0, cabin: 0 }, relics: [], damage: [] },
    credits: CFG.START, bank: 0, loan: 0, rep: 0, heat: 0, loc: 3,
    cargo: ITEMS.map(() => ({ qty: 0, avg: 0 })), shares: STOCKS.map(() => ({ qty: 0, avg: 0 })), props: {},
    crew: [], wage: { next: RI(6, 12), due: 0, asked: 0, strike: false }, perks: {},
    quests: { main: { ch: 0, flags: {}, hist: [], tried: {} }, active: [], rep: {}, done: 0 },
    visit: null, log: [], out: null, hist: [CFG.START],
    stats: { jumps: 0, bought: ITEMS.map(() => 0), spent: ITEMS.map(() => 0), sold: ITEMS.map(() => 0), earned: ITEMS.map(() => 0), tax: 0, toll: 0, eventGain: 0, eventLoss: 0, interest: 0, interestPaid: 0, fees: 0, props: 0, upgrades: 0, repairs: 0, fuel: 0, jobs: 0, jobPay: 0, medals: [0, 0, 0, 0], contracts: 0, failed: 0, questPay: 0, wages: 0, gamble: 0, fights: 0, kills: 0, fled: 0, lost: 0, crewLost: 0, smuggled: 0, caught: 0, sabotage: 0, tows: 0, pods: 0, shareGain: 0, peak: CFG.START, repPeak: 0, repLow: 0 },
    best: {}
  };
}
export function newGame({ mode = 'career', diff = 'captain', caps, seed }) {
  const g = { v: VERSION, rng: { s: (seed === undefined ? (Math.random() * 2 ** 31) : seed) | 0 }, mode, diff, win: MODES[mode].win, turn: 1, seq: 0, cur: 0, order: [], done: [], result: null, playOn: false, voyage: null, news: [] };
  bindRng(g.rng);
  const n = caps.length, deep = 1 + 0.6 * (n - 1);
  g.world = {
    deep, fuelMult: PLANETS.map(() => 1), crises: [], hush: { level: 0, next: 9, broken: false },
    markets: PLANETS.map((p) => ITEMS.map((it, i) => { const target = it.depth * deep * clamp(Math.pow(1 / p.mult[i], 2.5), 0.4, 3.5); return { target, stock: Math.max(1, Math.round(target * R(0.85, 1.15))), shock: 1, hist: [] }; })),
    stocks: STOCKS.map((k) => ({ px: k.p0 * R(0.92, 1.08), noise: 0, news: 0, flow: 0, drift: 1, hist: [] })),
    rivals: RIVALS.map((r, k) => ({ wealth: CFG.START * R(0.9, 1.15), f: r.f, loc: (k * 2 + 1) % 7, warned: 0, mood: 0, set: 0 }))
  };
  g.world.stocks.forEach((s, k) => { s.base = s.px; for (let i = 0; i < 12; i++) s.hist.push(s.px * R(0.94, 1.06)); s.hist.push(s.px); });
  g.world.markets.forEach((m, p) => m.forEach((mk, i) => { for (let k = 0; k < 8; k++) mk.hist.push(ITEMS[i].base * PLANETS[p].mult[i] * R(0.92, 1.08)); }));
  g.caps = caps.map((x) => newCaptain(x.name, x.ship, x.seed));
  g.caps.forEach((c) => { c.visit = newVisit(); });
  setOrder(g); g.cur = g.order[0];
  return g;
}
export const newVisit = () => ({ worked: false, alley: false, talked: false, offer: null, board: null, recruits: null, night: chance(0.55), fence: false, rumour: false, events: [], gambled: 0, rivalSeen: false });
export const cap = (g) => g.caps[g.cur];
export const alive = (g) => g.caps.filter((c) => !c.out);
export function setOrder(g) { g.order = g.caps.map((c, i) => i).filter((i) => !g.caps[i].out).sort((a, b) => speed(g.caps[b]) - speed(g.caps[a]) || a - b); g.done = []; }

export function log(g, c, text, kind = 'info', amt = 0) { c.log.unshift({ t: g.turn, text, kind, amt }); if (c.log.length > 400) c.log.length = 400; }
export function news(g, text, kind = 'news') { g.news.unshift({ t: g.turn, text, kind }); if (g.news.length > 60) g.news.length = 60; g.caps.forEach((c) => { if (!c.out) log(g, c, text, kind); }); }

/* ---------- worth, ship, crew ---------- */
export const shareValue = (g, c) => c.shares.reduce((a, s, k) => a + s.qty * g.world.stocks[k].px, 0);
export const worth = (g, c) => c.credits + c.bank + shareValue(g, c) - c.loan;
export const scale = (g, c) => clamp(worth(g, c) * 0.05, 150, 6000);
/* How far along the voyage is, 0 to 1. Foes grow with it. */
export const stage = (g, c) => clamp(Math.log(Math.max(1, worth(g, c) / 2500)) / Math.log(60), 0, 1);
export const used = (c) => c.cargo.reduce((a, x) => a + x.qty, 0) + c.quests.active.reduce((a, q) => a + (q.units || 0), 0);
export const free = (c) => c.ship.cargoMax - used(c);
export const officer = (c, r) => { const o = c.crew.find((x) => x.role === r); return o ? o.lv : 0; };
export const speed = (c) => Math.max(0.5, Math.round((c.ship.speed + officer(c, 'navigator') * 0.05 - c.ship.damage.reduce((a, d) => a + d.amt, 0)) * 100) / 100);
export function addRep(c, d) { c.rep = clamp(c.rep + d, -100, 100); c.stats.repPeak = Math.max(c.stats.repPeak, c.rep); c.stats.repLow = Math.min(c.stats.repLow, c.rep); }
export const addHeat = (c, d) => { c.heat = clamp(c.heat + d, 0, 100); };
export const luck = (c) => clamp(c.rep, -50, 100) / 100;
export const RANKS = [[-60, 'Pirate King'], [-30, 'Wanted'], [-10, 'Disreputable'], [10, 'Unknown'], [25, 'Guild Trader'], [50, 'Honoured'], [75, 'Lane Baron'], [101, 'Legend']];
export const rank = (c) => RANKS.find((r) => c.rep < r[0])[1];

/* ---------- prices ---------- */
export function crisisMult(g, p, i) { let m = 1; for (const x of g.world.crises) if (x.p === p) m *= CRISES[x.kind].mult[ITEMS[i].id] || 1; return m; }
export const crisisAt = (g, p) => g.world.crises.find((x) => x.p === p);
export function priceAt(g, p, i, stock) {
  const mk = g.world.markets[p][i], f = clamp(Math.pow(Math.max(stock, 0.5) / mk.target, -CFG.ELASTICITY), 0.5, 2);
  return Math.max(1, ITEMS[i].base * PLANETS[p].mult[i] * f * mk.shock * crisisMult(g, p, i));
}
export const price = (g, p, i) => priceAt(g, p, i, g.world.markets[p][i].stock);
export const facCount = (c) => Object.keys(c.props).length;
export const facOf = (c, id) => Object.values(c.props).filter((x) => x.type === id).length;
export const edge = (c) => Math.min(0.14, facOf(c, 'broker') * facDef('broker').pct) + (c.perks.hero ? 0.02 : 0);
export function taxInfo(g, c, p) {
  const base = PLANETS[p].tax * ((crisisAt(g, p) && CRISES[crisisAt(g, p).kind].tax) || 1);
  const fac = base * Math.min(0.75, facCount(c) * 0.08 + (c.props[p] ? 0.2 : 0));
  const rep = base * (c.rep >= 0 ? c.rep / 100 * 0.4 : c.rep / 50 * 0.25);
  const h = c.shares[STOCKS.findIndex((s) => s.p === p)].qty, share = base * (h >= 100 ? 0.4 : h >= 50 ? 0.3 : h >= 25 ? 0.2 : h >= 10 ? 0.1 : 0);
  const guild = base * (c.perks.guild ? 0.1 : 0);
  return { base, fac, rep, share, guild, rate: Math.max(0.005, base - fac - rep - share - guild) };
}
export function quoteBuy(g, c, i, qty) {
  const p = c.loc, st = g.world.markets[p][i].stock, e = edge(c), n = Math.max(0, Math.min(Math.floor(qty), Math.floor(st)));
  let sub = 0; for (let k = 0; k < n; k++) sub += priceAt(g, p, i, st - k) * (1 - e);
  const rate = ITEMS[i].black ? 0 : taxInfo(g, c, p).rate, tax = sub * rate; return { qty: n, sub, tax, rate, total: sub + tax, avg: n ? sub / n : 0 };
}
export function quoteSell(g, c, i, qty) {
  const p = c.loc, st = g.world.markets[p][i].stock, e = edge(c), n = Math.max(0, Math.min(Math.floor(qty), c.cargo[i].qty));
  let sub = 0; for (let k = 0; k < n; k++) sub += priceAt(g, p, i, st + k) * (1 + e);
  const rate = ITEMS[i].black ? 0 : taxInfo(g, c, p).rate, tax = sub * rate; return { qty: n, sub, tax, rate, total: sub - tax, avg: n ? sub / n : 0 };
}
export function maxBuy(g, c, i) {
  const p = c.loc, st = g.world.markets[p][i].stock, e = edge(c), rate = ITEMS[i].black ? 0 : taxInfo(g, c, p).rate, lim = Math.min(Math.floor(st), free(c));
  let sub = 0, n = 0; for (let k = 0; k < lim; k++) { const x = priceAt(g, p, i, st - k) * (1 - e); if ((sub + x) * (1 + rate) > c.credits) break; sub += x; n++; } return n;
}
export function buy(g, c, i, qty) {
  qty = Math.floor(qty); if (!(qty > 0) || qty > maxBuy(g, c, i)) return null;
  const q = quoteBuy(g, c, i, qty), h = c.cargo[i];
  h.avg = (h.avg * h.qty + q.total) / (h.qty + q.qty); h.qty += q.qty; c.credits -= q.total;
  g.world.markets[c.loc][i].stock -= q.qty; c.stats.bought[i] += q.qty; c.stats.spent[i] += q.total; c.stats.tax += q.tax;
  flow(g, i, q.sub);
  log(g, c, `Bought <b>${q.qty} ${ITEMS[i].name}</b> at ${fmt(q.avg)}c.${q.tax >= 1 ? ` Tax ${fmt(q.tax)}c.` : ''}`, 'loss', -q.total); return q;
}
export function sell(g, c, i, qty) {
  qty = Math.floor(qty); if (!(qty > 0) || qty > c.cargo[i].qty) return null;
  const q = quoteSell(g, c, i, qty), h = c.cargo[i], gain = q.total - h.avg * q.qty;
  h.qty -= q.qty; if (!h.qty) h.avg = 0; c.credits += q.total; g.world.markets[c.loc][i].stock += q.qty;
  c.stats.sold[i] += q.qty; c.stats.earned[i] += q.total; c.stats.tax += q.tax; if (ITEMS[i].black) c.stats.smuggled += q.total;
  log(g, c, `Sold <b>${q.qty} ${ITEMS[i].name}</b> at ${fmt(q.avg)}c, ${gain >= 0 ? `a profit of <b>${fmt(gain)}c</b>` : `a loss of <b>${fmt(-gain)}c</b>`}.`, 'gain', q.total); q.gain = gain; return q;
}
export function addCargo(c, i, n, avg = 0) { const k = Math.min(n, free(c)); if (k > 0) { const h = c.cargo[i]; h.avg = (h.avg * h.qty + avg * k) / (h.qty + k); h.qty += k; } return Math.max(0, k); }
export function takeCargo(c, i, n) { const h = c.cargo[i]; h.qty = Math.max(0, h.qty - n); if (!h.qty) h.avg = 0; }

/* ---------- the turn of the market ---------- */
export function tickMarkets(g) {
  const w = g.world;
  PLANETS.forEach((pl, p) => {
    ITEMS.forEach((it, i) => {
      const mk = w.markets[p][i], r = role(p, i);
      mk.stock = Math.max(1, Math.round(mk.stock + (mk.target - mk.stock) * CFG.REVERT + gauss() * 0.03 * mk.target));
      mk.shock = Math.exp(Math.log(mk.shock) * CFG.SHOCK_KEEP + gauss() * it.vol * CFG.VOL);
      if (r > 0) { if (mk.shock < 0.95) mk.shock = 0.95 + (mk.shock - 0.95) * 0.3; if (!it.black && chance(0.028) && mk.shock < 1.25) { mk.shock *= R(1.3, 1.6); news(g, pick([`Word on the lanes: <b>${pl.name}</b> is paying a fortune for <b>${it.name}</b>.`, `<b>${pl.name}</b> has run dry of <b>${it.name}</b> and will pay almost anything.`]), 'tip'); } }
      if (r < 0) { if (mk.shock > 1.06) mk.shock = 1.06 + (mk.shock - 1.06) * 0.3; if (!it.black && chance(0.04) && mk.shock > 0.8) { mk.shock *= R(0.58, 0.74); news(g, pick([`<b>${pl.name}</b> is drowning in <b>${it.name}</b> and dumping it cheap.`, `A warehouse on <b>${pl.name}</b> is clearing out <b>${it.name}</b> at a steal.`]), 'tip'); } }
      mk.hist.push(Math.round(price(g, p, i) * 10) / 10); if (mk.hist.length > 16) mk.hist.shift();
    });
    w.fuelMult[p] = clamp(Math.exp(Math.log(w.fuelMult[p]) * 0.85 + gauss() * 0.06), 0.8, 1.35);
  });
}
/* Troubles come and go. Never more than three at once, never two on one world. */
export function startCrisis(g, kind, p, turns) {
  const w = g.world; if (crisisAt(g, p)) return null;
  const x = { kind, p, turns: turns || RI(5, 9) }; w.crises.push(x); news(g, CRISES[kind].text.replace('{p}', `<b>${PLANETS[p].name}</b>`), 'crisis'); return x;
}
export function tickCrises(g) {
  const w = g.world;
  w.crises.forEach((x) => x.turns--);
  w.crises.filter((x) => x.turns <= 0).forEach((x) => news(g, x.kind === 'hush' ? `The Hush lifts from <b>${PLANETS[x.p].name}</b>. The bells have started again.` : `The ${CRISES[x.kind].name.toLowerCase()} on <b>${PLANETS[x.p].name}</b> is over.`, 'news'));
  w.crises = w.crises.filter((x) => x.turns > 0);
  if (g.turn > 3 && w.crises.length < 3 && chance(0.24)) {
    const kinds = ['plague', 'famine', 'war', 'strike', 'embargo', 'rush'], ps = PLANETS.map((_, p) => p).filter((p) => !crisisAt(g, p));
    const p = pick(ps), kind = weighted(kinds, (k) => (k === 'plague' && role(p, 2) < 0) || (k === 'famine' && role(p, 0) < 0) || (k === 'embargo' && PLANETS[p].law === 0) ? 0 : 1); startCrisis(g, kind, p);
  }
  /* The Hush creeps in on its own clock until somebody ends it. */
  const h = w.hush;
  if (!h.broken && g.turn >= h.next) {
    h.next = g.turn + RI(8, 11); if (h.level < 5) h.level++;
    if (h.level === 1) news(g, 'Three lane-buoys have stopped ringing. Nobody has gone to look. The old crews call it <b>the Hush</b>, and will not say more.', 'hush');
    else { const ps = PLANETS.map((_, p) => p).filter((p) => !crisisAt(g, p)); if (ps.length) startCrisis(g, 'hush', pick(ps), RI(3, 5)); }
  }
}

/* ---------- shares ---------- */
export function flow(g, i, value) { const k = STOCKS.findIndex((s) => s.item === i); if (k >= 0) g.world.stocks[k].flow = clamp(g.world.stocks[k].flow + value / 200000, -0.3, 0.3); }
const UP = ['{n} strikes a rich new seam and the shares jump.', 'The Crown signs a contract with {n}.', '{n} reports a record quarter and does not say how.', 'A rival of {n} has burned to the ground. No one is suspected.'];
const DN = ['An explosion at {n}. The shares fall faster than the roof did.', 'The chairman of {n} has vanished with the good chairs.', 'Inspectors have been seen entering {n}. They have not been seen leaving.', '{n} admits its figures were "aspirational".'];
export function tickStocks(g) {
  g.world.stocks.forEach((s, k) => {
    const d = STOCKS[k], mk = g.world.markets[d.p][d.item], sig = 0.35 * Math.log(mk.shock * crisisMult(g, d.p, d.item));
    s.drift *= 1 + CFG.STOCK_GROWTH; s.noise = s.noise * 0.6 + gauss() * 0.03; s.flow *= 0.8; s.news *= 0.8;
    if (chance(0.09)) { const up = chance(0.55); s.news += R(0.07, 0.16) * (up ? 1 : -1); news(g, pick(up ? UP : DN).replace('{n}', `<b>${d.name}</b>`) + ` (${d.tick} ${up ? 'up' : 'down'})`, 'stock'); }
    s.px = Math.max(1, s.base * s.drift * Math.exp(sig + s.noise + s.news + s.flow)); s.hist.push(s.px); if (s.hist.length > 40) s.hist.shift();
  });
}
export function buyShares(g, c, k, n) { n = Math.floor(n); const px = g.world.stocks[k].px, t = px * n; if (!(n > 0) || t > c.credits) return null; const h = c.shares[k]; h.avg = (h.avg * h.qty + t) / (h.qty + n); h.qty += n; c.credits -= t; log(g, c, `Bought <b>${n} ${STOCKS[k].tick}</b> at ${fmt(px)}c.`, 'loss', -t); return t; }
export function sellShares(g, c, k, n) { n = Math.floor(n); const h = c.shares[k]; if (!(n > 0) || n > h.qty) return null; const t = g.world.stocks[k].px * n * (1 - CFG.STOCK_FEE_SELL), gain = t - h.avg * n; h.qty -= n; if (!h.qty) h.avg = 0; c.credits += t; c.stats.shareGain += gain; log(g, c, `Sold <b>${n} ${STOCKS[k].tick}</b>, ${gain >= 0 ? 'up' : 'down'} ${fmt(Math.abs(gain))}c.`, 'gain', t); return { total: t, gain }; }

/* ---------- bank ---------- */
export function deposit(g, c, n) { n = Math.floor(n); if (!(n > 0) || n > c.credits) return false; c.credits -= n; c.bank += n; log(g, c, `Banked <b>${fmt(n)}c</b>.`); return true; }
export function withdraw(g, c, n) { n = Math.min(n, c.bank); if (!(n > 0)) return false; c.bank -= n; c.credits += n; log(g, c, `Withdrew <b>${fmt(n)}c</b>.`); return true; }
export function borrow(g, c, n) { n = Math.min(Math.floor(n), CFG.LOAN_CAP - c.loan); if (!(n > 0)) return false; c.loan += n; c.credits += n; log(g, c, `Borrowed <b>${fmt(n)}c</b> at ${(CFG.LOAN * 100).toFixed(2)}% a turn.`); return true; }
export function repay(g, c, n) { n = Math.min(n, c.loan, c.credits); if (!(n > 0)) return false; c.loan -= n; c.credits -= n; if (c.loan < 0.5) c.loan = 0; log(g, c, `Repaid <b>${fmt(n)}c</b>.`); return true; }
export function interest(g, c) {
  const notes = [];
  if (c.bank > 0) { const x = c.bank * CFG.DEPOSIT; c.bank += x; c.stats.interest += x; }
  if (c.loan > 0) { const x = Math.max(1, c.loan * CFG.LOAN); c.loan += x; c.stats.interestPaid += x; }
  const dv = shareValue(g, c) * CFG.STOCK_DIV; if (dv >= 1) { c.credits += dv; c.stats.shareGain += dv; notes.push(`Dividends <b>+${fmt(dv)}c</b>`); log(g, c, `Dividends: <b>+${fmt(dv)}c</b>.`, 'gain', dv); }
  return notes;
}

/* ---------- property ---------- */
export const depotCut = (c) => Math.min(0.5, facOf(c, 'depot') * facDef('depot').pct);
export function facBenefit(g, c, id, p) { const f = facDef(id), S = clamp(worth(g, c), 2500, 150000); return f.kind === 'trade' ? f.pct * S * 0.6 : f.kind === 'fuel' ? f.pct * (150 + S * 0.006) : f.pct * S * PLANETS[p].fac[id]; }
export const facPrice = (g, c, id, p) => Math.max(250, Math.round(CFG.FAC_MULT * facBenefit(g, c, id, p) / CFG.FAC_RETURN / 10) * 10);
export const ownedBy = (g, p) => g.caps.find((c) => !c.out && c.props[p]);
export function makeOffer(g, c, p) { const id = weighted(FACILITIES, (f) => PLANETS[p].fac[f.id]).id; c.visit.offer = { type: id, price: facPrice(g, c, id, p), per: facBenefit(g, c, id, p) }; }
export function buyFacility(g, c) {
  const o = c.visit.offer, p = c.loc; if (!o || ownedBy(g, p) || c.credits < o.price) return false;
  c.credits -= o.price; c.props[p] = { type: o.type, since: g.turn, per: o.per }; c.stats.props++; c.visit.offer = null; addRep(c, 4);
  log(g, c, `Bought the <b>${facDef(o.type).name}</b> on ${PLANETS[p].name}.`, 'loss', -o.price); return true;
}
export function collectFees(g, c) {
  const o = c.props[c.loc]; if (!o) return 0; const t = Math.min(CFG.FEE_CAP, g.turn - o.since); o.since = g.turn;
  if (facDef(o.type).kind !== 'fee' || t <= 0) return 0;
  const per = Math.max(o.per, facBenefit(g, c, o.type, c.loc) * 0.75), inc = Math.round(per * t * R(0.85, 1.15) / 5) * 5; c.credits += inc; c.stats.fees += inc;
  log(g, c, `Your <b>${facDef(o.type).name}</b> hands over ${t} turns of takings: <b>+${fmt(inc)}c</b>.`, 'gain', inc); return inc;
}

/* ---------- fuel, repairs, upgrades, the escape pod ---------- */
export const fuelPrice = (g, c, p) => Math.max(1, Math.round(PLANETS[p].fuel * g.world.fuelMult[p] * (1 - depotCut(c))));
export function refuel(g, c, n) {
  const px = fuelPrice(g, c, c.loc); n = Math.min(Math.floor(n), c.ship.fuelMax - c.ship.fuel, Math.floor(c.credits / px)); if (!PLANETS[c.loc].fuelSold || n <= 0) return 0;
  c.ship.fuel += n; c.credits -= n * px; c.stats.fuel += n * px; log(g, c, `Took on <b>${n} PC</b> of fuel.`, 'loss', -n * px); return n;
}
export const yardOpen = (g, p) => PLANETS[p].upgrades.length > 1 && !(crisisAt(g, p) && CRISES[crisisAt(g, p).kind].yard);
/* Every dock can patch a hull. A real shipyard does it for a third less. */
export const repairPrice = (g, c) => Math.max(3, Math.round(scale(g, c) * 0.012 * (yardOpen(g, c.loc) ? 1 : 1.5) * 10) / 10);
export function repair(g, c, n) { const px = repairPrice(g, c); n = Math.min(Math.ceil(n), c.ship.hullMax - c.ship.hull, Math.floor(c.credits / px)); if (n <= 0) return 0; const t = n * px; c.ship.hull += n; c.credits -= t; c.stats.repairs += t; if (c.ship.hull >= c.ship.hullMax) c.ship.damage = []; log(g, c, `Repaired <b>${n}</b> hull.`, 'loss', -t); return n; }
export const upMax = (k) => UPGRADES[k].max || CFG.UP_MAX;
export const upCost = (c, k) => Math.round(UPGRADES[k].base * Math.pow(UPGRADES[k].grow, c.ship.lv[k]) / 10) * 10;
export const upAvail = (g, c, k) => yardOpen(g, c.loc) && PLANETS[c.loc].upgrades.includes(k) && (k === 'shield' ? c.ship.shield : c.ship.lv[k]) < upMax(k);
export function applyUp(sh, k) { if (k === 'cargo') sh.cargoMax += 8; else if (k === 'speed') sh.speed = Math.round((sh.speed + 0.2) * 100) / 100; else if (k === 'fuel') sh.fuelMax += 25; else if (k === 'hull') { sh.hullMax += 25; sh.hull += 25; } else if (k === 'guns') sh.guns++; else if (k === 'shield') sh.shield = Math.min(3, sh.shield + 1); else if (k === 'cabin') sh.berths++; }
export function upgrade(g, c, k) { const t = upCost(c, k); if (!upAvail(g, c, k) || c.credits < t) return false; c.credits -= t; c.stats.upgrades += t; c.ship.lv[k]++; applyUp(c.ship, k); log(g, c, `Fitted <b>${UPGRADES[k].name}</b> (${UPGRADES[k].label}).`, 'loss', -t); return true; }
export const podPrice = (g, c) => Math.round(Math.max(400, scale(g, c) * 1.2) / 10) * 10;
export function buyPod(g, c) { const t = podPrice(g, c); if (c.ship.pods > 0 || c.credits < t) return false; c.credits -= t; c.ship.pods = 1; log(g, c, 'Fitted a new <b>escape pod</b>.', 'loss', -t); return true; }

/* ---------- rivals ---------- */
export function tickRivals(g) {
  const best = Math.max(CFG.START, ...alive(g).map((c) => worth(g, c)));
  g.world.rivals.forEach((r, k) => {
    const d = RIVALS[k], rate = d.rate * R(0.35, 1.65); let w = r.wealth * (1 + rate); const aim = best * r.f * DIFF[g.diff].race * Math.exp(gauss() * 0.05);
    if (r.set > 0) { r.set--; w = r.wealth; } else if (w < aim) w += (aim - w) * 0.4; else if (w > aim * 1.04) w = r.wealth * (1 + rate * 0.3);
    if (chance(0.06)) w *= R(0.92, 0.97);
    r.wealth = Math.min(w, g.win * 1.25);
    [0.7, 0.85, 0.95].forEach((t, n) => { if (!g.playOn && r.warned <= n && r.wealth >= g.win * t) { r.warned = n + 1; news(g, `<b>${d.name}</b> is past ${t * 100}% of ${fmt(g.win)}c and closing.`, 'rival'); } });
    r.loc = (r.loc + RI(1, 6)) % 7;
  });
}
