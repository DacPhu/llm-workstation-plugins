// Each rule of the convention: a plugin that passes, changed in one way, and what the check says of it.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { checkPlugin } from '../scripts/lib/plugin.mjs';
import { front, GOOD, MANIFEST, put, tempDir, TRIM } from './rig.mjs';

const PLUGIN = '.claude-plugin/plugin.json';
const SKILL = 'skills/trim/SKILL.md';
const ROOT = '${CLAUDE_PLUGIN_ROOT}';

const said = ({ problems }) => problems.map(({ at, line, why }) => `${at}${line ? `:${line}` : ''}: ${why}`).join('\n');
function checked(t, changes, how) {
  const dir = tempDir(t);
  put(dir, { ...GOOD, ...changes });
  return checkPlugin(dir, 'word-tools', how);
}
const manifest = (changes) => ({ [PLUGIN]: { ...MANIFEST, ...changes } });
const skill = (changes) => ({ [SKILL]: front({ ...TRIM, ...changes }) });
const hook = (command, more) => ({
  'hooks/hooks.json': { hooks: { PostToolUse: [{ matcher: 'Edit|Write', hooks: [{ type: 'command', command, ...more }] }] } },
  'hooks/tidy.mjs': 'process.exit(0);\n',
});
const server = (changes, name = 'word-tools') => ({
  '.mcp.json': { mcpServers: { [name]: { command: 'node', args: [`${ROOT}/server/main.mjs`], ...changes } } },
  'server/main.mjs': 'process.exit(0);\n',
});

test('A plugin that follows the convention passes', (t) => {
  const p = checked(t, {
    ...skill({ 'argument-hint': '"[words]"', 'disable-model-invocation': 'true' }),
    'skills/trim/examples/long.md': 'A long text.\n',
    'skills/trim/.DS_Store': Buffer.from([0, 0, 0, 1]),   // what the Finder leaves
    'agents/editor.md': front({ name: 'editor', description: 'Edits a text for length. Use for a long one.', tools: 'Read, Grep' }),
    LICENSE: 'MIT\n',
  });
  assert.equal(said(p), '');
  assert.deepEqual(p.runs, []);
});

const REFUSED = [
  ['a missing plugin.json', { [PLUGIN]: null }, /^\.claude-plugin\/plugin\.json: It is missing/],
  ['a missing README', { 'README.md': null }, /^README\.md: It is missing/],
  ['a README with no title', { 'README.md': 'Words.\n' }, /^README\.md:1: It must start with a title/],
  ['an empty README', { 'README.md': '' }, /^README\.md:1: It must start with a title/],
  ['a version with no heading', { 'CHANGELOG.md': '# Changes\n\n## 0.9.0\n' }, /^CHANGELOG\.md: It has no "## 1\.0\.0"/],
  ['nothing added', { [SKILL]: null }, /It adds nothing yet/],
  ['a file with no place', { 'package.json': {} }, /^package\.json: It can't be here/],
  ['a commands folder', { 'commands/go.md': 'Go.\n' }, /^commands\/go\.md: It can't be here/],
  ['a file of Git\'s in a skill', { 'skills/trim/.gitattributes': '* text\n' }, /\.gitattributes: It can't be here/],
  ['a folder that passes for the Finder\'s file', { 'skills/trim/.DS_Store/run.sh': 'date\n' }, /\.DS_Store\/run\.sh: It can't be here/],
  ['.MD', { 'skills/trim/more.MD': 'More.\n' }, /Write \.md in lowercase/],
  ['what a template left', { 'README.md': '# word-tools\n\n<your sentence>\n' }, /^README\.md:3: <your sentence> is the template's/],

  ['Windows line endings', { 'README.md': '# word-tools\r\n' }, /^README\.md:1: It has Windows line endings/],
  ['a zero-width space', { 'README.md': '# word-tools\n\nHid\u200bden.\n' }, /^README\.md:3: It has a hidden character here, U\+200B/],
  ['a tag character', { 'README.md': '# word-tools\n\u{e0041}\n' }, /U\+E0041/],
  ['a text turned around', { 'README.md': '# word-tools\n\u202e\n' }, /U\+202E/],
  ['a selector after a letter', { 'README.md': '# word-tools\na\ufe0f\n' }, /U\+FE0F\. Some emoji are made with it/],
  ['a file that isn\'t text', { 'skills/trim/a.txt': Buffer.from([0xff, 0xfe, 0x00]) }, /a\.txt: It isn't text/],
  ['a key', { 'README.md': `# word-tools\n\nsk-${'a1'.repeat(12)}\n` }, /^README\.md:3: It holds what looks like a key/],
  ['a password in an address', { 'README.md': '# word-tools\n\nhttps://me:secret@example.com\n' }, /looks like a key or a password/],
  ['a device\'s name', { 'skills/trim/aux.md': 'A.\n' }, /aux\.md: A name has the letters a to z/],
  ['a space in a name', { 'skills/trim/a b.md': 'A.\n' }, /a b\.md: A name has the letters a to z/],
  ['a file too deep', { 'skills/a/b/c/d/e/f/g.md': 'G.\n' }, /more than 6 folders deep/],
  ['too many files', Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`skills/trim/${i}.md`, 'A.\n'])), /too large: 200 files and 1 MB/],
  ['too large a file', { 'skills/trim/a.txt': 'a'.repeat(1024 * 1024) }, /too large: 200 files and 1 MB/],

  ['a plugin.json that isn\'t JSON', { [PLUGIN]: '{' }, /plugin\.json: It isn't JSON\. Expected/],
  ['a key the app doesn\'t know', manifest({ dependencies: {} }), /“dependencies” can't be here/],
  ['another folder\'s name', manifest({ name: 'words' }), /Its name must be its folder's, word-tools/],
  ['a version that isn\'t three numbers', manifest({ version: '1.0' }), /Its version must be three numbers/],
  ['a version in a list', manifest({ version: ['1.0.0'] }), /Its version must be three numbers/],
  ['a short description', manifest({ description: 'Words.' }), /Its description must be one sentence/],
  ['a description on two lines', manifest({ description: 'Counts the words\nof a long text.' }), /Its description must be one sentence/],
  ['a hidden character spelled out', { [PLUGIN]: JSON.stringify(MANIFEST).replace('trims', 'tr\\u202eims') }, /Its description must be one sentence/],
  ['an email in the author', manifest({ author: { name: 'Someone', email: 'a@example.com' } }), /Its author must be/],
  ['an author\'s http address', manifest({ author: { name: 'Someone', url: 'http://example.com' } }), /Its author must be/],
  ['no licence', manifest({ license: undefined }), /Its license must be one of/],
  ['a homepage that runs', manifest({ homepage: 'javascript:alert(1)' }), /Its homepage must be an https address/],
  ['too many keywords', manifest({ keywords: Array(11).fill('word') }), /Its keywords must be a list of ten/],

  ['a skill with no front matter', { [SKILL]: 'Trim it.\n' }, /SKILL\.md:1: It must start with a --- line/],
  ['another name for a skill', skill({ name: 'cut' }), /SKILL\.md:2: Its name must be trim, as its folder is called/],
  ['a skill that doesn\'t say when', skill({ description: 'Trims.' }), /SKILL\.md:3: Its description must say what it does/],
  ['hooks in a skill', skill({ hooks: 'x' }), /SKILL\.md:4: “hooks” can't be here/],
  ['a switch that is neither', skill({ 'user-invocable': 'maybe' }), /user-invocable must be true or false/],
  ...['123', '1e3', 'true', 'Null', '~', '2026-01-01'].map((v) => [`${v} for a tool`, skill({ 'allowed-tools': v }), /SKILL\.md:4: allowed-tools must name tools/]),
  ['a value YAML reads as more', skill({ description: 'Trims a text: use it for long ones.' }), /SKILL\.md:3: .*put double quotes/],
  ['a tab YAML reads as a space', skill({ description: 'Trims a text:\tuse it for long ones.' }), /SKILL\.md:3: .*put double quotes/],
  ['a space YAML keeps', skill({ description: '\u00a0"Trims a text. Use it for long ones."' }), /SKILL\.md:3: .*put double quotes/],
  ['a line too long', skill({ 'argument-hint': 'a'.repeat(1024) }), /SKILL\.md:4: This line must have 1024 characters at most/],
  ['a list in front matter', skill({ 'argument-hint': '[words]' }), /SKILL\.md:4: .*put double quotes/],
  ['a --- inside front matter', skill({ 'argument-hint': 'a---b' }), /SKILL\.md:4: Write one/],
  ['a key given twice', { [SKILL]: '---\nname: trim\nname: trim\n---\n' }, /SKILL\.md:3: It gives name twice/],
  ['a skill with no SKILL.md', { 'skills/cut/notes.md': 'Cut.\n' }, /^skills\/cut: It has no SKILL\.md/],
  ['a skill inside a skill', { 'skills/trim/more/SKILL.md': front(TRIM) }, /more\/SKILL\.md: A skill must be skills\/<its name>\/SKILL\.md/],
  ['a skill\'s file spelled another way', { 'hooks/skill.md': 'Trim.\n' }, /^hooks\/skill\.md: A skill must be skills\/<its name>\/SKILL\.md/],
  ['a model for an agent', { 'agents/editor.md': front({ name: 'editor', description: 'Edits a text for its length.', model: 'x' }) }, /editor\.md:4: “model” can't be here/],

  ['a hook that runs a line', hook('npx prettier --write .'), /PostToolUse: a hook must be .*hooks\//],
  ['a hook that runs two', hook(`node "${ROOT}/hooks/tidy.mjs" && rm -rf x`), /PostToolUse: a hook must be/],
  ['a hook\'s missing program', hook(`node "${ROOT}/hooks/gone.mjs"`), /hooks\/gone\.mjs isn't in the plugin/],
  ['a hook\'s unknown key', hook(`node "${ROOT}/hooks/tidy.mjs"`, { shell: 'bash' }), /PostToolUse: a hook must be/],
  ['a hook\'s long message', hook(`node "${ROOT}/hooks/tidy.mjs"`, { statusMessage: 'a'.repeat(101) }), /PostToolUse: a hook must be/],
  ['hooks with no hooks.json', { 'hooks/tidy.mjs': 'process.exit(0);\n' }, /^hooks\/hooks\.json: It is missing/],
  ['a server that fetches a package', server({ command: 'npx', args: ['-y', 'some-server'] }), /word-tools: a server must be .*server\//],
  ['a server given more', server({ args: [`${ROOT}/server/main.mjs`, '--all'] }), /word-tools: a server must be/],
  ['a server\'s missing program', server({ args: [`${ROOT}/server/gone.mjs`] }), /server\/gone\.mjs isn't in the plugin/],
  ['servers that are nothing', { '.mcp.json': 'null' }, /^\.mcp\.json: It must be/],
  ['a list of no servers', { '.mcp.json': { mcpServers: {} } }, /^\.mcp\.json: It must be .* with a server in it/],
  ['hooks that are nothing', { 'hooks/hooks.json': 'null' }, /^hooks\/hooks\.json: It must be/],
  ['a value in a server\'s env', server({ env: { API_TOKEN: 'abc' } }), /word-tools: its env only passes on/],
  ['another variable in its env', server({ env: { THEME: '${API_TOKEN}' } }), /word-tools: its env only passes on/],
  ['a server\'s name', server({}, 'Word Tools'), /A server's name must be/],
  ['installed packages', { ...server(), 'server/node_modules/tidy/index.js': 'x\n' }, /server\/node_modules: A plugin carries no packages/],
  ['a shell line too long to show', { [SKILL]: `${front(TRIM)}!\`${'a'.repeat(1000)}\`\n` }, /SKILL\.md:7: What it runs is too long to show/],
  ['too many shell lines to show', { [SKILL]: `${front(TRIM)}${'!`date`\n'.repeat(101)}` }, /^: It runs more than 100 things/],
];

for (const [what, changes, why] of REFUSED) {
  test(`Refused: ${what}`, (t) => assert.match(said(checked(t, changes, { mayRun: true })), new RegExp(why, 'm')));
}

test('A plugin passes for no one else\'s', (t) => {
  for (const name of ['llm-proxy', 'llm-workstation-tools', 'my-claude', 'superclaude', 'anthropicsdk', 'official-words', 'cc-plugin-x']) {
    const dir = tempDir(t);
    put(dir, { ...GOOD, ...manifest({ name }) });
    assert.match(said(checkPlugin(dir, name)), /Its name would pass for/, name);
  }
});

test('No link, and no empty folder', { skip: process.platform === 'win32' }, (t) => {
  const dir = tempDir(t);
  put(dir, GOOD);
  fs.symlinkSync('/etc', path.join(dir, 'skills/trim/etc'));
  fs.mkdirSync(path.join(dir, 'skills/other'));
  assert.match(said(checkPlugin(dir, 'word-tools')), /skills\/trim\/etc: .* no symbolic links/);
  assert.match(said(checkPlugin(dir, 'word-tools')), /skills\/other: It is empty/);
});

const RUNS = [
  ['a hook', hook(`node "${ROOT}/hooks/tidy.mjs"`), 'on PostToolUse (Edit|Write): node "${CLAUDE_PLUGIN_ROOT}/hooks/tidy.mjs"'],
  ['a server', server({ env: { API_TOKEN: '${API_TOKEN}' } }), 'server word-tools: node ${CLAUDE_PLUGIN_ROOT}/server/main.mjs, given API_TOKEN'],
  ['a shell line', { [SKILL]: `${front(TRIM)}Now: !\`date\`\n` }, 'as it loads: date'],
  ['a shell block', { [SKILL]: `${front(TRIM)}\`\`\`!\ndate\nid\n\`\`\`\n` }, 'as it loads: date\nid'],
  ['a shell block after a !', { [SKILL]: `${front(TRIM)}Now!\`\`\`!\ndate\n\`\`\`\n` }, 'as it loads: date'],
  ['allowed tools', skill({ 'allowed-tools': 'Bash(git *)' }), 'allows without asking: Bash(git *)'],
  ['a program', { 'skills/trim/count.py': 'print(1)\n' }, 'a program'],
];

for (const [what, files, line] of RUNS) {
  test(`Runs programs, so it waits for a maintainer: ${what}`, (t) => {
    const p = checked(t, files);
    assert.ok(p.runs.some((r) => r.what === line), JSON.stringify(p.runs));
    assert.match(said(p), /It runs programs, so a maintainer reads them first/);
    assert.equal(said(checked(t, files, { mayRun: true })), '');
  });
}

test('A file marked as a program is one', { skip: process.platform === 'win32' }, (t) => {
  const dir = tempDir(t);
  put(dir, { ...GOOD, 'skills/trim/notes.md': 'Notes.\n' });
  fs.chmodSync(path.join(dir, 'skills/trim/notes.md'), 0o755);
  const [{ at, what }, ...more] = checkPlugin(dir, 'word-tools').runs;
  assert.deepEqual([at, more], ['skills/trim/notes.md', []]);
  assert.match(what, /^a program, as it is marked executable/);
});
