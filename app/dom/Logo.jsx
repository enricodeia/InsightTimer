/** Logo.jsx — the supplied mark, anchored to a real corner of the stage. */

import { useStore } from '../store.js';
import { Anchored, useChromeGate } from './Anchor.jsx';

export default function Logo () {
  const on = useStore(s => s.logoOn);
  const corner = useStore(s => s.logoAnchor);
  const mx = useStore(s => s.logoMarginX);
  const my = useStore(s => s.logoMarginY);
  const w = useStore(s => s.logoWidth);
  const color = useStore(s => s.logoColor);
  const opacity = useStore(s => s.logoOpacity);
  const slide = useStore(s => s.chromeSlide);
  const ref = useChromeGate(useStore(s => s.logoFrom), { slide: 'up', distance: slide });

  if (!on) return null;
  return (
    <Anchored innerRef={ref} corner={corner} mx={mx} my={my} className="it-logo"
              style={{ '--w': w, mixBlendMode: 'normal', filter: `opacity(${opacity})` }}>
      <svg viewBox="0 0 198 143" fill="none" aria-label="Insight Timer">
        <path d="M98.7471 0.0644531L101.425 0.0820312C128.896 0.464575 153.364 6.75592 170.759 16.4072C187.568 25.7338 196.613 37.4385 197.415 49.1084L197.446 49.6641L197.472 50.8115C197.471 65.9304 194.784 88.7859 181.372 107.733C168.217 126.317 144.013 142.161 98.7686 142.161C56.0297 142.161 31.7191 126.389 17.8975 107.642C4.71002 89.7538 0.568172 68.4615 0.108398 53.6396L0.0751953 52.2256L0.0644531 50.8105C0.0644536 38.3879 9.45058 25.791 27.6064 15.9541C45.2364 6.40258 69.8744 0.261936 97.4326 0.0693359L98.7471 0.0644531ZM98.7725 11.5537C80.1462 11.5537 63.0002 15.0191 50.293 20.8711C38.1062 26.4835 27.8032 35.438 27.8027 47.4404V47.4424L27.832 48.5557V48.5576C28.4483 60.0004 38.4868 68.5736 50.293 74.0107C63.0002 79.8627 80.1462 83.3281 98.7725 83.3281C117.399 83.3281 134.545 79.8627 147.252 74.0107C159.058 68.5736 169.097 60.0005 169.713 48.5576V48.5557L169.742 47.4424V47.4404C169.742 35.438 159.439 26.4835 147.252 20.8711C134.545 15.0191 117.399 11.5537 98.7725 11.5537Z"
              fill={color} stroke={color} strokeWidth="0.129515" />
      </svg>
    </Anchored>
  );
}
