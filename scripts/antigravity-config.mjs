// Validates the Antigravity customization layer (.agents/skills.json, .agents/hooks.json, .agents/agents/*.md)
// and its parity with Claude Code (AGENTS.md + CLAUDE.md, .claude/agents/*.md, .claude/settings.json).
// Pure functions so unit tests and mutants pin every rule (docs/HARNESS.md, Adding a check; L-008, L-010, L-053, L-111).

/** Exact tool names documented for Antigravity custom subagents (an unknown tool name can hang a subagent). */
export const ANTIGRAVITY_TOOLS = new Set([
  'view_file',
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content',
  'list_dir',
  'find_by_name',
  'grep_search',
  'search_web',
  'read_url_content',
  'run_command',
  'manage_task',
  'schedule',
  'list_permissions',
  'ask_permission',
  'invoke_subagent',
  'define_subagent',
  'send_message',
  'manage_subagents',
  'ask_question',
  'generate_image',
]);

/** File-mutating Antigravity tools that read-only agents (pr-reviewer) must omit. */
export const ANTIGRAVITY_WRITE_TOOLS = new Set([
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content',
]);

/** Antigravity-only hook scripts that have no Claude Code equivalent (PostToolUse reminders delivered via PreInvocation). */
export const ANTIGRAVITY_ONLY_HOOKS = new Set(['scripts/hooks/deliver-reminders.mjs']);

const MATCHER_EVENTS = new Set(['PreToolUse', 'PostToolUse']);
const DIRECT_EVENTS = new Set(['SessionStart', 'PreInvocation', 'PostInvocation', 'Stop']);
const HOOK_SCRIPT_RE = /\bnode\s+(?:-\S+\s+)*["']?(?:\.\/)?(scripts\/[^\s"']+)["']?/g;

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Extracts the raw 2nd argument of each `preToolOutput(...)` call, respecting nested parens and quoted strings. */
function preToolSecondArgs(src) {
  const args = [];
  for (const m of src.matchAll(/\bpreToolOutput\s*\(/g)) {
    let depth = 1;
    let argIndex = 0;
    let start = -1;
    let quote = null;
    for (let i = m.index + m[0].length; i < src.length; i += 1) {
      const ch = src[i];
      if (quote) {
        if (ch === '\\') i += 1;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') quote = ch;
      else if (ch === '(' || ch === '[' || ch === '{') depth += 1;
      else if (ch === ')' || ch === ']' || ch === '}') {
        depth -= 1;
        if (depth === 0) {
          if (argIndex === 1) args.push(src.slice(start, i));
          break;
        }
      } else if (ch === ',' && depth === 1) {
        if (argIndex === 1) args.push(src.slice(start, i));
        argIndex += 1;
        if (argIndex === 1) start = i + 1;
      }
    }
  }
  return args;
}

/** Whether hook source code answers `ask` / `force_ask` (including complex 2nd-argument expressions inside `preToolOutput(...)`). */
export function answersAsk(src) {
  const text = String(src ?? '');
  if (/permissionDecision:\s*['"]ask['"]/.test(text)) return true;
  return preToolSecondArgs(text).some((arg) => /['"](?:force_)?ask['"]/.test(arg));
}

/** Splits a Markdown file with YAML frontmatter into `{ frontmatter, body }`, or null if missing. */
export function parseAgentDoc(text) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(String(text ?? ''));
  return m ? { frontmatter: m[1], body: m[2] } : null;
}

/** Parses YAML list items under `tools:` in an Antigravity agent's frontmatter, or null when absent. */
export function parseToolsList(frontmatter) {
  const lines = String(frontmatter ?? '').split('\n');
  const start = lines.findIndex((l) => /^tools:\s*(.*)$/.test(l));
  if (start < 0) return null;
  const inline = /^tools:\s*\[([^\]]*)\]\s*$/.exec(lines[start]);
  if (inline) {
    return inline[1].split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  }
  const items = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    const item = /^\s+-\s+(.+?)\s*$/.exec(lines[i]);
    if (item) items.push(item[1].replace(/^["']|["']$/g, ''));
    else if (lines[i].trim() !== '') break;
  }
  return items;
}

/** Compiles a matcher regex (empty or `*` matches all). Returns `{ regex, error }`. */
export function compileMatcher(matcher) {
  if (!matcher || matcher === '*') return { regex: /^[\s\S]*$/, error: null };
  try {
    return { regex: new RegExp(`^(?:${matcher})$`), error: null };
  } catch (e) {
    return { regex: null, error: e.message };
  }
}

/** Whether a valid hook matcher matches `run_command`. */
export function readsAntigravityShell(matcher) {
  const { regex } = compileMatcher(matcher);
  return regex !== null && regex.test('run_command');
}

/** Checks that AGENTS.md exists and CLAUDE.md imports it with `@AGENTS.md`. */
export function checkRulebookBridge({ agentsExists, claudeText }) {
  const errors = [];
  if (!agentsExists) errors.push('RULEBOOK: AGENTS.md is missing (shared rulebook for Antigravity and Claude Code)');
  if (!/^@AGENTS\.md\s*$/m.test(String(claudeText ?? ''))) {
    errors.push('RULEBOOK: CLAUDE.md must import AGENTS.md via "@AGENTS.md" so both harnesses share one rulebook');
  }
  return errors;
}

/** Checks `.agents/skills.json` syntax and that every entry path exists (L-111). */
export function checkSkillsManifest(text, exists) {
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch (e) {
    return [`ANTIGRAVITY: .agents/skills.json is not valid JSON: ${e.message}`];
  }
  if (!isRecord(manifest) || !Array.isArray(manifest.entries) || manifest.entries.length === 0) {
    return ['ANTIGRAVITY: .agents/skills.json must have a non-empty "entries" array'];
  }
  const errors = [];
  manifest.entries.forEach((entry, i) => {
    if (!isRecord(entry) || typeof entry.path !== 'string' || entry.path.trim() === '') {
      errors.push(`ANTIGRAVITY: .agents/skills.json entries[${i}] must have a non-empty string "path"`);
    } else if (!exists(entry.path)) {
      errors.push(`ANTIGRAVITY: .agents/skills.json entries[${i}] path "${entry.path}" does not exist`);
    }
  });
  return errors;
}

/** Checks `.agents/hooks.json` schema, matcher validity, script existence, sibling tests, L-008 here-doc test, and L-053 command-text import. */
export function checkAntigravityHooks(text, { exists, read }) {
  let hooks;
  try {
    hooks = JSON.parse(text);
  } catch (e) {
    return [`ANTIGRAVITY: .agents/hooks.json is not valid JSON: ${e.message}`];
  }
  if (!isRecord(hooks)) {
    return ['ANTIGRAVITY: .agents/hooks.json must be an object mapping hook names to event configurations'];
  }
  const errors = [];
  const checkHandler = (hookName, event, matcher, handler) => {
    if (!isRecord(handler) || typeof handler.command !== 'string' || handler.command.trim() === '') {
      errors.push(`ANTIGRAVITY: hook "${hookName}" (${event}) handler must be an object with a non-empty string "command"`);
      return;
    }
    for (const m of handler.command.matchAll(HOOK_SCRIPT_RE)) {
      const script = m[1];
      if (!exists(script)) {
        errors.push(`ANTIGRAVITY: hook "${hookName}" (${event}) points at ${script}, which does not exist`);
      } else if (script.endsWith('.mjs')) {
        const testFile = script.replace(/\.mjs$/, '.test.mjs');
        if (!exists(testFile)) {
          errors.push(`ANTIGRAVITY: hook "${hookName}" (${event}) script ${script} has no test beside it (${testFile})`);
        } else if (MATCHER_EVENTS.has(event) && readsAntigravityShell(matcher)) {
          if (!/<<-?\s*\\?['"]?EOF/.test(read(testFile))) {
            errors.push(`ANTIGRAVITY: hook "${hookName}" (${event}) script ${script} reads shell commands, but its test holds no here-document (<<'EOF') (L-008)`);
          }
          if (event === 'PreToolUse' && answersAsk(read(script)) && !/from '\.\/command-text\.mjs'/.test(read(script))) {
            errors.push(`ANTIGRAVITY: hook "${hookName}" (${event}) script ${script} answers ask on shell commands without importing ./command-text.mjs (L-053)`);
          }
        }
      }
    }
  };

  for (const [hookName, def] of Object.entries(hooks)) {
    if (!isRecord(def)) {
      errors.push(`ANTIGRAVITY: hook "${hookName}" must be an object`);
      continue;
    }
    for (const [key, value] of Object.entries(def)) {
      if (key === 'enabled') {
        if (value !== true) errors.push(`ANTIGRAVITY: hook "${hookName}" must keep "enabled" true (or omitted)`);
        continue;
      }
      if (MATCHER_EVENTS.has(key)) {
        if (!Array.isArray(value)) {
          errors.push(`ANTIGRAVITY: hook "${hookName}".${key} must be an array of matcher groups`);
          continue;
        }
        for (const group of value) {
          if (!isRecord(group) || !Array.isArray(group.hooks)) {
            errors.push(`ANTIGRAVITY: hook "${hookName}".${key} group must have a "hooks" array`);
            continue;
          }
          const { error: matcherErr } = compileMatcher(group.matcher);
          if (matcherErr) {
            errors.push(`ANTIGRAVITY: hook "${hookName}".${key} has invalid matcher "${group.matcher}": ${matcherErr}`);
            continue;
          }
          for (const handler of group.hooks) checkHandler(hookName, key, group.matcher, handler);
        }
      } else if (DIRECT_EVENTS.has(key)) {
        if (!Array.isArray(value)) {
          errors.push(`ANTIGRAVITY: hook "${hookName}".${key} must be an array of hook handlers`);
          continue;
        }
        for (const handler of value) checkHandler(hookName, key, null, handler);
      } else {
        errors.push(`ANTIGRAVITY: hook "${hookName}" has unknown event "${key}"`);
      }
    }
  }
  return errors;
}

/** Checks that every hook script registered in `.claude/settings.json` is also registered in `.agents/hooks.json` and vice versa (L-053). */
export function checkHookParity({ claudeText, antigravityText }) {
  const claudeScripts = new Set([...String(claudeText ?? '').matchAll(/scripts\/hooks\/[^\s"']+\.mjs/g)].map((m) => m[0]));
  const agyScripts = new Set([...String(antigravityText ?? '').matchAll(/scripts\/hooks\/[^\s"']+\.mjs/g)].map((m) => m[0]));
  const errors = [];
  for (const s of [...claudeScripts].sort()) {
    if (!agyScripts.has(s)) errors.push(`ANTIGRAVITY: hook script ${s} is wired in .claude/settings.json but missing from .agents/hooks.json`);
  }
  for (const s of [...agyScripts].sort()) {
    if (!ANTIGRAVITY_ONLY_HOOKS.has(s) && !claudeScripts.has(s)) {
      errors.push(`ANTIGRAVITY: hook script ${s} is wired in .agents/hooks.json but missing from .claude/settings.json`);
    }
  }
  return errors;
}

/** Validates `.agents/agents/*.md` frontmatter/tools (including send_message for subagents) and checks parity against `.claude/agents/*.md`. */
export function checkAgentParity({ claudeFiles, antigravityFiles }) {
  const errors = [];
  const claudeNames = Object.keys(claudeFiles).sort();
  const agyNames = Object.keys(antigravityFiles).sort();

  for (const entry of claudeNames) {
    if (!(entry in antigravityFiles)) {
      errors.push(`ANTIGRAVITY: .claude/agents/${entry} has no counterpart in .agents/agents/${entry}`);
    }
  }
  for (const entry of agyNames) {
    if (!(entry in claudeFiles)) {
      errors.push(`ANTIGRAVITY: .agents/agents/${entry} has no counterpart in .claude/agents/${entry}`);
    }
  }

  for (const entry of agyNames) {
    const file = `.agents/agents/${entry}`;
    const doc = parseAgentDoc(antigravityFiles[entry]);
    if (!doc) {
      errors.push(`ANTIGRAVITY AGENT: ${file} has no frontmatter`);
      continue;
    }
    for (const line of doc.frontmatter.split('\n')) {
      const m = /^([A-Za-z-]+):\s*(.+)$/.exec(line);
      if (m && !/^["']/.test(m[2]) && /: | #/.test(m[2])) {
        errors.push(`ANTIGRAVITY AGENT: ${file} value of "${m[1]}" has ": " or " #" and must be quoted (invalid YAML otherwise)`);
      }
    }
    const get = (key) => new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(doc.frontmatter)?.[1].trim();
    const name = get('name')?.replace(/^["']|["']$/g, '') ?? '';
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
      errors.push(`ANTIGRAVITY AGENT: ${file} needs a name of lowercase letters, digits and dashes`);
    } else if (`${name}.md` !== entry) {
      errors.push(`ANTIGRAVITY AGENT: ${file} name "${name}" must match the file name`);
    }
    if (!get('description')) errors.push(`ANTIGRAVITY AGENT: ${file} has no description`);
    if (get('subagent') !== 'true') errors.push(`ANTIGRAVITY AGENT: ${file} must set subagent: true`);
    const tools = parseToolsList(doc.frontmatter) ?? [];
    if (tools.length === 0) {
      errors.push(`ANTIGRAVITY AGENT: ${file} lists no tools`);
    } else {
      for (const tool of tools) {
        if (!ANTIGRAVITY_TOOLS.has(tool)) {
          errors.push(`ANTIGRAVITY AGENT: ${file} lists unknown Antigravity tool "${tool}"`);
        }
        if (name === 'pr-reviewer' && ANTIGRAVITY_WRITE_TOOLS.has(tool)) {
          errors.push(`ANTIGRAVITY AGENT: ${file} must stay read-only and omit write tool "${tool}"`);
        }
      }
      if (!tools.includes('send_message')) {
        errors.push(`ANTIGRAVITY AGENT: ${file} must include "send_message" in tools so it can report results back to its parent`);
      }
    }
    const model = get('model')?.replace(/["']/g, '');
    if (model && model !== 'inherit') {
      errors.push(`ANTIGRAVITY AGENT: ${file} model must be "inherit": repository files do not name models (AGENTS.md)`);
    }
    if (name === 'pr-reviewer' && model !== 'inherit') {
      errors.push(`ANTIGRAVITY AGENT: ${file} must set model: inherit, so the review runs on the main session's model`);
    }
    if (entry in claudeFiles) {
      const claudeDoc = parseAgentDoc(claudeFiles[entry]);
      if (claudeDoc && claudeDoc.body.trim() !== doc.body.trim()) {
        errors.push(`ANTIGRAVITY AGENT: ${file} body differs from .claude/agents/${entry}; keep their instructions identical`);
      }
    }
  }
  return errors;
}
