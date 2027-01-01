![Animation. Vincent, painted with a straw hat and a red beard, reads a book blurb and marks four phrases: "In a world where", "delves", "Ultimately" and "journey of self-discovery". Vincent score 14, lots of filler. After the rewrite he smiles: score 100, unique.](docs/vincent-before-after.gif)

<h1 align="center">AskVincent · Frag Vincent</h1>

<p align="center">
  <b>Your text sounds like everyone else's. Vincent noticed.</b><br>
  He marks the filler phrases and AI patterns, says why, and checks your rewrite.<br>
  German and English. Free and open source, with fixed rules instead of a language model.
</p>

<p align="center">
  <a href="https://askvincent.app/"><b>Check a text in your browser</b></a> &bull;
  <a href="https://askvincent.app/de">Auf Deutsch</a> &bull;
  <a href="https://askvincent.app/film/askvincent.mp4">Watch the film (24 seconds, with sound)</a>
</p>

<p align="center">
  <a href="#what-you-get">What you get</a> &bull;
  <a href="#install">Install</a> &bull;
  <a href="#usage">Usage</a> &bull;
  <a href="#what-it-looks-for">What it looks for</a> &bull;
  <a href="#your-texts-stay-yours">Privacy</a> &bull;
  <a href="#faq">FAQ</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/askvincent"><img src="https://img.shields.io/npm/v/askvincent?label=npm" alt="npm version"></a>
  <a href="#install"><img src="https://img.shields.io/badge/works_in-Claude_·_ChatGPT_·_Cursor-D97757" alt="Works in Claude, ChatGPT, Cursor and other apps with MCP"></a>
  <img src="https://img.shields.io/badge/language_model-none-2ea44f" alt="No language model">
  <img src="https://img.shields.io/badge/API_key-not_needed-2ea44f" alt="No API key needed">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <a href="https://www.tensorblock.co/mcp/servers/github-artursopelnik-askvincent-2e63b1c9"><img src="https://mcp-index.tensorblock.co/v1/servers/github-artursopelnik-askvincent-2e63b1c9/badge.svg" alt="Indexed on TensorBlock MCP Index"></a>
</p>

## What you get

Give Vincent a text, a file or the address of a page. You get:

- **Every passage that sounds like a template**, with the reason and a tip
- **A score from 0 to 100.** The same text always gets the same score
- **Safe fixes** for dashes, quotation marks and a few fixed phrases
- **A ready prompt** for your own AI, with only the passages that are left
- **A second check** of the rewrite

One sentence, before and after:

```diff
- In today's digital world, it is of paramount importance to seamlessly implement tailor-made solutions.
+ New software has to fit the way a team works and be easy to roll out.
```

Vincent marks a stock opener ("In today's digital world"), inflated significance ("of paramount importance") and an empty intensifier ("seamlessly"). The score goes from 2 to 100.

<details>
<summary><b>The same in German</b></summary>

```diff
- In der heutigen digitalen Welt ist es von entscheidender Bedeutung, maßgeschneiderte Lösungen nahtlos einzuführen.
+ Neue Software muss zum Betrieb passen und sich leicht einführen lassen.
```

</details>

Four longer examples, each with the before text, every finding and the after text:

| Example | Vincent score | Findings |
|---|---|---|
| [Book blurb (English)](examples/blurb-en/) | 18 → 100 | 6 → 0 |
| [Klappentext (Deutsch)](examples/klappentext-de/) | 17 → 100 | 6 → 0 |
| [LinkedIn-Post (Deutsch)](examples/linkedin-de/) | 10 → 100 | 8 → 0 |
| [Produkttext (Deutsch)](examples/produkttext-de/) | 13 → 100 | 6 → 0 |

An AI did the rewrites with Vincent's prompt. It changed only the passages found and added no new facts.

Did Vincent catch something in your text? A star helps others find him.

## Install

Nothing to install for a quick check: paste your text at **[askvincent.app](https://askvincent.app/)**.

**In your AI.** Connect this address once:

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

**On your own machine.** You need Node 22 or later. Nothing leaves your computer:

```bash
npx askvincent check blurb.md
```

## Usage

**In your AI**, just say:

```text
Check this text with Vincent.
```

To have it check every text on its own, add one line to `CLAUDE.md`, `AGENTS.md`, `.cursorrules` or your project instructions:

```text
Check every text with AskVincent before you hand it in and follow the rules in https://askvincent.app/askvincent/SKILL.md
```

**On the command line:**

```bash
npx askvincent check blurb.md              # score and every passage with a tip
npx askvincent fix blurb.md --write        # make the safe fixes in the file
npx askvincent fix blurb.md --prompt       # prompt for your AI with the passages that are left
npx askvincent scan https://example.com    # check a web page
```

<details>
<summary><b>More commands: clipboard, language, reports</b></summary>

```bash
npm install -g askvincent                  # install once for the short askvincent command
pbpaste | askvincent check -               # whatever is on your clipboard (macOS)
askvincent check blurb.md --lang en        # force English rules, otherwise Vincent detects the language
askvincent fix blurb.md                    # safe fixes to stdout, the file stays as it is
askvincent scan https://example.com/book/123 --out report.md
```

`scan` checks the blurb, the main text and the meta description of a page and writes a Markdown report.

</details>

<details>
<summary><b>Keep filler out of a repository (GitHub Actions)</b></summary>

Exit code `2` means the text is not unique, so a pull request with a generic product text or README fails the check:

```yaml
# .github/workflows/texts.yml
- run: npx askvincent check content/blurb.md
- run: npx askvincent check content/blurb.md --sarif > vincent.sarif  # findings as annotations in the pull request
```

Allow a rule on purpose with a reason in `.askvincentrc.json`, so the exception stays visible.

</details>

<details>
<summary><b>Run the MCP server on your own machine</b></summary>

Claude Code, Cursor and other agents start it themselves, and your texts stay on your computer:

```bash
claude mcp add askvincent -- npx -y askvincent mcp
```

Cursor and others:

```json
{ "mcpServers": { "askvincent": { "command": "npx", "args": ["-y", "askvincent", "mcp"] } } }
```

</details>

## What it looks for

35 rules for German and 27 for English, each with a tip and tested examples. [See all rules](https://askvincent.app/rules).

| | For example |
|---|---|
| **Stock phrases** | "In a world where", "Ultimately", "excited to announce" |
| **Typical AI words** | "delve", "tapestry", "Reise zu sich selbst" |
| **Empty or inflated words** | "seamless", "nahtlos", "of paramount importance" |
| **Patterns** | "The result? Unforgettable.", rules of three, em dashes, sentences that are all the same length |
| **Leftovers from the chat** | "Here is your text", placeholders, Markdown, hidden characters |

AI meta text, placeholders and Markdown in plain text are serious errors, and so is a text that breaks off in the middle. With one of them, a text cannot be *Unique*. Everything else lowers the score, depending on how much filler there is per hundred words.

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

**Checked against human writing.** The tests run every rule against 120 sections of public-domain books, from Kafka and Fontane to Austen and Twain. If a rule fires in more than 5 % of them, the build fails. Only dashes and semicolons are exempt, because old books are full of them.

The rules draw on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) and on [humanizer](https://github.com/blader/humanizer) by blader. The German ones are Vincent's own, because German has its own tells, such as anglicised phrases, English quotation marks and title case.

## Your texts stay yours

| Where you check | What happens to your text |
|---|---|
| **In the browser** | It stays in your browser |
| **On the command line, or with the local MCP server** | It stays on your computer |
| **In your AI, over our address** | Our server in Nuremberg, Germany, checks it in memory and discards it right away. No storage, no logs, no training |
| **A web page** | The server loads the public page once and forgets it |

See for yourself in [`web/server/`](web/server/). What your AI provider does with a text is up to your contract with them.

## FAQ

### Before you try it

<details>
<summary><b>Is Vincent an AI detector?</b></summary>

No. He does not say who wrote a text, only what sounds generic. People write filler too, and a good AI text can be unique.

We tested that in the open: in 12 of 20 English texts written by an AI, Vincent found nothing at all. See the [100 texts and results](offener-test/).

</details>

<details>
<summary><b>Will my business text sound too casual?</b></summary>

No, it can stay formal. Vincent marks filler, not a factual tone or technical terms. "We take a holistic approach" becomes, for example, "We review purchasing, storage and shipping together". If you use a stock phrase on purpose, keep it: a score of 100 is not the goal.

</details>

<details>
<summary><b>Which languages does he know?</b></summary>

German and English. He detects the language himself. For any other language you get a note instead of a score, because a 100 would be misleading there.

</details>

<details>
<summary><b>How many words do I need?</b></summary>

The score starts to mean something from about 75 words. In a shorter text every phrase weighs heavily, but the findings still help.

</details>

<details>
<summary><b>What do the scores mean?</b></summary>

| Score | Verdict |
|---|---|
| 90 to 100 | Unique, if there is no serious error |
| 70 to 89 | A few phrases |
| Below 70 | Lots of filler |

</details>

### What he can and cannot do

<details>
<summary><b>Why does he not rewrite everything himself?</b></summary>

He works without a language model, so he stays free and you can trace every finding. He fixes the safe passages and writes a precise prompt for the rest. You or your AI do the rewording, and he checks the result.

</details>

<details>
<summary><b>Does he miss things?</b></summary>

Yes. Fixed rules catch fixed patterns. A fresh cliché slips through until someone adds a rule.

</details>

<details>
<summary><b>Can he check pages behind a login?</b></summary>

Not by address, and on purpose: you would have to give your password to our server. Paste the text instead, or use the "Check with Vincent" bookmark from [askvincent.app](https://askvincent.app/).

</details>

<details>
<summary><b>Why is he called Vincent?</b></summary>

After Vincent van Gogh, whose paintings nobody could mistake for anyone else's. That is the bar for a text, too. [More on the name](https://askvincent.app/why-vincent).

</details>

## Tell us what he missed

Found a cliché that slipped through, or a good sentence he marked? [Open an issue](https://github.com/artursopelnik/askvincent/issues/new) (needs a GitHub account) with the sentence. That is how new rules start.

<details>
<summary><b>Work on the code</b></summary>

| Folder | What is in it |
|---|---|
| [`cli/`](cli/) | Engine, rules (YAML with hit and miss examples), command line and local MCP server |
| [`web/`](web/) | The website (Astro), the page loader and the remote MCP server, shipped as one Docker container |
| [`plugins/askvincent/`](plugins/askvincent/) | The Claude Code plugin: the skill (when to check, how to rewrite, three rounds at most) and the MCP server |
| [`examples/`](examples/) | Before and after, generated from the current rules |

The rules exist once, in `cli/rules`. On build, `web/scripts/sync-engine.mjs` copies the engine and compiled rules into the website and the server. CI checks that the copies are current. After a rule change, `node examples/erzeugen.mjs` renews the examples.

```bash
cd cli && npm install && npm test   # every rule against its examples, plus engine and MCP tests
cd web && npm install && npm run dev
```

Deployment: Coolify with the Dockerfile in `web/`. Details in [`web/README.md`](web/README.md).

</details>

## License

[MIT](LICENSE) © [Artur Sopelnik](https://artursopelnik.de/). Made in Frankfurt.
