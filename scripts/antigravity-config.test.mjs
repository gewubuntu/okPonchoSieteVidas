import { describe, expect, it } from 'vitest';
import {
  checkAgentParity,
  checkAntigravityHooks,
  checkRulebookBridge,
  checkSkillsManifest,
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
  });

  it('validates .agents/skills.json and checks every entry path exists (L-111)', () => {
    const exists = (p) => p === '.claude/skills';
    expect(checkSkillsManifest('{"entries":[{"path":".claude/skills"}]}', exists)).toEqual([]);
    expect(checkSkillsManifest('not-json', exists)[0]).toContain('not valid JSON');
    expect(checkSkillsManifest('{"entries":[]}', exists)[0]).toContain('non-empty');
    expect(checkSkillsManifest('{"entries":[{"path":".claude/skills"},{"path":"missing/skills"}]}', exists)[0]).toContain('missing/skills');
    expect(checkSkillsManifest('{"entries":[{"path":""}]}', exists)[0]).toContain('non-empty string');
  });

  it('matches Antigravity shell hook matchers accurately', () => {
    expect(readsAntigravityShell('')).toBe(true);
    expect(readsAntigravityShell('*')).toBe(true);
    expect(readsAntigravityShell('run_command')).toBe(true);
    expect(readsAntigravityShell('run_command|invoke_subagent')).toBe(true);
    expect(readsAntigravityShell('invoke_subagent')).toBe(false);
    expect(readsAntigravityShell('[bad')).toBe(false);
  });

  it('validates .agents/hooks.json structure, sibling tests, here-doc tests (L-008) and command-text imports (L-053)', () => {
    const files = {
      'scripts/hooks/ok.mjs': "import { commandText } from './command-text.mjs'; preToolOutput(i, 'ask', r);",
      'scripts/hooks/ok.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/no-heredoc.mjs': 'export {};',
      'scripts/hooks/no-heredoc.test.mjs': 'expect(1).toBe(1);',
      'scripts/hooks/no-cmdtext.mjs': "preToolOutput(i, 'ask', r);",
      'scripts/hooks/no-cmdtext.test.mjs': "const m = `cat <<'EOF'\nhi\nEOF`;",
      'scripts/hooks/no-test.mjs': 'export {};',
      'scripts/hooks/deliver.mjs': 'export {};',
      'scripts/hooks/deliver.test.mjs': 'expect(1).toBe(1);',
    };
    const io = { exists: (p) => p in files, read: (p) => files[p] };
    const good = JSON.stringify({
      ok: { PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node scripts/hooks/ok.mjs' }] }] },
      deliver: { PreInvocation: [{ type: 'command', command: 'node scripts/hooks/deliver.mjs' }] },
    });
    expect(checkAntigravityHooks(good, io)).toEqual([]);
    expect(checkAntigravityHooks('not-json', io)[0]).toContain('not valid JSON');
    expect(checkAntigravityHooks('[]', io)[0]).toContain('object mapping');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { UnknownEvent: [] } }), io)[0]).toContain('unknown event');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node scripts/hooks/missing.mjs' }] }] } }), io)[0]).toContain('does not exist');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'invoke_subagent', hooks: [{ command: 'node scripts/hooks/no-test.mjs' }] }] } }), io)[0]).toContain('no test beside it');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node scripts/hooks/no-heredoc.mjs' }] }] } }), io)[0]).toContain('L-008');
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreToolUse: [{ matcher: 'run_command', hooks: [{ command: 'node scripts/hooks/no-cmdtext.mjs' }] }] } }), io)[0]).toContain('L-053');
    // PreInvocation wrapped in matcher object instead of direct handler array fails.
    expect(checkAntigravityHooks(JSON.stringify({ bad: { PreInvocation: [{ hooks: [{ command: 'node scripts/hooks/deliver.mjs' }] }] } }), io)[0]).toContain('non-empty string "command"');
  });

  it('parses agent docs and tools lists in block or inline YAML form', () => {
    expect(parseAgentDoc('no frontmatter')).toBeNull();
    const doc = parseAgentDoc('---\nname: a\ntools:\n  - view_file\n  - run_command\n---\nHello\n');
    expect(doc.body).toBe('Hello\n');
    expect(parseToolsList(doc.frontmatter)).toEqual(['view_file', 'run_command']);
    expect(parseToolsList('tools: [view_file, grep_search]')).toEqual(['view_file', 'grep_search']);
    expect(parseToolsList('name: a')).toBeNull();
  });

  it('checks agent parity, valid Antigravity tool names, read-only pr-reviewer, and identical bodies', () => {
    const body = '\nShared instructions.\n';
    const claudeReviewer = `---\nname: pr-reviewer\ndescription: "Reviews PRs"\ntools: Read, Bash\nmodel: inherit\n---\n${body}`;
    const agyReviewer = `---\nname: pr-reviewer\ndescription: "Reviews PRs"\ntools:\n  - view_file\n  - run_command\nmodel: inherit\nsubagent: true\nmainAgent: false\n---\n${body}`;
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': agyReviewer } })).toEqual([]);

    // Missing counterpart in either direction.
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: {} })[0]).toContain('no counterpart');
    expect(checkAgentParity({ claudeFiles: {}, antigravityFiles: { 'pr-reviewer.md': agyReviewer } })[0]).toContain('no counterpart');

    // Unknown tool name (like Claude's Bash) fails.
    const badTool = agyReviewer.replace('- run_command', '- Bash');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': badTool } })[0]).toContain('unknown Antigravity tool "Bash"');

    // Write tool in pr-reviewer fails.
    const writeTool = agyReviewer.replace('- run_command', '- run_command\n  - write_to_file');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': writeTool } })[0]).toContain('omit write tool "write_to_file"');

    // Missing model: inherit on pr-reviewer fails.
    const noInherit = agyReviewer.replace('model: inherit\n', '');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': noInherit } })[0]).toContain('must set model: inherit');

    // Drifted body fails.
    const drifted = agyReviewer.replace('Shared instructions.', 'Drifted instructions.');
    expect(checkAgentParity({ claudeFiles: { 'pr-reviewer.md': claudeReviewer }, antigravityFiles: { 'pr-reviewer.md': drifted } })[0]).toContain('body differs');
  });
});
