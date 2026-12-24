// A stand-in repository, in a temporary folder that goes when the test ends.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeCatalog } from '../scripts/lib/catalog.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Writes files by their paths: a text, bytes, or an object as JSON. Null leaves one out.
export function put(dir, files) {
  for (const [at, what] of Object.entries(files).filter(([, x]) => x !== null)) {
    const file = path.join(dir, at);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof what === 'string' || Buffer.isBuffer(what) ? what : JSON.stringify(what));
  }
}

export function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'llmw-plugins-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export const MANIFEST = {
  name: 'word-tools',
  version: '1.0.0',
  description: 'Counts, trims and reorders words, so that a text fits its limit.',
  author: { name: 'Someone', url: 'https://example.com' },
  license: 'MIT',
};
export const front = (fields) => `---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\nDo it.\n`;
export const TRIM = { name: 'trim', description: 'Shortens a text. Use when someone asks for fewer words.' };

// The files of a plugin that passes.
export const GOOD = {
  '.claude-plugin/plugin.json': MANIFEST,
  'README.md': '# word-tools\n\nType `/word-tools:trim`. ⚠️ It counts words, not letters.\n',
  'CHANGELOG.md': '# Changes\n\n## 1.0.0\n\n- The first version.\n',
  'skills/trim/SKILL.md': front(TRIM),
};

// A repository with these plugins, its index in step.
export function tempRepo(t, plugins = { 'word-tools': GOOD }, runsPrograms = []) {
  const root = tempDir(t);
  fs.cpSync(path.join(ROOT, 'templates'), path.join(root, 'templates'), { recursive: true });
  put(root, { 'runs-programs.json': { plugins: runsPrograms } });
  for (const [name, files] of Object.entries(plugins)) put(path.join(root, 'plugins', name), files);
  writeCatalog(root);
  return root;
}
