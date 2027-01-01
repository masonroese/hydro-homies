// Hydro Homies: divers, monsters, relics, bottles, encounters, events.
(function (G) {
'use strict';
const UT = G.UT = G.UT || {};

UT.KEY = {
  push: ['Push', 'Move a unit in a straight line. If something is in the way they collide and both take 1. Land creatures pushed into the sea are swept away for good.'],
  pull: ['Pull', 'A push toward you. The same collisions and the same sea.'],
  collision: ['Collision', 'A pushed unit that hits a house, rock or another unit takes 1, and so does what it hit. Houses too.'],
  shock: ['Shock', 'Hits the target and jumps to everything touching it, edge to edge, again and again, houses included. A rock takes 1 and stops it.'],
  burn: ['Burn', 'Burning units take 1 when you end your turn. Monsters burn until they die. Divers burn until they go into water.'],
  ignite: ['Ignite', 'Sets a tile on fire for 3 turns and whatever stands on it or enters it starts to Burn. Houses are stone and don\'t catch. Water puts it out.'],
  bubble: ['Bubble', 'Blocks the next damage completely, however big. Stays until used.'],
  stun: ['Stun', 'A stunned monster loses the attack it is about to make. Bosses can only be stunned once.'],
  crack: ['Crack', 'Takes 1 more from every hit. The number is how many turns it lasts, counting this one, and it adds up.'],
  stuck: ['Stuck', 'Can\'t walk. Cards can still move it. The number is how many turns it lasts, and it adds up.'],
  swept: ['Swept away', 'A land creature in deep water is gone, whatever its health. Your divers can stand in water but can\'t use Attacks there.'],
  amphibious: ['Amphibious', 'At home in deep water: can\'t be swept away, and can attack from there.'],
  returning: ['Returning', 'Costs 1 less each time this card is drawn, for the rest of the battle. The first draw counts.'],
  practised: ['Practised', 'Costs 1 less each time this card is played, for the rest of the battle.'],
  omen: ['Omen', 'A bad card that joins your deck. Most can be played to be rid of them for the battle.'],
  spent: ['Spent', 'Leaves your deck until the battle is over.'],
  lob: ['Lob', 'Hits a tile at least 2 away in a straight line, over anything in between.'],
  buoy: ['Buoy', 'Goes in water. Has 1 health, blocks shots and can be pushed.'],
  beacon: ['Beacon', 'Your life. Every point of damage to a house dims it by 1. At 0 the coast goes dark and the run ends.'],
  heavy: ['Heavy', 'Can\'t be moved, and pushes don\'t hurt it. Pushing something else into it does.']
};
UT.KEYALIAS = { omens: 'omen', buoys: 'buoy', pushes: 'push', pushed: 'push', collisions: 'collision', shocks: 'shock', burning: 'burn', ignites: 'ignite', bubbles: 'bubble', bubbled: 'bubble', pulls: 'pull', pulled: 'pull', stuns: 'stun', cracks: 'crack', cracked: 'crack', burns: 'burn', ignited: 'ignite', lobs: 'lob', lobbed: 'lob', flies: 'floats', floating: 'floats' };

// ---------- divers
// Everyone starts at level 1 with no ability. At level 2 a diver takes either +1 health and +1 move or the first ability (t, d);
// at level 3, the same again or the second (t2, d2), which costs them 1 of each. amph is a trait, not an ability: those divers always have it.
UT.LV3COST = '-1 health, -1 move.';   // what the second ability takes in return (applied in UT.newCombat)
UT.XP = [0, 50, 150];   // the total needed for each level
UT.W = {
  bosun: { n: 'Bosun', hp: 3, mv: 3, t: 'Heavy Hands', d: 'Monsters take +1 from collisions caused by cards Bosun plays.',
    t2: 'Dock Boss', d2: 'Cards Bosun plays push 1 tile further, and monsters take +2 from the collisions they cause.' },
  harpooner: { n: 'Harpooner', hp: 2, mv: 4, t: 'Long Eye', d: 'Attacks Harpooner plays deal +1 to targets 3 or more tiles away.',
    t2: 'Dead Shot', d2: 'The first Attack Harpooner plays each turn deals double damage.' },
  keeper: { n: 'Keeper', hp: 2, mv: 3, t: 'Steady Lamp', d: 'The first Skill Keeper plays each turn costs 1 less.',
    t2: 'Bright Lamp', d2: 'Start every turn with 1 extra energy.' },
  kite: { n: 'Kite', hp: 2, mv: 4, t: 'On the Wind', d: 'Flies over everything, and can fight from above water.',
    t2: 'Tailwind', d2: 'Kite can move twice each turn.' },
  dynamo: { n: 'Dynamo', hp: 2, mv: 3, t: 'Grounded', d: 'The first Shock to reach Dynamo gives +1 energy.',
    t2: 'Live Wire', d2: 'The first Shock Dynamo plays each turn deals +2.' },
  lineman: { n: 'Lineman', hp: 3, mv: 3, t: 'Quick Splice', d: 'The first 0-cost card Lineman plays each turn draws 1.',
    t2: 'Spare Line', d2: 'Draw 1 more card every turn.' },
  stoker: { n: 'Stoker', hp: 3, mv: 3, t: 'Asbestos', d: 'Can\'t Burn. Attacks Stoker plays deal +1 to burning targets.',
    t2: 'Firebrand', d2: 'Attacks Stoker plays set monsters burning.' },
  bellows: { n: 'Bellows', hp: 2, mv: 3, t: 'Big Lungs', d: 'Cards Bellows plays push 1 tile further.',
    t2: 'Hot Air', d2: 'Monsters moved by cards Bellows plays start burning.' },
  wick: { n: 'Wick', hp: 2, mv: 4, t: 'Dripping Oil', d: 'The first time Wick walks each turn, the tile left behind catches fire.',
    t2: 'Trail of Fire', d2: 'Every tile Wick leaves behind on a walk catches fire.' },
  selkie: { n: 'Selkie', hp: 2, mv: 4, amph: 1, t: 'Strong Current', d: 'Cards Selkie plays push or pull 1 tile further when the target is beside water.',
    t2: 'Siren Song', d2: 'The first monster swept away by a card Selkie plays each turn gives 2 energy.' },
  drifter: { n: 'Drifter', hp: 2, mv: 4, t: 'Goes Under', d: 'Gains a Bubble after walking into water.',
    t2: 'Deep Breath', d2: 'Drifter starts every turn with a Bubble.' },
  sluice: { n: 'Sluice', hp: 3, mv: 3, t: 'Finders Keepers', d: 'The first time each turn a card Sluice plays sweeps a monster away, draw 2.',
    t2: 'Floodgates', d2: 'Attacks Sluice plays deal +2 to monsters in or beside deep water.' },
  sapper: { n: 'Sapper', hp: 3, mv: 3, t: 'Blast Suit', d: 'Blasts can\'t hurt Sapper.',
    t2: 'Packed Charges', d2: 'Blasts deal +2 to monsters.' },
  fuse: { n: 'Fuse', hp: 2, mv: 4, t: 'Loves the Noise', d: 'The first blast each turn gives 1 energy, wherever it is.',
    t2: 'Chain Reaction', d2: 'The first blast on your turn draws 2, wherever it is.' },
  mortar: { n: 'Mortar', hp: 2, mv: 3, t: 'High Arc', d: 'Lobbed Attacks Mortar plays deal +1.',
    t2: 'Big Shells', d2: 'Lobbed Attacks Mortar plays also deal 1 to monsters beside the target.' },
  mimic: { n: 'Mimic', hp: 2, mv: 3, t: 'Long Sleeves', d: 'Cards Mimic plays that say “within” reach 2 tiles further.',
    t2: 'Second Take', d2: 'The first Attack Mimic plays each turn goes back to your hand.' },
  jester: { n: 'Jester', hp: 2, mv: 4, t: 'Stirs the Pot', d: 'Monsters take +1 when another monster hits them.',
    t2: 'Slapstick', d2: 'Draw 1 extra next turn for each time a monster hurts another, up to 2.' },
  shade: { n: 'Shade', hp: 2, mv: 4, t: 'Slips Past', d: 'Walks straight through monsters.',
    t2: 'Backstab', d2: 'Attacks Shade plays deal +2 to monsters right beside Shade.' },
  drummer: { n: 'Drummer', hp: 3, mv: 3, t: 'Downbeat', d: 'The third card you play each turn gives 1 energy, whoever plays it.',
    t2: 'Big Finish', d2: 'The fourth card you play each turn gives 1 energy and draws 2, whoever plays it.' },
  bugler: { n: 'Bugler', hp: 2, mv: 4, t: 'Fanfare', d: 'Gains a Bubble after the first card Bugler plays each turn.',
    t2: 'Sound the Charge', d2: 'The first Attack you play each turn deals +2, whoever plays it.' },
  piper: { n: 'Piper', hp: 2, mv: 3, t: 'Second Verse', d: 'The first Skill Piper plays each turn draws 1.',
    t2: 'Encore', d2: 'The first Skill Piper plays each turn goes back to your hand.' },
  bulkhead: { n: 'Bulkhead', hp: 5, mv: 2, t: 'Stands in the Door', d: 'When a house beside Bulkhead would be damaged, Bulkhead takes it instead.',
    t2: 'Double Hull', d2: 'Armoured. Attacks do 1 less to Bulkhead.' },
  rivet: { n: 'Rivet', hp: 3, mv: 3, t: 'Running Repairs', d: 'The first Skill Rivet plays each turn repairs 1 on your most damaged diver.',
    t2: 'Good as New', d2: 'At the start of your turn, repairs 1 on every diver.' },
  anchor: { n: 'Anchor', hp: 4, mv: 2, t: 'Spiked Hull', d: 'Monsters that hit Anchor take 2.',
    t2: 'Razor Hull', d2: 'At the start of your turn, deals 2 to every monster beside Anchor.' },
  frogman: { n: 'Frogman', hp: 2, mv: 4, amph: 1, t: 'Ambush', d: 'Attacks Frogman plays from water deal +1.',
    t2: 'Silent Strike', d2: 'The first Attack Frogman plays from water each turn costs 0.' },
  walrus: { n: 'Walrus', hp: 4, mv: 3, amph: 1, t: 'Blubber', d: 'Repairs 1 at the start of your turn while in water.',
    t2: 'Thick Hide', d2: 'Gains a Bubble at the start of your turn while in water.' },
  otter: { n: 'Otter', hp: 2, mv: 4, amph: 1, t: 'Slippery', d: 'The first time Otter walks into water each turn, draw 1.',
    t2: 'Quick Paws', d2: 'When Otter kills a monster, draw 1 and Otter can move again.' }
};
// deck: the 8 starting cards, two or three of them the crew's own. pool: ordinary cards that suit the crew and turn up only for crews
// that list them. With the crew's own cards (`by` in cards.js) they are its half of the rewards; the other half is every
// card no crew has claimed (UT.pools in run.js).
UT.CREWS = [
  { id: 'breakwater', n: 'The Breakwater', w: ['bosun', 'harpooner', 'keeper'], relic: 'bell', fam: ['force', 'tide'], lv: 'Good first crew',
    d: 'Dock hands in diving brass. They move monsters like cargo, preferably into each other.',
    deck: ['cargo', 'gaff', 'crates', 'shove', 'shove', 'harpoon', 'charge', 'sandbag'],
    pool: ['haymaker', 'bullrush', 'gust', 'reel', 'toss', 'keelhaul', 'bulwark', 'billiards', 'magnet', 'momentum', 'fullsail', 'broadside', 'maelstrom'] },
  { id: 'stormwatch', n: 'The Stormwatch', w: ['kite', 'dynamo', 'lineman'], relic: 'jar', fam: ['storm', 'force'], lv: 'For planners',
    d: 'Telegraph crew. Herd the monsters together, then complete the circuit.',
    deck: ['tether', 'telegraph', 'jolt', 'jolt', 'jolt', 'shove', 'charge', 'sandbag'],
    pool: ['arc', 'overcharge', 'snare', 'reel', 'gust', 'rod', 'thunder', 'static', 'capacitor', 'magnet', 'tempest', 'century', 'maelstrom'] },
  { id: 'furnace', n: 'The Furnace', w: ['stoker', 'bellows', 'wick'], relic: 'coal', fam: ['ember', 'tide'], lv: 'For arsonists',
    d: 'Boiler room hands. Everything is flammable if you are patient.',
    deck: ['poker', 'draft', 'flare', 'flare', 'shove', 'shove', 'harpoon', 'sandbag'],
    pool: ['torch', 'molotov', 'kindle', 'brand', 'gust', 'ringfire', 'detonate', 'furnace', 'stoke', 'wildfire', 'firebreak', 'phoenix', 'steam'] },
  // unlocked with coins
  { id: 'sluicegate', n: 'The Sluicegate', w: ['selkie', 'drifter', 'sluice'], relic: 'pump', fam: ['tide', 'force'], lv: 'For dredgers', price: 60,
    d: 'Canal workers gone feral. If there isn\'t any sea nearby, they dig some.',
    deck: ['channel', 'flush', 'shove', 'shove', 'harpoon', 'harpoon', 'charge', 'sandbag'],
    pool: ['bullrush', 'gust', 'reel', 'toss', 'buoy', 'leap', 'fullsail', 'momentum', 'billiards', 'bait', 'swell', 'undertow', 'maelstrom'] },
  { id: 'riptide', n: 'The Riptide', w: ['frogman', 'walrus', 'otter'], relic: 'leaky', fam: ['tide', 'tide'], lv: 'For ambushers', price: 80,
    d: 'Salvage divers who stopped coming up for air. They do their best work from the water.',
    deck: ['surge', 'sinkin', 'shove', 'shove', 'harpoon', 'jolt', 'charge', 'sandbag'],
    pool: ['gust', 'reel', 'toss', 'keelhaul', 'bullrush', 'leap', 'magnet', 'fullsail', 'undertow', 'swell', 'maelstrom'] },
  { id: 'powder', n: 'The Powder Room', w: ['sapper', 'fuse', 'mortar'], relic: 'buckets', fam: ['ember', 'force'], lv: 'For the loud', price: 100,
    d: 'Quarry blasters. They have nine fingers between them and would do it all again.',
    deck: ['roll', 'dynamite', 'charge', 'charge', 'flare', 'flare', 'shove', 'sandbag'],
    pool: ['barrel', 'torch', 'kindle', 'molotov', 'haymaker', 'firebreak', 'detonate', 'billiards', 'leap', 'furnace', 'ringfire', 'powderkeg', 'broadside'] },
  { id: 'masquerade', n: 'The Masquerade', w: ['mimic', 'jester', 'shade'], relic: 'mirror', fam: ['tide', 'storm'], lv: 'For schemers', price: 150,
    d: 'A travelling theatre, stranded by the weather. They would rather the monsters did the fighting.',
    deck: ['twist', 'feint', 'costume', 'shove', 'shove', 'harpoon', 'charge', 'sandbag'],
    pool: ['toss', 'buoy', 'keelhaul', 'snare', 'bait', 'provoke', 'pincer', 'static', 'barbs', 'magnet', 'swell', 'night', 'maelstrom'] },
  { id: 'band', n: 'The Brass Band', w: ['drummer', 'bugler', 'piper'], relic: 'metronome', fam: ['storm', 'tide'], lv: 'For fast hands', price: 200,
    d: 'The harbour band, mid-parade when the sea came in. Nobody has told them to stop.',
    deck: ['staccato', 'crescendo', 'spark', 'shoulder', 'shove', 'jolt', 'charge', 'spyglass'],
    pool: ['arc', 'overcharge', 'snare', 'gust', 'bullrush', 'capacitor', 'static', 'thunder', 'pincer', 'momentum', 'steam', 'tempest', 'century'] },
  { id: 'ironworks', n: 'The Ironworks', w: ['bulkhead', 'rivet', 'anchor'], relic: 'boiler', fam: ['tide', 'ember'], lv: 'For the stubborn', price: 250,
    d: 'Shipyard plate with people somewhere inside. They don\'t dodge.',
    deck: ['bash', 'plate', 'comeget', 'shove', 'shove', 'harpoon', 'charge', 'sandbag'],
    pool: ['haymaker', 'bulwark', 'buoy', 'brand', 'keelhaul', 'bullrush', 'barbs', 'provoke', 'stoke', 'pincer', 'night', 'steam', 'broadside'] }
];

for (const k in UT.W) UT.W[k].id = k;

// ---------- monsters. atk.k is the shape; d the damage.
// t: threat, how much of a battle's budget one of these takes up (UT.threat below). Elites and bosses stand outside the budget.
UT.E = {
  nipper: { n: 'Nipper', hp: 3, t: 1, mv: 3, atk: { k: 'melee', d: 1 }, d: 'Pinches the tile in front.' },
  spitter: { n: 'Spitfish', hp: 2, t: 1, mv: 3, atk: { k: 'shot', d: 1 }, d: 'Spits in a line and hits the first thing in the way.' },
  urchin: { n: 'Mortar Urchin', hp: 2, t: 1, mv: 2, atk: { k: 'lob', d: 1, max: 5 }, d: 'Lobs a spine over obstacles onto one tile.' },
  skipper: { n: 'Mudskipper', hp: 2, t: 1.25, mv: 5, leap: 1, atk: { k: 'melee', d: 2 }, d: 'Leaps over anything, then bites hard.' },
  puffer: { n: 'Puffer', hp: 3, t: 1.25, mv: 3, boom: 1, atk: { k: 'melee', d: 1 }, d: 'Bursts when killed, dealing 1 to everything beside it. Houses too.' },
  hermit: { n: 'Hermit', hp: 2, t: 1.5, mv: 2, armor: 1, atk: { k: 'melee', d: 2 }, d: 'Shell takes 1 off every attack. Collisions and fire get through.' },
  sawfish: { n: 'Sawfish', hp: 3, t: 1.5, mv: 2, atk: { k: 'charge', d: 2 }, d: 'Charges in a line, even across water, then hits the first thing in the way and pushes it 1. If it stops in the sea, it sinks.' },
  jelly: { n: 'Lantern Jelly', hp: 2, t: 1.5, mv: 3, fly: 1, atk: { k: 'burst', d: 1 }, d: 'Floats, so water can\'t take it. Stings all four tiles around it.' },
  eel: { n: 'Conger', hp: 3, t: 1.5, mv: 3, atk: { k: 'beam', n: 3, d: 1 }, d: 'A jolt that goes through everything in the next three tiles.' },
  angler: { n: 'Angler', hp: 4, t: 2, mv: 2, atk: { k: 'pull', d: 2 }, d: 'Hooks the first unit in a line, drags it in and bites.' },
  conch: { n: 'Siren Conch', hp: 2, t: 1.25, mv: 2, atk: { k: 'ward', n: 2, d: 0 }, d: 'Doesn\'t attack. Bubbles the two monsters closest to it.' },
  brood: { n: 'Broodmother', hp: 4, t: 2, mv: 2, atk: { k: 'egg', d: 1, max: 4 }, d: 'Lays an egg. It hatches next turn unless you break it.' },
  kelper: { n: 'Kelp Hurler', hp: 3, t: 1.25, mv: 2, atk: { k: 'lob', d: 1, max: 4, give: ['kelp', 2, 'discard'], s: 'kelp' }, giveSup: ['kelp', 2, 'draw'], d: 'Lobs kelp at one tile and puts 2 useless Kelp cards in your discard pile.',
    dsup: 'Lobs kelp at one tile and puts 2 useless Kelp cards in your draw pile.' },
  worm: { n: 'Bristleworm', hp: 4, t: 1.75, mv: 4, leap: 1, heavy: 1, dives: 1, atk: { k: 'tee', d: 1 }, d: 'Tunnels under anything. Hits three tiles side by side. Any damage sends it underground and cancels its attack. It comes up somewhere else next turn, ready to strike.' },
  // the ones that leave something behind. crack, stuck: what a diver they hit is left with. give: [card, how many, pile]. Their attacks show in purple.
  mantis: { n: 'Mantis Shrimp', hp: 3, t: 1.5, mv: 4, atk: { k: 'melee', d: 1, crack: 1 }, d: 'Punches the tile in front. A diver it hits gets Crack 1.', dsup: 'Punches the tile in front. A diver it hits gets Crack 2.' },
  hagfish: { n: 'Hagfish', hp: 3, t: 1.25, mv: 3, atk: { k: 'shot', d: 1, stuck: 1, s: 'slime' }, d: 'Spits slime in a line at the first thing in the way. A diver it hits is Stuck 1.' },
  inkfish: { n: 'Inkfish', hp: 2, t: 1.25, mv: 3, atk: { k: 'beam', n: 2, d: 1, give: ['ink', 1, 'draw'], s: 'ink' }, giveSup: ['ink', 2, 'draw'], d: 'Sprays the next two tiles in a line and puts an Ink Blot in your draw pile.',
    dsup: 'Sprays the next two tiles in a line and puts 2 Ink Blots in your draw pile.' },
  egg: { n: 'Egg', hp: 1, t: 0.5, mv: 0, small: 1, d: 'Hatches into a Fry at the start of your next turn.' },
  fry: { n: 'Fry', hp: 1, t: 0.5, mv: 3, small: 1, atk: { k: 'melee', d: 1 }, d: 'Small, quick, hungry.' },
  // elites
  oldpincers: { n: 'Old Pincers', hp: 7, mv: 3, elite: 1, amph: 1, armor: 0, atk: { k: 'tee', d: 2 }, d: 'Sweeps three tiles side by side.' },
  matron: { n: 'The Matron', hp: 6, mv: 2, elite: 1, amph: 1, atks: [{ k: 'egg', d: 2, max: 5 }, { k: 'burst8', d: 1 }], d: 'Lays eggs one turn, thrashes at everything around it the next.' },
  stormray: { n: 'Storm Ray', hp: 8, mv: 3, fly: 1, elite: 1, amph: 1, atk: { k: 'cross', n: 3, d: 1 }, d: 'Floats. Lightning three tiles out in all four directions. Rocks stop it.' },
  gulper: { n: 'Gulper', hp: 9, mv: 3, elite: 1, amph: 1, atks: [{ k: 'pull', d: 3 }, { k: 'tee', d: 2 }], d: 'Drags in its dinner, or sweeps the plate.' },
  ironsaw: { n: 'Ironsaw', hp: 10, mv: 3, elite: 1, amph: 1, armor: 1, atk: { k: 'charge', d: 3 }, d: 'Plated. Charges whatever is in the way.' },
  choir: { n: 'The Choir', hp: 8, mv: 2, elite: 1, amph: 1, atks: [{ k: 'ward', n: 5, d: 0 }, { k: 'lob', d: 2, splash: 1, max: 5 }], d: 'Bubbles everything one turn. Screams at a whole block the next.' },
  bullshark: { n: 'Bull Shark', hp: 7, mv: 3, elite: 1, amph: 1, rages: 1, atk: { k: 'tee', d: 1 }, d: 'Sweeps three tiles side by side. Each Skill or Power you play makes it hit 1 harder for the rest of the battle.' },
  wrack: { n: 'The Wrack', hp: 8, mv: 2, elite: 1, amph: 1, nags: 'kelp', atk: { k: 'beam', n: 3, d: 2, s: 'weed' }, d: 'Whips three tiles in a line. Each Skill you play puts a Kelp in your draw pile.' },
  // ult: what a boss does on turn 3 and every fourth turn after, instead of its usual attack
  // bosses: plan picks this turn's attack, then they walk to where it lands best, like any other monster
  dredger: { n: 'The Dredger', hp: 7, mv: 2, boss: 1, amph: 1,
    atks: [{ k: 'tee', d: 2 }, { k: 'burst8', d: 1, push: 1 }, { k: 'call', n: 2, type: 'nipper', d: 0 }],
    d: 'Amphibious. Sweeps, stamps, then calls its young.',
    ult: { n: 'The Big Dig', d: 'Tears a line across the whole map. Everything in it is destroyed, even through a Bubble, and the line becomes deep water.', atk: { k: 'trench', d: 9, ult: 1 } } },
  bell: { n: 'The Bellyfish', hp: 8, mv: 3, boss: 1, amph: 1, fly: 1,
    d: 'Amphibious and floating. Tolls on marked tiles, then four tiles out in every direction, then calls jellies.',
    ult: { n: 'Death Knell', d: 'Deals 3 to everything within 2 tiles, diagonals too, and pushes it 2 away.', atk: { k: 'toll', r: 2, d: 3, push: 2, ult: 1 } },
    plan: C => [{ k: 'call', n: 2, type: 'jelly', d: 0 }, marks(C, 4, 1), { k: 'cross', n: 4, d: 1 }][C.turn % 3] },
  mother: { n: 'Old Mother Low', hp: 9, mv: 2, boss: 1, amph: 1, hunts: 1,
    d: 'Amphibious. Raises two more tentacles on turn 2, and never replaces the ones you kill. Slams marked tiles, then one tile beside her, then lashes out all round. Floods the shore column by column.',
    ult: { n: 'The Deep Calls', d: 'Drags every diver 3 tiles toward her, then slams all eight tiles around her for 4.', atk: { k: 'drag', pull: 3, d: 4, ult: 1 } },
    // tentacles are raised once, so a dead one stays dead
    plan: C => C.turn === 2 ? { k: 'call', n: 2, type: 'tentacle', d: 0 } : C.turn === 1 ? marks(C, 5, 2) : [{ k: 'melee', d: 4, slam: 1 }, { k: 'burst8', d: 2, push: 2 }, marks(C, 5, 2)][C.turn % 3] },
  tentacle: { n: 'Tentacle', hp: 3, t: 1.25, mv: 0, amph: 1, dives: 1, small: 1, atk: { k: 'beam', n: 4, d: 1 }, d: 'Amphibious. Comes down across four tiles in a line. Any damage sends it underground and cancels its attack. At the end of the enemy turn it comes up wherever it can strike the most divers and houses.' }
};
// Marks a set of tiles, favouring houses and divers that are there right now.
function marks(C, n, d) {
  const h = [], w = UT.wardens(C).map(q => [q.x, q.y]), c = UT.claimed(C);
  for (let i = 0; i < 64; i++) if (C.T[i] === UT.HOUSE && !c[i]) h.push([i % 8, (i / 8) | 0]);
  UT.shuffle(C, h); UT.shuffle(C, w);
  const at = h.slice(0, Math.ceil(n / 2)).concat(w.slice(0, Math.floor(n / 2)));
  return { k: 'marks', at, d };
}

UT.O = {
  barrel: { n: 'Powder Barrel', hp: 1, boom: 2, d: 'Breaks for 2 to everything beside it, houses too, and sets it alight. Can be pushed.' },
  buoy: { n: 'Buoy', hp: 1, amph: 1, d: 'Blocks shots. Can be pushed.' },
  rod: { n: 'Lightning Rod', hp: 2, heavy: 1, d: 'Strikes every monster beside it for 1 at the start of your turn.' },
  boat: { n: 'Fishing Boat', hp: 1, heavy: 1, amph: 1, worth: 2, d: 'Sails 1 tile after the enemies attack. If it sinks, you lose 2 Beacon. It kills any monster it runs into, but sinks too unless it has a Bubble.' }
};

// ---------- relics
UT.RELICS = {
  // starters
  bell: { n: 'Harbour Bell', r: 's', d: 'Two houses start every battle with a Bubble.' },
  jar: { n: 'Leyden Jar', r: 's', d: 'Your divers are immune to Shock.' },
  coal: { n: 'Everburning Coal', r: 's', d: 'The first monster to burrow up each turn comes out burning.' },
  pump: { n: 'Bilge Pump', r: 's', d: 'Every battlefield has more water on it.' },
  buckets: { n: 'Sand Buckets', r: 's', d: 'Blasts don\'t hurt houses.' },
  mirror: { n: 'Cracked Mirror', r: 's', d: 'If monsters have hit each other since your last turn, start with 1 extra energy and card.' },
  metronome: { n: 'Metronome', r: 's', d: 'The fourth card you play each turn draws 2.' },
  leaky: { n: 'Leaky Boots', r: 's', d: 'Your divers start every battle standing in deep water.' },
  boiler: { n: 'Boiler Plate', r: 's', d: 'On odd turns, your diver with the least health gains a Bubble.' },
  // common
  oilskin: { n: 'Oilskin Coats', r: 'c', d: 'Divers start every battle with a Bubble.' },
  lantern: { n: 'Storm Lantern', r: 'c', d: 'Start every battle with 1 extra energy.' },
  tobacco: { n: 'Plug of Tobacco', r: 'c', d: 'Draw 2 extra cards on the first turn of each battle.' },
  tar: { n: 'Tar Pot', r: 'c', d: 'The first hit on a house each battle does nothing.' },
  net: { n: 'Drift Net', r: 'c', d: 'Gain 3 pearls for every monster swept away.' },
  purse: { n: 'Oilcloth Purse', r: 'c', d: 'Battles pay a third more pearls.' },
  tooth: { n: 'Shark Tooth', r: 'c', d: 'The toughest monster starts every battle with Crack 3.' },
  flint: { n: 'Flint and Steel', r: 'c', d: 'A random monster starts every battle burning.' },
  limpet: { n: 'Limpet Boots', r: 'c', d: 'Divers who block a burrow take no damage, and seal it for good.' },
  hammock: { n: 'Good Hammock', r: 'c', d: 'Rekindling at a drydock restores 2 more Beacon.' },
  cork: { n: 'Cork Vests', r: 'c', d: 'Your divers are Amphibious: they can use Attacks while standing in water.' },
  boots: { n: 'Rubber Boots', r: 'c', not: 'stormwatch', d: 'Your divers are immune to Shock.' },
  asbestos: { n: 'Asbestos Gloves', r: 'c', d: 'Your divers can\'t Burn.' },
  // uncommon
  sprung: { n: 'Sprung Boots', r: 'u', d: 'Divers walk 1 tile further.' },
  whet: { n: 'Whetstone', r: 'u', d: 'Your first Attack each turn deals +1.' },
  plates: { n: 'Riveted Plates', r: 'u', d: 'Divers have 1 more health.' },
  battery: { n: 'Eel Battery', r: 'u', d: 'If you end a turn with no energy left, draw 1 extra next turn.' },
  tally: { n: 'Tally Stick', r: 'u', d: 'Every sixth card you play in a battle gives 1 energy.' },
  crate2: { n: 'Padded Crate', r: 'u', d: 'Carry 2 more bottles.' },
  manual: { n: 'Drill Manual', r: 'u', d: 'Attacks you add to your deck are already upgraded.' },
  almanac: { n: 'Almanac', r: 'u', d: 'Skills you add to your deck are already upgraded.' },
  wire: { n: 'Copper Wire', r: 'u', d: 'Once a turn, a Shock that hits 3 or more monsters gives 1 energy.' },
  figurehead: { n: 'Figurehead', r: 'u', d: 'Killing three monsters in one turn restores 1 Beacon.' },
  shears: { n: 'Wick Trimmer', r: 'u', d: 'You can trim every omen from your deck at a drydock.' },
  // rare
  ram: { n: 'Iron Ram', r: 'r', d: 'Monsters take +1 from collisions.' },
  wickbox: { n: 'Spare Wicks', r: 'r', d: 'After every battle, restore 1 Beacon.' },
  needle: { n: 'True Needle', r: 'r', d: 'Card rewards show 5 cards instead of 3.' },
  tides: { n: 'Tide Tables', r: 'r', d: 'Ordinary battles are 1 turn shorter.' },
  // boss
  flag: { n: 'Black Flag', r: 'b', d: '+1 energy every turn. Battles start with 1 more monster.' },
  compass: { n: 'Cracked Compass', r: 'b', d: '+1 energy every turn. Divers walk 1 tile less.' },
  idol: { n: 'Salt Idol', r: 'b', d: '+1 energy every turn. You can no longer rekindle at drydocks.' },
  crate: { n: 'Millstone', r: 'b', d: '+1 energy every turn. Draw 1 card fewer.' },
  goldglass: { n: 'Brass Telescope', r: 'b', d: 'Draw 1 more card every turn.' },
  bigwick: { n: 'Second Lamp', r: 'b', d: 'Beacon maximum +5, and refill it.' },
  // team relics: `by` names the only crew whose runs can offer them (UT.rollRelic in run.js)
  cargohook: { n: 'Cargo Hook', r: 'u', by: 'breakwater', d: 'The first collision each turn gives every monster in it Crack 2.' },
  manifest: { n: 'Ship\'s Manifest', r: 'r', by: 'breakwater', d: 'The first monster you kill with a collision each turn gives 1 energy and draws 1.' },
  stake: { n: 'Earthing Stake', r: 'b', by: 'stormwatch', d: 'Buildings are immune to Shock. It still passes through them.' },
  coil: { n: 'Induction Coil', r: 'u', by: 'stormwatch', d: 'Your first Shock each turn deals +1.' },
  cinders: { n: 'Cinder Pail', r: 'c', by: 'furnace', d: 'When a burning monster dies, its tile ignites.' },
  gauge: { n: 'Pressure Gauge', r: 'r', by: 'furnace', d: 'Start your turn with 1 extra energy if 2 or more monsters are burning.' },
  weir: { n: 'Weir Chain', r: 'c', by: 'sluicegate', d: 'The first monster swept away each battle restores 1 Beacon.' },
  whirl: { n: 'Whirlpool Chart', r: 'u', by: 'sluicegate', d: 'Your Attacks deal +1 to monsters in or beside deep water.' },
  fins: { n: 'Swim Fins', r: 'c', by: 'riptide', d: 'Divers walk 2 tiles further when they start in water.' },
  knife: { n: 'Diver\'s Knife', r: 'r', by: 'riptide', d: 'The first Attack you play from water each turn costs 1 less.' },
  keg: { n: 'Spare Keg', r: 'c', by: 'powder', d: 'Every battle starts with a Powder Barrel beside a monster.' },
  earplugs: { n: 'Earplugs', r: 'u', by: 'powder', d: 'Blasts don\'t hurt your divers.' },
  tickets: { n: 'Box Office', r: 'c', by: 'masquerade', d: 'Gain 5 pearls whenever a monster kills another monster.' },
  script: { n: 'Rewritten Script', r: 'u', by: 'masquerade', d: 'A monster that hits another monster gets Crack 1.' },
  sheet: { n: 'Sheet Music', r: 'u', by: 'band', d: 'Each 0-cost card you play gives your next Attack this turn +1.' },
  baton: { n: 'Conductor\'s Baton', r: 'r', by: 'band', d: 'The fifth card you play each turn gives every diver a Bubble.' },
  scrapbin: { n: 'Scrap Bin', r: 'u', by: 'ironworks', d: 'Draw 1 extra next turn for each Bubble your divers lose, up to 2.' },
  door: { n: 'Watertight Door', r: 'r', by: 'ironworks', d: 'The first diver to fall each battle stays up with 1 health and a Bubble.' }
};
for (const k in UT.RELICS) UT.RELICS[k].id = k;

// ---------- bottles
const near = (r, need) => ({ k: 'near', r, need });
const SELF = { k: 'self' }, on = UT.on, at = UT.at;
UT.BOTTLES = {
  rum: { n: 'Navy Rum', d: 'Gain 2 energy.', tg: SELF, f: K => { K.C.energy += 2; } },
  grog: { n: 'Hot Grog', d: 'Draw 3 cards.', tg: SELF, f: K => { UT.drawCards(K.C, 3); } },
  bolt: { n: 'Bottled Lightning', d: 'Deal 2 to any monster and {stun} it.', tg: near(20, 'foe'), f: K => { const q = at(K.C, K.t.x, K.t.y); UT.ev(K.C, 'strike', K.t); UT.hurt(K.C, q, 2, 'atk'); UT.stun(K.C, q); } },
  fire: { n: 'Greek Fire', d: '{Ignite} any tile and the four around it.', tg: near(20, 'tile'), f: K => { UT.ignite(K.C, K.t.x, K.t.y); for (const [a, b] of UT.DIRS) UT.ignite(K.C, K.t.x + a, K.t.y + b); } },
  fog: { n: 'Bottled Fog', d: '{Stun} every monster.', rare: 1, tg: SELF, f: K => { UT.ev(K.C, 'ring', { x: K.u.x, y: K.u.y }); for (const q of UT.monsters(K.C)) UT.stun(K.C, q); } },
  pitch: { n: 'Barrel Pitch', d: '{Bubble} every house.', rare: 1, tg: SELF, f: K => { for (let i = 0; i < 64; i++) if (K.C.T[i] === UT.HOUSE) UT.shieldHouse(K.C, i % 8, (i / 8) | 0); } },
  brine: { n: 'Pickling Brine', d: '{Crack} 2 to every monster.', tg: SELF, f: K => { for (const q of UT.monsters(K.C)) UT.crack(K.C, q, 2); } },
  tonic: { n: 'Ship\'s Tonic', d: 'Fully repair a diver, {bubble} it and let it move again.', tg: near(20, 'ally'), f: K => { const q = at(K.C, K.t.x, K.t.y); q.hp = q.max; q.moved = 0; UT.ev(K.C, 'heal', { x: q.x, y: q.y, id: q.id, n: 0 }); UT.shieldUnit(K.C, q); } },
  squall: { n: 'Bottled Squall', d: '{Push} everything around any tile away 2.', tg: near(20, 'tile'), f: K => { UT.ev(K.C, 'whirl', K.t); for (const [a, b] of UT.DIRS) { const q = at(K.C, K.t.x + a, K.t.y + b); if (q) UT.push(K.C, q, a, b, 2); } } },
  oil: { n: 'Whale Oil', d: 'Restore 2 {Beacon}.', tg: SELF, f: K => { UT.gainBeacon(K.C, 2); } }
};
for (const k in UT.BOTTLES) UT.BOTTLES[k].id = k;

// ---------- landmarks: some battles have one special building, worth more Beacon, with a bounty to keep it standing
UT.BLD = {
  lighthouse: { n: 'Lighthouse', hp: 2, worth: 4, big: 1 },   // big: stands on a 2x2 block, one health pool for all four tiles
  bar: { n: 'Bar', hp: 1, worth: 2 },
  drydock: { n: 'Dry Dock', hp: 1, worth: 2 }
};
// ---------- bounties: one optional goal on every battle
UT.BOUNTY = {
  sweep: { n: 'Give them back', d: 'Sweep 2 monsters into the sea', f: C => [C.st.swept, 2] },
  bump: { n: 'Knock heads', d: 'Finish 2 monsters with collisions', f: C => [C.st.bumpKills, 2] },
  ff: { n: 'Turncoats', d: 'Make monsters hit each other twice', f: C => [C.st.ff, 2] },
  kill: { n: 'Cull', d: 'Defeat 5 monsters', f: C => [C.st.kills, 5] },
  block: { n: 'Not today', d: 'Block or seal 2 burrows', f: C => [C.st.blocked, 2] },
  safe: { n: 'Not a scratch', d: 'No diver loses health', f: C => [C.st.wardHurt ? 0 : 1, 1], end: 1 },
  flurry: { n: 'Busy hands', d: 'Play 5 cards in one turn', f: C => [C.st.most, 5] },
  rout: { n: 'Sweep the shore', d: 'Have no monsters on the shore at once', f: C => [C.routed ? 1 : 0, 1] },
  // act: the first act it turns up in (0 to 2). odds: how often it is picked there, against 1 for the rest. big: pays double
  clear: { n: 'All quiet', d: 'End the battle with no monsters left', f: C => [C.turn >= C.limit && !UT.monstersLeft(C) ? 1 : 0, 1], left: 1, act: 2, odds: 4, big: 1 }
};
// What a battle's bounty pays: the usual prize, and the double one. Paid out in UT.finishFight.
UT.PRIZE = { pearls: ['20 pearls', '40 pearls'], bottle: ['a bottle', 'a bottle and 20 pearls'], beacon: ['1 Beacon', '2 Beacon'] };
UT.prizeText = node => UT.PRIZE[node.prize][UT.BOUNTY[node.bounty].big ? 1 : 0];
UT.monstersLeft = C => UT.monsters(C).length + (C.under || []).length;   // one that is underground is still about
// a landmark battle always carries the bounty to protect it (never rolled for other battles)
for (const id in UT.BLD) UT.BOUNTY['keep-' + id] = { n: 'Protect the ' + UT.BLD[id].n, d: 'Keep the ' + UT.BLD[id].n + ' standing', f: C => [C.bld && C.T[C.bld.i] === UT.HOUSE ? 1 : 0, 1], end: 1, bld: id };

// a boat battle has a river to escort it along (enc.boat). bld keeps it out of the ordinary rolls, like the landmarks
UT.BOUNTY.boat = { n: 'Safe passage', d: 'Keep the boat afloat', f: C => [C.units.some(u => u.type === 'boat') ? 1 : 0, 1], end: 1, bld: 'boat' };

// ---------- the three coasts
UT.ACTS = [
  { n: 'The Harbour', boss: 'dredger', d: 'Fishing villages and good stone walls. They have been through storms before, though not like this.' },
  { n: 'The Salt Marsh', boss: 'bell', d: 'Stilt houses in the mist. Something under the water is ringing.' },
  { n: 'The Black Shelf', boss: 'mother', d: 'The last rock before the deep. The lamp is still lit. She has noticed.' }
];
const POOL = [
  [['nipper', 5], ['spitter', 4], ['urchin', 2], ['skipper', 2], ['puffer', 1.5], ['hagfish', 1.5]],
  [['nipper', 2], ['spitter', 2], ['urchin', 2], ['skipper', 2], ['puffer', 3], ['hermit', 2], ['jelly', 3], ['eel', 3], ['sawfish', 2], ['kelper', 2], ['conch', 1], ['hagfish', 2], ['inkfish', 2.5], ['mantis', 2.5]],
  [['skipper', 2], ['urchin', 2], ['hermit', 2], ['jelly', 2], ['eel', 3], ['sawfish', 2], ['angler', 3], ['worm', 3], ['brood', 2], ['kelper', 2], ['conch', 1.5], ['hagfish', 1.5], ['inkfish', 2.5], ['mantis', 3]]
];
const ELITES = UT.ELITES = [['oldpincers', 'matron', 'bullshark'], ['stormray', 'gulper', 'wrack'], ['ironsaw', 'choir']];
// How many turns a battle in each act lasts, elites included. Bosses have no clock. Tide Tables takes one off ordinary battles.
UT.TURNS = [4, 5, 5];
UT.turnsIn = (R, kind) => kind === 'boss' ? 99 : UT.TURNS[R.act] - (kind === 'fight' && R.relics.includes('tides') ? 1 : 0);
// ---------- how hard a battle presses
// Every battle has a threat level: what the monsters on the shore should add up to. It climbs steadily through each act, from
// the first number here at the first stop to the second at the last. It sets who is there at the start, and after that each
// turn's wave (UT.wave): some always come, and fewer the more that are still standing. So killing one never brings a whole one
// back, and an empty shore still isn't a safe one. Elites and bosses bring a smaller escort, because they aren't counted.
UT.THREAT = [[2.7, 3.6], [4, 5], [5.4, 6.6]];
UT.threat = (R, kind, row, rows) => {
  const [lo, hi] = UT.THREAT[R.act], base = lo + (hi - lo) * Math.min(1, row / (rows - 1));
  return base * (kind === 'boss' ? .6 : kind === 'elite' ? (R.storm >= 2 ? .85 : .6) : R.storm >= 1 ? 1.1 : 1);
};
const SUPER = .75;   // what being Super adds
UT.threatIn = u => { const d = UT.E[u.type]; return d && d.t ? d.t + (u.sup ? d.small ? SUPER / 2 : SUPER : 0) : 0; };
// The threat of a new wave, on turn t with this much still standing. Waves grow a little as the battle goes on.
UT.wave = (level, t, standing) => Math.max(0, .7 * level * (1 + .08 * Math.min(5, t - 1)) - .5 * standing);
// Spends a budget on monsters from a pool, rounding to the nearest one. late: above 0 leans to the dangerous ones, below 0 to the easy.
// Returns [types, what is left over (it can be a little below zero)].
UT.buy = (S, pool, budget, late, max, extra) => {
  const l = [], price = k => UT.E[k].t + (extra || 0);
  while (l.length < max) {
    const can = pool.filter(p => price(p[0]) / 2 <= budget); if (!can.length) break;
    const k = UT.weighted(S, can, p => p[1] * Math.pow(UT.E[p[0]].t, late))[0];
    l.push(k); budget -= price(k);
  }
  return [l, budget];
};
// Storm is the difficulty level, 0 to 5.
UT.encounter = (R, kind, row, S) => {
  const a = R.act, pool = POOL[a], st = R.storm;
  const level = UT.threat(R, kind, row, UT.ROWS), sup = UT.superOdds(R, { r: row }).sup;
  const e = { kind, pool, houses: 6 + (a > 0 ? 1 : 0), tough: [0, 0, 1][a] + (st >= 4 ? 1 : 0), mean: a === 2 && st >= 5 ? 1 : 0, bossHp: st >= 3 ? 4 : 0, start: [], level };
  if (kind === 'fight') {
    const early = a === 0 && row <= 1;
    if (!early && UT.rnd(S) < 0.4) e.weather = UT.pick(S, ['lightning', 'tide', 'gale']);
  } else if (kind === 'elite') {
    e.start = [UT.pick(S, ELITES[a])];
    if (UT.rnd(S) < 0.3) e.weather = UT.pick(S, ['lightning', 'tide', 'gale']);
  } else {
    e.boss = 1; e.houses = 7;
    e.start = [UT.ACTS[a].boss].concat(a === 2 ? ['tentacle', 'tentacle'] : a === 1 ? ['jelly'] : ['nipper']);
    e.floodFrom = 5;
  }
  // the rest of the opening line-up, leaving room for the ones that turn out Super
  e.start.push(...UT.buy(S, pool, level - e.start.reduce((n, k) => n + (UT.E[k].t || 0), 0), -.5, 6, sup * SUPER / 2)[0]);
  return e;
};
// Super monsters (sup on the unit): blue, 2 more health (small ones 1) and 1 more damage. The chance for each ordinary monster
// climbs through a run: none at the first two stops. Elites and bosses are Super from storm level 3.
UT.superOdds = (R, node) => ({ sup: R.act === 0 ? (node.r <= 1 ? 0 : .15) : R.act === 1 ? .3 : .5, supBig: R.storm >= 3 ? 1 : 0 });
UT.nameOf = u => { const n = (UT.W[u.type] || UT.E[u.type] || UT.O[u.type]).n; return u.sup ? 'Super ' + n.replace(/^The /, '') : n; };
UT.STORM = ['Fair weather', 'More monsters in ordinary battles', 'Elites bring company', 'Elites and bosses are Super', 'All monsters are tougher', 'The last coast hits harder'];
UT.WEATHER = {
  lightning: ['Lightning', 'Three marked tiles are struck for 3 when you end your turn.'],
  tide: ['Crumbling shore', 'Two marked tiles collapse into the sea when you end your turn.'],
  gale: ['Gale', 'When you end your turn the wind pushes everything 1 tile.']
};

// ---------- events. o: options; each has label l, hint h, optional need(R), and run(R, S) returning text.
UT.EVENTS = {
  cutlass: { n: 'The Notched Cutlass', t: 'A cutlass is sunk to the hilt in a broken mast. Somebody has cut neat little notches all along the blade. There is plenty of room for more.',
    o: [{ l: 'Pull it free', h: 'Lose 1 Beacon. Gain Notched Cutlass, a card that grows with every kill.', need: R => R.beacon > 1, run: R => { R.beacon -= 1; UT.addCard(R, 'cutlass'); return 'It comes out easily, as if it had been waiting for somebody to try. It takes most of the evening to get home, and nobody was watching the houses.'; } },
      { l: 'Prise the brass off the hilt', h: 'Gain 35 pearls.', run: R => { R.pearls += 35; return 'The blade hums while you work. You decide not to mention it to the others.'; } }] },
  diver: { n: 'The Empty Suit', t: 'A diving suit stands on the beach, visor facing the sea. Nobody is inside it. Something heavy rattles in the boot.',
    o: [{ l: 'Reach into the boot', h: 'Gain a relic. Add a Slow Leak to your deck.', run: (R, S) => { const r = UT.giveRelic(R, S); UT.addCard(R, 'leak'); return `You come up with ${UT.RELICS[r].n}. The suit's arm is now resting on your shoulder. It was not, before.`; } },
      { l: 'Bury it properly', h: 'Restore 2 Beacon.', run: R => { UT.heal(R, 2); return 'You dig until dusk. Behind you, up the cliff, the Beacon burns a shade brighter.'; } }] },
  tollgirl: { n: 'The Toll Keeper', t: 'A child sits on a lobster pot across the only path. “Forty pearls,” the child says, “or a secret.”',
    o: [{ l: 'Pay the toll', h: 'Lose 40 pearls. Upgrade 2 random cards.', need: R => R.pearls >= 40, run: (R, S) => { R.pearls -= 40; const c = UT.upgradeRandom(R, S, 2); return `The child counts every one, then tells you something about ${c.join(' and ') || 'the weather'} you had never considered.`; } },
      { l: 'Tell a secret', h: 'Remove a card.', pickCard: 'remove', run: () => 'You say it quietly. The child nods, and you find you no longer remember what it was.' },
      { l: 'Step over the lobster pot', h: 'Nothing happens.', run: () => '“Rude,” says the child.' }] },
  wreck: { n: 'Fresh Wreck', t: 'A cutter on the rocks, broken clean in two. The bow half is out of reach. The stern half is sinking while you look at it.',
    o: [{ l: 'Grab the strongbox', h: 'Gain 70 pearls. Lose 1 Beacon.', run: R => { R.pearls += 70; R.beacon -= 1; return 'While you prise at the lock, something gets past you and in among the houses.'; }, need: R => R.beacon > 1 },
      { l: 'Grab the sea chest', h: 'Gain 2 bottles.', run: (R, S) => { UT.giveBottle(R, S); UT.giveBottle(R, S); return 'Straw, glass, and a smell of cloves.'; } },
      { l: 'Grab the sailor', h: 'Restore 1 Beacon. Gain a random card.', run: (R, S) => { UT.heal(R, 1); const c = UT.randomCard(R, S, 'u'); UT.addCard(R, c); return `Half drowned and extremely grateful, the sailor teaches you ${UT.CARDS[c].n}.`; } }] },
  bellbuoy: { n: 'A Bell Out of Time', t: 'A bell buoy rings off the point. You count the strokes: thirteen, then a pause, then your name.',
    o: [{ l: 'Answer it', h: 'Lose 2 Beacon. Gain a random rare card. Add a Dented Hull to your deck.', need: R => R.beacon > 2, run: (R, S) => { R.beacon -= 2; const c = UT.randomCard(R, S, 'r'); UT.addCard(R, c); UT.addCard(R, 'dent'); return `Now you know ${UT.CARDS[c].n}. You also have a dent in your helmet, from the inside.`; } },
      { l: 'Cut its chain', h: 'Gain 35 pearls.', run: R => { R.pearls += 35; return 'It drifts off, still ringing. There were pearls in the anchor mud.'; } }] },
  kiln: { n: 'The Lime Kiln', t: 'The old kiln is hot, though nobody has fired it in years. Tools hang around its mouth, glowing a little.',
    o: [{ l: 'Temper a card', h: 'Upgrade a card.', pickCard: 'upgrade', run: () => 'It comes out singing.' },
      { l: 'Melt one down', h: 'Remove a card. Gain 25 pearls.', pickCard: 'remove', run: R => { R.pearls += 25; return 'It runs like candle wax, and leaves pearls behind.'; } }] },
  gulls: { n: 'Parliament of Gulls', t: 'Four hundred gulls stand in a ring on the sand. They all look at your lunch, then at you.',
    o: [{ l: 'Share the lunch', h: 'Gain a bottle.', run: (R, S) => { const b = UT.giveBottle(R, S); return b ? `One of them drops a bottle of ${UT.BOTTLES[b].n} on your foot. The motion carries.` : 'They eat it all. Your bottle rack is full anyway.'; } },
      { l: 'Address the chamber', h: 'Half the time, gain a relic. Half the time, lose 30 pearls.', run: (R, S) => { if (UT.rnd(S) < 0.5) { const r = UT.giveRelic(R, S); return `Uproar, then silence. A very old gull brings you ${UT.RELICS[r].n}.`; } R.pearls = Math.max(0, R.pearls - 30); return 'The motion is defeated. So is your purse.'; } }] },
  twin: { n: 'Tide Pool', t: 'The pool is perfectly still. Your reflection is holding a better hand of cards than you are.',
    o: [{ l: 'Trade with it', h: 'Turn a card into a random one of higher quality.', pickCard: 'transform', run: () => 'Your reflection looks pleased. You try not to think about why.' },
      { l: 'Copy its hand', h: 'Duplicate a card. Lose 1 Beacon.', pickCard: 'copy', need: R => R.beacon > 1, run: R => { R.beacon -= 1; return 'You take twice as long as you should have. Up the coast, a window goes dark.'; } },
      { l: 'Disturb the water', h: 'Nothing happens.', run: () => 'For a moment it doesn\'t ripple.' }] },
  widow: { n: 'The Net Mender', t: 'An old fisher mends a net by feel, eyes on the horizon. “You lot leave things lying about,” comes the remark. “I could tidy.”',
    o: [{ l: 'Hand over your scraps', h: 'Remove every omen.', need: R => R.deck.some(c => UT.CARDS[c.id].ty === 'X'), run: R => { R.deck = R.deck.filter(c => UT.CARDS[c.id].ty !== 'X'); return 'They go into the net, and the net goes over the side.'; } },
      { l: 'Ask for a net', h: 'Gain Drift Net, or 40 pearls if you have it.', run: R => { if (R.relics.includes('net')) R.pearls += 40; else UT.addRelic(R, 'net'); return 'It weighs nothing at all. “It will,” the fisher says.'; } },
      { l: 'Sit a while', h: 'Restore 1 Beacon.', run: R => { UT.heal(R, 1); return 'Neither of you says anything. It helps.'; } }] },
  bargain: { n: 'A Voice in the Speaking Tube', t: 'The ship\'s speaking tube was disconnected years ago. “Evening,” it says. “I have a proposal about your lamp.”',
    o: [{ l: 'Hear it out', h: 'Beacon maximum −2. Gain a relic.', need: R => R.beacon > 2, run: (R, S) => { R.maxBeacon -= 2; R.beacon = Math.min(R.beacon, R.maxBeacon); const r = UT.giveRelic(R, S); return `“Pleasure,” says the tube. ${UT.RELICS[r].n} slides out of it, wet.`; } },
      { l: 'Stuff a rag in it', h: 'Beacon maximum +1.', run: R => { R.maxBeacon++; R.beacon++; return 'A muffled laugh. Then nothing, which is better.'; } }] },
  smugglers: { n: 'Smugglers\' Cave', t: 'Crates to the ceiling, a lamp still warm, and voices coming back up the tunnel.',
    o: [{ l: 'Take the small crate', h: 'Gain 2 random common cards.', run: (R, S) => { const a = UT.randomCard(R, S, 'c'), b = UT.randomCard(R, S, 'c'); UT.addCard(R, a); UT.addCard(R, b); return `Technical drawings: ${UT.CARDS[a].n} and ${UT.CARDS[b].n}.`; } },
      { l: 'Take the heavy crate', h: 'Gain 60 pearls. Add a Slow Leak to your deck.', run: R => { R.pearls += 60; UT.addCard(R, 'leak'); return 'You get it out, along with a bullet hole.'; } },
      { l: 'Leave by the other tunnel', h: 'Nothing happens.', run: () => 'The voices stop exactly when you do.' }] },
  // the ones that deal in omens
  strongroom: { n: 'The Flooded Strongroom', t: 'A harbour bank, three fathoms down, with the door standing open. Somebody has kept a tally on the wall. The last name on it is yours.',
    o: [{ l: 'Empty it', h: 'Gain 200 pearls. Add a random omen to your deck.', run: (R, S) => { R.pearls += 200; return `It takes four trips. On the last one, the door swings to behind you, gently. You have ${UT.giveOmen(R, S)} now.`; } },
      { l: 'Fill one pocket', h: 'Gain 40 pearls.', run: R => { R.pearls += 40; return 'You leave a note saying what you took. It seems wise.'; } },
      { l: 'Rub your name out', h: 'Restore 1 Beacon.', run: R => { UT.heal(R, 1); return 'The chalk comes off on your glove, and does not come off your glove.'; } }] },
  auction: { n: 'The Drowned Auction', t: 'Candles burn underwater in the old customs house. The bidders do not turn round. Nobody here is paying with money.',
    o: [{ l: 'Bid on the sea chest', h: 'Gain a relic. Add The Bends to your deck.', run: (R, S) => { const r = UT.giveRelic(R, S); UT.addCard(R, 'bends'); return `Sold. ${UT.RELICS[r].n} is yours. Your joints have started to ache.`; } },
      { l: 'Bid on the manual', h: 'Gain a random rare card. Add a Fogged Visor to your deck.', run: (R, S) => { const c = UT.randomCard(R, S, 'r'); UT.addCard(R, c); UT.addCard(R, 'fog'); return `Sold. You read ${UT.CARDS[c].n} twice through, and then the glass clouds over.`; } },
      { l: 'Bid on the tool roll', h: 'Upgrade 3 random cards. Add Barnacles to your deck.', need: R => R.deck.some(UT.canUpgrade), run: (R, S) => { UT.upgradeRandom(R, S, 3); UT.addCard(R, 'barnacles'); return 'Sold. Everything in it is sharp. Your boots feel heavier on the stairs.'; } },
      { l: 'Keep your hands down', h: 'Nothing happens.', run: () => 'You scratch your nose on the way out and very nearly buy a lighthouse.' }] },
  albatross: { n: 'A Grounded Albatross', t: 'It sits in the middle of the only path, wound up in your own spare line. It looks at you as if it has read ahead.',
    o: [{ l: 'Cut it loose', h: 'Half the time, restore 3 Beacon. Half the time, add an Albatross to your deck.', run: (R, S) => { if (UT.rnd(S) < .5) { UT.heal(R, 3); return 'It goes straight up, circles the lamp once, and the lamp burns higher for it.'; } UT.addCard(R, 'albatross'); return 'It steps out of the line, walks round behind you, and stays there.'; } },
      { l: 'Climb round', h: 'Lose 20 pearls.', need: R => R.pearls >= 20, run: R => { R.pearls -= 20; return 'Something falls out of your pocket on the rocks. The bird watches it go.'; } },
      { l: 'Wait for it to move', h: 'Lose 1 Beacon.', need: R => R.beacon > 1, run: R => { R.beacon -= 1; return 'It moves at midnight. By then the houses have been on their own for hours.'; } }] },
  net: { n: 'Something in the Net', t: 'The net comes up heavy, and warm. Whatever is in it has stopped struggling and is waiting to see what you do.',
    o: [{ l: 'Open it', h: 'Gain a relic. 1 time in 2, add a random omen to your deck.', run: (R, S) => { const r = UT.giveRelic(R, S), bad = UT.rnd(S) < .5 && UT.giveOmen(R, S); return `${UT.RELICS[r].n}, tangled in weed. ${bad ? `And, underneath, ${bad}.` : 'Nothing else. You check twice.'}`; } },
      { l: 'Cut it away', h: 'Lose 25 pearls. Remove a card.', pickCard: 'remove', need: R => R.pearls >= 25, run: R => { R.pearls -= 25; return 'It was a good net. It sinks without a single bubble.'; } },
      { l: 'Lower it back down', h: 'Nothing happens.', run: () => 'It lets you. That is somehow worse.' }] },
  pier: { n: 'The Song Under the Pier', t: 'Somebody is singing below the boards, and they know all the verses you have forgotten. Up on the point, the lamp leans toward the sound.',
    o: [{ l: 'Learn the song', h: 'Upgrade 4 random cards. Add a Guttering Lamp to your deck.', need: R => R.deck.some(UT.canUpgrade), run: (R, S) => { UT.upgradeRandom(R, S, 4); UT.addCard(R, 'gutter'); return 'By the third verse you have it by heart. The lamp has it too, and flickers in time.'; } },
      { l: 'Sing back', h: 'Half the time, gain a random rare card. Half the time, add a random omen to your deck.', run: (R, S) => { if (UT.rnd(S) < .5) { const c = UT.randomCard(R, S, 'r'); UT.addCard(R, c); return `A pause, then applause, from a great many hands. They teach you ${UT.CARDS[c].n}.`; } return `A pause. You were flat. Somebody sends up ${UT.giveOmen(R, S)}.`; } },
      { l: 'Stop your ears', h: 'Restore 1 Beacon.', run: R => { UT.heal(R, 1); return 'You walk home humming something else, loudly.'; } }] },
  chumboat: { n: 'The Chum Boat', t: 'A whaler\'s tender, adrift, with its decks still wet. The lockers are full and the gulls will not land on it.',
    o: [{ l: 'Strip the lockers', h: 'Gain 110 pearls and a bottle. Add Feeding Frenzy to your deck.', run: (R, S) => { R.pearls += 110; UT.giveBottle(R, S); UT.addCard(R, 'frenzy'); return 'You scrub for an hour. It does not come off, and something has started following the boat.'; } },
      { l: 'Tow it home', h: 'Gain 45 pearls. 1 time in 4, add a random omen to your deck.', run: (R, S) => { R.pearls += 45; return UT.rnd(S) < .25 ? `The harbour master pays you and steps well back. You see why when you find ${UT.giveOmen(R, S)}.` : 'The harbour master pays you and asks no questions. You had several.'; } },
      { l: 'Sink it', h: 'Restore 1 Beacon.', run: R => { UT.heal(R, 1); return 'It goes down fast, as if it had somewhere to be.'; } }] },
  collector: { n: 'The Collector', t: 'A shop with no sign, and shelves of small sealed jars. “I buy bad luck,” says the owner. “I also sell it. You would be surprised.”',
    o: [{ l: 'Sell some', h: 'Lose a random omen. Gain 75 pearls.', need: R => R.deck.some(c => UT.CARDS[c.id].ty === 'X'), run: (R, S) => { const c = UT.pick(S, R.deck.filter(c => UT.CARDS[c.id].ty === 'X')); UT.removeCard(R, c.cid); R.pearls += 75; return `${UT.CARDS[c.id].n} goes into a jar. The owner holds it up to the light and looks delighted.`; } },
      { l: 'Buy some', h: 'Add a random omen to your deck. Gain a relic.', run: (R, S) => { const b = UT.giveOmen(R, S), r = UT.giveRelic(R, S); return `${b}, and ${UT.RELICS[r].n} thrown in. “No returns,” says the owner.`; } },
      { l: 'Browse politely', h: 'Nothing happens.', run: () => 'One of the jars has your handwriting on the label.' }] }
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
