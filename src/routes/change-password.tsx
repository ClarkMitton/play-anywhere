// Choose a new password — /change-password
// Everyone given a temporary password (a new account, or a reset by an admin)
// is sent here before anything else. Also reachable from the staff page.

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { db, safeNext } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/change-password")({
  head: () => ({ meta: [{ title: "Choose a password · SCREEN'D" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s.next === "string" ? s.next : undefined,
  }),
  component: ChangePassword,
});

const MIN_LENGTH = 10;

function ChangePassword() {
  const { next } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) window.location.replace(`/sign-in?next=${encodeURIComponent("/change-password")}`);
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters.`);
    if (password !== again) return setError("The two passwords are not the same.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setBusy(false);
      setError(
        /different|same/i.test(err.message)
          ? "Choose a password different from the temporary one."
          : /weak|short|length/i.test(err.message)
            ? "That password is too easy to guess. Try a longer one."
            : err.message,
      );
      return;
    }
    await db().rpc("password_changed");
    window.location.replace(safeNext(next));
  };

  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6 animate-slot-in">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold text-glow">Choose your password</h1>
          <p className="text-muted-foreground mt-3">
            At least {MIN_LENGTH} characters. Three short words work well.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw">New password</Label>
          <Input
            id="pw"
            type="password"
            autoComplete="new-password"
            autoFocus
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 text-lg border-2 border-[#9fb0d6] bg-[#0a2456] text-[#f4f1ff] focus-visible:border-[#ffd30c] focus-visible:ring-[#ffd30c]"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw2">Type it again</Label>
          <Input
            id="pw2"
            type="password"
            autoComplete="new-password"
            required
            value={again}
            onChange={(e) => setAgain(e.target.value)}
            className="h-12 text-lg border-2 border-[#9fb0d6] bg-[#0a2456] text-[#f4f1ff] focus-visible:border-[#ffd30c] focus-visible:ring-[#ffd30c]"
          />
        </div>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full h-14 text-lg uppercase tracking-widest font-bold">
          {busy ? "Saving…" : "Save and continue"}
        </Button>
      </form>
    </div>
  );
}
