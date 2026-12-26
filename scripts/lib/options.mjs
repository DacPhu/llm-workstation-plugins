// The options a plugin asks people to set: plugin.json's userConfig. The app draws each on the plugin's page, and what is
// set there takes the place of its name, ${user_config.KEY}, in a server's env and in a skill's text.

import { lineAt } from './files.mjs';
import { HOOKS, SERVERS, SHELL } from './runs.mjs';
import { fits, isLine, isObject, isSentence } from './shape.mjs';

const TYPES = ['string', 'number', 'boolean', 'directory', 'file'];
const KEY = /^[a-z][a-z0-9_]{0,39}$/;
const MOST = 20;

const AN_OPTION = 'an option must be { "type": …, "title": …, "description": … }, '
  + 'and may add only "required", "sensitive", "default", "options", "min" and "max"';
const isShaped = (o) => fits(o, {
  type: 'string', title: 'string', description: 'string',
  'required?': 'boolean', 'sensitive?': 'boolean', 'default?': 'plain', 'options?': 'list', 'min?': 'number', 'max?': 'number',
});

// A text to hand over: with "${" in it, Claude Code would put a variable of its environment there.
const isText = (v, max) => isLine(v, max) && !v.includes('${');
const areChoices = (v) => v.length >= 2 && v.length <= 20 && v.every((c) => isText(c, 40)) && new Set(v.map((c) => c.toLowerCase())).size === v.length;
const IS_DEFAULT = {
  string: ({ options }, v) => isText(v, 200) && (!options || options.includes(v)),
  number: ({ min = -Infinity, max = Infinity }, v) => Number.isFinite(v) && v >= min && v <= max,
  boolean: (_, v) => typeof v === 'boolean',
};

// What is wrong with an option of the right shape.
function wrongWith(o) {
  const { type, title, description, required, sensitive, options, min, max } = o;
  const [text, number] = [type === 'string', type === 'number'];
  const rules = [
    [TYPES.includes(type), `its type must be one of ${TYPES.join(', ')}.`],
    [isLine(title, 40), 'its title must be 40 characters at most, on one line.'],
    [isSentence(description, 200), 'its description must be one sentence of 20 to 200 characters that starts with a letter.'],
    [options === undefined || (text && areChoices(options)), 'its options must be 2 to 20 different texts of 40 characters at most, with no "${", for a string.'],
    [!options || required || o.default !== undefined, 'with options, it must be required or have one of them as its default, or Claude Code loads nothing of the plugin.'],
    [(min ?? max) === undefined || (number && (min ?? max) <= (max ?? min)), 'its min and max must be for a number, the min no higher than the max.'],
    [!sensitive || (text && !options && o.default === undefined), 'a sensitive one must be a string, with no options and no default.'],
    [o.default === undefined || IS_DEFAULT[type]?.(o, o.default), 'its default must be a value it takes, with no "${" in it. A directory and a file have none.'],
  ];
  return rules.filter(([ok]) => !ok).map(([, why]) => why);
}

// What is wrong with a plugin.json's userConfig.
export function wrongOptions(v) {
  if (v === undefined) return [];
  const all = Object.entries(isObject(v) ? v : {});
  if (!all.length || all.length > MOST) return [`Its userConfig must be { … }, with 1 to ${MOST} options in it.`];
  return all.flatMap(([key, o]) => {
    if (!KEY.test(key)) return [`userConfig: “${key}” must be a name of lowercase letters, digits and _, 40 at most, that starts with a letter.`];
    return (isShaped(o) ? wrongWith(o) : [`${AN_OPTION}.`]).map((why) => `userConfig, ${key}: ${why}`);
  });
}

// The options as the check lists them for a maintainer. A default is what the plugin itself passes on.
export const whatItAsks = (v) => Object.entries(isObject(v) ? v : {}).filter(([, o]) => isShaped(o)).map(([key, o]) => {
  const about = [key, o.sensitive && 'a secret', o.required && 'needed', o.default !== undefined && `${JSON.stringify(o.default)} until set`];
  return `${o.title} (${about.filter(Boolean).join(', ')}): ${o.description}`;
});

const NAMED = /\$\{user_config\.?([^}\n]{0,64})(\}?)/g;
const ONLY_THERE = 'Only a server\'s env and the text of a SKILL.md can name an option: not its front matter, nor a line that a shell reads.';

// Every place that names an option, held to where Claude Code fills one in, and to one that is there with a value.
export function checkNamed(files, userConfig, say) {
  const options = new Map(Object.entries(isObject(userConfig) ? userConfig : {}));
  for (const [at, { text }] of files) {
    if (at !== SERVERS && at !== HOOKS && !/^(?:skills|agents)\/.*\.md$/.test(at)) continue;
    const skill = /^skills\/[^/]+\/SKILL\.md$/.test(at);
    const unread = skill ? [[0, text.indexOf('\n---\n', 3)], ...Array.from(text.matchAll(SHELL), (m) => [m.index, m.index + m[0].length])] : [];
    for (const { 1: key, 2: closed, index } of text.matchAll(NAMED)) {
      const o = closed && options.get(key);
      const why = (!skill && at !== SERVERS) || unread.some(([from, to]) => index >= from && index < to) ? ONLY_THERE
        : !o ? `plugin.json's userConfig has no option “${key}”.`
          : skill && o.sensitive ? `${key} is a secret, which Claude Code leaves out of a skill. Pass it on in a server's env.`
            : !o.required && o.default === undefined ? `${key} must be required or have a default, so that it always has a value.` : '';
      if (why) say(at, why, lineAt(text, index));
    }
  }
}
