import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { sounds } from "@/lib/audio";
import { checkProfanity, PROFANITY_MESSAGE } from "@/lib/profanity";
import { Button } from "@/components/ui/button";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { coalesce } from "@/lib/realtime";
import { RotationTimerRenderer, type RotationTimerContent } from "@/components/RotationTimer";
import { HazardHotspotsRenderer, type HazardHotspotsContent } from "@/components/HazardHotspots";
import { SpotDifferenceRenderer } from "@/components/SpotDifference";
import type { SpotDifferenceContent } from "@/lib/spotDifference";
import { QuestionsAnswersRenderer } from "@/components/QuestionsAnswers";
import { GameHost } from "@/components/games/GameHost";
import { Burst } from "@/components/games/fun";
import { GamePlayer } from "@/components/games/GamePlay";
import type { GameContent } from "@/lib/games";
import type { QAContent } from "@/lib/questionsAnswers";
import { AudioImageRenderer, type AudioImageContent } from "@/components/AudioImage";
import { DesignedSlide, type DesignedSlideContent } from "@/components/DesignedSlide";
import { useEmbedSrc } from "@/lib/wordwall";
import { toast } from "sonner";
import { db } from "@/lib/account";
import { cleanReport, isActivityPage } from "@/lib/activityReport";
import { TabletHazardHotspots, TabletQuestionsAnswers, TabletQuestionsAnswersHost, TabletSpotDifference } from "@/components/TabletActivities";
import { TrueFalseHost } from "@/components/TrueFalseHost";
import { EarlierAskContext } from "@/components/EarlierAsk";
import { latestPerLearner, sendMessage, submitResponse, TEAM, useHostClass, useTablet } from "@/lib/tablet";
import { TabletThanks } from "@/components/TabletScreens";
import { ScreendLogo } from "@/components/ScreendLogo";
import { ActivityTag, AnswerButton, BlobMark, BrandButton, BRAND, HeroPanel, letter, optionTone, WaitDots } from "@/components/BrandKit";

// ─────────────────────────────────────────────
// CONFETTI — celebratory burst (wheel result, confidence improvement)
// ─────────────────────────────────────────────

const CONFETTI_COLORS = ["#1b4fb5", "#f44614", "#fd9404", "#c4307d", "#ffd30c"];

function Confetti({ count = 44 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = Math.random() * Math.PI * 2;
        const dist = 140 + Math.random() * 320;
        return {
          dx: Math.cos(angle) * dist,
          dy: Math.sin(angle) * dist + 240, // gravity bias
          rot: Math.random() * 900 - 450,
          dur: 1.3 + Math.random() * 1.4,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          left: 50 + (Math.random() * 24 - 12),
          delay: Math.random() * 0.18,
        };
      }),
    [count],
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            top: "42%",
            background: p.color,
            ["--dx" as string]: `${p.dx}px`,
            ["--dy" as string]: `${p.dy}px`,
            ["--rot" as string]: `${p.rot}deg`,
            ["--dur" as string]: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

export type SlotContent =
  | { type: "waiting" }
  | { type: "text_slide"; text: string; title?: string; subtitle?: string; size?: "sm" | "md" | "lg" | "xl" | "2xl"; color?: string; link?: { url: string; label?: string } }
  | { type: "youtube"; url: string }
  | { type: "video"; url: string; file_name?: string; loop?: boolean }
  | { type: "audio"; url: string; file_name?: string; title?: string }
  | { type: "image"; url: string; file_name?: string; title?: string }
  | { type: "embed"; url: string; description?: string }
  | { type: "confidence_checker"; prompt: string; optional_qualitative?: boolean; scale_mode?: "numbers" | "emoji" | "likert"; max?: number; checkpoint?: "start" | "final" }
  | { type: "wheel_spinner"; items: string[]; prompt?: string }
  | { type: "countdown_timer"; label?: string; duration_secs: number }
  | { type: "host_timer"; label?: string; duration_secs: number }
  | { type: "multiple_choice"; id?: string; text: string; options: string[]; correct?: number }
  | DesignedSlideContent
  | { type: "true_or_false"; id?: string; text: string; correct_tf?: boolean }
  | { type: "question_round"; questions: RoundQ[] }
  | { type: "voting"; question: string; options: string[] }
  | { type: "quiz_buzzer"; question?: string; questions?: string[]; answers?: string[]; team1_name?: string; team2_name?: string }
  | { type: "word_cloud"; title?: string; prompt?: string; max_words?: number }
  | { type: "padlet"; question: string; title?: string }
  | { type: "whiteboard"; title?: string; image_url?: string; file_name?: string }
  | RotationTimerContent
  | HazardHotspotsContent
  | SpotDifferenceContent
  | QAContent
  | AudioImageContent
  | { type: string; [k: string]: unknown };

type QuestionContent = Extract<SlotContent,
  | { type: "multiple_choice" }
  | { type: "true_or_false" }
>;

// ─────────────────────────────────────────────
// MAIN RENDERER
// ─────────────────────────────────────────────

export function SlotRenderer({
  content,
  screen,
  muted = true,
  sessionId,
  slotId,
  onMediaEnded,
}: {
  content: SlotContent | null | undefined;
  screen: "host" | "screen1" | "screen2";
  muted?: boolean;
  sessionId?: string;
  slotId?: string;
  channel?: RealtimeChannel;
  /** Called once when a video on this screen plays to its end. The Host uses it to move the lesson on. */
  onMediaEnded?: () => void;
}) {
  const tablet = useTablet();
  // In a tablet class, the activities built for two shared touch screens have
  // their own one-learner-per-tablet versions (components/TabletActivities.tsx).
  const tabletClass = useHostClass().mode === "tablet";
  const perTablet = !!tablet || (screen === "host" && tabletClass);
  if (!content || !content.type) return <Waiting screen={screen} />;

  switch (content.type) {
    case "waiting":
      return <Waiting screen={screen} />;

    case "text_slide": {
      const c = content as Extract<SlotContent, { type: "text_slide" }>;
      const text = c.text || "";
      // Smart shrink: longer text gets smaller so it always fits the viewport without scrolling.
      const baseVw =
        c.size === "2xl" ? 13 :
        c.size === "xl"  ? 10 :
        c.size === "lg"  ? 7  :
        c.size === "md"  ? 5  :
        c.size === "sm"  ? 3.5 : 10;
      const len = text.length;
      const shrink =
        len > 400 ? 0.32 :
        len > 250 ? 0.42 :
        len > 150 ? 0.55 :
        len > 80  ? 0.7  :
        len > 40  ? 0.85 : 1;
      // 0.85: the main text was dominating the screen; tutors asked for it smaller.
      const fontSize = `clamp(1.25rem, ${(baseVw * shrink * 0.85).toFixed(2)}vw, 14rem)`;
      const slideTitle = (c.title ?? "").trim();
      return (
        <div
          key={String(c.text) + String(c.subtitle ?? "") + slideTitle}
          className={`h-screen w-full bg-stage flex flex-col items-center p-8 overflow-hidden animate-slot-in ${slideTitle ? "pt-[7vh]" : ""}`}
        >
          {/* The title is pinned near the top; the text keeps the middle of what is left. */}
          {slideTitle && <TitleBox text={slideTitle} />}
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="text-center max-w-[92vw] max-h-full overflow-hidden">
              <div
                className="leading-[1.05] font-extrabold text-glow whitespace-pre-line break-words"
                style={{ color: c.color ?? undefined, fontSize }}
              >
                {text}
              </div>
              {c.subtitle && (
                <div className="mt-4 text-[2.4vw] text-muted-foreground font-semibold leading-snug whitespace-pre-line">
                  {c.subtitle}
                </div>
              )}
              {/* A site that refuses to be embedded (Kahoot, for one) opens in a new tab
                  from the big screen. Touch screens never get the button: learners
                  should not leave the lesson. */}
              {c.link?.url && screen === "host" && (
                <a
                  href={c.link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-[5vh] rounded-full bg-[color:var(--cyan)] text-black font-extrabold uppercase tracking-widest px-[3vw] py-[1.6vh] text-[2.2vw] shadow-xl hover:scale-105 transition-transform"
                >
                  {c.link.label || "Open"} ↗
                </a>
              )}
            </div>
          </div>
        </div>
      );
    }

    case "youtube": {
      const c = content as Extract<SlotContent, { type: "youtube" }>;
      if (!c.url) return <Waiting screen={screen} />;
      const videoId = extractYouTubeId(c.url);
      if (!videoId) return <Waiting screen={screen} />;
      const params = screen === "host"
        ? "autoplay=1&rel=0&modestbranding=1"
        : "autoplay=1&mute=1&rel=0&modestbranding=1";
      return (
        <YouTubeFrame key={videoId + screen}
          src={`https://www.youtube.com/embed/${videoId}?${params}${youTubeClipParams(c.url)}`}
          onEnded={onMediaEnded} />
      );
    }

    case "video": {
      const c = content as Extract<SlotContent, { type: "video" }>;
      if (!c.url) return <Waiting screen={screen} />;
      return <LoopingVideo url={c.url} loop={c.loop !== false} withSound={screen === "host"} onEnded={onMediaEnded} />;
    }

    case "audio": {
      const c = content as Extract<SlotContent, { type: "audio" }>;
      if (!c.url) return <Waiting screen={screen} />;
      return <AudioPlayer key={c.url} url={c.url} title={(c.title ?? "").trim()} withSound={screen === "host"} />;
    }

    case "audio_image":
      return <AudioImageRenderer key={`${slotId ?? ""}:${content.image_url}:${content.audio_url}`} content={content as AudioImageContent} />;

    case "image": {
      const c = content as Extract<SlotContent, { type: "image" }>;
      if (!c.url) return <Waiting screen={screen} />;
      const title = (c.title ?? "").trim();
      return (
        <div className="h-screen w-full bg-black animate-slot-in flex flex-col items-center justify-center px-4 pb-4 pt-[5vh] gap-[3vh] overflow-hidden">
          {title && <TitleBox text={title} />}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center">
            <img
              src={c.url}
              alt={title || ""}
              className="max-h-full max-w-full w-auto h-auto object-contain"
            />
          </div>
        </div>
      );
    }

    case "embed": {
      const c = content as Extract<SlotContent, { type: "embed" }>;
      if (!c.url) return <Waiting screen={screen} />;
      return <EmbedFrame url={normalizeEmbedUrl(c.url)} sessionId={sessionId} screen={screen} />;
    }

    // (html_upload, webpage, host_webcam removed)


    case "confidence_checker": {
      const c = content as Extract<SlotContent, { type: "confidence_checker" }>;
      if (screen === "screen1" || screen === "screen2")
        return <ConfidenceCheckerInput content={c} screen={screen} sessionId={sessionId} slotId={slotId} />;
      if (screen === "host")
        return c.checkpoint === "final"
          ? <ConfidenceCompareHost content={c} sessionId={sessionId} />
          : <ConfidenceCheckerHost content={c} sessionId={sessionId} slotId={slotId} />;
      return <Waiting screen={screen} />;
    }

    case "wheel_spinner": {
      const c = content as Extract<SlotContent, { type: "wheel_spinner" }>;
      return <WheelSpinnerRenderer content={c} screen={screen} sessionId={sessionId} />;
    }

    case "countdown_timer": {
      const c = content as Extract<SlotContent, { type: "countdown_timer" }>;
      return <CountdownTimerRenderer content={c} screen={screen} sessionId={sessionId} />;
    }

    case "rotation_timer":
      return <RotationTimerRenderer content={content as RotationTimerContent} screen={screen} sessionId={sessionId} />;

    case "hazard_hotspots":
      if (perTablet) return <TabletHazardHotspots content={content as HazardHotspotsContent} sessionId={sessionId} host={screen === "host"} />;
      return <HazardHotspotsRenderer content={content as HazardHotspotsContent} screen={screen} sessionId={sessionId} />;

    case "designed_slide":
      // Learner screens get whichever version fits the screen's own shape: a
      // portrait touch screen or phone the tall one, a landscape side screen or
      // a tablet held sideways the wide one (Clark, 9 Dec 2026: on big landscape
      // side screens the tall slide sat in the middle like a phone).
      return <LearnerDesignedSlide content={content as DesignedSlideContent} host={screen === "host"} />;

    case "spot_difference":
      if (perTablet) return <TabletSpotDifference content={content as SpotDifferenceContent} sessionId={sessionId} host={screen === "host"} />;
      return <SpotDifferenceRenderer content={content as SpotDifferenceContent} screen={screen} sessionId={sessionId} slotId={slotId} />;

    // The five solo activities (lib/games.ts): one definition on every screen.
    case "match_sort":
    case "rank_order":
    case "closest_number":
    case "pairs_game":
    case "anagram":
      return screen === "host"
        ? <GameHost content={content as GameContent} sessionId={sessionId} />
        : <GamePlayer content={content as GameContent} screen={screen} sessionId={sessionId} slotId={slotId} />;

    case "questions_answers":
      if (perTablet)
        return screen === "host"
          ? <TabletQuestionsAnswersHost content={content as QAContent} sessionId={sessionId} />
          : <TabletQuestionsAnswers content={content as QAContent} sessionId={sessionId} />;
      return <QuestionsAnswersRenderer content={content as QAContent} screen={screen} sessionId={sessionId} slotId={slotId} />;

    case "host_timer": {
      if (screen !== "host") return <Waiting screen={screen} />;
      const c = content as Extract<SlotContent, { type: "host_timer" }>;
      return <HostTimerRenderer content={c} />;
    }

    case "multiple_choice":
    case "true_or_false": {
      const c = content as QuestionContent;
      // In a room, Touch Screen 2 answers and Screen 1 waits. On a tablet every
      // learner answers, whichever side they are shown.
      if (screen === "screen2" || (tablet && screen === "screen1"))
        return <QuestionRendererTS2 content={c} sessionId={sessionId} slotId={slotId} screen={screen} />;
      if (screen === "host")
        return <QuestionRendererHost content={c} sessionId={sessionId} />;
      return <Waiting screen={screen} />;
    }

    case "question_round": {
      const c = content as Extract<SlotContent, { type: "question_round" }>;
      if (tablet && screen !== "host") {
        const qs = (c.questions ?? []).filter(q => q && q.type);
        if (qs.length)
          return <TabletQuestionRound questions={qs} sessionId={sessionId} slotId={slotId} screen={screen}
            roundKey={contentKey(qs.map(q => q.text ?? "").join("|"))} />;
      }
      return <QuestionRoundRenderer content={c} screen={screen} sessionId={sessionId} slotId={slotId} />;
    }

    case "voting": {
      const c = content as Extract<SlotContent, { type: "voting" }>;
      return <VotingRenderer content={c} screen={screen} sessionId={sessionId} slotId={slotId} />;
    }

    case "quiz_buzzer": {
      const c = content as Extract<SlotContent, { type: "quiz_buzzer" }>;
      return <QuizBuzzerRenderer content={c} screen={screen} sessionId={sessionId} />;
    }

    case "word_cloud": {
      const c = content as Extract<SlotContent, { type: "word_cloud" }>;
      return <WordCloudRenderer content={c} screen={screen} sessionId={sessionId} slotId={slotId} />;
    }

    case "padlet": {
      const c = content as Extract<SlotContent, { type: "padlet" }>;
      return <PadletRenderer content={c} screen={screen} sessionId={sessionId} slotId={slotId} />;
    }

    case "whiteboard": {
      const c = content as Extract<SlotContent, { type: "whiteboard" }>;
      return <WhiteboardRenderer content={c} screen={screen} sessionId={sessionId} />;
    }

    default:
      return <Waiting screen={screen} />;
  }
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

import { extractEmbedUrl, extractYouTubeId, youTubeClipParams } from "@/lib/sessionSchema";

/** How often a big-screen results view reloads its answers in case realtime missed one. */
const ANSWER_POLL_MS = 4000;

/** An embedded page. A Wordwall share link is swapped for its embed address first. */
function EmbedFrame({ url, sessionId, screen }: { url: string; sessionId?: string; screen: "host" | "screen1" | "screen2" }) {
  const { src, error } = useEmbedSrc(url);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const tablet = useTablet();
  // One of our own activity pages (public/activities/...) tells us when a
  // learner finishes something (lib/activityReport.ts). Only the learner's own
  // screen reports, and only messages from this frame, on this site.
  useEffect(() => {
    if (!sessionId || screen === "host" || !isActivityPage(url)) return;
    const lastAt = new Map<string, number>();
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== window.location.origin) return;
      const r = cleanReport(e.data);
      if (!r) return;
      const now = Date.now();
      if (now - (lastAt.get(r.activity) ?? 0) < 3000) return; // a double tap must not send twice
      lastAt.set(r.activity, now);
      void submitResponse({ tablet, sessionId, screen: screen === "screen2" ? "screen2" : "screen1", type: "activity", data: { key: url, ...r } });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [url, sessionId, screen, tablet]);
  if (error) {
    return (
      <div className="h-screen w-full bg-stage flex items-center justify-center p-10 text-center">
        <div className="max-w-xl space-y-3">
          <div className="text-2xl font-bold">This Wordwall can't be shown here</div>
          <div className="text-muted-foreground">{error}. In Wordwall, open the activity, press Share, then Embed, and paste that embed link into this step.</div>
        </div>
      </div>
    );
  }
  if (!src) return <div className="h-screen w-full bg-stage" />;
  return (
    <div className="min-h-screen w-full bg-background animate-slot-in">
      <iframe
        key={src}
        ref={frame}
        src={src}
        className="w-full h-screen border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; microphone; camera; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        title="Embedded content"
      />
    </div>
  );
}

/** True when the window is wider than tall; portrait until the page has loaded (no hydration mismatch). */
function subscribeShape(onChange: () => void) {
  window.addEventListener("resize", onChange);
  window.addEventListener("orientationchange", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
    window.removeEventListener("orientationchange", onChange);
  };
}
export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribeShape, () => window.innerWidth > window.innerHeight, () => false);
}

function LearnerDesignedSlide({ content, host }: { content: DesignedSlideContent; host: boolean }) {
  const wide = useWideScreen();
  return <DesignedSlide content={content} tall={!host && !wide} />;
}

/** Turn ordinary share links (YouTube, Edpuzzle, Jigsaw Planet) into their embeddable form. */
export function normalizeEmbedUrl(url: string): string {
  // Lessons saved before the designer understood share snippets hold raw HTML
  // here, so pull the address out again at render time.
  const clean = extractEmbedUrl(url);
  try {
    const u = new URL(clean);
    const yt = extractYouTubeId(u.href);
    if (yt) return `https://www.youtube.com/embed/${yt}?rel=0`;
    if (u.hostname.endsWith("edpuzzle.com")) {
      const m = u.pathname.match(/^\/(?:embed\/)?media\/([a-z0-9]+)/i);
      if (m) return `https://edpuzzle.com/embed/media/${m[1]}`;
    }
    // Jigsaw Planet refuses to be framed unless asked for its iframe view.
    if (u.hostname.endsWith("jigsawplanet.com") && u.searchParams.get("rc") === "play") {
      u.searchParams.set("view", "iframe");
    }
    return u.href;
  } catch { return clean; }
}

/**
 * A YouTube video that can report when it finishes.
 *
 * YouTube's player talks to the page it is embedded in, but only once asked:
 * the page says "listening" and the player then posts its state on every
 * change. State 0 is "ended", which is also what a clip trimmed with `&end=`
 * reports when it reaches its stop time. Without `onEnded` this is a plain embed.
 */
function YouTubeFrame({ src, onEnded }: { src: string; onEnded?: () => void }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const onEndedRef = useRef(onEnded);
  onEndedRef.current = onEnded;
  const watching = !!onEnded;

  useEffect(() => {
    if (!watching) return;
    let heard = false;
    let done = false;
    const say = () => {
      frameRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "listening", id: "host-video", channel: "widget" }),
        "https://www.youtube.com",
      );
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== "https://www.youtube.com" || e.source !== frameRef.current?.contentWindow) return;
      let data: { event?: string; info?: { playerState?: number } | null } | null = null;
      try { data = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch { return; }
      if (!data) return;
      heard = true;
      if (!done && data.info && data.info.playerState === 0) {
        done = true; // once only: the end screen can report "ended" again
        onEndedRef.current?.();
      }
    };
    window.addEventListener("message", onMessage);
    // The player ignores "listening" until it has loaded, so keep asking until it answers.
    const ask = window.setInterval(() => { if (heard) window.clearInterval(ask); else say(); }, 500);
    return () => { window.clearInterval(ask); window.removeEventListener("message", onMessage); };
  }, [src, watching]);

  const withApi = watching
    ? `${src}&enablejsapi=1&origin=${encodeURIComponent(typeof window === "undefined" ? "" : window.location.origin)}`
    : src;
  return (
    <div className="min-h-screen w-full bg-black animate-slot-in">
      <iframe ref={frameRef} src={withApi}
        className="w-full h-screen border-0"
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin" title="YouTube video" />
    </div>
  );
}

/**
 * An uploaded video that starts by itself and, by default, loops forever.
 * Browsers refuse to autoplay with sound until someone has interacted with the
 * page, so if the first attempt is refused it plays muted rather than not at all.
 */
function LoopingVideo({ url, loop, withSound, onEnded }: { url: string; loop: boolean; withSound: boolean; onEnded?: () => void }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = !withSound;
    v.play().catch(() => {
      v.muted = true;
      v.play().catch(() => {});
    });
  }, [url, withSound]);
  return (
    <div className="h-screen w-full bg-black animate-slot-in">
      <video ref={ref} key={url} src={url} loop={loop} autoPlay playsInline muted={!withSound}
        onEnded={loop ? undefined : onEnded}
        className="w-full h-full object-contain" />
    </div>
  );
}

/**
 * A sound file for a listening task. It waits for the tutor to press Play on
 * the Host, because a task needs explaining first, and offers Play again,
 * because a class nearly always needs a second listen. The touch
 * screens stay silent and only show what to listen for. It never moves the
 * lesson on: the tutor decides when the class has heard enough.
 */
function AudioPlayer({ url, title, withSound }: { url: string; title: string; withSound: boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  // No autoplay: the tutor explains the task first, then presses Play.
  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };
  const again = () => {
    const a = ref.current;
    if (!a) return;
    a.currentTime = 0;
    a.play().catch(() => {});
  };

  return (
    <div className="h-screen w-full bg-focus flex flex-col items-center justify-center gap-[5vh] p-8 overflow-hidden animate-slot-in">
      {title && <TitleBox text={title} />}
      <div className={`text-[16vh] leading-none ${playing ? "animate-pulse" : "opacity-60"}`} aria-hidden>
        🔊
      </div>
      {withSound ? (
        <>
          <audio
            ref={ref}
            src={url}
            preload="auto"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => {
              const a = e.currentTarget;
              setProgress(a.duration ? a.currentTime / a.duration : 0);
            }}
          />
          <div className="h-[1.5vh] w-[60vw] rounded-full bg-white/15 overflow-hidden">
            <div className="h-full bg-[color:var(--cyan)]" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="flex gap-[2vw]">
            <button
              onClick={toggle}
              className="rounded-2xl border-4 border-[color:var(--cyan)] bg-black/50 px-[3vw] py-[1.5vh] text-[3vw] font-extrabold text-[color:var(--cyan)]"
            >
              {playing ? "Pause" : "Play"}
            </button>
            <button
              onClick={again}
              className="rounded-2xl border-4 border-white/40 bg-black/50 px-[3vw] py-[1.5vh] text-[3vw] font-extrabold"
            >
              Play again
            </button>
          </div>
        </>
      ) : (
        <div className="text-[5vw] font-extrabold text-glow">Listen</div>
      )}
    </div>
  );
}

/**
 * A heading in an outlined box. Titles sitting bare at the very top of a
 * projected screen were getting lost, so they are boxed and pushed down a
 * little wherever a slide has one. Shrinks as the text gets longer.
 */
function TitleBox({ text, small = false }: { text: string; small?: boolean }) {
  const len = text.length;
  const vw = (len > 60 ? 2.6 : len > 40 ? 3.4 : len > 20 ? 4.4 : 5.5) * (small ? 0.8 : 1);
  return (
    <div className="shrink-0 max-w-[92vw] flex flex-col items-center gap-[1.2vh]">
      <h2 className="text-center font-extrabold leading-tight whitespace-pre-line"
        style={{ fontSize: `clamp(1.25rem, ${vw}vw, 5rem)`, color: BRAND.ink, textWrap: "balance" }}>
        {text}
      </h2>
      {/* An amber stroke under the title, in place of the old glowing box. */}
      <span aria-hidden="true" className="block rounded-full" style={{ width: "min(14vw, 9rem)", height: "clamp(5px, 0.8vh, 10px)", background: BRAND.amber }} />
    </div>
  );
}

// ─────────────────────────────────────────────
// WAITING STATE
// ─────────────────────────────────────────────

function Waiting({ screen }: { screen: "host" | "screen1" | "screen2" }) {
  const label = screen === "host" ? "Host" : screen === "screen1" ? "Touch Screen 1" : "Touch Screen 2";
  return (
    <div className="min-h-screen w-full bg-immersive bg-grid flex flex-col items-center justify-center p-10">
      <HeroPanel>
        <ScreendLogo size="clamp(1.4rem, 5vmin, 3.2rem)" />
        <div className="font-bold uppercase mt-[1vmin]" style={{ color: BRAND.amber, letterSpacing: "0.09em", fontSize: "clamp(0.8rem, 1.9vmin, 1.2rem)" }}>{label}</div>
        <div className="font-extrabold leading-tight" style={{ fontSize: "clamp(2rem, 7vmin, 4.4rem)" }}>Standing by</div>
        <WaitDots />
      </HeroPanel>
    </div>
  );
}

// (Host webcam removed)


// ─────────────────────────────────────────────
// SUBMITTED STATE (shared)
// ─────────────────────────────────────────────

function SubmittedState() {
  return (
    <div className="min-h-screen w-full bg-immersive bg-grid flex flex-col items-center justify-center p-10 animate-slot-in">
      <HeroPanel>
        <BlobMark bg={BRAND.right} fg={BRAND.navy} size="clamp(4rem, 14vmin, 8rem)" style={{ fontSize: "clamp(2rem, 7vmin, 4rem)" }}>✓</BlobMark>
        <div className="font-extrabold leading-tight" style={{ fontSize: "clamp(2rem, 7vmin, 4.4rem)" }}>Answer sent</div>
        <div className="text-muted-foreground font-semibold" style={{ fontSize: "clamp(1rem, 2.6vmin, 1.6rem)" }}>Waiting for the next activity</div>
        <WaitDots />
      </HeroPanel>
    </div>
  );
}

// ─────────────────────────────────────────────
// CONFIDENCE CHECKER — TS1 / TS2 input (multi-student)
// ─────────────────────────────────────────────

// Emoji scale (low → high). Stored as 1–5.
const EMOJI_LABELS = ["Really sad", "Slightly sad", "Neutral", "Happy", "Really happy"];
const EMOJI_FACES = ["😢", "😟", "😐", "🙂", "😄"];

// Likert scale (low → high). Stored as 1–5.
const LIKERT_LABELS = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];

// Normalise the configured scale into a list of option values.
// numbers → 1..max (max clamped 2–10). emoji / likert → fixed 1..5.
function resolveScale(content: { scale_mode?: "numbers" | "emoji" | "likert"; max?: number }) {
  const mode =
    content.scale_mode === "emoji" ? "emoji" :
    content.scale_mode === "likert" ? "likert" : "numbers";
  const max = mode === "numbers" ? Math.min(10, Math.max(2, Math.round(content.max ?? 5))) : 5;
  return { mode, max, options: Array.from({ length: max }, (_, i) => i + 1) };
}

function ConfidenceCheckerInput({ content, screen, sessionId, slotId }: {
  content: { prompt: string; optional_qualitative?: boolean; scale_mode?: "numbers" | "emoji" | "likert"; max?: number; checkpoint?: "start" | "final" };
  screen: "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const tablet = useTablet();
  const checkpoint = content.checkpoint === "final" ? "final" : "start";
  const { mode, options } = resolveScale(content);

  const [score, setScore] = useState<number | null>(null);
  const [thoughts, setThoughts] = useState<string[]>([]);
  const [newThought, setNewThought] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [personNum, setPersonNum] = useState(1);   // person currently answering
  const [recorded, setRecorded] = useState(0);     // people submitted so far
  const [phase, setPhase] = useState<"input" | "confirm" | "done">("input");

  const resetForm = () => { setScore(null); setThoughts([]); setNewThought(""); };

  const [thoughtError, setThoughtError] = useState<string | null>(null);
  const addThought = () => {
    const t = newThought.trim();
    if (!t || thoughts.length >= 5) return;
    if (!checkProfanity(t).ok) { setThoughtError(PROFANITY_MESSAGE); return; }
    setThoughtError(null);
    setThoughts(p => [...p, t]);
    setNewThought("");
  };

  const handleSubmit = async () => {
    if (!score || !sessionId || submitting) return;
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "confidence_checker", data: { score, thoughts, checkpoint, max: options.length } });
    setSubmitting(false);
    if (r !== "ok") { toast.error(sendMessage(r) ?? ""); return; }
    setRecorded(c => c + 1);
    setPhase("confirm");
  };

  const handleNextPerson = () => {
    resetForm();
    setPersonNum(n => n + 1);
    setPhase("input");
  };

  // After everyone on this screen has answered — final confirmation.
  if (phase === "done") {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-10 animate-slot-in gap-6">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)]">All responses in</div>
        <div className="text-5xl md:text-6xl font-extrabold text-glow text-center">That's everyone!</div>
        <div className="text-xl text-muted-foreground">
          {recorded} {recorded === 1 ? "person" : "people"} recorded
        </div>
      </div>
    );
  }

  // A tablet is one learner: no "next person", just thanks and a way to change it.
  if (tablet && phase === "confirm")
    return <TabletThanks detail={score ? `You chose ${mode === "emoji" ? EMOJI_FACES[score - 1] : score}` : undefined}
      onChange={() => setPhase("input")} />;

  // Just submitted — choose to take the next person or finish the round.
  if (phase === "confirm") {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-10 animate-slot-in gap-8">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)]">Person {personNum} recorded</div>
        <div className="text-4xl md:text-5xl font-extrabold text-glow text-center">Thank you!</div>
        <div className="text-sm text-muted-foreground uppercase tracking-widest">
          {recorded} {recorded === 1 ? "person" : "people"} so far
        </div>
        <div className="flex flex-col sm:flex-row gap-4">
          <Button
            onClick={handleNextPerson}
            className="h-16 px-10 text-xl uppercase tracking-widest font-extrabold"
          >
            Next Person →
          </Button>
          <Button
            onClick={() => setPhase("done")}
            variant="outline"
            className="h-16 px-10 text-xl uppercase tracking-widest font-extrabold border-2"
          >
            That's Everyone ✓
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-8 gap-7 animate-slot-in">
      {!tablet && <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--cyan)]">Person {personNum}</div>}
      <div className="text-2xl md:text-3xl font-bold text-center max-w-lg leading-snug whitespace-pre-line">
        {content.prompt || "How confident are you?"}
      </div>

      {mode === "emoji" ? (
        <div className="flex flex-wrap justify-center gap-3 md:gap-4 max-w-2xl">
          {options.map(n => (
            <button key={n} onClick={() => setScore(n)}
              aria-label={EMOJI_LABELS[n - 1]}
              className={`flex items-center justify-center px-4 py-3 rounded-2xl border-2 transition-all duration-150
                ${score === n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20"
                  : "border-border hover:border-[color:var(--cyan)]/50 active:scale-95"}`}>
              <span className="text-5xl md:text-6xl leading-none">{EMOJI_FACES[n - 1]}</span>
            </button>
          ))}
        </div>
      ) : mode === "likert" ? (
        <div className="flex flex-col gap-3 w-full max-w-lg">
          {options.map(n => (
            <button key={n} onClick={() => setScore(n)}
              className={`w-full px-6 py-4 rounded-2xl text-left text-lg font-semibold border-2 transition-all duration-150
                ${score === n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20 text-[color:var(--cyan)]"
                  : "border-border text-foreground hover:border-[color:var(--cyan)]/50 active:scale-[0.99]"}`}>
              {LIKERT_LABELS[n - 1]}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap justify-center gap-3 md:gap-4 max-w-2xl">
            {options.map(n => (
              <button key={n} onClick={() => setScore(n)}
                className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl text-3xl md:text-4xl font-extrabold border-2 transition-all duration-150 select-none
                  ${score === n ? "border-[color:var(--cyan)] bg-[color:var(--cyan)]/20 text-[color:var(--cyan)] scale-110 shadow-[0_0_24px_color-mix(in_oklab,var(--cyan)_40%,transparent)]"
                    : "border-border text-muted-foreground hover:border-[color:var(--cyan)]/50 active:scale-95"}`}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}

      {content.optional_qualitative && (
        <div className="w-full max-w-lg space-y-3">
          <div className="text-sm text-muted-foreground uppercase tracking-widest">Add a thought (optional, up to 5)</div>
          {thoughts.map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--cyan)] shrink-0" /><span>{t}</span>
            </div>
          ))}
          {thoughts.length < 5 && (
            <div className="flex gap-2">
              <input value={newThought} onChange={e => setNewThought(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addThought(); } }}
                placeholder="Type a thought and press Enter…"
                className="flex-1 bg-background/60 border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[color:var(--cyan)]" />
              <button onClick={addThought} className="px-4 py-3 border border-border rounded-xl text-sm hover:border-[color:var(--cyan)]">+</button>
            </div>
          )}
          {thoughtError && <div className="text-sm text-destructive">{thoughtError}</div>}
        </div>
      )}
      <Button onClick={handleSubmit} disabled={!score || submitting}
        className="h-14 px-12 text-lg uppercase tracking-widest font-extrabold disabled:opacity-30">
        {submitting ? "Submitting…" : "Submit"}
      </Button>
    </div>
  );
}

// ─────────────────────────────────────────────
// CONFIDENCE CHECKER — Host (live aggregate)
// ─────────────────────────────────────────────

function ConfidenceCheckerHost({ content, sessionId, slotId }: {
  content: { scale_mode?: "numbers" | "emoji" | "likert"; max?: number };
  sessionId?: string; slotId?: string;
}) {
  const { mode, options } = resolveScale(content);
  const [scoreRows, setScores] = useState<{ score: number; participant_id?: string | null }[]>([]);
  const scores = latestPerLearner(scoreRows).map(r => r.score);

  useEffect(() => {
    if (!sessionId) return;
    const load = async () => {
      let q = supabase.from("responses").select("response_data,participant_id,created_at" as "response_data")
        .eq("session_id", sessionId).eq("response_type", "confidence_checker").order("created_at");
      if (slotId) q = q.eq("slot_id", slotId);
      const { data } = await q;
      if (data) setScores((data as { response_data: unknown; participant_id?: string | null }[])
        .map(r => ({ score: ((r.response_data as { score?: number }) ?? {}).score, participant_id: r.participant_id }))
        .filter((r): r is { score: number; participant_id: string | null | undefined } => typeof r.score === "number"));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`cc:${sessionId}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const row = payload.new as { response_type: string; response_data: { score: number }; participant_id?: string | null };
        if (row.response_type === "confidence_checker" && row.response_data?.score)
          setScores(p => [...p, { score: row.response_data.score, participant_id: row.participant_id }]);
      }).subscribe();
    return () => { window.clearInterval(poll); supabase.removeChannel(ch); };
  }, [sessionId, slotId]);

  const counts = options.map(n => scores.filter(s => s === n).length);
  const maxCount = Math.max(...counts, 1);
  const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "—";
  // Hue ramp red → green across however many options the scale has.
  const barColor = (i: number) => {
    const t = options.length <= 1 ? 1 : i / (options.length - 1);
    return `oklch(0.75 0.17 ${Math.round(25 + t * 120)})`;
  };

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-12 gap-10 animate-slot-in">
      <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">Confidence Checker · Live</div>
      <div className="flex items-end gap-4 md:gap-8">
        {options.map((n, i) => (
          <div key={n} className="flex flex-col items-center gap-2">
            <span className="text-2xl font-extrabold">{counts[i]}</span>
            <div className="w-12 md:w-16 rounded-t-xl transition-all duration-700"
              style={{ height: `${counts[i] === 0 ? 4 : Math.max(12, (counts[i] / maxCount) * 176)}px`, background: barColor(i) }} />
            {mode === "emoji" ? (
              <span className="text-4xl md:text-5xl leading-none">{EMOJI_FACES[i]}</span>
            ) : (
              <span className="text-xl font-bold" style={{ color: barColor(i) }}>{n}</span>
            )}
          </div>
        ))}
      </div>
      {mode === "likert" && (
        <div className="flex justify-between w-full max-w-md text-xs text-muted-foreground uppercase tracking-widest">
          <span>{LIKERT_LABELS[0]}</span>
          <span>{LIKERT_LABELS[LIKERT_LABELS.length - 1]}</span>
        </div>
      )}
      <div className="flex gap-16 text-center">
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Responses</div>
          <div className="text-6xl font-extrabold text-glow">{scores.length}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Average</div>
          <div className="text-6xl font-extrabold text-[color:var(--cyan)]">{avg}</div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// CONFIDENCE CHECKER — Host comparison (start vs final/now)
// ─────────────────────────────────────────────

function confidenceBarColor(i: number, total: number) {
  const t = total <= 1 ? 1 : i / (total - 1);
  return `oklch(0.75 0.17 ${Math.round(25 + t * 120)})`;
}

function ConfidenceMiniBars({ scores, options, dim, emoji }: { scores: number[]; options: number[]; dim: boolean; emoji?: boolean }) {
  const counts = options.map(n => scores.filter(s => s === n).length);
  const maxC = Math.max(...counts, 1);
  return (
    <div className="flex items-end gap-2 md:gap-3">
      {options.map((n, i) => (
        <div key={n} className="flex flex-col items-center gap-1">
          <span className="text-sm font-bold">{counts[i]}</span>
          <div className="w-7 md:w-10 rounded-t-lg transition-all duration-700"
            style={{ height: `${counts[i] === 0 ? 3 : Math.max(8, (counts[i] / maxC) * 96)}px`, background: confidenceBarColor(i, options.length), opacity: dim ? 0.5 : 1 }} />
          {emoji ? (
            <span className="text-2xl leading-none" style={{ opacity: dim ? 0.6 : 1 }}>{EMOJI_FACES[i]}</span>
          ) : (
            <span className="text-xs font-bold" style={{ color: confidenceBarColor(i, options.length) }}>{n}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function ConfidenceCompareHost({ content, sessionId }: {
  content: { scale_mode?: "numbers" | "emoji" | "likert"; max?: number };
  sessionId?: string;
}) {
  const { mode, options } = resolveScale(content);
  const [startScores, setStartScores] = useState<number[]>([]);
  const [finalScores, setFinalScores] = useState<number[]>([]);

  useEffect(() => {
    if (!sessionId) return;
    const load = async () => {
      const { data } = await supabase.from("responses").select("response_data")
        .eq("session_id", sessionId).eq("response_type", "confidence_checker");
      const starts: number[] = [], finals: number[] = [];
      for (const r of (data ?? [])) {
        const d = r.response_data as { score?: number; checkpoint?: string };
        if (typeof d?.score !== "number") continue;
        if (d.checkpoint === "final") finals.push(d.score); else starts.push(d.score);
      }
      setStartScores(starts);
      setFinalScores(finals);
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`cccmp:${sessionId}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const row = payload.new as { response_type: string; response_data: { score?: number; checkpoint?: string } };
        if (row.response_type !== "confidence_checker") return;
        const d = row.response_data;
        if (typeof d?.score !== "number") return;
        if (d.checkpoint === "final") setFinalScores(p => [...p, d.score as number]);
        else setStartScores(p => [...p, d.score as number]);
      }).subscribe();
    return () => { window.clearInterval(poll); supabase.removeChannel(ch); };
  }, [sessionId]);

  const mean = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  const startAvg = mean(startScores);
  const finalAvg = mean(finalScores);
  const delta = startAvg !== null && finalAvg !== null ? finalAvg - startAvg : null;
  const improved = delta !== null && delta > 0.05 && finalScores.length > 0;
  const fmt = (v: number | null) => (v === null ? "—" : v.toFixed(1));

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-10 gap-8 animate-slot-in">
      {improved && <Confetti />}
      <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">Confidence · Start vs Now</div>

      <div className="flex flex-col md:flex-row items-center gap-8 md:gap-14">
        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">At the start</div>
          <ConfidenceMiniBars scores={startScores} options={options} dim emoji={mode === "emoji"} />
          <div className="text-4xl font-extrabold text-muted-foreground">{fmt(startAvg)}</div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{startScores.length} responses</div>
        </div>

        <div className="text-4xl text-muted-foreground">→</div>

        <div className="flex flex-col items-center gap-3">
          <div className="text-xs uppercase tracking-widest text-[color:var(--cyan)]">Now · live</div>
          <ConfidenceMiniBars scores={finalScores} options={options} dim={false} emoji={mode === "emoji"} />
          <div className="text-4xl font-extrabold text-[color:var(--cyan)]">{fmt(finalAvg)}</div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{finalScores.length} responses</div>
        </div>
      </div>

      {delta !== null && finalScores.length > 0 && (
        <div className="text-center">
          {improved ? (
            <>
              <div className="text-5xl md:text-6xl font-extrabold text-[color:var(--success)] text-glow">↑ +{delta.toFixed(1)} 🎉</div>
              <div className="text-lg text-[color:var(--success)] uppercase tracking-widest mt-2 font-bold">Brilliant — confidence is up! Well done.</div>
            </>
          ) : delta < -0.05 ? (
            <div className="text-3xl font-extrabold text-[color:var(--orange)]">↓ {delta.toFixed(1)} — worth revisiting</div>
          ) : (
            <div className="text-3xl font-extrabold text-muted-foreground">≈ Holding steady</div>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// WHEEL SPINNER
// ─────────────────────────────────────────────

// The wheel's slices take the answer colours in order. With one slice over a
// multiple of four, the last would match the first beside it, so it takes a
// lighter blue instead.
function wheelTone(i: number, n: number): { bg: string; fg: string } {
  if (n > 1 && i === n - 1 && i % 4 === 0) return { bg: "#3a6fd8", fg: "#ffffff" };
  const t = optionTone(i);
  return { bg: t.bg, fg: t.fg };
}

function WheelSpinnerRenderer({ content, screen, sessionId }: {
  content: { items: string[]; prompt?: string }; screen: "host" | "screen1" | "screen2"; sessionId?: string;
}) {
  // Only the Host (or a room touch screen) spins; tablets watch.
  const tablet = useTablet();
  const contentItems = useMemo(() => (content.items ?? []).filter(Boolean), [content.items]);
  // In a tablet class the Host can spin the class list instead: everyone who
  // has joined (not removed), each picked once before anyone comes round again.
  const tabletClass = useHostClass().mode === "tablet" && screen === "host";
  const [useClass, setUseClass] = useState(false);
  const [classNames, setClassNames] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  // What the wheel shows: the slide's items, or the names the Host last spun.
  const [spunItems, setSpunItems] = useState<string[] | null>(null);
  const classPool = classNames.filter((n) => !picked.includes(n));
  // What the next spin picks from; the wheel keeps showing the last spin's names until then.
  const pool = useClass ? (classPool.length ? classPool : classNames) : contentItems;
  const items = spunItems ?? pool;
  // With a prompt the wheel is allocating a task, not picking a winner: keep
  // the question up, show the result plainly and leave it until the next spin.
  const prompt = content.prompt?.trim();
  const promptRef = useRef(prompt);
  promptRef.current = prompt;
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const spinningRef = useRef(false);
  const baseRotationRef = useRef(0);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const triggerSpin = useCallback((spinItems: string[], winner: string) => {
    if (spinningRef.current || spinItems.length === 0) return;
    spinningRef.current = true;
    setResult(null);

    const sectorDeg = 360 / spinItems.length;
    const winIdx = Math.max(0, spinItems.indexOf(winner));
    const winnerCenter = winIdx * sectorDeg + sectorDeg / 2;
    const targetMod = (360 - winnerCenter + 360) % 360;
    const currentMod = baseRotationRef.current % 360;
    const delta = ((targetMod - currentMod) + 360) % 360;
    baseRotationRef.current = baseRotationRef.current + 360 * 5 + delta;
    const newRotation = baseRotationRef.current;

    // Set spinning first so the CSS transition activates, then update rotation in the
    // next two animation frames so the browser actually animates the transform change.
    setSpinning(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setRotation(newRotation);
      });
    });

    setTimeout(() => {
      spinningRef.current = false;
      setSpinning(false);
      setResult(winner);
      sounds.questionReveal();
      if (!promptRef.current) setTimeout(() => setResult(null), 3000);
    }, 4000);
  }, []);

  // Other screens (touch screens, tablets) spin when the spinner tells them to.
  // The spinner itself spins straight away (Clark, 9 Dec 2026: "Wheel spin
  // isnt working still"): it used to wait for its own message to come back,
  // which never happens when the realtime channel has not joined yet.
  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase.channel(`whl:${sessionId}`, { config: { broadcast: { self: false } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "wheel_spin" },
      ({ payload }: { payload: { items: string[]; result: string } }) => {
        setSpunItems(payload.items);
        triggerSpin(payload.items, payload.result);
      }).subscribe();
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId, triggerSpin]);

  const handleSpin = () => {
    if (spinningRef.current || pool.length === 0) return;
    const winner = pool[Math.floor(Math.random() * pool.length)];
    const spinItems = [...pool];
    setSpunItems(spinItems);
    triggerSpin(spinItems, winner);
    void channelRef.current?.send({ type: "broadcast", event: "wheel_spin", payload: { items: spinItems, result: winner } });
    if (useClass) setPicked((p) => (classPool.length ? [...p, winner] : [winner]));
  };

  const loadClass = async () => {
    if (!sessionId) return;
    const { data } = await db().from("participants").select("name, removed").eq("session_id", sessionId).order("join_no");
    setClassNames(((data ?? []) as { name: string; removed: boolean }[]).filter((p) => !p.removed).map((p) => p.name));
    setPicked([]);
    setSpunItems(null);
    setUseClass(true);
  };

  const sectorDeg = items.length > 0 ? 360 / items.length : 360;
  const conicParts = items.length > 0
    ? items.map((_, i) => `${wheelTone(i, items.length).bg} ${i * sectorDeg}deg ${(i + 1) * sectorDeg}deg`).join(", ")
    : "var(--muted) 0deg 360deg";

  return (
    <div className={`min-h-screen w-full bg-stage flex flex-col items-center justify-center gap-[3.4vmin] pt-[max(9vmin,56px)] animate-slot-in ${screen === "host" ? "pb-[max(13vh,96px)]" : "pb-8"}`}>
      <ActivityTag kind="teach">Spin the wheel</ActivityTag>
      {prompt && (
        <div className="font-extrabold text-center max-w-[90vw] px-6 whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.6rem, 4.4vmin, 3.6rem)", textWrap: "balance" }}>
          {prompt}
        </div>
      )}
      {/* The wheel, with the result and the Spin button beside it (not under it,
          where the Host's slide controls sit). */}
      <div className="flex flex-wrap items-center justify-center gap-[5vmin]"
        style={{ ["--wheel" as string]: prompt ? "min(50vmin, 80vw)" : "min(56vmin, 86vw)" }}>
      <div className="relative">
        {/* The pointer: an amber blob-edged triangle above the wheel. */}
        <div className="absolute left-1/2 -translate-x-1/2 z-10 select-none" aria-hidden="true"
          style={{ top: "calc(var(--wheel) * -0.06)", width: 0, height: 0,
            borderLeft: "calc(var(--wheel) * 0.045) solid transparent", borderRight: "calc(var(--wheel) * 0.045) solid transparent",
            borderTop: `calc(var(--wheel) * 0.08) solid ${BRAND.amber}`, filter: "drop-shadow(0 3px 0 #021841)" }} />
        <div className={`rounded-full relative ${spinning ? "animate-wheel-flash" : ""}`}
          style={{
            width: "var(--wheel)", height: "var(--wheel)",
            background: `conic-gradient(${conicParts})`,
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? "transform 4s cubic-bezier(0.17, 0.67, 0.12, 0.99)" : "none",
            boxShadow: `0 0 0 calc(var(--wheel) * 0.018) ${BRAND.navy2}, 0 0 0 calc(var(--wheel) * 0.03) ${BRAND.amber}`,
          }}>
          {items.map((item, i) => {
            const angle = i * sectorDeg + sectorDeg / 2;
            const rad = ((angle - 90) * Math.PI) / 180;
            const x = 50 + 30 * Math.cos(rad);
            const y = 50 + 30 * Math.sin(rad);
            return (
              <span key={i} className="absolute font-extrabold leading-tight text-center pointer-events-none break-words"
                style={{ left: `${x}%`, top: `${y}%`, width: "34%", transform: `translate(-50%, -50%) rotate(${angle - 90}deg)`,
                  color: wheelTone(i, items.length).fg, fontSize: `calc(var(--wheel) * ${items.length > 10 ? 0.026 : 0.034})` }}>
                {item}
              </span>
            );
          })}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="rounded-full" style={{ width: "16%", height: "16%", background: BRAND.navy, border: `calc(var(--wheel) * 0.012) solid ${BRAND.amber}` }} />
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center gap-[3vmin] w-[min(36vw,30rem)] max-w-full">
      {result && prompt && (
        <div className="animate-slot-in font-extrabold text-center rounded-full px-[4vmin] py-[1.2vmin]" style={{ background: BRAND.amber, color: BRAND.navy, fontSize: "clamp(1.8rem, 6vmin, 4.4rem)" }}>{result}</div>
      )}
      {result && tablet && result === tablet.me.name && (
        <div className="animate-slot-in font-extrabold" style={{ color: BRAND.orangeHi, fontSize: "clamp(1.6rem, 5vmin, 3rem)" }}>It's you!</div>
      )}
      {result && !prompt && (
        <>
          <Confetti />
          <div className="animate-slot-in text-center">
            <div className="font-bold uppercase mb-2" style={{ color: BRAND.amber, letterSpacing: "0.09em", fontSize: "clamp(0.8rem, 1.9vmin, 1.2rem)" }}>Picked</div>
            <div className="font-extrabold rounded-full px-[4vmin] py-[1.2vmin]" style={{ background: BRAND.amber, color: BRAND.navy, fontSize: "clamp(1.8rem, 6vmin, 4.4rem)" }}>{result}</div>
          </div>
        </>
      )}
      {pool.length > 0 && !tablet && (
        <BrandButton onClick={handleSpin} disabled={spinning} className={spinning ? "animate-pulse" : ""}>
          {spinning ? "Spinning…" : "Spin!"}
        </BrandButton>
      )}
      </div>
      </div>
      {items.length === 0 && <div className="text-sm text-muted-foreground uppercase tracking-widest">{useClass ? "Nobody has joined yet" : "No items configured"}</div>}
      {tabletClass && (
        <div className="flex items-center gap-3 text-sm">
          {useClass ? (
            <>
              <span className="text-muted-foreground">
                Class list: {classPool.length || classNames.length} of {classNames.length} still to pick
              </span>
              <Button variant="outline" size="sm" onClick={() => void loadClass()}>Refresh list</Button>
              {contentItems.length > 0 && <Button variant="ghost" size="sm" onClick={() => { setUseClass(false); setSpunItems(null); }}>Use the slide's list</Button>}
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => void loadClass()}>Spin the class list</Button>
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// QUESTION — Touch Screen 2
// ─────────────────────────────────────────────

function QuestionRendererTS2({ content, sessionId, slotId, screen = "screen2" }: {
  content: QuestionContent; sessionId?: string; slotId?: string; screen?: "screen1" | "screen2";
}) {
  const tablet = useTablet();
  const [answer, setAnswer] = useState<number | string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (answer === null || !sessionId || submitting) return;
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "question", data: { type: content.type, answer, questionId: content.id ?? "unknown", key: questionKey(content) } });
    setSubmitting(false);
    if (r !== "ok") { toast.error(sendMessage(r) ?? ""); return; }
    setSubmitted(true);
  };

  if (submitted) {
    // One learner per device: tell them now. (A shared room screen waits for the Host.)
    const checked = tablet ? checkAnswer(content as Checkable, answer) : null;
    if (checked)
      return (
        <AnswerFeedback right={checked.right} text={checked.text}>
          <div className="text-[clamp(0.8rem,2.4vmin,1.1rem)] text-muted-foreground uppercase tracking-widest">Wait for your tutor</div>
        </AnswerFeedback>
      );
    return <SubmittedState />;
  }

  // True / False
  if (content.type === "true_or_false") {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-8 pt-[max(9vmin,56px)] gap-[clamp(16px,3.6vmin,34px)] animate-slot-in">
        <ActivityTag kind="quiz">True or false</ActivityTag>
        <div className="font-extrabold text-center max-w-3xl leading-tight" style={{ fontSize: "clamp(1.4rem, 4.4vmin, 2.8rem)" }}>{(content as { text: string }).text || "True or False?"}</div>
        <TrueFalseButtons answer={answer} setAnswer={setAnswer} />
        <BrandButton onClick={handleSubmit} disabled={answer === null || submitting}>
          {submitting ? "Sending…" : "Send my answer"}
        </BrandButton>
      </div>
    );
  }

  // Multiple choice
  const opts = (content as { options?: string[] }).options ?? [];
  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-8 pt-[max(9vmin,56px)] gap-[clamp(14px,3vmin,30px)] animate-slot-in">
      <ActivityTag kind="quiz">Quiz</ActivityTag>
      <div className="font-extrabold text-center max-w-3xl leading-tight" style={{ fontSize: "clamp(1.4rem, 4.4vmin, 2.8rem)" }}>{(content as { text: string }).text || "Question"}</div>
      <OptionButtons options={opts} answer={answer} setAnswer={setAnswer} />
      <BrandButton onClick={handleSubmit} disabled={answer === null || submitting}>
        {submitting ? "Sending…" : "Send my answer"}
      </BrandButton>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUESTION — Host (live count → animated results)
// ─────────────────────────────────────────────

type ResponseRow = {
  id?: string;
  screen_role?: string;
  participant_id?: string | null;
  response_data: { answer: number | string; thoughts?: string[]; qIndex?: number; round?: string; key?: string };
};

/** Short stable tag for a piece of content, so answers to one activity are not mixed with another's. */
function contentKey(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Which single question an answer belongs to. From the words only: the Host and learner copies may differ in the rest. */
function questionKey(content: QuestionContent): string {
  const c = content as { type: string; text?: string };
  return contentKey(`question|${c.type}|${(c.text ?? "").trim()}`);
}

function QuestionRendererHost({ content, sessionId }: { content: QuestionContent; sessionId?: string }) {
  const key = questionKey(content);
  // What has been loaded is tagged with its question, so the next slide never
  // shows the last one's count or reveal.
  const [answers, setAnswers] = useState<{ key: string; rows: ResponseRow[] }>({ key, rows: [] });
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const rows = answers.key === key ? answers.rows : [];
  const revealed = revealedKey === key;
  const keyRef = useRef(key);
  keyRef.current = key;

  // Adds rows for the question on screen, each once (the load and the live feed overlap).
  const add = useCallback((incoming: ResponseRow[]) => {
    setAnswers(prev => {
      const have = prev.key === keyRef.current ? prev.rows : [];
      const ids = new Set(have.map(r => r.id));
      const fresh = incoming.filter(r => r.response_data?.key === keyRef.current && !ids.has(r.id));
      return { key: keyRef.current, rows: [...have, ...fresh] };
    });
  }, []);

  const load = useCallback(async () => {
    if (!sessionId) return;
    const { data } = await supabase.from("responses").select("id,response_data,screen_role,participant_id,created_at")
      .eq("session_id", sessionId).eq("response_type", "question").order("created_at");
    add((data ?? []) as unknown as ResponseRow[]);
  }, [sessionId, add]);

  useEffect(() => {
    if (!sessionId) return;
    setRevealedKey(null);
    void load();
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const respCh = supabase.channel(`qh-resp:${sessionId}:${key}`);
    respCh.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const row = payload.new as ResponseRow & { response_type: string };
        if (row.response_type === "question") add([row]);
      }).subscribe();
    return () => { window.clearInterval(poll); supabase.removeChannel(respCh); };
  }, [sessionId, key, load, add]);

  // Reveal is controlled here on the Host screen, or from the phone remote.
  const handleReveal = useCallback(async () => {
    if (!sessionId) return;
    const asked = keyRef.current;
    await load();
    sounds.questionReveal();
    setRevealedKey(asked);
  }, [sessionId, load]);

  const revealedRef = useRef(revealed);
  revealedRef.current = revealed;
  useEffect(() => {
    if (!sessionId) return;
    const revCh = supabase.channel(`qh-rev:${sessionId}`, { config: { broadcast: { self: true } } });
    revCh.on("broadcast", { event: "reveal" }, () => {
      if (!revealedRef.current) void handleReveal();
    }).subscribe();
    return () => { supabase.removeChannel(revCh); };
  }, [sessionId, handleReveal]);

  // True or false gets the big two-halves view (components/TrueFalseHost.tsx).
  if (content.type === "true_or_false") {
    const c = content as { text?: string; correct_tf?: boolean };
    return <TrueFalseHost text={c.text} correct={c.correct_tf} rows={rows} revealed={revealed} onReveal={() => void handleReveal()} />;
  }

  if (!revealed) {
    const text = (content as { text?: string }).text;
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center px-[7vw] pt-[12vh] pb-[8vh] gap-[4vh] animate-slot-in">
        <ActivityTag kind="quiz">Quiz · Live</ActivityTag>
        {text && <div className="font-extrabold text-center max-w-5xl leading-tight" style={{ fontSize: "clamp(1.6rem, 3.8vw, 3.8rem)", textWrap: "balance" }}>{text}</div>}
        <div className="flex items-center gap-[2vw]">
          <BlobMark bg={BRAND.orange} fg="#ffffff" size="clamp(5rem, 13vw, 11rem)" style={{ fontSize: "clamp(2.6rem, 6.4vw, 6rem)" }}>{rows.length}</BlobMark>
          <div className="font-bold text-muted-foreground" style={{ fontSize: "clamp(1rem, 2vw, 1.8rem)" }}>
            answer{rows.length === 1 ? "" : "s"} in
            <div className="flex gap-2 mt-2">
              <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: BRAND.orange }} />
              <span className="w-2.5 h-2.5 rounded-full animate-pulse [animation-delay:200ms]" style={{ background: BRAND.amber }} />
              <span className="w-2.5 h-2.5 rounded-full animate-pulse [animation-delay:400ms]" style={{ background: BRAND.blue }} />
            </div>
          </div>
        </div>
        <BrandButton onClick={handleReveal} disabled={rows.length === 0}>Reveal the answer</BrandButton>
      </div>
    );
  }

  // A single question is answered on Touch Screen 2 only.
  return <QuestionResults content={content} responses={rows} screens={["screen2"]} sessionId={sessionId} />;
}

const SCREEN_NAMES: Record<string, string> = { screen1: "Screen 1", screen2: "Screen 2" };

/**
 * The reveal. One card per touch screen saying whether that screen got it
 * right, rather than a bar chart of percentages: with two screens answering,
 * "50%" told the room nothing that "Screen 1 correct, Screen 2 incorrect" does not.
 */
function QuestionResults({ content, responses, screens = ["screen1", "screen2"], sessionId }: {
  content: QuestionContent; responses: ResponseRow[]; screens?: string[]; sessionId?: string;
}) {
  const c = content as { type: string; text?: string; options?: string[]; correct?: number; correct_tf?: boolean };
  const isTf = c.type === "true_or_false";
  const opts = c.options ?? [];
  // The same choices asked earlier in the lesson: shown faint under each bar.
  const before = useEarlierCounts(sessionId, isTf ? -1 : opts.length);
  const correct: number | string | null = isTf
    ? (typeof c.correct_tf === "boolean" ? (c.correct_tf ? "true" : "false") : null)
    : (typeof c.correct === "number" ? c.correct : null);
  const label = (a: number | string) =>
    isTf ? (a === "true" ? "True" : "False") : `${String.fromCharCode(65 + Number(a))}. ${opts[Number(a)] ?? ""}`;

  // A tablet class: one bar per answer, each learner counted once.
  if (responses.some(r => r.participant_id)) {
    const latest = latestPerLearner(responses.filter(r => r.participant_id));
    const choices: (number | string)[] = isTf ? ["true", "false"] : opts.map((_, i) => i);
    const count = (a: number | string) => latest.filter(r => String(r.response_data.answer) === String(a)).length;
    const most = Math.max(1, ...choices.map(count));
    const right = correct === null ? null : count(correct);
    const pctNow = (n: number) => (latest.length ? Math.round((n / latest.length) * 100) : 0);
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center px-[7vw] pt-[12vh] pb-44 gap-[3.6vh] animate-slot-in">
        <ActivityTag kind="quiz">Quiz · {latest.length} answered</ActivityTag>
        {c.text && <div className="w-full max-w-6xl font-extrabold leading-tight" style={{ fontSize: "clamp(1.5rem, 3.4vw, 3.4rem)", textWrap: "balance" }}>{c.text}</div>}
        <div className="w-full max-w-6xl grid gap-[2vh]">
          {choices.map((a, i) => {
            const n = count(a);
            const isRight = correct !== null && String(a) === String(correct);
            const tone = optionTone(i);
            const dim = correct !== null && !isRight;
            return (
              <div key={String(a)} className="grid items-center gap-[1.6vw]"
                style={{ gridTemplateColumns: "auto minmax(0, 0.9fr) minmax(0, 1fr) auto", fontSize: "clamp(1rem, 2vw, 2rem)", opacity: dim ? 0.55 : 1 }}>
                <BlobMark bg={isRight ? BRAND.right : tone.bg} fg={isRight ? BRAND.navy : tone.fg}>{isRight ? "✓" : isTf ? (a === "true" ? "✓" : "✕") : letter(i)}</BlobMark>
                <span className="font-bold leading-snug">{isTf ? label(a) : opts[i] ?? ""}</span>
                <div>
                  <div className="rounded-full overflow-hidden" style={{ height: "clamp(18px, 3.6vh, 42px)", background: BRAND.navy2 }}>
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${before ? pctNow(n) : (n / most) * 100}%`, background: isRight ? BRAND.right : tone.bg }} />
                  </div>
                  {before && typeof a === "number" && <BeforeBar pct={Math.round((before.counts[a] / before.total) * 100)} tone={isRight ? BRAND.right : tone.bg} />}
                </div>
                <span className="font-extrabold tabular-nums text-right" style={{ minWidth: before ? "4.2em" : "2em" }}>
                  {before && typeof a === "number"
                    ? <><span className="text-muted-foreground font-medium" style={{ fontSize: "0.7em" }}>{Math.round((before.counts[a] / before.total) * 100)}% → </span>{pctNow(n)}%</>
                    : n}
                </span>
              </div>
            );
          })}
        </div>
        {right !== null && latest.length > 0 && (
          <div className="font-extrabold rounded-full px-[2.4vw] py-[1vh]" style={{ background: BRAND.right, color: BRAND.navy, fontSize: "clamp(1.2rem, 2.6vw, 2.4rem)" }}>
            {Math.round((right / latest.length) * 100)}% got it right
          </div>
        )}
        {before && (
          <div className="font-semibold text-muted-foreground" style={{ fontSize: "clamp(0.9rem, 1.6vw, 1.4rem)" }}>
            Faint bars: the first time, at step {before.step} ({before.total} answered)
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center px-12 pt-[12vh] pb-44 gap-8 animate-slot-in">
      <ActivityTag kind="quiz">Quiz · Results</ActivityTag>
      {c.text && <div className="font-extrabold text-center max-w-5xl leading-tight" style={{ fontSize: "clamp(1.5rem, 3.4vw, 3.4rem)", textWrap: "balance" }}>{c.text}</div>}
      {correct !== null && (
        <div className="rounded-full px-8 py-3 text-xl md:text-3xl font-extrabold text-center" style={{ background: BRAND.right, color: BRAND.navy }}>
          ✓ {label(correct)}
        </div>
      )}
      <div className="flex flex-wrap justify-center gap-8">
        {screens.map((s, i) => {
          // The last answer a screen sent is the one that counts.
          const mine = responses.filter(r => r.screen_role === s);
          const given = mine.length ? mine[mine.length - 1].response_data.answer : null;
          const status = given === null ? "none" : correct === null ? "answered" : given === correct ? "right" : "wrong";
          const tone =
            status === "right" ? BRAND.right :
            status === "wrong" ? BRAND.orange :
            status === "answered" ? BRAND.blueHi : "var(--muted-foreground)";
          return (
            <div key={s} className="w-[min(40vw,28rem)] rounded-3xl border-4 p-8 text-center animate-slot-in"
              style={{ borderColor: tone, background: BRAND.navy2, animationDelay: `${i * 120}ms` }}>
              <div className="text-lg md:text-2xl uppercase tracking-[0.3em] font-bold text-muted-foreground">{SCREEN_NAMES[s] ?? s}</div>
              <div className="text-4xl md:text-6xl font-extrabold mt-3" style={{ color: tone }}>
                {status === "right" ? "✓ Correct" : status === "wrong" ? "✕ Incorrect" : status === "answered" ? "Answered" : "No answer"}
              </div>
              {given !== null && (
                <div className="text-lg md:text-2xl font-semibold mt-3 text-foreground">{label(given)}</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUESTION ROUND — several MC / T-F questions on one slot, host-advanced
// ─────────────────────────────────────────────

type RoundQ = {
  id?: string;
  type: "multiple_choice" | "true_or_false";
  text?: string;
  options?: string[];
  correct?: number;
  correct_tf?: boolean;
};

type RoundState = { index: number; revealed: boolean };

// Shared answer input (matches the single-question styling).
function QuestionInputUI({ question, answer, setAnswer }: {
  question: RoundQ; answer: number | string | null; setAnswer: (a: number | string) => void;
}) {
  if (question.type === "true_or_false") return <TrueFalseButtons answer={answer} setAnswer={setAnswer} />;
  return <OptionButtons options={question.options ?? []} answer={answer} setAnswer={setAnswer} />;
}

/**
 * True / False: two big tiles that fill the width, True always royal blue and
 * False always flame, on the room's touch screens and on tablets alike. (Not
 * green and red: those would say right and wrong before anyone has answered.)
 */
function TrueFalseButtons({ answer, setAnswer }: { answer: number | string | null; setAnswer: (a: number | string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-[clamp(10px,2.4vmin,22px)] w-full max-w-2xl">
      {(["true", "false"] as const).map((v, i) => (
        <AnswerButton key={v} index={i} big label={v === "true" ? "✓" : "✕"} onClick={() => setAnswer(v)}
          chosen={answer === v} faded={answer !== null && answer !== v}>
          {v === "true" ? "True" : "False"}
        </AnswerButton>
      ))}
    </div>
  );
}

/** Multiple-choice answers: one row per answer in its answer colour, the same on every screen. */
function OptionButtons({ options, answer, setAnswer }: { options: string[]; answer: number | string | null; setAnswer: (a: number | string) => void }) {
  return (
    <div className="flex flex-col w-full gap-[clamp(10px,1.8vmin,16px)] max-w-2xl">
      {options.map((opt, i) => (
        <AnswerButton key={i} index={i} onClick={() => setAnswer(i)} chosen={answer === i} faded={answer !== null && answer !== i}>
          {opt}
        </AnswerButton>
      ))}
    </div>
  );
}

function QuestionRoundRenderer({ content, screen, sessionId, slotId }: {
  content: { questions?: RoundQ[] };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const questions = (content.questions ?? []).filter(q => q && q.type);
  // Two rounds in one lesson both have a "question 1". Without this tag the
  // second round counted the first round's answers.
  const roundKey = contentKey(questions.map(q => q.text ?? "").join("|"));
  const [state, setState] = useState<RoundState>({ index: 0, revealed: false });
  const stateRef = useRef(state);
  const channelRef = useRef<RealtimeChannel | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase.channel(`qround:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "qround_state" }, ({ payload }: { payload: RoundState }) => {
      setState({ index: payload.index ?? 0, revealed: Boolean(payload.revealed) });
    });
    if (screen === "host") {
      ch.on("broadcast", { event: "qround_sync_request" }, coalesce(() => {
        ch.send({ type: "broadcast", event: "qround_state", payload: stateRef.current });
      }));
    }
    ch.subscribe(() => {
      if (screen !== "host")
        setTimeout(() => ch.send({ type: "broadcast", event: "qround_sync_request", payload: {} }), 200);
    });
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId, screen]);

  const broadcast = (next: RoundState) => {
    setState(next);
    channelRef.current?.send({ type: "broadcast", event: "qround_state", payload: next });
  };

  if (questions.length === 0) return <Waiting screen={screen} />;
  const current = questions[state.index];
  const isLast = state.index >= questions.length - 1;

  if (screen === "screen1" || screen === "screen2")
    return <QuestionRoundTS2 question={current} qIndex={state.index} total={questions.length}
      screen={screen} sessionId={sessionId} slotId={slotId} roundKey={roundKey} />;

  if (screen === "host")
    return <QuestionRoundHost question={current} qIndex={state.index} total={questions.length}
      revealed={state.revealed} isLast={isLast} sessionId={sessionId} roundKey={roundKey}
      onReveal={() => broadcast({ ...state, revealed: true })}
      onNext={() => broadcast({ index: Math.min(questions.length - 1, state.index + 1), revealed: false })} />;

  return <Waiting screen={screen} />;
}

function QuestionRoundTS2({ question, qIndex, total, screen, sessionId, slotId, roundKey }: {
  question: RoundQ; qIndex: number; total: number;
  screen: "screen1" | "screen2"; sessionId?: string; slotId?: string; roundKey: string;
}) {
  const tablet = useTablet();
  const [answer, setAnswer] = useState<number | string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reset whenever the host advances to a new question.
  useEffect(() => { setAnswer(null); setSubmitted(false); }, [qIndex]);

  const handleSubmit = async () => {
    if (answer === null || !sessionId || submitting) return;
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "question", data: { type: question.type, answer, questionId: question.id ?? `q${qIndex}`, qIndex, round: roundKey } });
    setSubmitting(false);
    if (r !== "ok") { toast.error(sendMessage(r) ?? ""); return; }
    setSubmitted(true);
  };

  if (!question) return <SubmittedState />;

  if (submitted) {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-10 gap-5 animate-slot-in">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)]">Answer recorded</div>
        <div className="text-4xl md:text-5xl font-extrabold text-glow text-center">Nice!</div>
        <div className="text-sm text-muted-foreground uppercase tracking-widest">Waiting for the next question…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-8 gap-7 animate-slot-in">
      <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--cyan)]">Question {qIndex + 1} of {total}</div>
      <div className="text-2xl md:text-3xl font-bold text-center max-w-lg">{question.text || "Question"}</div>
      <QuestionInputUI question={question} answer={answer} setAnswer={setAnswer} />
      <Button onClick={handleSubmit} disabled={answer === null || submitting}
        className="h-14 px-12 text-lg uppercase tracking-widest font-extrabold disabled:opacity-30">
        {submitting ? "Submitting…" : "Submit"}
      </Button>
    </div>
  );
}

function QuestionRoundHost({ question, qIndex, total, revealed, isLast, sessionId, roundKey, onReveal, onNext }: {
  question: RoundQ; qIndex: number; total: number; revealed: boolean; isLast: boolean;
  sessionId?: string; roundKey: string; onReveal: () => void; onNext: () => void;
}) {
  const [responses, setResponses] = useState<ResponseRow[]>([]);

  // Answers to this question, kept live. They are held here rather than
  // fetched when Reveal is pressed, because the reveal can also come from the
  // tutor's phone, and that path used to show empty results.
  useEffect(() => {
    if (!sessionId) return;
    setResponses([]);
    const forThis = (d: ResponseRow["response_data"] | null | undefined) =>
      d?.qIndex === qIndex && d?.round === roundKey;
    const add = (rows: ResponseRow[]) =>
      setResponses(prev => {
        const seen = new Set(prev.map(r => r.id));
        return [...prev, ...rows.filter(r => !r.id || !seen.has(r.id))];
      });
    const load = async () => {
      const { data } = await supabase.from("responses").select("id,response_data,screen_role,participant_id,created_at").order("created_at")
        .eq("session_id", sessionId).eq("response_type", "question").order("created_at");
      add(((data ?? []) as unknown as ResponseRow[]).filter(r => forThis(r.response_data)));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`qround-resp:${sessionId}:${roundKey}:${qIndex}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const row = payload.new as ResponseRow & { response_type: string };
        if (row.response_type === "question" && forThis(row.response_data)) add([row]);
      }).subscribe();
    return () => { window.clearInterval(poll); supabase.removeChannel(ch); };
  }, [sessionId, qIndex, roundKey]);

  // Chime on reveal wherever it was triggered from.
  const wasRevealed = useRef(revealed);
  useEffect(() => {
    if (revealed && !wasRevealed.current) sounds.questionReveal();
    wasRevealed.current = revealed;
  }, [revealed]);

  if (!question) return <Waiting screen="host" />;
  const count = responses.length;

  if (!revealed) {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center gap-8 pb-28 animate-slot-in">
        <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">Question {qIndex + 1} of {total} · Live</div>
        {question.text && <div className="text-2xl md:text-4xl font-bold text-center max-w-2xl">{question.text}</div>}
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1 text-center">Responses</div>
          <div className="text-8xl font-extrabold text-glow">{count}</div>
        </div>
        <Button onClick={onReveal} disabled={count === 0}
          className="h-16 px-12 text-xl uppercase tracking-widest font-extrabold disabled:opacity-30">
          Reveal Results
        </Button>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full">
      {/* A round of one question (Create's closing question) shows before and after; longer rounds have no earlier ask. */}
      <QuestionResults content={question as unknown as QuestionContent} responses={responses} sessionId={total === 1 ? sessionId : undefined} />
      {/* Sits above the slide bar at the bottom of the Host. */}
      <div className="absolute bottom-28 left-1/2 -translate-x-1/2">
        {isLast ? (
          <div className="text-sm uppercase tracking-[0.4em] text-[color:var(--success)]">End of round ✓</div>
        ) : (
          <Button onClick={onNext}
            className="h-16 px-12 text-xl uppercase tracking-widest font-extrabold">
            Next Question ▶
          </Button>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// RIGHT OR WRONG, ON A LEARNER'S OWN DEVICE
// A tablet or phone is one learner, so a question with a set answer tells them
// straight away. (Room touch screens are shared and wait for the Host's reveal.)
// ─────────────────────────────────────────────
type Checkable = { type: string; options?: string[]; correct?: number; correct_tf?: boolean };

/** Whether an answer is right and the right answer in words; null when the slide sets no answer. */
export function checkAnswer(q: Checkable, answer: number | string | null): { right: boolean; text: string } | null {
  if (q.type === "true_or_false") {
    if (typeof q.correct_tf !== "boolean") return null;
    return { right: String(answer) === String(q.correct_tf), text: q.correct_tf ? "True" : "False" };
  }
  if (typeof q.correct !== "number" || !q.options?.[q.correct]) return null;
  return { right: Number(answer) === q.correct, text: q.options[q.correct] };
}

/** "Correct" or "Not quite" with the answer. Fits a phone without scrolling. */
export function AnswerFeedback({ right, text, kicker, children }: { right: boolean; text: string; kicker?: string; children?: ReactNode }) {
  const tone = right ? BRAND.right : BRAND.orange;
  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center text-center gap-[3vmin] p-[5vmin] animate-slot-in" role="status">
      {right && <Burst fixed count={50} />}
      {kicker && <div className="text-[clamp(11px,2vmin,15px)] uppercase font-bold" style={{ color: BRAND.orangeHi, letterSpacing: "0.09em" }}>{kicker}</div>}
      <div className={right ? "fx-star" : "fx-shake"}>
      <BlobMark bg={tone} fg={right ? BRAND.navy : "#ffffff"} size="clamp(4.5rem,22vmin,9rem)" style={{ fontSize: "clamp(2.4rem,12vmin,5rem)" }}>
        {right ? "✓" : "?"}
      </BlobMark>
      </div>
      <div className="font-extrabold leading-tight text-[clamp(1.8rem,8vmin,4rem)]" style={{ color: right ? BRAND.right : BRAND.orangeHi }}>{right ? "Correct" : "Not quite"}</div>
      <div className="max-w-[90vmin] rounded-3xl px-[4vmin] py-[2.5vmin]" style={{ background: BRAND.cream, color: BRAND.navy }}>
        <div className="text-[clamp(11px,2vmin,15px)] uppercase font-bold" style={{ color: BRAND.orange, letterSpacing: "0.09em" }}>The answer</div>
        <div className="font-bold leading-snug text-[clamp(1.1rem,4.4vmin,2.2rem)] break-words">{text}</div>
      </div>
      {children}
    </div>
  );
}

const roundStoreKey = (sessionId: string | undefined, roundKey: string) => `qround:${sessionId ?? "x"}:${roundKey}`;
type RoundProgress = { i: number; score: number; marked: number };
function readRound(key: string): RoundProgress {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<RoundProgress> | null;
    if (v && typeof v.i === "number") return { i: v.i, score: v.score ?? 0, marked: v.marked ?? 0 };
  } catch { /* private mode: start again */ }
  return { i: 0, score: 0, marked: 0 };
}

/**
 * A question round on a learner's own tablet or phone: at their own pace, each
 * answer checked as they go, a score at the end. It does not wait for the Host
 * (the Host's round view still counts every answer, by question number), so a
 * round also works when the big screen is showing something else. Progress is
 * kept on the device, so a reload neither restarts it nor lets it be re-done.
 */
function TabletQuestionRound({ questions, sessionId, slotId, screen, roundKey }: {
  questions: RoundQ[]; sessionId?: string; slotId?: string; screen: "screen1" | "screen2"; roundKey: string;
}) {
  const tablet = useTablet();
  const storeKey = roundStoreKey(sessionId, roundKey);
  const [prog, setProg] = useState<RoundProgress>(() => readRound(storeKey));
  const [answer, setAnswer] = useState<number | string | null>(null);
  const [result, setResult] = useState<{ right: boolean; text: string } | null>(null);
  const afterResult = useRef<RoundProgress | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const total = questions.length;
  const question = questions[prog.i];

  const save = (next: RoundProgress) => {
    setProg(next);
    try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* fine */ }
  };
  const submit = async () => {
    if (answer === null || !question || !sessionId || submitting) return;
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "question", data: { type: question.type, answer, questionId: question.id ?? `q${prog.i}`, qIndex: prog.i, round: roundKey } });
    setSubmitting(false);
    if (r !== "ok") { toast.error(sendMessage(r) ?? ""); return; }
    const checked = checkAnswer(question, answer);
    const next = { i: prog.i + 1, score: prog.score + (checked?.right ? 1 : 0), marked: prog.marked + (checked ? 1 : 0) };
    setAnswer(null);
    if (checked) {
      // Count it now (a reload must not offer the question again), show it until Next.
      try { localStorage.setItem(storeKey, JSON.stringify(next)); } catch { /* fine */ }
      afterResult.current = next;
      setResult(checked);
    } else save(next);
  };

  if (result)
    return (
      <AnswerFeedback right={result.right} text={result.text} kicker={`Question ${prog.i + 1} of ${total}`}>
        <Button onClick={() => { setResult(null); if (afterResult.current) setProg(afterResult.current); }}
          className="h-14 px-12 text-lg uppercase tracking-widest font-extrabold">
          {prog.i + 1 >= total ? "See my score" : "Next question ▶"}
        </Button>
      </AnswerFeedback>
    );

  if (!question)
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center text-center gap-[3vmin] p-[5vmin] animate-slot-in" role="status">
        <div className="text-[clamp(11px,2vmin,15px)] uppercase tracking-[0.4em] text-[color:var(--success)]">All done</div>
        {prog.marked > 0 ? (
          <>
            <div className="font-extrabold text-glow leading-none text-[clamp(3rem,18vmin,8rem)] tabular-nums">{prog.score} <span className="text-[0.45em] text-muted-foreground">of {prog.marked}</span></div>
            <div className="font-bold text-[clamp(1.1rem,4vmin,2rem)]">{prog.score === prog.marked ? "Every one right!" : prog.score >= prog.marked / 2 ? "Good work." : "Now you know."}</div>
          </>
        ) : (
          <div className="font-extrabold text-glow text-[clamp(2rem,9vmin,4.5rem)]">Thank you!</div>
        )}
        <div className="text-[clamp(0.8rem,2.4vmin,1.1rem)] text-muted-foreground uppercase tracking-widest">Wait for your tutor</div>
      </div>
    );

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-[4vmin] gap-[3vmin] animate-slot-in">
      <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--cyan)]">Question {prog.i + 1} of {total}</div>
      <div className="font-bold text-center max-w-2xl leading-snug text-[clamp(1.2rem,4.6vmin,2.2rem)]">{question.text || "Question"}</div>
      <QuestionInputUI question={question} answer={answer} setAnswer={setAnswer} />
      <Button onClick={submit} disabled={answer === null || submitting}
        className="h-14 px-12 text-lg uppercase tracking-widest font-extrabold disabled:opacity-30">
        {submitting ? "Sending…" : "Check my answer"}
      </Button>
    </div>
  );
}

// ─────────────────────────────────────────────
// COUNTDOWN TIMER
// Auto-starts on all screens. Host has Pause/Reset controls.
// Uses baseSecsRef (fixed, never synced from state) to avoid compound-decrement speed bug.
// Side screens request a sync from host when they subscribe late.
// ─────────────────────────────────────────────

function CountdownTimerRenderer({ content, screen, sessionId }: {
  content: { label?: string; duration_secs: number };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string;
}) {
  const [secsLeft, setSecsLeft] = useState(content.duration_secs);
  const [running, setRunning] = useState(false);
  const [flashRed, setFlashRed] = useState(false);

  // baseSecsRef holds remaining seconds at the moment timer was last started/resumed.
  // It is NEVER synced from secsLeft — that was the compound-decrement speed bug.
  const baseSecsRef = useRef(content.duration_secs);
  const startedAtRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const doneRef = useRef(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => { runningRef.current = running; }, [running]);

  // Tick — only runs while running
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      if (startedAtRef.current === null) return;
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const remaining = Math.max(0, baseSecsRef.current - elapsed);
      setSecsLeft(remaining);
      if (remaining === 0 && !doneRef.current) {
        doneRef.current = true;
        setRunning(false);
        sounds.countdownEnd();
        setFlashRed(true);
        setTimeout(() => setFlashRed(false), 2500);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [running]);

  // Channel + auto-start
  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase.channel(`timer:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;

    ch.on("broadcast", { event: "timer_start" }, ({ payload }: { payload: { startedAt: number; baseSecs: number } }) => {
      doneRef.current = false;
      startedAtRef.current = payload.startedAt;
      baseSecsRef.current = payload.baseSecs;
      setSecsLeft(payload.baseSecs);
      setRunning(true);
    });

    ch.on("broadcast", { event: "timer_pause" }, ({ payload }: { payload: { secsLeft: number } }) => {
      startedAtRef.current = null;
      baseSecsRef.current = payload.secsLeft;
      setSecsLeft(payload.secsLeft);
      setRunning(false);
    });

    ch.on("broadcast", { event: "timer_reset" }, () => {
      const startedAt = Date.now();
      doneRef.current = false;
      startedAtRef.current = startedAt;
      baseSecsRef.current = content.duration_secs;
      setSecsLeft(content.duration_secs);
      setRunning(true);
    });

    if (screen === "host") {
      // Respond to sync requests from side screens that subscribed late
      ch.on("broadcast", { event: "timer_sync_request" }, coalesce(() => {
        if (!runningRef.current || !startedAtRef.current) return;
        channelRef.current?.send({
          type: "broadcast", event: "timer_sync",
          payload: { startedAt: startedAtRef.current, baseSecs: baseSecsRef.current },
        });
      }));
    } else {
      // Receive sync from host and start from correct position
      ch.on("broadcast", { event: "timer_sync" }, ({ payload }: { payload: { startedAt: number; baseSecs: number } }) => {
        if (!payload.startedAt || !payload.baseSecs) return;
        doneRef.current = false;
        startedAtRef.current = payload.startedAt;
        baseSecsRef.current = payload.baseSecs;
        const elapsed = Math.floor((Date.now() - payload.startedAt) / 1000);
        const remaining = Math.max(0, payload.baseSecs - elapsed);
        setSecsLeft(remaining > 0 ? remaining : 0);
        if (remaining > 0) setRunning(true);
      });
    }

    ch.subscribe(() => {
      if (screen === "host") {
        // Auto-start immediately
        const startedAt = Date.now();
        doneRef.current = false;
        startedAtRef.current = startedAt;
        baseSecsRef.current = content.duration_secs;
        setRunning(true);
        ch.send({ type: "broadcast", event: "timer_start", payload: { startedAt, baseSecs: content.duration_secs } });
      } else {
        // Request current state from host (it may already be running)
        setTimeout(() => {
          ch.send({ type: "broadcast", event: "timer_sync_request", payload: {} });
        }, 300);
      }
    });

    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId, content.duration_secs, screen]);

  const mins = Math.floor(secsLeft / 60);
  const secs = secsLeft % 60;
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const urgent = secsLeft > 0 && secsLeft <= 10;
  const done = secsLeft === 0 && doneRef.current;

  const handlePause = () => {
    if (!startedAtRef.current) return;
    const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
    const remaining = Math.max(0, baseSecsRef.current - elapsed);
    channelRef.current?.send({ type: "broadcast", event: "timer_pause", payload: { secsLeft: remaining } });
  };

  const handleResume = () => {
    const startedAt = Date.now();
    channelRef.current?.send({ type: "broadcast", event: "timer_start", payload: { startedAt, baseSecs: baseSecsRef.current } });
  };

  const handleReset = () => {
    channelRef.current?.send({ type: "broadcast", event: "timer_reset", payload: {} });
  };

  return (
    <TimerFace label={content.label} secsLeft={secsLeft} total={content.duration_secs} timeStr={timeStr}
      urgent={urgent} done={done} flash={flashRed}
      controls={screen === "host" ? { running, onPause: handlePause, onResume: handleResume, onReset: handleReset } : undefined} />
  );
}

/**
 * The brand face for both timers: on the Focus ground, the task beside an
 * amber ring that runs down as time goes (stacked on portrait screens).
 * The last ten seconds turn flame; at zero the ring is full flame and
 * "Time's up" shows.
 */
function TimerFace({ label, secsLeft, total, timeStr, urgent, done, flash, controls }: {
  label?: string; secsLeft: number; total: number; timeStr: string; urgent: boolean; done: boolean; flash: boolean;
  controls?: { running: boolean; onPause: () => void; onResume: () => void; onReset: () => void };
}) {
  const tone = done || urgent ? BRAND.orange : BRAND.amber;
  const C = 2 * Math.PI * 44;
  const left = total > 0 ? Math.max(0, Math.min(1, secsLeft / total)) : 0;
  const quiet = { tone: BRAND.navy3, fg: BRAND.ink };
  return (
    <div className="min-h-screen w-full bg-focus flex flex-col landscape:flex-row items-center justify-center gap-[5vmin] px-[7vw] py-[8vh] animate-slot-in">
      <ActivityTag kind="time">Timer</ActivityTag>
      {label && (
        <div className="max-w-[42rem] flex flex-col gap-[2vmin] text-center landscape:text-left">
          <div className="font-bold uppercase" style={{ color: BRAND.amber, letterSpacing: "0.09em", fontSize: "clamp(0.8rem, 1.9vmin, 1.2rem)" }}>Your task</div>
          <div className="font-extrabold leading-tight whitespace-pre-line" style={{ fontSize: "clamp(1.6rem, 5vmin, 3.8rem)", textWrap: "balance" }}>{label}</div>
        </div>
      )}
      <div className="flex flex-col items-center gap-[3vmin]">
        <div className="relative" style={{ width: "min(62vmin, 80vw)", aspectRatio: "1" }}>
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r="44" fill="none" stroke={BRAND.navy2} strokeWidth="7" />
            <circle cx="50" cy="50" r="44" fill="none" stroke={tone} strokeWidth="7" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={done ? 0 : C * (1 - left)} style={{ transition: "stroke-dashoffset 0.25s linear, stroke 0.5s" }} />
          </svg>
          <div className="absolute inset-0 grid place-items-center font-extrabold tabular-nums leading-none transition-colors duration-500"
            style={{ fontSize: "min(15vmin, 19vw)", color: done || urgent ? BRAND.orangeHi : BRAND.ink }} role="timer" aria-live="off">
            {timeStr}
          </div>
        </div>
        {done && (
          <div className="rounded-full font-extrabold animate-pulse px-[3vmin] py-[1vmin]" style={{ background: BRAND.orange, color: "#fff", fontSize: "clamp(1.2rem, 3.4vmin, 2.2rem)" }}>Time's up!</div>
        )}
        {controls && (
          <div className="flex gap-3">
            {controls.running ? (
              <BrandButton onClick={controls.onPause} tone={quiet.tone} fg={quiet.fg}>Pause</BrandButton>
            ) : !done ? (
              <BrandButton onClick={controls.onResume}>Resume</BrandButton>
            ) : null}
            <BrandButton onClick={controls.onReset} tone={quiet.tone} fg={quiet.fg}>Start again</BrandButton>
          </div>
        )}
      </div>
      {flash && <div className="fixed inset-0 pointer-events-none z-50 animate-pulse" style={{ background: "rgba(244,70,20,0.45)" }} />}
    </div>
  );
}

// ─────────────────────────────────────────────
// HOST TIMER — host-only local timer (no broadcast to side screens)
// Auto-starts when the slide loads.
// ─────────────────────────────────────────────

function HostTimerRenderer({ content }: {
  content: { label?: string; duration_secs: number };
}) {
  const [secsLeft, setSecsLeft] = useState(content.duration_secs);
  const [running, setRunning] = useState(false);
  const [flashRed, setFlashRed] = useState(false);
  const baseSecsRef = useRef(content.duration_secs);
  const startedAtRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  // Auto-start on mount
  useEffect(() => {
    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    baseSecsRef.current = content.duration_secs;
    setRunning(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      if (startedAtRef.current === null) return;
      const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
      const remaining = Math.max(0, baseSecsRef.current - elapsed);
      setSecsLeft(remaining);
      if (remaining === 0 && !doneRef.current) {
        doneRef.current = true;
        setRunning(false);
        sounds.countdownEnd();
        setFlashRed(true);
        setTimeout(() => setFlashRed(false), 2500);
      }
    }, 200);
    return () => clearInterval(interval);
  }, [running]);

  const mins = Math.floor(secsLeft / 60);
  const secs = secsLeft % 60;
  const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const urgent = secsLeft > 0 && secsLeft <= 10;
  const done = secsLeft === 0 && doneRef.current;

  const handlePause = () => {
    if (!startedAtRef.current) return;
    const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
    baseSecsRef.current = Math.max(0, baseSecsRef.current - elapsed);
    startedAtRef.current = null;
    setRunning(false);
  };

  const handleResume = () => {
    startedAtRef.current = Date.now();
    setRunning(true);
  };

  const handleReset = () => {
    doneRef.current = false;
    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    baseSecsRef.current = content.duration_secs;
    setSecsLeft(content.duration_secs);
    setRunning(true);
  };

  return (
    <TimerFace label={content.label} secsLeft={secsLeft} total={content.duration_secs} timeStr={timeStr}
      urgent={urgent} done={done} flash={flashRed}
      controls={{ running, onPause: handlePause, onResume: handleResume, onReset: handleReset }} />
  );
}

// ─────────────────────────────────────────────
// VOTING MODE — host shows live bar chart; TS1/TS2 show option buttons
// Stored in `responses` with response_type="voting", response_data={option:number}
// ─────────────────────────────────────────────


// Tags a vote's answers so a second vote in the same lesson starts from zero
// instead of inheriting the first one's totals.
function voteKey(question: string, options: string[]): string {
  return contentKey(`vote|${question}|${options.join("|")}`);
}

/**
 * How the class answered the same choices earlier in the lesson (EarlierAsk,
 * provided by the Host), one count per option. Null when there was no earlier
 * ask, or it has a different number of options. Loaded once: that step is over.
 */
function useEarlierCounts(sessionId: string | undefined, n: number): { counts: number[]; total: number; step: number } | null {
  const earlier = useContext(EarlierAskContext);
  const [res, setRes] = useState<{ counts: number[]; total: number; step: number } | null>(null);
  const c = earlier?.content;
  const options = Array.isArray(c?.options) ? (c!.options as unknown[]).filter((o): o is string => typeof o === "string") : [];
  const isVote = c?.type === "voting";
  const key = !c ? "" : isVote ? voteKey(String(c.question ?? ""), options) : questionKey(c as QuestionContent);
  useEffect(() => {
    setRes(null);
    if (!sessionId || !earlier || options.length !== n) return;
    let live = true;
    void (async () => {
      const { data } = await supabase.from("responses").select("response_data,participant_id,created_at" as "response_data")
        .eq("session_id", sessionId).eq("response_type", isVote ? "voting" : "question").order("created_at");
      if (!live || !data) return;
      const rows = (data as { response_data: { option?: number; answer?: number | string; key?: string }; participant_id?: string | null }[])
        .filter((r) => r.response_data?.key === key);
      const picks = latestPerLearner(rows).map((r) => Number(isVote ? r.response_data.option : r.response_data.answer));
      const counts = Array.from({ length: n }, (_, i) => picks.filter((p) => p === i).length);
      setRes({ counts, total: counts.reduce((a, b) => a + b, 0), step: earlier.step });
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, key, n]);
  return res && res.total > 0 ? res : null;
}

/** The thin "first time" bar under an option's bar, and its share. */
function BeforeBar({ pct, tone }: { pct: number; tone: string }) {
  return (
    <div className="mt-[0.6vh] rounded-full overflow-hidden" style={{ height: "clamp(6px, 1.1vh, 14px)", background: BRAND.navy2 }} title={`First time: ${pct}%`}>
      <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${pct}%`, background: tone, opacity: 0.45 }} />
    </div>
  );
}

function VotingRenderer({ content, screen, sessionId, slotId }: {
  content: { question: string; options: string[] };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const options = (content.options ?? []).filter((o) => typeof o === "string");
  if (screen === "host") return <VotingHost question={content.question} options={options} sessionId={sessionId} slotId={slotId} />;
  return <VotingInput question={content.question} options={options} screen={screen} sessionId={sessionId} slotId={slotId} />;
}

function VotingInput({ question, options, screen, sessionId, slotId }: {
  question: string; options: string[]; screen: "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const tablet = useTablet();
  const [picked, setPicked] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [personNum, setPersonNum] = useState(1);
  const [recorded, setRecorded] = useState(0);
  const [phase, setPhase] = useState<"input" | "confirm" | "done">("input");
  const wordy = options.some((o) => (o ?? "").length > 18);

  const submit = async (i: number) => {
    if (!sessionId || submitting || phase !== "input") return;
    setPicked(i);
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "voting", data: { option: i, key: voteKey(question, options) } });
    setSubmitting(false);
    if (r !== "ok") { setPicked(null); toast.error(sendMessage(r) ?? ""); return; }
    setRecorded(c => c + 1);
    setPhase("confirm");
  };

  const nextPerson = () => { setPicked(null); setPersonNum(n => n + 1); setPhase("input"); };

  if (phase === "done") {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center gap-6 p-10 animate-slot-in">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)]">All votes in</div>
        <div className="text-5xl md:text-7xl font-extrabold text-glow text-center">That's everyone!</div>
        <div className="text-xl text-muted-foreground">{recorded} {recorded === 1 ? "vote" : "votes"} recorded</div>
      </div>
    );
  }

  if (tablet && phase === "confirm")
    return <TabletThanks detail={picked !== null ? `You voted: ${options[picked]}` : undefined} onChange={() => { setPicked(null); setPhase("input"); }} />;

  if (phase === "confirm") {
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center gap-8 p-10 animate-slot-in">
        <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--success)]">Person {personNum} recorded</div>
        <div className="text-4xl md:text-5xl font-extrabold text-glow text-center">Thanks!</div>
        {picked !== null && (
          <div className="text-2xl text-muted-foreground">Voted: <span className="font-bold text-foreground">{options[picked]}</span></div>
        )}
        <div className="text-sm text-muted-foreground uppercase tracking-widest">{recorded} so far</div>
        <div className="flex flex-col sm:flex-row gap-4">
          <Button onClick={nextPerson} className="h-16 px-10 text-xl uppercase tracking-widest font-extrabold">Next Person →</Button>
          <Button onClick={() => setPhase("done")} variant="outline" className="h-16 px-10 text-xl uppercase tracking-widest font-extrabold border-2">That's Everyone ✓</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-8 pt-[max(9vmin,56px)] gap-[clamp(16px,3.4vmin,32px)] animate-slot-in">
      <ActivityTag kind="vote">{tablet ? "Vote" : `Vote · Person ${personNum}`}</ActivityTag>
      <div className="font-extrabold text-center max-w-3xl whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.4rem, 4.4vmin, 2.8rem)" }}>{question || "Cast your vote"}</div>
      {/* Short words (Red, Blue) are big tiles in two columns. Whole sentences
          (a lesson's real answers) get one column and room to wrap. */}
      <div className={`grid gap-[clamp(10px,2vmin,18px)] w-full max-w-3xl ${wordy ? "grid-cols-1" : options.length <= 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"}`}>
        {options.map((opt, i) => (
          <AnswerButton key={i} index={i} big={!wordy} onClick={() => submit(i)} disabled={submitting}
            chosen={picked === i} faded={picked !== null && picked !== i}>
            {opt || `Option ${letter(i)}`}
          </AnswerButton>
        ))}
      </div>
    </div>
  );
}

function VotingHost({ question, options, sessionId, slotId }: {
  question: string; options: string[]; sessionId?: string; slotId?: string;
}) {
  // Each vote remembers who sent it, so a tablet that votes again counts once.
  const [voteRows, setVotes] = useState<{ option: number; participant_id?: string | null }[]>([]);
  const votes = latestPerLearner(voteRows).map(v => v.option);
  const key = voteKey(question, options);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setVotes([]);
    const mine = (d: { option?: number; key?: string } | null | undefined, slot: string | null) =>
      slotId ? slot === slotId : d?.key === key;
    const load = async () => {
      const { data } = await supabase.from("responses").select("response_data,slot_id,participant_id,created_at" as "response_data,slot_id")
        .eq("session_id", sessionId).eq("response_type", "voting").order("created_at");
      if (cancelled || !data) return;
      setVotes((data as { response_data: unknown; slot_id: string | null; participant_id?: string | null }[])
        .filter(r => mine(r.response_data as { option?: number; key?: string }, r.slot_id))
        .map(r => ({ option: (r.response_data as { option?: number })?.option, participant_id: r.participant_id }))
        .filter((v): v is { option: number; participant_id: string | null | undefined } => typeof v.option === "number"));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`vote:${sessionId}:${key}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const r = payload.new as { response_type: string; response_data: { option?: number; key?: string }; slot_id: string | null; participant_id?: string | null };
        if (r.response_type !== "voting" || !mine(r.response_data, r.slot_id)) return;
        if (typeof r.response_data?.option === "number") setVotes(p => [...p, { option: r.response_data.option!, participant_id: r.participant_id }]);
      }).subscribe();
    return () => { window.clearInterval(poll); cancelled = true; supabase.removeChannel(ch); };
  }, [sessionId, slotId, key]);

  const counts = options.map((_, i) => votes.filter(v => v === i).length);
  const total = votes.length;
  const maxCount = Math.max(...counts, 1);
  // The same choices asked earlier: bars by share, with the first time faint underneath.
  const before = useEarlierCounts(sessionId, options.length);

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center px-[7vw] pb-[8vh] pt-[12vh] gap-[4vh] animate-slot-in">
      <ActivityTag kind="vote">Vote · Live</ActivityTag>
      <div className="w-full max-w-6xl font-extrabold leading-tight whitespace-pre-line" style={{ fontSize: "clamp(1.6rem, 3.6vw, 3.6rem)", textWrap: "balance" }}>
        {question || "Voting"}
      </div>
      <div className="w-full max-w-6xl grid gap-[2.2vh]">
        {options.map((opt, i) => {
          const c = counts[i];
          const pct = total > 0 ? Math.round((c / total) * 100) : 0;
          const w = before ? pct : (c / maxCount) * 100;
          const tone = optionTone(i);
          const was = before ? Math.round((before.counts[i] / before.total) * 100) : 0;
          return (
            <div key={i} className="grid items-center gap-[1.6vw]" style={{ gridTemplateColumns: "auto minmax(0, 0.9fr) minmax(0, 1fr) auto", fontSize: "clamp(1rem, 2vw, 2rem)" }}>
              <BlobMark bg={tone.bg} fg={tone.fg}>{letter(i)}</BlobMark>
              <span className="font-bold leading-snug">{opt || `Option ${letter(i)}`}</span>
              <div>
                <div className="rounded-full overflow-hidden" style={{ height: "clamp(18px, 3.4vh, 40px)", background: BRAND.navy2 }}>
                  <div className="h-full rounded-full transition-all duration-700 ease-out" style={{ width: `${w}%`, background: tone.bg }} />
                </div>
                {before && <BeforeBar pct={was} tone={tone.bg} />}
              </div>
              <span className="font-extrabold tabular-nums text-right" style={{ minWidth: "4.2em" }}>
                {before
                  ? <><span className="text-muted-foreground font-medium" style={{ fontSize: "0.7em" }}>{was}% → </span>{pct}%</>
                  : <>{c} <span className="text-muted-foreground font-medium" style={{ fontSize: "0.7em" }}>{pct}%</span></>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="font-semibold text-muted-foreground" style={{ fontSize: "clamp(0.9rem, 1.6vw, 1.4rem)" }}>
        {total} vote{total === 1 ? "" : "s"} so far{before && ` · faint bars: the first time, at step ${before.step} (${before.total} answered)`}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUIZ BUZZER MODE — TS1 = Team 1, TS2 = Team 2, Host shows scores + controls
// State synced via realtime broadcast on channel quiz:${sessionId}
// ─────────────────────────────────────────────

type QuizState = {
  buzzed: "team1" | "team2" | null;
  scores: { team1: number; team2: number };
  currentQuestion: number;
  /** In a tablet class: the learner who buzzed first. */
  by?: string | null;
};

/**
 * Replies to "*_sync_request" at most once every 500 ms, however many screens
 * ask: 40 tablets joining a channel at once would otherwise get 40 replies each.
 */
function useThrottledReply(send: () => void) {
  const last = useRef(0);
  const timer = useRef<number | null>(null);
  const sendRef = useRef(send);
  sendRef.current = send;
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return useCallback(() => {
    const wait = 500 - (Date.now() - last.current);
    if (wait <= 0) {
      last.current = Date.now();
      sendRef.current();
    } else if (!timer.current) {
      timer.current = window.setTimeout(() => {
        timer.current = null;
        last.current = Date.now();
        sendRef.current();
      }, wait);
    }
  }, []);
}

function QuizBuzzerRenderer({ content, screen, sessionId }: {
  content: { question?: string; questions?: string[]; team1_name?: string; team2_name?: string };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string;
}) {
  const tablet = useTablet();
  if (tablet) return <TabletBuzzer content={content} sessionId={sessionId} />;
  return <RoomBuzzer content={content} screen={screen} sessionId={sessionId} />;
}

function buzzQuestions(content: { question?: string; questions?: string[] }): string[] {
  return content.questions && content.questions.length > 0 ? content.questions : content.question ? [content.question] : [];
}

function RoomBuzzer({ content, screen, sessionId }: {
  content: { question?: string; questions?: string[]; team1_name?: string; team2_name?: string };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string;
}) {
  // In a tablet class the two sides are the Blue and Red teams.
  const tabletClass = useHostClass().mode === "tablet";
  const team1Name = tabletClass ? TEAM.blue.name : content.team1_name?.trim() || "Team 1";
  const team2Name = tabletClass ? TEAM.red.name : content.team2_name?.trim() || "Team 2";
  const colourOf = (t: "team1" | "team2") =>
    tabletClass ? (t === "team1" ? TEAM.blue.colour : TEAM.red.colour) : t === "team1" ? "var(--cyan)" : "var(--orange)";
  const questions = buzzQuestions(content);
  const [state, setState] = useState<QuizState>({ buzzed: null, scores: { team1: 0, team2: 0 }, currentQuestion: 0, by: null });
  const stateRef = useRef(state);
  const channelRef = useRef<RealtimeChannel | null>(null);
  useEffect(() => { stateRef.current = state; }, [state]);
  const replyState = useThrottledReply(() =>
    channelRef.current?.send({ type: "broadcast", event: "quiz_state", payload: stateRef.current }));

  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase.channel(`quiz:${sessionId}`, { config: { broadcast: { self: true } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "quiz_state" }, ({ payload }: { payload: QuizState }) => {
      const next = { ...payload, buzzed: payload.buzzed ?? null, scores: payload.scores ?? { team1: 0, team2: 0 }, currentQuestion: payload.currentQuestion ?? 0, by: payload.by ?? null };
      stateRef.current = next;
      setState(next);
    });
    if (screen === "host") {
      ch.on("broadcast", { event: "quiz_sync_request" }, () => replyState());
      // Tablets only say "I buzzed". The Host alone decides who was first and
      // tells everyone, so forty tablets can never disagree about the winner.
      ch.on("broadcast", { event: "buzz" }, ({ payload }) => {
        const p = (payload ?? {}) as { team?: string; name?: string; q?: number };
        const cur = stateRef.current;
        const team = p.team === "blue" ? "team1" : p.team === "red" ? "team2" : null;
        if (!team || cur.buzzed || p.q !== cur.currentQuestion) return;
        const next: QuizState = { ...cur, buzzed: team, by: String(p.name ?? "").slice(0, 40) || null };
        stateRef.current = next; // a second buzz in the same moment now loses
        setState(next);
        ch.send({ type: "broadcast", event: "quiz_state", payload: next });
        sounds.questionReveal();
      });
    }
    ch.subscribe(() => {
      if (screen !== "host") {
        setTimeout(() => ch.send({ type: "broadcast", event: "quiz_sync_request", payload: {} }), 200);
      }
    });
    return () => { supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId, screen]);

  const broadcast = (next: QuizState) => {
    setState(next);
    channelRef.current?.send({ type: "broadcast", event: "quiz_state", payload: next });
  };

  const buzz = (team: "team1" | "team2") => {
    if (state.buzzed) return;
    const next = { ...state, buzzed: team, by: null };
    broadcast(next);
    sounds.questionReveal();
  };

  const currentQ = questions[state.currentQuestion] ?? "";
  const qLabel = questions.length > 1 ? `Question ${state.currentQuestion + 1} / ${questions.length}` : "Quiz";

  // ── TS1 / TS2: massive buzz button
  if (screen === "screen1" || screen === "screen2") {
    const team = screen === "screen1" ? "team1" : "team2";
    const name = team === "team1" ? team1Name : team2Name;
    const color = colourOf(team);
    const isMe = state.buzzed === team;
    const other = state.buzzed && !isMe;
    return (
      <div className="min-h-screen w-full bg-stage flex flex-col p-6 gap-4 animate-slot-in">
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.4em] text-muted-foreground">{qLabel}</div>
          <div className="text-3xl md:text-5xl font-extrabold mt-1" style={{ color }}>{name}</div>
        </div>
        {currentQ && (
          <div className="text-xl md:text-2xl font-bold text-center px-4">{currentQ}</div>
        )}
        <button
          onClick={() => buzz(team)}
          disabled={Boolean(state.buzzed)}
          className="flex-1 rounded-[3rem] border-[6px] font-black uppercase tracking-[0.4em] text-6xl md:text-8xl transition-all active:scale-[0.97] disabled:opacity-30"
          style={{
            borderColor: color,
            background: isMe ? color : `color-mix(in oklab, ${color} 15%, transparent)`,
            color: isMe ? "#000" : color,
          }}
        >
          {isMe ? "✓ Buzzed!" : other ? "Locked" : "BUZZ"}
        </button>
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl border-2 border-[color:var(--cyan)]/40 p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{team1Name}</div>
            <div className="text-3xl font-extrabold text-[color:var(--cyan)] tabular-nums">{state.scores.team1}</div>
          </div>
          <div className="rounded-xl border-2 border-[color:var(--orange)]/40 p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{team2Name}</div>
            <div className="text-3xl font-extrabold text-[color:var(--orange)] tabular-nums">{state.scores.team2}</div>
          </div>
        </div>
      </div>
    );
  }

  // ── Host view: question, scores, controls
  const resetBuzz = () => broadcast({ ...state, buzzed: null, by: null });
  const award = (team: "team1" | "team2", n: number) => {
    const scores = { ...state.scores, [team]: Math.max(0, state.scores[team] + n) };
    broadcast({ ...state, scores, buzzed: null, by: null });
  };
  const resetScores = () => broadcast({ ...state, buzzed: null, by: null, scores: { team1: 0, team2: 0 } });
  const goQuestion = (delta: number) => {
    const next = Math.max(0, Math.min(questions.length - 1, state.currentQuestion + delta));
    broadcast({ ...state, currentQuestion: next, buzzed: null, by: null });
  };

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-10 gap-8 animate-slot-in">
      <div className="text-xs uppercase tracking-[0.4em] text-[color:var(--cyan)]">{qLabel}</div>
      {currentQ && (
        <div className="text-3xl md:text-5xl font-bold text-center max-w-4xl">{currentQ}</div>
      )}
      <div className="grid grid-cols-2 gap-8 w-full max-w-4xl">
        {(["team1", "team2"] as const).map((t) => {
          const isBuzzed = state.buzzed === t;
          const color = colourOf(t);
          const name = t === "team1" ? team1Name : team2Name;
          return (
            <div key={t}
              className={`rounded-3xl border-4 p-6 flex flex-col items-center gap-3 transition-all ${isBuzzed ? "scale-105 shadow-[0_0_60px_color-mix(in_oklab,var(--cyan)_40%,transparent)]" : ""}`}
              style={{ borderColor: color, background: isBuzzed ? `color-mix(in oklab, ${color} 25%, transparent)` : "transparent" }}>
              <div className="text-sm uppercase tracking-[0.3em]" style={{ color }}>{name}</div>
              <div className="text-8xl font-black tabular-nums" style={{ color }}>{state.scores[t]}</div>
              {isBuzzed && <div className="text-2xl font-extrabold uppercase tracking-widest animate-pulse" style={{ color }}>BUZZED IN!</div>}
              {isBuzzed && state.by && <div className="text-3xl font-extrabold">{state.by}</div>}
              <div className="flex gap-2 mt-2">
                <Button onClick={() => award(t, 1)} className="h-10 px-4 text-sm font-bold">+1</Button>
                <Button onClick={() => award(t, 5)} variant="outline" className="h-10 px-4 text-sm font-bold">+5</Button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 justify-center">
        <Button onClick={resetBuzz} disabled={!state.buzzed} variant="outline"
          className="h-12 px-6 text-sm uppercase tracking-widest font-bold">
          Reset Buzzers
        </Button>
        {questions.length > 1 && (
          <>
            <Button onClick={() => goQuestion(-1)} disabled={state.currentQuestion === 0} variant="outline"
              className="h-12 px-6 text-sm uppercase tracking-widest font-bold">
              ← Prev Question
            </Button>
            <Button onClick={() => goQuestion(1)} disabled={state.currentQuestion >= questions.length - 1}
              className="h-12 px-6 text-sm uppercase tracking-widest font-bold">
              Next Question →
            </Button>
          </>
        )}
        <Button onClick={resetScores} variant="outline"
          className="h-12 px-6 text-sm uppercase tracking-widest font-bold border-destructive/40 text-destructive hover:bg-destructive/10">
          Reset Scores
        </Button>
      </div>
    </div>
  );
}

/**
 * The buzzer on a learner's own tablet: Blue v Red, the team fixed at join.
 * The tablet only sends "buzz" (with its team, name and the question number);
 * the Host decides who was first and sends the result to everyone.
 */
function TabletBuzzer({ content, sessionId }: {
  content: { question?: string; questions?: string[] };
  sessionId?: string;
}) {
  const tablet = useTablet()!;
  const questions = buzzQuestions(content);
  const mine = tablet.me.team === "blue" ? "team1" : "team2";
  const colour = TEAM[tablet.me.team].colour;
  const [state, setState] = useState<QuizState>({ buzzed: null, scores: { team1: 0, team2: 0 }, currentQuestion: 0, by: null });
  const [pressedQ, setPressedQ] = useState<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase.channel(`quiz:${sessionId}`, { config: { broadcast: { self: false } } });
    channelRef.current = ch;
    ch.on("broadcast", { event: "quiz_state" }, ({ payload }: { payload: QuizState }) => {
      setState({ buzzed: payload.buzzed ?? null, scores: payload.scores ?? { team1: 0, team2: 0 }, currentQuestion: payload.currentQuestion ?? 0, by: payload.by ?? null });
    });
    let t: number | undefined;
    ch.subscribe((status) => {
      // Spread forty tablets' "what's the score?" over a second and a half.
      if (status === "SUBSCRIBED")
        t = window.setTimeout(() => ch.send({ type: "broadcast", event: "quiz_sync_request", payload: {} }), 200 + Math.random() * 1500);
    });
    return () => { window.clearTimeout(t); supabase.removeChannel(ch); channelRef.current = null; };
  }, [sessionId]);

  const q = state.currentQuestion;
  const pressed = pressedQ === q;
  const press = () => {
    if (state.buzzed || pressed || tablet.inputPaused) return;
    setPressedQ(q);
    channelRef.current?.send({ type: "broadcast", event: "buzz", payload: { team: tablet.me.team, name: tablet.me.name, q } });
  };

  const other = mine === "team1" ? "red" : "blue";
  const status = state.buzzed
    ? state.buzzed === mine
      ? state.by === tablet.me.name
        ? "You buzzed first!"
        : `${state.by ?? "Your team"} buzzed first for the ${TEAM[tablet.me.team].name}`
      : `The ${TEAM[other].name} buzzed first`
    : pressed
      ? "Buzzed. Waiting…"
      : "";
  const won = state.buzzed === mine;

  return (
    <div className="h-screen w-full bg-stage flex flex-col p-[2.5vmin] gap-[2vmin] overflow-hidden">
      <div className="text-center shrink-0">
        <div className="text-[clamp(11px,1.8vmin,15px)] uppercase tracking-[0.4em] text-muted-foreground">
          {questions.length > 1 ? `Question ${q + 1} of ${questions.length}` : "Quiz"}
        </div>
        {questions[q] && <div className="text-[clamp(18px,3.6vmin,36px)] font-bold mt-1 leading-snug line-clamp-3">{questions[q]}</div>}
      </div>
      <button
        type="button"
        onClick={press}
        disabled={Boolean(state.buzzed) || pressed || tablet.inputPaused}
        className="flex-1 min-h-0 rounded-[6vmin] border-[1vmin] font-black uppercase tracking-[0.3em] text-[clamp(40px,13vmin,140px)] transition-transform active:scale-[0.97] disabled:opacity-60"
        style={{
          borderColor: colour,
          background: won || pressed ? colour : `color-mix(in oklab, ${colour} 22%, #0b1020)`,
          color: won || pressed ? "#fff" : colour,
        }}
      >
        {state.buzzed ? (won ? "✓" : "Locked") : pressed ? "✓" : "Buzz"}
      </button>
      <div className="shrink-0 text-center min-h-[1.5em] text-[clamp(16px,3vmin,28px)] font-extrabold">{status}</div>
      <div className="shrink-0 grid grid-cols-2 gap-[2vmin] text-center">
        {(["team1", "team2"] as const).map((t) => {
          const team = t === "team1" ? TEAM.blue : TEAM.red;
          return (
            <div key={t} className="rounded-2xl border-2 py-[1.2vmin] bg-[#0b1020]" style={{ borderColor: team.colour }}>
              <div className="text-[clamp(10px,1.6vmin,14px)] uppercase tracking-widest text-muted-foreground">{team.name}</div>
              <div className="text-[clamp(24px,5vmin,48px)] font-extrabold tabular-nums" style={{ color: team.colour }}>{state.scores[t]}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// WORD CLOUD — students type words on side screens, host shows the cloud.
// Stored in `responses` with response_type="word_cloud",
// response_data={word:string}.
// ─────────────────────────────────────────────


// The cloud's words take the brand's colours that read on midnight.
const CLOUD_COLORS = [BRAND.ink, BRAND.amber, BRAND.magentaHi, BRAND.blueHi, BRAND.orangeHi];

function WordCloudRenderer({ content, screen, sessionId, slotId }: {
  content: { title?: string; prompt?: string; max_words?: number };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  if (screen === "host") return <WordCloudHost content={content} sessionId={sessionId} slotId={slotId} />;
  return <WordCloudInput content={content} screen={screen} sessionId={sessionId} slotId={slotId} />;
}

function WordCloudInput({ content, screen, sessionId, slotId }: {
  content: { title?: string; prompt?: string; max_words?: number };
  screen: "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const tablet = useTablet();
  const [word, setWord] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // No limit on how many words a screen can send: a whole table shares one
  // touch screen, so a cap of three meant most learners never got a turn.
  const submit = async () => {
    const w = word.trim();
    if (!w || !sessionId || submitting) return;
    if (w.length > 40) { setError("Too long — 40 characters max."); return; }
    const p = checkProfanity(w);
    if (!p.ok) { setError(PROFANITY_MESSAGE); return; }
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "word_cloud", data: { word: w, key: cloudKey(content) } });
    if (r !== "ok") { setSubmitting(false); setError(sendMessage(r)); return; }
    setSubmitted((s) => [...s, w]);
    setWord("");
    setError(null);
    setSubmitting(false);
    inputRef.current?.focus();
  };

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-6 pt-[max(9vmin,56px)] gap-[clamp(14px,3vmin,26px)] animate-slot-in">
      <ActivityTag kind="ideas">Word cloud</ActivityTag>
      {content.title && <div className="font-extrabold text-center max-w-2xl leading-tight" style={{ fontSize: "clamp(1.6rem, 5vmin, 3rem)" }}>{content.title}</div>}
      <div className="text-center max-w-2xl whitespace-pre-line text-muted-foreground font-semibold" style={{ fontSize: "clamp(1.1rem, 3vmin, 1.6rem)" }}>{content.prompt || "Type a word"}</div>

      <input
        ref={inputRef}
        autoFocus
        value={word}
        onChange={(e) => { setWord(e.target.value); setError(null); }}
        onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        maxLength={40}
        placeholder="Your word…"
        className="w-full max-w-lg h-20 text-3xl text-center outline-none rounded-full px-6 border-4 transition-colors"
        style={{ background: BRAND.navy2, borderColor: word.trim() ? BRAND.magenta : BRAND.navy3 }}
      />
      {error && <div className="font-semibold" style={{ color: BRAND.orangeHi }}>{error}</div>}
      <BrandButton onClick={submit} disabled={!word.trim() || submitting || (!!tablet && submitted.length >= 3)}>Send</BrandButton>
      <div className="text-sm font-semibold text-muted-foreground">
        {tablet
          ? submitted.length === 0
            ? "Up to 3 words. Send one at a time."
            : `${submitted.length} of 3 sent${submitted.length >= 3 ? ". Well done!" : ""}`
          : submitted.length === 0
            ? "Send as many words as you like"
            : `${submitted.length} sent — keep going!`}
      </div>

      {submitted.length > 0 && (
        <div className="flex flex-wrap gap-2 justify-center max-w-xl mt-2">
          {submitted.slice(-12).map((w, i) => (
            <span key={i} className="px-3 py-1.5 rounded-full text-sm font-bold" style={{ background: BRAND.magenta, color: "#fff" }}>{w}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function cloudKey(content: { title?: string; prompt?: string; cloud_key?: string }): string {
  // Host stamps a shared cloud_key so all three screens agree even when their
  // titles/prompts differ.
  if (content.cloud_key) return `cloud|${content.cloud_key}`;
  // The Host copy often has only a title while the touch screens have title and
  // prompt, so key on one field that both copies share.
  return contentKey(`cloud|${(content.title || content.prompt || "").trim()}`);
}

type CloudWord = { word: string; count: number };
type PlacedWord = CloudWord & { x: number; y: number; size: number; color: string };

/**
 * Packs words into a cloud: the most-sent word largest and in the middle, the
 * rest spiralling outwards into whatever space is free. If they do not all fit
 * the whole cloud is shrunk a step and packed again.
 */
function layoutCloud(words: CloudWord[], w: number, h: number, fontFamily: string): PlacedWord[] {
  if (w < 50 || h < 50 || words.length === 0) return [];
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) return [];
  const maxCount = Math.max(...words.map(x => x.count));
  const biggest = Math.min(h * 0.3, w * 0.16);

  for (let shrink = 1; shrink > 0.2; shrink *= 0.85) {
    const boxes: { l: number; t: number; r: number; b: number }[] = [];
    const out: PlacedWord[] = [];
    let failed = false;

    for (let i = 0; i < words.length && !failed; i++) {
      const item = words[i];
      // With every word sent once there is no "biggest", so use a middling size.
      const weight = maxCount === 1 ? 0.45 : 0.22 + 0.78 * (item.count / maxCount);
      let size = Math.max(14, biggest * weight * shrink);
      measure.font = `800 ${size}px ${fontFamily}`;
      let tw = measure.measureText(item.word).width;
      if (tw > w * 0.9) { size *= (w * 0.9) / tw; tw = w * 0.9; }
      const bw = tw + 18, bh = size * 1.08 + 8;
      // Each word starts its spiral at its own angle so the cloud is not lopsided.
      const start = (parseInt(contentKey(item.word), 36) % 360) * (Math.PI / 180);

      let spot: { x: number; y: number } | null = null;
      for (let step = 0; step < 2400; step++) {
        const a = start + step * 0.22;
        const rad = step * 0.55;
        const x = w / 2 + rad * Math.cos(a) * (w / h);
        const y = h / 2 + rad * Math.sin(a);
        const box = { l: x - bw / 2, t: y - bh / 2, r: x + bw / 2, b: y + bh / 2 };
        if (box.l < 0 || box.t < 0 || box.r > w || box.b > h) continue;
        if (boxes.some(o => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t)) continue;
        boxes.push(box);
        spot = { x, y };
        break;
      }
      if (!spot) { failed = true; break; }
      out.push({ ...item, ...spot, size, color: CLOUD_COLORS[parseInt(contentKey(item.word), 36) % CLOUD_COLORS.length] });
    }
    if (!failed) return out;
  }
  return [];
}

/** Hides answers from the big screen (the tutor's Hide). Recorded for the tutor's misuse list. */
async function hideResponses(ids: string[]) {
  for (const id of ids) {
    const { error } = await supabase.rpc("hide_response" as never, { p_id: id, p_hidden: true } as never);
    if (error) { toast.error("Could not hide that. Are you signed in as this lesson's tutor?"); return false; }
  }
  return true;
}

/**
 * How many answers the big screen shows at once. With a class of 30+ tablets,
 * 30 drawings or notes on a wall is unreadable, so the tutor chooses.
 *
 * It is never "the latest few": the fastest learners would be on the wall every
 * time and the slowest would never be seen. Instead:
 *  - reveal: the screen starts empty and the tutor reveals answers one at a
 *    time (or three), each picked at random from those not yet shown, so the
 *    order of arrival does not matter and nobody has to race;
 *  - pages / one: the answers are shuffled once (a new arrival lands at a random
 *    place), then shown a few or one at a time;
 *  - all: everything, in the order it arrived.
 */
type ShowMode = "reveal" | "pages" | "one" | "all";
const SHOW_LABEL: Record<ShowMode, string> = { reveal: "Reveal one by one", pages: "A few at a time", one: "One at a time", all: "All" };

type Reveal = { shown: number; left: number; next: (n: number) => void; reset: () => void };

function ShowControls({ modes, mode, setMode, page, pages, setPage, total, reveal }: {
  modes: ShowMode[]; mode: ShowMode; setMode: (m: ShowMode) => void;
  page: number; pages: number; setPage: (p: number) => void; total: number; reveal?: Reveal;
}) {
  const paged = mode === "pages" || mode === "one";
  const btn = "rounded-full border border-border px-3 py-1.5 disabled:opacity-30 bg-card/60";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 shrink-0 text-sm">
      <div className="flex rounded-full border border-border overflow-hidden">
        {modes.map(m => (
          <button key={m} type="button" onClick={() => { setMode(m); setPage(0); }}
            className={`px-3 py-1.5 font-semibold ${mode === m ? "" : "bg-card/60"}`}
            style={mode === m ? { background: BRAND.amber, color: BRAND.navy } : undefined}>{SHOW_LABEL[m]}</button>
        ))}
      </div>
      {mode === "reveal" && reveal && (
        <div className="flex items-center gap-2">
          <button type="button" className={`${btn} font-bold`} style={{ background: BRAND.amber, color: BRAND.navy }} disabled={reveal.left <= 0} onClick={() => reveal.next(1)}>Reveal next</button>
          <button type="button" className={btn} disabled={reveal.left <= 0} onClick={() => reveal.next(3)}>Reveal 3</button>
          <button type="button" className={btn} disabled={reveal.shown <= 0} onClick={reveal.reset}>Start again</button>
          <span className="tabular-nums text-muted-foreground">{reveal.shown} shown · {reveal.left} still to come</span>
        </div>
      )}
      {paged && pages > 1 && (
        <div className="flex items-center gap-2">
          <button type="button" className={btn} disabled={page <= 0} onClick={() => setPage(page - 1)}>← Back</button>
          <span className="tabular-nums text-muted-foreground">{mode === "one" ? `${page + 1} of ${total}` : `Page ${page + 1} of ${pages}`}</span>
          <button type="button" className={btn} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}

/** Which of `items` to show for a mode (pages, one, all). `per` is the page size. Reveal is handled by useReveal. */
function showSlice<T>(items: T[], mode: ShowMode, page: number, per: number): { shown: T[]; pages: number; page: number } {
  if (mode === "all" || mode === "reveal") return { shown: items, pages: 1, page: 0 };
  const size = mode === "one" ? 1 : per;
  const pages = Math.max(1, Math.ceil(items.length / size));
  const p = Math.min(page, pages - 1);
  return { shown: items.slice(p * size, p * size + size), pages, page: p };
}

/** The same answers in a random order that stays put; a new arrival lands at a random place, not at the end. */
function useShuffled<T extends { id: string }>(items: T[]): T[] {
  const keys = useRef(new Map<string, number>());
  return useMemo(() => {
    for (const i of items) if (!keys.current.has(i.id)) keys.current.set(i.id, Math.random());
    return [...items].sort((a, b) => keys.current.get(a.id)! - keys.current.get(b.id)!);
  }, [items]);
}

/** Answers the tutor has revealed so far, in the order revealed. Each pick is random among those not yet shown. */
function useReveal<T extends { id: string }>(items: T[], onReveal?: (ids: string[]) => void) {
  const [order, setOrder] = useState<string[]>([]);
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items]);
  const revealed = order.map(id => byId.get(id)).filter((x): x is T => !!x);
  const left = items.filter(i => !order.includes(i.id)).length;
  const next = (n: number) => {
    const pool = items.filter(i => !order.includes(i.id));
    const pick: string[] = [];
    for (let k = 0; k < n && pool.length; k++) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    if (!pick.length) return;
    setOrder(o => [...o, ...pick]);
    onReveal?.(pick);
  };
  const reveal: Reveal = { shown: revealed.length, left, next, reset: () => setOrder([]) };
  return { revealed, reveal };
}

function WordCloudHost({ content, sessionId, slotId }: {
  content: { title?: string; prompt?: string };
  sessionId?: string; slotId?: string;
}) {
  // Each word keeps its answer id so the tutor can hide it from the big screen.
  const [wordRows, setWords] = useState<{ id: string; word: string }[]>([]);
  // Which cloud has been revealed (by its key), so the next cloud starts hidden again.
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const words = useMemo(() => wordRows.map(w => w.word), [wordRows]);
  const key = cloudKey(content);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setWords([]);
    // Without a slot id, the key keeps two word clouds in one lesson apart.
    const mine = (d: { word?: string; key?: string } | null | undefined, slot: string | null) =>
      slotId ? slot === slotId : d?.key === key;
    const load = async () => {
      const { data } = await supabase.from("responses").select("id,response_data,slot_id,hidden" as "id,response_data,slot_id")
        .eq("session_id", sessionId).eq("response_type", "word_cloud").order("created_at");
      if (cancelled || !data) return;
      setWords((data as { id: string; response_data: unknown; slot_id: string | null; hidden?: boolean }[])
        .filter(r => !r.hidden && mine(r.response_data as { word?: string; key?: string }, r.slot_id))
        .map(r => ({ id: r.id, word: String((r.response_data as { word?: string })?.word ?? "").trim() }))
        .filter(r => r.word));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`cloud:${sessionId}:${key}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const r = payload.new as { id: string; response_type: string; response_data: { word?: string; key?: string }; slot_id: string | null };
        if (r.response_type !== "word_cloud" || !mine(r.response_data, r.slot_id)) return;
        const w = String(r.response_data?.word ?? "").trim();
        if (w) setWords(p => (p.some(x => x.id === r.id) ? p : [...p, { id: r.id, word: w }]));
      }).subscribe();
    return () => { window.clearInterval(poll); cancelled = true; supabase.removeChannel(ch); };
  }, [sessionId, slotId, key]);

  // Count each word, ignoring capitals. Biggest first; ties keep arrival order.
  const freq = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of words) {
      const k = w.toLowerCase();
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return Array.from(m.entries())
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count);
  }, [words]);

  const boxRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Word widths are measured in the page font, so pack again once it has
  // loaded: measuring in the fallback font left words overlapping.
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => { if (live) setFontsReady(true); });
    return () => { live = false; };
  }, []);

  const placed = useMemo(
    () => layoutCloud(freq, box.w, box.h, typeof window === "undefined" ? "sans-serif" : getComputedStyle(document.body).fontFamily),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [freq, box.w, box.h, fontsReady],
  );

  // Held back (Clark, 9 Dec 2026): the words gather out of sight, with only
  // the count showing, so nobody copies the first few; Reveal pops the whole
  // cloud out at once, biggest first, and it stays live from then on.
  const revealed = revealedKey === key;
  const reveal = () => {
    setRevealedKey(key);
    sounds.questionReveal();
  };

  return (
    <div className="h-screen w-full bg-stage flex flex-col items-center px-10 pt-[11vh] pb-28 gap-3 overflow-hidden animate-slot-in">
      <style>{`@keyframes cloud-pop{0%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(-8deg)}70%{opacity:1;transform:translate(-50%,-50%) scale(1.15) rotate(2deg)}100%{opacity:1;transform:translate(-50%,-50%) scale(1)}}@media (prefers-reduced-motion:reduce){.cloud-word{animation:none!important}}`}</style>
      <ActivityTag kind="ideas">{revealed ? "Word cloud · Live" : "Word cloud · Hidden until you reveal it"}</ActivityTag>
      {content.title && <div className="font-extrabold text-center max-w-5xl leading-tight shrink-0" style={{ fontSize: "clamp(1.6rem, 3.6vw, 3.6rem)", textWrap: "balance" }}>{content.title}</div>}
      {content.prompt && <div className="text-muted-foreground font-semibold text-center max-w-4xl whitespace-pre-line shrink-0" style={{ fontSize: "clamp(1rem, 1.8vw, 1.8rem)" }}>{content.prompt}</div>}
      <div ref={boxRef} className="relative flex-1 min-h-0 w-full">
        {!revealed ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[3vh]">
            <div className="flex items-center gap-[2vw]">
              <BlobMark bg={BRAND.magenta} fg="#ffffff" size="clamp(5rem, 13vw, 11rem)" style={{ fontSize: "clamp(2.6rem, 6.4vw, 6rem)" }}>{words.length}</BlobMark>
              <div className="font-bold text-muted-foreground" style={{ fontSize: "clamp(1rem, 2vw, 1.8rem)" }}>
                word{words.length === 1 ? "" : "s"} in
                <div className="flex gap-2 mt-2">
                  <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: BRAND.magenta }} />
                  <span className="w-2.5 h-2.5 rounded-full animate-pulse [animation-delay:200ms]" style={{ background: BRAND.amber }} />
                  <span className="w-2.5 h-2.5 rounded-full animate-pulse [animation-delay:400ms]" style={{ background: BRAND.blue }} />
                </div>
              </div>
            </div>
            <BrandButton onClick={reveal} disabled={freq.length === 0} tone={BRAND.magenta} fg="#ffffff">Reveal the cloud</BrandButton>
          </div>
        ) : (
          <>
            {freq.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-2xl text-muted-foreground">Waiting for words…</div>
            )}
            {placed.map((f, i) => (
              <span key={f.word}
                title="Click to hide this word"
                onClick={async () => {
                  if (!window.confirm(`Hide "${f.word}" from the big screen?`)) return;
                  const ids = wordRows.filter(w => w.word.toLowerCase() === f.word.toLowerCase()).map(w => w.id);
                  if (await hideResponses(ids)) setWords(p => p.filter(w => !ids.includes(w.id)));
                }}
                className="cloud-word absolute font-extrabold leading-none whitespace-nowrap transition-[left,top,font-size] duration-700 ease-out cursor-pointer"
                style={{ left: f.x, top: f.y, fontSize: f.size, color: f.color, transform: "translate(-50%, -50%)",
                  animation: `cloud-pop .55s cubic-bezier(.2,1.4,.4,1) ${Math.min(i, 30) * 70}ms both` }}>
                {f.word}
              </span>
            ))}
          </>
        )}
      </div>
      <div className="flex items-center gap-4 text-muted-foreground font-semibold shrink-0" style={{ fontSize: "clamp(0.9rem, 1.4vw, 1.3rem)" }}>
        <span>{words.length} word{words.length === 1 ? "" : "s"} sent</span>
        {revealed && (
          <button type="button" onClick={() => setRevealedKey(null)} className="rounded-full border border-border px-3 py-1 text-sm hover:text-foreground">
            Hide the cloud
          </button>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// PADLET — question on the big screen, sticky-note wall of student answers.
// Stored in `responses` with response_type="padlet",
// response_data={text:string}.
// ─────────────────────────────────────────────

// Every note is cream with midnight words; only the strip along its top
// changes colour, through the brand's four.
const PADLET_COLORS = [
  { bg: BRAND.cream, ink: BRAND.navy, top: BRAND.magenta },
  { bg: BRAND.cream, ink: BRAND.navy, top: BRAND.amber },
  { bg: BRAND.cream, ink: BRAND.navy, top: BRAND.blue },
  { bg: BRAND.cream, ink: BRAND.navy, top: BRAND.orange },
];

// Same idea as voteKey: two shared boards in one lesson must not share notes.
function padKey(content: { question?: string; title?: string }): string {
  return contentKey(`pad|${content.title ?? ""}|${content.question ?? ""}`);
}

function PadletRenderer({ content, screen, sessionId, slotId }: {
  content: { question: string; title?: string };
  screen: "host" | "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  if (screen === "host") return <PadletHost content={content} sessionId={sessionId} slotId={slotId} />;
  return <PadletInput content={content} screen={screen} sessionId={sessionId} slotId={slotId} />;
}

function PadletInput({ content, screen, sessionId, slotId }: {
  content: { question: string; title?: string };
  screen: "screen1" | "screen2";
  sessionId?: string; slotId?: string;
}) {
  const tablet = useTablet();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const t = text.trim();
    if (!t || !sessionId || submitting) return;
    if (t.length > 240) { setError("Too long — 240 characters max."); return; }
    const p = checkProfanity(t);
    if (!p.ok) { setError(PROFANITY_MESSAGE); return; }
    setSubmitting(true);
    const r = await submitResponse({ tablet, sessionId, slotId, screen, type: "padlet", data: { text: t, key: padKey(content) } });
    if (r !== "ok") { setSubmitting(false); setError(sendMessage(r)); return; }
    setText("");
    setError(null);
    setCount(c => c + 1);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen w-full bg-stage flex flex-col items-center justify-center p-6 pt-[max(9vmin,56px)] gap-[clamp(12px,2.6vmin,22px)] animate-slot-in">
      <ActivityTag kind="ideas">Ideas wall</ActivityTag>
      <div className="font-extrabold text-center max-w-2xl whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.4rem, 4vmin, 2.4rem)" }}>{content.question || "Answer"}</div>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => { setText(e.target.value); setError(null); }}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(); }}
        maxLength={240}
        placeholder={tablet ? "Type your answer here" : "Type your answer… (Ctrl/⌘+Enter to send)"}
        rows={4}
        className="w-full max-w-lg text-xl outline-none rounded-2xl p-4 resize-none font-medium"
        style={{ background: BRAND.cream, color: BRAND.navy, borderTop: `10px solid ${text.trim() ? BRAND.magenta : BRAND.navy3}` }}
      />
      {error && <div className="font-semibold" style={{ color: BRAND.orangeHi }}>{error}</div>}
      <div className="flex items-center gap-4">
        <div className="text-sm font-semibold text-muted-foreground tabular-nums">{text.length}/240</div>
        <BrandButton onClick={submit} disabled={!text.trim() || submitting || (!!tablet && count >= 2)}>Post to the wall</BrandButton>
      </div>
      {count > 0 && (
        <div className="text-sm font-semibold" style={{ color: BRAND.right }}>
          {tablet ? `✓ ${count} of 2 posted${count >= 2 ? ". Well done!" : ". You can post one more."}` : `✓ ${count} posted — send more if you like`}
        </div>
      )}
    </div>
  );
}

function PadletHost({ content, sessionId, slotId }: {
  content: { question: string; title?: string };
  sessionId?: string; slotId?: string;
}) {
  const [notes, setNotes] = useState<{ id: string; text: string }[]>([]);
  // Until the tutor chooses: everything while it fits, otherwise reveal one by one.
  const [chosen, setMode] = useState<ShowMode | null>(null);
  const [page, setPage] = useState(0);
  const key = padKey(content);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setNotes([]);
    const mine = (d: { text?: string; key?: string } | null | undefined, slot: string | null) =>
      slotId ? slot === slotId : d?.key === key;
    const load = async () => {
      const { data } = await supabase.from("responses").select("id,response_data,slot_id,hidden" as "id,response_data,slot_id")
        .eq("session_id", sessionId).eq("response_type", "padlet").order("created_at");
      if (cancelled || !data) return;
      setNotes((data as { id: string; response_data: unknown; slot_id: string | null; hidden?: boolean }[])
        .filter(r => !r.hidden && mine(r.response_data as { text?: string; key?: string }, r.slot_id))
        .map(r => ({ id: r.id as string, text: String((r.response_data as { text?: string })?.text ?? "") }))
        .filter(n => n.text));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`padlet:${sessionId}:${key}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const r = payload.new as { id: string; response_type: string; response_data: { text?: string; key?: string }; slot_id: string | null };
        if (r.response_type !== "padlet" || !mine(r.response_data, r.slot_id)) return;
        const t = String(r.response_data?.text ?? "").trim();
        if (t) setNotes(p => (p.some(n => n.id === r.id) ? p : [...p, { id: r.id, text: t }]));
      }).subscribe();
    return () => { window.clearInterval(poll); cancelled = true; supabase.removeChannel(ch); };
  }, [sessionId, slotId, key]);

  const mode: ShowMode = chosen ?? (notes.length > 12 ? "reveal" : "all");
  const shuffledNotes = useShuffled(notes);
  const { revealed, reveal } = useReveal(notes);
  const shownNotes = mode === "reveal"
    ? { shown: revealed, pages: 1, page: 0 }
    : showSlice(mode === "all" ? notes : shuffledNotes, mode, page, 12);
  return (
    <div className="min-h-screen w-full bg-stage flex flex-col px-8 pb-8 pt-[11vh] gap-6 animate-slot-in">
      <ActivityTag kind="ideas">Ideas wall · Live</ActivityTag>
      <div className="text-center shrink-0">
        <div className="font-extrabold max-w-5xl mx-auto whitespace-pre-line leading-tight" style={{ fontSize: "clamp(1.6rem, 3.4vw, 3.4rem)", textWrap: "balance" }}>{content.question || "Answer wall"}</div>
        <div className="text-muted-foreground font-semibold mt-3" style={{ fontSize: "clamp(0.9rem, 1.4vw, 1.3rem)" }}>{notes.length} answer{notes.length === 1 ? "" : "s"}</div>
        {notes.length > 8 && (
          <div className="mt-3">
            <ShowControls modes={["reveal", "pages", "one", "all"]} mode={mode} setMode={setMode} page={shownNotes.page} pages={shownNotes.pages} setPage={setPage} total={notes.length} reveal={reveal} />
          </div>
        )}
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        {notes.length === 0 && (
          <div className="h-full flex items-center justify-center text-2xl text-muted-foreground">Waiting for responses…</div>
        )}
        <div className={mode === "one" ? "grid grid-cols-1 gap-4 max-w-3xl mx-auto" : "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-w-7xl mx-auto"}>
          {shownNotes.shown.map((n, i) => {
            const c = PADLET_COLORS[i % PADLET_COLORS.length];
            const rot = ((i * 37) % 7) - 3; // -3° … +3°
            return (
              <div key={n.id} className="group relative rounded-2xl p-5 shadow-xl animate-slot-in break-words"
                style={{ background: c.bg, color: c.ink, borderTop: `8px solid ${c.top}`, transform: `rotate(${rot}deg)`, minHeight: 120 }}>
                <button type="button" title="Hide from the big screen"
                  onClick={async () => { if (await hideResponses([n.id])) setNotes(p => p.filter(x => x.id !== n.id)); }}
                  className="absolute top-1 right-2 text-lg opacity-0 group-hover:opacity-70 hover:!opacity-100">✕</button>
                <div className="text-base md:text-lg font-semibold whitespace-pre-wrap leading-snug">{n.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// WHITEBOARD — side-screen free-draw canvas (touch/mouse).
// Each touch screen draws on its own copy, optionally over a picture. "Send to
// big screen" saves the drawing as an image and the Host shows it, labelled
// with the screen it came from. Stored in `responses` with
// response_type="whiteboard", response_data={url,key}.
// ─────────────────────────────────────────────

type WhiteboardContent = { title?: string; image_url?: string };

function boardKey(content: WhiteboardContent): string {
  return contentKey(`board|${content.title ?? ""}|${content.image_url ?? ""}`);
}

function WhiteboardRenderer({ content, screen, sessionId }: {
  content: WhiteboardContent;
  screen: "host" | "screen1" | "screen2";
  sessionId?: string;
}) {
  if (screen === "host") return <WhiteboardHost content={content} sessionId={sessionId} />;
  return <WhiteboardCanvas content={content} screen={screen} sessionId={sessionId} />;
}

type BoardShot = { id: string; url: string; screen: string; participant?: string | null };

function WhiteboardHost({ content, sessionId }: { content: WhiteboardContent; sessionId?: string }) {
  const [shots, setShots] = useState<BoardShot[]>([]);
  // Tablet drawings arrive held (blurred) until the tutor shows them: pictures
  // cannot be checked for rude content the way words can.
  const [shownIds, setShownIds] = useState<Set<string>>(new Set());
  const [names, setNames] = useState<Record<string, string>>({});
  const [big, setBig] = useState<BoardShot | null>(null);
  const [mode, setMode] = useState<ShowMode>("reveal");
  const [page, setPage] = useState(0);
  const key = boardKey(content);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setShots([]);
    const toShot = (r: { id: string; screen_role: string; response_data: unknown; participant_id?: string | null; hidden?: boolean }): BoardShot | null => {
      const d = r.response_data as { url?: string; key?: string } | null;
      return d?.url && d.key === key && !r.hidden ? { id: r.id, url: d.url, screen: r.screen_role, participant: r.participant_id ?? null } : null;
    };
    const add = (rows: BoardShot[]) =>
      setShots(prev => {
        const seen = new Set(prev.map(x => x.id));
        return [...prev, ...rows.filter(x => !seen.has(x.id))];
      });
    const load = async () => {
      const { data } = await supabase.from("responses").select("id,screen_role,response_data,participant_id,hidden" as "id,screen_role,response_data")
        .eq("session_id", sessionId).eq("response_type", "whiteboard").order("created_at");
      const { data: people } = await supabase.from("participants" as never).select("id,name").eq("session_id" as never, sessionId as never);
      if (!cancelled && people) setNames(Object.fromEntries((people as { id: string; name: string }[]).map(p => [p.id, p.name])));
      if (!cancelled && data) add(data.map(toShot).filter((x): x is BoardShot => x !== null));
    };
    void load();
    // Realtime can miss answers (it checks access for every row); catch up on a timer.
    const poll = window.setInterval(() => void load(), ANSWER_POLL_MS);
    const ch = supabase.channel(`board:${sessionId}:${key}`);
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `session_id=eq.${sessionId}` },
      (payload) => {
        const r = payload.new as { id: string; response_type: string; screen_role: string; response_data: unknown; participant_id?: string | null };
        if (r.response_type !== "whiteboard") return;
        const shot = toShot(r);
        if (!shot) return;
        sounds.connect();
        add([shot]);
        if (shot.participant)
          void supabase.from("participants" as never).select("id,name").eq("id" as never, shot.participant as never).maybeSingle()
            .then(({ data: p }) => { const x = p as { id: string; name: string } | null; if (x) setNames(n => ({ ...n, [x.id]: x.name })); });
      }).subscribe();
    // The tutor's phone remote can show or hide drawings after previewing them
    // privately (components/DrawingsRemote.tsx).
    const ctl = supabase.channel(`board-control:${sessionId}`);
    ctl.on("broadcast", { event: "board_show" }, ({ payload }) => {
      const ids = (payload as { ids?: string[] })?.ids ?? [];
      setShownIds(prev => new Set([...prev, ...ids]));
    });
    ctl.on("broadcast", { event: "board_hide" }, ({ payload }) => {
      const id = (payload as { id?: string })?.id;
      if (id) setShots(prev => prev.filter(x => x.id !== id));
    });
    ctl.subscribe();
    return () => { window.clearInterval(poll); cancelled = true; supabase.removeChannel(ch); supabase.removeChannel(ctl); };
  }, [sessionId, key]);

  const hide = async (id: string) => { if (await hideResponses([id])) setShots(p => p.filter(x => x.id !== id)); };
  const tabletShots = shots.filter(x => x.participant);
  const shuffledShots = useShuffled(tabletShots);
  // Revealing a drawing also un-blurs it: the tutor has chosen to show it.
  const { revealed, reveal } = useReveal(tabletShots, ids => setShownIds(s => new Set([...s, ...ids])));

  // A tablet class: a few drawings at a time (or one, or all), held until
  // shown, tap to enlarge. 30 drawings at once cannot be read from the back.
  if (tabletShots.length > 0) {
    const held = tabletShots.filter(x => !shownIds.has(x.id)).length;
    // Reveal: the six most recently revealed (the newest last). Pages and one: shuffled.
    const view = mode === "reveal"
      ? { shown: revealed.slice(-6), pages: 1, page: 0 }
      : showSlice(mode === "all" ? tabletShots : shuffledShots, mode, page, 6);
    const one = mode === "one";
    return (
      <div className="h-screen w-full bg-stage flex flex-col px-6 pt-[3vh] pb-28 gap-3 overflow-hidden">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <TitleBox text={content.title || "Your drawings"} small />
          {held > 0 && (
            <Button onClick={() => setShownIds(new Set(tabletShots.map(x => x.id)))}>Show all ({held} held)</Button>
          )}
        </div>
        <ShowControls modes={["reveal", "pages", "one", "all"]} mode={mode} setMode={setMode} page={view.page} pages={view.pages} setPage={setPage} total={tabletShots.length} reveal={reveal} />
        <div className={`flex-1 min-h-0 grid gap-3 ${one ? "grid-cols-1" : mode === "all" ? "overflow-auto content-start" : "grid-cols-3 grid-rows-2"}`}
          style={mode === "all" ? { gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" } : undefined}>
          {mode === "reveal" && view.shown.length === 0 && (
            <div className="col-span-3 row-span-2 flex items-center justify-center text-2xl text-muted-foreground text-center">
              {tabletShots.length} drawing{tabletShots.length === 1 ? "" : "s"} in. Press “Reveal next” to show one, picked at random.
            </div>
          )}
          {view.shown.map((shot) => {
            const isShown = shownIds.has(shot.id);
            return (
              <div key={shot.id} className={`group relative min-h-0 rounded-xl overflow-hidden bg-white border-2 border-[color:var(--cyan)]/50 ${mode === "all" ? "aspect-[4/3]" : ""}`}>
                <img src={shot.url} alt="" onClick={() => isShown && !one && setBig(shot)}
                  className={`w-full h-full object-contain ${isShown ? (one ? "" : "cursor-zoom-in") : "blur-xl"}`} />
                <div className={`absolute bottom-0 inset-x-0 bg-black/70 text-white px-3 py-1 truncate ${one ? "text-2xl" : "text-sm"}`}>
                  {names[shot.participant!] ?? "A learner"}
                </div>
                {!isShown && (
                  <button type="button" onClick={() => setShownIds(s => new Set(s).add(shot.id))}
                    className="absolute inset-0 flex items-center justify-center text-lg font-bold text-black">Show</button>
                )}
                <button type="button" title="Hide" onClick={() => void hide(shot.id)}
                  className="absolute top-1 right-1 rounded-full bg-black/60 text-white w-7 h-7 opacity-0 group-hover:opacity-100">✕</button>
              </div>
            );
          })}
        </div>
        {big && (
          <div className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-8 gap-3" onClick={() => setBig(null)}>
            <img src={big.url} alt="" className="max-h-[85vh] max-w-full object-contain rounded-2xl bg-white" />
            <div className="text-2xl font-bold text-white">{names[big.participant!] ?? ""}</div>
          </div>
        )}
      </div>
    );
  }

  // Newest first. Four is as many as stay readable from the back of the room.
  const shown = shots.slice(-4).reverse();
  const heading = content.title || "Draw on the touch screens";

  return (
    <div className="h-screen w-full bg-stage flex flex-col items-center px-8 pt-[4vh] pb-28 gap-4 overflow-hidden animate-slot-in">
      <div className="text-xs uppercase tracking-[0.5em] text-[color:var(--cyan)] shrink-0">Whiteboard</div>
      <TitleBox text={heading} small />
      {shown.length === 0 ? (
        <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center gap-4">
          {content.image_url && (
            <div className="flex-1 min-h-0 w-full flex items-center justify-center">
              <img src={content.image_url} alt="" className="max-h-full max-w-full object-contain rounded-2xl bg-white" />
            </div>
          )}
          <div className="text-lg md:text-2xl text-muted-foreground text-center shrink-0">
            Press “Send to big screen” on a touch screen to show your drawing here.
          </div>
        </div>
      ) : (
        <div className={`flex-1 min-h-0 w-full grid gap-4 ${shown.length === 1 ? "grid-cols-1" : "grid-cols-2"} ${shown.length > 2 ? "grid-rows-2" : "grid-rows-1"}`}>
          {shown.map((shot) => {
            const tone = shot.screen === "screen1" ? "var(--cyan)" : "var(--orange)";
            return (
              <div key={shot.id} className="relative min-h-0 rounded-2xl border-4 bg-white overflow-hidden animate-slot-in" style={{ borderColor: tone }}>
                <img src={shot.url} alt="" className="w-full h-full object-contain" />
                <div className="absolute top-0 left-0 rounded-br-2xl px-5 py-2 text-xl md:text-3xl font-extrabold uppercase tracking-widest text-black"
                  style={{ background: tone }}>
                  {SCREEN_NAMES[shot.screen] ?? shot.screen}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Plain colour values, not theme variables: a canvas cannot read `var(--cyan)`,
// so blue, orange and green silently kept whatever colour was picked before.
const WB_COLORS = [
  { name: "black", value: "#0b0b0b" },
  { name: "blue", value: "#1e9bf0" },
  { name: "orange", value: "#f97316" },
  { name: "green", value: "#16a34a" },
  { name: "red", value: "#dc2626" },
  { name: "purple", value: "#9333ea" },
];
const WB_SIZES = [4, 9, 18];

// A stroke is stored as points in 0..1 of the board, not as pixels. That makes
// Undo a matter of dropping the last stroke and redrawing, and lets the board
// be redrawn sharply if the screen is resized or rotated.
type BoardStroke = { color: string; size: number; erase: boolean; points: { x: number; y: number }[] };

/**
 * The touch-screen whiteboard. The board takes the whole screen; the tools sit
 * in one strip along the bottom (portrait) or down the side (landscape), sized
 * for fingers. Several people can draw at once, each finger its own stroke.
 */
const WHITEBOARD_MAX_PX = 1280;
const WHITEBOARD_TABLET_MAX_PX = 1024;
const WHITEBOARD_TABLET_JPEG_QUALITY = 0.6;
const DRAWINGS_BUCKET = "session-uploads";
const WHITEBOARD_JPEG_QUALITY = 0.7;

function WhiteboardCanvas({ content, screen, sessionId }: {
  content: WhiteboardContent; screen: "screen1" | "screen2"; sessionId?: string;
}) {
  const tablet = useTablet();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLImageElement | null>(null);
  const strokesRef = useRef<BoardStroke[]>([]);
  const activeRef = useRef<Map<number, BoardStroke>>(new Map());
  const [color, setColor] = useState(WB_COLORS[0].value);
  const [size, setSize] = useState(WB_SIZES[1]);
  const [erasing, setErasing] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);
  const [sendState, setSendState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const { title, image_url: imageUrl } = content;

  const paintSegment = (ctx: CanvasRenderingContext2D, st: BoardStroke, from: number) => {
    const cvs = ctx.canvas;
    const dpr = window.devicePixelRatio || 1;
    ctx.globalCompositeOperation = st.erase ? "destination-out" : "source-over";
    ctx.strokeStyle = st.color;
    ctx.fillStyle = st.color;
    ctx.lineWidth = st.size * dpr * (st.erase ? 3 : 1);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const pts = st.points;
    if (pts.length === 1) {
      // A tap with no movement still leaves a dot.
      ctx.beginPath();
      ctx.arc(pts[0].x * cvs.width, pts[0].y * cvs.height, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    const start = Math.max(1, from);
    ctx.moveTo(pts[start - 1].x * cvs.width, pts[start - 1].y * cvs.height);
    for (let i = start; i < pts.length; i++) ctx.lineTo(pts[i].x * cvs.width, pts[i].y * cvs.height);
    ctx.stroke();
  };

  const redraw = useCallback(() => {
    const cvs = canvasRef.current;
    const ctx = cvs?.getContext("2d");
    if (!cvs || !ctx) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    for (const st of strokesRef.current) paintSegment(ctx, st, 0);
  }, []);

  // Match the canvas to the board at device resolution, and redraw on resize.
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const resize = () => {
      const rect = cvs.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      cvs.width = Math.max(1, Math.floor(rect.width * dpr));
      cvs.height = Math.max(1, Math.floor(rect.height * dpr));
      redraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cvs);
    return () => ro.disconnect();
  }, [redraw]);

  const pointOf = (e: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Capture keeps a stroke going if the finger slides off the board. Some
    // touch screens refuse it; drawing must carry on regardless.
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* not capturable */ }
    const st: BoardStroke = { color, size, erase: erasing, points: [pointOf(e)] };
    activeRef.current.set(e.pointerId, st);
    strokesRef.current.push(st);
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) paintSegment(ctx, st, 0);
    setStrokeCount(strokesRef.current.length);
    setConfirmClear(false);
    if (sendState === "sent" || sendState === "failed") setSendState("idle");
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = activeRef.current.get(e.pointerId);
    const ctx = canvasRef.current?.getContext("2d");
    if (!st || !ctx) return;
    // Fast strokes arrive bundled; using every sample keeps curves smooth.
    const samples = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const from = st.points.length;
    for (const s of samples.length ? samples : [e.nativeEvent]) st.points.push(pointOf(s));
    paintSegment(ctx, st, from);
  };

  const onUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeRef.current.delete(e.pointerId);
  };

  const undo = () => {
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    redraw();
    setSendState("idle");
  };

  // Clear takes two taps: one stray finger should not wipe a table's work.
  const clear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    strokesRef.current = [];
    activeRef.current.clear();
    setStrokeCount(0);
    setConfirmClear(false);
    redraw();
    setSendState("idle");
  };

  // Flatten board + picture + drawing into one image for the Host. With a
  // picture, the image is cropped to the picture so it fills the big screen
  // instead of arriving as a small picture in a tall white page.
  const snapshot = (withPicture: boolean): Promise<Blob | null> => {
    const cvs = canvasRef.current;
    if (!cvs) return Promise.resolve(null);
    const img = bgRef.current;
    const hasPicture = withPicture && !!img && img.complete && img.naturalWidth > 0;
    let crop = { x: 0, y: 0, w: cvs.width, h: cvs.height };
    if (hasPicture && img) {
      // Same fit as the on-screen picture (object-contain, centred).
      const fit = Math.min(cvs.width / img.naturalWidth, cvs.height / img.naturalHeight);
      const w = img.naturalWidth * fit, h = img.naturalHeight * fit;
      crop = { x: (cvs.width - w) / 2, y: (cvs.height - h) / 2, w, h };
    }
    // 1280 px and quality 0.7 keep a drawing to roughly a third of its old
    // size; with a class of 40 tablets every send counts towards storage.
    // Tablet and phone drawings are only ever seen as tiles in a grid (or one at a
    // time), so they are sent smaller still: 40 learners x a few drawings adds up.
    const k = Math.min(1, (tablet ? WHITEBOARD_TABLET_MAX_PX : WHITEBOARD_MAX_PX) / Math.max(crop.w, crop.h));
    const out = document.createElement("canvas");
    out.width = Math.round(crop.w * k);
    out.height = Math.round(crop.h * k);
    const ctx = out.getContext("2d");
    if (!ctx) return Promise.resolve(null);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    if (hasPicture && img) ctx.drawImage(img, 0, 0, out.width, out.height);
    ctx.drawImage(cvs, crop.x, crop.y, crop.w, crop.h, 0, 0, out.width, out.height);
    return new Promise((resolve) => {
      try { out.toBlob((b) => resolve(b), "image/jpeg", tablet ? WHITEBOARD_TABLET_JPEG_QUALITY : WHITEBOARD_JPEG_QUALITY); }
      catch { resolve(null); } // picture from a site that forbids copying
    });
  };

  const send = async () => {
    if (!sessionId || sendState === "sending") return;
    setSendState("sending");
    const blob = (await snapshot(true)) ?? (await snapshot(false));
    if (!blob) { setSendState("failed"); return; }
    // session-uploads: 1 MB JPEGs, only into a running session's folder, and
    // deleted by housekeeping with the class's other answers.
    let bucket = DRAWINGS_BUCKET;
    let path = `${sessionId}/${screen}-${Date.now()}.jpg`;
    let { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg" });
    if (error && /bucket not found/i.test(error.message)) {
      // Before 04a's SQL there is no session-uploads bucket: the old place.
      bucket = "lesson-media";
      path = `whiteboards/${path}`;
      ({ error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: "image/jpeg" }));
    }
    if (error) { console.error("Whiteboard upload failed:", error); setSendState("failed"); return; }
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    const r = await submitResponse({ tablet, sessionId, screen, type: "whiteboard", data: { url: data.publicUrl, key: boardKey(content) } });
    if (r !== "ok" && r !== "failed") toast.error(sendMessage(r) ?? "");
    setSendState(r === "ok" ? "sent" : "failed");
  };

  const toolBtn = "h-11 w-11 sm:h-14 sm:w-14 shrink-0 rounded-2xl border-2 flex items-center justify-center text-2xl font-bold transition-all active:scale-95 disabled:opacity-30";
  const sendLabel =
    sendState === "sending" ? "Sending…" :
    sendState === "sent" ? "Sent ✓" :
    sendState === "failed" ? "Try again" : tablet ? "Send ▲" : "Send to big screen ▲";

  return (
    <div className="h-screen w-full bg-[#060912] flex portrait:flex-col landscape:flex-row select-none animate-slot-in">
      {/* The board: everything that is not the tool strip. */}
      <div className="relative flex-1 min-w-0 min-h-0 m-2 rounded-3xl overflow-hidden bg-white shadow-[0_0_0_3px_rgba(30,155,240,0.5)] touch-none">
        {imageUrl && (
          <img ref={bgRef} src={imageUrl} alt="" crossOrigin="anonymous" draggable={false}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none" />
        )}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block touch-none"
          style={{ cursor: "crosshair" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
        {title && (
          <div className="absolute top-3 left-3 right-3 flex justify-center pointer-events-none">
            <div className="max-w-full rounded-full bg-black/75 px-5 py-2 text-white text-lg md:text-2xl font-extrabold text-center leading-tight">
              {title}
            </div>
          </div>
        )}
        {strokeCount === 0 && !imageUrl && (
          <div className="absolute inset-x-0 bottom-[18%] flex items-center justify-center pointer-events-none text-2xl md:text-4xl font-bold text-black/15">
            Draw here with your finger
          </div>
        )}
      </div>

      {/* Tools: one strip, along the bottom in portrait and down the side in landscape. */}
      <div className="shrink-0 flex items-center gap-3 p-2 portrait:flex-row portrait:flex-wrap portrait:justify-center portrait:pt-0 landscape:flex-col landscape:justify-center landscape:pl-0 landscape:overflow-y-auto">
        <div className="gap-2 portrait:flex portrait:flex-row landscape:grid landscape:grid-cols-2">
          {WB_COLORS.map(col => {
            const on = !erasing && col.value === color;
            return (
              <button key={col.name} aria-label={col.name} aria-pressed={on}
                onClick={() => { setColor(col.value); setErasing(false); }}
                className="h-11 w-11 sm:h-14 sm:w-14 shrink-0 rounded-full border-4 transition-transform active:scale-95"
                style={{ background: col.value, borderColor: on ? "#ffffff" : "rgba(255,255,255,0.15)", transform: on ? "scale(1.12)" : undefined, boxShadow: on ? `0 0 18px ${col.value}` : undefined }} />
            );
          })}
        </div>

        <div className="gap-2 portrait:flex portrait:flex-row landscape:grid landscape:grid-cols-2">
          {WB_SIZES.map(sz => (
            <button key={sz} aria-label={`pen size ${sz}`} aria-pressed={size === sz} onClick={() => setSize(sz)}
              className={`${toolBtn} bg-white ${size === sz ? "border-[color:var(--cyan)] shadow-[0_0_14px_var(--cyan)]" : "border-transparent opacity-70"}`}>
              <span className="rounded-full" style={{ width: sz + 4, height: sz + 4, background: erasing ? "#9ca3af" : color }} />
            </button>
          ))}
          <button aria-label="eraser" aria-pressed={erasing} onClick={() => setErasing(v => !v)}
            className={`${toolBtn} text-base ${erasing ? "border-white bg-white text-black" : "border-white/15 bg-white/5 text-white"}`}>
            Rub
          </button>
          <button aria-label="undo" onClick={undo} disabled={strokeCount === 0}
            className={`${toolBtn} border-white/15 bg-white/5 text-white`}>
            ↶
          </button>
          <button aria-label="clear" onClick={clear} disabled={strokeCount === 0}
            className={`${toolBtn} text-xs uppercase tracking-wide ${confirmClear ? "border-[color:var(--destructive)] bg-[color:var(--destructive)] text-white" : "border-white/15 bg-white/5 text-white"}`}>
            {confirmClear ? "Sure?" : "Clear"}
          </button>
        </div>

        <button onClick={send} disabled={!sessionId || sendState === "sending"}
          className="min-h-14 shrink-0 rounded-2xl px-6 py-2 text-lg font-extrabold uppercase tracking-widest leading-tight transition-all active:scale-95 disabled:opacity-40 portrait:flex-1 portrait:min-w-[10rem] landscape:w-full landscape:px-2 landscape:text-xs landscape:tracking-wide"
          style={{
            background: sendState === "sent" ? "var(--success)" : sendState === "failed" ? "var(--destructive)" : "var(--cyan)",
            color: sendState === "idle" || sendState === "sending" ? "#04121c" : "#ffffff",
          }}>
          {sendLabel}
        </button>
      </div>
    </div>
  );
}
