// Kontakt in der Kopfzeile: ohne Scrollen sichtbar, gut zu treffen, und die Kopfzeile bleibt bei jeder Breite einzeilig.
import { test, expect } from '@playwright/test';

const BREITEN = [320, 359, 360, 374, 375, 390, 412, 420, 421, 430, 560, 561, 720, 721, 768, 820, 860, 861, 960, 961, 1024, 1280];

for (const [pfad, name] of [['/de', 'Kontakt per E-Mail'], ['/', 'Contact by email']]) {
  test(`Kontakt steht in der Kopfzeile (${pfad})`, async ({ page }) => {
    await page.goto(pfad);
    const link = page.locator('.kopf').getByRole('link', { name });
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', 'mailto:me@artursopelnik.de');

    await page.evaluate(() => document.fonts.ready);
    for (const width of BREITEN) {
      await page.setViewportSize({ width, height: 800 });
      const m = await page.evaluate(() => {
        const kasten = (e) => e.getBoundingClientRect();
        const teile = [...document.querySelectorAll('.kopf .marke, .kopf .nav a, .kopf .menue-knopf, .kopf .kopf-knopf')].map(kasten).filter((b) => b.width > 0);
        const mitte = (b) => b.top + b.height / 2;
        const k = kasten(document.querySelector('.kopf .kontakt'));
        return {
          ueberstand: document.documentElement.scrollWidth - window.innerWidth,
          rechts: Math.max(...teile.map((b) => b.right)),
          versatz: Math.max(...teile.map((b) => Math.abs(mitte(b) - mitte(teile[0])))),
          ueberlappung: Math.max(...teile.slice(1).map((b, i) => teile[i].right - b.left)),
          breite: k.width,
          hoehe: k.height,
        };
      });
      const bei = `Breite ${width}: ${JSON.stringify(m)}`;
      expect.soft(m.ueberstand, bei).toBeLessThanOrEqual(0);
      expect.soft(m.rechts, bei).toBeLessThanOrEqual(width - 15);
      expect.soft(m.versatz, bei).toBeLessThan(6);
      expect.soft(m.ueberlappung, bei).toBeLessThanOrEqual(0.5);
      expect.soft(m.hoehe, bei).toBeGreaterThanOrEqual(40);
      if (width <= 960) expect.soft(m.breite, bei).toBeGreaterThanOrEqual(44);
    }
  });
}
