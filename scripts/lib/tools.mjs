// The tools a plugin adds to the app: app/tools.json, and an icon for each. A tool is a site, which the app shows in a
// locked page of its own. All of it is data: there is no program here, and no key that opens a lock.

import { fits, isLine, isName, NAME_RULE } from './shape.mjs';

export const TOOLS = 'app/tools.json';

const A_TOOL = 'a tool must be { "id": …, "title": …, "icon": …, "width": …, "site": { "start": …, "hosts": [ … ] } }, '
  + 'and may add only "box": { "label": …, "hint": …, "button": …, "code": { "characters": …, "shortest": …, "longest": …, "parameter": … } }';

const isWhole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to;

// A tool's title and its box's three texts are read among the app's own words, so none may pass for one of those. The app
// refuses the same texts, in the same sentences.
// Letters, digits, these signs and single spaces. Not the sign that turns the one before it into an emoji, which a file
// may have.
const isText = (v, max, signs) => isLine(v, max)
  && new RegExp(`^[\\p{L}\\p{N}](?!.*(?:\\ufe0f| {2}))[\\p{L}\\p{M}\\p{N} ${signs}]*$`, 'u').test(v);
// A text as it looks: without accents, a letter of another shape as the plain one. And its letters and digits alone.
const looks = (v) => v.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
const letters = (v) => looks(v).replace(/[^\p{L}\p{N}]/gu, '');
const isMixed = (v) => /\p{Script=Latin}/u.test(looks(v)) && /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(looks(v));
const NAMES = /(?<![a-z])(?:llm[^a-z]*workstation|claude|anthropic|codex|chat[^a-z]*gpt|gemini|antigravity)(?![a-z])/;
const textRules = (what, v, max, signs = '.,:;!?\'’()&/+-', only = '') => [
  [isText(v, max, signs), `${what} must be a plain line of ${max} characters at most that starts with a letter or a digit${only}.`],
  [!isMixed(v), `${what} must be in one alphabet, with no Latin letter beside a Cyrillic or a Greek one.`],
  [!NAMES.test(looks(v)), `${what} must be free of the names LLM Workstation, Claude, Anthropic, Codex, ChatGPT, Gemini and Antigravity.`],
];
// The app's own places.
const PLACES = ['Accounts', 'App', 'Assistant', 'Buddy', 'Calls', 'Chat', 'Cowork', 'Extensions', 'Files', 'Git', 'Map', 'Memory',
  'Memory & Cowork', 'Project', 'Proxy', 'Server', 'Settings', 'Stats', 'Terminal'].map(letters);

// A public site's exact name: no wildcard, no address in numbers, no name of a home or an office network, and none in
// letters of another alphabet, which it would hide behind an xn--.
const HOST = /^(?!.*xn--)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
const NOT_PUBLIC = /(?:^|\.)(?:arpa|corp|home|internal|intranet|invalid|lan|local|localdomain|localhost|onion|private|test)$/;
const isHost = (v) => typeof v === 'string' && v.length <= 64 && HOST.test(v) && !NOT_PUBLIC.test(v);
function isStart(v, hosts) {
  if (!isLine(v, 300) || !URL.canParse(v) || v.includes('#')) return false;
  const { href, origin, hostname } = new URL(v);
  return href === v && hosts.includes(hostname) && origin === `https://${hostname}` && v.startsWith(`${origin}/`);
}

const isShaped = (t) => fits(t, { id: 'string', title: 'string', icon: 'string', width: 'number', site: 'object', 'box?': 'object' })
  && fits(t.site, { start: 'string', hosts: 'list' })
  && (t.box === undefined || (fits(t.box, { label: 'string', hint: 'string', button: 'string', code: 'object' })
    && fits(t.box.code, { characters: 'string', shortest: 'number', longest: 'number', parameter: 'string' })));

const iconOf = (t) => (isName(t.icon.replace(/\.svg$/, '')) && t.icon.endsWith('.svg') ? `app/${t.icon}` : undefined);

// What is wrong with a tool of the right shape.
function wrongWith(t, files) {
  const { hosts, start } = t.site;
  const rules = [
    [isName(t.id), `its id must be ${NAME_RULE}.`],
    ...textRules('its title', t.title, 24, '&\'+!-', ', with no sign but & \' + - and !'),
    [!PLACES.includes(letters(t.title)), 'its title must be a name of its own, not one of the app\'s.'],
    [files.has(iconOf(t)), 'its icon must be an .svg file in app/, named in lowercase words joined by hyphens.'],
    [isWhole(t.width, 360, 720), 'its width must be a whole number from 360 to 720.'],
    [isWhole(hosts.length, 1, 5) && hosts.every(isHost) && new Set(hosts).size === hosts.length,
      'its hosts must be 1 to 5 exact names of public hosts, such as play.example.com, each once.'],
    [isStart(start, hosts), 'its start must be an https address on one of its hosts, as a browser writes it: https://play.example.com/, for example.'],
  ];
  if (t.box) {
    const { label, hint, button, code } = t.box;
    rules.push(
      ...textRules('its box\'s label', label, 24),
      ...textRules('its box\'s hint', hint, 100),
      ...textRules('its box\'s button', button, 12),
      [['digits', 'letters and digits'].includes(code.characters), 'its code\'s characters must be "digits" or "letters and digits".'],
      [isWhole(code.shortest, 1, 32) && isWhole(code.longest, code.shortest, 32), 'its code\'s shortest and longest must be whole numbers from 1 to 32.'],
      [/^[a-z][a-z0-9_-]{0,31}$/i.test(code.parameter), 'its code\'s parameter must be a name in an address, such as pin.'],
    );
  }
  return rules.filter(([ok]) => !ok).map(([, why]) => why);
}

// An icon is a line that is always the same, a shape on each line after it, and </svg>.
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" '
  + 'stroke-linecap="round" stroke-linejoin="round">';
const SHAPE = /^ *<([a-z]+)((?: [a-z0-9]+="[^"]*")+)\/>$/;
const NUMBER = /^-?\d{1,2}(?:\.\d{1,4})?$/;
const POINTS = /^\d[\d., -]*$/;
const PAINT = /^(?:none|currentColor)$/;
const SHAPES = {
  path: { d: /^M[\d., MLHVCSQTAZ-]+$/i },
  circle: { cx: NUMBER, cy: NUMBER, r: NUMBER },
  rect: { x: NUMBER, y: NUMBER, width: NUMBER, height: NUMBER, rx: NUMBER },
  line: { x1: NUMBER, y1: NUMBER, x2: NUMBER, y2: NUMBER },
  polyline: { points: POINTS },
  polygon: { points: POINTS },
};
function isShape(line) {
  const [, name, rest = ''] = SHAPE.exec(line) ?? [];
  const given = [...rest.matchAll(/ ([a-z0-9]+)="([^"]*)"/g)];
  const may = Object.hasOwn(SHAPES, name) && { ...SHAPES[name], fill: PAINT, stroke: PAINT };
  return !!may && new Set(given.map(([, key]) => key)).size === given.length
    && given.every(([, key, value]) => Object.hasOwn(may, key) && may[key].test(value));
}
function checkIcon(at, text, say) {
  const lines = text.trimEnd().split('\n');
  if (text.length > 4096) return say(at, 'It is over 4 KB. An icon is a small drawing.');
  if (lines[0] !== SVG) return say(at, `Its first line must be ${SVG}`, 1);
  if (lines.at(-1) !== '</svg>' || lines.length < 3) return say(at, 'It must have a shape on each line, then </svg>.', lines.length);
  const odd = lines.slice(1, -1).findIndex((line) => !isShape(line));
  if (odd >= 0) say(at, `This line must be one ${Object.keys(SHAPES).join(', ')}, with its numbers, and fill or stroke as none or currentColor.`, odd + 2);
}

// What each tool opens and what people read on it, a line for the report.
export function whatShows(files, say) {
  if (!files.has(TOOLS)) return [];
  let json;
  try { json = JSON.parse(files.get(TOOLS).text); } catch (err) { say(TOOLS, `It isn't JSON. ${err.message}.`); return []; }
  if (!fits(json, { tools: 'list' }) || !isWhole(json.tools.length, 1, 2)) {
    say(TOOLS, 'It must be { "tools": [ … ] }, with one or two tools in it.');
    return [];
  }
  const { tools } = json;
  const nameOf = (t, i) => (isName(t?.id) ? t.id : `tool ${i + 1}`);
  const odd = tools.findIndex((t) => !isShaped(t));
  if (odd >= 0) { say(TOOLS, `${nameOf(tools[odd], odd)}: ${A_TOOL}.`); return []; }

  tools.forEach((t, i) => { for (const why of wrongWith(t, files)) say(TOOLS, `${nameOf(t, i)}: ${why}`); });
  if (new Set(tools.map((t) => t.id)).size < tools.length) say(TOOLS, 'Its two tools have one id.');
  if (new Set(tools.map((t) => letters(t.title))).size < tools.length) say(TOOLS, 'Its two tools have one title.');
  const icons = tools.map(iconOf);
  for (const [at, { text }] of files) {
    if (at === TOOLS || !at.startsWith('app/')) continue;
    if (icons.includes(at)) checkIcon(at, text, say);
    else say(at, `No tool in ${TOOLS} has it as its icon.`);
  }
  return tools.map(({ title, site, box }) => `${title}, at ${site.start}, on ${site.hosts.join(', ')}`
    + (box ? `. Its box says: ${[box.hint, box.label, box.button].map((v) => `“${v}”`).join(', ')}` : ''));
}
