import { describe, expect, it } from 'vitest';
import { atMergeBase, changedSections, idsIn, sectionTexts } from './gdd-sections.mjs';

describe('atMergeBase (L-013)', () => {
  // A fake git: `answers` maps a call's words to what it prints; any other call fails, so asking for another merge base gives nothing.
  const fakeGit = (answers) => (...args) => (args.join(' ') in answers ? { status: 0, stdout: answers[args.join(' ')] } : { status: 1, stdout: '' });
  const both = (base, head) => [base, head];

  it("compares the GDD at the merge base with the working tree's", () => {
    expect(atMergeBase(fakeGit({ 'merge-base origin/main HEAD': 'abc\n', 'show abc:docs/GDD.md': 'old' }), 'new', both)).toEqual(['old', 'new']);
  });

  // L-088: during `git merge origin/main`, before the merge is committed, HEAD's merge base is still the old one, so main's changes would
  // count as the branch's.
  it('reads the GDD at the merge base the merge in progress will have', () => {
    const git = fakeGit({
      'rev-parse -q --verify MERGE_HEAD': 'm\n',
      'merge-base origin/main HEAD MERGE_HEAD': 'main\n',
      'merge-base origin/main HEAD': 'old\n',
      'show main:docs/GDD.md': "main's",
      'show old:docs/GDD.md': 'old',
    });
    expect(atMergeBase(git, 'new', both)).toEqual(["main's", 'new']);
  });

  it('gives nothing without a merge base, or with no GDD there', () => {
    expect(atMergeBase(fakeGit({}), 'new', both)).toEqual([]);
    expect(atMergeBase(fakeGit({ 'show :docs/GDD.md': 'the index' }), 'new', both)).toEqual([]);
    expect(atMergeBase(fakeGit({ 'merge-base origin/main HEAD': 'abc\n' }), 'new', both)).toEqual([]);
  });
});

describe('the sections of the GDD (L-013)', () => {
  /** A GDD with the given sections (`[id, body]`) in one chapter. */
  const doc = (sections, extra = '') =>
    ['# GDD', '', '---', '', '## 8. World', '', ...sections.flatMap(([id, body]) => [`### ${id} Title`, '', 'Status: Proposed', '', body, '']), '---', '', '## Open Questions', '', `1. A question. ${extra}`, ''].join('\n');
  const three = [['GDD-WLD-01', 'one'], ['GDD-WLD-02', 'two'], ['GDD-UI-05', 'ten']];
  const base = doc(three);
  const edit = (id, body) => three.map((s) => (s[0] === id ? [id, body] : s));

  it('reads each section from its heading to the next heading or rule', () => {
    const texts = sectionTexts(base);
    expect([...texts.keys()]).toEqual(['GDD-WLD-01', 'GDD-WLD-02', 'GDD-UI-05']);
    expect(texts.get('GDD-WLD-01')).toBe('### GDD-WLD-01 Title\n\nStatus: Proposed\n\none\n\n');
    expect(texts.get('GDD-UI-05')).toBe('### GDD-UI-05 Title\n\nStatus: Proposed\n\nten\n\n');
  });

  it('ends a section at a heading of level 1, 2 or 3 and at a rule, and not at a deeper heading', () => {
    const text = (stop) => `### GDD-WLD-01 T\nbody\n${stop}\nafter\n`;
    expect(sectionTexts(text('# Top')).get('GDD-WLD-01')).toBe('### GDD-WLD-01 T\nbody\n');
    expect(sectionTexts(text('## 9. Enemies')).get('GDD-WLD-01')).toBe('### GDD-WLD-01 T\nbody\n');
    expect(sectionTexts(text('### Conflicts')).get('GDD-WLD-01')).toBe('### GDD-WLD-01 T\nbody\n');
    expect(sectionTexts(text('---')).get('GDD-WLD-01')).toBe('### GDD-WLD-01 T\nbody\n');
    expect(sectionTexts(text('#### Deeper')).get('GDD-WLD-01')).toContain('body\n#### Deeper\nafter\n');
    expect(sectionTexts(text('--- a dash line that is no rule')).get('GDD-WLD-01')).toContain('after');
    expect(sectionTexts(text('---  ')).get('GDD-WLD-01')).toBe('### GDD-WLD-01 T\nbody\n');
  });

  it('finds the sections that differ, the added and the removed ones too', () => {
    expect(changedSections(base, base)).toEqual([]);
    expect(changedSections(base, doc(edit('GDD-WLD-02', 'TWO')))).toEqual(['GDD-WLD-02']);
    expect(changedSections(base, doc([...three, ['GDD-UI-06', 'new']]))).toEqual(['GDD-UI-06']);
    expect(changedSections(base, doc(three.slice(1)))).toEqual(['GDD-WLD-01']);
  });

  it('takes a blank line more or less at a section end for no change, as when a section is added after a chapter last', () => {
    expect(changedSections('### GDD-WLD-01 T\nbody\n\n---\n', '### GDD-WLD-01 T\nbody\n\n\n### GDD-WLD-02 T\nnew\n')).toEqual(['GDD-WLD-02']);
  });

  it('takes a renumbered Open Question for no change, and a change beside it for one', () => {
    const cite = (text) => doc(edit('GDD-WLD-02', text));
    expect(changedSections(cite('See Open Question 7. And Open Questions 8, 9 and 12 or 14 to 16.'), cite('See Open Question 6. And Open Questions 7, 8 and 11 or 13 to 15.'))).toEqual([]);
    expect(changedSections(cite('See Open Question 7 (a).'), cite('See Open Question 6 (b).'))).toEqual(['GDD-WLD-02']);
    expect(changedSections(cite('Question 7 of 9.'), cite('Question 6 of 9.'))).toEqual(['GDD-WLD-02']);
    expect(changedSections(cite('See Open Questions 4 and 5.'), cite('See Open Questions 4, 5 and 6.'))).toEqual(['GDD-WLD-02']);
    expect(changedSections(cite('See Open Questions 4 and 5.'), cite('See Open Questions 4 to 5.'))).toEqual(['GDD-WLD-02']);
    expect(changedSections(cite('See Open Question 10.'), cite('See Open Question 9.'))).toEqual([]);
  });

  it('does not count a change outside the sections', () => {
    expect(changedSections(base, doc(three, 'Answered.'))).toEqual([]);
  });

  it('reads the IDs a text names, ranges written out whichever end comes first', () => {
    expect(idsIn('GDD-WLD-01, GDD-UI-05: text')).toEqual(['GDD-WLD-01', 'GDD-UI-05']);
    expect(idsIn('GDD-CHAIN-01 to GDD-CHAIN-03, GDD-LIFE-06')).toEqual(['GDD-CHAIN-01', 'GDD-CHAIN-02', 'GDD-CHAIN-03', 'GDD-LIFE-06']);
    expect(idsIn('GDD-WLD-09 to GDD-WLD-11')).toEqual(['GDD-WLD-09', 'GDD-WLD-10', 'GDD-WLD-11']);
    expect(idsIn('GDD-WLD-09 to GDD-UI-02')).toEqual(['GDD-WLD-09', 'GDD-UI-02']);
    expect(idsIn('GDD-WLD-11 to GDD-WLD-09')).toEqual(['GDD-WLD-09', 'GDD-WLD-10', 'GDD-WLD-11']);
    expect(idsIn('no section')).toEqual([]);
  });
});
