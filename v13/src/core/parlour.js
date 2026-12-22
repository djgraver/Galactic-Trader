/* The Parlour of Thin Hours. Four tables, one croupier, and a house that is only slightly dishonest.
   Odds are never printed on the felt: the croupier's mood is the only hint a player gets. */
import { rnd, RI, pick, chance, clamp, fmt } from './rng.js';
import { PLANETS } from './data.js';
import { log } from './econ.js';

export const STAKES = [50, 250, 1000, 5000];
export const ROUNDS = 14;
export const MOODS = [
  { id: 'warm', k: 0.03, say: ['Madame is humming. That is either good or it is not.', 'She has let her hair down. The tables feel loose tonight.', 'Somebody made Madame laugh. The house is almost kind.'] },
  { id: 'even', k: 0, say: ['Madame deals like a clock, exactly and without interest.', 'She looks at you the way a wall does.', 'The house is awake, and minding its own business.'] },
  { id: 'cold', k: -0.05, say: ['Madame has taken off one glove. The regulars are leaving.', 'The lamps have gone a little blue. She has stopped blinking.', 'She is losing somewhere else tonight, and means to win it back here.'] }
];
export const TABLES = [
  { id: 'boiler', name: 'Boiler', blurb: 'Pressure climbs, and so does the pot. Vent it before it bursts.', risk: 'As brave as you are' },
  { id: 'hours', name: 'Nine Hours', blurb: 'Turn cards and walk the hand towards midnight. Do not be late.', risk: 'The patient table' },
  { id: 'liar', name: 'Liar\'s Engine', blurb: 'Five dice each, under brass cups. Bid, bluff, and call the liar.', risk: 'Skill helps. So does a straight face' },
  { id: 'wheel', name: 'The Thin Wheel', blurb: 'Seven worlds and one hole. Back a world and watch it go round.', risk: 'Long odds, long money' }
];
export const mood = (c) => MOODS[(c.visit.mood === undefined ? (c.visit.mood = RI(0, 2)) : c.visit.mood)];
export const canBet = (c, n) => (c.visit.gambled >= ROUNDS ? 'Madame has closed the tables to you for tonight' : c.credits < n ? 'You cannot cover that' : true);
export function bet(g, c, n) { if (canBet(c, n) !== true) return false; c.credits -= n; c.stats.gamble -= n; c.visit.gambled++; if (c.visit.gambled % 4 === 0 && chance(0.6)) c.visit.mood = RI(0, 2); return true; }
export function pay(g, c, name, stake, win) {
  const w = Math.round(win); c.credits += w; c.stats.gamble += w; const d = w - stake;
  log(g, c, d > 0 ? `<b>${name}</b> at Thin Hours: up <b>${fmt(d)}c</b>.` : d === 0 ? `<b>${name}</b> at Thin Hours: even.` : `<b>${name}</b> at Thin Hours: down ${fmt(-d)}c.`, d > 0 ? 'gain' : d < 0 ? 'loss' : 'info', d); return d;
}

/* ---------- Boiler: the chance of reaching m is E over m ---------- */
export const burst = (k) => clamp((0.945 + k) / (1 - rnd()), 1, 60);
export const pressure = (t) => Math.exp(t * 0.17);

/* ---------- Nine Hours: cards of 1 to 6, stop at or before 12; the house stands on 10 ---------- */
export const card = () => RI(1, 6);
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export function hoursHouse(hand, k) { const h = [...hand]; while (sum(h) < 10) { let c = card(); if (k < 0 && sum(h) + c > 12 && chance(0.12)) c = card(); h.push(c); } return h; }
export function hoursResult(me, house) { const a = sum(me), b = sum(house); if (a > 12) return 0; if (a === 12 && me.length === 2) return b === 12 && house.length === 2 ? 1 : 2.5; if (b > 12 || a > b) return 2; return a === b ? 1 : 0; }

/* ---------- Liar's Engine: ones are wild ---------- */
export const roll = () => Array.from({ length: 5 }, () => RI(1, 6)).sort((a, b) => a - b);
export const countOf = (dice, f) => dice.filter((d) => d === f || d === 1).length;
export const higher = (b, a) => !a || b[0] > a[0] || (b[0] === a[0] && b[1] > a[1]);
const C5 = [1, 5, 10, 10, 5, 1], tail = (n, p) => { let s = 0; for (let i = Math.max(0, n); i <= 5; i++) s += C5[i] * p ** i * (1 - p) ** (5 - i); return n <= 0 ? 1 : s; };
/* What the engine thinks: likely if the other cup holds enough. It believes a bid a little, because people mostly tell the truth. */
export const likely = (dice, bid, trust = 0) => tail(bid[0] - countOf(dice, bid[1]), 1 / 3 + trust);
export function liarMove(dice, last, k = 0) {
  const nerve = 0.38 + k * -0.8 + (rnd() - 0.5) * 0.12;
  if (last && likely(dice, last, 0.09) < nerve) return 'call';
  const opts = []; for (let n = last ? last[0] : 1; n <= 10; n++) for (let f = 2; f <= 6; f++) if (higher([n, f], last)) opts.push([n, f]);
  if (!opts.length) return 'call'; const best = opts.map((o) => ({ o, p: likely(dice, o) })).filter((x) => x.p > 0.3);
  if (!best.length) return last ? 'call' : opts[0];
  best.sort((a, b) => b.p - a.p); const safe = best.filter((x) => x.p > 0.62).sort((a, b) => b.o[0] - a.o[0] || b.o[1] - a.o[1]);
  if (safe.length && chance(0.7)) return safe[Math.min(safe.length - 1, RI(0, 1))].o; return (chance(0.8) ? best[0] : pick(best.slice(0, 5))).o;
}

/* ---------- the wheel: three notches for each world, and one for the hole ---------- */
export const NOTCH = Array.from({ length: 22 }, (_, i) => (i === 21 ? -1 : (i * 3) % 7));
export const WHEEL = [...PLANETS.map((p, i) => ({ id: 'w' + i, name: p.name, on: [i], x: 7 })), { id: 'near', name: 'The near three', on: [0, 1, 2], x: 2.3 }, { id: 'far', name: 'The far three', on: [4, 5, 6], x: 2.3 }];
export const spin = (k) => (k < 0 && chance(0.04) ? 21 : RI(0, 21));
