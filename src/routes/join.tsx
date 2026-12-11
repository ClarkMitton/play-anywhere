// Join — /join
// Every code is a 6-digit number (docs/sql/phase2/11-one-join-code.sql), so
// this one box takes them all. A class code: the learner gets a friendly name
// with a picture straight away, then /play. A touch-screen code: this device
// becomes Touch Screen 1 or 2 (/screen/N), so a phone can stand in for a side
// screen. The one code of a room session (docs/sql/phase2/20-one-room-code.sql):
// the first touch screen in becomes Screen 1, the second Screen 2. A tablet
// that already joined (refresh, app restart) goes straight back to its lesson.

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { db } from "@/lib/account";
import { deviceId, deviceLabel, engineTooOld, readToken, saveToken, type JoinToken } from "@/lib/tablet";
import { PortalIntro, shouldPlayIntro } from "@/components/PortalIntro";
import { ScreendHome, ScreendLogo } from "@/components/ScreendLogo";
import { codeParam } from "@/lib/codeParam";
import { BRAND, TEAM_TONES } from "@/components/BrandKit";
import { BradfordSkyline } from "@/components/BradfordArt";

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
  one_screen: "This lesson is running on one screen. Please speak to your tutor.",
};

function JoinPage() {
  const { code: linked } = Route.useSearch();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tooOld, setTooOld] = useState(false);
  // Both touch screens are already in: this device may take over one of them.
  const [replace, setReplace] = useState<string | null>(null);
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
    if (!kindErr && k?.kind === "screen") return void screenJoin(c);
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

  // A room session's one code: first in is Screen 1, then Screen 2 (script 20).
  // The screen goes on with its own screen code, so a reload reconnects as before.
  const screenJoin = async (c: string, role?: "screen1" | "screen2") => {
    setBusy(true);
    setError(null);
    const { data, error: err } = await db().rpc("screen_join", { p_code: c, ...(role ? { p_role: role } : {}) });
    const r = data as { role?: string; code?: string; error?: string } | null;
    if (!err && r?.role && r.code) {
      window.location.replace(`/screen/${r.role === "screen2" ? 2 : 1}?code=${encodeURIComponent(r.code)}`);
      return;
    }
    setBusy(false);
    if (r?.error === "full") return setReplace(c);
    setCode("");
    setError(r?.error ? (REASONS[r.error] ?? "That didn't work. Please try again.") : "No connection. Please try again.");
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

  if (replace)
    return (
      <Screen>
        <h1 className="text-3xl md:text-4xl font-extrabold mb-3">Both touch screens are in</h1>
        <p className="text-lg text-muted-foreground mb-6">Is this device taking over one of them?</p>
        <div className="grid gap-3">
          <button type="button" disabled={busy} onClick={() => void screenJoin(replace, "screen1")}
            className="h-16 rounded-2xl text-2xl font-extrabold text-white disabled:opacity-50" style={{ background: TEAM_TONES.blue.bg }}>
            Replace Screen 1 (Blue)
          </button>
          <button type="button" disabled={busy} onClick={() => void screenJoin(replace, "screen2")}
            className="h-16 rounded-2xl text-2xl font-extrabold text-white disabled:opacity-50" style={{ background: TEAM_TONES.red.bg }}>
            Replace Screen 2 (Red)
          </button>
          <button type="button" onClick={() => { setReplace(null); setCode(""); }} className="h-12 text-lg text-muted-foreground underline">
            Cancel
          </button>
        </div>
      </Screen>
    );

  return (
    <Screen>
      {intro === "play" && <PortalIntro onDone={() => setIntro("off")} />}
      {intro === "pending" && <div className="fixed inset-0 z-[100]" style={{ background: "#031741" }} />}
      <div className="mb-2 flex justify-center fx-pop"><ScreendHome><ScreendLogo size="2.1rem" /></ScreendHome></div>
      <h1 className="fx-pop text-3xl md:text-4xl font-extrabold mb-1" style={{ ["--i" as string]: 2 }}>Let's get you in</h1>
      <p className="fx-pop mb-5 text-base md:text-lg font-semibold" style={{ ["--i" as string]: 3, color: BRAND.blueHi }}>
        Type the 6-digit code from the big screen
      </p>
      <div className="flex justify-center gap-2 mb-3" aria-live="polite" aria-label={`Code ${code}`}>
        {Array.from({ length: 6 }, (_, i) => {
          const filled = !!code[i];
          const next = i === code.length && !busy;
          return (
            <div
              key={`${i}-${code[i] ?? ""}`}
              className={`w-12 h-16 md:w-14 md:h-20 rounded-2xl flex items-center justify-center text-4xl font-extrabold tabular-nums ${filled ? "fx-pop" : ""} ${next ? "animate-pulse" : ""}`}
              style={{
                background: filled ? DIGIT_TONES[i % DIGIT_TONES.length].bg : BRAND.navy2,
                color: filled ? DIGIT_TONES[i % DIGIT_TONES.length].fg : BRAND.ink,
                boxShadow: next ? `0 0 0 3px ${BRAND.bulb}` : filled ? "none" : `inset 0 0 0 2px ${BRAND.navy3}`,
              }}
            >
              {code[i] ?? ""}
            </div>
          );
        })}
      </div>
      <div className="min-h-8 text-lg font-semibold mb-2" style={{ color: busy ? BRAND.bulb : BRAND.orangeHi }}>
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

/** Each digit lands in the next brand colour. */
const DIGIT_TONES = [
  { bg: BRAND.blue, fg: "#fff" },
  { bg: BRAND.orange, fg: "#fff" },
  { bg: BRAND.amber, fg: BRAND.navy },
  { bg: BRAND.magenta, fg: "#fff" },
  { bg: BRAND.bulb, fg: BRAND.navy },
  { bg: BRAND.blueHi, fg: BRAND.navy },
];

function Key({ label, onPress, muted }: { label: string; onPress: () => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="h-16 md:h-20 rounded-2xl text-3xl font-extrabold transition-all active:translate-y-[3px] active:shadow-none"
      style={{
        background: muted ? "rgba(2,24,65,0.6)" : BRAND.navy2,
        color: muted ? BRAND.blueHi : BRAND.ink,
        boxShadow: `0 4px 0 ${BRAND.navy3}`,
      }}
    >
      {label}
    </button>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-immersive bg-grid flex items-center justify-center p-6 pb-[20vh] text-center select-none overflow-hidden">
      <div className="relative z-10 w-full max-w-md">{children}</div>
      <BradfordSkyline className="pointer-events-none absolute bottom-0 inset-x-0 w-full" style={{ height: "clamp(110px, 24vh, 240px)" }} />
      <p className="absolute bottom-1 inset-x-0 z-10 text-[11px] font-semibold tracking-[0.2em] uppercase" style={{ color: BRAND.blueHi }}>
        Made in Bradford
      </p>
    </div>
  );
}
