// Lentera Skies — Ring Run over the Archipelago.
// Main loop and screens: title briefing, flying, pause, help, results.
// Wiring only; flight, missions, rendering and sound live in their modules.

import { VIEW, START } from './config.js';
import { createPlane, stepPlane, runwayUnder, gradeLanding } from './physics.js';
import { createMissions, stepMissions, dropLantern, finishLanding } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawSky } from './render-sky.js';
import {
  makeCamera, drawTerrain, drawRings, drawLanterns, drawPlaneShadow,
} from './render-terrain.js';
import { drawChasePlane } from './render-plane.js';
import { drawCockpit } from './render-cockpit.js';
import { drawHud } from './hud.js';
import { applyShot, SHOT_NAMES } from './shots.js';
import { terrainHeight } from './terrain.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);

function freshState() {
  return {
    screen: 'title',           // title | flying | paused | help | results | crashed
    plane: createPlane(START),
    missions: createMissions(),
    camera: 'chase',
    elapsed: 0,
    dusk: 0.12,                // golden hour deepens as the evening runs
    seed,
    crashReason: '',
    stallBeepAt: 0,
  };
}

let state = freshState();
const input = createInput(canvas);
const audio = createAudio();

const shot = params.get('shot');
if (shot && SHOT_NAMES.includes(shot)) {
  state = applyShot(freshState(), shot);
}

function reset() {
  const keepCamera = state.camera;
  state = freshState();
  state.camera = keepCamera;
  state.screen = 'flying';
  state.missions.messageUntil = 5;
}

function handleActions(actions) {
  for (const action of actions) {
    if (action === 'confirm') audio.unlock();
    if (state.screen === 'title' && (action === 'confirm')) { reset(); continue; }
    if ((state.screen === 'results' || state.screen === 'crashed') && action === 'confirm') {
      state = freshState();
      continue;
    }
    if (action === 'help') {
      state.screen = state.screen === 'help' ? 'flying' : 'help';
      continue;
    }
    if (action === 'pause' && (state.screen === 'flying' || state.screen === 'paused')) {
      state.screen = state.screen === 'flying' ? 'paused' : 'flying';
      continue;
    }
    if (action === 'restart') { reset(); continue; }
    if (action === 'mute') { audio.toggleMute(); continue; }
    if (state.screen !== 'flying') continue;
    const p = state.plane;
    if (action === 'flaps') p.flaps = !p.flaps;
    if (action === 'gear') p.gear = !p.gear;
    if (action === 'camera') state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    if (action === 'throttle-up') p.throttle = clamp(p.throttle + 0.08, 0, 1);
    if (action === 'throttle-down') p.throttle = clamp(p.throttle - 0.08, 0, 1);
    if (action === 'drop' && dropLantern(state.missions, p)) audio.drop();
  }
}

function step(dt) {
  state.elapsed += dt;
  // The evening runs about six minutes from gold to near-dark.
  if (!shot) state.dusk = clamp(0.12 + state.elapsed / 420, 0.12, 0.95);
  const controls = input.controls();
  const events = stepPlane(state.plane, controls, dt, state.elapsed);
  const missionEvents = stepMissions(
    state.missions, state.plane, dt, state.elapsed, terrainHeight);

  for (const e of missionEvents) {
    if (e === 'ring') audio.ring();
    if (e === 'drop-good') audio.drop();
  }
  const p = state.plane;
  if (events.includes('stall') && state.elapsed - state.stallBeepAt > 0.9) {
    state.stallBeepAt = state.elapsed;
    audio.stall();
  }
  if (events.includes('water-hit')) {
    state.screen = 'crashed';
    state.crashReason = 'Kunyit ditched in the strait. The lanterns bobbed away unlit.';
    audio.thud(true);
  } else if (events.includes('terrain-hit') || p.damage >= 100) {
    state.screen = 'crashed';
    state.crashReason = 'The hillside arrived faster than the runway did.';
    audio.thud(true);
  } else if (events.includes('hard-landing')) {
    audio.thud(true);
    state.missions.message = 'That arrival rattled every rivet. Airframe damaged.';
    state.missions.messageUntil = state.elapsed + 3.5;
  } else if (events.includes('landed') || events.includes('rough-landing')) {
    audio.thud(false);
    const runway = runwayUnder(p);
    if (state.missions.phase === 'landing' && runway && p.speed < 16) {
      const grade = gradeLanding(p, runway);
      finishLanding(state.missions, p, grade);
      state.screen = 'results';
      audio.fanfare();
    }
  }
  audio.engine(p.throttle, p.speed, state.screen === 'flying');
}

function render() {
  const { plane, missions, camera, dusk, elapsed } = state;
  // Title screen flies a slow scenic orbit behind the briefing card.
  const viewPlane = state.screen === 'title'
    ? { ...plane, heading: Math.sin(elapsed * 0.05) * 0.4, roll: Math.sin(elapsed * 0.05) * 0.18 }
    : plane;
  const cam = makeCamera(viewPlane, camera);
  drawSky(ctx, VIEW.width, VIEW.height, cam, dusk, elapsed);
  drawTerrain(ctx, cam, dusk);
  drawRings(ctx, cam, missions, elapsed);
  drawLanterns(ctx, cam, missions, elapsed);
  if (camera === 'chase') {
    drawPlaneShadow(ctx, cam, viewPlane);
    drawChasePlane(ctx, VIEW.width, VIEW.height, viewPlane, elapsed);
  } else {
    drawCockpit(ctx, VIEW.width, VIEW.height, plane, elapsed);
  }
  if (state.screen !== 'title') drawHud(ctx, VIEW.width, VIEW.height, state);
  if (state.screen === 'title') drawTitle();
  if (state.screen === 'paused') overlay('PAUSED', 'P to resume · R to restart the evening');
  if (state.screen === 'help') drawHelp();
  if (state.screen === 'results') drawResults();
  if (state.screen === 'crashed') drawCrashed();
}

function panel(x, y, w, h) {
  ctx.fillStyle = 'rgba(14,22,30,0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,74,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle() {
  const W = VIEW.width, H = VIEW.height;
  panel(W / 2 - 430, 86, 860, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 64px Georgia, serif';
  ctx.fillText('LENTERA SKIES', W / 2, 176);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillText('Ring Run over the Archipelago', W / 2, 212);
  ctx.font = '400 18.5px system-ui, sans-serif';
  const lines = [
    'Golden hour over a tropical archipelago, and every island',
    'wants its lantern lit before dark. You fly Kunyit, a small',
    'turmeric-yellow propeller plane, on the evening round:',
    '',
    '1 · Thread five golden rings over coast and volcano',
    '2 · Drop a lit lantern over the harbour town',
    '3 · Land on the Pulau Lentera strip before the light dies',
    '',
    'Mind the stall, the crosswind, your fuel — and the hills.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 262 + i * 27));
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to fly', W / 2, 262 + lines.length * 27 + 22);
  ctx.fillStyle = 'rgba(244,248,250,0.75)';
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillText('W/S throttle · arrow keys stick · A/D rudder · F flaps · G gear · C camera · Space drop', W / 2, H - 44);
}

function overlay(title, sub) {
  const W = VIEW.width, H = VIEW.height;
  ctx.fillStyle = 'rgba(10,16,24,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 54px Georgia, serif';
  ctx.fillText(title, W / 2, H / 2 - 8);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(sub, W / 2, H / 2 + 34);
}

function drawHelp() {
  const W = VIEW.width;
  panel(W / 2 - 360, 96, 720, 500);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 34px Georgia, serif';
  ctx.fillText('Flying Kunyit', W / 2 - 310, 156);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = '400 18px system-ui, sans-serif';
  const rows = [
    ['W / S or Shift / Ctrl', 'throttle up / down (mouse wheel too)'],
    ['Arrow keys / drag mouse', 'pitch and bank — bank to turn'],
    ['A / D', 'rudder, for crosswind corrections'],
    ['F', 'flaps: slower stall, more drag'],
    ['G', 'landing gear: needed to land, costs speed'],
    ['Space', 'drop a lantern (mission 2)'],
    ['C', 'chase / cockpit camera'],
    ['P · R · M · H', 'pause · restart · mute · this help'],
    ['', ''],
    ['', 'Slow flight stalls: nose drops, add throttle.'],
    ['', 'Land gently, aligned, gear down — sink rate is graded.'],
  ];
  rows.forEach(([key, what], i) => {
    ctx.fillStyle = '#ffd24a';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(key, W / 2 - 310, 204 + i * 32);
    ctx.fillStyle = '#f4f8fa';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText(what, W / 2 - 30, 204 + i * 32);
  });
}

function drawResults() {
  const W = VIEW.width, m = state.missions, p = state.plane;
  panel(W / 2 - 380, 110, 760, 480);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 44px Georgia, serif';
  ctx.fillText('The Archipelago Is Lit', W / 2, 186);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = '400 20px system-ui, sans-serif';
  const rows = [
    `Rings threaded: ${m.ringsFlown} / 5`,
    `Lantern drop: ${m.dropScore.toLocaleString('en-US')} pts`,
    m.landing ? `Landing: ${m.landing.label}` : '',
    `Fuel remaining: ${Math.round(p.fuel)}% · Airframe: ${Math.round(100 - p.damage)}%`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, W / 2, 248 + i * 36));
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText(`${m.score.toLocaleString('en-US')} pts`, W / 2, 248 + rows.length * 36 + 44);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Click or press Enter for another evening', W / 2, 248 + rows.length * 36 + 92);
}

function drawCrashed() {
  const W = VIEW.width, H = VIEW.height;
  ctx.fillStyle = 'rgba(24,10,10,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 390, H / 2 - 170, 780, 320);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a70';
  ctx.font = '800 46px Georgia, serif';
  ctx.fillText('Down in the Dusk', W / 2, H / 2 - 84);
  ctx.fillStyle = '#f4f8fa';
  ctx.font = '400 19.5px system-ui, sans-serif';
  ctx.fillText(state.crashReason, W / 2, H / 2 - 36);
  ctx.fillText(`Rings ${state.missions.ringsFlown}/5 · Score ${state.missions.score.toLocaleString('en-US')}`,
    W / 2, H / 2 + 8);
  ctx.fillStyle = '#ffd24a';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to try the evening again', W / 2, H / 2 + 66);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  handleActions(input.takeActions());
  if (state.screen === 'flying' && shot) {
    state.elapsed += dt; // screenshot preset: hold the posed state steady
  } else if (state.screen === 'flying') {
    // Two physics substeps keep the flight model steady at any refresh rate.
    step(dt / 2);
    if (state.screen === 'flying') step(dt / 2);
  } else if (state.screen === 'title') {
    state.elapsed += dt;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
