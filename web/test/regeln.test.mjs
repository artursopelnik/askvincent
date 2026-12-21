import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRules, checkWithRules } from '../src/lib/core.js';
import { regelnMitBeispiel } from '../src/lib/regeln.js';

for (const lang of ['de', 'en']) {
  const rohe = JSON.parse(readFileSync(new URL(`../src/lib/rules-${lang}.json`, import.meta.url), 'utf8'));
  const kompiliert = compileRules(rohe);
  const regeln = regelnMitBeispiel(rohe, lang);
  const gefunden = (text) => [...new Set(checkWithRules(text, kompiliert, { lang }).findings.map((f) => f.rule))];

  test(`${lang}: jede Regel hat einen eigenen Anker`, () => {
    assert.equal(new Set(regeln.map((r) => r.anker)).size, rohe.length);
    for (const r of regeln) assert.match(r.anker, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  for (const r of regeln) {
    test(`${lang} ${r.id}: vorher findet Vincent die Regel, nachher nichts mehr`, () => {
      assert.ok(gefunden(r.vorher).includes(r.id));
      assert.ok(r.stuecke.length > 1, 'keine markierte Stelle');
      assert.equal(r.stuecke.join(''), r.vorher);
      assert.deepEqual(gefunden(r.nachher), []);
    });
    test(`${lang} ${r.id}: die Begründung ist selbst frei von Floskeln`, () => {
      assert.deepEqual(gefunden(r.warum), []);
    });
  }
}
