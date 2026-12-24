// Anweisungstext zum Kopieren in zwei Fassungen, erzeugt aus denselben Regeln wie die Regelseite. Läuft nur im Build.
import { GRUPPEN, GRUPPEN_NAMEN, regelnMitBeispiel } from './regeln.js';

/** So viel passt bei ChatGPT ohne größeren Tarif in die eigenen Anweisungen (help.openai.com, Artikel 8096356, Stand 24.12.2026). */
export const KURZ_MAX = 1500;

const T = {
  de: {
    kopf: `Wenn du deutsche Texte schreibst oder überarbeitest, vermeide Floskeln und typische KI-Muster. Für Code gilt das nicht.
- Erfinde nichts. Fehlt eine Angabe, frag nach.
- Zahlen, Namen, wörtliche Zitate und rechtliche Formulierungen bleiben, wie sie sind.
- Lies den Text vor der Abgabe noch einmal und ersetze, was unten steht.`,
    kurz: 'Vermeide:',
    lang: 'Vermeide diese Muster. Hinter jedem steht, was du stattdessen tust.',
    nicht: 'Nicht', besser: 'Besser',
  },
  en: {
    kopf: `When you write or edit English texts, avoid filler phrases and typical AI patterns. This does not apply to code.
- Make nothing up. If a detail is missing, ask for it.
- Leave numbers, names, direct quotes and legal wording as they are.
- Read the text once more before you hand it in and replace anything listed below.`,
    kurz: 'Avoid:',
    lang: 'Avoid these patterns. Each one comes with what to do instead.',
    nicht: 'Not', besser: 'Better',
  },
};

// Nur kurze Beispiele in einer Zeile. Unsichtbare Zeichen dürfen nie in den kopierten Text.
const passt = (r) => r.vorher.length <= 160 && !/[\n\u200B]/.test(r.vorher + r.nachher);

export function prompts(rohe, lang) {
  const t = T[lang];
  const regeln = regelnMitBeispiel(rohe, lang);
  const gruppen = Object.keys(GRUPPEN).map((id) => ({ name: GRUPPEN_NAMEN[lang][id], regeln: regeln.filter((r) => r.gruppe === id) }));
  const kurz = gruppen.map((g) => `- ${g.name}: ${g.regeln.map((r) => r.name).join(', ')}`).join('\n');
  const ausfuehrlich = gruppen.map((g) => `${g.name}\n${g.regeln.map((r) => `- ${r.name}: ${r.hint}${passt(r) ? `\n  ${t.nicht}: ${r.vorher}\n  ${t.besser}: ${r.nachher}` : ''}`).join('\n')}`).join('\n\n');
  return {
    kurz: `${t.kopf}\n\n${t.kurz}\n${kurz}`,
    ausfuehrlich: `${t.kopf}\n\n${t.lang}\n\n${ausfuehrlich}`,
  };
}
