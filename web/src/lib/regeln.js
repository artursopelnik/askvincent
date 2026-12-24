// Regeln mit Beispiel, Gruppe und Anker für die Regelseite und die Vorschau auf der Startseite. Läuft nur im Build.
import { compileRules, checkWithRules } from './core.js';
import beispiele from '../data/regel-beispiele.json' with { type: 'json' };

/** Reihenfolge auf der Seite. Eine neue Regel braucht hier einen Platz und in regel-beispiele.json ein Beispiel. */
export const GRUPPEN = {
  fehler: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'],
  phrasen: ['R4', 'R5', 'R6', 'R7', 'R14', 'R26'],
  satzbau: ['R8', 'R9', 'R10', 'R17', 'R20', 'R22', 'R23', 'R24'],
  behauptung: ['R13', 'R15', 'R16', 'R18', 'R19'],
  form: ['R1', 'R2', 'R3', 'R11', 'R12', 'R21', 'R25', 'R27', 'R28'],
};

export const GRUPPEN_NAMEN = {
  de: { fehler: 'Grobe Fehler', phrasen: 'Leere Phrasen', satzbau: 'Satzbau', behauptung: 'Behauptung und Werbung', form: 'Zeichen und Format' },
  en: { fehler: 'Serious errors', phrasen: 'Empty phrases', satzbau: 'Sentence patterns', behauptung: 'Claims and promotion', form: 'Characters and format' },
};

/** „Fett-Label-Listen“ wird #fett-label-listen. */
export const anker = (name) => name.toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Der Vorher-Satz in Stücken. Jedes zweite Stück hat der Prüfkern mit genau dieser Regel gefunden. */
function markiert(text, id, regeln, lang) {
  const stuecke = [];
  let pos = 0;
  for (const f of checkWithRules(text, regeln, { lang }).findings.filter((f) => f.rule === id)) {
    stuecke.push(text.slice(pos, f.index), text.slice(f.index, f.index + f.length));
    pos = f.index + f.length;
  }
  return [...stuecke, text.slice(pos)];
}

export function regelnMitBeispiel(rohe, lang) {
  const regeln = compileRules(rohe);
  return rohe.map((r) => {
    const gruppe = Object.keys(GRUPPEN).find((g) => GRUPPEN[g].includes(r.id));
    const beispiel = beispiele[lang][r.id];
    if (!gruppe || !beispiel) throw new Error(`Regel ${r.id} (${lang}): Gruppe oder Beispiel fehlt.`);
    return { ...r, ...beispiel, gruppe, anker: anker(r.name), stuecke: markiert(beispiel.vorher, r.id, regeln, lang) };
  });
}
