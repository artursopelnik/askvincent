// MCP-Werkzeuge von AskVincent. Dieselbe Datei läuft lokal (askvincent mcp) und im Container unter /mcp.
// Abhängig nur von zod und den Funktionen, die der Aufrufer mitgibt: So bleibt der Prüfkern überall derselbe.
import { z } from 'zod';

export const MAX_ZEICHEN = 20_000;
const SPRACHE = z.enum(['de', 'en']).optional().describe('Sprache der Regeln: de oder en. Ohne Angabe erkennt Vincent sie selbst');

const NUR_DE_EN = 'Vincent prüft bisher nur Deutsch und Englisch. Dieser Text ist in einer anderen Sprache, ein Score wäre bedeutungslos. Vincent checks German and English only; this text is in another language, so a score would be meaningless.';

/** Sprache für die Regeln: angegeben, sonst erkannt, sonst Deutsch. 'andere' heißt: nicht prüfen. */
function spracheFuer(k, text, lang) {
  if (lang) return lang;
  const e = k.erkenneSprache ? k.erkenneSprache(text) : null;
  return e ?? 'de';
}

const HINWEIS = {
  de: 'Ändere nur die gefundenen Stellen. Zahlen, Daten, Beträge, Namen, Zitate und Quellen bleiben genau gleich, nichts Neues erfinden. Danach erneut prüfen, höchstens drei Runden. Ziel ist ein Text, der nach dem Autor klingt, nicht ein perfekter Score.',
  en: 'Change only the passages found. Numbers, dates, prices, names, quotes and sources stay exactly the same, invent nothing. Then check again, at most three rounds. The goal is a text that sounds like its author, not a perfect score.',
};

/** Knappe Form eines Ergebnisses für Agenten. */
export function kurz(r) {
  return {
    score: r.vincentValue,
    verdict: r.verdict,
    unique: r.badge,
    words: r.words,
    findings: r.findings.map((f) => ({
      rule: f.rule, name: f.name, line: f.line, excerpt: f.excerpt, hint: f.hint, tier: f.tier,
    })),
    next: r.findings.length === 0 ? null : HINWEIS[r.lang === 'en' ? 'en' : 'de'],
  };
}

const ergebnis = (daten) => ({
  content: [{ type: 'text', text: JSON.stringify(daten, null, 2) }],
  structuredContent: daten,
});
const fehler = (text) => ({ content: [{ type: 'text', text }], isError: true });

const ANNO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

/**
 * Meldet die Werkzeuge an einem McpServer an.
 * @param server McpServer
 * @param k { checkWithRules, rewriteWithRules, regeln(lang), seiteLaden(url), darfSeite?(): boolean, quelle }
 */
export function werkzeugeAnmelden(server, k) {
  server.registerTool('check_text', {
    title: 'Text prüfen',
    description: 'Prüft einen Text auf Floskeln und KI-Muster (deterministisch, ohne Sprachmodell). Liefert Vincent-Score 0 bis 100, Urteil und jede Fundstelle mit Hinweis. Ab 90 ist ein Text einzigartig. Nutze das vor und nach dem Umschreiben, höchstens drei Runden. Checks a text for filler and AI patterns; returns score, verdict and every finding with a hint.',
    inputSchema: {
      text: z.string().min(1).describe('Der Text, Klartext oder Markdown'),
      lang: SPRACHE,
      markdown: z.boolean().optional().describe('true, wenn der Text Markdown ist'),
    },
    annotations: ANNO,
  }, async ({ text, lang: angegeben, markdown = false }) => {
    if (text.length > MAX_ZEICHEN) return fehler(`Text zu lang: höchstens ${MAX_ZEICHEN} Zeichen pro Aufruf. Teile ihn auf.`);
    const lang = spracheFuer(k, text, angegeben);
    if (lang === 'andere') return fehler(NUR_DE_EN);
    const r = k.checkWithRules(text, k.regeln(lang), { lang, format: markdown ? 'markdown' : 'text' });
    return ergebnis(kurz(r));
  });

  server.registerTool('check_url', {
    title: 'Website prüfen',
    description: 'Lädt eine öffentliche Seite, zieht Klappentext, Haupttext und Beschreibung heraus und prüft jeden Teil. Interne Adressen und Seiten mit Anmeldung gehen nicht. Loads a public page and checks its texts.',
    inputSchema: {
      url: z.string().url().describe('Öffentliche Adresse, http oder https'),
      lang: SPRACHE.describe('Regeln erzwingen. Ohne Angabe: Sprache der Seite'),
    },
    annotations: { ...ANNO, openWorldHint: true },
  }, async ({ url, lang }) => {
    if (k.darfSeite && !k.darfSeite()) return fehler('Tageslimit für Website-Prüfungen erreicht. Prüfe den Text stattdessen mit check_text.');
    let seite;
    try { seite = await k.seiteLaden(url); } catch (e) { return fehler(`Seite nicht prüfbar: ${e.code || e.message}`); }
    const roh = seite.teile || [];
    if (roh.length === 0) return fehler('Auf der Seite steht kein prüfbarer Text.');
    const erkannt = lang || spracheFuer(k, roh.map((t) => t.text).join('\n'), (['de', 'en'].includes(seite.sprache) ? seite.sprache : undefined));
    if (erkannt === 'andere') return fehler(NUR_DE_EN);
    const sprache = erkannt;
    const teile = roh.map((t) => ({ part: t.art, ...kurz(k.checkWithRules(t.text, k.regeln(sprache), { lang: sprache })), text: t.text.slice(0, 4000) }));
    const schwach = teile.reduce((a, b) => (b.score < a.score ? b : a));
    return ergebnis({ url: seite.url, title: seite.titel, lang: sprache, score: schwach.score, verdict: schwach.verdict, unique: teile.every((t) => t.unique), parts: teile });
  });

  server.registerTool('fix_safe', {
    title: 'Sichere Stellen korrigieren',
    description: 'Korrigiert nur Stellen, die sich ohne Bedeutungsänderung beheben lassen (Gedankenstriche, Füllwörter, Anführungszeichen und ähnliches). Liefert den Text und die Liste der Änderungen, dazu was noch offen ist. Fixes only safe passages; returns the text, the changes and what is left.',
    inputSchema: { text: z.string().min(1), lang: SPRACHE },
    annotations: ANNO,
  }, async ({ text, lang: angegeben }) => {
    if (text.length > MAX_ZEICHEN) return fehler(`Text zu lang: höchstens ${MAX_ZEICHEN} Zeichen pro Aufruf.`);
    const lang = spracheFuer(k, text, angegeben);
    if (lang === 'andere') return fehler(NUR_DE_EN);
    const regeln = k.regeln(lang);
    const w = k.rewriteWithRules(text, k.checkWithRules(text, regeln, { lang }), regeln);
    const danach = k.checkWithRules(w.text, regeln, { lang });
    return ergebnis({ text: w.text, changes: w.applied.map((a) => ({ name: a.name, before: a.vorher, after: a.nachher })), ...kurz(danach) });
  });

  server.registerTool('get_rules', {
    title: 'Regeln',
    description: 'Liefert die aktuellen Regeln mit Name, Hinweis und Beispielen. Gut, um vor dem Schreiben zu wissen, was Vincent anstreicht. Returns the current rules.',
    inputSchema: { lang: SPRACHE },
    annotations: ANNO,
  }, async ({ lang = 'de' }) => ergebnis({
    lang,
    source: k.quelle,
    rules: k.regeln(lang).map((r) => ({ id: r.id, name: r.name, tier: r.tier, hint: r.hint, example: typeof r.examples?.hit === 'string' ? r.examples.hit : undefined })),
  }));
}
