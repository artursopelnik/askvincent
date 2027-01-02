import { test, expect } from '@playwright/test';

test.describe('Pinselstrich bei den Beispielen', () => {
  test('malt jeden Nachher-Satz und lässt den Text im Dokument', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/de');
    await page.locator('.vorschau').scrollIntoViewIfNeeded();
    const karten = page.locator('.vorschau li');
    for (let i = 0; i < 3; i++) {
      await karten.nth(i).scrollIntoViewIfNeeded();
      await expect(karten.nth(i)).toHaveClass(/gemalt/, { timeout: 5000 });
      await expect(karten.nth(i).locator('.neu')).toContainText('Nachher');
    }
    await page.waitForTimeout(2200);
    // Hinter dem Text darf keine Lücke in der Farbe sein
    const luecken = await page.evaluate(() => [...document.querySelectorAll('.vorschau canvas')].map((c) => {
      const b = c.width; const h = c.height;
      const d = c.getContext('2d').getImageData(Math.round(b * 0.09), 2, Math.round(b * 0.8), h - 4).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) n++;
      return n;
    }));
    expect(luecken).toEqual([0, 0, 0]);
  });

  test('zeigt bei reduzierter Bewegung alles sofort', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/de');
    await expect(page.locator('.vorschau canvas')).toHaveCount(0);
    await expect(page.locator('.vorschau .neu').first()).toBeVisible();
    await expect(page.locator('.vorschau .neu').first()).toHaveCSS('opacity', '1');
  });
});
