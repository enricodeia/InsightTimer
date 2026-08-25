/**
 * WordWheel.jsx — the answer carousel on the sign-up screen.
 *
 * A vertical list of SDF words driven by its own smooothy instance. Curvature
 * wraps it onto a horizontal cylinder, the wave gives the column a breathing
 * offset instead of a dead rail, and depth drives opacity, scale and colour so
 * the selected line reads as the one in focus.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from 'troika-three-text';
import { Color } from 'three';
import { useStore, get, anim } from '../store.js';

const DEG = Math.PI / 180;

export default function WordWheel ({ fonts, words, onSelect }) {
  const group = useRef();
  const fontSize = useStore(s => s.wheelSize);
  const align = useStore(s => s.wheelAlign);
  const fontKey = useStore(s => s.wheelFont);

  const items = useMemo(() => (words.length ? words : ['—']).map(w => {
    const text = new Text();
    text.text = w;
    text.font = fonts[fontKey] || fonts.newsreader;
    // The BASELINE, not the em-box middle. The sentence beside it is DOM text and
    // the answer is an SDF mesh: two systems whose idea of "middle" differs by a
    // few pixels, which is exactly the misalignment you can see. Baselines are the
    // one line both systems agree on.
    text.anchorY = 'top-baseline';
    text.sdfGlyphSize = 64;
    text.material.transparent = true;
    text.material.depthWrite = false;
    text.material.depthTest = false;
    text.renderOrder = 3;
    return { text, word: w };
  }), [words, fonts, fontKey]);

  useEffect(() => {
    const g = group.current;
    items.forEach(it => g.add(it.text));
    return () => items.forEach(it => { g.remove(it.text); it.text.dispose(); });
  }, [items]);

  useEffect(() => {
    for (const it of items) {
      it.text.fontSize = fontSize;
      it.text.anchorX = align === 'center' ? 'center' : align === 'right' ? 'right' : 'left';
      it.text.sync();
    }
  }, [items, fontSize, align]);

  const lastSel = useRef(-1);
  const cA = useMemo(() => new Color(), []);
  const cB = useMemo(() => new Color(), []);
  const cT = useMemo(() => new Color(), []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const s = get();
    g.visible = anim.flow > 0.02 && s.screen === 'signup' && s.obWheelLayer === '3d';
    if (!g.visible) return;

    cA.set(s.wheelColor); cB.set(s.wheelSelected);

    const n = items.length;
    const pos = anim.wheelPos;
    const step = s.wheelCurve;
    const R = step > 0.01 ? s.wheelSpacing / (2 * Math.sin(step * DEG / 2)) : 0;
    let bestI = 0, bestD = 1e9;

    for (let i = 0; i < n; i++) {
      const it = items[i];
      let off = i - pos;
      off = ((off % n) + n) % n;
      if (off > n / 2) off -= n;
      const ad = Math.abs(off);
      if (ad < bestD) { bestD = ad; bestI = i; }

      const wave = Math.sin(off * s.wheelWaveFreq) * s.wheelWave;
      const x = ad * s.wheelFan + wave;
      if (R > 0) {
        const a = off * step * DEG;
        it.text.position.set(x, -R * Math.sin(a), R * Math.cos(a) - R);
        it.text.rotation.set(a, 0, 0);
      } else {
        it.text.position.set(x, -off * s.wheelSpacing, 0);
        it.text.rotation.set(0, 0, 0);
      }

      const t = Math.max(0, 1 - ad / Math.max(0.5, s.wheelVisible));
      const w = Math.pow(t, s.wheelFadePower);
      const sel = Math.max(0, 1 - ad);
      // per-item entrance: rows arrive one after the other with the screen
      const enter = clamp01((anim.flow - i * s.wheelStagger * 0.6) / 0.45);
      it.text.scale.setScalar((1 + s.wheelScale * (w - 1)) * (0.92 + 0.08 * enter));
      cT.copy(cA).lerp(cB, sel);
      it.text.color = cT.getHex();
      it.text.fillOpacity = enter * (1 - s.wheelFade * (1 - w));
      it.text.visible = w > 0.001 && enter > 0.001;
    }
    /* Aligned to the sentence, or hand-placed. Aligned means: the selected
       answer's baseline lands on the sentence's own baseline, and its first
       letter starts one gap after the sentence's last one — both measured from
       the live DOM in Flow.jsx and converted into world units there. The item's
       own left side bearing is taken out, so the GAP IS BETWEEN THE LETTERS and
       not between two invisible boxes. */
    const sel = items[bestI];
    if (s.obWheelAlign) {
      const vb = sel?.text?.textRenderInfo?.visibleBounds;
      const bearing = vb ? vb[0] * (sel.text.scale.x || 1) : 0;
      g.position.set(anim.askInkX + s.obWheelGap - bearing, anim.askBaseY, 0);
    } else {
      g.position.set(s.obWheelX, s.obWheelY, 0);
    }

    if (bestI !== lastSel.current) {
      lastSel.current = bestI;
      onSelect?.(items[bestI]?.word, bestI);
    }
  });

  return <group ref={group} />;
}

const clamp01 = v => Math.max(0, Math.min(1, v));
