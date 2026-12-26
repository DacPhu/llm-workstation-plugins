// Whether a value read from JSON or front matter has the shape a plugin's files take.

import { shown } from './files.mjs';

export const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const KINDS = {
  string: (v) => typeof v === 'string',
  number: Number.isFinite,
  boolean: (v) => typeof v === 'boolean',
  plain: (v) => ['string', 'number', 'boolean'].includes(typeof v),
  list: Array.isArray,
  object: isObject,
};

// An object with these keys and no other, each of its kind. A key written with a ? may be left out.
export function fits(v, shape) {
  if (!isObject(v)) return false;
  const kinds = new Map(Object.entries(shape).map(([k, kind]) => [k.replace('?', ''), { kind, optional: k.endsWith('?') }]));
  return Object.keys(v).every((k) => kinds.has(k))
    && [...kinds].every(([k, { kind, optional }]) => (v[k] === undefined ? optional : KINDS[kind](v[k])));
}

// A plugin's, a skill's, an agent's or a server's name: never one Windows keeps for a device, or YAML reads as
// something else.
const NAME = /^(?!(?:con|prn|aux|nul|com\d|lpt\d|true|false|null|yes|no|on|off)$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
export const NAME_RULE = 'lowercase words joined by hyphens, 40 characters at most';
export const isName = (v) => typeof v === 'string' && v.length <= 40 && NAME.test(v);

// One line, with nothing hidden in it: JSON can spell a character that its file doesn't show.
export const isLine = (v, max) => typeof v === 'string' && v !== '' && v === v.trim() && v === shown(v) && v.length <= max;

// A sentence as the app lists it: a plugin's description, a skill's, an agent's.
export const isSentence = (v, max) => isLine(v, max) && v.length >= 20 && /^\p{L}/u.test(v);
