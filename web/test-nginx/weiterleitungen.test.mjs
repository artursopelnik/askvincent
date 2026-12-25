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
function hole(adresse, { sprache = '', cookie = '', von = '' } = {}) {
  const u = new URL(adresse);
  const headers = { host: u.hostname };
  if (sprache) headers['accept-language'] = sprache;
  if (cookie) headers.cookie = cookie;
  if (von) headers.referer = von;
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
  assert.match(r.body, /hreflang="de" href="https:\/\/askvincent\.app\/de"/);
  sicher(r);
});

test('askvincent.app ohne Accept-Language (Suchmaschinen) bleibt Englisch', async () => {
  const r = await hole('https://askvincent.app/');
  assert.equal(r.status, 200);
  assert.match(r.body, /<html lang="en"/);
});

test('askvincent.app/rules liefert die englische Regelseite, auch für deutsche Browser', async () => {
  const r = await hole('https://askvincent.app/rules', { sprache: DE });
  assert.equal(r.status, 200);
  assert.match(r.body, /<link rel="canonical" href="https:\/\/askvincent\.app\/rules">/);
  sicher(r);
});

test('askvincent.app/de zeigt Deutsch, auch mit englischem Browser und ohne Accept-Language', async () => {
  for (const sprache of [EN, DE, '']) {
    const r = await hole('https://askvincent.app/de', { sprache });
    assert.equal(r.status, 200);
    assert.match(r.body, /<html lang="de"/);
    assert.match(r.body, /<link rel="canonical" href="https:\/\/askvincent\.app\/de">/);
    assert.match(r.body, /hreflang="en" href="https:\/\/askvincent\.app\/"/);
    sicher(r);
  }
});

test('Deutsche Unterseiten liegen unter /de und nennen sich selbst als canonical', async () => {
  for (const seite of ['regeln', 'warum-vincent', 'grenzen', 'fuer-teams', 'fuer-buchhandel', 'impressum', 'datenschutz', 'danke', 'produkttexte-pruefen']) {
    const r = await hole(`https://askvincent.app/de/${seite}`, { sprache: EN });
    assert.equal(r.status, 200, seite);
    assert.match(r.body, /<html lang="de"/, seite);
    assert.ok(r.body.includes(`<link rel="canonical" href="https://askvincent.app/de/${seite}">`), seite);
    sicher(r);
  }
});

test('Keine Seite verlinkt noch auf fragvincent.sotec.app', async () => {
  for (const pfad of ['/', '/de', '/rules', '/de/regeln', '/privacy', '/imprint', '/for-teams', '/de/fuer-teams']) {
    const r = await hole(`https://askvincent.app${pfad}`, { sprache: EN });
    assert.equal(r.status, 200, pfad);
    assert.doesNotMatch(r.body, /fragvincent\.sotec\.app/, pfad);
  }
});

const ALT = {
  '/': '/de',
  '/regeln': '/de/regeln',
  '/regeln?x=1&y=2': '/de/regeln?x=1&y=2',
  '/warum-vincent': '/de/warum-vincent',
  '/grenzen': '/de/grenzen',
  '/fuer-teams': '/de/fuer-teams',
  '/fuer-buchhandel': '/de/fuer-buchhandel',
  '/impressum': '/de/impressum',
  '/datenschutz': '/de/datenschutz',
  '/danke': '/de/danke',
  '/bewerbung-schreiben-ohne-floskeln': '/de/bewerbung-schreiben-ohne-floskeln',
  '/newsletter-texte-pruefen': '/de/newsletter-texte-pruefen',
  '/produkttexte-pruefen': '/de/produkttexte-pruefen',
  '/?url=https%3A%2F%2Fexample.com': '/de?url=https%3A%2F%2Fexample.com',
  '/?lang=en': '/de?lang=en',
  '/irgendwas': '/de/irgendwas',
  '/rules': '/rules',
  '/for-teams': '/for-teams',
  '/en': '/',
  '/en/limits': '/limits',
  '/sitemap.xml': '/sitemap.xml',
  '/robots.txt': '/robots.txt',
  '/og-de.jpg': '/og-de.jpg',
  '/favicon.svg': '/favicon.svg',
  '/film/askvincent.mp4': '/film/askvincent.mp4',
};
test('fragvincent.sotec.app leitet jede alte Adresse dauerhaft auf ihr Gegenstück', async () => {
  for (const [alt, neu] of Object.entries(ALT)) {
    for (const sprache of [DE, EN, '']) {
      const r = await hole(`https://fragvincent.sotec.app${alt}`, { sprache });
      assert.equal(r.status, 301, alt);
      assert.equal(r.headers.location, `https://askvincent.app${neu}`, alt);
      sicher(r);
    }
  }
});

test('Jedes Ziel einer alten deutschen Adresse antwortet mit 200', async () => {
  for (const [alt, neu] of Object.entries(ALT)) {
    if (alt === '/irgendwas' || neu.includes('lang=')) continue;
    const r = await hole(`https://askvincent.app${neu}`, { sprache: EN });
    assert.equal(r.status, 200, `${alt} -> ${neu}`);
  }
});

test('/mcp antwortet auf allen Adressen direkt, ohne Weiterleitung', async () => {
  for (const host of ['fragvincent.sotec.app', 'askvincent.sotec.app', 'askvincent.app']) {
    const r = await hole(`https://${host}/mcp`);
    assert.ok(r.status < 300 || r.status >= 400, `${host}: ${r.status}`);
    assert.equal(r.headers.location, undefined, host);
  }
});

test('SKILL.md bleibt auf der alten deutschen Adresse direkt lesbar', async () => {
  for (const host of ['fragvincent.sotec.app', 'askvincent.app']) {
    const r = await hole(`https://${host}/askvincent/SKILL.md`);
    assert.equal(r.status, 200, host);
    assert.match(r.headers['content-type'], /text\/markdown/);
    assert.match(r.body, /^---/);
  }
});

for (const host of ['www.askvincent.app', 'askvincent.sotec.app']) {
  test(`${host} leitet dauerhaft auf askvincent.app, mit Pfad und Abfrage`, async () => {
    for (const pfad of ['/', '/rules', '/rules?x=1&y=2', '/?lang=de', '/sitemap.xml', '/de', '/de/regeln']) {
      const r = await hole(`https://${host}${pfad}`, { sprache: DE });
      assert.equal(r.status, 301, `${host}${pfad}`);
      assert.equal(r.headers.location, `https://askvincent.app${pfad}`);
      sicher(r);
    }
  });
}

test('Alte Pfade auf askvincent.app leiten dauerhaft um, ohne Host in der Adresse', async () => {
  const wege = { '/regeln': '/de/regeln', '/fuer-teams?x=1': '/de/fuer-teams?x=1', '/danke': '/de/danke', '/kontakt': '/de/kontakt', '/en': '/', '/en/limits': '/limits', '/de/': '/de' };
  for (const [alt, neu] of Object.entries(wege)) {
    const r = await hole(`https://askvincent.app${alt}`, { sprache: EN });
    assert.equal(r.status, 301, alt);
    assert.equal(r.headers.location, neu, alt);
    sicher(r);
  }
});

test('Unbekannte Adresse: 404 mit der Startseite der Sprache', async () => {
  const en = await hole('https://askvincent.app/gibt-es-nicht');
  assert.equal(en.status, 404);
  assert.match(en.body, /<html lang="en"/);
  const de = await hole('https://askvincent.app/de/gibt-es-nicht');
  assert.equal(de.status, 404);
  assert.match(de.body, /<html lang="de"/);
});

test('Eine Sitemap und eine robots.txt für beide Sprachen', async () => {
  const s = await hole('https://askvincent.app/sitemap.xml');
  assert.equal(s.status, 200);
  assert.match(s.body, /<loc>https:\/\/askvincent\.app\/<\/loc>/);
  assert.match(s.body, /<loc>https:\/\/askvincent\.app\/de<\/loc>/);
  assert.match(s.body, /<loc>https:\/\/askvincent\.app\/de\/regeln<\/loc>/);
  assert.match(s.body, /hreflang="de" href="https:\/\/askvincent\.app\/de\/fuer-teams"/);
  assert.doesNotMatch(s.body, /sotec\.app/);
  const r = await hole('https://askvincent.app/robots.txt');
  assert.equal(r.status, 200);
  assert.match(r.body, /Sitemap: https:\/\/askvincent\.app\/sitemap\.xml/);
});

test('Jede Adresse der Sitemap antwortet mit 200 und nennt sich selbst als canonical', async () => {
  const s = await hole('https://askvincent.app/sitemap.xml');
  const adressen = [...s.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(adressen.length >= 15, `${adressen.length} Adressen`);
  for (const a of adressen) {
    const r = await hole(a, { sprache: EN });
    assert.equal(r.status, 200, a);
    assert.ok(r.body.includes(`<link rel="canonical" href="${a}">`), a);
  }
});

test('Sprachlinks bleiben auf der Domain', async () => {
  const de = await hole('https://askvincent.app/de', { sprache: DE });
  assert.match(de.body, /href="\/\?lang=en"/);
  const en = await hole('https://askvincent.app/', { sprache: EN });
  assert.match(en.body, /href="\/\?lang=de"/);
});

test('Sprachlink setzt das Cookie für den eigenen Host, mit Sicherheitsheadern', async () => {
  const en = await hole('https://askvincent.app/?lang=en');
  assert.equal(en.status, 302);
  assert.equal(en.headers.location, '/');
  assert.equal(en.headers['set-cookie'][0], 'vincent_lang=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  sicher(en);
  const de = await hole('https://askvincent.app/?lang=de');
  assert.equal(de.status, 302);
  assert.equal(de.headers.location, '/de');
  assert.equal(de.headers['set-cookie'][0], 'vincent_lang=de; Path=/; Max-Age=31536000; SameSite=Lax; Secure');
  sicher(de);
});

test('Deutscher Browser: / schickt nach /de, Wahl Englisch hält, zurück auf Deutsch hält auch', async () => {
  const besuche = browser(DE);
  let r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/de');
  assert.equal(r.status, 200);
  assert.match(r.body, /<html lang="de"/);
  r = await besuche('https://askvincent.app/?lang=en');
  assert.equal(r.url, 'https://askvincent.app/');
  assert.match(r.body, /<html lang="en"/);
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/', 'Wahl Englisch gilt beim nächsten Besuch');
  r = await besuche('https://askvincent.app/?lang=de');
  assert.equal(r.url, 'https://askvincent.app/de');
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/de', 'Wahl Deutsch gilt beim nächsten Besuch');
  assert.ok(r.wege.length <= 2, r.wege.join(' -> '));
});

test('Deutscher Browser auf einer englischen Seite: der Klick zur Startseite bleibt englisch', async () => {
  for (const von of ['https://askvincent.app/why-vincent', 'https://askvincent.app/', 'https://askvincent.app/demo']) {
    const r = await hole('https://askvincent.app/', { sprache: DE, von });
    assert.equal(r.status, 200, von);
    assert.match(r.body, /<html lang="en"/);
    assert.match(r.headers.vary, /Referer/);
  }
  const vorschau = await hole('http://localhost/', { sprache: DE, von: 'http://localhost:8080/rules' });
  assert.equal(vorschau.status, 200, 'auch mit Port');
  // Von außen, von einer deutschen Seite oder von einer ähnlich klingenden Domain gilt weiter die Browsersprache
  for (const von of ['', 'https://www.google.com/', 'https://askvincent.app/de', 'https://askvincent.app/de/regeln', 'https://askvincent.app.example.com/rules', 'https://example.com/https://askvincent.app/rules']) {
    const r = await hole('https://askvincent.app/', { sprache: DE, von });
    assert.equal(r.status, 302, von || 'ohne Herkunft');
    assert.equal(r.headers.location, '/de');
  }
  const wahl = await hole('https://askvincent.app/?lang=de', { sprache: DE, von: 'https://askvincent.app/rules' });
  assert.equal(wahl.headers.location, '/de', 'der Sprachlink geht vor');
});

test('Englischer Browser: /de bleibt Deutsch, Wahl in beide Richtungen ohne Schleife', async () => {
  const besuche = browser(EN);
  let r = await besuche('https://askvincent.app/de');
  assert.equal(r.url, 'https://askvincent.app/de');
  assert.equal(r.wege.length, 1);
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/');
  r = await besuche('https://askvincent.app/?lang=de');
  assert.equal(r.url, 'https://askvincent.app/de');
  r = await besuche('https://askvincent.app/');
  assert.equal(r.url, 'https://askvincent.app/de', 'Wahl Deutsch gilt auch für den englischen Browser');
  r = await besuche('https://askvincent.app/?lang=en');
  assert.equal(r.url, 'https://askvincent.app/');
});

test('Deutscher Browser von der alten Adresse: höchstens zwei Schritte bis zur Seite', async () => {
  const besuche = browser(DE);
  const r = await besuche('https://fragvincent.sotec.app/regeln');
  assert.equal(r.url, 'https://askvincent.app/de/regeln');
  assert.equal(r.status, 200);
  assert.equal(r.wege.length, 2, r.wege.join(' -> '));
});

test('Die Startseite sagt Caches, dass sie von Sprache und Cookie abhängt', async () => {
  const r = await hole('https://askvincent.app/', { sprache: DE });
  assert.equal(r.status, 302);
  assert.equal(r.headers.location, '/de');
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.match(r.headers.vary, /Accept-Language/);
  const mit = await hole('https://askvincent.app/?url=https%3A%2F%2Fexample.com', { sprache: DE });
  assert.equal(mit.headers.location, '/de?url=https%3A%2F%2Fexample.com');
});

test('Andere Hosts (Vorschau, eigene Infrastruktur) verhalten sich wie askvincent.app', async () => {
  const en = await hole('http://localhost/', { sprache: EN });
  assert.equal(en.status, 200);
  assert.match(en.body, /<html lang="en"/);
  const de = await hole('http://localhost/de', { sprache: EN });
  assert.equal(de.status, 200);
  assert.match(de.body, /<html lang="de"/);
  const um = await hole('http://vincent.intern.example/', { sprache: DE });
  assert.equal(um.status, 302);
  assert.equal(um.headers.location, '/de', 'ohne Host, damit es hinter jedem Proxy stimmt');
});
