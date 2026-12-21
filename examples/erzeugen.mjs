// Baut die README jedes Beispiels aus vorher.txt und nachher.txt neu: node examples/erzeugen.mjs
// So bleiben Score und Funde aktuell, wenn sich die Regeln ändern.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../cli/src/engine.js';

const HIER = dirname(fileURLToPath(import.meta.url));
const TITEL = { 'klappentext-de': 'Klappentext (Deutsch)', 'produkttext-de': 'Produkttext (Deutsch)', 'blurb-en': 'Book blurb (English)', 'linkedin-de': 'LinkedIn-Post (Deutsch)' };
const zeilen = [];

for (const name of readdirSync(HIER).filter((n) => statSync(join(HIER, n)).isDirectory()).sort()) {
  const lang = name.endsWith('-en') ? 'en' : 'de';
  const lesen = (f) => readFileSync(join(HIER, name, f), 'utf8').trim();
  const vorher = lesen('vorher.txt');
  const nachher = lesen('nachher.txt');
  const a = check(vorher, { lang });
  const b = check(nachher, { lang });
  const en = lang === 'en';
  const funde = a.findings.map((f) => `| ${f.rule} | ${f.name} | „${f.excerpt}“ | ${f.hint} |`.replace(/„|“/g, en ? '"' : (m) => m));
  const md = [
    `# ${TITEL[name] ?? name}`,
    '',
    `| | Vincent-Score | ${en ? 'Verdict' : 'Urteil'} |`,
    '|---|---|---|',
    `| ${en ? 'Before' : 'Vorher'} | ${a.vincentValue} | ${a.verdict} |`,
    `| ${en ? 'After' : 'Nachher'} | ${b.vincentValue} | ${b.verdict} |`,
    '',
    `## ${en ? 'Before' : 'Vorher'}`,
    '',
    `> ${vorher}`,
    '',
    `| ${en ? 'Rule' : 'Regel'} | ${en ? 'Pattern' : 'Muster'} | ${en ? 'Passage' : 'Stelle'} | ${en ? 'Tip' : 'Tipp'} |`,
    '|---|---|---|---|',
    ...funde,
    '',
    `## ${en ? 'After' : 'Nachher'}`,
    '',
    `> ${nachher}`,
    '',
    en
      ? 'Rewritten by an AI with Vincent\u2019s prompt: only the passages found, no new facts. Every fact in the after text is already in the before text.'
      : 'Umgeschrieben von einer KI nach Vincents Auftrag: nur die gefundenen Stellen, keine neuen Fakten. Alles im Nachher steht schon im Vorher.',
    '',
    `\`\`\`bash\nnpx askvincent check examples/${name}/vorher.txt${en ? ' --lang en' : ''}\n\`\`\``,
    '',
  ].join('\n');
  writeFileSync(join(HIER, name, 'README.md'), md);
  zeilen.push(`| [${TITEL[name] ?? name}](${name}/) | ${a.vincentValue} → ${b.vincentValue} | ${a.findings.length} → ${b.findings.length} |`);
}

writeFileSync(join(HIER, 'README.md'), [
  '# Beispiele / Examples',
  '',
  'Vorher, nachher, und was Vincent dazwischen gefunden hat. Erzeugt mit `node examples/erzeugen.mjs`.',
  '',
  '| Beispiel | Vincent-Score | Funde |',
  '|---|---|---|',
  ...zeilen,
  '',
].join('\n'));
console.log(zeilen.join('\n'));
