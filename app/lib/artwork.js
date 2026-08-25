/**
 * artwork.js — a picture for every topic, generated on the spot.
 *
 * The card needs an image that changes with the selection, and there is no
 * network here (nor should there be in a pitch build). So each word is hashed
 * into a palette and a set of blob positions, and painted as a soft mesh
 * gradient on a canvas. Same word, same picture, every time — which is what
 * makes it feel like real content rather than noise.
 */

const PALETTES = [
  ['#f3d9bd', '#c9784a', '#3c1d12'],   // copper
  ['#dfe7e3', '#5c8f83', '#14251f'],   // sage
  ['#e8dff2', '#7a6aa8', '#1d1730'],   // iris
  ['#fbe4d8', '#d98060', '#40160f'],   // clay
  ['#dbe6f0', '#5c7fa8', '#101c2a'],   // slate blue
  ['#f6e7c1', '#c2a03f', '#2e2408'],   // brass
  ['#e6dfd4', '#8a7b62', '#221d15'],   // sand
  ['#d8ece9', '#3f8f8a', '#0d2422']    // teal
];

const cache = new Map();

function hash (str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const rng = seed => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** @returns {string} a data URL, cached per word + size */
export function artworkFor (word, w = 560, h = 340) {
  const key = `${word}|${w}x${h}`;
  if (cache.has(key)) return cache.get(key);

  const seed = hash(word || 'insight');
  const rand = rng(seed);
  const pal = PALETTES[seed % PALETTES.length];

  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');

  // ground
  const base = g.createLinearGradient(0, 0, w * 0.6, h);
  base.addColorStop(0, pal[0]);
  base.addColorStop(1, pal[1]);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);

  // three soft blobs, one of them the dark accent
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.15 + rand() * 0.7);
    const cy = h * (0.1 + rand() * 0.8);
    const r = Math.max(w, h) * (0.32 + rand() * 0.4);
    const col = i === 2 ? pal[2] : (rand() > 0.5 ? pal[0] : pal[1]);
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, col + 'e0');
    rg.addColorStop(0.55, col + '66');
    rg.addColorStop(1, col + '00');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  }

  // one calm arc, so it reads as designed rather than as a smudge
  g.save();
  g.globalAlpha = 0.35;
  g.strokeStyle = pal[0];
  g.lineWidth = Math.max(1, h * 0.006);
  const ax = w * (0.2 + rand() * 0.6), ay = h * (0.3 + rand() * 0.5);
  g.beginPath();
  g.arc(ax, ay, Math.min(w, h) * (0.22 + rand() * 0.2), 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // grain: kills the banding a big soft gradient shows on a real screen
  const grain = g.getImageData(0, 0, w, h);
  const px = grain.data;
  for (let i = 0; i < px.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    px[i] += n; px[i + 1] += n; px[i + 2] += n;
  }
  g.putImageData(grain, 0, 0);

  const url = c.toDataURL('image/jpeg', 0.86);
  cache.set(key, url);
  return url;
}

/** Deterministic, plausible metadata so the card reads like a real record. */
export function metaFor (word) {
  const seed = hash(word || 'insight');
  const r = rng(seed);
  const sessions = 6 + Math.floor(r() * 40);
  const lo = 3 + Math.floor(r() * 8);
  const hi = lo + 4 + Math.floor(r() * 20);
  const kinds = ['Guided', 'Unguided', 'Talk', 'Soundscape', 'Course'];
  return {
    kind: kinds[Math.floor(r() * kinds.length)],
    sessions,
    range: `${lo}–${hi} min`,
    minutes: lo + Math.round((hi - lo) / 2)
  };
}

/**
 * A speaker for the card. Deterministic per topic, and deliberately an abstract
 * bubble rather than a stock face: putting a real person's photograph behind an
 * invented name would be inventing an endorsement. Swap `initials` for a real
 * portrait when there is real content behind it.
 */
const FIRST = ['Mara', 'Idris', 'Noor', 'Leah', 'Tomas', 'Anya', 'Rafa', 'Kenji', 'Sofia', 'Elias', 'Nadia', 'Omar'];
const LAST = ['Vance', 'Okafor', 'Halim', 'Brenner', 'Duarte', 'Kovac', 'Serra', 'Mori', 'Reyes', 'Lund', 'Amari', 'Sato'];

export function speakerFor (word) {
  const seed = hash('speaker:' + (word || ''));
  const r = rng(seed);
  const first = FIRST[Math.floor(r() * FIRST.length)];
  const last = LAST[Math.floor(r() * LAST.length)];
  const pal = PALETTES[seed % PALETTES.length];
  return {
    name: `${first} ${last}`,
    initials: first[0] + last[0],
    from: pal[1],
    to: pal[2]
  };
}

/** Which of the inlined photographs this topic uses. */
export function imageIndexFor (word, count) {
  return hash('image:' + (word || '')) % Math.max(1, count);
}
