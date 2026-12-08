// The router reads "?code=482913" as the number 482913 (it parses search values
// like JSON), so a page that only accepted text dropped every number code.
// Join codes are 6-digit numbers (docs/sql/phase2/11-one-join-code.sql); a code
// that starts with 0 never comes out of the router intact as a number, so this
// keeps a number as six digits.

/** A join code from the page address, as text, or undefined. */
export function codeParam(v: unknown): string | undefined {
  if (typeof v === "string") return v.trim() || undefined;
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 999999) return String(v).padStart(6, "0");
  return undefined;
}
