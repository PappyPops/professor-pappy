import { useEffect } from "react";
import { PappySays, go } from "../components/ui";
import { api } from "../lib/api";
import { say } from "../lib/speech";
import { P, named } from "../lib/lines.js";
import type { Learner } from "../App";

export const BUDDIES = ["🦊", "🐰", "🐻", "🦄", "🐶", "🐱", "🐢", "🦋", "🐧", "🦁", "🐬", "🦉"];

/** First visit: the child picks an animal buddy that stands for her in the app. */
export default function AvatarPick({ child, onDone }: { child: Learner; onDone: () => void }) {
  const line = named.avatarHello(child.name);
  useEffect(() => {
    const t = setTimeout(() => say(line), 400);
    return () => clearTimeout(t);
  }, [line]);

  const choose = async (a: string) => {
    say(P.greatChoice);
    await api.setAvatar(a).catch(() => {});
    go("/");
    onDone();
  };

  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-8 p-8">
      <PappySays text={line} />
      <div className="grid grid-cols-6 gap-5">
        {BUDDIES.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => choose(a)}
            aria-label={`Pick buddy ${a}`}
            className={
              "aspect-square w-[calc(var(--tap)*1.4)] rounded-[var(--radius)] bg-white text-[calc(var(--tap)*0.8)] shadow-md " +
              "active:scale-95 grid place-items-center " +
              (child.avatar === a ? "ring-8 ring-pappy" : "")
            }
          >
            {a}
          </button>
        ))}
      </div>
    </main>
  );
}
