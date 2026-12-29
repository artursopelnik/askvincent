# AskVincent

Findet Slop-Muster in deutschen und englischen Texten, erklärt jeden Fund und schreibt sichere Stellen selbst um. Deterministisch, ohne LLM, ohne API-Key.
AskVincent bewertet die Qualität eines Textes, nicht seine Herkunft.

## Ohne Installation

```bash
npx askvincent check text.md            # Text prüfen
npx askvincent scan https://example.de  # Website prüfen
npx askvincent mcp                      # MCP-Server für Claude Code, Cursor und andere, Texte bleiben auf dem Rechner
```

Braucht Node 22 oder neuer.

### Als lokaler MCP-Server

```bash
claude mcp add askvincent -- npx -y askvincent mcp
```

Cursor und andere: `{ "mcpServers": { "askvincent": { "command": "npx", "args": ["-y", "askvincent", "mcp"] } } }`

Ohne Installation geht es auch über den öffentlichen Server `https://askvincent.app/mcp`.

## Schnellstart im Repo

```bash
npm install
node src/cli.js check text.txt          # lesbare Ausgabe
node src/cli.js check text.md --json    # .md wird als Markdown erkannt
cat text.txt | node src/cli.js check    # stdin
node src/cli.js check text.txt --sarif  # für GitHub Code Scanning
node src/cli.js check text.txt --lang en # englisches Regelwerk
node src/cli.js rules                   # alle Regeln
npm test                                # hit/miss-Tests aller Regeln
```

Exit-Codes: `0` Einzigartig, `2` nicht einzigartig, `1` Fehler. Damit lässt sich AskVincent in der CI als Gate nutzen.

## Umschreiben

```bash
node src/cli.js fix text.txt            # umgeschriebener Text auf stdout, Zusammenfassung auf stderr
node src/cli.js fix text.txt --write    # Datei direkt überschreiben
node src/cli.js fix text.txt --prompt   # Auftrag für die eigene KI mit den übrigen Stellen
```

AskVincent schreibt nur um, was ohne Sprachmodell sicher geht: Gedankenstriche, englische Anführungszeichen,
leere Beiwörter direkt vor einem Nomen, Antwort-Floskeln des Modells, Markdown-Reste, Emoji-Listen und ein paar feste
Wendungen. Am Satzanfang wird im Deutschen nichts gestrichen, weil sonst die Wortstellung kippt. Alles andere bleibt
markiert, `--prompt` baut daraus einen Auftrag für ChatGPT, Claude oder eine andere KI.

## Websites und Buchseiten prüfen

```bash
node src/cli.js scan https://www.example.de/buch/123          # Bericht in der Konsole
node src/cli.js scan https://www.example.de --out bericht.md   # Bericht als Markdown
node src/cli.js scan seite.html --json                         # lokale Datei, JSON
```

Der Scan lädt die Seite und prüft getrennt:

- **Klappentext oder Produktbeschreibung** aus den strukturierten Daten (JSON-LD `Book` oder `Product`)
- **Haupttext**, mit Mozilla Readability ohne Navigation und Footer herausgelöst
- **Meta-Beschreibung**
- **Design**, mit dem statischen Detektor von [unslop-anything](https://github.com/erkamyaman/unslop-anything) (MIT); abschaltbar mit `--no-design`

Grenzen: Seiten, die ihren Inhalt erst per JavaScript nachladen, liefern wenig Text. `scan` nutzt bisher nur das deutsche Regelwerk.

## Stufen

| Stufe | Wirkung |
| --- | --- |
| Floor (F1 bis F5) | Blockiert das Badge, nicht abschaltbar |
| Reflex (R1 bis R14) | Fließt gewichtet in den Slopscore ein, mit Begründung abschaltbar |
| Finish | Noch nicht umgesetzt |

Ausgabe: ein Urteil (Einzigartig, Ein paar Floskeln, Viele Floskeln), die Zahl der Floskeln und der Vincent-Wert von 0 bis 100, höher ist besser. Ab 90 und ohne offenen Floor-Fund gilt ein Text als einzigartig. Intern und im JSON steht zusätzlich `score` (der Slopscore, 100 minus Vincent-Wert).

## Regeln erlauben

`.askvincentrc.json` im Arbeitsverzeichnis:

```json
{
  "allow": [
    { "id": "R10", "reason": "Dreierreihen gehören zu unserem Hausstil" }
  ]
}
```

Ohne `reason` wird der Eintrag ignoriert. Floor-Regeln lassen sich nicht erlauben.

## Dein Stil je Projekt

In derselben Datei `.askvincentrc.json`. `askvincent fix --prompt` gibt ihn mit in den Auftrag für deine KI:

```json
{
  "stil": {
    "anrede": "du",
    "probe": "Zwei, drei Sätze, die du selbst geschrieben hast."
  }
}
```

`anrede` ist `du` oder `sie` und gilt nur für deutsche Texte. Beide Angaben sind freiwillig. Den Score ändert der Stil nicht.

## Neue Regel anlegen

Eine YAML-Datei in `rules/de/` oder `rules/en/`. Pflicht sind `id`, `tier`, `name` und je ein `examples.hit` und `examples.miss`.
Die Tests prüfen automatisch, dass die Regel ihr hit-Beispiel findet und ihr miss-Beispiel ignoriert.

```yaml
id: R4
lang: de
tier: reflex
weight: 3
name: Einstiegsfloskeln
patterns:
  - 'in der heutigen (?:schnelllebigen |digitalen )?(?:welt|zeit)'
examples:
  hit: 'In der heutigen schnelllebigen Welt ist Qualität wichtiger denn je.'
  miss: 'Heute arbeiten wir mit drei Teams an dem Projekt.'
hint: 'Mit der eigentlichen Aussage beginnen.'
```

Weitere Felder: `flags` (Standard `giu`), `min_count` (Regel greift erst ab so vielen Funden), `skip_formats`,
`keep_quotes` (deutsche Zitate nicht ausblenden), `detector` (eingebaute Prüfung statt Muster).
`\b` in Mustern ist umlautfest.

`fix` beschreibt eine sichere Korrektur, etwa `art: streichen` mit `vorNomen: true`, `art: ersetzen` mit `mit`,
`art: satz` (ganzen Satz entfernen), `anfuehrung`, `markdown`, `liste` oder `titel`. Mit `nur: [0, 2]` gilt sie nur für
diese Muster. Ohne `fix` bleibt die Stelle für Mensch oder KI.

## Schutzregeln

Codeblöcke, Inline-Code und Zitate in „…“ oder »…« werden nicht geprüft. Lange Sätze, gehobene Sprache und
Fachbegriffe sind keine Regel.

## Stand

Prototyp 0.4.0. Das englische Regelwerk ist neu und kennt bewusst keine Regeln für Großschreibung in Überschriften und keine Anrede, die gibt es im Englischen so nicht. Gewichte und Schwellwerte sind Startwerte und werden mit dem Benchmark kalibriert.
Bei kurzen Texten (unter 100 Wörtern) schlägt der Score schnell aus.
