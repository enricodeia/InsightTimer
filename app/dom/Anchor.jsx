/**
 * Anchor.jsx — the chrome layer.
 *
 * Everything inside .it-center is authored against the 1472x881 ARTBOARD, which
 * is the right frame for the ring and the bowl. It is the wrong frame for the
 * furniture: on a wide screen the artboard is height-constrained, so its right
 * edge sits far inside the window and a card "in the corner" floats in the middle
 * of nowhere.
 *
 * So the chrome lives in its own layer that fills the STAGE, anchored to real
 * corners, and only its *scale* comes from the artboard — sizes stay proportional
 * while margins are measured from the edge you can actually see.
 *
 * --dx/--dy are screen-pixel offsets applied after the scale, which is what makes
 * a dragged element track the pointer one-to-one.
 */

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { anim } from '../store.js';

export const CORNER = {
  'top-left': 'tl', 'top-center': 'tc', 'top-right': 'tr',
  'bottom-left': 'bl', 'bottom-center': 'bc', 'bottom-right': 'br',
  center: 'cc'
};

export function Anchored ({ corner = 'bottom-right', mx = 40, my = 40, className = '', style, children, innerRef, ...rest }) {
  return (
    <div ref={innerRef}
         className={`it-anchor ${className}`}
         data-c={CORNER[corner] || 'br'}
         style={{ '--mx': mx, '--my': my, ...style }}
         {...rest}>
      {children}
    </div>
  );
}

/**
 * Fade a piece of chrome in with the interface.
 *   intro  as soon as the preloader clears
 *   nav    only once the ring is live
 *   always immediately
 * Written straight to the node in the ticker: no React render per frame.
 */
/**
 * Fade a piece of chrome in — and slide it in from its own edge, because the
 * interface should arrive rather than appear. The reveal rides `anim.chrome`,
 * which the timeline only starts once the ring has been written, so nothing of
 * the furniture exists before the thing it belongs to.
 *
 * The slide uses its own variables (--rdx/--rdy) so it never fights a drag,
 * which owns --dx/--dy.
 */
export function useChromeGate (from, { hideInFlow = 1, slide = 'none', distance = 0 } = {}) {
  const ref = useRef();
  useEffect(() => {
    const tick = () => {
      const el = ref.current;
      if (!el) return;
      const ready = from === 'always' ? 1
        : from === 'intro' ? Math.max(0, Math.min(1, (anim.preOut - 0.35) / 0.5))
        : anim.chrome;
      const v = ready * (1 - anim.flow * hideInFlow);
      el.style.opacity = String(v);
      el.style.pointerEvents = v > 0.6 ? 'auto' : 'none';
      if (slide !== 'none' && distance) {
        const k = (1 - ready) * distance;
        el.style.setProperty('--rdx', slide === 'right' ? `${k}px` : slide === 'left' ? `${-k}px` : '0px');
        el.style.setProperty('--rdy', slide === 'down' ? `${k}px` : slide === 'up' ? `${-k}px` : '0px');
      }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [from, hideInFlow, slide, distance]);
  return ref;
}
