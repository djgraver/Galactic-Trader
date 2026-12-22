/* One door into the rules, plus saving. A game is plain JSON, so a save is the game. */
import { bindRng } from './rng.js';
export * from './rng.js'; export * from './data.js'; export * from './econ.js'; export * from './people.js'; export * from './events.js'; export * from './voyage.js'; export * from './quests.js'; export * as parlour from './parlour.js';
export const pack = (g) => JSON.stringify(g);
export function unpack(txt) { const g = JSON.parse(txt); if (!g || g.v !== 13 || !Array.isArray(g.caps)) throw new Error('not a v13 save'); bindRng(g.rng); return g; }
