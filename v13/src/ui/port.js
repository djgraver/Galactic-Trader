/* A world, from the landing pad: the doors, the news, and the way out. */
import { app, nav, snd, G, esc, btn, scene, draw, $, $$, cap, cr, fmt, save } from './app.js';
import { ic } from './icons.js';
import { city } from '../gfx/city.js';
import { face } from './start.js';
import { startTurn, endTurn } from './flow.js';
import { venues } from './venues.js';

export const DOORS = [['market', 'Market', '1'], ['bank', 'Bank', '2'], ['exchange', 'Exchange', '3'], ['yard', 'Shipyard', '4'], ['fuel', 'Fuel dock', '5'], ['cantina', 'Cantina', '6'], ['office', 'Property', '7'], ['alley', 'Back alley', '8'], ['jobs', 'Jobs board', '9'], ['parlour', 'Parlour', '0']];
export const openDoors = (p) => DOORS.filter(([v]) => (v === 'parlour' ? G.PLANETS[p].gambling : v === 'fuel' ? G.PLANETS[p].fuelSold : true));
const nameOf = (v) => (DOORS.find((d) => d[0] === v) || ['', ''])[1];
const cityKey = () => { const c = cap(); return `city:${c.loc}:${c.visit.night ? 1 : 0}:${c.ship.id}:${Math.min(6, c.ship.guns)}`; };
const music = () => { const g = app.g, c = cap(), x = G.crisisAt(g, c.loc); snd.play(x && x.kind === 'hush' ? 'hush' : G.PLANETS[c.loc].id, { L: 1 }); };
export const showCity = (focus) => { const c = cap(); music(); document.body.style.setProperty('--acc', G.PLANETS[c.loc].neon); return scene(cityKey(), (st) => { const v = city(st, c.loc, { night: c.visit.night, ship: { id: c.ship.id, guns: Math.min(6, c.ship.guns) } }); v.goto(focus); if (focus) v.jumpcut(); return v; }).then((v) => { if (v && v.goto) { v.goto(focus); } return v; }); };

function calls(g, c) {
  const L = [], ch = G.chapter(c), w = c.wage; if (G.mainHere(g, c)) { const who = G.GIVERS[ch.who][0]; L.push(btn(who, 'go', { arg: 'story', key: 'Q', cls: 'call story', icon: 'star', sub: 'The Ninth Lane' })); }
  if (w.due) L.push(btn(w.strike ? 'The crew are on strike' : 'Payday', 'wages', { key: 'W', cls: 'call' + (w.strike ? ' alarm' : ''), icon: 'wage', sub: `${fmt(w.due)}c owed` }));
  const r = G.rivalHere(g, c); if (r >= 0 && !c.visit.rivalSeen) L.push(btn(G.RIVALS[r].name, 'go', { arg: 'rival', key: 'R', cls: 'call', icon: 'flag', sub: 'Your rival is in port' }));
  if (c.visit.offer && !G.ownedBy(g, c.loc)) L.push(btn('Property for sale', 'door', { arg: 'office', cls: 'call', icon: 'office', sub: G.facDef(c.visit.offer.type).name }));
  return L.join('');
}
let off = null, dragX = null;
app.screens.port = {
  title: (v) => (v ? nameOf(v) : G.PLANETS[cap().loc].name),
  guard(v) { if (startTurn() && app.g.over) return 'end'; if (v && !openDoors(cap().loc).some((d) => d[0] === v)) return 'port'; return null; },
  html(v) {
    const g = app.g, c = cap(), P = G.PLANETS[c.loc]; if (v) return venues.frame(v, nameOf(v));
    const x = G.crisisAt(g, c.loc), n = (c.visit.notes || []).filter((y) => !/business with you|property is for sale|Payday|on strike/i.test(y.t)), cast = (d) => { const k = G.keeper(c.loc, d); return k ? k[3] : ''; };
    return `<div class="doors" aria-label="Doors">${openDoors(c.loc).map(([d, nm, k]) => `<button type="button" class="door ${d}" data-act="door" data-arg="${d}" data-key="${k}"><i>${ic(d)}</i><span><b>${nm}</b><small>${cast(d)}</small></span><kbd>${k}</kbd></button>`).join('')}</div>
      <aside class="arrival panel${app.landed ? ' landed' : ''}" data-keep="arr"><p class="over">${P.type}, ${c.visit.night ? 'night' : 'day'}<span>Turn ${g.turn}</span></p><h2>${P.name}</h2><p class="short">${P.short}</p>${x ? `<p class="crisis ${x.kind}"><b>${G.CRISES[x.kind].icon} ${G.CRISES[x.kind].name}</b> ${x.turns} turn${x.turns > 1 ? 's' : ''} left</p>` : ''}
      ${n.length ? `<ul class="notes">${n.map((y) => `<li class="${y.k}">${y.t}</li>`).join('')}</ul>` : ''}<div class="calls">${calls(g, c)}</div></aside>
      <div class="depart">${btn('Chart a course', 'go', { arg: 'chart', key: 'C', cls: 'gold big', icon: 'chart', off: c.wage.strike ? 'The crew are on strike. Pay them, or wait.' : false })}${btn('End turn', 'endturn', { key: 'T', icon: 'turn', sub: 'Stay a day' })}</div>`;
  },
  enter(v) { app.landed = false; showCity(v || null).then(() => { if (nav.page() === 'port') this.place(); }); if (!off) off = app.stage.onTick(() => this.place()); if (v && venues.enter) venues.enter(v); if (app.g.intro && !v) { app.g.intro = 0; save(); setTimeout(() => { if (nav.page() === 'port' && !nav.modal()) nav.open('help'); }, 900); } },
  leave(from, to) { if (!to.startsWith('port') && off) { off(); off = null; } if (from.includes('/') && venues.leave) venues.leave(from.split('/')[1]); },
  drawn(v) { if (!v) this.place(true); if (v && venues.drawn) venues.drawn(v); const m = $('.doors'); if (m) this.drag(m); },
  /* the plaques hang from the buildings: every frame they are put back over their doors */
  place(now) {
    const w = $('.doors'); if (!w || app.sub) return; const v = app.view; if (!v || !v.spots || !v.project) { w.classList.add('wait'); return; } if (w.dataset.n && !now && (this.f = (this.f || 0) + 1) % 2) return; w.dataset.n = 1; const L = [], W = innerWidth, H = innerHeight, st = document.body.classList.contains('port') ? 0.6 : 1, area = $('#main').getBoundingClientRect(), x0 = area.left + 6, top = area.top + 6, bot = area.bottom - 8;
    $$('.door', w).forEach((b) => { const s = v.spots[b.dataset.arg]; if (!s) { b.hidden = true; return; } const q = v.project(s.at); if (!q) { b.style.visibility = 'hidden'; return; } b.style.visibility = ''; if (!b.w || now) { b.w = b.offsetWidth; b.h = b.offsetHeight; } L.push({ b, x: q[0], y: q[1] - b.h * 0.2, w: b.w, h: b.h }); });
    L.sort((a, b) => b.y - a.y); const arr = $('.arrival'), dep = $('.depart'), R = [arr, dep].filter(Boolean).map((e) => e.getBoundingClientRect()); if (st < 1) R.length = 0;
    for (let it = 0; it < 6; it++) for (let i = 0; i < L.length; i++) { const a = L[i]; a.x = Math.max(x0 + a.w / 2, Math.min(W - a.w / 2 - 6, a.x)); a.y = Math.max(top + a.h / 2, Math.min(bot - a.h / 2, a.y)); for (const r of R) if (a.x - a.w / 2 < r.right + 8 && a.x + a.w / 2 > r.left - 8 && a.y - a.h / 2 < r.bottom + 8 && a.y + a.h / 2 > r.top - 8) { if (r.left < W * 0.4) a.x = r.right + 10 + a.w / 2; else a.x = r.left - 10 - a.w / 2; } for (let j = i + 1; j < L.length; j++) { const b = L[j], dx = Math.abs(a.x - b.x) - (a.w + b.w) / 2 - 6, dy = Math.abs(a.y - b.y) - (a.h + b.h) / 2 - 5; if (dx < 0 && dy < 0) { if (dx > dy * 1.6) { const s = Math.sign(b.x - a.x || 1) * dx / 2; a.x += s; b.x -= s; } else { const s = Math.sign(b.y - a.y || -1) * dy / 2; a.y += s; b.y -= s; } } } }
    L.forEach((a) => { a.b.style.transform = `translate(${(a.x - a.w / 2).toFixed(1)}px,${(a.y - a.h / 2).toFixed(1)}px)`; }); w.classList.remove('wait');
  },
  drag(m) { /* on a narrow screen the square is wider than the glass: slide it */
    if (this.dragged) return; this.dragged = true; const c = $('#gl'); let x0 = null, p0 = 0; const lim = () => (app.narrow ? 26 : 9); addEventListener('pointerdown', (e) => { if (nav.page() !== 'port' || nav.modal() || (e.target !== c && !e.target.classList.contains('doors') && e.target.id !== 'main')) return; x0 = e.clientX; p0 = app.view ? app.view.pan || 0 : 0; }); addEventListener('pointermove', (e) => { if (x0 === null || !app.view) return; app.view.pan = Math.max(-lim(), Math.min(lim(), p0 - (e.clientX - x0) * (app.narrow ? 0.09 : 0.02))); }); const end = () => { x0 = null; }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
  },
  /* a click beside an open door's window steps back out into the street. Not with a stake on the table, and not by a thumb that slipped off the edge */
  outside(v, e) { if (!v || (venues.busy && venues.busy(v))) return; const p = $('.venue'), r = p && p.getBoundingClientRect(), m = 14; if (!r || (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m)) return; app.acts.back(); },
  door(v) { snd.sfx('open'); nav.go('port/' + v); }, hop(v) { snd.sfx('open'); nav.swap('port/' + v); },
  endturn() { endTurn(); },
  wages() { snd.sfx('open'); nav.open('wages'); }
};
