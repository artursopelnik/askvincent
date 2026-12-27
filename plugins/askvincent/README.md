# AskVincent for Claude

Vincent finds the filler phrases and AI patterns that make a text interchangeable. Claude rewrites only those passages, and Vincent checks the result. German and English, detected automatically. Fixed rules, no language model, no account, no API key.

## What is inside

- **A skill** that tells Claude how to work with Vincent: check, rewrite only the passages found, check again, three rounds at most. Facts, names and quotes stay as they are.
- **A remote MCP server** at `https://askvincent.app/mcp` with four tools that only read:
  - `check_text` returns a score from 0 to 100 and every passage with a hint
  - `check_url` loads one public page and checks its texts
  - `fix_safe` returns the text with safe corrections, such as dashes and quotation marks
  - `get_rules` lists the rules with examples

## Install and try it

```
/plugin install askvincent --marketplace artursopelnik/askvincent
```

Then ask in your own words:

> Check this product description with Vincent and rewrite what he finds.

## What is sent where

The text or address you want checked goes to askvincent.app, hosted by Hetzner in Germany. It is checked in memory and discarded right away: nothing is stored, logged or used for training. To limit requests per hour, the server counts per IP address, in memory only and for at most one hour. For page checks this count lasts up to 24 hours.

[Privacy policy](https://askvincent.app/privacy) · [Source code](https://github.com/artursopelnik/askvincent) · MIT license

## What it is not

Vincent describes a text, not its author. A low score does not prove that an AI wrote it.

Made by [Artur Sopelnik](https://artursopelnik.de/). Questions: [open an issue](https://github.com/artursopelnik/askvincent/issues).
