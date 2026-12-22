/* Crossing between worlds: route odds, encounters, effects, fights, death, and the turn that follows. */
import { rnd, R, RI, pick, chance, clamp, fmt, weighted } from './rng.js';
import { CFG, DIFF, ITEMS, LEGAL, PLANETS, ROUTES, CRISES, FOES, STOCKS, RIVALS, iOf } from './data.js';
import { cap, alive, log, news, worth, scale, stage, free, used, officer, speed, addRep, addHeat, crisisAt, newVisit, tickMarkets, tickCrises, tickStocks, tickRivals, interest, collectFees, makeOffer, ownedBy, setOrder, addCargo, takeCargo, price } from './econ.js';
import { crewRisk, tickWages, promote } from './people.js';
import { EVENTS, CUSTOMS, BAR, ALLEY, contraband } from './events.js';
import { checkContracts, mainHere } from './quests.js';

/* ---------- the chart ---------- */
export const dist = (a, b) => Math.hypot(PLANETS[a].x - PLANETS[b].x, PLANETS[a].y - PLANETS[b].y);
export const routeOf = (id) => ROUTES.find((r) => r.id === id);
export const jumpCost = (g, c, to, route = 'open') => Math.max(1, Math.ceil(dist(c.loc, to) * CFG.FUEL_K / Math.sqrt(speed(c)) * routeOf(route).fuel * (1 - officer(c, 'engineer') * 0.04)));
export const tollCost = (g, c, route) => routeOf(route).toll && !c.ship.relics.includes('key') ? Math.round((40 + scale(g, c) * routeOf(route).toll) / 5) * 5 : 0;
/* The chance that a bad thing finds you, after speed, shields and the navigator have had their say. */
export const slip = (c) => clamp((speed(c) - 0.9) * 0.2, 0, 0.3) + [0, 0.15, 0.28, 0.4][c.ship.shield];
export function danger(g, c, to, route) {
  const r = routeOf(route), x = crisisAt(g, to), quiet = !!c.perks.quiet, h = g.world.hush.broken || quiet ? 0 : g.world.hush.level;
  return clamp((r.danger + (x && !(quiet && x.kind === 'hush') ? CRISES[x.kind].danger * (route === 'crown' ? 0.4 : 1) : 0) + h * 0.02) * DIFF[g.diff].danger * (1 - officer(c, 'navigator') * 0.08) * (quiet ? 0.7 : 1), 0.03, 0.96);
}
export const scanRisk = (g, c, to, route) => clamp((routeOf(route).scan + PLANETS[to].law * 0.05) * (1 + c.heat / 60), 0, 0.85);
export const minCost = (g, c) => Math.min(...PLANETS.map((_, p) => p === c.loc ? 1e9 : jumpCost(g, c, p, 'shear')));
export const stranded = (g, c) => c.ship.fuel < minCost(g, c);
export function canGo(g, c, to, route) {
  if (c.wage.strike) return 'The crew are on strike'; if (to === c.loc) return 'You are here';
  if (c.ship.fuel < jumpCost(g, c, to, route)) return 'Not enough fuel'; if (c.credits < tollCost(g, c, route)) return 'You cannot pay the toll'; return true;
}

/* ---------- setting out ---------- */
function drawEvent(g, c, route, want, not) {
  const h = g.world.hush.broken ? 0 : g.world.hush.level, r = route[0], st = stage(g, c);
  const pool = EVENTS.filter((e) => e.r.includes(r) && !not.includes(e.id) && (!e.hush || h >= e.hush) && (!e.min || st >= e.min) && (!e.when || e.when(g, c)) && (want === undefined || !!e.bad === want));
  const seen = c.seen || (c.seen = []);
  const e = weighted(pool, (x) => (x.w || 1) * (x.bad ? (r === 's' ? 2.1 : 1.55) : 1) * (seen.includes(x.id) ? 0.12 : 1) * (x.hush ? 0.6 + h * 0.3 : 1) * (r === 's' && x.r === 's' ? 2 : 1)); seen.push(e.id); if (seen.length > 14) seen.shift(); return e;
}
export function depart(g, to, route, opts = {}) {
  const c = cap(g); if (!opts.tow && canGo(g, c, to, route) !== true) return null;
  const from = c.loc, fuel = opts.tow ? 0 : jumpCost(g, c, to, route), toll = opts.tow ? 0 : tollCost(g, c, route);
  c.ship.fuel -= fuel; c.credits -= toll; c.stats.toll += toll; c.stats.jumps++;
  const v = g.voyage = { from, to, route, tow: !!opts.tow, enc: [], i: 0, fuel };
  if (opts.tow) { c.credits -= CFG.TOW; c.stats.tows++; settle(c); log(g, c, `A tug drags you out of <b>${PLANETS[from].name}</b> on a chain. <b>-${CFG.TOW}c</b>.`, 'loss', -CFG.TOW); return v; }
  log(g, c, `Departed <b>${PLANETS[from].name}</b> for <b>${PLANETS[to].name}</b> by ${routeOf(route).name}. ${fuel} PC burned${toll ? `, ${fmt(toll)}c toll` : ''}.`);
  const bounty = c.quests.active.find((q) => q.kind === 'bounty' && q.to === to && !q.met);
  if (bounty) { bounty.met = true; v.enc.push({ id: 'bounty', q: bounty.id }); }
  if (chance(scanRisk(g, c, to, route))) v.enc.push({ id: contraband(c) > 0 ? 'customs1' : 'customs0' });
  const used = [], n = chance(danger(g, c, to, route)) ? (chance({ shear: 0.45, open: 0.12 }[route] || 0) ? 2 : 1) : 0;
  for (let k = 0; k < n; k++) {
    const e = drawEvent(g, c, route, undefined, used); used.push(e.id);
    if (e.bad && chance(slip(c))) v.enc.push({ id: 'slip', of: e.id }); else v.enc.push({ id: e.id });
  }
  return v;
}
const SLIPS = ['Something lunged out of the dark at you. By then you were somewhere else.', 'Shot broke on the shield like rain on a lamp. They did not try twice.', 'Your lookout saw them first. You were a spark on the horizon before they had their boilers up.', 'They came alongside, saw the guns, the shield and the speed, and remembered another appointment.'];
/* Nobody is ever stuck in a meeting: if every answer asks for something, there is one more that asks for nothing */
const wayOut = (e) => !e || e.ch.some((x) => !x.req) ? e : { ...e, ch: [...e.ch, { label: 'Walk away', t: 'You wish them a good evening, and mean it.' }] };
export function encounter(g, ref) {
  if (!ref) return null;
  if (ref.id === 'slip') return { id: 'slip', title: 'Trouble, Briefly', text: pick(SLIPS), ch: [{ label: 'Carry on', t: '' }], small: true };
  if (ref.id === 'bounty') { const q = cap(g).quests.active.find((x) => x.id === ref.q); return { id: 'bounty', foe: 'hunter', title: q ? q.name : 'The Mark', text: `There is the ship on the poster, taking on stolen coal behind a dead moon. ${q ? q.name : 'The mark'} has not seen you yet.`, ch: [{ label: 'Run out the guns', fight: ['gunship', 'cutter'], t: 'You come in out of the light of the moon.', win: { fx: { bounty: ref.q }, t: 'You take the nameplate off the wreck. That is what they pay on.' } }, { label: 'Let this one go', t: 'You have a hold to think of. The poster stays in your pocket.' }] }; }
  if (ref.id === 'customs0') return CUSTOMS.clean; if (ref.id === 'customs1') return contraband(cap(g)) > 0 ? CUSTOMS.dirty : CUSTOMS.clean;
  return wayOut(EVENTS.find((e) => e.id === ref.id) || BAR.find((e) => e.id === ref.id) || ALLEY.find((e) => e.id === ref.id));
}

/* ---------- effects ---------- */
/* cr: credits in multiples of the stage scale. fuel. hull: points at stage one (they grow a little). cargo: share of the hold lost. gain: [item, lo, hi] in scale worth.
   take: [item, n]. rep, heat, warp: [loss, turns], crew: how many are put at risk, seize: contraband taken, stock: [tick, dir], rival: [k, help|rob], train, secret, bounty. */
export function settle(c) { if (c.credits < 0 && c.bank > 0) { const x = Math.min(c.bank, -c.credits); c.bank -= x; c.credits += x; } }
export function applyFx(g, c, fx) {
  const S = scale(g, c), out = []; if (!fx) return out; const put = (t, k) => out.push({ t, k });
  if (fx.cr) { const q = R(Math.min(...fx.cr), Math.max(...fx.cr)), v = Math.round(S * q * (q > 0 && g.voyage ? 0.8 : 1) / 5) * 5; c.credits += v; if (v >= 0) c.stats.eventGain += v; else c.stats.eventLoss -= v; settle(c); put(`${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))}c`, v >= 0 ? 'good' : 'bad'); }
  if (fx.take) { takeCargo(c, iOf(fx.take[0]), fx.take[1]); put(`−${fx.take[1]} ${ITEMS[iOf(fx.take[0])].name}`, 'bad'); }
  if (fx.fuel) { const v = Math.round(R(Math.min(...fx.fuel), Math.max(...fx.fuel))), b = c.ship.fuel; c.ship.fuel = clamp(b + v, 0, c.ship.fuelMax); put(`${c.ship.fuel >= b ? '+' : '−'}${Math.abs(c.ship.fuel - b)} PC fuel`, v >= 0 ? 'good' : 'bad'); }
  if (fx.hull) { const v = Math.round(R(Math.min(...fx.hull), Math.max(...fx.hull)) * (fx.hull[0] < 0 ? DIFF[g.diff].hurt * (1 - c.ship.shield * 0.12) * (1.5 + stage(g, c) * 1.1) : 1)), b = c.ship.hull; c.ship.hull = clamp(b + v, 0, c.ship.hullMax); put(`${v >= 0 ? '+' : '−'}${Math.abs(c.ship.hull - b)} hull`, v >= 0 ? 'good' : 'bad'); }
  if (fx.warp) { c.ship.damage.push({ amt: fx.warp[0], turns: fx.warp[1] }); put(`−${fx.warp[0]} warp for ${fx.warp[1]} turns`, 'bad'); }
  if (fx.cargo) {
    const tot = c.cargo.reduce((a, x) => a + x.qty, 0); let n = tot ? Math.max(1, Math.ceil(tot * Math.min(0.85, R(...fx.cargo) * (0.65 + DIFF[g.diff].dmg * 0.6)))) : 0; const lost = {};
    while (n-- > 0) { const i = weighted(ITEMS.map((_, k) => k), (k) => c.cargo[k].qty); takeCargo(c, i, 1); lost[i] = (lost[i] || 0) + 1; }
    const t = Object.keys(lost).map((i) => `−${lost[i]} ${ITEMS[i].name}`); if (t.length) t.forEach((x) => put(x, 'bad')); else put('The hold was empty', 'info');
  }
  if (fx.gain) { const i = fx.gain[0] === 'any' ? RI(0, 4) : iOf(fx.gain[0]), want = Math.max(1, Math.round(S * R(fx.gain[1], fx.gain[2]) / ITEMS[i].base)), got = addCargo(c, i, Math.min(want, 40), 0); put(got ? `+${got} ${ITEMS[i].name}` : `No room for the ${ITEMS[i].name}`, got ? 'good' : 'info'); }
  if (fx.seize) { let n = 0; c.cargo.forEach((x, i) => { if (ITEMS[i].black) { n += x.qty; x.qty = 0; x.avg = 0; } }); put(`${n} crates seized`, 'bad'); }
  if (fx.caught) c.stats.caught++;
  if (fx.rep) { addRep(c, fx.rep); put(`${fx.rep > 0 ? '+' : '−'}${Math.abs(fx.rep)} reputation`, fx.rep > 0 ? 'good' : 'bad'); }
  if (fx.heat) { const b = c.heat; addHeat(c, fx.heat); if (Math.round(c.heat - b)) put(`${c.heat >= b ? '+' : '−'}${Math.abs(Math.round(c.heat - b))} heat`, fx.heat > 0 ? 'bad' : 'good'); }
  if (fx.crew && chance(fx.crew * 0.4)) { const x = crewRisk(g, c); if (x) put(x.saved ? `${x.saved.name} is hurt, and lives` : `${x.lost.name} is dead`, x.saved ? 'info' : 'bad'); }
  if (fx.stock) { const k = STOCKS.findIndex((s) => s.tick === fx.stock[0]); g.world.stocks[k].news += 0.14 * fx.stock[1]; put(`${fx.stock[0]} shares will ${fx.stock[1] > 0 ? 'rise' : 'fall'} next turn`, 'good'); }
  if (fx.rival) { const r = g.world.rivals[fx.rival[0]]; if (fx.rival[1] === 'help') { r.f = Math.max(0.7, r.f - 0.05); r.mood += 2; put('Orro will race you less hard', 'good'); } else { r.wealth *= 0.93; r.mood -= 2; put('Orro falls behind', 'info'); } }
  if (fx.train) { const x = c.crew.filter((y) => y.lv < 3); if (x.length) { const y = pick(x); y.lv++; put(`${y.name} is now skill ${y.lv}`, 'good'); } }
  if (fx.secret) { c.ship.secret = Math.min(0.85, c.ship.secret + fx.secret); put('Your false floors are harder to find', 'good'); }
  if (fx.bounty) { const q = c.quests.active.find((x) => x.id === fx.bounty); if (q) q.ready = true; }
  return out;
}
export const reqOf = (g, c, ch) => { if (!ch.req) return true; const r = ch.req(g, c); return r === true || r === undefined ? true : r || 'Not possible'; };
export const oddsOf = (g, c, ch) => ch.p ? ch.p(g, c) : null;

/* Takes a choice. Returns {text, fx:[{t,k}], fight} and applies everything except the fight, which the caller runs and hands back to fightDone. */
export function choose(g, enc, k) {
  const c = cap(g), ch = enc.ch[k]; if (!ch || reqOf(g, c, ch) !== true) return null;
  if (ch.fight) return { text: ch.t, fight: ch.fight, win: ch.win || {}, fx: [] };
  let res = ch, won = null; if (ch.p) { won = chance(ch.p(g, c)); res = won ? ch.win : ch.lose; }
  const fx = applyFx(g, c, res.fx), text = res.t || '';
  if (enc.title && !enc.small) log(g, c, `<b>${enc.title}.</b> ${text} ${fx.map((f) => f.t).join(', ')}`, fx.some((f) => f.k === 'bad') ? 'loss' : fx.length ? 'gain' : 'event');
  return { text, fx, won, dead: c.ship.hull <= 0 };
}

/* ---------- fights ---------- */
export function foeStats(g, c, kind) { const f = FOES[kind], s = stage(g, c), d = DIFF[g.diff].dmg; return { kind, name: f.name, hp: Math.round(f.hp * (1 + s * 1.7)), dmg: f.dmg * (1 + s * 0.9) * d, ai: f.ai }; }
export const gunPower = (c) => (5 + c.ship.guns * 2.2) * (1 + officer(c, 'gunner') * 0.12);
/* How the crew would do without you: the chance shown on the "leave it to the crew" button. */
export function autoOdds(g, c, foes) {
  const th = foes.reduce((a, k) => { const f = foeStats(g, c, k); return a + f.hp * 0.55 + f.dmg * 4; }, 0), us = gunPower(c) * 9 + c.ship.hull * 0.7 + c.ship.shield * 45 + officer(c, 'gunner') * 25;
  return clamp(us / (us + th * 1.15), 0.08, 0.93);
}
export function autoFight(g, c, foes) {
  const p = autoOdds(g, c, foes), won = chance(p), hurt = Math.round(R(0.12, 0.34) * (1.6 - p) * (won ? 1 : 1.9) * c.ship.hullMax * DIFF[g.diff].hurt);
  return { won, fled: !won, hull: Math.max(won ? 1 : 0, c.ship.hull - hurt), kills: won ? foes.length : 0, auto: true };
}
/* res: {won, fled, hull, kills, bonus} with hull as the hull left */
export function fightDone(g, foes, win, res) {
  const c = cap(g), S = scale(g, c), fx = []; c.stats.fights++; c.stats.kills += res.kills || 0;
  const lost = Math.round(c.ship.hull - res.hull); c.ship.hull = clamp(Math.round(res.hull), 0, c.ship.hullMax); if (lost > 0) fx.push({ t: `−${lost} hull`, k: 'bad' });
  if (c.ship.hull <= 0) return { text: 'The boilers go. There is a white light, and a great deal of silence.', fx, dead: true };
  if (lost > c.ship.hullMax * 0.35 && chance(0.35)) { const x = crewRisk(g, c); if (x) fx.push({ t: x.saved ? `${x.saved.name} is hurt, and lives` : `${x.lost.name} is dead`, k: x.saved ? 'info' : 'bad' }); }
  if (res.won) {
    const loot = Math.round(foes.reduce((a, k) => a + FOES[k].loot, 0) * S * R(0.8, 1.25) * (1 + (res.bonus || 0)) / 5) * 5;
    if (loot) { c.credits += loot; c.stats.eventGain += loot; fx.push({ t: `+${fmt(loot)}c salvage`, k: 'good' }); }
    applyFx(g, c, win && win.fx).forEach((x) => fx.push(x)); log(g, c, `<b>Won a fight</b> against ${foes.length} ${foes.length > 1 ? 'ships' : 'ship'}. ${fx.map((f) => f.t).join(', ')}`, 'gain', loot);
    return { text: (win && win.t) || 'The guns stop. Somewhere below, somebody starts to laugh.', fx, won: true };
  }
  c.stats.fled++; applyFx(g, c, { cargo: [0.05, 0.15] }).forEach((x) => fx.push(x)); log(g, c, `<b>Broke off a fight.</b> ${fx.map((f) => f.t).join(', ')}`, 'loss');
  return { text: 'You get out with the engine screaming and a hold full of holes.', fx, won: false };
}

/* ---------- the end of a ship ---------- */
export function shipLost(g) {
  const c = cap(g); c.stats.lost++;
  if (c.ship.pods <= 0) { c.out = { why: 'dead', turn: g.turn, text: 'There was no pod. The lanes keep what they take.' }; log(g, c, '<b>Lost with all hands.</b>', 'loss'); g.voyage = null; return { dead: true }; }
  c.ship.pods = 0; c.stats.pods++;
  const v = g.voyage, to = v ? (dist(v.from, v.to) > 0 && chance(0.5) ? v.from : v.to) : c.loc, fee = Math.round(Math.max(0, c.credits) * 0.18 / 5) * 5;
  c.credits -= fee; c.cargo.forEach((x) => { x.qty = 0; x.avg = 0; }); c.quests.active.filter((q) => q.units).forEach((q) => { q.lost = true; });
  c.ship.hull = Math.max(20, Math.round(c.ship.hullMax * 0.4)); c.ship.fuel = Math.max(c.ship.fuel, Math.round(c.ship.fuelMax * 0.35)); c.ship.damage = [{ amt: 0.2, turns: 4 }]; c.heat = Math.max(0, c.heat - 20);
  const gone = c.crew.length && chance(0.4) ? crewRisk(g, c) : null; if (v) v.to = to, v.enc = [], v.i = 0;
  log(g, c, `<b>The ship was lost.</b> The pod came down at ${PLANETS[to].name}. The wreck was dragged in after it. Everything in the hold is gone, and the salvors took ${fmt(fee)}c.`, 'loss', -fee); return { dead: false, to, fee, gone };
}

/* ---------- arriving, and the turn ---------- */
export function arrive(g) {
  const v = g.voyage, c = cap(g); if (!v) return null; c.loc = v.to; g.voyage = null; c.visit = newVisit(); c.arrived = { from: v.from, tow: v.tow }; return endTurn(g);
}
/* A day in port. No new jobs or recruits, but the world moves on. */
export function wait(g) { const c = cap(g); c.arrived = null; const vis = c.visit; c.visit.night = !c.visit.night; vis.offer = null; return endTurn(g); }

export function endTurn(g) {
  const c = cap(g); g.done.push(g.cur); const rest = g.order.filter((i) => !g.done.includes(i) && !g.caps[i].out);
  if (rest.length) { g.cur = rest[0]; return { pass: true }; }
  tickWorld(g); if (checkEnd(g)) return { over: true };
  setOrder(g); if (!g.order.length) { checkEnd(g); return { over: true }; } g.cur = g.order[0]; return { pass: g.caps.length > 1 };
}
export function tickWorld(g) { g.turn++; tickMarkets(g); tickCrises(g); tickStocks(g); tickRivals(g); g.caps.forEach((c) => { if (!c.out) c.fresh = true; }); }

/* The start of a captain's turn: everything that lands on the desk. Returns the arrival notes, or null if this turn has already begun. */
export function beginTurn(g) {
  const c = cap(g); if (!c.fresh || c.out) return null; c.fresh = false;
  const notes = [], n0 = c.log.length; const S0 = c.credits;
  interest(g, c).forEach((t) => notes.push({ t, k: 'good' }));
  const eng = officer(c, 'engineer'); if (eng && c.ship.hull < c.ship.hullMax) { const h = Math.min(2 + eng * 2, c.ship.hullMax - c.ship.hull); c.ship.hull += h; notes.push({ t: `Your engineer mends ${h} hull`, k: 'good' }); }
  c.ship.damage.forEach((d) => d.turns--); c.ship.damage = c.ship.damage.filter((d) => d.turns > 0);
  c.heat = Math.max(0, c.heat - CFG.HEAT_COOL); promote(g, c);
  const fee = collectFees(g, c); if (fee) notes.push({ t: `Takings from your property <b>+${fmt(fee)}c</b>`, k: 'good' });
  tickWages(g, c); if (c.wage.strike) notes.push({ t: '<b>The crew are on strike</b>', k: 'bad' }); else if (c.wage.due) notes.push({ t: `Payday: the crew want ${fmt(c.wage.due)}c`, k: 'warn' });
  checkContracts(g, c).forEach((x) => notes.push(x));
  if (!c.visit.offer && !ownedBy(g, c.loc) && chance(CFG.FAC_OFFER)) { makeOffer(g, c, c.loc); notes.push({ t: 'A property is for sale here', k: 'tip' }); }
  const x = crisisAt(g, c.loc); if (x) notes.push({ t: `<b>${CRISES[x.kind].name}</b> on ${PLANETS[c.loc].name}: ${x.turns} turn${x.turns > 1 ? 's' : ''} left`, k: 'warn' });
  if (mainHere(g, c)) notes.push({ t: 'Someone here has business with you: <b>the Ninth Lane</b>', k: 'tip' });
  settle(c); const w = worth(g, c); c.hist.push(Math.round(w)); if (c.hist.length > 400) c.hist.shift(); c.stats.peak = Math.max(c.stats.peak, w);
  return notes;
}
export const ruined = (g, c) => c.credits <= 0 && c.bank <= 0 && !c.cargo.some((x) => x.qty) && !c.shares.some((x) => x.qty) && !c.wage.strike;
/* Win, lose, or carry on. A rival only wins by getting there while every captain is still short. */
export function checkEnd(g) {
  g.caps.forEach((c) => { if (!c.out && ruined(g, c)) { c.out = { why: 'ruin', turn: g.turn, text: 'No credits, no cargo, no bank. The harbour master takes the ship and leaves you the hat.' }; log(g, c, '<b>Ruined.</b>', 'loss'); } });
  const live = alive(g); if (!live.length) { if (!g.over) g.over = { won: false, turn: g.turn, why: g.caps[g.cur].out.text, kind: g.caps[g.cur].out.why, first: !g.result }; return g.over; }
  if (g.playOn) return null;
  const best = live.map((c) => ({ c, w: worth(g, c) })).sort((a, b) => b.w - a.w)[0];
  if (best.w >= g.win) { g.over = { won: true, cap: g.caps.indexOf(best.c), turn: g.turn, why: `${best.c.name} is worth ${fmt(best.w)}c.`, first: true }; return g.over; }
  const r = g.world.rivals.map((x, k) => ({ x, k })).filter((o) => o.x.wealth >= g.win).sort((a, b) => b.x.wealth - a.x.wealth)[0];
  if (r) { g.over = { won: false, rival: r.k, turn: g.turn, why: `${RIVALS[r.k].name} ${RIVALS[r.k].title} reached ${fmt(g.win)}c first.`, first: true }; return g.over; }
  return null;
}
/* Play on after the finish: the result is written down and the race does not start again. */
export function playOn(g) {
  if (!g.over || !alive(g).length) return false; g.result = g.over; g.over = null; g.playOn = true;
  g.caps.forEach((c) => log(g, c, g.result.won ? `<b>${g.caps[g.result.cap].name} won the race.</b> The lanes are still there.` : `<b>${g.result.why}</b> The lanes are still there.`, 'event'));
  setOrder(g); g.cur = g.order[0]; return true;
}

/* ---------- people you meet in port ---------- */
export function barTalk(g, c) { const h = g.world.hush.broken ? 0 : g.world.hush.level, met = c.met || (c.met = []), id = PLANETS[c.loc].id; const pool = BAR.filter((e) => (!e.p || e.p === id) && (!e.hush || h >= e.hush)); const e = weighted(pool, (x) => (met.includes(x.id) ? 0.05 : 1) * (x.p ? 4 : 1)); met.push(e.id); if (met.length > 10) met.shift(); c.visit.talked = true; return e.id; }
export function alleyTalk(g, c) { const met = c.metA || (c.metA = []); const e = weighted(ALLEY, (x) => x.w * (met.includes(x.id) ? 0.15 : 1)); met.push(e.id); if (met.length > 5) met.shift(); c.visit.alley = true; return e.id; }
/* A round for the house buys the best run anyone here has heard of. */
export const roundCost = (g, c) => Math.round((30 + scale(g, c) * 0.06) / 5) * 5;
export function rumour(g, c) {
  const t = roundCost(g, c); if (c.credits < t || c.visit.rumour) return null; c.credits -= t; let best = null;
  for (let i = 0; i < LEGAL; i++) for (let d = 0; d < 7; d++) if (d !== c.loc) { const a = price(g, c.loc, i), b = price(g, d, i), n = Math.min(g.world.markets[c.loc][i].stock, c.ship.cargoMax, c.credits / a), s = (b - a) * n; if (!best || s > best.s) best = { s, i, d, a, b }; }
  c.visit.rumour = { i: best.i, d: best.d, a: best.a, b: best.b }; log(g, c, `Bought a round. Word is <b>${ITEMS[best.i].name}</b> goes for about <b>${fmt(best.b)}c</b> on <b>${PLANETS[best.d].name}</b>, against ${fmt(best.a)}c here.`, 'tip', -t); return c.visit.rumour;
}
