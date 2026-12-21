import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { mcpAnfrage } from '../mcp.mjs';

const daten = (r) => r.structuredContent ?? JSON.parse(r.content[0].text);

test('MCP über HTTP: prüft Text, sperrt interne Adressen, zählt Website-Prüfungen', async () => {
  let seiten = 0;
  const srv = http.createServer((req, res) => mcpAnfrage(req, res, () => ++seiten <= 1));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const url = new URL(`http://127.0.0.1:${srv.address().port}/mcp`);
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(url));
  try {
    assert.deepEqual((await client.listTools()).tools.map((t) => t.name).sort(), ['check_text', 'check_url', 'fix_safe', 'get_rules']);
    const r = daten(await client.callTool({ name: 'check_text', arguments: { text: 'In einer Welt, in der nichts mehr sicher scheint, muss Lena eine Entscheidung treffen. Letztendlich ist es eine Reise zu sich selbst.' } }));
    assert.ok(r.findings.some((f) => f.rule === 'R4'));
    const en = daten(await client.callTool({ name: 'check_text', arguments: { text: 'In a world where nothing feels certain, Lena must make a decision. Ultimately, it is a journey of self-discovery.', lang: 'en' } }));
    assert.ok(en.findings.length > 0);

    const intern = await client.callTool({ name: 'check_url', arguments: { url: 'http://127.0.0.1/admin' } });
    assert.equal(intern.isError, true);
    assert.match(intern.content[0].text, /nicht prüfbar/);
    const limit = await client.callTool({ name: 'check_url', arguments: { url: 'http://10.0.0.1/' } });
    assert.match(limit.content[0].text, /Tageslimit/);

    const get = await fetch(url);
    assert.equal(get.status, 405);
    const gross = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(300 * 1024) });
    assert.equal(gross.status, 413);
  } finally {
    await client.close();
    srv.close();
  }
});
