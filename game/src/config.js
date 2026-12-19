// Lentera Skies — shared tuning and the archipelago layout.
// World axes: x = east, z = north, y = altitude, all in metres.
// Heading 0 points north (+z) and grows clockwise seen from above.

export const VIEW = { width: 1280, height: 720, focal: 820 };

export const PLANE = {
  maxSpeed: 72,          // m/s at full throttle, clean
  stallSpeed: 24,        // m/s, below this lift fades and the nose drops
  cruiseThrottle: 0.72,
  fuelBurnPerSecond: 0.55, // percent at full throttle
  maxRoll: 1.05,         // radians of bank
  maxPitch: 0.52,
};

// Islands: centre, radius, peak height, character. The renderer colours by
// height and character; the heightmap in terrain.js shapes them.
export const ISLANDS = [
  { x: 0,     z: -700,  r: 1050, peak: 130, kind: 'home' },
  { x: -1150, z: 1250,  r: 900,  peak: 330, kind: 'terraces' },
  { x: 1250,  z: 2100,  r: 850,  peak: 210, kind: 'terraces' },
  { x: -500,  z: 3300,  r: 1100, peak: 680, kind: 'volcano' },
  { x: 1450,  z: 4300,  r: 950,  peak: 190, kind: 'harbor' },
  { x: -1350, z: 5100,  r: 800,  peak: 260, kind: 'terraces' },
  { x: 350,   z: 6400,  r: 1150, peak: 150, kind: 'final' },
  { x: -2400, z: 2600,  r: 900,  peak: 300, kind: 'terraces' },
  { x: 2600,  z: 600,   r: 1000, peak: 240, kind: 'terraces' },
  { x: 2400,  z: 6100,  r: 900,  peak: 380, kind: 'volcano' },
];

// Golden rings for mission one, flown in order, each facing the approach.
export const RINGS = [
  { x: 0,    y: 300, z: 650,  heading: 0,    radius: 55 },
  { x: -650, y: 380, z: 1850, heading: -0.35, radius: 55 },
  { x: 250,  y: 430, z: 2950, heading: 0.45, radius: 58 },
  { x: 950,  y: 360, z: 3950, heading: 0.35, radius: 55 },
  { x: 500,  y: 330, z: 5250, heading: -0.2, radius: 60 },
];

// Lantern drop zone on the harbour island (mission two).
export const DROP_ZONE = { x: 1450, z: 4300, radius: 170 };

// Runways: home strip behind the start, final strip for mission three.
export const RUNWAYS = [
  { x: 0,   z: -700,  heading: 0, length: 760, width: 64, altitude: 22, name: 'Pantai Awal' },
  { x: 350, z: 6400,  heading: 0, length: 820, width: 68, altitude: 24, name: 'Pulau Lentera' },
];

export const START = { x: 0, y: 330, z: -250, heading: 0, speed: 46 };

export const SCORE = { ring: 1000, dropPerfect: 1500, landing: 2000, fuelBonusPerPercent: 12 };
