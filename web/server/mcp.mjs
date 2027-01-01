// MCP-Server im Container (Streamable HTTP, ohne Sitzungen): POST /mcp.
// Dieselben Werkzeuge wie lokal, Seiten laden nur über seiteLaden mit Sperre für interne Adressen.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
// Protokoll 2026-07-28 mit Skills over MCP: Claude zeigt den Skill dann im /-Menü
import { McpServer as McpServerNeu, createMcpHandler } from '@modelcontextprotocol/server';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { compileRules, checkWithRules, rewriteWithRules, erkenneSprache } from './kern/core.js';
import { werkzeugeAnmelden } from './kern/mcp-werkzeuge.js';
import { seiteLaden } from './seite.mjs';

const REGELN = {
  de: compileRules(JSON.parse(readFileSync(new URL('./kern/rules-de.json', import.meta.url), 'utf8'))),
  en: compileRules(JSON.parse(readFileSync(new URL('./kern/rules-en.json', import.meta.url), 'utf8'))),
};
export const MAX_KOERPER = 256 * 1024;

// Version der CLI, aus der Kern und Regeln stammen (schreibt scripts/sync-engine.mjs)
const { version } = JSON.parse(readFileSync(new URL('./kern/version.json', import.meta.url), 'utf8'));

const INFO = {
    name: 'askvincent',
    title: 'Frag Vincent',
    version,
    websiteUrl: 'https://askvincent.app/',
    icons: [
      { src: 'https://askvincent.app/favicon.svg', mimeType: 'image/svg+xml', sizes: ['any'] },
      { src: 'https://askvincent.app/icon-192.png', mimeType: 'image/png', sizes: ['192x192'] },
      { src: 'https://askvincent.app/icon-512.png', mimeType: 'image/png', sizes: ['512x512'] },
    ],
};
const ANWEISUNG = 'AskVincent prüft Texte auf Floskeln und KI-Muster, ohne Sprachmodell. Ablauf: check_text, dann die Fundstellen selbst umschreiben, dann erneut check_text. Höchstens drei Runden, Fakten nie ändern. Texte werden nicht gespeichert. Der Skill askvincent beschreibt den Ablauf genauer.';
const SKILLS = await loadSkills(new URL('./kern/skills', import.meta.url).pathname);

function werkzeuge(server, darfSeite) {
  werkzeugeAnmelden(server, {
    checkWithRules, rewriteWithRules, erkenneSprache, regeln: (l) => REGELN[l] ?? REGELN.de, seiteLaden, darfSeite,
    quelle: 'askvincent.app/mcp',
  });
  return server;
}
// Ältere Clients (initialize, 2025er Protokoll): unverändert über SDK 1 mit reinen JSON-Antworten, z. B. ArtOS
const serverFuer = (darfSeite) => werkzeuge(new McpServer(INFO, { instructions: ANWEISUNG }), darfSeite);

// Neue Clients (2026-07-28): SDK 2 mit Skill. darfSeite hängt am Besucher, deshalb pro Anfrage ein Handler.
const neuFuer = (darfSeite) => toNodeHandler(createMcpHandler(
  () => werkzeuge(new McpServerNeu(INFO, { instructions: ANWEISUNG, extensions: [SKILLS] }), darfSeite),
  { legacy: 'reject', responseMode: 'json', maxRequestBodySize: MAX_KOERPER },
));

/** Neues Protokoll erkennt man am _meta-Umschlag mit der Protokollversion oder am Header. */
export function istNeu(req, koerper) {
  const kopf = String(req.headers['mcp-protocol-version'] ?? '');
  if (kopf && kopf >= '2026-07-28') return true;
  const liste = Array.isArray(koerper) ? koerper : [koerper];
  return liste.some((m) => m && typeof m === 'object' && m.params?._meta?.['io.modelcontextprotocol/protocolVersion']);
}

function koerperLesen(req) {
  return new Promise((ok, nein) => {
    let n = 0;
    const teile = [];
    req.on('data', (c) => {
      n += c.length;
      if (n <= MAX_KOERPER) teile.push(c);
    });
    req.on('end', () => {
      if (n > MAX_KOERPER) return nein(Object.assign(new Error('Anfrage zu groß.'), { status: 413 }));
      try { ok(JSON.parse(Buffer.concat(teile).toString('utf8') || 'null')); } catch { nein(Object.assign(new Error('kein JSON'), { status: 400 })); }
    });
    req.on('error', nein);
  });
}

const jsonFehler = (res, status, message) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message }, id: null }));
};

/** Bearbeitet eine Anfrage an /mcp. darfSeite zählt Website-Prüfungen pro Besucher. */
export async function mcpAnfrage(req, res, darfSeite) {
  if (req.method !== 'POST') return jsonFehler(res, 405, 'Nur POST. Dieser Server arbeitet ohne Sitzungen.');
  let koerper;
  try { koerper = await koerperLesen(req); } catch (e) { return jsonFehler(res, e.status ?? 400, e.message); }
  if (istNeu(req, koerper)) return neuFuer(darfSeite)(req, res, koerper);
  const server = serverFuer(darfSeite);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, koerper);
}
