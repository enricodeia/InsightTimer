/**
 * timeline.js — the intro, as one scrubbable GSAP timeline.
 *
 *   type    "The right help," types in, a beat, then "at the right time."
 *   bowl    the clusters part and the bowl drops into the gap on an elastic,
 *           settling out of a top view with a damped wobble
 *   exit    the clusters travel outward and un-type — the left one from right to
 *           left, the right one from left to right
 *   open    the ring reveals, one word per beat, clockwise
 *   nav     interactive state; the scroll takes over
 *
 * GSAP writes DOM transforms for the text and plain numbers on `anim` for
 * everything three.js reads inside useFrame.
 */

import gsap from 'gsap';
import { anim, resetAnim } from '../store.js';
import { registerCustomEase } from '../lib/ease.js';

export function buildTimeline ({ dom, s, wordCount, slotOf }) {
  registerCustomEase(s);

  const { left, right, leftInner, rightInner, charsL, charsR } = dom;
  const wL = left?.offsetWidth || 0;
  const wR = right?.offsetWidth || 0;
  const space = s.captionSize * 0.28;
  const total = wL + space + wR;

  const pos = {
    line:  { l: -total / 2 + wL / 2,        r: total / 2 - wR / 2 },
    split: { l: -(s.splitGap / 2 + wL / 2), r: s.splitGap / 2 + wR / 2 },
    exit:  { l: -s.exitDistance,            r: s.exitDistance }
  };

  resetAnim();
  anim.ringReveal = Array.from({ length: wordCount }, () => ({ v: 0 }));
  anim.bowlSize = s.bowlSizeIntro;

  const tl = gsap.timeline({ paused: true });
  const typeDur = s.revealMode === 'typewriter' ? 0.001 : s.revealDuration * 0.55;

  /* ----------------------------------------------------------- 0. preloader */
  // The preloader owns the first seconds of the same timeline, so the transport
  // scrubs through "load → hero" as one piece instead of two disconnected states.
  let heroAt = 0;
  tl.addLabel('pre', 0);
  if (s.preOn && s.preStyle !== 'none') {
    // plain numbers on `anim`, read by the Preloader in the ticker: seek()
    // suppresses tween callbacks, so anything driven by onUpdate would go stale
    // the moment you scrub the transport
    tl.fromTo(anim, { pre: 0 }, { pre: 1, duration: s.preDuration, ease: 'power1.inOut' }, 0);
    const outAt = s.preDuration + s.preHold;
    tl.fromTo(anim, { preOut: 0 }, { preOut: 1, duration: s.preOutDuration, ease: 'power2.inOut' }, outAt);
    heroAt = outAt + s.preOutDuration * 0.55;
  } else {
    anim.pre = 1;
    anim.preOut = 1;
  }

  /* ---------------------------------------------------------------- 1. type */
  gsap.set([left, right], { xPercent: -50, yPercent: -50, opacity: 1 });
  gsap.set(left, { x: pos.line.l });
  gsap.set(right, { x: pos.line.r });
  gsap.set([leftInner, rightInner], { x: s.revealFromX, y: s.revealFromY });
  gsap.set([...charsL, ...charsR], { opacity: 0, x: 0, y: 0 });

  tl.addLabel('type', heroAt);
  // the block slides in over roughly the time the line takes to type, so the two
  // clusters are back on the same baseline the moment the sentence is complete
  const slideDur = w => Math.max(0.5, Math.min(s.revealDuration, w * s.revealStagger + 0.45));
  tl.to(leftInner, { x: 0, y: 0, duration: slideDur(charsL.length), ease: s.revealEase }, heroAt + s.introDelay);

  const typeIn = (chars, at) => {
    if (s.revealMode === 'lines') {
      tl.to(chars, { opacity: 1, duration: s.revealDuration * 0.4, ease: s.revealEase }, at);
      return at + s.revealDuration * 0.4;
    }
    tl.to(chars, {
      opacity: 1, duration: typeDur, ease: s.revealMode === 'typewriter' ? 'none' : s.revealEase,
      stagger: { each: s.revealStagger }
    }, at);
    return at + chars.length * s.revealStagger + typeDur;
  };

  const endL = typeIn(charsL, heroAt + s.introDelay);
  const startR = endL + s.readDelay;
  tl.to(rightInner, { x: 0, y: 0, duration: slideDur(charsR.length), ease: s.revealEase }, startR);
  const endR = typeIn(charsR, startR);

  /* ------------------------------------------------------- 2. bowl entrance */
  // The clusters part FIRST and the bowl only starts growing once there is room
  // for it — `bowlInDelay` is measured from the moment the two containers begin
  // to open, not from the end of the typing.
  const bowlAt = endR;
  tl.addLabel('bowl', bowlAt);
  tl.to(left,  { x: pos.split.l, duration: s.splitDuration, ease: s.splitEase }, `bowl+=${s.splitDelay}`);
  tl.to(right, { x: pos.split.r, duration: s.splitDuration, ease: s.splitEase }, `bowl+=${s.splitDelay}`);
  const bowlStart = `bowl+=${s.splitDelay + s.bowlInDelay}`;

  const mode = s.bowlIntro || 'elastic';
  const D = s.bowlInDuration;

  // every mode ends in the same resting state — only the road there differs
  if (mode === 'assemble') {
    anim.bowlScale = s.bowlScaleFrom < 0.6 ? 0.92 : s.bowlScaleFrom;
    tl.fromTo(anim, { build: 0 }, { build: 1, duration: D * 1.15, ease: 'power1.inOut' }, bowlStart);
    tl.fromTo(anim, { bowlScale: anim.bowlScale }, { bowlScale: 1, duration: D, ease: 'power2.out' }, bowlStart);
    tl.fromTo(anim, { bowlRotXOffset: (s.bowlRotXFrom - s.bowlRotX) * 0.5 },
      { bowlRotXOffset: 0, duration: D, ease: 'power2.out' }, bowlStart);
  } else if (mode === 'implode' || mode === 'swarm') {
    const from = s.introExplode * (mode === 'swarm' ? 1.35 : 1);
    tl.fromTo(anim, { explode: from }, { explode: 0, duration: D * 1.25, ease: 'power3.out' }, bowlStart);
    tl.fromTo(anim, { bowlScale: Math.max(0.55, s.bowlScaleFrom || 0.9) },
      { bowlScale: 1, duration: D, ease: 'power2.out' }, bowlStart);
    tl.fromTo(anim, { bowlSpin: s.bowlSpinFrom * 0.5 },
      { bowlSpin: 0, duration: D * 1.1, ease: 'power4.out' }, bowlStart);
  } else if (mode === 'drop') {
    anim.bowlScale = 1;
    tl.fromTo(anim, { bowlY: 320, bowlScale: 1 },
      { bowlY: 0, duration: D * 0.8, ease: 'power3.in' }, bowlStart);
    tl.fromTo(anim, { wobble: 1 }, { wobble: 0, duration: s.wobbleDuration, ease: 'none' }, `bowl+=${s.splitDelay + s.bowlInDelay + D * 0.7}`);
  } else {
    tl.fromTo(anim, { bowlScale: s.bowlScaleFrom },
      { bowlScale: 1, duration: D, ease: s.bowlInEase }, bowlStart);
    // It arrives IN PLACE, at the centre, in the gap the two containers just
    // opened — seen from the side and turning, then lying back as it settles.
    // Only travel if someone actually asks for it.
    if (Math.abs(s.bowlXFrom) > 0.5) {
      tl.fromTo(anim, { bowlX: s.bowlXFrom },
        { bowlX: 0, duration: D * 1.05, ease: 'power3.out' }, bowlStart);
    }
    tl.fromTo(anim, { bowlRotXOffset: s.bowlRotXFrom - s.bowlRotX },
      { bowlRotXOffset: 0, duration: D * 1.15, ease: 'power2.inOut' }, bowlStart);
    tl.fromTo(anim, { bowlSpin: s.bowlSpinFrom },
      { bowlSpin: 0, duration: D * 1.05, ease: 'power4.out' }, bowlStart);
    tl.fromTo(anim, { wobble: 1 },
      { wobble: 0, duration: s.wobbleDuration, ease: 'none' }, `bowl+=${s.splitDelay + s.bowlInDelay + D * 0.3}`);
  }

  /* ------------------------------------------------------------------ 3. exit */
  tl.addLabel('exit', `bowl+=${Math.max(0.05, s.splitDelay + s.bowlInDelay + D * 0.45 + s.exitDelay)}`);
  if (s.captionsExit) {
    tl.to(left,  { x: pos.exit.l, duration: s.exitDuration, ease: s.exitEase }, 'exit');
    tl.to(right, { x: pos.exit.r, duration: s.exitDuration, ease: s.exitEase }, 'exit');
    // un-type: the left cluster empties from its last char back, the right one
    // from its first char forward — so both dissolve in their travel direction
    tl.to(charsL, { opacity: 0, duration: s.exitCharDur, ease: 'none', stagger: { each: s.exitStagger, from: 'end' } }, 'exit');
    tl.to(charsR, { opacity: 0, duration: s.exitCharDur, ease: 'none', stagger: { each: s.exitStagger, from: 'start' } }, 'exit');
  } else {
    tl.to(left,  { x: -s.captionOffset, duration: s.exitDuration, ease: s.exitEase }, 'exit');
    tl.to(right, { x: s.captionOffset, duration: s.exitDuration, ease: s.exitEase }, 'exit');
  }

  /* ------------------------------------------------------------------ 4. open */
  tl.addLabel('open', `exit+=${s.openDelay}`);
  tl.to(anim, { bowlSize: s.bowlSizeNav, duration: s.openDuration, ease: s.openEase }, 'open');

  const ringAt = `open+=${s.ringInDelay}`;
  tl.to(anim, { ringOpacity: 1, duration: s.ringInDuration * 0.6, ease: 'none' }, ringAt);

  // Clockwise means "in slot order" — the ring is built clockwise from 12 o'clock.
  const order = s.ringInOrder;
  const targets = anim.ringReveal.map((o, i) => ({ o, i }));
  if (order === 'counter') targets.reverse();
  else if (order === 'random') targets.sort((a, b) => ((a.i * 9301 + 49297) % 233280) - ((b.i * 9301 + 49297) % 233280));
  else if (order === 'edges') targets.sort((a, b) => Math.abs(a.i - wordCount / 2) - Math.abs(b.i - wordCount / 2));
  else targets.sort((a, b) => slotOf(a.i) - slotOf(b.i));

  tl.to(targets.map(t => t.o), {
    v: 1, duration: s.ringInDuration, ease: s.ringInEase,
    stagger: { each: s.ringInStagger }
  }, ringAt);

  /* --------------------------------------------------- 5. the interface itself */
  // Nothing of the furniture exists until the ring does: the bowl lands, the
  // words are written one by one, and only then does the chrome arrive.
  const ringSpan = s.ringInDuration + s.ringInStagger * Math.max(0, wordCount - 1);
  tl.addLabel('chrome', `open+=${s.ringInDelay + ringSpan * s.chromeAfter}`);
  tl.fromTo(anim, { chrome: 0 },
    { chrome: 1, duration: s.chromeInDuration, ease: s.chromeInEase }, 'chrome');

  tl.addLabel('nav', '>');
  tl.to({}, { duration: 0.01 });
  tl.timeScale(s.timeScale);
  return tl;
}
