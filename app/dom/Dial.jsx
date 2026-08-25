/**
 * Dial.jsx — the timer, as a piece of the frame you can pull off.
 *
 * Docked it sits partly outside the stage, clipped by it, so it reads as built
 * into the corner rather than dropped on top. Grab it and it comes away whole and
 * tracks the pointer one-to-one; let go and it keeps going for a moment on its own
 * momentum before settling. Press pause — or double-click it — and it walks back
 * to the corner on an elastic.
 *
 * The face carries the shape language from the reference: a minutes badge and a
 * button whose corner radii are each other's inverse, so pause is a dome up and
 * play is a dome down.
 *
 * The ring is two dashed circles and a masked arc, so a frame costs two attribute
 * writes rather than thirty-six class changes. Three things it is easy to get
 * wrong, and all three were: the dash is the tick's THICKNESS while the stroke
 * width is its RADIAL length; the direction an svg circle is drawn in cannot be
 * argued with, so the elapsed arc is an explicit path with sweep-flag 1; and a
 * userSpaceOnUse mask resolves in the referencing element's space, so the masked
 * ticks must not live inside a rotated group.
 */

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore, anim } from '../store.js';
import { Anchored, useChromeGate } from './Anchor.jsx';

const VB = 100;
const RING_R = 38;

export default function Dial ({ topic, onApi }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const root = useRef();
  const maskArc = useRef();
  const cursor = useRef();
  const numEl = useRef();
  const drag = useRef(null);
  const flight = useRef(null);
  const clock = useRef({ left: 0, total: 0, playing: false });
  const [playing, setPlaying] = useState(false);
  const [free, setFree] = useState(false);

  const on = useStore(s => s.dialOn);
  const corner = useStore(s => s.dialAnchor);
  const mobileCorner = useStore(s => s.dialMobileAnchor);
  const mx = useStore(s => s.dialMarginX);
  const my = useStore(s => s.dialMarginY);
  const size = useStore(s => s.dialSize);
  const minutes = useStore(s => s.dialMinutes);
  const ticks = useStore(s => s.dialTicks);
  const tickLen = useStore(s => s.dialTickLength);
  const tickWeight = useStore(s => s.dialTickWeight);
  const faceColor = useStore(s => s.dialFace);
  const dimColor = useStore(s => s.dialDim);
  const liveColor = useStore(s => s.dialLive);
  const inkColor = useStore(s => s.dialInk);
  const rA = useStore(s => s.dialBtnRTop);
  const rB = useStore(s => s.dialBtnRBottom);
  const btnW = useStore(s => s.dialBtnWidth);
  const btnH = useStore(s => s.dialBtnHeight);
  const playLabel = useStore(s => s.dialPlayLabel);
  const pauseLabel = useStore(s => s.dialPauseLabel);
  const returnDur = useStore(s => s.dialReturnDur);
  const snapDist = useStore(s => s.dialSnapDist);
  const inertia = useStore(s => s.dialInertia);
  const showTopic = useStore(s => s.dialShowTopic);
  const topicColor = useStore(s => s.dialTopicColor);

  const slideIn = useStore(s => s.chromeSlide);
  const gate = useChromeGate(useStore(s => s.dialFrom), { hideInFlow: 0.9, slide: 'left', distance: slideIn * 2 });
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const check = () => setPortrait(window.innerWidth < window.innerHeight);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const mid = VB / 2;
  // Real rounded rects, not a dashed stroke: a dash can only have butt or fully
  // round caps, and neither gives a tick with softened corners.
  const marks = useMemo(() => {
    const n = Math.max(6, Math.round(ticks));
    return Array.from({ length: n }, (_, i) => i * (360 / n));
  }, [ticks]);

  /* ------------------------------------------------------------------ clock */
  const paint = useCallback(() => {
    const c = clock.current;
    const p = c.total > 0 ? 1 - Math.max(0, c.left) / c.total : 0;
    if (maskArc.current) {
      const q = Math.min(0.9995, Math.max(0, p));
      const th = q * Math.PI * 2;
      maskArc.current.setAttribute('d', q <= 0.0004 ? ''
        : `M ${mid} ${mid - RING_R} A ${RING_R} ${RING_R} 0 ${q > 0.5 ? 1 : 0} 1 ${(mid + RING_R * Math.sin(th)).toFixed(3)} ${(mid - RING_R * Math.cos(th)).toFixed(3)}`);
    }
    if (cursor.current) cursor.current.setAttribute('transform', `rotate(${(p * 360).toFixed(2)})`);
    if (numEl.current) {
      // mm:ss, because "10" sitting still for a whole minute reads as broken
      const total = Math.max(0, Math.ceil(c.left));
      const t = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
      if (numEl.current.textContent !== t) numEl.current.textContent = t;
    }
  }, [mid]);

  useEffect(() => {
    clock.current.total = minutes * 60;
    if (!clock.current.playing) clock.current.left = minutes * 60;
    paint();
  }, [minutes, paint]);

  /* -------------------------------------------------------------- placement */
  const place = useCallback((x, y) => {
    const el = root.current;
    if (!el) return;
    el.style.setProperty('--dx', `${x}px`);
    el.style.setProperty('--dy', `${y}px`);
  }, []);

  const offset = useCallback(() => {
    const el = root.current;
    return {
      x: parseFloat(el?.style.getPropertyValue('--dx')) || 0,
      y: parseFloat(el?.style.getPropertyValue('--dy')) || 0
    };
  }, []);

  const homeward = useCallback(() => {
    flight.current?.kill();
    const cur = offset();
    flight.current = gsap.to(cur, {
      x: 0, y: 0, duration: returnDur, ease: 'elastic.out(1, 0.68)',
      onUpdate: () => place(cur.x, cur.y),
      onComplete: () => setFree(false)
    });
  }, [offset, place, returnDur]);

  useEffect(() => { if (!free) place(0, 0); }, [free, place, corner, mobileCorner, portrait, mx, my]);

  /* ------------------------------------------------------- drag with inertia */
  const onDown = useCallback(e => {
    if (e.button !== 0 || e.target.closest?.('.it-dial__btn')) return;
    flight.current?.kill();
    const o = offset();
    drag.current = { px: e.clientX, py: e.clientY, ox: o.x, oy: o.y, vx: 0, vy: 0, t: 0, lx: e.clientX, ly: e.clientY };
    root.current.setPointerCapture?.(e.pointerId);
    setFree(true);
    e.preventDefault();
  }, [offset]);

  const onMove = useCallback(e => {
    const d = drag.current;
    if (!d) return;
    // velocity from the last sample, in px per second, for the throw
    const now = performance.now();
    if (d.t) {
      const dt = Math.max(8, now - d.t) / 1000;
      d.vx = (e.clientX - d.lx) / dt;
      d.vy = (e.clientY - d.ly) / dt;
    }
    d.t = now; d.lx = e.clientX; d.ly = e.clientY;
    place(d.ox + (e.clientX - d.px), d.oy + (e.clientY - d.py));
  }, [place]);

  const onUp = useCallback(e => {
    const d = drag.current;
    drag.current = null;
    root.current?.releasePointerCapture?.(e.pointerId);
    if (!d) return;
    const o = offset();
    // let the throw carry, then decide whether it landed near home
    const to = { x: o.x + d.vx * inertia, y: o.y + d.vy * inertia };
    flight.current?.kill();
    const cur = { x: o.x, y: o.y };
    flight.current = gsap.to(cur, {
      x: to.x, y: to.y, duration: 0.85, ease: 'power3.out',
      onUpdate: () => place(cur.x, cur.y),
      onComplete: () => { if (Math.hypot(cur.x, cur.y) < snapDist) homeward(); }
    });
  }, [offset, place, inertia, snapDist, homeward]);

  /* ------------------------------------------------------------------- play */
  const toggle = useCallback(() => {
    const c = clock.current;
    if (c.left <= 0) c.left = c.total;
    c.playing = !c.playing;
    setPlaying(c.playing);
    if (!c.playing) homeward();
    paint();
  }, [homeward, paint]);

  useEffect(() => {
    const tick = (time, delta) => {
      const c = clock.current;
      if (!c.playing) return;
      c.left -= delta / 1000;
      if (c.left <= 0) { c.left = 0; c.playing = false; setPlaying(false); homeward(); }
      paint();
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [paint, homeward]);

  useEffect(() => {
    onApi?.({
      toggle,
      play: () => { const c = clock.current; if (c.left <= 0) c.left = c.total; if (!c.playing) { c.playing = true; setPlaying(true); paint(); } },
      pause: () => { const c = clock.current; if (c.playing) { c.playing = false; setPlaying(false); homeward(); } },
      get playing () { return clock.current.playing; }
    });
  }, [onApi, toggle, paint, homeward]);

  if (!on) return null;

  return (
    <Anchored innerRef={el => { root.current = el; gate.current = el; }}
              corner={portrait ? mobileCorner : corner} mx={mx} my={my}
              className="it-dial" data-free={free} data-playing={playing}
              style={{
                '--size': size, '--face': faceColor, '--dim': dimColor,
                '--live': liveColor, '--ink': inkColor, '--topic': topicColor
              }}
              onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
              onPointerCancel={onUp} onDoubleClick={homeward}>
      <svg className="it-dial__ring" viewBox={`0 0 ${VB} ${VB}`} aria-hidden>
        <defs>
          <mask id={`dm-${uid}`} maskUnits="userSpaceOnUse">
            <rect x="0" y="0" width={VB} height={VB} fill="black" />
            <path ref={maskArc} d="" fill="none" stroke="white" strokeWidth={tickLen * 2.6} />
          </mask>
        </defs>
        <circle className="it-dial__face" cx={mid} cy={mid} r={VB / 2 - 0.5} />
        <g className="it-dial__ticks">{marks.map(a => <Tick key={a} a={a} mid={mid} len={tickLen} w={tickWeight} />)}</g>
        <g className="it-dial__ticks it-dial__ticks--live" mask={`url(#dm-${uid})`}>
          {marks.map(a => <Tick key={a} a={a} mid={mid} len={tickLen} w={tickWeight} />)}
        </g>
        <g ref={cursor} className="it-dial__cursor" transform="rotate(0)"
           style={{ transformOrigin: `${mid}px ${mid}px` }}>
          <polygon points={`${mid - 2.8},${mid - RING_R - 10} ${mid + 2.8},${mid - RING_R - 10} ${mid},${mid - RING_R - 6}`} />
        </g>
      </svg>

      <div className="it-dial__core" style={{ '--bw': btnW, '--bh': btnH, '--ra': rA, '--rb': rB }}>
        <span className="it-dial__time"><b ref={numEl}>{`${minutes}:00`}</b></span>
        <button className="it-dial__btn" onClick={toggle} aria-label={playing ? pauseLabel : playLabel}>
          {playing ? pauseLabel : playLabel}
        </button>
      </div>

      {showTopic && topic && <span className="it-dial__topic">{topic}</span>}
    </Anchored>
  );
}

/** One tick: a rounded rect, so the segmentation has no corners anywhere. */
function Tick ({ a, mid, len, w }) {
  return (
    <rect x={mid - w / 2} y={mid - RING_R - len / 2} width={w} height={len} rx={w / 2}
          transform={`rotate(${a} ${mid} ${mid})`} />
  );
}
