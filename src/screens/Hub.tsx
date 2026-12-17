import { useEffect, useMemo } from "react";
import { Loading, PappySays, TopBar, go } from "../components/ui";
import { orderForChild, useLearning } from "../lib/curriculum";
import { speak } from "../lib/speech";
import { SUBJECTS, type ModuleSummary } from "../lib/types";
import type { Learner } from "../App";

const FORMAT_LABEL = { lesson: "Lesson", quiz: "Quiz", game: "Game" } as const;
const FORMAT_ICON = { lesson: "📚", quiz: "❓", game: "🎲" } as const;

/** Home screen: hello, "up next", Ask Professor Pappy, and the subject tiles. */
export default function Hub({ child }: { child: Learner }) {
  const { modules, doneIds, stars, asks, loading } = useLearning(child);
  const little = child.band === "seedling" || child.band === "sprout";

  const ordered = useMemo(() => orderForChild(child, modules, doneIds), [child, modules, doneIds]);
  const upNext = ordered.find((m) => !doneIds.has(m.id));

  // Lessons Pappy wrote to answer her questions, not done yet.
  const answers = useMemo(() => {
    const askIds = new Set(asks.map((a) => a.id));
    return modules.filter((m) => m.forRequest && askIds.has(m.forRequest) && !doneIds.has(m.id));
  }, [asks, modules, doneIds]);

  const greeting = answers.length
    ? `Hi ${child.name}! I answered your question! Tap the gold card to see it.`
    : upNext
      ? `Hi ${child.name}! Ready for an adventure? Tap the big card to start!`
      : `Hi ${child.name}! You finished everything! Ask me a question for something new.`;

  useEffect(() => {
    if (!loading && little) {
      const t = setTimeout(() => speak(greeting), 500);
      return () => clearTimeout(t);
    }
  }, [loading, little, greeting]);

  if (loading) return <Loading />;

  const subjects = SUBJECTS.map((s) => ({
    ...s,
    total: modules.filter((m) => m.subject === s.id).length,
    fresh: modules.filter((m) => m.subject === s.id && !doneIds.has(m.id)).length,
  })).filter((s) => s.total > 0);

  return (
    <main className="min-h-full pb-10">
      <TopBar
        noOwl
        stars={stars}
        right={
          <button
            type="button"
            onClick={() => go("/buddy")}
            aria-label="Change my buddy"
            className="flex items-center gap-3 rounded-full bg-white pl-3 pr-5 py-1 shadow-md"
          >
            <span className="text-4xl">{child.avatar}</span>
            <span className="text-2xl font-extrabold text-ink">{child.name}</span>
          </button>
        }
      />

      <div className="grid grid-cols-[1.1fr_1fr] gap-[var(--gap)] px-6">
        <section className="flex flex-col gap-[var(--gap)]">
          <PappySays text={greeting} size={little ? 110 : 90} />

          {answers.map((m) => (
            <ModuleCard key={m.id} m={m} big gold label="Pappy answered your question!" />
          ))}

          {upNext && !answers.length && <ModuleCard m={upNext} big label="Up next" />}

          <button
            type="button"
            onClick={() => go("/ask")}
            className="flex items-center gap-5 rounded-[var(--radius)] bg-sky px-6 py-5 text-left text-white shadow-[0_6px_0_rgba(0,0,0,0.18)] active:translate-y-1"
          >
            <span className="text-6xl" aria-hidden>
              🙋
            </span>
            <span>
              <span className="block text-[length:var(--text-title)] font-extrabold leading-tight">
                Ask Professor Pappy
              </span>
              <span className="block text-[length:var(--text-body)] opacity-90">
                One question a day!
              </span>
            </span>
          </button>
        </section>

        <section className="grid grid-cols-2 content-start gap-[var(--gap)]">
          {subjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                speak(s.label);
                go(`/subject/${s.id}`);
              }}
              style={{ backgroundColor: s.color }}
              className="relative flex flex-col items-center justify-center gap-1 rounded-[var(--radius)] p-4 text-white shadow-[0_6px_0_rgba(0,0,0,0.18)] active:translate-y-1 min-h-[calc(var(--tap)*1.9)]"
            >
              <span className="text-[calc(var(--tap)*0.75)] leading-none" aria-hidden>
                {s.emoji}
              </span>
              <span className="text-[length:var(--text-body)] font-extrabold">{s.label}</span>
              {s.fresh > 0 && (
                <span className="absolute -top-2 -right-2 rounded-full bg-sun px-3 py-1 text-lg font-black text-ink shadow">
                  {s.fresh} new
                </span>
              )}
            </button>
          ))}
        </section>
      </div>

      <button
        type="button"
        onClick={() => go("/pappy")}
        aria-label="Pappy's Dashboard"
        className="fixed bottom-3 right-3 h-10 w-10 rounded-full bg-white/70 text-lg opacity-60"
      >
        🔒
      </button>
    </main>
  );
}

export function ModuleCard({
  m,
  big,
  gold,
  label,
  done,
}: {
  m: ModuleSummary;
  big?: boolean;
  gold?: boolean;
  label?: string;
  done?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        speak(m.title);
        go(`/play/${m.id}`);
      }}
      className={
        "flex items-center gap-5 rounded-[var(--radius)] px-6 text-left shadow-[0_6px_0_rgba(0,0,0,0.15)] active:translate-y-1 " +
        (gold ? "bg-sun " : "bg-white ") +
        (big ? "py-6" : "py-4")
      }
    >
      <span className={(big ? "text-[calc(var(--tap)*1.1)]" : "text-[calc(var(--tap)*0.75)]") + " leading-none"} aria-hidden>
        {m.emoji}
      </span>
      <span className="flex-1 min-w-0">
        {label && (
          <span className="block text-lg font-bold uppercase tracking-wide text-pappy-dark">{label}</span>
        )}
        <span className="block text-[length:var(--text-body)] font-extrabold leading-snug text-ink">{m.title}</span>
        <span className="block text-lg text-ink-soft">
          {FORMAT_ICON[m.format]} {FORMAT_LABEL[m.format]}
        </span>
      </span>
      {done && (
        <span className="text-4xl" aria-label="Done">
          ⭐
        </span>
      )}
    </button>
  );
}
