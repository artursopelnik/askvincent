import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, loadRules } from '../src/engine.js';

// Jede Regel muss ihr hit-Beispiel finden und ihr miss-Beispiel ignorieren.
for (const lang of ['de', 'en']) for (const rule of loadRules(lang)) {
  test(`${lang} ${rule.id} ${rule.name}: findet hit`, () => {
    const r = check(rule.examples.hit, { lang });
    assert.ok(r.findings.some((f) => f.rule === rule.id), `${rule.id} hat sein hit-Beispiel nicht gefunden`);
  });
  test(`${lang} ${rule.id} ${rule.name}: ignoriert miss`, () => {
    const r = check(rule.examples.miss, { lang });
    const own = r.findings.filter((f) => f.rule === rule.id);
    assert.equal(own.length, 0, `${rule.id} meldet Fehlalarm: ${own.map((f) => f.excerpt).join(' | ')}`);
  });
}

test('Floor-Regeln lassen sich nicht abschalten', () => {
  assert.throws(() => check('Text', { allow: [{ id: 'F1', reason: 'test' }] }));
});

test('Reflex-Regel mit Begründung wird übersprungen', () => {
  const r = check('Das Ergebnis – beeindruckend.', { allow: [{ id: 'R1', reason: 'Hausstil' }] });
  assert.equal(r.findings.filter((f) => f.rule === 'R1').length, 0);
});

test('Typischer KI-Text bekommt kein Badge', () => {
  const r = check(readFileSync(new URL('./fixtures/ki-text.txt', import.meta.url), 'utf8'));
  assert.equal(r.badge, false);
  assert.ok(r.score > 30, `Score ${r.score} zu niedrig`);
});

test('Sachlicher Text von Hand bekommt das Badge (Schutz)', () => {
  const r = check(readFileSync(new URL('./fixtures/sachtext.txt', import.meta.url), 'utf8'));
  assert.deepEqual(r.findings.map((f) => f.rule), []);
  assert.equal(r.badge, true);
});
