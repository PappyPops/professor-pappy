# Lesson library

Every lesson, slide deck, quiz, test and game Professor Pappy shows lives here as one JSON file.
Claude writes them in Pappy's Claude chats (no API key, no cost) and commits them; a push redeploys the site.

## Layout

```
library/
  modules/<subject>/<module-id>.json   one module per file
  index.json                           generated list of all modules (id, subject, topic, format, band, concepts)
```

Module ids: `<subject>-<topic>-<format>-<band>-<nn>`, for example `science-volcanoes-lesson-sprout-01`.

## Rules every module follows

- Matches the envelope and body shapes in the plan doc ("JSON schemas for the modules").
- Every question, game item and taught idea carries a `conceptKey` like `science.volcanoes.magma-chamber`.
- Written for the module's band (Seedling 3–4, Sprout 5–6, Explorer 7–9, Adventurer 10–12, Scholar 13+).
- Content rules: age-appropriate; no violence detail, romance, horror, profanity or politics; no dangerous how-to;
  no links; never asks for personal information; pop culture taught as history and craft with no copied images,
  lyrics or long quotes.
- Diagrams are data for the app's own components, never raw SVG or HTML.
