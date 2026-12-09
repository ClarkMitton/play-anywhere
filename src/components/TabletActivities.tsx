// Tablet versions of the three activities that were "room only" until package
// 9b: spot the hazard, spot the difference and Questions & Answers.
//
// In the room two touch screens share one live state by broadcast. With 30 or
// 40 tablets that cannot work (each would overwrite the others), so here:
//  - each learner works on their own tablet, locally;
//  - they send one result through submit_response (moderated, counted once per
//    learner on the Host with latestPerLearner);
//  - the Host totals the class and steps the activity on (reveal, next
//    question) through the slide's `live` value (lib/tablet.ts HostClass),
//    which tablets get with the slide, so it also works with realtime off;
//  - nothing on the big screen says who answered what.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sounds } from "@/lib/audio";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";
import { latestPerLearner, sendMessage, submitResponse, useHostClass, useTablet } from "@/lib/tablet";
import { ActivityTag, BlobMark, BrandButton, BRAND, letter, optionTone, TEAM_TONES } from "@/components/BrandKit";
import { hitTest, type Hotspot } from "@/components/HazardHotspots";
import { answerLabel, isCorrect, type QAContent, type QAQuestion } from "@/lib/questionsAnswers";
import type { SpotDifferenceContent } from "@/lib/spotDifference";

/** A fingertip: small hotspots are widened to this on tablets (as in the room). */
const MIN_TAP_RADIUS_PX = 44;
const DEFAULT_R = 7;

// ── Shared pieces ─────────────────────────────────────────────────────────

type Live = { revealed?: boolean; index?: number };
const liveOf = (content: unknown): Live => ((content as { live?: Live } | null)?.live ?? {}) as Live;

function readLocal<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeLocal(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* private window: progress is lost on reload, nothing else */
  }
}

export type ResultRow<T> = { id: string; participant_id: string | null; team: string | null; data: T };

/** Host: this session's answers of one type and key, oldest first, kept up to date. */
export function useClassResults<T extends { key?: string }>(sessionId: string | undefined, type: string, key: string) {
  const [rows, setRows] = useState<ResultRow<T>[]>([]);
  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setRows([]);
    const add = (r: ResultRow<T>[]) =>
      setRows((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...r.filter((x) => !seen.has(x.id))];
      });
    const toRow = (r: { id: string; participant_id?: string | null; team?: string | null; response_data: unknown; hidden?: boolean }) =>
      (r.response_data as T)?.key === key && !r.hidden
        ? { id: r.id, participant_id: r.participant_id ?? null, team: r.team ?? null, data: r.response_data as T }
        : null;
    const load = async () => {
      const { data } = await supabase
        .from("responses")
        .select("id,participant_id,team,response_data,hidden" as "id,response_data")
        .eq("session_id", sessionId)
        .eq("response_type", type)
        .order("created_at");
      if (!cancelled && data) add((data as never[]).map(toRow).filter((x): x is ResultRow<T> => !!x));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), 4000);
    const ch = supabase.channel(`tablet-results:${type}:${sessionId}:${key.slice(0, 40)}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` }, (payload) => {
      const r = payload.new as { id: string; response_type: string; participant_id?: string | null; team?: string | null; response_data: unknown };
      if (r.response_type !== type) return;
      const row = toRow(r);
      if (row) add([row]);
    }).subscribe();
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void supabase.removeChannel(ch);
    };
  }, [sessionId, type, key]);
  return rows;
}

/**
 * A picture scaled to fit its box exactly, with marks placed in percentages of
 * the picture. Measures the box, so it never overflows on any screen.
 */
function FitPicture({ url, alt, children, onTap, imgRef }: {
  url: string; alt: string; children?: ReactNode;
  onTap?: (e: React.PointerEvent<HTMLDivElement>) => void;
  imgRef?: React.RefObject<HTMLImageElement | null>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const own = useRef<HTMLImageElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // A cached picture can finish loading before React listens for it.
  useEffect(() => {
    const i = own.current;
    if (i?.complete && i.naturalWidth) setNatural({ w: i.naturalWidth, h: i.naturalHeight });
  }, [url]);
  const setImg = (el: HTMLImageElement | null) => {
    own.current = el;
    if (imgRef) (imgRef as React.MutableRefObject<HTMLImageElement | null>).current = el;
  };
  const scale = natural && boxSize.w && boxSize.h ? Math.min(boxSize.w / natural.w, boxSize.h / natural.h) : 0;
  return (
    <div ref={box} className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden">
      <div
        className="relative select-none"
        style={scale ? { width: natural!.w * scale, height: natural!.h * scale } : { visibility: "hidden", width: 0, height: 0 }}
        onPointerDown={onTap}
      >
        <img ref={setImg} src={url} alt={alt} draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="block w-full h-full rounded-xl" />
        {scale > 0 && children}
      </div>
    </div>
  );
}

/** A circle on a picture. `tone`: found (green), missed (orange), plain (cyan). */
function Mark({ h, tone, label }: { h: Hotspot; tone: "found" | "missed" | "plain"; label?: string }) {
  const colour = tone === "found" ? "var(--success)" : tone === "missed" ? "var(--orange)" : "var(--cyan)";
  return (
    <div className="absolute pointer-events-none" style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${(h.r ?? DEFAULT_R) * 2}%`, aspectRatio: "1", transform: "translate(-50%, -50%)" }}>
      <div className="absolute inset-0 rounded-full border-[3px] animate-slot-in" style={{ borderColor: colour, background: `color-mix(in oklab, ${colour} 18%, transparent)` }} />
      {label && (
        <div className="absolute left-1/2 top-full -translate-x-1/2 mt-1 whitespace-nowrap rounded-md px-2 py-0.5 font-bold text-[clamp(11px,1.6vmin,22px)] text-black" style={{ background: colour }}>
          {label}
        </div>
      )}
    </div>
  );
}

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

// ── Find-the-spots (hazards and differences share this) ─────────────────────

/** What a learner sends on Finish: the spots found, and every tap (x, y in % of the picture, at most MAX_TAPS) for the heat map. */
type FindData = { key: string; found: string[]; taps?: [number, number][] };
const MAX_TAPS = 60;

/** A learner's own search on their tablet: tap, then Finish to send what they found. */
function TabletFind({ sessionId, type, keyStr, url, alt, title, hotspots, revealed, finishNeedsAll }: {
  sessionId?: string; type: string; keyStr: string; url: string; alt: string; title: string;
  hotspots: Hotspot[]; revealed: boolean; finishNeedsAll?: boolean;
}) {
  const tablet = useTablet();
  const storeKey = `tablet-find:${sessionId}:${type}:${keyStr}`;
  const [mine, setMine] = useState<{ found: string[]; done: boolean; taps?: [number, number][] }>(() => readLocal(storeKey, { found: [], done: false, taps: [] }));
  const [misses, setMisses] = useState<{ id: number; x: number; y: number }[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const img = useRef<HTMLImageElement | null>(null);
  useEffect(() => writeLocal(storeKey, mine), [storeKey, mine]);

  const total = hotspots.length;
  const n = mine.found.filter((id) => hotspots.some((h) => h.id === id)).length;
  const locked = mine.done || revealed;

  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked || !img.current) return;
    const rect = img.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const hit = hitTest(hotspots, x, y, rect.height / rect.width, (MIN_TAP_RADIUS_PX / rect.width) * 100);
    // Every tap is kept for the big screen's heat map (where the class looked).
    setMine((m) => ((m.taps ?? []).length >= MAX_TAPS ? m : { ...m, taps: [...(m.taps ?? []), [Math.round(x * 10) / 10, Math.round(y * 10) / 10]] }));
    if (hit && !mine.found.includes(hit.id)) {
      sounds.questionReveal();
      setMine((m) => ({ ...m, found: [...m.found, hit.id] }));
    } else if (!hit) {
      const miss = { id: Date.now() + Math.random(), x, y };
      setMisses((m) => [...m, miss]);
      window.setTimeout(() => setMisses((m) => m.filter((q) => q.id !== miss.id)), 900);
    }
  };

  const finish = async () => {
    if (!sessionId || mine.done || sending) return;
    setSending(true);
    const r = await submitResponse({ tablet, sessionId, screen: "screen1", type, data: { key: keyStr, found: mine.found, taps: (mine.taps ?? []).slice(0, MAX_TAPS) } satisfies FindData });
    setSending(false);
    if (r === "ok") setMine((m) => ({ ...m, done: true }));
    else setMessage(sendMessage(r) ?? "That didn't send. Try again.");
  };

  const status = revealed
    ? `You found ${n} of ${total}`
    : mine.done
      ? `Sent: ${n} of ${total}. Look at the big screen when your tutor reveals them.`
      : message;

  return (
    <div className="h-screen w-full bg-stage flex flex-col p-[2vmin] gap-[1.5vmin] overflow-hidden select-none">
      <div className="shrink-0 flex items-center gap-[2vmin]">
        <h2 className="flex-1 font-extrabold text-glow leading-tight text-[clamp(17px,3.4vmin,34px)] line-clamp-2">{title}</h2>
        <div className={`shrink-0 rounded-2xl px-[2vmin] py-[1vmin] font-extrabold tabular-nums text-[clamp(16px,3vmin,30px)] ${n === total ? "bg-[color:var(--success)] text-black" : "bg-[#0b1020] border border-border"}`}>
          {n} / {total}
        </div>
        {!locked && (
          <Button onClick={finish} disabled={sending || (finishNeedsAll === true && n < total)} className="shrink-0 h-[clamp(44px,7vmin,64px)] px-[3vmin] text-[clamp(15px,2.6vmin,24px)] font-extrabold">
            {sending ? "Sending…" : "Finish"}
          </Button>
        )}
      </div>
      <FitPicture url={url} alt={alt} onTap={tap} imgRef={img}>
        {hotspots.map((h) => {
          const found = mine.found.includes(h.id);
          // After finishing or the reveal, the ones they missed show too.
          if (found) return <Mark key={h.id} h={h} tone="found" label={locked ? h.label : undefined} />;
          if (locked) return <Mark key={h.id} h={h} tone="missed" label={h.label} />;
          return null;
        })}
        {misses.map((m) => (
          <div key={m.id} className="absolute pointer-events-none text-destructive font-extrabold text-[clamp(28px,6vmin,56px)] animate-ping"
            style={{ left: `${m.x}%`, top: `${m.y}%`, transform: "translate(-50%, -50%)" }}>✕</div>
        ))}
      </FitPicture>
      {status && <div className="shrink-0 text-center font-bold text-[clamp(14px,2.6vmin,24px)]" role="status">{status}</div>}
    </div>
  );
}

/**
 * Host: how many have finished; then (Clark, 9 Dec 2026, "spot it heat map")
 * "Where did the class look?" shows every learner's taps as a heat map on the
 * picture, before any answer is given; then "Show the real hazards" marks each
 * spot with how many of the class found it, and tells the tablets.
 */
function TabletFindHost({ sessionId, type, keyStr, url, revealUrl, title, hotspots, things = "hazards" }: {
  sessionId?: string; type: string; keyStr: string; url: string; revealUrl: string; title: string; hotspots: Hotspot[];
  /** What is being found, for the button: "hazards" or "differences". */
  things?: string;
}) {
  const { live, setLive } = useHostClass();
  const [revealed, setRevealed] = useState(!!(live as Live | null)?.revealed);
  const [heat, setHeat] = useState(false);
  const rows = latestPerLearner(useClassResults<FindData>(sessionId, type, keyStr));
  const finished = rows.length;
  const taps = rows.flatMap((r) => (Array.isArray(r.data.taps) ? r.data.taps : []));
  const foundBy = (id: string) => rows.filter((r) => r.data.found?.includes(id)).length;
  const reveal = () => {
    setRevealed(true);
    setHeat(true);
    sounds.questionReveal();
    void setLive?.({ revealed: true });
  };
  const showHeat = () => {
    setHeat(true);
    sounds.questionReveal();
  };
  const avg = finished ? (rows.reduce((a, r) => a + (r.data.found ?? []).filter((id) => hotspots.some((h) => h.id === id)).length, 0) / finished).toFixed(1) : "0";
  return (
    <div className="h-screen w-full bg-black flex flex-col items-center p-4 pb-24 gap-3 overflow-hidden">
      <div className="flex items-center w-full gap-4 shrink-0 flex-wrap">
        <h2 className="flex-1 font-extrabold text-glow leading-tight text-[clamp(1.25rem,3vw,3.5rem)] text-[color:var(--cyan)]">{title}</h2>
        <div className="rounded-2xl px-5 py-2 font-extrabold tabular-nums text-[clamp(1rem,2vw,2.4rem)] bg-foreground/10">
          {finished} finished{revealed && finished > 0 ? ` · ${avg} of ${hotspots.length} on average` : ""}
        </div>
        {!heat && !revealed && (
          <Button onClick={showHeat} disabled={taps.length === 0} className="h-12 uppercase tracking-widest font-extrabold" style={{ background: "#fd9404", color: "#021841" }}>
            Where did the class look?
          </Button>
        )}
        {!revealed && (
          <Button onClick={reveal} variant={heat ? "default" : "outline"} className="h-12 uppercase tracking-widest font-extrabold">
            {heat ? `Show the real ${things}` : "Reveal"}
          </Button>
        )}
      </div>
      <FitPicture url={revealed ? revealUrl : url} alt={title}>
        {heat && <HeatMap taps={taps} />}
        {revealed && hotspots.map((h) => {
          const n = foundBy(h.id);
          return <Mark key={h.id} h={h} tone={finished && n / finished >= 0.5 ? "found" : "missed"} label={`${h.label} · ${pct(n, finished)}%`} />;
        })}
      </FitPicture>
      {heat && !revealed && (
        <div className="shrink-0 text-muted-foreground">
          The glow is where the class tapped ({taps.length} taps). Brighter means more of you looked there. Talk about it, then show the real {things}.
        </div>
      )}
      {revealed && finished > 0 && <div className="shrink-0 text-muted-foreground">Green: at least half the class found it. Orange: fewer than half did.</div>}
    </div>
  );
}

/** Every tap as a soft glow; where many overlap it burns bright (amber to yellow). Drawn on a canvas over the picture. */
function HeatMap({ taps }: { taps: [number, number][] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const draw = () => {
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const r = Math.max(18, Math.min(w, h) * 0.07);
      for (const [x, y] of taps) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        const px = (x / 100) * w;
        const py = (y / 100) * h;
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, "rgba(255, 140, 20, 0.42)");
        g.addColorStop(0.5, "rgba(244, 70, 20, 0.18)");
        g.addColorStop(1, "rgba(244, 70, 20, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(c);
    return () => ro.disconnect();
    // Redrawn only when the taps change, not on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(taps)]);
  return <canvas ref={ref} aria-label={`Heat map of ${taps.length} taps`} className="absolute inset-0 h-full w-full pointer-events-none rounded-xl animate-slot-in" />;
}

// ── Spot the hazard ──────────────────────────────────────────────────────────

export function TabletHazardHotspots({ content, sessionId, host }: {
  content: { url: string; title?: string; hotspots: Hotspot[] }; sessionId?: string; host?: boolean;
}) {
  const hotspots = Array.isArray(content.hotspots) ? content.hotspots : [];
  if (!content.url) return <div className="h-screen flex items-center justify-center text-2xl text-muted-foreground">No image set</div>;
  if (host)
    return <TabletFindHost sessionId={sessionId} type="hotspots" keyStr={content.url} url={content.url} revealUrl={content.url} title={content.title?.trim() || "Spot the hazards"} hotspots={hotspots} />;
  return (
    <TabletFind sessionId={sessionId} type="hotspots" keyStr={content.url} url={content.url} alt={content.title ?? "Picture"}
      title={content.title?.trim() || "Tap every hazard you can find"} hotspots={hotspots} revealed={!!liveOf(content).revealed} />
  );
}

// ── Spot the difference ──────────────────────────────────────────────────────

export function TabletSpotDifference({ content, sessionId, host }: { content: SpotDifferenceContent; sessionId?: string; host?: boolean }) {
  const hotspots = Array.isArray(content.hotspots) ? content.hotspots : [];
  const keyStr = JSON.stringify([content.reference_url, content.comparison_url]);
  if (!content.reference_url || !content.comparison_url || hotspots.length === 0)
    return <div className="h-screen flex items-center justify-center p-6 text-center text-xl text-muted-foreground">Spot the Difference needs both pictures and its differences marked.</div>;
  // The big screen shows the original; each tablet the changed copy to search.
  if (host)
    return <TabletFindHost sessionId={sessionId} type="difference" keyStr={keyStr} url={content.reference_url} revealUrl={content.comparison_url} title={content.title?.trim() || "Spot the difference"} hotspots={hotspots} things="differences" />;
  return (
    <TabletFind sessionId={sessionId} type="difference" keyStr={keyStr} url={content.comparison_url} alt="Picture to compare"
      title={content.title?.trim() || "Compare with the big screen. Tap each difference."} hotspots={hotspots} revealed={!!liveOf(content).revealed} />
  );
}

// ── Questions & Answers ─────────────────────────────────────────────────────

type QAData = { key: string; q: string; answer: string; text?: string };
const qaKey = (content: QAContent) => (content.questions ?? []).map((q) => q.id).join(",");

/** One learner answering on their own tablet; the Host moves the class from question to question. */
export function TabletQuestionsAnswers({ content, sessionId }: { content: QAContent; sessionId?: string }) {
  const tablet = useTablet();
  const questions = Array.isArray(content.questions) ? content.questions : [];
  const key = qaKey(content);
  const storeKey = `tablet-qa:${sessionId}:${key}`;
  const live = liveOf(content);
  const index = live.index ?? 0;
  const revealed = !!live.revealed;
  const [answers, setAnswers] = useState<Record<string, string>>(() => readLocal(storeKey, {}));
  const [typed, setTyped] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  useEffect(() => writeLocal(storeKey, answers), [storeKey, answers]);
  useEffect(() => { setTyped(""); setMessage(""); }, [index]);

  if (!questions.length) return <div className="h-screen flex items-center justify-center text-xl text-muted-foreground">No questions yet.</div>;

  const score = questions.filter((q) => isCorrect(q, answers[q.id])).length;
  if (index >= questions.length)
    return (
      <div className="h-screen w-full bg-stage flex flex-col items-center justify-center gap-[2vmin] p-[3vmin] text-center">
        <div className="text-[clamp(14px,2.4vmin,20px)] uppercase tracking-[0.3em] text-[color:var(--cyan)]">{content.title || "Questions & Answers"}</div>
        <div className="text-[clamp(36px,9vmin,96px)] font-extrabold text-glow">{score} of {questions.length}</div>
        <div className="text-[clamp(16px,3vmin,28px)] text-muted-foreground">Look at the big screen for the class results.</div>
      </div>
    );

  const q = questions[index]!;
  const mine = answers[q.id];

  const send = async (answer: string) => {
    if (mine !== undefined || revealed || sending || !sessionId) return;
    const text = answer.trim();
    if (!text) return setMessage("Type an answer first.");
    if (q.kind === "typed" && !checkProfanity(text).ok) return setMessage(PROFANITY_MESSAGE);
    setSending(true);
    // A typed answer goes in `text` too, so the database checks its words.
    const data: QAData = { key, q: q.id, answer: text, ...(q.kind === "typed" ? { text } : {}) };
    const r = await submitResponse({ tablet, sessionId, screen: "screen1", type: "qa", data });
    setSending(false);
    if (r === "ok") {
      sounds.questionReveal();
      setAnswers((a) => ({ ...a, [q.id]: text }));
    } else setMessage(sendMessage(r) ?? "That didn't send. Try again.");
  };

  const opts = (q.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
  const right = revealed ? isCorrect(q, mine) : null;

  return (
    <div className="h-screen w-full bg-stage flex flex-col p-[3vmin] gap-[2vmin] overflow-hidden">
      <div className="shrink-0 flex items-center justify-between text-[clamp(12px,2vmin,18px)] text-muted-foreground uppercase tracking-[0.2em]">
        <span>Question {index + 1} of {questions.length}</span>
        <span className="tabular-nums">Score {score}</span>
      </div>
      <div className="shrink-0 font-extrabold text-[clamp(20px,4.4vmin,48px)] leading-snug line-clamp-4 whitespace-pre-line">{q.prompt}</div>
      {mine !== undefined || revealed ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-[2vmin] text-center" role="status">
          {mine !== undefined && <div className="text-[clamp(16px,3vmin,28px)]">Your answer: <strong>{answerLabel(q, mine)}</strong></div>}
          {revealed ? (
            <>
              <div className={`text-[clamp(28px,7vmin,72px)] font-extrabold ${right ? "text-[color:var(--success)]" : "text-[color:var(--orange)]"}`}>
                {mine === undefined ? "Time's up" : right ? "Correct!" : "Not this time"}
              </div>
              {!right && <div className="text-[clamp(16px,3vmin,28px)]">The answer: <strong>{correctLabel(q)}</strong></div>}
            </>
          ) : (
            <div className="text-[clamp(18px,3.4vmin,32px)] text-muted-foreground">Sent ✓ Wait for your tutor to reveal the answer.</div>
          )}
        </div>
      ) : q.kind === "multiple_choice" ? (
        <div className={`flex-1 min-h-0 grid gap-[2vmin] ${opts.length > 2 ? "grid-cols-2" : "grid-cols-1"}`} style={{ gridAutoRows: "1fr" }}>
          {opts.map(({ o, i }) => (
            <button key={i} type="button" disabled={sending} onClick={() => void send(String(i))}
              className="rounded-[3vmin] border-2 border-[color:var(--cyan)]/60 bg-[#0b1020] px-[2vmin] font-bold text-[clamp(16px,3.4vmin,36px)] leading-snug active:scale-[0.98] transition-transform">
              {o}
            </button>
          ))}
        </div>
      ) : (
        <form className="flex-1 min-h-0 flex flex-col justify-center gap-[2vmin]" onSubmit={(e) => { e.preventDefault(); void send(typed); }}>
          <Input aria-label="Your answer" value={typed} maxLength={120} onChange={(e) => { setTyped(e.target.value); setMessage(""); }}
            className="h-[clamp(52px,9vmin,80px)] text-[clamp(18px,3.4vmin,32px)]" placeholder="Type your answer" />
          <Button type="submit" disabled={sending} className="h-[clamp(52px,9vmin,80px)] text-[clamp(18px,3.2vmin,30px)] font-extrabold">
            {sending ? "Sending…" : "Send answer"}
          </Button>
        </form>
      )}
      {message && <div className="shrink-0 text-center text-[color:var(--orange)] font-bold" role="alert">{message}</div>}
    </div>
  );
}

function correctLabel(q: QAQuestion): string {
  return q.kind === "multiple_choice" ? (q.options?.[q.correct_index ?? -1] ?? "") : (q.answer ?? "");
}

/** Host: the question, how many have answered, then the reveal with the class result and Blue v Red. */
export function TabletQuestionsAnswersHost({ content, sessionId }: { content: QAContent; sessionId?: string }) {
  const { live, setLive } = useHostClass();
  const questions = useMemo(() => (Array.isArray(content.questions) ? content.questions : []), [content.questions]);
  const key = qaKey(content);
  const [step, setStep] = useState<{ index: number; revealed: boolean }>(() => ({
    index: Number((live as Live | null)?.index ?? 0),
    revealed: !!(live as Live | null)?.revealed,
  }));
  const rows = useClassResults<QAData>(sessionId, "qa", key);

  // Each learner's latest answer to each question.
  const byQuestion = useMemo(() => {
    const m = new Map<string, ResultRow<QAData>[]>();
    for (const q of questions) m.set(q.id, latestPerLearner(rows.filter((r) => r.data.q === q.id)));
    return m;
  }, [rows, questions]);

  const go = (next: { index: number; revealed: boolean }) => {
    setStep(next);
    if (next.revealed) sounds.questionReveal();
    void setLive?.(next);
  };

  if (!questions.length) return <div className="h-screen flex items-center justify-center text-2xl text-muted-foreground">Add some questions to this activity.</div>;

  // Blue v Red: correct answers so far, on questions already revealed.
  const doneQs = questions.slice(0, step.index + (step.revealed ? 1 : 0));
  const teamScore = (team: "blue" | "red") =>
    doneQs.reduce((a, q) => a + (byQuestion.get(q.id) ?? []).filter((r) => r.team === team && isCorrect(q, r.data.answer)).length, 0);
  const scores = (
    <div className="flex gap-[1vw] font-extrabold tabular-nums" style={{ fontSize: "clamp(1rem, 2vw, 2rem)" }}>
      {(["blue", "red"] as const).map((t) => (
        <div key={t} className="rounded-full flex items-center gap-[1vw] pl-[1.4vw] pr-[0.5vw] py-[0.5vh]" style={{ background: TEAM_TONES[t].bg }}>
          {TEAM_TONES[t].name}
          <span className="rounded-full px-[1vw]" style={{ background: BRAND.navy, fontSize: "1.15em" }}>{teamScore(t)}</span>
        </div>
      ))}
    </div>
  );

  if (step.index >= questions.length) {
    const results = questions.map((q) => {
      const a = byQuestion.get(q.id) ?? [];
      return { q, n: a.length, right: a.filter((r) => isCorrect(q, r.data.answer)).length };
    });
    const hardest = [...results].filter((r) => r.n > 0).sort((x, y) => x.right / x.n - y.right / y.n)[0];
    return (
      <div className="h-screen w-full bg-stage flex flex-col items-center px-[6vw] pt-[12vh] pb-24 gap-[3vh] overflow-hidden">
        <ActivityTag kind="quiz">{content.title || "Blue v Red"} · Results</ActivityTag>
        {scores}
        <div className="w-full max-w-5xl flex-1 min-h-0 overflow-hidden grid content-start gap-[1.4vh]">
          {results.map(({ q, n, right }, i) => (
            <div key={q.id} className="flex items-center gap-[1.2vw]" style={{ fontSize: "clamp(0.95rem, 1.6vw, 1.6rem)" }}>
              <BlobMark bg={BRAND.navy3} fg={BRAND.ink}>{i + 1}</BlobMark>
              <div className="flex-1 rounded-full overflow-hidden" style={{ height: "clamp(16px, 3vh, 32px)", background: BRAND.navy2 }}>
                <div className="h-full rounded-full" style={{ width: `${pct(right, n)}%`, background: BRAND.right }} />
              </div>
              <div className="w-[11em] tabular-nums font-bold">{pct(right, n)}% right ({n})</div>
            </div>
          ))}
        </div>
        {hardest && <div className="text-lg text-muted-foreground">Most missed: question {questions.indexOf(hardest.q) + 1}, “{hardest.q.prompt.slice(0, 80)}”</div>}
      </div>
    );
  }

  const q = questions[step.index]!;
  const answered = byQuestion.get(q.id) ?? [];
  const right = answered.filter((r) => isCorrect(q, r.data.answer)).length;
  const opts = (q.options ?? []).map((o, i) => ({ o, i })).filter((x) => x.o.trim());
  return (
    <div className="h-screen w-full bg-stage flex flex-col items-center px-[6vw] pt-[12vh] pb-24 gap-[3vh] overflow-hidden">
      <ActivityTag kind="quiz">Blue v Red · Question {step.index + 1} of {questions.length}</ActivityTag>
      <div className="absolute z-10" style={{ right: "max(2.4vmin, 12px)", top: "max(2.4vmin, 12px)" }}>{scores}</div>
      <div className="font-extrabold text-center max-w-6xl leading-tight whitespace-pre-line" style={{ fontSize: "clamp(1.8rem, 4vw, 4.5rem)", textWrap: "balance" }}>{q.prompt}</div>
      {q.kind === "multiple_choice" && (
        <div className="grid grid-cols-2 gap-[1.6vw] w-full max-w-6xl">
          {opts.map(({ o, i }) => {
            const n = answered.filter((r) => r.data.answer === String(i)).length;
            const isRight = q.correct_index === i;
            const tone = optionTone(i);
            return (
              <div key={i} className="relative rounded-[1.6vw] overflow-hidden flex items-center gap-[1.2vw] px-[1.6vw] py-[1.8vh] font-bold"
                style={{
                  background: tone.bg, color: tone.fg, fontSize: "clamp(1rem, 2vw, 2rem)",
                  opacity: step.revealed && !isRight ? 0.4 : 1,
                  boxShadow: step.revealed && isRight ? `0 0 0 6px ${BRAND.right}` : "none",
                }}>
                <BlobMark bg="rgba(255,255,255,0.92)" fg={BRAND.navy}>{step.revealed && isRight ? "✓" : letter(i)}</BlobMark>
                <span className="flex-1 min-w-0">{o}</span>
                {step.revealed && <span className="tabular-nums font-extrabold rounded-full px-[0.8vw]" style={{ background: "rgba(2,24,65,0.35)", color: "#fff" }}>{n}</span>}
              </div>
            );
          })}
        </div>
      )}
      {step.revealed && q.kind === "typed" && (
        <div className="font-extrabold rounded-full px-[2vw] py-[1vh]" style={{ background: BRAND.right, color: BRAND.navy, fontSize: "clamp(1.4rem, 3vw, 3rem)" }}>✓ {q.answer}</div>
      )}
      <div className="font-extrabold tabular-nums" style={{ fontSize: "clamp(1.2rem, 2.4vw, 2.6rem)" }}>
        {step.revealed ? `${right} of ${answered.length} got it right (${pct(right, answered.length)}%)` : `${answered.length} answered`}
      </div>
      <div className="flex gap-3">
        {!step.revealed ? (
          <BrandButton onClick={() => go({ index: step.index, revealed: true })}>Reveal the answer</BrandButton>
        ) : (
          <BrandButton onClick={() => go({ index: step.index + 1, revealed: false })}>
            {step.index + 1 >= questions.length ? "Show the results" : "Next question →"}
          </BrandButton>
        )}
      </div>
    </div>
  );
}
