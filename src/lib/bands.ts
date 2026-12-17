export type Band = "seedling" | "sprout" | "explorer" | "adventurer" | "scholar";

export const BANDS: { id: Band; label: string; minAge: number }[] = [
  { id: "seedling", label: "Seedling", minAge: 0 },
  { id: "sprout", label: "Sprout", minAge: 5 },
  { id: "explorer", label: "Explorer", minAge: 7 },
  { id: "adventurer", label: "Adventurer", minAge: 10 },
  { id: "scholar", label: "Scholar", minAge: 13 },
];

/** Whole years between a YYYY-MM-DD birth date and today. */
export function ageInYears(birthDate: string, today = new Date()): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  let age = today.getFullYear() - y;
  const beforeBirthday =
    today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/** The band a child is in: an override from Pappy's Dashboard wins, otherwise age decides. */
export function bandFor(birthDate: string, override?: Band | null, today = new Date()): Band {
  if (override) return override;
  const age = ageInYears(birthDate, today);
  let band: Band = "seedling";
  for (const b of BANDS) if (age >= b.minAge) band = b.id;
  return band;
}

/** The band below (review material), or null for the youngest. */
export function prevBand(band: Band): Band | null {
  const i = BANDS.findIndex((b) => b.id === band);
  return i > 0 ? BANDS[i - 1].id : null;
}

/** The next band up, used when "stretch" is on to mix in harder content. */
export function nextBand(band: Band): Band {
  const i = BANDS.findIndex((b) => b.id === band);
  return BANDS[Math.min(i + 1, BANDS.length - 1)].id;
}
