/**
 * Read-aloud and listening, using the tablet's built-in speech features (free).
 * Chrome on Android supports both; if either is missing the app still works.
 */

const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;

let voice: SpeechSynthesisVoice | null = null;
function pickVoice() {
  if (!synth) return;
  const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  voice =
    voices.find((v) => /en[-_]US/i.test(v.lang) && /google|natural|enhanced/i.test(v.name)) ??
    voices.find((v) => /en[-_]US/i.test(v.lang)) ??
    voices[0] ??
    null;
}
if (synth) {
  pickVoice();
  synth.addEventListener?.("voiceschanged", pickVoice);
}

export const canSpeak = () => !!synth;

/** Speak text in Professor Pappy's warm, unhurried voice. Cancels anything already speaking. */
export function speak(text: string, onEnd?: () => void) {
  if (!synth || !text.trim()) {
    onEnd?.();
    return;
  }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[_*#]/g, ""));
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "en-US";
  u.rate = 0.88;
  u.pitch = 1.0;
  if (onEnd) u.onend = () => onEnd();
  synth.speak(u);
}

export function stopSpeaking() {
  synth?.cancel();
}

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
