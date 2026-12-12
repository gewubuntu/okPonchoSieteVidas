// L-077: the implementer is launched only from a plan whose rules' cases were worked through by hand.
import { describe, expect, it } from 'vitest';
import { CLIENT, clientInputMissing, DRIVEN, drivenMissing, namesLevelData, namesServer, NOT_OF_TYPE, FAMILIES, FIXTURES, HEADING, planFile, planPath, sectionLines, workedCasesProblem, workedLines } from './before-implementer.mjs';

const launch = (prompt, subagent_type = 'implementer', tool_name = 'Agent') => ({ tool_name, tool_input: { subagent_type, prompt } });
const files = (text) => () => text;
const WORKED_ONLY = `# Plan\n\n${HEADING}\n\n- Feet at 468 (32 above 500): the look-up starts.\n- Feet at 469 (31 above): it stays the band.\n\n## Tests\n- test 1 at 468\n`;
const WITH_FIXTURES = `${WORKED_ONLY}\n${FIXTURES}\n\n- validate.test.ts: the 17-row ringtail fixtures newly fail (h); they filter it out.\n`;
const WORKED = `${WITH_FIXTURES}\n${FAMILIES}\n\n- buttons: every id layoutTouchButtons returns, all in.\n`;

describe('L-077 the plan path a launch names', () => {
  it('finds a relative and an absolute .plans path, bare or quoted', () => {
    expect(planPath('Build the plan at .plans/GDD-UI-04-a.md now')).toBe('.plans/GDD-UI-04-a.md');
    expect(planPath('Build /home/u/repo/.plans/GDD-UI-04-a.md.')).toBe('/home/u/repo/.plans/GDD-UI-04-a.md');
    expect(planPath('see `.plans/x.md`')).toBe('.plans/x.md');
  });

  it('finds every spelling the review found missed: ./, bold, brackets, a subfolder, a quote', () => {
    expect(planPath('Build ./.plans/X.md')).toBe('./.plans/X.md');
    expect(planPath('Build **.plans/x.md**')).toBe('.plans/x.md');
    expect(planPath('Build [.plans/x.md](link)')).toBe('.plans/x.md');
    expect(planPath('Build .plans/sub/x.md')).toBe('.plans/sub/x.md');
    expect(planPath('Build ".plans/x.md"')).toBe('.plans/x.md');
    expect(planPath('Build (.plans/x.md)')).toBe('.plans/x.md');
    expect(planPath('Build repo/.plans/x.md, then')).toBe('repo/.plans/x.md');
  });

  it('reads a relative path under the working directory and an absolute one as it is', () => {
    expect(planFile('.plans/x.md', '/repo')).toBe('/repo/.plans/x.md');
    expect(planFile('/abs/.plans/x.md', '/repo')).toBe('/abs/.plans/x.md');
    expect(planFile('.plans/x.md', undefined)).toBe('.plans/x.md');
  });

  it('finds none in a prompt without a plan', () => {
    expect(planPath('Fix the thing')).toBeNull();
    expect(planPath(undefined)).toBeNull();
    expect(planPath('notes/x.md')).toBeNull();
    expect(planPath('see .plans/x.mdx')).toBeNull();
  });
});

describe('L-077 the worked cases of a plan', () => {
  it('are the lines with digits under the heading, up to the next heading', () => {
    expect(workedLines(WORKED)).toEqual(['- Feet at 468 (32 above 500): the look-up starts.', '- Feet at 469 (31 above): it stays the band.']);
  });

  it('start at the heading with a note after it, but not at a longer word', () => {
    expect(workedLines(`${HEADING} (by the main session)\n- 1 passes\n- 2 fails\n`)).toEqual(['- 1 passes', '- 2 fails']);
    expect(workedLines(`${HEADING}hop\n- 1 passes\n`)).toBeNull();
  });

  it('end at a heading of the same level, not at a deeper one', () => {
    expect(workedLines(`${HEADING}\n### Rule A\n- 1 passes\n- 2 fails\n## Next\n- 3`)).toEqual(['- 1 passes', '- 2 fails']);
  });

  it('are null without the heading, and skip lines with no digit', () => {
    expect(workedLines('# Plan\n## Tests\n- 1')).toBeNull();
    expect(workedLines('# Plan\nThe Worked cases step: 1 and 2 later.\n- 3')).toBeNull();
    expect(workedLines(`${HEADING}\n- works\n- also works\n`)).toEqual([]);
  });
});

describe('L-077 launching the implementer', () => {
  it('is let through with a worked-cases section of two lines with numbers', () => {
    expect(workedCasesProblem(launch('Build the plan at .plans/a.md'), files(WORKED))).toBeNull();
  });

  it('is denied without the section', () => {
    expect(workedCasesProblem(launch('Build the plan at .plans/a.md'), files('# Plan\n## Tests\n- 1\n- 2'))).toMatch(/^L-077: .*no "## Worked cases"/);
  });

  it('is denied with fewer than two lines with numbers', () => {
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${HEADING}\n- one case at 32 px\n- another without\n`))).toMatch(/^L-077: .*fewer than two/);
  });

  it('is denied without an existing-fixtures section, or with an empty one (L-077, recurrence 4)', () => {
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(WORKED_ONLY))).toMatch(/^L-077: .*no "## Existing fixtures" section/);
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${WORKED_ONLY}${FIXTURES}\n\n## Next\n- 1\n`))).toMatch(/^L-077: .*no "## Existing fixtures"/);
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${WORKED_ONLY}${FIXTURES} (by hand)\n- none: no level has a ringtail\n${FAMILIES}\n- none\n`))).toBeNull();
  });

  it('is denied without a families section, or with an empty one (L-080, recurrence 3)', () => {
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(WITH_FIXTURES))).toMatch(/^L-080: .*no "## Families" section/);
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${WITH_FIXTURES}${FAMILIES}\n\n## Next\n- 1\n`))).toMatch(/^L-080: /);
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${WITH_FIXTURES}${FAMILIES}\n- none: the rule names no family\n`))).toBeNull();
  });

  it('reads a section up to the next heading of its level, with a note after its heading', () => {
    expect(sectionLines(`${FIXTURES} (grep)\n- a\n### deeper\n- b\n## Next\n- c`, FIXTURES)).toEqual(['- a', '### deeper', '- b']);
    expect(sectionLines('# Plan', FIXTURES)).toBeNull();
  });

  it('is denied when the plan it names cannot be read', () => {
    expect(workedCasesProblem(launch('Build .plans/a.md'), () => { throw new Error('missing'); }, '/repo')).toMatch(/^L-077: .*cannot be read from \/repo/);
  });

  it('reads a relative plan under the input\'s working directory', () => {
    const seen = [];
    workedCasesProblem({ ...launch('Build .plans/a.md'), cwd: '/work' }, (p) => (seen.push(p), WORKED));
    expect(seen).toEqual(['/work/.plans/a.md']);
  });

  it('checks only the implementer, through Agent or invoke_subagent, with a plan named, checking every entry (L-111)', () => {
    const bad = files('# Plan');
    expect(workedCasesProblem(launch('Build .plans/a.md', 'pr-reviewer'), bad)).toBeNull();
    expect(workedCasesProblem(launch('Build .plans/a.md', 'implementer', 'Bash'), bad)).toBeNull();
    expect(workedCasesProblem(launch('Build it from memory'), bad)).toBeNull();
    expect(workedCasesProblem(null, bad)).toBeNull();
    // Antigravity invoke_subagent with multiple entries: second entry's bad plan is still denied (L-111).
    const multi = {
      workspacePaths: ['/repo'],
      toolCall: {
        name: 'invoke_subagent',
        args: {
          Subagents: [
            { TypeName: 'implementer', Prompt: 'Build .plans/good.md' },
            { TypeName: 'implementer', Prompt: 'Build .plans/bad.md' },
          ],
        },
      },
    };
    const readByPath = (p) => (p.endsWith('good.md') ? WORKED : '# Plan without sections');
    expect(workedCasesProblem(multi, readByPath)).toMatch(/^L-077: .*\.plans\/bad\.md/);
    const ok = {
      workspacePaths: ['/repo'],
      toolCall: { name: 'invoke_subagent', args: { Subagents: [{ TypeName: 'implementer', Prompt: 'Build .plans/good.md' }] } },
    };
    expect(workedCasesProblem(ok, readByPath)).toBeNull();
  });
});

describe('L-102 a server plan lists the fixtures for what a client sends', () => {
  const SERVER = `${WORKED}\n## Files\n- \`server/saves.ts\`\n`;
  const FULL = `${CLIENT}\n- a level that is not text, an array\n- hilos far over the bound: 60000 characters\n- a clock of NaN\n`;

  it('is not asked of a plan that names no server/ file', () => {
    expect(clientInputMissing(WORKED)).toBeNull();
    expect(clientInputMissing(`${WORKED}\n- notserver/x.ts and myserver/y.ts\n`)).toBeNull();
  });

  it('is let through with all three, or with none', () => {
    expect(clientInputMissing(`${SERVER}\n${FULL}`)).toBeNull();
    expect(clientInputMissing(`${SERVER}\n${CLIENT}\n- none: the change reads nothing a client sends\n`)).toBeNull();
    expect(clientInputMissing(`server/a.ts at the start of a line\n${FULL}`)).toBeNull();
  });

  it('names the section when it is missing', () => {
    expect(clientInputMissing(SERVER)).toEqual(['the section']);
    expect(clientInputMissing(`server/a.ts at the start of a line\n`)).toEqual(['the section']);
  });

  it('names each item the section leaves out, one at a time', () => {
    const without = (drop) => `${SERVER}\n${FULL.split('\n').filter((l) => !l.includes(drop)).join('\n')}`;
    expect(clientInputMissing(without('not text'))).toEqual(['a value that is not text or not of its type']);
    expect(clientInputMissing(without('far over'))).toEqual(['a value far over the usual size']);
    expect(clientInputMissing(without('clock'))).toEqual(['a clock that is not a time']);
    expect(clientInputMissing(`${SERVER}\n${CLIENT}\n- a value of the wrong type, far over the size, a clock\n`)).toBeNull();
    expect(clientInputMissing(`${SERVER}\n${CLIENT}\n- not of its type, far over, clock\n`)).toBeNull();
  });

  it('reads only its own section, up to the next heading', () => {
    expect(clientInputMissing(`${SERVER}\n${CLIENT}\n- a level that is not text\n## Tests\n- far over the bound, a clock of NaN\n`)).toEqual(['a value far over the usual size', 'a clock that is not a time']);
  });

  it('denies the launch with the lesson and what is missing', () => {
    const reason = workedCasesProblem(launch('Build .plans/a.md'), files(SERVER));
    expect(reason).toContain('L-102');
    expect(reason).toContain('the section');
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${SERVER}\n${FULL}`))).toBeNull();
  });
});

describe('L-102 the server paths a plan names, and the section read in any case (the review of d3746a1)', () => {
  const FULL = `${CLIENT}\n- a level that is not text, an array\n- hilos far over the bound: 60000 characters\n- a clock of NaN\n`;

  it('finds server/ at the start, after a separator, a slash, a dot, a bracket or a line break', () => {
    for (const plan of ['server/a.ts', '- `server/a.ts`', "'server/a.ts'", '"server/a.ts"', '(server/a.ts)', '- /home/u/repo/server/saves.ts', '- ./server/saves.ts', '- [server/saves.ts](x)', '# Plan\nserver/a.ts on a later line', 'see\tserver/a.ts']) {
      expect(namesServer(plan), plan).toBe(true);
    }
  });

  it('does not find it after a letter, a digit, an underscore or a hyphen', () => {
    for (const plan of ['notserver/x.ts', 'myserver/y.ts', 'web2server/x', 'my_server/x', 'my-server/x', 'server.ts', 'servers/x', '']) {
      expect(namesServer(plan), plan).toBe(false);
    }
  });

  it('finds a later server/ after an earlier one that is not a path', () => {
    expect(namesServer('notserver/x and server/y')).toBe(true);
  });

  it('asks the section of a plan that names server/ by an absolute path, ./ or a link', () => {
    for (const path of ['/home/u/repo/server/saves.ts', './server/saves.ts', '[server/saves.ts](x)']) {
      expect(clientInputMissing(`${WORKED}\n- ${path}\n`)).toEqual(['the section']);
    }
  });

  it('takes "none" only as the section\'s one line, in any case', () => {
    const S = '- `server/saves.ts`\n';
    expect(clientInputMissing(`${S}${CLIENT}\n- none: reads nothing a client sends\n`)).toBeNull();
    expect(clientInputMissing(`${S}${CLIENT}\nNone\n`)).toBeNull();
    expect(clientInputMissing(`${S}${CLIENT}\n- none.\n`)).toBeNull();
    // The review of 8eae1cd: "none of ..." is no "none", and the rules file's own wording is read.
    expect(clientInputMissing(`${S}${CLIENT}\n- none of the fixtures change: the route reads a level and a clock\n`)).toEqual(['a value that is not text or not of its type', 'a value far over the usual size']);
    expect(clientInputMissing(`${S}${CLIENT}\n- none, really\n`)).toHaveLength(3);
    expect(clientInputMissing(`${S}${CLIENT}\n- non-text values: a level of 5\n- far over the bound\n- a clock that is not a finite time\n`)).toBeNull();
    expect(clientInputMissing(`${S}${CLIENT}\n   \n  - none: indented\n`)).toBeNull();
    expect(clientInputMissing(`${S}${CLIENT}\n- a level that is not text; none of the routes change\n`)).toEqual(['a value far over the usual size', 'a clock that is not a time']);
    expect(clientInputMissing(`${S}${CLIENT}\n- none\n- a level that is not text\n`)).toEqual(['a value far over the usual size', 'a clock that is not a time']);
    expect(clientInputMissing(`${S}${CLIENT}\n- nonetheless a level that is not text\n`)).toEqual(['a value far over the usual size', 'a clock that is not a time']);
    expect(clientInputMissing(`${S}${CLIENT}\n- a level, none\n`)).toHaveLength(3);
  });

  it('reads each phrase in any case, and each spelling of a value not of its type', () => {
    const S = '- `server/saves.ts`\n';
    expect(clientInputMissing(`${S}${CLIENT}\n- Not A Text value\n- FAR OVER the size\n- a Clock of NaN\n`)).toBeNull();
    // Written out, not read from NOT_OF_TYPE, so a phrase dropped from the list fails here.
    expect(NOT_OF_TYPE).toEqual(['not text', 'not a text', 'non-text', 'wrong type', 'not of its type']);
    for (const phrase of ['not text', 'not a text', 'non-text', 'wrong type', 'not of its type']) {
      expect(clientInputMissing(`${S}${CLIENT}\n- a value ${phrase}\n- far over\n- clock\n`), phrase).toBeNull();
    }
    expect(clientInputMissing(`${S}${FULL}`)).toBeNull();
  });
});

describe('L-014 a level plan names the test that drives each claim about the level', () => {
  const LEVEL = `${WORKED}\n## Files\n- \`src/levels/lab4r.ts\`\n`;
  const DRIVE = `${DRIVEN}\n- the walk under the lintel from column 19 passes column 28 with all seven lives: \`src/levels/lab4r.test.ts\`\n`;

  it('reads a level, a lab, the sandbox and the slopes level as data files, and nothing else', () => {
    for (const f of ['src/levels/level3-3.ts', 'src/levels/lab4r.ts', 'src/levels/lab-x.ts', 'src/levels/sandbox.ts', 'src/levels/slopes.ts']) expect(namesLevelData(`- ${f}`), f).toBe(true);
    expect(namesLevelData('src/levels/lab4r.ts at the start')).toBe(true);
    for (const f of ['src/levels/lab4r.test.ts', 'src/levels/validate.ts', 'src/levels/index.ts', 'src/levels/lab4r.tsx', 'xsrc/levels/lab4r.ts', 'src/levels/level3.ts', 'lab4r.ts']) {
      expect(namesLevelData(`- ${f}`), f).toBe(false);
    }
  });

  it('is not asked of a plan that names no level data file', () => {
    expect(drivenMissing(WORKED)).toBeNull();
    expect(drivenMissing(`${WORKED}\n- src/levels/validate.ts and src/levels/lab4r.test.ts\n`)).toBeNull();
  });

  it('is let through with a line naming a test, or with none', () => {
    expect(drivenMissing(`${LEVEL}\n${DRIVE}`)).toBeNull();
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- none: the plan only renames a constant\n`)).toBeNull();
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- NONE.\n`)).toBeNull();
  });

  it('names the section when it is missing, and a test when no line names one', () => {
    expect(drivenMissing(LEVEL)).toBe('the section');
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- he walks under the lintel\n`)).toBe('a line naming the test that drives a claim');
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n`)).toBe('a line naming the test that drives a claim');
    // "none" counts only alone: beside a claim, or as "none of", it is no answer.
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- none\n- he walks under the lintel\n`)).toBe('a line naming the test that drives a claim');
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- none of the walls is climbed\n`)).toBe('a line naming the test that drives a claim');
  });

  it('reads only the drives section, up to the next heading', () => {
    expect(drivenMissing(`${LEVEL}\n${DRIVEN}\n- he walks under the lintel\n## Tests\n- src/levels/lab4r.test.ts\n`)).toBe('a line naming the test that drives a claim');
  });

  it('denies the launch of a level plan without its drives', () => {
    const reason = workedCasesProblem(launch('Build .plans/a.md'), files(LEVEL));
    expect(reason).toContain('L-014');
    expect(reason).toContain('the section');
    expect(workedCasesProblem(launch('Build .plans/a.md'), files(`${LEVEL}\n${DRIVE}`))).toBeNull();
  });
});
