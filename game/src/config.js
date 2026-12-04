// STARWARD — Survey of the Virellan Reach: every tuned number and every place.
// One file holds the fiction's facts so the rest of the game never hard-codes them:
// the size of the Reach, the ship's limits, the six survey targets and what each
// discovery gives back, the ore fields, the fuel depots and the win condition.
export const STEP = 1 / 60;
export const WORLD = {
  width: 3600,
  height: 2600,
  // A full survey run is meant to take about six to nine minutes of careful flying.
  startFuel: 100,
  maxFuel: 100,
  maxHull: 100,
  oreGoal: 40,
  thrustAccel: 170,
  turnSpeed: 3.4,
  brakeAccel: 220,
  maxSpeed: 330,
  drag: 0.10,
  thrustFuelPerSecond: 1.35,
  brakeFuelPerSecond: 0.5,
  scanRangeExtra: 150,
  scanSeconds: 1.6,
  dockRange: 78,
  dockSpeed: 70,
  oreCollectRange: 46,
  gravityRadius: 2.6,
  gravityPull: 26,
};

// Haven Station, the one safe harbour in the Reach. Dock here slow to refuel.
export const HAVEN = { x: 500, y: 1300, radius: 46, name: 'Haven Station' };

// The six survey targets. `bonus` is what a finished survey hands the pilot:
// each one changes what the next leg of the trip can be.
export const PLANETS = [
  {
    id: 'virella', name: 'Virella', kind: 'Temperate World',
    x: 1080, y: 760, radius: 74,
    color: '#4fae5f', dark: '#2c6e3a', accent: '#8fe08a',
    blurb: 'Meadows under a thin blue sky. First light on a new shore.',
    bonus: { kind: 'ore', amount: 10, text: 'Surface cache found: +10 ore stowed.' },
  },
  {
    id: 'kethra', name: 'Kethra', kind: 'Desert World',
    x: 2050, y: 620, radius: 62,
    color: '#d99a3d', dark: '#8a5a1d', accent: '#f2c979',
    blurb: 'Dune seas and a dead riverbed that still remembers water.',
    bonus: { kind: 'beacon', amount: 0, text: 'Old beacon triangulated: nearest unsurveyed world marked.' },
  },
  {
    id: 'nyxara', name: 'Nyxara', kind: 'Ice World',
    x: 2900, y: 1080, radius: 66,
    color: '#a8d4e8', dark: '#5d8aa5', accent: '#e8f6ff',
    blurb: 'Glaciers over a black ocean. The ice sings when the wind moves.',
    bonus: { kind: 'fuel', amount: 25, text: 'Ice cracked for reaction mass: +25 fuel.' },
  },
  {
    id: 'brumal', name: 'Brumal', kind: 'Gas Giant',
    x: 2450, y: 1980, radius: 118,
    color: '#c98a5e', dark: '#7a4a2c', accent: '#e8b48a',
    blurb: 'Bands of storm a thousand kilometres wide. Beautiful. Hungry.',
    bonus: { kind: 'ore', amount: 15, text: 'Storm-mined gas pockets: +15 ore refined.' },
  },
  {
    id: 'ossuary', name: 'Ossuary', kind: 'Rocky World',
    x: 1350, y: 2050, radius: 58,
    color: '#9a6a5e', dark: '#5e3a34', accent: '#d8a89a',
    blurb: 'A shattered moon still falling, piece by piece, around it.',
    bonus: { kind: 'orefield', amount: 0, text: 'Ore field mapped: fresh asteroids drift in nearby.' },
  },
  {
    id: 'thalos', name: 'Thalos', kind: 'Volcanic World',
    x: 3150, y: 1950, radius: 70,
    color: '#c0392b', dark: '#6e1a12', accent: '#ff9a6a',
    blurb: 'Lava rivers under a sulphur sky. The ground itself is awake.',
    bonus: { kind: 'flare', amount: 0, text: 'Solar flare warning: thrust costs double for 30 s. Fly gentle.' },
  },
];

// Derelict fuel tankers, each good for one +30 fuel top-up when the ship drifts close.
export const DEPOTS = [
  { id: 'depot-a', name: 'Tanker Kestrel', x: 1650, y: 1350, radius: 26 },
  { id: 'depot-b', name: 'Tanker Meridian', x: 2650, y: 1500, radius: 26 },
  { id: 'depot-c', name: 'Tanker Solace', x: 900, y: 1750, radius: 26 },
];

// Ore asteroids seeded at the start of a run (more arrive when Ossuary is surveyed).
export const ORE_SEEDS = [
  { x: 900, y: 1000 }, { x: 1300, y: 1150 }, { x: 1750, y: 900 },
  { x: 2300, y: 950 }, { x: 2700, y: 800 }, { x: 3100, y: 1400 },
  { x: 2900, y: 1750 }, { x: 2000, y: 1650 }, { x: 1500, y: 1800 },
  { x: 1050, y: 1550 }, { x: 2400, y: 1250 }, { x: 3200, y: 1600 },
];

export const SHIP_START = { x: HAVEN.x + 120, y: HAVEN.y + 40, angle: -Math.PI / 2 };

export const LOG_CAP = 60;
export const BEST_KEY = 'starward-best-time-v1';
