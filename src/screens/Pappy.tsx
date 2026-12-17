import { useCallback, useEffect, useMemo, useState } from "react";
import PappyOwl from "../components/PappyOwl";
import { go } from "../components/ui";
import { api, ApiError, libraryIndex, localDate, type PappyChild } from "../lib/api";
import { ageInYears, bandFor, BANDS, nextBand, prevBand, type Band } from "../lib/bands";
import { SUBJECTS, type ModuleSummary } from "../lib/types";

/** Pappy's Dashboard: PIN, then each girl's progress and questions. */
export default function Pappy({ onDeviceChanged }: { onDeviceChanged: () => void }) {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [kids, setKids] = useState<PappyChild[]>([]);
  const [lib, setLib] = useState<ModuleSummary[]>([]);

  const load = useCallback(() => {
    Promise.all([api.pappyOverview(), libraryIndex()])
      .then(([o, l]) => {
        setKids(o.children);
        setLib(l);
        setAuthed(true);
      })
      .catch((e) => setAuthed(e instanceof ApiError && e.status === 401 ? false : false));
  }, []);

  useEffect(load, [load]);

  if (authed === null) return <div className="h-full grid place-items-center"><PappyOwl size={120} /></div>;
  if (!authed) return <PinPad onOk={load} />;

  return (
    <main className="min-h-full bg-cream pb-16">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 bg-white/95 px-6 py-3 shadow-sm">
        <PappyOwl size={48} />
        <h1 className="flex-1 text-3xl font-extrabold text-pappy-dark">Pappy's Dashboard</h1>
        <CopyForClaude kids={kids} lib={lib} />
        <button type="button" onClick={load} className="rounded-xl bg-white px-4 py-2 font-bold shadow">
          ↻ Refresh
        </button>
        <button type="button" onClick={() => go("/")} className="rounded-xl bg-white px-4 py-2 font-bold shadow">
          🏠 Learning
        </button>
        <button
          type="button"
          onClick={() => api.pappyLogout().then(() => setAuthed(false))}
          className="rounded-xl bg-white px-4 py-2 font-bold shadow"
        >
          🔒 Lock
        </button>
      </header>

      <div className="grid gap-6 px-6 pt-6 lg:grid-cols-2">
        {kids.map((k) => (
          <ChildPanel
            key={k.id}
            k={k}
            lib={lib}
            onChanged={load}
            onUseDevice={async () => {
              await api.pappyUseDevice(k.id);
              onDeviceChanged();
              alertless(`This device now opens to ${k.name}. Tap 🏠 Learning to try it.`);
            }}
          />
        ))}
      </div>
    </main>
  );
}

/** A non-blocking toast (browser alert() would freeze some kiosk browsers). */
function alertless(msg: string) {
  const el = document.createElement("div");
  el.textContent = msg;
  el.className =
    "fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-ink px-6 py-4 text-xl font-bold text-white shadow-lg";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function PinPad({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);

  const submit = async (p: string) => {
    try {
      await api.pappyLogin(p);
      onOk();
    } catch {
      setErr(true);
      setPin("");
    }
  };

  const press = (d: string) => {
    setErr(false);
    const p = (pin + d).slice(0, 4);
    setPin(p);
    if (p.length === 4) submit(p);
  };

  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-6 p-8">
      <PappyOwl size={110} />
      <h1 className="text-3xl font-extrabold text-pappy-dark">Pappy's Dashboard</h1>
      <div className="flex gap-4" aria-label="PIN">
        {[0, 1, 2, 3].map((k) => (
          <span key={k} className={"h-6 w-6 rounded-full " + (k < pin.length ? "bg-pappy" : "bg-ink/15")} />
        ))}
      </div>
      {err && <p className="text-xl font-bold text-berry">That PIN didn't work.</p>}
      <div className="grid grid-cols-3 gap-4">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((d, k) =>
          d === "" ? (
            <span key={k} />
          ) : (
            <button
              key={k}
              type="button"
              onClick={() => (d === "⌫" ? setPin(pin.slice(0, -1)) : press(d))}
              className="h-20 w-20 rounded-2xl bg-white text-3xl font-extrabold text-ink shadow active:scale-95"
            >
              {d}
            </button>
          ),
        )}
      </div>
      <button type="button" onClick={() => go("/")} className="text-lg font-bold text-ink-soft underline">
        Back to learning
      </button>
    </main>
  );
}

const fmtDate = (iso: string) => {
  const d = new Date(iso.replace(" ", "T") + (iso.includes("Z") ? "" : "Z"));
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

function ChildPanel({
  k,
  lib,
  onChanged,
  onUseDevice,
}: {
  k: PappyChild;
  lib: ModuleSummary[];
  onChanged: () => void;
  onUseDevice: () => void;
}) {
  const band = bandFor(k.birthDate, k.bandOverride);
  const title = (id: string) => lib.find((m) => m.id === id)?.title ?? id;
  const today = localDate();
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const doneToday = k.activities.filter((a) => a.finishedAt.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const doneWeek = k.activities.filter((a) => a.finishedAt.slice(0, 10) >= weekAgo).length;
  const tricky = k.concepts.filter((c) => c.timesMissed > 0 && c.mastery !== "mastered");
  const answeredBy = (reqId: string) => lib.find((m) => m.forRequest === reqId);

  return (
    <section className="rounded-3xl bg-white p-6 shadow">
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-6xl">{k.avatar ?? "🙂"}</span>
        <div className="flex-1">
          <h2 className="text-3xl font-extrabold text-ink">{k.name}</h2>
          <p className="text-lg text-ink-soft">
            Age {ageInYears(k.birthDate)} · {BANDS.find((b) => b.id === band)?.label} level
            {k.stretch ? ` + ${BANDS.find((b) => b.id === nextBand(band))?.label} stretch` : ""} ·{" "}
            {k.devices} tablet{k.devices === 1 ? "" : "s"} set up
          </p>
        </div>
        <button type="button" onClick={onUseDevice} className="rounded-xl bg-sky px-4 py-2 font-bold text-white shadow">
          Try as {k.name} on this device
        </button>
      </div>

      <Settings k={k} onChanged={onChanged} />

      <div className="mt-4 grid grid-cols-4 gap-3 text-center">
        <Stat n={k.stars} label="stars ⭐" />
        <Stat n={doneToday} label="today" />
        <Stat n={doneWeek} label="this week" />
        <Stat n={k.activities.length} label="all time" />
      </div>

      <h3 className="mt-6 text-xl font-extrabold text-ink">Questions she asked</h3>
      {!k.requests.length && <p className="text-ink-soft">None yet.</p>}
      <ul className="mt-2 divide-y divide-ink/10">
        {k.requests.slice(0, 15).map((r) => {
          const ans = answeredBy(r.id);
          const status = ans ? "answered" : r.status;
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="w-16 text-ink-soft">{fmtDate(r.askedOn + "T12:00:00Z")}</span>
              <span className="flex-1 font-semibold text-ink">
                “{r.text}” <span className="text-ink-soft">· {r.format} · {r.inputKind}</span>
                {r.askedOn === today && <span className="ml-2 rounded bg-sun px-2 text-sm font-bold">today</span>}
              </span>
              <span
                className={
                  "rounded-full px-3 py-1 text-sm font-bold " +
                  (status === "answered"
                    ? "bg-grass/20 text-grass"
                    : status === "redirected"
                      ? "bg-ink/10 text-ink-soft"
                      : "bg-pappy/20 text-pappy-dark")
                }
              >
                {ans ? `answered: ${ans.title}` : status}
              </span>
              {!ans && status === "waiting" && (
                <button
                  type="button"
                  onClick={() => api.pappyRequest(r.id, "redirected").then(onChanged)}
                  className="text-sm font-bold text-ink-soft underline"
                >
                  skip
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <h3 className="mt-6 text-xl font-extrabold text-ink">Recent learning</h3>
      {!k.activities.length && <p className="text-ink-soft">Nothing finished yet.</p>}
      <ul className="mt-2 divide-y divide-ink/10">
        {k.activities.slice(0, 12).map((a, i) => (
          <li key={i} className="flex items-center gap-3 py-2">
            <span className="w-16 text-ink-soft">{fmtDate(a.finishedAt)}</span>
            <span className="text-2xl">{SUBJECTS.find((s) => s.id === a.subject)?.emoji}</span>
            <span className="flex-1 font-semibold text-ink">{title(a.moduleId)}</span>
            <span className="text-ink-soft">{a.format}</span>
            {a.max ? (
              <span className={"font-bold " + (a.score === a.max ? "text-grass" : "text-pappy-dark")}>
                {a.score}/{a.max}
              </span>
            ) : (
              <span className="text-ink-soft">done</span>
            )}
          </li>
        ))}
      </ul>

      {tricky.length > 0 && (
        <>
          <h3 className="mt-6 text-xl font-extrabold text-ink">Tricky spots to review</h3>
          <ul className="mt-2 list-disc pl-6 text-ink">
            {tricky.slice(0, 10).map((c) => (
              <li key={c.key}>
                {c.summary} <span className="text-ink-soft">(missed {c.timesMissed}×)</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Level, stretch and read-aloud for one girl. Saves as soon as Pappy changes it. */
function Settings({ k, onChanged }: { k: PappyChild; onChanged: () => void }) {
  const [saving, setSaving] = useState(false);
  const autoBand = bandFor(k.birthDate, null);
  const band = bandFor(k.birthDate, k.bandOverride);
  const save = async (s: Partial<{ bandOverride: string | null; stretch: boolean; readAloud: boolean | null }>) => {
    setSaving(true);
    await api
      .pappyChild(k.id, {
        bandOverride: "bandOverride" in s ? (s.bandOverride ?? null) : k.bandOverride,
        stretch: s.stretch ?? k.stretch,
        readAloud: "readAloud" in s ? (s.readAloud ?? null) : k.readAloud,
      })
      .catch(() => {});
    setSaving(false);
    onChanged();
  };
  const label = (b: Band | null) => BANDS.find((x) => x.id === b)?.label ?? "";
  const ages: Record<Band, string> = { seedling: "3–4", sprout: "5–6", explorer: "7–9", adventurer: "10–12", scholar: "13+" };
  const below = prevBand(band);
  const sel = "rounded-xl border-2 border-ink/15 bg-white px-3 py-2 text-lg font-semibold";

  return (
    <div className="mt-4 rounded-2xl bg-cream p-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 font-bold text-ink">
          Level
          <select
            className={sel}
            value={k.bandOverride ?? ""}
            disabled={saving}
            onChange={(e) => save({ bandOverride: e.target.value || null })}
          >
            <option value="">Auto by age ({label(autoBand)})</option>
            {BANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label} (ages {ages[b.id]})
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 font-bold text-ink">
          <input
            type="checkbox"
            className="h-6 w-6 accent-pappy"
            checked={k.stretch}
            disabled={saving || band === "scholar"}
            onChange={(e) => save({ stretch: e.target.checked })}
          />
          Stretch
        </label>
        <label className="flex items-center gap-2 font-bold text-ink">
          Read aloud
          <select
            className={sel}
            value={k.readAloud === null ? "" : k.readAloud ? "on" : "off"}
            disabled={saving}
            onChange={(e) => save({ readAloud: e.target.value === "" ? null : e.target.value === "on" })}
          >
            <option value="">Auto (on for ages 3–6)</option>
            <option value="on">On</option>
            <option value="off">Off (tap 🔊 to hear)</option>
          </select>
        </label>
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        She sees {label(band)} lessons
        {below ? `, ${label(below)} ones as review` : ""}
        {k.stretch && band !== "scholar" ? `, and ${label(nextBand(band))} ones as a stretch` : ""}. Changes show on her
        tablet the next time she opens the app.
      </p>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-2xl bg-cream py-3">
      <div className="text-3xl font-extrabold text-ink">{n}</div>
      <div className="text-sm font-bold text-ink-soft">{label}</div>
    </div>
  );
}

/**
 * Builds the text Pappy pastes into a Claude chat in this Project: waiting
 * questions plus a short history digest per girl, so new lessons never repeat.
 */
function CopyForClaude({ kids, lib }: { kids: PappyChild[]; lib: ModuleSummary[] }) {
  const [copied, setCopied] = useState(false);
  const text = useMemo(() => {
    const out: string[] = [
      `Professor Pappy — new lessons needed (${new Date().toLocaleDateString()})`,
      `Please write library modules for these questions, following the repo's library rules, and push them.`,
      "",
    ];
    for (const k of kids) {
      const band = bandFor(k.birthDate, k.bandOverride);
      const answered = new Set(lib.filter((m) => m.forRequest).map((m) => m.forRequest));
      const waiting = k.requests.filter((r) => r.status === "waiting" && !answered.has(r.id));
      const mastered = k.concepts.filter((c) => c.mastery !== "seen").map((c) => c.summary);
      const tricky = k.concepts.filter((c) => c.timesMissed > 0).map((c) => `${c.summary} (missed ${c.timesMissed}x)`);
      const topics = [...new Set(k.activities.map((a) => `${a.subject}/${a.topic}`))];
      out.push(
        `## ${k.name} (${k.id}) — age ${ageInYears(k.birthDate)}, band ${band}${k.stretch ? ` + stretch ${nextBand(band)}` : ""}`,
        `Waiting questions:`,
        ...(waiting.length
          ? waiting.map((r) => `- [${r.id}] ${r.askedOn}: "${r.text}" → wants a ${r.format} (${r.inputKind})`)
          : ["- none"]),
        `Topics done: ${topics.join(", ") || "none yet"}`,
        `Knows (don't re-teach): ${mastered.slice(0, 40).join("; ") || "nothing logged yet"}`,
        `Needs review: ${tricky.slice(0, 15).join("; ") || "nothing"}`,
        "",
      );
    }
    return out.join("\n");
  }, [kids, lib]);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }}
      className="rounded-xl bg-pappy px-4 py-2 font-bold text-white shadow"
    >
      {copied ? "✓ Copied — paste it to Claude" : "📋 Copy for Claude"}
    </button>
  );
}
