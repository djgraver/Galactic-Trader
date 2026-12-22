/* One host for every game: the briefing, the countdown, the clock, the read-outs, the pause, and the reckoning. */
import { app, nav, snd, buzz, G, esc, btn, fmt, $, $$, scene, bar, fxChips, draw, save, toast } from './app.js';
import { ic } from './icons.js';
import { Input, pads } from '../games/input.js';
import * as combat from '../games/combat.js';
import * as light from '../games/light.js'; import * as sunken from '../games/sunken.js'; import * as bore from '../games/bore.js'; import * as courier from '../games/courier.js'; import * as ghost from '../games/ghost.js'; import * as reson from '../games/reson.js'; import * as levi from '../games/levi.js';
import * as THREE from 'three';

export const GAMES = { light, sunken, bore, courier, ghost, reson, levi, combat };
export const MEDAL = ['No medal', 'Bronze', 'Silver', 'Gold'];
const MC = ['', '#c9763e', '#cfd8e0', '#f5c542'];
export const medal = (k) => `<svg class="medal m${k}" viewBox="0 0 48 48" aria-label="${MEDAL[k]}" role="img"><path d="M24 3l3.200 4.600 5.300-2 1.200 5.500 5.600.4-1.300 5.500 4.700 3-3.600 4.400 3 4.800-5.200 2 .7 5.600-5.600-.6-1.700 5.400-5-2.600L21.500 43l-3.800-4.200-5 2.600-1.700-5.400-5.600.6.7-5.600-5.200-2 3-4.800L.3 19.800l4.700-3-1.300-5.500 5.600-.4 1.200-5.500 5.300 2z" transform="translate(1.500 1)" fill="${MC[k] || '#4a4038'}"/><circle cx="24" cy="24" r="13.500" fill="#15110e"/><circle cx="24" cy="24" r="11.500" fill="none" stroke="${MC[k] || '#4a4038'}" stroke-width="1.400"/><text x="24" y="29.500" text-anchor="middle" font-family="Federo" font-size="15" fill="${MC[k] || '#8a7a68'}">${['', 'III', 'II', 'I'][k]}</text></svg>`;
const TRACK = { light: 'hush', sunken: 'karthosu', bore: 'ferrox', courier: 'combat', ghost: 'nihil', levi: 'combat', combat: 'combat' };

/* opts: seed, extra options for the game, reward(medal, score) -> {text, fx}; for combat: foes, me, title. after(result) runs when the player leaves. */
let builds = 0;
export function play(id, opts, after) { app.game = { id, opts, after, phase: 'brief' }; nav.go('game'); }

const P = { S: null, inp: null, acc: 0, off: null, pops: [], last: {} };
const meta = () => { const A = app.game, M = GAMES[A.id]; return M.meta || { name: A.opts.title || 'To arms', brief: A.opts.brief || 'Win, or stay alive long enough to run.', how: M.how, touch: M.touch, tip: 'Guns track whatever you line up with. Send steam to the shield when it gets hot, and to the guns when it gets quiet.', medals: null }; };
const howList = (m) => `<dl class="how">${m.how.map(([k, t]) => `<div><dt>${k.split(/ or | \(hold\)/).length > 1 || k.length > 12 ? `<kbd>${k}</kbd>` : `<kbd>${k}</kbd>`}</dt><dd>${t}</dd></div>`).join('')}</dl>`;
const touchHow = (m) => { const t = m.touch, l = []; if (t.stick) l.push([t.stick === 'cross' ? 'Arrows' : 'Stick', m.how[0][1]]); if (t.lanes) l.push(['Lanes', 'tap each one as the note lands, and hold for the long ones']); (t.btn || []).forEach(([a, n]) => { const k = { fire: /Space/, alt: /Shift/, c: /^C/, f: /^F/ }[a], h = m.how.find((x) => k && k.test(x[0])); if (h) l.push([n, h[1]]); }); if (t.row) { const h = m.how.find((x) => /^1/.test(x[0])); if (h) l.push(['Top row', h[1]]); } return `<dl class="how">${l.map(([k, x]) => `<div><dt><kbd class="on">${k}</kbd></dt><dd>${x}</dd></div>`).join('')}</dl>`; };

app.screens.game = {
  needs: true, bars: false, back: false, guard: () => (app.game ? null : 'port'), title: () => meta().name,
  html() {
    const A = app.game, m = meta(), c = G.cap(app.g), best = c.best[A.id];
    const hud = `<div class="hud" id="hud"><div class="h-l"><div class="h-score" id="h-score"></div><div class="h-count" id="h-count"></div></div><div class="h-m"><div class="h-time" id="h-time"></div><div class="h-foes" id="h-foes"></div></div><div class="h-r"><div class="h-ammo" id="h-ammo"></div></div><div class="h-bars" id="h-bars"></div><div class="h-pips" id="h-pips"></div><div class="h-note" id="h-note"></div><div class="h-say" id="h-say" aria-live="polite"></div><div class="h-pop" id="h-pop"></div></div><button type="button" class="btn nav pausebtn" data-act="pause" aria-label="Pause">${ic('pause')}</button><div class="pads" id="pads" hidden></div>`;
    if (A.phase === 'brief') return `<div class="panel brief"><header class="ph"><h2>${m.name}</h2></header><div class="pb" data-keep="br"><p class="lead">${m.brief}</p>${A.opts.foes ? `<ul class="foes">${A.opts.foes.map((f) => `<li><b>${f.name}</b></li>`).join('')}</ul>` : ''}${app.touch ? touchHow(m) : howList(m)}<p class="tip">${m.tip}</p>${m.medals ? `<ul class="medals">${[1, 2, 3].map((k) => `<li>${medal(k)}<span>${fmt(m.medals[k - 1])}</span></li>`).join('')}</ul>${best ? `<p class="note">Your best: ${fmt(best)}</p>` : ''}` : ''}</div><footer class="pf">${btn(A.opts.leave || 'Not now', 'leave', { cls: 'ghost', key: 'Esc' })}${btn('Begin', 'begin', { key: 'Enter', cls: 'gold big' })}</footer></div>`;
    if (A.phase === 'done') { const k = A.medal, r = A.out || { text: '', fx: [] }; return `<div class="panel brief result m${k}"><div class="pb">${medal(k)}<h2>${k ? MEDAL[k] : m.name}</h2><p class="big">${fmt(A.score)}</p>${k < 3 ? `<p class="note">${['Bronze', 'Silver', 'Gold'][k]} was at ${fmt(m.medals[k])}</p>` : ''}<p class="lead">${r.text}</p>${fxChips(r.fx)}</div><footer class="pf">${btn('Go on', 'finish', { key: 'Enter', cls: 'gold big' })}</footer></div>`; }
    return hud + (A.phase === 'pause' ? `<div class="veil"></div><div class="panel brief paused"><header class="ph"><h2>Paused</h2></header><div class="pb">${app.touch ? touchHow(m) : howList(m)}</div><footer class="pf">${btn(A.id === 'combat' ? 'Leave it to the crew' : 'Stop here', 'giveup', { key: 'G', cls: 'ghost', sub: A.id === 'combat' ? oddsWord(G.autoOdds(app.g, c, A.opts.kinds)) : 'Keep the score so far' })}${btn('Resume', 'resume', { key: 'Enter', cls: 'gold big' })}</footer></div>` : '');
  },
  enter() { if (app.game.phase !== 'brief') return; const A = app.game; this.build(); snd.sfx('open'); },
  /* the world of the game is already there behind the briefing */
  build() {
    const A = app.game, M = GAMES[A.id]; P.S = null; scene('game' + A.id + A.opts.seed + ':' + ++builds, (st) => {
      const ctx = { stage: st, snd, touch: app.touch, buzz, say, pop }; const o = { ...A.opts }; const S = M.make(ctx, o); P.S = S; return S.view;
    }, 300).then(() => { if (app.game !== A) return; if (!P.S) { toast('That would not start. Try again.', 'bad'); nav.back(); } else if (A.want) app.screens.game.begin(); });
  },
  leave(from, to) { stop(); app.playing = false; document.body.classList.remove('playing'); nav.nav.hold = null; if (app.game && !to.startsWith('game')) { const A = app.game; if (A.phase === 'brief' || A.phase === 'done') app.game = null; } },
  begin() { const A = app.game; if (!P.S) { A.want = true; return; } snd.sfx('click'); A.phase = 'count'; draw(); count(); }, finish() { const A = app.game; app.game = null; snd.sfx('click'); A.after(A); },
  pause() { pause(); }, resume() { resume(); }, giveup() { giveUp(); },
  esc() { const A = app.game; if (A.phase === 'brief') nav.back(); else if (A.phase === 'pause') resume(); else if (A.phase === 'done') this.finish(); else pause(); }
};
app.screens.game.acts = { leave: () => { snd.sfx('back'); nav.back(); } };
export const oddsWord = (p) => (p >= 0.85 ? 'Almost certain to win' : p >= 0.68 ? 'Good odds' : p >= 0.5 ? 'About even' : p >= 0.3 ? 'Poor odds' : 'They would need a miracle');

/* ---------- the clock ---------- */
function count() {
  const A = app.game, M = GAMES[A.id], m = meta(); app.playing = true; document.body.classList.add('playing'); nav.nav.hold = pause; P.inp = new Input((M.meta && M.meta.keys) || null); P.inp.start(); P.inp.onPress = (k) => { if (k === 'ok') P.inp.p.fire = 1; }; if (app.touch) pads($('#pads'), P.inp, m.touch); addEventListener('keydown', pkey, true);
  if (!(M.meta && M.meta.music === false)) snd.play(TRACK[A.id], { L: 0, organ: (A.opts.kinds || []).includes('dread'), fade: 0.5 }); else snd.silence(0.4);
  hud(true); const n = app.set.fast ? 0 : 3; let k = n; const tick = () => { if (app.game !== A || A.phase !== 'count') return; if (k > 0) { say(String(k), 'num', 900); snd.sfx('count'); k--; P.tm = setTimeout(tick, 700); } else { say('Go', 'num', 700); snd.sfx('go'); start(); } }; tick();
}
function start() { const A = app.game; A.phase = 'run'; P.acc = 0; if (P.S.begin) P.S.begin(); if (P.off) P.off(); P.off = app.stage.onTick(frame); }
function frame(dt) {
  const A = app.game, S = P.S; if (!A || A.phase !== 'run' || !S) return; P.acc = Math.min(P.acc + dt, 0.25); let n = 0;
  while (P.acc >= 1 / 60) { P.acc -= 1 / 60; S.step(1 / 60, P.bot ? P.bot() : P.inp.read()); n++; if (S.done()) break; }
  if (n) { const L = S.level && S.level(); if (L !== null && L !== undefined && L !== P.L) { P.L = L; snd.level(L); } hud(); } if (S.done()) end();
}
function end() {
  const A = app.game, S = P.S; A.result = S.result(); stop(); app.playing = false; document.body.classList.remove('playing'); nav.nav.hold = null;
  if (A.id === 'combat') { app.game = null; A.after(A.result); return; }
  finish(A.result.score);
}
function finish(score) { const A = app.game, m = meta(); A.score = score; A.medal = m.medals.filter((x) => score >= x).length; A.phase = 'done'; A.out = A.opts.reward ? A.opts.reward(A.medal, score) : null; snd.play(G.PLANETS[G.cap(app.g).loc].id, { L: 1 }); snd.sfx(A.medal >= 3 ? 'medal' : A.medal ? 'good' : 'sad'); save(); draw(); const b = $('.brief .gold'); if (b) b.focus(); }
function stop() { clearTimeout(P.tm); if (P.off) { P.off(); P.off = null; } if (P.inp) { P.inp.stop(); P.inp = null; } removeEventListener('keydown', pkey, true); P.L = undefined; P.bot = null; }
const pkey = (e) => { if ((e.code === 'KeyP' || e.key === 'Escape') && !e.repeat) { e.preventDefault(); e.stopPropagation(); if (app.game && app.game.phase === 'pause') resume(); else pause(); } };
export function pause() { const A = app.game; if (!A || (A.phase !== 'run' && A.phase !== 'count')) return; A.was = A.phase; A.phase = 'pause'; clearTimeout(P.tm); app.playing = false; document.body.classList.remove('playing'); if (P.S.pause) P.S.pause(true); if (P.inp) P.inp.stop(); app.stage.frozen = true; snd.sfx('back'); draw(); hud(true); const b = $('.paused .gold'); if (b) b.focus(); }
function resume() { const A = app.game; if (!A || A.phase !== 'pause') return; A.phase = A.was; app.playing = true; document.body.classList.add('playing'); app.stage.frozen = false; if (P.S.pause) P.S.pause(false); draw(); P.inp.start(); if (app.touch) pads($('#pads'), P.inp, meta().touch); hud(true); if (A.was === 'count') { stop(); count(); } }
function giveUp() {
  const A = app.game, S = P.S, c = G.cap(app.g); app.stage.frozen = false; if (S.pause) S.pause(false); if (A.id !== 'combat') { stop(); nav.nav.hold = null; finish(S.result().score); return; }
  const h = c.ship.hull; c.ship.hull = Math.max(1, S.S.me.hull); const r = G.autoFight(app.g, c, A.opts.kinds); c.ship.hull = h; stop(); nav.nav.hold = null; app.game = null; A.after(r);
}
/* for the tests: let a bot take the wheel */
app.botPlay = (skill = 0.7) => { const M = GAMES[app.game.id]; P.bot = M.bot(P.S.S, skill); };
app.peek = () => P; app.simTick = frame;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ---------- read-outs ---------- */
const mmss = (t) => { const s = Math.ceil(t); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
const set = (id, h) => { if (P.last[id] === h) return; P.last[id] = h; const e = $('#' + id); if (e) e.innerHTML = h; };
function hud(fresh) {
  if (fresh) P.last = {}; const S = P.S; if (!S) return; const h = S.hud(), m = meta();
  if (h.score !== undefined) { const nx = m.medals.findIndex((x) => h.score < x), k = nx < 0 ? 3 : nx; set('h-score', `<small>Score</small><b>${fmt(h.score)}</b>${m.medals ? `<span>${k ? medal(k) : ''}${nx >= 0 ? `${['Bronze', 'Silver', 'Gold'][nx]} at ${fmt(m.medals[nx])}` : 'Gold'}</span>` : ''}`); }
  set('h-count', [h.count, h.count2].filter(Boolean).map(([l, t]) => `<div><small>${l}</small><b>${t}</b></div>`).join(''));
  set('h-time', h.time !== undefined ? `<b class="${h.time < 10 ? 'low' : ''}">${mmss(h.time)}</b><small>${h.timeLabel || ''}</small>` : '');
  set('h-foes', h.foes ? h.foes.map(([n, f, boss]) => `<div class="${boss ? 'boss' : ''}"><small>${n}</small>${bar(f, 'foe')}</div>`).join('') : '');
  set('h-ammo', h.ammo ? `<small>${h.ammo[0]}</small><span class="am">${Array.from({ length: h.ammo[2] }, (_, i) => `<i class="${i < h.ammo[1] ? 'on' : ''}"></i>`).join('')}</span>${h.cd ? `<small>reloading</small>` : ''}` : '');
  if (h.bars) { const key = h.bars.map((b) => b[0]).join(); if (P.last.bk !== key || fresh) { P.last.bk = key; $('#h-bars').innerHTML = h.bars.map(([id]) => `<div id="b-${id}"><small></small>${bar(1, id)}</div>`).join(''); } h.bars.forEach(([id, l, v, w]) => { const e = $('#b-' + id); if (!e) return; const s = e.firstChild; if (s.textContent !== l) s.textContent = l; e.classList.toggle('warn', !!w); e.lastChild.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`; }); } else if (P.last.bk) { P.last.bk = ''; $('#h-bars').innerHTML = ''; }
  set('h-pips', h.pips ? h.pips.map(([k, l, n]) => `<div><kbd>${k}</kbd><small>${l}</small><i class="pips">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</i></div>`).join('') : '');
  set('h-note', h.flee ? `Lighting the drive ${bar(h.flee, 'flee')}` : h.note || '');
}
let sayT = 0;
export function say(t, k = '', ms = 1700) { const e = $('#h-say'); if (!e) return; const d = document.createElement('p'); d.className = k; d.textContent = t; if (e.children.length > 1 || k === 'num') e.innerHTML = ''; e.append(d); clearTimeout(sayT); setTimeout(() => d.remove(), ms); }
const V = new THREE.Vector3();
function pop(text, x, y, z, color) { const e = $('#h-pop'), st = app.stage; if (!e || !st.view) return; let sx = st.w / 2, sy = st.h * 0.42; if (x !== undefined && x !== null) { V.set(x, y, z).project(st.view.camera); if (V.z > 1) return; sx = (V.x + 1) / 2 * st.w; sy = (1 - V.y) / 2 * st.h; } if (e.children.length > 14) e.firstChild.remove(); const d = document.createElement('b'); d.textContent = text; d.style.cssText = `left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px;color:${color || '#f0c987'}`; e.append(d); setTimeout(() => d.remove(), 900); }
