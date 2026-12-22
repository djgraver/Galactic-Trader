/* The app: settings, saving, sound, the stage behind the glass, and the one place that turns an address into a screen. */
import { Stage } from '../gfx/stage.js';
import { snd, buzz } from '../audio/audio.js';
import { touchy } from '../games/input.js';
import * as G from '../core/game.js';
import * as nav from './nav.js';
import { ic } from './icons.js';

export { nav, snd, buzz, G, ic }; export const { esc, fmt } = G;
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const SAVE = 'galactic-trader-13', SET = 'galactic-trader-13-settings';
export const app = { g: null, stage: null, screens: {}, modals: {}, set: { music: 0.8, sfx: 0.9, mute: false, quality: 'auto', calm: false, quick: false }, game: null, story: null, touch: false, view: null, key: '' };

/* ---------- storage ---------- */
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* nothing to remove */ } } };
export function save() { if (app.g) { if (!store.set(SAVE, G.pack(app.g)) && !app.warned) { app.warned = true; toast('This browser will not keep a save. Finish in one sitting.', 'bad'); } } }
export function load() { const t = store.get(SAVE); if (!t) return null; try { return G.unpack(t); } catch (e) { return null; } }
export const forget = () => store.del(SAVE);
export function saveSet() { store.set(SET, JSON.stringify(app.set)); applySet(); }
export function applySet() { snd.vol(app.set.music, app.set.sfx); snd.mute(app.set.mute); document.body.classList.toggle('calm', !!app.set.calm); const q = quality(); if (app.stage && app.stage.ok && app.stage.quality !== q) { app.stage.setQuality(q); app.key = ''; } if (app.stage) app.stage.auto = app.set.quality === 'auto'; }
const quality = () => (app.set.quality !== 'auto' ? app.set.quality : app.touch ? 'low' : (navigator.hardwareConcurrency || 4) >= 8 && devicePixelRatio <= 2 ? 'high' : 'med');

/* ---------- small parts ---------- */
export const cap = () => G.cap(app.g);
export const kbd = (k) => (k ? `<kbd>${k === 'Enter' ? '↵' : k === ' ' ? 'Space' : k}</kbd>` : '');
/* o: cls, arg, key, off (false or the reason), icon, sub, label (spoken) */
export const btn = (text, act, o = {}) => `<button type="button" class="btn ${o.cls || ''}" data-act="${act}"${o.arg !== undefined ? ` data-arg="${esc(o.arg)}"` : ''}${o.key ? ` data-key="${o.key}"` : ''}${o.off ? ` aria-disabled="true" data-why="${esc(o.off === true ? 'Not now' : o.off)}"` : ''}${o.label ? ` aria-label="${esc(o.label)}"` : ''}>${o.icon ? ic(o.icon) : ''}<span class="t">${text}${o.sub ? `<small>${o.sub}</small>` : ''}</span>${kbd(o.key)}</button>`;
export const fxChips = (fx) => (fx && fx.length ? `<ul class="fx">${fx.map((f) => `<li class="${f.k || 'info'}">${f.t}</li>`).join('')}</ul>` : '');
export const bar = (v, c = '') => `<i class="bar ${c}"><i style="transform:scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})"></i></i>`;
export const pips = (n, of) => `<i class="pips" aria-label="${n} of ${of}">${Array.from({ length: of }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</i>`;
export const cr = (n) => `${fmt(n)}<u>c</u>`;
let lastToast = '';
export function toast(t, k = 'info', ms = 3400) { const w = $('#toasts'); if (lastToast === t && w.lastChild && w.lastChild.dataset.t === t) return; lastToast = t; const d = document.createElement('div'); d.className = 'toast ' + k; d.dataset.t = t; d.innerHTML = t; w.append(d); while (w.children.length > 3) w.firstChild.remove(); setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ms); }

/* ---------- the picture behind the glass ---------- */
/* key names a view; asking for the one already on screen does nothing. */
export async function scene(key, make, ms = 320) {
  const st = app.stage; if (!st || !st.ok) return null; if (app.key === key && app.view) return app.view; app.key = key; app.view = null; snd.pump(4.5); const slow = setTimeout(() => cover(true), ms + 60);
  let v = null; try { v = await st.go(async () => { await new Promise((r) => setTimeout(r, 30)); return make(st); }, app.set.calm ? 60 : ms); } catch (e) { console.error(e); } clearTimeout(slow); cover(false); if (app.key !== key) return null; app.view = v; return v;
}
export const cover = (on, t) => { const c = $('#cover'); c.hidden = !on; if (t) $('#covertext').textContent = t; };

/* ---------- drawing ---------- */
let shown = '', shownModal = '';
export const forced = () => { const g = app.g; if (!g) return null; if (g.over) return 'end'; if (g.hand) return 'pass'; if (g.voyage) return 'crossing'; const c = G.cap(g); if (c.visit && c.visit.pending) return 'meet'; return null; };
export function route() {
  const p = nav.page(), m = nav.modal(), [name, sub] = p.split('/'), S = app.screens[name]; if (!S) return nav.swap('title');
  if (S.needs !== false && !app.g) { app.g = load(); if (!app.g) return nav.base('title', 0); }
  if (S.needs !== false && !app.game) { const f = forced(); if (f && name !== f) return nav.swap(f); }
  const to = S.guard && S.guard(sub); if (to) return nav.swap(to);
  if (m && !app.modals[m]) return nav.swap(p);
  if (shown !== p || app.stale) { app.stale = false; const old = app.screens[shown.split('/')[0]]; if (old && old.leave && shown !== p) old.leave(shown, p); shown = p; app.sub = sub; if (app.stage) app.stage.cap = app.touch && !/^(game|crossing|title)/.test(p) ? 30 : 0; draw(true); if (S.enter) S.enter(sub); }
  else if (!m && !shownModal) draw();
  if (m) { const was = shownModal; shownModal = m; drawModal(was !== m); } else if (shownModal) { shownModal = ''; const el = $('#modal'); el.hidden = true; el.innerHTML = ''; $('#app').inert = false; draw(); }
}
const spots = (r) => { const m = {}; $$('[data-keep]', r).forEach((e) => { m[e.dataset.keep] = [e.scrollTop, e.scrollLeft]; }); return m; }, restore = (r, m) => $$('[data-keep]', r).forEach((e) => { const s = m[e.dataset.keep]; if (s) { e.scrollTop = s[0]; e.scrollLeft = s[1]; } });
const fid = (e) => (e && e.dataset && e.dataset.act ? `[data-act="${e.dataset.act}"]${e.dataset.arg !== undefined ? `[data-arg="${CSS.escape(e.dataset.arg)}"]` : ''}` : e && e.id ? '#' + e.id : '');
export function draw(fresh) {
  const S = app.screens[shown.split('/')[0]]; if (!S) return; const main = $('#main'), keepPos = fresh ? {} : spots(main), f = document.activeElement && main.contains(document.activeElement) ? fid(document.activeElement) : '';
  document.body.dataset.screen = shown.split('/')[0]; document.body.dataset.sub = app.sub || ''; main.innerHTML = S.html ? S.html(app.sub) : ''; main.classList.toggle('fresh', !!fresh); if (fresh) { void main.offsetWidth; }
  const bars = S.bars !== false && app.g; $('#top').hidden = !bars; $('#strip').hidden = !bars; if (bars) { drawTop(); drawStrip(); } document.body.classList.toggle('bars', !!bars);
  restore(main, keepPos); if (f) { const e = $(f, main); if (e) e.focus({ preventScroll: true }); } if (S.drawn) S.drawn(app.sub, fresh);
}
export function drawModal(fresh) {
  const M = app.modals[shownModal]; if (!M) return; const el = $('#modal'), pos = fresh ? {} : spots(el), f = document.activeElement && el.contains(document.activeElement) ? fid(document.activeElement) : '';
  el.hidden = false; $('#app').inert = true; el.innerHTML = `<div class="veil" data-act="shut"></div><section class="panel sheet ${shownModal}${fresh ? ' fresh' : ''}" role="dialog" aria-modal="true" aria-label="${esc(M.title())}" tabindex="-1"><header class="ph"><h2>${M.title()}</h2>${btn('Close', 'shut', { icon: 'close', cls: 'small ghost', key: 'Esc' })}</header><div class="pb" data-keep="m">${M.html()}</div></section>`;
  restore(el, pos); const e = (f && $(f, el)) || $('.sheet', el); if (e) e.focus({ preventScroll: true }); if (M.drawn) M.drawn(el);
}
export const redraw = () => { save(); if (shownModal) drawModal(); else draw(); if (!shownModal) return; const S = app.screens[shown.split('/')[0]]; if (S && S.under) draw(); };
export const MENU = [['ship', 'SHIP'], ['quests', 'QUESTS'], ['planets', 'PLANETS'], ['log', 'LOG'], ['sound', 'SOUND'], ['quit', 'NEW/QUIT'], ['help', 'HELP']];
function drawTop() {
  const g = app.g, c = G.cap(g), S = app.screens[shown.split('/')[0]], q = c.quests.active.length, t = S.title ? S.title(app.sub) : '';
  $('#top').innerHTML = `<div class="where">${S.back !== false ? btn('BACK', 'back', { icon: 'back', cls: 'nav', label: 'Back' }) : ''}<b>${t}</b></div><nav>${MENU.map(([id, n]) => `<button type="button" class="btn nav" data-act="modal" data-arg="${id}">${ic(id === 'sound' && app.set.mute ? 'mute' : id)}<span class="t">${id === 'sound' && app.set.mute ? 'MUTED' : n}${id === 'quests' && q ? `<em>${q}</em>` : ''}</span></button>`).join('')}</nav>`;
}
export function drawStrip() {
  const g = app.g, c = G.cap(g), s = c.ship, u = G.used(c), low = s.fuel < G.minCost(g, c), cell = (i, l, v, k = '') => `<span class="cell ${k}">${ic(i)}<span><small>${l}</small><b>${v}</b></span></span>`;
  $('#strip').innerHTML = (g.caps.length > 1 ? `<span class="cell who"><span><small>Captain</small><b>${esc(c.name)}</b></span></span>` : '') + cell('credits', 'Credits', cr(c.credits), 'cash' + (c.credits < 0 ? ' red' : '')) + cell('bank', 'Bank', cr(c.bank), 'green') + (c.loan > 0 ? cell('loan', 'Loan', cr(c.loan), 'red') : '') + cell('hold', 'Hold', `${u}<i>/${s.cargoMax}</i>`) + cell('fuel', 'Fuel', `${s.fuel}<i>/${s.fuelMax}</i>`, low ? 'red' : '') + cell('hull', 'Hull', `${Math.round(s.hull)}<i>/${s.hullMax}</i>`, s.hull < s.hullMax * 0.35 ? 'red' : '') + cell('rep', 'Name', G.rank(c), 'rep') + (c.heat >= 1 ? cell('heat', 'Heat', Math.round(c.heat), c.heat > 40 ? 'red' : '') : '') + (g.playOn ? '<span class="cell tag">PLAYING ON</span>' : '');
}

/* ---------- clicks and keys ---------- */
const find = (act) => { const M = shownModal && app.modals[shownModal], S = app.screens[shown.split('/')[0]] || {}; return (M && M.acts && M.acts[act]) || (S.acts && S.acts[act]) || (typeof S[act] === 'function' && S[act]) || app.acts[act]; };
export function run(act, arg, el) { const f = find(act); if (!f) return; if (nav.nav.pend) return; f(arg, el); }
app.acts = { back: () => { snd.sfx('back'); nav.back(); }, shut: () => { snd.sfx('back'); nav.shut(); }, modal: (m) => { snd.sfx('open'); nav.open(m); }, go: (r) => { snd.sfx('click'); nav.go(r); }, none: () => {} };
let down = null; addEventListener('pointerdown', (e) => { down = e.target; }, { capture: true, passive: true });
/* the bare picture, beside whatever is open: pressed there and let go there */
const bare = (e) => [e.target, down].every((x) => x && (x.id === 'gl' || x.id === 'main' || x.id === 'app' || x === document.body || x === document.documentElement));
function click(e) {
  const b = e.target.closest('[data-act]'); if (!b) { const S = app.screens[shown.split('/')[0]]; if (!shownModal && S && S.outside && bare(e)) S.outside(app.sub, e); return; } if (b.tagName === 'A') e.preventDefault();
  if (b.getAttribute('aria-disabled') === 'true') { snd.sfx('bad'); toast(b.dataset.why, 'bad'); return; } run(b.dataset.act, b.dataset.arg, b);
}
function key(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || app.playing) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range', m = shownModal ? $('#modal') : $('#app');
  if (e.key === 'Escape') { e.preventDefault(); if (typing) e.target.blur(); else if (shownModal) app.acts.shut(); else { const S = app.screens[shown.split('/')[0]]; if (S.esc) S.esc(); else if (S.back !== false && nav.parent()) app.acts.back(); } return; }
  if (typing) return; const focus = document.activeElement, onBtn = focus && focus.matches && focus.matches('button, a, input, summary, [tabindex="0"]'), k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if ((k === 'Enter' || k === ' ') && onBtn && m.contains(focus)) return;
  if (/^Arrow/.test(k) && !e.repeat) { const S = app.screens[shown.split('/')[0]]; if (!shownModal && S.arrow && S.arrow(k.slice(5))) { e.preventDefault(); return; } if (focus && focus.type === 'range') return; const L = $$('button:not([aria-disabled="true"]), input, select, a[href]', m).filter((x) => x.offsetParent !== null); if (!L.length) return; const box = (x) => x.getBoundingClientRect(), from = L.includes(focus) ? box(focus) : null; e.preventDefault(); if (!from) { L[0].focus(); return; } const dir = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] }[k.slice(5)]; let best = null, bs = 1e9; const cx = from.left + from.width / 2, cy = from.top + from.height / 2; for (const x of L) { if (x === focus) continue; const q = box(x), dx = q.left + q.width / 2 - cx, dy = q.top + q.height / 2 - cy, al = dx * dir[0] + dy * dir[1], ac = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (al < 6) continue; const s = al + ac * 2.4; if (s < bs) { bs = s; best = x; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); snd.sfx('tick'); } return; }
  if (e.repeat) return; const b = $$('[data-key]', m).find((x) => (x.dataset.key === k || (x.dataset.key === 'Space' && k === ' ')) && x.offsetParent !== null); if (b) { e.preventDefault(); b.click(); }
}

/* ---------- size of the screen ---------- */
export function size() { const w = innerWidth, h = innerHeight, b = document.body; b.classList.toggle('port', w < 860 && h >= w * 0.9); b.classList.toggle('land', h < 540 && w > h * 0.9); app.touch = touchy(); b.classList.toggle('touch', app.touch); app.narrow = b.classList.contains('port'); app.short = b.classList.contains('land'); }

export function boot(opts = {}) {
  try { Object.assign(app.set, JSON.parse(store.get(SET) || '{}')); } catch (e) { /* first run */ }
  size(); addEventListener('resize', () => { size(); if (app.g || shown) { const S = app.screens[shown.split('/')[0]]; if (S && S.resized) S.resized(); } });
  app.stage = new Stage($('#gl'), { manual: !!opts.manual, quality: quality() }); applySet();
  app.stage.onRestore = () => { app.key = ''; const S = app.screens[shown.split('/')[0]]; if (S && S.enter) S.enter(app.sub); };
  document.addEventListener('click', click); addEventListener('keydown', key);
  const wake = () => { snd.wake(); }; ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach((k) => addEventListener(k, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => { snd.hide(document.hidden); if (document.hidden) save(); }); addEventListener('pagehide', save);
  document.addEventListener('contextmenu', (e) => { if (app.touch) e.preventDefault(); }); document.addEventListener('gesturestart', (e) => e.preventDefault());
}
