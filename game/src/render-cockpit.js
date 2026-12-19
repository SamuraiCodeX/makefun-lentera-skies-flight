// Cockpit view: windshield frame, engine cowling and prop blur ahead, and
// a lit instrument panel — attitude ball, altimeter, airspeed, compass,
// vertical speed, fuel — all driven by the live flight state.

import { clamp } from './rng.js';
import { knots, feet, headingDeg } from './physics.js';

export function drawCockpit(ctx, W, H, plane, elapsed) {
  // Cowling nose and prop disc in the centre of the windshield.
  const noseY = H * 0.66 - plane.pitch * 90;
  ctx.save();
  ctx.translate(W / 2, noseY);
  ctx.scale(1, 0.34);
  const disc = ctx.createRadialGradient(0, 0, 20, 0, 0, 240);
  disc.addColorStop(0, 'rgba(40,36,32,0.06)');
  disc.addColorStop(0.85, 'rgba(40,36,32,0.26)');
  disc.addColorStop(1, 'rgba(40,36,32,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, 240, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(plane.propAngle % Math.PI);
  ctx.fillStyle = 'rgba(46,40,36,0.4)';
  for (const dir of [1, -1]) {
    ctx.beginPath();
    ctx.ellipse(dir * 120, 0, 115, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const cowl = ctx.createLinearGradient(W / 2 - 130, 0, W / 2 + 130, 0);
  cowl.addColorStop(0, '#c97e10'); cowl.addColorStop(0.5, '#ffc44d'); cowl.addColorStop(1, '#c97e10');
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 118, H * 0.78);
  ctx.quadraticCurveTo(W / 2 - 84, noseY - 8, W / 2, noseY - 16);
  ctx.quadraticCurveTo(W / 2 + 84, noseY - 8, W / 2 + 118, H * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(W / 2, noseY - 12, 13, 0, Math.PI * 2); ctx.fill();

  // Panel slab with a padded glare shield.
  const panelY = H * 0.735;
  ctx.fillStyle = '#20262c';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, panelY + 46);
  ctx.quadraticCurveTo(W * 0.22, panelY - 6, W * 0.5, panelY);
  ctx.quadraticCurveTo(W * 0.78, panelY - 6, W, panelY + 46);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e3740';
  ctx.beginPath();
  ctx.moveTo(0, panelY + 52);
  ctx.quadraticCurveTo(W * 0.5, panelY + 2, W, panelY + 52);
  ctx.lineTo(W, panelY + 66);
  ctx.quadraticCurveTo(W * 0.5, panelY + 18, 0, panelY + 66);
  ctx.closePath(); ctx.fill();

  // Windshield pillars.
  ctx.strokeStyle = '#20262c';
  ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, H * 0.8); ctx.lineTo(W * 0.13, -10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 6, H * 0.8); ctx.lineTo(W * 0.87, -10); ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(W * 0.5, panelY + 4); ctx.lineTo(W * 0.5, H * 0.30); ctx.stroke();

  // Six-pack of gauges.
  const gy = panelY + 92, r = 52;
  gauge(ctx, W * 0.5 - 330, gy, r, 'AIRSPEED kt', knots(plane.speed), 0, 180, '#7fd4ff');
  attitude(ctx, W * 0.5 - 165, gy, r, plane);
  gauge(ctx, W * 0.5, gy, r, 'ALTITUDE ft', feet(plane.y) % 1000, 0, 1000, '#ffd24a',
    `${Math.round(feet(plane.y)).toLocaleString('en-US')} ft`);
  compassGauge(ctx, W * 0.5 + 165, gy, r, plane);
  gauge(ctx, W * 0.5 + 330, gy, r, 'VERT SPEED', clamp(plane.verticalSpeed * 196.85, -1500, 1500),
    -1500, 1500, '#9fe8a8', `${Math.round(plane.verticalSpeed * 196.85)} fpm`);

  // Fuel, throttle quadrant, gear/flap lamps on the right; yoke centre.
  barGauge(ctx, W * 0.5 + 452, gy - 44, 118, 'FUEL', plane.fuel / 100,
    plane.fuel < 18 ? '#ff6a55' : '#ffd24a');
  barGauge(ctx, W * 0.5 + 452, gy + 6, 118, 'THROTTLE', plane.throttle, '#7fd4ff');
  lamp(ctx, W * 0.5 - 452, gy - 30, 'GEAR', plane.gear, '#3dff7a');
  lamp(ctx, W * 0.5 - 452, gy + 16, 'FLAPS', plane.flaps, '#ffd24a');
  lamp(ctx, W * 0.5 - 452, gy + 62, 'STALL', plane.stalled && Math.sin(elapsed * 10) > 0, '#ff4a3d');

  ctx.strokeStyle = '#14181d'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  const yokeTilt = plane.roll * 0.7;
  ctx.save();
  ctx.translate(W / 2, H - 26);
  ctx.rotate(yokeTilt);
  ctx.beginPath();
  ctx.moveTo(-86, -52); ctx.quadraticCurveTo(-88, -6, -34, 4);
  ctx.lineTo(34, 4); ctx.quadraticCurveTo(88, -6, 86, -52);
  ctx.stroke();
  ctx.restore();
}

function gaugeFace(ctx, x, y, r) {
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r);
  grad.addColorStop(0, '#39434d'); grad.addColorStop(1, '#141a20');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8d99a4'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,92,0.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.stroke();
}

function gauge(ctx, x, y, r, label, value, lo, hi, colour, readout) {
  gaugeFace(ctx, x, y, r);
  ctx.fillStyle = '#e8eef2';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const major = i % 2 === 0;
    ctx.strokeStyle = '#cfd8de'; ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r - (major ? 13 : 9)), y + Math.sin(a) * (r - (major ? 13 : 9)));
    ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
    ctx.stroke();
  }
  const t = clamp((value - lo) / (hi - lo), 0, 1);
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 9);
  ctx.lineTo(x + Math.cos(a) * (r - 15), y + Math.sin(a) * (r - 15));
  ctx.stroke();
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(label, x, y + r * 0.52);
  if (readout) {
    ctx.fillStyle = colour;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(readout, x, y + r * 0.78);
  }
}

function attitude(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r - 6, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.15;
  ctx.fillStyle = '#4d9fd8';
  ctx.fillRect(-r, -r + pitchPx, r * 2, r - pitchPx);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const d of [-0.32, -0.16, 0.16, 0.32]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, pitchPx + d * r * 1.15);
    ctx.lineTo(r * 0.32, pitchPx + d * r * 1.15);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.16, y); ctx.lineTo(x - r * 0.16, y + 7);
  ctx.moveTo(x + r * 0.55, y); ctx.lineTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.16, y + 7);
  ctx.stroke();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8eef2';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', x, y + r + 17);
}

function compassGauge(ctx, x, y, r, plane) {
  gaugeFace(ctx, x, y, r);
  const hdg = headingDeg(plane.heading);
  ctx.textAlign = 'center';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  points.forEach((label, i) => {
    const a = (i * 45 - hdg) * Math.PI / 180 - Math.PI / 2;
    ctx.fillStyle = label === 'N' ? '#ff8a70' : '#e8eef2';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(label, x + Math.cos(a) * (r - 19), y + Math.sin(a) * (r - 19) + 5);
  });
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.moveTo(x, y - r + 4); ctx.lineTo(x - 7, y - r + 18); ctx.lineTo(x + 7, y - r + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, x, y + 6);
  ctx.fillStyle = '#e8eef2';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText('HEADING', x, y + r + 17);
}

function barGauge(ctx, x, y, w, label, t, colour) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfd8de';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = '#141a20';
  ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = colour;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(t, 0, 1), 9);
  ctx.strokeStyle = '#8d99a4'; ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, w, 13);
}

function lamp(ctx, x, y, label, on, colour) {
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = on ? colour : '#2a3138';
  ctx.fill();
  ctx.strokeStyle = '#8d99a4'; ctx.lineWidth = 1.6; ctx.stroke();
  if (on) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 22);
    glow.addColorStop(0, colour); glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.4; ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#e8eef2';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 16, y + 4);
}
