// Der gemalte Vincent am Prüffeld: Kein Text stößt an ihn, das Feld bleibt am Handy ohne Scrollen sichtbar (Artur, 27.12.2026).
import { test, expect } from '@playwright/test';

const FLOSKELN = 'In der heutigen schnelllebigen Welt ist es wichtig zu beachten, dass Kommunikation eine zentrale Rolle spielt. Unsere maßgeschneiderten Lösungen heben Ihr Unternehmen auf das nächste Level. Darüber hinaus bieten wir nicht nur Beratung, sondern auch Leidenschaft, Innovation und Vertrauen. Tauchen Sie ein in eine Welt voller Möglichkeiten und entfesseln Sie Ihr volles Potenzial.';

for (const pfad of ['/', '/de']) {
  test(`Text und Vincent berühren sich bei keiner Breite (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 344, 360, 390, 430, 540, 760, 761, 820, 1000, 1100, 1101, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      const m = await page.evaluate(() => {
        const vincent = [...document.querySelectorAll('.vincent-bild, .sagt')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        const stoesst = [];
        for (const e of document.querySelectorAll('.hero h1, .hero .lead, .hero .vorteile li, .hero .tabs')) {
          const g = document.createRange();
          g.selectNodeContents(e);
          const teile = e.matches('li, .tabs') ? [e.getBoundingClientRect()] : [...g.getClientRects()];
          if (teile.some((t) => vincent.some((v) => Math.max(v.left - t.right, t.left - v.right, v.top - t.bottom, t.top - v.bottom) < 4))) stoesst.push(e.className || e.tagName);
        }
        return { stoesst, quer: document.documentElement.scrollWidth - innerWidth, knopf: document.querySelector('#form-text .knopf-gelb').getBoundingClientRect().bottom };
      });
      expect.soft(m.stoesst, `Breite ${width}`).toEqual([]);
      expect.soft(m.quer, `Breite ${width}`).toBeLessThanOrEqual(0);
      expect.soft(m.knopf, `Breite ${width}`).toBeLessThan(width <= 760 ? 680 : 740);
    }
  });
}

test('Vincent zeigt das Urteil und schaut beim Tippen wieder neutral', async ({ page }) => {
  await page.goto('/de');
  await page.fill('#eingabe', FLOSKELN);
  await page.click('#form-text .knopf-gelb');
  await expect(page.locator('#ergebnis-vincent')).toHaveAttribute('src', '/gemalt/vincent-skeptisch.webp');
  await expect(page.locator('#hero-vincent')).toHaveAttribute('data-stimmung', 'skeptisch');
  await page.fill('#eingabe', 'Neu.');
  await expect(page.locator('#hero-vincent')).not.toHaveAttribute('data-stimmung');
  await expect(page.locator('#hero-vincent .vincent-bild')).toHaveAttribute('src', '/gemalt/vincent.webp');
});

for (const pfad of ['/', '/de']) {
  test(`Der Hut hält Abstand zur Kopfzeile (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 761, 1000, 1101, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const luft = await page.evaluate(() => document.querySelector('.vincent-bild').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom);
      expect.soft(luft, `Breite ${width}`).toBeGreaterThanOrEqual(16);
    }
  });

  test(`Reihenfolge und acht Bilder auf der Startseite (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    const ids = await page.$$eval('main > section[id]', (s) => s.map((e) => e.id));
    expect(ids.slice(-3)).toEqual(['lesezeichen', 'entwickler', 'fragen']);
    await expect(page.locator('.einsatz li')).toHaveCount(8);
    for (const src of await page.$$eval('.einsatz img', (b) => b.map((e) => e.getAttribute('src')))) expect((await page.request.get(src)).status(), src).toBe(200);
  });
}

for (const [pfad, siegel] of [['/de/fuer-buchhandel', 'Klingt menschlich by Vincent'], ['/for-booksellers', 'Sounds human by Vincent']]) {
  test(`Siegel: kurz, gemalter Vincent, Einzelheiten erst beim Antippen (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    const knopf = page.locator('details.vincent summary');
    await expect(knopf).toHaveCount(1);
    await expect(knopf).toHaveText(siegel);
    await expect(knopf.locator('img')).toHaveAttribute('src', '/gemalt/kopf.webp');
    await expect(page.locator('details.vincent p')).toBeHidden();
    await knopf.click();
    await expect(page.locator('details.vincent p')).toContainText('100');
  });
}
