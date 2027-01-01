# Änderungen

## Nächste Version

- Eine Signatur mit Ort oder Berufszeile gilt nicht mehr als abgebrochener Text.
- Der Connector auf askvincent.app meldet die Version der CLI, von der sein Kern stammt.

## 1.1.1 (29.12.2026)

- Neu: Dein Stil. Anrede und eigene Sätze kommen mit in den Auftrag für die eigene KI, je Projekt in `.askvincentrc.json`.
- Der Auftrag verlangt immer den ganzen Text zurück und lässt keine neuen Versprechen zu.
- Englisch: viele geläufige Werbewörter kommen dazu, etwa „leverage“, „game-changing“ und „world-class“.
- Wörtlich gemeinte nahtlose Rohre gelten nicht mehr als Floskel.

## 1.1.0 (29.12.2026)

- Der Auftrag für die eigene KI (`askvincent fix --prompt`) nennt jetzt das gefundene Wort. Alle anderen Sätze sollen unverändert bleiben, wörtlich Gemeintes auch.
- „Aufgeblähte Bedeutung“ findet auch „spielen“, „spielte“ und „spielten eine zentrale Rolle“, auf Englisch auch „played a vital role“. Solche Texte bekommen dadurch weniger Punkte.
- Förmliche Texte bleiben im Auftrag förmlich, Fachbegriffe bleiben stehen.
- Eine Grußformel am Ende gilt nicht mehr als abgebrochener Text.
- MCP: Vincent erkennt Deutsch und Englisch am Text, auch wenn die falsche Sprache angegeben ist.

Alle Befehle funktionieren wie bisher.
