// The opening animation of the Class Tablet app (and /join on a phone): Clark
// chose design "5D, the lightbulb moment" on 4 Dec 2026 (it was first shown
// as a published preview page, Portal Intros).
//
//   1. "Digital Learning Portal" rises in as outlines and fills white (~1.6 s).
//   2. The lightbulb in the background flickers on and a spark flies from it
//      to the floor, where it opens a portal (~0.9 s).
//   3. Each word leaps into the portal and bursts into sparks (~1.3 s).
//   4. The portal closes and the intro fades away, showing the keypad.
// About 4.5 s in all. A tap anywhere skips it. It plays once each time the
// app is opened (sessionStorage), never for a learner rejoining a class, a
// phone that scanned a class QR code, or a device set to reduce motion.
//
// The background is the app's own (public/learning_background.jpg), redrawn as
// shapes so the bulb can light up, with a separate portrait layout for phones
// and upright tablets (the landscape picture would crop the bulb off-screen).

import { useEffect, useRef, useState } from "react";

const WORDS = ["Digital", "Learning", "Portal"];
const SPARK = ["#f7941d", "#ef4a1e", "#1b4fb5", "#c4307d", "#ffb627", "#ffffff"];
const FONT_URL = "https://fonts.googleapis.com/css2?family=Archivo+Black&display=swap";
const SEEN_KEY = "dlp:intro-seen";

/** Whether the intro should play now (once per app open, not when reduced motion is set). */
export function shouldPlayIntro(): boolean {
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return sessionStorage.getItem(SEEN_KEY) !== "1";
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* private window: it may play again, which is harmless */
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const E = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => el.animate(frames, { fill: "forwards", ...opts });

export function PortalIntro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [portrait] = useState(() => typeof window !== "undefined" && window.innerHeight > window.innerWidth);
  const finished = useRef(false);

  const finish = (fast = false) => {
    if (finished.current) return;
    finished.current = true;
    markSeen();
    const el = root.current;
    if (!el) return onDone();
    el.getAnimations({ subtree: true }).forEach((a) => a.pause());
    E(el, [{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 160 : 320, easing: "ease-out" }).finished.then(onDone, onDone);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (!document.querySelector(`link[href="${FONT_URL}"]`)) {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = FONT_URL;
      document.head.appendChild(l);
    }
    let alive = true;
    const stage = el;
    const words = [...el.querySelectorAll<HTMLElement>(".pi-word")];
    const bulb = el.querySelector<SVGGElement>(".pi-bulb")!;
    const glass = bulb.querySelector<SVGPathElement>(".pi-glass")!;
    const rays = bulb.querySelector<SVGGElement>(".pi-rays")!;
    const back = el.querySelector<HTMLElement>(".pi-portal-back")!;
    const front = el.querySelector<HTMLElement>(".pi-portal-front")!;

    const sparks = (n: number) => {
      const s = stage.getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const d = document.createElement("div");
        d.className = "pi-spark" + (i % 3 === 0 ? " long" : "");
        d.style.background = SPARK[i % SPARK.length];
        stage.appendChild(d);
        const ang = -Math.PI * (0.08 + 0.84 * Math.random());
        const dist = Math.min(s.width, s.height * 1.4) * (0.07 + Math.random() * 0.2);
        const rot = (ang * 180) / Math.PI;
        E(d, [
          { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) rotate(${rot}deg) scale(.2)`, opacity: 0 },
        ], { duration: 480 + Math.random() * 320, easing: "cubic-bezier(.1,.7,.3,1)" }).finished.then(() => d.remove(), () => d.remove());
      }
    };
    const portal = (open: boolean, ms: number) =>
      Promise.all([back, front].map((p) => E(p, open
        ? [{ transform: "translate(-50%,-50%) scaleX(0)" }, { transform: "translate(-50%,-50%) scaleX(1.08)", offset: 0.7 }, { transform: "translate(-50%,-50%) scaleX(1)" }]
        : [{ transform: "translate(-50%,-50%) scaleX(1)" }, { transform: "translate(-50%,-50%) scaleX(0)" }],
        { duration: ms, easing: open ? "cubic-bezier(.2,.8,.2,1)" : "cubic-bezier(.6,0,.8,.2)" }).finished));

    const leap = (w: HTMLElement) => {
      const s = stage.getBoundingClientRect();
      const r = w.getBoundingClientRect();
      const dx = s.left + s.width / 2 - (r.left + r.width / 2);
      const dy = s.top + s.height * 0.8 - (r.top + r.height / 2);
      window.setTimeout(() => alive && sparks(24), 640);
      return E(w, [
        { transform: "translate(0,0)", opacity: 1 },
        { transform: `translate(${dx * 0.4}px, ${-r.height * 1.1}px) rotate(-8deg) scale(1.05)`, offset: 0.38, easing: "cubic-bezier(.2,.8,.4,1)" },
        { transform: `translate(${dx}px, ${dy - r.height * 0.3}px) rotate(6deg) scale(.5)`, offset: 0.8, easing: "cubic-bezier(.6,0,1,.6)" },
        { transform: `translate(${dx}px, ${dy}px) scale(.05)`, opacity: 0 },
      ], { duration: 800 }).finished;
    };

    (async () => {
      // Give the display font a moment (never more than 0.6 s): a fallback face still looks fine.
      await Promise.race([document.fonts?.load?.('400 40px "Archivo Black"') ?? Promise.resolve(), wait(600)]).catch(() => {});
      if (!alive) return;
      // 1. Outlines rise in letter by letter, then fill white with a warm glow.
      const chs = words.flatMap((w) => [...w.children]);
      await Promise.all(chs.map((c, i) => E(c, [{ opacity: 0, transform: "translateY(.4em) scale(.8)" }, { opacity: 1, transform: "none" }],
        { duration: 340, delay: i * 34, easing: "cubic-bezier(.2,.9,.3,1.3)" }).finished));
      await Promise.all(words.map((w, i) => E(w, [{ color: "transparent", textShadow: "0 0 0 rgba(247,148,29,0)" }, { color: "#ffffff", textShadow: "0 .06em .36em rgba(247,148,29,.75)" }],
        { duration: 360, delay: i * 80 }).finished));
      if (!alive) return;
      // 2. The bulb lights and fires a spark to the floor.
      E(glass, [{ fill: "#6b4410" }, { fill: "#ffb627", offset: 0.2 }, { fill: "#6b4410", offset: 0.32 }, { fill: "#ffd35c", offset: 0.5 }, { fill: "#ffd35c" }], { duration: 560 });
      E(rays, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1.25)", offset: 0.6 }, { opacity: 0.9, transform: "scale(1)" }], { duration: 560, easing: "ease-out" });
      E(bulb, [{ filter: "drop-shadow(0 0 0 rgba(255,182,39,0))" }, { filter: "drop-shadow(0 0 28px rgba(255,182,39,.95))" }], { duration: 560 });
      await wait(420);
      if (!alive) return;
      const s = stage.getBoundingClientRect();
      const b = bulb.getBoundingClientRect();
      const fx = b.left + b.width / 2 - s.left, fy = b.top + b.height * 0.35 - s.top;
      const fly = document.createElement("div");
      fly.className = "pi-spark pi-fly";
      fly.style.left = `${fx}px`;
      fly.style.top = `${fy}px`;
      stage.appendChild(fly);
      const tx = s.width / 2 - fx, ty = s.height * 0.8 - fy;
      await E(fly, [
        { transform: "translate(-50%,-50%)" },
        { transform: `translate(calc(-50% + ${tx * 0.5}px), calc(-50% + ${ty * 0.2 - s.height * 0.25}px))`, offset: 0.5 },
        { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(.4)`, opacity: 0.6 },
      ], { duration: 420, easing: "cubic-bezier(.4,0,.6,1)" }).finished.catch(() => {});
      fly.remove();
      if (!alive) return;
      sparks(10);
      await portal(true, 300);
      // 3. The words leap in, one after another.
      const gone: Promise<unknown>[] = [];
      for (const w of words) {
        gone.push(leap(w));
        await wait(230);
      }
      await Promise.all(gone).catch(() => {});
      if (!alive) return;
      // 4. Close, settle the bulb, and hand over to the keypad.
      await portal(false, 320);
      E(bulb, [{ filter: "drop-shadow(0 0 28px rgba(255,182,39,.95))" }, { filter: "drop-shadow(0 0 10px rgba(255,182,39,.6))" }], { duration: 300 });
      if (alive) finish();
    })();

    // If the device or app is put away mid-intro, just skip it.
    const hide = () => document.visibilityState === "hidden" && finish(true);
    document.addEventListener("visibilitychange", hide);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={root}
      className={`pi-root${portrait ? " pi-tall" : ""}`}
      role="presentation"
      onPointerDown={() => finish(true)}
      aria-label="Digital Learning Portal. Tap to skip."
    >
      <style>{CSS}</style>
      {portrait ? <ArtPortrait /> : <ArtLandscape />}
      <div className="pi-portal pi-portal-back" />
      <div className="pi-clip">
        <div className="pi-line">
          {WORDS.map((w) => (
            <span key={w} className="pi-word">
              {[...w].map((c, i) => (
                <span key={i} className="pi-ch">{c}</span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <div className="pi-portal pi-portal-front" />
      <div className="pi-skip">Tap to skip</div>
    </div>
  );
}

const CSS = `
.pi-root { position: fixed; inset: 0; z-index: 100; background: #031741; overflow: hidden; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.pi-art { position: absolute; inset: 0; width: 100%; height: 100%; }
.pi-clip { position: absolute; inset: 0 0 20% 0; overflow: hidden; z-index: 3; }
.pi-line { position: absolute; left: 0; right: 0; top: 42.5%; display: flex; justify-content: center; align-items: baseline; gap: .34em; padding: 0 3vw;
  font-family: "Archivo Black", "Archivo", Impact, "Arial Black", sans-serif; font-weight: 900; font-size: clamp(20px, min(6.2vw, 10vh), 120px); letter-spacing: .01em;
  color: transparent; -webkit-text-stroke: .034em #ffffff; white-space: nowrap; }
.pi-word { display: inline-block; will-change: transform, opacity; }
/* Upright phones and tablets: one word per line, big. */
.pi-tall .pi-line { top: 30%; flex-direction: column; align-items: center; gap: .08em; font-size: clamp(30px, min(13vw, 7.5vh), 130px); line-height: 1.05; }
.pi-ch { display: inline-block; white-space: pre; opacity: 0; }
.pi-portal { position: absolute; left: 50%; top: 80%; width: clamp(200px, 46vw, 760px); aspect-ratio: 5 / 1; transform: translate(-50%, -50%) scaleX(0); border-radius: 50%; pointer-events: none; }
.pi-portal-back { z-index: 2; background: radial-gradient(closest-side, #010818 52%, #0f2a6e 74%, rgba(27,79,181,0) 100%); box-shadow: 0 0 6vmin 1.5vmin rgba(247,148,29,.45); }
.pi-portal-front { z-index: 4; clip-path: inset(50% 0 0 0); border: max(3px, .6vmin) solid #f7941d; box-shadow: 0 .5vmin 3vmin rgba(239,74,30,.85), inset 0 -.5vmin 1.5vmin rgba(255,182,39,.6); }
.pi-spark { position: absolute; left: 50%; top: 80%; width: max(6px, 1.2vmin); height: max(6px, 1.2vmin); border-radius: 50%; pointer-events: none; z-index: 5; }
.pi-spark.long { width: max(12px, 2.6vmin); height: max(4px, .7vmin); border-radius: 3px; }
.pi-fly { width: max(10px, 2.2vmin); height: max(10px, 2.2vmin); background: #ffd35c; box-shadow: 0 0 2.6vmin #ffb627; }
.pi-skip { position: absolute; right: max(12px, 2vmin); bottom: max(12px, 2vmin); z-index: 6; color: rgba(243,246,255,.55); font: 600 clamp(12px, 1.8vmin, 16px) system-ui, sans-serif; letter-spacing: .04em; }
.pi-bulb .pi-rays { opacity: 0; transform-box: fill-box; transform-origin: center; }
`;

/** Shared pieces of the drawing: the lightbulb and the two waves' colours. */
function Defs() {
  return (
    <defs>
      <linearGradient id="pi-w1" x1="0" x2="1"><stop offset="0" stopColor="#c4307d" /><stop offset=".55" stopColor="#7a3aa8" /><stop offset="1" stopColor="#1b4fb5" /></linearGradient>
      <linearGradient id="pi-w2" x1="0" x2="1"><stop offset="0" stopColor="#c4307d" /><stop offset=".6" stopColor="#ef4a1e" /><stop offset="1" stopColor="#f7941d" /></linearGradient>
    </defs>
  );
}
function Bulb({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g className="pi-bulb" transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="pi-rays" stroke="#ffb627" strokeWidth="7" strokeLinecap="round">
        <line x1="0" y1="-118" x2="0" y2="-94" /><line x1="-64" y1="-96" x2="-50" y2="-78" /><line x1="64" y1="-96" x2="50" y2="-78" />
        <line x1="-92" y1="-40" x2="-72" y2="-36" /><line x1="92" y1="-40" x2="72" y2="-36" />
      </g>
      <path className="pi-glass" fill="#6b4410" d="M0 -82 C36 -82 58 -56 58 -26 C58 2 38 16 30 36 H-30 C-38 16 -58 2 -58 -26 C-58 -56 -36 -82 0 -82 Z" />
      <path fill="none" stroke="#ffd27a" strokeWidth="5" d="M-12 30 V0 C-12 -18 12 -18 12 0 V30" />
      <rect x="-28" y="38" width="56" height="12" rx="4" fill="#1b4fb5" /><rect x="-24" y="52" width="48" height="12" rx="4" fill="#1b4fb5" />
      <rect x="-14" y="66" width="28" height="9" rx="4" fill="#0f2a6e" />
    </g>
  );
}

/** The background as on a landscape screen (matches public/learning_background.jpg). */
function ArtLandscape() {
  return (
    <svg className="pi-art" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Defs />
      <path fill="#f7941d" d="M0 0 H460 C420 70 380 120 310 150 C230 185 220 260 150 300 C90 335 40 330 0 360 Z" />
      <path fill="#1b4fb5" d="M0 0 H350 C330 70 290 105 225 120 C150 140 160 210 95 235 C55 250 25 240 0 250 Z" />
      <circle cx="745" cy="40" r="118" fill="#ef4a1e" />
      <circle cx="1130" cy="-12" r="92" fill="#1b4fb5" />
      <path fill="#ef4a1e" d="M1600 0 V420 C1530 430 1440 400 1400 340 C1350 270 1400 200 1360 150 C1320 100 1390 20 1480 0 Z" />
      <path fill="none" stroke="url(#pi-w1)" strokeWidth="22" strokeLinecap="round" d="M1030 560 C1080 520 1110 440 1200 455 C1290 470 1300 520 1380 470 C1450 425 1500 360 1600 350" />
      <path fill="none" stroke="url(#pi-w2)" strokeWidth="22" strokeLinecap="round" d="M1090 600 C1140 560 1180 500 1260 520 C1340 540 1360 590 1440 540 C1500 500 1550 470 1600 465" />
      <path fill="#ef4a1e" d="M0 560 C80 560 170 600 200 680 C230 760 200 830 230 900 C245 950 220 990 200 1000 H0 Z" />
      <circle cx="660" cy="1040" r="108" fill="#1b4fb5" />
      <path fill="#f7941d" d="M1600 600 C1480 600 1430 640 1340 650 C1240 660 1150 690 1110 780 C1070 870 1030 930 1000 1000 H1600 Z" />
      <path fill="#1b4fb5" d="M1600 820 C1530 800 1460 820 1420 880 C1390 925 1380 970 1385 1000 H1600 Z" />
      <Bulb x={300} y={800} />
    </svg>
  );
}

/** The same background rearranged for an upright phone or tablet, so nothing is cropped away. */
function ArtPortrait() {
  return (
    <svg className="pi-art" viewBox="0 0 1000 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Defs />
      <path fill="#f7941d" d="M0 0 H330 C300 60 270 100 215 125 C160 150 150 205 100 235 C60 260 30 255 0 280 Z" />
      <path fill="#1b4fb5" d="M0 0 H250 C235 55 205 85 160 97 C105 112 112 165 66 185 C38 197 18 190 0 196 Z" />
      <circle cx="500" cy="10" r="95" fill="#ef4a1e" />
      <circle cx="770" cy="-20" r="80" fill="#1b4fb5" />
      <path fill="#ef4a1e" d="M1000 0 V330 C945 338 880 312 850 265 C815 210 850 160 822 120 C792 80 842 18 905 0 Z" />
      <path fill="none" stroke="url(#pi-w1)" strokeWidth="18" strokeLinecap="round" d="M560 1000 C600 965 625 900 700 912 C775 924 785 965 850 925 C905 890 945 840 1000 832" />
      <path fill="none" stroke="url(#pi-w2)" strokeWidth="18" strokeLinecap="round" d="M610 1035 C650 1000 680 950 745 966 C810 982 828 1022 892 982 C942 950 970 925 1000 922" />
      <path fill="#ef4a1e" d="M0 1130 C70 1130 140 1165 165 1230 C190 1300 165 1360 190 1420 C205 1470 185 1560 170 1600 H0 Z" />
      <circle cx="470" cy="1660" r="100" fill="#1b4fb5" />
      <path fill="#f7941d" d="M1000 1330 C915 1330 880 1360 815 1368 C745 1376 685 1398 655 1462 C628 1525 600 1570 585 1600 H1000 Z" />
      <path fill="#1b4fb5" d="M1000 1480 C950 1468 900 1482 872 1525 C852 1557 846 1585 848 1600 H1000 Z" />
      <Bulb x={270} y={1410} s={0.9} />
    </svg>
  );
}
