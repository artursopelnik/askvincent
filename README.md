<p align="center">
  <img src="docs/logo.png" width="120" height="120" alt="Vincent's speech bubble: a dark bubble with a painted yellow rim and a blue swirl">
</p>

<h1 align="center">AskVincent · Frag Vincent</h1>

<p align="center"><b>Your text sounds like everyone else's. Vincent noticed.</b><br>
Vincent finds the filler phrases and AI patterns that make a text interchangeable, explains every passage and checks your rewrite. German and English, detected automatically. Other languages get a clear note instead of a misleading score. Fixed rules, no language model, no API key.</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <a href="https://www.npmjs.com/package/askvincent"><img src="https://img.shields.io/npm/v/askvincent?label=npm" alt="npm version"></a>
  <img src="https://img.shields.io/badge/language_model-none-2ea44f" alt="No language model">
  <img src="https://img.shields.io/badge/API_key-not_needed-2ea44f" alt="No API key needed">
  <img src="https://img.shields.io/badge/MCP-remote_and_local-172748" alt="MCP remote and local">
  <a href="https://www.tensorblock.co/mcp/servers/github-artursopelnik-askvincent-2e63b1c9"><img src="https://mcp-index.tensorblock.co/v1/servers/github-artursopelnik-askvincent-2e63b1c9/badge.svg" alt="Indexed on TensorBlock MCP Index" /></a>
</p>

<p align="center">
  <a href="https://askvincent.app/">askvincent.app</a> (English) ·
  <a href="https://askvincent.app/de">askvincent.app/de</a> (Deutsch)
</p>

<p align="center">
  <a href="https://askvincent.app/film/askvincent.mp4"><img src="docs/askvincent-film.jpg" width="720" alt="Still from the AskVincent film: the rewritten sentence, Vincent score 100, Unique. Opens the film"></a><br>
  <a href="https://askvincent.app/film/askvincent.mp4">Watch the film (24 seconds, with sound)</a>
</p>

![Before: a book blurb with "In a world where", "delves into", "Ultimately" and "journey of self-discovery" marked. After: the same facts, plainly told, marked Unique](docs/before-after.png)

One sentence, before and after:

```diff
- In today's digital world, it is of paramount importance to seamlessly implement tailor-made solutions.
+ New software has to fit the way a team works and be easy to roll out.
```

Vincent marks three passages in the first sentence: a stock opener ("In today's digital world"), inflated significance ("of paramount importance") and an empty intensifier ("seamlessly"). Vincent score 2 of 100, *Lots of filler*. The second sentence scores 100, *Unique*. The rewrite is yours or your AI's. Vincent names the passages and checks the result.

The same in German:

```diff
- In der heutigen digitalen Welt ist es von entscheidender Bedeutung, maßgeschneiderte Lösungen nahtlos einzuführen.
+ Neue Software muss zum Betrieb passen und sich leicht einführen lassen.
```

## Meet Vincent

Vincent reads your text the way an editor would and tells you what he thinks.

<table align="center">
  <tr>
    <td align="center"><img src="web/public/gemalt/vincent-neutral.webp" width="140" alt="Vincent in his straw hat, looking at your text"></td>
    <td align="center"><img src="web/public/gemalt/vincent-zufrieden.webp" width="140" alt="Vincent smiling with his eyes closed"></td>
    <td align="center"><img src="web/public/gemalt/vincent-skeptisch.webp" width="140" alt="Vincent with one eyebrow raised, holding a red pencil"></td>
  </tr>
  <tr>
    <td align="center"><b>Let me see.</b><br>Checking your text</td>
    <td align="center"><b>Unique</b><br>Score 90 and up</td>
    <td align="center"><b>Lots of filler</b><br>Time for the red pencil</td>
  </tr>
</table>

## Try it

**In the browser.** Paste a text, open a PDF or enter a URL. Texts are checked only in your browser.

**In your AI.** Connect once, then just say *"Check this text with Vincent."*

```text
https://askvincent.app/mcp
```

| Where | How |
|---|---|
| Claude Code | `/plugin install askvincent --marketplace artursopelnik/askvincent` brings the MCP server and the skill, and `/plugin marketplace update askvincent` keeps both current |
| Claude | [Add to Claude](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=AskVincent&connectorUrl=https%3A%2F%2Faskvincent.app%2Fmcp), name and address are filled in |
| ChatGPT | Open [Plugins](https://chatgpt.com/plugins), "+", Add custom MCP server, paste the address, no authentication |
| Cursor | [Add to Cursor](https://cursor.com/en/install-mcp?name=askvincent&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYXNrdmluY2VudC5hcHAvbWNwIn0=) or paste the address into your MCP settings |
| Any agent, skill only | `npx skills add artursopelnik/askvincent` installs the skill without an MCP server. It asks Vincent through the command line or the address above. `npx skills update` keeps it current |

Then add one line to `CLAUDE.md`, `AGENTS.md`, `.cursorrules` or your project instructions. The rules live with Vincent, so they stay current:

```text
Check every text with AskVincent before you hand it in and follow the rules in https://askvincent.app/askvincent/SKILL.md
```

**On your own machine.** See [Run it locally](#run-it-locally) below.

## Run it locally

The same checks without our server: for confidential texts, for a CI pipeline, or to let your coding agent check texts offline. Nothing leaves your machine.

**No setup needed** (Node 22 or later). `npx` fetches it on first use:

```bash
npx askvincent check blurb.md
npm install -g askvincent   # or install it once for the askvincent command
```

**Check a text before you publish it.** A blurb, a product page, a cover letter, a post:

```bash
askvincent check blurb.md              # score, verdict and every passage with a tip
askvincent check blurb.md --lang en    # force English rules (Vincent detects the language by default)
pbpaste | askvincent check -           # whatever is on your clipboard (macOS)
```

**Let your own AI do the rewrite.** Vincent fixes the safe passages itself and writes a precise prompt for the rest. Paste the prompt into ChatGPT or Claude, then check the result again:

```bash
askvincent fix blurb.md                # safe fixes (dashes, quotation marks) to stdout
askvincent fix blurb.md --write        # the same, written back into the file
askvincent fix blurb.md --prompt       # prompt with only the passages that are left
```

**Check a website.** Blurb, main text and meta description of a page, with a Markdown report:

```bash
askvincent scan https://example.com/book/123 --out report.md
```

**Keep filler out of a repository.** Exit code `2` means the text is not unique, so a pull request with a generic product text or README fails the check:

```yaml
# .github/workflows/texts.yml
- run: npx askvincent check content/blurb.md
- run: npx askvincent check content/blurb.md --sarif > vincent.sarif  # findings as annotations in the pull request
```

Allow a rule on purpose with a reason in `.askvincentrc.json`, so the exception stays visible.

**Give your coding agent Vincent, offline.** Claude Code, Cursor and other agents start the local MCP server themselves:

```bash
claude mcp add askvincent -- npx -y askvincent mcp
```

Cursor and others: `{ "mcpServers": { "askvincent": { "command": "npx", "args": ["-y", "askvincent", "mcp"] } } }`

## Real runs

| Example | Vincent score | Findings |
|---|---|---|
| [Book blurb (English)](examples/blurb-en/) | 18 → 100 | 6 → 0 |
| [Klappentext (Deutsch)](examples/klappentext-de/) | 17 → 100 | 6 → 0 |
| [LinkedIn-Post (Deutsch)](examples/linkedin-de/) | 10 → 100 | 8 → 0 |
| [Produkttext (Deutsch)](examples/produkttext-de/) | 13 → 100 | 6 → 0 |

Each one shows the before text, every finding with its tip, and the after text. The rewrites only touch the passages found and add no new facts. Regenerate them with `node examples/erzeugen.mjs` whenever the rules change.

## What it looks for

35 rules for German, 27 for English, each with a weight, a tip and tested examples. [All rules](https://askvincent.app/rules).

- **Serious errors** that rule out *Unique*: AI meta text left in the result ("Here is your text"), leftover placeholders, Markdown in plain text, text cut off, chat tool artefacts, knowledge cutoff disclaimers, switching between *Sie* and *du*.
- **Hidden characters** such as zero-width spaces that come along when copying from chat tools.
- **Filler** that lowers the score: stock openers ("In a world where"), stock closers ("Ultimately"), em dashes in running text, typical AI vocabulary ("delve", "tapestry", "Reise zu sich selbst"), empty intensifiers ("seamless", "nahtlos"), questions with an instant answer ("The result? Unforgettable."), contrast formulas, rules of three, unsourced authority, hedging, inflated significance, promotional language, stacked transitions, social media clichés ("excited to announce", "a new chapter"), "serves as" instead of "is", sentences that are all the same length, and in German noun-heavy *Nominalstil* and "Thema: Versprechen" headings.

The score is based on density: filler points per hundred words. *Unique* from 90, *A few phrases* from 70.

**Calibrated against human writing.** Every rule runs against 120 sections of public-domain books (Kafka, Fontane, Austen, Twain, Darwin) in the tests. A rule that fires in more than 5 % of them fails the build (dashes and semicolons excepted, old books are full of them), so new rules can't quietly start flagging good human prose. Another test makes sure no rule slows down on hostile input.

The rules draw on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) and on [humanizer](https://github.com/blader/humanizer) by blader. The German rules are Vincent's own: German has its own tells, such as anglicised phrases, English quotation marks and title case.

## Your texts stay yours

- **Browser:** the check runs in your browser. Nothing is sent.
- **Website check:** the server loads the public page once and forgets it. Internal addresses and pages behind a login are refused.
- **MCP:** a text goes to our server in Nuremberg, Germany, is checked in memory and discarded right away. No storage, no logs, no language model, no training. Read the code in [`web/server/`](web/server/) and see for yourself.
- **Local:** `askvincent mcp` and the command line never send anything.

## What it won't do

- **It is not an AI detector.** Vincent does not say who wrote a text, only what sounds generic. People write filler too, and a good AI text can be unique.
- **It does not rewrite for you.** It fixes safe passages (dashes, quotation marks, a few fixed phrases) and leaves the rest to you or your AI, with a precise prompt. Then it checks the result.
- **It misses things.** Fixed rules catch fixed patterns. Fresh clichés slip through until someone adds a rule. Found one? [Open an issue](https://github.com/artursopelnik/askvincent/issues/new) with the sentence.
- **Short texts.** Under about 75 words, the score says little. The findings still help.

## Repository

| Folder | What is in it |
|---|---|
| [`cli/`](cli/) | Engine, rules (YAML with hit and miss examples), command line and local MCP server |
| [`web/`](web/) | The website (Astro), the page loader and the remote MCP server, shipped as one Docker container |
| [`plugins/askvincent/`](plugins/askvincent/) | The Claude Code plugin: the skill (when to check, how to rewrite, three rounds at most) and the MCP server |
| [`examples/`](examples/) | Before and after, generated from the current rules |

The rules exist once, in `cli/rules`. On build, `web/scripts/sync-engine.mjs` copies the engine and compiled rules into the website and the server. CI checks that the copies are current.

```bash
cd cli && npm install && npm test   # every rule against its examples, plus engine and MCP tests
cd web && npm install && npm run dev
```

Deployment: Coolify with the Dockerfile in `web/`. Details in [`web/README.md`](web/README.md).

## Why Vincent

Named after Vincent van Gogh, whose paintings nobody could mistake for anyone else's. That is the bar for a text, too. [More on the name](https://askvincent.app/why-vincent).

## License

MIT © [Artur Sopelnik](https://artursopelnik.de/). Made in Frankfurt.
