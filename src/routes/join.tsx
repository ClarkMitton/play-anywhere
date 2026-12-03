// Join a class — /join
// A learner types the 6-digit code shown on the big screen and gets a friendly
// name with a picture straight away. Then on to /play. A tablet that already
// joined (refresh, app restart) goes straight back to its lesson.

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { db } from "@/lib/account";
import { deviceId, deviceLabel, engineTooOld, readToken, saveToken, type JoinToken } from "@/lib/tablet";

export const Route = createFileRoute("/join")({
  head: () => ({ meta: [{ title: "Join a class · Digital Learning Portal" }] }),
  // /join?code=123456 (from the big screen's QR code) fills the code in and joins.
  validateSearch: (s: Record<string, unknown>) => ({ code: typeof s.code === "string" ? s.code : undefined }),
  component: JoinPage,
});

const REASONS: Record<string, string> = {
  not_found: "That code isn't running. Check the big screen.",
  locked: "This class is closed to new joiners. Ask your tutor.",
  full: "This class is full. Ask your tutor.",
  removed: "Ask your tutor.",
  off: "Joining is switched off just now. Ask your tutor.",
};

function JoinPage() {
  const { code: linked } = Route.useSearch();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooOld, setTooOld] = useState(false);

  useEffect(() => {
    if (engineTooOld()) return setTooOld(true);
    deviceLabel(); // remember ?label= from the Android app
    if (readToken()) return void window.location.replace("/play");
    if (linked && /^\d{6}$/.test(linked)) {
      setCode(linked);
      void join(linked);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const join = async (c: string) => {
    setBusy(true);
    setError(null);
    const { data, error: err } = await db().rpc("join_session", {
      p_code: c,
      p_device: deviceId(),
      p_label: deviceLabel(),
    });
    const r = data as (JoinToken & { error?: string }) | null;
    if (err || !r || r.error) {
      setBusy(false);
      setCode("");
      setError(r?.error ? (REASONS[r.error] ?? "That didn't work. Try again.") : "No connection. Try again.");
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
        <h1 className="text-4xl font-extrabold text-glow">This tablet needs updating</h1>
        <p className="text-xl text-muted-foreground mt-4">Tell your tutor.</p>
      </Screen>
    );

  return (
    <Screen>
      <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)] mb-2">Join a class</div>
      <h1 className="text-3xl md:text-4xl font-extrabold text-glow mb-6">Type the code on the big screen</h1>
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
