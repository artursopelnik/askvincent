// Menü am Handy und Fuß: Preise, Kontakt und die übrigen Seiten sind auf jeder Seite erreichbar.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const SPRACHEN = {
  de: { start: '/de', unterseite: '/de/warum-vincent', menue: 'Menü', punkte: ['So geht es', 'Warum Vincent', 'Preise', 'Code auf GitHub', 'Kontakt', 'English version'], preise: 'Preise', fuss: { Preise: '/de#preise', 'Für Teams': '/de/fuer-teams', 'Für Buchhandel': '/de/fuer-buchhandel', Kontakt: '/de/kontakt' } },
  en: { start: '/', unterseite: '/why-vincent', menue: 'Menu', punkte: ['How it works', 'Why Vincent', 'Pricing', 'Code on GitHub', 'Contact', 'Deutsche Version'], preise: 'Pricing', fuss: { Pricing: '/#preise', 'For teams': '/for-teams', 'For booksellers': '/for-booksellers', Contact: '/contact' } },
};

test.beforeEach(async ({ page }) => {
  await page.route((url) => Object.values(SPRACHEN).some((s) => [s.start, s.unterseite].includes(url.pathname)), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});

for (const [lang, s] of Object.entries(SPRACHEN)) {
  for (const pfad of [s.start, s.unterseite]) {
    test(`Menü am Handy öffnet, schließt und führt zu den Preisen (${pfad})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 780 });
      await page.goto(pfad);
      const knopf = page.getByRole('button', { name: s.menue, exact: true });
      const menue = page.locator('#kopf-menue');
      await expect(knopf).toHaveAttribute('aria-expanded', 'false');
      await expect(menue).toBeHidden();

      const lage = () => page.locator('main h1, #inhalt h1').first().evaluate((e) => e.getBoundingClientRect().top);
      const vorher = await lage();
      await knopf.click();
      await expect(knopf).toHaveAttribute('aria-expanded', 'true');
      await expect(menue.getByRole('link')).toHaveText(s.punkte);
      expect(await lage()).toBe(vorher);
      for (const a of await menue.getByRole('link').all()) expect((await a.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await page.screenshot({ path: test.info().outputPath('menue.png') });

      await page.keyboard.press('Escape');
      await expect(menue).toBeHidden();
      await expect(knopf).toBeFocused();

      await knopf.click();
      await page.mouse.click(195, 740);
      await expect(menue).toBeHidden();

      await knopf.click();
      await menue.getByRole('link', { name: s.preise }).click();
      await expect(page).toHaveURL(new RegExp(`${s.start === '/' ? '/' : s.start}#preise$`));
      await expect(page.locator('#kopf-menue')).toBeHidden();
      await expect(page.locator('#preise')).toBeInViewport();
    });

    test(`Der Fuß führt zu Preisen, Teams, Buchhandel und Kontakt (${pfad})`, async ({ page }) => {
      await page.goto(pfad);
      for (const [name, ziel] of Object.entries(s.fuss)) await expect(page.locator('footer').getByRole('link', { name, exact: true })).toHaveAttribute('href', pfad !== s.start ? ziel : ziel.replace(/^[^#]*(?=#)/, ''));
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test(`Bei niedrigem Bildschirm lässt sich das Menü scrollen, am Computer gibt es keins (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 300 });
    await page.goto(s.start);
    await page.getByRole('button', { name: s.menue, exact: true }).click();
    const letzter = page.locator('#kopf-menue a').last();
    await letzter.scrollIntoViewIfNeeded();
    await expect(letzter).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator('#kopf-menue')).toBeHidden();
    await expect(page.locator('#kopf-menue-knopf')).toBeHidden();
  });
}

test('Am Handy steht das Menü ganz rechts, die Startseite zeigt GitHub statt „Text prüfen“', async ({ page }) => {
  for (const width of [320, 390, 720]) {
    await page.setViewportSize({ width, height: 780 });
    for (const [pfad, start] of [['/de', true], ['/de/warum-vincent', false]]) {
      await page.goto(pfad);
      const kopf = page.locator('.kopf');
      const git = kopf.getByRole('link', { name: 'Code auf GitHub', exact: true });
      const pruefen = page.locator('#kopf-pruefen');
      if (start) {
        await expect(git).toBeVisible();
        const b = await git.boundingBox();
        expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
        await expect(pruefen).toBeHidden();
      } else {
        await expect(git).toHaveCount(0);
        await expect(pruefen).toBeVisible();
      }
      const rechts = await kopf.locator('a, button').evaluateAll((alle) => alle.filter((e) => e.getBoundingClientRect().width > 0).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0].id);
      expect(rechts, `${pfad} bei ${width}`).toBe('kopf-menue-knopf');
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/de');
  await expect(page.locator('#kopf-pruefen')).toBeVisible();
  await expect(page.locator('.gh-zeichen')).toBeHidden();
});
