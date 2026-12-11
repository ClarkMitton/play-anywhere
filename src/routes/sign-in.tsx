// Staff sign in — /sign-in
// Email and password for accounts the admin team create. Microsoft sign-in
// (Entra) will be a second button here later; nothing else assumes passwords.

import { publicOrigin } from "@/lib/siteAddress";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { isStaffEmail, safeNext, STAFF_DOMAIN } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";

export const Route = createFileRoute("/sign-in")({
  head: () => ({ meta: [{ title: "Staff sign in · SCREEN'D" }] }),
  validateSearch: (s: Record<string, unknown>) => ({
    next: typeof s.next === "string" ? s.next : undefined,
  }),
  component: SignIn,
});

/**
 * Sent on from here to the same page twice within 10 seconds: it sent us
 * straight back, so stay and show the form instead of going round again.
 */
function bounced(): boolean {
  try {
    const key = "signin:forwarded";
    const now = Date.now();
    const last = JSON.parse(sessionStorage.getItem(key) ?? "null") as { at: number; to: string } | null;
    const to = window.location.search;
    sessionStorage.setItem(key, JSON.stringify({ at: now, to }));
    return !!last && last.to === to && now - last.at < 10_000;
  } catch {
    return false;
  }
}

function SignIn() {
  const { next } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgot, setForgot] = useState<"no" | "asking" | "sent">("no");

  // Already signed in: go straight on.
  useEffect(() => {
    // Only a real staff sign-in: a phone that once opened a lesson file has a
    // nameless sign-in, which the staff pages send back here, and going
    // straight on again made the two pages swap for ever (Clark's phone on
    // the remote's QR code, 11 Dec 2026).
    supabase.auth.getSession().then(({ data }) => {
      const anonymous = (data.session?.user as { is_anonymous?: boolean } | undefined)?.is_anonymous;
      if (data.session && !anonymous && !bounced()) window.location.replace(safeNext(next));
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

  // A link by email that opens /change-password signed in. Needs Lovable Cloud's
  // sign-in emails; if none arrives an admin can still reset it on People.
  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!isStaffEmail(clean)) return setError(`Use your @${STAFF_DOMAIN} email.`);
    setBusy(true);
    setError(null);
    await supabase.auth.resetPasswordForEmail(clean, {
      // The college address, so the email link opens there (lib/siteAddress.ts).
      redirectTo: `${publicOrigin()}/change-password?next=/staff`,
    });
    // The same message whether or not the account exists, so the page does not
    // reveal who has an account.
    setBusy(false);
    setForgot("sent");
  };

  if (forgot !== "no")
    return (
      <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6">
        <form onSubmit={sendReset} className="w-full max-w-sm space-y-6 animate-slot-in">
          <h1 className="text-4xl font-extrabold text-glow text-center">Forgotten password</h1>
          {forgot === "sent" ? (
            <p className="text-center text-lg">
              If {email.trim()} has an account, an email with a link to choose a new password is on its way. Check
              your junk folder too. Nothing after 10 minutes? Ask an admin to reset it.
            </p>
          ) : (
            <>
              <p className="text-center text-muted-foreground">We'll email you a link to choose a new password.</p>
              <div className="space-y-2">
                <Label htmlFor="reset-email">College email</Label>
                <Input id="reset-email" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 text-lg border-2 border-[#9fb0d6] bg-[#0a2456] text-[#f4f1ff] focus-visible:border-[#ffd30c] focus-visible:ring-[#ffd30c]" />
              </div>
              {error && <p className="text-destructive text-sm">{error}</p>}
              <Button type="submit" disabled={busy} className="w-full h-14 text-lg uppercase tracking-widest font-bold">
                {busy ? "Sending…" : "Email me a link"}
              </Button>
            </>
          )}
          <button type="button" className="w-full text-sm text-muted-foreground underline" onClick={() => { setForgot("no"); setError(null); }}>
            Back to sign in
          </button>
        </form>
      </div>
    );

  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6 animate-slot-in">
        <div className="text-center">
          <div className="mb-4 flex justify-center"><ScreendHome><ScreendLogo size="1.9rem" /></ScreendHome></div>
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
            className="h-12 text-lg border-2 border-[#9fb0d6] bg-[#0a2456] text-[#f4f1ff] focus-visible:border-[#ffd30c] focus-visible:ring-[#ffd30c]"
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
            className="h-12 text-lg border-2 border-[#9fb0d6] bg-[#0a2456] text-[#f4f1ff] focus-visible:border-[#ffd30c] focus-visible:ring-[#ffd30c]"
          />
        </div>
        {error && <p className="text-destructive text-sm">{error}</p>}
        <Button type="submit" disabled={busy} className="w-full h-14 text-lg uppercase tracking-widest font-bold">
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <button type="button" className="w-full text-center text-sm text-muted-foreground underline" onClick={() => { setForgot("asking"); setError(null); }}>
          Forgotten your password?
        </button>
      </form>
    </div>
  );
}
