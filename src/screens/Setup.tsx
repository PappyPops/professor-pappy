import { useState } from "react";
import PappyOwl from "../components/PappyOwl";
import { BigButton, go } from "../components/ui";
import { api } from "../lib/api";

/**
 * One-time tablet setup, done by a grown-up: type the family code, then tap
 * whose tablet this is. After that the tablet opens straight to her page.
 */
export default function Setup({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [kids, setKids] = useState<{ id: string; name: string }[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api.setupCheck(code);
      setKids(r.children);
    } catch {
      setError("That code didn't work. Try again!");
    } finally {
      setBusy(false);
    }
  };

  const claim = async (id: string) => {
    setBusy(true);
    try {
      await api.setupClaim(code, id);
      go("/");
      onDone();
    } catch {
      setError("Something went wrong. Try again!");
      setBusy(false);
    }
  };

  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-6 p-8 text-center">
      <PappyOwl size={150} className="animate-bob" />
      <h1 className="text-4xl font-extrabold text-pappy-dark">Welcome to Professor Pappy!</h1>

      {!kids ? (
        <form
          className="flex flex-col items-center gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim()) check();
          }}
        >
          <p className="text-xl text-ink-soft">Grown-ups: type the family code to set up this tablet.</p>
          <input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoCapitalize="none"
            autoComplete="off"
            aria-label="Family code"
            placeholder="Family code"
            className="w-80 rounded-2xl border-4 border-pappy/40 bg-white px-5 py-4 text-2xl text-center outline-none focus:border-pappy"
          />
          <BigButton onClick={() => code.trim() && check()} disabled={busy || !code.trim()}>
            Next
          </BigButton>
        </form>
      ) : (
        <div className="flex flex-col items-center gap-5">
          <p className="text-2xl font-bold text-ink">Whose tablet is this?</p>
          <div className="flex flex-wrap justify-center gap-6">
            {kids.map((k, i) => (
              <BigButton
                key={k.id}
                onClick={() => claim(k.id)}
                disabled={busy}
                color={i % 2 ? "#E2557B" : "#3AA7E0"}
                className="min-w-64 py-6 text-4xl"
              >
                {k.name}
              </BigButton>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-xl font-bold text-berry">{error}</p>}
    </main>
  );
}
