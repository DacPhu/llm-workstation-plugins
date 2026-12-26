// Checks every plugin, every template and the index: `npm run check`. GitHub runs it on a pull request as
// `node scripts/check.mjs <folder> --base <folder>`, the base being the branch it goes to. Then it also looks at every
// path in the repository, and says what the pull request does: it may change one plugin, whose version goes up, or
// anything but plugins. The plugins that may run programs are then those the base lists.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG, catalogText, foldersIn, manifestOf } from './lib/catalog.mjs';
import { readTree, shown } from './lib/files.mjs';
import { isLater } from './lib/manifest.mjs';
import { checkPlugin } from './lib/plugin.mjs';

const RUNS_PROGRAMS = 'runs-programs.json';
const PULL_REQUEST = 'this pull request';
const textOf = (root, at) => (fs.existsSync(path.join(root, at)) ? fs.readFileSync(path.join(root, at), 'utf8') : '');
const size = (n) => (n < 1024 ? `${n} B` : `${Math.round(n / 1024)} KB`);
const place = (at, line) => `${at}${line ? `:${line}` : ''}`;

// What a pull request does to the branch it goes to, and why it can't.
function against(root, base) {
  const [now, was] = [root, base].map((r) => readTree(r).files);
  const changed = [...new Set([...now.keys(), ...was.keys()])].filter((at) => at !== CATALOG && now.get(at) !== was.get(at)).sort();
  const pluginOf = (at) => /^plugins\/([^/]+)\//.exec(at)?.[1];
  const plugins = [...new Set(changed.map(pluginOf).filter(Boolean))];
  const others = changed.filter((at) => !pluginOf(at));

  const verb = (from, to) => (from && to ? 'changes' : to ? 'adds' : 'takes out');
  const wrong = [];
  const does = plugins.map((name) => {
    const [from, to] = [base, root].map((r) => foldersIn(r, 'plugins').includes(name) && manifestOf(r, name).version);
    if (from && to && !isLater(to, from)) {
      wrong.push(`plugins/${name} changed: raise its version above ${from} in plugin.json, and say what changed in CHANGELOG.md.`);
    }
    return `${verb(from, to)} ${name} ${[from, to].filter(Boolean).join(' → ')}`;
  });
  // Git changes files by these as it checks them out, so people could get another text than was read. Macs ignore case.
  const attributes = others.filter((at) => /(?:^|\/)\.gitattributes$/i.test(at));
  if (attributes.length) wrong.push(`It changes ${attributes.join(', ')}, by which Git changes files as they are checked out.`);
  if (plugins.length > 1) wrong.push(`It changes ${plugins.join(', ')}. Open a pull request for each.`);
  if (plugins.length && others.length) wrong.push(`It changes more than a plugin: ${others.join(', ')}. Open another pull request for that.`);
  return { wrong, does: [...does, ...others.map((at) => `${verb(was.get(at), now.get(at))} ${at}`)] };
}

// The report, and whether everything passed. A plugin's own words are in it, so each line is made safe to print.
export function checkAll(root, base) {
  const out = [];
  let ok = true;
  let sound = true;   // each plugin is as the convention says, though it may still wait for a maintainer
  const say = (good, title, lines = []) => {
    ok &&= good;
    out.push(`${good ? '✓' : '✗'} ${title}`);
    for (const line of lines) out.push(`    ${line}`);
  };
  const done = () => ({ ok, report: out.map(shown).join('\n') });

  const odd = base ? readTree(root).problems : [];
  if (odd.length) {   // what is read here might not be what people get
    say(false, PULL_REQUEST, odd.map(({ at, why }) => `${at}: ${why}`));
    return done();
  }

  const allowed = JSON.parse(textOf(base ?? root, RUNS_PROGRAMS)).plugins;
  const check = (folder, name, { called = name, ...how }) => {
    const at = `${folder}/${name}`;
    const p = checkPlugin(path.join(root, folder, name), called, how);
    if (p.problems.length > (p.waits ? 1 : 0)) sound = false;
    say(!p.problems.length, p.problems.length ? at : `${at} ${p.manifest.version}: ${p.files.size} files, ${size(p.bytes)}`, [
      ...p.problems.map((x) => `${place(x.at ? `${at}/${x.at}` : at, x.line)}: ${x.why}`),
      ...p.shows.map((x) => `shows: ${x}`),
      ...p.asks.map((x) => `asks: ${x}`),
      ...p.runs.map((x) => `runs, ${place(x.at, x.line)}: ${x.what}`),
    ]);
  };
  for (const name of foldersIn(root, 'templates')) check('templates', name, { called: 'my-plugin', template: true, mayRun: true });
  for (const name of foldersIn(root, 'plugins')) check('plugins', name, { mayRun: allowed.includes(name) });

  if (sound) {   // these read what the plugins must first get right
    if (textOf(root, CATALOG) !== catalogText(root)) say(false, CATALOG, ['It is out of step with the plugins. Run npm run index.']);
    if (base) {
      const { wrong, does } = against(root, base);
      say(!wrong.length, PULL_REQUEST, [...wrong, ...does]);
    }
  }
  if (ok) say(true, 'Everything passes.');
  return done();
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--base');
  const [, base] = at < 0 ? [] : args.splice(at, 2);
  const { ok, report } = checkAll(path.resolve(args[0] ?? fileURLToPath(new URL('..', import.meta.url))), base && path.resolve(base));
  console.log(report);
  process.exitCode = ok ? 0 : 1;
}
