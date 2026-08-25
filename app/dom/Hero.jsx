/**
 * Hero.jsx — the two DOM pieces the hero owns besides the headline:
 *
 *   Preloader    the first beat of the same GSAP timeline, so "load → hero"
 *                scrubs as one thing
 *   HeroContent  the copy + search column that appears on the side the bowl
 *                is not on (Layout > Composition in the inspector)
 */

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useStore, anim } from '../store.js';

export function Preloader ({ refs }) {
  const style = useStore(s => s.preStyle);
  const label = useStore(s => s.preLabel);
  const ink = useStore(s => s.preColor);
  const bg = useStore(s => s.preBg);

  useEffect(() => {
    const tick = () => {
      const root = refs.pre.current;
      if (!root) return;
      const v = 1 - anim.preOut;
      root.style.opacity = String(v);
      root.style.visibility = v < 0.001 ? 'hidden' : 'visible';
      if (refs.preBar.current) refs.preBar.current.style.transform = `scaleX(${anim.pre.toFixed(4)})`;
      if (refs.preNum.current) {
        const n = String(Math.round(anim.pre * 100)).padStart(2, '0');
        if (refs.preNum.current.textContent !== n) refs.preNum.current.textContent = n;
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [refs]);

  return (
    <div className="it-pre" ref={refs.pre} style={{ '--ink': ink, '--bg': bg }} aria-hidden>
      <div className="it-pre__inner">
        {label
          ? (style === 'word'
              ? <em className="it-pre__word">{label}</em>
              : <span className="it-pre__label">{label}</span>)
          : null}
        {style === 'bar' && <span className="it-pre__track"><i className="it-pre__bar" ref={refs.preBar} /></span>}
        {style === 'count' && <b className="it-pre__num" ref={refs.preNum}>00</b>}
      </div>
    </div>
  );
}

export function HeroContent ({ refs, query, setQuery }) {
  const layout = useStore(s => s.heroLayout);
  const shift = useStore(s => s.heroShift);
  const title = useStore(s => s.heroTitle);
  const sub = useStore(s => s.heroSub);
  const size = useStore(s => s.heroTitleSize);
  const search = useStore(s => s.heroSearch);
  const ph = useStore(s => s.heroSearchPlaceholder);
  const sy = useStore(s => s.heroSearchY);
  const sw = useStore(s => s.heroSearchW);
  const cy = useStore(s => s.heroContentY);

  if (layout === 'center' && !title && !sub && !search) return null;

  // the column takes the side the bowl vacated; centred layouts stack it under
  const side = layout === 'bowl-left' ? 1 : layout === 'bowl-right' ? -1 : 0;
  const x = side === 0 ? 0 : side * (shift - 40);
  const mod = side === 1 ? ' it-abs--left' : side === -1 ? ' it-abs--right' : '';

  return (
    <div className={`it-hero it-abs${mod}`} ref={refs.hero} style={{ '--x': x, '--y': cy }} data-side={side}>
      {title && <p className="it-hero__title" style={{ '--fs': size }}>{title}</p>}
      {sub && <p className="it-hero__sub">{sub}</p>}
      {search && (
        <label className="it-search it-hero__search" style={{ '--w': sw, '--sy': sy }}>
          <svg viewBox="0 0 14 14" aria-hidden><circle cx="6" cy="6" r="4.2" /><path d="M9.2 9.2 12.4 12.4" /></svg>
          <input type="search" value={query} placeholder={ph} spellCheck="false"
                 onChange={e => setQuery(e.target.value)} />
          {query && <button type="button" className="it-search__clear" onClick={() => setQuery('')}>&#215;</button>}
        </label>
      )}
    </div>
  );
}
