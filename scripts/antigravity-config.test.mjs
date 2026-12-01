import { describe, expect, it } from 'vitest';
import {
  answersAsk,
  checkAgentParity,
  checkAntigravityHooks,
  checkHookParity,
  checkRulebookBridge,
  checkSkillsManifest,
  compileMatcher,
  parseAgentDoc,
  parseToolsList,
  readsAntigravityShell,
} from './antigravity-config.mjs';

describe('antigravity-config gate checks', () => {
  it('checks that AGENTS.md exists and CLAUDE.md imports it via @AGENTS.md', () => {
    expect(checkRulebookBridge({ agentsExists: true, claudeText: '@AGENTS.md\n' })).toEqual([]);
    expect(checkRulebookBridge({ agentsExists: false, claudeText: '@AGENTS.md\n' })).toHaveLength(1);
    expect(checkRulebookBridge({ agentsExists: true, claudeText: '# Separate copy\n' })).toHaveLength(1);
    expect(checkRulebookBridge({ agentsExists: true, claudeText: 'see @AGENTS.md later\n' })).toHaveLength(1);
    expect(checkRulebookBridge({ agentsExists: true, claudeText: null })).toHaveLength(1);
  });

  it('validates .agents/skills.json and checks every entry path exists (L-111)', () => {
    const exists = (p) => p === '.claude/skills';
    expect(checkSkillsManifest('{"entries":[{"path":".claude/skills"}]}', exists)).toEqual([]);
    expect(checkSkillsManifest('not-json', exists)[0]).toContain('not valid JSON');
    expect(checkSkillsManifest('null', exists)[0]).toContain('non-empty "entries"');
    expect(checkSkillsManifest('[]', exists)[0]).toContain('non-empty "entries"');
    expect(checkSkillsManifest('{"entries":[]}', exists)[0]).toContain('non-empty "entries"');
    expect(checkSkillsManifest('{"entries":"bad"}', exists)[0]).toContain('non-empty "entries"');
    expect(checkSkillsManifest('{"entries":[null]}', exists)[0]).toContain('non-empty string');
    expect(checkSkillsManifest('{"entries":[{"path":42}]}', exists)[0]).toContain('non-empty string');
    expect(checkSkillsManifest('{"entries":[{"path":"  "}]}', exists)[0]).toContain('non-empty string');
    expect(checkSkillsManifest('{"entries":[{"path":".claude/skills"},{"path":"missing/skills"}]}', exists)[0]).toContain('missing/skills');
  });

  it('detects ask / force_ask decisions in the 2nd argument of preToolOutput without matching the 3rd reason argument (L-053)', () => {
    expect(answersAsk("permissionDecision: 'ask'")).toBe(true);
    expect(answersAsk("preToolOutput(input, reason ? 'ask' : null, reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, shouldAsk(input, 1) ? 'ask' : null, reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, ok ? null : 'ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, reason && 'ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, 'ask');")).toBe(true);
    expect(answersAsk("preToolOutput(input, 'force_ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, 'deny', 'ask');")).toBe(false);
    expect(answersAsk("preToolOutput(input, 'a,b' ? 'ask' : null, reason);")).toBe(true);
    expect(answersAsk('preToolOutput(input, "a,b" ? "ask" : null, reason);')).toBe(true);
    expect(answersAsk("preToolOutput(`a,b`, 'ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput({ a: 1, b: 2 }, 'ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, ['deny', 'ask'][i], reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, 'a\\',b' ? 'ask' : null, reason);")).toBe(true);
    expect(answersAsk("preToolOutput(input, reason ? 'deny' : null, 'ask the user');")).toBe(false);
    expect(answersAsk("preToolOutput(input, 'deny', reason);")).toBe(false);
    expect(answersAsk("preToolOutput(input, 'deny'); other('ask');")).toBe(false);
    expect(answersAsk("preToolOutput(input, 'deny'); preToolOutput(input, 'ask', reason);")).toBe(true);
    expect(answersAsk("preToolOutput('ask');")).toBe(false);
    expect(answersAsk("preToolOutput(input, 'deny'")).toBe(false);
    expect(answersAsk(null)).toBe(false);
  });

  it('compiles and matches Antigravity shell hook matchers accurately', () => {
    expect(readsAntigravityShell('')).toBe(true);
    expect(readsAntigravityShell('*')).toBe(true);
    expect(readsAntigravityShell('run_command')).toBe(true);
    expect(readsAntigravityShell('run_command|invoke_subagent')).toBe(true);
    expect(readsAntigravityShell('invoke_subagent')).toBe(false);
    expect(readsAntigravityShell('[bad')).toBe(false);
    expect(compileMatcher('[bad').error).toBeTruthy();
  });

  it('validates .agents/hooks.json structure, enabled flag, ./scripts/ paths, invalid matchers, sibling tests, L-008 here-doc tests and L-053 command-text imports', () => {
    const files = {
      'scripts/hooks/ok-ask.mjs': "import { commandText } from './command-text.mjs'; preToolOutput(i, shouldAsk(i) ? 'ask' : null, r);",
      'scripts/hooks/ok-ask.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/ok-deny.mjs': "preToolOutput(i, 'deny', r);",
      'scripts/hooks/ok-deny.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/ok-subagent.mjs': "preToolOutput(i, 'deny', r);",
      'scripts/hooks/ok-subagent.test.mjs': 'expect(1).toBe(1);',
      'scripts/hooks/post-shell.mjs': "preToolOutput(i, 'ask', r);",
      'scripts/hooks/post-shell.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/no-heredoc.mjs': 'export {};',
      'scripts/hooks/no-heredoc.test.mjs': 'expect(1).toBe(1);',
      'scripts/hooks/no-cmdtext.mjs': "preToolOutput(i, shouldAsk(i) ? 'ask' : null, r);",
      'scripts/hooks/no-cmdtext.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/no-test.mjs': 'export {};',
      'scripts/hooks/deliver.mjs': 'export {};',
      'scripts/hooks/deliver.test.mjs': 'expect(1).toBe(1);',
    };
    const io = { exists: (p) => p in files, read: (p) => files[p] };
    const good = JSON.stringify({
      okAsk: { enabled: true, PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node scripts/hooks/ok-ask.mjs' }] }] },
      okDeny: { PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node ./scripts/hooks/ok-deny.mjs' }] }] },
      okSubagent: { PreToolUse: [{ matcher: 'invoke_subagent', hooks: [{ type: 'command', command: 'node scripts/hooks/ok-subagent.mjs' }] }] },
      postShell: { PostToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node scripts/hooks/post-shell.mjs' }] }] },
      deliver: { PreInvocation: [{ type: 'command', command: 'node scripts/hooks/deliver.mjs' }] },
    });
    expect(checkAntigravityHooks(good, io)).toEqual([]);

    // Structural errors
    expect(checkAntigravityHooks('not-json', io)[0]).toContain('not valid JSON');
    expect(checkAntigravityHooks('[]', io)[0]).toContain('object mapping');
    expect(checkAntigravityHooks('null', io)[0]).toContain('object mapping');
    expect(checkAntigravityHooks('"str"', io)[0]).toContain('object mapping');
    expect(checkAntigravityHooks(JSON.stringify({ bad: null }), io)[0]).toContain('must be an object');
    expect(checkAntigravityHooks(JSON.stringify({ bad: [] }), io)[0]).toContain('must be an object');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { enabled: false } }), io)[0]).toContain('"enabled" true');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { enabled: 'true' } }), io)[0]).toContain('"enabled" true');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { UnknownEvent: [] } }), io)[0]).toContain('unknown event');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: {} } }), io)[0]).toContain('array of matcher groups');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [null] } }), io)[0]).toContain('"hooks" array');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: 'no' }] } }), io)[0]).toContain('"hooks" array');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreInvocation: {} } }), io)[0]).toContain('array of hook handlers');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreInvocation: [null] } }), io)[0]).toContain('non-empty string "command"');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreInvocation: [{ command: '   ' }] } }), io)[0]).toContain('non-empty string "command"');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreInvocation: [{ hooks: [{ command: 'node scripts/hooks/deliver.mjs' }] }] } }), io)[0]).toContain('non-empty string "command"');

    // Invalid matcher regex and ./scripts/ relative path checks
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: '[bad', hooks: [{ command: 'node scripts/hooks/ok-deny.mjs' }] }] } }), io)[0]).toContain('invalid matcher');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node ./scripts/hooks/missing.mjs' }] }] } }), io)[0]).toContain('does not exist');

    // Script guard checks
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'invoke_subagent', hooks: [{ command: 'node scripts/hooks/no-test.mjs' }] }] } }), io)[0]).toContain('no test beside it');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node scripts/hooks/no-heredoc.mjs' }] }] } }), io)[0]).toContain('L-008');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node scripts/hooks/no-cmdtext.mjs' }] }] } }), io)[0]).toContain('L-053');
  });

  it('checks hook-script parity between .claude/settings.json and .agents/hooks.json', () => {
    const claude = '{"hooks":{"PreToolUse":[{"hooks":[{"args":["${CLAUDE_PROJECT_DIR}/scripts/hooks/gate-pipe.mjs"]}]}]}}';
    const agy = '{"g":{"PreToolUse":[{"hooks":[{"command":"node scripts/hooks/gate-pipe.mjs"}]}]},"d":{"PreInvocation":[{"command":"node scripts/hooks/deliver-reminders.mjs"}]}}';
    expect(checkHookParity({ claudeText: claude, antigravityText: agy })).toEqual([]);
    expect(checkHookParity({ claudeText: claude, antigravityText: '{}' })[0]).toContain('missing from .agents/hooks.json');
    expect(checkHookParity({ claudeText: '{}', antigravityText: agy })[0]).toContain('missing from .claude/settings.json');
  });

  it('parses agent docs and tools lists in block or inline YAML form', () => {
    expect(parseAgentDoc('no frontmatter')).toBeNull();
    const doc = parseAgentDoc('---\nname: a\ntools:\n  - view_file\n  - run_command\n---\nHello\n');
    expect(doc.body).toBe('Hello\n');
    expect(parseToolsList(doc.frontmatter)).toEqual(['view_file', 'run_command']);
    expect(parseToolsList('tools: [view_file, grep_search]')).toEqual(['view_file', 'grep_search']);
    expect(parseToolsList('name: a')).toBeNull();
  });

  it('checks agent parity for both pr-reviewer and implementer, L-001 YAML quoting, send_message, valid tools, and identical bodies', () => {
    const revBody = '\nReview instructions.\n';
    const impBody = '\nImplementer instructions.\n';
    const claudeReviewer = `---\nname: pr-reviewer\ndescription: "Reviews PRs"\ntools: Read, Bash\nmodel: inherit\n---\n${revBody}`;
    const agyReviewer = `---\nname: pr-reviewer\ndescription: "Reviews PRs"\ntools:\n  - view_file\n  - run_command\n  - send_message\nmodel: inherit\nsubagent: true\nmainAgent: false\n---\n${revBody}`;
    const claudeImpl = `---\nname: implementer\ndescription: "Builds: plans"\ntools: Read, Edit, Bash\n---\n${impBody}`;
    const agyImpl = `---\nname: implementer\ndescription: "Builds: plans"\ntools:\n  - view_file\n  - write_to_file\n  - run_command\n  - send_message\nsubagent: true\nmainAgent: false\n---\n${impBody}`;

    // Both pr-reviewer (read-only + model: inherit) and implementer (write tools allowed + no model required) pass together.
    expect(checkAgentParity({
      claudeFiles: { 'pr-reviewer.md': claudeReviewer, 'implementer.md': claudeImpl },
      antigravityFiles: { 'pr-reviewer.md': agyReviewer, 'implementer.md': agyImpl },
    })).toEqual([]);

    // Missing counterpart in either direction.
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: {} })[0]).toContain('no counterpart');
    expect(checkAgentParity({ claudeFiles: {}, antigravityFiles: { 'pr-reviewer.md': agyReviewer } })[0]).toContain('no counterpart');

    // Missing frontmatter or unquoted `: ` / ` #` (L-001).
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': 'no fm' } })[0]).toContain('no frontmatter');
    const unquotedColon = agyImpl.replace('description: "Builds: plans"', 'description: Builds: plans');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': unquotedColon } })[0]).toContain('must be quoted');

    // Bad name / missing description / missing subagent / empty tools / missing send_message.
    const badName = agyImpl.replace('name: implementer', 'name: Bad_Name');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': badName } })[0]).toContain('lowercase letters');
    const wrongName = agyImpl.replace('name: implementer', 'name: other');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': wrongName } })[0]).toContain('must match the file name');
    const noDesc = agyImpl.replace('description: "Builds: plans"\n', '');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': noDesc } })[0]).toContain('no description');
    const notSubagent = agyImpl.replace('subagent: true', 'subagent: false');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': notSubagent } })[0]).toContain('subagent: true');
    const noTools = agyImpl.replace(/tools:\n(?:  - .+\n)+/, '');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': noTools } })[0]).toContain('lists no tools');
    const noSend = agyImpl.replace('  - send_message\n', '');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': noSend } })[0]).toContain('send_message');

    // Unknown tool name (like Claude's Bash) fails.
    const badTool = agyReviewer.replace('- run_command', '- Bash');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': badTool } })[0]).toContain('unknown Antigravity tool "Bash"');

    // Write tool in pr-reviewer fails (while allowed on implementer above).
    const writeTool = agyReviewer.replace('- run_command', '- run_command\n  - write_to_file');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': writeTool } })[0]).toContain('omit write tool "write_to_file"');

    // Non-inherit model fails on implementer; missing model: inherit fails on pr-reviewer.
    const namedModel = agyImpl.replace('subagent: true', 'model: custom\nsubagent: true');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': claudeImpl }, antigravityFiles: { 'implementer.md': namedModel } })[0]).toContain('model must be "inherit"');
    const noInherit = agyReviewer.replace('model: inherit\n', '');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': noInherit } })[0]).toContain('must set model: inherit');

    // Drifted body fails; missing frontmatter in Claude counterpart does not crash.
    const drifted = agyReviewer.replace('Review instructions.', 'Drifted instructions.');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': drifted } })[0]).toContain('body differs');
    expect(checkAgentParity({ claudeFiles: { 'implementer.md': 'no fm' }, antigravityFiles: { 'implementer.md': agyImpl } })).toEqual([]);
  });
});
