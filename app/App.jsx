/**
 * App.jsx — layout, screen flow, and the single frame loop for the DOM side.
 *
 *   .it-stage > .it-stage__card      full bleed by default, inset card optional
 *       canvas                       bowl, ring, answer wheel, post chain
 *       .it-center                   scaled to reference px: ring, captions, nav
 *       .it-flow                     log in / sign up
 *       .it-slider x2                invisible smooothy wrappers (wheel + drag)
 *
 * The scroll runs on smooothy for input, snapping and infinite wrap, but the
 * value that reaches the ring is integrated here as a real spring so it carries
 * mass and settles instead of easing.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { preloadFont } from 'troika-three-text';
import { REF_W, REF_H } from './schema.js';
import { useStore, get, set, anim, hydrateFromHash } from './store.js';
import { buildRing, STEP_WORDS } from './data.js';
import { buildTimeline } from './anim/timeline.js';
import { createSlider, syncSlider } from './scroll.js';
import Scene from './three/Scene.jsx';
import Captions from './dom/Captions.jsx';
import HtmlRing from './dom/HtmlRing.jsx';
import Nav from './dom/Nav.jsx';
import Flow from './dom/Flow.jsx';
import Panel from './dom/Panel.jsx';
import { Preloader, HeroContent } from './dom/Hero.jsx';
import Logo from './dom/Logo.jsx';
import AuthNav from './dom/AuthNav.jsx';
import TopicCard from './dom/TopicCard.jsx';
import Dial from './dom/Dial.jsx';
import { applyVariant } from './variants.js';

const RING_SIGN = -1;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const WHEEL_SIGN = -1;

/* CSS cannot take a GSAP ease name, so the roll gets its own short list of
   equivalents. 'back' is the only one that leaves the line and comes back. */
const ROLL_EASES = {
  out: 'cubic-bezier(0.22, 0.90, 0.16, 1)',
  expo: 'cubic-bezier(0.16, 1, 0.30, 1)',
  back: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  linear: 'linear'
};

const TIMELINE_KEYS = new Set([
  'introDelay', 'revealMode', 'revealFromX', 'revealFromY', 'revealDuration', 'revealStagger',
  'revealEase', 'ease1x', 'ease1y', 'ease2x', 'ease2y', 'readDelay',
  'splitDelay', 'splitGap', 'splitDuration', 'splitEase',
  'captionsExit', 'exitDelay', 'exitDistance', 'exitDuration', 'exitEase', 'exitStagger', 'exitCharDur',
  'openDelay', 'openDuration', 'openEase', 'captionOffset', 'captionSize',
  'ringInDelay', 'ringInDuration', 'ringInStagger', 'ringInEase', 'ringInOrder',
  'ringInFromScale', 'ringInFromZ',
  'bowlInDelay', 'bowlInDuration', 'bowlInEase', 'bowlScaleFrom', 'bowlRotXFrom',
  'bowlSpinFrom', 'wobbleAmp', 'wobbleFreq', 'wobbleDecay', 'wobbleDuration',
  'bowlSizeIntro', 'bowlSizeNav', 'bowlRotX',
  'captionLeft', 'captionRight', 'words', 'ringSort', 'ringGaps',
  'preOn', 'preStyle', 'preDuration', 'preHold', 'preOutDuration',
  'bowlIntro', 'introExplode'
]);

export default function App ({ assets, fonts }) {
  const ringWrap = useRef();
  const wheelWrap = useRef();
  const tl = useRef(null);
  const ringSlider = useRef(null);
  const focusRef = useRef('');
  const wheelSlider = useRef(null);
  const spring = useRef({ x: 0, v: 0 });
  const wheelSpring = useRef({ x: 0, v: 0 });
  const wheelDrag = useRef({ on: false, y: 0, from: 0 });
  const capRefs = {
    left: useRef(), right: useRef(), leftInner: useRef(), rightInner: useRef(),
    charsL: useRef([]), charsR: useRef([])
  };
  const heroRefs = { pre: useRef(), preBar: useRef(), preNum: useRef(), hero: useRef() };
  const layoutTween = useRef(null);
  const dialApi = useRef(null);

  const [fps, setFps] = useState(60);
  const [ready, setReady] = useState(false);
  const [focusWord, setFocusWord] = useState('');
  const [selected, setSelected] = useState('');
  const [playing, setPlaying] = useState(true);
  const [query, setQuery] = useState('');
  const sceneReady = useRef(false);
  const fontsReady = useRef(false);

  const words = useStore(s => s.words);
  const ringSort = useStore(s => s.ringSort);
  const ringGaps = useStore(s => s.ringGaps);
  const revealMode = useStore(s => s.revealMode);
  const capLeft = useStore(s => s.captionLeft);
  const capRight = useStore(s => s.captionRight);
  const obWords = useStore(s => s.obWords);
  const obStep = useStore(s => s.obStep);
  const screen = useStore(s => s.screen);
  const stageMode = useStore(s => s.stageMode);
  const showGuides = useStore(s => s.showGuides);

  const ring = useMemo(() => buildRing(words, { sort: ringSort, keepGaps: ringGaps }), [words, ringSort, ringGaps]);

  const wheelWords = useMemo(() => {
    const base = obWords
      ? String(obWords).split('\n').map(w => w.trim()).filter(Boolean)
      : (STEP_WORDS[obStep] || STEP_WORDS[0]);
    const q = query.trim().toLowerCase();
    const hit = q ? base.filter(w => w.toLowerCase().includes(q)) : base;
    return hit.length ? hit : base;
  }, [obWords, obStep, query]);

  /* ------------------------------------------------------------- css tokens */
  const applyVars = useCallback(() => {
    const s = get();
    const scale = Math.min(window.innerWidth / REF_W, window.innerHeight / REF_H) * s.globalScale;
    const r = document.documentElement.style;
    const cardPx = (k, v) => r.setProperty(k, (v * scale).toFixed(2) + 'px');
    const px = (k, v) => r.setProperty(k, v + 'px');
    r.setProperty('--s', String(scale));
    r.setProperty('--it-page-bg', s.pageBg);
    r.setProperty('--it-card-bg', s.cardBg);
    cardPx('--it-card-inset', s.stageMode === 'full' ? 0 : s.cardInset);
    cardPx('--it-card-radius', s.stageMode === 'full' ? 0 : s.cardRadius);
    r.setProperty('--it-card-shadow', String(s.stageMode === 'full' ? 0 : s.cardShadow));
    px('--it-caption-size', s.captionSize);
    r.setProperty('--it-caption-tracking', (s.captionTracking / 1000).toFixed(4) + 'em');
    r.setProperty('--it-caption-color', s.captionColor);
    px('--it-caption-shift', s.captionShiftY);
    px('--it-ring-r', s.ringRadius);
    px('--it-ring-size', s.ringSize);
    r.setProperty('--it-ring-tracking', (s.ringTracking / 1000).toFixed(4) + 'em');
    r.setProperty('--it-ring-color', s.ringColor);
    r.setProperty('--it-nav-color', s.navColor);
    r.setProperty('--it-nav-icon', s.navIcon);
    // these are consumed as raw numbers (the stylesheet multiplies by 1px inside
    // the scaled reference-px container), so they must NOT carry a unit
    const raw = (k, v) => r.setProperty(k, String(v));
    raw('--it-btn-h', s.navBtnH);
    raw('--it-btn-px', s.navBtnPadX);
    raw('--it-btn-fs', s.navBtnFont);
    r.setProperty('--it-btn-tracking', (s.navBtnTracking / 1000).toFixed(4) + 'em');
    raw('--it-btn-r1', s.navR1); raw('--it-btn-r2', s.navR2);
    raw('--it-btn-r3', s.navR3); raw('--it-btn-r4', s.navR4);
    r.setProperty('--it-btn-fill', s.navFill);
    r.setProperty('--it-btn-ink', s.navInk);
    r.setProperty('--it-btn-ink-over', s.navInkOver);
    r.setProperty('--it-btn-ink-2', s.navFill);
    r.setProperty('--it-btn-ink-over-2', s.navInk);
    r.setProperty('--it-btn-bubble', s.navBubbleColor);
    r.setProperty('--it-btn-bubble-2', s.navFill);
    r.setProperty('--it-btn-line', s.navLine);
    raw('--it-btn-ghost-top', s.navGhostTop);
    r.setProperty('--it-btn-ghost-fill', '#ffffff');
    r.setProperty('--it-nav-sep', s.navSepColor);
    // the roll reads its timing straight off these, so there is no timeline to
    // interrupt and the reverse on mouse-out is free
    r.setProperty('--it-roll-dur', s.navRollDur + 's');
    r.setProperty('--it-roll-stagger', s.navRollStagger + 'ms');
    r.setProperty('--it-roll-dist', String(s.navRollDistance));
    r.setProperty('--it-roll-ease', ROLL_EASES[s.navRollEase] || ROLL_EASES.out);
  }, []);

  useLayoutEffect(() => {
    applyVars();
    const unsub = useStore.subscribe(applyVars);
    window.addEventListener('resize', applyVars);
    return () => { unsub(); window.removeEventListener('resize', applyVars); };
  }, [applyVars]);

  /* ---------------------------------------------------------------- sliders */
  useEffect(() => {
    ringSlider.current?.destroy?.();
    ringSlider.current = createSlider(ringWrap.current, ring.slots, { snap: get().snap, infinite: true });
    spring.current.x = ringSlider.current.target;
    return () => ringSlider.current?.destroy?.();
  }, [ring.slots]);

  useEffect(() => {
    wheelSlider.current?.destroy?.();
    wheelSlider.current = createSlider(wheelWrap.current, wheelWords.length, { vertical: true, snap: true, infinite: true });
    wheelSpring.current.x = wheelSlider.current.target;
    wheelSpring.current.v = 0;
    return () => wheelSlider.current?.destroy?.();
  }, [wheelWords.length]);

  /* --------------------------------------------------------------- timeline */
  const rebuild = useCallback((keepTime = true) => {
    const s = get();
    const t = keepTime && tl.current ? tl.current.time() : 0;
    const wasPaused = tl.current ? tl.current.paused() : !s.autoplay;
    tl.current?.kill();
    tl.current = buildTimeline({
      dom: {
        left: capRefs.left.current, right: capRefs.right.current,
        leftInner: capRefs.leftInner.current, rightInner: capRefs.rightInner.current,
        charsL: capRefs.charsL.current, charsR: capRefs.charsR.current
      },
      s,
      wordCount: ring.entries.length,
      slotOf: i => ring.entries[i]?.slot ?? i
    });
    tl.current.seek(Math.min(t, tl.current.duration()));
    if (wasPaused) tl.current.pause(); else tl.current.play();
    setPlaying(!wasPaused);
  }, [ring]);   // eslint-disable-line react-hooks/exhaustive-deps

  const maybeStart = useCallback(() => {
    if (!fontsReady.current || !sceneReady.current || ready) return;
    setReady(true);
    rebuild(false);
    if (get().autoplay) { tl.current.play(); setPlaying(true); }
    else { tl.current.pause(); setPlaying(false); }
  }, [ready, rebuild]);

  const onSceneReady = useCallback(() => { sceneReady.current = true; maybeStart(); }, [maybeStart]);

  useEffect(() => {
    let cancelled = false;
    const chars = [capLeft, capRight, ring.entries.map(e => e.text).join(''), STEP_WORDS.flat().join(''),
      'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ,.\'’—-/'].join('');
    Promise.all([
      document.fonts?.ready || Promise.resolve(),
      new Promise(res => preloadFont({ font: fonts.inter, characters: chars, sdfGlyphSize: 64 }, res)),
      new Promise(res => preloadFont({ font: fonts.newsreader, characters: chars, sdfGlyphSize: 64 }, res))
    ]).then(() => { if (!cancelled) { fontsReady.current = true; maybeStart(); } });
    return () => { cancelled = true; };
  }, [fonts, capLeft, capRight, ring.entries]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let t = 0;
    return useStore.subscribe((state, prev) => {
      let hit = false;
      for (const k of TIMELINE_KEYS) if (!Object.is(state[k], prev[k])) { hit = true; break; }
      if (!hit) return;
      clearTimeout(t);
      t = setTimeout(() => { if (ready) rebuild(true); }, 140);
    });
  }, [rebuild, ready]);

  /* ------------------------------------------------------------------ screens */
  const prevScreen = useRef('home');
  const screenTween = useRef(null);
  useEffect(() => {
    if (!ready || prevScreen.current === screen) { prevScreen.current = screen; return; }
    prevScreen.current = screen;
    const s = get();
    // kill only our own tween: killTweensOf(anim) would take the intro with it
    screenTween.current?.kill();
    const dur = s.screenDuration, ease = s.screenEase;
    const home = s.screen === 'home';
    const login = s.screen === 'login';
    if (!home) tl.current?.pause();
    screenTween.current = gsap.to(anim, {
      flow: home ? 0 : 1,
      // Log in and sign up want different rooms: on log in the bowl goes right and
      // grows until it owns that half; on sign up it stays small on the left of
      // the questions. It never leaves the stage — hence `num`, because a missing
      // key here would tween the size to undefined and the bowl would vanish.
      bowlX: home ? 0 : num(login ? s.loginBowlX : s.authBowlX, 0),
      bowlY: home ? 0 : num(login ? s.loginBowlY : s.authBowlY, 0),
      bowlSize: home ? s.bowlSizeNav : num(login ? s.loginBowlSize : s.bowlSizeAuth, s.bowlSizeNav),
      flowRotX: home ? 0 : num(login ? s.loginBowlRotX : s.authBowlRotX, s.bowlRotX) - s.bowlRotX,
      ringOpacity: home ? 1 : 0,
      duration: dur, ease
    });
    anim.phase = home ? 'nav' : 'flow';
    if (home) setQuery('');
  }, [screen, ready]);

  /* --------------------------------------------------------- carousel input */
  // The sign-up copy sits on top of the slider's capture surface, so hit testing
  // alone cannot be trusted: the wheel and the drag are handled at the window,
  // gated on the screen. This is also the only place that decides how far one
  // notch of the wheel moves the list.
  useEffect(() => {
    const active = () => get().screen === 'signup' && wheelSlider.current;
    const guard = e => e.target?.closest?.('.it-ins, input, textarea, select, button');
    const onWheel = e => {
      if (!active() || guard(e)) return;
      e.preventDefault();
      const s = get();
      const notches = Math.max(-3, Math.min(3, e.deltaY / 100));
      wheelSlider.current.target += notches * s.wheelStep * (s.scrollInvert ? -1 : 1);
    };
    const onDown = e => {
      if (!active() || guard(e) || e.button !== 0) return;
      wheelDrag.current = { on: true, y: e.clientY, from: wheelSlider.current.target };
    };
    const onMove = e => {
      const d = wheelDrag.current;
      if (!d.on || !wheelSlider.current) return;
      const s = get();
      wheelSlider.current.target = d.from + (d.y - e.clientY) * s.wheelDragSens * (s.scrollInvert ? -1 : 1);
    };
    const onUp = () => { wheelDrag.current.on = false; };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  /* ------------------------------------------------------------------ layout */
  // Composition is a live value, not a preset: switching side slides the bowl,
  // the ring and the copy column together.
  const heroLayout = useStore(st => st.heroLayout);
  const heroShift = useStore(st => st.heroShift);
  useEffect(() => {
    const s = get();
    const to = s.heroLayout === 'bowl-left' ? -s.heroShift : s.heroLayout === 'bowl-right' ? s.heroShift : 0;
    layoutTween.current?.kill();
    if (!ready) { anim.layoutX = to; return; }
    layoutTween.current = gsap.to(anim, { layoutX: to, duration: s.heroSwitchDur, ease: 'expo.inOut' });
  }, [heroLayout, heroShift, ready]);

  /* ----------------------------------------------------------------- pointer */
  // The bowl trails the cursor. R3F's own `state.pointer` only updates while the
  // pointer is over the canvas and never ticks, so it cannot carry momentum —
  // and half this interface sits on top of the canvas anyway. We take the raw
  // position at the window and integrate it in the ticker below.
  useEffect(() => {
    const onMove = e => {
      anim.ptrTX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      anim.ptrTY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    };
    const onLeave = () => { anim.ptrTX = 0; anim.ptrTY = 0; };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  /* ------------------------------------------------------------------ ticker */
  useEffect(() => {
    let acc = 0, frames = 0;
    const tick = (time, delta) => {
      const s = get();
      const dt = Math.min(delta / 1000, 1 / 20);
      const rs = ringSlider.current;
      const ws = wheelSlider.current;

      if (rs) {
        syncSlider(rs, s, { snap: s.snap });
        rs.update();
        let value;
        if (s.scrollModel === 'spring') {
          // The spring pulls at the SLOT, not at smooothy's easing target: its own
          // snap lerp crawls the last tenth of a slot for seconds, which reads as
          // drift instead of a decision. While a finger is down we follow the raw
          // value so dragging still feels continuous.
          const dragging = !!(rs.isDragging || rs.isTouching);
          const goal = (s.snap && !dragging) ? Math.round(rs.target) : rs.target;
          const st = spring.current;
          const k = s.stiffness, c = s.damping, m = Math.max(0.05, s.mass);
          const steps = 2, h = dt / steps;
          for (let i = 0; i < steps; i++) {
            const a = (-k * (st.x - goal) - c * st.v) / m;
            st.v += a * h;
            st.x += st.v * h;
          }
          // land exactly on the slot instead of asymptotically approaching it
          if (s.snapHard && !dragging && Math.abs(st.v) < s.snapSettle && Math.abs(st.x - goal) < 0.06) {
            const lam = 1 - Math.exp(-dt / Math.max(0.02, s.snapLandDur) * 5);
            st.x += (goal - st.x) * lam;
            if (Math.abs(st.x - goal) < 0.0004) { st.x = goal; st.v = 0; }
          }
          value = st.x;
        } else {
          value = rs.current;
          spring.current.x = value;
        }
        anim.ringRotation = RING_SIGN * value * (360 / Math.max(1, ring.slots));
        anim.ringSpeed = (rs.speed || 0);
        // smooothy's own `speed` is in slider units and barely moves; the spring
        // velocity is what the scene should react to
        anim.ringVel = s.scrollModel === 'spring' ? spring.current.v : (rs.speed || 0) * 60;
      }

      if (ws) {
        // the answer wheel gets the same treatment as the ring: smooothy owns the
        // infinite wrap and the input, a spring carries the weight, and the value
        // lands exactly on one answer instead of resting between two
        // we drive this one ourselves (see the carousel input effect), so
        // smooothy must not also listen for the wheel
        syncSlider(ws, s, { snap: true, scrollInput: false });
        ws.update();
        const dragging = wheelDrag.current.on || !!(ws.isDragging || ws.isTouching);
        const goal = dragging ? ws.target : Math.round(ws.target);
        const st = wheelSpring.current;
        const k = s.wheelStiffness, c = s.wheelDamping, m = Math.max(0.05, s.wheelMass);
        const h = dt / 2;
        for (let i = 0; i < 2; i++) {
          const a = (-k * (st.x - goal) - c * st.v) / m;
          st.v += a * h;
          st.x += st.v * h;
        }
        if (s.wheelSnapHard && !dragging && Math.abs(st.v) < 0.08 && Math.abs(st.x - goal) < 0.06) {
          const lam = 1 - Math.exp(-dt / Math.max(0.02, s.snapLandDur) * 5);
          st.x += (goal - st.x) * lam;
          if (Math.abs(st.x - goal) < 0.0004) { st.x = goal; st.v = 0; }
        }
        anim.wheelPos = WHEEL_SIGN * st.x;
        anim.wheelVel = st.v;
      }

      const t = tl.current;
      if (t && anim.flow < 0.5) {
        const L = t.labels, now = t.time();
        anim.phase = now >= (L.nav ?? Infinity) - 0.001 ? 'nav'
          : now >= (L.open ?? Infinity) ? 'open'
          : now >= (L.exit ?? Infinity) ? 'exit'
          : now >= (L.bowl ?? Infinity) ? 'bowl'
          : now >= (L.type ?? 0) ? 'intro' : 'pre';
      }
      if (heroRefs.hero.current) {
        const on = (anim.phase === 'nav' || anim.phase === 'open') && anim.flow < 0.5 ? 1 : 0;
        const el = heroRefs.hero.current;
        if (el.dataset.on !== String(on)) { el.dataset.on = String(on); el.style.opacity = on; }
      }
      if (ringWrap.current) ringWrap.current.style.pointerEvents = anim.phase === 'nav' && anim.flow < 0.5 ? 'auto' : 'none';
      if (wheelWrap.current) wheelWrap.current.style.pointerEvents = anim.flow > 0.5 && get().screen === 'signup' ? 'auto' : 'none';
      anim.selectPulse *= Math.pow(0.02, dt);

      /* The trail. A second-order spring rather than a lerp, because momentum is
         the point: the bowl arrives a moment late and, with any bounce dialled
         in, drifts a little past before settling. Lag is the response time in
         seconds; bounce takes the damping from critical down to loose. */
      {
        const w = (Math.PI * 2) / Math.max(0.05, s.pointerLag);
        const z = 1 - 0.62 * Math.min(1, Math.max(0, s.pointerBounce));
        const h = dt / 2;
        for (let i = 0; i < 2; i++) {
          anim.ptrVX += (-w * w * (anim.ptrX - anim.ptrTX) - 2 * z * w * anim.ptrVX) * h;
          anim.ptrVY += (-w * w * (anim.ptrY - anim.ptrTY) - 2 * z * w * anim.ptrVY) * h;
          anim.ptrX += anim.ptrVX * h;
          anim.ptrY += anim.ptrVY * h;
        }
      }

      acc += delta; frames++;
      if (acc > 500) { setFps(Math.round(1000 / (acc / frames))); acc = 0; frames = 0; }
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [ring.slots]);

  /* Nothing rebuilds the ring — everything TURNS it. Search, a press on a word,
     a keyboard jump: they all end here, which is why they all feel the same. The
     target is wrapped to the nearest equivalent revolution because goToIndex on
     an infinite slider is free to pick the long way round, and the spring that
     carries the scroll carries this too. */
  const jumpToIndex = useCallback(i => {
    const list = ring.entries;
    if (!ringSlider.current || !list[i]) return;
    const s = get();
    const n = Math.max(1, ring.slots);
    const step = 360 / n;
    const f = Math.round((s.focusAngle - s.ringOffset) / step);
    const cur = ringSlider.current.target || 0;
    let want = list[i].slot - f;
    want += Math.round((cur - want) / n) * n;
    ringSlider.current.target = want;
    anim.selectPulse = 1;
  }, [ring]);

  const jumpToWord = useCallback(q => {
    const needle = String(q || '').trim().toLowerCase();
    if (!needle) return;
    const list = ring.entries;
    let hit = list.findIndex(e => e.text.toLowerCase().startsWith(needle));
    if (hit < 0) hit = list.findIndex(e => e.text.toLowerCase().includes(needle));
    if (hit >= 0) jumpToIndex(hit);
  }, [ring, jumpToIndex]);

  const onExplore = useCallback(() => {
    const goes = get().cardExploreGoes;
    if (goes === 'play') dialApi.current?.play();
    else set('screen', goes);
  }, []);

  const onFocus = useCallback((word) => {
    focusRef.current = word;
    setFocusWord(word);
    if (get().selectPulse) anim.selectPulse = 1;
  }, []);

  /* --------------------------------------------------------------- keyboard */
  useEffect(() => {
    const onKey = e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (k === 'r') { set('screen', 'home'); tl.current?.restart(); setPlaying(true); }
      else if (e.key === 'Escape' && get().screen !== 'home') set('screen', 'home');
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const up = e.key === 'ArrowUp';
        const target = get().screen === 'signup' ? wheelSlider.current : ringSlider.current;
        up ? target?.goToPrev() : target?.goToNext();
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const transport = useMemo(() => ({
    get current () { return tl.current; },
    play: () => { set('screen', 'home'); tl.current?.play(); setPlaying(true); },
    pause: () => { tl.current?.pause(); setPlaying(false); },
    restart: () => { set('screen', 'home'); tl.current?.restart(); setPlaying(true); },
    // the whole thing, from the preloader: this is what "play a direction" means
    playAll: () => {
      set('screen', 'home');
      rebuild(false);
      tl.current?.seek(0);
      tl.current?.play();
      setPlaying(true);
    },
    playVariant: v => {
      applyVariant(v);
      set('screen', 'home');
      // let the store settle (and the timeline keys rebuild) before replaying
      requestAnimationFrame(() => requestAnimationFrame(() => {
        rebuild(false);
        tl.current?.seek(0);
        tl.current?.play();
        setPlaying(true);
      }));
    },
    seek: t => { tl.current?.pause(); tl.current?.seek(t); setPlaying(false); },
    seekLabel: l => { set('screen', 'home'); tl.current?.pause(); tl.current?.seek(l); setPlaying(false); },
    screen: s => set('screen', s)
  }), [rebuild]);

  const stepRing = useCallback(d => {
    const rs = ringSlider.current;
    if (!rs) return;
    d > 0 ? rs.goToNext() : rs.goToPrev();
  }, []);

  useEffect(() => {
    window.IT = {
      get, set, anim, store: useStore, gsap,
      get screenTween () { return screenTween.current; },
      get tl () { return tl.current; },
      get ring () { return ringSlider.current; },
      get wheel () { return wheelSlider.current; },
      transport, ringSlots: ring.slots, applyVariant,
      get dial () { return dialApi.current; },
      wheelTo: i => wheelSlider.current?.goToIndex?.(i),
      // the ring, addressable: what is on it, what is selected, and how to choose
      entries: ring.entries,
      get focus () { return focusRef.current; },
      jump: jumpToIndex, jumpToWord
    };
  }, [transport, ring, jumpToIndex, jumpToWord]);

  return (
    <div className="it-app">
      <main className="it-stage">
        <div className="it-stage__card" data-mode={stageMode}>
          <Canvas
            className="it-canvas"
            gl={{ alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => { gl.setClearColor(0x000000, 0); }}
            dpr={Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, get().dprCap)}
            camera={{ fov: get().fov, position: [0, 0, 1500] }}
            resize={{ scroll: false }}
          >
            <Scene assets={assets} fonts={fonts} words={wheelWords}
                   onReady={onSceneReady} onFocus={onFocus} onSelect={setSelected}
                   onPick={jumpToIndex} />
          </Canvas>

          <div className="it-center">
            <HtmlRing />
            <HeroContent refs={heroRefs} query={query} setQuery={setQuery} />
            <Captions leftText={capLeft} rightText={capRight} mode={revealMode} refs={capRefs} />
            <Nav onStep={stepRing} onTogglePlay={() => playing ? transport.pause() : transport.play()}
                 playing={playing} />
            {showGuides && <Guides />}
          </div>

          {/* Chrome is anchored to the stage, not to the artboard: a corner has to
              mean the corner you can see. */}
          <div className="it-chrome">
            <Logo />
            <AuthNav onScreen={sc => set('screen', sc)} onQuery={jumpToWord} />
            <TopicCard word={focusWord} onExplore={onExplore} />
            <Dial topic={focusWord} onApi={api => { dialApi.current = api; }} />
          </div>

          <Flow query={query} setQuery={setQuery} selected={selected}
                wheelWords={wheelWords} onDone={s => set('screen', s)} />

          {/* smooothy capture surfaces — invisible, but they must be hit-testable */}
          <div className="it-slider" ref={ringWrap} aria-hidden>
            {ring.entries.map((_, i) => <div className="it-slider__item" key={i} />)}
          </div>
          <div className="it-slider it-slider--v" ref={wheelWrap} aria-hidden>
            {wheelWords.map((_, i) => <div className="it-slider__item" key={i} />)}
          </div>
          <Preloader refs={heroRefs} />
        </div>
      </main>

      <Panel transport={transport} fps={fps} focusWord={focusWord} />
    </div>
  );
}

function Guides () {
  const r = useStore(s => s.ringRadius);
  return (
    <svg className="it-guides" viewBox="-500 -500 1000 1000">
      <circle r={r} className="it-guides__circle" />
      <path d="M-500 0H500M0 -500V500" className="it-guides__cross" />
    </svg>
  );
}
