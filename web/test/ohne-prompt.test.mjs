import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Die Seite mit dem Prompt gegen KI-Floskeln bleibt weg: Wir werben für Vincent (Artur, 24.12.2026)', () => {
  const lies = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  for (const p of ['public/sitemap.xml', 'src/i18n/texte.ts', 'src/components/Home.astro', 'src/components/SubPage.astro', 'src/components/Regeln.astro'])
    assert.doesNotMatch(lies(p), /prompt-gegen-ki-floskeln|prompt-to-avoid-ai-phrases/, p);
});
