# Lesson library

Every lesson, slide deck, quiz, test and game Professor Pappy shows lives here as one JSON file.
Claude writes them in Pappy's Claude chats (no API key, no cost) and commits them; a push redeploys the site.

## Layout

```
library/
  modules/<subject>/<module-id>.json   one module per file (source of truth)
```
`npm run library` (also part of `npm run build`) validates every module and writes the served copies to
`public/library/` (index.json + modules/<id>.json). That folder is generated; don't edit or commit it.

Module shape: see `src/lib/types.ts` (`Module`, `Block`, `Question`, `Game`). Little-kid friendly extras:
`picture` and `count` blocks (emoji), picture choices `{ "emoji", "label" }`, `match` and `sort` games.
To answer a child's question, set `"forRequest": "<request id>"` (from "Copy for Claude") and usually
`"forChild": ["kid_adaya"]` — the hub then shows it as "Pappy answered your question!".

Module ids: `<subject>-<topic>-<format>-<band>-<nn>`, for example `science-volcanoes-lesson-sprout-01`.

## Rules every module follows

- Matches the envelope and body shapes in the plan doc ("JSON schemas for the modules").
- Every question, game item and taught idea carries a `conceptKey` like `science.volcanoes.magma-chamber`.
- Written for the module's band (Seedling 3–4, Sprout 5–6, Explorer 7–9, Adventurer 10–12, Scholar 13+).
- Content rules: age-appropriate; no violence detail, romance, horror, profanity or politics; no dangerous how-to;
  no links; never asks for personal information; pop culture taught as history and craft with no copied images,
  lyrics or long quotes.
- Diagrams are data for the app's own components, never raw SVG or HTML.
