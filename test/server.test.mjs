// The server template, spoken to as Claude Code speaks to it.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createInterface } from 'node:readline';
import test from 'node:test';
import { ROOT } from './rig.mjs';

test('The server template answers over stdin and stdout, and ends with them', async (t) => {
  const child = spawn(process.execPath, [path.join(ROOT, 'templates/server/server/main.mjs')], {
    stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, WORDS_A_MINUTE: '50' },
  });
  t.after(() => child.kill());
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = (message) => child.stdin.write(`${typeof message === 'string' ? message : JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  const ask = async (message) => { send(message); return JSON.parse((await lines.next()).value); };

  const hello = await ask({ id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {} } });
  assert.deepEqual(hello.result, {
    protocolVersion: '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'my-plugin', version: '1.0.0' },
  });
  send({ method: 'notifications/initialized' });   // no answer: the next line is the next request's

  const { result: { tools } } = await ask({ id: 2, method: 'tools/list' });
  assert.deepEqual(tools.map((x) => [x.name, x.inputSchema.required]), [['count_words', ['text']]]);
  const call = (args, name = 'count_words') => ask({ id: 'a', method: 'tools/call', params: { name, arguments: args } });
  assert.deepEqual((await call({ text: 'two words\n' })).result, { content: [{ type: 'text', text: '2 words, 10 characters, 2 lines, 1 min to read' }] });
  assert.match((await call({ text: 'a '.repeat(101) })).result.content[0].text, / 3 min to read$/, 'by the option set');
  assert.equal((await call({})).result.isError, true);
  assert.equal((await call({}, 'toString')).error.code, -32602);
  assert.equal((await ask({ id: 3, method: 'constructor' })).error.code, -32601);
  assert.deepEqual(await ask('{'), { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'That line isn\'t JSON.' } });

  child.stdin.end();
  assert.deepEqual(await new Promise((done) => { child.on('exit', (...how) => done(how)); }), [0, null]);
});
