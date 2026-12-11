// Bradford, drawn in the brand's colours (11 Dec 2026, Clark: "a bit bespoke to
// Bradford"). The skyline (City Hall's clock tower, a Lister Mill-style chimney,
// sawtooth wool mills, terraces and the Pennines behind) sits along the bottom of
// the join page and the waiting room, and the same shapes are drawn on the
// waiting-room games' canvases: the Bantam (Bradford City's bird), the Bull
// (Bradford Bulls), wool bales, mill chimneys and a bobbin of yarn.
// Nothing here is a photo and nothing needs a network: plain SVG and canvas.

import type { CSSProperties } from "react";
import { BRAND } from "@/components/BrandKit";

const BASE = 260;

/** The skyline as a wide strip. Sits on the bottom edge of a positioned parent. */
export function BradfordSkyline({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const windows: [number, number][] = [];
  for (let x = 54; x < 390; x += 26) for (const y of [168, 198, 228]) windows.push([x, y]);
  const terraces = Array.from({ length: 11 }, (_, i) => ({ x: 880 + i * 30, h: 62 + (i % 3) * 8 }));
  return (
    <svg viewBox="0 -20 1200 280" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className={className} style={style}>
      {/* The hills behind */}
      <path d={`M0 ${BASE} V190 Q180 140 380 184 T780 164 T1200 178 V${BASE} Z`} fill={BRAND.navy2} />
      {/* A sawtooth wool mill, lit windows */}
      <polygon fill={BRAND.navy3} points="40,260 40,150 100,110 100,150 160,110 160,150 220,110 220,150 280,110 280,150 340,110 340,150 400,110 400,260" />
      {windows.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="11" height="15" rx="2" fill={i % 7 === 3 ? BRAND.bulb : BRAND.amber} opacity={i % 5 === 0 ? 0.35 : 0.85} />
      ))}
      {/* The mill chimney, with its ornate cap */}
      <polygon fill={BRAND.navy3} points="452,260 462,44 484,44 494,260" />
      <rect x="456" y="32" width="34" height="12" fill={BRAND.navy3} />
      <rect x="460" y="20" width="26" height="12" fill={BRAND.navy3} />
      <rect x="465" y="12" width="16" height="8" fill={BRAND.navy3} />
      <rect x="466" y="96" width="12" height="7" rx="2" fill={BRAND.amber} opacity=".6" />
      {/* A second mill */}
      <rect x="506" y="182" width="190" height="78" fill={BRAND.navy3} />
      <rect x="650" y="128" width="16" height="54" fill={BRAND.navy3} />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} x={520 + i * 26} y="200" width="11" height="15" rx="2" fill={BRAND.amber} opacity={i % 3 ? 0.8 : 0.3} />
      ))}
      {/* City Hall: clock tower and spire */}
      <rect x="760" y="140" width="80" height="120" fill={BRAND.navy3} />
      <rect x="772" y="100" width="56" height="40" fill={BRAND.navy3} />
      <rect x="780" y="60" width="40" height="40" fill={BRAND.navy3} />
      <polygon fill={BRAND.navy3} points="774,60 800,-12 826,60" />
      <rect x="758" y="118" width="12" height="22" fill={BRAND.navy3} />
      <rect x="830" y="118" width="12" height="22" fill={BRAND.navy3} />
      <circle cx="800" cy="121" r="14" fill={BRAND.cream} />
      <path d="M800 121 V111 M800 121 L807 125" stroke={BRAND.navy} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <rect x="794" y="76" width="12" height="18" rx="6" fill={BRAND.bulb} opacity=".85" />
      {/* Terraced houses with chimney pots */}
      {terraces.map((t, i) => (
        <g key={i}>
          <rect x={t.x} y={BASE - t.h} width="30" height={t.h} fill={BRAND.navy3} />
          <polygon points={`${t.x - 2},${BASE - t.h} ${t.x + 15},${BASE - t.h - 16} ${t.x + 32},${BASE - t.h}`} fill={BRAND.navy3} />
          <rect x={t.x + 20} y={BASE - t.h - 22} width="5" height="14" fill={BRAND.navy3} />
          <rect x={t.x + 8} y={BASE - t.h + 14} width="9" height="12" rx="1.5" fill={BRAND.amber} opacity={i % 2 ? 0.8 : 0.4} />
        </g>
      ))}
      <rect x="0" y={BASE - 6} width="1200" height="8" fill={BRAND.navy3} />
    </svg>
  );
}

// ── Canvas sprites for the games ───────────────────────────────────────────

const TAU = Math.PI * 2;

/** The Bantam, facing right. (x, y) is the middle of its body, s the body length. */
export function drawBantam(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, tilt: number, flap: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // Tail, fanned up and back
  [BRAND.magenta, BRAND.blue, BRAND.orange].forEach((c, i) => {
    ctx.save();
    ctx.translate(-s * 0.36, -s * 0.02);
    ctx.rotate(0.3 + i * 0.5);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(-s * 0.22, 0, s * 0.26, s * 0.085, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  // Body and belly
  ctx.fillStyle = BRAND.amber;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.06, s * 0.42, s * 0.32, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = BRAND.cream;
  ctx.beginPath();
  ctx.ellipse(s * 0.06, s * 0.2, s * 0.28, s * 0.14, 0, 0, TAU);
  ctx.fill();
  // Wing
  ctx.save();
  ctx.translate(-s * 0.08, s * 0.02);
  ctx.rotate(Math.sin(flap) * 0.7 - 0.2);
  ctx.fillStyle = BRAND.orange;
  ctx.beginPath();
  ctx.ellipse(-s * 0.1, 0, s * 0.26, s * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Head, comb, beak, wattle, eye
  ctx.fillStyle = BRAND.amber;
  ctx.beginPath();
  ctx.arc(s * 0.34, -s * 0.2, s * 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = BRAND.orange;
  for (const [cx, cy, r] of [[0.28, -0.4, 0.07], [0.36, -0.43, 0.08], [0.44, -0.38, 0.065]] as const) {
    ctx.beginPath();
    ctx.arc(s * cx, s * cy, s * r, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(s * 0.5, -s * 0.06, s * 0.04, s * 0.07, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = BRAND.bulb;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.25);
  ctx.lineTo(s * 0.7, -s * 0.18);
  ctx.lineTo(s * 0.5, -s * 0.11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BRAND.navy;
  ctx.beginPath();
  ctx.arc(s * 0.4, -s * 0.25, s * 0.045, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(s * 0.41, -s * 0.265, s * 0.016, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A brick mill chimney. `fromTop` hangs from the top edge down to `edge`; otherwise it stands from `edge` to the floor. */
export function drawChimney(ctx: CanvasRenderingContext2D, x: number, w: number, edge: number, bound: number, fromTop: boolean) {
  const y0 = fromTop ? 0 : edge;
  const h = fromTop ? edge : bound - edge;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#9c2c0c");
  g.addColorStop(0.45, BRAND.orange);
  g.addColorStop(1, "#b83610");
  ctx.fillStyle = g;
  ctx.fillRect(x, y0, w, h);
  // Brick courses
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  for (let k = 12; k < h; k += 18) ctx.fillRect(x, y0 + k, w, 2);
  // The cap, at the gap's end
  const capH = Math.max(12, w * 0.22);
  const cy = fromTop ? edge - capH : edge;
  ctx.fillStyle = BRAND.navy3;
  ctx.fillRect(x - w * 0.12, cy, w * 1.24, capH);
  ctx.fillStyle = BRAND.amber;
  ctx.fillRect(x - w * 0.12, fromTop ? cy : cy + capH - 3, w * 1.24, 3);
}

/** The Bull, facing right, standing on `ground`. (x) is its back leg. `run` is a phase in radians. */
export function drawBull(ctx: CanvasRenderingContext2D, x: number, ground: number, s: number, run: number, air: boolean) {
  ctx.save();
  ctx.translate(x, ground);
  // Legs
  ctx.fillStyle = BRAND.navy3;
  for (const [lx, ph] of [[0.12, 0], [0.3, Math.PI], [0.78, Math.PI], [0.96, 0]] as const) {
    ctx.save();
    ctx.translate(s * lx, -s * 0.34);
    ctx.rotate(air ? (ph ? 0.5 : -0.5) : Math.sin(run + ph) * 0.6);
    ctx.fillRect(-s * 0.05, 0, s * 0.1, s * 0.34);
    ctx.restore();
  }
  // Body, shoulder hump, tail
  ctx.fillStyle = BRAND.orange;
  ctx.beginPath();
  ctx.ellipse(s * 0.55, -s * 0.5, s * 0.5, s * 0.27, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(s * 0.8, -s * 0.66, s * 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = BRAND.orange;
  ctx.lineWidth = s * 0.05;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.06, -s * 0.55);
  ctx.quadraticCurveTo(-s * 0.1, -s * 0.5, -s * 0.06, -s * 0.28);
  ctx.stroke();
  ctx.fillStyle = BRAND.navy;
  ctx.beginPath();
  ctx.arc(-s * 0.06, -s * 0.26, s * 0.05, 0, TAU);
  ctx.fill();
  // Head, snout, ring, horns, eye
  ctx.fillStyle = BRAND.orange;
  ctx.beginPath();
  ctx.ellipse(s * 1.08, -s * 0.46, s * 0.22, s * 0.19, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = BRAND.cream;
  ctx.beginPath();
  ctx.ellipse(s * 1.24, -s * 0.38, s * 0.13, s * 0.1, 0.2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = BRAND.amber;
  ctx.lineWidth = s * 0.03;
  ctx.beginPath();
  ctx.arc(s * 1.3, -s * 0.31, s * 0.045, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = BRAND.bulb;
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.moveTo(s * 1.0, -s * 0.6);
  ctx.quadraticCurveTo(s * 0.92, -s * 0.8, s * 1.04, -s * 0.84);
  ctx.moveTo(s * 1.14, -s * 0.62);
  ctx.quadraticCurveTo(s * 1.26, -s * 0.78, s * 1.2, -s * 0.9);
  ctx.stroke();
  ctx.fillStyle = BRAND.navy;
  ctx.beginPath();
  ctx.arc(s * 1.12, -s * 0.5, s * 0.032, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A bale of wool on the ground: `w` wide and `h` tall (one or two bales high). */
export function drawBale(ctx: CanvasRenderingContext2D, x: number, ground: number, w: number, h: number) {
  const each = Math.min(h, w * 0.9);
  const count = Math.max(1, Math.round(h / each));
  for (let k = 0; k < count; k++) {
    const y = ground - (k + 1) * (h / count);
    const bh = h / count;
    ctx.fillStyle = BRAND.cream;
    ctx.beginPath();
    ctx.roundRect(x, y, w, bh - 1, Math.min(w, bh) * 0.22);
    ctx.fill();
    ctx.strokeStyle = BRAND.navy3;
    ctx.lineWidth = Math.max(2, w * 0.05);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.3, y + 2);
    ctx.lineTo(x + w * 0.3, y + bh - 3);
    ctx.moveTo(x + w * 0.7, y + 2);
    ctx.lineTo(x + w * 0.7, y + bh - 3);
    ctx.stroke();
    ctx.strokeStyle = "rgba(2,24,65,0.18)";
    ctx.lineWidth = 1.5;
    for (let r = 1; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y + (bh * r) / 3);
      ctx.lineTo(x + w - 4, y + (bh * r) / 3);
      ctx.stroke();
    }
  }
}

/** A bobbin of yarn (what the wool snake collects). (x, y) is its middle; `r` its size. */
export function drawBobbin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string = BRAND.magenta) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(-r * 0.55, -r * 0.62, r * 1.1, r * 1.24, r * 0.16);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, k * r * 0.22);
    ctx.lineTo(r * 0.55, k * r * 0.22 + r * 0.1);
    ctx.stroke();
  }
  ctx.fillStyle = BRAND.bulb;
  ctx.beginPath();
  ctx.roundRect(-r * 0.78, -r * 0.8, r * 1.56, r * 0.22, r * 0.1);
  ctx.roundRect(-r * 0.78, r * 0.58, r * 1.56, r * 0.22, r * 0.1);
  ctx.fill();
  ctx.restore();
}

/** The skyline as a slowly sliding backdrop on a game's canvas. `h` is how tall it stands from `floor`. */
export function drawSkylineBack(ctx: CanvasRenderingContext2D, W: number, floor: number, h: number, offset: number) {
  const T = Math.max(W * 1.1, 560);
  const sc = h / 150;
  const x0 = -(((offset % T) + T) % T);
  ctx.fillStyle = "rgba(19,48,107,0.55)";
  for (let t = 0; t < 3; t++) {
    const ox = x0 + t * T;
    if (ox > W) break;
    const px = (k: number) => ox + k * sc * 1.6;
    const py = (k: number) => floor - k * sc;
    // Sawtooth mill
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(0), py(70));
    for (let i = 0; i < 5; i++) {
      ctx.lineTo(px(10 + i * 40), py(110));
      ctx.lineTo(px(10 + i * 40), py(70));
      ctx.lineTo(px(50 + i * 40), py(110));
      ctx.lineTo(px(50 + i * 40), py(70));
    }
    ctx.lineTo(px(210), py(70));
    ctx.lineTo(px(210), py(0));
    ctx.closePath();
    ctx.fill();
    // Mill chimney
    ctx.beginPath();
    ctx.moveTo(px(236), py(0));
    ctx.lineTo(px(240), py(150));
    ctx.lineTo(px(252), py(150));
    ctx.lineTo(px(256), py(0));
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(px(238), py(158), px(254) - px(238), 8 * sc);
    // City Hall tower
    ctx.fillRect(px(330), py(90), px(372) - px(330), 90 * sc);
    ctx.fillRect(px(338), py(120), px(364) - px(338), 30 * sc);
    ctx.beginPath();
    ctx.moveTo(px(336), py(120));
    ctx.lineTo(px(351), py(170));
    ctx.lineTo(px(366), py(120));
    ctx.closePath();
    ctx.fill();
    // Terraces
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(px(410 + i * 18), py(40 + (i % 3) * 5), 17 * sc * 1.6, (40 + (i % 3) * 5) * sc);
    }
  }
}
