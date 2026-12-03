// Staff sign in — /sign-in
// Email and password for accounts the admin team create. Microsoft sign-in
// (Entra) will be a second button here later; nothing else assumes passwords.

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { safeNext } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/sign-in")({
  head: () => ({ meta: [{ title: "Staff sign in · Digital Learning Portal" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s.next === "string" ? s.next : undefined,
  }),
  component: SignIn,
});

function SignIn() {
  const { next } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already signed in: go straight on.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) window.location.replace(safeNext(next));
    });
  }, [next]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (err) {
      setBusy(false);
      setError(
        /banned/i.test(err.message)
          ? "Your account is switched off. Ask an admin."
          : "That email and password do not match. Check them and try again.",
      );
      return;
    }
    window.location.replace(safeNext(next));
  };

  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6 animate-slot-in">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)] mb-2">
            Digital Learning Portal
          </div>
          <h1 className="text-4xl font-extrabold text-glow">Staff sign in</h1>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">College email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            autoFocus
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 text-lg"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 text-lg"
          />
        </div>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full h-14 text-lg uppercase tracking-widest font-bold">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Forgotten your password? Ask an admin to reset it.
        </p>
      </form>
    </div>
  );
}
