// Kopf des Ergebnisses nach einer Website-Prüfung: Score, Skala mit Markierung, Karten je Teil. Läuft unter der echten CSP.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const fehler = [];

const SEITEN = {
  '/de': {
    urteil: 'Viele Floskeln', marke: 'zählt', hinweis: 'Der schwächste Teil zählt.',
    daten: {
      url: 'https://www.beispiel.de/', titel: 'Lena kehrt heim: Ein Roman von der Küste | Beispielverlag', sprache: 'de',
      teile: [
        { art: 'klappentext', text: 'Lena muss sich entscheiden. Sie kehrt in das Küstendorf ihrer Kindheit zurück und findet im Haus der Großmutter einen Stapel Briefe. Letztendlich ist es eine Geschichte über zwei Schwestern, die sich dreißig Jahre lang nicht geschrieben haben und an einem Abend im Hafen wieder miteinander reden.' },
        { art: 'haupttext', text: 'In einer Welt, in der nichts mehr sicher scheint, muss Lena eine Entscheidung treffen – eine Entscheidung, die alles verändern wird. Als sie in das Küstendorf ihrer Kindheit zurückkehrt, taucht sie tief in die Geheimnisse ihrer Familie ein. Es geht nicht nur um die Vergangenheit, sondern auch um die Frage, wer sie wirklich ist. Das Ergebnis? Unvergesslich. Letztendlich ist es eine Reise zu sich selbst, die noch lange nachhallt.' },
        { art: 'beschreibung', text: 'Lena kehrt in das Küstendorf ihrer Kindheit zurück und findet im Haus der Großmutter einen Stapel Briefe, den niemand öffnen wollte.' },
      ],
    },
  },
  '/': {
    urteil: 'Lots of filler', marke: 'counts', hinweis: 'The weakest part counts.',
    daten: {
      url: 'https://www.example.com/', titel: 'Lena Comes Home: A Novel from the Coast', sprache: 'en',
      teile: [
        { art: 'haupttext', text: 'In a world where nothing feels certain, Lena must make a decision\u2014a decision that will change everything. When she returns to the coastal village of her childhood, she delves into the secrets of her family. The result? Unforgettable. Ultimately, it is a journey of self-discovery that lingers long after.' },
        { art: 'beschreibung', text: 'Lena returns to the coastal village of her childhood and finds a stack of letters in the house that nobody in the family wanted to open.' },
      ],
    },
  },
};

test.beforeEach(async ({ page }) => {
  fehler.length = 0;
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await page.route((url) => Object.keys(SEITEN).includes(url.pathname), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});
test.afterEach(() => { expect(fehler).toEqual([]); });

const aufnahme = async (page, name) => {
  await page.locator('#ergebnis').evaluate((e) => e.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
};

for (const [pfad, s] of Object.entries(SEITEN)) {
  test(`Website-Prüfung zeigt Score, Markierung und Karten je Teil (${pfad})`, async ({ page }) => {
    await page.route('**/api/seite?*', (route) => route.fulfill({ json: s.daten }));
    await page.goto(pfad);
    await page.locator('#tab-url').click();
    await page.locator('#url').fill(s.daten.url);
    await page.locator('#form-url button').click();
    await expect(page.locator('#ergebnis')).toBeVisible();
    await aufnahme(page, 'kopf');

    await expect(page.locator('#ergebnis-quelle')).toHaveText(s.daten.titel);
    await expect(page.locator('#ergebnis-titel')).toHaveText(s.urteil);
    await expect(page.locator('#ergebnis-titel')).toBeFocused();
    await expect(page.locator('#ergebnis-hinweis')).toContainText(s.hinweis);

    // Genau eine Karte zählt: die mit dem kleinsten Score. Sie ist auch gewählt.
    const karten = page.locator('#ergebnis-teile button');
    await expect(karten).toHaveCount(s.daten.teile.length);
    const werte = (await page.locator('.teil-wert').allTextContents()).map(Number);
    const zaehlt = page.locator('#ergebnis-teile button.zaehlt');
    await expect(zaehlt).toHaveCount(1);
    await expect(zaehlt).toContainText(s.marke);
    await expect(zaehlt).toHaveAttribute('aria-pressed', 'true');
    expect(Number(await zaehlt.locator('.teil-wert').textContent())).toBe(Math.min(...werte));
    await expect(page.locator('#ergebnis-wert')).toHaveText(String(Math.min(...werte)));

    // Die Markierung sitzt am Ende der Füllung und wandert mit dem gewählten Teil
    const mitte = () => page.locator('#ergebnis-skala .marke').evaluate((e) => {
      const m = e.getBoundingClientRect();
      const b = e.parentElement.getBoundingClientRect();
      return ((m.left + m.width / 2 - b.left) / b.width) * 100;
    });
    const vorher = await mitte();
    expect(vorher).toBeLessThan(50);
    await karten.last().click();
    await expect(page.locator('#ergebnis-wert')).toHaveText(String(werte.at(-1)));
    await expect(karten.last()).toHaveAttribute('aria-pressed', 'true');
    await expect(zaehlt).toHaveAttribute('aria-pressed', 'false');
    expect(await mitte()).toBeGreaterThan(75);
    await aufnahme(page, 'anderer-teil');

    // Nichts ragt heraus, keine Karte schneidet ihren Text ab
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const k of await karten.all()) expect(await k.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('Text-Prüfung nach einer Website: keine Karten, kein Hinweis auf Teile', async ({ page }) => {
  await page.route('**/api/seite?*', (route) => route.fulfill({ json: SEITEN['/de'].daten }));
  await page.goto('/de');
  await page.locator('#tab-url').click();
  await page.locator('#url').fill('https://www.beispiel.de/');
  await page.locator('#form-url button').click();
  await expect(page.locator('#ergebnis-teile')).toBeVisible();
  await page.locator('#tab-text').click();
  await page.locator('#beispiel-laden').click();
  await page.locator('#form-text button[type=submit]').click();
  await expect(page.locator('#ergebnis-teile')).toBeHidden();
  await expect(page.locator('#ergebnis-hinweis')).toBeEmpty();
  await aufnahme(page, 'text');
});
