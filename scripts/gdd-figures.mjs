// The figures in a sentence of docs/GDD.md, for the tests that hold the code to them: a test gives the sentence with a # for each figure, so one
// that changes in the document or in the code fails it (L-003, L-013; user, 2026-12-23: "Yes, add them (Recommended)").

/** `text` as a regular expression that matches it alone. */
const literally = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The numbers standing where `sentence` has a #, in order, or null unless `text` holds that sentence, word for word, exactly once. */
export function figures(text, sentence) {
  const found = [...text.matchAll(new RegExp(sentence.split('#').map(literally).join('(\\d+(?:\\.\\d+)?)'), 'g'))];
  return found.length === 1 ? found[0].slice(1).map(Number) : null;
}
