// A new plugin from a template: `npm run new <name>` for a skill, or `npm run new <name> server` or `site-tool`.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { foldersIn, writeCatalog } from './lib/catalog.mjs';
import { readFolder } from './lib/files.mjs';
import { badName } from './lib/manifest.mjs';

export function newPlugin(root, name, template = 'skill') {
  const templates = foldersIn(root, 'templates');
  const into = path.join(root, 'plugins', String(name));
  if (badName(name)) throw new Error(`${badName(name)} Write npm run new word-tools, for example.`);
  if (!templates.includes(template)) throw new Error(`There is no template named ${template}. Choose one of ${templates.join(', ')}.`);
  if (fs.existsSync(into)) throw new Error(`plugins/${name} is there already.`);
  for (const [at, { text }] of readFolder(path.join(root, 'templates', template)).files) {
    fs.mkdirSync(path.dirname(path.join(into, at)), { recursive: true });
    fs.writeFileSync(path.join(into, at), text.replaceAll('my-plugin', name));
  }
  writeCatalog(root);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [name, template] = process.argv.slice(2);
    newPlugin(fileURLToPath(new URL('..', import.meta.url)), name, template);
    console.log(`plugins/${name} is ready to fill in. Then run npm run index, and npm run check.`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
