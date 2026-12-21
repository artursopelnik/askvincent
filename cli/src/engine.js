import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { compileRules, checkWithRules, rewriteWithRules } from './core.js';

export { THRESHOLDS, countWords, compileRules, checkWithRules, rewriteWithRules, rewritePrompt, erkenneSprache } from './core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function readRawRules(lang = 'de') {
  const dir = join(ROOT, 'rules', lang);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yml'))
    .sort()
    .map((f) => ({ ...YAML.parse(readFileSync(join(dir, f), 'utf8')), file: f }));
}

const cache = new Map();
export function loadRules(lang = 'de') {
  if (!cache.has(lang)) cache.set(lang, compileRules(readRawRules(lang)));
  return cache.get(lang);
}

export function check(text, opts = {}) {
  return checkWithRules(text, loadRules(opts.lang || 'de'), opts);
}

export function rewrite(text, opts = {}) {
  const rules = loadRules(opts.lang || 'de');
  return rewriteWithRules(text, checkWithRules(text, rules, opts), rules);
}
