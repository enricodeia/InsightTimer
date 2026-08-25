/**
 * ease.js — a real custom ease without the GSAP Club plugin.
 *
 * CustomEase is a paid plugin, so the four bezier handles from the control panel
 * are solved here (Newton-Raphson + bisection fallback, same approach as the CSS
 * cubic-bezier spec) and registered with GSAP under the name "custom".
 */

import gsap from 'gsap';

export function cubicBezier (x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sampleX = t => ((ax * t + bx) * t + cx) * t;
  const sampleY = t => ((ay * t + by) * t + cy) * t;
  const slopeX = t => (3 * ax * t + 2 * bx) * t + cx;

  return function (x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {                 // Newton-Raphson
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-6) return sampleY(t);
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1; t = x;                    // bisection fallback
    for (let i = 0; i < 20; i++) {
      const v = sampleX(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v > x) hi = t; else lo = t;
      t = (lo + hi) / 2;
    }
    return sampleY(t);
  };
}

/** Register / refresh the "custom" ease from the current panel values. */
export function registerCustomEase (s) {
  gsap.registerEase('custom', cubicBezier(s.ease1x, s.ease1y, s.ease2x, s.ease2y));
}

/** Sample an ease for the panel's curve preview. */
export function sampleEase (name, n = 48) {
  const fn = gsap.parseEase(name) || (v => v);
  return Array.from({ length: n + 1 }, (_, i) => fn(i / n));
}
