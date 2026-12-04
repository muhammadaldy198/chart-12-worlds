// Chart 12 Worlds — tuning, palette and the hand-placed star system.
// One fixed 1280x720 logical frame; the renderer scales it to any window, so
// no rule depends on screen size. The world is larger than the frame and the
// camera follows the ship across it.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 4600, height: 3200 };
export const STEP = 1 / 60;

export const SHIP = {
  startX: 760, startY: 1560, startAngle: -0.42,
  thrust: 215, turn: 2.65, brakeDamp: 1.9, driftDamp: 0.055,
  maxSpeed: 335, radius: 17, safeLandingSpeed: 92,
  fuelMax: 100, oxygenMax: 100, hullMax: 100,
  fuelPerSecond: 3.1, oxygenPerSecond: 0.34,
};

export const RANGES = { scan: 430, land: 235, dock: 215, collect: 300 };

export const PALETTE = {
  ink: '#eaf6ff', muted: '#93a9c4', faint: '#5d7392',
  panel: 'rgba(7,17,34,0.88)', panelEdge: 'rgba(110,205,255,0.42)',
  cyan: '#62dcff', teal: '#35e0c2', amber: '#ffc857', coral: '#ff7a66',
  green: '#7ee787', violet: '#b79cff', deep: '#040914',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'chart-12-worlds.best';

// The twelve worlds, west (home) to the far eastern rim. Going further pays
// more data and credits, and costs more fuel, oxygen and hull risk.
export const PLANETS = [
  { id: 'lumen', name: 'Lumen Prime', kind: 'Verdant homeworld', x: 560, y: 1620, r: 118, tier: 1,
    colors: ['#b8f2c9', '#3fae6a', '#14532d', '#ffe9a3'], sample: 'Canopy spores', resource: 'Fresh water',
    hazard: 'Pollen storms', temp: '19°C', gravity: '1.0 g', note: 'Cloud forests ring a warm shallow sea.' },
  { id: 'cinder', name: 'Cinderfall', kind: 'Volcanic forge', x: 1120, y: 980, r: 82, tier: 1,
    colors: ['#ffd9a0', '#e0642f', '#571f10', '#ffcf5c'], sample: 'Obsidian glass', resource: 'Rare metals',
    hazard: 'Ash plumes', temp: '214°C', gravity: '0.8 g', note: 'Lava rivers braid a black glass plain.' },
  { id: 'brine', name: 'Brineveil', kind: 'Ocean world', x: 1180, y: 2260, r: 96, tier: 1,
    colors: ['#c9f4ff', '#2b8fd6', '#0b3d6e', '#9ff5e2'], sample: 'Glow plankton', resource: 'Salt ice',
    hazard: 'Cyclone belts', temp: '11°C', gravity: '0.9 g', note: 'One ocean, lit at night by plankton blooms.' },
  { id: 'frost', name: 'Frostmere', kind: 'Ice world', x: 1760, y: 620, r: 88, tier: 2,
    colors: ['#ffffff', '#a8d8f0', '#3d6f9e', '#7ee7ff'], sample: 'Ancient ice core', resource: 'Fuel ice',
    hazard: 'Crevasse fields', temp: '-68°C', gravity: '0.7 g', note: 'Blue ice shelves over a buried ocean.' },
  { id: 'dune', name: 'Duneharbor', kind: 'Desert world', x: 1820, y: 1680, r: 104, tier: 2,
    colors: ['#ffe9bd', '#e0a458', '#8a5322', '#fff3d6'], sample: 'Singing sand', resource: 'Silica',
    hazard: 'Dust walls', temp: '47°C', gravity: '0.9 g', note: 'Dunes hum where the wind crosses old seabeds.' },
  { id: 'moss', name: 'Mossveil', kind: 'Jungle moon-world', x: 1900, y: 2620, r: 76, tier: 2,
    colors: ['#dcffc2', '#57b34c', '#1d4d24', '#ffd166'], sample: 'Lantern moss', resource: 'Medicinal resin',
    hazard: 'Spore fog', temp: '26°C', gravity: '0.6 g', note: 'A green haze hides rivers of slow light.', moon: true },
  { id: 'ring', name: 'Aurelia Ring', kind: 'Ringed giant', x: 2520, y: 1120, r: 132, tier: 3,
    colors: ['#fff0c9', '#e8b45a', '#8a5a1e', '#ffe9a3'], sample: 'Ring ice shards', resource: 'Helium-3',
    hazard: 'Ring debris', temp: '-121°C', gravity: '2.1 g', note: 'A gold giant wearing a river of ice.', ring: true },
  { id: 'violet', name: 'Violet Deep', kind: 'Gas giant', x: 2580, y: 2220, r: 124, tier: 3,
    colors: ['#e6d9ff', '#8a63d6', '#3b2370', '#ff9de2'], sample: 'Storm salts', resource: 'Exotic gases',
    hazard: 'Mega-storms', temp: '-96°C', gravity: '1.9 g', note: 'Violet bands turn around one white storm eye.' },
  { id: 'crystal', name: 'Crystallon', kind: 'Crystal world', x: 3220, y: 700, r: 84, tier: 3,
    colors: ['#eaffff', '#6fd6d0', '#1d5f6e', '#b79cff'], sample: 'Resonant crystal', resource: 'Optic crystal',
    hazard: 'Shard fields', temp: '-12°C', gravity: '0.8 g', note: 'Crystal spires ring like struck bells.' },
  { id: 'ember', name: 'Ember Reef', kind: 'Lava ocean', x: 3260, y: 1780, r: 92, tier: 4,
    colors: ['#ffe3b3', '#f0762e', '#5e1a08', '#ffd166'], sample: 'Magma pearls', resource: 'Geothermal ore',
    hazard: 'Eruption tides', temp: '389°C', gravity: '1.1 g', note: 'Black reefs drift on a glowing sea.' },
  { id: 'quiet', name: 'The Quiet', kind: 'Dead archive world', x: 3860, y: 2520, r: 90, tier: 4,
    colors: ['#e8ecf2', '#8d99ad', '#39445a', '#62dcff'], sample: 'Archive shard', resource: 'Old charts',
    hazard: 'Silent ruins', temp: '-31°C', gravity: '0.9 g', note: 'Empty cities keep perfect, patient rows.' },
  { id: 'aurora', name: 'Aurorath', kind: 'Aurora rim world', x: 4080, y: 980, r: 110, tier: 5,
    colors: ['#d9fff2', '#3ec6a7', '#123f5e', '#ff9de2'], sample: 'Aurora filaments', resource: 'Starlight salts',
    hazard: 'Magnetic storms', temp: '-44°C', gravity: '1.0 g', note: 'The last charted light before the dark.', ring: true, moon: true },
];

export const STATIONS = [
  { id: 'haven', name: 'Haven Dock', x: 820, y: 1320, home: true, note: 'Home port. Refuel, repair, hand in the chart.' },
  { id: 'kestrel', name: 'Kestrel Relay', x: 2140, y: 1380, note: 'Mid-route relay. Fuel, oxygen and upgrades.' },
  { id: 'farlight', name: 'Farlight Anchorage', x: 3560, y: 1320, note: 'Last dock before the rim. Full refit bay.' },
];

// Bonus sites that reward detours off the main route.
export const SITES = [
  { id: 'comet', name: 'Comet Vey', kind: 'Ice comet', x: 1480, y: 1320, r: 30, reward: 'fuel',
    note: 'Harvest comet ice for fuel.' },
  { id: 'beacon', name: 'Distress Beacon', kind: 'Stranded skiff', x: 2860, y: 1640, r: 24, reward: 'credits',
    note: 'A skiff blinks for help between the giants.' },
  { id: 'derelict', name: 'Derelict Ark', kind: 'Old colony ark', x: 3480, y: 2920, r: 38, reward: 'data',
    note: 'A silent ark still holds its star charts.' },
];

// The mission chain: each finished mission pays credits and points at the next.
export const MISSIONS = [
  { id: 'scan3', title: 'Chart 3 worlds', hint: 'Fly close and hold F to scan.', goal: 3, pay: 60, metric: 'charted' },
  { id: 'sample3', title: 'Collect 3 samples', hint: 'Slow down near a world, press E to land.', goal: 3, pay: 90, metric: 'samples' },
  { id: 'dock', title: 'Dock at Kestrel Relay', hint: 'Refuel before the long eastern run.', goal: 1, pay: 70, metric: 'dockedKestrel' },
  { id: 'sample8', title: 'Collect 8 samples', hint: 'Outer worlds pay more — watch fuel.', goal: 8, pay: 160, metric: 'samples' },
  { id: 'rim', title: 'Sample Aurorath, the rim world', hint: 'Far east, past Farlight Anchorage.', goal: 1, pay: 200, metric: 'rimSample' },
  { id: 'all12', title: 'Sample all 12 worlds', hint: 'Then bring the chart home to Haven Dock.', goal: 12, pay: 300, metric: 'samples' },
];

export const UPGRADES = [
  { id: 'tank', name: 'Long tank', desc: '+35 max fuel', cost: 120 },
  { id: 'scanner', name: 'Deep scanner', desc: '+45% scan range, faster scans', cost: 110 },
  { id: 'hull', name: 'Plated hull', desc: '+40 max hull, half asteroid damage', cost: 130 },
  { id: 'engine', name: 'Ion engine', desc: '+30% thrust, gentler fuel burn', cost: 140 },
];
