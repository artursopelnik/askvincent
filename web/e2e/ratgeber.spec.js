// Ratgeberseiten: Prüffeld übergibt den Text an die Startseite, ohne ihn an den Server zu schicken. Läuft unter der echten CSP.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const SEITEN = ['/de/gedankenstriche-chatgpt', '/de/typische-ki-formulierungen'];
const TEXT = 'Der Laden ist klein – aber er hat alles, was man für einen Garten braucht. In der heutigen schnelllebigen Zeit ist das selten, und deshalb kommen die Leute auch aus den Dörfern ringsum hierher.';
const fehler = [];

test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await page.route((url) => ['/de', ...SEITEN].includes(url.pathname), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});
test.afterEach(() => { expect(fehler).toEqual([]); });

for (const pfad of SEITEN) {
  test(`Prüffeld führt zum Ergebnis, der Text bleibt im Browser (${pfad})`, async ({ page }) => {
    const anfragen = [];
    page.on('request', (r) => anfragen.push(decodeURIComponent(`${new URL(r.url()).pathname}${new URL(r.url()).search}`) + (r.postData() ?? '')));
    await page.goto(pfad);
    const feld = page.getByLabel('Dein Text');
    const knopf = page.locator('.pruefeld button');

    await feld.fill('Viel zu kurz.');
    await knopf.click();
    await expect(page.locator('#pruefeld-meldung')).toContainText('mindestens 25 Wörter');
    await expect(feld).toBeFocused();
    expect(new URL(page.url()).pathname).toBe(pfad);

    await feld.fill(TEXT);
    await knopf.click();
    await expect(page.locator('#ergebnis')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/de');
    await expect(page.locator('#eingabe')).toHaveValue(TEXT);
    await expect(page.locator('#ergebnis-liste')).toContainText('Gedankenstriche im Fließtext');
    expect(anfragen.filter((a) => a.includes('Laden ist klein'))).toEqual([]);
  });

  test(`Kein seitliches Scrollen, jeder Link auf eine Regel trifft (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const ziele = await page.locator('a[href*="/de/regeln#"]').evaluateAll((l) => l.map((a) => a.getAttribute('href').split('#')[1]));
    await page.goto('/de/regeln');
    for (const id of ziele) await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    for (const s of SEITEN) await expect(page.locator(`main a[href="${s}"]`)).toHaveCount(1);
  });
}
