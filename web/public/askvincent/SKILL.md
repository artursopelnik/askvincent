---
name: askvincent
description: Prüft deutsche und englische Texte mit AskVincent (Frag Vincent) auf Floskeln und KI-Muster und schreibt die Fundstellen gezielt um, bis der Text nach seinem Autor klingt. Nutzen bei Klappentexten, Produkttexten, Websites, Posts, Newslettern und jedem Text vor dem Veröffentlichen, oder wenn jemand fragt, ob ein Text nach KI klingt. Checks German and English copy for filler and AI patterns and rewrites only the passages found.
---

# AskVincent

AskVincent prüft nach festen Regeln, ohne Sprachmodell. Es liefert einen Vincent-Score von 0 bis 100, ein Urteil und jede Fundstelle mit Hinweis. Ab 90 ist ein Text „Einzigartig“. Umschreiben tust du, Vincent misst vorher und nachher.

## Welcher Weg

1. **MCP-Werkzeuge vorhanden** (`check_text`, `check_url`, `fix_safe`, `get_rules`): diese nutzen.
2. **Sonst die Kommandozeile**, wenn sie installiert ist: `askvincent check --json datei.md` (Markdown und Sprache werden erkannt, stdin mit `-`). Website: `askvincent scan <url> --json`.
3. **Sonst den öffentlichen Server** per HTTP:

```bash
curl -s https://askvincent.app/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d "$(jq -n --arg t "$(cat datei.md)" '{jsonrpc:"2.0",id:1,method:"tools/call",params:{name:"check_text",arguments:{text:$t}}}')"
```

Texte werden dort nicht gespeichert. Für vertrauliche Texte trotzdem den lokalen Weg nehmen (`askvincent mcp` oder die Kommandozeile).

## Ablauf

1. **Prüfen.** `check_text` mit dem Text. Deutsch oder Englisch erkennt Vincent selbst, `lang` in der Antwort nennt die benutzten Regeln. Nur bei sehr kurzen Texten `lang` mitgeben (`de` oder `en`). Bei Markdown `markdown: true`.
2. **Sichere Stellen** kann `fix_safe` selbst beheben (Gedankenstriche, Füllwörter, Anführungszeichen). Danach bleibt der Rest.
3. **Umschreiben.** Nur die Fundstellen ändern, jeweils nach dem Hinweis der Regel. Zahlen, Daten, Beträge, Fristen, Namen, wörtliche Zitate, Quellen und rechtliche Formulierungen bleiben genau gleich. Nichts dazuerfinden: keine neuen Fakten, Beispiele, Erfahrungen oder Zitate. Was nicht im Text steht, kommt auch nicht hinein. Vor der Abgabe Zahlen und Namen in Vorher und Nachher abgleichen.
4. **Erneut prüfen.** Höchstens drei Runden. Danach aufhören, auch wenn der Score unter 90 liegt, und die offenen Stellen nennen.
5. **Berichten.** Score vorher und nachher, was geändert wurde, was bewusst bleibt.

## Grenzen

- Nicht auf den Score optimieren. Ein glatter Text ohne Fundstellen, der nach niemandem klingt, ist schlechter als einer mit 85 Punkten und eigener Stimme.
- Wörtliche Zitate, Produktnamen, Titel und Pflichttexte nicht umschreiben, auch wenn Vincent sie anstreicht. Kurz sagen, warum sie bleiben.
- Unter etwa 75 Wörtern ist der Score wenig aussagekräftig. Dann die einzelnen Funde nutzen, den Score nicht betonen.
- Vincent beschreibt den Text, nicht den Autor. Nie behaupten, ein Text sei „von einer KI geschrieben“.

## Regeln kennen

`get_rules` liefert die aktuellen Regeln mit Name, Hinweis und Beispiel. Vor dem Schreiben eines neuen Textes lohnt ein Blick darauf, dann gibt es weniger zu korrigieren. Die Regeln ändern sich mit neuen Versionen, deshalb nicht aus dem Gedächtnis arbeiten.
