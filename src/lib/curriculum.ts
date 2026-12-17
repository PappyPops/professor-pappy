import { useEffect, useState } from "react";
import { api, libraryIndex, type AskRow } from "./api";
import { nextBand, prevBand, type Band } from "./bands";
import type { DoneRow, ModuleSummary } from "./types";
import type { Learner } from "../App";

/** Which library modules this child sees: her level, the level below (review), and the next one if "stretch" is on. */
export function modulesFor(child: Learner, all: ModuleSummary[]): ModuleSummary[] {
  const below = prevBand(child.band);
  const bands = new Set<Band>([child.band, ...(below ? [below] : []), ...(child.stretch ? [nextBand(child.band)] : [])]);
  return all.filter((m) =>
    m.forChild?.length ? m.forChild.includes(child.id) : bands.has(m.band),
  );
}

/** New things first: her own level, then stretch, then review; finished things last. */
export function orderForChild(child: Learner, mods: ModuleSummary[], done: Set<string>) {
  const rank = (m: ModuleSummary) =>
    m.forChild?.length ? -1 : m.band === child.band ? 0 : m.band === nextBand(child.band) ? 1 : 2;
  return [...mods].sort((a, b) => {
    const da = done.has(a.id) ? 1 : 0;
    const db = done.has(b.id) ? 1 : 0;
    if (da !== db) return da - db;
    const ba = rank(a);
    const bb = rank(b);
    if (ba !== bb) return ba - bb;
    return a.id.localeCompare(b.id);
  });
}

/** Everything the hub and subject screens need, loaded together. */
export function useLearning(child: Learner) {
  const [state, setState] = useState<{
    modules: ModuleSummary[];
    done: DoneRow[];
    doneIds: Set<string>;
    stars: number;
    asks: AskRow[];
    askedToday: boolean;
    loading: boolean;
  }>({ modules: [], done: [], doneIds: new Set(), stars: 0, asks: [], askedToday: false, loading: true });

  useEffect(() => {
    let alive = true;
    Promise.all([
      libraryIndex(),
      api.progress().catch(() => ({ done: [] as DoneRow[], stars: 0 })),
      api.askStatus().catch(() => ({ askedToday: false, history: [] as AskRow[] })),
    ]).then(([all, prog, ask]) => {
      if (!alive) return;
      setState({
        modules: modulesFor(child, all),
        done: prog.done,
        doneIds: new Set(prog.done.map((d) => d.moduleId)),
        stars: prog.stars,
        asks: ask.history,
        askedToday: ask.askedToday,
        loading: false,
      });
    });
    return () => {
      alive = false;
    };
  }, [child]);

  return state;
}
