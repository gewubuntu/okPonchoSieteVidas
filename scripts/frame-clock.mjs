// frame-clock (L-042): a playtest never steers the game's frames by moving the browser's clock. The game's loop takes its time
// from the timestamps requestAnimationFrame hands it and catches up at most 5 steps a frame (`FixedStepper`), so on a runner whose
// frames last longer than that a moved clock is swallowed by the cap, and a test built on it passes on one machine and fails on
// the next (a half-step shift of the clock put the liana's frames between two steps locally and on one CI runner, and on the other
// no frame at all: PR #176). A test that needs the game's own frames drawn between two steps sets the stepper's remainder with the
// `setStepRemainder` debug hook instead. Every file under `e2e/` is parsed, and each of these is an error unless the line it starts
// on carries an `// L-042:` comment saying why it is fine there:
// - an assignment to `requestAnimationFrame`, bare or as a member (`window.requestAnimationFrame = ...`,
//   `globalThis['requestAnimationFrame'] = ...`), or to `now` on `performance` or `Date` (`performance.now = ...`,
//   `window.performance!.now = ...`, `(Date as any).now = ...`, `Performance.prototype.now = ...`); a variable named `now` is not
//   the clock;
// - `Object.defineProperty(...)` or `Reflect.defineProperty(...)` whose second argument is the text `requestAnimationFrame`, or the
//   text `now` with `performance` or `Date` as the first; `Object.assign(...)` or `Object.defineProperties(...)` whose second
//   argument is an object with such a key;
// - Playwright's clock: a member `clock` of a page or a context (a name `page` or `context`, or one ending in `Page` or `Context`,
//   bare, as a member or called, as `this.page.clock`, `page.context().clock`, `(await browser.newContext()).clock`), one taken out
//   of them (`const { clock } = page`), or one of its methods on anything named `clock` (`p.clock.install()`, `clock.runFor(1)`). The game's own clock,
//   `d.clock()`, and a field named `clock` in what a test reads (`first.clock`) are not it.
// A line with several is one error. Comments are not read, nor is code handed to the page as a text (`page.addInitScript('...')`):
// a test writes it as a function, which is read.
import { createRequire } from 'node:module';

// Loaded on first use, as in scripts/sim-determinism.mjs, so the gate's other commands run without `node_modules`.
const require = createRequire(import.meta.url);

const CLOCKS = new Set(['performance', 'Date']);
/** The methods of Playwright's clock (`page.clock`). */
const PLAYWRIGHT_CLOCK = new Set(['install', 'fastForward', 'pauseAt', 'resume', 'runFor', 'setFixedTime', 'setSystemTime']);

/** Whether the check reads the file at `path` (`/`-separated, from the repository's root). */
export const covered = (path) => path.startsWith('e2e/') && /\.(ts|mjs|js)$/.test(path);

/** Every node of the tree, in source order. */
function* nodes(node) {
  yield node;
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) if (child && typeof child.type === 'string') yield* nodes(child);
  }
}

/** The text a string or a template with nothing put into it holds (another literal's value, which is no name); else null. */
function textOf(node) {
  if (node.type === 'Literal') return node.value;
  if (node.type === 'TemplateLiteral') return node.expressions.length === 0 ? node.quasis[0].value.cooked : null;
  return null;
}

/** The name a member's property or an identifier stands for, computed members with a plain text included; else null. */
function nameOf(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression') return node.computed ? textOf(node.property) : node.property.name;
  return null;
}

/** The key of an object's or a pattern's property: its name, or the text of a quoted or computed key; else null. */
const keyOf = (property) => (!property.computed && property.key.type === 'Identifier' ? property.key.name : textOf(property.key));

/** The expression inside `await`, `!`, `as` and parentheses. */
function bare(node) {
  const inner = { AwaitExpression: 'argument', TSNonNullExpression: 'expression', TSAsExpression: 'expression', ParenthesizedExpression: 'expression' }[node.type];
  return inner === undefined ? node : bare(node[inner]);
}

/** Whether a node is Playwright's page or context, by its name: `page`, `context`, a name ending in `Page` or `Context`, bare, as a member or called. */
function isPageOrContext(node) {
  const at = bare(node);
  const name = nameOf(at.type === 'CallExpression' ? at.callee : at) ?? '';
  return /^(page|context)$/.test(name) || /(Page|Context)$/.test(name);
}

/** Whether a node is what holds the browser's `now`: `performance` or `Date`, bare or a member, or `Performance.prototype`. */
function holdsNow(node) {
  const at = bare(node);
  if (CLOCKS.has(nameOf(at))) return true;
  return at.type === 'MemberExpression' && nameOf(at) === 'prototype' && nameOf(at.object) === 'Performance';
}

/** Whether an assignment's left side is the browser's frame or time source: `requestAnimationFrame`, bare or a member, or `now` on `performance` or `Date`. */
function isClock(left) {
  const name = nameOf(left);
  if (name === 'requestAnimationFrame') return true;
  return name === 'now' && left.type === 'MemberExpression' && holdsNow(left.object);
}

/** What a node does to the clock, in words for the error, or null. */
export function clockUse(node) {
  if (node.type === 'AssignmentExpression' && isClock(node.left)) return `assigns \`${nameOf(node.left)}\``;
  if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && nameOf(node.callee) === 'defineProperty') {
    const [on, what] = node.arguments;
    const name = what ? textOf(what) : null;
    if (name === 'requestAnimationFrame' || (name === 'now' && holdsNow(on))) return `redefines \`${name}\``;
  }
  if (node.type === 'CallExpression' && ['assign', 'defineProperties'].includes(nameOf(node.callee))) {
    const [on, props] = node.arguments;
    for (const property of props?.type === 'ObjectExpression' ? props.properties : []) {
      const key = property.type === 'Property' ? keyOf(property) : null;
      if (key === 'requestAnimationFrame' || (key === 'now' && holdsNow(on))) return `redefines \`${key}\``;
    }
  }
  const playwright = "uses Playwright's clock";
  if (node.type === 'MemberExpression' && nameOf(node) === 'clock' && isPageOrContext(node.object)) return playwright;
  if (node.type === 'MemberExpression' && PLAYWRIGHT_CLOCK.has(nameOf(node)) && nameOf(node.object) === 'clock') return playwright;
  if (node.type === 'VariableDeclarator' && node.id.type === 'ObjectPattern' && node.init && isPageOrContext(node.init)) {
    if (node.id.properties.some((p) => p.type === 'Property' && keyOf(p) === 'clock')) return playwright;
  }
  return null;
}

/** One error per line with a clock use in a covered file (`{ path, text }`) and no `// L-042:` comment. A file that does not parse is one error. */
export function frameClockErrors(files, parse = (p, t) => require('vite').parseSync(p, t, { lang: p.endsWith('.ts') ? 'ts' : 'js' })) {
  const errors = [];
  for (const { path, text } of files.filter((f) => covered(f.path))) {
    const { program, comments, errors: broken } = parse(path, text);
    if (broken?.length) {
      errors.push(`${path}: does not parse, so its clock uses cannot be read`);
      continue;
    }
    const lineOf = (at) => text.slice(0, at).split('\n').length;
    const marked = new Set((comments ?? []).filter((c) => /^\s*L-042:/.test(c.value)).map((c) => lineOf(c.start)));
    for (const node of nodes(program)) {
      const use = clockUse(node);
      const line = use === null ? 0 : lineOf(node.start);
      if (use !== null && !marked.has(line)) {
        marked.add(line);
        errors.push(`${path}:${line}: ${use}: a playtest does not steer the game's frames by the browser's clock, which a frame longer than the loop's 5-step cap swallows; set the stepper's remainder with \`setStepRemainder\`, or say why the clock is fine in an \`// L-042:\` comment on the line (L-042)`);
      }
    }
  }
  return errors;
}
