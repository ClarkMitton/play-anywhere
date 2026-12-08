// The SCREEN'D logo (option 29, "Blue v Red", chosen 7 Dec 2026).
//
// The icon: a royal wall screen split by a yellow zigzag into Blue and Red
// halves, with a table screen either side in the team colours. The wordmark:
// SCREEN'D in Titan One on a royal sticker box (cream die-cut edge, slight
// tilt, flame shadow), the apostrophe a small flame sticker tab.
//
// Static files of the icon alone are in public/brand/ (app icon, and the icon
// for dark and light grounds). Size the logo with the font size of its parent
// or the `size` prop; everything is in em.

import { Link } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";

/**
 * The logo as a way home (Clark, 8 Dec 2026: "clicking SCREEN'D anywhere takes
 * you back to the home page"). Used on staff, admin and sign-in pages only:
 * never on the Host, a touch screen or a slide, where one stray tap would take
 * a room out of its lesson.
 */
export function ScreendHome({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <Link
      to="/"
      aria-label="SCREEN'D: home page"
      title="Home page"
      className={`inline-block no-underline transition-transform hover:-rotate-2 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffd30c] ${className}`}
    >
      {children}
    </Link>
  );
}

const N = "#021841", B = "#1b4fb5", F = "#f44614", Y = "#ffd30c", C = "#fff4e3";

/** The icon alone. `ground` is the colour behind it: it sets the outline and the stand. */
export function ScreendIcon({ ground = "dark", className = "", style }: { ground?: "dark" | "light"; className?: string; style?: CSSProperties }) {
  const gr = ground === "dark" ? N : C;
  const fg = ground === "dark" ? C : N;
  return (
    <svg viewBox="0 0 100 100" className={className} style={{ overflow: "visible", ...style }} role="img" aria-label="SCREEN'D">
      <g transform="rotate(-10 14 53)"><rect x="2" y="32" width="24" height="42" rx="5" fill={B} /><rect x="4.5" y="42" width="7.5" height="5" rx="2.5" fill={C} /></g>
      <g transform="rotate(10 86 53)"><rect x="74" y="32" width="24" height="42" rx="5" fill={F} /><rect x="88" y="42" width="7.5" height="5" rx="2.5" fill={C} /></g>
      <rect x="14" y="14" width="72" height="58" rx="8" fill={B} stroke={gr} strokeWidth="5" />
      <path d="M55 14 H78 Q86 14 86 22 V64 Q86 72 78 72 H47 L57 45 L45 37Z" fill={F} />
      <path d="M55 14 L45 37 L57 45 L47 72" fill="none" stroke={Y} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="47.5" y="72" width="5" height="7" fill={fg} /><rect x="38" y="78" width="24" height="5" rx="2.5" fill={fg} />
    </svg>
  );
}

/** The boxed SCREEN'D wordmark, with its sticker-tab apostrophe. */
export function ScreendWordmark({ style }: { style?: CSSProperties }) {
  return (
    <span
      aria-label="SCREEN'D"
      className="inline-block whitespace-nowrap"
      style={{
        fontFamily: '"Titan One", "Lexend", system-ui, sans-serif', fontWeight: 400, lineHeight: 1,
        color: C, background: B, borderRadius: "0.38em", padding: "0.26em 0.5em 0.2em", letterSpacing: "0.02em",
        border: `0.09em solid ${C}`, boxShadow: `0 0 0 0.03em ${N}, 0.13em 0.15em 0 0.03em ${F}`,
        transform: "rotate(-3deg)", ...style,
      }}
    >
      <span aria-hidden="true">SCREEN</span>
      <svg viewBox="0 0 20 30" aria-hidden="true" style={{ display: "inline-block", width: "0.3em", height: "0.46em", verticalAlign: "0.24em", margin: "0 0.03em" }}>
        <rect x="4" y="3" width="11" height="20" rx="4" fill={F} stroke={C} strokeWidth="3" transform="rotate(14 10 13)" />
      </svg>
      <span aria-hidden="true">D</span>
    </span>
  );
}

/**
 * The app icon as a sticker (midnight tile, cream edge, flame shadow), the
 * same drawing as public/brand/screend-app-icon.svg.
 */
export function ScreendAppIcon({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="-6 -6 112 112" className={className} style={style} role="img" aria-label="SCREEN'D">
      <g transform="rotate(-6 50 50)">
        <rect x="9" y="10" width="88" height="88" rx="20" fill={F} />
        <rect x="4" y="4" width="88" height="88" rx="20" fill={N} stroke={C} strokeWidth="5" />
        <g transform="translate(9 9) scale(.78)">
          <g transform="rotate(-10 14 53)"><rect x="2" y="32" width="24" height="42" rx="5" fill={B} /><rect x="4.5" y="42" width="7.5" height="5" rx="2.5" fill={C} /></g>
          <g transform="rotate(10 86 53)"><rect x="74" y="32" width="24" height="42" rx="5" fill={F} /><rect x="88" y="42" width="7.5" height="5" rx="2.5" fill={C} /></g>
          <rect x="14" y="14" width="72" height="58" rx="8" fill={B} stroke={N} strokeWidth="5" />
          <path d="M55 14 H78 Q86 14 86 22 V64 Q86 72 78 72 H47 L57 45 L45 37Z" fill={F} />
          <path d="M55 14 L45 37 L57 45 L47 72" fill="none" stroke={Y} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="47.5" y="72" width="5" height="7" fill={C} /><rect x="38" y="78" width="24" height="5" rx="2.5" fill={C} />
        </g>
      </g>
    </svg>
  );
}

/**
 * The small mark in the bottom-right corner of every big-screen slide,
 * sitting on the corner blob like a TV channel's logo. Big screen only:
 * learner screens stay clear. Every other corner of the big screen is in use
 * (activity label top left, timer and class code top right, activity
 * progress bottom left, the slide controls bottom centre).
 */
export function ScreendCorner({ fixed = true }: { fixed?: boolean }) {
  return (
    <ScreendAppIcon
      className={`${fixed ? "fixed" : "absolute"} pointer-events-none z-30`}
      style={{ right: "max(1.6vmin, 10px)", bottom: "max(1.6vmin, 10px)", width: "clamp(40px, 7vmin, 96px)", height: "clamp(40px, 7vmin, 96px)" }}
    />
  );
}

/**
 * The full logo. `stacked` puts the icon on top of the wordmark (the chosen
 * square lockup); `inline` puts it beside, for headers.
 */
export function ScreendLogo({ layout = "stacked", ground = "dark", size, className = "" }: {
  layout?: "stacked" | "inline"; ground?: "dark" | "light"; size?: string; className?: string;
}) {
  if (layout === "inline")
    return (
      <span className={`inline-flex items-center gap-[0.35em] ${className}`} style={{ fontSize: size }}>
        <ScreendIcon ground={ground} style={{ width: "1.9em", height: "1.9em" }} />
        <ScreendWordmark style={{ fontSize: "0.8em" }} />
      </span>
    );
  return (
    <span className={`inline-flex flex-col items-center ${className}`} style={{ fontSize: size }}>
      <ScreendIcon ground={ground} style={{ width: "2.6em", height: "2.6em", position: "relative", zIndex: 1 }} />
      <ScreendWordmark style={{ marginTop: "-0.35em", fontSize: "1.02em" }} />
    </span>
  );
}
