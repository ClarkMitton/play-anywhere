// Lesson files (.dlp): a lesson an admin downloads and emails, which a tutor
// drops into "Load your session" (/load) to see and run it. The lesson itself
// stays in the database with its pictures in storage; the file is tiny (under
// 1 KB) and holds a secret ticket from lesson_file_make()
// (docs/sql/phase2/08-lesson-files.sql). Admins can stop a lesson's files.

export const DLP_FORMAT = "digital-learning-portal-lesson";
export const DLP_EXTENSION = ".dlp";

export type LessonFile = {
  format: typeof DLP_FORMAT;
  version: 1;
  ticket: string;
  lesson_id: string;
  title: string;
  made: string; // YYYY-MM-DD
  note?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function makeLessonFile(ticket: string, lessonId: string, title: string, made = new Date()): LessonFile {
  return {
    format: DLP_FORMAT,
    version: 1,
    ticket,
    lesson_id: lessonId,
    title,
    made: made.toISOString().slice(0, 10),
    note: "Open digitallearningportal.online, press Load your session and drop this file in.",
  };
}

/** Reads a .dlp file's text. Returns the file, or a plain reason it cannot be used. */
export function readLessonFile(text: string): LessonFile | { error: string } {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return { error: "This isn't a lesson file. Lesson files end in .dlp." };
  }
  const f = v as Partial<LessonFile> | null;
  if (!f || f.format !== DLP_FORMAT) return { error: "This isn't a lesson file. Lesson files end in .dlp." };
  if (f.version !== 1) return { error: "This lesson file is from a newer version. Ask the admin team for a new one." };
  if (typeof f.ticket !== "string" || !UUID.test(f.ticket) || typeof f.lesson_id !== "string" || !UUID.test(f.lesson_id))
    return { error: "This lesson file is damaged. Ask the admin team to send it again." };
  return {
    format: DLP_FORMAT,
    version: 1,
    ticket: f.ticket,
    lesson_id: f.lesson_id,
    title: typeof f.title === "string" ? f.title.slice(0, 200) : "A lesson",
    made: typeof f.made === "string" ? f.made.slice(0, 10) : "",
  };
}

/** A file name from a lesson title: "Patient Zero: infection" -> "patient-zero-infection.dlp". */
export function lessonFileName(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${slug || "lesson"}${DLP_EXTENSION}`;
}

/** Saves a lesson file to the admin's computer. */
export function downloadLessonFile(file: LessonFile) {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = lessonFileName(file.title);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Why a file could not be opened, in words for the tutor. */
export const OPEN_ERRORS: Record<string, string> = {
  unknown: "This lesson file isn't recognised. Ask the admin team to send it again.",
  stopped: "This lesson file has been switched off. Ask the admin team for a new one.",
  archived: "This lesson is no longer in use. Ask the admin team.",
};
