// Printed resources: the pages a session needs printed (card sorts, diamond
// nines, take-away cards). Stored on the lesson as lessons.printed_resources
// (docs/sql/phase2/14-library.sql), one list shown in the library's details
// sheet. Each file lives in lesson-media. Old in-app addresses (/lessons/...)
// are left out: Clark chose to keep only packs uploaded here (8 Dec 2026).

export type PrintedResource = {
  /** What the page is, e.g. "Ranking cards (cut out)". */
  title: string;
  /** Full lesson-media address. */
  url: string;
  /** Page count, when known. */
  pages: number | null;
};

/** Reads whatever is stored (or nothing, before script 14) into a clean list. */
export function readPrintedResources(value: unknown): PrintedResource[] {
  if (!Array.isArray(value)) return [];
  const out: PrintedResource[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const url = typeof r.url === "string" ? r.url.trim() : "";
    if (!url || isInsideApp(url)) continue;
    const title = typeof r.title === "string" && r.title.trim() ? r.title.trim() : nameFromUrl(url);
    const n = Number(r.pages);
    out.push({ title, url, pages: Number.isFinite(n) && n > 0 ? Math.round(n) : null });
  }
  return out;
}

/** "printables.pdf" from any address, without the upload's time stamp. */
export function nameFromUrl(url: string): string {
  const last = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "").replace(/^\d{10,}[-_]/, "");
  return last || "Printed pages";
}

/** True for an address inside the app, which only exists after a publish. */
export function isInsideApp(url: string): boolean {
  return url.startsWith("/");
}

export type PrintedKind = "pdf" | "image" | "other";

export function printedKind(url: string): PrintedKind {
  const ext = url.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  return "other";
}

/** Total pages across a list, counting an unknown page count as one. */
export function totalPages(list: PrintedResource[]): number {
  return list.reduce((n, r) => n + (r.pages ?? 1), 0);
}

/** A storage path for a new upload: always a new name, so nothing goes stale. */
export function printedPath(lessonId: string, fileName: string, now = Date.now()): string {
  const safe = fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "printed.pdf";
  return `lessons/${lessonId}/printed-${now}-${safe}`;
}
