// The whole check, as `npm run check` and as GitHub runs it on a pull request; and a plugin made from each template.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { checkAll } from '../scripts/check.mjs';
import { CATALOG, writeCatalog } from '../scripts/lib/catalog.mjs';
import { newPlugin } from '../scripts/new.mjs';
import { front, GOOD, MANIFEST, put, ROOT, tempRepo, TRIM } from './rig.mjs';

const PLUGIN = '.claude-plugin/plugin.json';
const inPlugin = (root, name, files) => { put(path.join(root, 'plugins', name), files); writeCatalog(root); };
const passes = (root, base) => {
  const { ok, report } = checkAll(root, base);
  assert.equal(ok, true, report);
  return report;
};
const refuses = (root, base, why) => {
  const { ok, report } = checkAll(root, base);
  assert.equal(ok, false);
  assert.match(report, why);
};

test('This repository passes', () => passes(ROOT));

for (const [template, runs] of [['skill', false], ['server', true], ['site-tool', false]]) {
  test(`A new plugin from the ${template} template passes once it is filled in`, (t) => {
    const root = tempRepo(t, {}, runs ? ['count-words'] : []);
    newPlugin(root, 'count-words', template);
    const dir = path.join(root, 'plugins/count-words');
    refuses(root, undefined, /README\.md:3: <your sentence.*> is the template's/);
    for (const at of fs.readdirSync(dir, { recursive: true }).filter((f) => fs.statSync(path.join(dir, f)).isFile())) {
      const text = fs.readFileSync(path.join(dir, at), 'utf8');
      assert.doesNotMatch(text, /my-plugin/, at);
      fs.writeFileSync(path.join(dir, at), text.replaceAll('<your site>', 'words.example.com').replace(/<your [^>]*>/g, 'Counts words and lines'));
    }
    refuses(root, undefined, /out of step with the plugins/);
    writeCatalog(root);
    passes(root);
  });
}

test('A new plugin takes a name and a template there are, and replaces none', (t) => {
  const root = tempRepo(t);
  assert.throws(() => newPlugin(root, 'Word Tools'), /Its name must be lowercase words/);
  assert.throws(() => newPlugin(root, '../word'), /Its name must be lowercase words/);
  assert.throws(() => newPlugin(root), /Its name must be lowercase words/);
  assert.throws(() => newPlugin(root, 'claude-words'), /Its name would pass for/);
  assert.throws(() => newPlugin(root, 'words', 'theme'), /no template named theme\. Choose one of server, site-tool, skill\./);
  assert.throws(() => newPlugin(root, 'word-tools'), /is there already/);
});

test('The index lists each plugin as its plugin.json has it, and nothing else', (t) => {
  const root = tempRepo(t);
  const { name, plugins } = JSON.parse(fs.readFileSync(path.join(root, CATALOG), 'utf8'));
  assert.equal(name, 'llm-workstation-plugins');
  assert.deepEqual(plugins, [{ ...MANIFEST, source: './plugins/word-tools' }]);
  passes(root);
  put(root, { [CATALOG]: { name, owner: { name: 'Someone' }, metadata: { pluginRoot: './elsewhere' }, plugins } });
  refuses(root, undefined, /marketplace\.json\n {4}It is out of step/);
});

test('A pull request raises the version of a plugin it changes', (t) => {
  const base = tempRepo(t);
  const root = tempRepo(t);
  passes(root, base);
  inPlugin(root, 'word-tools', { 'skills/trim/SKILL.md': `${front(TRIM)}Keep the names.\n` });
  refuses(root, base, /this pull request\n {4}plugins\/word-tools changed: raise its version above 1\.0\.0/);
  for (const [version, ok] of [['0.9.9', false], ['1.0.1', true], ['1.10.0', true], ['2.0.0', true]]) {
    inPlugin(root, 'word-tools', { [PLUGIN]: { ...MANIFEST, version }, 'CHANGELOG.md': `# Changes\n\n## ${version}\n` });
    if (ok) assert.ok(passes(root, base).includes(`    changes word-tools 1.0.0 → ${version}\n`));
    else refuses(root, base, /raise its version above 1\.0\.0/);
  }
});

test('A pull request adds, changes or takes out one plugin, and the report says so', (t) => {
  const other = { ...GOOD, [PLUGIN]: { ...MANIFEST, name: 'more-words' } };
  const [one, two, none] = [{ 'word-tools': GOOD }, { 'word-tools': GOOD, 'more-words': other }, {}].map((p) => tempRepo(t, p));
  assert.match(passes(two, one), /✓ this pull request\n {4}adds more-words 1\.0\.0\n✓ Everything/);
  assert.match(passes(one, two), /✓ this pull request\n {4}takes out more-words 1\.0\.0\n✓ Everything/);
  assert.match(passes(none, one), /✓ this pull request\n {4}takes out word-tools 1\.0\.0\n✓ Everything/);
  assert.match(passes(one, one), /✓ this pull request\n✓ Everything/);
  refuses(two, none, /It changes more-words, word-tools\. Open a pull request for each/);
});

test('Anything outside a plugin is said, and is a pull request of its own', (t) => {
  const base = tempRepo(t);
  const root = tempRepo(t);
  put(root, { '.github/workflows/check.yml': 'on: push\n', 'docs/more.md': 'More.\n' });
  put(base, { 'docs/more.md': 'Less.\n', 'plugins/notes.md': 'Notes.\n' });
  assert.match(passes(root, base), new RegExp([
    'this pull request', 'adds \\.github/workflows/check\\.yml', 'changes docs/more\\.md', 'takes out plugins/notes\\.md\\n',
  ].join('\\n {4}')));
  inPlugin(root, 'word-tools', { 'skills/trim/more.md': 'More.\n' });
  refuses(root, base, /It changes more than a plugin: \.github\/workflows\/check\.yml, docs\/more\.md, plugins\/notes\.md\./);
});

test('No pull request changes what Git does to a file as it is checked out', (t) => {
  for (const at of ['.gitattributes', 'plugins/.gitattributes', 'plugins/.GITATTRIBUTES']) {
    const [root, base] = [tempRepo(t), tempRepo(t)];
    put(root, { [at]: '*.md ident\n' });
    refuses(root, base, new RegExp(`It changes ${at}, by which Git changes files`));
  }
});

test('A file made a program is a change', { skip: process.platform === 'win32' }, (t) => {
  const [root, base] = [tempRepo(t), tempRepo(t)];
  fs.chmodSync(path.join(root, 'plugins/word-tools/README.md'), 0o755);
  refuses(root, base, /plugins\/word-tools changed: raise its version/);
});

// A pull request's tree is looked at whole: what a disk takes for something else would never be read.
const refusesPath = (t, change, why) => {
  const root = tempRepo(t);
  change(root);
  refuses(root, tempRepo(t), new RegExp(`^✗ this pull request\\n {4}${why}`));
};

test('A pull request has no odd name, no empty folder and nothing of macOS\'s own', (t) => {
  refusesPath(t, (root) => put(root, { 'docs/\u212aey.md': 'Key.\n' }), 'docs/\u212aey\\.md: A name has the letters a to z');
  refusesPath(t, (root) => put(root, { 'docs/plugin\u017f/x.md': 'X.\n' }), 'docs/plugin\u017f: A name has the letters a to z');
  refusesPath(t, (root) => fs.mkdirSync(path.join(root, 'plugins/more-words')), 'plugins/more-words: It is empty\\..* a link to another repository');
  refusesPath(t, (root) => put(root, { 'plugins/word-tools/skills/.DS_Store': 'x' }), 'plugins/word-tools/skills/\\.DS_Store: macOS made it');
  refusesPath(t, (root) => put(root, { 'server/node_modules/x/index.js': 'x\n' }), 'server/node_modules: A plugin carries no packages');
});

test('A pull request has no links', { skip: process.platform === 'win32' }, (t) => {
  refusesPath(t, (root) => {
    fs.renameSync(path.join(root, CATALOG), path.join(root, 'index.json'));
    fs.symlinkSync('../index.json', path.join(root, CATALOG));
  }, '\\.claude-plugin/marketplace\\.json: Only plain files and folders');
});

test('A pull request has no two paths that some disks take for one', (t) => {
  if (fs.existsSync(path.join(tempRepo(t), 'PLUGINS'))) return t.skip('This disk does.');
  refusesPath(t, (root) => put(root, { 'Plugins/word-tools/hooks/hooks.json': {} }), 'plugins: Some disks take it and Plugins for one file');
  refusesPath(t, (root) => put(root, { 'plugins/word-tools/Skills/trim/SKILL.md': 'x' }), 'plugins/word-tools/skills: Some disks take it and');
});

test('Only the base says which plugins may run programs', (t) => {
  const runs = { ...GOOD, 'skills/trim/count.py': 'print(1)\n' };
  const root = tempRepo(t, { 'word-tools': runs }, ['word-tools']);
  passes(root);
  refuses(root, tempRepo(t, {}), /plugins\/word-tools: It runs programs, so a maintainer reads them first/);
  passes(root, tempRepo(t, {}, ['word-tools']));
});

test('What a plugin holds is written out in the report, never drawn', (t) => {
  const runs = tempRepo(t, { 'word-tools': { ...GOOD, 'skills/trim/SKILL.md': `${front(TRIM)}!\`date\n\u001b[2Kid\`\n` } }, ['word-tools']);
  refuses(runs, undefined, /as it loads: date\\u\{a\}\\u\{1b\}\[2Kid/);
  const file = tempRepo(t, { 'word-tools': { ...GOOD, '.mcp.json': '\u001b[2K\n✓ Everything passes.\n' } });
  refuses(file, undefined, /It isn't JSON\. .*\\u\{1b\}/);
  assert.doesNotMatch(checkAll(file).report, /^✓ Everything|\u001b/m);
});

test('The command says what is wrong and fails', (t) => {
  const run = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'scripts/check.mjs'), ...args], { encoding: 'utf8' });
  const [root, base] = [tempRepo(t), tempRepo(t, {})];
  assert.equal(run(root, '--base', base).status, 0);
  put(root, { 'plugins/word-tools/README.md': 'Words.\n' });
  const { status, stdout } = run(root, '--base', base);
  assert.equal(status, 1);
  assert.match(stdout, /✗ plugins\/word-tools\n {4}plugins\/word-tools\/README\.md:1: It must start with a title/);
});
