// Vergleichstabelle auf „Warum Vincent“: Am Handy sind alle vier Werkzeuge ohne seitliches Wischen zu sehen.
import { test, expect } from '@playwright/test';

for (const [pfad, spalten] of [['/de/warum-vincent', ['Vincent', 'KI-Detektor', 'Humanizer', 'Chat-KI fragen']], ['/why-vincent', ['Vincent', 'AI detector', 'Humanizer', 'Asking a chat AI']]]) {
  test(`Vergleich zeigt alle Werkzeuge bei jeder Breite (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    await page.evaluate(() => document.fonts.ready);
    const tabelle = page.locator('.tabelle');
    // Für Vorleseprogramme bleibt es eine Tabelle, auch wenn sie am Handy anders aussieht
    await expect(tabelle.getByRole('row')).toHaveCount(8);
    await expect(tabelle.getByRole('columnheader')).toHaveCount(5);
    for (const width of [320, 390, 600, 760, 761, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      const m = await tabelle.evaluate((t) => ({
        wischen: t.scrollWidth - t.clientWidth,
        seite: document.documentElement.scrollWidth - window.innerWidth,
        abgeschnitten: [...t.querySelectorAll('td')].filter((z) => { const k = z.getBoundingClientRect(); const r = t.getBoundingClientRect(); return k.left < r.left - 1 || k.right > r.right + 1 || z.scrollWidth > z.clientWidth + 1; }).length,
      }));
      expect.soft(m, `Breite ${width}`).toEqual({ wischen: 0, seite: expect.any(Number), abgeschnitten: 0 });
      expect.soft(m.seite, `Breite ${width}`).toBeLessThanOrEqual(0);
      const namen = tabelle.locator('tbody tr').first().locator('.wer');
      if (width <= 760) { await expect(namen).toHaveText(spalten); for (const n of await namen.all()) await expect(n).toBeVisible(); }
      else await expect(namen.first()).toBeHidden();
    }
  });
}
