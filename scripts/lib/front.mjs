// The front matter of a skill or an agent: `key: value` lines between two `---` lines, and nothing else of YAML, so
// what is read here is what Claude Code reads.

const LINE = /^([A-Za-z][A-Za-z_-]*):(?: (.*))?$/;
// What a plain value never starts with, holds or ends in: YAML would read it as something else.
const NOT_PLAIN = /^[-?:,[\]{}#&*!|>'"%@`]|:\s|\s#|:$|^\s|\s$/;
const LONGEST = 1024;

const SHAPE = 'It must start with a --- line, then name and description, then another --- line.';
const ONE_A_LINE = 'Write one `key: value` on each line here, and put double quotes around a value that holds a colon, a hash, a bracket or a tab.';

// A value as YAML reads it, or null when it might read something else.
function valueOf(raw) {
  if (/^"(?:[^"\\]|\\["\\])*"$/.test(raw)) return raw.slice(1, -1).replace(/\\(["\\])/g, '$1');
  if (/^'(?:[^']|'')*'$/.test(raw)) return raw.slice(1, -1).replace(/''/g, '\'');
  return raw && !NOT_PLAIN.test(raw) ? raw : null;
}

// { fields: key → { value, line } }, or { line, why } when it can't be read.
export function front(text) {
  const lines = text.split('\n');
  const end = lines.indexOf('---', 1);
  if (lines[0] !== '---' || end < 0) return { line: 1, why: SHAPE };
  const fields = new Map();
  for (let i = 1; i < end; i++) {
    if (lines[i].length > LONGEST) return { line: i + 1, why: `This line must have ${LONGEST} characters at most.` };
    const [, key, raw = ''] = LINE.exec(lines[i]) ?? [];
    const value = key && !lines[i].includes('---') ? valueOf(raw.replace(/^ +| +$/g, '')) : null;   // Claude Code ends it at any ---
    if (value === null) return { line: i + 1, why: ONE_A_LINE };
    if (fields.has(key)) return { line: i + 1, why: `It gives ${key} twice.` };
    fields.set(key, { value, line: i + 1 });
  }
  return { fields };
}
