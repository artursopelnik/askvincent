// Seite mit dem Prompt zum Kopieren: beide Knöpfe, Links und Breite. Läuft unter der echten CSP.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { prompts } from '../src/lib/prompt.js';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const SEITEN = {
  '/de/prompt-gegen-ki-floskeln': { lang: 'de', kopiert: 'Kopiert', kopieren: 'Kopieren', regeln: '/de/regeln', start: '/de', verbinden: '/de/verbinden' },
  '/prompt-to-avoid-ai-phrases': { lang: 'en', kopiert: 'Copied', kopieren: 'Copy', regeln: '/rules', start: '/', verbinden: '/connect' },
};
const fehler = [];

test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  // Firefox und WebKit erlauben die Zwischenablage im Test nicht: mitschreiben, was die Seite kopiert
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text) => { window.kopiert = text; } } });
  });
  await page.route((url) => [...Object.keys(SEITEN), '/de/verbinden', '/connect'].includes(url.pathname), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});
test.afterEach(() => { expect(fehler).toEqual([]); });

for (const [pfad, s] of Object.entries(SEITEN)) {
  test(`Beide Fassungen lassen sich genau so kopieren, wie sie erzeugt wurden (${pfad})`, async ({ page }) => {
    const soll = prompts(JSON.parse(readFileSync(new URL(`../src/lib/rules-${s.lang}.json`, import.meta.url), 'utf8')), s.lang);
    await page.goto(pfad);
    for (const [id, text] of [['prompt-kurz', soll.kurz], ['prompt-ausfuehrlich', soll.ausfuehrlich]]) {
      const knopf = page.locator(`[data-kopieren="${id}"]`);
      await knopf.click();
      await expect(knopf).toContainText(s.kopiert);
      await knopf.click();
      expect(await page.evaluate(() => window.kopiert)).toBe(text);
      await expect(knopf.locator('span').first()).toHaveText(s.kopieren, { timeout: 4000 });
    }
  });

  test(`Verlinkt in Fußzeile und Regelseite, führt zur Prüfung, kein seitliches Scrollen (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await expect(page.locator(`main a.knopf[href="${s.start}#pruefen"]`)).toHaveCount(1);
    for (const seite of [s.regeln, s.start]) {
      await page.goto(seite);
      await expect(page.locator(`footer a[href="${pfad}"]`)).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    }
    await page.goto(s.regeln);
    await expect(page.locator(`main a[href="${pfad}"]`)).toHaveCount(1);
  });

  test(`Kopieren auf der Seite zum Verbinden geht weiter (${s.verbinden})`, async ({ page }) => {
    await page.goto(s.verbinden);
    await page.locator('[data-kopieren="mcp-adresse"]').click();
    expect(await page.evaluate(() => window.kopiert)).toBe(await page.locator('#mcp-adresse').textContent());
  });
}
