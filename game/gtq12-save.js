// v12: a saved game must carry on exactly as the original would.
// Two separate engines: one plays 40 turns, saves, and plays 40 more; the other loads the save and plays the same 40.
// If any game state lived outside the save (in a module variable), the two would drift apart.
const fs = require('fs'), path = require('path');
const ENGINE = ['gt-1-data.js', 'gt-2-market.js', 'gt-3-world.js', 'gt-3b-hooks.js', 'gt-4-social.js', 'gt-5-travel.js', 'gt-6-explore.js', 'gt-7a-encounter.js', 'gt-7b-encounter.js', 'gt-10-extras.js', 'gt-31-smuggle.js', 'gt-32-stocks.js', 'gt-33-pax.js', 'gt-36-v7.js', 'gt-45-v10.js', 'gt-46-quests.js', 'gt-52-v11.js'];
const src = ENGINE.filter(f => fs.existsSync(path.join(__dirname, f))).map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const GSAVE = require('./gt-56-save.js');
const fresh = () => new Function(src + '\nreturn GT;')();
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };

// a busy captain: trades, takes contracts and guild work, follows the story, waits, banks and jumps
function play(GT, G, turns) {
  for (let t = 0; t < turns && !G.over; t++) {
    const s = GT.active(G); if (!s) break;
    if (s.pending) GT.compAction ? GT.compAction(s, 'ignore') : (s.pending = null);
    if (GT.wageDue && GT.wageDue(s) && s.credits > GT.wageDue(s)) GT.payWages(s);
    for (let i = 0; i < GT.ITEMS.length; i++) if (s.cargo[i].qty && GT.canSell(s, i, s.cargo[i].qty)) GT.sell(s, i, s.cargo[i].qty);
    const Q = GT.Q(s);
    if (Q.main.state === 'open' && GT.mainChoose) { try { GT.mainChoose(s, 0); } catch (e) { } }
    for (let k = 0; k < 2; k++) { const c = GT.makeContract(s, ['parcel', 'haul', 'survey'][(t + k) % 3]); if (c && GT.canAccept(s, c) === true) GT.acceptContract(s, c); }
    let best = -1, bp = 1e9; for (let i = 0; i < GT.ITEMS.length; i++) { const m = s.markets[s.loc][i]; if (m.price < bp) { bp = m.price; best = i; } }
    const q = Math.min(GT.cargoFree ? GT.cargoFree(s) : 20, Math.floor(s.credits * 0.6 / Math.max(1, bp)));
    if (best >= 0 && q > 0 && GT.canBuy(s, best, q)) GT.buy(s, best, q);
    if (s.credits > 3000) GT.deposit(s, 500);
    if (GT.canRefuel(s)) GT.refuel(s, 999);
    const to = (s.loc + 1 + (t % 3)) % 7;
    if (t % 9 === 4 && GT.wait) GT.wait(s);
    else if (!GT.jump(s, to)) GT.tow(s);
    GT.checkEnd(s);
    GT.endTurn(G);
  }
}
const sig = G => JSON.stringify(GSAVE.pack(G)).length + ':' + G.players.map(s => [s.credits, s.bank, s.loc, s.turn, s.rep, s.log.length, JSON.stringify(s.cargo), JSON.stringify(s.markets[0]), JSON.stringify(s.quests), JSON.stringify(s.stats), JSON.stringify(s.comps)].join('|')).join('/');

for (const n of [1, 2, 3]) {
  const A = fresh(); A.setRng(A.seeded(11 + n));
  const list = [{ name: 'Ann', shipId: 'wayfarer' }, { name: 'Bo', shipId: 'hauler' }, { name: 'Cy', shipId: 'dart' }].slice(0, n).map(p => ({ ...p, shipId: A.SHIPS.some(x => x.id === p.shipId) ? p.shipId : 'wayfarer' }));
  let GA = A.newGame(list, { target: n > 1 ? 50000 : 150000 });
  play(A, GA, 40);
  const blob = JSON.stringify(GSAVE.packGame(GA));
  A.setRng(A.seeded(999)); play(A, GA, 40);
  const B = fresh(); const GB = GSAVE.unpackGame(JSON.parse(blob), B); B.setRng(B.seeded(999)); play(B, GB, 40);
  ok(sig(GA) === sig(GB), n + ' captain(s): the loaded game plays out identically (save ' + Math.round(blob.length / 1024) + ' KB; turn ' + GA.players[0].turn + ', round ' + GA.round + ', ' + GA.players[0].stats.jumps + ' jumps, ' + GA.players[0].quests.done.length + ' contracts done, worth ' + Math.round(A.networth(GA.players[0])) + ')');
  if (n > 1) ok(GB.players[1].markets === GB.players[0].markets && GB.players[1].comps === GB.players[0].comps, n + ' captains still share one galaxy after loading');
  ok(GB.players.every(s => s.game === GB) && !Object.keys(GB.players[0]).includes('game'), 'captains point back at the loaded game, invisibly');
  ok(B.CFG.WIN === GA.target, 'race target restored: ' + B.CFG.WIN);
}
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
