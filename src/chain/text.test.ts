import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAIN_TEXT } from './text';

const lines = readFileSync(new URL('../../docs/GDD.md', import.meta.url), 'utf8').split('\n');

/** The rows of the GDD-UI-06 table under `header`: English working label, Español, Deutsch. */
function tableAfter(header: string): string[][] {
  const head = lines.findIndex((l) => l.trim() === header);
  expect(head, `the table "${header}" is in the GDD`).toBeGreaterThan(-1);
  const rows: string[][] = [];
  for (const line of lines.slice(head + 2)) {
    const t = line.trim();
    if (!t.startsWith('|')) break;
    rows.push(t.slice(1, -1).split('|').map((c) => c.trim()));
  }
  return rows;
}

describe('GDD-UI-06 texts in each language', () => {
  it("the GDD's table matches CHAIN_TEXT", () => {
    const rows = tableAfter('| Working label | Español | Deutsch |');
    const en = Object.entries(CHAIN_TEXT.en);
    const es = new Map(Object.entries(CHAIN_TEXT.es));
    const de = new Map(Object.entries(CHAIN_TEXT.de));
    expect(rows).toHaveLength(en.length);
    const seen = new Set<string>();
    for (const [english, spanish, german] of rows) {
      const key = en.find(([, text]) => text === english)?.[0];
      expect(key, `a key for "${english}"`).toBeDefined();
      expect(es.get(key!), `es ${english}`).toBe(spanish);
      expect(de.get(key!), `de ${english}`).toBe(german);
      seen.add(key!);
    }
    // Every key of ChainText is in exactly one row.
    expect(seen).toEqual(new Set(en.map(([key]) => key)));
  });

  it("GDD-UI-02's table header is still found once, before this one", () => {
    const uiHeads = lines.flatMap((l, i) => (l.trim() === '| English | Español | Deutsch |' ? [i] : []));
    const ours = lines.flatMap((l, i) => (l.trim() === '| Working label | Español | Deutsch |' ? [i] : []));
    expect(uiHeads).toHaveLength(1);
    expect(ours).toHaveLength(1);
    expect(uiHeads[0]!).toBeLessThan(ours[0]!);
  });
});
