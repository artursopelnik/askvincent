// Startseite: Reiter, Prüfung von Text oder Website, Ergebnis, Umschreiben.
import { compileRules, checkWithRules, rewriteWithRules, rewritePrompt, erkenneSprache } from './core.js';
import rulesDe from './rules-de.json';
import rulesEn from './rules-en.json';
import { scalePos } from './scale.js';
import { unterschied } from './unterschied.js';
import { ergebnisBild } from './bild.js';
import { zaehle } from './zaehlen.js';

const $ = (id) => document.getElementById(id);
const T = JSON.parse($('i18n').textContent);
const LANG = T.lang;
const REGELN = { de: compileRules(rulesDe), en: compileRules(rulesEn) };
let sprache = LANG;
let rules = REGELN[LANG];
const n = (x, eins, mehr) => `${x} ${x === 1 ? eins : mehr}`;
const fmt = (s, x) => s.replace('{n}', x).replace('{rest}', x);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const q = (s) => `${T.anf[0]}${esc(s)}${T.anf[1]}`;
const glue = (s) => s.replace(/ (\S+)$/, (m, last) => (last.length < 18 ? '\u00a0' + last : m));
const COLORS = { 'Viele Floskeln': '#B23A26', 'Ein paar Floskeln': '#1F3A6B', Einzigartig: '#1E2433' };
const check = (text) => checkWithRules(text, rules, { lang: sprache });
// Beim geladenen Beispiel gibt es vorbereitete Umschreibungen je Stelle, bis jemand selbst etwas tippt.
let beispielModus = false;
// Ausgangspunkt, wenn beim Beispiel Stelle für Stelle umgeschrieben wird: Text, Score und alle Fassungen seither.
let basis = null;
let geprueft = '';
const KI_TEXT = $('komplett-text').textContent;
const setzeSprache = (s) => { sprache = REGELN[s] ? s : LANG; rules = REGELN[sprache]; };
// Name und Länge über dem Text, damit klar ist, wo er anfängt und aufhört
let textName = '';
const nurDeEn = (text) => erkenneSprache(text) === 'andere';
function nichtPruefbar() {
  $('ergebnis').hidden = true;
  meldung(T.nurDeEn);
}

// ---------- Reiter (Muster der WAI-ARIA Authoring Practices) ----------
const tabs = [$('tab-text'), $('tab-url')];
const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');
function zeigeTab(tab, fokus = true) {
  const box = $('panels');
  const alt = box.offsetHeight;
  const vorher = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
  for (const t of tabs) {
    const an = t === tab;
    t.setAttribute('aria-selected', String(an));
    t.tabIndex = an ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = !an;
  }
  tab.parentElement.dataset.aktiv = String(tabs.indexOf(tab));
  meldung('');
  if (fokus) tab.focus();
  if (tab === vorher || ruhig.matches || !box.animate) return;
  // Höhe weich anpassen, neuen Inhalt einblenden
  const neu = box.offsetHeight;
  box.animate([{ height: `${alt}px` }, { height: `${neu}px` }], { duration: 320, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  box.style.overflow = 'hidden';
  setTimeout(() => { box.style.overflow = ''; }, 330);
  $(tab.getAttribute('aria-controls')).animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 60, easing: 'ease-out', fill: 'backwards' });
}
for (const t of tabs) {
  t.addEventListener('click', () => zeigeTab(t));
  t.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(t);
    const ziel = { ArrowRight: tabs[(i + 1) % tabs.length], ArrowLeft: tabs[(i + tabs.length - 1) % tabs.length], Home: tabs[0], End: tabs[tabs.length - 1] }[e.key];
    if (ziel) { e.preventDefault(); zeigeTab(ziel); }
  });
}

const meldung = (s) => { $('meldung').textContent = s; };
function ausweg(text) {
  $('meldung').innerHTML = `${esc(text)} ${esc(T.auswegText)} <button type="button" class="knopf-link" id="ausweg-text">${esc(T.auswegEinfuegen)}</button> ${esc(T.oder)} <a href="#lesezeichen">${esc(T.auswegLesezeichen)}</a>`;
  $('ausweg-text').addEventListener('click', () => zeigeTab(tabs[0]));
}
const status = (s) => { $('aktion-status').textContent = s; };

// Knopf in der Kopfzeile: hoch zum Eingabefeld, Fokus ins aktive Feld
$('kopf-pruefen').addEventListener('click', (e) => {
  e.preventDefault();
  const feld = $('tab-url').getAttribute('aria-selected') === 'true' ? $('url') : $('eingabe');
  $('pruefen').scrollIntoView({ behavior: ruhig.matches ? 'auto' : 'smooth', block: 'start' });
  feld.focus({ preventScroll: true });
});

// ---------- Ergebnis ----------
let aktuell = '';
let vorher = null;
let istSeite = false;
let letzterScore = null;
let letztesUrteil = '';
const zuKurz = (text) => (text.match(/\p{L}[\p{L}\p{N}'-]*/gu) || []).length < 25;

// Je Regel eine Nummer, in der Reihenfolge des ersten Vorkommens im Text
function nummern(findings) {
  const nr = new Map();
  for (const f of [...findings].sort((a, b) => a.index - b.index)) if (!nr.has(f.rule)) nr.set(f.rule, nr.size + 1);
  return nr;
}

function marked(text, findings, nr, magie = []) {
  const spans = [...findings.filter((f) => f.length > 0), ...magie.map((m) => ({ ...m, magie: true }))].sort((a, b) => a.index - b.index);
  const erste = new Set();
  let html = '';
  let pos = 0;
  for (const f of spans) {
    if (f.index < pos) continue;
    if (f.magie) {
      // Frisch umgeschriebene Stelle: kurz hervorgehoben
      html += esc(text.slice(pos, f.index)) + `<span class="magie" tabindex="-1">${esc(text.slice(f.index, f.index + f.length))}</span>`;
      pos = f.index + f.length;
      continue;
    }
    const n = nr.get(f.rule);
    // Die erste Stelle einer Regel ist das Sprungziel aus der Liste
    const id = erste.has(f.rule) ? '' : ` id="stelle-${n}"`;
    erste.add(f.rule);
    const klick = beispielModus && !istSeite && T.beispielPaare[f.rule] ? ` data-regel="${esc(f.rule)}"` : '';
    const sr = klick ? `, ${T.klickUmschreiben}` : '';
    html += esc(text.slice(pos, f.index)) + `<a class="stelle" href="#fund-${n}"${id}${klick}><mark>${esc(text.slice(f.index, f.index + f.length))}</mark><span class="nr" aria-hidden="true">${n}</span><span class="visually-hidden"> (${esc(T.fund)} ${n}: ${esc(f.name)}${esc(sr)})</span></a>`;
    pos = f.index + f.length;
  }
  return html + esc(text.slice(pos));
}

function zeige(text, r, quelle = '', { fokus = true, magie = [], hinweis = '' } = {}) {
  aktuell = text;
  $('ergebnis').hidden = false;
  $('ergebnis-quelle').textContent = quelle;
  $('ergebnis-hinweis').textContent = hinweis;
  const titel = $('ergebnis-titel');
  titel.textContent = T.urteile[r.verdict];
  titel.style.color = COLORS[r.verdict];
  const zahl = r.findings.filter((f) => f.tier !== 'finish').length;
  const summe = zahl === 0 ? T.keineFloskeln : `${n(zahl, ...T.floskeln)} ${fmt(T.inWoertern, r.words)}`;
  // Bei einer Website steht dabei, zu welchem Teil Score und Zahl gehören
  $('ergebnis-summe').textContent = `${textName ? `${textName}: ` : ''}${summe}${r.floorOpen ? `. ${T.groberFehler}` : ''}`;
  letzterScore = r.vincentValue;
  letztesUrteil = T.urteile[r.verdict];
  $('bild-status').textContent = '';
  $('ergebnis-wert').textContent = String(r.vincentValue);
  // Vincent zeigt das Urteil: zufrieden ab 90, Stift bei vielen Floskeln
  const stimmung = r.verdict === 'Einzigartig' ? 'zufrieden' : r.verdict === 'Viele Floskeln' ? 'skeptisch' : 'neutral';
  $('ergebnis-vincent').src = `/gemalt/vincent-${stimmung}.webp`;
  zeigeStimmung(stimmung);
  $('ergebnis-wert').style.color = COLORS[r.verdict];
  const skala = $('ergebnis-skala');
  skala.setAttribute('aria-label', fmt(T.wertLabel, r.vincentValue));
  skala.style.setProperty('--pos', `${scalePos(r.vincentValue)}%`);
  $('funde-titel').hidden = r.findings.length === 0;
  // Je Regel ein Eintrag mit derselben Nummer wie im Text
  const nr = nummern(r.findings);
  $('ergebnis-text').innerHTML = marked(text, r.findings, nr, magie);
  $('textbox-name').textContent = textName || T.deinText;
  $('textbox-woerter').textContent = n(r.words, ...T.woerter);
  einklappen();
  const gruppen = new Map();
  for (const f of r.findings) gruppen.set(f.rule, [...(gruppen.get(f.rule) || []), f]);
  $('ergebnis-liste').innerHTML = [...gruppen.entries()].sort((a, b) => nr.get(a[0]) - nr.get(b[0])).map(([regel, fs]) => {
    const f = fs[0];
    const n = nr.get(regel);
    const stelle = text.slice(f.index, f.index + f.length).replace(/\s+/g, ' ').trim();
    const beispiel = stelle ? q(stelle.length > 70 ? `${stelle.slice(0, 68)}…` : stelle) : '';
    const mehr = fs.length > 1 ? ` <span style="color: var(--muted)">${fmt(T.weitere, fs.length - 1)}</span>` : '';
    const link = f.length > 0 ? ` <a class="zurueck-link" href="#stelle-${n}">${esc(T.imText)}</a>` : '';
    return `<li id="fund-${n}"><span class="nr">${n}</span>
    <span><strong>${esc(f.name)}</strong> <span class="regel">${esc(regel)}</span><br>${beispiel}${mehr}<br><span style="color: var(--blue)">${esc(glue(f.hint || ''))}</span>${link}</span></li>`;
  }).join('');
  kiLinks();
  $('umschreiben').hidden = istSeite || beispielModus;
  // Beim Beispiel: statt des KI-Hinweises der Tipp, einzelne Stellen anzutippen
  const tipp = beispielModus && !istSeite && r.findings.some((f) => T.beispielPaare[f.rule]);
  $('komplett-text').textContent = tipp ? T.tippBeispiel : KI_TEXT;
  const nichtsZuTun = r.findings.length === 0;
  $('komplett-text').hidden = (beispielModus && !tipp) || nichtsZuTun;
  $('komplett').hidden = nichtsZuTun;
  $('umschreiben').disabled = r.findings.length === 0;
  $('auftrag').disabled = r.findings.length === 0;
  if (fokus) titel.focus();
}

function einklappen() {
  const box = $('textbox');
  const knopf = $('text-mehr');
  box.classList.add('zu');
  const lang = $('ergebnis-text').scrollHeight > $('ergebnis-text').clientHeight + 8;
  box.classList.toggle('zu', lang);
  knopf.hidden = !lang;
  knopf.setAttribute('aria-expanded', 'false');
  knopf.textContent = T.ganzerText;
}
function aufklappen(an = true) {
  $('textbox').classList.toggle('zu', !an);
  $('text-mehr').setAttribute('aria-expanded', String(an));
  $('text-mehr').textContent = an ? T.wenigerText : T.ganzerText;
}
$('text-mehr').addEventListener('click', () => aufklappen($('text-mehr').getAttribute('aria-expanded') !== 'true'));
// Sprung zu einer Stelle oder Tastaturfokus im Text: ganzen Text zeigen
$('ergebnis-text').addEventListener('focusin', () => { if ($('textbox').classList.contains('zu')) aufklappen(true); });
document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#stelle-"]');
  if (a && $('textbox').classList.contains('zu')) aufklappen(true);
}, true);

// Alles, was zum vorigen Ergebnis gehört, vor einem neuen wegräumen
function aufraeumen() {
  $('vergleich').innerHTML = '';
  $('unterschied').hidden = true;
  for (const [knopf, bereich] of [['komplett', 'anleitung'], ['bearbeiten', 'bearbeiten-feld']]) {
    $(bereich).hidden = true;
    $(knopf).setAttribute('aria-expanded', 'false');
  }
  vorher = null;
  $('zurueck').hidden = true;
  $('aenderungen').hidden = true;
  status('');
}

function textPruefen(text, anzeige) {
  aufraeumen();
  istSeite = false;
  textName = '';
  // Sprache selbst erkennen: ein englischer Text bekommt die englischen Regeln
  const erkannt = erkenneSprache(text);
  setzeSprache(erkannt === 'de' || erkannt === 'en' ? erkannt : LANG);
  $('ergebnis-teile').hidden = true;
  zeige(text, check(text), sprache !== LANG ? T.textAndereSprache : '', anzeige);
}

// ---------- Datei (PDF, DOCX, TXT), nur im Browser ----------
async function dateiPruefen(datei) {
  if (!datei) return;
  meldung('');
  $('meldung').textContent = fmt(T.dateiLiest.replace('{name}', datei.name), '');
  try {
    const { dateiLesen } = await import('./datei.js');
    const text = await dateiLesen(datei);
    $('eingabe').value = text;
    beispielModus = false;
    $('meldung').textContent = T.dateiGelesen.replace('{name}', datei.name);
    $('form-text').requestSubmit();
  } catch (e) {
    meldung(T.dateiFehler[e?.code] || T.dateiFehler.kaputt);
  } finally {
    $('datei').value = '';
  }
}
$('datei').addEventListener('change', () => dateiPruefen($('datei').files?.[0]));
// Datei auf das Textfeld ziehen
const feld = $('eingabe');
feld.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); feld.classList.add('ziehen'); } });
feld.addEventListener('dragleave', () => feld.classList.remove('ziehen'));
feld.addEventListener('drop', (e) => {
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault();
  feld.classList.remove('ziehen');
  dateiPruefen(e.dataTransfer.files[0]);
});

// ---------- Text ----------
$('beispiel-laden').addEventListener('click', () => {
  $('eingabe').value = T.beispiel;
  beispielModus = true;
  $('eingabe').focus();
});

$('form-text').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('eingabe').value.trim();
  if (/^https?:\/\/\S+$/i.test(text)) {
    zeigeTab(tabs[1]);
    $('url').value = text;
    $('form-url').requestSubmit();
    return;
  }
  if (zuKurz(text)) {
    meldung(T.zuKurz);
    $('eingabe').focus();
    return;
  }
  if (nurDeEn(text)) { nichtPruefbar(); return; }
  meldung('');
  setzeSprache(LANG);
  textPruefen(text);
  // Das geladene Beispiel ist kein eigener Text
  if (!beispielModus) zaehle('ziel-text-geprueft');
});

// ---------- Website ----------
$('form-url').addEventListener('submit', async (e) => {
  e.preventDefault();
  let adresse = $('url').value.trim();
  if (!adresse) { meldung(T.keineUrl); $('url').focus(); return; }
  if (!/^https?:\/\//i.test(adresse)) adresse = `https://${adresse}`;
  const knopf = e.submitter ?? $('form-url').querySelector('button');
  knopf.disabled = true;
  meldung('');
  status('');
  $('meldung').textContent = T.laedt;
  try {
    const res = await fetch(`/api/seite?url=${encodeURIComponent(adresse)}`);
    const daten = await res.json().catch(() => ({}));
    if (res.status === 429) { meldung(fmt(T.limit, daten.limit ?? 5)); return; }
    if (!res.ok) {
      const text = T.fehler[daten.fehler] || T.netz;
      // Geschützt oder intern: Ausweg anbieten statt nach Zugangsdaten zu fragen
      if (daten.fehler === 'geschuetzt' || daten.fehler === 'intern') ausweg(text);
      else meldung(text);
      return;
    }
    const roh = daten.teile || [];
    if (roh.length === 0) { meldung(T.keinText); return; }
    const gesamt = roh.map((t) => t.text).join('\n');
    if (nurDeEn(gesamt)) { nichtPruefbar(); return; }
    const erkannt = erkenneSprache(gesamt);
    setzeSprache(erkannt === 'de' || erkannt === 'en' ? erkannt : daten.sprache);
    const teile = roh.map((t) => ({ ...t, r: check(t.text) }));
    meldung('');
    // Gewertet wird der schwächste Teil, gezeigt wird dessen Text
    const schwach = teile.reduce((a, b) => (b.r.vincentValue < a.r.vincentValue || (b.r.floorOpen && !a.r.floorOpen) ? b : a));
    istSeite = true;
    geprueft = daten.url || adresse;
    aufraeumen();
    const liste = $('ergebnis-teile');
    const name = (t) => T.teile[t.art] || t.art;
    const zeigeTeil = (t, fokus) => {
      textName = name(t);
      for (const b of liste.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.teil === String(teile.indexOf(t))));
      zeige(t.text, t.r, daten.titel || daten.url, { fokus, hinweis: [teile.length > 1 ? T.schlechtester : '', sprache !== LANG ? T.andereSprache : ''].filter(Boolean).join(' ') });
    };
    // Nur bei mehreren Teilen Karten zeigen: Antippen wechselt den gezeigten Text, der schwächste trägt die Marke
    const karte = (t, i) => {
      const marke = t === schwach ? ` <span class="teil-marke">${esc(T.zaehlt)}</span>` : '';
      return `<button type="button" data-teil="${i}" aria-pressed="false"${marke && ' class="zaehlt"'}><span class="teil-name">${esc(name(t))}</span> <span class="teil-score"><span class="teil-wert" style="color: ${COLORS[t.r.verdict]}">${t.r.vincentValue}</span>${marke}</span> <span>${esc(T.urteile[t.r.verdict])}</span></button>`;
    };
    liste.innerHTML = teile.length > 1 ? teile.map(karte).join('') : '';
    liste.hidden = teile.length < 2;
    liste.onclick = (e) => { const b = e.target.closest('button'); if (b) zeigeTeil(teile[Number(b.dataset.teil)], false); };
    zeigeTeil(schwach, true);
    zaehle('ziel-website-geprueft');
  } catch {
    meldung(T.netz);
  } finally {
    knopf.disabled = false;
  }
});

// ---------- Mit eigener KI ----------
// ChatGPT und Claude öffnen mit vorausgefülltem Auftrag. Sehr lange Texte passen nicht in einen Link.
const MAX_LINK = 6000;

// Dein Stil (Artur, 29.12.2026): Anrede und eigene Sätze für den Auftrag. Bleibt nur in diesem Browser.
const STIL = 'vincent-stil';
const anreden = [...document.querySelectorAll('input[name="stil-anrede"]')];
const stil = () => ({ anrede: anreden.find((r) => r.checked)?.value || '', probe: $('stil-probe').value.trim() });
try {
  const s = JSON.parse(localStorage.getItem(STIL) || 'null');
  if (s) {
    $('stil-probe').value = String(s.probe || '');
    for (const r of anreden) r.checked = r.value === (s.anrede || '');
    $('stil').open = Boolean(stil().anrede || stil().probe);
  }
} catch { /* Speicher gesperrt oder unlesbar: ohne Stil weiter */ }
$('stil').addEventListener('input', () => {
  const s = stil();
  try {
    if (s.anrede || s.probe) localStorage.setItem(STIL, JSON.stringify(s));
    else localStorage.removeItem(STIL);
  } catch { /* Speicher gesperrt: gilt dann nur für diesen Besuch */ }
  kiLinks();
});

function kiLinks() {
  const prompt = rewritePrompt(aktuell, check(aktuell).findings, sprache, stil());
  const passt = prompt.length <= MAX_LINK;
  $('ki-chatgpt').href = passt ? `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` : 'https://chatgpt.com/';
  $('ki-claude').href = passt ? `https://claude.ai/new?q=${encodeURIComponent(prompt)}` : 'https://claude.ai/new';
  $('ki-chatgpt').dataset.passt = $('ki-claude').dataset.passt = String(passt);
}
for (const id of ['ki-chatgpt', 'ki-claude']) {
  $(id).addEventListener('click', () => { if ($(id).dataset.passt === 'false') status(T.zuLang); });
}

// Sprung zwischen Text und Liste: Ziel kurz hervorheben
document.addEventListener('click', (e) => {
  const a = e.target.closest('a.stelle, a.zurueck-link');
  if (!a) return;
  const ziel = document.querySelector(a.getAttribute('href'));
  if (!ziel) return;
  ziel.classList.add('leuchtet');
  setTimeout(() => ziel.classList.remove('leuchtet'), 1600);
});

// ---------- Komplett umschreiben ----------
/** Nach jeder neuen Fassung: Score vorher und nachher, die Änderungen im Text und der Weg zurück. */
function vergleiche(altText, altScore, hinweis) {
  zeigeSprung(altScore, letzterScore, hinweis);
  const u = unterschied(altText, aktuell);
  const prozent = u && (u.anteil < 1 ? T.unterEins : u.anteil === 100 ? 100 : Math.min(99, Math.round(u.anteil)));
  $('unterschied-anteil').textContent = u ? T.anteil.replace('{n}', prozent).replace('{stellen}', n(u.stellen, ...T.stelle)) : T.zuVielGeaendert;
  $('unterschied-text').hidden = !u;
  // Leerraum bleibt außerhalb der Markierung
  const marke = (tag, wort, text) => `<${tag}><span class="visually-hidden">${esc(wort)} </span>${esc(text.trimEnd())}</${tag}>`;
  $('unterschied-text').innerHTML = (u?.teile ?? []).map(({ art, text }) => {
    if (art === 'weg') return ` ${marke('del', T.gestrichen, text)} `;
    return art === 'neu' ? marke('ins', T.ergaenzt, text) + text.slice(text.trimEnd().length) : esc(text);
  }).join('').replace(/ {2,}/g, ' ').replace(/\n /g, '\n').trim();
  $('unterschied-text').scrollTop = 0;
  $('unterschied').hidden = false;
  vorher = altText;
  $('zurueck').hidden = false;
}

function zeigeSprung(alt, neu, hinweis) {
  const richtung = neu < alt ? ' gesunken' : neu === alt ? ' gleich' : '';
  $('vergleich').innerHTML = `<div class="sprung${richtung}" aria-label="${esc(`${T.scoreWort}: ${T.vorherWort} ${alt}, ${T.nachherWort} ${neu}`)}" role="img">
    <div><span class="etikett">${esc(T.vorherWort)}</span><span class="wert alt">${alt}</span></div>
    <span class="pfeil" aria-hidden="true">→</span>
    <div><span class="etikett">${esc(T.nachherWort)}</span><span class="wert neu">${neu}</span></div>
  </div><p class="sprung-hinweis">${esc(hinweis)}</p>`;
}

// Beim Beispiel zeigt Vincent eine vorbereitete Fassung, sonst die Anleitung für die eigene KI.
$('komplett').addEventListener('click', () => {
  if (!istSeite && beispielModus) {
    const scoreVorher = letzterScore;
    const alt = aktuell;
    $('eingabe').value = T.beispielNachher;
    textPruefen(T.beispielNachher);
    vergleiche(alt, scoreVorher, T.demo);
    return;
  }
  const auf = $('anleitung').hidden;
  $('anleitung').hidden = !auf;
  $('komplett').setAttribute('aria-expanded', String(auf));
  if (auf) $('ki-chatgpt').focus();
});

$('ki-pruefen').addEventListener('click', () => {
  const neu = $('ki-ergebnis').value.trim();
  if (zuKurz(neu)) { status(T.kiZuKurz); $('ki-ergebnis').focus(); return; }
  neueFassung(neu, () => T.vergleich);
  $('ki-ergebnis').value = '';
});

/** Eine Fassung, die jemand selbst mitbringt: prüfen und mit der davor vergleichen, in derselben Sprache. */
function neueFassung(neu, hinweis) {
  const scoreVorher = letzterScore;
  const alt = aktuell;
  beispielModus = false;
  $('eingabe').value = neu;
  textPruefen(neu);
  vergleiche(alt, scoreVorher, hinweis(scoreVorher, letzterScore));
}

// ---------- Text hier bearbeiten und erneut prüfen ----------
$('bearbeiten').addEventListener('click', () => {
  const auf = $('bearbeiten-feld').hidden;
  $('bearbeiten-feld').hidden = !auf;
  $('bearbeiten').setAttribute('aria-expanded', String(auf));
  if (!auf) return;
  $('bearbeiten-text').value = aktuell;
  $('bearbeiten-text').focus();
});

$('bearbeiten-feld').addEventListener('submit', (e) => {
  e.preventDefault();
  const neu = $('bearbeiten-text').value.trim();
  const fehler = zuKurz(neu) ? T.zuKurz : unterschied(aktuell, neu)?.stellen === 0 ? T.unveraendert : '';
  if (fehler) { status(fehler); $('bearbeiten-text').focus(); return; }
  neueFassung(neu, (alt, jetzt) => T.erneut.replace('{alt}', alt).replace('{neu}', jetzt));
});

$('neu-kopieren').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(aktuell);
    status(T.textKopiert);
  } catch {
    insFeld(aktuell);
    status(T.textNichtKopiert);
  }
});

// ---------- Ergebnis als Bild, nur Score und Einstufung ----------
$('bild').addEventListener('click', async () => {
  const wert = letzterScore;
  const melde = (s) => { if (wert === letzterScore) $('bild-status').textContent = s; };
  const bild = ergebnisBild({ wert, urteil: letztesUrteil, vorn: T.vorn, scoreWort: T.scoreWort, von100: T.von100, domain: T.domain.replace('https://', '') });
  try {
    // Safari verlangt das Versprechen direkt im Klick, nicht erst das fertige Bild
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': bild })]);
    melde(T.bildKopiert);
  } catch {
    try {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(await bild);
      link.download = `vincent-score-${wert}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      melde(T.bildGeladen);
    } catch {
      melde(T.bildFehler);
    }
  }
});

$('eingabe').addEventListener('input', () => { beispielModus = false; });

// Beim Beispiel: eine einzelne Stelle mit der vorbereiteten Fassung umschreiben, ohne dass die Seite springt
function stelleUmschreiben(regel, herkunft, quelle) {
  if (!beispielModus) return;
  const obenVorher = quelle?.getBoundingClientRect().top;
  let neu = aktuell;
  const magie = [];
  for (const [a, b] of T.beispielPaare[regel] || []) {
    const i = neu.indexOf(a);
    if (i < 0) continue;
    neu = neu.slice(0, i) + b + neu.slice(i + a.length);
    for (const m of magie) if (m.index > i) m.index += b.length - a.length;
    if (b.trim()) magie.push({ index: i, length: b.length });
  }
  if (neu === aktuell) return;
  // Verglichen wird mit dem Text, bei dem das Antippen begann, nicht mit dem Schritt davor.
  // Sonst steht nach der letzten Stelle groß der vorletzte Score da, und es sieht aus, als ginge es nicht bis 100.
  if (!basis || !basis.kette.has(aktuell)) basis = { text: aktuell, score: letzterScore, kette: new Set([aktuell]) };
  basis.kette.add(neu);
  const alt = aktuell;
  $('eingabe').value = neu;
  textPruefen(neu, { fokus: false, magie });
  vergleiche(basis.text, basis.score, T.stelleDemo);
  // Rückgängig nimmt nur die letzte Stelle zurück
  vorher = alt;
  status(fmt(T.stelleFertig, letzterScore));
  // Fokus bleibt dort, wo gearbeitet wird
  const ziel = document.querySelector('.ergebnis-text .magie');
  (ziel || $('ergebnis-titel')).focus({ preventScroll: Boolean(ziel) });
  // Die Liste bleibt an derselben Stelle im Bild, auch wenn darüber etwas dazukommt
  if (ziel && obenVorher !== undefined) window.scrollBy(0, ziel.getBoundingClientRect().top - obenVorher);
  else if (ziel) ziel.scrollIntoView({ block: 'nearest' });
}
$('ergebnis-text').addEventListener('click', (e) => {
  const stelle = e.target.closest('a.stelle[data-regel]');
  if (!stelle || !beispielModus) return;
  e.preventDefault();
  stelleUmschreiben(stelle.dataset.regel, 'text', stelle);
});

// ---------- Umschreiben ----------
$('umschreiben').addEventListener('click', () => {
  const w = rewriteWithRules(aktuell, check(aktuell), rules);
  if (w.applied.length === 0) {
    status(fmt(T.nichtsSicher, n(w.left.length, ...T.bleibt)));
    return;
  }
  const scoreVorher = letzterScore;
  const alt = aktuell;
  $('eingabe').value = w.text;
  textPruefen(w.text);
  vergleiche(alt, scoreVorher, T.sicherHinweis);
  const liste = $('aenderungen');
  liste.innerHTML = w.applied.map((a) => `<li>${esc(a.name)}: ${q(a.vorher)} ${a.nachher ? `${T.wird} ${q(a.nachher)}` : T.faelltWeg}</li>`).join('');
  liste.hidden = false;
  status([fmt(T.umgeschrieben, n(w.applied.length, ...T.stelle)), w.left.length === 0 ? T.nichtsOffen : fmt(T.fuerDich, n(w.left.length, ...T.uebrig))].join(' '));
});

$('zurueck').addEventListener('click', () => {
  if (vorher === null) return;
  const alt = vorher;
  $('eingabe').value = alt;
  textPruefen(alt);
  status(T.zurueck);
});

$('auftrag').addEventListener('click', async () => {
  const offen = check(aktuell).findings;
  const prompt = rewritePrompt(aktuell, offen, sprache, stil());
  try {
    await navigator.clipboard.writeText(prompt);
    status(fmt(T.kopiert, n(offen.filter((f) => f.length > 0).length, ...T.stelle)));
  } catch {
    insFeld(prompt);
    status(T.nichtKopiert);
  }
});

// Wenn die Zwischenablage nicht geht: Text ins Eingabefeld und markieren
function insFeld(text) {
  zeigeTab(tabs[0], false);
  $('eingabe').value = text;
  $('eingabe').focus();
  $('eingabe').select();
}

// ---------- Text aus dem Lesezeichen ----------
// Der Text steht im Hash und geht deshalb nie an den Server.
if (location.hash.startsWith('#text=')) {
  let text = '';
  try { text = decodeURIComponent(location.hash.slice(6)); } catch { text = ''; }
  history.replaceState(null, '', location.pathname + location.search);
  if (text.trim()) {
    $('eingabe').value = text;
    beispielModus = false;
    $('form-text').requestSubmit();
  }
}

// ---------- Link mit ?url=: Seite gleich prüfen ----------
const linkUrl = new URLSearchParams(location.search).get('url');
if (linkUrl && /^https?:\/\//i.test(linkUrl)) {
  history.replaceState(null, '', location.pathname);
  zeigeTab(tabs[1], false);
  $('url').value = linkUrl;
  $('form-url').requestSubmit();
}

// ---------- Kopieren im Abschnitt Deine KI ----------
// Verbinden-Knöpfe ohne Vorausfüllen (ChatGPT): Adresse kopieren, der Link öffnet normal weiter.
for (const link of document.querySelectorAll('[data-mitkopieren]')) {
  link.addEventListener('click', () => {
    const text = document.getElementById(link.dataset.mitkopieren)?.textContent ?? '';
    navigator.clipboard?.writeText(text).catch(() => {});
  });
}

for (const knopf of document.querySelectorAll('[data-kopieren]')) {
  knopf.addEventListener('click', async () => {
    const text = document.getElementById(knopf.dataset.kopieren)?.textContent ?? '';
    try { await navigator.clipboard.writeText(text); } catch { return; }
    const alt = knopf.textContent;
    // Breite festhalten: „Kopiert“ ist kürzer, sonst springt der Knopf und rutscht neben den Nachbarn.
    knopf.style.minWidth = `${knopf.offsetWidth}px`;
    knopf.textContent = knopf.dataset.kopiert;
    setTimeout(() => { knopf.textContent = alt; knopf.style.minWidth = ''; }, 2000);
  });
}

// Vincent lehnt am Prüffeld: Seine Augen folgen dem Mauszeiger und beim Tippen der Schreibstelle.
function blicke(x, y) {
  const figur = document.querySelector('#hero-vincent .figur');
  const r = figur.getBoundingClientRect();
  if (!r.width || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dx = x - (r.left + r.width * 0.494);
  const dy = y - (r.top + r.height * 0.35);
  const weit = Math.hypot(dx, dy) || 1;
  // Spielraum der Pupille im Augenweiß, in Prozent ihrer eigenen Größe
  const weg = 40 * Math.min(1, weit / (r.width * 0.5));
  figur.style.setProperty('--x', (dx / weit) * weg);
  figur.style.setProperty('--y', (dy / weit) * weg);
}

function zeigeStimmung(stimmung) {
  const kopf = $('hero-vincent');
  if (stimmung === 'neutral') delete kopf.dataset.stimmung;
  else kopf.dataset.stimmung = stimmung;
  kopf.querySelector('.vincent-bild').src = stimmung === 'neutral' ? '/gemalt/vincent.webp' : `/gemalt/vincent-${stimmung}.webp`;
}

addEventListener('pointermove', (e) => blicke(e.clientX, e.clientY), { passive: true });
$('eingabe').addEventListener('input', (e) => {
  zeigeStimmung('neutral');
  const f = e.target;
  const r = f.getBoundingClientRect();
  const proZeile = Math.max(10, Math.floor((r.width - 30) / 8.4));
  const absatz = f.value.slice(0, f.selectionStart).split('\n');
  const spalte = absatz.at(-1).length % proZeile;
  blicke(r.left + 15 + spalte * 8.4, r.top + Math.min(r.height - 12, 24 + absatz.length * 26));
});
