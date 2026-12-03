// Usage & settings tab on /admin: how big the database and storage are, how
// much is running, AI use, and the switches and limits in app_settings. Also
// runs the housekeeping clean-up on demand.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { db } from "@/lib/account";
import { bytes, runHousekeeping } from "@/lib/usage";

type Usage = {
  database_bytes: number;
  tables: Record<string, number>;
  storage: Record<string, { files: number; bytes: number }>;
  whiteboard_bytes: number;
  responses: number;
  lessons: number;
  lessons_archived: number;
  staff: number;
  running_now: number;
  sessions_by_day: { day: string; sessions: number; answers: number }[];
  ai_calls_today: number;
  ai_calls_7_days: number;
};

type Settings = {
  ai_enabled: boolean;
  tablet_join_enabled: boolean;
  tablet_realtime_enabled: boolean;
  max_live_sessions: number;
  max_participants: number;
  max_responses_per_session: number;
  keep_days: number;
  last_housekeeping_at: string | null;
  last_housekeeping: Record<string, number | string> | null;
};

export function UsageTab() {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const [{ data: u, error: uErr }, { data: st }] = await Promise.all([
      db().rpc("admin_usage"),
      db().from("app_settings").select("*").maybeSingle(),
    ]);
    if (uErr) setError(uErr.message);
    setUsage((u ?? null) as Usage | null);
    setSettings((st ?? null) as Settings | null);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async (patch: Partial<Settings>) => {
    setSettings((s) => (s ? { ...s, ...patch } : s));
    const { error: err } = await db().from("app_settings").update(patch).eq("id", true);
    if (err) {
      toast.error(err.message);
      void load();
    } else toast.success("Saved");
  };

  const cleanNow = async () => {
    setRunning(true);
    try {
      const r = await runHousekeeping(true);
      toast.success(
        `Clean-up done: ${r.summarised ?? 0} summaries written, ${r.cleared ?? 0} classes cleared, ${r.drawings_deleted ?? 0} drawings deleted.`,
      );
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  if (error && !usage)
    return (
      <p className="text-muted-foreground">
        Usage figures are not available yet: run the package 3 SQL. <span className="text-xs opacity-60">({error})</span>
      </p>
    );
  if (!usage || !settings) return <p className="text-muted-foreground">Loading…</p>;

  const media = usage.storage["lesson-media"];
  const days = usage.sessions_by_day;
  const peak = Math.max(1, ...days.map((d) => d.sessions));
  const last = settings.last_housekeeping;

  return (
    <div className="space-y-10">
      <section className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Tile label="Database" value={bytes(usage.database_bytes)} note={`Answers table ${bytes(usage.tables.responses)}`} />
        <Tile label="Lesson media" value={bytes(media?.bytes)} note={`${media?.files ?? 0} files · drawings ${bytes(usage.whiteboard_bytes + (usage.storage["session-uploads"]?.bytes ?? 0))}`} />
        <Tile label="Running now" value={String(usage.running_now)} note={`Limit ${settings.max_live_sessions}`} />
        <Tile label="AI calls" value={String(usage.ai_calls_today)} note={`today · ${usage.ai_calls_7_days} this week`} />
        <Tile label="Lessons" value={String(usage.lessons)} note={`${usage.lessons_archived} archived`} />
        <Tile label="Staff" value={String(usage.staff)} note="with a role" />
        <Tile label="Answers held" value={usage.responses.toLocaleString("en-GB")} note={`kept ${settings.keep_days} days`} />
      </section>

      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">Classes, last 14 days</h2>
        {days.length === 0 ? (
          <p className="text-muted-foreground">No classes yet.</p>
        ) : (
          <div className="flex items-end gap-2 h-40 border-b border-border">
            {days.map((d) => (
              <div key={d.day} className="flex-1 flex flex-col items-center justify-end gap-1 h-full" title={`${d.sessions} classes, ${d.answers} answers`}>
                <span className="text-xs tabular-nums">{d.sessions}</span>
                <div className="w-full rounded-t bg-[color:var(--cyan)]" style={{ height: `${(d.sessions / peak) * 100}%` }} />
                <span className="text-[10px] text-muted-foreground">
                  {new Date(d.day).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card/40 p-6 space-y-6">
        <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">Switches and limits</h2>
        <Toggle
          label="AI is on"
          note="The lesson agent and AI pictures. Switch off to stop all AI spending at once."
          checked={settings.ai_enabled}
          onChange={(v) => void save({ ai_enabled: v })}
        />
        <Toggle
          label="Tablets can join"
          note="For tablet mode, when it arrives. Switch off to stop new tablets joining any class."
          checked={settings.tablet_join_enabled}
          onChange={(v) => void save({ tablet_join_enabled: v })}
        />
        <div className="grid gap-6 md:grid-cols-3">
          <NumberSetting label="Keep answers and drawings for (days)" value={settings.keep_days} min={1} max={365}
            onSave={(n) => void save({ keep_days: n })} />
          <NumberSetting label="Most lessons running at once" value={settings.max_live_sessions} min={1} max={200}
            onSave={(n) => void save({ max_live_sessions: n })} />
          <NumberSetting label="Most answers per class" value={settings.max_responses_per_session} min={100} max={100000}
            onSave={(n) => void save({ max_responses_per_session: n })} />
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card/40 p-6 space-y-3">
        <h2 className="text-lg font-extrabold uppercase tracking-widest text-[color:var(--cyan)]">Clean-up</h2>
        <p className="text-sm text-muted-foreground">
          Runs by itself when an admin opens this page, at most once an hour. It ends lessons left running for 14 hours,
          keeps a summary of every finished class, and deletes answers and drawings older than {settings.keep_days} days.
          Reports keep working from the summaries.
        </p>
        <p className="text-sm">
          Last run:{" "}
          {settings.last_housekeeping_at
            ? `${new Date(settings.last_housekeeping_at).toLocaleString("en-GB")}${
                last ? ` · ${last.summarised ?? 0} summarised, ${last.cleared ?? 0} cleared, ${last.drawings_deleted ?? 0} drawings deleted` : ""
              }`
            : "never"}
        </p>
        <Button onClick={() => void cleanNow()} disabled={running}>
          {running ? "Cleaning up…" : "Run clean-up now"}
        </Button>
      </section>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-5">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-3xl font-extrabold mt-1 tabular-nums">{value}</div>
      {note && <div className="text-xs text-muted-foreground mt-1">{note}</div>}
    </div>
  );
}

function Toggle({ label, note, checked, onChange }: { label: string; note: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-6">
      <span>
        <span className="font-semibold block">{label}</span>
        <span className="text-sm text-muted-foreground">{note}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function NumberSetting({ label, value, min, max, onSave }: { label: string; value: number; min: number; max: number; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const n = Number(v);
  const valid = Number.isInteger(n) && n >= min && n <= max;
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex gap-2">
        <Input type="number" min={min} max={max} value={v} onChange={(e) => setV(e.target.value)} />
        <Button variant="outline" disabled={!valid || n === value} onClick={() => onSave(n)}>
          Save
        </Button>
      </div>
    </div>
  );
}
