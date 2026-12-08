// Join — /join
// Every code is a 6-digit number (docs/sql/phase2/11-one-join-code.sql), so
// this one box takes them all. A class code: the learner gets a friendly name
// with a picture straight away, then /play. A touch-screen code: this device
// becomes Touch Screen 1 or 2 (/screen/N), so a phone can stand in for a side
// screen. A tablet that already joined (refresh, app restart) goes straight
// back to its lesson.

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { db } from "@/lib/account";
import { deviceId, deviceLabel, engineTooOld, readToken, saveToken, type JoinToken } from "@/lib/tablet";
import { PortalIntro, shouldPlayIntro } from "@/components/PortalIntro";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";
import { codeParam } from "@/lib/codeParam";

export const Route = createFileRoute("/join")({
  head: () => ({ meta: [{ title: "Join a class · SCREEN'D" }] }),
  // /join?code=123456 (from the big screen's QR code) fills the code in and joins.
  validateSearch: (s: Record<string, unknown>) => ({ code: codeParam(s.code) }),
  component: JoinPage,
});

const REASONS: Record<string, string> = {
  not_found: "That code isn't recognised. Please check it and try again.",
  locked: "This class is not taking new learners. Please speak to your tutor.",
  full: "This class is full. Please speak to your tutor.",
  removed: "Please speak to your tutor.",
  off: "Joining is paused at the moment. Please speak to your tutor.",
  slow: "Too many tries. Please wait a few minutes and try again.",
};

function JoinPage() {
  const { code: linked } = Route.useSearch();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooOld, setTooOld] = useState(false);
  // The opening animation (components/PortalIntro.tsx). "pending" covers the
  // page in the intro's navy until we know whether it plays, so the keypad
  // never flashes up first.
  const [intro, setIntro] = useState<"pending" | "play" | "off">("pending");

  useEffect(() => {
    if (engineTooOld()) {
      setIntro("off");
      return setTooOld(true);
    }
    deviceLabel(); // remember ?label= from the Android app
    if (readToken()) return void window.location.replace("/play");
    if (linked && /^\d{6}$/.test(linked)) {
      // A phone that scanned the class QR code goes straight in.
      setIntro("off");
      setCode(linked);
      void join(linked);
      return;
    }
    setIntro(shouldPlayIntro() ? "play" : "off");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const join = async (c: string) => {
    setBusy(true);
    setError(null);
    // Which kind of code is it? Before script 11 there is no resolve_code:
    // every code is then a class code, as before.
    const { data: kind, error: kindErr } = await db().rpc("resolve_code", { p_code: c });
    const k = kind as { kind?: string; error?: string } | null;
    if (!kindErr && k?.kind && k.kind !== "class") {
      window.location.replace(`/screen/${k.kind === "screen2" ? 2 : 1}?code=${encodeURIComponent(c)}`);
      return;
    }
    if (!kindErr && k?.error) {
      setBusy(false);
      setCode("");
      setError(REASONS[k.error] ?? "That didn't work. Please try again.");
      return;
    }
    const { data, error: err } = await db().rpc("join_session", {
      p_code: c,
      p_device: deviceId(),
      p_label: deviceLabel(),
    });
    const r = data as (JoinToken & { error?: string }) | null;
    if (err || !r || r.error) {
      setBusy(false);
      setCode("");
      setError(r?.error ? (REASONS[r.error] ?? "That didn't work. Please try again.") : "No connection. Please try again.");
      return;
    }
    saveToken(r);
    window.location.replace("/play");
  };

  const press = (d: string) => {
    if (busy) return;
    setError(null);
    const next = (code + d).slice(0, 6);
    setCode(next);
    if (next.length === 6) void join(next);
  };

  if (tooOld)
    return (
      <Screen>
        <h1 className="text-4xl font-extrabold text-glow">This device needs an update</h1>
        <p className="text-xl text-muted-foreground mt-4">Please let your tutor know.</p>
      </Screen>
    );

  return (
    <Screen>
      {intro === "play" && <PortalIntro onDone={() => setIntro("off")} />}
      {intro === "pending" && <div className="fixed inset-0 z-[100]" style={{ background: "#031741" }} />}
      <div className="mb-3 flex justify-center"><ScreendHome><ScreendLogo size="1.7rem" /></ScreendHome></div>
      <h1 className="text-3xl md:text-4xl font-extrabold text-glow mb-6">Enter your code</h1>
      <div className="flex justify-center gap-2 mb-4" aria-live="polite" aria-label={`Code ${code}`}>
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="w-12 h-16 md:w-14 md:h-20 rounded-xl border-2 border-[color:var(--cyan)]/40 bg-card/60 flex items-center justify-center text-4xl font-extrabold tabular-nums"
          >
            {code[i] ?? ""}
          </div>
        ))}
      </div>
      <div className="min-h-8 text-lg text-[color:var(--orange)] font-semibold mb-2">
        {busy ? "Joining…" : error}
      </div>
      <div className="grid grid-cols-3 gap-3 w-full max-w-xs mx-auto">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Key key={d} label={d} onPress={() => press(d)} />
        ))}
        <Key label="⌫" muted onPress={() => setCode((c) => c.slice(0, -1))} />
        <Key label="0" onPress={() => press("0")} />
        <div />
      </div>
    </Screen>
  );
}

function Key({ label, onPress, muted }: { label: string; onPress: () => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`h-16 md:h-20 rounded-2xl border-2 text-3xl font-bold bg-card/60 active:scale-95 transition-transform ${
        muted ? "border-border text-muted-foreground" : "border-[color:var(--cyan)]/30"
      }`}
    >
      {label}
    </button>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-immersive bg-grid flex items-center justify-center p-6 text-center select-none">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
