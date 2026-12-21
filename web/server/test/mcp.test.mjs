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

test('MCP 2026-07-28: meldet den Skill, liefert ihn passend zum Manifest und prüft Texte', async () => {
  const { createHash } = await import('node:crypto');
  const srv = http.createServer((req, res) => mcpAnfrage(req, res, () => true));
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${srv.address().port}/mcp`;
  const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' }, 'io.modelcontextprotocol/clientCapabilities': {} };
  const rufe = async (method, params = {}, name) => {
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2026-07-28', 'mcp-method': method };
    if (name) headers['mcp-name'] = name;
    const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: meta } }) });
    return (await r.json()).result;
  };
  try {
    const d = await rufe('server/discover');
    assert.ok(d.capabilities.extensions['io.modelcontextprotocol/skills']);
    const { skills } = await rufe('skills/list');
    const s = skills.find((x) => x.frontmatter.name === 'askvincent');
    assert.equal(s.uri, 'skill://askvincent/SKILL.md');
    const datei = (await rufe('resources/read', { uri: s.uri }, s.uri)).contents[0].text;
    const bytes = Buffer.from(datei, 'utf8');
    assert.equal(bytes.length, s.resources[0].size);
    assert.equal(`sha256:${createHash('sha256').update(bytes).digest('hex')}`, s.resources[0].digest);
    const t = await rufe('tools/call', { name: 'check_text', arguments: { text: 'Es ist wichtig zu beachten, dass die Farbe zwei Tage trocknen muss.' } }, 'check_text');
    assert.ok(daten(t).findings.length > 0);
  } finally {
    srv.close();
  }
});
