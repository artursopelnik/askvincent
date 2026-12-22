// Verhindert einzelne Wörter in der letzten Zeile: Die letzten zwei Wörter eines Textblocks
// werden mit einem geschützten Leerzeichen verbunden, wenn sie zusammen kurz genug sind.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX = 22; // längere Wortpaare würden auf schmalen Bildschirmen überlaufen
// Ohne h1: Dort sorgt text-wrap: balance dafür, und „Produkttexte prüfen“ liefe bei 320 px über den Rand
const TAGS = 'p|li|td|th|h2|h3|a|button|label|div|figcaption';
const re = new RegExp(`(>[^<>]*?\\S) ([^\\s<>]+)(?=</(?:${TAGS})>)`, 'g');

function glue(html) {
  // Codeblöcke, Skripte und Styles unangetastet lassen
  return html.split(/(<(?:pre|script|style|textarea)\b[\s\S]*?<\/(?:pre|script|style|textarea)>)/).map((part, i) =>
    i % 2 ? part : part.replace(re, (m, before, last) => {
      const prev = before.match(/(\S+)$/)[1];
      const len = (s) => s.replace(/&#?\w+;/g, '_').length; // Entitäten zählen als ein Zeichen
      return len(prev) + 1 + len(last) <= MAX ? `${before}&nbsp;${last}` : m;
    }),
  ).join('');
}

const dir = process.argv[2] || 'dist';
let count = 0;
// Auch Unterordner: die deutschen Seiten liegen unter de/
for (const f of readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const p = join(dir, f);
  const before = readFileSync(p, 'utf8');
  const after = glue(before);
  if (after !== before) { writeFileSync(p, after); count++; }
}
console.log(`Einzelwörter verhindert in ${count} Seiten.`);
