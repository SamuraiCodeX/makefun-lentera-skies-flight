// The evening's work, in order: thread the golden rings before dark,
// drop a lit lantern over the harbour, then put Kunyit down on the final
// strip. Each phase scores differently, so fuel and damage stay decisions.

import { RINGS, DROP_ZONE, RUNWAYS, SCORE } from './config.js';
import { clamp } from './rng.js';

export function createMissions() {
  return {
    phase: 'rings',           // rings -> drop -> landing -> done
    ringIndex: 0,
    ringsFlown: 0,
    lanternsLeft: 3,
    lanternsDropped: [],      // {x,y,z,vy,lit,landed}
    dropScore: 0,
    landing: null,            // {score,label} once graded
    score: 0,
    message: 'Thread the golden rings before the light goes.',
    messageUntil: 0,
  };
}

export function currentTarget(m) {
  if (m.phase === 'rings') return RINGS[m.ringIndex] || null;
  if (m.phase === 'drop') return { x: DROP_ZONE.x, y: 60, z: DROP_ZONE.z };
  if (m.phase === 'landing') {
    const rw = RUNWAYS[1];
    return { x: rw.x, y: rw.altitude, z: rw.z };
  }
  return null;
}

export function phaseTitle(m) {
  if (m.phase === 'rings') return `MISSION 1 · RING RUN ${Math.min(m.ringIndex + 1, RINGS.length)}/${RINGS.length}`;
  if (m.phase === 'drop') return `MISSION 2 · LANTERN DROP · ${m.lanternsLeft} LANTERNS`;
  if (m.phase === 'landing') return 'MISSION 3 · FINAL LANDING · PULAU LENTERA';
  return 'EVENING COMPLETE';
}

// Advance mission state. Returns event names for sound/banner feedback.
export function stepMissions(m, plane, dt, elapsed, groundHeightAt) {
  const events = [];
  if (m.phase === 'rings') {
    const ring = RINGS[m.ringIndex];
    if (ring) {
      const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (d < ring.radius) {
        const centred = 1 - d / ring.radius;
        const gained = Math.round(SCORE.ring * (0.6 + 0.4 * centred));
        m.score += gained;
        m.ringsFlown += 1;
        m.ringIndex += 1;
        events.push('ring');
        if (m.ringIndex >= RINGS.length) {
          m.phase = 'drop';
          m.message = 'All rings lit. Carry a lantern to the harbour — Space drops it.';
        } else {
          m.message = `Ring ${m.ringsFlown} clean through. +${gained}`;
        }
        m.messageUntil = elapsed + 3.4;
      }
    }
  }

  // Falling lanterns sway, glow, and score where they settle.
  for (const l of m.lanternsDropped) {
    if (l.landed) continue;
    l.vy = Math.max(l.vy - 3.2 * dt, -7);        // paper lantern, gentle fall
    l.y += l.vy * dt;
    l.x += (plane.wind * 0.6 + Math.sin(elapsed * 1.7 + l.phase) * 1.4) * dt;
    l.z += Math.cos(elapsed * 1.3 + l.phase) * 1.1 * dt;
    const ground = Math.max(groundHeightAt(l.x, l.z), 0);
    if (l.y <= ground + 2) {
      l.y = ground + 2;
      l.landed = true;
      const dist = Math.hypot(l.x - DROP_ZONE.x, l.z - DROP_ZONE.z);
      const accuracy = clamp(1 - dist / (DROP_ZONE.radius * 2.4), 0, 1);
      const gained = Math.round(SCORE.dropPerfect * accuracy * accuracy);
      if (gained > m.dropScore) {
        m.score += gained - m.dropScore;
        m.dropScore = gained;
      }
      events.push(dist < DROP_ZONE.radius ? 'drop-good' : 'drop-miss');
      m.message = dist < DROP_ZONE.radius
        ? `Lantern settles over the harbour. +${gained}`
        : 'The lantern drifts wide of the harbour lights.';
      m.messageUntil = elapsed + 3.6;
      if (m.phase === 'drop' && (dist < DROP_ZONE.radius || m.lanternsLeft <= 0)) {
        m.phase = 'landing';
        m.message = 'Harbour lit. Final strip ahead — gear G, flaps F, gentle hands.';
        m.messageUntil = elapsed + 4.2;
      }
    }
  }
  return events;
}

export function dropLantern(m, plane) {
  if (m.phase !== 'drop' || m.lanternsLeft <= 0) return false;
  m.lanternsLeft -= 1;
  m.lanternsDropped.push({
    x: plane.x, y: plane.y - 3, z: plane.z,
    vy: plane.verticalSpeed * 0.4, phase: m.lanternsDropped.length * 2.1,
    lit: true, landed: false,
  });
  return true;
}

export function finishLanding(m, plane, grade) {
  const gained = Math.round(SCORE.landing * grade.score) +
    Math.round(plane.fuel) * SCORE.fuelBonusPerPercent;
  m.landing = { ...grade, gained };
  m.score += gained;
  m.phase = 'done';
  return gained;
}
