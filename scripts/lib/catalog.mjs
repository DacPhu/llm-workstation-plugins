// The repository's index, .claude-plugin/marketplace.json: what LLM Workstation and Claude Code read to list the
// plugins. All of it is made here, from each plugin's own plugin.json, so nothing in it is written by hand.

import fs from 'node:fs';
import path from 'node:path';
import { MANIFEST } from './manifest.mjs';

export const CATALOG = '.claude-plugin/marketplace.json';
const REPOSITORY = {
  name: 'llm-workstation-plugins',
  description: 'Plugins for LLM Workstation, each read by a maintainer before it is added.',
  owner: { name: 'LLM Workstation' },
};

// The folders in one of the repository's, by name.
export function foldersIn(root, folder) {
  const at = path.join(root, folder);
  if (!fs.existsSync(at)) return [];
  return fs.readdirSync(at, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
}

export function manifestOf(root, name) {
  const at = `plugins/${name}/${MANIFEST}`;
  try {
    return JSON.parse(fs.readFileSync(path.join(root, at), 'utf8'));
  } catch {
    throw new Error(`${at} can't be read. npm run check says why.`);
  }
}

function entry(root, name) {
  const { version, description, author, homepage, license, keywords } = manifestOf(root, name);
  return { name, source: `./plugins/${name}`, description, version, author, homepage, license, keywords };
}

// The index's text as it should be.
export function catalogText(root) {
  const plugins = foldersIn(root, 'plugins').map((name) => entry(root, name));
  return `${JSON.stringify({ ...REPOSITORY, plugins }, null, 2)}\n`;
}

export function writeCatalog(root) {
  fs.mkdirSync(path.join(root, path.dirname(CATALOG)), { recursive: true });
  fs.writeFileSync(path.join(root, CATALOG), catalogText(root));
}
