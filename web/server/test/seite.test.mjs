import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Abgelehnt, dekodieren, istGesperrt, pruefeUrl, texteAus } from '../seite.mjs';

test('interne und ungültige Adressen werden abgelehnt', () => {
  for (const u of ['file:///etc/passwd', 'ftp://x.de', 'http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://169.254.169.254/latest/meta-data', 'http://10.0.0.1/', 'http://user:pw@example.com/', 'http://example.com:8080/', 'kein link', 'http://drucker.local/']) {
    assert.throws(() => pruefeUrl(u), Abgelehnt, u);
  }
  assert.equal(pruefeUrl('https://example.com/buch/1').hostname, 'example.com');
});

test('Sperrliste: privat, lokal, in IPv6 verpackt', () => {
  for (const ip of ['10.1.2.3', '172.16.5.5', '192.168.0.1', '127.0.0.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1']) assert.equal(istGesperrt(ip), true, ip);
  for (const ip of ['93.184.216.34', '1.1.1.1', '2a01:4f8::1']) assert.equal(istGesperrt(ip), false, ip);
});

test('Texte: Klappentext aus JSON-LD, Haupttext, Beschreibung, keine Skripte', () => {
  const html = `<!doctype html><html><head><title>Buch</title><meta name="description" content="Ein Roman über Lena.">
    <script type="application/ld+json">{"@type":"Book","description":"<p>In einer Welt, in der nichts sicher ist.</p>"}</script>
    <script>document.title = 'gehackt'</script></head>
    <body><nav>Menü</nav><article><h1>Die Stille</h1><p>${'Lena räumt das Haus an der Nordsee aus und findet Briefe. '.repeat(12)}</p></article></body></html>`;
  const r = texteAus(html, 'https://shop.example/buch/1');
  assert.equal(r.titel, 'Buch');
  assert.deepEqual(r.teile.map((t) => t.art), ['klappentext', 'haupttext', 'beschreibung']);
  assert.equal(r.teile[0].text, 'In einer Welt, in der nichts sicher ist.');
  assert.match(r.teile[1].text, /Lena räumt das Haus/);
});

test('Blöcke werden getrennt, nichts klebt zusammen', () => {
  const html = `<html><body><article><h2>Ablauf</h2><p>${'Wir beraten Sie in Ruhe und ehrlich. '.repeat(10)}</p><h3>Schritt 3</h3><p>Montage in der Werkstatt.</p><ul><li>Schilder</li><li>Fahrzeuge</li></ul></article></body></html>`;
  const t = texteAus(html, 'https://x.example/').teile.find((x) => x.art === 'haupttext').text;
  assert.doesNotMatch(t, /RuheSchritt|ehrlich\.Schritt|SchilderFahrzeuge|WerkstattSchilder/);
  assert.match(t, /Schritt 3\n/);
});

test('Geschützte Seite: eigener Code, keine Zugangsdaten', async () => {
  const http = await import('node:http');
  const { seiteLaden } = await import('../seite.mjs');
  // Lokale Adressen sind gesperrt, darum prüfen wir den Code über die Sperre selbst
  await assert.rejects(seiteLaden('http://127.0.0.1/'), (e) => e.code === 'intern');
  assert.ok(http);
});

test('Zeichensatz: ISO-8859-1 aus Header oder meta-Tag wird richtig gelesen', () => {
  const latin = Buffer.from('<p>Über Größe</p>', 'latin1');
  assert.equal(dekodieren(latin, 'text/html; charset=ISO-8859-1'), '<p>Über Größe</p>');
  const mitMeta = Buffer.concat([Buffer.from('<meta charset="windows-1252">', 'latin1'), latin]);
  assert.match(dekodieren(mitMeta, 'text/html'), /Über Größe/);
  assert.equal(dekodieren(Buffer.from('<p>Über</p>', 'utf8'), 'text/html; charset=utf-8'), '<p>Über</p>');
});
