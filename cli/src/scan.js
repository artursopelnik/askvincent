import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';
import { Readability } from '@mozilla/readability';
import { check, countWords, erkenneSprache } from './engine.js';

const require = createRequire(import.meta.url);

// ---------- Laden ----------

export async function loadPage(target) {
  if (/^https?:\/\//i.test(target)) {
    const res = await fetch(target, {
      headers: { 'user-agent': 'askvincent/0.3 (+https://askvincent.sotec.app)', 'accept-language': 'de-DE,de;q=0.9' },
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`Seite nicht ladbar: HTTP ${res.status} für ${target}`);
    return { url: res.url, html: await res.text() };
  }
  return { url: `file://${resolve(target)}`, html: readFileSync(target, 'utf8') };
}

// ---------- Text herausziehen ----------

const clean = (s) => (s || '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

function jsonLdItems(doc) {
  const items = [];
  for (const el of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(el.textContent);
      const walk = (d) => {
        if (Array.isArray(d)) return d.forEach(walk);
        if (d && typeof d === 'object') {
          items.push(d);
          if (d['@graph']) walk(d['@graph']);
        }
      };
      walk(data);
    } catch { /* kaputtes JSON-LD ignorieren */ }
  }
  return items;
}

function paragraphsOf(node) {
  const gesehen = new Set();
  const blocks = [...node.querySelectorAll('h1,h2,h3,h4,p,li,blockquote')]
    .map((el) => clean(el.textContent))
    .filter((t) => t.length > 0)
    // Karussells und Slider wiederholen Absätze: jeder längere Absatz zählt nur einmal
    .filter((t) => t.length < 40 || (!gesehen.has(t) && gesehen.add(t)));
  return blocks.length ? blocks.join('\n\n') : clean(node.textContent);
}

export function extract(html, url) {
  const virtualConsole = new VirtualConsole();
  const dom = new JSDOM(html, { url: url.startsWith('http') ? url : 'https://example.invalid/', virtualConsole });
  const doc = dom.window.document;
  const meta = (sel) => doc.querySelector(sel)?.getAttribute('content') || '';

  const ld = jsonLdItems(doc);
  const types = (i) => [].concat(i['@type'] || []).map(String);
  const book = ld.find((i) => types(i).some((t) => /Book/i.test(t)));
  const product = ld.find((i) => types(i).some((t) => /Product/i.test(t)));
  const item = book || product;

  const article = new Readability(doc.cloneNode(true)).parse();
  let mainText = '';
  if (article?.content) {
    const frag = new JSDOM(`<body>${article.content}</body>`, { virtualConsole }).window.document.body;
    mainText = paragraphsOf(frag);
  }

  const blocks = [];
  const add = (name, text) => {
    text = clean(text);
    if (countWords(text) < 15) return;
    if (blocks.some((b) => b.text.includes(text.slice(0, 120)) || text.includes(b.text.slice(0, 120)))) return;
    blocks.push({ name, text });
  };
  if (item?.description) add(book ? 'Klappentext' : 'Produktbeschreibung', item.description);
  add('Haupttext', mainText);
  add('Meta-Beschreibung', meta('meta[name="description"]') || meta('meta[property="og:description"]'));

  return {
    title: clean(item?.name || meta('meta[property="og:title"]') || doc.title),
    author: clean([].concat(item?.author || []).map((a) => a.name || a).join(', ')),
    kind: book ? 'Buch' : product ? 'Produkt' : 'Website',
    lang: (doc.documentElement.getAttribute('lang') || '').slice(0, 2).toLowerCase() || guessLang(mainText),
    blocks,
  };
}

function guessLang(text) {
  const words = (text.toLowerCase().match(/\p{L}+/gu) || []).slice(0, 400);
  const de = words.filter((w) => ['der', 'die', 'und', 'ist', 'nicht', 'mit', 'für', 'auf', 'ein', 'eine'].includes(w)).length;
  const en = words.filter((w) => ['the', 'and', 'is', 'not', 'with', 'for', 'on', 'of', 'to', 'a'].includes(w)).length;
  const ru = (text.match(/[а-яё]/giu) || []).length;
  if (ru > words.length) return 'ru';
  return de >= en ? 'de' : 'en';
}

// ---------- Design-Prüfung (unslop-anything, MIT) ----------

export function designCheck(html) {
  let detector;
  try {
    detector = require.resolve('unslop-anything/skills/unslop-anything/scripts/detect.js');
  } catch {
    return { available: false };
  }
  const dir = mkdtempSync(join(tmpdir(), 'askvincent-design-'));
  try {
    writeFileSync(join(dir, 'index.html'), html);
    let out;
    try {
      out = execFileSync(process.execPath, [detector, dir, '--json', '--platform', 'web'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch (e) {
      out = e.stdout; // Exit-Code 2 heißt nur: es gibt Funde
    }
    const data = JSON.parse(out || '{"findings":[]}');
    const findings = (data.findings || []).map((f) => ({ rule: f.rule, severity: f.severity, message: f.message, fix: f.fix }));
    const bySeverity = { critical: 0, noticeable: 0, minor: 0 };
    for (const f of findings) bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
    return { available: true, findings, bySeverity };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ---------- Gesamter Scan ----------

export async function scan(target, { design = true, allow = [], lang = null } = {}) {
  const { url, html } = await loadPage(target);
  const page = extract(html, url);
  const warnings = [];
  const erkannt = lang || erkenneSprache(page.blocks.map((b) => b.text).join('\n\n')) || (page.lang === 'en' ? 'en' : 'de');
  if (erkannt === 'andere') throw new Error('Vincent prüft bisher nur Deutsch und Englisch. Diese Seite ist in einer anderen Sprache, ein Score wäre bedeutungslos.');
  if (!page.blocks.length) warnings.push('Kein prüfbarer Text gefunden. Die Seite lädt ihren Inhalt vermutlich erst per JavaScript.');

  const blocks = page.blocks.map((b) => ({ ...b, result: check(b.text, { lang: erkannt, allow }) }));
  const all = check(page.blocks.map((b) => b.text).join('\n\n'), { lang: erkannt, allow });

  return {
    url,
    scannedAt: new Date().toISOString(),
    title: page.title,
    author: page.author,
    kind: page.kind,
    lang: erkannt,
    words: all.words,
    score: all.score,
    vincentValue: all.vincentValue,
    verdict: all.verdict,
    summary: (() => {
      const n = blocks.reduce((a, b) => a + b.result.findings.filter((f) => f.tier !== 'finish').length, 0);
      return n === 0 ? 'Keine Floskeln gefunden' : `${n} ${n === 1 ? 'Floskel' : 'Floskeln'} in ${all.words} Wörtern`;
    })(),
    level: all.level,
    badge: all.badge && page.blocks.length > 0,
    floorOpen: all.floorOpen,
    blocks,
    design: design ? designCheck(html) : { available: false, skipped: true },
    warnings,
  };
}

// ---------- Bericht ----------

const SEVERITY_DE = { critical: 'kritisch', noticeable: 'auffällig', minor: 'gering' };

export function reportMarkdown(r) {
  const date = new Date(r.scannedAt).toLocaleDateString('de-DE');
  const L = [];
  L.push(`# AskVincent-Bericht: ${r.title || r.url}`);
  L.push('');
  L.push(`Geprüft am ${date}, ${r.kind}${r.author ? ` von ${r.author}` : ''}, ${r.words} Wörter`);
  L.push(`Quelle: ${r.url}`);
  L.push('');
  L.push('## Ergebnis');
  L.push('');
  L.push(`**${r.verdict}.** ${r.summary}. Vincent-Score ${r.vincentValue} von 100, höher ist besser.`);
  L.push('', r.badge ? 'Der Text erhält das Siegel „Einzigartig“.' : r.floorOpen ? 'Kein Siegel, weil ein grober Fehler offen ist.' : 'Kein Siegel, dafür braucht es einen Vincent-Score ab 90.');
  for (const w of r.warnings) L.push('', `Hinweis: ${w}`);
  L.push('');
  L.push('| Bereich | Wörter | Urteil | Vincent-Score | Funde |');
  L.push('| --- | --- | --- | --- | --- |');
  for (const b of r.blocks) L.push(`| ${b.name} | ${b.result.words} | ${b.result.verdict} | ${b.result.vincentValue} | ${b.result.findings.length} |`);
  if (r.design.available && !r.design.findings.length) L.push('| Design (unslop-anything) | | | | keine |');
  if (r.design.available && r.design.findings.length) {
    const s = r.design.bySeverity;
    L.push(`| Design (unslop-anything) | | | | ${r.design.findings.length} (${s.critical} kritisch, ${s.noticeable} auffällig, ${s.minor} gering) |`);
  }

  // Häufigste Regeln über alle Bereiche
  const counts = new Map();
  for (const b of r.blocks) for (const f of b.result.findings) {
    const c = counts.get(f.rule) || { ...f, n: 0 };
    c.n++;
    counts.set(f.rule, c);
  }
  if (counts.size) {
    L.push('', '## Häufigste Muster', '');
    for (const c of [...counts.values()].sort((a, b) => b.n * b.weight - a.n * a.weight).slice(0, 5)) {
      L.push(`- **${c.rule} ${c.name}** (${c.n}×): ${c.hint}`);
    }
  }

  for (const b of r.blocks) {
    L.push('', `## ${b.name}`, '');
    if (!b.result.findings.length) { L.push('Keine Funde.'); continue; }
    L.push('| Regel | Stufe | Stelle | Tipp |');
    L.push('| --- | --- | --- | --- |');
    for (const f of b.result.findings) {
      L.push(`| ${f.rule} ${f.name} | ${f.tier} | ${f.excerpt.replace(/\|/g, '\\|')} | ${f.hint || ''} |`);
    }
  }

  if (r.design.available && r.design.findings.length) {
    L.push('', '## Design', '');
    L.push('Geprüft mit dem statischen Detektor von unslop-anything (MIT). Er liest nur das ausgelieferte HTML und CSS, nicht die gerenderte Seite.');
    L.push('');
    L.push('| Regel | Schwere | Befund | Tipp |');
    L.push('| --- | --- | --- | --- |');
    for (const f of r.design.findings.slice(0, 15)) {
      L.push(`| ${f.rule} | ${SEVERITY_DE[f.severity] || f.severity} | ${f.message} | ${f.fix || ''} |`);
    }
    if (r.design.findings.length > 15) L.push('', `… und ${r.design.findings.length - 15} weitere.`);
  }

  L.push('', '## Methode', '');
  L.push('AskVincent prüft regelbasiert und ohne Sprachmodell. Bewertet wird die Qualität des Textes, nicht seine Herkunft. Der Vincent-Score ist 100 minus der gewichteten Zahl an Floskeln pro 1.000 Wörter. Ab 90 gilt ein Text als einzigartig. Ein grober Fehler (Floor-Regel) verhindert das Siegel unabhängig vom Wert.');
  return L.join('\n');
}

export function scanTable(r) {
  const pad = (v, n) => String(v).padEnd(n);
  const lines = [];
  for (const b of r.blocks) {
    lines.push(`${pad(b.name === 'Meta-Beschreibung' ? 'Beschreibung' : b.name, 14)}${pad(b.result.verdict, 19)}Score ${String(b.result.vincentValue).padStart(3)}  ${b.result.findings.length} Funde`);
  }
  if (r.design.available) lines.push(`${pad('Design', 14)}${pad('', 19)}${' '.repeat(10)}${r.design.findings.length} Funde`);
  lines.push('');
  lines.push(r.badge ? 'Einzigartig: Siegel kann vergeben werden' : `Kein Siegel: ${r.blocks.filter((b) => !b.result.badge).map((b) => `${b.name}: ${b.result.verdict}`).join(', ') || 'zu wenig Text'}`.replace('Kein Siegel: ', 'Kein Siegel. '));
  return lines.join('\n');
}
