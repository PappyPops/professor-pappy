# Professor Pappy — notes for Claude

Homeschool web app Pappy (Corey) is building for his granddaughters. Plan doc:
https://claude.ai/artifact/R8YZ2xCReguEgGBeLh6rNU

## Stack
- React 19 + Vite + Tailwind v4 (`src/`), a Cloudflare Worker (`worker/index.ts`, serves `/api/*`; static files from `dist/`), Cloudflare D1 (binding `DB`).
- `wrangler.toml` holds the D1 binding; Cloudflare Workers Builds runs `npm run build` then `npx wrangler deploy` on each push.
- D1 database `professor-pappy`, id `b6d100c5-6292-4e95-830f-977b9fc1f8b0`, in Pappy's Cloudflare account "Dealershiptoolbox"
  (account id dda044fd10595b83e15b396de1c0322e). Auto-provisioned on deploy (no database_id in wrangler.toml).
  The Worker creates its tables and seeds the girls on first request (`worker/schema.ts`); keep it in step with `migrations/`.
- Claude has two Cloudflare connectors: use the one labeled "Dealershiptoolbox" (tool prefix `Cloudflare_Developer_Platform_d715360c`).
  The other one is a different account (escrow-extract) holding an unused stray D1 "professor-pappy" (2266c825-...).

## Hard rules
- Keep it free: NO Claude API key and no paid services in V1. Lessons are pre-written JSON in `library/`.
- Never touch Pappy's Supabase projects (Betting Desk, Dealership Protection Choice Menu).
- Target device: COLORROOM C30 kids tablet (Android 15, 10.1" 1280x800, budget Unisoc T606), Chrome,
  landscape first. Keep bundles small, animations calm, no heavy libraries.
- Age bands drive both content and UI via `data-band` on `<html>` and CSS variables in `src/index.css`.
- "Ask Professor Pappy": one request per child per day (enforced by UNIQUE(child_id, asked_on) in request_log),
  answered next day. Approved message: "What a great question! You can ask me one question each day. I'm going
  to research this and get back to you tomorrow. Thank you for being so curious!"
- Public endpoints never return children's names or data without the tablet cookie or dashboard PIN.

## Lessons
- Source modules: `library/modules/<subject>/<id>.json` (rules in `library/README.md`, types in `src/lib/types.ts`).
- Children: Selah `kid_selah` (Seedling, read-aloud on), Adaya `kid_adaya` (set to Explorer, read-aloud off —
  she's ahead; write her new lessons at Explorer level in short, readable sentences).
- A child sees her level + the level below (review) + the next level if Stretch is on.
- Pappy pastes "Copy for Claude" text from the dashboard: write one module per waiting question with
  `forRequest` = its id and `forChild`, build (`npm run build` must pass), commit, push.

## Voice
- Professor Pappy's voice is pre-recorded with Piper (free, offline), voice `en_US-john-medium`, pace 1.02
  (Pappy picked John, "slightly faster"). Files: `public/voice/<key>.ogg` + `manifest.json` (committed).
- Every spoken line comes from `src/lib/lines.js` (app phrases) or library modules. After adding or editing
  lessons, re-record: `node scripts/voice-lines.mjs > /tmp/lines.json && python3 scripts/voice.py /tmp/lines.json --voice-dir ~/voices`
  (needs `pip install piper-tts` and the voice model from huggingface rhasspy/piper-voices en/en_US/john/medium).
  Unrecorded text falls back to the tablet's built-in voice.
- Selah is pronounced SAY-lah (`pronounce()` in lines.js). Read-aloud is per child (dashboard); Adaya's is off.

## Commands
- `npm run dev` · `npm run build` · `npm run typecheck`
