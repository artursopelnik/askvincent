// Bündelt die YAML-Regeln einer Sprache als JSON, z. B. für den Browser.
import { writeFileSync, mkdirSync } from 'node:fs';
import { readRawRules } from '../src/engine.js';

const lang = process.argv[2] || 'de';
const out = process.argv[3] || `dist/rules-${lang}.json`;
mkdirSync(out.split('/').slice(0, -1).join('/') || '.', { recursive: true });
writeFileSync(out, JSON.stringify(readRawRules(lang).map(({ examples, file, ...r }) => r)));
console.log(`Regeln geschrieben: ${out}`);
