/* The dialogs that sit over any screen: ship, quests, planets, log, sound, quit, help, wages. */
import { app, nav, snd, G, esc, btn, draw, drawModal, redraw, $, cap, cr, fmt, save, saveSet, pips, bar, forget, toast } from './app.js';
import { ic } from './icons.js';
import { shipPic, goodPic, worldPic } from '../gfx/stills.js';
import { face } from './start.js';
import { con } from './venues.js';
import { worldNotes } from './chart.js';
import { GAMES, MEDAL } from './play.js';

const M = app.modals, gName = (id) => GAMES[id].meta.name;
const row = (l, v, k = '') => `<div class="kv ${k}"><dt>${l}</dt><dd>${v}</dd></div>`;

M.ship = {
  title: () => cap().ship.name,
  html() {
    const g = app.g, c = cap(), s = c.ship, w = G.worth(g, c), d = s.damage.reduce((a, x) => a + x.amt, 0), hold = c.cargo.map((x, i) => [x, i]).filter(([x]) => x.qty), pk = c.quests.active.filter((q) => q.units), b = G.bio(c.seed), ps = Object.keys(c.props);
    return `<div class="shipm"><section><img class="pic" src="${shipPic(app.stage, s.id, Math.min(6, s.guns))}" alt="${s.name}"><dl class="kvs">${row('Warp', `${G.speed(c).toFixed(2)}${d ? ` <small class="red">−${d.toFixed(1)} damage</small>` : ''}`)}${row('Hold', `${G.used(c)} of ${s.cargoMax}`)}${row('Fuel', `${s.fuel} of ${s.fuelMax} PC`)}${row('Hull', `${Math.round(s.hull)} of ${s.hullMax}`)}${row('Guns', `${s.guns}, ${G.gunPower(c).toFixed(0)} damage a volley`)}${row('Shield', pips(s.shield, 3))}${row('Slips past trouble', `${Math.round(G.slip(c) * 100)}% of the time`)}${row('Berths', `${s.berths - G.berthsUsed(c)} free of ${s.berths}`)}${row('Escape pod', s.pods ? 'Aboard' : '<b class="red">None</b>')}${row('False floors', `${Math.round(s.secret * 100)}% good`)}</dl>
      ${s.relics.length ? `<h4>Ship parts</h4><ul class="relics">${s.relics.map((r) => `<li><b>${G.RELICS[r].name}</b> ${G.RELICS[r].blurb}</li>`).join('')}</ul>` : ''}</section>
      <section><div class="capt"><div class="frame">${face(c.name, { seed: c.seed, w: 240 })}</div><div><h3>${esc(c.name)}</h3><p><b>${b.title}</b> ${b.line}</p><p class="note">${G.rank(c)}, ${Math.round(c.rep)} reputation${c.heat >= 1 ? `, ${Math.round(c.heat)} heat` : ''}</p>${c.heat >= 1 ? `<p class="note">Customs search you ${Math.round(c.heat / 60 * 100)}% more often${c.heat >= 40 ? ', and there is a price on your head' : ''}. Heat cools by ${G.CFG.HEAT_COOL} a turn.</p>` : ''}</div></div>
      <h4>What you are worth</h4><dl class="kvs">${row('Credits', cr(c.credits))}${row('Bank', cr(c.bank), 'green')}${row('Shares', cr(G.shareValue(g, c)))}${c.loan ? row('Loan', `−${cr(c.loan)}`, 'red') : ''}${row('Worth', cr(w), 'sum')}</dl>${g.playOn ? '<p class="note">The race is over. You are playing on.</p>' : `<div class="race">${bar(w / g.win, 'gold')}<small>${Math.min(100, Math.max(0, Math.round(w / g.win * 100)))}% of ${fmt(g.win)}c. Turn ${g.turn}.</small></div>`}
      <h4>The hold</h4>${hold.length || pk.length ? `<ul class="holdl">${hold.map(([x, i]) => `<li><img src="${goodPic(app.stage, i)}" alt=""><b>${x.qty}</b> ${G.ITEMS[i].name}<small>paid ${fmt(x.avg)}</small></li>`).join('')}${pk.map((q) => `<li>${ic('quests')}<b>${q.units}</b> ${q.title}</li>`).join('')}</ul>` : '<p class="note">Empty, and it echoes.</p>'}
      <h4>Officers</h4>${c.crew.length ? c.crew.map((x) => `<div class="hand sm"><div class="frame">${face(x.name, { seed: x.seed, w: 200 })}</div><div><b>${x.name}</b><p class="role">${G.ROLES[x.role].name} ${pips(x.lv, 3)}</p><p class="does">${G.ROLES[x.role].does(x.lv)}</p></div></div>`).join('') : '<p class="note">Nobody with a title. Officers drink in cantinas.</p>'}
      ${ps.length ? `<h4>Deeds</h4><ul class="relics">${ps.map((p) => `<li><b>${G.facDef(c.props[p].type).name}</b> ${G.PLANETS[p].name}${G.facDef(c.props[p].type).kind === 'fee' ? `, about ${fmt(c.props[p].per)}c a turn waiting` : ''}</li>`).join('')}</ul>` : ''}</section></div>`;
  }
};
M.quests = {
  title: () => 'Quests',
  html() {
    const g = app.g, c = cap(), Q = c.quests, m = G.chapter(c), F = Q.main.flags, guild = G.GUILD.map((q) => [q, G.guildState(c, q)]);
    return `<section class="ninth"><h3>The Ninth Lane <small>${Q.main.ch} of ${G.MAIN.length}</small></h3>${bar(Q.main.ch / G.MAIN.length, 'gold')}${m ? `<p class="goal">${m.goal}</p>` : `<p class="ending">${G.ENDINGS[F.end] || ''}</p>`}${Q.main.hist.length ? `<ol class="hist">${Q.main.hist.map((h) => `<li><b>${h.title}</b> ${h.pick}<small>turn ${h.turn}</small></li>`).join('')}</ol>` : ''}</section>
      <h3 class="hd3">Contracts <small>${Q.active.filter((q) => !q.guild).length} of ${G.CFG.CONTRACT_MAX}</small></h3>${Q.active.length ? `<div class="cards cons">${Q.active.map((q) => con(q, g, c, false)).join('')}</div><p class="note">Dropping one costs 2 reputation.</p>` : '<p class="note">None. The jobs board on every world has some.</p>'}
      <h3 class="hd3">By invitation</h3><ul class="guildl">${guild.map(([q, s]) => `<li class="${s}"><b>${s === 'locked' && q.max !== undefined ? 'Somebody is watching' : q.title}</b> ${{ done: 'Done.', failed: 'Failed. They will not ask twice.', active: 'Under way.', open: 'Open now, at any jobs board.', locked: q.min !== undefined ? `Opens at ${q.min} reputation. ${q.gives}.` : `Opens to people with ${q.max} reputation or worse.` }[s]}</li>`).join('')}</ul>`;
  }, acts: { dropq(id) { G.drop(app.g, cap(), id); snd.sfx('sad'); redraw(); } }
};
M.planets = {
  title: () => 'The seven worlds',
  html() {
    const g = app.g, c = cap(), p = app.look === undefined ? (app.look = c.loc) : app.look, P = G.PLANETS[p], X = (x) => 6 + (x - 8) / 82 * 88, Y = (y) => 14 + (y - 12) / 40 * 72;
    return `<div class="worlds"><div class="map" role="group" aria-label="Star map">${G.PLANETS.map((q, i) => `<button type="button" class="mp${i === p ? ' on' : ''}${i === c.loc ? ' here' : ''}" data-act="look" data-arg="${i}" data-key="${i + 1}" style="left:${X(q.x).toFixed(1)}%;top:${Y(q.y).toFixed(1)}%;--c:${q.color}"><i></i><span>${q.name}</span></button>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${p !== c.loc ? `<path d="M${X(G.PLANETS[c.loc].x)} ${Y(G.PLANETS[c.loc].y)}L${X(P.x)} ${Y(P.y)}"/>` : ''}</svg></div>
      <article data-keep="w${p}"><img class="pic" src="${worldPic(app.stage, p)}" alt=""><p class="over">${P.type}<span>${P.say}</span></p><h3>${P.name}</h3>${worldNotes(p)}<p class="note">${p === c.loc ? 'You are here.' : `${G.jumpCost(g, c, p, 'open')} PC by the open lane.`}</p>${p !== c.loc && !nav.page().startsWith('crossing') && !nav.page().startsWith('meet') ? btn('Plot a course here', 'plot', { arg: p, icon: 'chart', cls: 'small', key: 'C' }) : ''}</article></div>`;
  }, acts: { look(i) { app.look = +i; snd.sfx('gear'); drawModal(); }, plot(i) { app.dest = +i; nav.shut(); setTimeout(() => nav.go('chart'), 60); } }
};
let lf = 'all';
M.log = {
  title: () => 'Ship\'s log',
  html() {
    const g = app.g, c = cap(), K = { all: () => true, money: (e) => e.amt || /gain|loss/.test(e.kind), news: (e) => /news|crisis|tip|stock|rival|hush/.test(e.kind), story: (e) => /story|event/.test(e.kind) }, N = { all: 'All', money: 'Money', news: 'News', story: 'Events', race: 'The race' };
    const tabs = `<div class="seats" role="tablist">${Object.keys(N).map((k) => `<button type="button" role="tab" class="tab" aria-selected="${lf === k}" data-act="lf" data-arg="${k}">${N[k]}</button>`).join('')}</div>`;
    if (lf === 'race') { const R = [...G.alive(g).map((x) => ({ n: esc(x.name), w: G.worth(g, x), me: x === c })), ...g.world.rivals.map((r, k) => ({ n: G.RIVALS[k].name, w: r.wealth }))].sort((a, b) => b.w - a.w); return `${tabs}<table class="race"><thead><tr><th>Captain</th><th>Worth</th><th><span class="vh">Share of the target</span></th></tr></thead><tbody>${R.map((r) => `<tr class="${r.me ? 'me' : ''}"><th scope="row">${r.n}</th><td>${fmt(r.w)}c</td><td>${bar(r.w / g.win, r.me ? 'gold' : '')}</td></tr>`).join('')}</tbody></table><p class="note">${g.playOn ? 'The race is over.' : `First to ${fmt(g.win)}c.`}</p>`; }
    const L = c.log.filter(K[lf]).slice(0, 140); let t = -1; return `${tabs}<ul class="logl">${L.map((e) => `${e.t !== t ? ((t = e.t), `<li class="t">Turn ${e.t}</li>`) : ''}<li class="${e.kind}">${e.text}</li>`).join('') || '<li>Nothing yet.</li>'}</ul>`;
  }, acts: { lf(k) { lf = k; snd.sfx('tick'); drawModal(); } }
};
const range = (id, l, v) => `<label class="rng"><span>${l}</span><input type="range" min="0" max="100" value="${Math.round(v * 100)}" id="${id}"></label>`, tog = (k, l, n) => `<button type="button" class="opt${app.set[k] ? ' on' : ''}" data-act="tog" data-arg="${k}" role="switch" aria-checked="${!!app.set[k]}"><b>${l}</b><small>${n}</small></button>`;
M.sound = {
  title: () => 'Sound and picture',
  html() { const s = app.set; return `<div class="two"><section class="counter"><h3>Sound</h3>${range('vm', 'Music', s.music)}${range('vs', 'Effects', s.sfx)}${tog('mute', s.mute ? 'Muted' : 'Sound is on', 'Silence everything')}</section><section class="counter"><h3>Picture</h3><div class="optr">${[['auto', 'Automatic', 'Let the game decide'], ['low', 'Light', 'Older phones'], ['med', 'Middling', 'Most machines'], ['high', 'Full steam', 'A good graphics card']].map(([k, n, t]) => `<button type="button" class="opt${s.quality === k ? ' on' : ''}" data-act="qual" data-arg="${k}" aria-pressed="${s.quality === k}"><b>${n}</b><small>${t}</small></button>`).join('')}</div></section></div><section class="counter"><h3>Comfort</h3><div class="optr">${tog('quick', 'Short crossings', 'Get there faster')}${tog('calm', 'Less movement', 'No slides or shakes in the menus')}</div></section>`; },
  drawn(el) { const f = (id, k) => { const i = $('#' + id, el); i.addEventListener('input', () => { app.set[k] = i.value / 100; if (app.set.mute && i.value > 0) app.set.mute = false; saveSet(); }); i.addEventListener('change', () => snd.sfx('coin')); }; f('vm', 'music'); f('vs', 'sfx'); },
  acts: { tog(k) { app.set[k] = !app.set[k]; saveSet(); snd.sfx('click'); drawModal(); draw(); }, qual(k) { app.set.quality = k; saveSet(); snd.sfx('click'); drawModal(); const S = app.screens[nav.page().split('/')[0]]; if (!app.key && S && S.enter && nav.page() !== 'game') S.enter(app.sub); } }
};
M.quit = {
  title: () => 'New or quit',
  html() { const g = app.g, many = g.caps.length > 1; return `<div class="quit"><article class="card"><div><h4>Stop for now</h4><p>The voyage is saved after everything you do. Pick it up whenever you like.</p></div>${btn('To the title', 'home', { cls: 'gold', key: 'Enter' })}</article><article class="card"><div><h4>Call it a day</h4><p>End this voyage here and read the full account${many ? ' for every captain' : ''}.</p></div>${btn('Final report', 'retire', { cls: 'danger' })}</article><article class="card"><div><h4>Start again</h4><p>A new captain, a new ship. This voyage is kept until you cast off.</p></div>${btn('New voyage', 'again', {})}</article></div>`; },
  acts: { home() { save(); snd.sfx('click'); nav.base('title', 0); }, retire() { const g = app.g; g.over = g.over || { won: false, turn: g.turn, why: 'You brought her in, tied her up, and hung your hat on the wheel.', kind: 'retired', first: false }; g.voyage = null; g.hand = false; app.enc = app.story = null; save(); snd.sfx('bell'); nav.base('end'); }, again() { save(); snd.sfx('open'); nav.nav.pend ? 0 : nav.base('title', 0); setTimeout(() => nav.go('new'), 400); } }
};
M.wages = {
  title: () => (cap().wage.strike ? 'The crew are on strike' : 'Payday'),
  html() { const g = app.g, c = cap(), w = c.wage, late = g.turn - w.asked, can = G.canPlead(c); return `<div class="wages"><p class="lead">${w.strike ? 'They are sitting on the boxes with their arms folded. Nothing moves until they are paid, and that includes you.' : late <= 0 ? 'The bosun knocks, hat in hand, with a list. Pay today and they will drink your health.' : `They asked ${late === 1 ? 'yesterday' : `${late} turns ago`}. They have started to hum while they work. It is not a happy tune.`}</p><p class="big">${cr(w.due)}</p><div class="ch">${btn('Pay them', 'pay', { cls: 'gold', key: 'Enter', off: c.credits < w.due && (c.credits + c.bank >= w.due ? 'Not in your pocket. There is enough in the bank' : 'You do not have it'), sub: w.strike ? '' : late <= 0 ? '+2 reputation' : '+1 reputation' })}${can ? btn('Turn out your pockets', 'plead', { sub: 'They take half of what you have. −5 reputation' }) : ''}${btn('Not now', 'shut', { cls: 'ghost' })}</div></div>`; },
  acts: { pay() { if (G.payWages(app.g, cap())) { snd.sfx('sell'); toast('The crew are paid.', 'good'); save(); nav.shut(); } }, plead() { if (G.plead(app.g, cap())) { snd.sfx('sad'); save(); nav.shut(); } } }
};
const H = [
  ['How to win', 'You have a ship, 2,500 credits and a name nobody knows. Buy things where they are cheap, sell them where they are dear, and be worth more than anybody else first. Four rivals are doing the same. Your worth is your credits, bank and shares, less any loan. Cargo does not count until you sell it.'],
  ['Trading', 'Every world makes a few goods and needs a few others. <b>PLANETS</b> shows which. "Cheap" and "Dear" in the market compare the price with the usual one everywhere. Big orders push the price against you, so spread them out. Troubles such as plague, famine and war move prices a great deal: a famine is terrible news, unless you have a hold full of rations.'],
  ['Crossing', 'The <b>Crown Lane</b> is safe, costs a toll, and customs may search you. The <b>Open Lane</b> is the old road. <b>The Shear</b> burns far less fuel, and things live in it. A fast ship with a good shield and a navigator slips past much of what is out there. Raiders take cargo, and hull. If the hull goes, the escape pod saves you and nothing else. Only four worlds sell fuel, so look before you jump.'],
  ['Fighting', 'Take the guns yourself, or leave it to the crew. Line up with a ship and your guns track it. Roll through heavy fire. Send steam to the shield when it hurts and to the guns when it does not. Hold F to run. You keep your life, but you spill some cargo.'],
  ['Making money without moving', 'The bank pays interest. Shares follow their world\'s trade, pay dividends and cut your tax there. Property pays you every time you land. Each world has one job a visit: do it well for Gold. Contracts pay on arrival. The crew want wages now and then, and a crew that is not paid does not sail.'],
  ['The dark side', 'Ghostware and Hushglass sell in the back alleys for a great deal. If the Crown finds them it takes them, and it remembers your name. The Crown Lane is searched most, the Shear least.'],
  ['Heat', 'Heat is how badly the Crown wants a word with you, from 0 to 100. It shows at the bottom of the screen once you have any.</p><p><b>You get it</b> mostly by being caught with Ghostware or Hushglass, bribing the wrong inspector, firing on customs ships, helping yourself to Crown property, or being caught aboard a rival\'s ship. Carrying and selling the stuff costs you nothing, as long as nobody looks.</p><p><b>What it does:</b> customs search you more often, twice as often at 60 heat, and false floors fool them less. From 40 on, the number turns red and bounty hunters come after you.</p><p><b>You lose it</b> by keeping quiet: 3 a turn. Returning what is not yours, a good word from the right people and a quiet payment take off more. In a fight, the Heat bar is something else: that is your guns, and they jam when it is full.'],
  ['The Ninth Lane', 'After a few turns somebody will ask for you. Follow it or do not. Something out there is making the buoys go quiet, one at a time, and it is not going to stop by itself.'],
  ['Keys', 'Numbers and letters shown on buttons work as keys. Arrow keys move between buttons, <kbd>Enter</kbd> presses, <kbd>Esc</kbd> goes back. The mini-games are played on the keyboard. On a phone or tablet, use your thumbs.']
];
M.help = { title: () => 'How to play', html: () => `<div class="helpm">${H.map(([t, x]) => `<section><h3>${t}</h3><p>${x}</p></section>`).join('')}</div>` };
export { gName, MEDAL };
