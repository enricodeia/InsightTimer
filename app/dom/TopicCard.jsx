/**
 * TopicCard.jsx — what you have selected, made concrete.
 *
 * Clean on purpose: a picture with a badge, the name, one line of substance, one
 * action. Log in and Sign up moved to the nav — a card with four buttons in it is
 * not a card, it is a control panel.
 *
 * The change follows the scroll. Turn the ring one way and the picture slides that
 * way while the next one comes in behind it, and the title rolls in the same
 * direction. Direction comes from the spring's own velocity, so the card always
 * moves with your hand rather than in some arbitrary fixed direction.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore, anim } from '../store.js';
import { metaFor, speakerFor, imageIndexFor } from '../lib/artwork.js';
import { MORPH_IMAGES, FACE_IMAGES } from '../lib/morphImages.js';
import MorphCard from './MorphCard.jsx';
import { Anchored, useChromeGate } from './Anchor.jsx';
import Btn from './Btn.jsx';

export default function TopicCard ({ word, onExplore }) {
  const titles = [useRef(), useRef()];
  const slot = useRef(0);
  const tl = useRef(null);

  const on = useStore(s => s.cardOn);
  const corner = useStore(s => s.cardAnchor);
  const mx = useStore(s => s.cardMarginX);
  const my = useStore(s => s.cardMarginY);
  const w = useStore(s => s.cardWidth);
  const imgH = useStore(s => s.cardImageH);
  const radius = useStore(s => s.cardRadius);
  const imgRadius = useStore(s => s.cardImageRadius);
  const bg = useStore(s => s.cardBgColor);
  const ink = useStore(s => s.cardInk);
  const dim = useStore(s => s.cardDim);
  const titleSize = useStore(s => s.cardTitleSize);
  const exploreLabel = useStore(s => s.cardExplore);
  const changeDur = useStore(s => s.cardChangeDur);
  const changeEase = useStore(s => s.cardChangeEase);
  const from = useStore(s => s.cardFrom);
  const divider = useStore(s => s.cardDivider);
  const showSpeaker = useStore(s => s.cardSpeaker);
  const slideIn = useStore(s => s.chromeSlide);
  const gate = useChromeGate(from, { slide: 'right', distance: slideIn * 3 });

  const [shown, setShown] = useState(word || '');
  const [dir, setDir] = useState(1);
  // The title rolls on every word — that is the point of it. The PICTURE waits
  // for the ring to actually STOP.
  //
  // Debouncing on the word is not enough: during a long spin the gap between two
  // words can exceed any timeout you pick, and the morph fires mid-flight. So the
  // condition is the spring's own velocity — while the ring is moving, nothing
  // changes; once it has been still for `morphSettle`, the picture changes once.
  const settleMs = useStore(s => s.morphSettle) * 1000;
  const [settled, setSettled] = useState(word || '');
  const still = useRef(0);
  const target = useRef(word || '');
  target.current = word || '';
  useEffect(() => {
    const tick = (time, delta) => {
      if (Math.abs(anim.ringVel || 0) > 0.06) { still.current = 0; return; }
      still.current += delta;
      if (still.current < settleMs) return;
      setSettled(prev => (target.current && target.current !== prev ? target.current : prev));
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [settleMs]);
  const meta = useMemo(() => metaFor(shown), [shown]);
  const who = useMemo(() => speakerFor(shown), [shown]);
  const imgIndex = useMemo(() => imageIndexFor(settled, MORPH_IMAGES.length), [settled]);
  const faceIndex = useMemo(() => imageIndexFor('face:' + settled, FACE_IMAGES.length), [settled]);

  /* the selection changed: the picture morphs, the title rolls */
  useEffect(() => {
    if (!word || word === shown) return;
    const d = (anim.ringVel || 0) >= 0 ? 1 : -1;
    const fromSlot = slot.current;
    const to = 1 - fromSlot;
    const titOut = titles[fromSlot].current;
    const titIn = titles[to].current;
    if (titIn) titIn.textContent = word;

    tl.current?.kill();
    tl.current = gsap.timeline()
      .fromTo(titIn, { yPercent: 110 * d, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: changeDur * 0.95, ease: changeEase }, 0)
      .fromTo(titOut, { yPercent: 0, opacity: 1 },
        { yPercent: -110 * d, opacity: 0, duration: changeDur * 0.95, ease: changeEase }, 0);

    slot.current = to;
    setDir(d);
    setShown(word);
  }, [word]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!on) return null;

  return (
    <Anchored innerRef={gate} corner={corner} mx={mx} my={my} className="it-card"
              style={{
                '--w': w, '--imgh': imgH, '--radius': radius, '--imgradius': imgRadius,
                '--bg': bg, '--ink': ink, '--dim': dim
              }}>
      <div className="it-card__media">
        <MorphCard index={imgIndex} dir={dir} />
        <span className="it-card__kind">{meta.kind}</span>
      </div>

      {divider && <span className="it-card__rule" />}

      <div className="it-card__body">
        <div className="it-card__titlewrap" style={{ '--fs': titleSize }}>
          <h2 className="it-card__title" ref={titles[0]}>{shown || '—'}</h2>
          <h2 className="it-card__title it-card__title--b" ref={titles[1]} />
        </div>
        <div className="it-card__row">
          {showSpeaker && (
            <span className="it-card__who">
              {/* the face belongs down here, next to the name. The photograph on
                  top is the practice, not the person. */}
              <img className="it-card__avatar" src={FACE_IMAGES[faceIndex]} alt="" />
              <b>{who.name}</b>
            </span>
          )}
          <p className="it-card__meta">{meta.sessions} sessions · {meta.range}</p>
        </div>
        <Btn block onClick={() => onExplore?.(shown)}>{exploreLabel}</Btn>
      </div>
    </Anchored>
  );
}
