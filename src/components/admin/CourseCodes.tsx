// Sessions started from a lesson file whose tutor left the course code blank
// (Load your session lets them; Clark, 4 Dec 2026: "will get an email later
// asking for it"). The admin team email the tutor the file was sent to and
// type the code in here. Needs docs/sql/phase2/10-session-course.sql.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { db } from "@/lib/account";

type Row = {
  id: string;
  lesson_id: string | null;
  created_at: string;
  department: string | null;
  room_id: string | null;
};

const DAYS = 90;

export function CourseCodesToChase() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [rooms, setRooms] = useState<Record<string, string>>({});
  const [codes, setCodes] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
      const [{ data, error }, { data: runners }, { data: ls }, { data: rs }] = await Promise.all([
        db().from("sessions").select("id, lesson_id, created_at, department, room_id, owner_id")
          .eq("kind", "live").is("course_code", null).gte("created_at", since)
          .order("created_at", { ascending: false }).limit(300),
        db().from("file_runners").select("user_id"),
        db().from("lessons").select("id, title"),
        db().from("rooms").select("id, name"),
      ]);
      if (error) return setRows(null); // before script 10: nothing to show
      const runnerIds = new Set(((runners ?? []) as { user_id: string }[]).map((r) => r.user_id));
      setRows(((data ?? []) as (Row & { owner_id: string | null })[]).filter((r) => r.owner_id && runnerIds.has(r.owner_id)));
      setTitles(Object.fromEntries(((ls ?? []) as { id: string; title: string }[]).map((l) => [l.id, l.title])));
      setRooms(Object.fromEntries(((rs ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name])));
    })();
  }, []);

  if (!rows || rows.length === 0) return null;

  const save = async (r: Row) => {
    const code = (codes[r.id] ?? "").trim();
    if (!code) return;
    const { error } = await db().rpc("set_session_course", { p_session: r.id, p_department: r.department, p_course_code: code });
    if (error) return toast.error(error.message);
    setRows((list) => (list ?? []).filter((x) => x.id !== r.id));
    toast.success("Course code saved.");
  };

  return (
    <section>
      <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--orange)] mb-2">Course codes to chase</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Sessions run from a lesson file without a course code (last {DAYS} days). Email the tutor you sent the file to, then type the code in.
      </p>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
              <th className="py-3 px-4">Date</th>
              <th className="py-3 px-4">Lesson</th>
              <th className="py-3 px-4">Department</th>
              <th className="py-3 px-4">Room</th>
              <th className="py-3 px-4">Course code</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border/40">
                <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                </td>
                <td className="py-3 px-4 font-medium">{(r.lesson_id && titles[r.lesson_id]) || "—"}</td>
                <td className="py-3 px-4">{r.department ?? "—"}</td>
                <td className="py-3 px-4">{(r.room_id && rooms[r.room_id]) || "—"}</td>
                <td className="py-3 px-4">
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(r); }}>
                    <Input value={codes[r.id] ?? ""} onChange={(e) => setCodes((c) => ({ ...c, [r.id]: e.target.value }))}
                      maxLength={30} placeholder="Code" className="h-9 w-32 uppercase" />
                    <Button type="submit" size="sm" variant="outline">Save</Button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
