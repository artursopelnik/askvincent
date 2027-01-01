// Übernimmt Kern und Regeln aus dem CLI-Repo (../askvincent-cli oder ../unslop), falls vorhanden.
// Ohne CLI-Repo bleiben die eingecheckten Kopien in src/lib unverändert.
import { existsSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const candidates = [process.env.ASKVINCENT_CLI, '../cli', '../askvincent-cli'].filter(Boolean);
const cli = candidates.map((p) => resolve(p)).find((p) => existsSync(`${p}/src/core.js`));
if (!cli) {
  console.log('CLI-Repo nicht gefunden, nutze eingecheckte Kopien in src/lib.');
  process.exit(0);
}
copyFileSync(`${cli}/src/core.js`, 'src/lib/core.js');
// Für den MCP-Server im Container: derselbe Kern, dieselben Regeln, dieselben Werkzeuge
mkdirSync('server/kern', { recursive: true });
copyFileSync(`${cli}/src/core.js`, 'server/kern/core.js');
copyFileSync(`${cli}/src/mcp-werkzeuge.js`, 'server/kern/mcp-werkzeuge.js');
// Der Connector meldet die Version der CLI, von der sein Kern stammt
writeFileSync('server/kern/version.json', `${JSON.stringify({ version: JSON.parse(readFileSync(`${cli}/package.json`, 'utf8')).version })}\n`);
for (const lang of ['de', 'en']) execFileSync(process.execPath, [`${cli}/scripts/build-rules.js`, lang, resolve(`src/lib/rules-${lang}.json`)], { cwd: cli, stdio: 'inherit' });
for (const lang of ['de', 'en']) copyFileSync(`src/lib/rules-${lang}.json`, `server/kern/rules-${lang}.json`);
// Offener Test: neu rechnen, damit /test-results immer die Werte der aktuellen Regeln zeigt
const offenerTest = resolve(cli, '../offener-test/pruefen.mjs');
if (existsSync(offenerTest)) {
  const { schreibe, alsJson } = await import(pathToFileURL(offenerTest).href);
  writeFileSync('src/data/testergebnis.json', alsJson(schreibe()));
}
// Skill zum Herunterladen auf der Website
const skill = resolve(cli, '../plugins/askvincent/skills/askvincent/SKILL.md');
if (existsSync(skill)) { mkdirSync('public/askvincent', { recursive: true }); copyFileSync(skill, 'public/askvincent/SKILL.md'); }
// Derselbe Skill für den MCP-Server: Claude lädt ihn über Skills over MCP (dann per / auswählbar)
if (existsSync(skill)) { mkdirSync('server/kern/skills/askvincent', { recursive: true }); copyFileSync(skill, 'server/kern/skills/askvincent/SKILL.md'); }
console.log(`Kern und Regeln aus ${cli} übernommen.`);
