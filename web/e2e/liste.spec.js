// Viele Texte auf einmal: Beispielliste, eigene CSV, mehrere Dateien und Export, unter der echten CSP.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const csp = readFileSync(new URL('../security-headers.inc', import.meta.url), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const GUT = 'Die Tasse ist aus Steinzeug und fasst 300 ml. Durch den Henkel passen drei Finger, der Boden ist unglasiert und steht auch auf einem nassen Tisch fest. Sie darf in die Spülmaschine.';
const SCHLECHT = 'In der heutigen schnelllebigen Welt ist ein zuverlässiger Begleiter wichtiger denn je. Unser Rucksack ist mehr als nur ein Rucksack. Er bietet nahtlosen Komfort für Alltag und Abenteuer.';
const datei = (name, inhalt) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.isBuffer(inhalt) ? inhalt : Buffer.from(inhalt) });
const waehlen = (page, ...dateien) => page.locator('#liste-dateien').setInputFiles(dateien);
const zeilen = (page) => page.locator('#liste-zeilen tr');

let fehler;
test.beforeEach(async ({ page }) => {
  fehler = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  await page.route((url) => /^\/(de\/(fuer-buchhandel|produkttexte-pruefen)|for-booksellers)$/.test(url.pathname), async (route) => {
    const antwort = await route.fetch();
    await route.fulfill({ response: antwort, headers: { ...antwort.headers(), 'content-security-policy': csp } });
  });
});
test.afterEach(() => expect(fehler).toEqual([]));

for (const [pfad, name, kurz, summe] of [
  ['/de/fuer-buchhandel', 'Wo das Meer beginnt', 'weniger als 25 Wörter', '5 Texte geprüft'],
  ['/de/produkttexte-pruefen', 'Rucksack Nordkap', 'weniger als 25 Wörter', '5 Texte geprüft'],
  ['/for-booksellers', 'Where the Sea Begins', 'fewer than 25 words', '5 texts checked'],
]) {
  test(`Beispielliste auf ${pfad}: schlechteste zuerst, nichts läuft über`, async ({ page }) => {
    await page.goto(pfad);
    await page.locator('#liste-beispiel').click();
    await expect(page.locator('#liste-titel')).toBeFocused();
    await expect(page.locator('#liste-summe')).toContainText(summe);
    await expect(zeilen(page)).toHaveCount(6);
    await expect(zeilen(page).first()).toContainText(name);
    await expect(zeilen(page).last()).toContainText(kurz);
    const werte = (await page.locator('#liste-zeilen .score strong').allTextContents()).map(Number);
    expect(werte).toEqual([...werte].sort((a, b) => a - b));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test('Eigene CSV aus Excel: Spalte wählen, HTML fällt weg, Klick öffnet den Text mit demselben Score', async ({ page, context }) => {
  await page.goto('/de/produkttexte-pruefen');
  const csv = `Artikel;Kurz;Text\r\n1;"${GUT}";"<p>${SCHLECHT}</p><script>window.boese = 1</script><img src=x onerror='window.boese = 1'>"\r\n2;"${GUT}";"${GUT}"\r\n3;x;\r\n`;
  await waehlen(page, datei('Export.CSV', Buffer.from(csv, 'latin1')));
  await expect(page.locator('#liste-datei-name')).toHaveText('Export.CSV, 3 Zeilen');
  await page.locator('#liste-text').selectOption({ label: 'Text' });
  await page.locator('#liste-kennung').selectOption({ label: 'Keine, Zeilennummer nehmen' });
  await expect(page.locator('#liste-vorschau')).toContainText('In der heutigen schnelllebigen Welt ist ein zuverlässiger');
  await page.locator('#liste-spalten button[type=submit]').click();
  await expect(page.locator('#liste-summe')).toContainText('1 Zeile ohne Text übersprungen');
  await expect(zeilen(page)).toHaveCount(2);
  await expect(zeilen(page).first()).toContainText('Zeile 2');
  expect(await page.evaluate(() => window.boese)).toBeUndefined();
  const score = await zeilen(page).first().locator('.score strong').textContent();
  const neu = context.waitForEvent('page');
  await zeilen(page).first().getByRole('link').click();
  const pruefung = await neu;
  await expect(pruefung.locator('#ergebnis-wert')).toHaveText(score);
  await expect(pruefung.locator('#eingabe')).toHaveValue(SCHLECHT);
});

test('Mehrere Dateien: jede eine Zeile, unlesbare mit Grund, CSV nur allein', async ({ page }) => {
  await page.goto('/de/fuer-buchhandel');
  await waehlen(page, datei('gut.txt', GUT), datei('schlecht.txt', SCHLECHT), datei('liste.xlsx', 'x'));
  await expect(zeilen(page)).toHaveCount(3);
  await expect(zeilen(page).first()).toContainText('schlecht.txt');
  await expect(zeilen(page).last()).toContainText('als CSV speichern');
  await waehlen(page, datei('a.csv', 'Text'), datei('gut.txt', GUT));
  await expect(page.locator('#liste-meldung')).toContainText('CSV-Datei allein');
  await expect(page.locator('#liste-ergebnis')).toBeHidden();
});

test('Dateien ablegen geht auch', async ({ page }) => {
  await page.goto('/de/fuer-buchhandel');
  await page.evaluate((text) => {
    const d = new DataTransfer();
    d.items.add(new File([text], 'abgelegt.txt', { type: 'text/plain' }));
    document.getElementById('liste-ablage').dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }));
  }, GUT);
  await expect(zeilen(page)).toHaveCount(1);
  await expect(zeilen(page).first()).toContainText('abgelegt.txt');
});

test('Lange Liste: 100 Zeilen auf einmal, der Export enthält alle', async ({ page }) => {
  await page.goto('/de/produkttexte-pruefen');
  await waehlen(page, datei('viele.csv', `Name;Text\n${Array.from({ length: 250 }, (_, i) => `=Artikel ${i};"${GUT}"`).join('\n')}`));
  await page.locator('#liste-spalten button[type=submit]').click();
  await expect(zeilen(page)).toHaveCount(100);
  await page.locator('#liste-mehr').click();
  await expect(zeilen(page)).toHaveCount(200);
  await expect(zeilen(page).nth(100).getByRole('link')).toBeFocused();
  const laden = page.waitForEvent('download');
  await page.locator('#liste-export').click();
  const download = await laden;
  expect(download.suggestedFilename()).toBe('vincent-ergebnis.csv');
  const inhalt = readFileSync(await download.path(), 'utf8');
  expect(inhalt.startsWith('\uFEFFKennung;Score;Einstufung;')).toBe(true);
  expect(inhalt.trim().split('\r\n')).toHaveLength(251);
  expect(inhalt).toContain("'=Artikel 0;100;Einzigartig;0;");
});
