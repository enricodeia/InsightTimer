/**
 * AuthNav.jsx — the top-right row: search, then Log in / Sign up.
 *
 * One row anchored to the right edge, so when the search opens it grows leftwards
 * without anybody having to animate a position.
 */

import { useStore } from '../store.js';
import { Anchored, useChromeGate } from './Anchor.jsx';
import Btn from './Btn.jsx';
import GooeySearch from './GooeySearch.jsx';

export default function AuthNav ({ onScreen, onQuery }) {
  const on = useStore(s => s.authButtons);
  const searchOn = useStore(s => s.searchOn);
  const corner = useStore(s => s.navAnchor);
  const mx = useStore(s => s.navMarginX);
  const my = useStore(s => s.navMarginY);
  const gap = useStore(s => s.navSpacing);
  const from = useStore(s => s.navFrom);
  const ghost = useStore(s => s.navGhostFirst);
  const labelIn = useStore(s => s.navLoginLabel);
  const labelUp = useStore(s => s.navSignupLabel);
  const sep = useStore(s => s.navSeparator);
  const roundFirst = useStore(s => s.navGhostRound);
  const slide = useStore(s => s.chromeSlide);
  const ref = useChromeGate(from, { slide: 'up', distance: slide });

  if (!on && !searchOn) return null;
  return (
    <Anchored innerRef={ref} corner={corner} mx={mx} my={my} className="it-authnav" style={{ '--gap': gap }}>
      <GooeySearch onQuery={onQuery} />
      {sep && searchOn && on && <span className="it-authnav__sep" aria-hidden />}
      {on && <Btn ghost={ghost} round={roundFirst} onClick={() => onScreen('login')}>{labelIn}</Btn>}
      {on && <Btn onClick={() => onScreen('signup')}>{labelUp}</Btn>}
    </Anchored>
  );
}
