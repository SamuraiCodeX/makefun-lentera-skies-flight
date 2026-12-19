// Screenshot presets: ?shot=chase|cockpit|bank|landing&seed=1 places the
// real game in a representative flying state — same physics, same renderer,
// autopilot-steady attitudes — so captures show the game as it plays.

export const SHOT_NAMES = ['chase', 'cockpit', 'bank', 'landing'];

export function applyShot(state, name) {
  const p = state.plane, m = state.missions;
  state.screen = 'flying';
  state.elapsed = 42;
  if (name === 'chase') {
    // Cover: big aeroplane, first golden ring dead ahead, islands either side.
    Object.assign(p, {
      x: -105, y: 264, z: 280, heading: 0.14, pitch: 0.05, roll: -0.14,
      speed: 49, throttle: 0.78, verticalSpeed: 1.4, gear: false, flaps: false,
      fuel: 86, damage: 0,
    });
    state.camera = 'chase';
    state.dusk = 0.18;
    m.phase = 'rings'; m.ringIndex = 0; m.score = 0;
    m.message = 'Thread the golden rings before the light goes.';
    m.messageUntil = state.elapsed + 30;
  } else if (name === 'cockpit') {
    // Instruments lit, home runway filling the windshield on short final.
    Object.assign(p, {
      x: 352, y: 152, z: 5500, heading: 0.01, pitch: -0.045, roll: 0.03,
      speed: 33, throttle: 0.34, verticalSpeed: -2.6, gear: true, flaps: true,
      fuel: 64, damage: 0,
    });
    state.camera = 'cockpit';
    state.dusk = 0.30;
    m.phase = 'landing'; m.ringIndex = 5; m.ringsFlown = 5; m.score = 6420;
    m.message = 'Final strip ahead — gear down, flaps set, gentle hands.';
    m.messageUntil = state.elapsed + 30;
  } else if (name === 'bank') {
    // Banking turn over the harbour coast toward the next ring.
    Object.assign(p, {
      x: 700, y: 398, z: 3320, heading: 0.34, pitch: 0.05, roll: 0.60,
      speed: 52, throttle: 0.82, verticalSpeed: 2.2, gear: false, flaps: false,
      fuel: 71, damage: 6,
    });
    state.camera = 'chase';
    state.dusk = 0.42;
    m.phase = 'rings'; m.ringIndex = 3; m.ringsFlown = 3; m.score = 3180;
    m.message = 'Ring 3 clean through. Harbour coast below, next ring ahead.';
    m.messageUntil = state.elapsed + 30;
  } else if (name === 'landing') {
    // Dusk final approach: runway lights, gear and flaps, score on the board.
    Object.assign(p, {
      x: 135, y: 268, z: 5480, heading: 0.20, pitch: -0.07, roll: 0.10,
      speed: 31, throttle: 0.30, verticalSpeed: -2.4, gear: true, flaps: true,
      fuel: 38, damage: 8,
    });
    state.camera = 'chase';
    state.dusk = 0.86;
    m.phase = 'landing'; m.ringIndex = 5; m.ringsFlown = 5; m.score = 7980;
    m.message = 'Pulau Lentera final — runway lights on, bring her home.';
    m.messageUntil = state.elapsed + 30;
  }
  return state;
}
