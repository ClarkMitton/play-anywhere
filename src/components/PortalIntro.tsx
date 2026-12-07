// The opening animation of the SCREEN'D tablet app (and /join on a phone):
// "Join Code", chosen by Clark on 7 Dec 2026 from five designs (published as
// the "SCREEN'D Launch Animations" page). It replaced "the lightbulb moment".
//
//   1. Eight empty class-code boxes appear under "Class code" and keypad
//      digits tumble into them (~1.7 s).
//   2. Each box flips over, left to right, to spell SCREEN'D (~1 s).
//   3. The boxes merge into the name sticker; the wall screen drops in on top,
//      the yellow zigzag strikes Blue v Red, the table screens pop out either
//      side and a shine runs across the name (~1.8 s).
//   4. The intro fades away, showing the keypad.
// About 4.8 s in all. A tap anywhere skips it. It plays once each time the
// app is opened (sessionStorage), never for a learner rejoining a class, a
// phone that scanned a class QR code, or a device set to reduce motion.
//
// The logo is drawn exactly as components/ScreendLogo.tsx draws it, with its
// parts wrapped in groups so they can move. The ground is the app's own
// background (public/learning_background.jpg), the same as the join page
// underneath, so the hand-over is seamless.

import { useEffect, useRef } from "react";

const SEEN_KEY = "dlp:intro-seen";
const N = "#021841", B = "#1b4fb5", F = "#f44614", A = "#fd9404", M = "#c4307d", Y = "#ffd30c", C = "#fff4e3";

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

const TAB = `<svg class="pi-tab" viewBox="0 0 20 30" aria-hidden="true"><rect x="4" y="3" width="11" height="20" rx="4" fill="${F}" stroke="${C}" stroke-width="3" transform="rotate(14 10 13)"/></svg>`;

/** The stacked logo (ScreendLogo, dark ground), its parts grouped so they can move. */
const LOGO = `<div class="pi-logo"><svg class="pi-ico" viewBox="0 0 100 100" aria-hidden="true">
<g class="pi-tl"><g transform="rotate(-10 14 53)"><rect x="2" y="32" width="24" height="42" rx="5" fill="${B}"/><rect x="4.5" y="42" width="7.5" height="5" rx="2.5" fill="${C}"/></g></g>
<g class="pi-tr"><g transform="rotate(10 86 53)"><rect x="74" y="32" width="24" height="42" rx="5" fill="${F}"/><rect x="88" y="42" width="7.5" height="5" rx="2.5" fill="${C}"/></g></g>
<g class="pi-scr"><rect x="14" y="14" width="72" height="58" rx="8" fill="${B}" stroke="${N}" stroke-width="5"/>
<path d="M55 14 H78 Q86 14 86 22 V64 Q86 72 78 72 H47 L57 45 L45 37Z" fill="${F}"/>
<path class="pi-zig" d="M55 14 L45 37 L57 45 L47 72" fill="none" stroke="${Y}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g>
<g class="pi-stand"><rect x="47.5" y="72" width="5" height="7" fill="${C}"/><rect x="38" y="78" width="24" height="5" rx="2.5" fill="${C}"/></g></svg>
<span class="pi-wm">SCREEN${TAB}D<span class="pi-shine"></span></span></div>`;

const LENGTH = 4500;
const K = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) =>
  el.animate(frames, { fill: "both", easing: "cubic-bezier(.2,.8,.2,1)", ...opts });
const px = (v: number) => `${v}px`;
function mk(parent: Element, cls: string, css?: Partial<CSSStyleDeclaration>, html = "") {
  const d = document.createElement("div");
  d.className = cls;
  if (css) Object.assign(d.style, css);
  d.innerHTML = html;
  parent.appendChild(d);
  return d;
}

/** Runs the Join Code animation inside `stage`. `alive` turns false when it is skipped. */
function joinCode(stage: HTMLElement, alive: () => boolean) {
  const q = <T extends Element = Element>(s: string) => stage.querySelector<T>(s)!;
  const fx = q<HTMLElement>(".pi-fx"), logo = q<HTMLElement>(".pi-logo");
  const tl = q(".pi-tl"), tr = q(".pi-tr"), scr = q(".pi-scr"), stand = q(".pi-stand"), zigPath = q<SVGPathElement>(".pi-zig");
  const wm = q<HTMLElement>(".pi-wm"), shineEl = q<HTMLElement>(".pi-shine");

  const S = stage.getBoundingClientRect(), R = wm.getBoundingClientRect();
  const W = S.width;
  const wmBox = { x: R.left - S.left, y: R.top - S.top, w: R.width, h: R.height };

  const show = (el: Element, at: number) => K(el, [{ opacity: 0 }, { opacity: 1 }], { delay: at, duration: 1 });
  const shake = (el: Element, at: number, a = 1) =>
    K(el, [{ transform: "none" }, { transform: `translate(${-a}%,${a * 0.6}%)` }, { transform: `translate(${a * 0.8}%,${-a * 0.6}%)` }, { transform: `translate(${-a * 0.4}%,${a * 0.3}%)` }, { transform: "none" }],
      { delay: at, duration: 300, easing: "linear" });
  const popTable = (el: Element, dir: number, at: number) =>
    K(el, [{ transform: `translateX(${22 * dir}px) scale(.3)`, opacity: 0 }, { transform: `translateX(${-3 * dir}px) scale(1.08)`, opacity: 1, offset: 0.6 }, { transform: "none", opacity: 1 }], { delay: at, duration: 460 });
  const specks = (at: number, cx: number, cy: number, n: number, spread: number) => {
    const cols = [Y, C, A, F, B, M];
    for (let i = 0; i < n; i++) {
      const s = mk(fx, "pi-speck", { background: cols[i % cols.length] });
      const ang = -Math.PI * (0.05 + 0.9 * Math.random()), d = spread * (0.6 + Math.random() * 0.6);
      K(s, [{ transform: `translate(${px(cx)},${px(cy)}) scale(1)`, opacity: 0 }, { opacity: 1, offset: 0.05 },
        { transform: `translate(${px(cx + Math.cos(ang) * d)},${px(cy + Math.sin(ang) * d)}) scale(.2)`, opacity: 0 }],
        { delay: at, duration: 520 + Math.random() * 240, easing: "cubic-bezier(.1,.7,.3,1)" });
    }
  };

  // The logo stays hidden until its moment.
  [tl, tr, scr, stand].forEach((e) => show(e, 2950));
  show(wm, 99999);

  // 1. Class-code boxes, and digits tumbling into them.
  const letters = ["S", "C", "R", "E", "E", "N", TAB, "D"], digits = "48271935";
  const th = wmBox.h * 0.86, gap = th * 0.1, tw = Math.min(th * 0.82, (W * 0.9 - 7 * gap) / 8), tot = 8 * tw + 7 * gap;
  const x0 = (W - tot) / 2, y0 = wmBox.y + (wmBox.h - th) / 2;
  const label = mk(fx, "pi-codelabel", { top: px(y0 - th * 0.55) }, "Class code");
  K(label, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2400, fill: "forwards" });
  const row = mk(fx, "pi-slots", { width: px(W), height: px(S.height) });
  for (let i = 0; i < 8; i++) {
    const slot = mk(row, "pi-slot", { left: px(x0 + i * (tw + gap)), top: px(y0), width: px(tw), height: px(th) });
    K(slot, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { delay: i * 45, duration: 260 });
    const face = mk(slot, "pi-face", { fontSize: px(Math.min(th * 0.58, tw * 0.78)) }, digits[i]);
    const at = 380 + i * 115, rot = (i % 2 ? 1 : -1) * (40 + i * 9);
    K(face, [{ transform: `translateY(${px(-(y0 + th * 1.6))}) rotate(${rot}deg)`, opacity: 1 }, { transform: "translateY(0) rotate(0)", offset: 0.72, easing: "ease-out" },
      { transform: `translateY(${px(-th * 0.18)})`, offset: 0.86, easing: "ease-in" }, { transform: "none", opacity: 1 }],
      { delay: at, duration: 560, easing: "cubic-bezier(.55,0,.8,.3)" });
    // 2. Each box flips over to show its letter.
    const flipAt = 1700 + i * 85;
    K(face, [{ transform: "none" }, { transform: "rotateX(90deg)" }], { delay: flipAt, duration: 140, easing: "ease-in", fill: "forwards" });
    window.setTimeout(() => {
      if (!alive()) return;
      face.innerHTML = letters[i];
      face.classList.add("lit");
      K(face, [{ transform: "rotateX(-90deg)" }, { transform: "none" }], { duration: 190, easing: "ease-out", fill: "forwards" });
    }, flipAt + 140);
  }

  // 3. The boxes become the name sticker; the screens drop in on top.
  K(row, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], { delay: 2650, duration: 240, fill: "forwards" });
  K(wm, [{ opacity: 0, transform: "rotate(-3deg) scale(1.14)" }, { opacity: 1, transform: "rotate(-3deg) scale(.97)", offset: 0.6 }, { opacity: 1, transform: "rotate(-3deg) scale(1)" }], { delay: 2650, duration: 420 });
  specks(2700, wmBox.x + wmBox.w / 2, wmBox.y + wmBox.h / 2, 8, wmBox.w * 0.45);
  K(scr, [{ transform: "translateY(-120px)", opacity: 0 }, { transform: "translateY(4px)", opacity: 1, offset: 0.72 }, { transform: "none", opacity: 1 }], { delay: 2950, duration: 500, easing: "cubic-bezier(.5,0,.5,1)" });
  const L = zigPath.getTotalLength();
  K(zigPath, [{ strokeDasharray: `0 ${L}` }, { strokeDasharray: `${L} ${L}` }], { delay: 3420, duration: 240, easing: "ease-out" });
  popTable(tl, 1, 3360);
  popTable(tr, -1, 3450);
  shake(logo, 3330, 0.8);
  K(shineEl, [{ transform: "translateX(-110%)", opacity: 1 }, { transform: "translateX(110%)", opacity: 1 }], { delay: 3980, duration: 520, easing: "ease-in-out", fill: "none" });
}

export function PortalIntro({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const live = useRef(true);

  const finish = (fast = false) => {
    if (finished.current) return;
    finished.current = true;
    live.current = false;
    markSeen();
    const el = root.current;
    if (!el) return onDone();
    el.getAnimations({ subtree: true }).forEach((a) => a.pause());
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fast ? 160 : 320, easing: "ease-out", fill: "forwards" }).finished.then(onDone, onDone);
  };

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // React may start this twice (development): each start has its own switch,
    // so only the one still mounted ever plays.
    live.current = true;
    let mine = true;
    const alive = () => mine && live.current;
    let timer = 0;
    // Give the wordmark's font a moment (never more than 0.6 s): a fallback face still looks fine.
    Promise.race([document.fonts?.load?.('400 40px "Titan One"') ?? Promise.resolve(), new Promise((r) => setTimeout(r, 600))])
      .catch(() => {})
      .then(() => {
        if (!alive()) return;
        joinCode(el, alive);
        timer = window.setTimeout(() => alive() && finish(), LENGTH + 250);
      });
    // If the device or app is put away mid-intro, just skip it.
    const hide = () => document.visibilityState === "hidden" && finish(true);
    document.addEventListener("visibilitychange", hide);
    return () => {
      mine = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={root} className="pi-root" role="presentation" onPointerDown={() => finish(true)} aria-label="SCREEN'D. Tap to skip.">
      <style>{CSS}</style>
      <div dangerouslySetInnerHTML={{ __html: LOGO }} style={{ display: "contents" }} />
      <div className="pi-fx" />
      <div className="pi-skip">Tap to skip</div>
    </div>
  );
}

const CSS = `
.pi-root { position: fixed; inset: 0; z-index: 100; overflow: hidden; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none;
  container-type: size; background: ${N} url("/learning_background.jpg") center / cover no-repeat; }
.pi-fx { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.pi-logo { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: min(12cqw, 14cqh); }
.pi-ico { width: 2.6em; height: 2.6em; overflow: visible; position: relative; z-index: 1; display: block; }
.pi-ico g, .pi-ico path, .pi-ico rect { transform-box: fill-box; transform-origin: center; }
.pi-stand { transform-origin: 50% 100%; }
.pi-wm { position: relative; display: inline-block; white-space: nowrap; font-family: "Titan One", "Lexend", system-ui, sans-serif; font-weight: 400; line-height: 1; color: ${C}; background: ${B};
  border-radius: .38em; padding: .26em .5em .2em; letter-spacing: .02em; border: .09em solid ${C}; box-shadow: 0 0 0 .03em ${N}, .13em .15em 0 .03em ${F};
  transform: rotate(-3deg); margin-top: -.35em; font-size: 1.02em; overflow: hidden; }
.pi-tab { display: inline-block; width: .3em; height: .46em; vertical-align: .24em; margin: 0 .03em; }
.pi-shine { position: absolute; inset: -10%; background: linear-gradient(105deg, transparent 38%, rgba(255,244,227,.6) 48%, rgba(255,244,227,.6) 52%, transparent 62%); opacity: 0; pointer-events: none; }
.pi-slots { position: absolute; left: 0; top: 0; }
.pi-slot { position: absolute; border: 2px dashed rgba(255,244,227,.55); border-radius: 18%; perspective: 400px; background: rgba(2,24,65,.55); }
.pi-face { position: absolute; inset: -2px; display: grid; place-items: center; background: ${C}; color: ${B}; border-radius: 18%; font-family: "Lexend", system-ui, sans-serif; font-weight: 800; backface-visibility: hidden; }
.pi-face.lit { background: ${B}; color: ${C}; font-family: "Titan One", "Lexend", system-ui, sans-serif; font-weight: 400; box-shadow: 0 0 0 2px ${C}; }
.pi-face svg { width: 42%; height: 62%; }
.pi-codelabel { position: absolute; left: 0; right: 0; text-align: center; font: 700 clamp(12px, 3.4cqmin, 26px)/1 "Lexend", system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: rgba(255,244,227,.85); }
.pi-speck { position: absolute; left: 0; top: 0; width: 1.6cqmin; height: 1.6cqmin; border-radius: 50%; }
.pi-skip { position: absolute; right: max(12px, 2vmin); bottom: max(12px, 2vmin); z-index: 6; color: rgba(243,246,255,.6); font: 600 clamp(12px, 1.8vmin, 16px) "Lexend", system-ui, sans-serif; letter-spacing: .04em; }
`;
