// Schutz vor Überlastung: Keine Regel darf bei feindseligen Eingaben quadratisch langsam werden.
// 20 000 Zeichen ist die Grenze pro MCP-Aufruf.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRules, checkWithRules } from '../src/engine.js';

const FAELLE = {
  'ein langes Wort': 'x'.repeat(20000),
  'ohne Satzzeichen': 'a '.repeat(10000),
  'viele Kommas': 'nicht nur, sondern auch, '.repeat(800),
  'viele Striche': '– '.repeat(10000),
  'viele Anführungszeichen': '"a" '.repeat(5000),
  'viele Emojis': '🚀 '.repeat(6500),
  'Markdown': '**a** '.repeat(3300),
  'Zeilen': 'Titel: Untertitel hier\n'.repeat(900),
};

for (const lang of ['de', 'en']) {
  const regeln = loadRules(lang);
  test(`${lang}: jede Regel bleibt bei feindseligen 20 000 Zeichen unter 250 ms`, () => {
    const langsam = [];
    for (const [name, text] of Object.entries(FAELLE)) for (const r of regeln) {
      const t0 = performance.now();
      checkWithRules(text, [r], { lang });
      const ms = performance.now() - t0;
      if (ms > 250) langsam.push(`${r.id} bei ${name}: ${Math.round(ms)} ms`);
    }
    assert.deepEqual(langsam, []);
  });
}
