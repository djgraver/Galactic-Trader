/* The title, the crew list, and handing over the wheel. */
import { app, nav, snd, G, esc, btn, scene, redraw, save, load, forget, toast, $, bar, draw } from './app.js';
import { ic } from './icons.js';
import { title } from '../gfx/views.js';
import { portrait } from '../gfx/busts.js';
import { shipPic } from '../gfx/stills.js';

export const face = (name, o = {}) => `<img class="face" src="${portrait(app.stage, name, { seed: o.seed, neon: o.neon, w: o.w || 320 })}" alt="${o.alt === undefined ? 'Portrait of ' + esc(name) : esc(o.alt)}" draggable="false">`;
const TAGS = ['Seven worlds. One hold. No refunds.', 'Buy low, sell high, stay warm.', 'Every lane has teeth.', 'The Crown thanks you for your taxes.', 'Somewhere out there, something is singing.', 'Fortune favours the insured.', 'All cargo is legal until it is opened.', 'Mind the gap between worlds.'];
const tag = TAGS[Math.floor(Math.random() * TAGS.length)];

let install = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; if (nav.page() === 'title') draw(); });
app.screens.title = {
  needs: false, bars: false, back: false,
  html() {
    const g = app.g || (app.g = load()), c = g && G.cap(g);
    return `<div class="title"><h1><span>Galactic</span><span>Trader</span></h1><p class="tag">${tag}</p><div class="menu">
      ${g ? btn('Continue', 'cont', { key: 'Enter', cls: 'gold big', sub: `${esc(c.name)}, turn ${g.turn}, ${G.PLANETS[c.loc].name}` }) : ''}
      ${btn('New voyage', 'fresh', { key: g ? 'N' : 'Enter', cls: g ? 'big' : 'gold big' })}
      <div class="row">${btn('How to play', 'modal', { arg: 'help', key: 'H', icon: 'help' })}${btn('Settings', 'modal', { arg: 'sound', key: 'S', icon: 'sound' })}</div>
      ${install ? btn('Install the game', 'install', { icon: 'install', cls: 'ghost' }) : ''}</div></div>`;
  },
  enter() { scene('title', (st) => title(st), 500); snd.play('title', { L: 1 }); },
  cont() { snd.sfx('go'); nav.go('port'); },
  fresh() { snd.sfx('open'); nav.go('new'); },
  async install() { if (!install) return; install.prompt(); await install.userChoice; install = null; draw(); }
};

/* ---------- a new voyage ---------- */
const blank = (k) => { const name = G.anyName(); return { name, roll: 0, ship: G.SHIPS[k % 4].id }; };
let D = null, tm = 0; const seedOf = (x) => x.name.trim() + (x.roll ? '#' + x.roll : '');
const stat = (l, v, max, t) => `<div class="stat"><span>${l}</span>${bar(v / max)}<b>${t}</b></div>`;
app.screens.new = {
  needs: false, bars: false,
  html() {
    if (!D) D = { caps: [blank(0)], at: 0, mode: 'career', diff: 'captain' }; const x = D.caps[D.at], b = G.bio(seedOf(x));
    return `<div class="panel newgame"><header class="ph">${btn('Back', 'back', { icon: 'back', cls: 'small ghost', key: 'Esc' })}<h2>New voyage</h2></header><div class="pb" data-keep="new">
      <div class="seats" role="tablist" aria-label="Captains">${D.caps.map((c, i) => `<button type="button" role="tab" aria-selected="${i === D.at}" class="tab" data-act="seat" data-arg="${i}">${esc(c.name || 'Captain ' + (i + 1))}</button>`).join('')}${D.caps.length < 4 ? btn('Add a captain', 'add', { cls: 'small ghost', sub: 'Pass and play' }) : ''}${D.caps.length > 1 ? btn('Remove', 'cut', { cls: 'small ghost' }) : ''}</div>
      <div class="ng">
        <section class="who"><div class="frame">${face(x.name, { seed: seedOf(x) })}</div><label>Captain<input id="nm" maxlength="20" value="${esc(x.name)}" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><p class="bio" id="bio"><b>${b.title}</b> ${b.line}</p><div class="row">${btn('New name', 'name', { cls: 'small', icon: 'dice' })}${btn('New face', 'roll', { cls: 'small', icon: 'eye' })}</div></section>
        <section class="ships">${G.SHIPS.map((s) => `<button type="button" class="shipc${s.id === x.ship ? ' on' : ''}" data-act="ship" data-arg="${s.id}" aria-pressed="${s.id === x.ship}"><img src="${shipPic(app.stage, s.id, s.guns)}" alt="" draggable="false"><h3>${s.name}</h3><p>${s.desc}</p>${stat('Hold', s.cargo, 80, s.cargo)}${stat('Warp', s.speed, 2.2, s.speed.toFixed(1))}${stat('Tank', s.fuel, 200, s.fuel)}${stat('Hull', s.hull, 170, s.hull)}${stat('Guns', s.guns, 4, s.guns)}</button>`).join('')}</section>
      </div>
      <div class="opts"><fieldset><legend>The race</legend>${Object.keys(G.MODES).map((k) => opt('mode', k, G.MODES[k].name, G.MODES[k].note, D.mode === k)).join('')}</fieldset><fieldset><legend>The danger</legend>${Object.keys(G.DIFF).map((k) => opt('diff', k, G.DIFF[k].name, G.DIFF[k].note, D.diff === k)).join('')}</fieldset></div>
      </div><footer class="pf">${app.g || load() ? '<span class="note">This replaces the voyage you have saved.</span>' : ''}${btn('Cast off', 'begin', { key: 'Enter', cls: 'gold big' })}</footer></div>`;
  },
  enter() { scene('title', (st) => title(st), 400); snd.play('title', { L: 1 }); },
  drawn() { const i = $('#nm'); i.addEventListener('input', () => { const x = D.caps[D.at]; x.name = i.value; x.roll = 0; clearTimeout(tm); tm = setTimeout(() => { const f = $('.who .face'), b = G.bio(seedOf(x)); if (f) { f.src = portrait(app.stage, x.name || 'Nameless', { seed: seedOf(x), w: 320 }); $('#bio').innerHTML = `<b>${b.title}</b> ${b.line}`; const t = $(`.seats [data-arg="${D.at}"]`); if (t) t.textContent = x.name || 'Captain ' + (D.at + 1); } }, 260); }); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); }); },
  seat(i) { D.at = +i; snd.sfx('tick'); draw(); }, add() { D.caps.push(blank(D.caps.length)); D.at = D.caps.length - 1; snd.sfx('stamp'); draw(); }, cut() { D.caps.splice(D.at, 1); D.at = Math.max(0, D.at - 1); snd.sfx('back'); draw(); },
  name() { const x = D.caps[D.at]; x.name = G.anyName(); x.roll = 0; snd.sfx('gear'); draw(); }, roll() { D.caps[D.at].roll++; snd.sfx('gear'); draw(); }, ship(id) { D.caps[D.at].ship = id; snd.sfx('clunk'); draw(); },
  mode(k) { D.mode = k; snd.sfx('tick'); draw(); }, diff(k) { D.diff = k; snd.sfx('tick'); draw(); },
  begin() { forget(); app.story = app.game = null; app.g = G.newGame({ mode: D.mode, diff: D.diff, caps: D.caps.map((c) => ({ name: c.name, ship: c.ship, seed: seedOf(c) || 'nameless' })) }); app.g.intro = 1; app.g.hand = app.g.caps.length > 1; D = null; app.key = ''; save(); snd.sfx('launch'); nav.base(app.g.hand ? 'pass' : 'port'); }
};
const opt = (act, id, name, note, on) => `<button type="button" class="opt${on ? ' on' : ''}" data-act="${act}" data-arg="${id}" aria-pressed="${on}"><b>${name}</b><small>${note}</small></button>`;

/* ---------- pass and play ---------- */
app.screens.pass = {
  bars: false, back: false, guard: () => (app.g.hand ? null : 'port'),
  html() { const g = app.g, c = G.cap(g); return `<div class="panel pass"><div class="frame">${face(c.name, { seed: c.seed })}</div><p class="over">Turn ${g.turn}</p><h2>${esc(c.name)}</h2><p>Take the wheel. Everyone else, look at the stars for a minute.</p>${btn('I have the wheel', 'take', { key: 'Enter', cls: 'gold big' })}</div>`; },
  enter() { scene('title', (st) => title(st), 400); snd.play('title', { L: 0 }); },
  take() { app.g.hand = false; snd.sfx('bell'); save(); nav.base('port'); }
};
