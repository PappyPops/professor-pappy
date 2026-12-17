import { useEffect, useMemo, useRef, useState } from "react";
import PappyOwl from "../components/PappyOwl";
import { BigButton, Loading, PappySays, SpeakButton, TopBar, go } from "../components/ui";
import { api, loadModule } from "../lib/api";
import { speak, stopSpeaking } from "../lib/speech";
import {
  choiceEmoji,
  choiceLabel,
  type Block,
  type Choice,
  type Game,
  type Module,
  type Question,
  type Slide,
} from "../lib/types";
import type { Learner } from "../App";

const CHEERS = ["Great job!", "You got it!", "Hooray!", "Super smart!", "Way to go!", "Yes! Nice work!"];
const cheer = () => CHEERS[Math.floor(Math.random() * CHEERS.length)];

function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

type Score = { score: number; max: number; missed: string[] };

/** Loads a module, shows its intro, runs it, then records the result. */
export default function Player({ child, moduleId }: { child: Learner; moduleId?: string }) {
  const [mod, setMod] = useState<Module | null>(null);
  const [failed, setFailed] = useState(false);
  const [stage, setStage] = useState<"intro" | "play" | "done">("intro");
  const [result, setResult] = useState<Score | null>(null);
  const little = child.band === "seedling" || child.band === "sprout";

  useEffect(() => {
    if (!moduleId) return;
    loadModule(moduleId).then(setMod).catch(() => setFailed(true));
    return () => stopSpeaking();
  }, [moduleId]);

  useEffect(() => {
    if (mod && stage === "intro") {
      const t = setTimeout(() => speak(`${mod.title}. ${mod.pappySays}`), 300);
      return () => clearTimeout(t);
    }
  }, [mod, stage]);

  const finish = (s: Score) => {
    if (!mod) return;
    setResult(s);
    setStage("done");
    api
      .complete({
        moduleId: mod.id,
        subject: mod.subject,
        topic: mod.topic,
        format: mod.format,
        band: mod.band,
        score: s.score,
        max: s.max,
        missed: s.missed,
        concepts: mod.concepts,
      })
      .catch(() => {});
  };

  if (failed)
    return (
      <main className="h-full grid place-items-center gap-6 p-8 text-center">
        <PappySays text="Oops! I couldn't find that one. Let's go back home." />
        <BigButton onClick={() => go("/")}>Home</BigButton>
      </main>
    );
  if (!mod) return <Loading />;

  const exit = () => {
    stopSpeaking();
    go(`/subject/${mod.subject}`);
  };

  if (stage === "intro")
    return (
      <main className="min-h-full flex flex-col">
        <TopBar onBack={exit} />
        <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8 text-center">
          <div className="text-[9rem] leading-none" aria-hidden>
            {mod.emoji}
          </div>
          <h1 className="font-extrabold text-[length:var(--text-title)] text-ink">{mod.title}</h1>
          <PappySays text={mod.pappySays} size={100} />
          <BigButton onClick={() => setStage("play")} color="#5BB85D" className="px-16 text-4xl py-4">
            Let's go! ▶
          </BigButton>
        </div>
      </main>
    );

  if (stage === "done" && result)
    return <Finish child={child} mod={mod} result={result} />;

  return (
    <main className="min-h-full flex flex-col">
      <TopBar onBack={exit} title={mod.title} />
      {mod.format === "lesson" && <Lesson slides={mod.body.slides} little={little} onDone={finish} />}
      {mod.format === "quiz" && <Quiz questions={mod.body.questions} little={little} onDone={finish} />}
      {mod.format === "game" && <GameView game={mod.body.game} little={little} onDone={finish} />}
    </main>
  );
}

/* ================= lesson ================= */

function slideSpeech(s: Slide): string {
  if (s.say) return s.say;
  const parts: string[] = [];
  if (s.heading) parts.push(s.heading);
  for (const b of s.blocks) {
    if (b.kind === "text") parts.push(b.text);
    if (b.kind === "picture" && b.caption) parts.push(b.caption);
    if (b.kind === "count" && b.caption) parts.push(b.caption);
    if (b.kind === "funFact") parts.push(`Fun fact! ${b.text}`);
    if (b.kind === "vocab") parts.push(`${b.word}. ${b.meaning}`);
    if (b.kind === "tryThis") parts.push(`Try this! ${b.text}`);
  }
  return parts.join(" ");
}

function Lesson({ slides, little, onDone }: { slides: Slide[]; little: boolean; onDone: (s: Score) => void }) {
  const [i, setI] = useState(0);
  const [answered, setAnswered] = useState<Record<number, boolean>>({});
  const tally = useRef<{ right: number; max: number; missed: string[] }>({ right: 0, max: 0, missed: [] });
  const slide = slides[i];
  const check = slide.blocks.find((b): b is Extract<Block, { kind: "checkIn" }> => b.kind === "checkIn");
  const canNext = !check || answered[i];

  useEffect(() => {
    if (little) {
      const t = setTimeout(() => speak(slideSpeech(slide)), 250);
      return () => clearTimeout(t);
    }
  }, [i, little, slide]);

  const next = () => {
    if (i < slides.length - 1) setI(i + 1);
    else onDone({ score: tally.current.right, max: tally.current.max, missed: tally.current.missed });
  };

  return (
    <div className="flex-1 flex flex-col px-8 pb-6">
      <div className="flex-1 flex flex-col items-center justify-center gap-[var(--gap)] text-center">
        {slide.heading && (
          <h2 className="flex items-center gap-4 font-extrabold text-[length:var(--text-title)] text-ink">
            {slide.heading}
            <SpeakButton text={slideSpeech(slide)} />
          </h2>
        )}
        {slide.blocks.map((b, k) => (
          <BlockView
            key={`${i}-${k}`}
            block={b}
            little={little}
            onAnswer={(firstTry, key) => {
              if (answered[i]) return;
              tally.current.max += 1;
              if (firstTry) tally.current.right += 1;
              else tally.current.missed.push(key);
              setAnswered((a) => ({ ...a, [i]: true }));
            }}
          />
        ))}
      </div>
      <nav className="flex items-center justify-between gap-6 pt-4">
        <BigButton onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} color="#6B6159" ariaLabel="Back">
          ◀
        </BigButton>
        <Dots n={slides.length} at={i} />
        <BigButton onClick={next} disabled={!canNext} color="#5BB85D" className="px-10">
          {i < slides.length - 1 ? "Next ▶" : "Finish ⭐"}
        </BigButton>
      </nav>
    </div>
  );
}

function Dots({ n, at }: { n: number; at: number }) {
  return (
    <div className="flex gap-3" aria-label={`Page ${at + 1} of ${n}`}>
      {Array.from({ length: n }, (_, k) => (
        <span key={k} className={"h-4 w-4 rounded-full " + (k <= at ? "bg-pappy" : "bg-ink/15")} />
      ))}
    </div>
  );
}

function BlockView({
  block,
  little,
  onAnswer,
}: {
  block: Block;
  little: boolean;
  onAnswer: (firstTry: boolean, conceptKey: string) => void;
}) {
  switch (block.kind) {
    case "text":
      return <p className="max-w-4xl text-[length:var(--text-body)] font-semibold leading-relaxed text-ink">{block.text}</p>;
    case "picture":
      return (
        <figure className="flex flex-col items-center gap-2">
          <div className="text-[8rem] leading-none" aria-hidden>
            {block.emoji}
          </div>
          {block.caption && (
            <figcaption className="text-[length:var(--text-body)] font-bold text-ink">{block.caption}</figcaption>
          )}
        </figure>
      );
    case "count":
      return (
        <figure className="flex flex-col items-center gap-3">
          <div className="flex flex-wrap justify-center gap-4 max-w-4xl">
            {Array.from({ length: block.n }, (_, k) => (
              <span key={k} className="text-[5rem] leading-none" aria-hidden>
                {block.emoji}
              </span>
            ))}
          </div>
          {block.caption && (
            <figcaption className="text-[length:var(--text-body)] font-bold text-ink">{block.caption}</figcaption>
          )}
        </figure>
      );
    case "funFact":
      return (
        <div className="max-w-3xl rounded-[var(--radius)] bg-sun/30 px-6 py-4 text-[length:var(--text-body)] font-semibold text-ink">
          <span className="font-extrabold">✨ Fun fact! </span>
          {block.text}
        </div>
      );
    case "vocab":
      return (
        <div className="max-w-3xl rounded-[var(--radius)] bg-white px-6 py-4 shadow text-[length:var(--text-body)]">
          <span className="font-extrabold text-sky">{block.word}</span>
          <span className="text-ink"> means {block.meaning}</span>
        </div>
      );
    case "tryThis":
      return (
        <div className="max-w-3xl rounded-[var(--radius)] bg-grass/20 px-6 py-4 text-[length:var(--text-body)] font-semibold text-ink">
          <span className="font-extrabold">🙌 Try this! </span>
          {block.text}
        </div>
      );
    case "checkIn":
      return <QuestionView q={block.question} little={little} retry onAnswered={onAnswer} />;
  }
}

/* ================= questions ================= */

function QuestionView({
  q,
  little,
  retry,
  onAnswered,
  speakPrompt = false,
}: {
  q: Question;
  little: boolean;
  retry: boolean; // keep trying until right (little ones) vs. reveal the answer
  onAnswered: (firstTry: boolean, conceptKey: string) => void;
  speakPrompt?: boolean;
}) {
  const choices: Choice[] = q.type === "mcq" ? q.choices : [{ emoji: "👍", label: "True" }, { emoji: "👎", label: "False" }];
  const correctIdx = q.type === "mcq" ? q.answer : q.answer ? 0 : 1;
  const [wrong, setWrong] = useState<number[]>([]);
  const [solved, setSolved] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (speakPrompt && little) {
      const t = setTimeout(() => speak(q.prompt), 300);
      return () => clearTimeout(t);
    }
  }, [q, little, speakPrompt]);

  const pick = (k: number) => {
    if (solved || revealed) return;
    if (k === correctIdx) {
      setSolved(true);
      speak(`${cheer()} ${q.explain}`);
      onAnswered(wrong.length === 0, q.conceptKey);
    } else if (retry) {
      setWrong((w) => [...w, k]);
      speak("Hmm, not quite. Try again!");
    } else {
      setWrong((w) => [...w, k]);
      setRevealed(true);
      speak(`Good try! The answer is ${choiceLabel(choices[correctIdx])}. ${q.explain}`);
      onAnswered(false, q.conceptKey);
    }
  };

  const cols = choices.length <= 2 ? "grid-cols-2" : choices.length === 3 ? "grid-cols-3" : "grid-cols-2";

  return (
    <div className="flex w-full max-w-5xl flex-col items-center gap-[var(--gap)]">
      {q.picture && (
        <div className="text-[6rem] leading-none" aria-hidden>
          {q.picture}
        </div>
      )}
      <div className="flex items-center gap-4">
        <p className="text-[length:var(--text-title)] font-extrabold leading-tight text-ink">{q.prompt}</p>
        <SpeakButton text={q.prompt} />
      </div>
      <div className={`grid ${cols} w-full gap-[var(--gap)]`}>
        {choices.map((c, k) => {
          const isRight = (solved || revealed) && k === correctIdx;
          const isWrong = wrong.includes(k);
          const emoji = choiceEmoji(c);
          return (
            <button
              key={k}
              type="button"
              onClick={() => pick(k)}
              className={
                "flex flex-col items-center justify-center gap-2 rounded-[var(--radius)] px-4 py-4 shadow-[0_6px_0_rgba(0,0,0,0.15)] active:translate-y-1 min-h-[calc(var(--tap)*1.5)] " +
                (isRight
                  ? "bg-grass text-white ring-8 ring-grass/40"
                  : isWrong
                    ? "bg-berry/20 text-ink/50"
                    : "bg-white text-ink")
              }
            >
              {emoji && (
                <span className="text-[calc(var(--tap)*0.9)] leading-none" aria-hidden>
                  {emoji}
                </span>
              )}
              <span className="text-[length:var(--text-body)] font-extrabold">{choiceLabel(c)}</span>
            </button>
          );
        })}
      </div>
      {(solved || revealed) && (
        <p className="max-w-3xl rounded-[var(--radius)] bg-white px-6 py-3 text-[length:var(--text-body)] font-semibold text-ink shadow">
          {solved ? "🎉 " : "💡 "}
          {q.explain}
        </p>
      )}
    </div>
  );
}

/* ================= quiz ================= */

function Quiz({ questions, little, onDone }: { questions: Question[]; little: boolean; onDone: (s: Score) => void }) {
  const [i, setI] = useState(0);
  const [done, setDone] = useState(false);
  const tally = useRef({ right: 0, missed: [] as string[] });

  const next = () => {
    if (i < questions.length - 1) {
      setI(i + 1);
      setDone(false);
    } else onDone({ score: tally.current.right, max: questions.length, missed: tally.current.missed });
  };

  return (
    <div className="flex-1 flex flex-col px-8 pb-6">
      <div className="flex-1 flex items-center justify-center">
        <QuestionView
          key={i}
          q={questions[i]}
          little={little}
          retry={little}
          speakPrompt
          onAnswered={(firstTry, key) => {
            if (firstTry) tally.current.right += 1;
            else tally.current.missed.push(key);
            setDone(true);
          }}
        />
      </div>
      <nav className="flex items-center justify-between pt-4">
        <span />
        <Dots n={questions.length} at={i} />
        <BigButton onClick={next} disabled={!done} color="#5BB85D" className="px-10">
          {i < questions.length - 1 ? "Next ▶" : "Finish ⭐"}
        </BigButton>
      </nav>
    </div>
  );
}

/* ================= games ================= */

function GameView({ game, little, onDone }: { game: Game; little: boolean; onDone: (s: Score) => void }) {
  if (game.type === "match") return <MatchGame game={game} little={little} onDone={onDone} />;
  return <SortGame game={game} little={little} onDone={onDone} />;
}

function Tile({
  c,
  state,
  onClick,
}: {
  c: Choice;
  state: "idle" | "picked" | "matched" | "oops";
  onClick: () => void;
}) {
  const emoji = choiceEmoji(c);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state === "matched"}
      className={
        "flex items-center justify-center gap-3 rounded-[var(--radius)] px-4 shadow-[0_5px_0_rgba(0,0,0,0.15)] active:translate-y-1 min-h-[calc(var(--tap)*1.15)] transition-colors " +
        (state === "matched"
          ? "bg-grass/80 text-white opacity-60"
          : state === "picked"
            ? "bg-sky text-white ring-8 ring-sky/30"
            : state === "oops"
              ? "bg-berry text-white"
              : "bg-white text-ink")
      }
    >
      {emoji && (
        <span className="text-[calc(var(--tap)*0.7)] leading-none" aria-hidden>
          {emoji}
        </span>
      )}
      <span className="text-[length:var(--text-body)] font-extrabold">{choiceLabel(c)}</span>
    </button>
  );
}

/** Tap something on the left, then its partner on the right. */
function MatchGame({
  game,
  little,
  onDone,
}: {
  game: Extract<Game, { type: "match" }>;
  little: boolean;
  onDone: (s: Score) => void;
}) {
  const right = useMemo(() => shuffle(game.pairs.map((_, k) => k)), [game]);
  const [picked, setPicked] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [oops, setOops] = useState<number | null>(null);
  const missed = useRef(new Set<string>());
  const prompt = game.prompt ?? "Match each one to its partner!";

  useEffect(() => {
    if (little) speak(prompt);
  }, [little, prompt]);

  const tapRight = (k: number) => {
    if (picked === null) {
      speak("First tap one on the left!");
      return;
    }
    if (k === picked) {
      const m = new Set(matched).add(k);
      setMatched(m);
      setPicked(null);
      if (m.size === game.pairs.length) {
        speak("You matched them all!");
        setTimeout(
          () =>
            onDone({
              score: game.pairs.length - missed.current.size,
              max: game.pairs.length,
              missed: [...missed.current],
            }),
          1200,
        );
      } else speak(cheer());
    } else {
      missed.current.add(game.pairs[picked].conceptKey);
      setOops(k);
      speak("Oops! Try another one.");
      setTimeout(() => setOops(null), 600);
    }
  };

  return (
    <div className="flex-1 flex flex-col gap-4 px-8 pb-6">
      <div className="flex items-center justify-center gap-4">
        <p className="text-[length:var(--text-body)] font-extrabold text-ink">{prompt}</p>
        <SpeakButton text={prompt} size={48} />
      </div>
      <div className="flex-1 grid grid-cols-2 gap-x-16 gap-y-[var(--gap)] content-center">
        <div className="flex flex-col gap-[var(--gap)]">
          {game.pairs.map((p, k) => (
            <Tile
              key={k}
              c={p.left}
              state={matched.has(k) ? "matched" : picked === k ? "picked" : "idle"}
              onClick={() => {
                setPicked(k);
                speak(choiceLabel(p.left));
              }}
            />
          ))}
        </div>
        <div className="flex flex-col gap-[var(--gap)]">
          {right.map((k) => (
            <Tile
              key={k}
              c={game.pairs[k].right}
              state={matched.has(k) ? "matched" : oops === k ? "oops" : "idle"}
              onClick={() => tapRight(k)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** One thing at a time: tap the basket it belongs in. */
function SortGame({
  game,
  little,
  onDone,
}: {
  game: Extract<Game, { type: "sort" }>;
  little: boolean;
  onDone: (s: Score) => void;
}) {
  const items = useMemo(() => shuffle(game.items), [game]);
  const [i, setI] = useState(0);
  const [oops, setOops] = useState<number | null>(null);
  const [placed, setPlaced] = useState<number[][]>(() => game.buckets.map(() => []));
  const missed = useRef(new Set<string>());
  const item = items[i];

  useEffect(() => {
    if (!item) return;
    const t = setTimeout(() => speak(i === 0 ? `${game.prompt} ${item.label}!` : item.label), 250);
    return () => clearTimeout(t);
  }, [i, item, game.prompt]);

  const choose = (b: number) => {
    if (!item) return;
    if (b === item.bucket) {
      setPlaced((p) => p.map((arr, k) => (k === b ? [...arr, i] : arr)));
      if (i === items.length - 1) {
        speak("All sorted! Great job!");
        setTimeout(
          () => onDone({ score: items.length - missed.current.size, max: items.length, missed: [...missed.current] }),
          1200,
        );
        setI(i + 1);
      } else {
        speak(cheer());
        setTimeout(() => setI(i + 1), 700);
      }
    } else {
      missed.current.add(item.conceptKey);
      setOops(b);
      speak("Hmm, try another one!");
      setTimeout(() => setOops(null), 600);
    }
  };

  return (
    <div className="flex-1 flex flex-col gap-4 px-8 pb-6">
      <div className="flex items-center justify-center gap-4">
        <p className="text-[length:var(--text-body)] font-extrabold text-ink">{game.prompt}</p>
        <SpeakButton text={game.prompt} size={48} />
      </div>
      <div className="flex-1 flex flex-col items-center justify-center gap-2">
        {item ? (
          <button
            type="button"
            onClick={() => speak(item.label)}
            className="flex flex-col items-center gap-2 rounded-[var(--radius)] bg-white px-12 py-6 shadow-lg animate-bob"
          >
            <span className="text-[7rem] leading-none" aria-hidden>
              {item.emoji}
            </span>
            <span className="text-[length:var(--text-title)] font-extrabold text-ink">{item.label}</span>
          </button>
        ) : (
          <PappyOwl size={160} className="animate-bob" />
        )}
      </div>
      <div className={`grid gap-[var(--gap)]`} style={{ gridTemplateColumns: `repeat(${game.buckets.length}, 1fr)` }}>
        {game.buckets.map((b, k) => (
          <button
            key={k}
            type="button"
            onClick={() => choose(k)}
            className={
              "flex flex-col items-center gap-2 rounded-[var(--radius)] px-4 py-4 shadow-[0_6px_0_rgba(0,0,0,0.15)] active:translate-y-1 " +
              (oops === k ? "bg-berry text-white" : "bg-sky text-white")
            }
          >
            <span className="text-[calc(var(--tap)*0.8)] leading-none" aria-hidden>
              {b.emoji}
            </span>
            <span className="text-[length:var(--text-body)] font-extrabold">{b.label}</span>
            <span className="min-h-8 text-3xl leading-none" aria-hidden>
              {placed[k].map((idx) => items[idx].emoji).join("")}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================= finish ================= */

function Finish({ child, mod, result }: { child: Learner; mod: Module; result: Score }) {
  const perfect = result.max > 0 && result.score === result.max;
  // Little ones just get stars and cheers; scores are for Pappy's Dashboard.
  const little = child.band === "seedling" || child.band === "sprout";
  const stars = perfect ? 2 : 1;
  const line = perfect
    ? `Wow, ${child.name}! You got every one right! You earned two stars!`
    : `Great work, ${child.name}! You earned a star!`;

  useEffect(() => {
    const t = setTimeout(() => speak(line), 300);
    return () => clearTimeout(t);
  }, [line]);

  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-8 p-8 text-center">
      <div className="flex gap-4 text-[8rem] leading-none" aria-hidden>
        {Array.from({ length: stars }, (_, k) => (
          <span key={k} className="animate-bob" style={{ animationDelay: `${k * 0.3}s` }}>
            ⭐
          </span>
        ))}
      </div>
      <PappySays text={line} size={110} />
      {result.max > 0 && !little && (
        <p className="text-3xl font-extrabold text-ink">
          {result.score} of {result.max} on the first try
        </p>
      )}
      <div className="flex gap-6">
        <BigButton onClick={() => go(`/subject/${mod.subject}`)} color="#3AA7E0" className="px-10">
          More {mod.subject === "math" ? "math" : "like this"}
        </BigButton>
        <BigButton onClick={() => go("/")} color="#F28C28" className="px-10">
          Home 🏠
        </BigButton>
      </div>
    </main>
  );
}
