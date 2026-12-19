// Flight model for "Kunyit", a small propeller plane: throttle against
// drag, lift that fades into a stall, banked turns, crosswind, fuel burn,
// and damage from hard arrivals. Arcade-honest, readable at every speed.

import { PLANE, RUNWAYS } from './config.js';
import { clamp, lerp } from './rng.js';
import { terrainHeight } from './terrain.js';

export function createPlane(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: 0, roll: 0,
    speed: start.speed, throttle: PLANE.cruiseThrottle,
    verticalSpeed: 0, flaps: false, gear: false,
    fuel: 100, damage: 0, stalled: false, onGround: false,
    propAngle: 0, wind: 0,
  };
}

// One fixed step. controls: {pitch, roll, rudder, throttleDelta} in -1..1.
// Returns events: 'stall' | 'terrain-hit' | 'water-hit' | 'landed' etc.
export function stepPlane(p, controls, dt, elapsed) {
  const events = [];
  // Crosswind breathes slowly so headings need small corrections.
  p.wind = Math.sin(elapsed * 0.11) * 3.2 + Math.sin(elapsed * 0.031 + 2) * 2.1;

  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);
  p.fuel = Math.max(0, p.fuel - PLANE.fuelBurnPerSecond * p.throttle * dt * 0.16);

  // Attitude chases the stick; authority grows with airspeed.
  const authority = clamp(p.speed / 40, 0.35, 1.15);
  const targetRoll = controls.roll * PLANE.maxRoll;
  p.roll = lerp(p.roll, targetRoll, 1 - Math.exp(-dt * 3.4 * authority));
  const targetPitch = controls.pitch * PLANE.maxPitch;
  p.pitch = lerp(p.pitch, targetPitch, 1 - Math.exp(-dt * 2.6 * authority));

  // Lift and stall: slow flight sags, then the nose drops on its own.
  const liftSpeed = PLANE.stallSpeed - (p.flaps ? 5 : 0);
  p.stalled = p.speed < liftSpeed && !p.onGround;
  if (p.stalled) {
    p.pitch = lerp(p.pitch, -0.34, dt * 1.6);
    events.push('stall');
  }

  // Speed: engine thrust versus drag (flaps and gear cost real knots),
  // gravity trades height for speed in a dive and bleeds it in a climb.
  const drag = 0.00042 * p.speed * p.speed * (1 + (p.flaps ? 0.55 : 0) + (p.gear ? 0.35 : 0));
  const thrust = p.throttle * 9.5 * (p.fuel > 0 ? 1 : 0);
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 7.5) * dt, 0, 92);

  // Banked turn plus a little rudder; turn rate fades when slow.
  const turnRate = Math.tan(p.roll) * 9.81 / Math.max(p.speed, 18) + controls.rudder * 0.14;
  p.heading += turnRate * dt;

  const climb = Math.sin(p.pitch) * p.speed * (p.stalled ? 0.35 : 1);
  const sink = p.stalled ? (liftSpeed - p.speed) * 0.55 : 0;
  p.verticalSpeed = climb - sink;
  p.y += p.verticalSpeed * dt;
  const groundSpeed = Math.cos(p.pitch) * p.speed;
  p.x += (Math.sin(p.heading) * groundSpeed + p.wind * 0.35) * dt;
  p.z += Math.cos(p.heading) * groundSpeed * dt;
  p.propAngle += dt * (6 + p.throttle * 55);

  // Ground contact: runway, terrain, or sea, each judged differently.
  const ground = terrainHeight(p.x, p.z);
  const floorY = Math.max(ground, 0) + 2.2;
  p.onGround = false;
  if (p.y <= floorY) {
    p.y = floorY;
    const runway = runwayUnder(p);
    if (ground <= 0.5) {
      events.push('water-hit');
      p.damage = 100;
    } else if (runway && p.gear && Math.abs(p.roll) < 0.22) {
      const sinkRate = -p.verticalSpeed;
      if (sinkRate > 7.5) { p.damage = Math.min(100, p.damage + 55); events.push('hard-landing'); }
      else events.push('landed');
      p.onGround = true;
      p.pitch = lerp(p.pitch, 0, dt * 6);
      p.speed = Math.max(0, p.speed - dt * (p.throttle > 0.4 ? -2 : 9));
    } else if (p.verticalSpeed < -4 || Math.abs(p.roll) > 0.5 || !p.gear) {
      events.push('terrain-hit');
      p.damage = Math.min(100, p.damage + 70);
      p.onGround = true;
      p.speed = Math.max(0, p.speed - dt * 26);
    } else {
      p.onGround = true;
      p.speed = Math.max(0, p.speed - dt * 14);
      events.push('rough-landing');
    }
  }
  return events;
}

export function runwayUnder(p) {
  for (const rw of RUNWAYS) {
    const dx = p.x - rw.x, dz = p.z - rw.z;
    const along = dz * Math.cos(rw.heading) - dx * Math.sin(rw.heading);
    const across = dx * Math.cos(rw.heading) + dz * Math.sin(rw.heading);
    if (Math.abs(along) < rw.length / 2 && Math.abs(across) < rw.width / 2 &&
        Math.abs(p.y - rw.altitude) < 26) return rw;
  }
  return null;
}

// Landing grade from sink rate, centreline offset and speed discipline.
export function gradeLanding(p, runway) {
  const across = Math.abs(p.x - runway.x);
  const sink = Math.max(0, -p.verticalSpeed);
  const score = clamp(1 - sink / 8 - across / 90 - Math.max(0, p.speed - 34) / 60, 0.08, 1);
  const label = score > 0.82 ? 'Butter-smooth' : score > 0.6 ? 'Firm and safe'
    : score > 0.38 ? 'Bouncy, but down' : 'Any landing you walk away from…';
  return { score, label, across, sink };
}

export const knots = (ms) => ms * 1.94384;
export const feet = (m) => m * 3.28084;
export const headingDeg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
