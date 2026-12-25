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

// Vincent erfindet nichts dazu, also tun es die Beispiele auch nicht (Artur, 25.12.2026): Jede Zahl und jedes Hauptwort
// im Nachher steht mit demselben Wortanfang schon im Vorher. Auf Englisch gilt das für Zahlen und Namen.
const paare = [];
const beispiele = JSON.parse(readFileSync(new URL('../src/data/regel-beispiele.json', import.meta.url), 'utf8'));
for (const lang of ['de', 'en']) for (const [id, b] of Object.entries(beispiele[lang])) paare.push([`${lang} ${id}`, b.vorher, b.nachher]);
for (const datei of ['anwendungen', 'ratgeber']) {
  for (const [, name, vorher, nachher] of readFileSync(new URL(`../src/data/${datei}.ts`, import.meta.url), 'utf8').matchAll(/name: '([^']*)',(?: tipp: '[^']*',)? vorher: '([^']*)', nachher: '([^']*)'/g)) paare.push([`${datei}: ${name}`, vorher, nachher]);
}
test('Beispiele: das Nachher bringt keine neuen Angaben', () => {
  assert.ok(paare.length > 70, `nur ${paare.length} Beispiele gefunden`);
  const neu = paare.flatMap(([name, vorher, nachher]) => {
    const alt = vorher.toLowerCase();
    const angaben = [...nachher.matchAll(/\d+|(?<=[\p{L}\d,;)“] )\p{Lu}\p{L}{2,}/gu)].map((m) => m[0]);
    return angaben.filter((w) => !/^Ih(r|n)/.test(w) && !alt.includes(w.toLowerCase().slice(0, 5))).map((w) => `${name}: ${w}`);
  });
  assert.deepEqual(neu, []);
});
