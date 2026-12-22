/* node test/games.test.mjs : every mini-game is played to the end by a clumsy, a decent and a sharp bot. */
import assert from 'node:assert/strict';
import { FOES } from '../src/core/data.js';
const local = (await import('../src/core/rng.js')).local;
let n = 0; const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const id of ['light', 'sunken', 'bore', 'courier', 'ghost', 'reson', 'levi']) {
  const M = await import(`../src/games/${id}.js`), rows = [];
  for (const skill of [0.15, 0.55, 1]) { const out = []; for (let i = 0; i < 9; i++) { const S = new M.Sim({ seed: 'g' + i, bot: 1 }), b = M.bot(S, skill, local(id + i + skill)); let k = 0; while (!(S.done && S.end <= 0) && k++ < 60 * 400) { S.step(1 / 60, b()); S.ev.length = 0; } assert.ok(S.done, `${id} never ends (skill ${skill}, seed ${i})`); assert.ok(Number.isFinite(S.score) && S.score >= 0, `${id} score ${S.score}`); out.push(S.score); } rows.push(med(out)); }
  assert.ok(M.meta.medals[0] < M.meta.medals[1] && M.meta.medals[1] < M.meta.medals[2]); assert.ok(rows[2] >= rows[0], `${id}: skill does not pay ${rows}`); assert.ok(rows[2] >= M.meta.medals[1], `${id}: a sharp bot cannot reach Silver ${rows} of ${M.meta.medals}`); assert.ok(/^(sunken|ghost)$/.test(id) || rows[0] < M.meta.medals[2], /* the puzzle bots know the answer */ `${id}: a clumsy bot gets Gold ${rows}`);
  for (const k of ['name', 'brief']) assert.ok(M.meta[k]); assert.ok(M.meta.how && M.meta.how.length); assert.ok(M.meta.touch, id + ' has no touch controls'); console.log(`  ok  ${id.padEnd(8)} ${rows.join(' / ')}  medals ${M.meta.medals.join('/')}`); n++;
}
const C = await import('../src/games/combat.js'), ME = { gun: 9.4, guns: 2, shield: 0, hull: 100, hullMax: 100, handling: 1 }, LATE = { gun: 22, guns: 5, shield: 3, hull: 175, hullMax: 175, handling: 1 };
for (const [kinds, s, me, lo, hi] of [[['cutter'], 0, ME, 0.7, 1], [['cutter', 'cutter'], 0.1, ME, 0.4, 1], [['gunship', 'cutter'], 0.5, LATE, 0.5, 1], [['dread'], 0.9, LATE, 0.3, 1]]) {
  let w = 0; const N = 10; for (let i = 0; i < N; i++) { const S = new C.Sim({ seed: 'c' + i, foes: kinds.map((k) => ({ kind: k, name: k, hp: FOES[k].hp * (1 + s * 1.7), dmg: FOES[k].dmg * (1 + s * 0.9), ai: FOES[k].ai })), me: { ...me } }), b = C.bot(S, 0.7, local('cb' + i)); let k = 0; while (!S.done && k++ < 60 * 260) { S.step(1 / 60, b()); S.ev.length = 0; } assert.ok(S.done, kinds + ' never ends'); assert.ok(Number.isFinite(S.me.hull)); w += S.done === 'won'; }
  assert.ok(w / N >= lo && w / N <= hi, `${kinds}: won ${w} of ${N}`); console.log(`  ok  fight ${kinds.join(' and ').padEnd(20)} won ${w} of ${N}`); n++;
}
console.log(n + ' tests passed');
