/**
 * variants.js — concept directions for the hero.
 *
 * A direction is nothing more than a named diff against the defaults, exactly
 * like a preset — but it is treated as a first-class object in the inspector:
 * you pick one, you press play, and you watch the whole thing run
 * (preloader → hero intro → hero at rest) in that direction.
 *
 * The built-ins below are deliberately different *ideas*, not different colour
 * schemes: each one is a pitch. Duplicate the closest one and push it.
 */

import { DEFAULTS } from './schema.js';
import { useStore } from './store.js';

export const VARIANTS_KEY = 'insight-timer.directions.v1';

export const BUILTIN_VARIANTS = [
  {
    id: 'halo', name: 'Copper Halo', builtin: true,
    note: 'The reference: the bowl is set down, the ring of practices opens around it.',
    config: {}
  },
  {
    id: 'bake', name: 'Hammered Bake', builtin: true,
    note: 'The supplied bake at full strength — hammer marks and all. The reference look, kept for comparison.',
    config: {
      mapMix: 0.62, mapColor: 0.16, bakeBlur: 0.05, smoothSurface: 0.45, smoothGate: 0.5,
      hammered: 0.05, noiseAmount: 0.03, aniso: 0.1, anisoFreq: 38, roughness: 0.3, specular: 0.42
    }
  },
  {
    id: 'shatter', name: 'Shatter', builtin: true,
    note: 'The bowl arrives as pieces that fly together — and comes apart again when you spin the ring.',
    config: {
      bowlDisplay: 'shards', bowlIntro: 'implode', introExplode: 2.6, fractureShards: 46,
      explodeSpread: 1.05, explodeSpin: 2.6, explodeGravity: 0.18, explodeFromScroll: 0.7,
      bowlInDuration: 1.8, bowlInEase: 'expo.out', wobbleAmp: 3,
      bloomStrength: 0.42, shadowOpacity: 0.14, bowlSizeNav: 120
    }
  },
  {
    id: 'assembly', name: 'Assembly', builtin: true,
    note: 'A wireframe first, then the copper grows through it from the base up.',
    config: {
      bowlDisplay: 'assemble', bowlIntro: 'assemble', buildMode: 'up', buildEdge: 0.16,
      buildGlow: 2.4, buildColor: '#ffbe86', wireColor: '#c07b3c', wireOpacity: 0.9,
      wireMeridians: 26, wireRings: 8,
      bowlInDuration: 2.1, bowlInEase: 'power2.inOut', bowlScaleFrom: 0.92, bowlRotXFrom: 40,
      wobbleAmp: 0, bloomStrength: 0.5, envIntensity: 0.45
    }
  },
  {
    id: 'blueprint', name: 'Blueprint', builtin: true,
    note: 'Wireframe only — the object as a diagram. Reads as craft, not as product shot.',
    config: {
      bowlDisplay: 'wire', wireStyle: 'lathe', wireMeridians: 30, wireRings: 8,
      wireColor: '#1b1b1b', wireOpacity: 0.85, pageBg: '#f5f3ef',
      bowlSizeNav: 190, bowlRotX: 34, ringColor: '#8b857c', ringFocusColor: '#111111',
      grain: 0.045, shadowOpacity: 0, bloomStrength: 0, wobbleAmp: 2
    }
  },
  {
    id: 'constellation', name: 'Constellation', builtin: true,
    note: 'The bowl as a point cloud that gathers out of the dark and breathes.',
    config: {
      bowlDisplay: 'particles', bowlIntro: 'swarm', pointSize: 2.6, pointJitter: 0.05, pointEvery: 5,
      pointColor: '#f0c295', pointOpacity: 0.85, pageBg: '#0b0b0d', captionColor: '#f4f1ec',
      ringColor: '#6e6a64', ringFocusColor: '#ffffff', navColor: '#f2f0ed', navIcon: '#0b0b0d',
      wheelColor: '#5c5751', wheelSelected: '#ffffff', bloomStrength: 0.95, bloomThreshold: 0.55,
      vignette: 0.32, grain: 0.05, shadowOpacity: 0, envMode: 'dusk', bowlSizeNav: 150
    }
  },
  {
    id: 'search-right', name: 'Search Right', builtin: true,
    note: 'Bowl hard left in profile, the question and the search field on the right.',
    config: {
      heroLayout: 'bowl-left', heroSearch: true, heroTitle: 'The right help, at the right time.',
      heroSub: 'Find a practice for exactly how you feel now.', heroTitleSize: 40,
      bowlSizeNav: 150, bowlRotX: 8, ringRadius: 220, ringSize: 10, captionsExit: true
    }
  },
  {
    id: 'search-left', name: 'Search Left', builtin: true,
    note: 'The mirror: bowl to the right of the viewport, search column on the left.',
    config: {
      heroLayout: 'bowl-right', heroSearch: true, heroTitle: 'What do you need right now?',
      heroSub: 'Two thousand practices, one question.', heroTitleSize: 40,
      bowlSizeNav: 160, bowlRotX: 10, ringRadius: 230, ringSize: 10
    }
  },
  {
    id: 'screening', name: 'Screening', builtin: true,
    note: 'Footage lives in the metal — load a video in the Hero tab and it reflects off the bowl.',
    config: {
      videoMap: 'reflect', videoMix: 0.92, metal: 0.96, roughness: 0.14, reflectivity: 1.2,
      envIntensity: 0.18, mapMix: 0.35, bloomStrength: 0.55, bowlSizeNav: 200, bowlRotX: 26
    }
  },
  {
    id: 'portal', name: 'Portal', builtin: true,
    note: 'The words stand on a cylinder around the bowl and you turn through them like a doorway.',
    config: {
      ringMode: 'cylinder', ringCurve: 1, ringTilt: 0, ringRadius: 880, ringSize: 28, ringY: 60,
      focusAngle: 0, focusSpread: 26, depthFade: 1, depthScale: 0.35, depthPower: 2,
      pillMode: 'focus', bowlSizeNav: 150, bowlY: -110, bowlZ: -140,
      envBackground: true, bgBlur: 0.85, bgIntensity: 0.7, softFocus: 0.4, vignette: 0.22,
      stiffness: 90, damping: 16
    }
  },
  {
    id: 'turned', name: 'Turned Copper', builtin: true,
    note: 'The smoothness pushed all the way: the import stops reading as a scan and becomes spun metal.',
    config: {
      smoothSurface: 1, smoothGate: 0.05, bakeBlur: 0.6, mapMix: 0.3, mapColor: 0.06,
      hammered: 0, noiseAmount: 0.008, aniso: 0.45, anisoFreq: 120, specular: 0.6,
      roughness: 0.2, envIntensity: 0.5, bowlSizeNav: 240, bowlRotX: 26, bloomStrength: 0.3
    }
  },
  {
    id: 'ceramic', name: 'Ceramic', builtin: true,
    note: 'A thrown bowl breaks into wedges, not crumbs — held mid-break as the hero image.',
    config: {
      bowlDisplay: 'shards', fractureStyle: 'radial', fractureShards: 22, fractureJitter: 0.55,
      explode: 0.32, explodeSpread: 0.75, explodeSpin: 1.1, explodeGravity: 0.55, explodeVary: 0.75,
      bowlIntro: 'implode', introExplode: 2.2, bowlSizeNav: 150, shadowOpacity: 0.12
    }
  },
  {
    id: 'mosaic', name: 'Mosaic', builtin: true,
    note: 'Wedges crossed with bands, barely separated: the bowl as tiles held together by light.',
    config: {
      bowlDisplay: 'shards', fractureStyle: 'grid', fractureShards: 90, fractureJitter: 0.2,
      explode: 0.12, explodeSpread: 0.5, explodeSpin: 0.35, explodeGravity: 0, explodeVary: 0.35,
      shardScale: 0.93, bowlSizeNav: 210, bowlIntro: 'implode', introExplode: 1.4,
      bloomStrength: 0.35, smoothSurface: 1
    }
  },
  {
    id: 'breath', name: 'Breath', builtin: true,
    note: 'Nothing moves but the bowl, breathing at five a minute. The whole product in one gesture.',
    config: {
      bowlSizeNav: 250, bowlRotX: 24, breathAmount: 0.055, breathRate: 5, idleSpin: 0.35,
      floatAmp: 4, floatSpeed: 0.09, smoothSurface: 1, bakeBlur: 0.45, ringSize: 10,
      ringRadius: 300, depthFade: 0.7, bloomStrength: 0.3, softFocus: 0.25, vignette: 0.1
    }
  },
  {
    id: 'magnet', name: 'Magnet', builtin: true,
    note: 'The bowl leans toward the cursor and drifts with it — the page notices you.',
    config: {
      pointerParallax: 54, pointerTilt: 13, bowlSizeNav: 190, tiltFromSpeed: 9,
      spinFromScroll: 0.5, smoothSurface: 1, envIntensity: 0.5, bloomStrength: 0.35
    }
  },
  {
    id: 'ghost', name: 'Ghost Mesh', builtin: true,
    note: 'Solid copper with its own wireframe floating over it — engineering drawing meets product shot.',
    config: {
      showWire: true, wireStyle: 'lathe', wireMeridians: 22, wireRings: 7,
      wireColor: '#ffffff', wireOpacity: 0.22, bowlSizeNav: 220, smoothSurface: 1,
      bloomStrength: 0.4, envIntensity: 0.45
    }
  },
  {
    id: 'ask', name: 'Ask First', builtin: true,
    note: 'Search leads, bowl answers: the field sits under the bowl and the ring is only a suggestion.',
    config: {
      heroSearch: true, heroSearchPlaceholder: 'How do you feel right now?', heroSearchW: 420,
      heroSearchY: 250, heroContentY: -250, bowlSizeNav: 150, bowlY: 70, ringRadius: 300,
      ringSize: 10, depthFade: 0.75, captionsExit: true, smoothSurface: 1
    }
  },
  {
    id: 'nocturne', name: 'Nocturne', builtin: true,
    note: 'Same choreography, night grade — for the "evening wind-down" story.',
    config: {
      pageBg: '#0d0d0f', captionColor: '#f2f0ed', ringColor: '#6f6a63', ringFocusColor: '#ffffff',
      envMode: 'dusk', envIntensity: 1.05, bloomStrength: 0.7, vignette: 0.35, grain: 0.05,
      navColor: '#f2f0ed', navIcon: '#0d0d0f', wheelColor: '#5c5751', wheelSelected: '#ffffff',
      preColor: '#f2f0ed', preBg: '#0d0d0f', pointColor: '#f0c295'
    }
  }
];

/* ------------------------------------------------------------------ storage */

export function readVariants () {
  try {
    const raw = JSON.parse(localStorage.getItem(VARIANTS_KEY));
    return Array.isArray(raw) ? raw.filter(v => v && v.id && v.name) : [];
  } catch (_) { return []; }
}

export function writeVariants (list) {
  try { localStorage.setItem(VARIANTS_KEY, JSON.stringify(list)); } catch (_) { /* private mode */ }
}

let seq = 0;
export const newId = () => `v${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Snapshot the current state as a direction. */
export function captureVariant (name, note = '') {
  return { id: newId(), name, note, config: useStore.getState().diff() };
}

/** A direction is applied whole: defaults first, so nothing leaks between them. */
export function applyVariant (v) {
  if (!v) return;
  useStore.getState().patch({ ...DEFAULTS, ...(v.config || {}) });
}

export const allVariants = user => [...BUILTIN_VARIANTS, ...user];
