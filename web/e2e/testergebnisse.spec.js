// Offener Test: Die Seite zeigt die Werte aus testergebnis.json und ist von Warum und Grenzen aus erreichbar.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const ergebnis = JSON.parse(readFileSync(new URL('../src/data/testergebnis.json', import.meta.url), 'utf8'));
const SEITEN = {
  de: { pfad: '/de/testergebnisse', von: ['/de/warum-vincent', '/de/grenzen'], gegenstueck: '/test-results', andere: 'en' },
  en: { pfad: '/test-results', von: ['/why-vincent', '/limits'], gegenstueck: '/de/testergebnisse', andere: 'de' },
};

for (const [lang, s] of Object.entries(SEITEN)) {
  test(`${s.pfad}: Werte, Fehltreffer und Quellen stehen da, nichts läuft über den Rand`, async ({ page }) => {
    await page.goto(s.pfad);
    const werte = ['ki', 'nachrichten', 'literatur'].map((k) => ergebnis[lang].sorten[k].je1000.toLocaleString(lang, { minimumFractionDigits: 1 }));
    await expect(page.locator('.breit').first().locator('.wert')).toHaveText(werte);
    await expect(page.locator('.beispiele > li')).toHaveCount(3);
    await expect(page.locator('a[href$="/tree/main/offener-test"]')).toBeVisible();
    await expect(page.locator(`link[hreflang="${s.andere}"]`)).toHaveAttribute('href', `https://askvincent.app${s.gegenstueck}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
  for (const von of s.von) {
    test(`${von} verlinkt auf ${s.pfad}`, async ({ page }) => {
      await page.goto(von);
      await page.locator(`main a[href="${s.pfad}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${s.pfad}$`));
    });
  }
}
