// Lädt eine fremde Seite für die Prüfung im Browser und zieht die Texte heraus.
// Geprüft wird im Browser, hier wird nichts gespeichert.
import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import { JSDOM, VirtualConsole } from 'jsdom';
import { Readability } from '@mozilla/readability';

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const MAX_UMLEITUNGEN = 3;
const ERLAUBTE_PORTS = new Set(['', '80', '443']);

/** code: kurzer Schlüssel, die Seite übersetzt ihn. */
export class Abgelehnt extends Error {
  constructor(code, text) { super(text); this.code = code; }
}

// Keine Adressen im eigenen Netz, auf dem Server selbst oder in reservierten Bereichen.
const gesperrt = new net.BlockList();
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]]) gesperrt.addSubnet(a, p, 'ipv4');
for (const [a, p] of [['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) gesperrt.addSubnet(a, p, 'ipv6');

export function istGesperrt(ip) {
  // IPv4 in IPv6 verpackt (::ffff:127.0.0.1): als IPv4 prüfen
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) return gesperrt.check(v4, 'ipv4');
  if (/^::ffff:/i.test(ip)) return true;
  return gesperrt.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4');
}

// Prüft die Adresse beim Verbinden, nicht vorher: So hilft auch ein DNS-Trick nicht.
function sichererLookup(host, opts, cb) {
  dns.lookup(host, { ...opts, all: true }, (err, adressen) => {
    if (err) return cb(err);
    const frei = adressen.filter((a) => !istGesperrt(a.address));
    if (frei.length === 0) return cb(new Abgelehnt('intern', 'Diese Adresse ist nicht öffentlich erreichbar.'));
    if (opts.all) return cb(null, frei);
    cb(null, frei[0].address, frei[0].family);
  });
}

export function pruefeUrl(roh) {
  let u;
  try {
    u = new URL(String(roh).trim());
  } catch {
    throw new Abgelehnt('ungueltig', 'Das ist keine gültige Adresse.');
  }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Abgelehnt('protokoll', 'Nur Adressen mit http oder https.');
  if (u.username || u.password) throw new Abgelehnt('zugang', 'Adressen mit Zugangsdaten werden nicht geladen.');
  if (!ERLAUBTE_PORTS.has(u.port)) throw new Abgelehnt('port', 'Nur die üblichen Ports 80 und 443.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && istGesperrt(host)) throw new Abgelehnt('intern', 'Diese Adresse ist nicht öffentlich erreichbar.');
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new Abgelehnt('intern', 'Diese Adresse ist nicht öffentlich erreichbar.');
  return u;
}

// Zeichensatz aus dem Header, sonst aus dem meta-Tag, sonst UTF-8. Alte Seiten nutzen oft ISO-8859-1.
export function dekodieren(buf, contentType = '') {
  const kopf = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const meta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(buf.subarray(0, 4096).toString('latin1'))?.[1];
  for (const name of [kopf, meta, 'utf-8']) {
    if (!name) continue;
    try {
      return new TextDecoder(name.toLowerCase()).decode(buf);
    } catch { /* unbekannter Zeichensatz, nächsten versuchen */ }
  }
  return buf.toString('utf8');
}

function holen(u, umleitungen = 0) {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(u, { lookup: sichererLookup, timeout: TIMEOUT_MS, headers: { 'user-agent': 'AskVincent/0.4 (+https://askvincent.app)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'de,en;q=0.8' } }, (res) => {
      const code = res.statusCode ?? 0;
      if (code >= 300 && code < 400 && res.headers.location) {
        res.resume();
        if (umleitungen >= MAX_UMLEITUNGEN) return reject(new Abgelehnt('umleitungen', 'Zu viele Weiterleitungen.'));
        try {
          return resolve(holen(pruefeUrl(new URL(res.headers.location, u)), umleitungen + 1));
        } catch (e) {
          return reject(e);
        }
      }
      if (code === 401 || code === 403) { res.resume(); return reject(new Abgelehnt('geschuetzt', 'Die Seite verlangt eine Anmeldung.')); }
      if (code !== 200) { res.resume(); return reject(new Abgelehnt('status', `Die Seite antwortet mit Status ${code}.`)); }
      if (!/html/i.test(res.headers['content-type'] ?? '')) { res.resume(); return reject(new Abgelehnt('keinhtml', 'Die Adresse liefert keine Webseite.')); }
      let n = 0;
      const teile = [];
      res.on('data', (c) => {
        n += c.length;
        if (n > MAX_BYTES) { req.destroy(); reject(new Abgelehnt('zugross', 'Die Seite ist zu groß.')); } else teile.push(c);
      });
      res.on('end', () => resolve({ html: dekodieren(Buffer.concat(teile), res.headers['content-type']), url: u.toString() }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Abgelehnt('zeit', 'Die Seite hat zu lange gebraucht.')));
    req.on('error', (e) => reject(e instanceof Abgelehnt ? e : new Abgelehnt('laden', 'Die Seite ließ sich nicht laden.')));
  });
}

const sauber = (s) => (s ?? '').replace(/\s+\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

/** Text eines kleinen HTML-Stücks. Das Fenster wird danach geschlossen, sonst bleibt es im Speicher liegen. */
function nurText(html) {
  const fenster = new JSDOM(html).window;
  try { return sauber(fenster.document.body.textContent); } finally { fenster.close(); }
}

/** Klappentext oder Produktbeschreibung aus JSON-LD, sonst null. */
function strukturiert(doc) {
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const daten = [JSON.parse(s.textContent)].flat().flatMap((d) => (d['@graph'] ? d['@graph'] : [d]));
      const t = daten.find((d) => /Book|Product/i.test([d['@type']].flat().join(' ')) && d.description);
      if (t) return nurText(`<p>${t.description}</p>`);
    } catch { /* kaputtes JSON-LD überspringen */ }
  }
  return null;
}

// Text mit Zeilenumbruch nach jedem Block, sonst kleben Überschrift und Absatz aneinander.
const BLOCK = 'p,li,h1,h2,h3,h4,h5,h6,div,section,article,blockquote,figcaption,td,th,dt,dd,tr,pre';
function blockText(html) {
  if (!html) return '';
  const fenster = new JSDOM(`<body>${html}</body>`).window;
  try {
    const d = fenster.document;
    for (const br of d.querySelectorAll('br')) br.replaceWith('\n');
    for (const el of d.querySelectorAll(BLOCK)) el.append('\n');
    return ohneWiederholung(sauber(d.body.textContent));
  } finally { fenster.close(); }
}

// Karussells und Slider wiederholen Absätze (oft für die Endlosschleife). Jeder längere Absatz zählt nur einmal.
export function ohneWiederholung(text) {
  const gesehen = new Set();
  return text.split('\n').filter((z) => {
    const k = z.trim();
    if (k.length < 40) return true;
    if (gesehen.has(k)) return false;
    gesehen.add(k);
    return true;
  }).join('\n').replace(/\n{3,}/g, '\n\n');
}

export function texteAus(html, url) {
  // Ohne Skripte und ohne Nachladen: Die Seite wird nur gelesen.
  const dom = new JSDOM(html, { url, virtualConsole: new VirtualConsole() });
  // Fenster am Ende schließen: Ohne das hält jsdom jede geladene Seite im Speicher, bis der Dienst abstürzt.
  try {
    const doc = dom.window.document;
    const titel = sauber(doc.querySelector('title')?.textContent).slice(0, 200);
    // Sprache der Seite, damit der Browser die passenden Regeln nimmt
    const sprache = (doc.documentElement.getAttribute('lang') || '').slice(0, 2).toLowerCase();
    const beschreibung = sauber(doc.querySelector('meta[name="description"]')?.getAttribute('content'));
    const klappentext = strukturiert(doc);
    const artikel = new Readability(doc).parse();
    const haupttext = blockText(artikel?.content).slice(0, 30_000);
    const teile = [
      klappentext && { art: 'klappentext', text: klappentext },
      haupttext && { art: 'haupttext', text: haupttext },
      beschreibung && { art: 'beschreibung', text: beschreibung },
    ].filter(Boolean);
    return { titel, url, sprache, teile };
  } finally { dom.window.close(); }
}

export async function seiteLaden(roh) {
  const { html, url } = await holen(pruefeUrl(roh));
  return texteAus(html, url);
}
