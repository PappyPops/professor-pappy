// Everything Professor Pappy says out loud, in one place.
// Shared by the app (src/) and the voice recorder (scripts/voice.mjs), so every
// line here and in the lesson library can be recorded ahead of time. Text that
// isn't recorded (a child's spoken question, a new name) falls back to the
// tablet's built-in voice.

/** Names the recorder pre-records name lines for. */
export const NAMES = ["Adaya", "Selah"];

export const CHEERS = ["Great job!", "You got it!", "Hooray!", "Super smart!", "Way to go!", "Yes! Nice work!"];

/** Fixed phrases. */
export const P = {
  greatChoice: "Great choice!",
  tryAgain: "Hmm, not quite. Try again!",
  goodTry: "Good try!",
  matchDefault: "Match each one to its partner!",
  tapLeftFirst: "First tap one on the left!",
  oopsAnother: "Oops! Try another one.",
  matchedAll: "You matched them all!",
  sortTryAnother: "Hmm, try another one!",
  allSorted: "All sorted! Great job!",
  funFact: "Fun fact!",
  tryThis: "Try this!",
  whatToLearn: "What do you want to learn about?",
  howTeach: "How should I teach you?",
  didntHear: "I didn't hear you. Try again, or tap a picture!",
  alreadyAsked: "You already asked me a question today. I'm working on it! See you tomorrow!",
  notFound: "Oops! I couldn't find that one. Let's go back home.",
};

/** Pappy-approved wording (Dec 9, 2026). */
export const THANKS =
  "What a great question! You can ask me one question each day. I'm going to research this and get back to you tomorrow. Thank you for being so curious!";

/** Lines with a child's name in them. */
export const named = {
  avatarHello: (n) => `Hi ${n}! I'm Professor Pappy. Pick an animal buddy to learn with you!`,
  greetAnswered: (n) => `Hi ${n}! I answered your question! Tap the gold card to see it.`,
  greetUpNext: (n) => `Hi ${n}! Ready for an adventure? Tap the big card to start!`,
  greetAllDone: (n) => `Hi ${n}! You finished everything! Ask me a question for something new.`,
  askPick: (n) => `What do you want to learn about, ${n}? Tap a picture, or tap the microphone and tell me!`,
  askPickNoMic: (n) => `What do you want to learn about, ${n}? Tap a picture!`,
  finishPerfect: (n) => `Wow, ${n}! You got every one right! You earned two stars!`,
  finishStar: (n) => `Great work, ${n}! You earned a star!`,
};

/** The picture cards on the Ask screen and the question each one sends. */
export const PICTURE_TOPICS = [
  { emoji: "🦖", label: "Dinosaurs" },
  { emoji: "🚀", label: "Space" },
  { emoji: "🐛", label: "Bugs" },
  { emoji: "🚒", label: "Fire trucks" },
  { emoji: "🌦️", label: "Weather" },
  { emoji: "🐠", label: "The ocean" },
  { emoji: "🐾", label: "Animals" },
  { emoji: "🌸", label: "Flowers" },
  { emoji: "🌋", label: "Volcanoes" },
  { emoji: "🎵", label: "Music" },
  { emoji: "🏰", label: "Castles" },
  { emoji: "🍎", label: "Food" },
];
export const topicQuestion = (label) => `Tell me about ${label.toLowerCase()}`;

export const SUBJECT_LABELS = ["Reading", "Math", "Science", "Our World", "Long Ago", "Art & Music", "Life Skills"];
export const FORMAT_LABELS = ["Show me!", "Quiz me!", "Play a game!"];

/** What Pappy reads for one lesson slide, as separate clips. */
export function slideParts(slide) {
  if (slide.say) return [slide.say];
  const parts = [];
  if (slide.heading) parts.push(slide.heading);
  for (const b of slide.blocks) {
    if (b.kind === "text") parts.push(b.text);
    if (b.kind === "picture" && b.caption) parts.push(b.caption);
    if (b.kind === "count" && b.caption) parts.push(b.caption);
    if (b.kind === "funFact") parts.push(P.funFact, b.text);
    if (b.kind === "vocab") parts.push(`${b.word}. ${b.meaning}`);
    if (b.kind === "tryThis") parts.push(P.tryThis, b.text);
  }
  return parts;
}

const choiceLabel = (c) => (typeof c === "string" ? c : c.label);

/** Every line a module can say: used by the recorder. */
export function moduleLines(m) {
  const out = [m.title, m.pappySays];
  const q = (x) => {
    out.push(x.prompt, x.explain);
    if (x.type === "mcq") x.choices.forEach((c) => out.push(choiceLabel(c)));
  };
  if (m.format === "lesson")
    for (const s of m.body.slides) {
      out.push(...slideParts(s));
      for (const b of s.blocks) if (b.kind === "checkIn") q(b.question);
    }
  if (m.format === "quiz") m.body.questions.forEach(q);
  if (m.format === "game") {
    const g = m.body.game;
    if (g.type === "match") {
      out.push(g.prompt ?? P.matchDefault);
      g.pairs.forEach((p) => out.push(choiceLabel(p.left), choiceLabel(p.right)));
    } else {
      out.push(g.prompt, `${g.prompt} ${g.items[0]?.label ?? ""}`);
      g.items.forEach((i) => out.push(i.label, `${g.prompt} ${i.label}!`));
      g.buckets.forEach((b) => out.push(b.label));
    }
  }
  return out;
}

/** Every fixed line in the app (with each known name filled in). */
export function appLines() {
  const out = [...CHEERS, ...Object.values(P), THANKS, ...SUBJECT_LABELS, ...FORMAT_LABELS, "Read it to me"];
  for (const n of NAMES) for (const f of Object.values(named)) out.push(f(n));
  for (const t of PICTURE_TOPICS) out.push(topicQuestion(t.label), t.label);
  return out;
}

/** Text as it is keyed and spoken: no emoji or markup, tidy spaces. */
export function cleanForSpeech(text) {
  return String(text)
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, "")
    .replace(/[_*#“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Stable short key for a line (cyrb53 hash), the same in Node and the browser. */
export function voiceKey(text) {
  const str = cleanForSpeech(text).toLowerCase();
  let h1 = 0xdeadbeef ^ 7,
    h2 = 0x41c6ce57 ^ 7;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** How lines should sound: names (Selah is SAY-lah) and math written out. */
export function pronounce(text) {
  return text
    .replace(/\bSelah\b/g, "Say-lah")
    .replace(/(\d)\s*¢/g, (_, d) => (d === "1" ? "1 cent" : `${d} cents`))
    .replace(/\s\+\s/g, " plus ")
    .replace(/\s[−-]\s/g, " minus ")
    .replace(/\s=\s/g, " equals ")
    .replace(/\s\?(\s|$)/g, " what$1")
    .replace(/\s+/g, " ")
    .trim();
}
