import type { ReactNode } from "react";
import PappyOwl from "./PappyOwl";
import { speak } from "../lib/speech";

/** Navigate with the URL hash (no router library: keeps the app small). */
export const go = (path: string) => {
  window.location.hash = path;
};

/** A big, friendly, tappable button. Size follows the age band (--tap). */
export function BigButton({
  children,
  onClick,
  color = "#F28C28",
  className = "",
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  color?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      style={{ backgroundColor: color }}
      className={
        "min-h-[var(--tap)] rounded-[var(--radius)] px-6 font-extrabold text-white text-[length:var(--text-body)] " +
        "shadow-[0_6px_0_rgba(0,0,0,0.18)] active:translate-y-1 active:shadow-[0_2px_0_rgba(0,0,0,0.18)] " +
        "disabled:opacity-40 transition-transform select-none " +
        className
      }
    >
      {children}
    </button>
  );
}

/** A round "hear it" speaker button that reads text aloud. */
export function SpeakButton({ text, size = 56 }: { text: string | string[]; size?: number }) {
  return (
    <button
      type="button"
      aria-label="Read it to me"
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
      style={{ width: size, height: size, fontSize: size * 0.5 }}
      className="shrink-0 rounded-full bg-white shadow-md active:scale-95 grid place-items-center"
    >
      🔊
    </button>
  );
}

/** Top bar used on every child screen: back arrow, owl, title, stars. */
export function TopBar({
  title,
  onBack,
  stars,
  right,
  noOwl,
}: {
  noOwl?: boolean;
  title?: string;
  onBack?: () => void;
  stars?: number;
  right?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-4 px-5 pt-4 pb-2">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          className="min-h-[var(--tap)] min-w-[var(--tap)] rounded-full bg-white shadow-md text-3xl font-black text-pappy-dark active:scale-95"
        >
          ←
        </button>
      ) : noOwl ? null : (
        <PappyOwl size={64} />
      )}
      {title && (
        <h1 className="flex-1 truncate font-extrabold text-[length:var(--text-title)] leading-tight text-ink">
          {title}
        </h1>
      )}
      {!title && <div className="flex-1" />}
      {right}
      {stars !== undefined && (
        <div className="flex items-center gap-2 rounded-full bg-white px-5 py-2 shadow-md text-2xl font-extrabold text-ink">
          <span aria-hidden>⭐</span>
          <span>{stars}</span>
        </div>
      )}
    </header>
  );
}

/** Professor Pappy saying something in a speech bubble (and out loud on tap). */
export function PappySays({ text, size = 120 }: { text: string; size?: number }) {
  return (
    <div className="flex items-end gap-4">
      <PappyOwl size={size} className="shrink-0" />
      <button
        type="button"
        onClick={() => speak(text)}
        className="relative rounded-[var(--radius)] bg-white px-6 py-4 text-left shadow-md text-[length:var(--text-body)] font-semibold text-ink"
      >
        {text}
        <span aria-hidden className="ml-2">🔊</span>
      </button>
    </div>
  );
}

export function Loading() {
  return (
    <div className="h-full grid place-items-center">
      <PappyOwl size={140} className="animate-bob" />
    </div>
  );
}
