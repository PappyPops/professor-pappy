// Validates every module in library/modules/**.json, then writes
// public/library/index.json and copies modules to public/library/modules/<id>.json.
// Runs before `vite build`; a bad module stops the build with a clear message.
import { readdirSync, readFileSync, mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { join, basename } from "node:path";

const SRC = "library/modules";
const OUT = "public/library";
const SUBJECTS = ["math", "science", "reading", "history", "geography", "art", "life"];
const BANDS = ["seedling", "sprout", "explorer", "adventurer", "scholar"];
const FORMATS = ["lesson", "quiz", "game"];
const BLOCKS = ["text", "picture", "count", "funFact", "vocab", "tryThis", "checkIn"];

const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".json")) files.push(p);
  }
})(SRC);

const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);
const str = (v) => typeof v === "string" && v.trim().length > 0;

function checkChoice(file, c, where) {
  if (typeof c === "string") return str(c) || fail(file, `${where}: empty choice`);
  if (!c || !str(c.emoji) || !str(c.label)) fail(file, `${where}: choice needs emoji + label`);
}

function checkQuestion(file, q, where) {
  if (!q || !str(q.prompt)) return fail(file, `${where}: missing prompt`);
  if (!str(q.explain)) fail(file, `${where}: missing explain`);
  if (!str(q.conceptKey)) fail(file, `${where}: missing conceptKey`);
  if (q.type === "mcq") {
    if (!Array.isArray(q.choices) || q.choices.length < 2) return fail(file, `${where}: needs 2+ choices`);
    q.choices.forEach((c, i) => checkChoice(file, c, `${where}.choices[${i}]`));
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length)
      fail(file, `${where}: answer index out of range`);
  } else if (q.type === "truefalse") {
    if (typeof q.answer !== "boolean") fail(file, `${where}: truefalse answer must be true/false`);
  } else fail(file, `${where}: unknown question type ${q.type}`);
}

const seen = new Set();
const index = [];
const mods = [];

for (const file of files) {
  let m;
  try {
    m = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(file, `bad JSON (${e.message})`);
    continue;
  }
  const id = basename(file, ".json");
  if (m.id !== id) fail(file, `id "${m.id}" must match file name "${id}"`);
  if (seen.has(m.id)) fail(file, `duplicate id ${m.id}`);
  seen.add(m.id);
  if (m.schemaVersion !== 1) fail(file, "schemaVersion must be 1");
  for (const k of ["title", "topic", "emoji", "pappySays"]) if (!str(m[k])) fail(file, `missing ${k}`);
  if (!SUBJECTS.includes(m.subject)) fail(file, `bad subject ${m.subject}`);
  if (!BANDS.includes(m.band)) fail(file, `bad band ${m.band}`);
  if (!FORMATS.includes(m.format)) fail(file, `bad format ${m.format}`);
  if (!Array.isArray(m.concepts) || !m.concepts.length) fail(file, "needs concepts[]");
  else m.concepts.forEach((c, i) => (!str(c.key) || !str(c.summary)) && fail(file, `concepts[${i}] needs key + summary`));

  if (m.format === "lesson") {
    const slides = m.body?.slides;
    if (!Array.isArray(slides) || !slides.length) fail(file, "lesson needs body.slides[]");
    else
      slides.forEach((s, si) => {
        if (!Array.isArray(s.blocks) || !s.blocks.length) return fail(file, `slide ${si} has no blocks`);
        s.blocks.forEach((b, bi) => {
          const w = `slide ${si} block ${bi}`;
          if (!BLOCKS.includes(b.kind)) return fail(file, `${w}: unknown kind ${b.kind}`);
          if (b.kind === "checkIn") checkQuestion(file, b.question, w);
          if (b.kind === "count" && !(Number.isInteger(b.n) && b.n > 0 && b.n <= 20)) fail(file, `${w}: count n 1-20`);
          if (["picture", "count"].includes(b.kind) && !str(b.emoji)) fail(file, `${w}: needs emoji`);
          if (["text", "funFact", "tryThis"].includes(b.kind) && !str(b.text)) fail(file, `${w}: needs text`);
        });
      });
  } else if (m.format === "quiz") {
    const qs = m.body?.questions;
    if (!Array.isArray(qs) || !qs.length) fail(file, "quiz needs body.questions[]");
    else qs.forEach((q, i) => checkQuestion(file, q, `question ${i}`));
  } else if (m.format === "game") {
    const g = m.body?.game;
    if (g?.type === "match") {
      if (!Array.isArray(g.pairs) || g.pairs.length < 2) fail(file, "match needs 2+ pairs");
      else
        g.pairs.forEach((p, i) => {
          checkChoice(file, p.left, `pair ${i} left`);
          checkChoice(file, p.right, `pair ${i} right`);
          if (!str(p.conceptKey)) fail(file, `pair ${i}: missing conceptKey`);
        });
    } else if (g?.type === "sort") {
      if (!str(g.prompt)) fail(file, "sort needs prompt");
      if (!Array.isArray(g.buckets) || g.buckets.length < 2) fail(file, "sort needs 2+ buckets");
      if (!Array.isArray(g.items) || g.items.length < 2) fail(file, "sort needs 2+ items");
      else
        g.items.forEach((it, i) => {
          if (!str(it.label) || !str(it.emoji)) fail(file, `item ${i}: needs label + emoji`);
          if (!Number.isInteger(it.bucket) || it.bucket < 0 || it.bucket >= (g.buckets?.length ?? 0))
            fail(file, `item ${i}: bucket out of range`);
          if (!str(it.conceptKey)) fail(file, `item ${i}: missing conceptKey`);
        });
    } else fail(file, `unknown game type ${g?.type}`);
  }

  const { schemaVersion, pappySays, body, ...summary } = m;
  index.push(summary);
  mods.push(m);
}

if (errors.length) {
  console.error(`\nLibrary check failed (${errors.length}):\n  ` + errors.join("\n  "));
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "modules"), { recursive: true });
for (const m of mods) writeFileSync(join(OUT, "modules", `${m.id}.json`), JSON.stringify(m));
index.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(join(OUT, "index.json"), JSON.stringify({ modules: index }));
console.log(`Library OK: ${mods.length} modules`);
