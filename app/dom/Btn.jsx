/**
 * Btn.jsx — the button from the reference: per-corner radii and a bubble that
 * grows out of the exact point the cursor entered.
 *
 * Two things make it read correctly, and both were wrong before:
 *
 * 1. COVERAGE. The circle is sized from the entry point to the FARTHEST CORNER,
 *    so it always ends up covering the whole face. A circle sized from the
 *    diagonal covers only half of it when you enter at a corner.
 *
 * 2. CONTRAST. The label exists twice — once in the resting ink, once in the
 *    inverted ink — and the inverted copy is clipped by the SAME circle as the
 *    bubble. So every pixel of text is legible against whatever is behind it at
 *    that instant, instead of being cross-faded and unreadable in the middle.
 *
 * The circle lives in three CSS variables on the button (--bx, --by, --r) that
 * both clip-paths read, which keeps the fill and the text mask in perfect
 * registration for free.
 *
 * 3. THE ROLL. On hover the label leaves upward one letter at a time while a
 *    second copy climbs in from below to take its place, and reverses on the way
 *    out. It is done with a per-character transition-delay rather than a
 *    timeline, so the reverse is free and interrupting it mid-roll is graceful
 *    instead of a fight between two tweens. The roll markup is rendered inside
 *    BOTH label layers, so the inverted copy under the bubble rolls in exact
 *    registration with the one above it.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore } from '../store.js';

export default function Btn ({ children, onClick, ghost = false, block = false, round = false, className = '' }) {
  const el = useRef();
  const tween = useRef(null);

  const on = useStore(s => s.navBubble);
  const roll = useStore(s => s.navRoll);
  const [rolling, setRolling] = useState(false);
  const dur = useStore(s => s.navBubbleDur);
  const ease = useStore(s => s.navBubbleEase);
  const over = useStore(s => s.navBubbleScale);

  /** pointer position in the button's own layout pixels, scale-agnostic */
  const local = useCallback(e => {
    const node = el.current;
    const r = node.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (node.offsetWidth / (r.width || 1)),
      y: (e.clientY - r.top) * (node.offsetHeight / (r.height || 1))
    };
  }, []);

  /** the radius that reaches the farthest corner from here */
  const reach = useCallback((x, y) => {
    const node = el.current;
    const w = node.offsetWidth, h = node.offsetHeight;
    return Math.max(
      Math.hypot(x, y), Math.hypot(w - x, y),
      Math.hypot(x, h - y), Math.hypot(w - x, h - y)
    );
  }, []);

  const enter = useCallback(e => {
    setRolling(true);
    if (!on || !el.current) return;
    const p = local(e);
    tween.current?.kill();
    gsap.set(el.current, { '--bx': p.x, '--by': p.y, '--r': 0 });
    tween.current = gsap.to(el.current, {
      '--r': reach(p.x, p.y) * over, duration: dur, ease
    });
  }, [on, dur, ease, over, local, reach]);

  const leave = useCallback(e => {
    setRolling(false);
    if (!on || !el.current) return;
    const p = local(e);
    tween.current?.kill();
    tween.current = gsap.to(el.current, {
      '--bx': p.x, '--by': p.y, '--r': 0, duration: dur * 0.8, ease
    });
  }, [on, dur, ease, local]);

  /* One split, shared by both layers. Splitting twice would be two chances to
     disagree about where a letter is. */
  const text = useMemo(
    () => (Array.isArray(children) ? children.join('') : children),
    [children]
  );
  const chars = useMemo(
    () => (typeof text === 'string' ? Array.from(text) : null),
    [text]
  );
  const on2 = roll && chars;
  const label = on2 ? <Roll chars={chars} /> : children;

  /* Split letters read as "L o g   i n" to a screen reader, so when the roll is
     on the drawing is hidden from the accessibility tree and the button carries
     the word itself instead. */
  return (
    <button ref={el}
            className={`it-btn ${ghost ? 'it-btn--ghost' : ''} ${block ? 'it-btn--block' : ''} ${round ? 'it-btn--top' : ''} ${className}`}
            data-roll={on2 && rolling ? '1' : '0'}
            aria-label={on2 ? text : undefined}
            onPointerEnter={enter} onPointerLeave={leave} onClick={onClick}>
      <span className="it-btn__fill" aria-hidden />
      <span className="it-btn__label" aria-hidden={on2 || undefined}>{label}</span>
      <span className="it-btn__label it-btn__label--over" aria-hidden>{label}</span>
    </button>
  );
}

/* The window and the two rows inside it. Row one is the resting text and leaves
   upward; row two waits below and arrives. A space has to be a non-breaking one
   or an inline-block of nothing collapses and the word closes up. */
function Roll ({ chars }) {
  const row = key => (
    <span className={`it-btn__row ${key === 'in' ? 'it-btn__row--in' : ''}`} aria-hidden={key === 'in'}>
      {chars.map((c, i) => (
        <span className="it-btn__ch" key={key + i} style={{ '--i': i }}>
          {c === ' ' ? '\u00a0' : c}
        </span>
      ))}
    </span>
  );
  return <span className="it-btn__roll">{row('out')}{row('in')}</span>;
}
