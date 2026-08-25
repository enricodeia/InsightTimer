/**
 * Flow.jsx — the two screens behind the home ring: Log in and Sign up.
 *
 * Both keep the bowl on stage — it is the product, it does not get to leave. On
 * log in it travels to one side and GROWS, and the form takes the room it left;
 * on sign up it stays small and almost in profile while the four-step
 * questionnaire runs in the space beside it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useStore, get, set, anim } from '../store.js';
import { ONBOARDING_STEPS, STEP_WORDS } from '../data.js';

export default function Flow ({ query, setQuery, selected, wheelWords, onDone }) {
  const root = useRef();
  const prefixRef = useRef();
  const stageRef = useRef();
  const screen = useStore(s => s.screen);
  const step = useStore(s => s.obStep);
  const layer = useStore(s => s.obWheelLayer);
  const textX = useStore(s => s.obTextX);
  const textY = useStore(s => s.obTextY);
  const loginX = useStore(s => s.loginTextX);
  const loginY = useStore(s => s.loginTextY);
  const loginW = useStore(s => s.loginFormW);
  const qSize = useStore(s => s.obQuestionSize);
  const pSize = useStore(s => s.obPrefixSize);
  const prefixOverride = useStore(s => s.obPrefix);
  const wheelX = useStore(s => s.obWheelX);
  const wheelY = useStore(s => s.obWheelY);
  const wheelSize = useStore(s => s.wheelSize);
  const wheelFont = useStore(s => s.wheelFont);
  const showSearch = useStore(s => s.obSearch);
  const searchY = useStore(s => s.obSearchY);
  const searchW = useStore(s => s.obSearchW);
  const showStepper = useStore(s => s.obStepper);
  const stepperX = useStore(s => s.obStepperX);
  const stepperY = useStore(s => s.obStepperY);

  const meta = ONBOARDING_STEPS[step] || ONBOARDING_STEPS[0];
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [touched, setTouched] = useState(false);
  const valid = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email) && pass.length >= 6;

  /* opacity is driven per frame so it can cross-fade with the 3D wheel */
  useEffect(() => {
    const tick = () => {
      if (!root.current) return;
      root.current.style.opacity = String(anim.flow);
      root.current.style.pointerEvents = anim.flow > 0.9 ? 'auto' : 'none';
      const list = root.current.querySelector('[data-wheel]');
      if (list && get().obWheelLayer === 'html') paintHtmlWheel(list, wheelWords.length);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [wheelWords.length]);

  /* ---------------------------------------------------------------- baseline */
  // The answer is an SDF mesh in the WebGL scene; the sentence is DOM text in the
  // scaled artboard. Two things had to be true for them to sit on one line:
  //
  //   1. the BASELINE, not the middle. Canvas font metrics give the sentence's
  //      real baseline; the wheel words are anchored 'top-baseline'. Baselines
  //      are the one line the two systems agree on.
  //   2. the two systems do NOT share a scale. The DOM artboard is scaled by
  //      --s; the camera fits its own number of world units into the canvas. So
  //      everything measured here is converted through anim.worldPerPx, which
  //      Scene.jsx publishes from the camera solve.
  //
  // We also measure where the sentence ENDS, so the answer follows the words
  // instead of sitting at a hand-set X that only works for one question.
  useEffect(() => {
    const measure = () => {
      const el = prefixRef.current, stage = stageRef.current;
      if (!el || !stage) return;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) || 38;
      const ctx = (measure.c || (measure.c = document.createElement('canvas'))).getContext('2d');
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      const m = ctx.measureText(el.textContent || 'Hxg');
      const asc = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent ?? fs * 0.8;
      const desc = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent ?? fs * 0.2;
      // line-height is 1, so the ascent+descent box is centred in the content box
      const baselineFromTop = (fs - (asc + desc)) / 2 + asc;

      const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s')) || 1;
      const w2p = anim.worldPerPx || 1;
      const c = stage.getBoundingClientRect();     // the artboard centre, in client px
      const r = el.getBoundingClientRect();

      anim.askBaseY = -((r.top + baselineFromTop * scale) - c.top) * w2p;
      anim.askInkX = ((r.left + m.width * scale) - c.left) * w2p;
    };
    const id = requestAnimationFrame(measure);
    const t = setTimeout(measure, 320);            // after any late webfont swap
    document.fonts?.ready?.then?.(measure);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(id); clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [step, pSize, screen, wheelFont, prefixOverride]);

  const answered = selected || wheelWords[0] || '';

  return (
    <div className="it-flow" ref={root} data-screen={screen}>
      <div className="it-flow__stage" ref={stageRef}>

        {screen === 'login' && (
          <form className="it-auth-form it-abs it-abs--left" style={{ '--x': loginX, '--y': loginY, '--w': loginW }}
                onSubmit={e => { e.preventDefault(); setTouched(true); if (valid) onDone('home'); }}>
            <p className="it-eyebrow">Welcome back</p>
            <h1 className="it-title">Pick up where you left off.</h1>
            <label className="it-input">
              <span>Email</span>
              <input type="email" autoComplete="email" value={email} placeholder="you@studio.com"
                     onChange={e => setEmail(e.target.value)} />
            </label>
            <label className="it-input">
              <span>Password</span>
              <input type="password" autoComplete="current-password" value={pass} placeholder="••••••••"
                     onChange={e => setPass(e.target.value)} />
            </label>
            {touched && !valid && <p className="it-input__error">Check the email and use at least 6 characters.</p>}
            <div className="it-auth-form__row">
              <button className="it-btn-primary" type="submit">Log in</button>
              <button className="it-link" type="button" onClick={() => onDone('signup')}>Create an account</button>
            </div>
          </form>
        )}

        {screen === 'signup' && (
          <>
            <div className="it-ask it-abs it-abs--left" style={{ '--x': textX, '--y': textY }}>
              <p className="it-ask__q" style={{ '--fs': qSize }}>{meta.question}</p>
              <p className="it-ask__prefix" ref={prefixRef} style={{ '--fs': pSize, fontFamily: wheelFont === 'inter' ? 'var(--it-font)' : 'var(--it-serif)' }}>
                {prefixOverride || meta.prefix}
              </p>
            </div>

            {layer === 'html' && (
              <ul className="it-wheel it-abs" data-wheel
                  style={{ '--x': wheelX, '--y': wheelY, '--fs': wheelSize,
                           fontFamily: wheelFont === 'inter' ? 'var(--it-font)' : 'var(--it-serif)' }}>
                {wheelWords.map((w, i) => <li className="it-wheel__word" key={w + i}>{w}</li>)}
              </ul>
            )}

            {showSearch && (
              <label className="it-search it-abs it-abs--left" style={{ '--x': textX, '--y': -searchY, '--w': searchW }}>
                <svg viewBox="0 0 14 14" aria-hidden><circle cx="6" cy="6" r="4.2" /><path d="M9.2 9.2 12.4 12.4" /></svg>
                <input type="search" value={query} placeholder="or search…" spellCheck="false"
                       onChange={e => setQuery(e.target.value)} />
                {query && <button type="button" className="it-search__clear" onClick={() => setQuery('')}>&#215;</button>}
              </label>
            )}
          </>
        )}
      </div>

      {screen === 'signup' && showStepper && (
        <div className="it-stepper" style={{ '--x': stepperX, '--y': stepperY }}>
          <span className="it-stepper__count">{String(step + 1).padStart(2, '0')}<em> / {String(ONBOARDING_STEPS.length).padStart(2, '0')}</em></span>
          <span className="it-stepper__bars">
            {ONBOARDING_STEPS.map((_, i) => (
              <button key={i} className="it-stepper__bar" data-on={i <= step}
                      onClick={() => set('obStep', i)} aria-label={`Step ${i + 1}`} />
            ))}
          </span>
          <button className="it-btn-primary it-btn-primary--sm"
                  onClick={() => step < ONBOARDING_STEPS.length - 1 ? set('obStep', step + 1) : onDone('home')}>
            {step < ONBOARDING_STEPS.length - 1 ? `${answered} →` : 'Create account'}
          </button>
        </div>
      )}

      {screen !== 'home' && (
        <button className="it-back" onClick={() => onDone('home')}>&#8592; Back</button>
      )}
    </div>
  );
}

/** DOM twin of the WebGL wheel, so the two can be compared. */
function paintHtmlWheel (list, n) {
  const s = get();
  const kids = list.children;
  for (let i = 0; i < kids.length; i++) {
    let off = i - anim.wheelPos;
    off = ((off % n) + n) % n;
    if (off > n / 2) off -= n;
    const ad = Math.abs(off);
    const t = Math.max(0, 1 - ad / Math.max(0.5, s.wheelVisible));
    const w = Math.pow(t, s.wheelFadePower);
    const wave = Math.sin(off * s.wheelWaveFreq) * s.wheelWave;
    const sc = 1 + s.wheelScale * (w - 1);
    kids[i].style.transform =
      `translate(${(ad * s.wheelFan + wave).toFixed(2)}px, ${(-off * s.wheelSpacing).toFixed(2)}px) translateY(-50%) scale(${sc.toFixed(3)})`;
    kids[i].style.opacity = String(1 - s.wheelFade * (1 - w));
    kids[i].style.color = ad < 0.5 ? s.wheelSelected : s.wheelColor;
    kids[i].style.display = w > 0.001 ? '' : 'none';
  }
}
