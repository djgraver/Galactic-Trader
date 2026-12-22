/* What finds you between worlds, and who finds you on them. Text and odds only: voyage.js applies the effects.
   r: routes it can happen on (c crown, o open, s shear). bad: true if it is trouble a fast or shielded ship can slip.
   A choice is certain (t, fx), a roll (p, win, lose) or a fight. fx keys are listed in voyage.js applyFx. */
import { ITEMS, PLANETS, iOf } from './data.js';
import { free, officer, speed, worth, scale } from './econ.js';
import { clamp } from './rng.js';

const has = (id, n) => (g, c) => c.cargo[iOf(id)].qty >= n || `You need ${n} ${ITEMS[iOf(id)].name}`;
const crew = (r, l = 1) => (g, c) => officer(c, r) >= l || `Needs ${/^[aeiou]/.test(r) ? 'an' : 'a'} ${r}${l > 1 ? ` of skill ${l}` : ''}`;
const cash = (k) => (g, c) => c.credits >= scale(g, c) * k || 'Not enough credits';
const fly = (base) => (g, c) => clamp(base + (speed(c) - 1.4) * 0.22 + (c.ship.handling - 1) * 0.2, 0.1, 0.95);
const guts = (base) => (g, c) => clamp(base + c.rep / 400 + c.ship.guns * 0.03, 0.1, 0.92);
const eng = (base) => (g, c) => clamp(base + officer(c, 'engineer') * 0.17, 0.1, 0.97);
const nav = (base) => (g, c) => clamp(base + officer(c, 'navigator') * 0.17, 0.1, 0.97);
const contraband = (c) => c.cargo.reduce((a, x, i) => a + (ITEMS[i].black ? x.qty : 0), 0);
export { contraband };

export const EVENTS = [
  /* ---------------- teeth ---------------- */
  { id: 'toll', r: 'os', bad: 1, w: 3, title: 'A Toll of Sorts', foe: 'cutter',
    text: 'Three cutters drop out of the dark with their lamps off. The lead ship is painted with a hand for every crew it has taken. A voice, bored: "Dock fee. We have decided you are docked."',
    ch: [
      { label: 'Open fire', fight: ['cutter', 'cutter'], t: 'You run out the guns.', win: { fx: { rep: 2 }, t: 'The lanes are quieter by two.' } },
      { label: 'Pay the fee', t: 'You send the money across in a tin. They count it while you sweat.', fx: { cr: [-1.3, -0.7] } },
      { label: 'Run for it', p: fly(0.5), win: { t: 'Every valve open, every pipe screaming. Their lamps shrink to sparks and go out.' }, lose: { t: 'They were ready for that. Shot walks up your stern before the boilers catch.', fx: { hull: [-26, -12] } } },
      { label: 'Kick out some crates and go', t: 'You leave your cargo tumbling in the wake. They stop to fight over it.', fx: { cargo: [0.12, 0.25] } }
    ] },
  { id: 'bait', r: 'os', bad: 1, w: 2, title: 'A Voice in Distress', foe: 'lancer',
    text: 'A child\'s voice on the emergency band, reading out coordinates over and over. The wreck it comes from is close. There is no heat in it at all.',
    ch: [
      { label: 'Go in guns first', fight: ['lancer', 'cutter'], t: 'The voice stops halfway through a number. A lancer unfolds from behind the wreck.', win: { t: 'In the wreck you find the recording, on a loop, and the cargo of everyone who came to help.', fx: { gain: ['any', 0.8, 1.6] } } },
      { label: 'Listen harder', req: crew('navigator'), t: 'Your navigator holds up a hand. The voice breathes in the same place every time. You alter course and report the trap at the next buoy.', fx: { rep: 3 } },
      { label: 'Leave it', t: 'You turn the dial down. The voice goes on reading. Nobody talks at supper.' },
      { label: 'Go in slowly, lamps lit', p: guts(0.35), win: { t: 'It is real. A cabin boy, half frozen, the last of nine. His company pays what it costs to keep a thing like this quiet.', fx: { cr: [1, 2], rep: 6 } }, lose: { t: 'The wreck has guns. Of course it has guns.', fx: { hull: [-30, -15] } } }
    ] },
  { id: 'gunship', r: 'os', bad: 1, w: 1.6, min: 0.2, title: 'The Iron Verdict', foe: 'gunship',
    text: 'A gunship lies across the lane like a gate. Somebody has welded church bells to her prow. She signals in lamps, slow and polite: HEAVE TO. HALF.',
    ch: [
      { label: 'Give her both broadsides', fight: ['gunship', 'cutter'], t: 'You ring her bells for her.', win: { t: 'She breaks at the keel. The bells go on ringing until the air runs out.', fx: { rep: 5 } } },
      { label: 'Give her half', t: 'Half is half. They are scrupulous about it, which is somehow worse.', fx: { cargo: [0.4, 0.5] } },
      { label: 'Go under her keel', p: fly(0.42), win: { t: 'So close that you read the rivets. By the time she turns you are a rumour.' }, lose: { t: 'Not close enough.', fx: { hull: [-40, -20], warp: [0.2, 4] } } }
    ] },
  { id: 'hunter', r: 'cos', bad: 1, w: 9, when: (g, c) => c.heat >= 40, title: 'Paper With Your Face On It', foe: 'hunter',
    text: 'The ship has been behind you for six hours, matching every turn. Now it speaks. "Captain. I have a paper here with your face on it, and a number under the face. It is a good number. I am sorry."',
    ch: [
      { label: 'Tear up the paper', fight: ['hunter'], t: '"No hard feelings," says the voice, and runs out its guns.', win: { t: 'You find the paper in the wreck. It is a flattering likeness.', fx: { heat: -25, rep: -1 } } },
      { label: 'Pay more than the number', req: cash(2), t: 'A pause. "That is a better number." The ship peels away. You will never see its flag.', fx: { cr: [-2, -1.6], heat: -20 } },
      { label: 'Lose them in the dust', p: fly(0.4), win: { t: 'You shut down the boilers and drift through a dead comet\'s tail with one hand over the clock.', fx: { heat: -5 } }, lose: { t: 'The dust parts. They were kind enough to wait.', fx: { hull: [-34, -18], crew: 1 } } }
    ] },
  { id: 'drones', r: 'os', bad: 1, w: 2, title: 'The Feral Shift', foe: 'drone',
    text: 'Mining drones, forty years unsupervised. They have been eating wrecks and building each other. They have seen your hull and they are very excited.',
    ch: [
      { label: 'Shoot them down', fight: ['drone', 'drone', 'drone', 'drone', 'drone'], t: 'They come in singing the shift song.', win: { t: 'You net the pieces. Good brass, most of it.', fx: { gain: ['metals', 0.5, 1.1] } } },
      { label: 'Send the shutdown whistle', req: crew('engineer'), t: 'Your engineer leans on the steam whistle: two long, one short. End of shift. All of them, at once, stop. A few of them wave.', fx: { gain: ['circuitry', 0.6, 1.3] } },
      { label: 'Drop scrap and hurry', t: 'You throw them a crate and the galley stove. They are still arguing over the stove when you lose sight of them.', fx: { cargo: [0.05, 0.12] } }
    ] },
  { id: 'press', r: 'c', bad: 1, w: 1.5, when: (g, c) => c.crew.length > 0, title: 'The Press Gang',
    text: 'A Crown frigate comes alongside, all white gloves. The lieutenant has a list and a smile. "His Majesty\'s fleet is short of hands. You appear to have some."',
    ch: [
      { label: 'Bribe the list', req: cash(0.7), t: 'The list is folded and put away. The lieutenant admires your clock on the way out, so you give him that too.', fx: { cr: [-0.8, -0.5] } },
      { label: 'Stand in the hatch and say no', p: guts(0.45), win: { t: 'You do not move, and you do not raise your voice. The lieutenant finds that he is needed elsewhere.', fx: { rep: 3 } }, lose: { t: 'There are twenty of them. When it is over there is one of yours fewer, and the lieutenant has a black eye.', fx: { crew: 2, heat: 8 } } }
    ] },
  { id: 'mines', r: 'os', bad: 1, w: 1.5, title: 'Somebody Else\'s War',
    text: 'Proximity bells. Then more. You have sailed into a minefield from a war that ended before your mother was born. Nobody told the mines.',
    ch: [
      { label: 'Thread it', p: fly(0.55), win: { t: 'Four hours, hand on the wheel, nobody breathing. Then clean dark ahead.' }, lose: { t: 'It is only a small one. It takes a small piece of the ship with it.', fx: { hull: [-32, -14] } } },
      { label: 'Back out and go around', t: 'It costs you fuel and most of a day. You are alive to resent it.', fx: { fuel: [-16, -9] } },
      { label: 'Net a few and sell them', req: crew('gunner'), p: () => 0.72, win: { t: 'Your gunner unscrews the first one while humming. The others follow. Militias pay well.', fx: { cr: [0.8, 1.8], heat: 4 } }, lose: { t: 'The humming stops.', fx: { hull: [-24, -14], crew: 1 } } }
    ] },
  { id: 'challenge', r: 'os', w: 1.2, title: 'A Matter of Honour',
    text: 'A racing yacht flips end over end above your bridge and hangs there, inverted. "They say yours is quick," calls a young voice full of champagne. "I say it is a kettle. A purse, to the next buoy?"',
    ch: [
      { label: 'Race', p: fly(0.42), win: { t: 'You take the last bend on one engine and no nerves. The purse arrives with an invitation to a party you will not attend.', fx: { cr: [0.8, 1.5], rep: 2 } }, lose: { t: 'Beaten by a child in a silk scarf. You pay up. The crew say nothing, loudly.', fx: { cr: [-0.8, -0.4] } } },
      { label: 'Decline', t: '"Kettle," says the voice, sadly, and is gone.' }
    ] },
  { id: 'spy', r: 'c', w: 1.2, title: 'Papers, Please',
    text: 'The Crown lane is stopped. Soldiers go from ship to ship with a dog made of brass. A woman in a grey coat steps out from behind your boiler and says, very quietly, "I was never here. I will pay to have never been here."',
    ch: [
      { label: 'Hide her', p: (g, c) => clamp(0.45 + c.ship.secret * 0.6, 0.1, 0.92), win: { t: 'The dog sniffs, clicks, moves on. She leaves you a ring worth more than the ship\'s stove, and the name of an honest judge.', fx: { cr: [1, 2], rep: -1 } }, lose: { t: 'The dog sits down in front of the panel and begins to ring like an alarm clock.', fx: { cr: [-1, -0.6], heat: 15 } } },
      { label: 'Hand her over', t: 'She looks at you once. The soldiers thank you by name. Somehow that is the bad part.', fx: { cr: [0.4, 0.8], rep: -4, heat: -10 } }
    ] },

  /* ---------------- things left behind ---------------- */
  { id: 'liner', r: 'os', w: 2, title: 'The Marguerite Rose',
    text: 'A liner, gone thirty years, turning slowly with every window lit. Tables are laid in the dining room. The band\'s instruments are on their chairs. The purser\'s safe is where a purser\'s safe should be.',
    ch: [
      { label: 'Board her and open the safe', p: guts(0.62), win: { t: 'The safe is full. On the way out, somewhere aft, the band starts to play. You do not go back to look.', fx: { cr: [1.2, 2.4] } }, lose: { t: 'The doors begin to close, one after another, in no hurry. You come out through a window.', fx: { hull: [-14, -6], crew: 1 } } },
      { label: 'Strip the engine room', req: crew('engineer'), t: 'Your engineer works fast and does not whistle. The parts are museum pieces, and they fit.', fx: { hull: [10, 24], gain: ['metals', 0.4, 0.9] } },
      { label: 'Ring your bell and pass by', t: 'You ring the ship\'s bell once, for manners. Hers answers.', fx: { rep: 1 } }
    ] },
  { id: 'coffin', r: 'os', w: 1.4, title: 'The Sleepers',
    text: 'A colony ship, engines dead. Four hundred glass coffins, frost on the inside, green lamps still burning on about half. There is a brass plate: WAKE US WHEN IT IS BETTER.',
    ch: [
      { label: 'Tow them in', t: 'It burns fuel you wanted. At the buoy they take the tow line from you very gently. Nobody asks if it is better.', fx: { fuel: [-18, -10], rep: 8 } },
      { label: 'Take what they packed', t: 'They packed for a new world. Seeds, silver, good tools. You leave the lamps burning. That is something.', fx: { cr: [1, 2], rep: -6 } },
      { label: 'Wake one and ask', p: () => 0.5, win: { t: 'She sits up, looks at you, looks at the stars, and laughs until she cries. She was a cartographer. She redraws your charts from memory.', fx: { fuel: [12, 24], rep: 3 } }, lose: { t: 'He wakes badly. You sit with him until it is over.', fx: { rep: 1 } } }
    ] },
  { id: 'hand', r: 's', w: 2, title: 'The Hand',
    text: 'A hand of brass, the size of a cathedral, drifts palm up with frost in its lines. An Engine-King lost it, or threw it away. Something is glinting between the fingers.',
    ch: [
      { label: 'Land on the palm', p: guts(0.6), win: { t: 'You chip it free: a gear the size of a dinner plate, warm. As you lift off, the fingers have moved. Only a little.', fx: { gain: ['artifacts', 1.4, 2.8] } }, lose: { t: 'The fingers close. Slowly, the way a sleeper\'s would. You lose paint, plate and some faith.', fx: { hull: [-36, -18] } } },
      { label: 'Chart it and sell the chart', t: 'The Relic Bourse pays well for a position and better for silence.', fx: { cr: [0.5, 1] } }
    ] },
  { id: 'orro', r: 'os', w: 1.4, title: 'The Unlucky',
    text: 'Captain Ilyx Orro\'s ship lies dead in the lane, venting. Orro is sitting on the hull in a pressure suit, playing cards alone. "Before you say anything," comes the voice, "it was the ship\'s fault."',
    ch: [
      { label: 'Lend a boiler', t: 'It takes all night. Orro talks through all of it. "I will not forget this," says the Unlucky, and seems surprised to mean it.', fx: { fuel: [-10, -5], rep: 5, rival: [2, 'help'] } },
      { label: 'Help yourself to the hold', t: '"Oh, come ON," says the voice on the radio, dwindling.', fx: { gain: ['any', 1, 1.8], rep: -6, rival: [2, 'rob'] } },
      { label: 'Wave', t: 'You wave. Orro waves back with one finger.' }
    ] },
  { id: 'comet', r: 'cos', w: 1.8, title: 'Blue Ice',
    text: 'A comet crosses the bow trailing a million miles of clean blue ice. Boiler water, fuel mass, and for the galley, for once, something cold to drink.',
    ch: [
      { label: 'Fly the tail with the scoops open', p: fly(0.68), win: { t: 'It rattles down the scoops like coins. The tanks sing.', fx: { fuel: [16, 32] } }, lose: { t: 'One piece is not ice.', fx: { fuel: [6, 12], hull: [-18, -8] } } },
      { label: 'Skim the edge', t: 'You sip at the edge of it, carefully, like tea.', fx: { fuel: [6, 14] } }
    ] },
  { id: 'star', r: 'os', w: 1.4, title: 'The Dead Star\'s Shoulder',
    text: 'A dead star, small as a town, heavy as a sin. Go close enough and it will throw you half way there for nothing. Go closer and it will not.',
    ch: [
      { label: 'Take the slingshot', p: nav(0.52), win: { t: 'The stars smear. The clock loses nine minutes and never finds them. The tank barely moves.', fx: { fuel: [18, 30] } }, lose: { t: 'Every rivet speaks at once. You come out the wrong side of it, pointing the wrong way, and lighter.', fx: { fuel: [-16, -8], hull: [-20, -10] } } },
      { label: 'Give it room', t: 'You go the long way round, and nobody dies.' }
    ] },
  { id: 'wreck', r: 'os', w: 1.8, title: 'Fresh Wreckage',
    text: 'A freighter, broken this morning. The boilers are still ticking as they cool. Crates everywhere. No bodies, which is odd.',
    ch: [
      { label: 'Fill the hold', p: () => 0.66, win: { t: 'Finders, keepers. You keep looking behind you.', fx: { gain: ['any', 1, 2.2] } }, lose: { t: 'Whoever did this is not finished. A shot clips the mast as you run.', fx: { gain: ['any', 0.4, 0.9], hull: [-22, -10] } } },
      { label: 'Look for survivors first', t: 'Two, in the cold store, holding hands. Their company sends you a letter of thanks and a rather better cheque.', fx: { cr: [0.6, 1.2], rep: 5 } }
    ] },

  /* ---------------- people ---------------- */
  { id: 'refugees', r: 'cos', w: 1.6, title: 'The Long Boat',
    text: 'Eighty people in a boat for thirty. They do not hail you. They have hailed a great many ships already, and they have stopped.',
    ch: [
      { label: 'Give them 6 Rations', req: has('rations', 6), t: 'They pass the tins back hand to hand, the smallest first. A woman gives you a button, because it is what she has.', fx: { take: ['rations', 6], rep: 8 } },
      { label: 'Take them aboard', req: (g, c) => free(c) >= 8 || 'You need 8 free hold', t: 'They sleep between the crates. By morning someone has mended every coat on the ship.', fx: { fuel: [-12, -6], rep: 10 } },
      { label: 'Sell them water', t: 'They pay with wedding rings. You put them in a drawer you do not open.', fx: { cr: [0.4, 0.9], rep: -10 } },
      { label: 'Sail on', t: 'You sail on. They do not watch you go.', fx: { rep: -1 } }
    ] },
  { id: 'plague', r: 'cos', w: 1.2, title: 'Yellow Flag',
    text: 'A packet ship flying the yellow flag. The captain speaks from behind a beaked mask. "Eleven days to port and medicine for four. I am obliged to tell you not to come closer. I am also asking."',
    ch: [
      { label: 'Send 4 Medical across', req: has('medical', 4), t: 'You float the case over on a line. The beak bows. A month later there is a ship\'s bell with your name in it.', fx: { take: ['medical', 4], rep: 9 } },
      { label: 'Send your surgeon', req: crew('surgeon'), t: 'They are gone nineteen hours. They come back grey, thin-lipped, and well paid.', fx: { cr: [0.8, 1.5], rep: 6 } },
      { label: 'Keep your distance', t: 'The yellow flag gets smaller for a long time.' }
    ] },
  { id: 'cards', r: 'os', w: 1.4, title: 'An Honest Game',
    text: 'The raiders have you cold, but it is their quartermaster\'s birthday. "One hand," says the big one, shuffling with a brass claw. "You win, you walk, with a slice. We win, well. You can still have the cake."',
    ch: [
      { label: 'Play it straight', p: guts(0.5), win: { t: 'Three queens. The claw applauds, which is alarming. They give you cake and a share of somebody else\'s cargo.', fx: { cr: [0.9, 1.8] } }, lose: { t: 'The claw had four of something you have never seen before.', fx: { cr: [-1.1, -0.6] } } },
      { label: 'Cheat', p: () => 0.62, win: { t: 'Sleeve, palm, smile. You are over the horizon before anyone counts the deck.', fx: { cr: [1.6, 2.8], rep: -1 } }, lose: { t: 'They count the deck.', fx: { cr: [-1.2, -0.8], hull: [-20, -10] } } }
    ] },
  { id: 'preacher', r: 'cos', w: 1.2, title: 'The Tin Evangelist',
    text: 'An automaton in a cassock is standing on a buoy, preaching to the empty lane. It stops when it sees you. "A congregation," it says, with enormous relief.',
    ch: [
      { label: 'Hear the sermon', t: 'It is about patience, rust, and doing your sums honestly. It is, annoyingly, rather good. The crew are quiet and kind for days.', fx: { rep: 4 } },
      { label: 'Offer it passage', req: (g, c) => free(c) >= 1 || 'No room', t: 'It rides in the hold, blessing the cargo. At the dock it presses its collection plate on you and will not take no for an answer.', fx: { cr: [0.4, 1], rep: 2 } },
      { label: 'Ask what happened to the last congregation', t: '"They went into the quiet," it says. "They seemed happy." It gives you a map of where not to go.', fx: { fuel: [6, 12] } }
    ] },
  { id: 'convoy', r: 'c', w: 2, title: 'Convoy Prices',
    text: 'A Guild convoy, thirty hulls long, lit like a street. The factor aboard is selling off short-dated stock to anyone who can match speed, and has had a drink.',
    ch: [
      { label: 'Buy a pallet, cheap', req: (g, c) => (free(c) >= 4 && c.credits > scale(g, c)) || 'Needs hold space and credits', t: 'You shake hands across two moving ships. The factor nearly falls in between.', fx: { cr: [-0.75, -0.65], gain: ['any', 1.3, 1.8] } },
      { label: 'Ride their slipstream', t: 'You tuck in behind the biggest and let her punch the hole.', fx: { fuel: [8, 16] } }
    ] },
  { id: 'whale', r: 'os', w: 1.2, title: 'Something Large',
    text: 'A leviathan has come up out of a gas giant and does not seem to know the way back. It lies along the lane, a mile of slow lightning, and it is singing to your engine as though to a calf.',
    ch: [
      { label: 'Sing back on the steam whistle', t: 'It leans on the ship, once, very gently, and every gauge goes to full. Then it goes home.', fx: { fuel: [14, 26], rep: 2 } },
      { label: 'Harpoon it', p: guts(0.5), win: { t: 'It takes all day to die. There is a fortune in it. Nobody wants supper.', fx: { gain: ['darkmatter', 1.4, 2.6], rep: -3 } }, lose: { t: 'It turns out to know the way to your bridge.', fx: { hull: [-44, -24], crew: 1 } } },
      { label: 'Cut the engine and wait', t: 'You drift in the dark while it goes by. It takes an hour. Several people cry and cannot say why.' }
    ] },
  { id: 'boiler', r: 'cos', bad: 1, w: 1.8, title: 'Boiler Two',
    text: 'It begins as a note, high and thin, somewhere aft. Then the needle on Boiler Two goes round to a number that is not printed on the dial.',
    ch: [
      { label: 'Send someone in to turn the wheel', p: eng(0.5), win: { t: 'The note drops, and drops, and stops. They come out with no eyebrows, grinning.' }, lose: { t: 'They turn it. It was the wrong wheel.', fx: { hull: [-26, -12], crew: 1 } } },
      { label: 'Vent it into space', t: 'Good fuel, gone in one long white breath. The needle comes home.', fx: { fuel: [-20, -10] } },
      { label: 'Shut it down and limp', t: 'One boiler, then. The ship leans on it like a stick.', fx: { warp: [0.3, 5] } }
    ] },
  { id: 'stow', r: 'cos', w: 1.3, title: 'A Knock From Inside',
    text: 'There is somebody in crate nineteen. There is a small, exact, polite knocking, and then a voice: "I can explain, I can cook, and I have been sick in here, so please."',
    ch: [
      { label: 'Let them out and feed them', t: 'They can cook. For two weeks you eat like a duke. They leave at the next port with your second-best coat and leave a purse on the galley table.', fx: { cr: [0.3, 0.8], rep: 2 } },
      { label: 'Hand them to the harbour watch', t: 'There is a reward. It is exactly the sort of reward there would be.', fx: { cr: [0.3, 0.6], rep: -3 } },
      { label: 'Put them to work', p: () => 0.6, win: { t: 'It turns out they apprenticed on boilers. The old girl has not run this sweetly in years.', fx: { hull: [8, 18], fuel: [6, 12] } }, lose: { t: 'It turns out they lied about that.', fx: { hull: [-14, -6] } } }
    ] },

  /* ---------------- the Hush ---------------- */
  { id: 'silence', r: 'cos', hush: 1, bad: 1, w: 3, title: 'The Bell Does Not Ring',
    text: 'At the change of watch the bell swings and makes no sound. Then the boilers: you can feel them, you cannot hear them. Someone is speaking to you. You watch their mouth. Out past the lamps, the stars are going out in a line.',
    ch: [
      { label: 'Make noise. All of it.', p: eng(0.55), win: { t: 'Whistle, siren, pans, boots, the cook\'s accordion. It hits the quiet like a fist. Sound comes back all at once and everybody is shouting.', fx: { rep: 1 } }, lose: { t: 'It is not enough. When the sound comes back there is a gap at the table, and no one is certain who sat there.', fx: { crew: 2, hull: [-12, -4] } } },
      { label: 'Burn dark matter in the lamp', req: has('darkmatter', 1), t: 'The lamp goes white, then a colour you have no word for. The quiet steps back from it like an animal.', fx: { take: ['darkmatter', 1], rep: 1 } },
      { label: 'Run, and do not look back', p: fly(0.5), win: { t: 'The bell rings. It has been ringing, you realise, for some time.' }, lose: { t: 'You get out. The clocks are eleven days slow and the tank is dry down to the sediment.', fx: { fuel: [-34, -18] } } }
    ] },
  { id: 'double', r: 'os', hush: 2, w: 2, title: 'The Other One',
    text: 'There is a ship ahead of you. It is your ship. The same patch on the same plate, the same crooked lamp. In the lit window of the bridge somebody with your coat on is looking back.',
    ch: [
      { label: 'Hail it', p: guts(0.5), win: { t: 'Your own voice, older: "Do not take the crown." Then a list of prices, eleven days from now. Then nothing there at all.', fx: { cr: [1.2, 2.2] } }, lose: { t: 'Your own voice, weeping. It does not stop for a long time after you switch it off.', fx: { rep: -2, crew: 1 } } },
      { label: 'Open fire', fight: ['wraith', 'wraith'], t: 'It opens fire at the same moment you do.', win: { t: 'It comes apart like smoke. Among the pieces is your own ship\'s bell, a hundred years old.', fx: { gain: ['hushglass', 1, 1.4] } } },
      { label: 'Change course', t: 'It changes course too. The other way. You are almost sorry.' }
    ] },
  { id: 'choir', r: 'os', hush: 3, bad: 1, w: 3, title: 'The Choir', foe: 'wraith',
    text: 'It is on every band. It is in the pipes. Voices, thousands, all holding one note, and the note is lovely. Two of your crew have already put on their suits and are standing by the lock, smiling. Shapes are coming in under the song.',
    ch: [
      { label: 'Man the guns', fight: ['wraith', 'wraith', 'wraith'], t: 'You stop your ears with wax and run out the guns.', win: { t: 'The note breaks. The two at the lock sit down on the deck and ask what day it is.', fx: { rep: 4, gain: ['hushglass', 0.8, 1.2] } } },
      { label: 'Tie everyone down and sail through', p: (g, c) => clamp(0.4 + officer(c, 'surgeon') * 0.15, 0, 0.9), win: { t: 'You are the one at the wheel, so you are the one who hears it all. You never tell them the words.' }, lose: { t: 'One of the knots was not good enough.', fx: { crew: 2, hull: [-20, -8] } } }
    ] },
  { id: 'glass', r: 's', hush: 1, w: 1.6, title: 'A Field of Glass',
    text: 'Where a buoy used to ring there is a field of black glass, hanging still. It is beautiful. Your own breathing seems very loud. People on Quellin and on Kryndor would pay a year\'s wages for a handful, and hang you for the rest.',
    ch: [
      { label: 'Gather some', p: guts(0.6), win: { t: 'It is so light. You wrap it in wool. All night the crew dream the same dream and will not discuss it.', fx: { gain: ['hushglass', 1.8, 3.2], heat: 4 } }, lose: { t: 'It cuts through the glove, the glove inside the glove, and the hull.', fx: { hull: [-28, -14], gain: ['hushglass', 0.8, 1] } } },
      { label: 'Break it with the guns', t: 'It shatters without a sound. Far off, faintly, a buoy begins to ring.', fx: { rep: 5 } }
    ] }
];

/* Customs are their own encounter: what happens depends on what is in the hold. */
export const CUSTOMS = {
  clean: { id: 'customs0', title: 'His Majesty\'s Revenue',
    text: 'A white revenue cutter signals you to heave to. The inspector goes through your hold with a lamp and a brass dog. The dog yawns.',
    ch: [
      { label: 'Offer the inspector tea', t: 'The inspector takes two sugars and stamps your papers without reading them.', fx: { rep: 1, heat: -4 } },
      { label: 'Stand there and say nothing', t: 'Everything is in order. The inspector seems disappointed in you.' }
    ] },
  dirty: { id: 'customs1', title: 'The Brass Dog',
    text: 'A white revenue cutter signals you to heave to. The inspector comes aboard with a lamp and a brass dog, and the dog walks straight past the tea and stops at the wrong panel. "Well now," says the inspector.',
    ch: [
      { label: 'Trust the false floor', p: (g, c) => clamp(c.ship.secret + 0.12 + c.rep / 500 - c.heat / 400, 0.05, 0.9), win: { t: 'The inspector lifts the panel. There is a second panel. There is a dead rat on it. The inspector puts it back.' }, lose: { t: 'There is a second panel. The inspector has seen a second panel before.', fx: { seize: 1, cr: [-1.6, -0.9], heat: 18, rep: -4, caught: 1 } } },
      { label: 'A gift for the widows\' fund', req: cash(0.9), p: () => 0.78, win: { t: '"The widows thank you," says the inspector, who is not married.', fx: { cr: [-0.95, -0.7] } }, lose: { t: 'This is the one honest inspector in the sector. You have finally met.', fx: { seize: 1, cr: [-1.4, -1], heat: 24, rep: -4, caught: 1 } } },
      { label: 'Cut the lines and fight', fight: ['customs', 'customs'], t: 'You put the inspector off, politely, with a boot, and open the throttle.', win: { t: 'Two Crown ships burning. That was loud. People will have heard it.', fx: { heat: 28, rep: -6 } } },
      { label: 'Hand it over', t: 'You open the panel yourself. It is all written down in a neat hand, along with your name.', fx: { seize: 1, cr: [-0.7, -0.4], heat: 8, rep: -2, caught: 1 } }
    ] }
};

/* One conversation a visit, across a sticky table. */
export const BAR = [
  { id: 'b-mer', p: 'meridoa', who: 'Ma Thistle', job: 'Farmer, three fields left', text: '"My eldest went out to turn the big thresher off. It had walked to the river. It was standing in the water, up to its lamps, like it was thinking." She turns her glass round and round. "I have seed to sell and nobody to plant it. You want it, or do you want to help?"',
    ch: [
      { label: 'Buy the seed', req: cash(0.5), t: 'Good seed, a fair price, and she will not meet your eye.', fx: { cr: [-0.5, -0.4], gain: ['spices', 0.9, 1.5] } },
      { label: 'Give her the price of a new start', req: cash(0.8), t: 'She folds the notes very small. By spring everybody on Meridoa knows your name, and says it kindly.', fx: { cr: [-0.8, -0.7], rep: 10 } },
      { label: 'Ask where the thresher is now', p: () => 0.55, win: { t: 'Cold, rusted, harmless. There is a relic in its chest where the governor should be. It ticks when you pick it up.', fx: { gain: ['artifacts', 0.9, 1.6] } }, lose: { t: 'Not harmless.', fx: { crew: 1, hull: [-10, -4] } } }
    ] },
  { id: 'b-kar', p: 'karthosu', who: 'Digger Amun', job: 'Dust-lung, forty years below', text: '"There is a stair," Amun says, and stops to cough, and wipes the red off with a sleeve. "It goes down past the feet. The Kings are buried standing up, yes? So what were they standing on?" A folded map comes across the table.',
    ch: [
      { label: 'Buy the map', req: cash(0.6), p: () => 0.65, win: { t: 'The stair is where he said it was. You stop at the first landing and fill a bag. You do not go to the second.', fx: { cr: [-0.6, -0.5], gain: ['artifacts', 1.6, 2.6] } }, lose: { t: 'The stair is where he said it was. So is the rock-fall.', fx: { cr: [-0.6, -0.5], hull: [-8, -3] } } },
      { label: 'Give him 2 Medical', req: has('medical', 2), t: 'He breathes in, all the way in, for the first time in years, and starts to laugh.', fx: { take: ['medical', 2], rep: 7 } },
      { label: 'Tell him to leave the stair alone', t: '"That is what my brother said," says Amun, "from the bottom of it."', fx: { rep: 1 } }
    ] },
  { id: 'b-fer', p: 'ferrox', who: 'Gaffer Tull', job: 'Union steward, Furnace Four', text: '"They have cut the air allowance again. We walk out on Thursday. It would be a longer walk-out if we had something to eat." Tull has hands like shovels and is holding a teacup with great care.',
    ch: [
      { label: 'Feed the strike: 10 Rations', req: has('rations', 10), t: 'On Friday the owners settle. There is a furnace on Ferrox with your name chalked on it.', fx: { take: ['rations', 10], rep: 10, cr: [0.2, 0.4] } },
      { label: 'Sell the date to the owners', t: 'They pay by return. On Thursday the gates are locked from the outside.', fx: { cr: [1.4, 2.2], rep: -12 } },
      { label: 'Buy ore before Thursday', req: (g, c) => (free(c) > 4 && c.credits > scale(g, c)) || 'Needs space and credits', t: 'A sensible, bloodless piece of business. Tull shakes your hand anyway.', fx: { cr: [-0.6, -0.5], gain: ['metals', 1.2, 1.8] } }
    ] },
  { id: 'b-kry', p: 'kryndor', who: 'The Woman in Seat Nine', job: 'Formerly somebody', text: 'Rain on the glass, pink then blue. "I sold my memory of my wedding," she says. "It fetched eleven hundred. They play it in a hotel now." She slides over a wafer. "This one is a board meeting. Spire Circuit Works, tomorrow. I was the minutes."',
    ch: [
      { label: 'Buy the wafer', req: cash(0.6), t: 'You play it once. It is mostly coughing, and then it is worth a great deal of money.', fx: { cr: [-0.6, -0.5], stock: ['SCW', 1] } },
      { label: 'Buy back the wedding', req: cash(1), t: 'It takes a day and a bribe. She watches it with the sound off. "Oh," she says. "I was happy." She has a friend at customs.', fx: { cr: [-1, -0.8], rep: 6, heat: -30 } },
      { label: 'Report her', t: 'Two men in good coats come. The seat is wiped down before the ice in her glass has melted.', fx: { cr: [0.5, 0.9], rep: -7, heat: -15 } }
    ] },
  { id: 'b-nih', p: 'nihil', who: 'A Man With No Shadow', job: 'He says it is on loan', text: '"I put it on red," he explains. "I will win it back." The light goes round him like water round a post. "You have a good one. Dense. Would you care to make a small wager?"',
    ch: [
      { label: 'Wager your shadow', p: () => 0.5, win: { t: 'It lands. He pays, beaming, and holds the door for you. You have two shadows for a week. One of them waves.', fx: { cr: [2, 3.2] } }, lose: { t: 'You feel fine. You feel lighter, in fact. Dogs do not like it.', fx: { rep: -5 } } },
      { label: 'Win his back for him', req: cash(0.6), p: () => 0.55, win: { t: 'It slides back across the floor and fits itself to his shoes. He cannot speak. He gives you his coat, and what is sewn into it.', fx: { cr: [0.8, 1.4], rep: 6 } }, lose: { t: 'The wheel stops one short. He pats your arm. "That is how it gets you," he says.', fx: { cr: [-0.6, -0.4], rep: 2 } } },
      { label: 'Leave, facing him', t: 'You back out of the booth and keep to the lit side of the street.' }
    ] },
  { id: 'b-que', p: 'quellin', who: 'Dr. Halloran', job: 'Acoustics, on enforced leave', text: '"It is a lullaby," he says. He has not slept. "We thought it was a message. It is a lullaby. Somebody is singing something to sleep, and they are getting tired." He has eleven years of tape in a suitcase.',
    ch: [
      { label: 'Take the tapes to the newspapers', t: 'They print it on page nine under the shipping prices. Dr. Halloran\'s students buy you dinner in tears.', fx: { rep: 7 } },
      { label: 'Sell the tapes', t: 'A man from the Crown pays without haggling. That is how you know.', fx: { cr: [1.4, 2.4], rep: -4 } },
      { label: 'Ask him to hum it', p: () => 0.5, win: { t: 'He hums four bars. Every light in the canteen leans toward him. Your navigator goes pale and writes something down.', fx: { fuel: [14, 28] } }, lose: { t: 'He hums four bars, and you wake up on the floor at closing time.', fx: { hull: [-6, -2], cr: [-0.3, -0.1] } } }
    ] },
  { id: 'b-hal', p: 'halcyra', who: 'One-Line Marten', job: 'Harpooner, retired by a whale', text: '"Took my boat, took my arm, took my brother. And then it looked at me." Marten pours for the table and for the empty chair. "They are not animals, you know. Animals do not look sorry." There is a harpoon on the wall with no price on it.',
    ch: [
      { label: 'Buy the harpoon', req: cash(0.8), t: 'Marten will not carry it. You do. It hums a little, near dark matter. Any armourer would weep over that head.', fx: { cr: [-0.8, -0.7], gain: ['artifacts', 1.1, 1.7] } },
      { label: 'Drink to the empty chair', t: 'It goes on until the lamps are out. In the morning somebody has filled your tanks and nobody will say who.', fx: { fuel: [20, 40], rep: 3 } },
      { label: 'Ask where the big ones feed', t: 'Marten draws it for you on the table in spilled gin, and makes you swear to miss.', fx: { gain: ['darkmatter', 0.7, 1.3] } }
    ] },
  { id: 'b-auto', who: 'A Barrel-Organ', job: 'It would like a word', text: 'The barrel-organ in the corner stops in the middle of a waltz. "I was a tax inspector," it says, from somewhere in the pipes. "Do you know what they do with old tax inspectors?" It plays three notes. "I still know all the forms."',
    ch: [{ label: 'Ask it to do your books', req: cash(0.3), t: 'It plays your accounts back as a polka. There are eleven errors, all in your favour, and it has filed them.', fx: { cr: [0.5, 1.2] } }, { label: 'Put a coin in', t: 'It plays something from before the lanes. The whole room stops to listen.', fx: { rep: 2 } }] },
  { id: 'b-duel', who: 'Lieutenant Ferrant', job: 'Crown navy, drunk, armed', text: '"You looked at my medals," says the lieutenant. There are a great many medals. "I will have satisfaction, or I will have an apology, or I will be sick."',
    ch: [{ label: 'Accept the duel', p: guts(0.5), win: { t: 'You shoot the biggest medal off. The room cheers. The lieutenant looks relieved to be rid of it.', fx: { rep: 6, cr: [0.3, 0.8] } }, lose: { t: 'Drunk, but not that drunk. You will have a limp when it rains.', fx: { cr: [-0.6, -0.3], rep: 1 } } }, { label: 'Apologise to the medals', t: 'You apologise to each of them by name. By the fourth the lieutenant is weeping on your shoulder.', fx: { rep: 2, heat: -8 } }] },
  { id: 'b-map', who: 'Cartographer Pell', job: 'Sells directions, mostly true', text: '"I have a short cut, a shorter cut, and one I do not sell." Pell has ink up to both elbows and a scar shaped like a coastline.',
    ch: [{ label: 'Buy the short cut', req: cash(0.3), t: 'It saves you a tank of coal and one good argument.', fx: { cr: [-0.3, -0.2], fuel: [16, 30] } }, { label: 'Ask about the one not for sale', t: '"It goes to a place where nine lanes meet," says Pell. "I have only ever counted eight." The bar has gone quiet. Pell picks up the maps and leaves by the kitchen.', fx: { rep: 1 } }] },
  { id: 'b-twins', who: 'The Misses Coil', job: 'Investments', text: 'Two old ladies, one lace collar between them where the necks join. "We are raising capital," says the left. "For a bank," says the right. "To rob it," says the left. "To OPEN it, Edith," says the right.',
    ch: [{ label: 'Invest', req: cash(0.8), p: () => 0.52, win: { t: 'It was a bank. It did very well. It was then robbed. You are paid twice.', fx: { cr: [1.4, 2.6] } }, lose: { t: 'Edith has gone to the seaside with the money. So, necessarily, has her sister.', fx: { cr: [-0.8, -0.6] } } }, { label: 'Buy them a sherry', t: 'They tell you which of the men at the bar is from customs. All of them.', fx: { heat: -12 } }] },
  { id: 'b-engine', who: 'Greaser Pim', job: 'Aged about nine', text: '"Your number two boiler has a cough," says the child, not looking up from a very large sandwich. "I can hear it from here. I can fix it for that ring."',
    ch: [{ label: 'Hand over the ring', req: cash(0.25), t: 'Pim is inside the boiler for an hour, swearing like an admiral. The ship comes out purring.', fx: { cr: [-0.25, -0.2], hull: [18, 36], fuel: [4, 10] } }, { label: 'Buy the child another sandwich', t: 'Pim considers this. "It is the left valve," Pim says, with a full mouth.', fx: { hull: [6, 12], rep: 1 } }] },
  { id: 'b-quiet', hush: 2, who: 'Someone Who Came Back', job: 'From the Hush', text: 'They write on a slate, because they do not trust sound any more. IT IS NOT EMPTY IN THERE. They rub it out with a sleeve. IT IS FULL. They rub that out too. After a long while: IT IS LISTENING FOR SOMETHING TO STOP.',
    ch: [{ label: 'Ask what', t: 'They look at you for some time. Then they hold the slate up to your chest and tap on it, softly, in time with your heart.', fx: { rep: 2, gain: ['hushglass', 0.5, 0.9] } }, { label: 'Pay for their room', req: cash(0.3), t: 'They leave the slate for you in the morning. On it is a course, in a steady hand, that misses every dark place on the chart.', fx: { cr: [-0.3, -0.2], rep: 4, fuel: [8, 16] } }] }
];

/* What waits behind the buildings. */
export const ALLEY = [
  { id: 'a-knife', w: 2, title: 'Two Men and a Pipe', text: 'One in front, one behind. The one in front is apologetic. "It is nothing personal. It is the rent."',
    ch: [{ label: 'Give them the purse', t: 'They leave you the photograph and the tram fare. Professionals.', fx: { cr: [-0.7, -0.35] } }, { label: 'Fight', p: guts(0.5), win: { t: 'It turns out you are quite angry. You keep the pipe, and what was in their pockets.', fx: { cr: [0.4, 0.9], rep: 1 } }, lose: { t: 'It turns out they do this for a living.', fx: { cr: [-1, -0.6], crew: 1 } } }] },
  { id: 'a-chrome', w: 1.5, title: 'The Street Surgeon', text: 'A curtain, a lamp, a tray of bright things. "I have an eye," she says. "It belonged to a gunner. It still wants to aim at people. I could put it in any of your crew by supper."',
    ch: [{ label: 'Pay for the graft', req: (g, c) => (c.crew.some((x) => x.lv < 3) && c.credits >= scale(g, c) * 1.2) || 'Needs an officer below skill 3, and credits', p: () => 0.75, win: { t: 'There is a great deal of screaming and then a great deal of competence.', fx: { cr: [-1.2, -1], train: 1 } }, lose: { t: 'She gives half the money back. That is how you know it went badly.', fx: { cr: [-0.6, -0.5], crew: 2 } } }, { label: 'Sell her 2 Medical', req: has('medical', 2), t: 'She pays double and does not ask for a receipt.', fx: { take: ['medical', 2], cr: [1.1, 1.6] } }, { label: 'Keep your own eyes', t: '"Suit yourself," she says, and lets the curtain fall. The tray goes on ticking.' }] },
  { id: 'a-crate', w: 2, title: 'A Crate, Unattended', text: 'It is sitting under a lamp in the middle of the alley. It has a Crown seal on it. It is humming.',
    ch: [{ label: 'Take it', p: () => 0.58, win: { t: 'Nobody shouts. Nobody runs. Somewhere a very junior officer is having the worst day of his life.', fx: { gain: ['any', 1.4, 2.6], heat: 6 } }, lose: { t: 'It was a very patient trap.', fx: { cr: [-1, -0.6], heat: 16 } } }, { label: 'Return it to the harbour watch', t: 'They are so surprised that they fill in the form twice.', fx: { rep: 4, heat: -12 } }] },
  { id: 'a-dog', w: 1.2, title: 'The Brass Dog', text: 'A customs dog, old model, one ear gone, sits in the rain with its winding-key bent. It looks up at you and makes a noise like a small rusty gate.',
    ch: [{ label: 'Straighten the key and wind it', t: 'It follows you to the ship and will not be told. It knows every inspector\'s smell in the sector.', fx: { heat: -20, secret: 0.08 } }, { label: 'Sell it for parts', t: 'It wags until quite near the end.', fx: { cr: [0.4, 0.7], rep: -5 } }] },
  { id: 'a-game', w: 1.4, title: 'Find the Lady', text: 'Three brass cups and a glass eye. The dealer\'s hands are made of something that is not hands. "Watch the eye," the dealer says. "It is watching you."',
    ch: [{ label: 'Play', req: cash(0.5), p: () => 0.46, win: { t: 'The eye winks as you lift the cup. The dealer pays, impressed, and packs up the table rather fast.', fx: { cr: [0.9, 1.4] } }, lose: { t: 'The eye is not under any of them. The eye is back in the dealer\'s head.', fx: { cr: [-0.6, -0.4] } } }, { label: 'Watch the crowd instead', t: 'You spot the pickpocket, the lookout and the dealer\'s mother. They give you a cut to go away.', fx: { cr: [0.2, 0.5] } }] },
  { id: 'a-pam', w: 1.2, title: 'A Printing Press, Running', text: 'Down six steps, by candle: a press, thumping. The sheet says THE CROWN KNOWS WHAT THE HUSH IS. The printer has a gun, but is holding it by the wrong end.',
    ch: [{ label: 'Pay for a print run', req: cash(0.5), t: 'By morning it is on every wall in the district and by noon it is on none of them. People remember who paid.', fx: { cr: [-0.5, -0.4], rep: 7, heat: 8 } }, { label: 'Sell the address', t: 'You hear the boots go past you on the way back up.', fx: { cr: [0.9, 1.5], rep: -8, heat: -15 } }, { label: 'You saw nothing', t: 'The printer turns the gun round, thinks about it, and gives you a pamphlet.' }] },
  { id: 'a-ghost', w: 1.2, title: 'A Voice on a Wafer', text: 'A boy is selling wafers off a tray. One of them is talking. "Please," it says, tinny and quick, "my name is Ada Lockhart, I am a magistrate, I am a person, please, what year is it?"',
    ch: [{ label: 'Buy her out', req: cash(0.6), t: 'You take her to the one honest clinic there is. In a month there is a new magistrate, brass from the neck down, with a long memory for faces.', fx: { cr: [-0.6, -0.5], rep: 7, heat: -25 } }, { label: 'Buy the whole tray', req: (g, c) => (free(c) >= 2 && c.credits > scale(g, c)) || 'Needs space and credits', t: 'You wrap them so that you cannot hear.', fx: { cr: [-0.8, -0.6], gain: ['ghostware', 1.5, 2.3], heat: 4 } }, { label: 'Tell her the year', t: 'There is a long silence from the tray. "Thank you," it says.' }] },
  { id: 'a-nothing', w: 2.4, title: 'Rain, Mostly', text: 'A cat with one glass eye watches you from a pipe. Steam comes up through the grating. For once, nobody wants anything from you.',
    ch: [{ label: 'Scratch the cat', t: 'It allows it. Under its paw is somebody\'s dropped purse. It lets you have that, too.', fx: { cr: [0.08, 0.25] } }, { label: 'Go back to the light', t: 'You turn up your collar.' }] }
];
