// What a plugin runs on a person's computer: its hooks, its MCP servers, the shell lines and allowed tools of its
// skills, and any program it carries. A hook or a server is one program of the plugin's own, started by an interpreter
// and nothing else, so what a maintainer reads is what runs, never a package fetched as it starts.

import { lineAt } from './files.mjs';
import { front } from './front.mjs';
import { fits, isLine, isName, isObject, NAME_RULE } from './shape.mjs';

export const HOOKS = 'hooks/hooks.json';
export const SERVERS = '.mcp.json';

const INTERPRETERS = 'node|python3|bash|sh';
const HOOK_COMMAND = new RegExp(`^(?:${INTERPRETERS}) "\\$\\{CLAUDE_PLUGIN_ROOT\\}/(hooks/[^"$\`\\\\]+)"$`);
const SERVER_COMMAND = new RegExp(`^(?:${INTERPRETERS})$`);
const SERVER_ARG = /^\$\{CLAUDE_PLUGIN_ROOT\}\/(server\/[^$]+)$/;
const VARIABLE = /^[A-Z][A-Z0-9_]{0,59}$/;
const OPTION = /^\$\{user_config\.\w+\}$/;   // which one: options.mjs checks

// What a skill runs as it loads: !`…`, or a block that opens with ```!
export const SHELL = /```!([\s\S]*?)(?:```|$)|!`(?!``!)([^`]*)/g;
// Files that are only read: these kinds, and a tool's icon, which tools.mjs holds to shapes. One of any other may be run.
const READ_ONLY = /(?:^|\/)(?:LICENSE|NOTICE)$|\.(?:md|txt|json|csv|tsv|yaml|yml|toml)$|^app\/[^/]+\.svg$/;
const SHOWS = { lines: 100, long: 900 };   // the most the app can show a person before they install it

const A_HOOK = 'a hook must be { "type": "command", "command": "node \\"${CLAUDE_PLUGIN_ROOT}/hooks/….mjs\\"" }, '
  + 'and may add only "timeout" and "statusMessage"';
const A_SERVER = 'a server must be { "command": "node", "args": ["${CLAUDE_PLUGIN_ROOT}/server/….mjs"] }, and may add only "env"';
const ITS_ENV = 'its env only passes on what the person has set, as in "API_TOKEN": "${API_TOKEN}", or "${user_config.api_token}" for an option of the plugin\'s';

function parsed(files, at, say) {
  try { return JSON.parse(files.get(at).text); } catch (err) { say(at, `It isn't JSON. ${err.message}.`); }
  return undefined;
}

function* hooks(files, say) {
  const v = parsed(files, HOOKS, say);
  if (v === undefined) return;
  if (!fits(v, { 'description?': 'string', hooks: 'object' })) return say(HOOKS, 'It must be { "hooks": { … } }.');
  for (const [event, groups] of Object.entries(v.hooks)) {
    const isGroup = (g) => fits(g, { 'matcher?': 'string', hooks: 'list' }) && (g.matcher ?? '').length <= 200;
    if (!/^[A-Z][A-Za-z]{1,40}$/.test(event) || !Array.isArray(groups) || !groups.every(isGroup)) {
      say(HOOKS, `${event}: an event has a list of { "matcher": …, "hooks": [ … ] }.`);
      continue;
    }
    for (const [g, h] of groups.flatMap((x) => x.hooks.map((y) => [x, y]))) {
      const isHook = fits(h, { type: 'string', command: 'string', 'timeout?': 'number', 'statusMessage?': 'string' })
        && h.type === 'command' && (h.statusMessage === undefined || isLine(h.statusMessage, 100));
      const program = isHook && HOOK_COMMAND.exec(h.command)?.[1];
      if (!program) say(HOOKS, `${event}: ${A_HOOK}.`);
      else if (!files.has(program)) say(HOOKS, `${event}: ${program} isn't in the plugin.`);
      else yield { at: HOOKS, what: `on ${event}${g.matcher ? ` (${g.matcher})` : ''}: ${h.command}` };
    }
  }
}

function* servers(files, say) {
  const v = parsed(files, SERVERS, say);
  if (v === undefined) return;
  if (!fits(v, { mcpServers: 'object' }) || !Object.keys(v.mcpServers).length) return say(SERVERS, 'It must be { "mcpServers": { … } }, with a server in it.');
  for (const [name, s] of Object.entries(v.mcpServers)) {
    const isServer = fits(s, { command: 'string', args: 'list', 'env?': 'object' }) && SERVER_COMMAND.test(s.command);
    const program = isServer && s.args.length === 1 && isLine(s.args[0], 500) && SERVER_ARG.exec(s.args[0])?.[1];
    const env = Object.entries(s?.env ?? {});
    if (!isName(name)) say(SERVERS, `A server's name must be ${NAME_RULE}.`);
    else if (!program) say(SERVERS, `${name}: ${A_SERVER}.`);
    else if (!files.has(program)) say(SERVERS, `${name}: ${program} isn't in the plugin.`);
    else if (env.length > 20 || !env.every(([k, x]) => VARIABLE.test(k) && (x === `\${${k}}` || OPTION.test(x)))) say(SERVERS, `${name}: ${ITS_ENV}.`);
    else yield { at: SERVERS, what: `server ${name}: ${s.command} ${s.args[0]}${env.length ? `, given ${env.map(([k, x]) => (OPTION.test(x) ? `${k}=${x}` : k)).join(', ')}` : ''}` };
  }
}

function* inSkill(at, text) {
  for (const m of text.matchAll(SHELL)) yield { at, line: lineAt(text, m.index), what: `as it loads: ${(m[1] ?? m[2]).trim()}` };
  const tools = front(text).fields?.get('allowed-tools');
  if (tools) yield { at, line: tools.line, what: `allows without asking: ${tools.value}` };
}

function* everything(files, say) {
  if (files.has(HOOKS)) yield* hooks(files, say);
  if (files.has(SERVERS)) yield* servers(files, say);
  for (const [at, { text, executable }] of files) {
    if (at.endsWith('/SKILL.md')) yield* inSkill(at, text);
    if (!READ_ONLY.test(at)) yield { at, what: 'a program' };
    else if (executable) yield { at, what: 'a program, as it is marked executable (chmod -x takes that off)' };
  }
}

// { runs, problems }, each a list of { at, line?, … }.
export function whatRuns(files) {
  const runs = [];
  const problems = [];
  const say = (at, why, line) => problems.push({ at, line, why });
  for (const run of everything(files, say)) {
    if (runs.length === SHOWS.lines) {
      say('', `It runs more than ${SHOWS.lines} things, too many to show.`);
      break;
    }
    runs.push(run);
    if (run.what.length > SHOWS.long) say(run.at, 'What it runs is too long to show. Put it in a program of its own.', run.line);
  }
  return { runs, problems };
}
