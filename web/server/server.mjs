// Kleiner Dienst hinter nginx: GET /api/seite?url=... liefert die Texte einer Seite.
import http from 'node:http';
import { Abgelehnt, seiteLaden } from './seite.mjs';
import { mcpAnfrage } from './mcp.mjs';

// Eigener Name: Coolify setzt PORT für den ganzen Container, das ist der Port von nginx.
const PORT = Number(process.env.SEITENDIENST_PORT ?? 3000);
const LIMIT = Number(process.env.SEITEN_AM_TAG ?? 5);
const TAG = 86_400_000;
const zaehler = new Map();

// Die echte Adresse hängt Traefik hinten an X-Forwarded-For an.
const besucher = (req) => (req.headers['x-forwarded-for'] ?? '').split(',').map((s) => s.trim()).filter(Boolean).pop() ?? req.socket.remoteAddress ?? '?';

// Für alle zusammen: höchstens so viele fremde Seiten pro Minute, damit der Server kein Sprungbrett wird
const SEITEN_PRO_MINUTE = Number(process.env.SEITEN_PRO_MINUTE ?? 30);
let minute = { seit: 0, n: 0 };
function globalZaehlen(jetzt = Date.now()) {
  if (jetzt - minute.seit > 60_000) minute = { seit: jetzt, n: 0 };
  return ++minute.n <= SEITEN_PRO_MINUTE;
}

function zaehlen(wer, jetzt = Date.now()) {
  if (!globalZaehlen(jetzt)) return false;
  const z = zaehler.get(wer);
  if (!z || jetzt - z.seit > TAG) { zaehler.set(wer, { seit: jetzt, n: 1 }); return true; }
  if (z.n >= LIMIT) return false;
  z.n++;
  return true;
}
// MCP: viele Prüfungen erlaubt, aber nicht unbegrenzt
const MCP_PRO_STUNDE = Number(process.env.MCP_PRO_STUNDE ?? 300);
const mcpZaehler = new Map();
const MAX_OFFEN = Number(process.env.MCP_GLEICHZEITIG ?? 16);
let offen = 0;
function mcpZaehlen(wer, jetzt = Date.now()) {
  const z = mcpZaehler.get(wer);
  if (!z || jetzt - z.seit > 3_600_000) { mcpZaehler.set(wer, { seit: jetzt, n: 1 }); return true; }
  return ++z.n <= MCP_PRO_STUNDE;
}
setInterval(() => {
  const jetzt = Date.now();
  for (const [k, z] of zaehler) if (jetzt - z.seit > TAG) zaehler.delete(k);
  for (const [k, z] of mcpZaehler) if (jetzt - z.seit > 3_600_000) mcpZaehler.delete(k);
}, 3_600_000).unref();

const antwort = (res, code, daten) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(daten));
};

http.createServer(async (req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  if (u.pathname === '/mcp') {
    const wer = besucher(req);
    // Gleichzeitig offene Anfragen begrenzen: Was darüber liegt, bekommt sofort 503 statt Speicher zu belegen
    if (offen >= MAX_OFFEN) { res.writeHead(503, { 'content-type': 'application/json', 'retry-after': '2' }); res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Gerade ausgelastet, bitte gleich noch einmal.' }, id: null })); return; }
    if (!mcpZaehlen(wer)) { res.writeHead(429, { 'content-type': 'application/json' }); res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: `Höchstens ${MCP_PRO_STUNDE} Anfragen pro Stunde.` }, id: null })); return; }
    offen++;
    res.on('close', () => { offen--; });
    try { await mcpAnfrage(req, res, () => zaehlen(wer)); } catch (e) { console.error('mcp', e.message); if (!res.headersSent) { res.writeHead(500); res.end(); } }
    return;
  }
  if (req.method !== 'GET' || u.pathname !== '/api/seite') return antwort(res, 404, { fehler: 'Nicht gefunden.' });
  if (!zaehlen(besucher(req))) return antwort(res, 429, { fehler: 'limit', limit: LIMIT });
  try {
    antwort(res, 200, await seiteLaden(u.searchParams.get('url') ?? ''));
  } catch (e) {
    antwort(res, 422, { fehler: e instanceof Abgelehnt ? e.code : 'laden' });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Seitendienst auf 127.0.0.1:${PORT}`));
