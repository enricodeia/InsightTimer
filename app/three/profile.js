/**
 * profile.js — the bowl is a solid of revolution, so its ideal surface normal can
 * be derived analytically instead of trusted from the mesh.
 *
 * The supplied GLB is a REMESH of a scan: 43k triangles, but the surface carries
 * micro-noise and 2000 split normals, which is what makes the copper read as
 * mottled rather than turned. We recover the profile r(y) from the geometry, turn
 * it into the exact normal of a lathe surface, and hand the shader a 1D texture of
 * it. The shader then blends toward that normal only where the mesh already agrees
 * with it — so the walls become glass-smooth while the rim, the foot and the
 * inside keep their real shape.
 */

import { DataTexture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping } from 'three';

const LEV = 512;      // samples baked into the 1D texture
const BINS = 160;     // height bins used to measure the profile
const DEG = 5;        // polynomial degree of the fit

/**
 * @returns {{texture: DataTexture, y0: number, h: number}}
 */
export function buildProfile (geo) {
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const y0 = bb.min.y, h = Math.max(1e-6, bb.max.y - bb.min.y);

  /* --- measure: the outer radius per height bin, robustly ----------------- */
  // the max is what defines the silhouette, but on a remesh the single largest
  // vertex per bin is noise; the mean of the top slice is the honest number
  const bins = Array.from({ length: BINS }, () => []);
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - y0) / h;
    const bi = Math.min(BINS - 1, Math.max(0, Math.floor(t * BINS)));
    bins[bi].push(Math.hypot(pos.getX(i), pos.getZ(i)));
  }
  const ts = [], rs = [], ws = [];
  for (let i = 0; i < BINS; i++) {
    const b = bins[i];
    if (!b.length) continue;
    b.sort((a, c) => c - a);
    const take = Math.max(1, Math.round(b.length * 0.15));
    let sum = 0;
    for (let k = 0; k < take; k++) sum += b[k];
    ts.push((i + 0.5) / BINS);
    rs.push(sum / take);
    ws.push(Math.sqrt(b.length));
  }

  /* --- fit: a polynomial, so the derivative is smooth by construction ----- */
  // A remesh cannot give a clean d r / d y: differentiating measured samples
  // bands the shading into rings. A least-squares polynomial can.
  const c = polyFit(ts, rs, ws, DEG);

  const data = new Uint8Array(LEV * 4);
  for (let i = 0; i < LEV; i++) {
    const t = i / (LEV - 1);
    const drdt = polyDeriv(c, t);
    let nx = h, ny = -drdt;                  // outward normal in the (r, y) plane
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    data[i * 4] = clamp255((nx * 0.5 + 0.5) * 255);
    data[i * 4 + 1] = clamp255((ny * 0.5 + 0.5) * 255);
    data[i * 4 + 2] = clamp255((polyVal(c, t) / Math.max(1e-6, bb.max.x)) * 255);
    data[i * 4 + 3] = 255;
  }

  const texture = new DataTexture(data, LEV, 1, RGBAFormat, UnsignedByteType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return { texture, y0, h };
}

const clamp255 = v => Math.max(0, Math.min(255, Math.round(v)));

/** Weighted least squares fit of a polynomial of the given degree. */
function polyFit (xs, ys, ws, degree) {
  const n = degree + 1;
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let s = 0; s < xs.length; s++) {
    const w = ws[s], x = xs[s], y = ys[s];
    const pow = new Float64Array(2 * n);
    pow[0] = 1;
    for (let k = 1; k < 2 * n; k++) pow[k] = pow[k - 1] * x;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) A[i][j] += w * pow[i + j];
      A[i][n] += w * y * pow[i];
    }
  }
  // Gaussian elimination with partial pivoting
  for (let i = 0; i < n; i++) {
    let piv = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
    if (piv !== i) { const t = A[i]; A[i] = A[piv]; A[piv] = t; }
    const d = A[i][i] || 1e-12;
    for (let j = i; j <= n; j++) A[i][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = A[r][i];
      if (!f) continue;
      for (let j = i; j <= n; j++) A[r][j] -= f * A[i][j];
    }
  }
  return Array.from({ length: n }, (_, i) => A[i][n]);
}

const polyVal = (c, x) => c.reduce((acc, k, i) => acc + k * Math.pow(x, i), 0);
const polyDeriv = (c, x) => c.reduce((acc, k, i) => i ? acc + i * k * Math.pow(x, i - 1) : acc, 0);
