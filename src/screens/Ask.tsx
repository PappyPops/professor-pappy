import { useEffect, useState } from "react";
import PappyOwl from "../components/PappyOwl";
import { BigButton, Loading, PappySays, TopBar, go } from "../components/ui";
import { api, ApiError, type AskRow } from "../lib/api";
import { canListen, listenOnce, speak, stopSpeaking } from "../lib/speech";
import type { Learner } from "../App";

/** Pappy-approved wording (Dec 9, 2026). */
export const THANKS =
  "What a great question! You can ask me one question each day. I'm going to research this and get back to you tomorrow. Thank you for being so curious!";

const PICTURES: { emoji: string; label: string }[] = [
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

const FORMATS = [
  { id: "lesson", emoji: "📚", label: "Show me!" },
  { id: "quiz", emoji: "❓", label: "Quiz me!" },
  { id: "game", emoji: "🎲", label: "Play a game!" },
] as const;

type Stage = "loading" | "pick" | "format" | "thanks" | "tomorrow";

export default function Ask({ child }: { child: Learner }) {
  const [stage, setStage] = useState<Stage>("loading");
  const [today, setToday] = useState<AskRow | null>(null);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<"typed" | "spoken" | "picture">("typed");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const little = child.band === "seedling" || child.band === "sprout";

  useEffect(() => {
    api
      .askStatus()
      .then((r) => {
        if (r.askedToday) {
          setToday(r.history[0] ?? null);
          setStage("tomorrow");
        } else setStage("pick");
      })
      .catch(() => setStage("pick"));
    return () => stopSpeaking();
  }, []);

  useEffect(() => {
    if (stage === "pick") speak(`What do you want to learn about, ${child.name}? Tap a picture${canListen() ? ", or tap the microphone and tell me" : ""}!`);
    if (stage === "format") speak(`${text}! How should I teach you?`);
    if (stage === "thanks") speak(THANKS);
    if (stage === "tomorrow")
      speak(
        `You already asked me a question today${today ? `: ${today.text}` : ""}. I'm working on it! See you tomorrow!`,
      );
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const listen = async () => {
    setListening(true);
    const { result } = listenOnce();
    const heard = (await result).trim();
    setListening(false);
    if (heard) {
      setText(heard.charAt(0).toUpperCase() + heard.slice(1));
      setKind("spoken");
      setStage("format");
    } else speak("I didn't hear you. Try again, or tap a picture!");
  };

  const send = async (format: string) => {
    try {
      await api.ask(text, kind, format);
      setStage("thanks");
    } catch (e) {
      if (e instanceof ApiError && e.code === "already_asked_today") setStage("tomorrow");
      else setError("Oops! Something went wrong. Try again.");
    }
  };

  if (stage === "loading") return <Loading />;

  return (
    <main className="min-h-full flex flex-col">
      <TopBar onBack={() => go("/")} title="Ask Professor Pappy" />

      {stage === "pick" && (
        <div className="flex-1 grid grid-cols-[1fr_1.4fr] gap-8 px-8 pb-8">
          <div className="flex flex-col items-center justify-center gap-6">
            <PappySays text="What do you want to learn about?" size={110} />
            {canListen() && (
              <button
                type="button"
                onClick={listen}
                disabled={listening}
                aria-label="Tap and talk"
                className={
                  "grid h-40 w-40 place-items-center rounded-full text-7xl text-white shadow-[0_8px_0_rgba(0,0,0,0.18)] active:translate-y-1 " +
                  (listening ? "bg-berry animate-pulse" : "bg-pappy")
                }
              >
                🎤
              </button>
            )}
            {canListen() && (
              <p className="text-2xl font-bold text-ink-soft">{listening ? "I'm listening…" : "Tap and talk!"}</p>
            )}
            <form
              className="flex w-full max-w-md gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) {
                  setKind("typed");
                  setStage("format");
                }
              }}
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={300}
                placeholder={little ? "A grown-up can type here" : "Type your question"}
                aria-label="Type your question"
                className="flex-1 rounded-2xl border-4 border-sky/40 bg-white px-4 py-3 text-xl outline-none focus:border-sky"
              />
              <BigButton color="#3AA7E0" disabled={!text.trim()} onClick={() => {}} className="px-5">
                ✓
              </BigButton>
            </form>
          </div>

          <div className="grid grid-cols-3 content-center gap-[var(--gap)]">
            {PICTURES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setText(`Tell me about ${p.label.toLowerCase()}`);
                  setKind("picture");
                  setStage("format");
                }}
                className="flex flex-col items-center gap-1 rounded-[var(--radius)] bg-white py-4 shadow-[0_5px_0_rgba(0,0,0,0.12)] active:translate-y-1"
              >
                <span className="text-[calc(var(--tap)*0.85)] leading-none" aria-hidden>
                  {p.emoji}
                </span>
                <span className="text-xl font-extrabold text-ink">{p.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {stage === "format" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8 text-center">
          <p className="rounded-[var(--radius)] bg-white px-8 py-4 text-[length:var(--text-title)] font-extrabold text-ink shadow">
            “{text}”
          </p>
          <PappySays text="How should I teach you?" size={100} />
          <div className="flex gap-6">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => send(f.id)}
                className="flex w-56 flex-col items-center gap-2 rounded-[var(--radius)] bg-grass py-6 text-white shadow-[0_6px_0_rgba(0,0,0,0.18)] active:translate-y-1"
              >
                <span className="text-7xl leading-none" aria-hidden>
                  {f.emoji}
                </span>
                <span className="text-3xl font-extrabold">{f.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setStage("pick")} className="text-xl font-bold text-ink-soft underline">
            Pick something else
          </button>
          {error && <p className="text-xl font-bold text-berry">{error}</p>}
        </div>
      )}

      {(stage === "thanks" || stage === "tomorrow") && (
        <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8 text-center">
          <PappyOwl size={180} className="animate-bob" />
          <p className="max-w-3xl rounded-[var(--radius)] bg-white px-8 py-6 text-[length:var(--text-body)] font-bold leading-relaxed text-ink shadow">
            {stage === "thanks" ? (
              THANKS
            ) : (
              <>
                You already asked me a question today
                {today ? (
                  <>
                    : <span className="text-sky">“{today.text}”</span>
                  </>
                ) : null}
                . I'm working on it! See you tomorrow! 🌙
              </>
            )}
          </p>
          <BigButton onClick={() => go("/")} className="px-14 text-4xl py-3">
            Home 🏠
          </BigButton>
        </div>
      )}
    </main>
  );
}
