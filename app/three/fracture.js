/**
 * fracture.js — turns the bowl mesh into something that can be taken apart.
 *
 * Everything here is precomputed ONCE per shard count and lives in vertex
 * attributes, so exploding the bowl costs a uniform, not a draw call:
 *
 *   aCenter  the shard's centroid in object space  (pivot)
 *   aDir     outward direction from the bowl's axis (where the piece flies)
 *   aAxis    a stable random unit axis              (how the piece tumbles)
 *   aRand    per-shard 0..1                         (variation / delay)
 *
 * Shards are a spherical Voronoi: triangles are assigned to the nearest of N
 * seeds spread over the sphere with a Fibonacci lattice. On a shell like a bowl
 * that reads as real ceramic shatter — irregular, but never a slice of pizza.
 */

import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Deterministic hash so a given shard always tumbles the same way. */
function rnd (i, salt = 0) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function seeds (n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = GOLDEN * i;
    // squash toward the equator: a bowl is a shell, not a ball
    out.push(new Vector3(Math.cos(th) * r, y * 0.55, Math.sin(th) * r).normalize());
  }
  return out;
}

/**
 * Add the shard attributes to a NON-INDEXED geometry, in place.
 *
 * Three ways of breaking, because ceramic does not break like glass:
 *   voronoi  irregular cells over the sphere — a hard impact
 *   radial   wedges around the axis — how a thrown bowl actually splits
 *   grid     wedges crossed with height bands — a mosaic
 *
 * @param {BufferGeometry} geo  must already be toNonIndexed()
 * @param {number} count        how many pieces
 * @param {{style?: string, jitter?: number}} opts
 */
export function assignShards (geo, count, opts = {}) {
  const style = opts.style || 'voronoi';
  const jitter = opts.jitter ?? 0.35;
  const pos = geo.attributes.position;
  const triCount = pos.count / 3;
  const n = Math.max(1, Math.min(400, Math.round(count)));
  const S = seeds(n);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const y0 = bb.min.y, hy = Math.max(1e-6, bb.max.y - bb.min.y);

  // grid: split the count into wedges x bands, keeping wedges dominant
  const bands = style === 'grid' ? Math.max(2, Math.round(Math.sqrt(n / 2))) : 1;
  const wedges = Math.max(1, Math.round(n / bands));

  const shardTotal = style === 'voronoi' ? n : wedges * bands;

  /** the one function that decides which piece a point belongs to */
  const ownerOf = (x, y, z) => {
    if (style === 'voronoi') {
      const L = Math.hypot(x, y, z) || 1;
      const dx = x / L, dy = y / L, dz = z / L;
      let best = 0, bestDot = -2;
      for (let i = 0; i < n; i++) {
        const d = dx * S[i].x + dy * S[i].y + dz * S[i].z;
        if (d > bestDot) { bestDot = d; best = i; }
      }
      return best;
    }
    // The crack must wander, but it must stay ONE crack: the warp depends only on
    // height, so a boundary shifts coherently up the wall instead of interleaving
    // triangles between neighbouring wedges. And it is scaled to a fraction of a
    // wedge, not of the whole turn — otherwise 22 wedges become 22 ribbons.
    let a = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    const t = Math.min(1, Math.max(0, (y - y0) / hy));
    const warpY = Math.sin(t * 9.42 + 0.7) * 0.6 + Math.sin(t * 19.5 + 2.1) * 0.4;
    a = ((a + jitter * (0.45 / wedges) * warpY) % 1 + 1) % 1;
    const w = Math.min(wedges - 1, Math.floor(a * wedges));
    if (style !== 'grid') return w;
    const warpA = Math.sin(a * 25.1 + 1.3) * 0.65 + Math.sin(a * 44.0) * 0.35;
    const tb = Math.min(0.9999, Math.max(0, t + jitter * (0.45 / bands) * warpA));
    return Math.min(shardTotal - 1, w * bands + Math.floor(tb * bands));
  };

  const shardCount = shardTotal;
  const owner = new Int32Array(triCount);
  const sum = new Float32Array(shardCount * 3);
  const hits = new Int32Array(shardCount);
  const c = new Vector3();

  for (let t = 0; t < triCount; t++) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      c.x += pos.getX(i); c.y += pos.getY(i); c.z += pos.getZ(i);
    }
    c.multiplyScalar(1 / 3);
    const o = Math.min(shardCount - 1, Math.max(0, ownerOf(c.x, c.y, c.z)));
    owner[t] = o;
    sum[o * 3] += c.x; sum[o * 3 + 1] += c.y; sum[o * 3 + 2] += c.z;
    hits[o]++;
  }

  const aCenter = new Float32Array(pos.count * 3);
  const aDir = new Float32Array(pos.count * 3);
  const aAxis = new Float32Array(pos.count * 3);
  const aRand = new Float32Array(pos.count);

  const ctr = new Vector3(), dir = new Vector3(), axis = new Vector3();
  for (let t = 0; t < triCount; t++) {
    const s = owner[t];
    const h = Math.max(1, hits[s]);
    ctr.set(sum[s * 3] / h, sum[s * 3 + 1] / h, sum[s * 3 + 2] / h);
    // fly outward, mostly sideways-and-up: gravity is a separate knob
    dir.set(ctr.x, 0, ctr.z);
    if (dir.lengthSq() < 1e-12) dir.set(rnd(s, 3) - 0.5, 0, rnd(s, 4) - 0.5);
    dir.normalize();
    dir.y += 0.35 + rnd(s, 5) * 0.5;
    dir.normalize();
    axis.set(rnd(s, 6) * 2 - 1, rnd(s, 7) * 2 - 1, rnd(s, 8) * 2 - 1);
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0);
    axis.normalize();
    const r = rnd(s, 9);
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k;
      aCenter[i * 3] = ctr.x; aCenter[i * 3 + 1] = ctr.y; aCenter[i * 3 + 2] = ctr.z;
      aDir[i * 3] = dir.x; aDir[i * 3 + 1] = dir.y; aDir[i * 3 + 2] = dir.z;
      aAxis[i * 3] = axis.x; aAxis[i * 3 + 1] = axis.y; aAxis[i * 3 + 2] = axis.z;
      aRand[i] = r;
    }
  }

  geo.setAttribute('aCenter', new BufferAttribute(aCenter, 3));
  geo.setAttribute('aDir', new BufferAttribute(aDir, 3));
  geo.setAttribute('aAxis', new BufferAttribute(aAxis, 3));
  geo.setAttribute('aRand', new BufferAttribute(aRand, 1));
  geo.userData.shardCount = shardCount;

  // the table lets any other geometry (wireframe, points) join the same shards
  const table = {
    n: shardCount, seeds: S, ownerOf,
    centers: new Float32Array(shardCount * 3), dirs: new Float32Array(shardCount * 3),
    axes: new Float32Array(shardCount * 3), rands: new Float32Array(shardCount)
  };
  for (let sIdx = 0; sIdx < shardCount; sIdx++) {
    const h = Math.max(1, hits[sIdx]);
    ctr.set(sum[sIdx * 3] / h, sum[sIdx * 3 + 1] / h, sum[sIdx * 3 + 2] / h);
    dir.set(ctr.x, 0, ctr.z);
    if (dir.lengthSq() < 1e-12) dir.set(rnd(sIdx, 3) - 0.5, 0, rnd(sIdx, 4) - 0.5);
    dir.normalize();
    dir.y += 0.35 + rnd(sIdx, 5) * 0.5;
    dir.normalize();
    axis.set(rnd(sIdx, 6) * 2 - 1, rnd(sIdx, 7) * 2 - 1, rnd(sIdx, 8) * 2 - 1);
    if (axis.lengthSq() < 1e-8) axis.set(0, 1, 0);
    axis.normalize();
    table.centers[sIdx * 3] = ctr.x; table.centers[sIdx * 3 + 1] = ctr.y; table.centers[sIdx * 3 + 2] = ctr.z;
    table.dirs[sIdx * 3] = dir.x; table.dirs[sIdx * 3 + 1] = dir.y; table.dirs[sIdx * 3 + 2] = dir.z;
    table.axes[sIdx * 3] = axis.x; table.axes[sIdx * 3 + 1] = axis.y; table.axes[sIdx * 3 + 2] = axis.z;
    table.rands[sIdx] = rnd(sIdx, 9);
  }
  return table;
}

/** Give any geometry the shard attributes, by nearest seed direction. */
export function attachShards (geo, table) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const aCenter = new Float32Array(n * 3), aDir = new Float32Array(n * 3);
  const aAxis = new Float32Array(n * 3), aRand = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const best = Math.min(table.n - 1, Math.max(0, table.ownerOf(pos.getX(i), pos.getY(i), pos.getZ(i))));
    for (let k = 0; k < 3; k++) {
      aCenter[i * 3 + k] = table.centers[best * 3 + k];
      aDir[i * 3 + k] = table.dirs[best * 3 + k];
      aAxis[i * 3 + k] = table.axes[best * 3 + k];
    }
    aRand[i] = table.rands[best];
  }
  geo.setAttribute('aCenter', new BufferAttribute(aCenter, 3));
  geo.setAttribute('aDir', new BufferAttribute(aDir, 3));
  geo.setAttribute('aAxis', new BufferAttribute(aAxis, 3));
  geo.setAttribute('aRand', new BufferAttribute(aRand, 1));
  return geo;
}

/**
 * A LEGIBLE wireframe. THREE.WireframeGeometry on a dense import draws a black
 * blob: at bowl scale there are more edges than pixels. Two ways out:
 *
 *   lathe   the bowl is a solid of revolution, so we recover its profile r(y)
 *           from the mesh and draw N meridians x M rings — a clean blueprint
 *   mesh    the real topology, but edges deduplicated on a coarse grid so only
 *           one line survives per cell boundary
 */
export function latheWireframe (geo, meridians = 24, rings = 10) {
  const pos = geo.attributes.position;
  const LEV = 96;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const y0 = bb.min.y, y1 = bb.max.y, h = Math.max(1e-6, y1 - y0);
  const rMax = new Float32Array(LEV);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), x = pos.getX(i), z = pos.getZ(i);
    const li = Math.min(LEV - 1, Math.max(0, Math.floor(((y - y0) / h) * LEV)));
    const r = Math.hypot(x, z);
    if (r > rMax[li]) rMax[li] = r;
  }
  // fill empty levels by interpolation so the profile is continuous
  for (let i = 0; i < LEV; i++) {
    if (rMax[i] > 0) continue;
    let a = i - 1, b = i + 1;
    while (a >= 0 && rMax[a] === 0) a--;
    while (b < LEV && rMax[b] === 0) b++;
    const va = a >= 0 ? rMax[a] : 0, vb = b < LEV ? rMax[b] : 0;
    rMax[i] = a >= 0 && b < LEV ? va + (vb - va) * ((i - a) / (b - a)) : Math.max(va, vb);
  }
  const rAt = t => {
    const f = Math.min(LEV - 1, Math.max(0, t * (LEV - 1)));
    const i = Math.floor(f), frac = f - i;
    return rMax[i] + (rMax[Math.min(LEV - 1, i + 1)] - rMax[i]) * frac;
  };

  const M = Math.max(3, Math.round(meridians));
  const R = Math.max(1, Math.round(rings));
  const pts = [];
  const push = (x1, ya, z1, x2, yb, z2) => pts.push(x1, ya, z1, x2, yb, z2);
  const STEPS = 40;
  // meridians: the profile, rotated
  for (let m = 0; m < M; m++) {
    const a = (m / M) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k < STEPS; k++) {
      const t0 = k / STEPS, t1 = (k + 1) / STEPS;
      const r0 = rAt(t0), r1 = rAt(t1);
      push(r0 * ca, y0 + t0 * h, r0 * sa, r1 * ca, y0 + t1 * h, r1 * sa);
    }
  }
  // rings: circles at each level
  const SEG = Math.max(24, M * 2);
  for (let r = 0; r <= R; r++) {
    const t = r / R;
    const rad = rAt(t), y = y0 + t * h;
    for (let k = 0; k < SEG; k++) {
      const a0 = (k / SEG) * Math.PI * 2, a1 = ((k + 1) / SEG) * Math.PI * 2;
      push(Math.cos(a0) * rad, y, Math.sin(a0) * rad, Math.cos(a1) * rad, y, Math.sin(a1) * rad);
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  return out;
}

export function meshWireframe (geo, detail = 40) {
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const span = Math.max(1e-6, Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z));
  const cell = span / Math.max(4, detail);
  const q = i => `${Math.round(pos.getX(i) / cell)},${Math.round(pos.getY(i) / cell)},${Math.round(pos.getZ(i) / cell)}`;
  const seen = new Set();
  const pts = [];
  for (let t = 0; t < pos.count / 3; t++) {
    const i0 = t * 3, i1 = t * 3 + 1, i2 = t * 3 + 2;
    const k = [q(i0), q(i1), q(i2)];
    const pairs = [[0, 1], [1, 2], [2, 0]];
    for (const [a, b] of pairs) {
      if (k[a] === k[b]) continue;
      const key = k[a] < k[b] ? k[a] + '|' + k[b] : k[b] + '|' + k[a];
      if (seen.has(key)) continue;
      seen.add(key);
      const ia = t * 3 + a, ib = t * 3 + b;
      pts.push(pos.getX(ia), pos.getY(ia), pos.getZ(ia), pos.getX(ib), pos.getY(ib), pos.getZ(ib));
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  return out;
}

/** Every Nth vertex, so the point cloud reads as points and not as a solid. */
export function decimatePoints (geo, every = 1) {
  const n = Math.max(1, Math.round(every));
  if (n === 1) return geo;
  const pos = geo.attributes.position;
  const keep = [];
  for (let i = 0; i < pos.count; i += n) keep.push(i);
  const out = new BufferGeometry();
  const put = (name, comps) => {
    const src = geo.attributes[name];
    if (!src) return;
    const arr = new Float32Array(keep.length * comps);
    keep.forEach((idx, j) => {
      for (let k = 0; k < comps; k++) arr[j * comps + k] = src.array[idx * comps + k];
    });
    out.setAttribute(name, new BufferAttribute(arr, comps));
  };
  put('position', 3); put('normal', 3); put('uv', 2);
  put('aCenter', 3); put('aDir', 3); put('aAxis', 3); put('aRand', 1);
  return out;
}
