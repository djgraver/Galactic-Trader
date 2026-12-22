/* Every table the rules read. Prices, worlds, ships and foes live here and nowhere else. */
export const CFG = {
  START: 2500, FUEL_K: 0.5, TOW: 400,
  ELASTICITY: 0.22, REVERT: 0.2, VOL: 1.6, SHOCK_KEEP: 0.8,
  DEPOSIT: 0.0075, LOAN: 0.0125, LOAN_STEP: 1000, LOAN_CAP: 15000,
  STOCK_FEE_SELL: 0.005, STOCK_GROWTH: 0.012, STOCK_DIV: 0.007,
  FAC_OFFER: 0.22, FAC_MULT: 17, FAC_RETURN: 2.4, FEE_CAP: 20,
  JOB_PAY: [0, 0.35, 0.8, 1.35], QUEST_PAY: 0.4, UP_MAX: 6, CONTRACT_MAX: 3, HEAT_COOL: 3
};
export const MODES = {
  quick: { name: 'Quick run', win: 50000, note: 'First to 50,000c. About an evening.' },
  career: { name: 'Full career', win: 150000, note: 'First to 150,000c. The real thing.' }
};
export const DIFF = {
  merchant: { name: 'Merchant', danger: 0.6, dmg: 0.6, hurt: 0.75, race: 0.92, note: 'Quieter lanes, softer hits.' },
  captain: { name: 'Captain', danger: 1.05, dmg: 1, hurt: 1.45, race: 1, note: 'The dark as it is.' },
  ironclad: { name: 'Ironclad', danger: 1.5, dmg: 1.35, hurt: 2.3, race: 1.05, note: 'Every lane has teeth.' }
};

export const ITEMS = [
  { id: 'rations', name: 'Rations', base: 24, depth: 400, vol: 0.035, blurb: 'Pressed algae and tinned broth. Everyone eats.' },
  { id: 'metals', name: 'Metals', base: 52, depth: 260, vol: 0.04, blurb: 'Brass ingot, boiler plate and hull iron.' },
  { id: 'medical', name: 'Medical', base: 95, depth: 160, vol: 0.045, blurb: 'Ether, grafts and clean needles.' },
  { id: 'spices', name: 'Spices', base: 160, depth: 100, vol: 0.06, blurb: 'Cloud-saffron. The only luxury most people ever taste.' },
  { id: 'circuitry', name: 'Circuitry', base: 260, depth: 80, vol: 0.055, blurb: 'Clockwork logic cores, etched in gold.' },
  { id: 'darkmatter', name: 'Dark Matter', base: 460, depth: 46, vol: 0.085, blurb: 'It drives every boiler in the sky. Do not shake.' },
  { id: 'artifacts', name: 'Artifacts', base: 780, depth: 24, vol: 0.1, blurb: 'Pieces of the Engine-Kings. Some still tick.' },
  { id: 'ghostware', name: 'Ghostware', base: 340, depth: 30, vol: 0.12, black: true, heat: 1, blurb: 'Copied minds on brass wafers. Illegal everywhere that has a law.' },
  { id: 'hushglass', name: 'Hushglass', base: 920, depth: 12, vol: 0.16, black: true, heat: 3, blurb: 'Slivers of the silence itself. It hums when you are not listening.' }
];
export const LEGAL = 7;
export const iOf = (id) => ITEMS.findIndex((x) => x.id === id);

/* mult: price against the base for each good. 0.75 or less means it is made here, 1.15 or more means they need it.
   law 0 to 3 is how hard customs look at an arriving ship. */
export const PLANETS = [
  { id: 'meridoa', name: 'Meridoa', say: 'meh-RID-oh-ah', type: 'Agrarian', x: 8, y: 38, color: '#b8d94a', neon: '#ffb347', law: 1,
    tax: 0.03, fuel: 8, fuelSold: false, upgrades: ['cargo', 'cabin', 'hull', 'shield'],
    mult: [0.55, 1.25, 0.90, 0.70, 1.35, 1.20, 1.10, 1.15, 1.0], fac: { broker: 1, depot: 0.5, factory: 1, warehouse: 2, hotel: 1 },
    desc: 'Terraced fields under glass, worked by threshers the size of churches. Meridoa feeds the sector and is thanked for it by nobody. Food and spice are cheap. Anything with a gear in it costs dear, and at night the older machines have started to walk.',
    short: 'The breadbasket. Its machines have started to walk at night.' },
  { id: 'karthosu', name: 'Karth-Osu', say: 'KARTH oh-SOO', type: 'Ruin', x: 22, y: 52, color: '#d9a35c', neon: '#38e0c8', law: 0,
    tax: 0.065, fuel: 9, fuelSold: false, upgrades: ['hull'],
    mult: [1.30, 1.20, 1.40, 1.10, 1.30, 1.10, 0.50, 1.10, 0.62], fac: { broker: 0.5, depot: 0.3, factory: 0.5, warehouse: 1, hotel: 2 },
    desc: 'The Engine-Kings are buried here up to their brass shoulders. Diggers pick relics out of their ribs and sell them before the dust takes their lungs. No clean water, no medicine, and doors in the deep that open from the other side.',
    short: 'Brass gods, buried to the shoulders. Diggers sell the pieces.' },
  { id: 'ferrox', name: 'Ferrox', say: 'FEH-rox', type: 'Mining', x: 30, y: 12, color: '#e0532c', neon: '#ff5a1f', law: 1,
    tax: 0.04, fuel: 8, fuelSold: true, upgrades: ['cargo', 'fuel', 'hull', 'guns', 'shield'],
    mult: [1.35, 0.55, 1.30, 1.20, 1.20, 1.00, 1.00, 1.20, 1.05], fac: { broker: 0.7, depot: 1.5, factory: 2, warehouse: 1.5, hotel: 0.5 },
    desc: 'A red world bored hollow. The furnaces have not been cold for ninety years and the rivers run orange. Metal pours out of Ferrox for almost nothing. Food and doctors do not pour in, so the foundry folk pay well for both.',
    short: 'Furnaces ninety years hot. Metal is cheap and lungs are cheaper.' },
  { id: 'kryndor', name: 'Kryndor Spire', say: 'KRIN-dor SPYR', type: 'Megacity', x: 50, y: 30, color: '#38c8ff', neon: '#ff2f7e', law: 3,
    tax: 0.07, fuel: 11, fuelSold: true, upgrades: ['cargo', 'speed', 'fuel', 'cabin', 'hull', 'guns', 'shield'],
    mult: [1.30, 1.10, 1.20, 1.35, 0.75, 1.25, 1.40, 1.45, 1.35], fac: { broker: 2, depot: 0.7, factory: 0.7, warehouse: 1, hotel: 2 },
    desc: 'One city, four miles tall, and it has not stopped raining since the weather was privatised. The rich live above the cloud line. Logic cores are cheap, everything pleasant is not, and the Crown taxes the air you complain with.',
    short: 'Four miles of city in permanent rain. The Crown taxes everything.' },
  { id: 'nihil', name: 'Nihil Station', say: 'NY-hill', type: 'Void Station', x: 58, y: 52, color: '#9a6bff', neon: '#a64dff', law: 0,
    tax: 0.015, fuel: 14, fuelSold: true, upgrades: ['speed', 'cabin', 'guns', 'shield'],
    mult: [1.45, 1.20, 1.10, 0.90, 1.00, 0.65, 1.30, 0.62, 1.15], fac: { broker: 1.5, depot: 1, factory: 0.3, warehouse: 2, hotel: 2 }, gambling: true,
    desc: 'A free port chained to the lip of a black hole. Time runs a little thin here, and so does the law. Dark matter is skimmed off the rim and sold cheap. The Parlour of Thin Hours will take your money, your name, or your next birthday.',
    short: 'A free port on the lip of a black hole. Home of the Parlour of Thin Hours.' },
  { id: 'quellin', name: 'Quellin Reach', say: 'KWEL-in REECH', type: 'Science', x: 72, y: 14, color: '#ff8fd8', neon: '#7ae0ff', law: 2,
    tax: 0.04, fuel: 10, fuelSold: false, upgrades: ['speed', 'hull', 'shield'],
    mult: [1.15, 1.10, 0.60, 1.20, 0.65, 1.35, 1.20, 0.85, 1.45], fac: { broker: 0.7, depot: 0.7, factory: 1, warehouse: 0.7, hotel: 1 },
    desc: 'White domes on a frozen moon, listening. The Reach grows medicine and etches circuits to pay for its real work, which is a sound. It has been getting louder for eleven years. They pay anything for dark matter, and for relics that hum back.',
    short: 'White domes on ice, listening to something that is getting louder.' },
  { id: 'halcyra', name: 'Halcyra', say: 'hal-SY-rah', type: 'Gas Giant', x: 90, y: 38, color: '#ffc24d', neon: '#ffd23f', law: 2, ring: true,
    tax: 0.04, fuel: 6, fuelSold: true, upgrades: ['fuel', 'cabin', 'guns', 'shield'],
    mult: [1.40, 1.30, 1.25, 1.00, 1.20, 0.55, 1.20, 1.20, 1.10], fac: { broker: 0.7, depot: 2, factory: 1.5, warehouse: 1, hotel: 0.7 },
    desc: 'Sky-docks hung from gasbags over a storm with no floor. The harpooners of Halcyra hunt leviathans in the cloud sea and boil dark matter out of them. Fuel is cheap. Food, iron and medicine all have to be flown in, and so do new harpooners.',
    short: 'Sky-docks over a bottomless storm. They hunt leviathans here.' }
];
export const pOf = (id) => PLANETS.findIndex((x) => x.id === id);
export const role = (p, i) => { const m = PLANETS[p].mult[i]; return m >= 1.15 ? 1 : m <= 0.75 ? -1 : 0; };

/* guns = shots worth of damage, handling = how well she turns in a fight */
export const SHIPS = [
  { id: 'wayfarer', name: 'Wayfarer', cargo: 45, speed: 1.4, fuel: 100, hull: 100, guns: 2, berths: 2, handling: 1.0, secret: 0.25, hue: '#c98b3c',
    desc: 'A steam packet with a patched hull and two stubborn boilers. She does nothing brilliantly and has never once failed to come home.' },
  { id: 'barge', name: 'Behemoth Barge', cargo: 75, speed: 0.9, fuel: 130, hull: 160, guns: 1, berths: 4, handling: 0.7, secret: 0.1, hue: '#d0a13a',
    desc: 'A foundry with engines. Slow as debt and just as hard to stop. Raiders see her coming and lick their lips, then see her armour.' },
  { id: 'stargazer', name: 'Stargazer', cargo: 34, speed: 1.6, fuel: 190, hull: 80, guns: 1, berths: 3, handling: 1.05, secret: 0.2, hue: '#6fc7c0',
    desc: 'A survey ship, all lens and lattice, with tanks enough to cross the sector twice. She can go where the money is and skip the fuel queue.' },
  { id: 'cutlass', name: 'Cutlass Runner', cargo: 38, speed: 2.0, fuel: 95, hull: 75, guns: 3, berths: 1, handling: 1.35, secret: 0.6, hue: '#c2412f',
    desc: 'A blade with a boiler. Built to outrun the Crown, with false floors the Crown has not found yet. Thin plate, sharp teeth.' }
];
export const sOf = (id) => SHIPS.find((x) => x.id === id) || SHIPS[0];

export const UPGRADES = {
  cargo: { name: 'Cargo Bay', step: 8, base: 1200, grow: 1.8, label: '+8 hold' },
  speed: { name: 'Lane Engine', step: 0.2, base: 1400, grow: 1.8, label: '+0.2 warp' },
  fuel: { name: 'Dark Tank', step: 25, base: 900, grow: 1.7, label: '+25 PC of tank' },
  hull: { name: 'Boiler Plate', step: 25, base: 1000, grow: 1.7, label: '+25 hull' },
  guns: { name: 'Broadside', step: 1, base: 1300, grow: 1.8, label: '+1 gun', max: 5 },
  shield: { name: 'Aether Shield', step: 1, base: 2200, grow: 1.9, label: '+1 shield level', max: 3 },
  cabin: { name: 'Passenger Berths', step: 1, base: 1000, grow: 1.7, label: '+1 berth' }
};

export const FACILITIES = [
  { id: 'broker', name: 'Trade Broker', kind: 'trade', pct: 0.035, blurb: 'Better quotes on every trade you make, anywhere.' },
  { id: 'depot', name: 'Fuel Depot', kind: 'fuel', pct: 0.14, blurb: 'Cheaper fuel at every dock you use.' },
  { id: 'factory', name: 'Gearworks', kind: 'fee', pct: 0.0154, blurb: 'Rivals buy parts here. The takings wait for you.' },
  { id: 'warehouse', name: 'Bonded Warehouse', kind: 'fee', pct: 0.0137, blurb: 'Rivals rent the space. The takings wait for you.' },
  { id: 'hotel', name: 'Captains\' Hotel', kind: 'fee', pct: 0.017, blurb: 'Rival crews sleep here. The takings wait for you.' }
];
export const facDef = (id) => FACILITIES.find((f) => f.id === id);

export const STOCKS = [
  { p: 0, tick: 'GGF', name: 'Gourd & Gone Farms', item: 0, p0: 28, blurb: 'Feeds the sector. Hated by the sector.' },
  { p: 1, tick: 'SPX', name: 'Sphinx Relics Ltd', item: 6, p0: 140, blurb: 'Digs up kings and sells them by the pound.' },
  { p: 2, tick: 'SLAG', name: 'Slagheap Consolidated', item: 1, p0: 52, blurb: 'Digs a hole, sells the hole, repeats.' },
  { p: 3, tick: 'SCW', name: 'Spire Circuit Works', item: 4, p0: 120, blurb: 'Logic cores from level 412. The workers sleep on 411.' },
  { p: 4, tick: 'NULL', name: 'Null Dark Matter Inc', item: 5, p0: 150, blurb: 'Skims the rim. Does not ask where it goes.' },
  { p: 5, tick: 'QBL', name: 'Quellin Biolabs', item: 2, p0: 90, blurb: 'Grafts, ether and unexplained grants.' },
  { p: 6, tick: 'CCS', name: 'Cirrus Cloud-Spice', item: 3, p0: 80, blurb: 'Flavour skimmed from the storm.' }
];

export const RIVALS = [
  { name: 'Zara Vex', title: 'the Silk-Handed', rate: 0.046, f: 0.78, ship: 'cutlass', blurb: 'Crown-born, exiled, and richer than the people who exiled her.' },
  { name: 'Old Brannock', title: 'of the Long Haul', rate: 0.041, f: 0.85, ship: 'barge', blurb: 'Sixty years on the lanes. More brass than bone by now.' },
  { name: 'Captain Ilyx Orro', title: 'the Unlucky', rate: 0.050, f: 0.93, ship: 'wayfarer', blurb: 'Has lost four ships and blames all four.' },
  { name: 'Mox Tallow', title: 'who Never Blinks', rate: 0.05, f: 0.985, ship: 'stargazer', blurb: 'Sold his eyelids. Got a good price.' }
];

/* The three ways to cross. danger is the chance that something finds you. */
export const ROUTES = [
  { id: 'crown', name: 'Crown Lane', fuel: 1.12, danger: 0.15, scan: 0.22, toll: 0.1, blurb: 'Patrolled and lit. You pay a toll, and the Crown looks in your hold.' },
  { id: 'open', name: 'Open Lane', fuel: 1, danger: 0.5, scan: 0.05, toll: 0, blurb: 'The old trade road. Most ships arrive.' },
  { id: 'shear', name: 'The Shear', fuel: 0.62, danger: 0.88, scan: 0, toll: 0, blurb: 'A tear between lanes. Half the fuel, wrecks to pick over, and things that live in it.' }
];

/* World-wide troubles. mult is by item id; danger adds to every route into that world. */
export const CRISES = {
  plague: { name: 'Plague', icon: '☣', mult: { medical: 1.75, rations: 1.25 }, danger: 0, text: '{p} is under quarantine flags. They are burning bedding in the streets and paying anything for medicine.' },
  famine: { name: 'Famine', icon: '◌', mult: { rations: 2.1, spices: 1.2 }, danger: 0.05, text: 'The food ships have stopped reaching {p}. People are eating boiler-leather. Rations are worth their weight.' },
  war: { name: 'Uprising', icon: '⚔', mult: { metals: 1.55, medical: 1.35, ghostware: 1.4 }, danger: 0.18, text: 'There is fighting on {p}. The Crown says it is a disturbance. The disturbance has artillery.' },
  strike: { name: 'General Strike', icon: '✊', mult: { metals: 1.3, circuitry: 1.35 }, danger: 0, yard: true, text: 'The boilers are cold on {p}. Every yard is shut until the workers are paid.' },
  embargo: { name: 'Embargo', icon: '⛓', mult: { spices: 1.35, artifacts: 1.2, ghostware: 1.5, hushglass: 1.3 }, danger: 0.05, tax: 2, text: 'The Crown has closed the books on {p}. Tax is doubled and the smugglers are smiling.' },
  rush: { name: 'Relic Rush', icon: '✦', mult: { artifacts: 1.45, darkmatter: 1.25, rations: 1.2 }, danger: 0.08, text: 'Someone on {p} is buying relics by the crate and will not say why.' },
  hush: { name: 'The Hush', icon: '◉', mult: { rations: 1.6, medical: 1.5, darkmatter: 1.35, hushglass: 0.7 }, danger: 0.28, text: 'The Hush has settled on {p}. Bells do not ring there. Ships that go in should carry their own noise.' }
};

/* Ships you may have to fight. hp and dmg are for a captain worth nothing; both grow with the stage of the voyage. */
export const FOES = {
  cutter: { name: 'Raider cutter', hp: 26, dmg: 5, ai: 'weave', loot: 0.35 },
  lancer: { name: 'Ash lancer', hp: 34, dmg: 14, ai: 'lance', loot: 0.45 },
  gunship: { name: 'Iron gunship', hp: 80, dmg: 6, ai: 'broad', loot: 0.8 },
  customs: { name: 'Crown revenue cutter', hp: 48, dmg: 6, ai: 'weave', loot: 0.1 },
  hunter: { name: 'Bounty hunter', hp: 64, dmg: 8, ai: 'hunt', loot: 0.7 },
  wraith: { name: 'Hush-wraith', hp: 40, dmg: 9, ai: 'wraith', loot: 0.5 },
  drone: { name: 'Feral drone', hp: 12, dmg: 4, ai: 'swarm', loot: 0.12 },
  ark: { name: 'The Choir', hp: 620, dmg: 8, ai: 'boss', loot: 0 },
  dread: { name: 'The Red Abbess', hp: 380, dmg: 7, ai: 'boss', loot: 4 }
};

/* Officers. One of each at most; lv 1 to 3. */
export const ROLES = {
  gunner: { name: 'Gunner', does: (l) => `+${l * 12}% gun damage, and better odds when you leave a fight to the crew` },
  engineer: { name: 'Engineer', does: (l) => `mends ${2 + l * 2} hull each turn and saves ${l * 4}% fuel` },
  navigator: { name: 'Navigator', does: (l) => `${l * 8}% fewer ambushes and +${(l * 0.05).toFixed(2)} warp` },
  surgeon: { name: 'Surgeon', does: (l) => `the crew survive what should kill them ${40 + l * 15}% of the time` }
};
