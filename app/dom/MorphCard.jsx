/**
 * MorphCard.jsx — the card's picture, morphed rather than slid.
 *
 * This is reactbits' MorphSlider, adapted from a self-driving carousel into a
 * DISPLAY that follows an external index: the ring decides which topic is
 * selected, so the component is told where to go rather than deciding for itself.
 * Two changes make that work — `goToIndex` (the original could only step by one)
 * and a re-entrant morph that retargets mid-flight, because the ring can spin
 * through five topics before the first transition has finished.
 *
 * The shader is the original: an fbm-warped melt with a little chromatic
 * aberration and a slow idle drift, over a `coverUV` that behaves like
 * background-size: cover so photographs of any aspect fill the frame.
 */

import { useEffect, useRef } from 'react';
import { Renderer, Triangle, Program, Mesh, Texture } from 'ogl';
import gsap from 'gsap';
import { useStore } from '../store.js';
import { MORPH_IMAGES } from '../lib/morphImages.js';

const TRANSITIONS = { melt: 0, ripple: 1, shear: 2, swirl: 3 };

const vertexShader = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main () {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = `
precision highp float;

uniform sampler2D tCurrent;
uniform sampler2D tNext;
uniform vec2 uResolution;
uniform vec2 uCurrentSize;
uniform vec2 uNextSize;
uniform float uProgress;
uniform float uDir;
uniform int uMode;
uniform float uIntensity;
uniform float uScale;
uniform float uAberration;
uniform float uDrift;
uniform float uTime;
uniform float uReduce;
uniform vec2 uPointer;
uniform vec3 uOverlay;
uniform float uVignette;

varying vec2 vUv;

const float PI = 3.14159265359;

float hash11 (float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash21 (vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise (vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm (vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v;
}

mat2 rot (float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

vec2 coverUV (vec2 uv, vec2 res, vec2 img) {
  float rA = res.x / max(res.y, 1.0);
  float iA = img.x / max(img.y, 1.0);
  vec2 s = vec2(1.0);
  float ratio = rA / max(iA, 0.0001);
  if (ratio > 1.0) s.y = 1.0 / ratio; else s.x = ratio;
  return (uv - 0.5) * s + 0.5;
}

void main () {
  float p = clamp(uProgress, 0.0, 1.0);
  float env = sin(p * PI);

  vec2 uv = vUv;
  uv += vec2(sin(uTime * 0.25 + uv.y * 4.0), cos(uTime * 0.22 + uv.x * 4.0)) * uDrift * 0.008;
  uv = (uv - 0.5) * (1.0 - uDrift * 0.02 * sin(uTime * 0.4)) + 0.5;

  vec2 uvC = uv;
  vec2 uvN = uv;
  float m = smoothstep(0.0, 1.0, p);

  if (uReduce < 0.5) {
    if (uMode == 3) {
      vec2 c = uv - 0.5;
      float r = length(c);
      float ang = env * uIntensity * 3.5 * (1.0 - r);
      uvC = rot(ang) * c + 0.5;
      uvN = rot(-ang) * c + 0.5;
    } else if (uMode == 1) {
      float d = distance(uv, uPointer);
      float ring = p * 1.6;
      float wave = sin((d - ring) * 30.0) * env;
      vec2 dir = normalize(uv - uPointer + 1e-4);
      vec2 disp = dir * wave * uIntensity * 0.25;
      uvC = uv + disp;
      uvN = uv + disp * 0.6;
      m = 1.0 - smoothstep(ring - 0.03, ring + 0.03, d);
    } else if (uMode == 2) {
      float slices = 14.0;
      float row = floor(uv.y * slices);
      float rnd = hash11(row);
      vec2 disp = vec2((rnd - 0.5) * env * uIntensity * 0.6, 0.0);
      uvC = uv + disp;
      uvN = uv + disp;
      float localX = uDir > 0.0 ? uv.x : 1.0 - uv.x;
      float th = p * 1.5 - 0.25 + (rnd - 0.5) * 0.25;
      m = 1.0 - smoothstep(th - 0.06, th + 0.06, localX);
    } else {
      float nn = fbm(uv * uScale + uTime * 0.03);
      float warp = fbm(uv * uScale * 1.7 - uTime * 0.02);
      vec2 g = vec2(nn, warp) - 0.5;
      uvC = uv + g * uIntensity * 0.5 * p;
      uvN = uv - g * uIntensity * 0.5 * (1.0 - p);
      m = smoothstep(nn - 0.15, nn + 0.15, p);
    }
  }

  vec2 sC = coverUV(uvC, uResolution, uCurrentSize);
  vec2 sN = coverUV(uvN, uResolution, uNextSize);

  float ca = uReduce < 0.5 ? uAberration * env * 0.03 : 0.0;

  vec3 colC = vec3(
    texture2D(tCurrent, sC + vec2(ca, 0.0)).r,
    texture2D(tCurrent, sC).g,
    texture2D(tCurrent, sC - vec2(ca, 0.0)).b
  );
  vec3 colN = vec3(
    texture2D(tNext, sN + vec2(ca, 0.0)).r,
    texture2D(tNext, sN).g,
    texture2D(tNext, sN - vec2(ca, 0.0)).b
  );

  vec3 col = mix(colC, colN, m);
  float vig = smoothstep(1.25, 0.25, length(uv - 0.5));
  col = mix(col, uOverlay, (1.0 - vig) * uVignette);

  gl_FragColor = vec4(col, 1.0);
}
`;

function fallbackTexture (gl) {
  const size = 4;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = 234; data[i * 4 + 1] = 230; data[i * 4 + 2] = 224; data[i * 4 + 3] = 255;
  }
  return new Texture(gl, { image: data, width: size, height: size, generateMipmaps: false });
}

const hexToRgb = hex => {
  let h = (hex || '#000000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

class MorphEngine {
  constructor (container, { images, startIndex, reduce, getOptions, dprCap = 2 }) {
    this.container = container;
    this.images = images;
    this.getOptions = getOptions;
    this.current = startIndex;
    this.pending = null;
    this.tween = null;

    this.renderer = new Renderer({ alpha: false, antialias: true, dpr: Math.min(window.devicePixelRatio || 1, dprCap) });
    this.gl = this.renderer.gl;
    this.gl.clearColor(0.92, 0.9, 0.88, 1);
    this.canvas = this.gl.canvas;
    this.canvas.className = 'it-morph__canvas';
    container.appendChild(this.canvas);

    this.textures = images.map(() => fallbackTexture(this.gl));
    this.sizes = images.map(() => [1, 1]);

    const o = getOptions();
    this.program = new Program(this.gl, {
      vertex: vertexShader,
      fragment: fragmentShader,
      uniforms: {
        tCurrent: { value: this.textures[this.current] },
        tNext: { value: this.textures[this.current] },
        uResolution: { value: [1, 1] },
        uCurrentSize: { value: this.sizes[this.current] },
        uNextSize: { value: this.sizes[this.current] },
        uProgress: { value: 0 },
        uDir: { value: 1 },
        uMode: { value: TRANSITIONS[o.transition] ?? 0 },
        uIntensity: { value: o.intensity },
        uScale: { value: o.scale },
        uAberration: { value: o.aberration },
        uDrift: { value: o.drift },
        uTime: { value: 0 },
        uReduce: { value: reduce ? 1 : 0 },
        uPointer: { value: [0.5, 0.5] },
        uOverlay: { value: hexToRgb(o.overlayColor) },
        uVignette: { value: o.vignette }
      }
    });
    this.mesh = new Mesh(this.gl, { geometry: new Triangle(this.gl), program: this.program });

    this.onLost = e => { e.preventDefault(); cancelAnimationFrame(this.raf); };
    this.canvas.addEventListener('webglcontextlost', this.onLost, false);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.load();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  load () {
    this.images.forEach((src, i) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
      img.onload = () => {
        const t = new Texture(this.gl, { generateMipmaps: false });
        t.image = img;
        this.textures[i] = t;
        this.sizes[i] = [img.naturalWidth || 1, img.naturalHeight || 1];
        if (i === this.current) {
          this.program.uniforms.tCurrent.value = t;
          this.program.uniforms.uCurrentSize.value = this.sizes[i];
        }
      };
    });
  }

  resize () {
    // LAYOUT pixels, not client-rect pixels. The card lives inside a scaled
    // container, so a rect measurement is in screen space and ogl would write it
    // back as a CSS size — leaving the canvas short by exactly the scale factor,
    // which shows as a pale strip down the edge of the picture.
    const w = Math.max(this.container.offsetWidth, 1);
    const h = Math.max(this.container.offsetHeight, 1);
    const rect = this.container.getBoundingClientRect();
    const scale = rect.width > 0 ? rect.width / w : 1;
    this.renderer.dpr = Math.min((window.devicePixelRatio || 1) * scale, 3);
    this.renderer.setSize(w, h);
    this.program.uniforms.uResolution.value = [this.gl.canvas.width, this.gl.canvas.height];
  }

  sync () {
    const o = this.getOptions();
    const u = this.program.uniforms;
    u.uMode.value = TRANSITIONS[o.transition] ?? 0;
    u.uIntensity.value = o.intensity;
    u.uScale.value = o.scale;
    u.uAberration.value = o.aberration;
    u.uDrift.value = o.drift;
    u.uVignette.value = o.vignette;
    u.uOverlay.value = hexToRgb(o.overlayColor);
  }

  loop (t) {
    this.program.uniforms.uTime.value = t * 0.001;
    if (!this.tween) this.sync();
    this.renderer.render({ scene: this.mesh });
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Morph to an absolute index. Never to the one already showing. */
  goToIndex (target, dir = 1) {
    // With four photographs and thirty-seven topics, neighbours often share one:
    // morphing an image into itself is a second of expensive nothing.
    if (target === this.current) { this.pending = null; return; }
    const o = this.getOptions();
    // a morph already running: land it first, then chase the new target
    if (this.tween) { this.pending = target; return; }
    this.sync();
    // a counter, so "did that fire twice?" is a measurement and not an argument
    if (typeof window !== 'undefined') window.__morphs = (window.__morphs || 0) + 1;
    const u = this.program.uniforms;
    u.tCurrent.value = this.textures[this.current];
    u.uCurrentSize.value = this.sizes[this.current];
    u.tNext.value = this.textures[target];
    u.uNextSize.value = this.sizes[target];
    u.uDir.value = dir;
    this.tween = gsap.fromTo(u.uProgress, { value: 0 }, {
      value: 1, duration: o.duration, ease: o.ease,
      onComplete: () => {
        this.current = target;
        u.tCurrent.value = this.textures[target];
        u.uCurrentSize.value = this.sizes[target];
        u.uProgress.value = 0;
        this.tween = null;
        const next = this.pending;
        this.pending = null;
        if (next != null && next !== target) this.goToIndex(next, dir);
      }
    });
  }

  destroy () {
    cancelAnimationFrame(this.raf);
    this.tween?.kill();
    this.ro.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.textures.forEach(t => { if (t?.texture) this.gl.deleteTexture(t.texture); });
    if (this.program?.program) this.gl.deleteProgram(this.program.program);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.canvas.parentNode?.removeChild(this.canvas);
  }
}

export default function MorphCard ({ index = 0, dir = 1 }) {
  const host = useRef();
  const engine = useRef(null);
  const opts = useRef();

  const transition = useStore(s => s.morphTransition);
  const duration = useStore(s => s.morphDuration);
  const ease = useStore(s => s.morphEase);
  const intensity = useStore(s => s.morphIntensity);
  const scale = useStore(s => s.morphScale);
  const aberration = useStore(s => s.morphAberration);
  const drift = useStore(s => s.morphDrift);
  const overlayColor = useStore(s => s.morphOverlay);
  const vignette = useStore(s => s.morphVignette);
  opts.current = { transition, duration, ease, intensity, scale, aberration, drift, overlayColor, vignette };

  useEffect(() => {
    if (!host.current) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const e = new MorphEngine(host.current, {
      images: MORPH_IMAGES, startIndex: 0, reduce, getOptions: () => opts.current
    });
    engine.current = e;
    return () => { e.destroy(); engine.current = null; };
  }, []);

  useEffect(() => { engine.current?.goToIndex(index, dir); }, [index, dir]);

  return <div className="it-morph" ref={host} />;
}
