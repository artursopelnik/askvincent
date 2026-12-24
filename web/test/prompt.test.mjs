import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KURZ_MAX, prompts } from '../src/lib/prompt.js';

for (const lang of ['de', 'en']) {
  const rohe = JSON.parse(readFileSync(new URL(`../src/lib/rules-${lang}.json`, import.meta.url), 'utf8'));
  const { kurz, ausfuehrlich } = prompts(rohe, lang);

  test(`${lang}: beide Fassungen nennen jede Regel, die ausführliche mit Hinweis`, () => {
    for (const r of rohe) {
      assert.ok(kurz.includes(r.name), r.id);
      assert.ok(ausfuehrlich.includes(`- ${r.name}: ${r.hint}`), r.id);
    }
  });
  test(`${lang}: die kurze Fassung passt in die Anweisungen von ChatGPT`, () => {
    assert.ok(kurz.length <= KURZ_MAX, `${kurz.length} Zeichen, höchstens ${KURZ_MAX}: Vorspann in src/lib/prompt.js kürzen`);
  });
  test(`${lang}: keine unsichtbaren Zeichen und keine leeren Werte im kopierten Text`, () => {
    assert.doesNotMatch(kurz + ausfuehrlich, /[\u00A0\u200B-\u200F\u2060\uFEFF]|undefined/);
  });
}
