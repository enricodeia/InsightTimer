/**
 * environment.js — the 360 that lights and reflects in the copper.
 *
 * Two procedural equirectangular maps are painted on a canvas (a studio and a
 * dusk sky), and any equirect image the user drops in — a Marble / Blockade
 * export, an HDRI turned jpg — replaces them. Mipmaps are generated so the
 * shader can fake roughness with a mip bias instead of a PMREM chain.
 */

import { CanvasTexture, EquirectangularReflectionMapping, LinearMipmapLinearFilter, LinearFilter, SRGBColorSpace, TextureLoader } from 'three';

const W = 1024, H = 512;

const PRESETS = {
  studio: {
    sky: [['#ffffff', 0], ['#f1efec', 0.42], ['#d8d5d0', 0.5], ['#8f8b86', 0.62], ['#4a4744', 1]],
    lights: [
      { az: -38, el: 52, rx: 0.30, ry: 0.24, color: '255,252,244', power: 1.0 },
      { az: 150, el: 26, rx: 0.34, ry: 0.16, color: '206,222,238', power: 0.42 },
      { az: 60, el: 8, rx: 0.20, ry: 0.10, color: '255,238,216', power: 0.24 }
    ]
  },
  dusk: {
    sky: [['#2c3550', 0], ['#5d5a73', 0.34], ['#c98f68', 0.49], ['#e8c39a', 0.53], ['#3a3129', 0.7], ['#1d1917', 1]],
    lights: [
      { az: -70, el: 6, rx: 0.26, ry: 0.10, color: '255,214,160', power: 1.15 },
      { az: 120, el: 40, rx: 0.40, ry: 0.30, color: '120,150,200', power: 0.3 }
    ]
  }
};

function paint (kind) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const p = PRESETS[kind] || PRESETS.studio;

  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [col, stop] of p.sky) g.addColorStop(stop, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';
  for (const l of p.lights) {
    const x = ((l.az + 180) / 360) * W;
    const y = ((90 - l.el) / 180) * H;
    const rx = l.rx * W, ry = l.ry * H;
    for (const dx of [-W, 0, W]) {           // wrap the seam
      const rg = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, Math.max(rx, ry));
      rg.addColorStop(0, `rgba(${l.color},${l.power})`);
      rg.addColorStop(0.45, `rgba(${l.color},${l.power * 0.35})`);
      rg.addColorStop(1, `rgba(${l.color},0)`);
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.scale(1, ry / Math.max(rx, ry));
      ctx.translate(-(x + dx), -y);
      ctx.fillStyle = rg;
      ctx.fillRect(x + dx - rx * 1.6, y - ry * 3, rx * 3.2, ry * 6);
      ctx.restore();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new CanvasTexture(c);
  prepare(tex);
  return tex;
}

function prepare (tex) {
  tex.mapping = EquirectangularReflectionMapping;
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const cache = new Map();

export function getProceduralEnv (kind) {
  if (!cache.has(kind)) cache.set(kind, paint(kind));
  return cache.get(kind);
}

/** Load an equirect image the user dropped in. Returns a promise of a texture. */
export function loadEnvImage (dataUrl) {
  return new Promise((resolve, reject) => {
    new TextureLoader().load(dataUrl, tex => resolve(prepare(tex)), undefined, reject);
  });
}

/** Read a File into a data URL so the texture never touches the network. */
export function fileToDataURL (file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

/** Videos are far too big for base64: hand the element a blob URL instead. */
export function fileToObjectURL (file) {
  return URL.createObjectURL(file);
}
