// A folder read as data: each file's text by its path, and why a file can't be here. Nothing in it is run, and no link
// is followed.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const LIMITS = { files: 200, bytes: 1024 * 1024, deep: 6 };

// Letters, digits, dots, hyphens and underscores; never a name Windows keeps for a device, nor one ending in a dot.
const FILE_NAME = /^(?!(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$))[a-z0-9._-]{0,99}[a-z0-9_-]$/i;
const NAME_RULE = 'A name has the letters a to z, digits, dots, hyphens and underscores, and isn\'t one Windows keeps for itself.';
const NO_PACKAGES = 'A plugin carries no packages: its programs need only what comes with Node, Python or the shell.';
const NO_LINKS = 'Only plain files and folders can be here, no symbolic links.';
const EMPTY = 'It is empty. Git keeps no empty folder, and shows a link to another repository as one.';
const FINDERS = 'macOS made it for itself. Take it out.';

// What can hide in a text or reorder it: controls, direction marks, zero-width and blank characters, variation
// selectors, tags, private-use characters, and what wasn't UTF-8. Not a tab or a line break, nor the selector that
// draws the sign before it as an emoji.
const HIDDEN = new RegExp([
  '(?![\\t\\n]|(?<=\\p{Extended_Pictographic})\\ufe0f)',
  '[\\p{Cc}\\p{Cf}\\p{Co}\\p{Default_Ignorable_Code_Point}\\u2028\\u2029\\u2800\\ufffd]',
].join(''), 'u');
const UNPRINTED = new RegExp(`${HIDDEN.source}|[\\t\\n]`, 'gu');

// Keys and passwords whose shape gives them away.
const SECRET = new RegExp([
  '-----BEGIN [A-Z ]*PRIVATE KEY',
  '\\bsk-[A-Za-z0-9_-]{20}',
  '\\b(?:AKIA|ASIA)[0-9A-Z]{16}\\b',
  '\\bAIza[0-9A-Za-z_-]{35}',
  '\\bgh[pousr]_[A-Za-z0-9]{30}',
  '\\bgithub_pat_[A-Za-z0-9_]{30}',
  '\\bglpat-[A-Za-z0-9_-]{20}',
  '\\bnpm_[A-Za-z0-9]{30}',
  '\\bhf_[A-Za-z0-9]{30}',
  '\\bxox[abprs]-[A-Za-z0-9-]{10}',
  '\\beyJ[A-Za-z0-9_-]{10,500}\\.eyJ[A-Za-z0-9_-]{10}',
  '\\bhttps?://[^\\s/:@]{1,100}:[^\\s/@]{1,100}@',
].join('|'));

const code = (c) => c.codePointAt(0).toString(16);
export const lineAt = (text, index) => text.slice(0, index).split('\n').length;

// A text safe to print: its hidden characters and line breaks written out.
export const shown = (text) => String(text).replace(UNPRINTED, (c) => `\\u{${code(c)}}`);

// Why a file's text can't be here: where, and what.
function textProblem(text) {
  const hidden = HIDDEN.exec(text);
  const secret = SECRET.exec(text);
  const found = (m, why) => ({ line: lineAt(text, m.index), why });
  if (hidden?.[0] === '\r') return found(hidden, 'It has Windows line endings. Save it with plain ones (LF).');
  if (hidden) {
    const emoji = /[\u200d\ufe0f]/.test(hidden[0]) ? ' Some emoji are made with it: use another.' : '';
    return found(hidden, `It has a hidden character here, U+${code(hidden[0]).toUpperCase().padStart(4, '0')}.${emoji}`);
  }
  return secret && found(secret, 'It holds what looks like a key or a password.');
}

// Each file under `dir`, and each path that can't be there by its name or its kind, with why. Two paths that some disks
// take for one are refused: people there would get another file than the one that was read.
function* walk(dir, { deep = Infinity, but } = {}) {
  const spelled = new Map();   // each path in lowercase → as written
  function* visit(folder, level) {
    const inside = fs.readdirSync(path.join(dir, folder), { withFileTypes: true }).filter((e) => folder || e.name !== but);
    if (!inside.length) yield { at: folder, why: EMPTY };
    for (const e of inside) {
      const at = folder ? `${folder}/${e.name}` : e.name;
      const twin = spelled.get(at.toLowerCase());
      spelled.set(at.toLowerCase(), at);
      if (e.name === 'node_modules') yield { at, why: NO_PACKAGES };
      else if (!FILE_NAME.test(e.name)) yield { at, why: NAME_RULE };
      else if (twin) yield { at, why: `Some disks take it and ${twin} for one file.` };
      else if (e.isDirectory() && level === deep) yield { at, why: `It is more than ${deep} folders deep.` };
      else if (e.isDirectory()) yield* visit(at, level + 1);
      else if (!e.isFile()) yield { at, why: NO_LINKS };
      else yield { at, why: e.name === '.DS_Store' ? FINDERS : undefined };
    }
  }
  yield* visit('', 0);
}

const isExecutable = (mode) => (mode & 0o111) !== 0;

// A plugin's files: { files: path → { text, executable }, bytes, problems: [{ at, line?, why }] }.
export function readFolder(dir) {
  const files = new Map();
  const problems = [];
  const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let bytes = 0;
  for (const { at, why } of walk(dir, { deep: LIMITS.deep })) {
    if (why === FINDERS) continue;   // a Mac leaves one in any folder, and .gitignore keeps it out of a commit
    if (why) { problems.push({ at, why }); continue; }
    const from = path.join(dir, at);
    const { mode, size } = fs.lstatSync(from);
    const file = { text: '', executable: isExecutable(mode) };
    files.set(at, file);
    bytes += size;
    if (files.size > LIMITS.files || bytes > LIMITS.bytes) {
      problems.push({ at: '', why: `It is too large: ${LIMITS.files} files and ${LIMITS.bytes / 1024 / 1024} MB at most.` });
      break;
    }
    let problem;
    try {
      file.text = utf8.decode(fs.readFileSync(from));
      problem = textProblem(file.text);
    } catch {
      problem = { why: 'It isn\'t text. A plugin holds only text files, so no pictures either.' };
    }
    if (problem) problems.push({ at, ...problem });
  }
  return { files, bytes, problems };
}

// A whole checkout, but for Git's own part of it: { files: path → a digest of its bytes and its mode, problems }.
export function readTree(root) {
  const files = new Map();
  const problems = [];
  for (const { at, why } of walk(root, { but: '.git' })) {
    if (why) { problems.push({ at, why }); continue; }
    const from = path.join(root, at);
    const mark = isExecutable(fs.lstatSync(from).mode) ? 'x' : '-';
    files.set(at, createHash('sha256').update(mark).update(fs.readFileSync(from)).digest('hex'));
  }
  return { files, problems };
}
