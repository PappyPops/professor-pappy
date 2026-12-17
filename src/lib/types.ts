import type { Band } from "./bands";

export type SubjectId = "math" | "science" | "reading" | "history" | "geography" | "art" | "life";

/**
 * A picture choice: big emoji plus a short label (read aloud). Plain strings work too.
 * hideLabel shows only the picture (for reading games where the word is the test).
 */
export type Choice = string | { emoji: string; label: string; hideLabel?: boolean };

export type Question =
  | {
      type: "mcq";
      prompt: string;
      choices: Choice[];
      answer: number;
      explain: string;
      conceptKey: string;
      picture?: string; // optional emoji shown above the prompt
    }
  | {
      type: "truefalse";
      prompt: string;
      answer: boolean;
      explain: string;
      conceptKey: string;
      picture?: string;
    };

export type Block =
  | { kind: "text"; text: string }
  | { kind: "picture"; emoji: string; caption?: string }
  | { kind: "count"; emoji: string; n: number; caption?: string }
  | { kind: "funFact"; text: string }
  | { kind: "vocab"; word: string; meaning: string }
  | { kind: "tryThis"; text: string }
  | { kind: "checkIn"; question: Question };

export type Slide = { heading?: string; say?: string; blocks: Block[] };

export type Game =
  | { type: "match"; prompt?: string; pairs: { left: Choice; right: Choice; conceptKey: string }[] }
  | {
      type: "sort";
      prompt: string;
      buckets: { label: string; emoji: string }[];
      items: { label: string; emoji: string; bucket: number; conceptKey: string }[];
    };

type Base = {
  schemaVersion: 1;
  id: string;
  title: string;
  subject: SubjectId;
  topic: string;
  band: Band;
  emoji: string; // cover picture
  pappySays: string; // Professor Pappy's opening line
  concepts: { key: string; summary: string }[];
  forChild?: string[]; // limit to certain children (child ids)
  forRequest?: string; // answers this request_log id
};

export type Module =
  | (Base & { format: "lesson"; body: { slides: Slide[] } })
  | (Base & { format: "quiz"; body: { questions: Question[] } })
  | (Base & { format: "game"; body: { game: Game } });

/** What library/index.json holds for each module (no body). */
export type ModuleSummary = Omit<Base, "pappySays" | "schemaVersion"> & {
  format: Module["format"];
};

export type ChildProfile = {
  id: string;
  name: string;
  birthDate: string;
  avatar: string | null;
  bandOverride: Band | null;
  stretch: boolean;
  readAloud: boolean | null; // null = automatic by age
};

export type DoneRow = { moduleId: string; finishedAt: string; score: number | null; max: number | null };

export const SUBJECTS: { id: SubjectId; label: string; emoji: string; color: string }[] = [
  { id: "reading", label: "Reading", emoji: "📖", color: "#E2557B" },
  { id: "math", label: "Math", emoji: "🔢", color: "#3AA7E0" },
  { id: "science", label: "Science", emoji: "🔬", color: "#5BB85D" },
  { id: "geography", label: "Our World", emoji: "🌎", color: "#2F9C95" },
  { id: "history", label: "Long Ago", emoji: "🏰", color: "#9B6BD6" },
  { id: "art", label: "Art & Music", emoji: "🎨", color: "#F28C28" },
  { id: "life", label: "Life Skills", emoji: "🧺", color: "#C9A227" },
];

export const choiceLabel = (c: Choice) => (typeof c === "string" ? c : c.label);
export const labelShown = (c: Choice) => typeof c === "string" || !c.hideLabel;
export const choiceEmoji = (c: Choice) => (typeof c === "string" ? null : c.emoji);
