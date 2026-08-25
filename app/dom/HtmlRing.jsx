/**
 * HtmlRing.jsx — the DOM ring from the first prototype, kept alongside the WebGL
 * one so the two can be compared live (Ring ▸ Render as ▸ Both).
 *
 * Same geometry as RingText: first glyph pinned to the inner radius, labels past
 * 180° flipped so they never read upside down.
 */

import { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useStore, get, anim } from '../store.js';
import { buildRing } from '../data.js';

export default function HtmlRing () {
  const el = useRef();
  const words = useStore(s => s.words);
  const sort = useStore(s => s.ringSort);
  const keepGaps = useStore(s => s.ringGaps);
  const layer = useStore(s => s.ringLayer);

  const ring = useMemo(() => buildRing(words, { sort, keepGaps }), [words, sort, keepGaps]);
  const flags = useRef([]);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const kids = [...node.children];
    flags.current = kids.map(() => false);
    const tick = () => {
      const s = get();
      const on = s.ringLayer === 'html' || s.ringLayer === 'both';
      node.style.display = on && anim.flow < 0.98 ? '' : 'none';
      if (!on) return;
      const step = 360 / Math.max(1, ring.slots);
      const rot = anim.ringRotation + s.ringOffset;
      node.style.opacity = String(anim.ringOpacity);
      for (let i = 0; i < kids.length; i++) {
        const base = ring.entries[i].slot * step;
        const a = ((base + rot) % 360 + 360) % 360;
        const flipped = s.ringFlip && a > 180;
        if (flags.current[i] !== flipped) {
          flags.current[i] = flipped;
          kids[i].classList.toggle('it-hring__label--flipped', flipped);
        }
        kids[i].style.setProperty('--a', a.toFixed(3) + 'deg');
        kids[i].style.opacity = String(anim.ringReveal[i]?.v ?? 1);
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [ring, layer]);

  return (
    <div className="it-hring" ref={el}>
      {ring.entries.map((e, i) => (
        <span className="it-hring__label" key={i}>{e.text}</span>
      ))}
    </div>
  );
}
