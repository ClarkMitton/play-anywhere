// A designed slide, drawn in the SCREEN'D brand kit.
//
// Everything comes from the room's background (public/learning_background.jpg):
// midnight ground, royal blue, flame, amber, magenta and the lightbulb yellow,
// in Lexend only. Photos are cut into the background's blob shape with a
// coloured edge, numbers sit in small blobs, and the background art itself is
// part of the slide rather than a frame around it.
//
// Three grounds: Hero (the full background) for covers and the paper look,
// Stage (midnight with two corner blobs) for teaching slides.
//
// Five looks, kept by name because lessons already store them, each now a
// brand mood: clean (midnight and amber, the default), paper (a cream card on
// Hero for reading), bold (flame, louder), calm (royal blue, larger words) and
// night (deep midnight and magenta). Six layouts: cover, split, steps,
// statement, compare, question. The big screen shows 16:9; the portrait touch
// screens show the same words re-flowed tall. Every size is in container
// units, so the same card works full screen, in the designer and as a
// thumbnail.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ScreendLogo } from "@/components/ScreendLogo";

export const LOOKS = ["clean", "paper", "bold", "calm", "night"] as const;
export const LAYOUTS = ["cover", "split", "steps", "statement", "compare", "question"] as const;
export type Look = (typeof LOOKS)[number];
export type Layout = (typeof LAYOUTS)[number];

export const LOOK_LABELS: Record<Look, string> = {
  clean: "Midnight (default)",
  paper: "Paper: cream card for reading",
  bold: "Flame: game show energy",
  calm: "Royal blue: calm, larger words",
  night: "Night: mystery and missions",
};
export const LAYOUT_LABELS: Record<Layout, string> = {
  cover: "Cover: title over a photo",
  split: "Picture and words",
  steps: "Numbered steps",
  statement: "Big statement",
  compare: "Compare two things",
  question: "Question to discuss",
};

export type DesignedSlideContent = {
  type: "designed_slide";
  layout: Layout;
  look?: Look;
  kicker?: string;
  title: string;
  text?: string;
  points?: string[];
  columns?: { heading: string; text: string }[];
  chip?: string;
  image_url?: string;
  /** What photo to find, for a slide built before its picture is chosen. */
  image_search?: string;
  /** The photo's credit (Openverse pictures must show one), drawn small in a corner. */
  image_credit?: string;
  /** The photo's frame. "auto" (or unset) picks one from the photo's own shape. */
  image_frame?: PhotoFrame;
};

/**
 * The frame family. Every frame has the coloured edge of the look; the three
 * blobs share the background's uneven shape, the screen is a wall screen on
 * the logo's stand. Auto: wide for landscape photos, tall for portrait ones,
 * square for anything in between.
 */
export const PHOTO_FRAMES = ["auto", "wide", "tall", "square", "screen"] as const;
export type PhotoFrame = (typeof PHOTO_FRAMES)[number];
export const PHOTO_FRAME_LABELS: Record<PhotoFrame, string> = {
  auto: "Automatic (from the photo's shape)",
  wide: "Wide blob",
  tall: "Tall blob",
  square: "Round blob",
  screen: "On a screen",
};
/** The frame for a photo of width/height `ratio`. */
export function frameForRatio(ratio: number | null | undefined): Exclude<PhotoFrame, "auto"> {
  if (!ratio || !isFinite(ratio)) return "wide";
  if (ratio >= 1.2) return "wide";
  if (ratio <= 0.85) return "tall";
  return "square";
}

const BLOB = "47% 53% 61% 39% / 45% 39% 61% 55%";

const CSS = `
.ds { --navy:#021841; --navy-2:#0a2456; --navy-3:#13306b; --blue:#1b4fb5; --orange:#f44614; --amber:#fd9404; --magenta:#c4307d; --bulb:#ffd30c; --cream:#fff4e3; --ink:#f4f1ff;
  container-type: inline-size; position: relative; overflow: hidden; background: var(--ground); color: var(--fg); font-family: "Lexend", system-ui, "Segoe UI", sans-serif; font-weight: 500; }
.ds * { box-sizing: border-box; }
.ds h3 { font-weight: 800; margin: 0; line-height: 1.06; letter-spacing: -0.01em; overflow-wrap: anywhere; text-wrap: balance; font-size: calc(var(--hs) * var(--ts, 1)); }
.ds .k { align-self: flex-start; font-size: 1.9cqw; font-weight: 700; text-transform: uppercase; letter-spacing: .09em; color: var(--accent); background: var(--kbg, #021841); padding: .6cqw 1.6cqw; margin-left: -1.6cqw; border-radius: 99px; }
.ds.paper .k { --kbg: transparent; }
.ds.paper.ds-cover .k { --kbg: #021841; }
.ds p, .ds li { font-size: calc(2.5cqw * var(--bs, 1)); line-height: 1.38; margin: 0; }
.ds .chip { align-self: flex-start; background: var(--chip); color: var(--chipfg); font-weight: 700; font-size: 2cqw; padding: .9cqw 2.2cqw; border-radius: 99px; }
.ds-bg { position: absolute; inset: 0; pointer-events: none; }
.ds-bg.hero { background: var(--navy) url("/learning_background.jpg") center / cover no-repeat; }
.ds-bg.stage { background: var(--ground); }
.ds-bg.stage::before, .ds-bg.stage::after { content: ""; position: absolute; border-radius: ${BLOB}; }
.ds-bg.stage::before { width: var(--b1w, 34cqw); height: calc(var(--b1w, 34cqw) * .76); left: -13cqw; top: -12cqw; background: var(--blobA); }
.ds-bg.stage::after { width: var(--b2w, 24cqw); height: calc(var(--b2w, 24cqw) * .76); right: -11cqw; bottom: -11cqw; background: var(--blobB); }
.ds-card { position: absolute; inset: 5cqw 6cqw; background: var(--cream); border-radius: 2.4cqw; border-left: 1.2cqw solid var(--orange); box-shadow: 0 1.2cqw 4cqw rgba(2,24,65,.45); }
/* The space a layout gives its photo; the frame inside takes the photo's shape. */
.ds .pbox { position: absolute; container-type: size; display: grid; place-items: center; }
.ds .ring { position: relative; background: var(--ring); padding: 2.6cqmin; border-radius: ${BLOB}; }
.ds .ph { width: 100%; height: 100%; border-radius: inherit; background-size: cover; background-position: center; background-color: var(--navy-2); }
.ds .ring.f-wide { width: min(100cqw, calc(100cqh * 1.45)); height: min(100cqh, calc(100cqw / 1.45)); }
.ds .ring.f-tall { width: min(100cqw, calc(100cqh * 0.76)); height: min(100cqh, calc(100cqw / 0.76)); border-radius: 58% 42% 46% 54% / 40% 52% 48% 60%; }
.ds .ring.f-square { width: min(96cqw, 96cqh); height: min(96cqw, 96cqh); border-radius: 52% 48% 55% 45% / 47% 55% 45% 53%; }
/* A wall screen on the logo's stand: the stand hangs below, so the screen keeps room for it. */
.ds .ring.f-screen { width: min(100cqw, calc(84cqh * 1.6)); height: min(84cqh, calc(100cqw / 1.6)); border-radius: 7% / 11%; margin-bottom: 14cqh; }
.ds .ring.f-screen .ph { border-radius: 5% / 8%; }
.ds .ring.f-screen::before { content: ""; position: absolute; left: 50%; top: 100%; width: 7%; height: 8cqh; transform: translateX(-50%); background: var(--ring); }
.ds .ring.f-screen::after { content: ""; position: absolute; left: 50%; top: calc(100% + 7cqh); width: 34%; height: 5cqh; transform: translateX(-50%); background: var(--ring); border-radius: 99px; }
.ds .t, .ds .in { position: absolute; display: flex; flex-direction: column; justify-content: center; gap: 2cqw; z-index: 1; }
.ds .in { inset: 0; padding: 6cqw 7cqw; }
.ds.paper .in, .ds.paper .t { color: var(--navy); }
.ds.paper .in { inset: 5cqw 6cqw; padding: 3.5cqw 5cqw 3.5cqw 6cqw; }
.ds ul { margin: 0; padding: 0; list-style: none; display: grid; gap: 1.2cqw; }
.ds ul li { display: flex; gap: 1.4cqw; align-items: baseline; }
.ds ul li::before { content: ""; flex: 0 0 1.4cqw; height: 1.4cqw; border-radius: 50%; background: var(--m1); transform: translateY(-.15cqw); }
/* Numbered blobs, cycling through the brand colours */
.ds ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.5cqw; }
.ds ol li { background: var(--panel); border-radius: 1.6cqw; padding: 1.5cqw 1.8cqw; display: flex; gap: 1.5cqw; align-items: center; font-size: calc(2.05cqw * var(--bs, 1)); line-height: 1.28; }
.ds ol li b { flex: 0 0 4.6cqw; height: 4.6cqw; display: grid; place-items: center; font-size: 2.3cqw; font-weight: 800; border-radius: ${BLOB}; background: var(--m1); color: var(--m1fg); }
.ds ol li:nth-child(3n+2) b { background: var(--m2); color: var(--m2fg); }
.ds ol li:nth-child(3n) b { background: var(--m3); color: var(--m3fg); }
.ds ol.c5 li:last-child { grid-column: 1 / -1; }
/* cover */
.ds-cover { --hs: 7.4cqw; }
.ds-cover .t { left: 6cqw; top: 0; bottom: 0; width: 46cqw; color: var(--ink); gap: 1.8cqw; }
.ds-cover.noimg .t { width: 70cqw; }
.ds-cover .k { color: var(--amber); margin-left: 0; }
/* The SCREEN'D logo sits above the title on covers (the lesson's first slide). */
.ds .brand { align-self: flex-start; margin: 0 0 1.2cqw -1.2cqw; background: #021841; border-radius: 99px; padding: .7cqw 1.6cqw .7cqw 1cqw; }
.ds-tall .brand { margin: 0 0 2cqw -2cqw; padding: 1.4cqw 3cqw 1.4cqw 2cqw; }
.ds-cover p { font-size: 2.4cqw; }
.ds-cover .pbox { right: 3cqw; top: 9%; width: 44cqw; height: 82%; }
/* split and question */
.ds-split { --hs: 5cqw; }
.ds-split .pbox { left: 4cqw; top: 9%; width: 42cqw; height: 82%; }
.ds-split .t { right: 6cqw; top: 0; bottom: 0; width: 44cqw; }
.ds-question { --hs: 6.2cqw; }
.ds-question .t { left: 7cqw; top: 0; bottom: 0; width: 72cqw; }
.ds-question.img { --hs: 5cqw; }
.ds-question.img .t { width: 46cqw; }
.ds-question .pbox { right: 4cqw; top: 11%; width: 38cqw; height: 78%; }
.ds-question .bulb { position: absolute; right: 8cqw; bottom: 7cqw; width: 9cqw; z-index: 1; }
.ds.paper.ds-question .t, .ds.paper.ds-split .t { color: var(--navy); }
/* steps, statement, compare */
.ds-steps { --hs: 4.6cqw; }
.ds-steps .in { justify-content: center; }
.ds-statement { --hs: 6.4cqw; }
.ds-statement .in { padding: 6cqw 10cqw; }
.ds-statement p { font-size: calc(2.7cqw * var(--bs, 1)); max-width: 66cqw; }
.ds-compare { --hs: 4.6cqw; }
.ds-compare .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 2cqw; }
.ds-compare .col { border-radius: 2cqw; padding: 2.2cqw 2.6cqw; background: var(--colA); color: var(--colAfg); }
.ds-compare .col + .col { background: var(--colB); color: var(--colBfg); }
.ds .col h4 { margin: 0 0 1cqw; font-size: 3.1cqw; font-weight: 800; }
.ds .col p { white-space: pre-line; font-size: calc(2.2cqw * var(--bs, 1)); }
/* Portrait: picture on top, words below */
.ds-tall { aspect-ratio: 9 / 16; --b1w: 48cqw; --b2w: 56cqw; }
.ds-tall .ds-bg.stage::before { left: -22cqw; top: -24cqw; }
.ds-tall ol.many { gap: 1.8cqw; }
.ds-tall ol.many li { font-size: calc(4cqw * var(--bs, 1)); padding: 2.2cqw 3cqw; }
.ds-tall ol.many li b { flex-basis: 7.4cqw; height: 7.4cqw; font-size: 3.8cqw; }
.ds-tall .ds-bg.stage::after { right: -24cqw; bottom: -22cqw; }
.ds-tall .ds-card { inset: 6cqw; border-left-width: 2.4cqw; border-radius: 5cqw; }
.ds-tall .stack { position: absolute; inset: 0; display: flex; flex-direction: column; z-index: 1; padding: 10cqw 9cqw 12cqw; gap: 5cqw; }
.ds-tall.paper .stack { padding: 14cqw 12cqw; color: var(--navy); }
.ds-tall .pbox { position: relative; inset: auto; flex: 0 0 auto; width: 80cqw; height: 60cqw; align-self: center; }
.ds-tall .pbox.is-tall { height: 78cqw; }
.ds-tall .t { position: static; width: auto; flex: 1; justify-content: center; gap: 4.4cqw; }
.ds-tall .k { font-size: 4.2cqw; padding: 1.2cqw 3cqw; margin-left: -3cqw; }
.ds-tall.ds-cover .k { margin-left: 0; }
.ds-tall h3 { font-size: calc(10cqw * var(--ts, 1)); }
.ds-tall p, .ds-tall li { font-size: calc(5.6cqw * var(--bs, 1)); }
.ds-tall ul { gap: 2.6cqw; }
.ds-tall ul li { gap: 3cqw; }
.ds-tall ul li::before { flex-basis: 3cqw; height: 3cqw; }
.ds-tall ol { grid-template-columns: 1fr !important; gap: 2.6cqw; }
.ds-tall ol li { font-size: calc(4.8cqw * var(--bs, 1)); padding: 3cqw 3.6cqw; gap: 3.4cqw; border-radius: 3.4cqw; }
.ds-tall ol li b { flex-basis: 9cqw; height: 9cqw; font-size: 4.6cqw; }
.ds-tall ol.c5 li:last-child { grid-column: auto; }
.ds-tall .cols { display: grid; grid-template-columns: 1fr; gap: 3cqw; }
.ds-tall .col { border-radius: 3.6cqw; padding: 4cqw 4.6cqw; background: var(--colA); color: var(--colAfg); }
.ds-tall .col + .col { background: var(--colB); color: var(--colBfg); }
.ds-tall .col h4 { font-size: 6cqw; margin-bottom: 1.6cqw; }
.ds-tall .col p { font-size: calc(4.6cqw * var(--bs, 1)); }
.ds-tall .chip { font-size: 4.6cqw; padding: 2.2cqw 5cqw; }
.ds-tall .bulb { position: static; width: 18cqw; align-self: flex-end; }
/* The five looks */
.ds.clean { --ground:#021841; --fg:#f4f1ff; --accent:#fd9404; --chip:#fd9404; --chipfg:#021841; --panel:#0a2456; --ring:#fd9404;
  --m1:#fd9404; --m1fg:#021841; --m2:#f44614; --m2fg:#fff; --m3:#1b4fb5; --m3fg:#fff;
  --blobA:linear-gradient(135deg,#1b4fb5 55%,#fd9404 56%); --blobB:linear-gradient(315deg,#f44614,#fd9404);
  --colA:#f44614; --colAfg:#fff; --colB:#1b4fb5; --colBfg:#fff; }
.ds.paper { --ground:#021841; --fg:#021841; --accent:#f44614; --chip:#f44614; --chipfg:#fff; --panel:#ffe6c2; --ring:#f44614;
  --m1:#f44614; --m1fg:#fff; --m2:#fd9404; --m2fg:#021841; --m3:#1b4fb5; --m3fg:#fff;
  --colA:#f44614; --colAfg:#fff; --colB:#1b4fb5; --colBfg:#fff; }
.ds.bold { --ground:#021841; --fg:#f4f1ff; --accent:#ff8a66; --chip:#f44614; --chipfg:#fff; --panel:#0a2456; --ring:#f44614; --b1w:44cqw; --b2w:34cqw;
  --m1:#f44614; --m1fg:#fff; --m2:#fd9404; --m2fg:#021841; --m3:#ffd30c; --m3fg:#021841;
  --blobA:linear-gradient(135deg,#f44614 50%,#fd9404 51%); --blobB:linear-gradient(315deg,#fd9404,#f44614);
  --colA:#f44614; --colAfg:#fff; --colB:#fd9404; --colBfg:#021841; }
.ds.calm { --ground:#021841; --fg:#f4f1ff; --accent:#8fb2ff; --chip:#1b4fb5; --chipfg:#fff; --panel:#0a2456; --ring:#1b4fb5; --bs:1.12;
  --m1:#1b4fb5; --m1fg:#fff; --m2:#fd9404; --m2fg:#021841; --m3:#8fb2ff; --m3fg:#021841;
  --blobA:#1b4fb5; --blobB:linear-gradient(315deg,#1b4fb5,#3a6fd8);
  --colA:#1b4fb5; --colAfg:#fff; --colB:#fd9404; --colBfg:#021841; }
.ds.night { --kbg:#010d26; --ground:radial-gradient(ellipse at 70% 20%,#2a0f4a 0%,#010d26 60%); --fg:#f4f1ff; --accent:#f07ab6; --chip:#c4307d; --chipfg:#fff; --panel:rgba(196,48,125,.16); --ring:#c4307d;
  --m1:#c4307d; --m1fg:#fff; --m2:#1b4fb5; --m2fg:#fff; --m3:#fd9404; --m3fg:#021841;
  --blobA:linear-gradient(135deg,#1b4fb5 50%,#c4307d 51%); --blobB:#c4307d;
  --colA:#c4307d; --colAfg:#fff; --colB:#1b4fb5; --colBfg:#fff; }
.ds.night h3 { text-shadow: 0 0 3cqw rgba(196,48,125,.45); }
/* A photo's credit, small in the bottom-left corner (Openverse licences ask for it). */
.ds .credit { position: absolute; left: 1.6cqw; bottom: 1.1cqw; z-index: 2; max-width: 60%; font-size: 1.05cqw; line-height: 1.2; color: #f4f1ff; background: rgba(2,24,65,.72); padding: .3cqw .9cqw; border-radius: 99px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ds-tall .credit { left: 3cqw; bottom: 2.2cqw; max-width: 90%; font-size: 2.3cqw; padding: .6cqw 1.8cqw; }
`;

/** Adds the styles to the page once. Lexend is loaded by the app shell. */
function useDesignedSlideStyles() {
  useEffect(() => {
    if (typeof document === "undefined" || document.getElementById("ds-styles-v2")) return;
    document.getElementById("ds-styles")?.remove();
    const style = document.createElement("style");
    style.id = "ds-styles-v2";
    style.textContent = CSS;
    document.head.appendChild(style);
  }, []);
}

const lines = (c: DesignedSlideContent) => (c.points ?? []).map((p) => p.trim()).filter(Boolean).slice(0, 6);

/** Long titles step down in size so they never run off the card. */
function titleScale(title: string, tall: boolean) {
  const n = title.length;
  if (tall) return n <= 30 ? 1 : n <= 60 ? 0.8 : 0.66;
  return n <= 28 ? 1 : n <= 55 ? 0.86 : n <= 90 ? 0.72 : 0.6;
}

/** Steps fill a sensible grid: never one long row that runs off the edge. */
function stepColumns(n: number) {
  if (n <= 3) return n;
  if (n === 4 || n === 5) return 2;
  return 3;
}

/** How wide a picture is for its height, read from the picture itself (null until it loads). */
function usePhotoRatio(url?: string): number | null {
  const [ratio, setRatio] = useState<{ url: string; r: number } | null>(null);
  useEffect(() => {
    if (!url || typeof Image === "undefined") return;
    let live = true;
    const img = new Image();
    img.onload = () => { if (live && img.naturalHeight) setRatio({ url, r: img.naturalWidth / img.naturalHeight }); };
    img.src = url;
    return () => { live = false; };
  }, [url]);
  return ratio && ratio.url === url ? ratio.r : null;
}

function Photo({ url, frame }: { url: string; frame: Exclude<PhotoFrame, "auto"> }) {
  return (
    <div className={`pbox ${frame === "tall" ? "is-tall" : ""}`}>
      <div className={`ring f-${frame}`}><div className="ph" style={{ backgroundImage: `url("${url}")` }} /></div>
    </div>
  );
}

function Bulb() {
  return (
    <svg className="bulb" viewBox="0 0 100 130" aria-hidden="true">
      <g stroke="#ffd30c" strokeWidth="5" strokeLinecap="round"><path d="M50 4v12M14 22l8 8M86 22l-8 8M2 56h12M98 56h-12" /></g>
      <path d="M50 26c-18 0-30 13-30 29 0 12 7 19 12 25 3 4 4 7 4 11h28c0-4 1-7 4-11 5-6 12-13 12-25 0-16-12-29-30-29z" fill="#fd9404" />
      <rect x="36" y="96" width="28" height="9" rx="3" fill="#1b4fb5" />
      <rect x="38" y="107" width="24" height="9" rx="3" fill="#1b4fb5" />
    </svg>
  );
}

/** The card itself, filling the width it is given. */
export function DesignedSlideCard({ content: c, tall = false, className = "" }: { content: DesignedSlideContent; tall?: boolean; className?: string }) {
  useDesignedSlideStyles();
  const look = LOOKS.includes(c.look as Look) ? (c.look as Look) : "clean";
  const layout = LAYOUTS.includes(c.layout) ? c.layout : "statement";
  const points = lines(c);
  const columns = (c.columns ?? []).filter((col) => col?.heading || col?.text).slice(0, 2);
  const img = c.image_url && (layout === "cover" || layout === "split" || layout === "question") ? c.image_url : undefined;
  const ratio = usePhotoRatio(img);
  const frameShape = c.image_frame && c.image_frame !== "auto" ? c.image_frame : frameForRatio(ratio);
  // A split with no picture reads as a statement.
  const shape: Layout = layout === "split" && !img ? "statement" : layout;
  const paper = look === "paper" && shape !== "cover";
  const ground = shape === "cover" || paper ? "hero" : "stage";
  const style = { ["--ts" as string]: titleScale(c.title ?? "", tall) } as CSSProperties;

  const kicker = c.kicker ? <div className="k">{c.kicker}</div> : null;
  const chip = c.chip ? <div className="chip">{c.chip}</div> : null;
  const cols = stepColumns(points.length);
  const body = (
    <>
      {c.text && <p>{c.text}</p>}
      {shape === "steps" && points.length > 0 && (
        <ol className={`${points.length === 5 ? "c5" : ""} ${points.length > 4 ? "many" : ""}`} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {points.map((p, i) => <li key={i}><b>{i + 1}</b><span>{p}</span></li>)}
        </ol>
      )}
      {shape !== "steps" && points.length > 0 && <ul>{points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
      {shape === "compare" && columns.length > 0 && (
        <div className="cols">
          {columns.map((col, i) => <div className="col" key={i}><h4>{col.heading}</h4><p>{col.text}</p></div>)}
        </div>
      )}
      {chip}
    </>
  );

  if (tall) {
    return (
      <div className={`ds ds-tall ds-${shape} ${look} ${className}`} style={style}>
        <div className={`ds-bg ${ground}`} />
        {paper && <div className="ds-card" />}
        {img && c.image_credit && <div className="credit">{c.image_credit}</div>}
        <div className="stack">
          {img && <Photo url={img} frame={frameShape} />}
          <div className="t">{shape === "cover" && <div className="brand"><ScreendLogo layout="inline" size="5.6cqw" /></div>}{kicker}<h3>{c.title}</h3>{body}</div>
          {shape === "question" && !img && <Bulb />}
        </div>
      </div>
    );
  }

  const frame = (inner: ReactNode, extra = "") => (
    <div className={`ds ds-16 ds-${shape} ${look} ${extra} ${className}`} style={{ ...style, aspectRatio: "16 / 9" }}>
      <div className={`ds-bg ${ground}`} />
      {paper && <div className="ds-card" />}
      {inner}
      {img && c.image_credit && <div className="credit">{c.image_credit}</div>}
    </div>
  );

  switch (shape) {
    case "cover":
      return frame(
        <>
          {img && <Photo url={img} frame={frameShape} />}
          <div className="t"><div className="brand"><ScreendLogo layout="inline" size="2.9cqw" /></div>{kicker}<h3>{c.title}</h3>{c.text && <p>{c.text}</p>}</div>
        </>,
        img ? "" : "noimg",
      );
    case "split":
      return frame(<>{img && <Photo url={img} frame={frameShape} />}<div className="t">{kicker}<h3>{c.title}</h3>{body}</div></>);
    case "question":
      return frame(
        <>
          <div className="t">{kicker}<h3>{c.title}</h3>{body}</div>
          {img ? <Photo url={img} frame={frameShape} /> : <Bulb />}
        </>,
        img ? "img" : "",
      );
    default:
      return frame(<div className="in">{kicker}<h3>{c.title}</h3>{body}</div>);
  }
}

/** Full screen: the slide fills the screen; any spare band is the room's midnight. */
export function DesignedSlide({ content, tall = false }: { content: DesignedSlideContent; tall?: boolean }) {
  const size = tall ? "min(100vw, calc(100vh * 9 / 16))" : "min(100vw, calc(100vh * 16 / 9))";
  return (
    <div className="h-screen w-full flex items-center justify-center overflow-hidden animate-slot-in" style={{ background: "#021841" }}>
      <div style={{ width: size }}>
        <DesignedSlideCard content={content} tall={tall} />
      </div>
    </div>
  );
}
