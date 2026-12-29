#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { check, loadRules, rewrite, rewritePrompt, erkenneSprache } from './engine.js';

const HELP = `AskVincent: findet Floskeln in Texten und auf Websites

Aufruf:
  askvincent check [datei|-] [optionen]   Text prüfen (ohne Datei: stdin)
  askvincent fix [datei|-] [--prompt]     Sichere Stellen selbst umschreiben, Text ausgeben
  askvincent scan <url|datei.html>        Website oder Buchseite prüfen, Bericht ausgeben
  askvincent mcp                          MCP-Server über stdio für Claude Code, Cursor und andere Agents
  askvincent rules [--lang de]            Regeln auflisten

Optionen:
  --lang <de|en>              Sprache des Regelwerks (Standard: erkennt Vincent selbst, sonst de)
  --format <text|markdown>    Format des Textes (Standard: text)
  --json                      Ergebnis als JSON
  --sarif                     Ergebnis als SARIF (GitHub Code Scanning)
  --config <pfad>             Konfiguration (Standard: .askvincentrc.json)
  --out <datei.md>            Bericht von scan in Datei schreiben
  --no-design                 Design-Prüfung bei scan auslassen
  --prompt                    Bei fix: Auftrag für die eigene KI mit den übrigen Stellen ausgeben
  --write                     Bei fix: Datei direkt überschreiben

Exit-Codes: 0 = Einzigartig, 2 = nicht einzigartig, 1 = Fehler`;

// Ohne --lang erkennt Vincent die Sprache. Bei einer anderen Sprache als Deutsch oder Englisch gibt es keinen Score.
function spracheSetzen(opts, text) {
  if (opts.lang) return true;
  const e = erkenneSprache(text);
  if (e === 'andere') {
    console.error('Vincent prüft bisher nur Deutsch und Englisch. Dieser Text ist in einer anderen Sprache, ein Score wäre bedeutungslos. Mit --lang de oder --lang en lässt sich die Prüfung erzwingen.');
    return false;
  }
  opts.lang = e ?? 'de';
  return true;
}

function parseArgs(argv) {
  const opts = { design: true, lang: null, format: 'text', out: 'pretty', config: '.askvincentrc.json', file: null };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--lang') opts.lang = argv[++i];
    else if (a === '--format') opts.format = argv[++i];
    else if (a === '--json') opts.out = 'json';
    else if (a === '--sarif') opts.out = 'sarif';
    else if (a === '--config') opts.config = argv[++i];
    else if (a === '--out') opts.outFile = argv[++i];
    else if (a === '--no-design') opts.design = false;
    else if (a === '--prompt') opts.prompt = true;
    else if (a === '--write') opts.write = true;
    else rest.push(a);
  }
  opts.command = rest[0];
  opts.file = rest[1] && rest[1] !== '-' ? rest[1] : null;
  return opts;
}

function toSarif(result, uri) {
  return {
    version: '2.1.0',
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    runs: [{
      tool: { driver: { name: 'askvincent', version: '0.4.0', rules: loadRules(result.lang).map((r) => ({ id: r.id, name: r.name, help: { text: r.hint || '' } })) } },
      results: result.findings.map((f) => ({
        ruleId: f.rule,
        level: f.tier === 'floor' ? 'error' : f.tier === 'reflex' ? 'warning' : 'note',
        message: { text: `${f.name}: ${f.hint || ''}`.trim() },
        locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine: f.line, startColumn: f.col } } }],
      })),
    }],
  };
}

function pretty(result) {
  const lines = [];
  for (const f of result.findings) {
    lines.push(`${String(f.line).padStart(4)}:${String(f.col).padEnd(3)} ${f.rule.padEnd(4)} ${f.tier.padEnd(6)} ${f.name}`);
    lines.push(`          ${f.excerpt}`);
    if (f.hint) lines.push(`          → ${f.hint}`);
  }
  for (const s of result.skipped) lines.push(`  erlaubt  ${s.id}: ${s.reason}`);
  lines.push('');
  lines.push(`${result.verdict}: ${result.summary}`);
  lines.push(`Vincent-Score ${result.vincentValue} von 100`);
  if (result.floorOpen) lines.push('Nicht einzigartig: ein grober Fehler ist offen (Floor-Regel)');
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.command === 'mcp') {
    const { mcpStarten } = await import('./mcp.js');
    await mcpStarten();
    return new Promise(() => {});
  }
  if (opts.command === 'rules') {
    for (const r of loadRules(opts.lang || 'de')) console.log(`${r.id.padEnd(4)} ${r.tier.padEnd(6)} ${String(r.weight ?? '-').padEnd(2)} ${r.name}`);
    return 0;
  }
  if (opts.command === 'scan') {
    const { scan, reportMarkdown, scanTable } = await import('./scan.js');
    if (!opts.file) { console.error('Bitte eine URL oder HTML-Datei angeben.'); return 1; }
    const config = existsSync(opts.config) ? JSON.parse(readFileSync(opts.config, 'utf8')) : {};
    const r = await scan(opts.file, { design: opts.design, lang: opts.lang, allow: (config.allow || []).filter((a) => a.reason) });
    if (opts.out === 'json') console.log(JSON.stringify(r, null, 2));
    else {
      const md = reportMarkdown(r);
      console.log(scanTable(r));
      if (opts.outFile) { writeFileSync(opts.outFile, md); console.log(`Bericht geschrieben: ${opts.outFile}`); }
    }
    return r.badge ? 0 : 2;
  }
  if (opts.command === 'fix') {
    const text = readFileSync(opts.file ?? 0, 'utf8');
    if (!spracheSetzen(opts, text)) return 1;
    const w = rewrite(text, { lang: opts.lang, format: opts.file?.endsWith('.md') ? 'markdown' : opts.format });
    if (opts.prompt) {
      const config = existsSync(opts.config) ? JSON.parse(readFileSync(opts.config, 'utf8')) : {};
      console.log(rewritePrompt(w.text, check(w.text, { lang: opts.lang }).findings, opts.lang, config.stil || {}));
      return 0;
    }
    if (opts.write && opts.file) writeFileSync(opts.file, w.text);
    else process.stdout.write(w.text.endsWith('\n') ? w.text : `${w.text}\n`);
    const n = w.applied.length;
    console.error(`${n} ${n === 1 ? 'Stelle' : 'Stellen'} umgeschrieben, ${w.left.length} für dich oder deine KI (askvincent fix --prompt).`);
    return 0;
  }
  if (opts.command !== 'check') { console.log(HELP); return opts.command ? 1 : 0; }

  const text = readFileSync(opts.file ?? 0, 'utf8');
  if (!spracheSetzen(opts, text)) return 1;
  const config = existsSync(opts.config) ? JSON.parse(readFileSync(opts.config, 'utf8')) : {};
  const allow = (config.allow || []).filter((a) => {
    if (!a.reason) { console.error(`Regel ${a.id} ohne Begründung erlaubt: wird ignoriert.`); return false; }
    return true;
  });
  const format = opts.format !== 'text' ? opts.format : (opts.file?.endsWith('.md') ? 'markdown' : 'text');
  const result = check(text, { lang: opts.lang, format, allow });

  if (opts.out === 'json') console.log(JSON.stringify(result, null, 2));
  else if (opts.out === 'sarif') console.log(JSON.stringify(toSarif(result, opts.file || 'stdin'), null, 2));
  else console.log(pretty(result));
  return result.badge ? 0 : 2;
}

main().then((code) => { process.exitCode = code; }).catch((e) => { console.error(e.message); process.exitCode = 1; });
