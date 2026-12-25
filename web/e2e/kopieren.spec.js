// Kopier-Knöpfe auf den Seiten zum Verbinden und zum Kontakt. Läuft unter der echten CSP, die kleine Skripte direkt in der Seite blockiert.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const MCP = 'https://askvincent.app/mcp';
const MAIL = 'me@artursopelnik.de';
const SEITEN = [
  ['/de/verbinden', 'mcp-adresse', MCP, 'Kopiert'],
  ['/connect', 'mcp-adresse', MCP, 'Copied'],
  ['/de/kontakt', 'kontakt-adresse', MAIL, 'Kopiert'],
  ['/contact', 'kontakt-adresse', MAIL, 'Copied'],
];

for (const [pfad, id, adresse, kopiert] of SEITEN) {
  test(`Die Adresse lässt sich kopieren (${pfad})`, async ({ page }) => {
    const fehler = [];
    page.on('pageerror', (e) => fehler.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
    // Firefox und WebKit erlauben die Zwischenablage im Test nicht: mitschreiben, was die Seite kopiert
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.kopiert = text; } } });
    });
    await page.route((url) => url.pathname === pfad, async (route) => {
      const antwort = await route.fetch();
      await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
    });
    await page.goto(pfad);
    const knopf = page.locator(`[data-kopieren="${id}"]`);
    await knopf.click();
    await expect(knopf).toContainText(kopiert);
    expect(await page.evaluate(() => window.kopiert)).toBe(adresse);
    expect(fehler).toEqual([]);
  });
}
