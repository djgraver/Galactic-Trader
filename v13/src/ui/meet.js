/* Something happens. One card for every encounter, whether it comes out of the dark between worlds or sits down at your table. */
import { app, nav, snd, G, esc, btn, draw, $, cap, fmt, save, fxChips } from './app.js';
import { ic } from './icons.js';
import { shipPic } from '../gfx/stills.js';
import { play, oddsWord } from './play.js';
import { afterTurn } from './flow.js';
import { face } from './start.js';

/* ref lives in the save: {id, q?, fight?}. done(dead) is called once the player moves on. */
export function open(ref, done, where) { const g = app.g; app.enc = { ref, enc: G.encounter(g, ref), phase: ref.fight ? 'fight' : 'ask', out: null, done, where }; if (ref.fight) app.enc.text = ref.fight.t; if (!ref.fight) snd.sfx(app.enc.enc.bad || /customs/.test(app.enc.enc.id) ? 'alert' : app.enc.enc.small ? 'dash' : 'page'); return app.enc; }
const oddsText = (p) => (p >= 0.85 ? 'Almost certain' : p >= 0.7 ? 'Good odds' : p >= 0.55 ? 'Better than even' : p >= 0.42 ? 'About even' : p >= 0.25 ? 'Poor odds' : 'A long shot');
const foesOf = (kinds, k = 1) => { const g = app.g, c = cap(); return kinds.map((x) => { const f = G.foeStats(g, c, x); f.hp = Math.round(f.hp * k); f.dmg *= k; return f; }); };
export const me = (c) => ({ gun: G.gunPower(c), guns: c.ship.guns, shield: c.ship.shield, hull: c.ship.hull, hullMax: c.ship.hullMax, handling: c.ship.handling });

export const card = {
  html() {
    const E = app.enc; if (!E || !E.enc) return ''; const g = app.g, c = cap(), e = E.enc, kinds = E.ref.fight && E.ref.fight.foes;
    if (E.phase === 'ask') return `<article class="panel enc${e.bad ? ' bad' : ''}" data-keep="enc"><p class="over">${e.over || (E.where === 'bar' ? 'At the bar' : E.where === 'alley' ? 'In the dark' : 'In the lane')}</p><h2>${e.title || e.who}</h2>${e.job ? `<p class="who">${e.job}</p>` : ''}<p class="lead">${typeof e.text === 'function' ? e.text(g, c) : e.text}</p><div class="ch">${e.ch.map((x, k) => { const r = G.reqOf(g, c, x), p = G.oddsOf(g, c, x); return btn(typeof x.label === 'function' ? x.label(g, c) : x.label, 'pick', { arg: k, key: e.ch.length === 1 ? 'Enter' : String(k + 1), off: r === true ? false : r, sub: r !== true ? r : x.note || (p !== null ? oddsText(p) : x.fight ? 'This will be a fight' : '') }); }).join('')}</div></article>`;
    if (E.phase === 'fight') { const p = G.autoOdds(g, c, kinds); return `<article class="panel enc bad"><p class="over">To arms</p><h2>${kinds.length > 1 ? `${['', '', 'Two', 'Three', 'Four', 'Five'][kinds.length] || kinds.length} ships` : G.FOES[kinds[0]].name}</h2>${E.text ? `<p class="lead">${E.text}</p>` : ''}<div class="foepics">${kinds.slice(0, 4).map((k) => `<figure><img src="${shipPic(app.stage, k, 1, 280, 158)}" alt=""><figcaption>${G.FOES[k].name}</figcaption></figure>`).join('')}</div><p class="note">Your hull: ${Math.round(c.ship.hull)} of ${c.ship.hullMax}. ${c.ship.pods ? 'There is a pod aboard.' : '<b class="red">There is no escape pod aboard.</b>'}</p><div class="ch">${btn('Take the guns', 'guns', { key: 'Enter', cls: 'gold', icon: 'gun', sub: 'Fly it yourself' })}${btn('Leave it to the crew', 'crew', { key: 'L', icon: 'crew', sub: oddsWord(p) })}</div></article>`; }
    const o = E.out; return `<article class="panel enc said${o.dead ? ' bad' : ''}"><p class="over">${o.over || (o.won === true ? 'It came off' : o.won === false && !o.dead ? 'It went badly' : e.title || e.who)}</p>${o.title ? `<h2>${o.title}</h2>` : ''}<p class="lead">${o.text || 'You carry on.'}</p>${fxChips(o.fx)}<div class="ch">${btn(o.dead ? 'Get to the pod' : 'Go on', 'on', { key: 'Enter', cls: 'gold' })}</div></article>`;
  },
  pick(k) {
    const E = app.enc, g = app.g, r = G.choose(g, E.enc, +k); if (!r) return; snd.sfx('click');
    if (r.fight) { E.ref.fight = { foes: r.fight, k: +k, t: r.text }; E.phase = 'fight'; E.text = r.text; snd.sfx('alarm'); snd.play('combat', { L: 0, fade: 0.6 }); }
    else { E.out = r; E.phase = 'said'; if (!r.text && !r.fx.length) { save(); return card.on(); } snd.sfx(r.dead ? 'sad' : r.fx.some((f) => f.k === 'bad') ? 'crack' : r.fx.length ? 'coin' : 'page'); if (r.fx.some((f) => /hull/.test(f.t) && f.k === 'bad') && app.stage.u) { app.stage.u.hurt.value = 1; if (app.view && app.view.hit) app.view.hit(); } }
    save(); draw(); const b = $('.enc .gold'); if (b) b.focus();
  },
  guns() { const E = app.enc, g = app.g, c = cap(), v = g.voyage, kinds = E.ref.fight.foes, h = G.crisisAt(g, v ? v.to : c.loc); snd.sfx('go'); play('combat', { seed: 'f' + g.rng.s, foes: foesOf(kinds), kinds, me: me(c), look: v ? (h && h.kind === 'hush' ? 'hush' : v.route) : 'open', ship: c.ship.id, world: G.PLANETS[v ? v.to : c.loc].id, title: kinds.length > 1 ? `${['', '', 'Two', 'Three', 'Four', 'Five'][kinds.length] || kinds.length} against one` : G.FOES[kinds[0]].name, brief: E.text || 'They are not here to talk.', leave: 'Think again' }, (r) => { card.over(r); nav.back(); }); },
  crew() { const E = app.enc; snd.sfx('cannon'); setTimeout(() => snd.sfx('boom'), 260); card.over(G.autoFight(app.g, cap(), E.ref.fight.foes)); draw(); },
  over(r) { const E = app.enc, g = app.g, F = E.ref.fight, win = E.enc.ch[F.k].win || {}; const o = G.fightDone(g, F.foes, win, r); delete E.ref.fight; E.ref.over = 1; o.over = o.won ? 'Won' : o.dead ? 'Lost' : 'You ran'; E.out = o; E.phase = 'said'; snd.sfx(o.won ? 'medal' : 'sad'); save(); },
  on() {
    const E = app.enc, g = app.g; snd.sfx('click');
    if (E.out && E.out.dead && !E.lost) { const r = G.shipLost(g); E.lost = r; E.out = { dead: r.dead, over: r.dead ? 'The end' : 'The pod', title: r.dead ? 'Lost with all hands' : 'You are alive', text: r.dead ? 'There was no pod. The lanes keep what they take. On seven worlds a clerk crosses out a name, and somebody pours one on the floor.' : `The pod comes down hard outside ${G.PLANETS[r.to].name}. What is left of the ship is dragged in behind it. The hold is gone. The salvage crew ${r.fee ? `take ${fmt(r.fee)}c for the tow` : 'look at your purse and wave you on'}.${r.gone && r.gone.lost ? ` ${r.gone.lost.name} did not get out.` : ''}`, fx: [] }; E.out.dead = false; E.gone = r.dead; snd.play('hush', { L: 0 }); save(); draw(); return; }
    const d = E.done, gone = E.gone; app.enc = null; if (gone) { afterTurn(G.endTurn(g)); return; } d(!!E.lost);
  }
};

/* a meeting in port */
app.screens.meet = {
  back: false, guard: () => (cap().visit.pending ? null : 'port'), title: () => G.PLANETS[cap().loc].name,
  html() { const e = app.enc && app.enc.enc, h = card.html(); return e && e.who && app.enc.phase !== 'fight' ? `<div class="tale"><div class="frame tall">${face(e.who, { w: 420 })}</div>${h}</div>` : `<div class="stagecard">${h}</div>`; },
  enter() { const c = cap(), p = c.visit.pending, bar = G.BAR.some((x) => x.id === p.id); import('./port.js').then((m) => m.showCity(bar ? 'cantina' : 'alley')); if (!app.enc && !G.encounter(app.g, p)) { c.visit.pending = null; save(); nav.swap('port'); return; } if (!app.enc) { open(p, () => { c.visit.pending = null; save(); if (nav.nav.i > 0 && /^port/.test(nav.nav.stack[nav.nav.i - 1] || '')) nav.back(); else nav.swap('port'); }, bar ? 'bar' : 'alley'); draw(); } },
  pick: (k) => card.pick(k), guns: () => card.guns(), crew: () => card.crew(), on: () => card.on()
};
