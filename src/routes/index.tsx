// Front door — /
// Staff sign in to run lessons (/staff). Learners on tablets and phones use
// "Join a class" (/join). Tutors with a lesson file use "Load your session" (/load). Lessons are not listed or launched here: anyone could
// start a session from this page. The immersive room's two touch screens are
// not linked from here either (learners tapped them by mistake): each touch
// screen PC keeps /screen/1 or /screen/2 as a bookmark or start page.
//
// Featured lessons (Clark, 8 Dec 2026, "I might remove this later"): a fourth
// sticker opens a box listing the lessons starred in Admin (up to 5). Each
// opens the library's details sheet (Clark, 8 Dec 2026: "so people can still
// read it beforehand and look at the preview"), whose Begin starts it with no
// sign-in "like it used to": the browser signs
// in anonymously (as Load your session does), featured_open() lets it run that
// lesson while it stays featured (docs/sql/phase2/12-featured-begin.sql), and
// the session starts through create_session as usual.
//
// The look (7 Dec 2026, the SCREEN'D rename): the full background, the logo
// slapped on like a sticker, one line on what the app is, three chunky
// sticker buttons in the brand colours (Join is the biggest: most visitors are
// learners), and a strip of the app's activities in their own colours.
// Everything moves once on arrival and then settles; nothing moves for anyone
// who has asked their device to reduce motion.

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FileUp, Grid3x3, LogIn, Star, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { db, readStaffRoom, startSession } from "@/lib/account";
import { ScreendIcon, ScreendLogo } from "@/components/ScreendLogo";
import { BLOB_RADIUS, BRAND, KIND_TONES, type ActivityKind } from "@/components/BrandKit";
import { DetailsSheet } from "@/components/library/DetailsSheet";
import { LessonThumb } from "@/components/library/LibraryCard";
import { pickCovers } from "@/lib/library";
import type { ContentDef } from "@/types/slot";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SCREEN'D" },
      { name: "description", content: "SCREEN'D: game-show lessons across the big screen, touch screens and tablets." },
      { property: "og:title", content: "SCREEN'D" },
      { property: "og:description", content: "SCREEN'D: game-show lessons across the big screen, touch screens and tablets." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: FrontDoor,
});

const ACTIVITIES: [ActivityKind, string][] = [
  ["vote", "Vote"], ["quiz", "Quiz"], ["quiz", "Blue v Red"], ["ideas", "Word cloud"], ["ideas", "Ideas wall"],
  ["spot", "Spot it"], ["time", "Timer"], ["teach", "Spin the wheel"], ["quiz", "True or false"], ["vote", "Confidence check"],
];

function DoorButton({ href, tone, fg, tilt, delay, icon, title, line, big = false }: {
  href: string; tone: string; fg: string; tilt: number; delay: number; icon: ReactNode; title: string; line: string; big?: boolean;
}) {
  return (
    <a href={href} className="fd-door group block" style={{ ["--tilt" as string]: `${tilt}deg`, animationDelay: `${delay}ms` }}>
      <span className="fd-sticker flex items-center gap-4 text-left"
        style={{ background: tone, color: fg, padding: big ? "clamp(18px,3vmin,30px) clamp(20px,3.4vmin,34px)" : "clamp(14px,2.4vmin,24px) clamp(18px,3vmin,30px)" }}>
        <span className="grid place-items-center shrink-0" aria-hidden="true"
          style={{ width: big ? "clamp(52px,8vmin,76px)" : "clamp(44px,6.4vmin,62px)", aspectRatio: "1", borderRadius: BLOB_RADIUS, background: "rgba(255,255,255,.92)", color: BRAND.navy }}>
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block font-extrabold leading-none" style={{ fontFamily: '"Titan One", "Lexend", sans-serif', fontWeight: 400, fontSize: big ? "clamp(1.7rem,4.4vmin,2.6rem)" : "clamp(1.3rem,3.2vmin,1.9rem)" }}>{title}</span>
          <span className="block font-semibold mt-1.5 opacity-90" style={{ fontSize: "clamp(0.85rem,1.9vmin,1.05rem)" }}>{line}</span>
        </span>
      </span>
    </a>
  );
}

function FrontDoor() {
  const strip = [...ACTIVITIES, ...ACTIVITIES];
  return (
    <div className="min-h-screen bg-immersive bg-grid flex flex-col items-center justify-center overflow-hidden"
      style={{ paddingBlock: "clamp(28px, 6vh, 72px)", paddingInline: "max(16px, env(safe-area-inset-left, 0px))", gap: "clamp(20px, 4.4vh, 44px)" }}>
      <style>{CSS}</style>

      <h1 className="fd-logo text-center" aria-label="SCREEN'D">
        <ScreendLogo size="clamp(2.4rem, 7vmin, 5rem)" />
      </h1>

      <p className="fd-line text-center font-extrabold leading-tight" style={{ fontSize: "clamp(1.25rem, 3.6vmin, 2.3rem)", maxWidth: "22em", textWrap: "balance" }}>
        Every screen in the room, <span style={{ color: BRAND.amber }}>in on the lesson.</span>
      </p>

      {/* Join, Staff sign in, Load your session: Staff sits in the middle (Clark, 7 Dec 2026).
          Join is a little wider: most visitors are learners. */}
      <div className="fd-doors w-full grid gap-[clamp(14px,2.6vmin,26px)] items-stretch" style={{ maxWidth: 1120 }}>
        <DoorButton href="/join" big tone={BRAND.amber} fg={BRAND.navy} tilt={-2} delay={420}
          icon={<Grid3x3 size="55%" strokeWidth={2.6} />} title="Join a class" line="Got a class code? Start here." />
        <DoorButton href="/staff" tone={BRAND.orange} fg="#ffffff" tilt={1.5} delay={540}
          icon={<LogIn size="52%" strokeWidth={2.6} />} title="Staff sign in" line="Build, send and run lessons." />
        <DoorButton href="/load" tone={BRAND.blue} fg="#ffffff" tilt={-1.5} delay={660}
          icon={<FileUp size="52%" strokeWidth={2.6} />} title="Load your session" line="Open a lesson file from the team." />
      </div>

      <FeaturedSticker />

      {/* The app's activities in their own colours, drifting past. */}
      <div className="fd-strip w-full overflow-hidden" aria-label="Votes, quizzes, Blue v Red, word clouds, ideas walls, spot it, timers, the wheel and more">
        <div className="fd-track flex gap-3 w-max" aria-hidden="true">
          {strip.map(([kind, label], i) => (
            <span key={i} className="flex items-center gap-2 rounded-full font-bold whitespace-nowrap"
              style={{ background: "rgba(2,24,65,.82)", color: KIND_TONES[kind].hi, padding: "8px 16px 8px 9px", fontSize: "clamp(0.8rem,1.7vmin,1rem)", letterSpacing: ".06em", textTransform: "uppercase" }}>
              <span style={{ width: "1.5em", height: "1.5em", borderRadius: BLOB_RADIUS, background: KIND_TONES[kind].bg, display: "block" }} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

type Featured = { id: string; title: string; description: string | null; estimated_duration_mins: number; delivery?: string | null };

/** Start a featured lesson with no sign-in, and say what went wrong in plain words. */
async function beginFeatured(l: Featured, mode: "room" | "tablet"): Promise<string> {
  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) {
      throw new Error(/anonymous/i.test(error.message)
        ? "Featured lessons can't start yet: the admin team need to switch on anonymous sign-ins."
        : "No connection. Check the internet and try again.");
    }
  }
  const { data, error } = await db().rpc("featured_open", { p_lesson: l.id, p_name: "Front page" });
  const r = data as { lesson_id?: string; error?: string } | null;
  if (error || !r?.lesson_id) {
    throw new Error(r?.error === "not_featured"
      ? "This lesson is no longer featured."
      : /featured_open|PGRST202|schema cache/i.test(`${error?.code} ${error?.message}`)
        ? "Begin isn't switched on yet: the admin team need to run 12-featured-begin.sql."
        : "No connection. Check the internet and try again.");
  }
  const s = await startSession(l.id, "live", readStaffRoom() ?? null, mode);
  return s.id;
}

/** The fourth sticker, and the box of featured lessons it opens. */
function FeaturedSticker() {
  const [open, setOpen] = useState(false);
  const [lessons, setLessons] = useState<Featured[] | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The lesson whose details sheet is open (over the page, in place of the box).
  const [sheet, setSheet] = useState<Featured | null>(null);
  const [covers, setCovers] = useState<Record<string, ContentDef>>({});
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const navigate = useNavigate();

  const begin = async (l: Featured, mode: "room" | "tablet") => {
    if (starting) return;
    setStarting(l.id);
    setProblem(null);
    try {
      const id = await beginFeatured(l, mode);
      navigate({ to: "/host", search: { session: id } as never });
    } catch (e) {
      setStarting(null);
      setProblem((e as Error).message);
    }
  };

  // Closing the sheet goes back to the list of featured lessons.
  const closeSheet = useCallback(() => {
    setSheet(null);
    setProblem(null);
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    // The details sheet handles its own Escape (and marks it handled), which goes back to this list.
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) setOpen(false); };
    window.addEventListener("keydown", onKey);
    // Asked again every time the box opens, so a session featured a moment ago shows.
    {
      void supabase.from("lessons").select("id,title,description,estimated_duration_mins,delivery" as "id,title,description,estimated_duration_mins")
        .eq("featured", true).eq("archived", false).order("updated_at", { ascending: false }).limit(5)
        .then(async ({ data }) => {
          const list = (data ?? []) as Featured[];
          setLessons(list);
          if (!list.length) return;
          // Each lesson's first slide, for the sheet's picture.
          const { data: sl } = await supabase.from("slots").select("lesson_id, order_index, host_content")
            .in("lesson_id", list.map((l) => l.id)).is("session_id", null).lte("order_index", 2);
          setCovers(pickCovers((sl ?? []) as unknown as { lesson_id: string; order_index: number; host_content: ContentDef | null }[]));
        });
    }
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="fd-door fd-featured group"
        style={{ ["--tilt" as string]: "1deg", animationDelay: "780ms" }} aria-haspopup="dialog">
        <span className="fd-sticker flex items-center gap-3"
          style={{ background: BRAND.magenta, color: "#ffffff", padding: "clamp(10px,1.8vmin,16px) clamp(16px,2.6vmin,26px)" }}>
          <span className="grid place-items-center shrink-0" aria-hidden="true"
            style={{ width: "clamp(36px,5vmin,48px)", aspectRatio: "1", borderRadius: BLOB_RADIUS, background: "rgba(255,255,255,.92)", color: BRAND.navy }}>
            <Star size="55%" strokeWidth={2.6} />
          </span>
          <span className="font-extrabold leading-none" style={{ fontFamily: '"Titan One", "Lexend", sans-serif', fontWeight: 400, fontSize: "clamp(1.1rem,2.6vmin,1.5rem)" }}>
            Featured lessons
          </span>
        </span>
      </button>

      {open && (
        // One long banner in the look of the SCREEN'D long-line logo (royal
        // sticker, cream edge, flame shadow, slight tilt), the featured lessons
        // side by side as slide tiles. Tiles wrap on narrow screens; nothing
        // shows a scrollbar (Clark, 8 Dec 2026: "really breaking the fun").
        <div className="fd-noscroll fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4" style={{ background: "rgba(2,24,65,.72)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="fd-featured-title" className="fd-banner m-auto min-w-0"
            style={{ width: "min(1180px, 100%)", background: BRAND.blue, color: BRAND.cream, padding: "clamp(14px,2.6vmin,26px) clamp(14px,3vmin,32px) clamp(18px,3vmin,30px)" }}>
            <div className="flex items-center gap-3" style={{ marginBottom: "clamp(12px,2.2vmin,22px)" }}>
              <ScreendIcon ground="dark" style={{ width: "clamp(40px,6vmin,64px)", height: "clamp(40px,6vmin,64px)", flexShrink: 0 }} />
              <h2 id="fd-featured-title" className="m-0" style={{ fontFamily: '"Titan One", "Lexend", sans-serif', fontWeight: 400, fontSize: "clamp(1.4rem,4.2vmin,2.4rem)", lineHeight: 1, letterSpacing: "0.02em" }}>
                Featured lessons
              </h2>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Close"
                className="fd-close ml-auto grid shrink-0 place-items-center rounded-full"
                style={{ width: 44, height: 44, background: BRAND.navy, color: BRAND.cream }}>
                <X size={22} strokeWidth={3} />
              </button>
            </div>
            {lessons === null && <p className="m-0 font-semibold">Loading…</p>}
            {lessons !== null && lessons.length === 0 && (
              <p className="m-0 font-semibold">No lessons are featured yet. Star up to 5 in the library and they appear here.</p>
            )}
            <div className="flex flex-wrap justify-center" style={{ gap: "clamp(12px,2.4vmin,26px)" }}>
              {(lessons ?? []).map((l, i) => (
                <button key={l.id} type="button" disabled={!!starting} aria-haspopup="dialog"
                  aria-label={`${l.title}, ${l.estimated_duration_mins} minutes. Open details`}
                  onClick={() => { setProblem(null); setOpen(false); setSheet(l); }}
                  className="fd-tile text-left disabled:cursor-wait"
                  style={{ ["--tilt" as string]: `${[-2, 1.5, -1, 2, -1.5][i % 5]}deg`, animationDelay: `${120 + i * 70}ms` }}>
                  {/* The lesson's first slide, as on the library's cards. */}
                  <span className="fd-tile-thumb block overflow-hidden" aria-hidden="true">
                    <LessonThumb content={covers[l.id]} title={l.title} />
                  </span>
                  <span className="mt-2 block font-extrabold leading-tight line-clamp-2" style={{ fontSize: "clamp(0.9rem,1.9vmin,1.05rem)" }}>{l.title}</span>
                  <span className="mt-1 block font-bold uppercase" style={{ fontSize: "0.72rem", letterSpacing: ".08em", color: BRAND.bulb }}>
                    {l.estimated_duration_mins} min
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {sheet && (
        <DetailsSheet
          lessonId={sheet.id}
          cover={covers[sheet.id]}
          isAdmin={false}
          launching={starting === sheet.id}
          runWord="Begin"
          problem={problem}
          onRun={(mode) => void begin(sheet, mode)}
          onClose={closeSheet}
        />
      )}
    </>
  );
}

const CSS = `
.fd-sticker { border: 4px solid ${BRAND.cream}; border-radius: 24px; box-shadow: 0 0 0 1.5px ${BRAND.navy}, 7px 8px 0 1.5px ${BRAND.navy};
  transform: rotate(var(--tilt)); transition: transform .18s cubic-bezier(.3,1.6,.5,1), box-shadow .18s; }
.fd-door:hover .fd-sticker, .fd-door:focus-visible .fd-sticker { transform: rotate(0deg) translateY(-4px) scale(1.03); box-shadow: 0 0 0 1.5px ${BRAND.navy}, 10px 12px 0 1.5px ${BRAND.navy}; }
.fd-door:active .fd-sticker { transform: rotate(0deg) translateY(2px) scale(.98); box-shadow: 0 0 0 1.5px ${BRAND.navy}, 3px 4px 0 1.5px ${BRAND.navy}; }
.fd-door:focus-visible { outline: none; }
.fd-featured { background: none; border: 0; padding: 0; cursor: pointer; margin-top: calc(-1 * clamp(4px, 1.4vh, 16px)); }
.fd-banner { border: 5px solid ${BRAND.cream}; border-radius: 28px; box-shadow: 0 0 0 2px ${BRAND.navy}, 10px 12px 0 2px ${BRAND.orange}; transform: rotate(-1.2deg); }
.fd-noscroll { scrollbar-width: none; }
.fd-noscroll::-webkit-scrollbar { display: none; }
.fd-tile { width: clamp(128px, calc((100vw - 132px) / 2), 200px); background: none; border: 0; padding: 0; color: inherit; cursor: pointer;
  transform: rotate(var(--tilt)); transition: transform .18s cubic-bezier(.3,1.6,.5,1); }
.fd-tile-thumb { border: 3px solid ${BRAND.cream}; border-radius: 14px; box-shadow: 5px 6px 0 ${BRAND.navy}; transition: box-shadow .18s; }
.fd-tile:hover, .fd-tile:focus-visible { transform: rotate(0deg) translateY(-5px) scale(1.04); }
.fd-tile:hover .fd-tile-thumb, .fd-tile:focus-visible .fd-tile-thumb { box-shadow: 8px 10px 0 ${BRAND.navy}; }
.fd-tile:focus-visible { outline: none; }
.fd-tile:focus-visible .fd-tile-thumb { outline: 4px solid ${BRAND.bulb}; outline-offset: 3px; }
.fd-close:focus-visible { outline: 4px solid ${BRAND.bulb}; outline-offset: 3px; }
.fd-door:focus-visible .fd-sticker { outline: 4px solid ${BRAND.bulb}; outline-offset: 4px; }
.fd-doors { grid-template-columns: 1fr; max-width: 520px !important; }
.fd-doors .fd-sticker { height: 100%; }
@media (min-width: 820px) { .fd-doors { grid-template-columns: 1.2fr 1fr 1fr; max-width: 1120px !important; } }
.fd-strip { mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
@media (prefers-reduced-motion: no-preference) {
  .fd-logo { animation: fd-slap .7s cubic-bezier(.35,.5,.4,1) both; }
  .fd-line { animation: fd-rise .5s .25s cubic-bezier(.2,.8,.2,1) both; }
  .fd-door { animation: fd-pop .55s cubic-bezier(.3,1.5,.5,1) both; }
  .fd-banner { animation: fd-banner .45s cubic-bezier(.3,1.5,.5,1) backwards; }
  .fd-tile { animation: fd-tile .45s cubic-bezier(.3,1.5,.5,1) backwards; }
  .fd-strip { animation: fd-rise .5s .8s ease-out both; }
  .fd-track { animation: fd-drift 38s linear infinite; }
  .fd-strip:hover .fd-track { animation-play-state: paused; }
  /* Alive: every few seconds the screen icon hops and the name sticker wiggles
     (the wordmark keeps its -3deg tilt between moves). Hovering hops it now. */
  .fd-logo > span > svg { transform-origin: 50% 90%; animation: fd-hop 4.6s 1.4s ease-in-out infinite; }
  .fd-logo > span > span { animation: fd-wiggle 4.6s 1.4s ease-in-out infinite; }
  .fd-logo:hover > span > svg { animation: fd-hop-now .7s ease-in-out; }
  .fd-logo:hover > span > span { animation: fd-wiggle-now .7s .1s ease-in-out; }
}
@keyframes fd-hop { 0%, 80%, 100% { transform: none; } 84% { transform: translateY(-14%) rotate(-5deg); } 88% { transform: translateY(0) scale(1.06, .92); } 91% { transform: translateY(-5%) rotate(4deg); } 95% { transform: none; } }
@keyframes fd-wiggle { 0%, 84%, 100% { transform: rotate(-3deg); } 88% { transform: rotate(-7deg) scale(1.04); } 91% { transform: rotate(1deg); } 94% { transform: rotate(-5deg); } 97% { transform: rotate(-2deg); } }
@keyframes fd-hop-now { 0%, 100% { transform: none; } 25% { transform: translateY(-14%) rotate(-5deg); } 50% { transform: translateY(0) scale(1.06, .92); } 70% { transform: translateY(-5%) rotate(4deg); } }
@keyframes fd-wiggle-now { 0%, 100% { transform: rotate(-3deg); } 30% { transform: rotate(-7deg) scale(1.04); } 55% { transform: rotate(1deg); } 80% { transform: rotate(-5deg); } }
@keyframes fd-slap { 0% { opacity: 0; transform: rotate(-10deg) scale(1.9); } 55% { opacity: 1; transform: rotate(2deg) scale(.94); } 78% { transform: rotate(-1deg) scale(1.03); } 100% { transform: none; } }
@keyframes fd-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes fd-pop { from { opacity: 0; transform: translateY(26px) scale(.86); } to { opacity: 1; transform: none; } }
@keyframes fd-banner { from { opacity: 0; transform: rotate(-6deg) scale(.8); } to { opacity: 1; transform: rotate(-1.2deg); } }
@keyframes fd-tile { from { opacity: 0; transform: translateY(22px) rotate(var(--tilt)) scale(.8); } to { opacity: 1; transform: rotate(var(--tilt)); } }
@keyframes fd-drift { from { transform: translateX(0); } to { transform: translateX(-50%); } }
`;
