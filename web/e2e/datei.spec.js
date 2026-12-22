// PDF lesen im Browser: pdf.js samt Worker läuft unter der echten CSP, nichts wird hochgeladen.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];

/** Kleines PDF mit einer Seite, je Eintrag eine Zeile. Nur ASCII ohne Klammern. */
function pdf(zeilen) {
  const inhalt = `BT /F1 12 Tf 50 750 Td 16 TL ${zeilen.map((z) => `(${z}) Tj T*`).join(' ')} ET`;
  const objekte = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let datei = '%PDF-1.4\n';
  const stellen = objekte.map((o, i) => {
    const stelle = datei.length;
    datei += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return `${String(stelle).padStart(10, '0')} 00000 n \n`;
  });
  const xref = datei.length;
  datei += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${stellen.join('')}trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(datei, 'latin1');
}
const waehlen = (page, buffer) => page.locator('#datei').setInputFiles({ name: 'probe.pdf', mimeType: 'application/pdf', buffer });

test.beforeEach(async ({ page }) => {
  await page.route((url) => url.pathname === '/de', async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
  await page.goto('/de');
});

test('PDF wird gelesen und geprüft, getrennte Wörter hängen wieder zusammen', async ({ page }) => {
  const fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
  await waehlen(page, pdf([
    'Der Laden an der Ecke hat seit gestern wieder offen.',
    'Im Fenster liegen drei Romane und ein Koch-',
    'buch, daneben steht eine Lampe aus Messing.',
    'Wer mag, setzt sich kurz auf die Bank und liest ein paar Seiten.',
  ]));
  await expect(page.locator('#ergebnis')).toBeVisible();
  await expect(page.locator('#eingabe')).toHaveValue(/wieder offen\.\nIm Fenster .+ ein Kochbuch, daneben/);
  await expect(page.locator('#ergebnis-wert')).toHaveText(/^\d+$/);
  expect(fehler).toEqual([]);
});

test('Kaputtes PDF und PDF ohne Text geben eine Meldung', async ({ page }) => {
  await waehlen(page, Buffer.from('kein PDF'));
  await expect(page.locator('#meldung')).toContainText('ließ sich nicht lesen');
  await waehlen(page, pdf([]));
  await expect(page.locator('#meldung')).toContainText('enthält nur Bilder');
});
