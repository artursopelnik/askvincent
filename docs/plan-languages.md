# Plan: more languages

Status: idea, not scheduled. Vincent checks German and English today. This file records how further languages could be added later.

## Where we stand

- Texts in other languages are recognised and refused with a clear note. That is on purpose: with the wrong rules, a text full of filler can score 100.
- A quick test with `--lang en` on a French and a Russian sample found only the em dash and none of the stock phrases.
- Rules already live in one folder per language (`cli/rules/<lang>`).

## Principles

1. **Own rules, no translated ones.** In Russian, the dash is ordinary grammar ("Москва — столица России"). The English dash rule would punish good Russian.
2. **Same calibration as today.** Every rule runs against public-domain human writing in that language. The 5 % limit applies.
3. **A fluent reader checks every rule** before the language is switched on.
4. **No language goes live before its tests pass.** Until then, the note stays.

## Possible sources

All MIT licensed, checked in December 2026. Rule quality is not tested yet. Rules we take over need the copyright and license notice of their source in this repository.

| Source | Languages | What helps |
|---|---|---|
| [vladimir-human/humanizer-ru](https://github.com/vladimir-human/humanizer-ru) | Russian | 28 phrase rules as regular expressions in `rules.json`, close to our format |
| [ilyautov/humanizer-ru](https://github.com/ilyautov/humanizer-ru) | Russian | Pattern catalogue with before and after examples |
| [smixs/humanizer-ru](https://github.com/smixs/humanizer-ru) | Russian | Smaller pattern list to compare against |
| [madeval/humanai](https://github.com/madeval/humanai) | English, German, Russian, Ukrainian, French, Spanish, Portuguese, Italian, Polish | Short phrase lists as a starting point |
| [adelaidasofia/humanizer](https://github.com/adelaidasofia/humanizer) | Spanish | Spanish rule library |

## Steps

### 1. Listen

- [ ] Collect which languages people ask for

### 2. Prepare the code

- [ ] `cli/src/core.js`: let `erkenneSprache` return more than `de` and `en`. Text in a non-Latin script is refused early today
- [ ] `cli/src/core.js`: rewrite prompt per language
- [ ] `cli/src/mcp-werkzeuge.js`: language list and hints
- [ ] `cli/src/scan.js`: language fallback
- [ ] `web/src/i18n/texte.ts` and the components that only switch between German and English
- [ ] Short guide "Add a language"

### 3. Russian as a beta

- [ ] Pick 10 to 15 strong rules, each with a hit and a miss example
- [ ] Add public-domain reference texts to `cli/test/menschen/ru.txt`, for example Chekhov
- [ ] Drop every rule that fires too often there
- [ ] Mark the language as beta in the interface

### 4. Further languages

- [ ] Spanish, French or Polish, depending on demand and on who can review the rules

## Open questions

- Does the website get a full translation per language, or only the check itself?
- Does the score need its own thresholds per language?
- Who reviews the rules for languages we don't speak?
