export const CATEGORIES = ["ESOL", "SEND", "Library", "Tutorials", "Other"] as const;
export const LEVELS = ["Pre-entry", "Entry 1", "Entry 2 & 3"] as const;
/** Levels only apply to ESOL and SEND lessons. */
export const hasLevels = (category: string | null | undefined) =>
  category === "ESOL" || category === "SEND";

type Filterable = { category: string | null; level: string | null };
export function filterLessons<T extends Filterable>(list: T[], category: string, level: string): T[] {
  return list.filter(
    (l) =>
      (category === "All" || l.category === category) &&
      (level === "All" || !hasLevels(category) || l.level === level),
  );
}
