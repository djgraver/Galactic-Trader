/* Galactic Trader, version 13. */
import * as engine from './core/game.js';
import { app, boot, nav, snd, route, save, toast, run, draw } from './ui/app.js';
import './ui/start.js'; import './ui/port.js'; import { acts as shop } from './ui/venues.js'; import { acts as felt } from './ui/parlour.js'; import { play } from './ui/play.js'; import './ui/meet.js'; import './ui/crossing.js'; import './ui/story.js'; import './ui/chart.js'; import './ui/modals.js'; import './ui/end.js';
import { pwa } from './ui/pwa.js';

Object.assign(app.screens.port, shop, felt);
const q = new URLSearchParams(location.search);
boot({ manual: q.has('manual') });
if (q.has('fast')) app.set.fast = true;
const go = () => { if (!app.stage.ok) { document.getElementById('main').innerHTML = '<section class="panel nogl"><h2>No picture</h2><p class="lead">Galactic Trader draws its worlds with WebGL 2, and this browser has it switched off or does not have it.</p><p>Try a current version of Chrome, Edge, Firefox or Safari, or turn on hardware acceleration in the browser\'s settings. Version 12 of the game runs without it.</p></section>'; return; } nav.start(route); route(); pwa(); };
/* the type is part of the picture, so wait for it, but not for ever */
Promise.race([Promise.all(['400 20px Federo', '400 16px Saira', '500 16px Saira', '700 16px Saira'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]).then(go, go);
window.GT13 = { app, nav, snd, save, toast, run, draw, engine, play };
