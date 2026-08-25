/**
 * GooeySearch.jsx — Lucas Bebber's gooey effect, as used by the reference repo.
 *
 * One SVG filter does the work: blur the shapes so neighbours bleed into each
 * other, push the alpha through a steep ramp so the bleed snaps back into a
 * single solid silhouette with a liquid neck, then composite the ORIGINAL shapes
 * back on top (`atop`) so the edges stay crisp where nothing is merging.
 *
 * What must never be filtered is the type. The icon and the input live on an
 * unfiltered layer above, so the label stays razor sharp while the shape behind
 * it flows.
 *
 * It sits in the nav row and opens leftwards: the row is anchored to the right
 * edge, so growing the field pushes it left for free.
 */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore } from '../store.js';

export default function GooeySearch ({ onQuery }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const on = useStore(s => s.searchOn);
  const w = useStore(s => s.searchWidth);
  const h = useStore(s => s.searchHeight);
  const blur = useStore(s => s.searchGoo);
  const ramp = useStore(s => s.searchGooRamp);
  const dur = useStore(s => s.searchOpenDur);
  const ease = useStore(s => s.searchOpenEase);
  const placeholder = useStore(s => s.searchPlaceholder);
  const gap = useStore(s => s.searchGap);
  const pillRadius = useStore(s => s.searchPillRadius);
  const fill = useStore(s => s.searchFill);
  const ink = useStore(s => s.searchInk);

  const pill = useRef();
  const blob = useRef();
  const input = useRef();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const grow = useCallback(o => {
    if (!pill.current) return;
    // The gooey moment is the SEPARATION. The field is born under the icon, then
    // pulls away: the blur bridges them, the neck thins as the distance grows and
    // snaps, and the field settles as its own object a `searchGap` away. Ending
    // fused would be a rounded rectangle with extra steps.
    const width = Math.max(0, w - h - gap);
    const apart = h + gap;
    gsap.killTweensOf([pill.current, blob.current]);
    if (o) {
      gsap.timeline()
        .fromTo(pill.current, { width: 0, right: h * 0.5 },
          { width: width * 0.34, right: h * 0.72, duration: dur * 0.3, ease: 'power2.out' })
        .to(pill.current, { width, right: apart, duration: dur * 0.7, ease });
      gsap.fromTo(blob.current, { scaleX: 1, scaleY: 1 },
        { scaleX: 0.9, scaleY: 1.1, duration: dur * 0.3, yoyo: true, repeat: 1, ease: 'power2.inOut' });
      setTimeout(() => input.current?.focus(), dur * 300);
    } else {
      gsap.timeline()
        .to(pill.current, { width: width * 0.3, right: h * 0.7, duration: dur * 0.55, ease: 'power2.inOut' })
        .to(pill.current, { width: 0, right: h * 0.5, duration: dur * 0.3, ease: 'power2.in' });
      gsap.fromTo(blob.current, { scaleX: 1, scaleY: 1 },
        { scaleX: 1.08, scaleY: 0.92, duration: dur * 0.24, yoyo: true, repeat: 1, ease: 'power2.inOut' });
    }
  }, [w, h, gap, dur, ease]);

  useEffect(() => { grow(open); }, [open, grow]);

  if (!on) return null;

  return (
    <div className="it-gsearch" data-open={open} style={{ '--w': w, '--h': h, '--gap': gap, '--pr': pillRadius, '--fill': fill, '--ink': ink }}>
      <div className="it-gsearch__goo" style={{ filter: `url(#it-goo-${id})` }} aria-hidden>
        <i className="it-gsearch__pill" ref={pill} style={{ width: 0, right: h * 0.5 }} />
        <i className="it-gsearch__blob" ref={blob} />
      </div>

      <div className="it-gsearch__ui">
        <input ref={input} type="search" value={q} placeholder={placeholder} spellCheck="false"
               onChange={e => { setQ(e.target.value); onQuery?.(e.target.value); }}
               onFocus={() => setOpen(true)}
               onKeyDown={e => {
                 if (e.key === 'Escape') { setQ(''); onQuery?.(''); setOpen(false); e.currentTarget.blur(); }
               }} />
        <button className="it-gsearch__icon" onClick={() => setOpen(o => !o)}
                aria-label={open ? 'Close search' : 'Search'}>
          <svg viewBox="0 0 16 16" aria-hidden>
            <circle cx="6.9" cy="6.9" r="4.5" />
            <path d="M10.4 10.4 14 14" />
          </svg>
        </button>
      </div>

      <svg className="it-gsearch__defs" aria-hidden>
        <filter id={`it-goo-${id}`} x="-25%" y="-80%" width="150%" height="260%">
          <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blur" />
          <feColorMatrix in="blur" mode="matrix"
                         values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${ramp} -${(ramp / 2 - 1).toFixed(2)}`}
                         result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </svg>
    </div>
  );
}
