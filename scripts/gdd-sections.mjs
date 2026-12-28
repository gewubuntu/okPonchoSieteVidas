// The GDD's sections, and which of them a branch changed: for the stale-sentence hunt (`node scripts/check.mjs --gdd-hunt`, L-013)
// and the local GDD audit's hook (`scripts/hooks/gdd-audit.mjs`).

/**
 * `compare(baseText, headText)` with the GDD at the merge base with origin/main; `headText` is the working tree's. `git(...args)` runs git
 * and returns `{ status, stdout }`. Without a merge base (no origin/main, a shallow clone), or with no GDD there, there is nothing to
 * compare: an empty list.
 */
export function atMergeBase(git, headText, compare) {
  // L-088: while a merge is in progress, compare with the merge base the merge commit will have (`git merge-base A B C`
  // is the base of A and a merge of B and C), not HEAD's old one.
  const merging = git('rev-parse', '-q', '--verify', 'MERGE_HEAD').status === 0;
  const base = merging ? git('merge-base', 'origin/main', 'HEAD', 'MERGE_HEAD') : git('merge-base', 'origin/main', 'HEAD');
  if (base.status !== 0) return [];
  const old = git('show', `${base.stdout.trim()}:docs/GDD.md`);
  return old.status === 0 ? compare(old.stdout, headText) : [];
}

const SECTION = /^### (GDD-[A-Z]+-\d+)\b/;

/** Each `### GDD-XXX-NN` section's text by ID: its heading line to the line before the next heading of level 1 to 3 or `---` rule. */
export function sectionTexts(text) {
  const out = new Map();
  let id = null;
  for (const line of text.split('\n')) {
    if (/^(#{1,3}\s|---\s*$)/.test(line)) id = SECTION.exec(line)?.[1] ?? null;
    if (id !== null) out.set(id, `${out.get(id) ?? ''}${line}\n`);
  }
  return out;
}

/** A section's text as compared: without the blank lines at its end, and with each number of the Open Questions it cites read as the same (how many it cites still counts), since removing an answered question renumbers the ones after it in every section (`harness-gdd-update` step 4). */
const compared = (text) => text?.trimEnd().replace(/Open Questions? \d+(?:(?:, | and | to | or )\d+)*/g, (cited) => cited.replace(/\d+/g, 'N'));

/**
 * The IDs whose section differs between the two texts, blank end lines aside: the head's sections in its order, then the
 * ones it lost. Open Question numbers are left out of the comparison too.
 */
export function changedSections(baseText, headText) {
  const base = sectionTexts(baseText);
  const head = sectionTexts(headText);
  const changed = [...head.keys()].filter((id) => compared(base.get(id)) !== compared(head.get(id)));
  return [...changed, ...[...base.keys()].filter((id) => !head.has(id))];
}

/** The GDD IDs a text names, with a range such as `GDD-CHAIN-01 to GDD-CHAIN-06` written out, whichever end comes first. */
export function idsIn(text) {
  const ids = [];
  for (const m of text.matchAll(/GDD-([A-Z]+)-(\d+)(?: to GDD-\1-(\d+))?/g)) {
    const ends = [Number(m[2]), Number(m[3] ?? m[2])];
    for (let n = Math.min(...ends); n <= Math.max(...ends); n++) ids.push(`GDD-${m[1]}-${String(n).padStart(m[2].length, '0')}`);
  }
  return ids;
}
