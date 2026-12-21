import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://askvincent.sotec.app',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  compressHTML: true,
  // Browser wie bisher ab Safari 14. Die Vorgabe von Vite 8 beginnt bei Safari 16.4, ältere iPhones bekämen
  // dann kein Handy-Layout (@media (width<=760px)) und keinen Weichzeichner (-webkit-backdrop-filter).
  vite: { build: { target: 'safari14' } },
});
