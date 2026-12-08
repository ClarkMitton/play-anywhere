// The details sheet's Manage tab (admins only). Everything the old Lessons
// tab's card did, in one place: edit, feature, rename, subject and level, who
// it is made for, a linked form, printed resources, archive and delete.

import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/account";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, LEVELS, hasLevels } from "@/lib/categories";
import { deleteLessonCompletely } from "@/lib/lessonCleanup";
import { LESSON_MEDIA_CACHE } from "@/lib/pictures";
import { isInsideApp, nameFromUrl, printedKind, printedPath, type PrintedResource } from "@/lib/printedResources";
import { countPages } from "./pdfPages";
import type { SheetLesson } from "./DetailsSheet";

const ghost =
  "inline-flex items-center rounded-xl border border-[#27407c] px-4 py-2.5 font-semibold text-[#f4f1ff] hover:border-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#ffd30c] disabled:opacity-50";
const field =
  "min-w-0 rounded-xl border border-[#27407c] bg-[#021841] px-3 py-2.5 text-[#f4f1ff] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#ffd30c]";
const h4 = "m-0 mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#9fb0d6]";

export function ManagePane({
  lesson,
  printed,
  featuredCount,
  onChanged,
  onDeleted,
}: {
  lesson: SheetLesson;
  printed: PrintedResource[];
  featuredCount: number;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [title, setTitle] = useState(lesson.title);
  const [formTitle, setFormTitle] = useState(lesson.ms_form_title ?? "");
  const [formUrl, setFormUrl] = useState(lesson.ms_form_url ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const save = async (what: string, patch: Record<string, unknown>, done?: string) => {
    setBusy(what);
    const { error } = await db().from("lessons").update(patch).eq("id", lesson.id);
    setBusy(null);
    if (error) {
      toast.error(
        /printed_resources/.test(error.message)
          ? "Printed resources need docs/sql/phase2/14-library.sql to be run first."
          : error.message,
      );
      return false;
    }
    if (done) toast.success(done);
    onChanged();
    return true;
  };

  const savePrinted = (list: PrintedResource[], done: string) => save("printed", { printed_resources: list }, done);

  /** Puts a file in lesson-media under a new name and returns its address. */
  const upload = async (body: Blob, name: string, type: string) => {
    const path = printedPath(lesson.id, name);
    const { error } = await supabase.storage
      .from("lesson-media")
      .upload(path, body, { contentType: type || undefined, cacheControl: LESSON_MEDIA_CACHE });
    if (error) throw error;
    return supabase.storage.from("lesson-media").getPublicUrl(path).data.publicUrl;
  };

  const addFiles = async (files: FileList) => {
    setBusy("printed");
    try {
      const added: PrintedResource[] = [];
      for (const f of Array.from(files)) {
        const kind = printedKind(f.name);
        const pages = kind === "pdf" ? await countPages(await f.arrayBuffer(), "pdf") : kind === "image" ? 1 : null;
        const url = await upload(f, f.name, f.type);
        added.push({ title: (newTitle.trim() && files.length === 1 ? newTitle.trim() : f.name.replace(/\.[^.]+$/, "")), url, pages });
      }
      setNewTitle("");
      await savePrinted([...printed, ...added], added.length === 1 ? "Printed resource added." : `${added.length} printed resources added.`);
    } catch (e) {
      toast.error(`Could not upload: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  /** Copies an old /lessons/... file into lesson-media and points the list at it. */
  const moveIntoStorage = async (i: number) => {
    const r = printed[i];
    setBusy("printed");
    try {
      const res = await fetch(r.url);
      if (!res.ok || /text\/html/.test(res.headers.get("content-type") ?? "") && printedKind(r.url) !== "other") {
        throw new Error("the file is not in the published app yet");
      }
      const blob = await res.blob();
      const url = await upload(blob, nameFromUrl(r.url), blob.type);
      const pages = r.pages ?? (await countPages(url));
      await savePrinted(printed.map((x, j) => (j === i ? { ...x, url, pages } : x)), "Moved into storage.");
    } catch (e) {
      toast.error(`Could not move it: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const remove = (i: number) => {
    if (!window.confirm(`Take "${printed[i].title}" off this session? The file stays in storage.`)) return;
    void savePrinted(printed.filter((_, j) => j !== i), "Taken off.");
  };

  const rename = (i: number, t: string) => {
    const v = t.trim();
    if (!v || v === printed[i].title) return;
    void savePrinted(printed.map((x, j) => (j === i ? { ...x, title: v } : x)), "Renamed.");
  };

  const toggleFeatured = () => {
    if (!lesson.featured && featuredCount >= 5) {
      toast.error("You can feature up to 5 sessions. Unfeature one first.");
      return;
    }
    void save("feature", { featured: !lesson.featured }, lesson.featured ? "No longer featured." : "Featured.");
  };

  const del = async () => {
    setBusy("delete");
    try {
      await deleteLessonCompletely(lesson.id);
      toast.success(`"${lesson.title}" deleted.`);
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap gap-2">
        <Link to="/admin/designer/$lessonId" params={{ lessonId: lesson.id }} className={ghost}>
          Edit in the designer
        </Link>
        <button type="button" className={ghost} onClick={toggleFeatured} disabled={busy !== null} aria-pressed={lesson.featured}>
          {lesson.featured ? "★ Featured (press to unfeature)" : "☆ Feature"}
        </button>
        <a href="/admin" className={ghost}>
          Send to tutors (Admin, Send)
        </a>
      </div>

      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = title.trim();
          if (t && t !== lesson.title) void save("rename", { title: t }, "Renamed.");
        }}
      >
        <label htmlFor="m-title" className={h4}>Name</label>
        <div className="flex flex-wrap gap-2">
          <input id="m-title" className={`${field} flex-1`} value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit" className={ghost} disabled={busy !== null || !title.trim() || title.trim() === lesson.title}>
            Rename
          </button>
        </div>
      </form>

      <div className="grid gap-2">
        <span className={h4}>Subject and level</span>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Subject"
            className={field}
            value={lesson.category ?? ""}
            onChange={(e) => {
              const c = e.target.value || null;
              void save("subject", { category: c, level: hasLevels(c) ? lesson.level : null });
            }}
          >
            <option value="">No subject</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {hasLevels(lesson.category) && (
            <select aria-label="Level" className={field} value={lesson.level ?? ""} onChange={(e) => void save("level", { level: e.target.value || null })}>
              <option value="">No level</option>
              {LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <label className="flex items-center gap-2 text-sm text-[#9fb0d6]">
            Made for
            <select
              className={field}
              value={lesson.delivery ?? "room"}
              onChange={(e) => void save("delivery", { delivery: e.target.value })}
              title="Tablet lessons show the Screen 1 side on every tablet."
            >
              <option value="room">The room</option>
              <option value="tablet">Tablets</option>
              <option value="both">Both</option>
            </select>
          </label>
        </div>
      </div>

      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save("form", { ms_form_url: formUrl.trim() || null, ms_form_title: formTitle.trim() || null }, "Form saved.");
        }}
      >
        <span className={h4}>Linked form</span>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Form title" placeholder="Form title, e.g. End of session feedback" className={`${field} flex-1 basis-56`} value={formTitle} onChange={(e) => setFormTitle(e.target.value)} />
          <input aria-label="Form address" placeholder="https://forms.office.com/…" className={`${field} flex-[2] basis-64`} value={formUrl} onChange={(e) => setFormUrl(e.target.value)} />
          <button type="submit" className={ghost} disabled={busy !== null}>Save</button>
          {lesson.ms_form_url && (
            <button
              type="button"
              className={ghost}
              disabled={busy !== null}
              onClick={() => {
                setFormUrl("");
                setFormTitle("");
                void save("form", { ms_form_url: null, ms_form_title: null }, "Form unlinked.");
              }}
            >
              Unlink
            </button>
          )}
        </div>
      </form>

      <div className="grid gap-2">
        <span className={h4}>Printed resources</span>
        {printed.length === 0 && <p className="m-0 text-sm text-[#9fb0d6]">Nothing printed yet.</p>}
        <ul className="m-0 grid list-none gap-2 p-0">
          {printed.map((r, i) => (
            <li key={`${r.url}-${i}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-[#021841] px-3 py-2">
              <input
                aria-label={`Title of printed resource ${i + 1}`}
                defaultValue={r.title}
                onBlur={(e) => rename(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                }}
                className={`${field} flex-1 basis-48 py-1.5`}
              />
              <span className="text-xs text-[#9fb0d6]">{r.pages ? `${r.pages} page${r.pages === 1 ? "" : "s"}` : printedKind(r.url) === "pdf" ? "PDF" : ""}</span>
              {isInsideApp(r.url) && (
                <button type="button" className={`${ghost} py-1.5`} disabled={busy !== null} onClick={() => void moveIntoStorage(i)}
                  title="This file is inside the app, which only works after a publish. Copy it into lesson-media so it always loads.">
                  Move it into storage
                </button>
              )}
              <button type="button" className={`${ghost} py-1.5`} disabled={busy !== null} onClick={() => remove(i)}>
                Take off
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label="Title for the next file (optional)" placeholder="Title (optional), e.g. Ranking cards (cut out)" className={`${field} flex-1 basis-64`} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
          <label className={`${ghost} cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-[#ffd30c] ${busy === "printed" ? "opacity-50" : ""}`}>
            {busy === "printed" ? "Uploading…" : "Add a PDF or picture"}
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              multiple
              className="sr-only"
              disabled={busy !== null}
              onChange={(e) => {
                if (e.target.files?.length) void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[#27407c] pt-5">
        <button type="button" className={ghost} disabled={busy !== null} onClick={() => void save("archive", { archived: !lesson.archived }, lesson.archived ? "Back in the library." : "Archived: tutors no longer see it.")}>
          {lesson.archived ? "Unarchive" : "Archive"}
        </button>
        {!confirmDelete ? (
          <button type="button" className={`${ghost} border-[#7a2130] text-[#ff9aa5] hover:border-[#ff9aa5]`} disabled={busy !== null} onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-[#7a2130] px-3 py-2">
            <span className="text-sm">Delete "{lesson.title}" and all its slides for good? This cannot be undone.</span>
            <button type="button" className={`${ghost} border-[#7a2130] text-[#ff9aa5]`} disabled={busy !== null} onClick={() => void del()} autoFocus>
              {busy === "delete" ? "Deleting…" : "Yes, delete it"}
            </button>
            <button type="button" className={ghost} onClick={() => setConfirmDelete(false)}>Keep it</button>
          </div>
        )}
      </div>
    </div>
  );
}
