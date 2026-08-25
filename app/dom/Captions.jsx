/**
 * Captions.jsx — the two headline clusters.
 *
 * They type in one after the other, part to let the bowl land between them, then
 * travel outward and un-type. GSAP owns their transforms end to end; the CSS
 * never sets one, so nothing gets overwritten mid-flight.
 *
 *   .it-cap          positioned by GSAP (x / xPercent / yPercent)
 *   .it-cap__inner   the intro slide-in offset
 *   .it-cap__c       one char or word — the staggered piece
 */

import { useMemo } from 'react';
import { splitText } from '../lib/split.js';

export default function Captions ({ leftText, rightText, mode, refs }) {
  const left = useMemo(() => splitText(leftText, mode), [leftText, mode]);
  const right = useMemo(() => splitText(rightText, mode), [rightText, mode]);
  refs.charsL.current = [];
  refs.charsR.current = [];

  const cl = el => { if (el) refs.charsL.current.push(el); };
  const cr = el => { if (el) refs.charsR.current.push(el); };

  return (
    <>
      <p className="it-cap it-cap--left" ref={refs.left}>
        <span className="it-cap__inner" ref={refs.leftInner}>
          {left.map((w, i) => (
            <span className="it-cap__w" key={i}>
              {w.parts.map((p, j) => <span className="it-cap__c" key={j} ref={cl}>{p}</span>)}
            </span>
          ))}
        </span>
      </p>
      <p className="it-cap it-cap--right" ref={refs.right}>
        <span className="it-cap__inner" ref={refs.rightInner}>
          {right.map((w, i) => (
            <span className="it-cap__w" key={i}>
              {w.parts.map((p, j) => <span className="it-cap__c" key={j} ref={cr}>{p}</span>)}
            </span>
          ))}
        </span>
      </p>
    </>
  );
}
