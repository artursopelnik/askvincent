import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compileRules } from '../src/lib/core.js';
import { csvLesen, csvSchreiben, dekodiere, sortiere, spaltenVorschlag, werte } from '../src/lib/sammlung.js';

const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const REGELN = { de: compileRules(json('../src/lib/rules-de.json')), en: compileRules(json('../src/lib/rules-en.json')) };
const LANG = 'Die Tasse ist aus Steinzeug und fasst 300 ml. Durch den Henkel passen drei Finger, der Boden ist unglasiert und steht auch auf einem nassen Tisch fest. Sie darf in die Spülmaschine.';

test('CSV: Trenner, Anführungszeichen, Zeilenumbruch im Feld, CRLF und leere Zeilen', () => {
  const { kopf, zeilen } = csvLesen('\uFEFFNr;Text\r\n1;"Er sagte ""Hallo""; dann\nging er"\r\n\r\n2;ohne Zeichen\r\n');
  assert.deepEqual(kopf, ['Nr', 'Text']);
  assert.deepEqual(zeilen, [['1', 'Er sagte "Hallo"; dann\nging er'], ['2', 'ohne Zeichen']]);
  assert.deepEqual(csvLesen('a,b\n1,\n2,x').zeilen, [['1', ''], ['2', 'x']]);
  assert.deepEqual(csvLesen('a\tb\n1\t2').zeilen, [['1', '2']]);
  assert.deepEqual(csvLesen('').zeilen, []);
});

test('CSV: Eine Spalte mit Kommas im Text bleibt eine Spalte, ohne Kopfzeile geht kein Text verloren', () => {
  const eine = csvLesen(`Text\n${LANG}\n${LANG}`);
  assert.equal(eine.breite, 1);
  assert.equal(eine.zeilen[0][0], LANG);
  const ohneKopf = csvLesen(`1;"${LANG}"\n2;"${LANG}"`);
  assert.equal(ohneKopf.kopf, null);
  assert.equal(ohneKopf.zeilen.length, 2);
});

test('Umlaute aus Excel: Windows-1252, UTF-8 und UTF-16', () => {
  assert.equal(dekodiere(Uint8Array.from([0x54, 0xfc, 0x72])), 'Tür');
  assert.equal(dekodiere(new TextEncoder().encode('Tür')), 'Tür');
  assert.equal(dekodiere(Uint8Array.from([0xff, 0xfe, 0x54, 0, 0xfc, 0, 0x72, 0])), 'Tür');
});

test('Spalten: Text ist die längste, Kennung der Titel, sonst die Nummer', () => {
  assert.deepEqual(spaltenVorschlag(csvLesen(`ISBN;Titel;Text\n1;A;"${LANG}"`)), { text: 2, kennung: 1 });
  assert.deepEqual(spaltenVorschlag(csvLesen(`Text;Preis;SKU\n"${LANG}";5;x1`)), { text: 0, kennung: 2 });
  assert.deepEqual(spaltenVorschlag(csvLesen(`Text\n${LANG}`)), { text: 0, kennung: -1 });
});

test('Zu kurze und fremdsprachige Texte bekommen keinen Score und stehen am Ende', () => {
  const kurz = werte('k', 'Nur ein paar Wörter.', REGELN, 'de');
  const fremd = werte('f', 'Le chat est sur la table et il ne veut pas descendre, car les enfants jouent dans le jardin avec une balle que le voisin a donnée pour la fête du village.', REGELN, 'de');
  const gut = werte('g', LANG, REGELN, 'de');
  assert.deepEqual([kurz.score, kurz.hinweis], [null, 'kurz']);
  assert.deepEqual([fremd.score, fremd.hinweis], [null, 'sprache']);
  assert.equal(gut.score, 100);
  assert.deepEqual(sortiere([kurz, gut]).map((e) => e.kennung), ['g', 'k']);
});

test('Export: Anführungszeichen, Trenner und keine Formeln aus fremden Feldern', () => {
  const csv = csvSchreiben(['a', 'b'], [['=1+1', 90], ['x;"y"', null]], ';');
  assert.equal(csv, '\uFEFFa;b\r\n\'=1+1;90\r\n"x;""y""";\r\n');
});

const ENGLISCH = 'The mug is made of stoneware and holds 300 ml. Three fingers fit through the handle, the base is unglazed and stands firmly on a wet table. It is safe in the dishwasher.';
for (const [lang, text] of [['de', LANG], ['en', ENGLISCH]]) test(`Tempo ${lang}: 1000 Texte mit eigenem Inhalt in unter 10 Sekunden`, (t) => {
  const start = performance.now();
  for (let i = 0; i < 1000; i++) werte(String(i), `Nummer ${i}: ${text} ${text}`, REGELN, lang);
  const ms = Math.round(performance.now() - start);
  t.diagnostic(`${ms} ms`);
  assert.ok(ms < 10000, `${ms} ms`);
});

for (const [datei, lang] of [['klappentexte', 'de'], ['produkttexte', 'de'], ['blurbs', 'en']]) {
  test(`Beispieldatei ${datei}: jede Stufe kommt vor, dazu ein zu kurzer Text`, () => {
    const tabelle = csvLesen(dekodiere(readFileSync(new URL(`../public/beispiele/${datei}.csv`, import.meta.url))));
    const { text, kennung } = spaltenVorschlag(tabelle);
    assert.deepEqual([text, kennung], [2, 1]);
    const e = sortiere(tabelle.zeilen.map((z) => werte(z[kennung], z[text].replace(/<[^>]+>/g, ' '), REGELN, lang)));
    const bild = e.map((x) => `${x.kennung}: ${x.score} ${x.urteil} ${x.regel}`).join('\n');
    assert.deepEqual(new Set(e.map((x) => x.urteil)), new Set(['Viele Floskeln', 'Ein paar Floskeln', 'Einzigartig', '']), bild);
    assert.equal(e.at(-1).hinweis, 'kurz');
  });
}
