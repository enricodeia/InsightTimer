/**
 * Nav.jsx — the optional prev / next / play pills that ring the bowl. They are
 * off by default and live in the ARTBOARD layer because their position is
 * relative to the ring, not to the window. Log in / Sign up moved out to
 * AuthNav, which is anchored to the window instead.
 */

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useStore, anim } from '../store.js';

export default function Nav ({ onStep, onTogglePlay, playing }) {
  const root = useRef();
  const arrows = useStore(s => s.navArrows);
  const play = useStore(s => s.navPlay);
  const ringRadius = useStore(s => s.ringRadius);
  const navGap = useStore(s => s.navGap);
  const navSize = useStore(s => s.navSize);
  const d = ringRadius + navGap;

  useEffect(() => {
    const tick = () => {
      if (!root.current) return;
      const v = (anim.phase === 'nav' ? anim.ringOpacity : 0) * (1 - anim.flow);
      root.current.style.opacity = String(v);
      root.current.style.pointerEvents = v > 0.6 ? 'auto' : 'none';
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  if (!arrows && !play) return null;

  return (
    <div className="it-nav" ref={root}>
      {arrows && (
        <>
          <button className="it-pill it-abs" style={{ '--x': 0, '--y': d, '--size': navSize }}
                  onClick={() => onStep(-1)} aria-label="Previous">{ARROW_UP}</button>
          <button className="it-pill it-abs" style={{ '--x': 0, '--y': -d, '--size': navSize }}
                  onClick={() => onStep(1)} aria-label="Next">{ARROW_DOWN}</button>
        </>
      )}
      {play && (
        <button className="it-pill it-abs" style={{ '--x': 0, '--y': -(d + navSize + 14), '--size': navSize }}
                onClick={onTogglePlay} aria-label={playing ? 'Pause' : 'Play'}>{playing ? PAUSE : PLAY}</button>
      )}
    </div>
  );
}

const ARROW_UP = <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="M6 9.5V2.5M2.8 5.7 6 2.5l3.2 3.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const ARROW_DOWN = <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="M6 2.5v7M2.8 6.3 6 9.5l3.2-3.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const PLAY = <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="M4 2.6 9.2 6 4 9.4z" fill="currentColor"/></svg>;
const PAUSE = <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden><path d="M4.2 2.6h1.5v6.8H4.2zM6.9 2.6h1.5v6.8H6.9z" fill="currentColor"/></svg>;
