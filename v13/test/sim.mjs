/* node test/sim.mjs [games] : how long a career takes, and how often it kills you. */
import * as G from '../src/core/game.js';
import { playTurn } from './bot.mjs';
const N = +process.argv[2] || 60, med = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
const run = (label, o, mode = 'career', diff = 'captain', n = 1) => {
  const T = [], out = { win: 0, rival: 0, dead: 0, ruin: 0, long: 0 }; let ch = 0, lost = 0, fights = 0;
  for (let s = 0; s < N; s++) { const ships = G.SHIPS.map((x) => x.id), g = G.newGame({ mode, diff, seed: 1000 + s * 77, caps: Array.from({ length: n }, (_, k) => ({ name: 'Bot' + k, ship: ships[(s + k) % 4] })) }); let t = 0; while (!g.over && t++ < 260 * n) playTurn(g, o); const c = g.caps[0]; ch += c.quests.main.ch; lost += c.stats.lost; fights += c.stats.fights; if (!g.over) out.long++; else if (g.over.won) { out.win++; T.push(g.turn); } else if (g.over.rival !== undefined) out.rival++; else out[g.over.kind]++; }
  console.log(label.padEnd(34), 'median turns', T.length ? med(T) : '-', JSON.stringify(out), 'chapters', (ch / N).toFixed(1), 'ships lost', (lost / N).toFixed(2), 'fights', (fights / N).toFixed(1));
};
run('trade only, open lane', {});
run('trade only, crown lane', { route: 'crown' });
run('trade only, shear', { route: 'shear' });
run('+jobs +contracts, good pilot', { jobs: 1, contracts: 1, skill: 1 });
run('+story', { jobs: 1, contracts: 1, quests: 1, skill: 1 });
run('everything', { jobs: 1, contracts: 1, quests: 1, skill: 1, fac: 1, stock: 1 });
run('everything, quick', { jobs: 1, contracts: 1, quests: 1, skill: 1, fac: 1, stock: 1 }, 'quick');
run('everything, merchant', { jobs: 1, contracts: 1, quests: 1, fac: 1, stock: 1 }, 'career', 'merchant');
run('everything, ironclad', { jobs: 1, contracts: 1, quests: 1, skill: 1, fac: 1, stock: 1 }, 'career', 'ironclad');
run('three captains', { jobs: 1, contracts: 1, skill: 1 }, 'career', 'captain', 3);
