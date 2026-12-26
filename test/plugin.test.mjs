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
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" '
  + 'stroke-linecap="round" stroke-linejoin="round">';
const icon = (...shapes) => [SVG, ...shapes, '</svg>', ''].join('\n');
const SITE = { start: 'https://play.example.com/', hosts: ['play.example.com'] };
const CODE = { characters: 'digits', shortest: 4, longest: 8, parameter: 'code' };
const BOX = { label: 'Room code', hint: 'Join a room with the code on its screen.', button: 'Join', code: CODE };
const RACE = { id: 'word-race', title: 'Word race', icon: 'race.svg', width: 420, site: SITE, box: BOX };
const tools = (...all) => ({ 'app/tools.json': { tools: all }, 'app/race.svg': icon('  <circle cx="8" cy="8" r="5.75"/>') });
const tool = (changes) => tools({ ...RACE, ...changes });
const site = (changes) => tool({ site: { ...SITE, ...changes } });
const box = (changes) => tool({ box: { ...BOX, ...changes } });
const code = (changes) => box({ code: { ...CODE, ...changes } });
const drawn = (...shapes) => ({ ...tool(), 'app/race.svg': icon(...shapes) });
const NUMBER = { type: 'number', title: 'Most words', description: 'A text is shortened to this many words.', min: 10, max: 5000, default: 500 };
const TEXT = { type: 'string', title: 'Tone', description: 'How a shortened text sounds to its reader.' };
const asks = (userConfig) => manifest({ userConfig });
const named = (at, userConfig, text) => ({ ...asks(userConfig), [at]: text });
const inSkill = (userConfig, text) => named(SKILL, userConfig, `${front(TRIM)}${text}\n`);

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

test('A plugin may only add tools to the app, two at most, each with a box or none', (t) => {
  const board = {
    id: 'board', title: 'Bảng chữ', icon: 'board.svg', width: 720,
    site: { start: 'https://b.example.org/go?lang=en', hosts: ['a.example.com', 'b.example.org'] },
  };
  const p = checked(t, {
    [SKILL]: null,
    ...tools(RACE, board),
    'app/board.svg': icon(
      '<rect x="2.25" y="2.75" width="11.5" height="8.5" rx="1" fill="currentColor"/>', '<path d="M8 11.25v2.5"/>',
      '<line x1="1" y1="2" x2="3" y2="4" stroke="none"/>', '<polyline points="6,11 8,10"/>', '<polygon points="1 1 2 2 1 2"/>',
    ),
  });
  assert.equal(said(p), '');
  assert.deepEqual([p.runs, p.shows], [[], [
    'Word race, at https://play.example.com/, on play.example.com. Its box says: “Join a room with the code on its screen.”, “Room code”, “Join”',
    'Bảng chữ, at https://b.example.org/go?lang=en, on a.example.com, b.example.org',
  ]]);
});

test('A plugin may have people set options, and name them in a server\'s env and in a skill\'s text', (t) => {
  const p = checked(t, {
    ...inSkill({
      most_words: NUMBER, tone: { ...TEXT, options: ['plain', 'warm'], default: 'plain' }, links: { ...TEXT, type: 'boolean', title: 'Links', default: false },
      folder: { ...TEXT, type: 'directory', title: 'Folder' }, size: { ...TEXT, title: 'Size', options: ['small', 'large'], required: true }, api_token: { ...TEXT, title: 'API token', sensitive: true, required: true },
    }, 'Keep it ${user_config.tone}, under ${user_config.most_words} words.'),
    'README.md': '# word-tools\n\nSet `${user_config.anything}`, as the convention writes it.\n',
    ...server({ env: { API_TOKEN: '${user_config.api_token}', HOME: '${HOME}' } }),
  }, { mayRun: true });
  assert.equal(said(p), '');
  assert.deepEqual([p.asks[0], p.asks[5]], ['Most words (most_words, 500 until set): A text is shortened to this many words.', 'API token (api_token, a secret, needed): How a shortened text sounds to its reader.']);
  assert.deepEqual(p.runs[0].what, 'server word-tools: node ${CLAUDE_PLUGIN_ROOT}/server/main.mjs, given API_TOKEN=${user_config.api_token}, HOME');
});

const REFUSED = [
  ['a missing plugin.json', { [PLUGIN]: null }, /^\.claude-plugin\/plugin\.json: It is missing/],
  ['a missing README', { 'README.md': null }, /^README\.md: It is missing/],
  ['a README with no title', { 'README.md': 'Words.\n' }, /^README\.md:1: It must start with a title/],
  ['an empty README', { 'README.md': '' }, /^README\.md:1: It must start with a title/],
  ['a version with no heading', { 'CHANGELOG.md': '# Changes\n\n## 0.9.0\n' }, /^CHANGELOG\.md: It has no "## 1\.0\.0"/],
  ['nothing added', { [SKILL]: null }, /It adds nothing yet: no skill, agent, server, hook or tool/],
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

  ['settings that are nothing', asks({}), /plugin\.json: Its userConfig must be .*, with 1 to 20 options in it/],
  ['settings in a list', asks([NUMBER]), /plugin\.json: Its userConfig must be/],
  ['21 options', asks(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`a${i}`, NUMBER]))), /plugin\.json: Its userConfig must be/],
  ...['mostWords', '1st', 'a-b', '__proto__', 'a'.repeat(41)].map((key) => [`${key} for an option`, { [PLUGIN]: JSON.stringify(MANIFEST).replace(/}$/, `,"userConfig":{"${key}":${JSON.stringify(NUMBER)}}}`) },
    /plugin\.json: userConfig: “.*” must be a name of lowercase letters/]),
  ['an option with another key', asks({ most_words: { ...NUMBER, multiple: true } }), /plugin\.json: userConfig, most_words: an option must be \{ "type"/],
  ['an option with no title', asks({ most_words: { ...NUMBER, title: undefined } }), /most_words: an option must be/],
  ['a server given an option that isn\'t there', { ...asks({ tone: TEXT }), ...server({ env: { A: '${user_config.nope}' } }) }, /^\.mcp\.json:1: plugin\.json's userConfig has no option “nope”/],
  ['a server given part of an option', { ...asks({ tone: { ...TEXT, required: true } }), ...server({ env: { A: 'x${user_config.tone}' } }) }, /word-tools: its env only passes on/],
  ['an option with no value for a server', { ...asks({ tone: TEXT }), ...server({ env: { TONE: '${user_config.tone}' } }) }, /^\.mcp\.json:1: tone must be required or have a default/],
  ['an option with no value for a skill', inSkill({ tone: TEXT }, '${user_config.tone}'), /^skills\/trim\/SKILL\.md:7: tone must be required or have a default/],
  ['an option no one closed', inSkill({ most_words: NUMBER }, '${user_config.most_words'), /SKILL\.md:7: plugin\.json's userConfig has no option/],
  ['a secret in a skill', inSkill({ key: { ...TEXT, sensitive: true, required: true } }, '${user_config.key}'), /SKILL\.md:7: key is a secret/],
  ['an option for a shell', inSkill({ most_words: NUMBER }, 'Now: !`head -n ${user_config.most_words} a.txt`'), /SKILL\.md:7: Only a server's env and the text of a SKILL\.md/],
  ['an option for a shell block', inSkill({ most_words: NUMBER }, '```!\nhead -n ${user_config.most_words}\n```'), /SKILL\.md:8: Only a server's env/],
  ['an option in front matter', { ...asks({ most_words: NUMBER }), ...skill({ 'allowed-tools': 'Bash(head -n ${user_config.most_words} *)' }) }, /SKILL\.md:4: Only a server's env/],
  ['an option in a hook\'s message', { ...asks({ most_words: NUMBER }), ...hook(`node "${ROOT}/hooks/tidy.mjs"`, { statusMessage: '${user_config.most_words}' }) }, /^hooks\/hooks\.json:1: Only a server's env/],
  ['an option in a file beside a skill', named('skills/trim/more.md', { most_words: NUMBER }, '${user_config.most_words}\n'), /^skills\/trim\/more\.md:1: Only a server's env/],

  ['a tools.json that isn\'t JSON', { ...tool(), 'app/tools.json': '{' }, /^app\/tools\.json: It isn't JSON\. Expected/],
  ['no tools', tools(), /^app\/tools\.json: It must be .*, with one or two tools in it/],
  ['three tools', tools(RACE, RACE, RACE), /^app\/tools\.json: It must be .*, with one or two tools in it/],
  ['two tools of one id', tools(RACE, { ...RACE, title: 'Other' }), /^app\/tools\.json: Its two tools have one id/],
  ['two tools of one title', tools(RACE, { ...RACE, id: 'other', title: 'WORD-RACE!' }), /^app\/tools\.json: Its two tools have one title/],
  ['an icon with no tools.json', { 'app/race.svg': icon('<path d="M1 1"/>') }, /^app\/tools\.json: It is missing\. It says what in app\/ is/],
  ['an icon no tool has', { ...tool(), 'app/more.svg': icon('<path d="M1 1"/>') }, /^app\/more\.svg: No tool in app\/tools\.json has it as its icon/],
  ['a page in app/', { ...tool(), 'app/index.html': '<p>\n' }, /^app\/index\.html: It can't be here/],
  ['an icon drawn at another size', { ...tool(), 'app/race.svg': '<svg viewBox="0 0 24 24">\n</svg>\n' }, /^app\/race\.svg:1: Its first line must be <svg xmlns/],
  ['an icon with an event', { ...tool(), 'app/race.svg': icon('<path d="M1 1"/>').replace('<svg', '<svg onload="x"') }, /^app\/race\.svg:1: Its first line must be/],
  ['an icon with no shape', drawn(), /^app\/race\.svg:2: It must have a shape on each line/],
  ['an icon left open', { ...tool(), 'app/race.svg': `${SVG}\n<path d="M1 1"/>\n` }, /^app\/race\.svg:2: It must have a shape on each line/],
  ['a huge icon', drawn(`<path d="M1 1${'h1'.repeat(3000)}"/>`), /^app\/race\.svg: It is over 4 KB/],
];

// A tool has no key for a lock, a script, a style or a pattern, and leaves none of its own out.
const ODD_TOOLS = [
  tool({ sandbox: false }), tool({ preload: 'x.js' }), site({ css: 'a{}' }), box({ html: '<b>' }), code({ pattern: '.*' }),
  tool({ site: undefined }), box({ code: undefined }), site({ hosts: 'play.example.com' }), tool({ box: null }),
];
for (const files of ODD_TOOLS) {
  const [given] = files['app/tools.json'].tools;
  REFUSED.push([`a tool of another shape: ${JSON.stringify(given).slice(75)}`, files, /^app\/tools\.json: word-race: a tool must be \{ "id"/]);
}

// What a tool's keys don't take.
const VALUES = [
  ['its id', (id) => tool({ id }), ['Word race', 'con', 'a'.repeat(41)]],
  ['its icon', (at) => tool({ icon: at }), ['race.png', '../race.svg', 'Race.svg', 'other.svg']],
  ['its width', (width) => tool({ width }), [359, 721, 420.5]],
  ['its hosts', (hosts) => site({ hosts }), [
    [], [7], ['*.example.com'], ['example'], ['Play.example.com'], ['play.example.com.'], ['play.example.com:443'], ['127.0.0.1'], ['0x7f.1'], ['[::1]'],
    ['nas.local'], ['a.localhost'], ['printer.home.arpa'], ['xn--caf-dma.example.com'], ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => `${n}.example`),
    ['play.example.com', 'play.example.com'],
  ]],
  ['its start', (start) => site({ start }), [
    'http://play.example.com/', 'https://play.example.com', 'https://play.example.com:8443/', 'https://me@play.example.com/', 'https://play.example.com/#a',
    'https://play.example.com/a b', 'https://www.example.com/', 'https://play.example.com.example.org/', 'javascript:alert(1)', 'play.example.com',
  ]],
  ['its code\'s characters', (characters) => code({ characters }), ['any', '[0-9]']],
  ['its code\'s shortest and longest', (lengths) => code(lengths), [{ shortest: 0 }, { longest: 33 }, { shortest: 9 }]],
  ['its code\'s parameter', (parameter) => code({ parameter }), ['', '1code', 'code&x', 'a'.repeat(33)]],
];
for (const [what, given, values] of VALUES) {
  test(`Refused, with the rule: ${what}`, (t) => {
    for (const v of values) assert.match(said(checked(t, given(v))), new RegExp(`^app/tools\\.json: (?:word-race|tool 1): ${what} must be `, 'm'), JSON.stringify(v));
  });
}

// What an option's keys don't take.
const plain = { min: undefined, max: undefined, default: undefined };
const SETTINGS = [
  ['its type', (type) => ({ ...NUMBER, type }), ['text', 'Number', 'constructor']],
  ['its title', (title) => ({ ...NUMBER, title }), ['', ' Most', 'Most\u200b', 'Two\nlines', 'a'.repeat(41)]],
  ['its description', (description) => ({ ...NUMBER, description }), ['Words.', 'a'.repeat(201)]],
  ['its options', (options) => ({ ...TEXT, options }), [[], ['one'], ['a', 'A'], ['a', ' b'], ['a', 7], ['a', 'b'.repeat(41)], Array.from({ length: 21 }, (_, i) => `${i}`), ['a', '${HOME}']]],
  ['its options', (more) => ({ ...NUMBER, ...plain, ...more }), [{ options: ['1', '2'] }]],
  ['with options, it', (more) => ({ ...TEXT, options: ['a', 'b'], ...more }), [{}, { required: false }]],
  ['its min and max', (more) => ({ ...NUMBER, ...plain, ...more }), [{ min: 3, max: 2 }, { type: 'string', min: 1 }, { type: 'boolean', max: 1 }]],
  ['a sensitive one', (more) => ({ ...TEXT, sensitive: true, ...more }), [{ type: 'number' }, { type: 'file' }, { options: ['a', 'b'] }, { default: 'x' }]],
  ['its default', (more) => ({ ...NUMBER, ...plain, ...more }), [
    { default: '7' }, { default: 7, min: 8 }, { default: 7, max: 6 }, { type: 'string', default: '' }, { type: 'string', default: 'Two\nlines' }, { type: 'string', default: 'a'.repeat(201) }, { type: 'string', default: 'in ${HOME}' },
    { type: 'string', options: ['a', 'b'], default: 'c' }, { type: 'boolean', default: 'true' }, { type: 'directory', default: '~/Documents' }, { type: 'file', default: '/etc/hosts' },
  ]],
];
for (const [what, given, values] of SETTINGS) {
  test(`Refused, with the rule: ${what}, of an option`, (t) => {
    for (const v of values) assert.match(said(checked(t, asks({ most_words: given(v) }))), new RegExp(`plugin\\.json: userConfig, most_words: ${what} must be `, 'm'), JSON.stringify(v));
  });
}

// What people read on a tool: which of its texts, the rule, and texts that aren't so. The app refuses the same, in the
// same sentences.
const ALL = ['title', 'label', 'hint', 'button'];
const read = (key, v) => (key === 'title' ? tool({ title: v }) : box({ [key]: v }));
const A_LINE = (max) => `a plain line of ${max} characters at most that starts with a letter or a digit`;
const NO_LINE = ['', ' a', 'a ', 'a  b', 'a\nb', 'a\u00a0b', 'a\u200bb', 'a\ufe0f', '-a', '→', '<b>a</b>', 'a “b”', 'a "b"', 'a ℹ️'];
const TEXTS = [
  [['title'], `${A_LINE(24)}, with no sign but & ' + - and !`, [...NO_LINE, 'a'.repeat(25), 'Race.', 'Race: on', 'Race? On', 'a/b']],
  [['label'], A_LINE(24), [...NO_LINE, 'a'.repeat(25)]],
  [['hint'], A_LINE(100), [...NO_LINE, 'a'.repeat(101)]],
  [['button'], A_LINE(12), [...NO_LINE, 'a'.repeat(13)]],
  [ALL, 'in one alphabet, with no Latin letter beside a Cyrillic or a Greek one', ['S\u0435ttings', '\u039aahoot', 'PIN \u0438\u0433\u0440\u044b']],
  [ALL, 'free of the names LLM Workstation, Claude, Anthropic, Codex, ChatGPT, Gemini and Antigravity', [
    'My Claude', 'Cl\u00e1ude\'s', '\uff23laude', 'Anthropic', 'codex-2', 'Chat GPT', 'Gemini3', 'Antigravity',
  ]],
  [['title', 'hint'], 'free of the names LLM Workstation, Claude, Anthropic, Codex, ChatGPT, Gemini and Antigravity', ['LLM-Workstation']],
  [['title'], 'a name of its own, not one of the app\'s', ['settings', 'Set-tings!', '\uff33ettings', 'Memory + Cowork']],
];
for (const [keys, rule, values] of TEXTS) {
  for (const key of keys) {
    const what = key === 'title' ? 'its title' : `its box's ${key}`;
    test(`Refused, with the rule: ${what} must be ${rule}`, (t) => {
      for (const v of values) assert.ok(said(checked(t, read(key, v))).split('\n').includes(`app/tools.json: word-race: ${what} must be ${rule}.`), JSON.stringify(v));
    });
  }
}

test('What people read on a tool may be in any language, with plain punctuation', (t) => {
  for (const [key, ...texts] of [
    ['title', 'Đố vui 24', 'Who\'s who +1!', 'Вопросы', 'क्विज़', 'Claudette', 'Jeanclaude', 'Mapping', 'LLM quiz'],
    ['label', 'Mã phòng (4/8)'], ['hint', 'Your friend’s code: 4 to 8 digits, or its link; then Join!'], ['button', 'Войти'],
  ]) for (const v of texts) assert.equal(said(checked(t, read(key, v))), '', v);
});

test('An icon has shapes and their numbers, a line for each, and nothing else', (t) => {
  for (const line of [
    '<script>alert(1)</script>', '<style>a{}</style>', '<image href="https://example.com/a.png"/>', '<use href="#a"/>', '<g><path d="M1 1"/></g>',
    '<path d="M1 1"/><path d="M2 2"/>', '<!-- a -->', '&lt;', '', '<path d="M1 1" onload="x"/>', '<path d="M1 1" style="fill:red"/>',
    '<path d="M1 1" fill="url(#a)"/>', '<path d="M1 1" transform="scale(9)"/>', '<path d="M1 1" d="M2 2"/>', '<path d="1 1"/>', '<path/>',
    '<circle r="1e9"/>', '<circle r="100"/>', '<constructor a="1"/>', '<path constructor="1"/>',
  ]) assert.match(said(checked(t, drawn('<path d="M1 1h2"/>', line))), /^app\/race\.svg:3: This line must be one path, circle, rect/, line);
});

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
  for (const file of ['skills/trim/notes.md', 'app/race.svg']) {
    const dir = tempDir(t);
    put(dir, { ...GOOD, ...tool(), 'skills/trim/notes.md': 'Notes.\n' });
    fs.chmodSync(path.join(dir, file), 0o755);
    const [{ at, what }, ...more] = checkPlugin(dir, 'word-tools').runs;
    assert.deepEqual([at, more], [file, []]);
    assert.match(what, /^a program, as it is marked executable/);
  }
});
