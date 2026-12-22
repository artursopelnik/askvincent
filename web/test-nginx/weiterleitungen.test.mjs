// Weiterleitungen und Sprachwahl der nginx-Konfiguration, gegen echtes nginx in Docker.
// Vorher: npm run build. Dann: npm run test:nginx
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('..', import.meta.url));
const BILD = 'nginx:1.30-alpine';
let id;
let port;

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();

before(async () => {
  id = docker('run', '-d', '--rm', '-p', '127.0.0.1::80',
    '-v', `${web}nginx.conf:/etc/nginx/conf.d/default.conf:ro`,
    '-v', `${web}security-headers.inc:/etc/nginx/conf.d/security-headers.inc:ro`,
    '-v', `${web}dist:/usr/share/nginx/html:ro`,
    BILD);
  port = Number(docker('port', id, '80/tcp').split('\n')[0].split(':').pop());
  for (let i = 0; i < 50; i++) {
    try { await hole('http://localhost/'); return; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  throw new Error('nginx startet nicht');
});
after(() => { if (id) docker('stop', id); });

/** Eine Anfrage an den Container, Host aus der Adresse. Folgt keiner Weiterleitung. */
function hole(adresse, { sprache = '', cookie = '' } = {}) {
  const u = new URL(adresse);
  const headers = { host: u.hostname };
  if (sprache) headers['accept-language'] = sprache;
  if (cookie) headers.cookie = cookie;
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: u.pathname + u.search, headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

/** Ein Browser mit eigener Sprache und Cookies je Host, folgt Weiterleitungen bis zur Seite. */
function browser(sprache) {
  const dose = {};
  return async function besuche(adresse) {
    const wege = [];
    let ziel = adresse;
    for (let i = 0; i < 10; i++) {
      const u = new URL(ziel);
      const r = await hole(ziel, { sprache, cookie: dose[u.hostname] ?? '' });
      wege.push(`${r.status} ${ziel}`);
      const gesetzt = r.headers['set-cookie']?.[0];
      if (gesetzt) {
        assert.doesNotMatch(gesetzt, /Domain=/i, 'Cookie nur für den eigenen Host');
        dose[u.hostname] = gesetzt.split(';')[0];
      }
      if (r.status < 300 || r.status >= 400) return { ...r, url: ziel, wege };
      ziel = new URL(r.headers.location, ziel).href;
    }
    throw new Error(`Schleife: ${wege.join(' -> ')}`);
  };
}

const EN = 'en-US,en;q=0.9';
const DE = 'de-DE,de;q=0.9,en;q=0.8';
const hsts = (r) => assert.equal(r.headers['strict-transport-security'], 'max-age=31536000');
const sicher = (r) => {
  hsts(r);
  assert.ok(r.headers['content-security-policy'], 'CSP fehlt');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
};

test('askvincent.app zeigt Englisch mit 200 und Sicherheitsheadern', async () => {
  const r = await hole('https://askvincent.app/', { sprache: EN });
  assert.equal(r.status, 200);
  assert.match(r.body, /<html lang="en"/);
  assert.match(r.body, /<link rel="canonical" href="https:\/\/askvincent\.app\/">/);
  sicher(r);
});

test('askvincent.app ohne Accept-Language (Suchmaschinen) bleibt Englisch', async () => {
  const r = await hole('https://askvincent.app/');
  assert.equal(r.status, 200);
  assert.match(r.body, /<html lang="en"/);
});

test('askvincent.app/rules liefert die englische Regelseite', async () => {
  const r = await hole('https://askvincent.app/rules', { sprache: DE });
  assert.equal(r.status, 200);
  assert.match(r.body, /<link rel="canonical" href="https:\/\/askvincent\.app\/rules">/);
  sicher(r);
});

test('fragvincent.sotec.app zeigt Deutsch, auch mit englischem Browser', async () => {
  const r = await hole('https://fragvincent.sotec.app/', { sprache: EN });
  assert.equal(r.status, 200);
  assert.match(r.body, /<html lang="de"/);
  assert.match(r.body, /hreflang="en" href="https:\/\/askvincent\.app\/"/);
  sicher(r);
});

for (const host of ['www.askvincent.app', 'askvincent.sotec.app']) {
  test(`${host} leitet dauerhaft auf askvincent.app, mit Pfad und Abfrage`, async () => {
    for (const pfad of ['/', '/rules', '/rules?x=1&y=2', '/?lang=de', '/sitemap.xml']) {
      const r = await hole(`https://${host}${pfad}`, { sprache: DE });
      assert.equal(r.status, 301, `${host}${pfad}`);
      assert.equal(r.headers.location, `https://askvincent.app${pfad}`);
      sicher(r);
    }
  });
}

test('askvincent.sotec.app/mcp antwortet weiter direkt, ohne Weiterleitung', async () => {
  const r = await hole('https://askvincent.sotec.app/mcp');
  assert.notEqual(r.status, 301);
  assert.equal(r.headers.location, undefined);
});

test('Seiten auf der falschen Domain leiten auf askvincent.app oder fragvincent', async () => {
  const a = await hole('https://fragvincent.sotec.app/rules');
  assert.equal(a.status, 301);
  assert.equal(a.headers.location, 'https://askvincent.app/rules');
  const b = await hole('https://fragvincent.sotec.app/en/limits');
  assert.equal(b.headers.location, 'https://askvincent.app/limits');
  const c = await hole('https://askvincent.app/regeln');
  assert.equal(c.status, 301);
  assert.equal(c.headers.location, 'https://fragvincent.sotec.app/regeln');
});

test('Sitemap und robots nennen askvincent.app', async () => {
  const s = await hole('https://askvincent.app/sitemap.xml');
  assert.equal(s.status, 200);
  assert.match(s.body, /<loc>https:\/\/askvincent\.app\/<\/loc>/);
  assert.doesNotMatch(s.body, /askvincent\.sotec\.app/);
  const r = await hole('https://askvincent.app/robots.txt');
  assert.match(r.body, /Sitemap: https:\/\/askvincent\.app\/sitemap\.xml/);
  const d = await hole('https://fragvincent.sotec.app/sitemap.xml');
  assert.match(d.body, /hreflang="en" href="https:\/\/askvincent\.app\/rules"/);
  assert.doesNotMatch(d.body, /askvincent\.sotec\.app/);
});

test('Sprachlinks zeigen auf askvincent.app', async () => {
  const de = await hole('https://fragvincent.sotec.app/', { sprache: DE });
  assert.match(de.body, /href="https:\/\/askvincent\.app\/\?lang=en"/);
  const en = await hole('https://askvincent.app/', { sprache: EN });
  assert.match(en.body, /href="https:\/\/askvincent\.app\/\?lang=de"/);
});

test('Sprachlink auf askvincent.app setzt das Cookie für den eigenen Host, mit Sicherheitsheadern', async () => {
  const en = await hole('https://askvincent.app/?lang=en');
  assert.equal(en.status, 302);
  assert.equal(en.headers.location, 'https://askvincent.app/');
  assert.equal(en.headers['set-cookie'][0], 'vincent_lang=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  sicher(en);
  const de = await hole('https://askvincent.app/?lang=de');
  assert.equal(de.status, 302);
  assert.equal(de.headers.location, 'https://fragvincent.sotec.app/');
  assert.equal(de.headers['set-cookie'][0], 'vincent_lang=de; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  sicher(de);
});

test('fragvincent setzt kein Cookie und schickt ?lang=en zu askvincent.app', async () => {
  const en = await hole('https://fragvincent.sotec.app/?lang=en');
  assert.equal(en.status, 302);
  assert.equal(en.headers.location, 'https://askvincent.app/?lang=en');
  assert.equal(en.headers['set-cookie'], undefined);
  sicher(en);
  const de = await hole('https://fragvincent.sotec.app/?lang=de');
  assert.equal(de.headers['set-cookie'], undefined);
});

test('Deutscher Browser: askvincent.app schickt zu fragvincent, Wahl Englisch hält, zurück auf Deutsch hält auch', async () => {
  const besuche = browser(DE);
  let r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://fragvincent.sotec.app/');
  assert.equal(r.status, 200);
  r = await besuche('https://askvincent.app/?lang=en');
  assert.equal(r.url, 'https://askvincent.app/');
  assert.match(r.body, /<html lang="en"/);
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/', 'Wahl Englisch gilt beim nächsten Besuch');
  r = await besuche('https://askvincent.app/?lang=de');
  assert.equal(r.url, 'https://fragvincent.sotec.app/');
  assert.match(r.body, /<html lang="de"/);
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://fragvincent.sotec.app/', 'Wahl Deutsch gilt beim nächsten Besuch');
  r = await besuche('https://fragvincent.sotec.app/?lang=en');
  assert.equal(r.url, 'https://askvincent.app/');
  assert.ok(r.wege.length <= 3, r.wege.join(' -> '));
});

test('Englischer Browser auf fragvincent: bleibt Deutsch, Wahl in beide Richtungen ohne Schleife', async () => {
  const besuche = browser(EN);
  let r = await besuche('https://fragvincent.sotec.app/');
  assert.equal(r.url, 'https://fragvincent.sotec.app/');
  assert.equal(r.wege.length, 1);
  r = await besuche('https://askvincent.app/?lang=en');
  assert.equal(r.url, 'https://askvincent.app/');
  r = await besuche('https://askvincent.app/?lang=de');
  assert.equal(r.url, 'https://fragvincent.sotec.app/');
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://fragvincent.sotec.app/', 'Wahl Deutsch gilt auch für den englischen Browser');
  r = await besuche('https://fragvincent.sotec.app/');
  assert.equal(r.wege.length, 1);
});

test('Altes Cookie für sotec.app auf fragvincent führt zu keiner Weiterleitung', async () => {
  const r = await hole('https://fragvincent.sotec.app/', { sprache: EN, cookie: 'vincent_lang=en' });
  assert.equal(r.status, 200);
});

test('Andere Hosts (Vorschau) zeigen den Build ohne Weiterleitung', async () => {
  const r = await hole('http://localhost/', { sprache: DE });
  assert.equal(r.status, 200);
  const q = await hole('http://localhost/?lang=en', { sprache: DE });
  assert.equal(q.status, 200);
  assert.equal(q.headers['set-cookie'], undefined);
});
