/**
 * RingText.jsx — the lettering, in WebGL.
 *
 * Each word is a troika SDF text mesh, so it stays crisp at any scale, can be
 * bent around the cylinder (curveRadius) and takes per-word colour, opacity and
 * scale from the depth/focus falloff.
 *
 * Layouts
 *   flat       words lie in the ring plane and run radially — the reference look,
 *              but now tiltable so it can be seen in perspective.
 *   cylinder   words stand upright on a cylinder around the bowl: the carousel.
 *   billboard  words keep facing the camera wherever they are on the circle.
 *
 * The 0°/180° flip (never read upside down) is done with the transform only —
 * no anchor changes — so nothing has to re-sync while the ring spins.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from 'troika-three-text';
import { Color, Mesh, PlaneGeometry, CircleGeometry, MeshBasicMaterial, Group,
         Raycaster, Vector2, Vector3, Plane } from 'three';
import { ShaderMaterial } from 'three';
import { useStore, get, anim } from '../store.js';
import { buildRing } from '../data.js';

/* troika builds its SDFs in a worker and falls back to the main thread on its
   own when a sandbox forbids blob workers — no configuration needed. */

const DEG = Math.PI / 180;
const PILL_GEO = new PlaneGeometry(1, 1);
const DOT_GEO = new CircleGeometry(0.5, 24);

export default function RingText ({ fonts, onFocus, onReady, onPick }) {
  const group = useRef();
  const { camera, gl } = useThree();
  const words = useStore(s => s.words);
  const sort = useStore(s => s.ringSort);
  const keepGaps = useStore(s => s.ringGaps);
  const fontKey = useStore(s => s.ringFont);
  const layer = useStore(s => s.ringLayer);
  const size = useStore(s => s.ringSize);
  const tracking = useStore(s => s.ringTracking);
  const curve = useStore(s => s.ringCurve);
  const radius = useStore(s => s.ringRadius);
  const pillMode = useStore(s => s.pillMode);
  const markerMode = useStore(s => s.markerMode);

  const ring = useMemo(() => buildRing(words, { sort, keepGaps }), [words, sort, keepGaps]);

  /* --------------------------------------------------------------- objects */
  const items = useMemo(() => ring.entries.map(entry => {
    const text = new Text();
    text.text = entry.text;
    text.font = fonts[fontKey] || fonts.inter;
    text.anchorX = 'left';
    text.anchorY = 'middle';
    text.sdfGlyphSize = 64;   // must be a power of two: troika packs its atlas on that grid
    text.material.transparent = true;
    text.material.depthWrite = false;
    text.material.depthTest = false;
    text.renderOrder = 2;
    const pillMat = makePillMaterial();
    const pill = new Mesh(PILL_GEO, pillMat);
    pill.renderOrder = 1;
    pill.visible = false;
    return { entry, text, pill, w: 0, h: 0 };
  }), [ring, fontKey, fonts]);

  /* The selection has to be VISIBLE. The focus angle never moves, so the
     indicator is static and the words turn past it: whatever sits under the
     marker is what you have chosen. */
  const marker = useMemo(() => {
    const g = new Group();
    const mat = new MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false });
    const dot = new Mesh(DOT_GEO, mat);
    const line = new Mesh(PILL_GEO, mat);
    const barTop = new Mesh(PILL_GEO, mat);
    const barBottom = new Mesh(PILL_GEO, mat);
    for (const m of [dot, line, barTop, barBottom]) { m.renderOrder = 3; g.add(m); }
    return { g, mat, dot, line, barTop, barBottom };
  }, []);

  useEffect(() => {
    const g = group.current;
    g.add(marker.g);
    items.forEach(it => { g.add(it.text); g.add(it.pill); });
    return () => {
      g.remove(marker.g);
      items.forEach(it => {
        g.remove(it.text); g.remove(it.pill);
        it.text.dispose(); it.pill.material.dispose();
      });
    };
  }, [items, marker]);

  /* ------------------------------------------------- typographic sync only */
  useEffect(() => {
    let pending = items.length;
    for (const it of items) {
      it.text.fontSize = size;
      it.text.letterSpacing = tracking / 1000;
      it.text.curveRadius = curve > 0.001 ? -radius / Math.max(curve, 0.001) : 0;
      it.text.sync(() => {
        const b = it.text.textRenderInfo?.blockBounds;
        if (b) { it.w = b[2] - b[0]; it.h = b[3] - b[1]; }
        if (--pending === 0) onReady?.();
      });
    }
  }, [items, size, tracking, curve, radius]);   // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------------ click */
  /* A word you can read is a word you expect to be able to press. No raycast is
     needed and none would be reliable: the words are SDF quads that overlap and
     grow. What the ring actually is, is a dial — so we ask the only question a
     dial can answer, which is WHICH WAY the pointer is pointing.

     The pointer is unprojected onto the ring's own plane (it can be tilted), the
     angle from the centre gives the slot under the cursor, and the slider is
     sent there through exactly the same wrapped-target maths the search uses. A
     radius band keeps presses on the bowl, and presses out in the margin, from
     counting as a choice. */
  const ray = useMemo(() => new Raycaster(), []);
  const plane = useMemo(() => new Plane(), []);
  const vTmp = useMemo(() => new Vector3(), []);
  const nTmp = useMemo(() => new Vector3(), []);
  const ndc = useMemo(() => new Vector2(), []);

  useEffect(() => {
    const el = gl.domElement;
    const down = { on: false, x: 0, y: 0, moved: 0 };
    const onDown = e => {
      if (e.button !== 0) return;
      down.on = true; down.x = e.clientX; down.y = e.clientY; down.moved = 0;
    };
    const onMove = e => {
      if (down.on) down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
    };
    const onUp = e => {
      const was = down.on; down.on = false;
      const g = group.current;
      const s = get();
      if (!was || !g || !s.ringClick || !onPick) return;
      // a drag is a drag, not a choice
      if (down.moved > s.ringClickSlop) return;
      if (anim.phase !== 'nav' || anim.flow > 0.5 || anim.ringOpacity < 0.5) return;
      // anything with its own job keeps it
      if (e.target?.closest?.('.it-ins, button, a, input, textarea, select, label, .it-card, .it-dial, .it-gsearch, .it-authnav')) return;

      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      ray.setFromCamera(ndc, camera);
      // the ring's own plane, wherever the tilt and the offsets have put it
      g.updateMatrixWorld();
      nTmp.set(0, 0, 1).transformDirection(g.matrixWorld);
      plane.setFromNormalAndCoplanarPoint(nTmp, g.getWorldPosition(vTmp));
      if (!ray.ray.intersectPlane(plane, vTmp)) return;
      g.worldToLocal(vTmp);

      const rad = Math.hypot(vTmp.x, vTmp.y);
      const R = s.ringRadius;
      if (rad < R - s.ringClickIn || rad > R + s.ringClickOut) return;

      const n = Math.max(1, ring.slots);
      const step = 360 / n;
      const rot = anim.ringRotation + s.ringOffset;
      // placement is (R * sin a, R * cos a), so the angle reads off atan2(x, y)
      const a = norm(Math.atan2(vTmp.x, vTmp.y) / DEG);
      const slot = ((Math.round((a - rot) / step) % n) + n) % n;
      let i = ring.entries.findIndex(en => en.slot === slot);
      if (i < 0) {
        // an empty slot: take the nearest word on either side rather than nothing
        let bd = 1e9;
        ring.entries.forEach((en, k) => {
          const d = Math.min(Math.abs(en.slot - slot), n - Math.abs(en.slot - slot));
          if (d < bd) { bd = d; i = k; }
        });
      }
      if (i >= 0) onPick(i, ring.entries[i].text);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', () => { down.on = false; });
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [gl, camera, ring, onPick, ray, plane, vTmp, nTmp, ndc]);

  /* ----------------------------------------------------------------- frame */
  const lastFocus = useRef(-1);
  const weightBuf = useRef(new Float32Array(0));
  const cTmp = useMemo(() => new Color(), []);
  const cBase = useMemo(() => new Color(), []);
  const cFocus = useMemo(() => new Color(), []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const s = get();
    const visible = (s.ringLayer === '3d' || s.ringLayer === 'both') && anim.flow < 0.98;
    g.visible = visible;
    if (!visible) return;

    const R = s.ringRadius;
    const step = 360 / Math.max(1, ring.slots);
    const rot = anim.ringRotation + s.ringOffset;
    cBase.set(s.ringColor); cFocus.set(s.ringFocusColor);
    g.rotation.x = s.ringTilt * DEG;
    g.position.y = s.ringY;
    // the ring belongs to the bowl: off-centre compositions move them together
    g.position.x = s.ringX + (s.ringFollowBowl ? s.bowlX + anim.bowlX + anim.layoutX : 0);

    /* The focus angle is SNAPPED TO THE SLOT GRID. Any other angle and the
       selected word never quite lines up with the mark that points at it: with 38
       words the step is 9.47°, so a marker at a round 270° sits half a slot away
       from every word there is. Aligned, the snapped ring puts the chosen word
       exactly on the mark — and exactly level. */
    const focus = Math.round((s.focusAngle - s.ringOffset) / step) * step + s.ringOffset;

    let chosenRot = 0, chosenScale = 1, chosenFlip = false;
    let chosenX = 0, chosenY = 0, chosenEdge = 0, chosenMid = 0;

    // pass one: who is selected
    let best = -1, bestW = -1;
    const weights = weightBuf.current.length === items.length ? weightBuf.current : (weightBuf.current = new Float32Array(items.length));
    for (let i = 0; i < items.length; i++) {
      const a = norm(items[i].entry.slot * step + rot);
      const d = Math.min(Math.abs(a - focus), 360 - Math.abs(a - focus));
      const t = 1 - Math.min(1, d / Math.max(1, s.focusSpread));
      const w = Math.pow(t, s.depthPower);
      weights[i] = w;
      if (w > bestW) { bestW = w; best = i; }
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const a = norm(it.entry.slot * step + rot);
      const rad = a * DEG;
      const w = weights[i];
      const chosen = i === best;

      /* reveal ------------------------------------------------------------ */
      const rv = anim.ringReveal[i]?.v ?? 1;
      const revealScale = 1 + (s.ringInFromScale - 1) * (1 - rv);
      const revealZ = s.ringInFromZ * (1 - rv);

      /* the selected word gets the FULL focus scale, not a falloff of it: the
         whole point is that it is unmistakably bigger than its neighbours */
      const grow = chosen ? s.focusScale : s.focusScale * Math.pow(w, 3) * 0.5;
      const scaleNow = revealScale * (1 + s.depthScale * (w - 0.5) + grow);

      /* placement --------------------------------------------------------- */
      const sin = Math.sin(rad), cos = Math.cos(rad);
      if (s.ringMode === 'cylinder') {
        it.text.position.set(R * sin, 0, R * cos + revealZ);
        it.text.rotation.set(0, rad, 0);
        it.text.anchorX = 'center';
      } else if (s.ringMode === 'billboard') {
        it.text.position.set(R * sin, R * cos, revealZ);
        it.text.rotation.set(-s.ringTilt * DEG, 0, 0);
        it.text.anchorX = 'center';
      } else {
        // flat radial, first glyph pinned to the inner radius
        const flipped = s.ringFlip && a > 180;
        const ux = sin, uy = cos;
        const ang = Math.atan2(uy, ux);
        let rotZ = flipped ? ang + Math.PI : ang;
        // the chosen word is levelled: any residual tilt reads as sloppiness
        // the selection is ALWAYS level, not gradually level: a word that is the
        // answer to the question should not read as slightly crooked
        if (chosen && s.focusStraighten > 0) {
          const level = Math.round(rotZ / (Math.PI / 2)) * (Math.PI / 2);
          rotZ += (level - rotZ) * s.focusStraighten;
        }
        // troika scales about its anchor, so on the readable half a grown word
        // would reach further IN than the ring. Push the anchor out by exactly
        // the growth and the inner edge stays on R for every word — which is what
        // lets the marker sit at one fixed spot instead of breathing with the text.
        const reach = flipped ? it.w * scaleNow : 0;
        it.text.position.set(R * ux + reach * ux, R * uy + reach * uy, revealZ);
        it.text.rotation.set(0, 0, rotZ);
        it.text.anchorX = 'left';
        if (chosen) {
          chosenRot = rotZ;
          chosenScale = scaleNow;
          chosenFlip = flipped;
          chosenX = it.text.position.x;
          chosenY = it.text.position.y;
          // the REAL ink box, so the mark hangs off the letters rather than off
          // the em box, which is taller than they are
          const vb = it.text.textRenderInfo?.visibleBounds;
          chosenMid = vb ? (vb[1] + vb[3]) / 2 : 0;
          chosenEdge = vb ? (flipped ? vb[2] : vb[0]) : (flipped ? it.w : 0);
        }
      }
      // the chosen word is bigger, not just brighter — that is what makes the
      // selection legible at a glance
      it.text.scale.setScalar(scaleNow);

      /* look -------------------------------------------------------------- */
      const focusMix = chosen ? 1 : w * s.depthColor;
      cTmp.copy(cBase).lerp(cFocus, focusMix);
      it.text.color = cTmp.getHex();
      it.text.fillOpacity = anim.ringOpacity * rv * (chosen ? 1 : 1 - s.depthFade * (1 - w));

      /* pill -------------------------------------------------------------- */
      const showPill = s.pillMode === 'all' || (s.pillMode === 'focus' && w > 0.985);
      it.pill.visible = showPill && it.w > 0;
      if (it.pill.visible) {
        const pw = it.w + s.pillPadX * 2;
        const ph = it.h + s.pillPadY * 2;
        it.pill.scale.set(pw * revealScale, ph * revealScale, 1);
        it.pill.position.copy(it.text.position);
        it.pill.rotation.copy(it.text.rotation);
        // centre the pill on the word regardless of the left/right anchoring
        const dir = s.ringMode === 'flat' ? (s.ringFlip && a > 180 ? -1 : 1) : 0;
        it.pill.translateX(dir * it.w * 0.5);
        it.pill.material.uniforms.uAspect.value = pw / ph;
        it.pill.material.uniforms.uRadius.value = Math.min(0.5, s.pillRadius / ph);
        it.pill.material.uniforms.uColor.value.set(s.pillColor).convertSRGBToLinear();
        it.pill.material.uniforms.uOpacity.value = s.pillOpacity * anim.ringOpacity * (anim.ringReveal[i]?.v ?? 1);
        if (s.pillMode === 'focus') { cTmp.set(s.pillTextColor); it.text.color = cTmp.getHex(); }
      }
    }

    /* --------------------------------------------------------------- marker */
    const mk = marker;
    const show = s.markerMode !== 'none' && anim.ringOpacity > 0.01;
    mk.g.visible = show;
    if (show) {
      /* The mark belongs to the WORD, not to the ring's radius.
         The focus angle is snapped to the slot grid, so it is 272.43° and not a
         round 270° — meaning the ray out to the word is tilted a couple of
         degrees. Put the dot on that ray and it sits further in, and therefore a
         few pixels lower than the word it is supposed to be pointing at. So the
         mark is placed in the chosen word's own frame instead: on its ink centre
         line, a fixed gap from the edge nearest the bowl. Level word, level dot,
         at any angle. */
      const cr = Math.cos(chosenRot), sr = Math.sin(chosenRot);
      const sc = Math.max(0.0001, chosenScale);
      const inward = chosenFlip ? 1 : -1;          // local +x faces the bowl when flipped
      const toWorld = (lx, ly) => [
        chosenX + (lx * sc) * cr - (ly * sc) * sr,
        chosenY + (lx * sc) * sr + (ly * sc) * cr
      ];

      mk.mat.color.set(s.markerColor);
      mk.mat.opacity = anim.ringOpacity * s.markerOpacity * (1 + anim.selectPulse * 0.6);

      const dotOn = s.markerMode === 'dot' || s.markerMode === 'both';
      const lineOn = s.markerMode === 'line' || s.markerMode === 'both';
      const bracketOn = s.markerMode === 'bracket';
      const dotLocal = chosenEdge + inward * (s.markerGap / sc);

      mk.dot.visible = dotOn;
      if (dotOn) {
        const d = s.markerSize * (1 + anim.selectPulse * 0.5);
        const [x, y] = toWorld(dotLocal, chosenMid);
        mk.dot.scale.set(d, d, 1);
        mk.dot.position.set(x, y, 1);
      }

      mk.line.visible = lineOn;
      if (lineOn) {
        const len = s.markerLength;
        const start = dotLocal + inward * ((dotOn ? s.markerSize * 0.9 : 0) / sc);
        const midLocal = start + inward * (len * 0.5 / sc);
        const [x, y] = toWorld(midLocal, chosenMid);
        mk.line.scale.set(len, s.markerWeight, 1);
        mk.line.position.set(x, y, 1);
        mk.line.rotation.set(0, 0, chosenRot);
      }

      mk.barTop.visible = mk.barBottom.visible = bracketOn;
      if (bracketOn) {
        const off = s.markerSize * 1.6;
        for (const [m, sign] of [[mk.barTop, 1], [mk.barBottom, -1]]) {
          const [x, y] = toWorld(dotLocal, chosenMid + (sign * off) / sc);
          m.scale.set(s.markerLength, s.markerWeight, 1);
          m.position.set(x, y, 1);
          m.rotation.set(0, 0, chosenRot);
        }
      }
    }

    // edge-triggered: firing this every frame would re-render React at 60fps
    if (best >= 0 && best !== lastFocus.current) {
      lastFocus.current = best;
      onFocus?.(items[best].entry.text, best);
    }
  });

  return <group ref={group} />;
}

function makePillMaterial () {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uColor: { value: new Color('#111') },
      uRadius: { value: 0.5 },
      uAspect: { value: 3 },
      uOpacity: { value: 1 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 uColor; uniform float uRadius, uAspect, uOpacity;
      float sdRound (vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return min(max(q.x,q.y),0.0) + length(max(q,0.0)) - r; }
      void main () {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float d = sdRound(p, vec2(uAspect,1.0) * 0.5 - 0.004, clamp(uRadius,0.0,0.5));
        float a = 1.0 - smoothstep(-0.012, 0.012, d);
        if (a <= 0.002) discard;
        gl_FragColor = vec4(uColor, a * uOpacity);
      }`
  });
}

const norm = a => ((a % 360) + 360) % 360;
