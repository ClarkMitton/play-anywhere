// Admin panel — Step 7
// Admins only (signed in with the admin role). Tabs: Lessons, Send, People,
// Rooms, Data, Usage. A tutor may open /admin/plan/$lessonId only.
// Stage designer navigation wires to /admin/designer/$lessonId (created in Step 8).

import { deleteLessonCompletely } from "@/lib/lessonCleanup";
import { fetchAllResponses, fetchLiveSessions } from "@/lib/sessions";
import { db, signOut } from "@/lib/account";
import { RequireAccess } from "@/components/RequireAccess";
import { PeopleTab } from "@/components/admin/PeopleTab";
import { RoomsTab } from "@/components/admin/RoomsTab";
import { SendTab } from "@/components/admin/SendTab";
import { UsageTab } from "@/components/admin/UsageTab";
import { ImpactReport } from "@/components/admin/ImpactReport";
import { CourseCodesToChase } from "@/components/admin/CourseCodes";
import { runHousekeeping } from "@/lib/usage";
import { LESSON_MEDIA_CACHE, shrinkPicture } from "@/lib/pictures";
import { downloadLessonFile, makeLessonFile } from "@/lib/lessonFile";
import { toast } from "sonner";
import { buildConfidenceReport, confidenceReportCsv, scaleMaxFromContent, type SessionSummary } from "@/lib/confidenceReport";
import { createFileRoute, Link, Outlet, useMatchRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES, LEVELS, hasLevels, filterLessons } from "@/lib/categories";
import { ScreendLogo } from "@/components/ScreendLogo";


// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
type ResourceFile = {
  name: string;
  url: string;
  type: string;
  size: number;
  path: string;
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  estimated_duration_mins: number;
  ms_form_url: string | null;
  ms_form_title: string | null;
  slots: unknown;
  resource_bucket: ResourceFile[] | null;
  featured: boolean;
  category: string | null;
  level: string | null;
  created_at: string;
  updated_at: string;
  run_count?: number;
  last_run?: string | null;
  archived?: boolean;
  delivery?: "room" | "tablet" | "both";
};

type SessionRow = {
  id: string;
  lesson_id: string | null;
  created_at: string;
  ended_at: string | null;
  status: string;
  lessonTitle?: string;
  summary?: SessionSummary | null;
};

type ResponseRow = {
  id: string;
  session_id: string | null;
  slot_id: string | null;
  response_type: string;
  response_data: unknown;
  screen_role: string;
  created_at: string;
};

// ─────────────────────────────────────────────
// Route
// ─────────────────────────────────────────────
export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Lesson admin · SCREEN'D" },
      { name: "description", content: "Manage immersive lessons, agent drafts and session reports." },
      { property: "og:title", content: "Lesson admin · SCREEN'D" },
      { property: "og:description", content: "Manage immersive lessons, agent drafts and session reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  // When a child route (e.g. /admin/designer/$lessonId) is active, render the
  // Outlet instead of the AdminPanel so the child component actually mounts.
  const matchRoute = useMatchRoute();
  const onChildRoute = !matchRoute({ to: "/admin", fuzzy: false });
  // Tutors read a lesson's teacher plan; everything else here is for admins.
  const onPlan = !!matchRoute({ to: "/admin/plan/$lessonId", fuzzy: true });
  return (
    <RequireAccess role={onPlan ? "staff" : "admin"}>
      {onChildRoute ? <Outlet /> : <AdminPanel />}
    </RequireAccess>
  );
}

// ─────────────────────────────────────────────
// ADMIN PANEL SHELL
// ─────────────────────────────────────────────
function AdminPanel() {
  // Clean-up runs when an admin opens this page; the function itself skips if
  // it ran in the last hour, so this costs nothing most of the time.
  useEffect(() => {
    runHousekeeping().catch((e) => console.warn("Clean-up did not run:", e));
  }, []);
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between px-8 py-6 border-b border-border/60">
        <div>
          <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">
            Admin
          </div>
          <h1 className="mt-2"><ScreendLogo layout="inline" size="1.5rem" /></h1>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/control"
            className="text-xs uppercase tracking-widest h-10 px-4 inline-flex items-center rounded-md border border-[color:var(--cyan)]/50 text-[color:var(--cyan)] hover:bg-[color:var(--cyan)]/10 transition-colors"
          >
            Control room
          </a>
          <a
            href="/admin/test"
            className="text-xs uppercase tracking-widest h-10 px-4 inline-flex items-center rounded-md border border-[color:var(--orange)]/50 text-[color:var(--orange)] hover:bg-[color:var(--orange)]/10 transition-colors"
          >
            ⚡ Test Mode
          </a>
          <a
            href="/staff"
            className="text-sm text-muted-foreground hover:text-[color:var(--cyan)] transition-colors uppercase tracking-widest"
          >
            ← My lessons
          </a>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-sm text-muted-foreground hover:text-[color:var(--orange)] transition-colors uppercase tracking-widest"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-8 py-8">
        <Tabs defaultValue="lessons">
          <TabsList className="mb-8 bg-card/60 border border-border">
            <TabsTrigger value="lessons" className="uppercase tracking-widest text-sm px-6">
              Lessons
            </TabsTrigger>
            <TabsTrigger value="send" className="uppercase tracking-widest text-sm px-6">
              Send
            </TabsTrigger>
            <TabsTrigger value="people" className="uppercase tracking-widest text-sm px-6">
              People
            </TabsTrigger>
            <TabsTrigger value="rooms" className="uppercase tracking-widest text-sm px-6">
              Rooms
            </TabsTrigger>
            <TabsTrigger value="data" className="uppercase tracking-widest text-sm px-6">
              Data
            </TabsTrigger>
            <TabsTrigger value="usage" className="uppercase tracking-widest text-sm px-6">
              Usage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="lessons">
            <LessonsTab />
          </TabsContent>
          <TabsContent value="send">
            <SendTab />
          </TabsContent>
          <TabsContent value="people">
            <PeopleTab />
          </TabsContent>
          <TabsContent value="rooms">
            <RoomsTab />
          </TabsContent>
          <TabsContent value="data">
            <DataTab />
          </TabsContent>
          <TabsContent value="usage">
            <UsageTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// LESSONS TAB
// ─────────────────────────────────────────────
function LessonsTab() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null);
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [catFilter, setCatFilter] = useState("All");
  const [levelFilter, setLevelFilter] = useState("All");

  const loadLessons = useCallback(async () => {
    // Run counts: real classes only (not previews or tests), and every session,
    // not just the first 1,000 the database returns in one go.
    const [{ data }, { data: runs }] = await Promise.all([
      supabase.from("lessons").select("*").order("created_at", { ascending: false }),
      fetchLiveSessions<{ lesson_id: string | null; created_at: string }>("lesson_id, created_at"),
    ]);
    const counts = new Map<string, number>();
    const lastRun = new Map<string, string>(); // newest first, so the first seen is the latest
    for (const r of runs) {
      if (!r.lesson_id) continue;
      counts.set(r.lesson_id, (counts.get(r.lesson_id) ?? 0) + 1);
      if (!lastRun.has(r.lesson_id)) lastRun.set(r.lesson_id, r.created_at);
    }
    setLessons(
      ((data ?? []) as unknown as Lesson[]).map((l) => ({ ...l, run_count: counts.get(l.id) ?? 0, last_run: lastRun.get(l.id) ?? null })),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLessons();
  }, [loadLessons]);

  const toggleFeatured = async (lesson: Lesson) => {
    const next = !lesson.featured;
    // Up to 5 featured lessons at once.
    if (next && lessons.filter((l) => l.featured).length >= 5) {
      window.alert("You can feature up to 5 lessons. Unfeature one first.");
      return;
    }
    await supabase.from("lessons").update({ featured: next }).eq("id", lesson.id);
    loadLessons();
  };

  const deleteLesson = async (lesson: Lesson) => {
    await deleteLessonCompletely(lesson.id);
    setDeleteTarget(null);
    loadLessons();
  };

  const handleBatchUpload = async (lesson: Lesson, files: FileList) => {
    setUploadingFor(lesson.id);
    const uploaded: ResourceFile[] = [];

    for (const original of Array.from(files)) {
      // Pictures are shrunk to big-screen size first (lib/pictures.ts); other files go as they are.
      const file = await shrinkPicture(original);
      // Sanitise filename to avoid storage path issues
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const path = `lessons/${lesson.id}/${safeName}`;

      const { error } = await supabase.storage
        .from("lesson-media")
        .upload(path, file, { upsert: true, cacheControl: LESSON_MEDIA_CACHE });

      if (!error) {
        const {
          data: { publicUrl },
        } = supabase.storage.from("lesson-media").getPublicUrl(path);
        uploaded.push({ name: original.name, url: publicUrl, type: file.type, size: file.size, path });
      }
    }

    if (uploaded.length > 0) {
      const existing = Array.isArray(lesson.resource_bucket) ? lesson.resource_bucket : [];
      await supabase
        .from("lessons")
        .update({ resource_bucket: [...existing, ...uploaded] })
        .eq("id", lesson.id);
      loadLessons();
    }

    setUploadingFor(null);
  };

  if (loading) {
    return <div className="text-muted-foreground text-center py-24 text-xl">Loading…</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-extrabold uppercase tracking-widest">
          Lessons ({lessons.length})
        </h2>
        <div className="flex gap-2">
          <Link to="/admin/agent" search={{ lesson: undefined }}>
            <Button
              variant="outline"
              className="h-11 px-6 uppercase tracking-widest border-[color:var(--cyan)] text-[color:var(--cyan)] hover:bg-[color:var(--cyan)]/10"
            >
              Build with the agent
            </Button>
          </Link>
          <Button
            onClick={() => setCreateOpen(true)}
            className="h-11 px-6 uppercase tracking-widest"
          >
            + New Lesson
          </Button>
        </div>
      </div>

      {lessons.length === 0 ? (
        <div className="text-center py-24 animate-slot-in">
          <div className="text-4xl font-extrabold mb-3">No lessons yet</div>
          <div className="text-muted-foreground mb-8">Create your first lesson to get started.</div>
          <Button
            onClick={() => setCreateOpen(true)}
            className="h-14 px-8 text-lg uppercase tracking-widest"
          >
            Create Lesson
          </Button>
        </div>
      ) : (
        <>
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
            {["All", ...CATEGORIES, "No category"].map((c) => {
              const count = c === "All" ? lessons.length : c === "No category" ? lessons.filter((l) => !l.category).length : lessons.filter((l) => l.category === c).length;
              return (
                <Button key={c} size="sm" variant={catFilter === c ? "default" : "outline"} aria-pressed={catFilter === c}
                  onClick={() => { setCatFilter(c); setLevelFilter("All"); }}>
                  {c} ({count})
                </Button>
              );
            })}
          </div>
          {hasLevels(catFilter) && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Level">
              {["All", ...LEVELS].map((lv) => (
                <Button key={lv} size="sm" variant={levelFilter === lv ? "secondary" : "ghost"} aria-pressed={levelFilter === lv} onClick={() => setLevelFilter(lv)}>
                  {lv === "All" ? "All levels" : lv}
                </Button>
              ))}
            </div>
          )}
        </div>
        <div className="grid gap-4">
          {(catFilter === "No category" ? lessons.filter((l) => !l.category) : filterLessons(lessons, catFilter, levelFilter)).map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              onFeatured={() => toggleFeatured(lesson)}
              onEdit={() => {
                window.location.href = `/admin/designer/${lesson.id}`;
              }}
              onDelete={() => setDeleteTarget(lesson)}
              onDelivery={async (delivery) => {
                const { error } = await supabase.from("lessons").update({ delivery } as never).eq("id", lesson.id);
                if (error) alert(error.message);
                else loadLessons();
              }}
              onArchive={async () => {
                // Archived lessons stay in the database but tutors no longer see or run them.
                const { error } = await supabase
                  .from("lessons")
                  .update({ archived: !lesson.archived } as never)
                  .eq("id", lesson.id);
                if (error) alert(error.message);
                else loadLessons();
              }}
              onUpload={(files) => handleBatchUpload(lesson, files)}
              uploading={uploadingFor === lesson.id}
              onReload={loadLessons}
            />
          ))}
        </div>
        </>
      )}

      <CreateLessonModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={(lesson) => {
          setCreateOpen(false);
          loadLessons();
          // Navigate to stage designer (Step 8)
          window.location.href = `/admin/designer/${lesson.id}`;
        }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.title}"?</AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              This permanently removes the lesson and all its slots. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteLesson(deleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Lesson card ──────────────────────────────
function LessonCard({
  lesson,
  onFeatured,
  onEdit,
  onDelete,
  onArchive,
  onDelivery,
  onUpload,
  uploading,
  onReload,
}: {
  lesson: Lesson;
  onFeatured: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onArchive: () => void;
  onDelivery: (d: "room" | "tablet" | "both") => void;
  onUpload: (files: FileList) => void;
  uploading: boolean;
  onReload: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const fileCount = Array.isArray(lesson.resource_bucket) ? lesson.resource_bucket.length : 0;
  const [formEditOpen, setFormEditOpen] = useState(false);
  const [formUrl, setFormUrl] = useState(lesson.ms_form_url ?? "");
  const [formTitle, setFormTitle] = useState(lesson.ms_form_title ?? "");
  const [formSaving, setFormSaving] = useState(false);

  const saveForm = async () => {
    setFormSaving(true);
    await supabase
      .from("lessons")
      .update({
        ms_form_url: formUrl.trim() || null,
        ms_form_title: formTitle.trim() || null,
      })
      .eq("id", lesson.id);
    setFormSaving(false);
    setFormEditOpen(false);
    onReload();
  };

  const unlinkForm = async () => {
    await supabase
      .from("lessons")
      .update({ ms_form_url: null, ms_form_title: null })
      .eq("id", lesson.id);
    onReload();
  };

  const saveCategory = async (category: string | null, level: string | null) => {
    await supabase
      .from("lessons")
      .update({ category, level: hasLevels(category) ? level : null })
      .eq("id", lesson.id);
    onReload();
  };

  const [renaming, setRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState(lesson.title);
  const saveTitle = async () => {
    const t = newTitle.trim();
    if (t && t !== lesson.title) {
      await supabase.from("lessons").update({ title: t }).eq("id", lesson.id);
      onReload();
    }
    setRenaming(false);
  };

  return (
    <div className="bg-card/60 backdrop-blur border border-border rounded-2xl p-6 animate-slot-in">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            {renaming ? (
              <input
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onBlur={saveTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveTitle();
                  if (e.key === "Escape") { setNewTitle(lesson.title); setRenaming(false); }
                }}
                className="text-xl font-extrabold bg-background border border-border rounded-md px-2 py-1 min-w-[16rem]"
              />
            ) : (
              <>
                <h3 className="text-xl font-extrabold">{lesson.title}</h3>
                <button
                  type="button"
                  onClick={() => { setNewTitle(lesson.title); setRenaming(true); }}
                  className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground"
                  title="Rename lesson"
                >
                  ✎ Rename
                </button>
              </>
            )}
            {lesson.featured && (
              <Badge className="bg-[color:var(--orange)]/20 text-[color:var(--orange)] border border-[color:var(--orange)]/40 uppercase tracking-widest text-[10px] px-2">
                Featured
              </Badge>
            )}
          </div>
          <div className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
            Created {new Date(lesson.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            {" · "}Run {lesson.run_count ?? 0} {lesson.run_count === 1 ? "time" : "times"}
            {lesson.last_run &&
              `, last ${new Date(lesson.last_run).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`}
            {lesson.archived && <span className="ml-2 text-[color:var(--orange)]">· Archived</span>}
            {" · "}
            <label className="normal-case tracking-normal">
              Made for{" "}
              <select
                className="bg-card border border-border rounded px-1 py-0.5 text-foreground"
                value={lesson.delivery ?? "room"}
                onChange={(e) => onDelivery(e.target.value as "room" | "tablet" | "both")}
                title="Tablet lessons show the Screen 1 side on every tablet. Activities that need the two touch screens (buzzer, rotation, hotspots, spot the difference, Questions and Answers) are not on tablets yet."
              >
                <option value="room">Immersive room</option>
                <option value="tablet">Tablets</option>
                <option value="both">Both</option>
              </select>
            </label>
          </div>
          {lesson.description && (
            <p className="text-muted-foreground mt-1 text-sm max-w-2xl">{lesson.description}</p>
          )}
          <div className="flex items-center gap-5 mt-3 text-xs uppercase tracking-widest text-muted-foreground flex-wrap">
            <span>{lesson.estimated_duration_mins}m</span>
            <select aria-label="Category" value={lesson.category ?? ""} onChange={(e) => saveCategory(e.target.value || null, lesson.level)} className="bg-background border border-border rounded-md px-2 py-1 normal-case tracking-normal text-foreground">
              <option value="">No category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {hasLevels(lesson.category) && (
              <select aria-label="Level" value={lesson.level ?? ""} onChange={(e) => saveCategory(lesson.category, e.target.value || null)} className="bg-background border border-border rounded-md px-2 py-1 normal-case tracking-normal text-foreground">
                <option value="">No level</option>
                {LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            {fileCount > 0 && (
              <span>
                {fileCount} file{fileCount !== 1 ? "s" : ""}
              </span>
            )}
            {lesson.ms_form_url && (
              <span className="flex items-center gap-2">
                <span className="text-[color:var(--cyan)]">
                  {lesson.ms_form_title ? lesson.ms_form_title : "Form linked"}
                </span>
                <button
                  onClick={() => {
                    setFormUrl(lesson.ms_form_url ?? "");
                    setFormTitle(lesson.ms_form_title ?? "");
                    setFormEditOpen(true);
                  }}
                  className="text-muted-foreground hover:text-foreground transition-colors text-[10px]"
                  title="Edit form link"
                >
                  ✏
                </button>
                <button
                  onClick={unlinkForm}
                  className="text-destructive hover:text-destructive/80 transition-colors text-[10px]"
                  title="Unlink form"
                >
                  ✕
                </button>
              </span>
            )}
            {!lesson.ms_form_url && (
              <button
                onClick={() => {
                  setFormUrl("");
                  setFormTitle("");
                  setFormEditOpen(true);
                }}
                className="text-muted-foreground hover:text-[color:var(--cyan)] transition-colors"
                title="Link MS Form"
              >
                + Link form
              </button>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={onFeatured}
            className={`uppercase tracking-widest text-xs h-9 px-3 transition-colors ${
              lesson.featured
                ? "border-[color:var(--orange)] text-[color:var(--orange)]"
                : "border-border text-muted-foreground"
            }`}
          >
            {lesson.featured ? "★ Featured" : "☆ Feature"}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="uppercase tracking-widest text-xs h-9 px-3"
          >
            {uploading ? "Uploading…" : "↑ Files"}
          </Button>
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) onUpload(e.target.files);
              e.target.value = "";
            }}
          />

          <Link to="/card/$lessonId" params={{ lessonId: lesson.id }}>
            <Button
              size="sm"
              variant="outline"
              className="uppercase tracking-widest text-xs h-9 px-3"
            >
              Card
            </Button>
          </Link>
          <LessonFileButtons lessonId={lesson.id} title={lesson.title} />
          <Link to="/admin/plan/$lessonId" params={{ lessonId: lesson.id }}>
            <Button
              size="sm"
              variant="outline"
              className="uppercase tracking-widest text-xs h-9 px-3"
            >
              Plan
            </Button>
          </Link>
          <Link to="/admin/agent" search={{ lesson: lesson.id }}>
            <Button
              size="sm"
              variant="outline"
              className="uppercase tracking-widest text-xs h-9 px-3"
            >
              Agent
            </Button>
          </Link>

          <Button
            size="sm"
            variant="outline"
            onClick={onEdit}
            className="uppercase tracking-widest text-xs h-9 px-3"
          >
            Edit
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={onArchive}
            className="uppercase tracking-widest text-xs h-9 px-3"
            title={lesson.archived ? "Show to tutors again" : "Hide from tutors without deleting"}
          >
            {lesson.archived ? "Unarchive" : "Archive"}
          </Button>

          <Button
            size="sm"
            variant="destructive"
            onClick={onDelete}
            className="uppercase tracking-widest text-xs h-9 px-3"
          >
            Delete
          </Button>
        </div>
      </div>

      {/* Form link editor */}
      <Dialog open={formEditOpen} onOpenChange={(o) => !o && setFormEditOpen(false)}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold">Link MS Form</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs text-muted-foreground">
                Form title
              </Label>
              <Input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. End of lesson feedback"
                className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)]"
              />
            </div>
            <div className="space-y-2">
              <Label className="uppercase tracking-widest text-xs text-muted-foreground">
                Form URL
              </Label>
              <Input
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://forms.office.com/…"
                className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)]"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setFormEditOpen(false)} disabled={formSaving}>
              Cancel
            </Button>
            <Button onClick={saveForm} disabled={formSaving} className="uppercase tracking-widest">
              {formSaving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Create lesson modal ──────────────────────
function CreateLessonModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (lesson: Lesson) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [formUrl, setFormUrl] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setTitle("");
    setDescription("");
    setDuration("30");
    setFormUrl("");
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const save = async () => {
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setSaving(true);
    const { data, error: err } = await supabase
      .from("lessons")
      .insert({
        title: title.trim(),
        description: description.trim() || null,
        estimated_duration_mins: parseInt(duration) || 30,
        ms_form_url: formUrl.trim() || null,
        category: category || null,
        level: hasLevels(category) ? level || null : null,
        slots: [],
        resource_bucket: [],
      })
      .select()
      .single();
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    reset();
    onCreate(data as unknown as Lesson);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-2xl font-extrabold">New Lesson</DialogTitle>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Title *
            </Label>
            <Input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder="e.g. Introduction to Anatomy"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Description
            </Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview of the lesson"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              Duration (mins)
            </Label>
            <Input
              type="number"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              min={1}
              max={240}
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Category</Label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 bg-background border border-border rounded-md px-2">
                <option value="">No category</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            {hasLevels(category) && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Level</Label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full h-9 bg-background border border-border rounded-md px-2">
                  <option value="">No level</option>
                  {LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label className="uppercase tracking-widest text-xs text-muted-foreground">
              MS Forms URL
            </Label>
            <Input
              value={formUrl}
              onChange={(e) => setFormUrl(e.target.value)}
              placeholder="https://forms.office.com/…"
              className="bg-background/60 border-border focus-visible:border-[color:var(--cyan)] focus-visible:ring-[color:var(--cyan)]"
            />
          </div>

          {error && (
            <div className="text-destructive text-sm uppercase tracking-widest">{error}</div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={saving || !title.trim()}
            className="uppercase tracking-widest"
          >
            {saving ? "Creating…" : "Create & Design"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────
// DATA TAB
// ─────────────────────────────────────────────
type ConfidenceGroup = {
  sessionId: string;
  date: string;
  lessonTitle: string;
  average: number;
  count: number;
};

function DataTab() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      // Real classes only, and every row: one plain select stops at 1,000 rows,
      // which silently dropped older sessions from the confidence report.
      const [sessRes, allResp, lessRes] = await Promise.all([
        fetchLiveSessions<SessionRow>("id, lesson_id, created_at, ended_at, status, state, summary"),
        fetchAllResponses<ResponseRow>(),
        supabase.from("lessons").select("id, title"),
      ]);
      const liveIds = new Set(sessRes.data.map((s) => s.id));
      const respRes = { data: allResp.data.filter((r) => !!r.session_id && liveIds.has(r.session_id)) };

      const lessonMap = new Map(
        ((lessRes.data ?? []) as { id: string; title: string }[]).map((l) => [l.id, l.title]),
      );

      // Department and course code (script 10), read apart so the reports still
      // load before that script has been run.
      const course = await fetchLiveSessions<{ id: string; department: string | null; course_code: string | null }>("id, department, course_code");
      const courseOf = new Map((course.error ? [] : course.data).map((c) => [c.id, c]));
      const sessWithTitle = ((sessRes.data ?? []) as SessionRow[]).map((s) => ({
        ...s,
        department: courseOf.get(s.id)?.department ?? null,
        course_code: courseOf.get(s.id)?.course_code ?? null,
        lessonTitle:
          (s.lesson_id && lessonMap.get(s.lesson_id)) ||
          ((s as { state?: { lesson_title?: string } }).state?.lesson_title ?? (s.lesson_id ? "Deleted lesson" : "—")),
      }));

      setSessions(sessWithTitle);
      setResponses((respRes.data ?? []) as ResponseRow[]);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="text-muted-foreground text-center py-24 text-xl">Loading data…</div>;
  }

  if (sessions.length === 0) {
    return (
      <div className="text-center py-24 animate-slot-in">
        <div className="text-4xl font-extrabold mb-3">No data yet</div>
        <div className="text-muted-foreground">Run some sessions to see results here.</div>
      </div>
    );
  }

  // Build per-session confidence checker averages
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const ccResponses = responses.filter((r) => r.response_type === "confidence_checker");

  const ccBySession = ccResponses.reduce<Map<string, ResponseRow[]>>((acc, r) => {
    const key = r.session_id ?? "";
    if (!acc.has(key)) acc.set(key, []);
    acc.get(key)!.push(r);
    return acc;
  }, new Map());

  const confidenceGroups: ConfidenceGroup[] = [];
  for (const [sid, resps] of ccBySession) {
    const sess = sessionMap.get(sid);
    if (!sess) continue;
    const scores = resps
      .map((r) => {
        const d = r.response_data as Record<string, unknown>;
        return typeof d?.score === "number" ? d.score : null;
      })
      .filter((s): s is number => s !== null);
    if (scores.length === 0) continue;
    confidenceGroups.push({
      sessionId: sid,
      date: new Date(sess.created_at).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      lessonTitle: sess.lessonTitle ?? "—",
      average: scores.reduce((a, b) => a + b, 0) / scores.length,
      count: scores.length,
    });
  }

  const pollLikertCount = responses.filter(
    (r) => r.response_type === "poll" || r.response_type === "likert",
  ).length;

  return (
    <div className="space-y-12">
      {/* Sessions table */}
      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">
          Sessions ({sessions.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Lesson</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Responses</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const durationMs = s.ended_at
                  ? new Date(s.ended_at).getTime() - new Date(s.created_at).getTime()
                  : null;
                const durationMins = durationMs !== null ? Math.round(durationMs / 60000) : null;
                // After clean-up the answers are gone; the kept summary has the count.
                const respCount = s.summary?.answers_total ?? responses.filter((r) => r.session_id === s.id).length;
                return (
                  <tr
                    key={s.id}
                    className="border-b border-border/40 hover:bg-card/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="py-3 px-4 font-medium">{s.lessonTitle}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`uppercase tracking-widest text-xs font-bold ${
                          s.status === "active"
                            ? "text-[color:var(--success)]"
                            : s.status === "ended"
                              ? "text-muted-foreground"
                              : "text-[color:var(--cyan)]"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      {durationMins !== null ? `${durationMins}m` : "—"}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">{respCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <CourseCodesToChase />
      <ImpactReport sessions={sessions} />
      <ConfidenceReport sessions={sessions} responses={responses} />
      {void confidenceGroups}

      {/* Poll / Likert placeholder */}
      {pollLikertCount > 0 && (
        <section>
          <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">
            Poll &amp; Likert Responses
          </h2>
          <div className="bg-card/60 rounded-xl border border-border p-6 text-muted-foreground">
            {pollLikertCount} response{pollLikertCount !== 1 ? "s" : ""} collected. Full breakdown
            available once the question system (Step 10) is live.
          </div>
        </section>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// CONFIDENCE REPORT (before vs after, for SLT)
// ─────────────────────────────────────────────
function ConfidenceReport({ sessions, responses }: { sessions: SessionRow[]; responses: ResponseRow[] }) {
  const [slotMax, setSlotMax] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    const ids = [...new Set(responses.filter((r) => r.response_type === "confidence_checker" && r.slot_id).map((r) => r.slot_id as string))];
    if (!ids.length) return;
    supabase.from("slots").select("id, screen1_content, screen2_content").in("id", ids).then(({ data }) => {
      const m = new Map<string, number>();
      for (const s of data ?? []) {
        const v = scaleMaxFromContent(s.screen1_content) ?? scaleMaxFromContent(s.screen2_content);
        if (v) m.set(s.id, v);
      }
      setSlotMax(m);
    });
  }, [responses]);
  const rows = buildConfidenceReport(sessions as never, responses as never, slotMax);
  if (rows.length === 0) return null;
  const totalStudents = rows.reduce((a, r) => a + r.participants, 0);
  const withBoth = rows.filter((r) => r.change !== null);
  const avgChange = withBoth.length ? withBoth.reduce((a, r) => a + (r.change ?? 0), 0) / withBoth.length : null;
  const improved = withBoth.filter((r) => (r.change ?? 0) > 0).length;
  const fmt = (n: number | null) => (n === null ? "—" : `${n.toFixed(0)}%`);

  const download = () => {
    const blob = new Blob([confidenceReportCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `confidence-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section>
      <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
        <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">
          Confidence Report · Before vs After
        </h2>
        <Button onClick={download} variant="outline">Download for SLT (CSV)</Button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {[
          ["Sessions", String(rows.length)],
          ["Students participated", String(totalStudents)],
          ["Avg change", avgChange === null ? "—" : `${avgChange > 0 ? "+" : ""}${avgChange.toFixed(0)} pts`],
          ["Sessions improved", withBoth.length ? `${improved}/${withBoth.length}` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="bg-card/60 rounded-xl border border-border p-4">
            <div className="text-xs uppercase tracking-widest text-muted-foreground">{k}</div>
            <div className="text-3xl font-extrabold mt-1">{v}</div>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Class / lesson</th>
              <th className="py-3 px-4">Students</th>
              <th className="py-3 px-4">Before</th>
              <th className="py-3 px-4">After</th>
              <th className="py-3 px-4">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.sessionId} className="border-b border-border/40">
                <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{r.date}</td>
                <td className="py-3 px-4 font-medium">{r.lessonTitle}</td>
                <td className="py-3 px-4">{r.participants}</td>
                <td className="py-3 px-4">{fmt(r.startAvg)}<span className="text-muted-foreground text-xs"> ({r.startCount})</span></td>
                <td className="py-3 px-4">{fmt(r.finalAvg)}<span className="text-muted-foreground text-xs"> ({r.finalCount})</span></td>
                <td className={`py-3 px-4 font-bold ${r.change === null ? "text-muted-foreground" : r.change > 0 ? "text-[color:var(--success)]" : r.change < 0 ? "text-[color:var(--orange)]" : ""}`}>
                  {r.change === null ? "—" : `${r.change > 0 ? "+" : ""}${r.change.toFixed(0)} pts`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Download the lesson as a .dlp file to email to tutors (lib/lessonFile.ts), and
 * stop every file made for it (an emailed file then no longer opens).
 */
function LessonFileButtons({ lessonId, title }: { lessonId: string; title: string }) {
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    const { data, error } = await db().rpc("lesson_file_make", { p_lesson: lessonId });
    setBusy(false);
    if (error || typeof data !== "string")
      return toast.error(
        /lesson_file_make|PGRST202|schema cache/i.test(`${error?.code} ${error?.message}`)
          ? "Lesson files need docs/sql/phase2/08-lesson-files.sql. Run it in Lovable first."
          : (error?.message ?? "The file could not be made."),
      );
    downloadLessonFile(makeLessonFile(data, lessonId, title));
    toast.success("Lesson file saved. Email it to the tutors who will run it.");
  };
  const stop = async () => {
    if (!window.confirm(`Stop every lesson file made for "${title}"? Files already emailed will no longer open. Tutors who have it in their lessons list keep it.`)) return;
    const { data, error } = await db().rpc("lesson_file_stop", { p_lesson: lessonId });
    if (error) return toast.error(error.message);
    toast.success(`${data ?? 0} file${data === 1 ? "" : "s"} stopped.`);
  };
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => void make()} disabled={busy}
        className="uppercase tracking-widest text-xs h-9 px-3" title="Download a lesson file (.dlp) to email to tutors">
        {busy ? "Making…" : "↓ File"}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => void stop()}
        className="uppercase tracking-widest text-xs h-9 px-2 text-muted-foreground" title="Stop every lesson file made for this lesson">
        Stop files
      </Button>
    </>
  );
}
