# AskVincent Website

Website mit Live-Prüfung im Browser, zweisprachig: **Frag Vincent** auf fragvincent.sotec.app (Deutsch), **AskVincent** auf askvincent.app (Englisch). Astro, statisch, ohne Tracking, Schriften selbst gehostet.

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
- Die englischen Seiten liegen im Build unter `/en`. Auf askvincent.app erscheinen sie ohne `/en` (`/rules`, `/imprint`, `/privacy`).
- fragvincent.sotec.app zeigt immer Deutsch. askvincent.app ist der internationale Einstieg: Steht Deutsch im Browser an erster Stelle, geht es weiter zu fragvincent. Suchmaschinen ohne Sprachangabe werden nie umgeleitet, Unterseiten auch nicht.
- Beide Sprachlinks führen über askvincent.app (`https://askvincent.app/?lang=de` oder `?lang=en`). Nur dort zählt die Sprache, deshalb setzt nur askvincent.app das Cookie `vincent_lang`, für den eigenen Host, und schickt bei `de` weiter zu fragvincent. Danach gilt die Wahl, nicht mehr die Browsersprache. `?lang=en` auf fragvincent geht weiter zu askvincent.app.
- www.askvincent.app und die alte Adresse askvincent.sotec.app leiten dauerhaft (301) auf askvincent.app, mit Pfad und Abfrage. Ausnahme: `askvincent.sotec.app/mcp` antwortet weiter direkt, damit dort eingetragene Assistenten nicht brechen.
- Tests der Weiterleitungen: `npm run test:nginx` startet nginx aus dem Dockerfile mit `nginx.conf` und prüft sie mit Host-Kopfzeilen (braucht Docker und einen Build in `dist`).
- Seiten auf der falschen Domain (`/regeln` auf askvincent, `/rules` auf fragvincent) leiten dauerhaft um.
- Jeder andere Host, etwa die Vorschau in Coolify, zeigt den Build unverändert ohne Weiterleitung, Englisch unter `/en`.
- Seiten je Anwendungsfall (Bewerbung, Newsletter, Produkttexte) gibt es nur auf Deutsch: Texte in `src/data/anwendungen.ts`, Seite in `src/components/Anwendung.astro`. Der Build bricht ab, wenn ein Beispiel nicht mehr zu den Regeln passt. Neue Seiten auch in `nginx.conf` und `public/sitemap-de.xml` eintragen.
- Neue Sprache: Wörterbuch in `texte.ts`, Regeln in `cli/rules/<sprache>`, Seiten unter `src/pages/<sprache>/`, Domain in `nginx.conf`.

## Website-Prüfung

Für den Reiter „Website“ läuft im selben Container ein kleiner Node-Dienst (`server/`), nur auf `127.0.0.1:3000`, nginx reicht `/api/seite` weiter. Er lädt die Seite einmal und gibt Klappentext (JSON-LD), Haupttext (Readability) und Beschreibung zurück. Geprüft wird im Browser, gespeichert wird nichts.

- Schutz: nur http und https auf 80 und 443, keine internen oder reservierten Adressen, auch nicht nach Weiterleitungen oder über DNS-Tricks (geprüft beim Verbinden), höchstens 2 MB und 10 Sekunden.
- Limit: `SEITEN_AM_TAG` (Standard 5) je Besucher, im Speicher, nach einem Neustart wieder bei null.
- Tests: `cd server && npm test`.

## Ergebnis vergleichen und zeigen

- `src/lib/unterschied.js` vergleicht zwei Fassungen Wort für Wort, `src/lib/bild.js` zeichnet Score und Einstufung als PNG. Beides läuft im Browser, gespeichert wird nichts.
- Tests: `npm test`. Browsertests gegen den Build: `npm run build`, dann `npm run test:e2e` (einmal vorher `npx playwright install`).

## Deployment auf Coolify

1. Repo in Coolify als neue Ressource anlegen, Build-Typ **Dockerfile**, Base Directory `/web`, Dockerfile Location `/Dockerfile` (relativ zum Base Directory).
2. Port 80, alle Domains an dieselbe Ressource: `https://fragvincent.sotec.app,https://askvincent.app,https://www.askvincent.app,https://askvincent.sotec.app`.
3. DNS: fragvincent und askvincent bei sotec.app, askvincent.app und www.askvincent.app (IONOS) per A auf den Server.
4. Domain redirect in Coolify auf keine Weiterleitung: Die Weiterleitungen von www und der alten Adresse macht nginx.
5. Fertig. Das Dockerfile baut mit Node 22 und liefert mit nginx aus, inklusive gzip, Cache-Headern und Sicherheits-Headern (`security-headers.inc`).

## Nach dem Build

`scripts/no-orphans.mjs` läuft automatisch nach `npm run build` und verbindet die letzten zwei Wörter jedes Textblocks, damit kein Wort allein in der letzten Zeile steht.

## Vor dem Start erledigen

- Datenschutz in `src/pages/` ausfüllen (die englische Seite verweist auf die deutsche) (keine Privatadresse, Geschäftsanschrift von SoTec).
- Kontakt läuft vorerst über `me@artursopelnik.de`. Für ein eigenes Postfach die Adresse in `src/components/Home.astro` ersetzen.
- Preise in der Preistabelle bestätigen.

Tests und Messwerte: `docs/TESTBERICHT.md`.
