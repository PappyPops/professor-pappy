// Lists every line Professor Pappy can say (app phrases + every library module)
// as JSON [{ key, text }] for scripts/voice.py to record.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { appLines, moduleLines, cleanForSpeech, pronounce, voiceKey } from "../src/lib/lines.js";

const files = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json")) files.push(p);
  }
})("library/modules");

const lines = [...appLines()];
for (const f of files) lines.push(...moduleLines(JSON.parse(readFileSync(f, "utf8"))));

const byKey = new Map();
for (const t of lines) {
  const text = cleanForSpeech(t ?? "");
  if (text) byKey.set(voiceKey(text), text);
}
process.stdout.write(JSON.stringify([...byKey].map(([key, text]) => ({ key, text, say: pronounce(text) }))));
