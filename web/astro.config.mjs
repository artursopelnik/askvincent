import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://askvincent.app',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  compressHTML: true,
  // Browser wie bisher ab Safari 14. Die Vorgabe von Vite 8 beginnt bei Safari 16.4, ältere iPhones bekämen
  // dann kein Handy-Layout (@media (width<=760px)) und keinen Weichzeichner (-webkit-backdrop-filter).
  // Skripte immer als Datei: Kleine schreibt Astro sonst direkt in die Seite, und die CSP (script-src 'self') blockiert sie.
  vite: { build: { target: 'safari14', assetsInlineLimit: (datei) => (/\.[jt]s$|astro_type_script|\.astro/.test(datei) ? false : undefined) } },
});
