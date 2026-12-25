# Testbericht AskVincent Website

Stand: 21.12.2026, lokaler Produktions-Build (`npm run build`, `astro preview`).

## Lighthouse 13.9

| Seite | Gerät | Performance | Barrierefreiheit | Best Practices | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| / | Handy | 100 | 100 | 100 | 100 | 1.4 s | 0 |
| / | Desktop | 100 | 100 | 100 | 100 | 0.3 s | 0 |
| /regeln | Handy | 100 | 100 | 100 | 100 | 0.6 s | 0 |
| /regeln | Desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 |
| /impressum | Handy | 100 | 100 | 100 | 100 | 0.6 s | 0 |
| /impressum | Desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 |
| /datenschutz | Handy | 100 | 100 | 100 | 100 | 0.7 s | 0 |
| /datenschutz | Desktop | 100 | 100 | 100 | 100 | 0.2 s | 0 |

Die Werte stammen ohne gzip vom lokalen Vorschau-Server. Mit der nginx-Konfiguration (gzip, Cache-Header) sind sie im Betrieb eher besser.

## Barrierefreiheit (axe-core, WCAG 2.2 AA und Best Practices)

| Seite | 1440 px | 390 px |
| --- | --- | --- |
| / | 0 Verstöße | 0 Verstöße |
| / nach einer Prüfung | 0 Verstöße | 0 Verstöße |
| /regeln | 0 Verstöße | 0 Verstöße |
| /impressum | 0 Verstöße | 0 Verstöße |
| /datenschutz | 0 Verstöße | 0 Verstöße |

Weitere Prüfungen:

- **Tastatur:** Alle Bedienelemente per Tab erreichbar, in sinnvoller Reihenfolge, überall mit sichtbarem Fokusrahmen. „Zum Inhalt springen“ führt zur Hauptüberschrift. Nach einer Prüfung springt der Fokus auf das Ergebnis.
- **Reflow:** Bei 320 px Breite (entspricht 400 % Zoom) kein waagrechtes Scrollen. Breite Tabellen scrollen in einem eigenen, per Tastatur erreichbaren Bereich. Die Regelseite besteht aus Blöcken, vorher und nachher stehen am Handy untereinander.
- **Kontrast über dem Pinselhintergrund:** axe kann Text auf Bildern nicht messen, deshalb geprüft per Screenshot auf 360 bis 1440 px. Der Hintergrund liegt auf dem Handy auf dem ruhigen, dunklen Teil.
- **Einzelwörter:** Kein einzelnes Wort allein in der letzten Zeile auf 390, 768 und 1440 px (Ausnahme: die bewusst getrennten Platzhalterzeilen im Impressum).
- **Content Security Policy:** Seite und Prüfung laufen unter der Richtlinie aus `security-headers.inc` ohne Blockaden.

**Note T292 (24.12.2026):** Kontakt steht in der Kopfzeile, ab 961 px als Wort, darunter als Briefsymbol mit 44 x 44 px Tippfläche und dem Namen „Kontakt per E-Mail“. `e2e/kontakt.spec.js` misst die Kopfzeile von 320 bis 1280 px auf Deutsch und Englisch: alles in einer Zeile, nichts überlappt, kein seitliches Scrollen. Lighthouse und axe dafür nicht neu gelaufen.

**Note T334 (26.12.2026):** Neue Seiten `/de/kontakt` und `/contact` mit lesbarer Adresse, „Adresse kopieren“ und „E-Mail schreiben“, `/kontakt` leitet mit 301 nach `/de/kontakt`. Briefsymbol, Menü und Fuß führen dorthin und heißen jetzt „Kontakt“ statt „Kontakt per E-Mail“. `e2e/kontakt.spec.js`, `e2e/kopieren.spec.js` (unter der echten CSP) und `e2e/menue.spec.js` prüfen es in Chrome (1280, 390 und 320 px), Firefox und WebKit, `npm run test:nginx` die Weiterleitung und die Sitemap. Lighthouse, axe und Screenreader liefen für die neuen Seiten nicht.

## Viele Texte auf einmal

**Note T289 (24.12.2026):** Sammelprüfung auf `/de/fuer-buchhandel`, `/for-booksellers` und `/de/produkttexte-pruefen`. `npm test` prüft CSV (Trenner, Anführungszeichen, Umlaute aus Excel), Reihenfolge, Export ohne Formeln, 1000 Texte in unter 10 Sekunden und die Beispiellisten. `e2e/liste.spec.js` prüft unter der echten CSP in Chromium (1280, 390 und 320 px), Firefox und WebKit: Beispielliste, eigene CSV mit HTML, mehrere Dateien, Ablegen, lange Liste, Export und den Klick zum Prüffeld mit demselben Score. Nicht getestet: Screenreader, axe und Lighthouse für diese Seiten.

## Kopier-Knöpfe

**Note T291 (24.12.2026):** Die Kopier-Knöpfe auf `/de/verbinden` und `/connect` blockierte die CSP, weil Astro das kleine Skript direkt in die Seite schrieb. Skripte liegen jetzt immer als Datei vor, `e2e/kopieren.spec.js` prüft es. Die Seite mit dem Prompt zum Kopieren hat Artur am selben Tag wieder entfernt.

## Domains und Sprachwahl (nginx)

**Note Umzug auf eine Domain (22.12.2026):** Deutsch liegt jetzt unter `askvincent.app/de`, `fragvincent.sotec.app` leitet dauerhaft um. `npm run test:nginx` (23 Tests) prüft jede alte deutsche Adresse gegen ihr Gegenstück, `/mcp` und `SKILL.md` auf der alten Adresse ohne Weiterleitung, die Sprachwahl in beide Richtungen, jede Adresse der Sitemap mit 200 und eigenem canonical. Die Note T261 darunter beschreibt den Stand davor mit zwei Domains.

**Note T261 (22.12.2026):** Englisch zieht auf askvincent.app. `npm run test:nginx` startet nginx 1.30 in Docker mit `nginx.conf` und dem Build und prüft per Host-Kopfzeile: askvincent.app Englisch mit 200, www.askvincent.app und askvincent.sotec.app mit 301 auf askvincent.app (Pfad und Abfrage bleiben, `/mcp` der alten Adresse ohne Weiterleitung), Sicherheitsheader und HSTS auch auf allen Weiterleitungen, Sitemap und robots, Sprachwahl in beide Richtungen mit deutschem und englischem Browser ohne Schleife. 16 von 16 grün.

## Ratgeberseiten

**Note T288 (24.12.2026):** `/de/gedankenstriche-chatgpt` und `/de/typische-ki-formulierungen` sind neu. `e2e/ratgeber.spec.js` prüft unter der echten CSP auf 1280, 390 und 320 px sowie in Firefox und WebKit: Das Prüffeld führt zum Ergebnis auf der Startseite, der Text steht in keiner Anfrage, zu kurzer Text gibt eine Meldung, kein seitliches Scrollen, jeder Link auf eine Regel trifft. 90 von 90 Browsertests grün. Lighthouse und axe liefen für die beiden Seiten nicht.

## Offener Test

**Note T290 (24.12.2026):** Neue Seiten `/de/testergebnisse` und `/test-results`. Die Zahlen rechnet der Build aus `offener-test/` neu, `npm test` in `cli` vergleicht sie mit den aktuellen Regeln. `e2e/testergebnisse.spec.js` prüft Werte, drei Fehltreffer, hreflang und die Links von Warum und Grenzen in Chrome (1280, 390 und 320 px), Firefox und WebKit. Kein seitliches Scrollen der Seite, breite Tabellen scrollen in einem eigenen, per Tastatur erreichbaren Bereich. Lighthouse und axe liefen für die neuen Seiten nicht.

## Nicht getestet

- Lighthouse und axe für `/regeln`, `/rules` und die Beispiele auf der Startseite seit dem Umbau vom 21.12.2026 (Ticket 232). Die Tabellen oben zeigen den Stand davor.

- Der Docker-Container selbst (hier kein Docker-Daemon). Bitte nach dem ersten Deployment kurz die Header mit `curl -I https://askvincent.ai/` prüfen.
- Screenreader im Praxistest (VoiceOver, NVDA). Die Struktur ist dafür vorbereitet, ein kurzer manueller Durchgang vor dem Start ist trotzdem sinnvoll.
