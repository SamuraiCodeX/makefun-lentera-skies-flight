// Golden-hour sky: graded bands from horizon ember to zenith teal, a low
// sun with halo, layered cloud banks, and early stars as dusk deepens.

import { clamp, lerp, makeRng } from './rng.js';

const STOPS_DAY = [
  [0.00, [255, 183, 106]], [0.28, [255, 150, 102]], [0.52, [244, 141, 128]],
  [0.74, [150, 138, 178]], [1.00, [58, 92, 140]],
];
const STOPS_DUSK = [
  [0.00, [255, 122, 74]], [0.30, [214, 92, 92]], [0.55, [128, 84, 128]],
  [0.78, [62, 62, 110]], [1.00, [24, 34, 72]],
];

function mixStops(stops, t) {
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, a] = stops[i - 1], [t1, b] = stops[i];
      const k = (t - t0) / (t1 - t0);
      return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    }
  }
  return stops[stops.length - 1][1];
}

export function skyColour(t, dusk) {
  const a = mixStops(STOPS_DAY, t), b = mixStops(STOPS_DUSK, t);
  const r = lerp(a[0], b[0], dusk), g = lerp(a[1], b[1], dusk), bl = lerp(a[2], b[2], dusk);
  return `rgb(${r | 0},${g | 0},${bl | 0})`;
}

// Sun sits low in the west-northwest so northbound flight is side-lit.
export const SUN = { azimuth: -0.85, elevation: 0.14 };

export function drawSky(ctx, W, H, cam, dusk, elapsed) {
  const horizonY = H / 2 + Math.tan(cam.pitch) * 820 * 0.9;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    grad.addColorStop(t, skyColour(1 - t, dusk));
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Sun disc + halo, projected from its azimuth/elevation.
  const relAz = SUN.azimuth - cam.heading;
  if (Math.cos(relAz) > -0.25) {
    const sx = W / 2 + Math.tan(relAz) * 820;
    const sy = horizonY - Math.tan(SUN.elevation - cam.pitch) * 820;
    const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 330);
    halo.addColorStop(0, 'rgba(255,236,190,0.95)');
    halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
    halo.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3d0';
    ctx.fill();
  }

  // Stars fade in overhead as the light goes.
  if (dusk > 0.35) {
    const rng = makeRng(4242);
    ctx.fillStyle = `rgba(255,250,235,${(dusk - 0.35) * 1.1})`;
    for (let i = 0; i < 90; i++) {
      const x = rng() * W, y = rng() * horizonY * 0.55;
      ctx.fillRect(x, y, rng() > 0.85 ? 2.4 : 1.4, 1.4);
    }
  }

  // Layered cloud banks: warm-lit bellies, violet tops, slow drift.
  const rng = makeRng(917);
  for (let layer = 0; layer < 3; layer++) {
    const baseY = horizonY - 60 - layer * 92;
    const drift = (elapsed * (2.2 - layer * 0.5)) % (W + 520);
    for (let i = 0; i < 7; i++) {
      const cx = ((rng() * (W + 520) + drift + layer * 173) % (W + 520)) - 260;
      const cy = baseY - rng() * 46;
      const w = 190 + rng() * 300, h = 20 + rng() * 26;
      const warm = clamp(1 - layer * 0.3 - dusk * 0.35, 0.25, 1);
      ctx.fillStyle = `rgba(${232 * warm + 40 | 0},${150 * warm + 42 | 0},${140 * warm + 60 | 0},${0.5 - layer * 0.09})`;
      for (let puff = 0; puff < 5; puff++) {
        const px = cx + (puff - 2) * w * 0.19;
        const py = cy - Math.abs(puff - 2) * -4 - (puff % 2) * 7;
        ctx.beginPath();
        ctx.ellipse(px, py, w * 0.24, h * (1 - Math.abs(puff - 2) * 0.14), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(255,214,160,${0.35 * warm})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.42, w * 0.42, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
