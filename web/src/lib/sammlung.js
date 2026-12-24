// Sammelprüfung: CSV lesen, viele Texte werten, Ergebnis als CSV. Ohne DOM, damit npm test alles prüfen kann.
import { checkWithRules, countWords, erkenneSprache } from './core.js';

/** Wie auf der Startseite: darunter ist ein Score nicht aussagekräftig. */
export const MIN_WOERTER = 25;

/** Excel speichert CSV je nach Einstellung als UTF-8, UTF-16 oder Windows-1252. */
export function dekodiere(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
}

/** Zerlegt CSV mit festem Trennzeichen. Felder in Anführungszeichen dürfen Trenner und Zeilenumbrüche enthalten. */
function zerlege(text, trenner) {
  const zeilen = [];
  let zeile = [];
  let i = 0;
  const zeileFertig = () => {
    if (zeile.some((f) => f.trim())) zeilen.push(zeile);
    zeile = [];
  };
  while (i < text.length) {
    let feld = '';
    if (text[i] === '"') {
      i++;
      for (;;) {
        const ende = text.indexOf('"', i);
        if (ende === -1) { feld += text.slice(i); i = text.length; break; }
        feld += text.slice(i, ende);
        i = ende + 1;
        if (text[i] !== '"') break;
        feld += '"';
        i++;
      }
    }
    const start = i;
    while (i < text.length && text[i] !== trenner && text[i] !== '\n' && text[i] !== '\r') i++;
    zeile.push(feld + text.slice(start, i));
    if (text[i] === trenner) {
      i++;
      if (i === text.length) zeile.push('');
      continue;
    }
    if (text[i] === '\r' && text[i + 1] === '\n') i++;
    i++;
    zeileFertig();
  }
  zeileFertig();
  return zeilen;
}

/** Das Trennzeichen, bei dem fast alle Zeilen so viele Felder haben wie die erste. null: nur eine Spalte. */
function findeTrenner(text) {
  const probe = text.slice(0, 200000);
  let bester = null;
  let spalten = 1;
  for (const t of [';', ',', '\t']) {
    const zeilen = zerlege(probe, t);
    if (probe.length < text.length && zeilen.length > 1) zeilen.pop(); // abgeschnittene letzte Zeile
    const breite = zeilen[0]?.length ?? 0;
    const passend = zeilen.filter((z) => z.length === breite).length;
    if (breite > spalten && passend >= zeilen.length * 0.8) { bester = t; spalten = breite; }
  }
  return bester;
}

/** Liefert Spaltennamen (null ohne Kopfzeile) und Zeilen, alle gleich breit. */
export function csvLesen(roh) {
  const text = roh.replace(/^\uFEFF/, '');
  const alle = zerlege(text, findeTrenner(text));
  const breite = alle.reduce((m, z) => Math.max(m, z.length), 0);
  const zeilen = alle.map((z) => Array.from({ length: breite }, (_, i) => (z[i] ?? '').trim()));
  // Steht in der ersten Zeile schon ein ganzer Text, hat die Datei keine Kopfzeile
  const mitKopf = zeilen.length > 1 && zeilen[0].every((f) => countWords(f) < MIN_WOERTER);
  return { kopf: mitKopf ? zeilen[0] : null, zeilen: mitKopf ? zeilen.slice(1) : zeilen, breite };
}

/** Vorschlag: Text ist die Spalte mit den meisten Wörtern, Kennung eine Spalte wie ISBN, Artikelnummer oder Titel. */
export function spaltenVorschlag({ kopf, zeilen, breite }) {
  const probe = zeilen.slice(0, 50);
  const menge = Array.from({ length: breite }, (_, i) => probe.reduce((s, z) => s + countWords(z[i]), 0));
  const text = Math.max(0, menge.indexOf(Math.max(...menge)));
  const muster = [/titel|title|^name$|produktname|product.?name/i, /isbn|\bean\b|gtin|\bsku\b|artikel|handle|nummer|number|\bid\b/i];
  for (const m of muster) {
    const i = (kopf ?? []).findIndex((k, s) => s !== text && m.test(k));
    if (i !== -1) return { text, kennung: i };
  }
  const erste = menge.findIndex((_, i) => i !== text);
  return { text, kennung: erste }; // -1: Zeilennummer
}

/**
 * Wertet einen Text wie das Prüffeld der Startseite: gleiche Spracherkennung, gleiche Regeln, gleiche Zählung.
 * hinweis: '', 'kurz' oder 'sprache'. Mit Hinweis gibt es keinen Score.
 */
export function werte(kennung, text, regeln, lang) {
  const woerter = countWords(text);
  const leer = { kennung, text, woerter, score: null, urteil: '', funde: null, regel: '', grob: false };
  if (woerter < MIN_WOERTER) return { ...leer, hinweis: 'kurz' };
  const erkannt = erkenneSprache(text);
  if (erkannt === 'andere') return { ...leer, hinweis: 'sprache' };
  const sprache = erkannt ?? lang;
  const r = checkWithRules(text, regeln[sprache], { lang: sprache });
  const zahl = new Map();
  for (const f of r.findings) if (f.tier !== 'finish') zahl.set(f.name, (zahl.get(f.name) ?? 0) + 1);
  const [regel = '', mal = 0] = [...zahl].sort((a, b) => b[1] - a[1])[0] ?? [];
  const funde = [...zahl.values()].reduce((a, b) => a + b, 0);
  return { kennung, text, woerter, score: r.vincentValue, urteil: r.verdict, funde, regel, mal, grob: r.floorOpen, hinweis: '' };
}

/** Schlechteste zuerst, bei gleichem Score erst grobe Fehler, dann mehr Fundstellen. Nicht Geprüftes steht am Ende. */
export function sortiere(ergebnisse) {
  return [...ergebnisse].sort((a, b) =>
    (a.score === null) - (b.score === null) || a.score - b.score || b.grob - a.grob || b.funde - a.funde);
}

/** Ein Feld für CSV. Beginnt es wie eine Formel, setzt ein Apostroph sie außer Kraft, sonst führt Excel sie aus. */
function feld(wert, trenner) {
  let s = String(wert ?? '');
  if (typeof wert === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return s.includes(trenner) || /["\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

/** Mit BOM, damit Excel die Umlaute richtig liest. */
export function csvSchreiben(kopf, zeilen, trenner) {
  return `\uFEFF${[kopf, ...zeilen].map((z) => z.map((w) => feld(w, trenner)).join(trenner)).join('\r\n')}\r\n`;
}
