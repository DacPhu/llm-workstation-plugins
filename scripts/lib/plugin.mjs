// One plugin's folder against docs/convention.md: its files, its plugin.json, its README and CHANGELOG, each skill and
// agent, what it runs, what it asks people to set, and the tools it adds to the app.

import { lineAt, readFolder } from './files.mjs';
import { front } from './front.mjs';
import { MANIFEST, readManifest } from './manifest.mjs';
import { checkNamed, whatItAsks } from './options.mjs';
import { HOOKS, SERVERS, whatRuns } from './runs.mjs';
import { isName, isSentence, NAME_RULE } from './shape.mjs';
import { TOOLS as APP_TOOLS, whatShows } from './tools.mjs';

// Where a file may be: the app refuses a plugin with a part it can't show. No other name starts with a dot, since Git
// reads files of its own from any folder.
const PLACE = new RegExp(`^(?:${[
  '\\.claude-plugin/plugin\\.json',
  'README\\.md',
  'CHANGELOG\\.md',
  '(?:LICENSE|NOTICE)(?:\\.md|\\.txt)?',
  '\\.mcp\\.json',
  'app/(?:tools\\.json|[^/.]+\\.svg)',
  'agents/[^/.][^/]*\\.md',
  '(?:skills/[^/.][^/]*|hooks|server)(?:/[^/.][^/]*)+',
].join('|')})$`);

const SKILL = /^skills\/([^/]+)\/SKILL\.md$/;
const SKILL_KEYS = ['name', 'description', 'argument-hint', 'disable-model-invocation', 'user-invocable', 'allowed-tools'];
const AGENT = /^agents\/([^/]+)\.md$/;
const AGENT_KEYS = ['name', 'description', 'tools', 'disallowedTools'];
const SWITCHES = ['disable-model-invocation', 'user-invocable'];
const TOOLS = ['allowed-tools', 'tools', 'disallowedTools'];
const A_TOOL = /^(?!(?:true|false|null)$)[a-z]/i;   // never what YAML reads as a number, a date, true or nothing
const PLACEHOLDER = /<your [^<>\n]*>/gi;   // what a template leaves to fill in
const filled = (left) => (left === '<your site>' ? 'play.example.com' : 'What its author writes');

// A skill's or an agent's front matter: `name` is its folder's or its file's.
function described(at, text, name, keys, say) {
  const { fields, line, why } = front(text);
  if (!fields) return say(at, why, line);
  for (const [key, { value, line: on }] of fields) {
    if (!keys.includes(key)) say(at, `“${key}” can't be here. Its front matter has ${keys.join(', ')}.`, on);
    else if (SWITCHES.includes(key) && !/^(?:true|false)$/.test(value)) say(at, `${key} must be true or false.`, on);
    else if (TOOLS.includes(key) && !A_TOOL.test(value)) say(at, `${key} must name tools, such as Read or Bash(wc *).`, on);
  }
  const [named, about] = ['name', 'description'].map((key) => fields.get(key) ?? { line: 1 });
  if (named.value !== name) say(at, `Its name must be ${name}, as its ${SKILL.test(at) ? 'folder' : 'file'} is called.`, named.line);
  else if (!isName(name)) say(at, `Its name must be ${NAME_RULE}.`, named.line);
  if (!isSentence(about.value, 1000)) say(at, 'Its description must say what it does and when to use it, in 20 to 1000 characters that start with a letter.', about.line);
}

function skillsAndAgents(files, say) {
  for (const [at, { text }] of files) {
    const [, agent] = AGENT.exec(at) ?? [];
    const [, skill] = SKILL.exec(at) ?? [];
    if (agent) described(at, text, agent, AGENT_KEYS, say);
    if (skill) described(at, text, skill, SKILL_KEYS, say);
  }
  const folders = new Set([...files.keys()].map((at) => /^skills\/[^/]+(?=\/)/.exec(at)?.[0]).filter(Boolean));
  for (const at of folders) if (!files.has(`${at}/SKILL.md`)) say(at, 'It has no SKILL.md.');
}

// { manifest, files, bytes, runs, shows, asks, problems, waits }. `shows`: the sites its tools open; `asks`: the options it
// has people set. `mayRun`: a maintainer said it may run programs; `waits`: none has yet, which is the last of its
// problems. `template`: its placeholders are still to be filled in.
export function checkPlugin(dir, name, { mayRun = false, template = false } = {}) {
  const { files, bytes, problems } = readFolder(dir);
  const say = (at, why, line) => problems.push({ at, line, why });
  if (template) for (const f of files.values()) f.text = f.text.replace(PLACEHOLDER, filled);
  // A file's text, or '' once it is said to be missing.
  const need = (at, why) => {
    if (!files.has(at)) say(at, `It is missing. ${why}`);
    return files.get(at)?.text ?? '';
  };
  const hasIn = (folder) => [...files.keys()].some((at) => at.startsWith(folder));

  for (const [at, { text }] of files) {
    if (!PLACE.test(at)) say(at, 'It can\'t be here. See "What a plugin holds" in docs/convention.md.');
    else if (/\.md$/i.test(at) && !at.endsWith('.md')) say(at, 'Write .md in lowercase.');
    else if (/\/skill\.md$/i.test(at) && !SKILL.test(at)) say(at, 'A skill must be skills/<its name>/SKILL.md, spelled so.');
    for (const left of text.matchAll(PLACEHOLDER)) say(at, `${left[0]} is the template's. Write your own here.`, lineAt(text, left.index));
  }

  const { manifest, wrong } = readManifest(need(MANIFEST, 'It says what the plugin is.'), name);
  if (files.has(MANIFEST)) for (const why of wrong) say(MANIFEST, why);
  const readme = need('README.md', 'Say what the plugin does and how to use it.');
  if (files.has('README.md') && !/^# \S/.test(readme)) {
    say('README.md', 'It must start with a title: # and a name.', 1);
  }
  const changes = need('CHANGELOG.md', 'Say what each version changed.').split('\n');
  if (files.has('CHANGELOG.md') && manifest.version && !changes.includes(`## ${manifest.version}`)) {
    say('CHANGELOG.md', `It has no "## ${manifest.version}" heading, for the version in plugin.json.`);
  }
  skillsAndAgents(files, say);
  if (hasIn('hooks/')) need(HOOKS, 'It says what in hooks/ runs, and when.');
  if (hasIn('server/')) need(SERVERS, 'It says what in server/ runs.');
  if (hasIn('app/')) need(APP_TOOLS, 'It says what in app/ is.');
  if (!hasIn('skills/') && !hasIn('agents/') && !files.has(SERVERS) && !files.has(HOOKS) && !files.has(APP_TOOLS)) {
    say('', 'It adds nothing yet: no skill, agent, server, hook or tool.');
  }
  const shows = whatShows(files, say);
  checkNamed(files, manifest.userConfig, say);

  const { runs, problems: unsafe } = whatRuns(files);
  problems.push(...unsafe);
  const waits = runs.length > 0 && !mayRun;
  if (waits) {
    say('', 'It runs programs, so a maintainer reads them first. See "Plugins that run programs" in CONTRIBUTING.md.');
  }
  return { manifest, files, bytes, runs, shows, asks: whatItAsks(manifest.userConfig), problems, waits };
}
