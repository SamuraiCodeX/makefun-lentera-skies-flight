// Heads-up display over both cameras: compass strip, speed and altitude
// tapes, mission banner, archipelago minimap, fuel/damage, target arrow
// and the warnings a pilot actually needs (stall, terrain, low fuel).

import { ISLANDS, RINGS, DROP_ZONE, RUNWAYS } from './config.js';
import { clamp, angleDelta } from './rng.js';
import { knots, feet, headingDeg } from './physics.js';
import { phaseTitle, currentTarget } from './missions.js';
import { terrainHeight } from './terrain.js';

const PANEL = 'rgba(16,24,32,0.58)';
const INK = '#f4f8fa';
const GOLD = '#ffd24a';

export function drawHud(ctx, W, H, state) {
  const { plane, missions, elapsed } = state;
  drawCompassStrip(ctx, W, plane);
  const cockpit = state.camera === 'cockpit';
  if (!cockpit) drawTape(ctx, 26, H * 0.30, 'SPEED', Math.round(knots(plane.speed)), 'kt', 10);
  if (!cockpit) drawTape(ctx, W - 118, H * 0.30, 'ALTITUDE', Math.round(feet(plane.y)), 'ft', 100);
  drawMissionBanner(ctx, W, state);
  if (!cockpit) { drawMinimap(ctx, W, H, state); drawStatusBars(ctx, H, state); }
  drawTargetArrow(ctx, W, H, state);
  drawWarnings(ctx, W, H, state);

  // Score, top-left under the compass.
  ctx.textAlign = 'left';
  ctx.fillStyle = PANEL;
  roundRect(ctx, 22, 64, 196, 54, 10); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(missions.score.toLocaleString('en-US'), 38, 94);
  ctx.fillStyle = INK;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('SCORE · LENTERA SKIES', 38, 110);

  // Controls reminder, bottom centre, quiet.
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244,248,250,0.72)';
  ctx.font = '600 13px system-ui, sans-serif';
  if (!cockpit) ctx.fillText('W/S throttle · ←→↑↓ stick · A/D rudder · F flaps · G gear · C camera · H help', W / 2, H - 14);
  void elapsed;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCompassStrip(ctx, W, plane) {
  const w = 460, x0 = W / 2 - w / 2, y = 16, h = 40;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x0, y, w, h, 10); ctx.fill();
  const hdg = headingDeg(plane.heading);
  ctx.textAlign = 'center';
  const labels = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -70; d <= 70; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.1;
    if (x < x0 + 8 || x > x0 + w - 8) continue;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? GOLD : 'rgba(244,248,250,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, y + h - 6); ctx.lineTo(x, y + h - (major ? 17 : 11)); ctx.stroke();
    if (labels[deg]) {
      ctx.fillStyle = deg === 0 ? '#ff8a70' : INK;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(labels[deg], x, y + 20);
    }
  }
  // Heading caret and digital readout.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W / 2, y + h + 2); ctx.lineTo(W / 2 - 8, y + h + 13); ctx.lineTo(W / 2 + 8, y + h + 13);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + h + 33);
}

function drawTape(ctx, x, y, label, value, unit, step) {
  const w = 92, h = 236;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244,248,250,0.8)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x + w / 2, y + 20);
  const midY = y + h / 2;
  for (let i = -5; i <= 5; i++) {
    const v = Math.round(value / step) * step + i * step;
    if (v < 0) continue;
    const yy = midY - i * 21 - ((value % step) / step) * 21;
    if (yy < y + 30 || yy > y + h - 14) continue;
    ctx.fillStyle = i === 0 ? GOLD : 'rgba(244,248,250,0.75)';
    ctx.font = i === 0 ? '800 16px system-ui, sans-serif' : '600 13px system-ui, sans-serif';
    ctx.fillText(v.toLocaleString('en-US'), x + w / 2, yy + 5);
    ctx.strokeStyle = 'rgba(244,248,250,0.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x + 8, yy); ctx.lineTo(x + 20, yy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w - 20, yy); ctx.lineTo(x + w - 8, yy); ctx.stroke();
  }
  // Current value box.
  ctx.fillStyle = 'rgba(10,16,22,0.85)';
  roundRect(ctx, x + 6, midY - 19, w - 12, 38, 7); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`${value.toLocaleString('en-US')}`, x + w / 2, midY + 2);
  ctx.fillStyle = GOLD;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(unit, x + w / 2, midY + 15);
}

function drawMissionBanner(ctx, W, state) {
  const { missions, elapsed } = state;
  ctx.textAlign = 'center';
  ctx.fillStyle = PANEL;
  roundRect(ctx, W / 2 - 270, 96, 540, 40, 10); ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(phaseTitle(missions), W / 2, 122);
  if (elapsed < missions.messageUntil) {
    ctx.fillStyle = 'rgba(16,24,32,0.72)';
    const msg = missions.message;
    ctx.font = '600 16px system-ui, sans-serif';
    const w = ctx.measureText(msg).width + 44;
    roundRect(ctx, W / 2 - w / 2, 146, w, 34, 9); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(msg, W / 2, 168);
  }
}

function drawMinimap(ctx, W, H, state) {
  const { plane, missions } = state;
  const mw = 196, mh = 248, x0 = W - mw - 22, y0 = H - mh - 34;
  ctx.fillStyle = 'rgba(12,34,52,0.66)';
  roundRect(ctx, x0, y0, mw, mh, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,74,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  // World window: x -3200..3200, z -1600..7600.
  const px = (x) => x0 + ((x + 3200) / 6400) * mw;
  const pz = (z) => y0 + mh - ((z + 1600) / 9200) * mh;
  for (const isl of ISLANDS) {
    ctx.fillStyle = isl.kind === 'volcano' ? '#8a6a52' : '#3f8f57';
    ctx.beginPath();
    ctx.ellipse(px(isl.x), pz(isl.z), (isl.r / 6400) * mw, (isl.r / 9200) * mh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8d9a8';
    ctx.beginPath();
    ctx.ellipse(px(isl.x), pz(isl.z), (isl.r / 6400) * mw * 0.34, (isl.r / 9200) * mh * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rw of RUNWAYS) {
    ctx.strokeStyle = '#f4f8fa'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px(rw.x), pz(rw.z - rw.length / 2));
    ctx.lineTo(px(rw.x), pz(rw.z + rw.length / 2));
    ctx.stroke();
  }
  RINGS.forEach((ring, i) => {
    if (i < missions.ringIndex) return;
    ctx.strokeStyle = i === missions.ringIndex && missions.phase === 'rings' ? GOLD : 'rgba(255,210,74,0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 6, 0, Math.PI * 2); ctx.stroke();
  });
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(px(DROP_ZONE.x), pz(DROP_ZONE.z), 5, 0, Math.PI * 2); ctx.fill();
  // Plane arrow.
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6.5, 8); ctx.lineTo(0, 3.5); ctx.lineTo(-6.5, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#14666b'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(244,248,250,0.85)';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ARCHIPELAGO', x0 + 10, y0 + 17);
}

function drawStatusBars(ctx, H, state) {
  const { plane } = state;
  const x = 24, y = H - 118;
  ctx.fillStyle = PANEL;
  roundRect(ctx, x - 6, y - 26, 226, 92, 10); ctx.fill();
  bar(ctx, x, y, 196, 'FUEL', plane.fuel / 100, plane.fuel < 18 ? '#ff6a55' : GOLD,
    `${Math.round(plane.fuel)}%`);
  bar(ctx, x, y + 34, 196, 'AIRFRAME', 1 - plane.damage / 100,
    plane.damage > 55 ? '#ff6a55' : '#9fe8a8', `${Math.round(100 - plane.damage)}%`);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  const flags = [
    plane.gear ? 'GEAR DOWN' : 'GEAR UP',
    plane.flaps ? 'FLAPS' : null,
    `WIND ${plane.wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(plane.wind * 1.94))} kt`,
  ].filter(Boolean).join('  ·  ');
  ctx.fillText(flags, x, y + 62);
}

function bar(ctx, x, y, w, label, t, colour, readout) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244,248,250,0.85)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillStyle = colour;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(readout, x + w, y - 5);
  ctx.fillStyle = 'rgba(10,16,22,0.8)';
  roundRect(ctx, x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  roundRect(ctx, x + 1.5, y + 1.5, Math.max(0, (w - 3) * clamp(t, 0, 1)), 8, 4); ctx.fill();
}

function drawTargetArrow(ctx, W, H, state) {
  const target = currentTarget(state.missions);
  if (!target) return;
  const { plane } = state;
  const bearing = Math.atan2(target.x - plane.x, target.z - plane.z);
  const rel = angleDelta(plane.heading, bearing);
  const dist = Math.hypot(target.x - plane.x, target.z - plane.z);
  const cx = W / 2, cy = H * 0.30;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rel);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(10, 8); ctx.lineTo(0, 2); ctx.lineTo(-10, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText(`${(dist / 1000).toFixed(1)} km`, cx, cy + 34);
}

function drawWarnings(ctx, W, H, state) {
  const { plane, elapsed } = state;
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const agl = plane.y - ground;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — nose down, add throttle', '#ff5a4a']);
  else if (agl < 85 && plane.verticalSpeed < -6) warnings.push(['TERRAIN — pull up', '#ff5a4a']);
  else if (plane.fuel < 15 && plane.fuel > 0) warnings.push(['LOW FUEL — land soon', '#ffb347']);
  else if (plane.fuel <= 0) warnings.push(['ENGINE STARVED — glide to a strip', '#ff5a4a']);
  if (!warnings.length) return;
  if (Math.sin(elapsed * 7) < -0.55) return; // blink
  const [text, colour] = warnings[0];
  ctx.textAlign = 'center';
  ctx.font = '800 21px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 52;
  ctx.fillStyle = 'rgba(60,12,10,0.78)';
  roundRect(ctx, W / 2 - w / 2, H * 0.60, w, 42, 10); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = colour;
  ctx.fillText(text, W / 2, H * 0.60 + 29);
}
