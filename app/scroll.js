/**
 * scroll.js — smooothy instances.
 *
 * smooothy (vallafederico/smooothy) measures a DOM wrapper and integrates wheel,
 * drag and touch into a floating slide index with frame-rate independent damping,
 * infinite wrap and snapping. We keep the wrapper invisible and only read
 * `core.current`: the ring maps that index onto its rotation, the onboarding
 * wheel maps it onto a vertical offset.
 */

import Core from 'smooothy';
import { get } from './store.js';

export function createSlider (wrapper, count, { vertical = false, snap = true, infinite = true } = {}) {
  const s = get();
  const core = new Core(wrapper, {
    infinite,
    snap,
    vertical,
    lerpFactor: s.lerpFactor,
    snapStrength: s.snapStrength,
    dragSensitivity: s.dragSensitivity,
    scrollSensitivity: s.scrollSensitivity,
    speedDecay: s.speedDecay,
    bounceLimit: s.bounceLimit,
    scrollInput: s.scrollInput,
    virtualScroll: { mouseMultiplier: 1, touchMultiplier: 2, firefoxMultiplier: 30, useKeyboard: false, passive: false }
  });
  // smooothy's constructor does not arm the instance: update() no-ops until
  // init() has run, and it also gates on an IntersectionObserver we do not need
  // (our wrapper is transparent but always on screen).
  core.init();
  core.isVisible = true;
  if (core.observer) { core.observer.disconnect(); core.observer = undefined; }
  return core;
}

/** Push live panel values into a running instance. */
export function syncSlider (core, s, { snap = s.snap, scrollInput = s.scrollInput } = {}) {
  if (!core) return;
  Object.assign(core.config, {
    lerpFactor: s.lerpFactor,
    snapStrength: s.snapStrength,
    dragSensitivity: s.dragSensitivity * (s.scrollInvert ? -1 : 1),
    scrollSensitivity: s.scrollSensitivity * (s.scrollInvert ? -1 : 1),
    speedDecay: s.speedDecay,
    bounceLimit: s.bounceLimit,
    snap,
    scrollInput
  });
}
