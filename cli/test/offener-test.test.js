// Offener Test: Die veröffentlichten Zahlen müssen zu den aktuellen Regeln passen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { berechne, texte, alsJson } from '../../offener-test/pruefen.mjs';

const lies = (pfad) => readFileSync(new URL(`../../${pfad}`, import.meta.url), 'utf8');

test('Ergebnisse sind aktuell, sonst node offener-test/pruefen.mjs und npm run build in web', () => {
  const neu = alsJson(berechne());
  assert.equal(lies('offener-test/ergebnisse.json'), neu);
  assert.equal(lies('web/src/data/testergebnis.json'), neu);
});

for (const lang of ['de', 'en']) {
  test(`${lang}: Sammlung vollständig, jeder Text mit Titel, Quelle und Satz am Anfang`, () => {
    const alle = texte(lang);
    assert.deepEqual(['literatur', 'nachrichten', 'ki'].map((s) => alle.filter((t) => t.sorte === s).length), [10, 20, 20]);
    for (const t of alle) {
      assert.ok(t.titel && t.quelle.startsWith('https://'), t.titel);
      assert.ok(t.text.split(/\s+/).length > 100, `zu kurz: ${t.titel}`);
      // Orts- und Datumszeile von Wikinews darf nicht mitzählen
      if (t.sorte === 'nachrichten') assert.doesNotMatch(t.text, /^(?:[^\n]{0,90}\d\d\.\d\d\.\d{4} –|\w+day, \w+ \d+, \d{4})/, t.titel);
    }
  });
}
