// Ereignisse für Umami: richtige Namen, keine Inhalte, und ohne Umami bricht nichts. Umami ist hier immer eine Attrappe.
import { test, expect } from '@playwright/test';

const TEXT = 'Die Tasse ist aus Steinzeug und fasst 300 ml. Durch den Henkel passen drei Finger, der Boden ist unglasiert und steht auch auf einem nassen Tisch fest. Sie darf in die Spülmaschine.';
const SEITE = { url: 'https://www.beispiel.de/', titel: 'Tasse', sprache: 'de', teile: [{ art: 'haupttext', text: TEXT }] };

const attrappe = (page) => page.addInitScript(() => {
  window.gezaehlt = [];
  window.umami = { track: (...alles) => { window.gezaehlt.push(alles); } };
});
const gezaehlt = (page) => page.evaluate(() => window.gezaehlt);

let fehler;
test.beforeEach(async ({ page }) => {
  fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.route('https://umami.sotec.app/**', (route) => route.abort());
  // Weder Mailprogramm noch fremde Seite öffnen: Der Lauscher am Fenster kommt nach dem der Website
  await page.addInitScript(() => window.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }));
});
test.afterEach(() => expect(fehler).toEqual([]));

for (const pfad of ['/de/kontakt', '/contact', '/de/fuer-teams', '/for-teams', '/de/fuer-buchhandel', '/for-booksellers', '/de/impressum', '/de/datenschutz', '/privacy']) {
  test(`Jeder Mail-Link zählt als kontakt-mail (${pfad})`, async ({ page }) => {
    await attrappe(page);
    await page.goto(pfad);
    const links = page.locator('a[href^="mailto:"]');
    const anzahl = await links.count();
    expect(anzahl).toBeGreaterThan(0);
    for (let i = 0; i < anzahl; i++) await links.nth(i).click();
    expect(await gezaehlt(page)).toEqual(Array(anzahl).fill(['kontakt-mail']));
    await expect(page.locator('script[data-website-id]')).toHaveAttribute('data-domains', 'askvincent.app,www.askvincent.app');
  });
}

test('Telefon und WhatsApp zählen von selbst mit, andere Links nicht', async ({ page }) => {
  await attrappe(page);
  await page.goto('/de/kontakt');
  await page.evaluate(() => {
    for (const href of ['tel:+490000', 'https://wa.me/490000', 'https://api.whatsapp.com/send?phone=490000', '#wa']) {
      const a = document.createElement('a');
      a.href = href;
      a.innerHTML = '<span>Test</span>';
      document.body.append(a);
      a.firstChild.click();
    }
  });
  expect(await gezaehlt(page)).toEqual([['kontakt-telefon'], ['kontakt-whatsapp'], ['kontakt-whatsapp']]);
});

test('Eigener Text zählt nach dem Ergebnis, Beispiel und zu kurzer Text nicht', async ({ page }) => {
  await attrappe(page);
  await page.goto('/de');
  const pruefen = page.locator('#form-text button[type=submit]');
  await page.locator('#beispiel-laden').click();
  await pruefen.click();
  await expect(page.locator('#ergebnis')).toBeVisible();
  await page.locator('#eingabe').fill('Viel zu kurz.');
  await pruefen.click();
  await expect(page.locator('#meldung')).not.toBeEmpty();
  expect(await gezaehlt(page)).toEqual([]);
  await page.locator('#eingabe').fill(TEXT);
  await pruefen.click();
  await expect(page.locator('#ergebnis-text')).toContainText('Steinzeug');
  expect(await gezaehlt(page)).toEqual([['ziel-text-geprueft']]);
});

test('Website zählt nur, wenn die Prüfung geklappt hat', async ({ page }) => {
  await attrappe(page);
  await page.goto('/de');
  await page.locator('#tab-url').click();
  await page.locator('#url').fill('beispiel.de');
  const pruefen = page.locator('#form-url button[type=submit]');
  await page.route('**/api/seite?*', (route) => route.fulfill({ status: 502, json: { fehler: 'netz' } }));
  await pruefen.click();
  await expect(page.locator('#meldung')).not.toBeEmpty();
  await expect(pruefen).toBeEnabled();
  expect(await gezaehlt(page)).toEqual([]);
  await page.route('**/api/seite?*', (route) => route.fulfill({ json: SEITE }));
  await pruefen.click();
  await expect(page.locator('#ergebnis-text')).toContainText('Steinzeug');
  expect(await gezaehlt(page)).toEqual([['ziel-website-geprueft']]);
});

test('Ohne Umami läuft alles weiter', async ({ page }) => {
  await page.goto('/de/kontakt');
  await page.locator('a[href^="mailto:"]').first().click();
  await page.goto(`/de#text=${encodeURIComponent(TEXT)}`);
  await expect(page.locator('#ergebnis-text')).toContainText('Steinzeug');
  expect(await page.evaluate(() => typeof window.umami)).toBe('undefined');
});
