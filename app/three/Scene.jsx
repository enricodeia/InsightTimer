/**
 * Scene.jsx — camera rig and scene composition.
 *
 * The camera is solved so that ONE WORLD UNIT EQUALS ONE REFERENCE PIXEL at
 * z = 0. Everything downstream — ring radius, bowl width, onboarding offsets —
 * is therefore the same number in CSS and in WebGL.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { useStore, anim } from '../store.js';
import { REF_H } from '../schema.js';
import Bowl from './Bowl.jsx';
import RingText from './RingText.jsx';
import WordWheel from './WordWheel.jsx';
import Effects from './Effects.jsx';

const DEG = Math.PI / 180;

export default function Scene ({ assets, fonts, words, onReady, onFocus, onSelect, onPick }) {
  const { camera, size, gl, scene } = useThree();
  const done = useRef({ bowl: false, ring: false, fired: false });
  const fov = useStore(s => s.fov);
  const inset = useStore(s => s.cardInset);
  const showAxes = useStore(s => s.showAxes);

  useEffect(() => { window.IT3 = { gl, scene, camera }; }, [gl, scene, camera]);

  useEffect(() => {
    const visibleH = REF_H - inset * 2;
    camera.fov = fov;
    camera.position.set(0, 0, (visibleH / 2) / Math.tan(fov * DEG / 2));
    camera.near = 1;
    camera.far = visibleH * 12;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    /* The bridge. The camera fits `visibleH` world units into the canvas height,
       so this is how many world units one CSS pixel is worth at z = 0. Anything
       that measures the DOM and then has to place a mesh — the sign-up answer
       sitting on the sentence's baseline — converts through this instead of
       assuming the two systems share a scale. They do not, unless the viewport
       happens to be the reference aspect. */
    anim.worldPerPx = visibleH / Math.max(1, size.height);
  }, [camera, fov, inset, size]);

  /* Compile every program while the preloader is still up, so the intro never
     stutters on the first frame that shows the bowl or a new word. */
  const settle = useCallback(which => {
    const d = done.current;
    d[which] = true;
    if (!d.bowl || !d.ring || d.fired) return;
    d.fired = true;
    requestAnimationFrame(() => {
      try { gl.compile(scene, camera); } catch (_) { /* older three */ }
      requestAnimationFrame(() => onReady?.());
    });
  }, [gl, scene, camera, onReady]);

  return (
    <>
      <Bowl assets={assets} onReady={() => settle('bowl')} />
      <RingText fonts={fonts} onFocus={onFocus} onPick={onPick} onReady={() => settle('ring')} />
      <WordWheel fonts={fonts} words={words} onSelect={onSelect} />
      {showAxes && <axesHelper args={[300]} />}
      <Effects />
    </>
  );
}
