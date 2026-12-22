/* Officers, wages, rivals at the dock, and the names on the doors. */
import { R, RI, pick, chance, clamp, fmt, local, gauss } from './rng.js';
import { ROLES, RIVALS, PLANETS } from './data.js';
import { log, scale, addRep, addHeat, officer } from './econ.js';

const FIRST = ['Isolde', 'Corvin', 'Tamsin', 'Ezra', 'Marguerite', 'Dov', 'Ottoline', 'Silas', 'Perpetua', 'Lucan', 'Wren', 'Ansel', 'Hesper', 'Balthazar', 'Io', 'Cassius', 'Nadezhda', 'Rook', 'Vesper', 'Thaddeus', 'Juno', 'Osric', 'Mirela', 'Kit', 'Zephyrine', 'Abel'];
const LAST = ['Copperfield', 'Vantongeren', 'Ashgrove', 'Quicksilver', 'Marlowe', 'Dross', 'Halloran', 'Nightingale', 'Okafor', 'Brasswick', 'Thorne', 'Valv', 'Sootbridge', 'Kaminski', 'Lockhart', 'Ferrant', 'Oyelaran', 'Grimshaw', 'Pale', 'Tesserine', 'Vane', 'Underhill', 'Rasmussen', 'Coil'];
const PAST = {
  gunner: ['Deserted the Crown navy with the gun still attached.', 'Has eleven kills and remembers nine of them.', 'Lost an eye to a ricochet and replaced it with a better one.', 'Used to hunt leviathans. Finds people easier.'],
  engineer: ['Talks to boilers. They answer.', 'Built an engine at nine, out of a church organ.', 'Has more brass in the left hand than you have in the bank.', 'Was thrown out of the Guild for improving things.'],
  navigator: ['Flew the Shear blind, once, and has not slept properly since.', 'Hears the lanes sing. Lately does not like the tune.', 'Holds a map with one world too many on it.', 'Never lost. Occasionally somewhere unexpected.'],
  surgeon: ['Struck off on four worlds for being right.', 'Steady hands, unsteady conscience.', 'Will sew you up and tell you exactly what it cost.', 'Keeps a jar of things removed from captains.']
};
export function recruits(g, c) {
  const have = c.crew.map((x) => x.role), roles = Object.keys(ROLES), out = [];
  for (let k = 0; k < 2; k++) {
    const role = pick(roles.filter((r) => !out.some((o) => o.role === r))), lv = chance(0.18 + Math.max(0, c.rep) / 300) ? 3 : chance(0.45) ? 2 : 1;
    const name = pick(FIRST) + ' ' + pick(LAST);
    out.push({ name, role, lv, past: pick(PAST[role]), fee: Math.round(scale(g, c) * (0.7 + lv * 0.75) / 10) * 10 + lv * 120, seed: name + role });
  }
  return out;
}
export function hire(g, c, k) {
  const r = c.visit.recruits && c.visit.recruits[k]; if (!r || c.credits < r.fee) return false;
  const old = c.crew.find((x) => x.role === r.role); c.crew = c.crew.filter((x) => x !== old); c.credits -= r.fee; c.stats.wages += r.fee;
  c.crew.push({ name: r.name, role: r.role, lv: r.lv, past: r.past, seed: r.seed, since: g.turn }); c.visit.recruits.splice(k, 1);
  log(g, c, `<b>${r.name}</b> signs on as ${ROLES[r.role].name.toLowerCase()}.${old ? ` ${old.name} takes the hint and leaves.` : ''}`, 'loss', -r.fee); return true;
}
/* Something has gone wrong on deck. The surgeon may save them. */
export function crewRisk(g, c) {
  if (!c.crew.length) return null; const x = pick(c.crew), s = x.role === 'surgeon' ? 0 : officer(c, 'surgeon');
  if (s && chance(0.4 + s * 0.15)) { log(g, c, `<b>${x.name}</b> is carried below. Your surgeon does not let them go.`, 'event'); return { saved: x }; }
  c.crew = c.crew.filter((y) => y !== x); c.stats.crewLost++; log(g, c, `<b>${x.name}</b>, ${ROLES[x.role].name.toLowerCase()}, is dead. You write to someone.`, 'loss'); return { lost: x };
}
export function promote(g, c) { const up = c.crew.filter((x) => x.lv < 3 && g.turn - x.since >= 10 * x.lv); up.forEach((x) => { x.lv++; x.since = g.turn; log(g, c, `<b>${x.name}</b> has grown into the job (${ROLES[x.role].name} ${x.lv}).`, 'gain'); }); }

/* ---------- wages: they ask every so often, wait two turns, then strike ---------- */
export function tickWages(g, c) {
  const w = c.wage;
  if (!w.due && g.turn >= w.next) { w.due = Math.max(200, Math.round(scale(g, c) * R(0.8, 1.2) * (0.8 + c.crew.reduce((a, x) => a + x.lv, 0) * 0.12) / 5) * 5); w.asked = g.turn; log(g, c, `<b>Payday.</b> The crew want ${fmt(w.due)}c. They will wait two turns.`, 'event'); }
  else if (w.due && !w.strike && g.turn > w.asked + 2) { w.strike = true; addRep(c, -2); log(g, c, '<b>The crew have downed tools.</b> The ship does not move until they are paid.', 'loss'); }
}
export function payWages(g, c) { const w = c.wage; if (!w.due || c.credits < w.due) return false; const quick = g.turn <= w.asked, late = w.strike; c.credits -= w.due; c.stats.wages += w.due; log(g, c, `Paid the crew <b>${fmt(w.due)}c</b>.${quick ? ' They drink your health.' : ''}`, 'loss', -w.due); w.due = 0; w.strike = false; w.next = g.turn + RI(6, 14); if (!late) addRep(c, quick ? 2 : 1); return true; }
export const canPlead = (c) => c.wage.due > 0 && c.wage.strike && c.credits + c.bank < c.wage.due;
export function plead(g, c) { if (!canPlead(c)) return false; const t = Math.floor(c.credits / 2); c.credits -= t; c.stats.wages += t; c.wage.due = 0; c.wage.strike = false; c.wage.next = g.turn + RI(6, 14); addRep(c, -5); log(g, c, `You turn out your pockets on the mess table. They take ${fmt(t)}c and their pity.`, 'loss', -t); return true; }

/* ---------- a rival at the dock ---------- */
export const rivalHere = (g, c) => g.world.rivals.findIndex((r) => r.loc === c.loc);
export const assistCost = (g, c) => Math.round(scale(g, c) * 0.8 / 10) * 10;
export function assist(g, c, k) { const t = assistCost(g, c), r = g.world.rivals[k]; if (c.credits < t) return false; c.credits -= t; r.wealth += t * 1.5; r.mood++; r.f = Math.max(0.7, r.f - 0.03); addRep(c, 5); log(g, c, `You stand <b>${RIVALS[k].name}</b> a loan nobody will mention again. They will remember it.`, 'loss', -t); return true; }
/* medal: 0 caught, 1 to 3 how clean the job was */
export function sabotage(g, c, k, medal) {
  const r = g.world.rivals[k]; c.stats.sabotage++;
  if (!medal) { const f = Math.round(scale(g, c) * 1.1 / 10) * 10; c.credits -= f; c.stats.eventLoss += f; addRep(c, -7); addHeat(c, 12); r.mood--; log(g, c, `Caught in <b>${RIVALS[k].name}</b>'s engine room. You pay ${fmt(f)}c not to be handed over.`, 'loss', -f); return { ok: false, fine: f }; }
  const cut = [0, 0.06, 0.1, 0.15][medal], take = Math.round(scale(g, c) * [0, 0.4, 0.8, 1.3][medal] / 10) * 10; r.wealth *= 1 - cut; r.set = medal; r.mood--; c.credits += take; c.stats.eventGain += take; addRep(c, medal === 3 ? -1 : -4); addHeat(c, medal === 3 ? 2 : 6);
  log(g, c, `You leave <b>${RIVALS[k].name}</b>'s ship lighter than you found it: <b>+${fmt(take)}c</b>, and they will lose ${medal} turn${medal > 1 ? 's' : ''}.`, 'gain', take); return { ok: true, take, cut };
}

/* ---------- who keeps the doors ---------- [name, job, greeting] and the sign outside */
export const CAST = {
  meridoa: {
    market: ['Aunt Petunia Gourdwhistle', 'Grain factor', 'Count it twice, dear. I always do.', 'GOURD & GONE'],
    bank: ['Mr. Hoe', 'Head teller', 'We hold your money close. The fields hold the last man who came for it.', 'BANK OF BEANS'],
    exchange: ['Farmer Fortescue', 'Grain broker', 'Wheat is up. Something ate the other half.', 'HARVEST EXCHANGE'],
    yard: ['Rusty Furrow', 'Shipwright', 'Thresher parts, warp parts. One of them tried to bite me.', 'HITCH & HAMMER'],
    cantina: ['Old Bess', 'Barkeep', 'Boots off, lamp low. They come toward the light.', 'THE MUDDY BOOT'],
    office: ['Daisy Chain', 'Land agent', 'A lovely plot. The last family left everything.', 'DAISY REALTY'],
    alley: ['The Scarecrow', 'Fence', 'You did not see me. Nobody sees a scarecrow.', 'BEHIND THE SILOS'],
    jobs: ['Constable Barrow', 'Militia', 'Can you hold a line till morning?', 'NIGHT WATCH'], fuel: null
  },
  karthosu: {
    market: ['Hakim Gravel', 'Relic dealer', 'It is authentic. It is so authentic it whispers.', 'DUST & TRUST'],
    bank: ['Osiris Wrapp', 'Teller', 'Your money will be preserved for eternity. Fees apply.', 'TOMB & TRUST'],
    exchange: ['Ra-Ra', 'Bourse keeper', 'Shares in the past. It is the only thing that has not run out.', 'RELIC BOURSE'],
    yard: ['Ptah Spanner', 'Hull mender', 'I only do hulls. The dust does the rest.', 'CHARIOT REPAIR'],
    cantina: ['Sefa Dry', 'Barkeep', 'Water costs more than the gin. Drink the gin.', 'THE SAND TRAP'],
    office: ['Sphinxy', 'Tomb realtor', 'What has four walls, no windows and excellent resale?', 'SPHINXY REALTY'],
    alley: ['Mother Ash', 'Fence', 'The glass sings. Do you hear it? No? Then you may carry some.', 'UNDER THE RIBS'],
    jobs: ['Archivist Teth', 'Tomb office', 'The deep doors want light. The last three diggers were clumsy.', 'TOMB OFFICE'], fuel: null
  },
  ferrox: {
    market: ['Big Brenda Slagheap', 'Ore merchant', 'Iron, brass and mercy. Mostly iron.', 'SLAG HEAP MART'],
    bank: ['Hardhat Hal', 'Credit union boss', 'Wipe your boots on the way out. That is gold dust.', 'UNION OF THE DEEP'],
    exchange: ['Ticker Tess', 'Futures caller', 'Shout, I lost the ears in Shaft Nine!', 'ORE FUTURES'],
    yard: ['Nub', 'Spanner\'s apprentice', 'Spanner\'s dead. I\'m Spanner now.', 'SPANNER & SON'],
    fuel: ['Pump Boss Gus', 'Pump boss', 'Light a match in here and we all go home early.', 'GUS\'S GAS'],
    cantina: ['Marrow Jack', 'Barkeep', 'It is brown and it is strong. Do not ask the next question.', 'THE DRILL BIT'],
    office: ['Claim Agent Slate', 'Claims officer', 'Claims staked, grudges filed.', 'CLAIMS DEPT'],
    alley: ['Cinder', 'Fence', 'Quick, while the shift whistle covers us.', 'SHAFT NINE'],
    jobs: ['Foreman Dross', 'Deep bore', 'Three hundred metres down there is money. There is also everything else.', 'DEEP BORE HIRING']
  },
  kryndor: {
    market: ['Mei-Lin Quicksale', 'Floor manager', 'Welcome to level 412. Please validate your existence.', 'SPIRE MART'],
    bank: ['Wilhelmina Compound', 'Chief banker', 'We turn small sums into slightly larger ones, and people into collateral.', 'COMPOUND & CO'],
    exchange: ['Gordon Margin', 'Floor trader', 'The coffee is synthetic and so are the figures. Buy something.', 'SPIRE EXCHANGE'],
    yard: ['Axel Bolt', 'Master shipwright', 'I have rebuilt better ships than that from worse wrecks than you.', 'BOLT SHIPYARD'],
    fuel: ['Pump-Bot 9000', 'Fuel unit', 'FUEL. WALLET. THANK YOU. I DREAM OF RAIN.', 'FUEL-O-MATIC'],
    cantina: ['Lady Static', 'Barkeep', 'Everyone in here is somebody\'s informant. What are you having?', 'LEVEL 413'],
    office: ['Chad Sky-Lease', 'Penthouse agent', 'It has a window. Do you know what people do for a window?', 'SKY-LEASE'],
    alley: ['Null-Pointer', 'Fence', 'Talk while you walk. The rain has ears, I sold them.', 'THE UNDERCROFT'],
    jobs: ['Dispatch', 'Skyline couriers', 'It is hot, it is late, and it is ticking. Can you ride?', 'SKYLINE COURIERS']
  },
  nihil: {
    market: ['Honest Abe', 'Merchant', 'Nothing here fell off a ship. The ships fell off.', 'NO QUESTIONS'],
    bank: ['Vault-Keeper Null', 'Vault-keeper', 'Your balance is exactly what we say it is.', 'NULL BANK'],
    exchange: ['The Whisperer', 'Floor boss', 'If you cannot hear the price, you cannot afford it.', 'THE FLOOR'],
    yard: ['Zero-G Zed', 'Upside-down mechanic', 'Mind the edge. It is further than it looks.', 'UPSIDE-DOWN REPAIRS'],
    fuel: ['Gasper', 'Fuel jockey', 'Fuel is cheap. Air is not.', 'AIR & GAS'],
    cantina: ['Mister Noon', 'Barkeep', 'You were here tomorrow. You left a good tip.', 'THE LONG DARK'],
    office: ['Fivefingers', 'Broker', 'Five fingers, five deeds, one of them real.', 'FIVEFINGERS'],
    alley: ['Ness', 'Fence', 'Wafers, fresh cut. This one used to be a judge.', 'THE BLIND SPOT'],
    parlour: ['Madame Sorrel Vane', 'Croupier', 'Sit. Wager. Leave poorer and wiser, or just poorer.', 'THIN HOURS'],
    jobs: ['The Switchboard', 'Ghostwire broker', 'I need something out of a locked machine. It has teeth.', 'GHOSTWIRE']
  },
  quellin: {
    market: ['Dr. Pippa Beaker', 'Procurement', 'Everything is a sample and everything is for sale.', 'PROCUREMENT'],
    bank: ['Professor Ledgerwood', 'Bursar', 'This is where grants go to be buried.', 'THE BURSAR'],
    exchange: ['Dr. Ima Speculate', 'Modeller', 'We are wrong with great precision.', 'SPECULATION'],
    yard: ['Gizmo', 'Lab technician', 'I can make it faster. I need a volunteer and a waiver.', 'GIZMO LABS'],
    cantina: ['Sister Celsius', 'Barkeep', 'Hot soup, cold company. Do not hum.', 'THE CAFETERIA'],
    office: ['Phil from Grants', 'Grants officer', 'The last tenant heard the sound. It is a very quiet room now.', 'GRANTS OFFICE'],
    alley: ['Subject Eleven', 'Fence', 'They cut it out of me. I sell it back to them.', 'THE COLD STORE'],
    jobs: ['Dr. Okonkwo-Reyes', 'Signal lab', 'Play the signal back, note for note. Do not stop in the middle.', 'SIGNAL LAB'], fuel: null
  },
  halcyra: {
    market: ['Skybazaar Sal', 'Bazaar owner', 'Everything floats up here, prices included.', 'SKYBAZAAR'],
    bank: ['Nimbus', 'Cloud-teller', 'Held under high pressure. Please do not knock on it.', 'CLOUD & CO'],
    exchange: ['Stratus Bull', 'Cloud broker', 'Shares go up. Harpooners go down. Balance.', 'CIRRUS BOURSE'],
    yard: ['Gale Wind-Wright', 'Wind-wright', 'Guns, tanks, bunks. If you fall off I keep the deposit.', 'WIND-WRIGHTS'],
    fuel: ['Fumes McGee', 'Gas-tender', 'Fresh out of the whale this morning.', 'FUMES & SON'],
    cantina: ['Peg Thunderhead', 'Barkeep', 'Raise a glass to the ones below. It is a long list.', 'THE STORM EYE'],
    office: ['Cirrus', 'Platform agent', 'Heavenly views. No foundations whatsoever.', 'CIRRUS REALTY'],
    alley: ['Quiet Tom', 'Fence', 'Down here under the gasbags. Nobody looks down.', 'THE BILGE DECK'],
    jobs: ['Harpoon-Mistress Vey', 'Leviathan hunters', 'Can you hold a line with something angry on it?', 'LEVIATHAN HUNT']
  }
};
export const keeper = (p, v) => (CAST[PLANETS[p].id] || {})[v] || null;

/* ---------- captains: a name is a whole life ---------- */
const TITLES = ['the Twice-Drowned', 'of No Fixed Orbit', 'the Unpaid', 'the Second Mate\'s Mistake', 'who Came Back', 'the Polite', 'of the Long Dark', 'the Barely Licensed', 'the Quiet One', 'with the Good Hat', 'the Overdue', 'the Uninsured', 'who Owes Everyone', 'the Unsinkable, So Far'];
const BORN = ['Born in the engine room of a mail packet, between stops.', 'Raised by a guild of clockmakers who never once told the time.', 'Grew up on level nine of Kryndor, where the sun is a rumour.', 'Left Meridoa at fourteen with a stolen thresher.', 'Woke on Karth-Osu with a ship, a headache and somebody else\'s boots.', 'Was a Crown tax clerk for eleven years. Does not discuss it.', 'Won the first ship at cards. Lost it at cards. Won it back with a gun.', 'Was meant to be a priest. The bell rope broke.', 'Has died twice, on paper, for tax reasons.', 'Sang in the Halcyra opera until the floor went.'];
const HABIT = ['Counts the exits.', 'Never finishes a cup of tea.', 'Talks to the boiler and expects an answer.', 'Keeps one bullet in a silver box.', 'Will not sail on a Tuesday.', 'Reads the last page first.', 'Laughs at the wrong moment.', 'Writes letters and does not post them.', 'Sleeps with the lights on.', 'Smells faintly of cloves and cordite.'];
export function bio(seed) { const r = local('bio' + seed); return { title: r.pick(TITLES), line: r.pick(BORN) + ' ' + r.pick(HABIT) }; }
/* suggestions only; these must not touch the game's own dice */
export const anyName = () => { const p = (a) => a[Math.floor(Math.random() * a.length)]; return p(FIRST) + ' ' + p(LAST); };
