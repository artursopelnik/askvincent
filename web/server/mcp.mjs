// MCP-Server im Container (Streamable HTTP, ohne Sitzungen): POST /mcp.
// Dieselben Werkzeuge wie lokal, Seiten laden nur über seiteLaden mit Sperre für interne Adressen.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { compileRules, checkWithRules, rewriteWithRules, erkenneSprache } from './kern/core.js';
import { werkzeugeAnmelden } from './kern/mcp-werkzeuge.js';
import { seiteLaden } from './seite.mjs';

const REGELN = {
  de: compileRules(JSON.parse(readFileSync(new URL('./kern/rules-de.json', import.meta.url), 'utf8'))),
  en: compileRules(JSON.parse(readFileSync(new URL('./kern/rules-en.json', import.meta.url), 'utf8'))),
};
export const MAX_KOERPER = 256 * 1024;

function serverFuer(darfSeite) {
  const server = new McpServer({
    name: 'askvincent',
    title: 'Frag Vincent',
    version: '1.0.1',
    websiteUrl: 'https://fragvincent.sotec.app/',
    icons: [
      { src: 'https://fragvincent.sotec.app/favicon.svg', mimeType: 'image/svg+xml', sizes: ['any'] },
      { src: 'https://fragvincent.sotec.app/icon-192.png', mimeType: 'image/png', sizes: ['192x192'] },
      { src: 'https://fragvincent.sotec.app/icon-512.png', mimeType: 'image/png', sizes: ['512x512'] },
    ],
  }, {
    instructions: 'AskVincent prüft Texte auf Floskeln und KI-Muster, ohne Sprachmodell. Ablauf: check_text, dann die Fundstellen selbst umschreiben, dann erneut check_text. Höchstens drei Runden, Fakten nie ändern. Texte werden nicht gespeichert.',
  });
  werkzeugeAnmelden(server, {
    checkWithRules, rewriteWithRules, erkenneSprache, regeln: (l) => REGELN[l] ?? REGELN.de, seiteLaden, darfSeite,
    quelle: 'fragvincent.sotec.app/mcp',
  });
  return server;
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
  const server = serverFuer(darfSeite);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, koerper);
}
