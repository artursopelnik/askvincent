// Ergebnisansicht: vergleichen, Text kopieren, erneut prüfen, Ergebnis als Bild. Läuft unter der echten CSP.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const fehler = [];

test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await page.route((url) => ['/de', '/'].includes(url.pathname), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});
test.afterEach(() => { expect(fehler).toEqual([]); });

const score = async (page) => Number(await page.locator('#ergebnis-wert').textContent());
const nichtZuBreit = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const aufnahme = async (page, stelle, name) => {
  await page.locator(stelle).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
};
async function beispiel(page, pfad = '/de') {
  await page.goto(pfad);
  await page.locator('#beispiel-laden').click();
  await page.locator('#form-text button[type=submit]').click();
  await expect(page.locator('#ergebnis')).toBeVisible();
}

for (const pfad of ['/de', '/']) {
  test(`Umschreiben zeigt die Änderungen, der neue Text lässt sich kopieren (${pfad})`, async ({ page, browserName }) => {
    await beispiel(page, pfad);
    await expect(page.locator('#unterschied')).toBeHidden();
    const start = await score(page);
    await page.locator('#komplett').click();
    expect(await score(page)).toBeGreaterThan(start);
    await expect(page.locator('#unterschied-anteil')).toHaveText(/^\d+ ?% .+ \d+ \S+\.$/);
    await expect(page.locator('#unterschied-text del').first()).toBeVisible();
    await expect(page.locator('#unterschied-text ins').first()).toBeVisible();
    await nichtZuBreit(page);
    await aufnahme(page, '#unterschied', 'aenderungen');
    await page.locator('#neu-kopieren').click();
    await expect(page.locator('#aktion-status')).not.toBeEmpty();
    if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.locator('#eingabe').inputValue());
  });
}

test('Erneut prüfen vergleicht mit dem Score davor, auch wenn er sinkt', async ({ page }) => {
  await beispiel(page);
  await page.locator('#komplett').click();
  const alt = await score(page);
  const text = await page.locator('#eingabe').inputValue();
  const knopf = page.getByRole('button', { name: 'Erneut prüfen' });
  await page.locator('#bearbeiten').click();
  await expect(page.locator('#bearbeiten-text')).toHaveValue(text);
  await nichtZuBreit(page);
  await aufnahme(page, '#bearbeiten-feld', 'bearbeiten');

  await knopf.click();
  await expect(page.locator('#aktion-status')).toContainText('noch derselbe');
  await page.locator('#bearbeiten-text').fill('Viel zu kurz.');
  await knopf.click();
  await expect(page.locator('#aktion-status')).toContainText('mindestens 25 Wörter');

  const neu = `${text} Letztendlich ist es eine Reise zu sich selbst, die noch lange nachhallt.`;
  await page.locator('#bearbeiten-text').fill(neu);
  await knopf.click();
  const jetzt = await score(page);
  expect(jetzt).toBeLessThan(alt);
  await expect(page.locator('#vergleich')).toContainText(`vorher ${alt}, jetzt ${jetzt}`);
  await expect(page.locator('.sprung.gesunken')).toBeVisible();
  await expect(page.locator('#bearbeiten-feld')).toBeHidden();
  await aufnahme(page, '#vergleich', 'erneut');

  // HTML im Text bleibt Text, der Gedankenstrich ist eine sichere Stelle
  const mitHtml = `${neu} <b>x</b> Das Haus – es bleibt.`;
  await page.locator('#bearbeiten').click();
  await page.locator('#bearbeiten-text').fill(mitHtml);
  await knopf.click();
  await expect(page.locator('#unterschied-text')).toContainText('<b>x</b>');
  await expect(page.locator('#unterschied-text b')).toHaveCount(0);

  await page.locator('#umschreiben').click();
  await expect(page.locator('#vergleich')).toContainText('nur die sicheren Stellen');
  await page.locator('#zurueck').click();
  await expect(page.locator('#eingabe')).toHaveValue(mitHtml);
  await expect(page.locator('#unterschied')).toBeHidden();
});

test('Einzelne Stelle im Beispiel zeigt ihre Änderung', async ({ page }) => {
  await beispiel(page);
  await page.locator('#ergebnis-text a.stelle[data-regel] mark').first().click();
  await expect(page.locator('#unterschied-anteil')).toContainText('Stelle');
  await expect(page.locator('#ergebnis-text .magie').first()).toBeFocused();
});

test('Ergebnis als Bild: kopiert oder heruntergeladen, 1200 x 630', async ({ page, browserName }) => {
  await beispiel(page);
  await aufnahme(page, '#ergebnis-titel', 'ergebnis');
  await page.locator('#bild').click();
  await expect(page.locator('#bild-status')).toHaveText(browserName === 'chromium' ? /^Bild kopiert/ : /^Bild kopiert|heruntergeladen/);
  await nichtZuBreit(page);
  if (browserName !== 'chromium') return;
  const { base64, breite, hoehe } = await page.evaluate(async () => {
    const [eintrag] = await navigator.clipboard.read();
    const blob = await eintrag.getType('image/png');
    const { width, height } = await createImageBitmap(blob);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { base64: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')), breite: width, hoehe: height };
  });
  expect([breite, hoehe]).toEqual([1200, 630]);
  await test.info().attach('bild', { body: Buffer.from(base64, 'base64'), contentType: 'image/png' });
});

test('Ohne Zwischenablage wird das Bild heruntergeladen', async ({ page }) => {
  await page.addInitScript(() => { delete window.ClipboardItem; });
  await beispiel(page);
  const datei = page.waitForEvent('download');
  await page.locator('#bild').click();
  expect((await datei).suggestedFilename()).toMatch(/^vincent-score-\d+\.png$/);
  await (await datei).saveAs(test.info().outputPath('bild.png'));
  await expect(page.locator('#bild-status')).toContainText('heruntergeladen');
});

test('Englische Website auf der deutschen Seite: beide Fassungen mit denselben Regeln', async ({ page }) => {
  const text = 'In a world where nothing feels certain, she must decide\u2014a decision that changes everything. Ultimately, it is a journey of self-discovery that lingers. She delves into the secrets of her family and the town.';
  await page.route('**/api/seite?*', (route) => route.fulfill({ json: { url: 'https://example.com', titel: 'Example', sprache: 'en', teile: [{ art: 'haupttext', text }] } }));
  await beispiel(page);
  await page.locator('#komplett').click();
  await page.locator('#tab-url').click();
  await page.locator('#url').fill('https://example.com');
  await page.locator('#form-url button').click();
  await expect(page.locator('#ergebnis-quelle')).toContainText('Example');
  // Der Vergleich zum Text davor gehört nicht zur Website
  await expect(page.locator('#vergleich')).toBeEmpty();
  await expect(page.locator('#unterschied')).toBeHidden();
  const alt = await score(page);
  await page.locator('#bearbeiten').click();
  await page.locator('#bearbeiten-text').fill(`${text} She stays.`);
  await page.locator('#bearbeiten-feld button').click();
  expect(Math.abs(await score(page) - alt)).toBeLessThan(10);
});

test('Deutscher Beitrag auf der englischen Seite: deutsche Regeln, auch wenn die Website lang="en" meldet', async ({ page }) => {
  const text = 'In einer Welt, in der nichts mehr sicher scheint, muss Lena eine Entscheidung treffen – eine Entscheidung, die alles verändern wird. Letztendlich ist es eine Reise zu sich selbst, die noch lange nachhallt.';
  await page.route('**/api/seite?*', (r) => r.fulfill({ json: { url: 'https://example.org/blog', titel: 'Blog', sprache: 'en', teile: [{ art: 'haupttext', text }] } }));
  await page.goto('/');
  await page.locator('#eingabe').fill(text);
  await page.locator('#form-text button[type=submit]').click();
  await expect(page.locator('#ergebnis')).toContainText('The text is in German, so Vincent checks it with the German rules.');
  const wert = await score(page);
  await page.goto('/');
  await page.locator('#eingabe').fill('https://example.org/blog');
  await page.locator('#form-text button[type=submit]').click();
  await expect(page.locator('#ergebnis')).toContainText('The page is in German, so Vincent checks it with the German rules.');
  expect(await score(page)).toBe(wert);
});

test('Stelle für Stelle antippen: der Vergleich zeigt den Weg vom Anfang bis 100', async ({ page }) => {
  await beispiel(page);
  const stellen = page.locator('#ergebnis-text a.stelle[data-regel] mark');
  const wert = async (wort) => Number((await page.locator('.sprung').getAttribute('aria-label')).match(new RegExp(`${wort} (\\d+)`))[1]);
  await stellen.first().click();
  const anfang = await wert('Vorher');
  expect(anfang).toBeLessThan(70);
  for (let i = 0; i < 10 && (await stellen.count()) > 0; i++) await stellen.first().click();
  await expect(stellen).toHaveCount(0);
  // Vorher bleibt der Score vom Anfang, nicht der vom vorletzten Schritt
  expect(await wert('Vorher')).toBe(anfang);
  expect(await wert('Nachher')).toBe(100);
  // Rückgängig nimmt nur die letzte Stelle zurück
  await page.locator('#zurueck').click();
  await expect(page.locator('#ergebnis-text a.stelle')).toHaveCount(1);
});
