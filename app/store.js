/**
 * store.js — zustand store generated from the schema, plus the non-reactive
 * animation bus.
 *
 * Two kinds of state live here on purpose:
 *  - `useStore`  reactive configuration. Changing it re-renders the components
 *                that subscribed to that key (and only those).
 *  - `anim`      a plain mutable object written by GSAP at 60fps and read inside
 *                useFrame. It never triggers a React render.
 */

import { create } from 'zustand';
import { DEFAULTS } from './schema.js';

/** Keys that only ever make sense inside the current browser session. */
export const TRANSIENT = new Set(['envFile', 'videoFile']);

export const useStore = create((set, get) => ({
  ...DEFAULTS,
  set: (key, value) => set({ [key]: value }),
  patch: values => set(values),
  reset: () => set({ ...DEFAULTS }),
  diff: () => {
    const s = get(); const out = {};
    for (const k of Object.keys(DEFAULTS)) {
      if (Object.is(s[k], DEFAULTS[k])) continue;
      // a dropped 360 / video belongs in the browser, not in a shareable link:
      // data URLs are megabytes and object URLs are dead on the next reload
      if (TRANSIENT.has(k)) continue;
      if (typeof s[k] === 'string' && s[k].length > 600) continue;
      out[k] = s[k];
    }
    return out;
  }
}));

export const get = () => useStore.getState();
export const set = (k, v) => useStore.getState().set(k, v);
export const patch = v => useStore.getState().patch(v);

/** Per-frame animation bus — GSAP writes, useFrame reads. */
export const anim = {
  phase: 'intro',        // intro | split | open | nav | onboarding
  headlineSplit: 0,      // 0 = one line, 1 = two clusters at their final offset
  clusterGap: 0,         // px between the clusters mid-flight
  bowlScale: 0,
  bowlSize: 96,
  bowlX: 0, bowlY: 0, bowlZ: 0,
  layoutX: 0,            // hero composition offset (bowl + ring move together)
  explode: 0,            // added to the authored explode value
  build: 1,              // clamps the authored build value (1 = fully formed)
  bowlRotXOffset: 0, bowlSpin: 0,
  wobble: 0, wobbleTime: 0,
  ringReveal: [],        // per word 0..1
  ringOpacity: 0,
  ringRotation: 0,       // degrees, driven by smooothy
  ringSpeed: 0,
  ringVel: 0,             // spring velocity in slots/second — the honest one
  ptrX: 0, ptrY: 0,       // the pointer, smoothed, so the bowl trails it
  ptrTX: 0, ptrTY: 0,     // where the pointer actually is, in -1..1
  ptrVX: 0, ptrVY: 0,     // and how fast the trail is moving: this is the momentum
  askBaseY: 0,           // measured baseline of the sign-up sentence, in WORLD units
  askInkX: 0,            // and where its last letter ends, so the answer follows it
  worldPerPx: 1,         // world units per CSS pixel at z = 0 — the bridge between
                         // the DOM artboard and the scene, published by Scene.jsx
  wheelPos: 0,           // answer wheel, in item units
  wheelVel: 0,
  flow: 0,               // 0 = home ring, 1 = login / sign-up screen
  flowRotX: 0,           // extra bowl elevation while in the flow
  selectPulse: 0,
  pre: 0,                // preloader progress 0..1
  preOut: 0,             // preloader dismissal 0..1 (1 = gone)
  chrome: 0,             // the furniture reveals only once the ring exists
  time: 0
};

export const resetAnim = () => {
  Object.assign(anim, {
    phase: 'intro', headlineSplit: 0, clusterGap: 0, bowlScale: 0,
    bowlRotXOffset: 0, bowlSpin: 0, wobble: 0, wobbleTime: 0,
    bowlZ: 0, explode: 0, build: 1, pre: 0, preOut: 0, chrome: 0,
    ringOpacity: 0, flow: 0, flowRotX: 0, selectPulse: 0
  });
};

/* --------------------------------------------------------------- URL hash IO */
let hashTimer = 0;
export function scheduleHash () {
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    try {
      const d = useStore.getState().diff();
      const h = Object.keys(d).length ? '#cfg=' + encodeURIComponent(JSON.stringify(d)) : '';
      history.replaceState(null, '', location.pathname + location.search + h);
    } catch (_) { /* sandboxed */ }
  }, 300);
}

export function hydrateFromHash () {
  try {
    const m = /(?:^|#|&)cfg=([^&]+)/.exec(location.hash || '');
    if (m) patch(JSON.parse(decodeURIComponent(m[1])));
  } catch (_) { /* ignore */ }
}

useStore.subscribe(scheduleHash);
