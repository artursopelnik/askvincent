// Offener Test: prüft jeden Text der Sammlung mit den Regeln von Vincent und zählt die Fundstellen.
// Nachrechnen: npm ci --prefix cli && node offener-test/pruefen.mjs
// Schreibt ergebnisse.json und die lesbaren Texte (texte-de.txt, texte-en.txt). Der Build der Website ruft es ebenfalls auf.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { check, readRawRules, countWords } from '../cli/src/engine.js';

const HIER = new URL('./', import.meta.url);
const lies = (pfad) => readFileSync(new URL(`quellen/${pfad}`, HIER), 'utf8');
const json = (pfad) => JSON.parse(lies(pfad));
const nachZahl = (a, b) => parseInt(a, 10) - parseInt(b, 10);
const dateien = (ordner) => readdirSync(new URL(`quellen/${ordner}/`, HIER)).filter((f) => /^\d/.test(f)).sort(nachZahl);

export const SORTEN = ['literatur', 'nachrichten', 'ki'];

const BUECHER = {
  2188: 'Rainer Maria Rilke, Die Aufzeichnungen des Malte Laurids Brigge (1910)',
  2407: 'Johann Wolfgang von Goethe, Die Leiden des jungen Werther (1774)',
  6341: 'E. T. A. Hoffmann, Nachtstücke (1816)',
  24173: 'Stefan Zweig, Brennendes Geheimnis (1911)',
  24249: 'Heinrich Heine, Die Harzreise (1826)',
  29553: 'Adalbert Stifter, Bunte Steine (1853)',
  34717: 'Robert Musil, Die Verwirrungen des Zöglings Törleß (1906)',
  35312: 'Joseph von Eichendorff, Aus dem Leben eines Taugenichts (1826)',
  45798: 'Annette von Droste-Hülshoff, Die Judenbuche (1842)',
  74008: 'Theodor Storm, Der Schimmelreiter (1888)',
  35: 'H. G. Wells, The Time Machine (1895)',
  84: 'Mary Shelley, Frankenstein (1818)',
  98: 'Charles Dickens, A Tale of Two Cities (1859)',
  144: 'Virginia Woolf, The Voyage Out (1915)',
  160: 'Kate Chopin, The Awakening (1899)',
  174: 'Oscar Wilde, The Picture of Dorian Gray (1891)',
  215: 'Jack London, The Call of the Wild (1903)',
  345: 'Bram Stoker, Dracula (1897)',
  2701: 'Herman Melville, Moby Dick (1851)',
  2852: 'Arthur Conan Doyle, The Hound of the Baskervilles (1902)',
};

/** Alle Texte einer Sprache, aus den unveränderten Antworten der Quellen herausgelöst. */
export function texte(lang) {
  const literatur = dateien(`literatur-${lang}`).map((f) => {
    const nr = parseInt(f, 10);
    // Der Ausschnitt beginnt und endet mitten im Satz: vorn und hinten bis zum Satzende kürzen
    const roh = lies(`literatur-${lang}/${f}`).replace(/\r/g, '');
    const ganz = roh.match(/[.!?]["”“’»«]*\s+([\s\S]*[.!?]["”“’»«]*)\s/)[1];
    // Gutenberg bricht Zeilen fest um und zeichnet Kursives mit _ oder = aus
    const text = ganz.split(/\n\s*\n/).map((a) => a.replace(/\s+/g, ' ').replace(/[_=]/g, '').trim()).filter(Boolean).join('\n\n');
    return { sorte: 'literatur', titel: BUECHER[nr], quelle: `https://www.gutenberg.org/ebooks/${nr}`, text };
  });
  const nachrichten = json(`nachrichten-${lang}.json`).query.pages.map((p) => ({
    sorte: 'nachrichten',
    titel: p.title,
    quelle: `https://${lang}.wikinews.org/w/index.php?oldid=${p.revisions[0].revid}`,
    // Ohne Orts- und Datumszeile: Deren Gedankenstrich stammt aus der Vorlage, nicht vom Autor
    text: p.extract.replace(lang === 'de' ? /^[^\n]{0,90}?\d\d\.\d\d\.\d{4} – / : /^\w+, \w+ \d+, \d{4}\s+/, '').replace(/\n+/g, '\n\n').trim(),
  }));
  const ki = lang === 'de'
    ? dateien('ki-de').map((f) => json(`ki-de/${f}`).rows[0].row).map((r) => ({ sorte: 'ki', titel: `${r.title} (${r.generator_model}, ${r.id})`, quelle: 'https://huggingface.co/datasets/JanSchachtschabel/synthetic-german-educational-materials-50k', text: r.fulltext.trim() }))
    : json('ki-en.json').rows.map(({ row, row_idx: nr }) => ({ sorte: 'ki', titel: `${row.prompt.match(/tutorial on "(.*)", in the style/)[1]} (Mixtral-8x7B-Instruct, Zeile ${nr})`, quelle: 'https://huggingface.co/datasets/HuggingFaceTB/cosmopedia', text: row.text.trim() }));
  return [...literatur, ...nachrichten, ...ki];
}

const rund = (x) => Math.round(x * 10) / 10;
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length / 2; return s.length % 2 ? s[Math.floor(m)] : (s[m - 1] + s[m]) / 2; };

export function berechne() {
  const alle = {};
  for (const lang of ['de', 'en']) {
    // KI-Texte liegen als Markdown vor. Als Markdown geprüft, zählt die Auszeichnung selbst nicht als Fund.
    // F5 (Abgebrochener Text) zählt nicht: Viele Texte sind Ausschnitte. Auf den Score hat F5 keinen Einfluss.
    const geprueft = texte(lang).map((t) => {
      const r = check(t.text, { lang, format: t.sorte === 'ki' ? 'markdown' : 'text' });
      return { ...t, r: { ...r, findings: r.findings.filter((f) => f.rule !== 'F5') } };
    });
    const summe = (liste, f) => liste.reduce((n, x) => n + f(x), 0);
    const sorten = {};
    for (const sorte of SORTEN) {
      const liste = geprueft.filter((t) => t.sorte === sorte);
      const woerter = summe(liste, (t) => countWords(t.text));
      const funde = summe(liste, (t) => t.r.findings.length);
      const scores = liste.map((t) => t.r.vincentValue);
      sorten[sorte] = {
        texte: liste.length, woerter, funde, je1000: rund((funde * 1000) / woerter),
        ohneFund: liste.filter((t) => !t.r.findings.length).length,
        ab90: scores.filter((s) => s >= 90).length, ab70: scores.filter((s) => s >= 70 && s < 90).length, unter70: scores.filter((s) => s < 70).length,
        median: median(scores), min: Math.min(...scores), max: Math.max(...scores),
      };
    }
    const regeln = readRawRules(lang).filter((regel) => regel.id !== 'F5').map((regel) => {
      const zahl = Object.fromEntries(SORTEN.map((s) => [s, summe(geprueft.filter((t) => t.sorte === s), (t) => t.r.findings.filter((f) => f.rule === regel.id).length)]));
      return { id: regel.id, name: regel.name, funde: zahl, je1000: Object.fromEntries(SORTEN.map((s) => [s, rund((zahl[s] * 1000) / sorten[s].woerter)])) };
    });
    alle[lang] = {
      sorten,
      regeln,
      einzeln: geprueft.map((t) => ({ sorte: t.sorte, titel: t.titel, quelle: t.quelle, woerter: t.r.words, score: t.r.vincentValue, funde: t.r.findings.map((f) => ({ regel: f.rule, stelle: f.excerpt })) })),
    };
  }
  return alle;
}

export const alsJson = (x) => `${JSON.stringify(x, null, 1)}\n`;

export function schreibe() {
  const ergebnis = berechne();
  writeFileSync(new URL('ergebnisse.json', HIER), alsJson(ergebnis));
  for (const lang of ['de', 'en']) writeFileSync(new URL(`texte-${lang}.txt`, HIER), texte(lang).map((t) => `=== ${t.sorte} | ${t.titel} | ${t.quelle}\n\n${t.text}\n`).join('\n'));
  return ergebnis;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ergebnis = schreibe();
  for (const lang of ['de', 'en']) { console.log(lang); console.table(ergebnis[lang].sorten); }
}
