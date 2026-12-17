import { useMemo } from "react";
import { Loading, TopBar, go } from "../components/ui";
import { orderForChild, useLearning } from "../lib/curriculum";
import { SUBJECTS } from "../lib/types";
import type { Learner } from "../App";
import { ModuleCard } from "./Hub";

/** All lessons, quizzes and games for one subject, new ones first. */
export default function SubjectScreen({ child, subject }: { child: Learner; subject?: string }) {
  const { modules, doneIds, stars, loading } = useLearning(child);
  const info = SUBJECTS.find((s) => s.id === subject);
  const list = useMemo(
    () => orderForChild(child, modules.filter((m) => m.subject === subject), doneIds),
    [child, modules, subject, doneIds],
  );

  if (loading) return <Loading />;

  return (
    <main className="min-h-full pb-10">
      <TopBar title={`${info?.emoji ?? ""} ${info?.label ?? "Lessons"}`} onBack={() => go("/")} stars={stars} />
      <div className="grid grid-cols-2 gap-[var(--gap)] px-6 pt-2">
        {list.map((m) => (
          <ModuleCard key={m.id} m={m} done={doneIds.has(m.id)} />
        ))}
        {!list.length && <p className="text-2xl text-ink-soft">Nothing here yet. Ask Professor Pappy!</p>}
      </div>
    </main>
  );
}
