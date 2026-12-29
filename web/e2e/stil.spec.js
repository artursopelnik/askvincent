// Dein Stil: Anrede und eigene Sätze landen im Auftrag und bleiben nur im Browser (Artur, 29.12.2026)
import { test, expect } from '@playwright/test';

// Vincent prüft erst ab 25 Wörtern
const TEXT = {
  '/de': 'Unsere maßgeschneiderten Lösungen sind von entscheidender Bedeutung für Ihre Küche. Seit 1998 haben wir 640 Küchen in Hanau eingebaut. Die Beratung dauert 90 Minuten und kostet 80 Euro. Bitte vereinbaren Sie vorab einen Termin.',
  '/': 'Our seamless service is of paramount importance for your kitchen. We have fitted 640 kitchens in Leeds since 1998. The survey takes 90 minutes and costs 80 pounds. Please arrange an appointment in advance.',
};
async function oeffnen(page, pfad) {
  await page.goto(pfad);
  await page.locator('#eingabe').fill(TEXT[pfad]);
  await page.locator('#form-text button[type=submit]').click();
  await page.locator('#komplett').click();
}
const auftrag = async (page) => new URL(await page.locator('#ki-claude').getAttribute('href')).searchParams.get('q');

test('Stil kommt in den Auftrag, bleibt nach dem Neuladen und lässt sich löschen', async ({ page }) => {
  await oeffnen(page, '/de');
  await expect(page.locator('#stil')).not.toHaveAttribute('open', '');
  const ohne = await auftrag(page);
  await page.locator('#stil summary').click();
  await page.getByLabel('immer du').check();
  await page.getByLabel('So klinge ich').fill('Komm einfach vorbei!');
  expect(await auftrag(page)).toContain('immer „du“');
  expect(await auftrag(page)).toContain('»Komm einfach vorbei!«');
  await oeffnen(page, '/de');
  await expect(page.locator('#stil-probe')).toHaveValue('Komm einfach vorbei!');
  expect(await auftrag(page)).toContain('immer „du“');
  await page.locator('#stil-probe').fill('');
  await page.getByLabel('wie im Text').check();
  expect(await auftrag(page)).toBe(ohne);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('Englische Seite hat nur das Feld für eigene Sätze', async ({ page }) => {
  await oeffnen(page, '/');
  await page.locator('#stil summary').click();
  await expect(page.locator('input[name="stil-anrede"]')).toHaveCount(0);
  await expect(page.getByLabel('This is how I sound')).toBeVisible();
});
