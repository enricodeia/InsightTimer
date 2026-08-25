/**
 * split.js — splits a string into animatable pieces.
 *
 * Chars are wrapped in a word span so a long line still breaks between words and
 * never mid-word, and every piece is inline-block so transforms apply.
 */

export function splitText (text, mode) {
  if (mode === 'lines' || mode === 'none') return [{ word: text, parts: [text] }];
  const words = text.split(/(\s+)/).filter(w => w.length);
  if (mode === 'words') return words.map(w => ({ word: w, parts: [w] }));
  return words.map(w => ({ word: w, parts: [...w] }));   // chars + typewriter
}
