// A plugin's .claude-plugin/plugin.json: what it is, who made it, and under which licence. Its keys are ones both Claude
// Code and LLM Workstation read; a plugin's parts are found by their folders, never named here.

import { wrongOptions } from './options.mjs';
import { fits, isLine, isName, isObject, isSentence, NAME_RULE } from './shape.mjs';

export const MANIFEST = '.claude-plugin/plugin.json';
const KEYS = ['name', 'version', 'description', 'author', 'license', 'homepage', 'repository', 'keywords', 'userConfig'];
const LICENCES = ['0BSD', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'CC0-1.0', 'CC-BY-4.0', 'ISC', 'MIT', 'MPL-2.0', 'Unlicense'];

// Names that would pass for the app's or for Claude Code's own.
const TAKEN = /^(?:llm-proxy|llm-workstation|cc-plugin|official)(?:-|$)|claude|anthropic/;
const VERSION = /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;

// Why a plugin can't have this name, or undefined.
export function badName(name) {
  if (!isName(name)) return `Its name must be ${NAME_RULE}.`;
  return TAKEN.test(name) ? 'Its name would pass for one of the app\'s or Claude Code\'s own.' : undefined;
}

const isHttps = (v) => isLine(v, 300) && URL.canParse(v) && new URL(v).protocol === 'https:';
const isAuthor = (v) => fits(v, { name: 'string', 'url?': 'string' }) && isLine(v.name, 60) && (v.url === undefined || isHttps(v.url));
const areKeywords = (v) => Array.isArray(v) && v.length <= 10 && v.every((k) => isLine(k, 30));

// Whether version `a` comes after `b`.
export function isLater(a, b) {
  const [x, y] = [a, b].map((v) => VERSION.exec(v).slice(1).map(Number));
  const at = x.findIndex((n, i) => n !== y[i]);
  return at >= 0 && x[at] > y[at];
}

// plugin.json as read, and what is wrong with it. `folder`: the name of the folder it is in.
export function readManifest(text, folder) {
  let m;
  let why = 'It must be a JSON object.';
  try { m = JSON.parse(text); } catch (err) { why = `It isn't JSON. ${err.message}.`; }
  if (!isObject(m)) return { manifest: {}, wrong: [why] };
  const other = Object.keys(m).find((k) => !KEYS.includes(k));
  const rules = [
    [other === undefined, `“${other}” can't be here. Its keys are ${KEYS.join(', ')}.`],
    [!badName(m.name), badName(m.name)],
    [m.name === folder, `Its name must be its folder's, ${folder}.`],
    [isLine(m.version, 20) && VERSION.test(m.version), 'Its version must be three numbers, such as 1.0.0.'],
    [isSentence(m.description, 200), 'Its description must be one sentence of 20 to 200 characters that starts with a letter.'],
    [isAuthor(m.author), 'Its author must be { "name": "…" }, with an https "url" if you like, and nothing else.'],
    [LICENCES.includes(m.license), `Its license must be one of ${LICENCES.join(', ')}.`],
    [m.homepage === undefined || isHttps(m.homepage), 'Its homepage must be an https address.'],
    [m.repository === undefined || isHttps(m.repository), 'Its repository must be an https address.'],
    [m.keywords === undefined || areKeywords(m.keywords), 'Its keywords must be a list of ten at most, of 30 characters each.'],
  ];
  return { manifest: m, wrong: [...rules.filter(([ok]) => !ok).map(([, why]) => why), ...wrongOptions(m.userConfig)] };
}
