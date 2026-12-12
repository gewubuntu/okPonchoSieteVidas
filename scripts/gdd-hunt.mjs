// gdd-hunt (L-013, L-053): the stale-sentence hunt's search, done the same way every time. From the sections a branch changed
// (and any IDs and terms the author adds: a feature's ID, a level's name, an old number) it lists the sentences to read, in
// the GDD (its changelog aside), the backlog and the harness files (AGENTS.md, CLAUDE.md, docs/HARNESS.md, .claude/, .agents/): outside the changed sections those that name a changed
// ID or hold a term, with the status-word sentences on their line; inside them those with a status word or a term. It finds
// where to read; whether a sentence is now false still takes reading it.
//   node scripts/check.mjs --gdd-hunt [GDD-XXX-NN,...] [term,...]

import { idsIn } from './gdd-version.mjs';

/** Words that say what is built, drawn or decided so far: the sentences a change most often leaves false. */
export const STATUS_WORDS = /\b(yet|so far|only|not built|built for|checked by|to come|to be|pending|stand-in|placeholder|until|still)\b/i;

/** A line's sentences: split after a full stop, question or exclamation mark (and a closing bracket or quote after it) before a capital, a quote, a bracket, a backtick or bold. */
export function sentences(line) {
  return line.split(/(?<=[.!?][)"']?)\s+(?=[A-Z("'`*])/).map((s) => s.trim()).filter(Boolean);
}

/**
 * For each line of a document, the ID of the part it belongs to, or null: in the GDD the `### GDD-XXX-NN` section (to the
 * next heading of level 1 to 3 or `---` rule), in the backlog the row's own ID.
 */
export function ownerOf(lines) {
  let id = null;
  return lines.map((line) => {
    const row = /^\| (GDD-[A-Z]+-\d+) \|/.exec(line);
    if (row) return row[1];
    if (/^(#{1,3}\s|---\s*$)/.test(line)) id = /^### (GDD-[A-Z]+-\d+)\b/.exec(line)?.[1] ?? null;
    return id;
  });
}

/** A term as a pattern: the text itself, case ignored, as a whole word where it starts or ends with a letter or a digit ("top" is not in "stop"). */
export function termPattern(term) {
  const text = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${/^\w/.test(term) ? '\\b' : ''}${text}${/\w$/.test(term) ? '\\b' : ''}`, 'i');
}

/**
 * Where in `sentence` the hunt's reason for listing it stands (L-013, recurrence 48: a long sentence's stale clause lay past the report's
 * cut): the first match of the term, else the first changed ID written out (one inside a range such as "GDD-WLD-19 to GDD-WLD-23" that
 * is not written out falls through), else the status word, else 0.
 */
export function matchAt(sentence, term, ids, status) {
  if (term) return sentence.search(term);
  const named = [...(ids ?? [])].map((id) => sentence.search(new RegExp(`${id}(?!\\d)`))).filter((n) => n >= 0);
  if (named.length > 0) return Math.min(...named);
  return status?.index ?? 0;
}

/**
 * The sentences to read. `ids` are the changed sections, `terms` plain texts to search for, `files` a list of
 * `{ name, text, skip }` where `skip(i)` leaves line `i` out (the changelog). A term that starts with `in:` is searched
 * inside the changed sections only: a position word such as "left" or "top" is in hundreds of sentences elsewhere.
 * - Outside the changed sections (and outside a changed ID's own backlog row) a sentence is listed when it names one of
 *   `ids` or holds a term, and so is every sentence with a status word on the same line: "none of it is in code yet"
 *   seldom repeats the ID the sentence before it named.
 * - Inside them a sentence is listed when it carries a status word or holds a term, never for naming an ID.
 * Each result is `{ file, line, owner, text, status }`; `status` is whether it carries a status word. Sentences with one
 * come first, then file and line order.
 */
export function hunt({ ids, terms = [], files }) {
  const found = [];
  const want = new Set(ids);
  const words = terms.filter((t) => t && t !== 'in:').map((t) => (t.startsWith('in:') ? { pattern: termPattern(t.slice(3)), insideOnly: true } : { pattern: termPattern(t), insideOnly: false }));
  for (const { name, text, skip = () => false } of files) {
    const lines = text.split('\n');
    const owners = ownerOf(lines);
    lines.forEach((line, i) => {
      if (skip(i)) return;
      const inside = want.has(owners[i]);
      const parts = sentences(line).map((sentence) => {
        const term = words.find((w) => (inside || !w.insideOnly) && w.pattern.test(sentence));
        const named = idsIn(sentence).some((id) => want.has(id));
        const status = STATUS_WORDS.exec(sentence);
        return { sentence, status: status !== null, named, term: term !== undefined, at: matchAt(sentence, term?.pattern, want, status) };
      });
      const hit = parts.some((p) => p.named || p.term);
      for (const p of parts) {
        if (p.term || (inside ? p.status : p.named || (hit && p.status))) found.push({ file: name, line: i + 1, owner: owners[i], text: p.sentence, status: p.status, at: p.at });
      }
    });
  }
  return [...found.filter((f) => f.status), ...found.filter((f) => !f.status)];
}

/**
 * One result as a line of the report: `! file:line [owner] text`, the text cut to `width` characters. A longer text shows the window
 * round its match (`at`, from `matchAt`), a third of the width before it: its head when the match is in the head's first two thirds,
 * its tail when the match is in the tail's last two thirds, else a window cut at both ends (L-013, recurrence 48).
 */
export function reportLine(f, width = 300) {
  const { text } = f;
  const at = f.at ?? 0;
  const lead = Math.floor(width / 3);
  let shown = text;
  if (text.length > width) {
    if (at < width - lead) shown = `${text.slice(0, width - 1)}…`;
    else if (text.length - at <= width - lead) shown = `…${text.slice(text.length - (width - 1))}`;
    else shown = `…${text.slice(at - lead, at - lead + width - 2)}…`;
  }
  return `${f.status ? '!' : ' '} ${f.file}:${f.line}${f.owner ? ` [${f.owner}]` : ''} ${shown}`;
}

/**
 * The command's arguments, up to the next option: split at commas (write `\,` for a comma that belongs to a term), trimmed,
 * empty ones dropped. A GDD ID is hunted as a changed section; anything else is a term.
 */
export function huntArgs(argv) {
  const end = argv.findIndex((a) => a.startsWith('--'));
  const args = argv.slice(0, end === -1 ? argv.length : end).flatMap((a) => a.split(/(?<!\\),/)).map((a) => a.replace(/\\,/g, ',').trim()).filter(Boolean);
  const ids = args.filter((a) => /^GDD-[A-Z]+-\d+$/.test(a));
  return { ids, terms: args.filter((a) => !ids.includes(a)) };
}
