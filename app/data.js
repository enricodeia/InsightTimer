/**
 * data.js — ring and onboarding content.
 *
 * The source design is a closed ring of 56 slots: 51 words plus 5 empty slots
 * that separate the semantic groups. Keeping the gaps is a toggle; sorting
 * alphabetically (what the brief asks for) drops them by definition.
 */

const BENEFITS = ['Blood Pressure', 'Alertness', 'Circulation', 'Mental Clarity', 'Fatigue',
  'Headaches', 'Muscle Fatigue', 'Anxiety', 'Sleep', 'Libido', 'Clarity',
  'Somatic Fluid', 'Alignment', 'Prescence'];

export const RING_GROUPS = [
  { id: 'benefits-a', kind: 'benefit', items: BENEFITS, gapAfter: 0 },
  { id: 'benefits-b', kind: 'benefit', items: BENEFITS, gapAfter: 0 },
  { id: 'breathing', kind: 'practice', items: ['Box Breathing', 'Circle Breathing', 'Hard Breathing', 'Name Breathing'], gapAfter: 1 },
  { id: 'movement', kind: 'practice', items: ['Yoga', 'Pilates', 'Another Practice'], gapAfter: 1 },
  { id: 'writing', kind: 'practice', items: ['Affirmations', 'Intentions', 'Journaling', 'Gratitude'], gapAfter: 1 },
  { id: 'meditation', kind: 'practice', items: ['Visualisation', 'Body Scan', 'Mindfulness', 'Mantra', 'Loving Kindness', 'Manifestation'], gapAfter: 1 },
  { id: 'body', kind: 'practice', items: ['Somatics', 'PMR', 'Grounding'], gapAfter: 1 },
  { id: 'sound', kind: 'practice', items: ['Nature Sounds', 'Sound Healing', 'Instrumental'], gapAfter: 0 }
];

export const DEFAULT_WORDS = RING_GROUPS.map(g => g.items.join('\n') + '\n'.repeat(g.gapAfter)).join('\n').replace(/\n+$/, '');

export const DEFAULT_WHEEL_WORDS = ['Stress', 'Anxiety', 'Sleep', 'Relationships', 'Control', 'Work', 'Rest', 'Balance', 'Pressure', 'Fear'].join('\n');

export const ONBOARDING_STEPS = [
  { question: 'What brought you here?', prefix: "I'm dealing with" },
  { question: 'When do you need it most?', prefix: 'Usually in the' },
  { question: 'How much time have you got?', prefix: 'I can give it' },
  { question: 'What should it feel like?', prefix: 'I want to feel' }
];

export const STEP_WORDS = [
  ['Stress', 'Anxiety', 'Sleep', 'Relationships', 'Control', 'Work', 'Rest', 'Balance', 'Pressure', 'Fear'],
  ['Morning', 'Commute', 'Afternoon', 'Evening', 'Late night', 'Anytime'],
  ['3 minutes', '5 minutes', '10 minutes', '20 minutes', 'An hour', 'As long as it takes'],
  ['Calm', 'Awake', 'Grounded', 'Light', 'Clear', 'Held']
];

/**
 * Build the ring slots.
 * @returns {{ slots:number, entries:{text:string,slot:number,kind:string,index:number}[] }}
 */
export function buildRing (text, { sort = 'alpha', keepGaps = false } = {}) {
  const groups = text ? parse(text) : RING_GROUPS;
  let items = groups.flatMap(g => g.items.map(t => ({ text: t, kind: g.kind || 'practice' })));

  // The source design repeats the benefits block to fill 56 slots. That reads as
  // a mistake once the ring is sorted, so any sort other than "as authored"
  // collapses duplicates.
  if (sort !== 'source') {
    const seen = new Set();
    items = items.filter(it => (seen.has(it.text) ? false : seen.add(it.text)));
  }

  if (sort === 'alpha') items = [...items].sort((a, b) => a.text.localeCompare(b.text));
  else if (sort === 'length') items = [...items].sort((a, b) => a.text.length - b.text.length || a.text.localeCompare(b.text));
  else if (sort === 'shuffle') items = shuffle(items);

  // Gaps only make sense while the authored grouping is intact.
  const gaps = keepGaps && sort === 'source';
  const entries = [];
  let slot = 0;
  if (gaps) {
    for (const g of groups) {
      for (const t of g.items) entries.push({ text: t, kind: g.kind, slot: slot++, index: entries.length });
      slot += g.gapAfter;
    }
  } else {
    items.forEach((it, i) => entries.push({ ...it, slot: i, index: i }));
    slot = items.length;
  }
  return { slots: Math.max(1, slot), entries };
}

function parse (text) {
  const lines = String(text).split('\n').map(s => s.trim());
  const groups = []; let cur = null;
  for (const line of lines) {
    if (line) {
      if (!cur) { cur = { id: 'g' + groups.length, kind: 'practice', items: [], gapAfter: 0 }; groups.push(cur); }
      cur.items.push(line);
    } else if (cur) { cur.gapAfter++; cur = null; }
  }
  return groups.length ? groups : RING_GROUPS;
}

function shuffle (arr) {
  const a = [...arr];
  // deterministic shuffle so a reload keeps the same ring
  let seed = 20260824;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
