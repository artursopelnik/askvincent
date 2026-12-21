import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { scan, reportMarkdown } from '../src/scan.js';

const page = fileURLToPath(new URL('./fixtures/buchseite.html', import.meta.url));

test('Buchseite: Klappentext aus JSON-LD wird gefunden und bewertet', async () => {
  const r = await scan(page, { design: false });
  assert.equal(r.kind, 'Buch');
  assert.equal(r.author, 'Mara Beispiel');
  const blurb = r.blocks.find((b) => b.name === 'Klappentext');
  assert.ok(blurb, 'kein Klappentext gefunden');
  assert.ok(blurb.result.score > 30);
  assert.equal(r.blocks.find((b) => b.name === 'Haupttext').result.findings.length, 0);
  assert.equal(r.badge, false);
});

test('Bericht enthält Ergebnis und Bereiche', async () => {
  const md = reportMarkdown(await scan(page, { design: false }));
  assert.match(md, /## Ergebnis/);
  assert.match(md, /## Klappentext/);
});
