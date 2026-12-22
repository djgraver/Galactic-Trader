/* The Ninth Lane, and the rival on the next pad. */
import { app, nav, snd, G, esc, btn, draw, $, cap, fmt, save, fxChips } from './app.js';
import { face } from './start.js';
import { play, oddsWord, GAMES } from './play.js';
import { me } from './meet.js';
import { afterTurn } from './flow.js';
import { showCity } from './port.js';

const giver = (id) => G.GIVERS[id];
app.screens.story = {
  title: () => 'The Ninth Lane', get back() { return !(app.story && app.story.phase === 'said'); },
  guard() { const g = app.g; if (app.story && app.story.g === g) return null; if (!G.mainHere(g, cap())) return 'port'; app.story = { g, phase: 'ask' }; return null; },
  html() {
    const g = app.g, c = cap(), T = app.story, m = T.phase === 'said' ? T.m : G.chapter(c), who = giver(m.who), F = c.quests.main.flags, n = G.MAIN.indexOf(m) + 1;
    if (T.phase === 'said') { const o = T.out; return `<div class="tale"><div class="frame tall">${face(who[0], { w: 420 })}</div><article class="panel"><p class="over">The Ninth Lane, part ${n} of ${G.MAIN.length}</p><h2>${m.title}</h2><p class="lead">${o.text}</p>${fxChips(o.fx)}${T.dead ? '' : o.done ? `<p class="ending">${G.ENDINGS[F.end]}</p>` : o.ok && !o.chain && o.next ? `<p class="goal"><b>Next</b> ${o.next.goal}</p>` : ''}<div class="ch">${btn(T.dead ? 'Get to the pod' : 'Go on', 'on', { key: 'Enter', cls: 'gold' })}</div></article></div>`; }
    if (T.phase === 'fight') { const ch = T.ch, p = G.autoOdds(g, c, ch.fight); return `<div class="tale"><div class="frame tall">${face(who[0], { w: 420 })}</div><article class="panel bad"><p class="over">To arms</p><h2>${who[0]}</h2><p class="lead">There is no more talking to be done.</p><p class="note">Your hull: ${Math.round(c.ship.hull)} of ${c.ship.hullMax}. ${c.ship.pods ? 'There is a pod aboard.' : '<b class="red">There is no escape pod aboard.</b>'}</p><div class="ch">${btn('Take the guns', 'guns', { key: 'Enter', cls: 'gold', icon: 'gun', sub: 'Fly it yourself' })}${btn('Leave it to the crew', 'crew', { key: 'L', icon: 'crew', sub: oddsWord(p) })}${btn('Not yet', 'back', { cls: 'ghost', icon: 'back' })}</div></article></div>`; }
    return `<div class="tale"><div class="frame tall">${face(who[0], { w: 420 })}</div><article class="panel"><p class="over">The Ninth Lane, part ${n} of ${G.MAIN.length}</p><h2>${m.title}</h2><p class="who"><b>${who[0]}</b> ${who[1]}</p><p class="lead">${m.text(g, c, F)}</p><div class="ch">${m.ch.map((x, k) => { const r = G.mainReq(g, c, x), nt = G.mainNote(g, c, x); return btn(x.label, 'pick', { arg: x.id, key: String(k + 1), off: r === true ? false : r, sub: r === true ? nt : `${nt ? nt + ' ' : ''}${r}.`, icon: x.game ? 'play' : x.fight ? 'gun' : '' }); }).join('')}</div></article></div>`;
  },
  enter() { showCity(null); snd.play('hush', { L: 0 }); if (app.story.phase === 'ask') snd.sfx('page'); },
  leave(from, to) { if (!to.startsWith('game') && app.story && app.story.phase !== 'said') app.story = null; },
  pick(id) {
    const g = app.g, c = cap(), T = app.story, m = G.chapter(c), ch = m.ch.find((x) => x.id === id); snd.sfx('click');
    if (ch.game) { play(ch.game, { seed: 'main' + m.id + g.turn, leave: 'Not yet', reward: (k, score) => { c.best[ch.game] = Math.max(c.best[ch.game] || 0, score); tell(m, G.mainChoose(g, c, id, k)); return { text: k ? 'It is done.' : 'Not this time.', fx: [] }; } }, () => nav.back()); return; }
    if (ch.fight) { T.phase = 'fight'; T.ch = ch; draw(); return; }
    const o = G.mainChoose(g, c, id); if (!o) return; if (o.left) { app.story = null; save(); return nav.back(); } tell(m, o); draw();
  },
  guns() { const g = app.g, c = cap(), T = app.story, k = T.ch.ease ? T.ch.ease(c.quests.main.flags) : 1; play('combat', { seed: 'boss' + g.turn, kinds: T.ch.fight, foes: T.ch.fight.map((x) => { const f = G.foeStats(g, c, x); f.hp = Math.round(f.hp * k); f.dmg *= k; return f; }), me: me(c), look: 'hush', ship: c.ship.id, world: G.PLANETS[c.loc].id, title: giver(T.m ? T.m.who : G.chapter(c).who)[0], brief: T.ch.note && typeof T.ch.note === 'string' ? T.ch.note : 'This is the one they will ask about.', leave: 'Not yet' }, (r) => { fought(r); nav.back(); }); },
  crew() { snd.sfx('cannon'); fought(G.autoFight(app.g, cap(), app.story.ch.fight)); draw(); },
  on() {
    const g = app.g, c = cap(), T = app.story; snd.sfx('click');
    if (T.dead && !T.lost) { const r = G.shipLost(g); T.lost = r; T.dead = false; T.gone = r.dead; T.out = { text: r.dead ? 'There was no pod. The lanes keep what they take.' : `The pod drops out of the storm and is netted like a fish. The hold is gone, and the salvors want ${fmt(r.fee)}c.`, fx: [], ok: false }; save(); return draw(); }
    if (T.gone) { app.story = null; return afterTurn(G.endTurn(g)); }
    if (T.out.ok && T.out.chain && G.mainHere(g, c)) { app.story = { g, phase: 'ask' }; snd.sfx('page'); return draw(); }
    app.story = null; save(); if (nav.nav.i > 0 && nav.nav.stack[nav.nav.i - 1] === 'port') nav.back(); else nav.swap('port');
  }
};
function tell(m, o) { app.story = { g: app.g, phase: 'said', m, out: o }; save(); snd.sfx(o.done ? 'medal' : o.ok ? 'chapter' : 'sad'); if (o.done) snd.play('finale', {}); }
function fought(r) { const g = app.g, c = cap(), T = app.story, m = G.chapter(c), f = G.fightDone(g, T.ch.fight, {}, r), o = f.dead ? { text: f.text, fx: f.fx, ok: false } : G.mainChoose(g, c, T.ch.id, !!f.won); if (!f.dead) o.fx = f.fx.concat(o.fx); tell(m, o); app.story.dead = f.dead; }

/* ---------- a rival ---------- */
const MOODS = { good: ['You again. Sit. I owe you a drink, and I hate owing.', 'Keep your voice down. I am trying to look dangerous.'], even: ['Look what the lane dragged in.', 'I would shake your hand, but I would want it back.', 'Still afloat? How dull for both of us.'], bad: ['I counted my rivets this morning. Two are missing. So is my patience.', 'Touch my ship again and I will have your name off your own.'] };
app.screens.rival = {
  title: () => 'On the next pad', guard: () => (app.rival || (G.rivalHere(app.g, cap()) >= 0 && !cap().visit.rivalSeen) ? null : 'port'),
  html() {
    const g = app.g, c = cap(), k = app.rival ? app.rival.k : G.rivalHere(g, c), r = g.world.rivals[k], D = G.RIVALS[k], pct = Math.round(r.wealth / g.win * 100), t = G.assistCost(g, c);
    if (app.rival && app.rival.out) { const o = app.rival.out; return `<div class="tale"><div class="frame tall">${face(D.name, { w: 420 })}</div><article class="panel"><p class="over">${D.name} ${D.title}</p><h2>${o.title}</h2><p class="lead">${o.text}</p>${fxChips(o.fx)}<div class="ch">${btn('Go on', 'on', { key: 'Enter', cls: 'gold' })}</div></article></div>`; }
    const q = MOODS[r.mood > 0 ? 'good' : r.mood < 0 ? 'bad' : 'even'];
    return `<div class="tale"><div class="frame tall">${face(D.name, { w: 420 })}</div><article class="panel"><p class="over">On the next pad</p><h2>${D.name}</h2><p class="who"><b>${D.title}</b> ${D.blurb}</p><p class="lead">"${q[g.turn % q.length]}"</p><p class="note">Worth about ${fmt(Math.round(r.wealth / 100) * 100)}c${g.playOn ? '' : `, ${pct}% of the way to winning`}.</p><div class="ch">${btn('Stand them a loan', 'loan', { key: '1', sub: `${fmt(t)}c. +5 reputation, and they race you less hard`, off: c.credits < t && `You need ${fmt(t)}c` })}${btn('Visit their engine room', 'sneak', { key: '2', icon: 'play', sub: 'Plays Ghostwire, short. Steal from them, and slow them down' })}${btn('Tip your hat and go', 'bye', { key: '3', cls: 'ghost' })}</div></article></div>`;
  },
  enter() { showCity(null); snd.sfx('page'); }, leave(from, to) { if (!to.startsWith('game')) app.rival = null; },
  loan() { const g = app.g, c = cap(), k = G.rivalHere(g, c), t = G.assistCost(g, c); if (!G.assist(g, c, k)) return; c.visit.rivalSeen = true; app.rival = { k, out: { title: 'A favour', text: 'They look at the money, and at you, and at the money. "People do not do this," they say, and put it away before you can agree.', fx: [{ t: `−${fmt(t)}c`, k: 'bad' }, { t: '+5 reputation', k: 'good' }] } }; snd.sfx('coin'); save(); draw(); },
  sneak() { const g = app.g, c = cap(), k = G.rivalHere(g, c); app.rival = { k }; play('ghost', { seed: 'sab' + g.turn + g.cur, short: true, leave: 'Think again', reward: (m, score) => { const r = G.sabotage(g, c, k, m); c.visit.rivalSeen = true; app.rival = { k, out: r.ok ? { title: 'Lighter than you found it', text: ['', 'You get out with a pocketful and your heart going like a pump.', 'In and out, and a wrench left in exactly the wrong place.', 'They will not know for a week, and then they will not know who.'][m], fx: [{ t: `+${fmt(r.take)}c`, k: 'good' }, { t: `${G.RIVALS[k].name} loses ${m} turn${m > 1 ? 's' : ''}`, k: 'good' }, { t: `−${m === 3 ? 1 : 4} reputation`, k: 'bad' }] } : { title: 'Caught', text: 'A lamp comes on. They are sitting in the dark with a cup of tea, waiting for you.', fx: [{ t: `−${fmt(r.fine)}c`, k: 'bad' }, { t: '−7 reputation', k: 'bad' }, { t: '+12 heat', k: 'bad' }] } }; save(); return { text: r.ok ? 'You are out.' : 'A hand falls on your shoulder.', fx: [] }; } }, () => nav.back()); },
  bye() { cap().visit.rivalSeen = true; app.rival = null; save(); nav.back(); }, on() { app.rival = null; nav.back(); }
};
