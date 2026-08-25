/**
 * bowlMaterial.js — art-directable copper. Deliberately not a PBR material:
 * every term is its own knob so the bowl can be pushed from "the supplied bake,
 * untouched" all the way to "pure procedural metal lit by a 360 environment".
 *
 *   base       procedural copper  <->  baked texture        (mapMix)
 *   normal     hammered dents + grain                       (hammered, noise)
 *   diffuse    wrapped lambert from one virtual key light    (wrap, lightIntensity)
 *   env        equirect reflection, mip-biased by roughness  (envIntensity, reflectivity)
 *   spec       Blinn-Phong with brushed streaks              (specular, aniso)
 *   fresnel    rim term                                      (fresnel)
 *   patina     cool oxidation in the recesses                (patina)
 *
 * NOTE ON COLOUR SPACE — nothing is decoded by hand. On WebGL2 three uploads an
 * sRGB texture with an sRGB internal format, so texture2D() already returns
 * linear, and THREE.Color converts hex uniforms into the linear working space on
 * assignment. Decoding again crushes the darks and over-saturates everything.
 */

import { ShaderMaterial, Color, Vector2, Vector3 } from 'three';
import { SHATTER_DECL, shatterUniforms, syncShatter } from './shaderChunks.js';

const vert = /* glsl */`
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vObjPos;
varying vec2 vScreen;
varying float vRand;
varying vec3 vRestPos;
varying vec3 vIdealN;
varying vec3 vIdealNW;
uniform sampler2D uProfile;
uniform float uHasProfile, uProfY0, uProfH;
uniform vec3 uObjSize;
${SHATTER_DECL}
void main () {
  vUv = uv;
  vRand = aRand;
  vRestPos = position;

  /* the ideal normal of a solid of revolution, from the recovered profile ---- */
  vec3 ideal = normal;
  if (uHasProfile > 0.5) {
    float t = clamp((position.y - uProfY0) / max(uProfH, 1e-6), 0.0, 1.0);
    vec2 pn = texture2D(uProfile, vec2(t, 0.5)).xy * 2.0 - 1.0;
    float az = atan(position.z, position.x);
    vec3 na = normalize(vec3(pn.x * cos(az), pn.y, pn.x * sin(az)));
    na = dot(na, normal) < 0.0 ? -na : na;      // inner wall faces the other way
    // The azimuth is meaningless ON the axis, so the analytic normal fans out
    // there and the specular fires a starburst from the bottom of the bowl.
    // Hand the geometry back its own normal as we approach the centre.
    float axis = smoothstep(0.0, uObjSize.x * 0.13, length(position.xz));
    ideal = normalize(mix(normal, na, axis));
  }

  vec3 n = normal;
  vec3 p = shatterN(position, n, ideal);
  vObjPos = p;
  vNormal = normalize(normalMatrix * n);
  vWorldNormal = normalize(mat3(modelMatrix) * n);
  vIdealN = normalize(normalMatrix * ideal);
  vIdealNW = normalize(mat3(modelMatrix) * ideal);
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorldPos = world.xyz;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
  vScreen = gl_Position.xy / max(1e-5, gl_Position.w) * 0.5 + 0.5;
}`;

const frag = /* glsl */`
precision highp float;
uniform sampler2D uMap, uEnv;
uniform float uHasMap, uHasEnv, uMapMix, uMapColor;
uniform float uExposure, uContrast, uSaturation;
uniform vec3 uBase, uTint, uLightColor, uAmbientColor, uSpecColor, uFresnelColor, uPatinaColor;
uniform vec3 uLightDir;
uniform float uLightIntensity, uAmbient, uWrap;
uniform float uMetal, uRough, uReflectivity, uEnvIntensity, uEnvRotation, uEnvBlur;
uniform float uSpecular, uFresnel, uFresnelPower;
uniform float uAniso, uAnisoFreq;
uniform float uNoise, uNoiseScale, uHammer, uHammerScale, uPatina;
uniform sampler2D uVideo;
uniform float uHasVideo, uVideoMix, uVideoMode, uVideoGain, uVideoAspect;
uniform vec2 uRes;
uniform float uBuildOn, uBuild, uBuildMode, uBuildScale, uBuildEdge, uBuildGlow;
uniform vec3 uBuildColor, uObjSize;
uniform float uSmooth, uSmoothGate, uBakeBlur;

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec3 vWorldPos;
varying vec3 vObjPos;
varying vec2 vScreen;
varying float vRand;
varying vec3 vRestPos;
varying vec3 vIdealN;
varying vec3 vIdealNW;

const float PI = 3.141592653589793;

vec3 hash3 (vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
           dot(p, vec3(269.5, 183.3, 246.1)),
           dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123) * 2.0 - 1.0;
}
float noise3 (vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dot(hash3(i + vec3(0,0,0)), f - vec3(0,0,0)),
                     dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                 mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)),
                     dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
             mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)),
                     dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                 mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)),
                     dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z) * 0.5 + 0.5;
}
float fbm (vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise3(p); p *= 2.03; a *= 0.5; }
  return v;
}
float lum (vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 sampleEnv (vec3 dir, float blur) {
  float a = atan(dir.z, dir.x) + uEnvRotation;
  vec2 uv = vec2(a / (2.0 * PI) + 0.5, acos(clamp(dir.y, -1.0, 1.0)) / PI);
  return texture2D(uEnv, uv, blur * 7.0).rgb;
}

/* cover-fit a video into a unit uv rect */
vec2 coverUV (vec2 uv, float srcAspect, float dstAspect) {
  vec2 c = uv - 0.5;
  if (dstAspect > srcAspect) c.y *= srcAspect / dstAspect;
  else c.x *= dstAspect / srcAspect;
  return c + 0.5;
}

void main () {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(-vViewPos);

  /* build-up: the surface materialises out of nothing ---------------------- */
  float buildEdge = 0.0;
  if (uBuildOn > 0.5) {
    float bt;
    if (uBuildMode < 0.5)      bt = fbm(vRestPos * uBuildScale);
    else if (uBuildMode < 1.5) bt = clamp(vRestPos.y / max(uObjSize.y, 1e-5) + 0.5, 0.0, 1.0);
    else if (uBuildMode < 2.5) bt = 1.0 - clamp(vRestPos.y / max(uObjSize.y, 1e-5) + 0.5, 0.0, 1.0);
    else                       bt = clamp(length(vRestPos.xz) / max(uObjSize.x * 0.5, 1e-5), 0.0, 1.0);
    bt = mix(bt, vRand, 0.15);
    float thr = mix(-uBuildEdge, 1.0 + uBuildEdge, clamp(uBuild, 0.0, 1.0));
    if (bt > thr) discard;
    buildEdge = 1.0 - clamp((thr - bt) / max(uBuildEdge, 1e-4), 0.0, 1.0);
  }

  /* smoothing: lean on the ideal lathe normal, but only where the mesh already
     agrees with it — the walls go glass-smooth, the rim and foot keep their form */
  if (uSmooth > 0.001) {
    vec3 Ia = normalize(vIdealN);
    float agree = smoothstep(uSmoothGate, 1.0, dot(N, Ia));
    N = normalize(mix(N, Ia, uSmooth * agree));
  }

  /* one noise field, reused for dents, grain, streaks and patina ----------- */
  // the REST position, not the displaced one: the surface keeps its own texture
  // while the shards fly instead of the pattern swimming across them
  vec3 hp = vRestPos * uHammerScale;
  float e = 0.06;
  float h  = fbm(hp) - 0.5;
  float hx = fbm(hp + vec3(e, 0.0, 0.0)) - 0.5;
  float hz = fbm(hp + vec3(0.0, 0.0, e)) - 0.5;
  float grain = noise3(vRestPos * uNoiseScale) - 0.5;
  vec3 bump = vec3(hx - h, grain * 0.35, hz - h) * (uHammer * 2.2 + uNoise * 0.4);
  N = normalize(N + bump);
  vec3 Nw = normalize(vWorldNormal + bump);
  if (uSmooth > 0.001) {
    vec3 Iw = normalize(vIdealNW);
    float agreeW = smoothstep(uSmoothGate, 1.0, dot(normalize(vWorldNormal), Iw));
    Nw = normalize(mix(Nw, normalize(Iw + bump), uSmooth * agreeW));
  }

  /* base ------------------------------------------------------------------ */
  // The bake carries the form — hammer marks, occlusion, the rim highlight — so
  // its LUMINANCE modulates the copper, while its hue only bleeds in as far as
  // uMapColor allows. That keeps the metal the colour you picked.
  vec3 baked = uHasMap > 0.5 ? texture2D(uMap, vUv, uBakeBlur * 6.0).rgb : vec3(0.5);
  float form = mix(1.0, clamp(lum(baked) * 2.0, 0.0, 2.0), uMapMix * uHasMap);
  vec3 albedo = mix(uBase, baked, uMapColor * uHasMap) * form;
  albedo = mix(albedo, uPatinaColor, uPatina * smoothstep(0.35, 0.75, fbm(vRestPos * 9.0)));

  /* video on the mesh ----------------------------------------------------- */
  vec3 vid = vec3(0.0);
  float vidOn = 0.0;
  if (uHasVideo > 0.5 && uVideoMix > 0.001) {
    vec2 vuv;
    if (uVideoMode < 0.5) vuv = coverUV(vUv, uVideoAspect, 1.0);
    else if (uVideoMode < 1.5) vuv = coverUV(vScreen, uVideoAspect, max(uRes.x, 1.0) / max(uRes.y, 1.0));
    else {
      vec3 I = normalize(vWorldPos - cameraPosition);
      vec3 r = reflect(I, normalize(vWorldNormal));
      float a = atan(r.z, r.x) + uEnvRotation;
      vuv = vec2(a / (2.0 * PI) + 0.5, acos(clamp(r.y, -1.0, 1.0)) / PI);
    }
    vid = texture2D(uVideo, clamp(vuv, 0.0, 1.0)).rgb * uVideoGain;
    vidOn = clamp(uVideoMix, 0.0, 1.0);
    if (uVideoMode < 1.5) albedo = mix(albedo, vid * form, vidOn);
  }

  /* key light ------------------------------------------------------------- */
  vec3 L = normalize(uLightDir);
  float diff = clamp((dot(N, L) + uWrap) / (1.0 + uWrap), 0.0, 1.0);
  vec3 col = albedo * (uAmbientColor * uAmbient + uLightColor * uLightIntensity * diff);

  /* environment ----------------------------------------------------------- */
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  if (uHasEnv > 0.5) {
    vec3 I = normalize(vWorldPos - cameraPosition);
    vec3 refl = reflect(I, Nw);
    vec3 env = sampleEnv(refl, uEnvBlur * (0.35 + uRough));
    float f = mix(0.05, 1.0, pow(1.0 - ndv, 5.0));
    // metal tints its reflection with the base colour; dielectric keeps it white
    vec3 envTint = mix(vec3(1.0), albedo, uMetal);
    col = mix(col, env * envTint, clamp(uReflectivity * uEnvIntensity * mix(f, 0.85, uMetal), 0.0, 1.0));
    col += env * envTint * uEnvIntensity * 0.15 * uMetal;
  }

  /* specular + brushed streaks -------------------------------------------- */
  vec3 H = normalize(L + V);
  float shininess = clamp(2.0 / max(0.0001, pow(uRough, 4.0)) - 2.0, 1.0, 4096.0);
  float spec = pow(max(dot(N, H), 0.0), shininess) * (shininess + 8.0) / 25.13;
  // Turned streaks follow the lathe, so they are a function of the angle — which
  // has no meaning ON the axis. Left alone it spins there and fires a starburst
  // out of the middle of the bowl, obvious the moment the bowl gets big.
  float ang = atan(vRestPos.z, vRestPos.x);
  float axial = smoothstep(0.0, uObjSize.x * 0.16, length(vRestPos.xz));
  float streak = 0.5 + 0.5 * sin(ang * uAnisoFreq + h * 4.0);
  spec *= mix(1.0, mix(1.0, streak * 1.6, axial), clamp(uAniso, 0.0, 1.0));
  col += uSpecColor * spec * uSpecular;

  col += uFresnelColor * pow(1.0 - ndv, uFresnelPower) * uFresnel;
  if (vidOn > 0.0 && uVideoMode >= 1.5) {
    float fv = mix(0.08, 1.0, pow(1.0 - ndv, 4.0));
    col = mix(col, vid * mix(vec3(1.0), albedo, uMetal * 0.6), vidOn * mix(fv, 0.9, uMetal));
  }

  col *= uTint;
  col *= 1.0 + grain * uNoise;
  col += uBuildColor * buildEdge * uBuildGlow;

  /* grade ------------------------------------------------------------------ */
  col *= uExposure;
  col = (col - 0.5) * uContrast + 0.5;
  col = mix(vec3(lum(col)), col, uSaturation);

  gl_FragColor = vec4(max(col, 0.0), 1.0);
  #include <colorspace_fragment>
}`;

export function createBowlMaterial () {
  return new ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uMap: { value: null }, uHasMap: { value: 0 }, uMapMix: { value: 0.6 }, uMapColor: { value: 0.12 },
      uEnv: { value: null }, uHasEnv: { value: 0 },
      uBase: { value: new Color('#c98f68') }, uTint: { value: new Color('#ffffff') },
      uLightColor: { value: new Color('#fff2e0') }, uAmbientColor: { value: new Color('#cfd8e2') },
      uSpecColor: { value: new Color('#fff0dd') }, uFresnelColor: { value: new Color('#ffd9b3') },
      uPatinaColor: { value: new Color('#7fa79b') },
      uLightDir: { value: new Vector3(-0.4, 0.8, 0.5) },
      uLightIntensity: { value: 0.62 }, uAmbient: { value: 0.42 }, uWrap: { value: 0.62 },
      uMetal: { value: 0.85 }, uRough: { value: 0.34 }, uReflectivity: { value: 0.9 },
      uEnvIntensity: { value: 0.55 }, uEnvRotation: { value: 0 }, uEnvBlur: { value: 0.35 },
      uSpecular: { value: 0.3 }, uFresnel: { value: 0.2 }, uFresnelPower: { value: 3 },
      uAniso: { value: 0.1 }, uAnisoFreq: { value: 38 },
      uNoise: { value: 0.04 }, uNoiseScale: { value: 26 },
      uHammer: { value: 0.06 }, uHammerScale: { value: 16 }, uPatina: { value: 0 },
      uExposure: { value: 1.06 }, uContrast: { value: 1.02 }, uSaturation: { value: 0.94 },
      uVideo: { value: null }, uHasVideo: { value: 0 }, uVideoMix: { value: 0 },
      uVideoMode: { value: 0 }, uVideoGain: { value: 1 }, uVideoAspect: { value: 16 / 9 },
      uRes: { value: new Vector2(1, 1) },
      uBuildOn: { value: 0 }, uBuild: { value: 1 }, uBuildMode: { value: 0 },
      uBuildScale: { value: 9 }, uBuildEdge: { value: 0.12 }, uBuildGlow: { value: 1.2 },
      uBuildColor: { value: new Color('#ffb27a') }, uObjSize: { value: new Vector3(0.27, 0.11, 0.27) },
      uProfile: { value: null }, uHasProfile: { value: 0 }, uProfY0: { value: 0 }, uProfH: { value: 1 },
      uSmooth: { value: 0.85 }, uSmoothGate: { value: 0.3 }, uBakeBlur: { value: 0.25 },
      ...shatterUniforms()
    }
  });
}

const _dir = new Vector3();

/** Push panel values into the uniforms. Called on change, not per frame. */
export function syncBowlMaterial (mat, s) {
  const u = mat.uniforms;
  u.uMapMix.value = s.mapMix;
  u.uMapColor.value = s.mapColor;
  u.uBase.value.set(s.baseColor);
  u.uTint.value.set(s.tint);
  u.uLightColor.value.set(s.lightColor);
  u.uAmbientColor.value.set(s.ambientColor);
  u.uSpecColor.value.set(s.specColor);
  u.uFresnelColor.value.set(s.fresnelColor);
  u.uPatinaColor.value.set(s.patinaColor);
  const az = s.lightAz * Math.PI / 180, el = s.lightEl * Math.PI / 180;
  _dir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  u.uLightDir.value.copy(_dir);
  u.uLightIntensity.value = s.lightIntensity;
  u.uAmbient.value = s.ambient;
  u.uWrap.value = s.wrap;
  u.uMetal.value = s.metal;
  u.uRough.value = s.roughness;
  u.uReflectivity.value = s.reflectivity;
  u.uEnvIntensity.value = s.envIntensity;
  u.uEnvRotation.value = s.envRotation * Math.PI / 180;
  u.uEnvBlur.value = s.envBlur;
  u.uSpecular.value = s.specular;
  u.uFresnel.value = s.fresnel;
  u.uFresnelPower.value = s.fresnelPower;
  u.uAniso.value = s.aniso;
  u.uAnisoFreq.value = s.anisoFreq;
  u.uNoise.value = s.noiseAmount;
  u.uNoiseScale.value = s.noiseScale;
  u.uHammer.value = s.hammered;
  u.uHammerScale.value = s.hammerScale;
  u.uPatina.value = s.patina;
  u.uExposure.value = s.exposure;
  u.uContrast.value = s.contrast;
  u.uSaturation.value = s.saturation;

  u.uSmooth.value = s.smoothSurface;
  u.uSmoothGate.value = s.smoothGate;
  u.uBakeBlur.value = s.bakeBlur;

  const build = s.bowlDisplay === 'assemble';
  u.uBuildOn.value = build ? 1 : 0;
  u.uBuildMode.value = { noise: 0, up: 1, down: 2, radial: 3 }[s.buildMode] ?? 0;
  u.uBuildScale.value = s.buildScale;
  u.uBuildEdge.value = s.buildEdge;
  u.uBuildGlow.value = s.buildGlow;
  u.uBuildColor.value.set(s.buildColor);

  u.uVideoMix.value = s.videoFile ? s.videoMix : 0;
  u.uVideoMode.value = { uv: 0, screen: 1, reflect: 2 }[s.videoMap] ?? 0;
  u.uVideoGain.value = s.videoGain;

  syncShatter(u, s);
  mat.wireframe = s.wireframe;
}
