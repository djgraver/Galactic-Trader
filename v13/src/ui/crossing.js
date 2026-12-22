/* The crossing. A few seconds of dark, a line or two of thought, and whatever was waiting. */
import { app, nav, snd, G, esc, btn, scene, draw, $, cap, save } from './app.js';
import { crossing } from '../gfx/views.js';
import { open, card } from './meet.js';
import { afterTurn } from './flow.js';

const LINES = {
  crown: ['The buoys ring as you pass them, each one a little lower than the last.', 'A patrol cutter drifts alongside, reads your name off the hull, and writes it down.', 'The Crown Lane is lit like a corridor in an expensive hospital.', 'Somebody has painted a rude word on buoy forty-one. The Crown has painted over it. Somebody has painted it again.', 'Toll paid, papers stamped. Nothing out here can hurt you except the price of it.', 'A liner goes by with every window lit. Someone at the rail raises a glass to you.', 'The patrolman on the last buoy waves. You find that you have waved back.'],
  open: ['The boilers settle into their long note. The cook starts on something with onions.', 'The stars stretch until they are wires, and the ship hums along them.', 'You pass a wreck with a lamp still burning in it. Nobody says anything.', 'Someone has left a chess problem on the mess table. You are losing it.', 'The old hands sleep. The new hand watches the dark, in case it does something.', 'There is frost on the inside of the glass, and a set of initials in it that are not yours.', 'A trader going the other way blinks her lamps: two long, one short. Good luck.', 'The engineer says it is meant to make that noise. The engineer always says that.', 'You check the hold. You check it again. It is a habit, not a worry.'],
  shear: ['The Shear closes behind you like a mouth.', 'Green lightning, and for a moment every wreck out there has a shadow.', 'Nobody talks in the Shear. It is not a rule. It is just that nobody does.', 'The compass turns round twice and gives up.', 'There are hulls out here from before there were ships.', 'Something the size of a town moves aside to let you by. You decide it was a cloud.', 'The hull ticks. You count the ticks. They are getting closer together.', 'Half the fuel, the pilots say, and all of the prayers.'],
  hush: ['The bells have stopped. You had forgotten that you could hear them.', 'You say something out loud, to be sure. It does not travel as far as it should.', 'The crew have started to walk quietly, and nobody told them to.', 'There is a ship alongside for a while. It has no lamps and makes no wake.'],
  tow: ['The tug captain sings the whole way. He knows one song.', 'You go across the dark on the end of a chain, like a dog.']
};
let X = null;
const wait = (ms) => new Promise((r) => { X.tm = setTimeout(r, app.set.fast ? 5 : app.set.quick ? ms * 0.35 : ms); X.skip = () => { clearTimeout(X.tm); r(); }; });
app.screens.crossing = {
  back: false, guard: () => (app.g.voyage ? null : 'port'), title: () => 'In the lane',
  html() { const v = app.g.voyage; if (!v) return ''; return app.enc ? `<div class="stagecard low">${card.html()}</div>` : `<div class="letter"><p class="line${X && X.line ? ' on' : ''}" id="line">${(X && X.line) || ''}</p><p class="route">${G.PLANETS[v.from].name} <span>to</span> ${G.PLANETS[v.to].name}<small>${v.tow ? 'On the end of a chain' : G.routeOf(v.route).name}</small></p></div>${btn('Hurry on', 'skip', { cls: 'ghost skip', key: 'Enter' })}`; },
  async enter() {
    const g = app.g, v = g.voyage, c = cap(), h = G.crisisAt(g, v.to), hush = !!(h && h.kind === 'hush'), me = X = { v, line: '' }; app.dest = null; document.body.style.setProperty('--acc', { crown: '#6ab8ff', open: '#ffb050', shear: '#6affb0' }[v.route]);
    const resumed = v.i > 0 || !!app.enc; snd.play(hush ? 'hush' : 'lane', { L: resumed ? 1 : 0 }); const st = await scene(`cross:${g.turn}:${g.cur}`, (s) => { const q = crossing(s, { route: v.route, from: v.from, to: v.to, ship: { id: c.ship.id, guns: Math.min(6, c.ship.guns) }, hush }); if (resumed) q.setPhase(1); return q; }); if (X !== me) return; const phase = (p) => { if (app.view && app.view.setPhase) app.view.setPhase(p); }, hold = (x) => { if (app.view && 'phase' in app.view) app.view.hold = x; };
    if (st) st.hold = !!app.enc; if (app.enc) return; const L = v.tow ? LINES.tow : hush && !g.world.hush.broken ? LINES.hush : LINES[v.route];
    const speak = (t) => { me.line = t; const e = $('#line'); if (e) { e.classList.remove('on'); void e.offsetWidth; e.textContent = t; e.classList.add('on'); } };
    if (!resumed) { await wait(500); if (X !== me) return; speak(L[Math.floor(Math.random() * L.length)]); await wait(2700); if (X !== me) return; phase(1); snd.level(1); snd.sfx('warp'); await wait(v.enc.length ? 1700 : 2300); if (X !== me) return; }
    while (v.i < v.enc.length) {
      hold(true); await new Promise((res) => { open(v.enc[v.i], (lost) => { v.i = lost ? v.enc.length : v.i + 1; save(); res(); }, 'lane'); if (app.enc.enc && app.enc.enc.bad) snd.level(2); draw(); }); if (!g.voyage || X !== me && !app.g.voyage) return; hold(false); draw(); X = me; snd.play(hush ? 'hush' : 'lane', { L: 1 }); await wait(900); if (X !== me) return;
    }
    phase(2); snd.sfx('warp'); await wait(2300); if (X !== me) return; X = null; snd.sfx('dock'); afterTurn(G.arrive(g));
  },
  leave() { X = null; }, drawn() { const e = $('#line'); if (e && X && X.line) e.classList.add('on'); },
  skip() { if (X && X.skip) X.skip(); }, pick: (k) => card.pick(k), guns: () => card.guns(), crew: () => card.crew(), on: () => card.on()
};
