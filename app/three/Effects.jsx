/**
 * Effects.jsx — the post chain.
 *
 *   RenderPass -> Bloom -> Look (lens, focus, sharpen, halation, grade, grain)
 *   -> OutputPass
 *
 * Two things about a transparent canvas make this less standard than usual:
 * three's ShaderPass quads default to NormalBlending and would composite over
 * stale buffer contents, and UnrealBloomPass blends its glow in with alpha = 1,
 * which turns the whole page opaque. Both are corrected below.
 */

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  Vector2, HalfFloatType, WebGLRenderTarget, NoBlending,
  CustomBlending, AddEquation, OneFactor
} from 'three';
import { useStore, get } from '../store.js';

const LookShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexel: { value: new Vector2(1 / 1024, 1 / 1024) },
    uExposure: { value: 1 }, uContrast: { value: 1 }, uSaturation: { value: 1 },
    uTemp: { value: 0 }, uTint: { value: 0 }, uLift: { value: 0 },
    uVignette: { value: 0.05 }, uVignetteSize: { value: 0.85 },
    uGrain: { value: 0.018 }, uChroma: { value: 0.0012 },
    uSoftFocus: { value: 0 }, uFocusRadius: { value: 0.45 },
    uSharpen: { value: 0.12 }, uDistortion: { value: 0 }, uHalation: { value: 0 },
    uDither: { value: 1 }, uTime: { value: 0 }, uAspect: { value: 1 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform vec2 uTexel;
    uniform float uExposure, uContrast, uSaturation, uTemp, uTint, uLift;
    uniform float uVignette, uVignetteSize, uGrain, uChroma;
    uniform float uSoftFocus, uFocusRadius, uSharpen, uDistortion, uHalation, uDither;
    uniform float uTime, uAspect;

    float lum (vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    float hash (vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main () {
      vec2 d = vUv - 0.5;
      vec2 uv = vUv + d * dot(d, d) * uDistortion;          // lens distortion

      vec4 c = texture2D(tDiffuse, uv);
      if (uChroma > 0.00001) {                              // radial chromatic aberration
        vec2 off = d * uChroma;
        c.r = texture2D(tDiffuse, uv + off).r;
        c.b = texture2D(tDiffuse, uv - off).b;
      }

      /* one small blur, reused for soft focus, sharpen and halation --------- */
      float need = max(max(uSoftFocus, uSharpen), uHalation);
      vec4 blur = c;
      if (need > 0.001) {
        float rad = 1.0 + uSoftFocus * 6.0;
        vec2 t = uTexel * rad;
        blur  = texture2D(tDiffuse, uv + vec2( t.x, 0.0));
        blur += texture2D(tDiffuse, uv + vec2(-t.x, 0.0));
        blur += texture2D(tDiffuse, uv + vec2(0.0,  t.y));
        blur += texture2D(tDiffuse, uv + vec2(0.0, -t.y));
        blur += texture2D(tDiffuse, uv + t * 0.7);
        blur += texture2D(tDiffuse, uv - t * 0.7);
        blur += texture2D(tDiffuse, uv + vec2(t.x, -t.y) * 0.7);
        blur += texture2D(tDiffuse, uv + vec2(-t.x, t.y) * 0.7);
        blur /= 8.0;
      }
      if (uSoftFocus > 0.001) {
        float f = smoothstep(uFocusRadius * 0.5, uFocusRadius * 1.6, length(d * vec2(uAspect, 1.0)));
        c = mix(c, blur, f * uSoftFocus);
      }
      if (uSharpen > 0.001) c.rgb += (c.rgb - blur.rgb) * uSharpen;
      if (uHalation > 0.001) {
        float b = smoothstep(0.55, 1.0, lum(blur.rgb));
        vec3 warm = blur.rgb * vec3(1.15, 0.86, 0.62);
        c.rgb += warm * b * uHalation;
        c.a = max(c.a, b * uHalation * 0.6);
      }

      /* grade --------------------------------------------------------------- */
      c.rgb *= uExposure;
      c.rgb += uLift * (1.0 - c.rgb);
      c.rgb *= vec3(1.0 + uTemp * 0.22, 1.0 + uTint * 0.12, 1.0 - uTemp * 0.22);
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb = mix(vec3(lum(c.rgb)), c.rgb, uSaturation);

      float v = 1.0 - smoothstep(uVignetteSize * 0.5, uVignetteSize, length(d * vec2(uAspect, 1.0)));
      float vig = mix(1.0, v, clamp(uVignette, 0.0, 1.5));
      c.rgb *= vig;
      c.a = max(c.a, (1.0 - vig) * 0.9);                    // the vignette darkens the page too

      if (uGrain > 0.0001) {
        float g = hash(vUv * vec2(1920.0, 1080.0) + uTime) - 0.5;
        c.rgb += g * uGrain;
        c.a = max(c.a, abs(g) * uGrain * 2.0);
      }
      if (uDither > 0.5) c.rgb += (hash(vUv * 811.0 + 0.13) - 0.5) / 255.0;

      gl_FragColor = vec4(max(c.rgb, 0.0), clamp(c.a, 0.0, 1.0));
    }`
};

export default function Effects () {
  const { gl, scene, camera, size } = useThree();
  const msaa = useStore(s => s.msaa);

  const { composer, bloom, look } = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa });
    const composer = new EffectComposer(gl, target);
    const render = new RenderPass(scene, camera);
    render.clearAlpha = 0;
    const bloom = new UnrealBloomPass(new Vector2(size.width, size.height), 0.2, 0.7, 0.85);

    // UnrealBloomPass blends with alpha = 1 everywhere, which would make the
    // transparent canvas opaque. Give the blend an alpha equal to the glow's own
    // luminance and add it, so the halo carries exactly as much coverage as light.
    bloom.blendMaterial.fragmentShader = `
      uniform float opacity; uniform sampler2D tDiffuse; varying vec2 vUv;
      void main () {
        vec4 t = texture2D(tDiffuse, vUv);
        float l = dot(t.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor = vec4(t.rgb * opacity, clamp(l * opacity, 0.0, 1.0));
      }`;
    Object.assign(bloom.blendMaterial, {
      blending: CustomBlending,
      blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
      blendEquationAlpha: AddEquation, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
      needsUpdate: true
    });

    const look = new ShaderPass(LookShader);
    const output = new OutputPass();
    for (const pass of [look, output]) {
      const mat = pass.fsQuad?.material || pass.material;
      if (mat) { mat.blending = NoBlending; mat.transparent = false; }
    }
    composer.addPass(render);
    composer.addPass(bloom);
    composer.addPass(look);
    composer.addPass(output);
    return { composer, bloom, look };
  }, [gl, scene, camera, msaa]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const s = get();
    const dpr = Math.min(window.devicePixelRatio || 1, s.dprCap);
    composer.setSize(size.width, size.height);
    composer.setPixelRatio(dpr);
    bloom.setSize(size.width * dpr, size.height * dpr);
    look.uniforms.uAspect.value = size.width / Math.max(1, size.height);
    look.uniforms.uTexel.value.set(1 / (size.width * dpr), 1 / (size.height * dpr));
    try { composer.render(0); } catch (_) { /* first frame */ }
  }, [composer, bloom, look, size]);

  useEffect(() => () => composer.dispose(), [composer]);

  useFrame((state, dt) => {
    const s = get();
    // Always render through the composer: OutputPass owns the colour-space
    // encode, so bypassing it would change how everything looks.
    bloom.enabled = s.postEnabled && s.bloomStrength > 0.001;
    look.enabled = s.postEnabled;
    bloom.strength = s.bloomStrength;
    bloom.radius = s.bloomRadius;
    bloom.threshold = s.bloomThreshold;
    const u = look.uniforms;
    u.uExposure.value = s.postExposure;
    u.uContrast.value = s.postContrast;
    u.uSaturation.value = s.postSaturation;
    u.uTemp.value = s.temperature;
    u.uTint.value = s.postTint;
    u.uLift.value = s.lift;
    u.uVignette.value = s.vignette;
    u.uVignetteSize.value = s.vignetteSize;
    u.uGrain.value = s.grain;
    u.uChroma.value = s.chroma;
    u.uSoftFocus.value = s.softFocus;
    u.uFocusRadius.value = s.softFocusRadius;
    u.uSharpen.value = s.sharpen;
    u.uDistortion.value = s.distortion;
    u.uHalation.value = s.scanline;
    u.uDither.value = s.dither ? 1 : 0;
    if (s.grainAnimate) u.uTime.value = (u.uTime.value + dt * 60) % 1000;
    composer.render(dt);
  }, 1);

  return null;
}
