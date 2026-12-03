// Rooms tab on /admin: the rooms lessons run in. A tutor picks one when they
// start a lesson, so the control room (package 8) can show what is on where.
// "Tablet" rooms are for the tablet mode that comes in package 5.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/lib/account";

export type Room = { id: string; name: string; kind: "immersive" | "tablet"; active: boolean };

const KIND_LABEL: Record<Room["kind"], string> = { immersive: "Immersive room", tablet: "Tablet room" };

export function RoomsTab() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Room["kind"]>("immersive");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await db().from("rooms").select("id, name, kind, active").order("name");
    if (error) toast.error(error.message);
    setRooms((data ?? []) as Room[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) toast.error(/duplicate|unique/i.test(error.message) ? "There is already a room with that name." : error.message);
    await load();
    return !error;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (await run(() => db().from("rooms").insert({ name: n, kind }))) setName("");
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-border bg-card/40 p-6">
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">Add a room</h2>
        <form onSubmit={add} className="grid gap-4 md:grid-cols-[2fr_1fr_auto] items-end">
          <div className="space-y-2">
            <Label htmlFor="room-name">Name</Label>
            <Input id="room-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Immersive Room, B204" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="room-kind">Kind</Label>
            <select
              id="room-kind"
              className="h-10 w-full rounded-md border border-border bg-card/60 px-3 text-sm"
              value={kind}
              onChange={(e) => setKind(e.target.value as Room["kind"])}
            >
              <option value="immersive">Immersive room (Host + 2 touch screens)</option>
              <option value="tablet">Tablet room (Host + tablets)</option>
            </select>
          </div>
          <Button type="submit" disabled={busy || !name.trim()} className="h-10">
            Add
          </Button>
        </form>
      </section>

      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">Rooms ({rooms.length})</h2>
        {rooms.length === 0 ? (
          <p className="text-muted-foreground">No rooms yet. Tutors can still run lessons; the room is just left blank.</p>
        ) : (
          <div className="rounded-xl border border-border divide-y divide-border/40">
            {rooms.map((r) => (
              <div key={r.id} className={`flex items-center justify-between gap-4 px-4 py-3 ${r.active ? "" : "opacity-50"}`}>
                <div>
                  <div className="font-semibold">{r.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {KIND_LABEL[r.kind]}
                    {r.active ? "" : " · not in use"}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      const n = window.prompt("Room name", r.name)?.trim();
                      if (n && n !== r.name) void run(() => db().from("rooms").update({ name: n }).eq("id", r.id));
                    }}
                  >
                    Rename
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void run(() => db().from("rooms").update({ active: !r.active }).eq("id", r.id))}
                  >
                    {r.active ? "Not in use" : "Back in use"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
