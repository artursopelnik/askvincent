// Sammelprüfung auf den Seiten für Buchhandel und Produkttexte: Dateien wählen, Spalten zuordnen, Tabelle, Export.
import { compileRules } from './core.js';
import rulesDe from './rules-de.json';
import rulesEn from './rules-en.json';
import { MAX_BYTES } from './datei.js';
import { csvLesen, csvSchreiben, dekodiere, sortiere, spaltenVorschlag, werte } from './sammlung.js';

const $ = (id) => document.getElementById(id);
const T = JSON.parse($('liste-i18n').textContent);
const REGELN = { de: compileRules(rulesDe), en: compileRules(rulesEn) };
const ZEILEN_JE_SCHRITT = 100;
// Chrome öffnet Adressen bis 2 MB. Längere Texte bekommen keinen Link.
const MAX_LINK = 1500000;

let tabelle = null;
let ergebnisse = [];
let gezeigt = 0;
// Jeder neue Lauf zählt hoch, ein älterer hört dann auf
let lauf = 0;

const zahl = (x) => x.toLocaleString(T.lang);
const setze = (s, werte) => s.replace(/\{(\w+)\}/g, (_, k) => werte[k]);
const n = (x, [eins, mehr]) => `${zahl(x)} ${x === 1 ? eins : mehr}`;
const meldung = (s) => { $('liste-meldung').textContent = s; };
const status = (s) => { $('liste-status').textContent = s; };
const istCsv = (d) => /\.(csv|tsv)$/i.test(d.name);
const pause = () => new Promise((r) => { setTimeout(r); });

/** Shops exportieren Beschreibungen oft als HTML. Geprüft wird der Text, den Kunden sehen. */
function ohneHtml(s) {
  if (!/<\/?[a-z][^>]*>|&(#\d+|#x[\da-f]+|[a-z]+);/i.test(s)) return s;
  const mitUmbruch = s.replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|ul|ol)>/gi, '$&\n');
  const doc = new DOMParser().parseFromString(mitUmbruch, 'text/html');
  for (const e of doc.querySelectorAll('script, style')) e.remove();
  return doc.body.textContent.replace(/\u00a0/g, ' ').replace(/[ \t]*\n\s*/g, '\n').trim();
}

function beginne() {
  lauf++;
  meldung('');
  status('');
  tabelle = null;
  $('liste-spalten').hidden = true;
  $('liste-ergebnis').hidden = true;
  return lauf;
}

// ---------- Eingang: CSV oder mehrere Dateien ----------
async function dateienAnnehmen(dateien) {
  if (!dateien.length) return;
  const nr = beginne();
  if (dateien.some(istCsv)) {
    if (dateien.length > 1) { meldung(T.csvAllein); return; }
    if (dateien[0].size > MAX_BYTES) { meldung(T.dateiFehler.gross); return; }
    const buf = await dateien[0].arrayBuffer().catch(() => null);
    if (nr !== lauf) return;
    if (buf) csvAnnehmen(buf, dateien[0].name); else meldung(T.dateiFehler.kaputt);
    return;
  }
  const { dateiLesen } = await import('./datei.js');
  const liste = [];
  for (const [i, d] of dateien.entries()) {
    if (nr !== lauf) return;
    status(setze(T.liest, { i: zahl(i + 1), n: zahl(dateien.length) }));
    try {
      liste.push(werte(d.name, await dateiLesen(d), REGELN, T.lang));
    } catch (e) {
      liste.push({ ...werte(d.name, '', REGELN, T.lang), woerter: null, hinweis: T.dateiFehler[e?.code] ? e.code : 'kaputt' });
    }
  }
  if (nr === lauf) zeige(liste, 0);
}

function csvAnnehmen(buf, name) {
  tabelle = csvLesen(dekodiere(buf));
  if (!tabelle.zeilen.length) { meldung(T.leer); return false; }
  const v = spaltenVorschlag(tabelle);
  const optionen = Array.from({ length: tabelle.breite }, (_, i) => new Option(tabelle.kopf?.[i] || setze(T.spalte, { n: i + 1 }), i));
  $('liste-text').replaceChildren(...optionen);
  $('liste-kennung').replaceChildren(new Option(T.zeilennummer, -1), ...optionen.map((o) => o.cloneNode(true)));
  $('liste-text').value = v.text;
  $('liste-kennung').value = v.kennung;
  $('liste-datei-name').textContent = setze(T.gelesen, { name, zeilen: n(tabelle.zeilen.length, T.zeilen) });
  vorschau();
  $('liste-spalten').hidden = false;
  $('liste-text').focus();
  return true;
}

function vorschau() {
  const s = Number($('liste-text').value);
  const text = ohneHtml(tabelle.zeilen.find((z) => z[s])?.[s] ?? '');
  $('liste-vorschau').textContent = text ? setze(T.vorschau, { text: text.length > 140 ? `${text.slice(0, 138).replace(/\s+\S*$/, '')} …` : text }) : T.spalteLeer;
}

async function csvPruefen() {
  const nr = ++lauf;
  const { zeilen, kopf } = tabelle;
  const s = Number($('liste-text').value);
  const k = Number($('liste-kennung').value);
  meldung('');
  $('liste-ergebnis').hidden = true;
  const liste = [];
  let ohneText = 0;
  let zuletzt = performance.now();
  for (const [i, z] of zeilen.entries()) {
    const text = ohneHtml(z[s]);
    // Zeilennummer wie in der Tabellenkalkulation, die Kopfzeile zählt mit
    const nummer = setze(T.zeile, { n: i + (kopf ? 2 : 1) });
    if (text) liste.push(werte((k >= 0 && z[k]) || nummer, text, REGELN, T.lang));
    else ohneText++;
    // Zwischendurch Luft lassen, damit die Seite bei großen Listen bedienbar bleibt
    if (performance.now() - zuletzt > 50) {
      status(setze(T.prueft, { i: zahl(i + 1), n: zahl(zeilen.length) }));
      await pause();
      if (nr !== lauf) return;
      zuletzt = performance.now();
    }
  }
  if (!liste.length) { status(''); meldung(T.spalteLeer); return; }
  zeige(liste, ohneText);
}

// ---------- Ergebnis ----------
const hinweisText = (e) => T.hinweise[e.hinweis] ?? T.dateiFehler[e.hinweis] ?? '';

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text !== undefined) e.textContent = text;
  return e;
}

function zeileBauen(e) {
  const tr = el('tr');
  tr.setAttribute('role', 'row');
  const zelle = (klasse, tag = 'td') => {
    const z = el(tag, klasse);
    z.setAttribute('role', tag === 'th' ? 'rowheader' : 'cell');
    tr.append(z);
    return z;
  };
  const kennung = zelle('kennung', 'th');
  kennung.scope = 'row';
  const hash = e.score === null ? '' : encodeURIComponent(e.text.toWellFormed?.() ?? e.text);
  if (hash && hash.length < MAX_LINK) {
    // Der Text steht im Hash und geht deshalb nie an den Server, wie beim Lesezeichen
    const a = el('a', '', e.kennung);
    a.href = `${T.pfadStart}#text=${hash}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.append(el('span', 'visually-hidden', ` ${T.neuerTab}`));
    kennung.append(a);
  } else kennung.textContent = e.kennung;
  if (e.score === null) {
    const z = zelle('ungeprueft');
    z.colSpan = 3;
    z.textContent = hinweisText(e);
    return tr;
  }
  const score = zelle('score');
  score.dataset.urteil = e.urteil;
  score.append(el('strong', '', String(e.score)), ' ', el('span', 'urteil', T.urteile[e.urteil]));
  const funde = zelle('funde-zahl');
  funde.append(zahl(e.funde), el('span', 'einheit', ` ${T.fundstellen[e.funde === 1 ? 0 : 1]}`));
  const regel = zelle(e.regel ? 'regel-name' : 'regel-name ohne');
  regel.textContent = e.regel ? (e.mal > 1 ? `${e.regel} (${zahl(e.mal)}×)` : e.regel) : T.keine;
  if (e.grob) regel.append(el('span', 'grob', T.grob));
  return tr;
}

function mehrZeilen() {
  const neu = ergebnisse.slice(gezeigt, gezeigt + ZEILEN_JE_SCHRITT).map(zeileBauen);
  $('liste-zeilen').append(...neu);
  gezeigt += neu.length;
  const rest = ergebnisse.length - gezeigt;
  $('liste-mehr').hidden = rest === 0;
  $('liste-mehr').textContent = setze(T.mehr, { n: zahl(Math.min(rest, ZEILEN_JE_SCHRITT)), rest: zahl(rest) });
  return neu[0];
}

function zeige(liste, ohneText) {
  ergebnisse = sortiere(liste);
  gezeigt = 0;
  $('liste-zeilen').replaceChildren();
  mehrZeilen();
  const geprueft = ergebnisse.filter((e) => e.score !== null);
  const je = Object.keys(T.urteile).reverse()
    .map((u) => [u, geprueft.filter((e) => e.urteil === u).length])
    .filter(([, x]) => x > 0)
    .map(([u, x]) => `${zahl(x)} × ${T.urteile[u]}`);
  const offen = ergebnisse.length - geprueft.length;
  $('liste-summe').textContent = [
    `${n(geprueft.length, T.geprueft)}${je.length ? `: ${je.join(', ')}` : ''}.`,
    offen ? `${n(offen, T.offen)}.` : '',
    ohneText ? `${n(ohneText, T.ohneText)}.` : '',
  ].filter(Boolean).join(' ');
  status('');
  $('liste-ergebnis').hidden = false;
  $('liste-titel').focus();
}

$('liste-export').addEventListener('click', () => {
  const zeilen = ergebnisse.map((e) => [
    e.kennung, e.score, e.score === null ? '' : T.urteile[e.urteil], e.funde, e.regel, e.woerter,
    e.score === null ? hinweisText(e) : e.grob ? T.grob : '',
  ]);
  const link = document.createElement('a');
  // Deutsches Excel erwartet Semikolon, englisches Komma
  link.href = URL.createObjectURL(new Blob([csvSchreiben(T.exportKopf, zeilen, T.lang === 'de' ? ';' : ',')], { type: 'text/csv;charset=utf-8' }));
  link.download = T.exportName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
});

$('liste-mehr').addEventListener('click', () => {
  const erste = mehrZeilen();
  const ziel = erste?.querySelector('a') ?? erste?.firstElementChild;
  if (ziel && !ziel.href) ziel.tabIndex = -1;
  ziel?.focus();
});

$('liste-text').addEventListener('change', vorschau);
$('liste-spalten').addEventListener('submit', (e) => { e.preventDefault(); csvPruefen(); });

const wahl = $('liste-dateien');
wahl.addEventListener('change', () => {
  const dateien = [...wahl.files];
  wahl.value = '';
  dateienAnnehmen(dateien);
});

$('liste-beispiel').addEventListener('click', async () => {
  const nr = beginne();
  const buf = await fetch(T.beispiel).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  if (nr !== lauf) return;
  if (!buf) { meldung(T.dateiFehler.kaputt); return; }
  if (csvAnnehmen(buf, T.beispiel.split('/').pop())) csvPruefen();
});

const ablage = $('liste-ablage');
ablage.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); ablage.classList.add('ziehen'); } });
ablage.addEventListener('dragleave', (e) => { if (!ablage.contains(e.relatedTarget)) ablage.classList.remove('ziehen'); });
ablage.addEventListener('drop', (e) => {
  ablage.classList.remove('ziehen');
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault();
  dateienAnnehmen([...e.dataTransfer.files]);
});
