import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://askvincent.sotec.app',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  compressHTML: true,
});
