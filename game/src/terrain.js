// Archipelago heightmap: overlapping island cones with ridged noise,
// a volcano crater, flattened runway shelves, and biome colouring.

import { ISLANDS, RUNWAYS } from './config.js';
import { clamp, lerp, smoothstep, cellHash } from './rng.js';

// Cheap value noise from the cell hash, two octaves.
function noise(x, z, scale) {
  const ix = Math.floor(x / scale), iz = Math.floor(z / scale);
  const fx = x / scale - ix, fz = z / scale - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = cellHash(ix, iz, 7), b = cellHash(ix + 1, iz, 7);
  const c = cellHash(ix, iz + 1, 7), d = cellHash(ix + 1, iz + 1, 7);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}

export function islandAt(x, z) {
  let best = null, bestD = Infinity;
  for (const isl of ISLANDS) {
    const d = Math.hypot(x - isl.x, z - isl.z) / isl.r;
    if (d < bestD) { bestD = d; best = isl; }
  }
  return { island: best, t: bestD };
}

export function terrainHeight(x, z) {
  let h = -14; // seabed
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.hypot(dx, dz) / isl.r;
    if (d > 1.45) continue;
    // Cone with a soft shoulder; volcanoes get a crater dip at the top.
    let shape = Math.pow(clamp(1 - d, 0, 1), 1.35);
    if (isl.kind === 'volcano') shape *= 0.82 + 0.35 * smoothstep(0.02, 0.22, d);
    const ridge = 0.72 + 0.55 * noise(x + isl.x, z - isl.z, 260) + 0.22 * noise(x, z, 90);
    const shelf = isl.peak * shape * ridge;
    // Beach shelf: lift the shoreline so sand reads as a ring.
    const beach = 6 * smoothstep(1.12, 0.92, d);
    h = Math.max(h, shelf - 10 + beach);
  }
  // Flatten shelves under the runways so strips sit on honest ground.
  for (const rw of RUNWAYS) {
    const dx = x - rw.x, dz = z - rw.z;
    const along = Math.abs(dz), across = Math.abs(dx);
    const t = smoothstep(rw.length * 0.72, rw.length * 0.52, along) *
              smoothstep(rw.width * 3.4, rw.width * 1.15, across);
    if (t > 0) h = lerp(h, rw.altitude - 1.5, t);
  }
  return h;
}

// Biome colour for a ground quad. dusk 0..1 warms and darkens everything.
export function groundColour(x, z, h, slope, dusk) {
  const { island } = islandAt(x, z);
  let r, g, b;
  if (h < 1.2) {                       // sea, deep to turquoise at shore
    const shore = smoothstep(-16, 1.2, h);
    r = lerp(10, 26, shore); g = lerp(62, 138, shore); b = lerp(104, 158, shore);
    const sparkle = cellHash(Math.floor(x / 46), Math.floor(z / 46), 31);
    if (sparkle > 0.93) { r += 46; g += 40; b += 20; }   // sun glitter
  } else if (h < 7) {                  // wet sand then dry sand
    const t = smoothstep(1.2, 7, h);
    r = lerp(214, 240, t); g = lerp(186, 214, t); b = lerp(140, 160, t);
  } else if (island && island.kind === 'volcano' && h > 300) {
    const t = smoothstep(300, 620, h); // ash slopes to a dark crater rim
    r = lerp(96, 52, t); g = lerp(78, 46, t); b = lerp(66, 44, t);
    if (h > 540 && cellHash(Math.floor(x / 60), Math.floor(z / 60), 5) > 0.8) {
      r = 232; g = 96; b = 36;         // ember vents
    }
  } else if (h > 360) {                // high jungle to misty rock
    const t = smoothstep(360, 640, h);
    r = lerp(52, 118, t); g = lerp(96, 112, t); b = lerp(58, 104, t);
  } else {
    // Lowland jungle; terrace bands stripe the farmed slopes.
    const band = Math.floor(h / 26) % 2 === 0;
    const terraced = island && island.kind === 'terraces' && h > 60 && h < 300;
    if (terraced && band) { r = 78; g = 152; b = 70; }        // rice paddy
    else if (terraced) { r = 58; g = 132; b = 62; }           // bund shadow
    else { r = 44; g = 118; b = 58; }
    const vary = cellHash(Math.floor(x / 120), Math.floor(z / 120), 13) * 13 - 6.5;
    r += vary; g += vary; b += vary * 0.6;
  }
  // Slope shading plus golden-hour grade.
  const shade = clamp(1 - slope * 0.55, 0.55, 1.12);
  r *= shade; g *= shade; b *= shade;
  r = lerp(r, r * 0.62 + 38, dusk);
  g = lerp(g, g * 0.5 + 16, dusk);
  b = lerp(b, b * 0.72 + 30, dusk);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
