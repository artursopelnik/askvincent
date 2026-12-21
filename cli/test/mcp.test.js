import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const daten = (r) => r.structuredContent ?? JSON.parse(r.content[0].text);

test('lokaler MCP: Werkzeuge, Prüfung, sichere Korrektur, Regeln', async () => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [CLI, 'mcp'] }));
  try {
    const namen = (await client.listTools()).tools.map((t) => t.name).sort();
    assert.deepEqual(namen, ['check_text', 'check_url', 'fix_safe', 'get_rules']);

    const text = 'In einer Welt, in der nichts mehr sicher scheint, muss Lena eine Entscheidung treffen – eine Entscheidung, die alles verändern wird. Letztendlich ist es eine Reise zu sich selbst.';
    const r = daten(await client.callTool({ name: 'check_text', arguments: { text } }));
    assert.ok(r.score < 90);
    assert.ok(r.findings.some((f) => f.rule === 'R4'));
    assert.ok(r.next);

    const gut = daten(await client.callTool({ name: 'check_text', arguments: { text: 'Lena muss entscheiden, ob sie das Haus ihrer Mutter an der Nordsee verkauft. Auf dem Dachboden findet sie Briefe an einen Mann, den sie nie kennengelernt hat.' } }));
    assert.equal(gut.findings.length, 0);
    assert.equal(gut.next, null);

    const f = daten(await client.callTool({ name: 'fix_safe', arguments: { text } }));
    assert.ok(f.changes.length >= 1);
    assert.ok(!f.text.includes('–'));

    const regeln = daten(await client.callTool({ name: 'get_rules', arguments: { lang: 'en' } }));
    assert.ok(regeln.rules.length > 10);

    const lang = await client.callTool({ name: 'check_text', arguments: { text: 'x'.repeat(20_001) } });
    assert.equal(lang.isError, true);
  } finally {
    await client.close();
  }
});

test('Sprache: Englisch wird erkannt, Russisch bekommt keinen Score', async () => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [CLI, 'mcp'] }));
  try {
    const en = daten(await client.callTool({ name: 'check_text', arguments: { text: 'In a world where nothing feels certain, Lena must make a decision. Ultimately, it is a journey of self-discovery that lingers.' } }));
    assert.ok(en.findings.some((f) => f.rule === 'R4'));
    const ru = await client.callTool({ name: 'check_text', arguments: { text: 'Лена должна решить, продаст ли она дом своей матери на Северном море. На чердаке она находит письма человеку.' } });
    assert.equal(ru.isError, true);
    assert.match(ru.content[0].text, /nur Deutsch und Englisch/);
  } finally {
    await client.close();
  }
});
