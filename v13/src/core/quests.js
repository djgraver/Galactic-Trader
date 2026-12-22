/* The Ninth Lane, contracts, and the guild. */
import { R, RI, pick, chance, clamp, fmt, weighted } from './rng.js';
import { CFG, ITEMS, LEGAL, PLANETS, STOCKS, UPGRADES, iOf, pOf, role } from './data.js';
import { log, news, scale, worth, free, addRep, addHeat, speed, takeCargo, addCargo, applyUp, stage } from './econ.js';

const amt = (g, c, k, lo) => Math.max(lo, Math.round(scale(g, c) * k / 10) * 10);
const pay = (g, c, n) => { c.credits += n; c.stats.questPay += n; return { t: `+${fmt(n)}c`, k: 'good' }; };
const cost = (c, n) => { c.credits -= n; return { t: `−${fmt(n)}c`, k: 'bad' }; };
const rep = (c, n) => { addRep(c, n); return { t: `${n > 0 ? '+' : '−'}${Math.abs(n)} reputation`, k: n > 0 ? 'good' : 'bad' }; };
const need = (id, n) => (g, c) => c.cargo[iOf(id)].qty >= n || `You need ${n} ${ITEMS[iOf(id)].name}`;
const money = (k, lo) => (g, c) => c.credits >= amt(g, c, k, lo) || `You need ${fmt(amt(g, c, k, lo))}c`;

export const RELICS = {
  sense: { name: 'Lane Sense', blurb: '+0.2 warp. The ship leans toward the lanes on its own.', fx: (s) => { s.speed = Math.round((s.speed + 0.2) * 100) / 100; } },
  anchor: { name: 'Lane Anchor', blurb: '+1 shield level, from a mile down.', fx: (s) => { if (s.shield < 3) s.shield++; else { s.hullMax += 30; s.hull += 30; } } },
  bell: { name: 'The Storm Bell', blurb: '+40 hull. It can be heard inside the Hush.', fx: (s) => { s.hullMax += 40; s.hull += 40; } },
  key: { name: 'The Crown\'s Key', blurb: 'Tolls on the Crown Lane are waived.', fx: () => {} },
  heart: { name: 'The Silent Heart', blurb: '+0.4 warp and +2 guns. It does not tick any more.', fx: (s) => { s.speed = Math.round((s.speed + 0.4) * 100) / 100; s.guns += 2; } },
  crown: { name: 'The Crown of Quiet', blurb: '+0.6 warp, +25 hold, full shield. The dark steps aside for you, and you have not heard your own footsteps since.', fx: (s) => { s.speed = Math.round((s.speed + 0.6) * 100) / 100; s.cargoMax += 25; s.shield = 3; } },
  charter: { name: 'Admiralty Plating', blurb: '+30 hull and +1 gun.', fx: (s) => { s.hullMax += 30; s.hull += 30; s.guns++; } }
};
export const relic = (c, id) => { RELICS[id].fx(c.ship); c.ship.relics.push(id); return { t: `New ship part: ${RELICS[id].name}`, k: 'relic' }; };

/* ======================= THE NINTH LANE ======================= */
/* where -1 is anywhere. A choice either acts at once (act) or launches a game or a fight; win and lose then act on the result.
   Losing a game never ends the story: it costs something and the door stays open next turn. */
export const GIVERS = {
  odile: ['Captain Odile Marrow', 'Lane scout, retired against her will'], quill: ['Archivist Hesper Quill', 'Keeper of the tomb records'], vane: ['Madame Sorrel Vane', 'Keeps the vault behind the Parlour'],
  lockhart: ['Inspector Lockhart', 'Crown Revenue, off the clock'], ama: ['Dr. Ama Okonkwo-Reyes', 'Signal lab, Quellin Reach'], brakka: ['Forewoman Brakka Dunmore', 'Deep yards, Ferrox'],
  odile2: ['Captain Odile Marrow', 'With a shotgun, on a porch'], orro: ['Captain Ilyx Orro', 'Your rival, for the moment'], abbess: ['The Red Abbess', 'Of the pirate cathedral ship Penitence'], ark: ['The Choir', 'It has been singing for a very long time']
};
export const MAIN = [
  { id: 'note', title: 'The Note in the Glass', where: -1, min: 3, who: 'odile', goal: 'Keep trading. Somebody has been asking for you by name.',
    text: () => 'The barkeep sets down a drink you did not order. Under the glass is a note: <i>Corner booth. Bring your nerve.</i> In the booth sits an old scout with one brass eye. She unrolls a scrap of chart, and it glows. "Eight lanes, everyone knows. I flew the ninth. There is something at the end of it, and it is <b>singing</b>, and when it sings the buoys stop ringing. They call it the Hush. They think it is weather." The brass eye turns to you. "It is not weather."',
    ch: [
      { id: 'oath', label: 'Give her your word', note: '+4 reputation, and she stakes you', act: (g, c, F) => { F.oath = 1; return { text: 'Her grip is iron. Some of it is actually iron. "Then it is yours. Finish it before it finishes us."', fx: [pay(g, c, amt(g, c, 0.8, 300)), rep(c, 4)] }; } },
      { id: 'buy', label: 'Buy the chart, no promises', cost: [0.8, 300], act: (g, c, F) => { F.bought = 1; return { text: 'She counts it twice. "Honest, at least," she says, and does not say it kindly.', fx: [] }; } },
      { id: 'steal', label: 'Take it when she nods off', note: '−8 reputation. She has friends.', act: (g, c, F) => { F.thief = 1; return { text: 'She sleeps with the brass eye open. You are three streets away before you wonder whether it was watching.', fx: [rep(c, -8)] }; } }
    ] },
  { id: 'door', title: 'The Door in the Rib', where: pOf('karthosu'), who: 'quill', goal: 'Take the chart to <b>Karth-Osu</b>. The first bearing is behind a door that opens to light.',
    text: (g, c, F) => 'Archivist Quill walks you down inside the ribs of a buried king. At the bottom there is a door with no handle and six dead crystals. "It wants light," she says. "It wants it in the right order. When it does not get it, the sand comes in. I have lost three clever people to that door."' + (F.thief ? ' She looks at your coat. "Odile wrote to me about you."' : ''),
    ch: [
      { id: 'light', label: 'Light the door yourself', note: 'Plays Sunken Light. Bronze or better opens it.', game: 'sunken', win: (g, c, F, m) => ({ text: 'The last crystal takes. The door does not open so much as remember being open. On the far wall is a bearing, cut by a hand twice the size of yours.', fx: [rep(c, 2), ...(m === 3 ? [pay(g, c, amt(g, c, 0.8, 300))] : [])] }), lose: (g, c) => { c.ship.hull = Math.max(1, c.ship.hull - 8); return { text: 'They dig you out by the boots. "Four, nearly," says Quill. The door will still be there tomorrow.', fx: [{ t: '−8 hull', k: 'bad' }] }; } },
      { id: 'meds', label: 'Hand over 8 Medical for her diggers', note: '+5 reputation. She opens it her way.', req: need('medical', 8), act: (g, c, F) => { takeCargo(c, 2, 8); F.quill = 1; return { text: 'The coughing in the tents eases by morning. Quill opens the door with nine mirrors and an old man who remembers a song.', fx: [{ t: '−8 Medical', k: 'bad' }, rep(c, 5)] }; } },
      { id: 'pay', label: 'Pay for dynamite', cost: [1.4, 500], act: (g, c, F) => { F.blast = 1; return { text: 'It is quick and it is ugly. Quill does not come to see you off. The bearing is cracked, and readable.', fx: [rep(c, -3)] }; } }
    ] },
  { id: 'vault', title: 'Thin Hours', where: pOf('nihil'), who: 'vane', goal: 'The second bearing is in Madame Vane\'s vault on <b>Nihil Station</b>. She sells to shareholders and people of good name. The vault has a back door.',
    text: () => '"I have it," says Madame Vane, pouring tea that falls a little too slowly. "I have everything anyone ever lost here. I give such things to <b>family</b>, which is to say shareholders, and to people whose name is worth something." She smiles with a great many teeth. "Or you could rob me. They do try. Some of them are still in there."',
    ch: [
      { id: 'rob', label: 'Go in through the wires', note: 'Plays Ghostwire. Bronze or better gets it out.', game: 'ghost', win: (g, c, F, m) => { F.robbed = 1; addHeat(c, 6); return { text: 'You come out with the bearing and with somebody\'s wedding day stuck to your shoe. In the morning there is a card from Vane: <i>Well done. Do not do it twice.</i>', fx: [{ t: '+6 heat', k: 'bad' }, ...(m >= 2 ? [pay(g, c, amt(g, c, 0.7 * m, 300))] : [])] }; }, lose: (g, c) => ({ text: 'The wires close behind you like a hand. It costs you to be let go.', fx: [cost(c, Math.min(Math.max(0, c.credits), amt(g, c, 0.6, 200)))] }) },
      { id: 'share', label: 'Show her 15 NULL shares', note: 'You keep them.', req: (g, c) => c.shares[4].qty >= 15 || 'You need 15 NULL shares', act: (g, c) => ({ text: '"Family," says Vane, and kisses you on both cheeks. Her lips are extremely cold.', fx: [rep(c, 2)] }) },
      { id: 'name', label: 'Offer your good name', req: (g, c) => c.rep >= 20 || 'You need 20 reputation', act: () => ({ text: '"I looked you up," she says. "You gave water to people who could not pay for it. How exotic." The bearing is wrapped in tissue.', fx: [] }) },
      { id: 'buy', label: 'Pay what she asks', cost: [2.2, 700], act: () => ({ text: 'She does not haggle and she does not blink. You are fairly sure she has stopped time to enjoy it.', fx: [] }) }
    ] },
  { id: 'key', title: 'The Crown\'s Key', where: pOf('kryndor'), who: 'lockhart', goal: 'The lane is locked with a Crown key. An inspector on <b>Kryndor Spire</b> wants to be rid of one.',
    text: () => 'Rain. A man under a broken sign, collar up, hands shaking. "The Crown has known for thirty years. They built the buoys to <b>listen</b> to it, not to warn you. This is the key to the ninth buoy. It is on fire, in the sense that everyone who has carried it is dead. Take it across the city before the drones find us both. Please go now. Please go <i>now</i>."',
    ch: [
      { id: 'ride', label: 'Take the bike and ride', note: 'Plays Skyline Courier. Bronze or better gets it clear.', game: 'courier', win: (g, c, F, m) => ({ text: 'You put the bike through a shop window and the key through a slot in a certain door. When you look back, the sky is full of searchlights, all of them pointing at somewhere you are not.', fx: [relic(c, 'key'), ...(m === 3 ? [rep(c, 3)] : [])] }), lose: (g, c) => { addHeat(c, 10); return { text: 'They get the bike. They do not get the key: it is in your boot. Lie low, and try again.', fx: [{ t: '+10 heat', k: 'bad' }] }; } },
      { id: 'coat', label: 'Buy an officer\'s coat and walk', cost: [1.6, 600], act: (g, c) => ({ text: 'You walk for two hours in a dead man\'s coat, being saluted. It is the longest walk of your life.', fx: [relic(c, 'key')] }) },
      { id: 'sell', label: 'Turn him in, keep the key', note: '−10 reputation, no more heat', act: (g, c, F) => { F.sold = 1; c.heat = 0; return { text: 'He does not even look surprised. The reward comes in a plain envelope, and the key was never mentioned.', fx: [relic(c, 'key'), pay(g, c, amt(g, c, 1, 400)), rep(c, -10)] }; } }
    ] },
  { id: 'freq', title: 'Cold Light', where: pOf('quellin'), who: 'ama', goal: 'Take the bearings to the signal lab on <b>Quellin Reach</b>. They have been listening to it for eleven years.',
    text: () => 'Dr. Okonkwo-Reyes plays you the signal with the lights off. It is four notes, and then it is all the others. "It is a lullaby. Whoever is singing it has been keeping something <b>asleep</b>. Your bearings are the missing bars. If someone plays it back whole, exactly, the lane will answer." She looks at the console. "I have not been brave enough. There are only so many times I can hear it."',
    ch: [
      { id: 'play', label: 'Play it back', note: 'Plays Resonance. Bronze or better and the lane answers.', game: 'reson', win: (g, c, F, m) => { F.heard = 1; return { text: 'The last note hangs. Every light on Quellin dims, and very far away something sings it back. Ama is crying. The ship, when you return to it, is pointing at the sky.', fx: [relic(c, 'sense'), rep(c, m + 1)] }; }, lose: (g, c) => ({ text: 'You lose the bar and the bar does not forgive it. When you can hear again Ama is holding your wrist, counting. "Rest first," she says. "Then again."', fx: [] }) },
      { id: 'dark', label: 'Burn 4 Dark Matter in the decoder and publish', note: '+6 reputation. Everyone will know.', req: need('darkmatter', 4), act: (g, c, F) => { takeCargo(c, 5, 4); F.public = 1; return { text: 'It runs all night and in the morning it is in every newspaper. The Crown denies it twice, which is how people learn it is true.', fx: [{ t: '−4 Dark Matter', k: 'bad' }, relic(c, 'sense'), rep(c, 6)] }; } },
      { id: 'rent', label: 'Pay for quiet time on the machine', cost: [1.6, 600], act: (g, c, F) => { F.secret = 1; return { text: 'After hours, blinds down, cash. The machine hums it so that you do not have to.', fx: [relic(c, 'sense')] }; } }
    ] },
  { id: 'iron', title: 'Iron for the Deep', where: pOf('ferrox'), who: 'brakka', goal: 'The ninth lane would shake an ordinary ship to pieces. On <b>Ferrox</b> they once dropped a lane anchor down a shaft and never went back for it.',
    text: () => 'Forewoman Dunmore walks round your ship twice and kicks it once. "She\'ll come apart like wet bread. You want an anchor. There is one, a mile down Shaft Nine, that my grandfather dropped there on purpose." She spits. "He said it was humming. You can drill for it. Or feed my shift for a week and they will go. They would rather have you go."',
    ch: [
      { id: 'drill', label: 'Take the rig down yourself', note: 'Plays Deep Bore. Bronze or better brings it up.', game: 'bore', win: (g, c, F, m) => ({ text: 'It comes up on the last of the air, black and wet and humming one of the four notes. The whole shift takes off its hats.', fx: [relic(c, 'anchor'), rep(c, 2), ...(m >= 2 ? [pay(g, c, amt(g, c, 0.5 * m, 200))] : [])] }), lose: (g, c) => ({ text: 'You come up without it, grey as the rock. Dunmore hands you a tin mug and says nothing at all.', fx: [] }) },
      { id: 'feed', label: 'Feed the shift: 10 Rations', cost: [0.5, 200], req: need('rations', 10), act: (g, c) => { takeCargo(c, 0, 10); return { text: 'They eat like people who have been hungry for years, because they have. Then forty of them go down, singing, and forty come up.', fx: [{ t: '−10 Rations', k: 'bad' }, relic(c, 'anchor'), rep(c, 4)] }; } },
      { id: 'cast', label: 'Pay to have one cast new', cost: [2, 800], act: (g, c) => ({ text: 'It is good iron, and it does not hum. Dunmore says that is a point in its favour.', fx: [relic(c, 'anchor')] }) }
    ] },
  { id: 'field', title: 'The Field at Night', where: pOf('meridoa'), who: 'odile2', goal: 'Odile Marrow has the last bearing at a farmhouse on <b>Meridoa</b>. The machines in her fields have started to walk.',
    text: (g, c, F) => (F.thief ? '"You," says Odile, down both barrels. Then she looks past you at the field. "Later, then."' : '"You came," says Odile. "Good. Get behind something."') + ' Out in the dark are lamps, dozens, moving slowly through the wheat. The threshers. The Hush has got into them, and they are walking toward the only bell for forty miles. "They want it quiet," she says. "The last bearing is cast in that bell. Can you hold until dawn?"',
    ch: [
      { id: 'hold', label: 'Hold the field', note: 'Plays Last Light. Bronze or better and the bell survives.', game: 'light', win: (g, c, F, m) => { F.held = 1; return { text: 'Dawn, thin and grey and the best thing you have ever seen. The field is full of dead machines. Odile takes the bell down off its beam and puts the rope in your hand.', fx: [relic(c, 'bell'), rep(c, 3 + m)] }; }, lose: (g, c) => { c.ship.hull = Math.max(1, c.ship.hull - 12); return { text: 'You get her out through the cellar. They stand all night round the bell-post, not touching it. "They will be back in the ground by noon," says Odile. "We go again."', fx: [{ t: '−12 hull', k: 'bad' }] }; } },
      { id: 'coils', label: 'Wire the fences: 6 Circuitry', req: need('circuitry', 6), act: (g, c, F) => { takeCargo(c, 4, 6); F.held = 1; return { text: 'You wire the fences, and you sit on the porch with a flask, and you watch it like a storm at sea.', fx: [{ t: '−6 Circuitry', k: 'bad' }, relic(c, 'bell'), rep(c, 3)] }; } },
      { id: 'run', label: 'Take the bell and leave her', note: '−14 reputation', act: (g, c, F) => { F.left = 1; return { text: 'It is heavy, and it rings once as you load it. Behind you every lamp in the field turns to follow the sound. Then they turn back to the house.', fx: [relic(c, 'bell'), rep(c, -14)] }; } }
    ] },
  { id: 'mouth', title: 'The Mouth of the Lane', where: pOf('halcyra'), who: 'orro', goal: 'The ninth lane opens in the storm under <b>Halcyra</b>. Bring <b>50 PC of fuel</b>, a sound hull, and guns.',
    text: (g, c, F) => 'Captain Orro\'s ship hangs at the edge of the storm, lamps lit, waiting for you. "' + (F.public ? 'I read the papers' : 'You have not been subtle') + '," says the Unlucky. "It is down there. So is <b>Old Mother</b>. She has been lying across the lane since before there were harpoons. And behind her there is a red ship, waiting for whoever gets past." A pause. "I was going to race you. I find that I would rather not go alone."',
    ch: [
      { id: 'hunt', label: 'Take up the harpoon', note: 'Plays Leviathan. Bronze or better moves her. Burns 50 PC.', req: (g, c) => c.ship.fuel >= 50 || 'You need 50 PC of fuel', game: 'levi', win: (g, c, F, m) => { c.ship.fuel -= 50; F.hunted = 1; return { text: 'She does not die. She looks at the line, and at you, and she moves aside. Under her the storm has a hole in it, perfectly round.', fx: [{ t: '−50 PC', k: 'bad' }, addDark(c, m * 2)] }; }, lose: (g, c) => { c.ship.hull = Math.max(1, c.ship.hull - 14); return { text: 'The line parts with a sound like a gun. She sinks back across the lane and closes her eye.', fx: [{ t: '−14 hull', k: 'bad' }] }; } },
      { id: 'split', label: 'Go in together with Orro', note: 'Burns 50 PC. She flies your wing against the red ship. +5 reputation.', req: (g, c) => c.ship.fuel >= 50 || 'You need 50 PC of fuel', act: (g, c, F) => { c.ship.fuel -= 50; F.orro = 1; g.world.rivals[2].f = Math.max(0.68, g.world.rivals[2].f - 0.1); return { text: '"Really?" says Orro. Then, gruffly, "Well. Good." She draws Old Mother off with every lamp she has, and drops in beside you laughing like a drain.', fx: [{ t: '−50 PC', k: 'bad' }, rep(c, 5)] }; } },
      { id: 'cut', label: 'Send Orro in first, as bait', note: 'Burns 50 PC. −15 reputation.', req: (g, c) => c.ship.fuel >= 50 || 'You need 50 PC of fuel', act: (g, c, F) => { c.ship.fuel -= 50; F.bait = 1; g.world.rivals[2].wealth *= 0.6; g.world.rivals[2].set = 6; return { text: 'You tell her it is clear. It takes Old Mother a long moment to notice her, and a short one after that.', fx: [{ t: '−50 PC', k: 'bad' }, rep(c, -15)] }; } }
    ], chain: true },
  { id: 'abbess', title: 'The Red Abbess', where: pOf('halcyra'), who: 'abbess', goal: 'The pirate cathedral ship <i>Penitence</i> is holding the lane under <b>Halcyra</b>. Go back when you are ready.',
    text: (g, c, F) => 'Inside the lane there is no sound, and then there is one: an organ. The <i>Penitence</i> fills the way ahead, a cathedral with engines, every window red. "I have kept this door for thirty years," says the Red Abbess. "The Crown pays me to. I pay <b>it</b> to stay asleep. A crew at a time." You begin to understand what all those hands on all those hulls were for. "You have brought a crew. How thoughtful."',
    ch: [
      { id: 'fight', label: 'Run out the guns', note: (g, c, F) => F.orro ? 'A boss fight. Orro has already cracked her armour.' : 'A boss fight. Repair first if you need to.', fight: ['dread'], ease: (F) => F.orro ? 0.72 : 1, win: (g, c, F) => ({ text: 'The organ goes last. It holds one chord all the way down. Behind the wreck, the lane is open.', fx: [rep(c, 8)] }), lose: () => ({ text: 'You fall back out of the lane with the red windows behind you. She does not follow. She has never needed to.', fx: [] }) },
      { id: 'tithe', label: 'Pay the tithe', cost: [5, 2500], act: (g, c, F) => { F.tithe = 1; return { text: 'It is a great deal of money, and she has the grace not to count it. "Go and see, then," says the Abbess. "You will wish that you had shot me."', fx: [rep(c, -4)] }; } },
      { id: 'later', label: 'Fall back for repairs', leave: true }
    ], chain: true },
  { id: 'ark', title: 'The Ark', where: pOf('halcyra'), who: 'ark', goal: 'The Ark is waiting at the end of the lane under <b>Halcyra</b>.',
    text: (g, c, F) => 'It is the size of a moon and it is made of throats. The Engine-Kings built it to sing one thing to sleep, and it has sung for a million years, and it is <b>tired</b>. Every buoy it silenced, every ship it took, was a breath. In the middle of it there is a chair. A thousand voices, very gently: <i>Will you hold the note?</i>' + (F.left ? ' One of the voices is Odile\'s.' : ''),
    ch: [
      { id: 'end', label: 'Break it', note: 'The last fight. Ends the Hush for good.', fight: ['ark'], ease: () => 1, win: (g, c, F) => { g.world.hush.broken = true; g.world.hush.level = 0; g.world.crises = g.world.crises.filter((x) => x.kind !== 'hush'); F.end = 'broken'; news(g, 'All at once, on every world, <b>every bell is ringing</b>.', 'hush'); return { text: 'It stops. You wait for whatever was asleep to wake. You wait a long time. Then you laugh, because there it is, all around you, huge and stupid and alive: noise. It was only ever us. It was keeping <i>us</i> asleep.', fx: [relic(c, 'heart'), pay(g, c, amt(g, c, 5, 3000)), rep(c, 20)] }; }, lose: () => ({ text: 'The note rises until you cannot think. When you can, you are outside the storm, and the clocks do not agree. It is still singing. It sounds sorry.', fx: [] }) },
      { id: 'sit', label: 'Sit down in the chair', note: 'Take the power. The Hush will answer to you. −30 reputation.', act: (g, c, F) => { F.end = 'crown'; g.world.hush.level = 5; c.perks.quiet = 1; news(g, 'The buoys have stopped ringing. <b>All of them.</b> There is a ship out there that makes no sound.', 'hush'); return { text: 'It is a comfortable chair. The note goes through you like cold water, and you find that you do not need to breathe quite so often. You sail home. Nobody on the dock hears you come in.', fx: [relic(c, 'crown'), pay(g, c, amt(g, c, 7, 4000)), rep(c, -30)] }; } },
      { id: 'bell', label: 'Give it the Storm Bell, and take the watch in turns', note: '+30 reputation. The Hush grows no further.', act: (g, c, F) => { F.end = 'watch'; g.world.hush.broken = true; g.world.hush.level = 0; g.world.crises = g.world.crises.filter((x) => x.kind !== 'hush'); c.ship.hullMax -= 40; c.ship.hull = Math.min(c.ship.hull, c.ship.hullMax); c.ship.relics = c.ship.relics.filter((x) => x !== 'bell'); c.perks.watch = 1; news(g, 'A new buoy is ringing at the end of <b>the Ninth Lane</b>. They are asking for volunteers.', 'hush'); return { text: 'You hang the bell in the biggest of the throats and you ring it, and the Ark, for the first time in a million years, takes a breath. Word goes round. There is a rota now. There are biscuits. It is the oldest and quietest job in the sector, and there is a waiting list.', fx: [{ t: 'The Storm Bell stays behind (−40 hull)', k: 'bad' }, pay(g, c, amt(g, c, 3, 2000)), rep(c, 30)] }; } },
      { id: 'later', label: 'Go back while you still can', leave: true }
    ] }
];
const addDark = (c, n) => { const k = addCargo(c, 5, n, 0); return k ? { t: `+${k} Dark Matter`, k: 'good' } : { t: 'No room for the oil', k: 'info' }; };
export const chapter = (c) => MAIN[c.quests.main.ch] || null;
export const mainHere = (g, c) => { const m = chapter(c); return !!m && !g.over && (m.where < 0 ? g.turn >= m.min : m.where === c.loc) && c.quests.main.tried.t !== g.turn; };
export const choiceCost = (g, c, ch) => ch.cost ? amt(g, c, ...ch.cost) : 0;
export function mainReq(g, c, ch) { if (ch.req) { const r = ch.req(g, c); if (r !== true) return r; } if (ch.cost && c.credits < choiceCost(g, c, ch)) return `You need ${fmt(choiceCost(g, c, ch))}c`; return true; }
export const mainNote = (g, c, ch) => (typeof ch.note === 'function' ? ch.note(g, c, c.quests.main.flags) : ch.note) || (ch.cost ? `Costs ${fmt(choiceCost(g, c, ch))}c` : '');
/* res: undefined for a plain choice, a medal 0 to 3 for a game, true or false for a fight */
export function mainChoose(g, c, id, res) {
  const M = c.quests.main, m = chapter(c), ch = m && m.ch.find((x) => x.id === id); if (!ch || mainReq(g, c, ch) !== true) return null;
  if (ch.leave) { M.tried = { t: g.turn }; return { left: true, text: '', fx: [] }; }
  const fx0 = []; if (ch.cost) fx0.push(cost(c, choiceCost(g, c, ch)));
  const good = res === undefined || (typeof res === 'number' ? res > 0 : !!res), out = ch.act ? ch.act(g, c, M.flags) : good ? ch.win(g, c, M.flags, res) : ch.lose(g, c, M.flags, res);
  out.fx = fx0.concat(out.fx.filter(Boolean)); out.ok = good;
  log(g, c, `<b>The Ninth Lane: ${m.title}.</b> ${out.text} ${out.fx.map((f) => f.t).join(', ')}`, good ? 'story' : 'loss');
  if (!good) { M.tried = { t: g.turn }; return out; }
  M.hist.push({ ch: M.ch, title: m.title, pick: ch.label, turn: g.turn }); M.ch++; const nx = MAIN[M.ch];
  if (!nx) { M.done = true; out.done = true; } else { out.next = nx; out.chain = !!m.chain; if (!m.chain) log(g, c, `Next: ${nx.goal}`, 'tip'); }
  return out;
}
export const ENDINGS = {
  broken: 'You broke the Ark. The lanes ring from end to end, and nobody sleeps as well as they used to.',
  crown: 'You took the chair. The lanes are quiet, and so are you.',
  watch: 'You gave it a bell and a rest. There is a rota. You are down for the third of the month.'
};

/* ======================= CONTRACTS ======================= */
const CLIENTS = ['the Lamplighters\' Guild', 'a retired admiral', 'a hospital ship', 'a small, frightened mayor', 'a monastery of clocks', 'the Widows\' Mutual', 'an art collector who never blinks', 'the Sector Post', 'a travelling circus', 'somebody\'s solicitor', 'a mining co-operative', 'a very old bank'];
const PARCELS = ['a box that ticks', 'a crate marked DO NOT, and nothing else', 'forty love letters and a pistol', 'a jar of something that glows when you are kind to it', 'a diplomatic bag, three locks, one bloodstain', 'a cake. It is an important cake', 'an urn, not to be opened, not to be shaken', 'a caged bird that knows a password'];
const FARES = [['a widow with a violin case', 0], ['two priests who do not know each other\'s names', 0], ['a small girl travelling on her own passport', 0], ['a surgeon who will not say who for', 0], ['a pianist with bandaged hands', 0], ['a man with a false beard over a real one', 1], ['an heiress, not kidnapped, she says', 1], ['a deserter in a good coat', 1]];
const MARKS = ['Black Annis', 'Tin Lucifer', 'The Gentleman Rook', 'Mother Carbine', 'Sixpence Jack', 'The Kelvin Twins', 'Doctor Salt', 'Lady Meathook'];
const d2 = (a, b) => Math.hypot(PLANETS[a].x - PLANETS[b].x, PLANETS[a].y - PLANETS[b].y);
const due = (g, c, to, more) => g.turn + 2 + Math.ceil(d2(c.loc, to) / 18) + (more === undefined ? RI(2, 5) : more);
const mk = (g, c, o) => Object.assign({ id: 'c' + (++g.seq), from: c.loc, client: pick(CLIENTS), rep: 1 }, o);
export function makeContract(g, c, kind) {
  const S = scale(g, c) * CFG.QUEST_PAY, others = PLANETS.map((_, p) => p).filter((p) => p !== c.loc);
  if (kind === 'haul') {
    const o = []; for (let i = 0; i < LEGAL; i++) if (role(c.loc, i) < 1) others.forEach((p) => { if (role(p, i) === 1) o.push([i, p]); }); if (!o.length) return null;
    const [i, to] = pick(o), qty = clamp(Math.round(scale(g, c) * R(1.5, 3) / ITEMS[i].base), 3, Math.max(4, Math.round(c.ship.cargoMax * 0.4))), sum = Math.round(qty * ITEMS[i].base * PLANETS[to].mult[i] * R(1.12, 1.3) / 5) * 5;
    return mk(g, c, { kind, item: i, qty, to, pay: sum, due: due(g, c, to), title: `${qty} ${ITEMS[i].name} for ${PLANETS[to].name}`, text: 'Buy it anywhere. Land with it and it is delivered.' });
  }
  if (kind === 'courier') { const to = pick(others), units = RI(1, 3), w = pick(PARCELS); return mk(g, c, { kind, to, units, pay: Math.round(S * R(0.9, 1.5) * (0.6 + d2(c.loc, to) / 60) / 5) * 5 + 40, due: due(g, c, to, RI(1, 3)), title: `Parcel to ${PLANETS[to].name}`, text: `Carry ${w}. Takes ${units} hold.` }); }
  if (kind === 'passage') { const to = pick(others), f = pick(FARES); return mk(g, c, { kind, to, berths: 1, hot: f[1], pay: Math.round(S * R(1.1, 1.8) * (f[1] ? 1.6 : 1) * (0.6 + d2(c.loc, to) / 60) / 5) * 5 + 50, due: due(g, c, to, RI(1, 3)), title: `Passage to ${PLANETS[to].name}`, text: `Carry ${f[0]}. Takes 1 berth.${f[1] ? ' The Crown would like a word with them.' : ''}` }); }
  if (kind === 'bounty') { const to = pick(others), n = pick(MARKS); return mk(g, c, { kind, to, name: n, client: 'Crown Warrants', pay: Math.round(S * R(3.2, 4.6) / 5) * 5 + 200, rep: 4, due: due(g, c, to, RI(4, 7)), title: `Bounty: ${n}`, text: `Last seen on the way to ${PLANETS[to].name}. Fly there and be ready for a gunship.` }); }
  return null;
}
export function board(g, c) {
  if (c.visit.board) return c.visit.board; const n = c.rep >= 30 ? 4 : 3, out = [], kinds = ['haul', 'courier', 'passage', 'bounty'];
  for (let t = 0; t < 12 && out.length < n; t++) { const k = out.length === 0 ? 'haul' : weighted(kinds, (x) => ({ haul: 2, courier: 2, passage: 2, bounty: stage(g, c) > 0.08 ? 1.4 : 0.3 }[x])); if (out.filter((x) => x.kind === k).length >= 2) continue; const x = makeContract(g, c, k); if (x && !out.some((o) => o.title === x.title)) out.push(x); }
  return (c.visit.board = out);
}
export const berthsUsed = (c) => c.quests.active.reduce((a, q) => a + (q.berths || 0), 0);
export function canAccept(g, c, q) { if (!q.guild && c.quests.active.filter((x) => !x.guild).length >= CFG.CONTRACT_MAX) return 'You already have three contracts'; if (q.guild && c.quests.active.some((x) => x.guild)) return 'Finish the last guild job first'; if (q.units && free(c) < q.units) return `Needs ${q.units} free hold`; if (q.berths && berthsUsed(c) + q.berths > c.ship.berths) return 'No free berth'; return true; }
export function accept(g, c, q) { if (canAccept(g, c, q) !== true) return false; c.quests.active.push(q); if (c.visit.board) c.visit.board = c.visit.board.filter((x) => x !== q && x.id !== q.id); log(g, c, `Took a contract: <b>${q.title}</b>, ${fmt(q.pay)}c, due turn ${q.due}.`, 'event'); return true; }
export function drop(g, c, id) { const q = c.quests.active.find((x) => x.id === id); if (!q) return false; fail(g, c, q, 'You gave it up.'); return true; }
function fail(g, c, q, why) { c.quests.active = c.quests.active.filter((x) => x !== q); c.stats.failed++; addRep(c, -2); if (q.guild) c.quests.rep[q.guild] = 'failed'; log(g, c, `Contract lost: <b>${q.title}</b>. ${why} (−2 reputation)`, 'loss'); return { t: `Contract lost: ${q.title}`, k: 'bad' }; }
function finish(g, c, q) {
  c.quests.active = c.quests.active.filter((x) => x !== q); c.credits += q.pay; c.stats.contracts++; c.stats.questPay += q.pay; addRep(c, q.rep); if (q.hot) addHeat(c, 6); let extra = '';
  if (q.guild) { c.quests.rep[q.guild] = true; const G = GUILD.find((x) => x.id === q.guild); if (G.reward) extra = ' ' + G.reward(g, c); }
  log(g, c, `Contract done: <b>${q.title}</b>. <b>+${fmt(q.pay)}c</b>.${extra}`, 'gain', q.pay); return { t: `Contract done: ${q.title} <b>+${fmt(q.pay)}c</b>${extra}`, k: 'good' };
}
/* Runs on landing, on waiting, and after buying goods. */
export function checkContracts(g, c) {
  const out = [];
  [...c.quests.active].forEach((q) => {
    if (q.lost) { out.push(fail(g, c, q, 'It went down with the ship.')); return; }
    if (q.kind === 'bounty') { if (q.ready) { out.push(finish(g, c, q)); return; } if (q.met) { out.push(fail(g, c, q, 'The mark got away.')); return; } }
    else if (q.kind === 'tour') { q.seen = q.seen || []; if (!q.seen.includes(c.loc)) q.seen.push(c.loc); if (q.seen.length >= 7) { out.push(finish(g, c, q)); return; } }
    else if (q.legs) { if (q.legs[q.leg] === c.loc) { q.leg++; if (q.leg >= q.legs.length) { out.push(finish(g, c, q)); return; } q.to = q.legs[q.leg]; out.push({ t: `${q.title}: on to ${PLANETS[q.to].name}`, k: 'tip' }); } }
    else if (q.to === c.loc) { if (q.kind === 'haul') { if (c.cargo[q.item].qty >= q.qty) { takeCargo(c, q.item, q.qty); out.push(finish(g, c, q)); return; } } else { out.push(finish(g, c, q)); return; } }
    if (g.turn > q.due) out.push(fail(g, c, q, 'Too late.'));
  });
  return out;
}

/* ======================= THE GUILD ======================= */
export const GUILD = [
  { id: 'guild', min: 10, title: 'The Guild\'s First Test', who: 'The Free Traders\' Guild', blurb: 'Land 15 Rations on Ferrox within 9 turns.', gives: 'A Guild card: 10% off every tax bill', make: (g, c) => ({ kind: 'haul', item: 0, qty: 15, to: 2, due: g.turn + 9, k: 1.2, lo: 400, rep: 3 }), reward: (g, c) => { c.perks.guild = 1; return 'The Guild card is yours.'; } },
  { id: 'envoy', min: 25, title: 'The Envoy\'s Pouch', who: 'The Sector Council', blurb: 'Carry a treaty to Kryndor Spire and then to Quellin Reach within 14 turns.', gives: 'Pay and standing', make: (g, c) => ({ kind: 'envoy', units: 1, legs: c.loc === 3 ? [5, 3] : [3, 5], leg: 0, to: c.loc === 3 ? 5 : 3, due: g.turn + 14, k: 2.2, lo: 800, rep: 6 }) },
  { id: 'admiral', min: 50, title: 'The Admiralty Charter', who: 'The Lane Admiralty', blurb: 'Land 10 Circuitry on Halcyra within 10 turns.', gives: 'Admiralty Plating for your ship', make: (g, c) => ({ kind: 'haul', item: 4, qty: 10, to: 6, due: g.turn + 10, k: 2, lo: 900, rep: 5 }), reward: (g, c) => { relic(c, 'charter'); return 'They fit the plating while you sleep.'; } },
  { id: 'hero', min: 75, title: 'Hero of the Lanes', who: 'Every harbour master', blurb: 'Land on all seven worlds within 16 turns.', gives: '2% better prices, everywhere, for good', make: (g, c) => ({ kind: 'tour', to: -1, seen: [c.loc], due: g.turn + 16, k: 4, lo: 2000, rep: 6 }), reward: (g, c) => { c.perks.hero = 1; return 'They ring you in on every dock.'; } },
  { id: 'favour', max: -10, title: 'A Favour', who: 'Somebody in a very good coat', blurb: 'Carry a parcel nobody will describe to Nihil Station within 6 turns.', gives: 'Good money, no questions', make: (g, c) => ({ kind: 'courier', units: 2, to: c.loc === 4 ? 1 : 4, due: g.turn + 6, k: 2.6, lo: 700, rep: -3, hot: 1 }) },
  { id: 'score', max: -30, title: 'The Big Score', who: 'The Null Court', blurb: 'Bring three crates of "farm equipment" to Karth-Osu within 7 turns.', gives: 'False floors the Crown will never find', make: (g, c) => ({ kind: 'courier', units: 4, to: c.loc === 1 ? 4 : 1, due: g.turn + 7, k: 4.5, lo: 1500, rep: -5, hot: 1 }), reward: (g, c) => { c.ship.secret = Math.min(0.85, c.ship.secret + 0.3); return 'They rebuild your false floors.'; } }
];
export function guildState(c, G) { const r = c.quests.rep[G.id]; if (r === true) return 'done'; if (r === 'failed') return 'failed'; if (c.quests.active.some((q) => q.guild === G.id)) return 'active'; if (G.min !== undefined && c.rep < G.min) return 'locked'; if (G.max !== undefined && c.rep > G.max) return 'locked'; return 'open'; }
export function acceptGuild(g, c, id) { const G = GUILD.find((x) => x.id === id); if (!G || guildState(c, G) !== 'open') return false; const m = G.make(g, c); return accept(g, c, Object.assign({ id: 'g' + (++g.seq), from: c.loc, client: G.who, guild: id, title: G.title, text: G.blurb, pay: amt(g, c, m.k * CFG.QUEST_PAY, m.lo) }, m)); }

/* ---------- odd jobs: one game per landing ---------- */
export const jobPay = (g, c, medal) => Math.round(scale(g, c) * CFG.JOB_PAY[medal] / 5) * 5 + [0, 30, 60, 100][medal];
export function jobDone(g, c, medal, name) { c.visit.worked = true; c.stats.jobs++; c.stats.medals[medal]++; const t = jobPay(g, c, medal); c.credits += t; c.stats.jobPay += t; const r = [-1, 0, 1, 2][medal]; if (r) addRep(c, r); log(g, c, `${name}: <b>${['nothing to show for it', 'Bronze', 'Silver', 'Gold'][medal]}</b>${t ? `, +${fmt(t)}c` : ''}.`, t ? 'gain' : 'info', t); return { pay: t, rep: r }; }
