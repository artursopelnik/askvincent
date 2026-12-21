// Lokaler MCP-Server über stdio: askvincent mcp. Texte bleiben auf dem eigenen Rechner.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { checkWithRules, rewriteWithRules, loadRules, erkenneSprache } from './engine.js';
import { werkzeugeAnmelden } from './mcp-werkzeuge.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export async function seiteLaden(url) {
  if (!/^https?:\/\//i.test(url)) throw Object.assign(new Error('nur http und https'), { code: 'adresse' });
  // jsdom erst laden, wenn eine Seite geprüft wird: So startet der Server schnell
  const { loadPage, extract } = await import('./scan.js');
  const { url: endUrl, html } = await loadPage(url);
  const e = extract(html, endUrl);
  return { titel: e.title, url: endUrl, sprache: e.lang, teile: e.blocks.map((b) => ({ art: b.name, text: b.text })) };
}

export function mcpServer() {
  const server = new McpServer({
    name: 'askvincent',
    title: 'Frag Vincent',
    version,
    websiteUrl: 'https://fragvincent.sotec.app/',
    icons: [
      { src: 'https://fragvincent.sotec.app/favicon.svg', mimeType: 'image/svg+xml', sizes: ['any'] },
      { src: 'https://fragvincent.sotec.app/icon-192.png', mimeType: 'image/png', sizes: ['192x192'] },
      { src: 'https://fragvincent.sotec.app/icon-512.png', mimeType: 'image/png', sizes: ['512x512'] },
    ],
  }, {
    instructions: 'AskVincent prüft Texte auf Floskeln und KI-Muster, ohne Sprachmodell. Ablauf: check_text, dann die Fundstellen selbst umschreiben, dann erneut check_text. Höchstens drei Runden, Fakten nie ändern.',
  });
  werkzeugeAnmelden(server, { checkWithRules, rewriteWithRules, erkenneSprache, regeln: loadRules, seiteLaden, quelle: `askvincent ${version}, lokal` });
  return server;
}

export async function mcpStarten() {
  await mcpServer().connect(new StdioServerTransport());
}
