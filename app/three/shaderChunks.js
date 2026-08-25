/**
 * shaderChunks.js — GLSL shared by the bowl, its wireframe and its particles,
 * so all three come apart in exactly the same way.
 */

/** Uniform + attribute declarations for the shard displacement. */
export const SHATTER_DECL = /* glsl */`
uniform float uExplode, uExplodeSpread, uExplodeSpin, uExplodeGravity, uExplodeScatter, uExplodeVary, uShardScale, uObjW;
attribute vec3 aCenter;
attribute vec3 aDir;
attribute vec3 aAxis;
attribute float aRand;

vec3 rotAxis (vec3 v, vec3 axis, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

/* Displace one vertex by its shard's flight, carrying two normals with it. */
vec3 shatterN (vec3 p, inout vec3 n, inout vec3 n2) {
  if (uExplode < 0.0001) return p;
  float e = clamp(uExplode, 0.0, 6.0) * mix(1.0, 0.3 + aRand * 0.9, uExplodeVary);
  vec3 local = p - aCenter;
  float ang = e * uExplodeSpin * (aRand * 2.0 - 1.0);
  local = rotAxis(local, aAxis, ang);
  n = rotAxis(n, aAxis, ang);
  n2 = rotAxis(n2, aAxis, ang);
  vec3 off = aDir * (e * uExplodeSpread);
  off += aAxis * (e * uExplodeScatter * (aRand - 0.5));
  off.y -= uExplodeGravity * e * e;
  return aCenter + local * mix(1.0, uShardScale, min(e, 1.0)) + off * uObjW;
}

vec3 shatter (vec3 p, inout vec3 n) {
  vec3 spare = n;
  return shatterN(p, n, spare);
}
`;

/** Fresh uniform objects for a material that uses SHATTER_DECL. */
export const shatterUniforms = () => ({
  uExplode: { value: 0 },
  uExplodeSpread: { value: 0.9 },
  uExplodeSpin: { value: 2.2 },
  uExplodeGravity: { value: 0.25 },
  uExplodeScatter: { value: 0.35 },
  uExplodeVary: { value: 0.6 },
  uShardScale: { value: 1 },
  uObjW: { value: 0.27 }
});

export function syncShatter (u, s, objW) {
  u.uExplode.value = s.explode;
  u.uExplodeSpread.value = s.explodeSpread;
  u.uExplodeSpin.value = s.explodeSpin;
  u.uExplodeGravity.value = s.explodeGravity;
  u.uExplodeScatter.value = s.explodeScatter;
  u.uExplodeVary.value = s.explodeVary;
  u.uShardScale.value = s.shardScale;
  if (objW) u.uObjW.value = objW;
}
