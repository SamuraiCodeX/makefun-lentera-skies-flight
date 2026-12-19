// "Kunyit" in chase view: a turmeric-yellow propeller plane drawn from
// behind-above with a hint of side, so fuselage, wing, tail, spinning prop
// disc, gear and blinking nav lights all read in one silhouette.

import { clamp } from './rng.js';

export function drawChasePlane(ctx, W, H, plane, elapsed) {
  const cx = W / 2 + Math.sin(plane.roll) * 26;
  const cy = H * 0.585 - plane.pitch * 120;
  const s = 1.32; // hero scale: the cover shot wants a big aeroplane

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  const body = '#f2a81d', bodyDark = '#c97e10', cream = '#fdf3dc';
  const teal = '#14666b', tealDark = '#0d4a4f';

  // Far wing (left) behind the fuselage, near wing (right) in front.
  wing(ctx, -1, body, teal, plane.flaps);
  // Tailplane and fin.
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-58, 44); ctx.lineTo(-14, 34); ctx.lineTo(14, 34); ctx.lineTo(58, 44);
  ctx.lineTo(52, 56); ctx.lineTo(-52, 56); ctx.closePath(); ctx.fill();
  ctx.fillStyle = tealDark;
  ctx.beginPath();
  ctx.moveTo(-7, 40); ctx.lineTo(0, -6); ctx.lineTo(9, 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(-4.5, 22); ctx.lineTo(0, -2); ctx.lineTo(5.5, 22); ctx.closePath(); ctx.fill();

  // Fuselage: tapered body from tail (near camera) to nose (far, up-screen).
  const fuse = ctx.createLinearGradient(-34, 0, 34, 0);
  fuse.addColorStop(0, bodyDark); fuse.addColorStop(0.42, body);
  fuse.addColorStop(0.62, '#ffc44d'); fuse.addColorStop(1, bodyDark);
  ctx.fillStyle = fuse;
  ctx.beginPath();
  ctx.moveTo(0, -118);                       // nose tip
  ctx.bezierCurveTo(20, -104, 30, -66, 31, -22);
  ctx.bezierCurveTo(32, 22, 24, 48, 13, 58); // belly to tail cone
  ctx.lineTo(-13, 58);
  ctx.bezierCurveTo(-24, 48, -32, 22, -31, -22);
  ctx.bezierCurveTo(-30, -66, -20, -104, 0, -118);
  ctx.closePath(); ctx.fill();
  // Cream cheatline down the spine.
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.bezierCurveTo(9, -80, 11, -30, 9, 40);
  ctx.lineTo(-9, 40);
  ctx.bezierCurveTo(-11, -30, -9, -80, 0, -112);
  ctx.closePath(); ctx.fill();

  wing(ctx, 1, body, teal, plane.flaps);

  // Canopy glass with a sky reflection streak.
  const glass = ctx.createLinearGradient(0, -78, 0, -18);
  glass.addColorStop(0, '#bfe6f2'); glass.addColorStop(0.55, '#4d8fa8'); glass.addColorStop(1, '#27586e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(0, -46, 17, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tealDark; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-6, -58, 5, 17, 0.25, 0, Math.PI * 2);
  ctx.fill();
  // Pilot helmet dot inside the glass.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath(); ctx.arc(0, -38, 6.5, 0, Math.PI * 2); ctx.fill();

  // Engine cowling ring and the blurred propeller disc at the nose.
  ctx.fillStyle = teal;
  ctx.beginPath(); ctx.ellipse(0, -110, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
  const propR = 56;
  ctx.save();
  ctx.translate(0, -116);
  ctx.scale(1, 0.30);
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, propR);
  disc.addColorStop(0, 'rgba(40,36,32,0.10)');
  disc.addColorStop(0.8, 'rgba(40,36,32,0.30)');
  disc.addColorStop(0.97, 'rgba(40,36,32,0.5)');
  disc.addColorStop(1, 'rgba(40,36,32,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.arc(0, 0, propR, 0, Math.PI * 2); ctx.fill();
  // Two blade ghosts at the current prop angle.
  ctx.rotate(plane.propAngle % Math.PI);
  ctx.fillStyle = 'rgba(46,40,36,0.55)';
  for (const dir of [1, -1]) {
    ctx.beginPath();
    ctx.ellipse(dir * propR * 0.52, 0, propR * 0.48, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(0, -116, 6.5, 0, Math.PI * 2); ctx.fill();

  // Fixed gear legs and wheels when down; tucked fairings when up.
  if (plane.gear) {
    ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * 20, 8); ctx.lineTo(dir * 40, 40); ctx.stroke();
      ctx.fillStyle = '#22262b';
      ctx.beginPath(); ctx.ellipse(dir * 42, 47, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cfd6da';
      ctx.beginPath(); ctx.arc(dir * 42, 47, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(0, 66); ctx.stroke();
    ctx.fillStyle = '#22262b';
    ctx.beginPath(); ctx.ellipse(0, 70, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Nav lights: red left, green right, white tail strobe.
  navLight(ctx, -196, 6, '#ff4a3d', elapsed, 0);
  navLight(ctx, 196, 6, '#3dff7a', elapsed, 0.5);
  if (Math.sin(elapsed * 6) > 0.86) navLight(ctx, 0, 58, '#ffffff', elapsed, 0);

  // Exhaust shimmer at high throttle.
  if (plane.throttle > 0.75) {
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(14 + i * 5, 34 + i * 13, 5 + i * 3, 9 + i * 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function wing(ctx, dir, body, teal, flaps) {
  const grad = ctx.createLinearGradient(dir * 20, 0, dir * 200, 0);
  grad.addColorStop(0, body);
  grad.addColorStop(0.72, '#f7bc3a');
  grad.addColorStop(1, teal);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(dir * 16, -34);
  ctx.lineTo(dir * 196, -2);        // leading edge to the tip
  ctx.quadraticCurveTo(dir * 206, 4, dir * 198, 14);
  ctx.lineTo(dir * 150, 20);
  ctx.lineTo(dir * 20, 16);         // trailing edge back to the root
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,52,8,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Aileron hinge line and a teal tip band.
  ctx.strokeStyle = 'rgba(90,52,8,0.35)';
  ctx.beginPath();
  ctx.moveTo(dir * 118, 2); ctx.lineTo(dir * 196, 12); ctx.stroke();
  if (flaps) {
    ctx.fillStyle = '#d98e12';
    ctx.beginPath();
    ctx.moveTo(dir * 24, 16); ctx.lineTo(dir * 112, 15);
    ctx.lineTo(dir * 112, 30); ctx.lineTo(dir * 24, 31);
    ctx.closePath(); ctx.fill();
    ctx.stroke();
  }
  // Roundel on each wing.
  ctx.fillStyle = '#fdf3dc';
  ctx.beginPath(); ctx.arc(dir * 140, 4, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(dir * 140, 4, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7bc3a';
  ctx.beginPath(); ctx.arc(dir * 140, 4, 4, 0, Math.PI * 2); ctx.fill();
}

function navLight(ctx, x, y, colour, elapsed, phase) {
  const blink = 0.55 + 0.45 * Math.sin(elapsed * 5 + phase * 6.28);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 17);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = clamp(blink, 0.25, 1);
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
}
