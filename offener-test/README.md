# Offener Test / Open test

Was Vincent in 100 Texten findet, mit allen Texten, dem Skript und den Ergebnissen. Die Auswertung steht auf [askvincent.app/de/testergebnisse](https://askvincent.app/de/testergebnisse) und [askvincent.app/test-results](https://askvincent.app/test-results).

Der Test misst Stil. Er sagt nicht, ob eine KI einen Text geschrieben hat.

## Nachrechnen / Run it yourself

```bash
npm ci --prefix cli
node offener-test/pruefen.mjs
```

Gleiche Texte und gleiche Regeln ergeben immer dieselben Zahlen. `npm test` in `cli` prüft, ob die eingecheckten Ergebnisse zu den aktuellen Regeln passen. Nach einer Regeländerung das Skript neu laufen lassen oder die Website bauen, beides schreibt die Zahlen neu.

## Dateien

| Datei | Inhalt |
|---|---|
| `quellen/` | Antworten der Quellen, unverändert bis auf die Zeilenenden |
| `texte-de.txt`, `texte-en.txt` | Die geprüften Texte zum Lesen, je mit Titel und Quelle |
| `pruefen.mjs` | Löst die Texte heraus, prüft sie und zählt |
| `ergebnisse.json` | Zahlen je Textsorte, je Regel und je Text, mit jeder Fundstelle |

## Woher die Texte kommen

Abgerufen am 24.12.2026. Die Auswahl folgt festen Kriterien und stand fest, bevor Vincent die Texte geprüft hat.

| Ordner | Texte | Auswahl | Entstanden | Lizenz |
|---|---|---|---|---|
| `literatur-de`, `literatur-en` | je 10 | [Project Gutenberg](https://www.gutenberg.org/), je Autor ein Buch, Byte 60.000 bis 62.999, vorn und hinten bis zum Satzende gekürzt. Keines der Bücher dient in `cli/test/menschen` zum Eichen der Regeln. | 1774 bis 1915 | gemeinfrei |
| `nachrichten-de.json`, `nachrichten-en.json` | je 20 | [Wikinews](https://www.wikinews.org/), die letzten 20 Artikel vor dem Start von ChatGPT (30.11.2022) mit 200 bis 500 Wörtern laut Suche, Text bis zur ersten Zwischenüberschrift. Spätere kleine Korrekturen sind möglich, die Fassung steht als `revid` dabei. | Mai bis November 2022 | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/), Autoren von Wikinews |
| `ki-de/` | 20 | [synthetic-german-educational-materials-50k](https://huggingface.co/datasets/JanSchachtschabel/synthetic-german-educational-materials-50k), Teil `test`, jede 120. Zeile ab 0. Lernmaterial, geschrieben von gpt-6-luna. | Export 13.11.2026 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), Jan Schachtschabel |
| `ki-en.json` | 20 | [Cosmopedia](https://huggingface.co/datasets/HuggingFaceTB/cosmopedia), Teil `wikihow`, die ersten 20 Texte mit weniger als 700 Token. Anleitungen, geschrieben von Mixtral-8x7B-Instruct. | Februar 2024 | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), Hugging Face |

Die Lizenz MIT des Repos gilt für das Skript, nicht für die Texte.

## Was das Skript an den Texten ändert

- Literatur: feste Zeilenumbrüche und die Zeichen `_` und `=` für Kursives fallen weg.
- Nachrichten: Orts- und Datumszeile am Anfang fällt weg.
- KI-Texte: bleiben, wie sie sind. Sie liegen als Markdown vor und werden als Markdown geprüft.
- Die Regel F5 (Abgebrochener Text) zählt nicht, weil viele Texte Ausschnitte sind.

## Quellen neu laden

```bash
curl -L -r 60000-62999 -o "quellen/literatur-de/#1.txt" "https://www.gutenberg.org/ebooks/{74008,45798,2188,2407,6341,35312,29553,24173,24249,34717}.txt.utf-8"
curl -L -r 60000-62999 -o "quellen/literatur-en/#1.txt" "https://www.gutenberg.org/ebooks/{2852,98,174,84,345,35,215,160,144,2701}.txt.utf-8"
curl -o "quellen/ki-de/#1.json" "https://datasets-server.huggingface.co/rows?dataset=JanSchachtschabel/synthetic-german-educational-materials-50k&config=default&split=test&offset=[0-2280:120]&length=1"
curl -o quellen/ki-en.json "https://datasets-server.huggingface.co/filter?dataset=HuggingFaceTB/cosmopedia&config=wikihow&split=train&offset=0&length=20&where=%22text_token_length%22%3C700"
```

Wikinews: `https://de.wikinews.org/w/api.php?action=query&prop=extracts%7Crevisions&exintro=1&explaintext=1&exlimit=20&rvprop=timestamp%7Cids&format=json&formatversion=2&pageids=…` mit den `pageid` aus der Datei, für Englisch auf `en.wikinews.org`.
