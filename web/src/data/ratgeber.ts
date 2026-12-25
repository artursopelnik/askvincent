// Texte der Ratgeberseiten: jede beantwortet eine Frage, das Regelwerk selbst steht auf /de/regeln. Bisher nur auf Deutsch.
// components/Ratgeber.astro prüft beim Build jede Formulierung, jedes Beispiel und den Fließtext mit den echten Regeln.

/** Vorher muss Vincent etwas finden, nachher nichts mehr. */
interface Beispiel { name: string; tipp?: string; vorher: string; nachher: string }
/** Jede Formulierung muss die genannte Regel treffen. */
interface Eintrag { regel: string; worte: string[]; tipp: string }
export interface Ratgeber {
  pfad: string;
  kurz: string;
  titel: string;
  beschreibung: string;
  h1: string;
  antwort: string[];
  gruppenTitel?: string;
  gruppen?: { titel: string; eintraege: Eintrag[] }[];
  gruppenDanach?: string;
  beispieleTitel: string;
  beispieleVor: string;
  beispiele: Beispiel[];
  abschnitte: { titel: string; text: string[] }[];
  beweis: string[];
  feldTitel: string;
  feldText: string;
  quellen: [string, string][];
}

const T3N: [string, string] = ['t3n: Floskeln, Buzzwords, Gedankenstriche: So erkennst du KI-Texte auf den ersten Blick', 'https://t3n.de/news/ki-texte-erkennen-floskeln-buzzwords-gedankenstriche-chatgpt-1745388/'];
const WIKIPEDIA: [string, string] = ['Wikipedia: Anzeichen für KI-generierte Inhalte', 'https://de.wikipedia.org/wiki/Wikipedia:Anzeichen_f%C3%BCr_KI-generierte_Inhalte'];

export const RATGEBER: Record<'gedankenstriche' | 'formulierungen', Ratgeber> = {
  gedankenstriche: {
    pfad: '/de/gedankenstriche-chatgpt',
    kurz: 'Warum setzt ChatGPT so viele Gedankenstriche?',
    titel: 'Gedankenstriche bei ChatGPT: warum so viele, was hilft',
    beschreibung: 'Warum ChatGPT so viele Gedankenstriche setzt und wie du sie ersetzt: vier Beispiele vorher und nachher, eine Anweisung für ChatGPT und ein Prüffeld.',
    h1: 'Warum setzt ChatGPT so viele Gedankenstriche?',
    antwort: [
      'Vermutlich, weil das Modell es aus seinen Trainingstexten so gelernt hat. Sicher belegt ist die Ursache nicht.',
      'Ersetzen kannst du die Striche fast immer: durch ein Komma, einen Doppelpunkt, eine Klammer oder einen Punkt.',
    ],
    beispieleTitel: 'So ersetzt du Gedankenstriche',
    beispieleVor: 'Welches Zeichen passt, hängt davon ab, was der Strich im Satz tut. Die Beispiele sind erfunden.',
    beispiele: [
      { name: 'Ein Gegensatz: Komma', tipp: 'Vor „aber“, „doch“ und „sondern“ steht ohnehin ein Komma. Der Strich macht nur eine Pause daraus.', vorher: 'Die Wohnung ist hell – aber im Sommer wird es unter dem Dach heiß.', nachher: 'Die Wohnung ist hell, aber im Sommer wird es unter dem Dach heiß.' },
      { name: 'Eine Erklärung: Doppelpunkt', tipp: 'Löst der zweite Teil ein, was der erste ankündigt, passt der Doppelpunkt.', vorher: 'Für den Teig brauchst du nur drei Zutaten – Mehl, Wasser und Salz.', nachher: 'Für den Teig brauchst du nur drei Zutaten: Mehl, Wasser und Salz.' },
      { name: 'Ein Einschub: Kommas oder Klammer', tipp: 'Ist der Einschub wichtig, nimm Kommas. Ist er nebensächlich, nimm eine Klammer oder streich ihn.', vorher: 'Der Kurs – er läuft seit März – ist bis zum Herbst ausgebucht.', nachher: 'Der Kurs (er läuft seit März) ist bis zum Herbst ausgebucht.' },
      { name: 'Ein neuer Gedanke: Punkt', tipp: 'Oft kleben nur zwei Sätze aneinander. Mach zwei daraus.', vorher: 'Wir haben die Küche neu gestrichen – am Samstag kommen die Regale.', nachher: 'Wir haben die Küche neu gestrichen. Am Samstag kommen die Regale.' },
    ],
    abschnitte: [
      {
        titel: 'Woher die Striche kommen könnten',
        text: [
          'Sprachmodelle übernehmen Gewohnheiten aus den Texten, mit denen sie trainiert wurden. t3n verweist auf den hohen Anteil englischer Texte. Dort steht der Gedankenstrich auch in Aufzählungen.',
          'Der Entwickler Sean Goedecke hat mehrere Erklärungen verglichen. Am ehesten überzeugen ihn eingescannte Bücher aus der Zeit um 1900, in denen der Strich häufiger war. Er nennt das selbst weitgehend Spekulation.',
        ],
      },
      {
        titel: 'ChatGPT die Striche abgewöhnen',
        text: [
          'Schreib in die individuellen Hinweise von ChatGPT: „Verwende keine Gedankenstriche. Nimm Komma, Doppelpunkt, Klammer oder einen neuen Satz.“ Laut OpenAI hält sich ChatGPT seit November 2025 besser daran, wenn der Wunsch dort steht. Von allein lässt es die Striche nicht weg.',
          'Schau trotzdem noch einmal über den Text. Einfaches Suchen und Ersetzen reicht nicht, weil jede Stelle ein anderes Zeichen braucht.',
        ],
      },
      {
        titel: 'Wann der Strich richtig ist',
        text: [
          'Der Gedankenstrich ist kein Fehler. Laut Duden zeigt er einen Wechsel an, etwa beim Thema, beim Sprecher oder im Satzbau. Wer ihn selten und mit Absicht setzt, kann ihn stehen lassen.',
          'Zwischen Zahlen bedeutet der Strich „bis“, zum Beispiel bei Öffnungszeiten. Diese Stellen markiert Vincent nicht, Zitate in deutschen Anführungszeichen auch nicht. Alle anderen Striche meldet er, selbst gewollte. Dann entscheidest du.',
        ],
      },
    ],
    beweis: [
      'Viele Menschen setzen gern Gedankenstriche, und eine KI kann ohne sie schreiben. Auch die Wikipedia nennt das Zeichen in ihrer Liste nur zusammen mit weiteren Hinweisen aussagekräftig.',
      'Aus den Strichen allein kannst du also nicht schließen, wer einen Text geschrieben hat.',
    ],
    feldTitel: 'Gedankenstriche in deinem Text finden',
    feldText: 'Vincent markiert die Gedankenstriche im Fließtext und dazu andere typische Muster.',
    quellen: [
      T3N,
      ['Sean Goedecke: Why do AI models use so many em-dashes? (Englisch)', 'https://www.seangoedecke.com/em-dashes/'],
      ['heise online: Sam Altman: ChatGPT uses fewer em dashes (Englisch)', 'https://www.heise.de/en/news/Sam-Altman-ChatGPT-uses-fewer-em-dashes-11080342.html'],
      ['Duden: Gedankenstrich', 'https://www.duden.de/sprachwissen/rechtschreibregeln/gedankenstrich'],
      WIKIPEDIA,
    ],
  },
  formulierungen: {
    pfad: '/de/typische-ki-formulierungen',
    kurz: 'Typische KI-Formulierungen',
    titel: 'Typische KI-Formulierungen: Liste mit Beispielen',
    beschreibung: 'Welche Formulierungen in KI-Texten oft vorkommen: eine Liste nach Gruppen, was du stattdessen schreibst, Beispiele vorher und nachher und ein Prüffeld.',
    h1: 'Typische KI-Formulierungen',
    antwort: [
      'Typisch sind Einstiege wie „In der heutigen schnelllebigen Zeit“, große Wörter wie „nahtlos“ und Satzmuster wie „nicht nur schnell, sondern auch sicher“.',
      'Auffällig werden sie erst, wenn sie sich häufen. Die Liste zeigt die häufigen Gruppen und was du stattdessen schreiben kannst.',
    ],
    gruppenTitel: 'Die Liste nach Gruppen',
    gruppen: [
      { titel: 'Einstieg und Schluss', eintraege: [
        { regel: 'R4', worte: ['In der heutigen schnelllebigen Zeit', 'In der heutigen digitalen Welt', 'In einer Welt, in der …'], tipp: 'Streich den Satz. Der zweite ist meist der bessere Anfang.' },
        { regel: 'R14', worte: ['Es ist wichtig zu beachten, dass …', 'Es ist wichtig zu betonen, dass …', 'Es sei darauf hingewiesen, dass …'], tipp: 'Lass den Vorspann weg und schreib nur, was nach dem „dass“ kommt.' },
        { regel: 'R5', worte: ['Zusammenfassend lässt sich sagen', 'Letztendlich', 'Alles in allem'], tipp: 'Hör mit dem letzten konkreten Punkt auf.' },
      ] },
      { titel: 'Große Wörter', eintraege: [
        { regel: 'R7', worte: ['nahtlos', 'maßgeschneidert', 'ganzheitlich', 'bahnbrechend', 'mehr als nur ein …'], tipp: 'Nenn die Eigenschaft, die man nachprüfen kann.' },
        { regel: 'R15', worte: ['spielt eine zentrale Rolle', 'von entscheidender Bedeutung', 'hinterlässt einen bleibenden Eindruck'], tipp: 'Zeig an einem Beispiel, wofür es gebraucht wird.' },
        { regel: 'R16', worte: ['atemberaubend', 'im Herzen der Stadt', 'reiche Geschichte'], tipp: 'Beschreib, was man dort sieht.' },
      ] },
      { titel: 'Satzmuster', eintraege: [
        { regel: 'R8', worte: ['Es geht nicht um …, sondern um …', 'nicht nur …, sondern auch …'], tipp: 'Schreib nur die Hälfte, die stimmt und wichtig ist.' },
        { regel: 'R9', worte: ['Das Ergebnis? Beeindruckend.', 'Der Clou? Ganz einfach.'], tipp: 'Mach aus Frage und Antwort einen Satz.' },
        { regel: 'R10', worte: ['schnell, sicher und zuverlässig', 'modern, klar und durchdacht'], tipp: 'Behalte das Wort, das wirklich etwas unterscheidet.' },
        { regel: 'R17', worte: ['Darüber hinaus', 'Zusätzlich', 'Des Weiteren'], tipp: 'Lass das Bindewort weg. Meist fehlt nichts.' },
      ] },
      { titel: 'Aus dem Englischen übersetzt', eintraege: [
        { regel: 'R6', worte: ['in die Welt des Kaffees eintauchen', 'Lass uns gemeinsam erkunden', 'am Ende des Tages', 'eine spannende Reise'], tipp: 'Frag dich, ob du das am Telefon so sagen würdest.' },
      ] },
      { titel: 'Behauptungen ohne Beleg', eintraege: [
        { regel: 'R13', worte: ['Studien zeigen', 'Experten sind sich einig', 'wissenschaftlich erwiesen'], tipp: 'Nenn die Studie oder die Person. Gibt es keine, streich den Satz.' },
        { regel: 'R18', worte: ['steht vor großen Herausforderungen', 'Trotz seiner Erfolge'], tipp: 'Schreib, was genau schwierig ist.' },
      ] },
      { titel: 'Reste aus dem Chat', eintraege: [
        { regel: 'F1', worte: ['Hier ist die überarbeitete Fassung', 'Ich hoffe, das hilft', 'Lass mich wissen, ob …'], tipp: 'Löschen. Das ist die Antwort des Chatbots, nicht dein Text.' },
      ] },
    ],
    gruppenDanach: 't3n nennt außerdem „auf das nächste Level heben“, „integraler Bestandteil“ und „vielfältige Möglichkeiten“. Dafür hat Vincent keine Regel, auf diese achtest du selbst.',
    beispieleTitel: 'Vorher und nachher',
    beispieleVor: 'Die Beispiele sind erfunden. Das Nachher behält nur, was im Vorher schon an Angaben steht.',
    beispiele: [
      { name: 'Ein Beitrag im Firmenblog', vorher: 'In der heutigen digitalen Welt spielt Weiterbildung eine zentrale Rolle. Es ist wichtig zu beachten, dass Lernen Zeit braucht. Freitags ab zwei halten wir uns deshalb dafür frei.', nachher: 'Lernen braucht Zeit. Deshalb halten wir uns freitags ab zwei dafür frei.' },
      { name: 'Ein Text über einen Laden', vorher: 'Es geht nicht um Fahrräder, sondern um Freiheit. Wir sind nicht nur eine Werkstatt, sondern auch ein Treffpunkt. Das Ergebnis? Pure Begeisterung. Während wir reparieren, trinkst du an der Theke einen Kaffee.', nachher: 'Wir reparieren dein Fahrrad, während du an der Theke einen Kaffee trinkst.' },
    ],
    abschnitte: [
      {
        titel: 'Warum KI-Texte so klingen',
        text: [
          'Ein Sprachmodell setzt fort, was in seinen Trainingstexten oft an dieser Stelle stand. Ohne genaue Angaben von dir landet es bei Sätzen, die zu jedem Thema passen.',
          'Gib der KI deshalb Namen, Zahlen und Beispiele mit, die nur du kennst. Dann bleibt weniger Platz für Füllsätze.',
        ],
      },
    ],
    beweis: [
      'Ein einzelnes Muster sagt nichts über den Autor. Sprachmodelle haben diese Wendungen aus Texten von Menschen gelernt. t3n schreibt ebenfalls, solche Passagen seien allein kein Garant für einen KI-Text.',
      'Nimm die Liste für deine eigenen Texte. Um anderen den Einsatz von KI nachzuweisen, taugt sie nicht.',
    ],
    feldTitel: 'Deinen Text auf diese Formulierungen prüfen',
    feldText: 'Vincent markiert jede Fundstelle und nennt den Grund.',
    quellen: [T3N, WIKIPEDIA],
  },
};
