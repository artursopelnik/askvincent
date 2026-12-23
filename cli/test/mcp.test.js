import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

import { checkWithRules, rewriteWithRules, loadRules, erkenneSprache } from '../src/engine.js';
import { werkzeugeAnmelden } from '../src/mcp-werkzeuge.js';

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

// Werkzeuge ohne Transport, mit einer vorgegebenen Seite statt eines Abrufs
function werkzeuge(seite) {
  const w = {};
  werkzeugeAnmelden({ registerTool: (name, _, fn) => { w[name] = fn; } }, { checkWithRules, rewriteWithRules, erkenneSprache, regeln: loadRules, seiteLaden: async () => seite });
  return w;
}
const DE = 'In einer Welt, in der nichts mehr sicher scheint, muss Lena eine Entscheidung treffen – eine Entscheidung, die alles verändern wird. Letztendlich ist es eine Reise zu sich selbst.';
const EN = 'In a world where nothing feels certain, Lena must make a decision. Ultimately, it is a journey of self-discovery that lingers.';
const FR = 'Lena doit décider si elle vend la maison de sa mère. Dans le grenier, elle trouve des lettres pour un homme que la famille ne connaît pas et les lit avec une amie.';

test('Sprache: Der Text geht vor, auch wenn der Assistent die falsche angibt', async () => {
  const w = werkzeuge();
  for (const [text, richtig, falsch] of [[DE, 'de', 'en'], [EN, 'en', 'de']]) {
    for (const name of ['check_text', 'fix_safe']) {
      const ohne = daten(await w[name]({ text }));
      assert.equal(ohne.lang, richtig);
      assert.deepEqual(daten(await w[name]({ text, lang: falsch })), ohne);
    }
  }
  // Zu kurz zum Erkennen: Die Angabe zählt, sonst Deutsch
  assert.equal(daten(await w.check_text({ text: 'Seamless solutions', lang: 'en' })).lang, 'en');
  assert.equal(daten(await w.check_text({ text: 'Nahtlose Lösungen' })).lang, 'de');
});

test('Sprache: Website nach ihrem Text, nicht nach dem lang der Seite', async () => {
  const pruefe = (text, sprache, lang) => werkzeuge({ titel: 'Blog', url: 'https://example.org/', sprache, teile: [{ art: 'Haupttext', text }] }).check_url({ url: 'https://example.org/', lang });
  const de = daten(await pruefe(DE, 'en'));
  assert.equal(de.lang, 'de');
  assert.ok(de.parts[0].findings.some((f) => f.rule === 'R4'));
  assert.equal(daten(await pruefe(DE, 'en', 'en')).lang, 'de');
  assert.equal(daten(await pruefe(EN, 'de')).lang, 'en');
  // Zu kurz zum Erkennen: Dann hilft das lang der Seite
  assert.equal(daten(await pruefe('Seamless solutions', 'en')).lang, 'en');
  const fr = await pruefe(FR, 'en');
  assert.equal(fr.isError, true);
  assert.match(fr.content[0].text, /nur Deutsch und Englisch/);
});
