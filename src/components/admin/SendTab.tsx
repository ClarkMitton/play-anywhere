// Send tab on /admin: send lessons to tutors. A tutor sees and can run only
// the lessons sent to them (lesson_assignments). Admins see every lesson, so
// they are not listed here.

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { db, personName } from "@/lib/account";
import { useSignedIn } from "@/components/RequireAccess";

type LessonRow = { id: string; title: string; category: string | null; level: string | null };
type Tutor = { id: string; email: string; display_name: string | null };

export function SendTab() {
  const me = useSignedIn().account;
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [tutors, setTutors] = useState<Tutor[]>([]);
  const [sent, setSent] = useState<Set<string>>(new Set()); // `${lesson}:${user}`
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [{ data: ls }, { data: profiles }, { data: roles }, { data: asg }] = await Promise.all([
      db().from("lessons").select("id, title, category, level").eq("archived", false).order("title"),
      db().from("profiles").select("id, email, display_name, active"),
      db().from("user_roles").select("user_id, role"),
      db().from("lesson_assignments").select("lesson_id, user_id"),
    ]);
    const staffIds = new Set(((roles ?? []) as { user_id: string; role: string }[]).filter((r) => r.role === "staff").map((r) => r.user_id));
    const adminIds = new Set(((roles ?? []) as { user_id: string; role: string }[]).filter((r) => r.role === "admin").map((r) => r.user_id));
    setLessons((ls ?? []) as LessonRow[]);
    setTutors(
      ((profiles ?? []) as (Tutor & { active: boolean })[])
        .filter((p) => p.active && staffIds.has(p.id) && !adminIds.has(p.id))
        .sort((a, b) => personName(a).localeCompare(personName(b))),
    );
    setSent(new Set(((asg ?? []) as { lesson_id: string; user_id: string }[]).map((a) => `${a.lesson_id}:${a.user_id}`)));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const countFor = (id: string) => tutors.filter((t) => sent.has(`${id}:${t.id}`)).length;
  const shownLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? lessons.filter((l) => l.title.toLowerCase().includes(q)) : lessons;
  }, [lessons, search]);
  const lesson = lessons.find((l) => l.id === lessonId) ?? null;

  const toggle = async (tutor: Tutor, on: boolean) => {
    if (!lesson) return;
    const key = `${lesson.id}:${tutor.id}`;
    setBusy(key);
    const { error } = on
      ? await db().from("lesson_assignments").insert({ lesson_id: lesson.id, user_id: tutor.id, assigned_by: me.id })
      : await db().from("lesson_assignments").delete().eq("lesson_id", lesson.id).eq("user_id", tutor.id);
    setBusy(null);
    if (error && !/duplicate/i.test(error.message)) return toast.error(error.message);
    setSent((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1fr]">
      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">1. Pick a lesson</h2>
        <Input placeholder="Search lessons" value={search} onChange={(e) => setSearch(e.target.value)} className="mb-3" />
        <div className="rounded-xl border border-border divide-y divide-border/40 max-h-[60vh] overflow-y-auto">
          {shownLessons.map((l) => {
            const n = countFor(l.id);
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setLessonId(l.id)}
                className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                  l.id === lessonId ? "bg-[color:var(--cyan)]/15" : "hover:bg-card/60"
                }`}
              >
                <span>
                  <span className="font-semibold">{l.title}</span>
                  {(l.category || l.level) && (
                    <span className="block text-xs text-muted-foreground">{[l.category, l.level].filter(Boolean).join(" · ")}</span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground shrink-0">{n ? `Sent to ${n}` : "Not sent"}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">2. Tick who gets it</h2>
        {!lesson ? (
          <p className="text-muted-foreground">Pick a lesson on the left.</p>
        ) : tutors.length === 0 ? (
          <p className="text-muted-foreground">No staff yet. Add tutors on the People tab first.</p>
        ) : (
          <>
            <p className="mb-3 font-semibold">{lesson.title}</p>
            <div className="rounded-xl border border-border divide-y divide-border/40">
              {tutors.map((t) => {
                const key = `${lesson.id}:${t.id}`;
                return (
                  <label key={t.id} className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-card/60">
                    <Checkbox
                      checked={sent.has(key)}
                      disabled={busy === key}
                      onCheckedChange={(v) => void toggle(t, v === true)}
                    />
                    <span>
                      <span className="font-semibold">{personName(t)}</span>
                      <span className="block text-xs text-muted-foreground">{t.email}</span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground mt-3">Changes save as you tick. Admins can run every lesson.</p>
          </>
        )}
      </section>
    </div>
  );
}
