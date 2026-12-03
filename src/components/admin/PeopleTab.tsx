// People tab on /admin: add staff and admins, reset passwords, switch people
// off, change roles. Account changes go through the admin-users edge function
// (it holds the service key); names are edited directly, which admins may do.

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminUsers, db, isStaffEmail, personName, type Role } from "@/lib/account";
import { useSignedIn } from "@/components/RequireAccess";

type Person = {
  id: string;
  email: string;
  display_name: string | null;
  active: boolean;
  must_change_password: boolean;
  created_at: string;
  role: Role | null;
};

const selectCls =
  "h-10 rounded-md border border-border bg-card/60 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[color:var(--cyan)]";

export function PeopleTab() {
  const me = useSignedIn().account;
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [shown, setShown] = useState<{ email: string; password: string; why: string } | null>(null);

  const load = useCallback(async () => {
    const [{ data: profiles, error }, { data: roles }] = await Promise.all([
      db().from("profiles").select("id, email, display_name, active, must_change_password, created_at"),
      db().from("user_roles").select("user_id, role"),
    ]);
    if (error) toast.error(error.message);
    const roleOf = new Map<string, Role>();
    for (const r of (roles ?? []) as { user_id: string; role: Role }[]) {
      // Admin wins if someone somehow has both.
      if (r.role === "admin" || !roleOf.has(r.user_id)) roleOf.set(r.user_id, r.role);
    }
    const list = ((profiles ?? []) as Omit<Person, "role">[]).map((p) => ({ ...p, role: roleOf.get(p.id) ?? null }));
    list.sort((a, b) => Number(b.active) - Number(a.active) || personName(a).localeCompare(personName(b)));
    setPeople(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const resetPassword = (p: Person) =>
    act(p.id, async () => {
      if (!window.confirm(`Give ${personName(p)} a new temporary password? Their current one will stop working.`)) return;
      const r = await adminUsers<{ temp_password: string }>({ action: "reset_password", user_id: p.id });
      setShown({ email: p.email, password: r.temp_password, why: "Their old password no longer works." });
    });

  const setActive = (p: Person, active: boolean) =>
    act(p.id, async () => {
      if (!active && !window.confirm(`Switch off ${personName(p)}? They will not be able to sign in until switched back on.`))
        return;
      await adminUsers({ action: "set_active", user_id: p.id, active });
      toast.success(active ? `${personName(p)} can sign in again.` : `${personName(p)} is switched off.`);
    });

  const setRole = (p: Person, role: Role) =>
    act(p.id, async () => {
      await adminUsers({ action: "set_role", user_id: p.id, role });
      toast.success(`${personName(p)} is now ${role === "admin" ? "an admin" : "staff"}.`);
    });

  const rename = (p: Person) =>
    act(p.id, async () => {
      const name = window.prompt("Name to show for this person", p.display_name ?? "")?.trim();
      if (name === undefined || name === (p.display_name ?? "")) return;
      const { error } = await db().from("profiles").update({ display_name: name || null }).eq("id", p.id);
      if (error) throw new Error(error.message);
    });

  return (
    <div className="space-y-10">
      <AddPerson
        onAdded={(email, password) => {
          setShown({ email, password, why: "This is a new account." });
          void load();
        }}
      />

      <section>
        <h2 className="text-lg font-extrabold uppercase tracking-widest mb-5 text-[color:var(--cyan)]">
          People ({people.length})
        </h2>
        {loading ? (
          <div className="text-muted-foreground">Loading…</div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-card/40">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => {
                  const self = p.id === me.id;
                  const busy = busyId === p.id;
                  return (
                    <tr key={p.id} className={`border-b border-border/40 ${p.active ? "" : "opacity-50"}`}>
                      <td className="py-3 px-4 font-semibold">
                        <button type="button" className="hover:text-[color:var(--cyan)]" onClick={() => rename(p)} title="Rename">
                          {personName(p)}
                        </button>
                        {self && <span className="text-xs text-muted-foreground ml-2">(you)</span>}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">{p.email}</td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Role for ${personName(p)}`}
                          className={selectCls}
                          value={p.role ?? ""}
                          disabled={busy || self}
                          onChange={(e) => setRole(p, e.target.value as Role)}
                        >
                          {!p.role && <option value="">No access</option>}
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {!p.active ? (
                          <Badge variant="outline">Switched off</Badge>
                        ) : p.must_change_password ? (
                          <Badge variant="outline">Has not chosen a password yet</Badge>
                        ) : (
                          <Badge variant="outline" className="border-[color:var(--success)] text-[color:var(--success)]">
                            Active
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" disabled={busy || !p.active} onClick={() => resetPassword(p)}>
                            Reset password
                          </Button>
                          {!self && (
                            <Button
                              size="sm"
                              variant={p.active ? "ghost" : "outline"}
                              disabled={busy}
                              onClick={() => setActive(p, !p.active)}
                            >
                              {p.active ? "Switch off" : "Switch on"}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={!!shown} onOpenChange={(o) => !o && setShown(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>
              {shown?.why} Give this to {shown?.email} in person or by Teams. It will not be shown again. They choose
              their own the first time they sign in.
            </DialogDescription>
          </DialogHeader>
          <div className="font-mono text-3xl text-center tracking-wider py-4 select-all">{shown?.password}</div>
          <Button
            onClick={() => {
              void navigator.clipboard?.writeText(shown?.password ?? "");
              toast.success("Copied");
            }}
          >
            Copy
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AddPerson({ onAdded }: { onAdded: (email: string, password: string) => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("staff");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const clean = email.trim().toLowerCase();
      if (!isStaffEmail(clean)) throw new Error("Use their @bradfordcollege.ac.uk email address.");
      const r = await adminUsers<{ temp_password: string }>({ action: "create", email: clean, display_name: name, role });
      onAdded(clean, r.temp_password);
      setEmail("");
      setName("");
      setRole("staff");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card/40 p-6">
      <h2 className="text-lg font-extrabold uppercase tracking-widest mb-4 text-[color:var(--cyan)]">Add a person</h2>
      <form onSubmit={submit} className="grid gap-4 md:grid-cols-[2fr_2fr_1fr_auto] items-end">
        <div className="space-y-2">
          <Label htmlFor="new-email">College email</Label>
          <Input id="new-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@bradfordcollege.ac.uk" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-name">Name</Label>
          <Input id="new-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-role">Role</Label>
          <select id="new-role" className={`${selectCls} w-full`} value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <Button type="submit" disabled={busy} className="h-10">
          {busy ? "Adding…" : "Add"}
        </Button>
      </form>
      <p className="text-xs text-muted-foreground mt-3">
        Staff run the lessons sent to them. Admins also build lessons, send them, and manage people and rooms.
      </p>
    </section>
  );
}
