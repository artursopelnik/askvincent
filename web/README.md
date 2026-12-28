# AskVincent Website

Website mit Live-Prüfung im Browser, zweisprachig: **AskVincent** auf askvincent.app (Englisch), **Frag Vincent** auf askvincent.app/de (Deutsch). Astro, statisch, ohne Tracking, Schriften selbst gehostet.

## Lokal starten

```bash
npm install
npm run dev        # Entwicklung
npm run build      # Produktions-Build nach dist/
npm run preview    # Build ansehen
npm run test:e2e   # Browsertests gegen den Build (vorher npm run build)
```

## Wie die Prüfung funktioniert

Die Regeln laufen vollständig im Browser. Texte verlassen den Rechner nicht.

- `src/lib/core.js` ist der Prüfkern aus dem CLI-Repo (askvincent).
- `src/lib/rules-de.json` und `rules-en.json` sind die Regeln, gebündelt aus den YAML-Dateien des CLI.
- `scripts/sync-engine.mjs` holt beides vor jedem Build neu, wenn das CLI-Repo daneben liegt (`../cli` im Monorepo oder `ASKVINCENT_CLI=pfad`). Ohne CLI-Repo werden die eingecheckten Kopien verwendet.

Die Beispiele auf `/regeln` und `/rules` stehen in `src/data/regel-beispiele.json`, die Gruppen in `src/lib/regeln.js`. Fehlt einer Regel Beispiel oder Gruppe, bricht der Build ab. `npm test` prüft, dass Vincent die Regel im Vorher-Satz findet und im Nachher-Satz nichts mehr.

## Sprachen

- Alle Texte der Startseite stehen in `src/i18n/texte.ts`, die Seite selbst ist `src/components/Home.astro`.
- Eine Domain für beide Sprachen (seit 22.12.2026): Englisch an der Wurzel (`/rules`, `/imprint`, `/privacy`), Deutsch unter `/de` (`/de/regeln`). Die Dateien liegen im Build genauso, `src/pages/` ist Englisch, `src/pages/de/` Deutsch.
- `/de` zeigt immer Deutsch. `/` ist der internationale Einstieg: Steht Deutsch im Browser an erster Stelle, geht es weiter nach `/de`. Suchmaschinen ohne Sprachangabe werden nie umgeleitet, Unterseiten auch nicht.
- Sprachlinks sind `/?lang=de` und `/?lang=en`. Die Startseite setzt das Cookie `vincent_lang` und schickt zur Sprache. Danach gilt die Wahl, nicht mehr die Browsersprache.
- Das gilt für jeden Host, auch für localhost, die Vorschau in Coolify und Installationen im eigenen Haus: nginx wertet nur den Pfad aus, Weiterleitungen innerhalb der Seite tragen keinen Host.
- Alte Adressen leiten dauerhaft (301) auf askvincent.app: `fragvincent.sotec.app` (bis 22.12.2026 die deutsche Seite) auf das Gegenstück unter `/de`, `www.askvincent.app` und `askvincent.sotec.app` mit Pfad und Abfrage. Ausnahmen: `/mcp` antwortet auf allen alten Adressen weiter direkt, damit dort eingetragene Assistenten nicht brechen, und `fragvincent.sotec.app/askvincent/SKILL.md` bleibt lesbar, weil die Adresse in fremden `CLAUDE.md` steht. Die alten Domains bleiben deshalb in Coolify eingetragen.
- Alte Pfade auf askvincent.app (`/regeln`, `/en/limits`) leiten dauerhaft auf den neuen Pfad.
- Tests der Weiterleitungen: `npm run test:nginx` startet nginx aus dem Dockerfile mit `nginx.conf` und prüft sie mit Host-Kopfzeilen (braucht Docker und einen Build in `dist`).
- Seiten je Anwendungsfall (Bewerbung, Newsletter, Produkttexte) gibt es nur auf Deutsch: Texte in `src/data/anwendungen.ts`, Seite in `src/components/Anwendung.astro`. Der Build bricht ab, wenn ein Beispiel nicht mehr zu den Regeln passt. Neue Seiten auch in `public/sitemap.xml` eintragen.
- Ratgeberseiten (`/de/gedankenstriche-chatgpt`, `/de/typische-ki-formulierungen`) beantworten je eine Frage, bisher nur auf Deutsch: Texte in `src/data/ratgeber.ts`, Seite in `src/components/Ratgeber.astro`. Der Build prüft Formulierungen, Beispiele und Fließtext mit den echten Regeln. Das Prüffeld (`src/components/Pruefeld.astro`) übergibt den Text im Hash an die Startseite, er geht nicht an den Server.
- Neue Sprache: Wörterbuch in `texte.ts`, Regeln in `cli/rules/<sprache>`, Seiten unter `src/pages/<sprache>/`, Sprache in `nginx.conf`.

## Website-Prüfung

Für den Reiter „Website“ läuft im selben Container ein kleiner Node-Dienst (`server/`), nur auf `127.0.0.1:3000`, nginx reicht `/api/seite` weiter. Er lädt die Seite einmal und gibt Klappentext (JSON-LD), Haupttext (Readability) und Beschreibung zurück. Geprüft wird im Browser, gespeichert wird nichts.

- Schutz: nur http und https auf 80 und 443, keine internen oder reservierten Adressen, auch nicht nach Weiterleitungen oder über DNS-Tricks (geprüft beim Verbinden), höchstens 2 MB und 10 Sekunden.
- Limit: `SEITEN_AM_TAG` (Standard 5) je Besucher, im Speicher, nach einem Neustart wieder bei null.
- Tests: `cd server && npm test`.

## Ergebnis vergleichen und zeigen

- `src/lib/unterschied.js` vergleicht zwei Fassungen Wort für Wort, `src/lib/bild.js` zeichnet Score und Einstufung als PNG. Beides läuft im Browser, gespeichert wird nichts.
- Tests: `npm test`. Browsertests gegen den Build: `npm run build`, dann `npm run test:e2e` (einmal vorher `npx playwright install`).

## Viele Texte auf einmal

Auf `/de/fuer-buchhandel`, `/for-booksellers` und `/de/produkttexte-pruefen`: `src/components/Sammelpruefung.astro`, Verhalten in `src/lib/liste.js`, CSV und Wertung in `src/lib/sammlung.js`. Alles läuft im Browser. Gewertet wird wie im Prüffeld der Startseite, ein Klick öffnet den Text dort über `#text=`. Die Beispiellisten liegen in `public/beispiele/`, `npm test` prüft, dass darin jede Einstufung vorkommt.

## Gezählte Ereignisse

`src/lib/zaehlen.js` meldet Umami nur Namen, nie Inhalte: `kontakt-mail` bei jedem `mailto:`-Link (`kontakt-telefon` und `kontakt-whatsapp`, sobald es solche Links gibt), `ziel-text-geprueft` und `ziel-website-geprueft`, wenn das Ergebnis dasteht. Das Beispiel zählt nicht. ArtOS liest diese Namen, deshalb nicht umbenennen. Wegen `data-domains` in `Base.astro` zählt Umami nur auf askvincent.app, auch keine Besuche in Vorschau und Tests.

## Deployment auf Coolify

1. Repo in Coolify als neue Ressource anlegen, Build-Typ **Dockerfile**, Base Directory `/web`, Dockerfile Location `/Dockerfile` (relativ zum Base Directory).
2. Port 80, alle Domains an dieselbe Ressource: `https://fragvincent.sotec.app,https://askvincent.app,https://www.askvincent.app,https://askvincent.sotec.app`.
3. DNS: fragvincent und askvincent bei sotec.app, askvincent.app und www.askvincent.app (IONOS) per A auf den Server. Die beiden sotec.app-Adressen sind alt, bleiben aber eingetragen: Dort antwortet `/mcp` weiter, alles andere leitet um.
4. Domain redirect in Coolify auf keine Weiterleitung: Die Weiterleitungen von www und den alten Adressen macht nginx.
5. Fertig. Das Dockerfile baut mit Node 22 und liefert mit nginx aus, inklusive gzip, Cache-Headern und Sicherheits-Headern (`security-headers.inc`).

## Nach dem Build

`scripts/no-orphans.mjs` läuft automatisch nach `npm run build` und verbindet die letzten zwei Wörter jedes Textblocks, damit kein Wort allein in der letzten Zeile steht.

## Vor dem Start erledigen

- Datenschutz in `src/pages/` ausfüllen (die englische Seite verweist auf die deutsche) (keine Privatadresse, Geschäftsanschrift von SoTec).
- Kontakt läuft vorerst über `me@artursopelnik.de`. Für ein eigenes Postfach die Adresse in `src/components/` (Kontakt, Home, Teams, Buchhandel) sowie in Impressum und Datenschutz ersetzen.
- Preise in der Preistabelle bestätigen.

Tests und Messwerte: `docs/TESTBERICHT.md`.
