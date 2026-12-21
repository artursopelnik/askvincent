// Eichung an menschlichen Texten: Vincent soll gute, von Menschen geschriebene Texte nicht anschwärzen.
// Gemeinfreie Literatur und Sachtexte, je 250 Wörter. Neue Regeln dürfen dort kaum anschlagen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from '../src/engine.js';

const abschnitte = (lang) => readFileSync(new URL(`./menschen/${lang}.txt`, import.meta.url), 'utf8')
  .split(/^=== .*$/m).slice(1).map((t) => t.trim()).filter(Boolean);

// Höchstens so viel Prozent der Abschnitte darf eine Regel treffen. F5 (Abbruch) zählt nicht, die Abschnitte sind geschnitten.
// R1 (Gedankenstrich) und R20 (Semikolon) sind in alter Literatur üblich, heute aber typisch für KI. Sie bekommen ein eigenes Maß.
const ERLAUBT = { R1: 100, R20: 100, F5: 100 };
const STANDARD = 5;

for (const lang of ['de', 'en']) {
  const teile = abschnitte(lang);
  test(`${lang}: ${teile.length} menschliche Abschnitte, keine Regel schlägt in mehr als ${STANDARD} % an`, () => {
    const treffer = {};
    for (const t of teile) for (const id of new Set(check(t, { lang }).findings.map((f) => f.rule))) treffer[id] = (treffer[id] || 0) + 1;
    const zuViel = Object.entries(treffer).filter(([id, n]) => (n / teile.length) * 100 > (ERLAUBT[id] ?? STANDARD));
    assert.deepEqual(zuViel, [], `Fehlalarme: ${zuViel.map(([id, n]) => `${id} in ${n} von ${teile.length}`).join(', ')}`);
  });
  test(`${lang}: ohne Gedankenstriche und Semikolons sind mindestens 90 % einzigartig`, () => {
    const ohne = teile.map((t) => t.replace(/\s?[–—]\s?/g, ', ').replace(/;/g, '.'));
    const gut = ohne.filter((t) => { const r = check(t, { lang }); return r.findings.filter((f) => f.rule !== 'F5').length === 0 || r.vincentValue >= 90; }).length;
    assert.ok(gut / teile.length >= 0.9, `nur ${gut} von ${teile.length} einzigartig`);
  });
}
