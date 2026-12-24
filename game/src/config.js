// Lantern Vale — world data: size, landmarks, roads, river, quests.
// Everything is hand-placed so the vale reads as one connected place:
// a market village, farms, a windmill hill, a shrine in the pinewood,
// a harbour on the river bend and a lighthouse on the south shore.

export const WORLD = { w: 3600, h: 2600 };
export const TILE = 90;

export const LANDMARKS = [
  { id: 'market',    name: 'Ember Market',     x: 820,  y: 1180, kind: 'village',  color: '#e8a34c' },
  { id: 'farm',      name: 'Wheatgate Farm',   x: 1420, y: 760,  kind: 'farm',     color: '#d9c25a' },
  { id: 'windmill',  name: 'Gale Windmill',    x: 2050, y: 520,  kind: 'windmill', color: '#cfd8dc' },
  { id: 'shrine',    name: 'Pine Shrine',      x: 2750, y: 900,  kind: 'shrine',   color: '#7fb069' },
  { id: 'observatory', name: 'Star Observatory', x: 3050, y: 420, kind: 'tower',  color: '#9db4e8' },
  { id: 'harbour',   name: 'Reed Harbour',     x: 2380, y: 1780, kind: 'harbour',  color: '#5aa9c9' },
  { id: 'lighthouse', name: 'Vale Lighthouse', x: 3150, y: 2180, kind: 'lighthouse', color: '#e86a5a' },
  { id: 'camp',      name: "Carters' Camp",    x: 520,  y: 1980, kind: 'camp',     color: '#c98a5a' },
  { id: 'ruin',      name: 'Sunken Ruin',      x: 1250, y: 2050, kind: 'ruin',     color: '#a8a29a' },
];

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id);

// Roads join the landmarks in one loop with two spurs, so every quest
// leg can be walked, ridden or rowed along a readable route.
export const ROADS = [
  [[520, 1980], [700, 1600], [820, 1180], [1120, 940], [1420, 760], [1760, 620], [2050, 520], [2380, 660], [2750, 900]],
  [[2750, 900], [2920, 660], [3050, 420]],
  [[820, 1180], [1020, 1520], [1250, 2050], [1750, 2120], [2380, 1780]],
  [[2380, 1780], [2780, 1980], [3150, 2180]],
  [[1420, 760], [1700, 1180], [2050, 1500], [2380, 1780]],
];

// The river cuts the vale from the north-west hills to the south shore;
// two bridges carry the roads across it.
export const RIVER = [[300, 0], [620, 420], [980, 700], [1500, 980], [1980, 1280], [2380, 1620], [2720, 2050], [2980, 2600]];
export const BRIDGES = [
  { x: 1120, y: 940, angle: -0.5 },
  { x: 2050, y: 1500, angle: 0.65 },
];

// The lantern round: one chain of tasks that walks the whole map.
export const QUESTS = [
  { at: 'market',    title: 'The Lantern Round',   text: 'Talk to Keeper Maud in Ember Market.', reward: 10 },
  { at: 'farm',      title: 'Bread for the Road',  text: 'Carry Maud\'s parcel to Wheatgate Farm.', reward: 15 },
  { at: 'windmill',  title: 'Sails in a Gale',     text: 'Take the miller\'s spare sailcloth up to Gale Windmill.', reward: 20 },
  { at: 'shrine',    title: 'Pines and Quiet',     text: 'Bring a lit lantern to the Pine Shrine. Mind the wolves.', reward: 30 },
  { at: 'harbour',   title: 'Down to the Reeds',   text: 'Deliver the shrine herbs to Reed Harbour. A boat waits there.', reward: 30 },
  { at: 'lighthouse', title: 'Light the Vale',     text: 'Row or ride to the Vale Lighthouse and light the great lamp.', reward: 60 },
];

export const NPCS = [
  { name: 'Keeper Maud', at: 'market', dx: 60, dy: 90, color: '#b5526a',
    lines: ['The vale runs on lanterns, courier. Six stops, one round, home before dark — mostly.',
            'Follow the gold route on your map. Press M if you lose the road.'] },
  { name: 'Farmer Bram', at: 'farm', dx: -80, dy: 70, color: '#6a8f4f',
    lines: ['Wheat\'s high and the windmill\'s short a sail. You\'ll do nicely.',
            'Take my horse if your legs give out — she knows every road here.'] },
  { name: 'Miller Odile', at: 'windmill', dx: 70, dy: 80, color: '#7a6ab5',
    lines: ['A sailcloth! Now the gale can earn its keep.',
            'The shrine lantern went out again. Wolves keep to the pines, mostly.'] },
  { name: 'Sister Wren', at: 'shrine', dx: -70, dy: 80, color: '#4f8f7a',
    lines: ['A lit lantern, and not a tooth-mark on you. The pines approve.',
            'Herbs for the harbour, then. The river is faster than the road.'] },
  { name: 'Ferryman Cole', at: 'harbour', dx: 80, dy: 60, color: '#4f6a8f',
    lines: ['Herbs received. My boat\'s yours — steer with the same keys, mind the banks.',
            'Light that lighthouse and every cart in the vale finds home tonight.'] },
  { name: 'Old Tam', at: 'camp', dx: 50, dy: 70, color: '#8f6a4f',
    lines: ['Carters rest here. Shards of ember glass litter the vale — worth coin, they are.',
            'Click to swing your short sword. Wolves respect it.'] },
];

export const CONTROLS = 'WASD / arrows move · Shift sprint · E talk / ride / row · Click sword · M map · H help';
