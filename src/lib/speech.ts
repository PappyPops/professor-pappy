/**
 * Professor Pappy's voice.
 *
 * Lines are pre-recorded (public/voice/<key>.ogg, made by scripts/voice.py with a
 * free offline voice). Anything not recorded — a child's own spoken question, say —
 * falls back to the tablet's built-in voice.
 *
 *   speak(...)  the child asked to hear it (tapped 🔊, a picture, a card): always plays
 *   say(...)    automatic narration: plays only when read-aloud is on for this child
 */
import { cleanForSpeech, pronounce, voiceKey } from "./lines.js";

let autoSpeak = true;
/** Read-aloud on/off for the current child (set by App from her profile). */
export const setAutoSpeak = (on: boolean) => {
  autoSpeak = on;
};
export const isAutoSpeak = () => autoSpeak;

/* ---------------- recorded voice ---------------- */

let recorded: Set<string> | null = null;
const manifest: Promise<void> =
  typeof window === "undefined"
    ? Promise.resolve()
    : fetch("/voice/manifest.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : { keys: [] }))
        .then((m: { keys: string[] }) => {
          recorded = new Set(m.keys);
        })
        .catch(() => {
          recorded = new Set();
        });

/* ---------------- built-in voice (backup) ---------------- */

const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
let deviceVoice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  if (!synth) return;
  const en = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  deviceVoice =
    en.find((v) => /en[-_]US/i.test(v.lang) && /male|guy|david|mark|tpd|iom|iol/i.test(v.name)) ??
    en.find((v) => /en[-_]US/i.test(v.lang)) ??
    en[0] ??
    null;
}
if (synth) {
  pickVoice();
  synth.addEventListener?.("voiceschanged", pickVoice);
}

function deviceSay(text: string): Promise<void> {
  return new Promise((resolve) => {
    if (!synth) return resolve();
    const u = new SpeechSynthesisUtterance(pronounce(text));
    if (deviceVoice) u.voice = deviceVoice;
    u.lang = deviceVoice?.lang ?? "en-US";
    u.rate = 0.95;
    u.pitch = 0.85; // a touch lower: more grandpa
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

/* ---------------- playback queue ---------------- */

let run = 0; // bumps on every new speak/stop so older sequences quit
let current: HTMLAudioElement | null = null;

export function stopSpeaking() {
  run++;
  if (current) {
    current.pause();
    current = null;
  }
  synth?.cancel();
}

function playFile(key: string, myRun: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (myRun !== run) return resolve(true);
    const a = new Audio(`/voice/${key}.ogg`);
    current = a;
    a.onended = () => resolve(true);
    a.onerror = () => resolve(false);
    a.play().catch(() => resolve(false));
  });
}

async function playParts(parts: string[]) {
  stopSpeaking();
  const myRun = run;
  await manifest;
  for (const raw of parts) {
    const text = cleanForSpeech(raw ?? "");
    if (!text) continue;
    if (myRun !== run) return;
    const key = voiceKey(text);
    const ok = recorded?.has(key) ? await playFile(key, myRun) : false;
    if (!ok && myRun === run) await deviceSay(text);
  }
}

/** Speak because the child asked (a tap). One string, or several clips in a row. */
export function speak(parts: string | string[]) {
  void playParts(Array.isArray(parts) ? parts : [parts]);
}

/** Narrate automatically, only if read-aloud is on for this child. */
export function say(parts: string | string[]) {
  if (autoSpeak) speak(parts);
}

export const canSpeak = () => true;

/* ---------------- listening (microphone) ---------------- */

type Rec = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
};

function recognizer(): Rec | null {
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export const canListen = () => typeof window !== "undefined" && !!recognizer();

/** Listen for one phrase. Resolves with what was heard, or "" if nothing. */
export function listenOnce(): { result: Promise<string>; stop: () => void } {
  const rec = recognizer();
  if (!rec) return { result: Promise.resolve(""), stop: () => {} };
  stopSpeaking();
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let heard = "";
  const result = new Promise<string>((resolve) => {
    rec.onresult = (e) => {
      heard = e.results[0]?.[0]?.transcript ?? "";
    };
    rec.onerror = () => resolve(heard);
    rec.onend = () => resolve(heard);
  });
  rec.start();
  return { result, stop: () => rec.stop() };
}
