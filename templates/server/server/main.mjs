// An MCP server with one tool and no packages. Claude Code starts it with the session and speaks JSON-RPC to it, a
// message a line, on stdin and stdout. Anything else goes to stderr: a stray line on stdout breaks the session's side.

import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];   // of the protocol, the newest first
const WORDS_A_MINUTE = Number(process.env.WORDS_A_MINUTE);   // an option of plugin.json's, passed on by .mcp.json
const PLUGIN = JSON.parse(readFileSync(new URL('../.claude-plugin/plugin.json', import.meta.url), 'utf8'));

// Each tool: what Claude reads to decide when to use it, and what it does.
const TOOLS = {
  count_words: {
    description: 'Counts the words, characters and lines of a text exactly, and the minutes it takes to read.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'The text to count.' } }, required: ['text'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
    run({ text }) {
      if (typeof text !== 'string') throw new Error('count_words needs a text.');
      const words = text.split(/\s+/).filter(Boolean).length;
      return `${words} words, ${[...text].length} characters, ${text.split('\n').length} lines, ${Math.ceil(words / WORDS_A_MINUTE)} min to read`;
    },
  },
};

async function call({ name, arguments: input = {} }) {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : null;
  if (!tool) throw Object.assign(new Error(`There is no tool named ${name}.`), { code: -32602 });
  try {
    return { content: [{ type: 'text', text: await tool.run(input) }] };
  } catch (err) {
    return { content: [{ type: 'text', text: err.message }], isError: true };   // Claude reads it, and can try again
  }
}

const METHODS = {
  initialize: ({ protocolVersion } = {}) => ({
    protocolVersion: VERSIONS.includes(protocolVersion) ? protocolVersion : VERSIONS[0],
    capabilities: { tools: {} },
    serverInfo: { name: PLUGIN.name, version: PLUGIN.version },
  }),
  ping: () => ({}),
  'tools/list': () => ({ tools: Object.entries(TOOLS).map(([name, { run, ...tool }]) => ({ name, ...tool })) }),
  'tools/call': call,
};

async function answer(line) {
  let m;
  try { m = JSON.parse(line); } catch { return { id: null, error: { code: -32700, message: 'That line isn\'t JSON.' } }; }
  if (m?.id === undefined) return null;   // a notification takes no answer
  if (!Object.hasOwn(METHODS, m.method)) return { id: m.id, error: { code: -32601, message: `There is no method named ${m.method}.` } };
  try {
    return { id: m.id, result: await METHODS[m.method](m.params) };
  } catch (err) {
    return { id: m.id, error: { code: err.code ?? -32603, message: err.message } };
  }
}

for await (const line of createInterface({ input: process.stdin })) {
  const reply = line.trim() && await answer(line);
  if (reply) process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...reply })}\n`);
}
