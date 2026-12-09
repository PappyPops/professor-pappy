import { useEffect, useState } from "react";
import PappyOwl from "./components/PappyOwl";

type Health = { ok: boolean; learners: number } | null;

/**
 * Phase 0 welcome screen. It proves three things on a real tablet:
 * the site loads, the Seedling-size theme renders, and the Cloudflare
 * function can reach the D1 database.
 */
export default function App() {
  const [health, setHealth] = useState<Health>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.band = "seedling";
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((h: Health) => setHealth(h))
      .catch(() => setFailed(true));
  }, []);

  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-[var(--gap)] p-8 text-center">
      <PappyOwl size={200} className="animate-bob drop-shadow-md" />
      <h1 className="font-extrabold text-pappy-dark text-[length:var(--text-title)] leading-tight">
        Professor Pappy
      </h1>
      <p className="text-[length:var(--text-body)] text-ink-soft max-w-xl">
        Hoot hoot! The classroom is almost ready. Big adventures are coming soon!
      </p>

      <div
        className="mt-2 inline-flex items-center gap-3 rounded-full px-6 py-3 text-lg font-semibold bg-white shadow-sm"
        aria-live="polite"
      >
        <span
          className={
            "inline-block h-4 w-4 rounded-full " +
            (health?.ok ? "bg-grass" : failed ? "bg-berry" : "bg-sun")
          }
        />
        {health?.ok
          ? `Classroom connected · ${health.learners} learners`
          : failed
            ? "Classroom not connected yet"
            : "Checking the classroom…"}
      </div>
    </main>
  );
}
