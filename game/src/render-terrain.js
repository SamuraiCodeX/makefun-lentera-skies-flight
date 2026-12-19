// Perspective renderer: a heading-aligned ground mesh projected through a
// pinhole camera, painter-sorted far to near, with the harbour town, palm
// silhouettes, runways with edge lights, golden rings and lanterns drawn
// as world objects on top.

import { VIEW, RINGS, RUNWAYS, DROP_ZONE, ISLANDS } from './config.js';
import { terrainHeight, groundColour } from './terrain.js';
import { clamp, lerp, makeRng, cellHash } from './rng.js';

// Camera basis from heading/pitch. Chase sits behind and above the plane;
// cockpit sits at the pilot's eyes.
export function makeCamera(plane, mode) {
  const pitch = mode === 'cockpit' ? plane.pitch * 0.92 : plane.pitch * 0.45 - 0.055;
  const heading = plane.heading;
  const fwd = {
    x: Math.sin(heading) * Math.cos(pitch),
    y: Math.sin(pitch),
    z: Math.cos(heading) * Math.cos(pitch),
  };
  const right = { x: Math.cos(heading), y: 0, z: -Math.sin(heading) };
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const back = mode === 'cockpit' ? 0 : 40;
  const lift = mode === 'cockpit' ? 2.4 : 13.5;
  return {
    x: plane.x - Math.sin(heading) * back,
    y: plane.y + lift,
    z: plane.z - Math.cos(heading) * back,
    heading, pitch, fwd, right, up, mode,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 3) return null;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  return {
    x: VIEW.width / 2 + (cx / cz) * VIEW.focal,
    y: VIEW.height / 2 - (cy / cz) * VIEW.focal,
    depth: cz,
    scale: VIEW.focal / cz,
  };
}

const ROWS = 54, COLS = 66;

export function drawTerrain(ctx, cam, dusk) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  // Grid points in heading space: rows recede exponentially, columns fan out.
  const grid = [];
  for (let r = 0; r <= ROWS; r++) {
    const dist = 26 * Math.pow(1.115, r);            // 26 m … ~8.6 km
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const lateral = (c / COLS - 0.5) * 2 * dist * 1.55;
      const wx = cam.x + sinH * dist + cosH * lateral;
      const wz = cam.z + cosH * dist - sinH * lateral;
      const h = terrainHeight(wx, wz);
      row.push({ wx, wz, h, p: project(cam, wx, Math.max(h, 0), wz) });
    }
    grid.push(row);
  }
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const hAvg = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(a.h - d.h) / 90 + Math.abs(b.h - e.h) / 90;
      // Distance haze melts far ground into the horizon colour.
      ctx.fillStyle = groundColour((a.wx + d.wx) / 2, (a.wz + d.wz) / 2, hAvg, slope, dusk);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.2; ctx.stroke();
      if (r > 34) { // haze veil on the far field
        ctx.fillStyle = `rgba(250,178,128,${(r - 34) / ROWS * 0.5})`;
        ctx.fill();
      }
    }
  }
  drawPalms(ctx, cam);
  drawHarbourTown(ctx, cam, dusk);
  for (const rw of RUNWAYS) drawRunway(ctx, cam, rw, dusk);
}

// Palm silhouettes sprinkled on low shoreline cells near the camera.
function drawPalms(ctx, cam) {
  const cell = 130;
  const cx0 = Math.floor(cam.x / cell), cz0 = Math.floor(cam.z / cell);
  ctx.strokeStyle = 'rgba(24,64,38,0.9)';
  ctx.lineCap = 'round';
  for (let iz = cz0 - 9; iz <= cz0 + 14; iz++) {
    for (let ix = cx0 - 11; ix <= cx0 + 11; ix++) {
      const roll = cellHash(ix, iz, 77);
      if (roll < 0.62) continue;
      const wx = ix * cell + roll * 90, wz = iz * cell + cellHash(ix, iz, 78) * 90;
      const h = terrainHeight(wx, wz);
      if (h < 3 || h > 46) continue;
      const base = project(cam, wx, h, wz);
      const top = project(cam, wx + 3, h + 15, wz);
      if (!base || !top || base.depth > 2400) continue;
      const s = base.scale;
      ctx.lineWidth = Math.max(1, 0.55 * s);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      ctx.lineWidth = Math.max(1, 0.4 * s);
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2 + roll * 3;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.quadraticCurveTo(
          top.x + Math.cos(ang) * 7 * s, top.y - 3.4 * s,
          top.x + Math.cos(ang) * 11 * s, top.y + 2.6 * s);
        ctx.stroke();
      }
    }
  }
}

// Harbour town: warm-windowed houses, a jetty and moored boats.
const TOWN = (() => {
  const rng = makeRng(20261219);
  const houses = [];
  for (let i = 0; i < 64; i++) {
    const ang = rng() * Math.PI * 2, rad = 60 + rng() * 330;
    houses.push({
      x: DROP_ZONE.x + Math.cos(ang) * rad,
      z: DROP_ZONE.z + Math.sin(ang) * rad * 0.8,
      w: 16 + rng() * 20, h: 11 + rng() * 17,
      hue: rng(),
    });
  }
  return houses;
})();

function drawHarbourTown(ctx, cam, dusk) {
  const sorted = TOWN
    .map((h) => ({ h, p: project(cam, h.x, terrainHeight(h.x, h.z), h.z) }))
    .filter((o) => o.p && o.p.depth < 5200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { h, p } of sorted) {
    const ground = terrainHeight(h.x, h.z);
    if (ground < 2) continue;
    const w = h.w * p.scale, tall = h.h * p.scale;
    if (w < 1.2) continue;
    const wall = h.hue > 0.6 ? '#e8dcc8' : h.hue > 0.3 ? '#d9b48f' : '#c9d4d8';
    ctx.fillStyle = wall;
    ctx.fillRect(p.x - w / 2, p.y - tall, w, tall);
    ctx.fillStyle = h.hue > 0.5 ? '#9c4a34' : '#6e4a3a';   // tiled roof
    ctx.beginPath();
    ctx.moveTo(p.x - w * 0.62, p.y - tall);
    ctx.lineTo(p.x, p.y - tall - w * 0.34);
    ctx.lineTo(p.x + w * 0.62, p.y - tall);
    ctx.closePath(); ctx.fill();
    // Lit windows multiply as dusk falls.
    ctx.fillStyle = `rgba(255,196,92,${0.45 + dusk * 0.55})`;
    const cols = Math.max(1, Math.floor(w / 9));
    for (let i = 0; i < cols; i++) {
      if (cellHash(i, Math.floor(h.x), 3) < 0.35) continue;
      ctx.fillRect(p.x - w / 2 + 3 + i * 9, p.y - tall * 0.62, 3.6, 4.6);
    }
  }
  // Drop-zone beacon ring of lanterns on the ground.
  ctx.strokeStyle = 'rgba(255,196,92,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const x = DROP_ZONE.x + Math.cos(a) * DROP_ZONE.radius;
    const z = DROP_ZONE.z + Math.sin(a) * DROP_ZONE.radius;
    const p = project(cam, x, Math.max(terrainHeight(x, z), 1) + 3, z);
    if (!p) continue;
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}

function drawRunway(ctx, cam, rw, dusk) {
  const sinH = Math.sin(rw.heading), cosH = Math.cos(rw.heading);
  const corner = (along, across, lift = 0) => project(
    cam,
    rw.x + sinH * along + cosH * across,
    rw.altitude + lift,
    rw.z + cosH * along - sinH * across,
  );
  const hl = rw.length / 2, hw = rw.width / 2;
  const pts = [corner(-hl, -hw), corner(-hl, hw), corner(hl, hw), corner(hl, -hw)];
  if (pts.some((p) => !p)) return;
  ctx.fillStyle = '#3d4148';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Centreline dashes and threshold bars.
  ctx.fillStyle = 'rgba(245,242,230,0.92)';
  for (let a = -hl + 40; a < hl - 30; a += 74) {
    const p1 = corner(a, -2.2), p2 = corner(a, 2.2), p3 = corner(a + 38, 2.2), p4 = corner(a + 38, -2.2);
    if (!p1 || !p2 || !p3 || !p4) continue;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights glow harder as the evening deepens.
  for (let a = -hl; a <= hl; a += 62) {
    for (const side of [-hw - 3, hw + 3]) {
      const p = corner(a, side, 2.5);
      if (!p) continue;
      const r = clamp(2.6 * p.scale, 1.1, 7);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
      glow.addColorStop(0, `rgba(255,220,150,${0.55 + dusk * 0.45})`);
      glow.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI-style approach lights at the near threshold.
  for (let i = 0; i < 4; i++) {
    const p = corner(-hl - 16, -hw - 14 - i * 9, 3);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5a4a' : '#f4f6f0';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.scale, 1.4, 6), 0, Math.PI * 2); ctx.fill();
  }
}

// Golden rings: torus of projected points with lantern bulbs around it.
export function drawRings(ctx, cam, missions, elapsed) {
  RINGS.forEach((ring, idx) => {
    const done = idx < missions.ringIndex;
    const active = missions.phase === 'rings' && idx === missions.ringIndex;
    if (done) return;
    const pts = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const localX = Math.cos(a) * ring.radius;
      const localY = Math.sin(a) * ring.radius;
      const wx = ring.x + Math.cos(ring.heading) * localX;
      const wz = ring.z - Math.sin(ring.heading) * localX;
      pts.push(project(cam, wx, ring.y + localY, wz));
    }
    if (pts.some((p) => !p)) return;
    const depth = pts[0].depth;
    const pulse = active ? 0.75 + Math.sin(elapsed * 4) * 0.25 : 0.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255,170,40,${0.35 * pulse})`;
    ctx.lineWidth = clamp(900 / depth, 3, 26);
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = active ? '#ffd24a' : 'rgba(255,205,90,0.55)';
    ctx.lineWidth = clamp(430 / depth, 1.6, 13);
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    // Lantern bulbs strung around the rim.
    for (let i = 0; i < 12; i++) {
      const p = pts[Math.floor(i * 44 / 12)];
      const r = clamp(340 / depth, 1.4, 9);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
      glow.addColorStop(0, 'rgba(255,224,150,0.95)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    }
  });
}

// Dropped lanterns, falling or settled and glowing.
export function drawLanterns(ctx, cam, missions, elapsed) {
  for (const l of missions.lanternsDropped) {
    const p = project(cam, l.x, l.y, l.z);
    if (!p) continue;
    const r = clamp(520 / p.depth, 2, 15);
    const flicker = 0.85 + Math.sin(elapsed * 9 + l.phase * 7) * 0.15;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.4);
    glow.addColorStop(0, `rgba(255,214,130,${0.85 * flicker})`);
    glow.addColorStop(1, 'rgba(255,170,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.72, r, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(146,84,32,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

// Soft shadow blob under the plane so height above ground stays readable.
export function drawPlaneShadow(ctx, cam, plane) {
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const p = project(cam, plane.x, ground + 1, plane.z);
  if (!p) return;
  const heightAbove = plane.y - ground;
  const alpha = clamp(0.42 - heightAbove / 1400, 0.05, 0.42);
  const w = clamp(16 * p.scale, 8, 190);
  ctx.fillStyle = `rgba(10,26,34,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
}

export { lerp };
